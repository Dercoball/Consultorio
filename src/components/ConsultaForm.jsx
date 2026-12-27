import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, BedDouble, Scissors, CalendarCheck, Clock, AlertCircle, X, HeartHandshake, Hourglass, Ban } from 'lucide-react';
import {
  updateConsulta, fetchDiagnosticos, partesDiagnostico, calcularPago, construirConsulta,
  TIPOS_PAGO, TIPO_LABELS, TIPO_NOTAS, VISITA_LABELS, SEXO_LABELS,
  PROCEDIMIENTOS, procKey, MAX_PUNTOS_SUTURA, PUNTOS_SIN_CONSULTA, MAX_DIAS_HOSP, SIN_FOLIO, esSinFolio, esPendiente, esCirugiaProc, CIRUGIAS_PROGRAMADAS,
  SIN_PAGO, esSinPago, procedimientoNombre,
} from '../lib/consultas';
import { toISODate, addDays } from '../lib/payroll';
import Combobox from './Combobox';
import DictadoButton from './DictadoButton';
import { interpretarConSueltos, interpretarConIA, separarPacientes, sueltosSinIA } from '../lib/dictado';
import { getClient } from '../lib/supabase';
import { guardarConsulta, esErrorDeRed, nuevoId } from '../lib/sinSenal';
import { loteGuardado, recordarLote } from '../lib/borrador';
import LoteDictado from './LoteDictado';

const OTRA_CIRUGIA = '__otra__'; // valor de la opción "OTRO" en la lista de cirugías
const PROC_OTRO = 'otro'; // procedimiento que no está en la lista: solo se escribe el precio

export const money = (n) => {
  const v = Number(n || 0);
  const abs = Math.abs(v).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v < 0 ? `-$${abs}` : `$${abs}`;
};

/** "2026-12-15" → "15 dic 2026" */
const fechaCorta = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// Búsqueda de médico sin acentos ni "Dr./Dra.": "iniguez" encuentra a "Dr. César Domingo Iñiguez Anaya"
const normalize = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/\b(dra?|dr)\.?\s+/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/** Devuelve el médico si el texto lo identifica sin ambigüedad. */
export const resolveDoctor = (text, list) => {
  const q = normalize(text);
  if (!q) return null;
  const exact = list.find(d => normalize(d.full_name) === q);
  if (exact) return exact;
  const words = q.split(' ');
  const matches = list.filter(d => {
    const n = normalize(d.full_name);
    return words.every(w => n.includes(w));
  });
  return matches.length === 1 ? matches[0] : null;
};

// Fecha elegida para capturar (p. ej. la de la guardia): se queda en las siguientes capturas y
// dictados hasta que se cambie. Se olvida tras 24 h sin usarse para no arrastrar un día viejo.
const FECHA_KEY = 'elrosario_fecha_captura';
const FECHA_VIGENCIA = 24 * 60 * 60 * 1000;
const fechaRecordada = (today) => {
  try {
    const { fecha, t } = JSON.parse(localStorage.getItem(FECHA_KEY) || 'null') || {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha < today && Date.now() - t < FECHA_VIGENCIA) return { fecha, t };
  } catch { /* dato viejo o dañado: se usa hoy */ }
  return null;
};
const recordarFecha = (elegida) => {
  try {
    if (!elegida) localStorage.removeItem(FECHA_KEY);
    else localStorage.setItem(FECHA_KEY, JSON.stringify(elegida));
  } catch { /* sin almacenamiento: solo dura mientras esté abierta la página */ }
};

/** Un dictado con varios pacientes: el que no dijo fecha toma la del anterior que sí la dijo. */
const heredarFecha = (lista) => {
  let actual = null;
  return lista.map((d) => {
    if (d.fecha) actual = d.fecha;
    return !d.fecha && actual ? { ...d, fecha: actual } : d;
  });
};

/** Siguiente folio consecutivo: "B-2002" → "B-2003", "000123" → "000124". */
const LAST_FOLIO_KEY = 'elrosario_ultimo_folio';
const nextFolio = (folio) => {
  const m = String(folio || '').match(/^(.*?)(\d+)(\D*)$/);
  if (!m) return '';
  const [, pre, digits, post] = m;
  const n = String(Number(digits) + 1).padStart(digits.length, '0');
  return `${pre}${n}${post}`;
};

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? '⌘' : 'Ctrl';

const TIPO_ICONS = {
  general: Sun,
  nocturna: Moon,
  corta_estancia: Clock,
  hospitalizacion: BedDouble,
  cirugia_programada: Scissors,
  ingreso_programado: CalendarCheck,
  ayudantia: HeartHandshake,
  sin_pago: Ban,
};

export function TipoLabel({ tipo }) {
  const Icon = TIPO_ICONS[tipo] || Sun;
  return (
    <span className={`tipo tipo-${tipo}`}>
      <Icon size={14} aria-hidden="true" />
      {TIPO_LABELS[tipo] || tipo}
    </span>
  );
}

const validAmount = (v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0;

/** Valores iniciales del formulario: vacío o a partir de una consulta guardada. */
const initialState = (c, today, preset = null, fees = null) => {
  if (!c) {
    return {
      folio: '', fecha: today, paciente: '', sexo: null, edad: '', diagnostico: '', doctorText: '', visita: 'primera_vez',
      tipoPago: 'general', montoManual: null, programacion: false, programacionMonto: null, cirugiaProgramada: '', sutura: false, puntos: 1,
      procedimientos: [], hosp: false, dias: 1, diasEstancia: 1,
      ...(preset || {}),
    };
  }
  const puntos = Number(c.puntos_sutura) || 0;
  const dias = Number(c.dias_hospitalizacion) || 0;
  // Registros anteriores con "Cirugía" como procedimiento: pasa al precio de la programación
  const guardados = Array.isArray(c.procedimientos) ? c.procedimientos : [];
  const cirugiaProc = guardados.filter(esCirugiaProc).reduce((s, p) => s + (Number(p.monto) || 0), 0);
  const conProgramacion = Boolean(c.programacion_cirugia) || cirugiaProc > 0;
  return {
    folio: c.folio || '',
    fecha: c.fecha || today,
    paciente: c.paciente || '',
    sexo: c.sexo || null,
    edad: c.edad || '',
    diagnostico: c.diagnostico || '',
    doctorText: c.doctor_name || '',
    visita: c.visita || 'primera_vez',
    tipoPago: c.tipo || 'general',
    // Si se pagó lo del tabulador se deja en automático, para que la regla de la sutura (a partir del
    // 5.º punto no se paga la consulta) se aplique al corregir los puntos; si no, se conserva el monto
    montoManual: fees && calcularPago({ tipo: c.tipo, fees, puntos }).baseSugerida === (Number(c.honorario) || 0)
      ? null : String(Number(c.honorario) || 0),
    programacion: conProgramacion,
    programacionMonto: conProgramacion ? String((Number(c.monto_programacion) || 0) + cirugiaProc) : null,
    cirugiaProgramada: c.cirugia_programada || '',
    sutura: puntos > 0,
    puntos: puntos || 1,
    // Se conservan tal cual (con su precio guardado); los antiguos vienen como clave
    procedimientos: guardados.filter(p => !esCirugiaProc(p)),
    hosp: dias > 0,
    dias: dias || 1,
    // Ingreso hospitalario: días que estuvo = 1 (cubre el ingreso) + días extra pagados
    diasEstancia: c.tipo === 'hospitalizacion' ? dias + 1 : 1,
  };
};

/**
 * Formulario de consulta. Sin `editing` captura una nueva; con `editing`
 * corrige una guardada.
 */
export default function ConsultaForm({ doctors, honorarios, editing = null, preset = null, banner = '', medicoFijo = null, onSaved, onCancel, onNotify, autoFocus = true }) {
  const today = toISODate(new Date());
  const isEdit = Boolean(editing);
  const eraPendiente = isEdit && esPendiente(editing);
  const init = initialState(editing, today, preset, honorarios);

  const [folio, setFolio] = useState(init.folio);
  // Captura nueva: la fecha elegida antes se conserva (no al corregir ni al agregar desde la nómina)
  const fechaFija = !isEdit && !preset;
  const [fechaPropia, setFechaPropia] = useState(init.fecha); // al corregir o agregar desde la nómina
  // null = hoy. No se guarda el día en que se abrió la página: en el teléfono se queda abierta
  // varios días y los registros nuevos salían con la fecha vieja.
  const [fechaElegida, setFechaElegida] = useState(() => (fechaFija ? fechaRecordada(today) : null));
  const fechaVigente = () => {
    if (!fechaFija) return fechaPropia;
    return fechaElegida && Date.now() - fechaElegida.t < FECHA_VIGENCIA ? fechaElegida.fecha : toISODate(new Date());
  };
  const fecha = fechaVigente();
  const setFecha = (v) => {
    if (!fechaFija) { setFechaPropia(v); return; }
    const elegida = v === toISODate(new Date()) ? null : { fecha: v, t: Date.now() };
    setFechaElegida(elegida);
    recordarFecha(elegida);
  };
  const [paciente, setPaciente] = useState(init.paciente);
  const [sexo, setSexo] = useState(init.sexo);
  const [edad, setEdad] = useState(init.edad);
  const [diagnostico, setDiagnostico] = useState(init.diagnostico);
  const [diagnosticosPrevios, setDiagnosticosPrevios] = useState([]);
  // Con medicoFijo (un médico capturando) el registro siempre va a su nombre
  const [doctorTextLibre, setDoctorText] = useState(init.doctorText);
  // Si solo hay una médica activa (la clínica hoy), se llena sola: un paso menos en cada paciente
  const unicaMedica = (() => {
    const activos = doctors.filter(d => d.is_active !== false);
    return activos.length === 1 ? activos[0].full_name : '';
  })();
  const doctorText = medicoFijo || doctorTextLibre || (isEdit ? '' : unicaMedica);
  const [visita, setVisita] = useState(init.visita);
  const [hora, setHora] = useState(isEdit ? editing.hora?.slice(0, 5) : nowHHMM());
  const [tipo, setTipo] = useState(init.tipoPago);
  const [montoManual, setMontoManual] = useState(init.montoManual);
  const [totalDraft, setTotalDraft] = useState(null); // texto del total mientras se escribe
  const [programacion, setProgramacion] = useState(init.programacion);
  const [programacionMonto, setProgramacionMonto] = useState(init.programacionMonto); // cada cirugía programada cobra distinto
  const [cirugiaProgramada, setCirugiaProgramada] = useState(init.cirugiaProgramada); // del catálogo del tabulador; llena el precio
  // "Otro": cirugía que no está en el catálogo; solo se escribe el precio
  const [cirugiaOtra, setCirugiaOtra] = useState(() => init.programacion && !CIRUGIAS_PROGRAMADAS.some(x => x.nombre === init.cirugiaProgramada));
  const otraRef = useRef(null);
  const [sutura, setSutura] = useState(init.sutura);
  const [puntos, setPuntos] = useState(init.puntos);
  const [procedimientos, setProcedimientos] = useState(init.procedimientos);
  const [procPendiente, setProcPendiente] = useState('');
  const [otroPrecio, setOtroPrecio] = useState(''); // procedimiento OTRO: precio a mano
  const otroProcRef = useRef(null);
  const [otroNombre, setOtroNombre] = useState(''); // procedimiento OTRO: nombre a mano
  const otroNombreRef = useRef(null);
  const [hosp, setHosp] = useState(init.hosp);
  const [dias, setDias] = useState(init.dias);
  const [diasEstancia, setDiasEstancia] = useState(init.diasEstancia);
  const [error, setError] = useState('');
  const [dictados, setDictados] = useState([]); // campos que acaba de llenar el dictado, para marcarlos
  const [guardados, setGuardados] = useState(0); // al guardar, el dictado se limpia para el siguiente paciente
  // Pacientes dictados de una vez, por revisar: { id, d, texto, errorGuardar? }. Se conservan aunque se cambie
  // de pantalla o el teléfono recargue la página. El id es también el del registro: no se guarda dos veces.
  const [lote, setLote] = useState(() => (fechaFija ? loteGuardado() : []));
  useEffect(() => { if (fechaFija) recordarLote(lote); }, [lote, fechaFija]);
  const [tipoLote, setTipoLote] = useState(null); // tipo de pago para los que no lo dijeron; null = el del formulario
  const [guardandoLote, setGuardandoLote] = useState(false);
  const [medicoLote, setMedicoLote] = useState(null); // médico para los que no lo dijeron; null = el del formulario
  const [saving, setSaving] = useState(false);
  // Dictado: la IA revisa en segundo plano lo que ya se llenó al instante
  const [revisandoIA, setRevisandoIA] = useState(false);
  const [sueltos, setSueltos] = useState([]); // lo dictado que no se supo dónde poner
  const [sugerenciaIA, setSugerenciaIA] = useState(null); // { dif, campos } si ella ya había editado
  const dictadoRef = useRef(0); // cambia al guardar o limpiar: una respuesta tardía de la IA se ignora
  const tocadoRef = useRef(false); // editó a mano después de dictar
  const llenarRef = useRef(null); // llenarFormulario con el estado más reciente
  const loteRef = useRef([]);
  const [folioSugerido, setFolioSugerido] = useState(() => (isEdit ? '' : nextFolio(localStorage.getItem(LAST_FOLIO_KEY))));

  const formRef = useRef(null);
  const folioRef = useRef(null);
  const fechaRef = useRef(null);
  const pacienteRef = useRef(null);
  const medicoRef = useRef(null);
  const sexoRef = useRef(null);
  const edadRef = useRef(null);
  const diagnosticoRef = useRef(null);
  const tipoRef = useRef(null);
  const montoRef = useRef(null);
  const puntosRef = useRef(null);
  const procRef = useRef(null);
  const progRef = useRef(null);
  const diasRef = useRef(null);

  // La marca de los campos dictados se quita sola
  useEffect(() => {
    if (!dictados.length) return undefined;
    const t = setTimeout(() => setDictados([]), 4000);
    return () => clearTimeout(t);
  }, [dictados]);

  // Diagnósticos ya usados, para sugerirlos al escribir
  useEffect(() => {
    let activo = true;
    fetchDiagnosticos().then(lista => { if (activo) setDiagnosticosPrevios(lista); });
    return () => { activo = false; };
  }, []);

  // En captura nueva la hora es la del reloj; al editar se conserva la original
  useEffect(() => {
    if (isEdit) return undefined;
    const t = setInterval(() => setHora(nowHHMM()), 15000);
    return () => clearInterval(t);
  }, [isEdit]);

  useEffect(() => {
    // En pantallas táctiles no se enfoca solo: en iPhone abriría el teclado tapando el formulario
    const tactil = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    if (autoFocus && !tactil) setTimeout(() => { folioRef.current?.focus(); folioRef.current?.select(); }, 0);
  }, [autoFocus, editing?.id]);

  const params = {
    tipo,
    fees: honorarios,
    programacion,
    programacionMonto,
    cirugiaProgramada,
    puntos: sutura ? puntos : 0,
    baseManual: montoManual,
    procedimientos,
    // Ingreso hospitalario: cada día después del primero se paga aparte ($150 en el tabulador)
    diasHosp: tipo === 'hospitalizacion' ? diasEstancia - 1 : (hosp ? dias : 0),
  };
  const pago = calcularPago(params);
  const monto = montoManual ?? String(pago.baseSugerida);
  const montoEditado = montoManual !== null && Number(montoManual) !== pago.baseSugerida;
  const montoExtras = pago.total - pago.base;
  const totalBajo = totalDraft !== null && totalDraft !== '' && Number(totalDraft) < montoExtras;
  // Editar el total ajusta el pago por el tipo (total − extras); los extras no cambian
  const changeTotal = (value) => {
    setTotalDraft(value);
    if (value === '' || Number.isNaN(Number(value))) return;
    setMontoManual(String(Math.round((Number(value) - montoExtras) * 100) / 100));
  };

  const activeDoctors = doctors.filter(d => d.is_active !== false);
  // Un médico con sesión captura a su nombre aunque el catálogo no haya cargado
  const doctor = (medicoFijo ? { full_name: medicoFijo } : null) || resolveDoctor(doctorText, activeDoctors)
    || (isEdit && doctorText === editing.doctor_name ? { full_name: editing.doctor_name } : null);
  const doctorHint = doctorText.trim() && !doctor;

  const sinFolio = esSinFolio(folio);
  const toggleSinFolio = () => {
    if (sinFolio) {
      setFolio('');
      setTimeout(() => folioRef.current?.focus(), 0);
    } else {
      setFolio(SIN_FOLIO);
      setTimeout(() => fechaRef.current?.focus(), 0); // sigue con la captura
    }
  };

  const focusFolio = () => {
    folioRef.current?.focus();
    folioRef.current?.select();
  };

  const resetForm = () => {
    setFolio('');
    setPaciente('');
    setSexo(null);
    setEdad('');
    setDiagnostico('');
    setVisita('primera_vez');
    setTipo('general');
    setMontoManual(null);
    setTotalDraft(null);
    setProgramacion(false);
    setProgramacionMonto(null);
    setCirugiaProgramada('');
    setCirugiaOtra(false);
    setSutura(false);
    setPuntos(1);
    setProcedimientos([]);
    setProcPendiente('');
    setOtroPrecio('');
    setOtroNombre('');
    setHosp(false);
    setDias(1);
    setDiasEstancia(1);
    setError('');
    dictadoRef.current++;
    setSueltos([]);
    setSugerenciaIA(null);
    setRevisandoIA(false);
  };

  const changeTipo = (value) => {
    setTipo(value);
    setMontoManual(null);
  };

  const addProcedimiento = () => {
    if (!procPendiente) return;
    if (procPendiente === PROC_OTRO) {
      if (!otroNombre.trim()) { setError('Escribe el nombre del procedimiento.'); otroNombreRef.current?.focus(); return; }
      if (otroPrecio === '' || Number.isNaN(Number(otroPrecio)) || Number(otroPrecio) < 0) {
        setError('Escribe el precio del otro procedimiento.'); otroProcRef.current?.focus(); return;
      }
      setProcedimientos(list => [...list, { clave: PROC_OTRO, nombre: otroNombre.trim().toUpperCase(), monto: otroPrecio }]);
      setOtroNombre('');
      setOtroPrecio('');
      setError('');
      setProcPendiente('');
      setTimeout(() => procRef.current?.focus(), 0);
      return;
    }
    setProcedimientos(list => [...list, procPendiente]);
    setProcPendiente('');
  };
  // Dictado por voz: llena solo los campos que se reconocieron; nada se guarda sin revisar.
  // Devuelve lo que entendió ("Edad: 34") y deja marcados unos segundos los campos que cambió.
  const llenarFormulario = (d, { desdeCero = false } = {}) => {
    const llenos = [];
    const campos = [];
    const lleno = (campo, texto) => { campos.push(campo); llenos.push(texto); };
    if (d.sinFolio) { setFolio(SIN_FOLIO); lleno('folio', 'Sin folio'); }
    else if (d.folio) { setFolio(d.folio); lleno('folio', `Folio: ${d.folio}`); }
    if (d.fecha && d.fecha <= today) { setFecha(d.fecha); lleno('fecha', `Fecha: ${fechaCorta(d.fecha)}`); }
    if (d.paciente) { setPaciente(d.paciente); lleno('paciente', `Paciente: ${d.paciente}`); }
    if (d.medico && !medicoFijo) {
      const doc = resolveDoctor(d.medico, activeDoctors);
      setDoctorText(doc ? doc.full_name : d.medico);
      lleno('medico', doc ? `Médico: ${doc.full_name}` : `Médico: "${d.medico}" (no lo encontré, revísalo)`);
    }
    if (d.sexo) { setSexo(d.sexo); lleno('sexo', SEXO_LABELS[d.sexo]); }
    if (d.edad) { setEdad(d.edad); lleno('edad', `Edad: ${d.edad.endsWith('M') ? `${parseInt(d.edad, 10)} meses` : `${d.edad} años`}`); }
    if (d.diagnostico) { setDiagnostico(d.diagnostico); lleno('diagnostico', `Dx: ${d.diagnostico}`); }
    if (d.visita) { setVisita(d.visita); lleno('visita', VISITA_LABELS[d.visita]); }
    if (d.tipo) { changeTipo(d.tipo); lleno('tipo', TIPO_LABELS[d.tipo]); }
    if (d.puntos) {
      const n = Math.min(d.puntos, MAX_PUNTOS_SUTURA);
      setSutura(true);
      setPuntos(n);
      lleno('extras', `Sutura: ${n} ${n === 1 ? 'punto' : 'puntos'}`);
    } else if (d.puntos === 0 && sutura) {
      setSutura(false); // "quítale la sutura"
      lleno('extras', 'Sin sutura');
    }
    if (d.diasHosp === 0 && (hosp || diasEstancia > 1)) {
      setHosp(false); // "quítale la hospitalización"
      setDiasEstancia(1);
      lleno('extras', 'Sin hospitalización por día');
    }
    if (d.diasHosp) {
      // Ingreso hospitalario: días que estuvo; cualquier otro tipo: hospitalización por día
      if ((d.tipo ?? tipo) === 'hospitalizacion') setDiasEstancia(Math.min(d.diasHosp, MAX_DIAS_HOSP + 1));
      else { setHosp(true); setDias(Math.min(d.diasHosp, MAX_DIAS_HOSP)); }
      lleno('extras', `Hospitalización: ${d.diasHosp} ${d.diasHosp === 1 ? 'día' : 'días'}`);
    }
    if (d.quitarProcedimientos?.length) {
      const claveDe = (x) => (typeof x === 'string' ? x : x.clave);
      setProcedimientos(list => list.filter(x => !d.quitarProcedimientos.includes(claveDe(x))));
      lleno('extras', `Sin: ${d.quitarProcedimientos.map(procedimientoNombre).join(', ')}`);
    }
    if (d.procedimientos?.length) {
      const claveDe = (x) => (typeof x === 'string' ? x : x.clave);
      const nuevos = desdeCero ? d.procedimientos : d.procedimientos.filter(c => !procedimientos.some(x => claveDe(x) === c));
      if (desdeCero) setProcedimientos(nuevos);
      else if (nuevos.length) setProcedimientos(list => [...list, ...nuevos]);
      lleno('extras', `Procedimientos: ${d.procedimientos.map(procedimientoNombre).join(', ')}`);
    }
    if (llenos.length) {
      setError('');
      setDictados(campos);
    }
    return llenos;
  };
  // Lo más reciente, para cuando la IA responda en segundo plano
  useEffect(() => {
    llenarRef.current = llenarFormulario;
    loteRef.current = lote;
  });

  // Un paciente dictado llena el formulario; varios (cada uno empieza con "folio") van
  // a la lista para revisarlos y guardarlos todos juntos (solo en captura nueva).
  // Lo que la IA entendió distinto al dictado sin IA (solo eso se cambia)
  const diferenciasIA = (local, ia) => {
    const igual = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
    const dif = {};
    for (const k of ['sinFolio', 'folio', 'fecha', 'paciente', 'sexo', 'edad', 'diagnostico', 'visita', 'tipo']) {
      if (ia[k] !== undefined && !igual(local[k], ia[k])) dif[k] = ia[k];
    }
    if (ia.medico && !medicoFijo) {
      const a = resolveDoctor(local.medico || '', activeDoctors);
      const b = resolveDoctor(ia.medico, activeDoctors);
      if (!(a && b && a.full_name === b.full_name) && !igual(local.medico, ia.medico)) dif.medico = ia.medico;
    }
    // Sutura y hospitalización: si la IA no las oyó, se quitan
    for (const k of ['puntos', 'diasHosp']) if (!igual(local[k] || 0, ia[k] || 0)) dif[k] = ia[k] || 0;
    const pl = local.procedimientos || [];
    const pi = ia.procedimientos || [];
    const agregar = pi.filter(c => !pl.includes(c));
    const quitar = pl.filter(c => !pi.includes(c));
    if (agregar.length) dif.procedimientos = agregar;
    if (quitar.length) dif.quitarProcedimientos = quitar;
    return dif;
  };

  const NOMBRES_CAMPOS = {
    sinFolio: 'folio', folio: 'folio', fecha: 'fecha', paciente: 'nombre', sexo: 'sexo', edad: 'edad', diagnostico: 'diagnóstico',
    visita: 'visita', tipo: 'tipo de pago', medico: 'médico', puntos: 'sutura', diasHosp: 'hospitalización',
    procedimientos: 'procedimientos', quitarProcedimientos: 'procedimientos',
  };

  // El dictado llena el formulario al instante (sin IA, funciona sin señal). La IA revisa en
  // segundo plano y, si entendió algo distinto (una corrección), lo cambia y avisa.
  // Varios pacientes (cada uno empieza con "folio") van a la lista (solo en captura nueva).
  const aplicarDictado = (texto) => {
    const opciones = { diagnosticos: diagnosticosPrevios, hoy: today };
    const varios = !(isEdit || preset);
    const tramos = varios ? separarPacientes(texto) : [texto];
    const interpretados = tramos.map(t => interpretarConSueltos(t, opciones));
    const locales = heredarFecha(interpretados.map(x => x.datos));
    const sinLugar = locales.length > 1 ? [] : interpretados.flatMap(x => x.sueltos); // la lista ya muestra el texto de cada uno
    setSueltos(sinLugar);
    // La fecha dicha se queda para los siguientes dictados, como si la hubiera elegido
    const fechaDicha = locales.findLast(d => d.fecha)?.fecha;
    if (fechaDicha && locales.length > 1) setFecha(fechaDicha);
    const id = ++dictadoRef.current;
    tocadoRef.current = false;
    setSugerenciaIA(null);

    let llenos;
    let idsLote = null;
    if (varios && locales.length > 1) {
      idsLote = locales.map(() => nuevoId());
      setLote(l => [...l, ...locales.map((d, i) => ({ id: idsLote[i], d, texto: tramos[i] }))]);
      llenos = [`${locales.length} pacientes, en la lista de abajo`];
    } else {
      llenos = llenarFormulario(locales[0] || {});
    }

    if (navigator.onLine === false) return llenos; // sin señal: se queda lo que ya se llenó
    setRevisandoIA(true);
    const revision = interpretarConIA(texto, { cliente: getClient(), varios, procedimientos: PROCEDIMIENTOS, ...opciones })
      .then((respuesta) => {
        if (!respuesta || id !== dictadoRef.current) return undefined; // sin respuesta, o ya se guardó / limpió
        const ia = heredarFecha(respuesta);
        if (idsLote) {
          // Lista: si sigue completa, se reemplaza por lo que entendió la IA
          const actual = loteRef.current;
          if (!idsLote.every(x => actual.some(f => f.id === x))) return undefined;
          if (JSON.stringify(ia) === JSON.stringify(locales)) return undefined;
          const fechaIA = ia.findLast(d => d.fecha)?.fecha;
          if (fechaIA && fechaIA <= today) setFecha(fechaIA);
          setLote(l => [
            ...l.filter(f => !idsLote.includes(f.id)),
            ...ia.map((d, i) => ({ id: nuevoId(), d, texto: ia.length === tramos.length ? tramos[i] : texto })),
          ]);
          onNotify?.('La IA revisó los pacientes dictados y corrigió la lista.');
          return undefined;
        }
        if (ia.length !== 1 && varios) return undefined; // la IA oyó varios pacientes y aquí hay uno: se deja así
        setSueltos(sueltosSinIA(sinLugar, ia.at(-1)));
        const dif = diferenciasIA(locales[0] || {}, ia.at(-1));
        if (!Object.keys(dif).length) return undefined;
        if (tocadoRef.current) {
          // Ya editó a mano: no se le cambia nada sin preguntar
          setSugerenciaIA({ dif, campos: [...new Set(Object.keys(dif).map(k => NOMBRES_CAMPOS[k]))] });
          return undefined;
        }
        const cambios = llenarRef.current(dif);
        if (cambios.length && llenos.length) onNotify?.(`La IA corrigió: ${cambios.join(' · ')}`);
        return cambios;
      })
      .finally(() => { if (id === dictadoRef.current) setRevisandoIA(false); });
    // Si aquí no se reconoció nada, se espera a la IA antes de decir que no se entendió
    return llenos.length ? llenos : revision.then(cambios => cambios || []);
  };

  const aplicarSugerenciaIA = () => {
    const cambios = llenarRef.current(sugerenciaIA.dif);
    setSugerenciaIA(null);
    if (cambios.length) onNotify?.(`La IA corrigió: ${cambios.join(' · ')}`);
  };

  // Datos obligatorios aún vacíos, para avisarlos después de dictar
  const faltanDictar = [
    !folio.trim() && 'folio',
    !paciente.trim() && 'nombre',
    !doctor && 'médico',
    !sexo && 'sexo',
    !edad.trim() && 'edad',
  ].filter(Boolean);

  // ---- Lote dictado: varios pacientes de una vez ----
  const tipoDeLote = tipoLote ?? tipo;

  /** Registro listo para guardar a partir de lo dictado, con lo que le falta. */
  const armarRegistro = (d) => {
    const faltan = [];
    const folioR = d.sinFolio ? SIN_FOLIO : (d.folio || '');
    if (!folioR) faltan.push('folio');
    if (!d.paciente) faltan.push('nombre');
    const doc = d.medico && !medicoFijo
      ? resolveDoctor(d.medico, activeDoctors)
      : (!medicoFijo && medicoLote ? activeDoctors.find(x => x.full_name === medicoLote) : doctor);
    if (!doc) faltan.push(d.medico ? `médico ("${d.medico}" no está en el catálogo)` : 'médico');
    if (!d.sexo) faltan.push('sexo');
    if (!d.edad) faltan.push('edad');
    const tipoR = d.tipo ?? tipoDeLote;
    const dias = d.diasHosp ? (tipoR === 'hospitalizacion' ? Math.max(0, d.diasHosp - 1) : d.diasHosp) : 0;
    const datos = construirConsulta({
      folio: folioR,
      fecha: d.fecha || fecha,
      hora,
      paciente: d.paciente || '',
      sexo: d.sexo,
      edad: d.edad,
      diagnostico: d.diagnostico,
      doctor_name: doc?.full_name || '',
      visita: d.visita || 'primera_vez',
      tipo: tipoR,
      fees: honorarios,
      programacion: false,
      puntos: d.puntos ? Math.min(d.puntos, MAX_PUNTOS_SUTURA) : 0,
      baseManual: null,
      procedimientos: d.procedimientos || [],
      diasHosp: dias,
    });
    if (esSinPago(tipoR) && datos.total <= 0) faltan.push('algún extra (sin tipo de pago)');
    return { datos, faltan };
  };

  const filasLote = lote.map(f => ({ ...f, ...armarRegistro(f.d) }));

  const guardarLote = async () => {
    if (guardandoLote) return;
    if (!honorarios) { onNotify?.('Los precios todavía no cargan. Espera unos segundos y vuelve a guardar.', 'error'); return; }
    setGuardandoLote(true);
    const quedan = [];
    let guardadosOk = 0;
    let enTelefono = 0;
    let ultimo = null;
    let ultimoFolio = null;
    const dxNuevos = [];
    for (const fila of filasLote) {
      if (fila.faltan.length) { quedan.push(fila); continue; }
      const res = await guardarConsulta({ ...fila.datos, id: fila.id, fecha: fila.d.fecha || fechaVigente(), hora: nowHHMM() });
      if (res.enTelefono) enTelefono++;
      if (!res.success) { quedan.push({ ...fila, errorGuardar: res.error || 'No se pudo guardar.' }); continue; }
      guardadosOk++;
      setLote(l => l.filter(f => f.id !== fila.id)); // sale de la lista en cuanto queda guardado
      ultimo = res.data;
      if (!esSinFolio(fila.datos.folio)) ultimoFolio = fila.datos.folio;
      dxNuevos.push(...partesDiagnostico(fila.datos.diagnostico));
    }
    setGuardandoLote(false);
    const errores = new Map(quedan.map(f => [f.id, f.errorGuardar]));
    setLote(l => l.map(f => (errores.has(f.id) ? { ...f, errorGuardar: errores.get(f.id) } : f)));
    const sinRepetir = [...new Set(dxNuevos)].filter(x => !diagnosticosPrevios.includes(x));
    if (sinRepetir.length) setDiagnosticosPrevios(l => [...sinRepetir, ...l]);
    if (ultimoFolio) {
      localStorage.setItem(LAST_FOLIO_KEY, ultimoFolio);
      setFolioSugerido(nextFolio(ultimoFolio));
    }
    if (guardadosOk) {
      setGuardados(n => n + 1);
      onSaved?.(ultimo, false);
    }
    onNotify?.(guardadosOk
      ? `${guardadosOk} ${guardadosOk === 1 ? 'paciente guardado' : 'pacientes guardados'}${enTelefono ? ` (${enTelefono} en el teléfono por falta de señal; se envían solos)` : ''}${quedan.length ? `; ${quedan.length} por corregir en la lista` : ''}.`
      : 'No se guardó ninguno: corrige los que tienen aviso.');
  };

  // Pasa un paciente de la lista al formulario para completarlo a mano
  const corregirDeLote = (id) => {
    const fila = lote.find(f => f.id === id);
    if (!fila) return;
    resetForm();
    if (!fila.d.tipo && tipoLote) changeTipo(tipoLote);
    if (!fila.d.medico && medicoLote && !medicoFijo) setDoctorText(medicoLote);
    llenarFormulario(fila.d, { desdeCero: true });
    setLote(l => l.filter(f => f.id !== id));
    setTimeout(() => folioRef.current?.focus(), 0);
  };

  const removeProcedimiento = (index) => setProcedimientos(list => list.filter((_, i) => i !== index));
  // Precio de un procedimiento ya agregado, a mano (vacío = el del tabulador)
  const changePrecioProc = (index, value) => setProcedimientos(list => list.map((p, i) => {
    if (i !== index) return p;
    const o = typeof p === 'string' ? { clave: p } : p;
    return { ...o, monto: value };
  }));

  const save = async (estado = 'terminado') => {
    if (saving) return;
    setError('');
    if (!folio.trim()) { setError('Escribe el folio.'); folioRef.current?.focus(); return; }
    if (!paciente.trim()) { setError('Escribe el nombre del paciente.'); pacienteRef.current?.focus(); return; }
    if (!doctor) {
      setError(doctorText.trim()
        ? `"${doctorText.trim()}" no coincide con un solo médico del catálogo. Escribe más letras o elígelo de la lista.`
        : 'Escribe o elige al médico.');
      medicoRef.current?.focus();
      return;
    }
    if (!sexo) { setError('Marca el sexo del paciente: M masculino o F femenino.'); focusSexo(); return; }
    if (programacion && cirugiaOtra && (programacionMonto === null || programacionMonto === '')) { setError('Escribe el precio de la cirugía programada (opción OTRO).'); otraRef.current?.focus(); return; }
    if (!honorarios) { setError('Los precios todavía no cargan. Espera unos segundos y vuelve a guardar.'); return; }
    if (procPendiente) { setError('Elegiste un procedimiento pero no lo agregaste: toca Agregar, o déjalo en “Procedimiento…”.'); procRef.current?.focus(); return; }
    if (programacion && !cirugiaProgramada && (programacionMonto === null || programacionMonto === '') && pago.montoProgramacion <= 0) {
      setError('Elige la cirugía programada o escribe su precio.');
      progRef.current?.focus();
      return;
    }
    if (esSinPago(tipo) && pago.total <= 0) {
      setError('Sin tipo de pago solo se guarda con algún extra: programación de cirugía, sutura, procedimiento u hospitalización por día.');
      tipoRef.current?.focus();
      return;
    }
    if (!edad.trim()) { setError('Escribe la edad del paciente: años, o meses con M (por ejemplo 3M).'); edadRef.current?.focus(); return; }
    if (!validAmount(monto)) {
      setError(Number(monto) < 0
        ? `El total al médico no puede ser menor que los extras (${money(montoExtras)}).`
        : 'Escribe un monto válido para el tipo de pago, mayor o igual a 0.');
      montoRef.current?.focus();
      return;
    }

    const horaRegistro = isEdit ? editing.hora : nowHHMM();
    const datos = construirConsulta({
      folio,
      fecha: fechaVigente(),
      hora: horaRegistro,
      paciente,
      sexo,
      edad,
      diagnostico,
      doctor_name: doctor.full_name,
      visita,
      ...params,
      tipo,
      estado,
    });

    setSaving(true);
    const res = isEdit ? await updateConsulta(editing.id, datos) : await guardarConsulta(datos);
    setSaving(false);

    if (!res.success) {
      setError(isEdit && esErrorDeRed(res.error)
        ? 'Sin señal: el cambio no se guardó. Inténtalo de nuevo cuando haya señal.'
        : res.error || 'No se pudo guardar.');
      focusFolio();
      return;
    }

    // Los diagnósticos nuevos se sugieren desde ya (en la base los guarda el trigger)
    const nuevos = partesDiagnostico(datos.diagnostico).filter(d => !diagnosticosPrevios.includes(d));
    if (nuevos.length) {
      setDiagnosticosPrevios(lista => [...nuevos, ...lista]);
    }
    const folioTexto = esSinFolio(datos.folio) ? 'Registro sin folio' : `Folio ${datos.folio}`;
    if (isEdit) {
      onNotify?.(estado === 'pendiente'
        ? `${folioTexto} sigue pendiente.`
        : esPendiente(editing) ? `${folioTexto} terminado, ${money(datos.total)} al médico.` : `${folioTexto} corregido.`);
      onSaved?.(res.data, true);
      return;
    }

    onNotify?.(res.enTelefono
      ? `Sin señal: ${folioTexto} quedó guardado en el teléfono y se envía solo cuando haya señal.`
      : estado === 'pendiente'
        ? `${folioTexto} quedó pendiente. Termínalo cuando se vaya el paciente.`
        : `${folioTexto} guardado, ${money(datos.total)} al médico.`);
    // "Sin folio" no cambia el consecutivo sugerido
    if (!esSinFolio(datos.folio)) {
      localStorage.setItem(LAST_FOLIO_KEY, datos.folio);
      setFolioSugerido(nextFolio(datos.folio));
    }
    // Se conservan fecha y médico para capturar el siguiente más rápido
    setDoctorText(doctor.full_name);
    if (fechaFija && fechaElegida) setFecha(datos.fecha); // sigue vigente mientras se use
    resetForm();
    setGuardados(n => n + 1);
    setHora(nowHHMM());
    onSaved?.(res.data, false);
    focusFolio();
  };

  const toggle = (setter, on, ref) => {
    setter(on);
    if (on && ref) setTimeout(() => ref.current?.focus(), 0);
  };

  // Atajos (activos mientras el formulario está en pantalla)
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const alt = e.altKey && !mod;
      const key = e.key.toLowerCase();
      if (mod && (e.key === 'Enter' || key === 's')) { e.preventDefault(); save(); }
      else if (alt && key === 'v') { e.preventDefault(); setVisita(v => (v === 'primera_vez' ? 'subsecuente' : 'primera_vez')); }
      else if (alt && key === 't') { e.preventDefault(); tipoRef.current?.focus(); }
      else if (alt && key === 'm') { e.preventDefault(); montoRef.current?.focus(); montoRef.current?.select(); }
      else if (alt && key === 'c') { e.preventDefault(); toggle(setProgramacion, !programacion, progRef); }
      else if (alt && key === 's') { e.preventDefault(); toggle(setSutura, !sutura, puntosRef); }
      else if (alt && key === 'p') { e.preventDefault(); procRef.current?.focus(); }
      else if (alt && key === 'h') { e.preventDefault(); if (tipo === 'hospitalizacion') diasRef.current?.focus(); else toggle(setHosp, !hosp, diasRef); }
      else if (alt && key === 'f') { e.preventDefault(); toggleSinFolio(); }
      else if (alt && key === 'e') { e.preventDefault(); save('pendiente'); }
      else if (e.key === 'F2') { e.preventDefault(); focusFolio(); }
      else if (e.key === 'Escape' && formRef.current?.contains(document.activeElement)) {
        // con una lista de sugerencias abierta, Esc solo la cierra (Combobox detiene el evento)
        e.preventDefault();
        if (isEdit || preset) onCancel?.();
        else { resetForm(); focusFolio(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const focusSexo = () => {
    const radios = sexoRef.current?.querySelectorAll('input');
    if (!radios?.length) return;
    ([...radios].find(r => r.checked) || radios[0]).focus();
  };

  // Enter avanza por folio, fecha, paciente, médico, sexo y diagnóstico; en diagnóstico y los demás campos guarda
  const order = [folioRef, fechaRef, pacienteRef, medicoRef, sexoRef, edadRef, diagnosticoRef];
  const handleFormKeyDown = (e) => {
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    // Enter en el selector agrega el procedimiento; con OTRO pasa al precio, y Enter en el precio lo agrega
    if (e.target === procRef.current) { if (procPendiente === PROC_OTRO) otroNombreRef.current?.focus(); else addProcedimiento(); return; }
    if (e.target === otroNombreRef.current) { otroProcRef.current?.focus(); return; }
    if (e.target === otroProcRef.current) { addProcedimiento(); return; }
    if (e.target.dataset?.precioProc !== undefined) return; // precio de un procedimiento agregado: no guarda
    if (e.target === folioRef.current && !folio.trim() && folioSugerido) setFolio(folioSugerido);
    if (e.target === medicoRef.current && doctor) setDoctorText(doctor.full_name);
    const i = order.findIndex(r => r.current === e.target || r.current?.contains(e.target));
    if (i >= 0 && i < order.length - 1) {
      const nextRef = order[i + 1];
      if (nextRef === sexoRef) { focusSexo(); return; }
      const next = nextRef.current;
      next.focus();
      if (next.select && next.type !== 'date') next.select();
      return;
    }
    save();
  };

  // En los cuadritos de sexo: M = masculino, F = femenino
  const handleSexoKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'm' || k === 'f') { e.preventDefault(); setSexo(k.toUpperCase()); }
  };

  // Fecha: H = hoy, - = día anterior, + = día siguiente
  const handleFechaKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'h') { e.preventDefault(); setFecha(today); }
    else if (k === '-' || k === 'subtract') { e.preventDefault(); setFecha(addDays(fecha, -1)); }
    else if ((k === '+' || k === 'add') && fecha < today) { e.preventDefault(); setFecha(addDays(fecha, 1)); }
  };

  const desglose = [
    pago.montoProgramacion > 0 && `${money(pago.montoProgramacion)} programación`,
    pago.montoSutura > 0 && `${money(pago.montoSutura)} sutura`,
    pago.montoProcedimientos > 0 && `${money(pago.montoProcedimientos)} procedimientos`,
    pago.montoDiasHosp > 0 && `${money(pago.montoDiasHosp)} hospitalización por día`,
  ].filter(Boolean);

  return (
    <form ref={formRef} className={`panel capture-form ${isEdit ? 'is-editing' : ''}`} data-dictado={dictados.join(' ') || undefined} onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={handleFormKeyDown} onInput={() => { tocadoRef.current = true; }} noValidate>
      {!isEdit && banner && <div className="edit-banner add-banner"><strong>{banner}</strong></div>}
      {isEdit && (
        <div className="edit-banner">
          <strong>{eraPendiente ? 'Pendiente' : 'Editando'} folio {editing.folio}</strong>
          <span className="muted">
            Capturado a las <span className="num">{editing.hora?.slice(0, 5)}</span>.{' '}
            {eraPendiente
              ? 'Confirma el tipo de pago (corta estancia u hospitalización) y pulsa Terminar cuando se vaya el paciente.'
              : 'Los extras se recalculan con los montos vigentes.'}
          </span>
        </div>
      )}

      <DictadoButton key={guardados} onTexto={aplicarDictado} revisando={revisandoIA} sueltos={sueltos} faltan={lote.length ? [] : faltanDictar} />
      {sugerenciaIA && (
        <div className="ia-sugerencia" role="status">
          <span>La IA entendió algo distinto en: <strong>{sugerenciaIA.campos.join(', ')}</strong>. No lo cambié porque ya editaste.</span>
          <button type="button" className="btn btn-sm btn-primary" onClick={aplicarSugerenciaIA}>Usar lo de la IA</button>
          <button type="button" className="btn btn-sm" onClick={() => setSugerenciaIA(null)}>Dejarlo así</button>
        </div>
      )}
      {lote.length > 0 && (
        <LoteDictado
          filas={filasLote.map(f => ({
            id: f.id,
            texto: f.texto,
            folio: esSinFolio(f.datos.folio) ? 'Sin folio' : f.datos.folio || '¿folio?',
            paciente: f.datos.paciente || '¿nombre?',
            detalle: [
              f.datos.fecha !== today && fechaCorta(f.datos.fecha),
              f.datos.sexo && SEXO_LABELS[f.datos.sexo],
              f.datos.edad && (f.datos.edad.endsWith('M') ? `${parseInt(f.datos.edad, 10)} meses` : `${f.datos.edad} años`),
              f.datos.diagnostico,
              f.datos.visita === 'subsecuente' && 'Subsecuente',
              TIPO_LABELS[f.datos.tipo],
              f.datos.puntos_sutura > 0 && `Sutura ${f.datos.puntos_sutura}`,
              f.datos.dias_hospitalizacion > 0 && `${f.datos.dias_hospitalizacion} ${f.datos.dias_hospitalizacion === 1 ? 'día' : 'días'} hosp.`,
              ...f.datos.procedimientos.map(x => x.nombre),
              f.datos.doctor_name,
            ].filter(Boolean).join(' · '),
            total: money(f.datos.total),
            faltan: f.faltan,
            errorGuardar: f.errorGuardar,
          }))}
          tipo={tipoDeLote}
          tipos={[...TIPOS_PAGO, SIN_PAGO].map(t => ({ value: t, label: TIPO_LABELS[t] }))}
          onTipo={setTipoLote}
          medicos={medicoFijo ? null : activeDoctors.map(x => x.full_name)}
          medico={medicoLote ?? doctor?.full_name ?? ''}
          onMedico={(v) => setMedicoLote(v || null)}
          guardando={guardandoLote}
          onGuardar={guardarLote}
          onCorregir={corregirDeLote}
          onQuitar={(id) => setLote(l => l.filter(f => f.id !== id))}
          onDescartar={() => { if (window.confirm(`¿Descartar los ${lote.length} pacientes dictados sin guardarlos?`)) setLote([]); }}
        />
      )}

      <div className="capture-grid">
        <div className="form-group is-required">
          <label className="form-label" htmlFor="cap-folio">
            Folio
            <button type="button" className={`link-btn sin-folio-btn ${sinFolio ? 'on' : ''}`} onClick={toggleSinFolio}
              aria-pressed={sinFolio} aria-keyshortcuts="Alt+F" title="Alt+F">
              {sinFolio ? 'Poner folio' : 'Sin folio'}
            </button>
          </label>
          <input id="cap-folio" ref={folioRef} className={`form-input num ${sinFolio ? 'is-sin-folio' : ''}`} value={folio}
            onChange={(e) => setFolio(e.target.value)} readOnly={sinFolio}
            placeholder={folioSugerido ? `${folioSugerido} con Enter` : ''}
            aria-keyshortcuts="F2" autoComplete="off" required />
        </div>

        <div className="form-group is-required">
          <label className="form-label" htmlFor="cap-fecha">Fecha</label>
          <input id="cap-fecha" ref={fechaRef} type="date" className="form-input num" value={fecha} max={today}
            onChange={(e) => setFecha(e.target.value || today)} onKeyDown={handleFechaKeyDown}
            title="H: hoy, −: día anterior, +: día siguiente" aria-describedby={fecha !== today ? 'cap-fecha-aviso' : undefined} required />
          {fecha !== today && !isEdit && (
            <span id="cap-fecha-aviso" className="form-hint fecha-aviso">
              No es hoy; se queda para los siguientes.
              <button type="button" className="link-btn" onClick={() => setFecha(today)}>Volver a hoy</button>
            </span>
          )}
        </div>

        <div className="form-group is-required">
          <label className="form-label" htmlFor="cap-paciente">Nombre del paciente</label>
          <input id="cap-paciente" ref={pacienteRef} className="form-input" value={paciente}
            onChange={(e) => setPaciente(e.target.value)} autoComplete="off" required />
        </div>

        <div className="form-group is-required">
          <label className="form-label" htmlFor="cap-medico">
            Médico
            {doctor && normalize(doctorText) !== normalize(doctor.full_name) && <span className="doctor-match">{doctor.full_name}</span>}
          </label>
          {medicoFijo ? (
            <input id="cap-medico" ref={medicoRef} className="form-input" value={medicoFijo} readOnly
              title="Tus registros siempre van a tu nombre" />
          ) : (
            <Combobox id="cap-medico" inputRef={medicoRef} className={doctorHint ? 'is-invalid' : ''}
              value={doctorText} onChange={setDoctorText}
              options={activeDoctors.map(d => ({ value: d.full_name, hint: d.specialty }))}
              onBlur={() => { if (doctor) setDoctorText(doctor.full_name); }}
              onFocus={(e) => e.target.select()} placeholder="Escribe parte del nombre" required />
          )}
        </div>

        {/* Datos clínicos del paciente: sexo, edad y diagnóstico en su propia franja */}
        <div className="capture-clinico">
          <fieldset className="capture-sexo is-required" ref={sexoRef} onKeyDown={handleSexoKeyDown}>
            <legend className="form-label">Sexo</legend>
            <div className="sexo-row">
              {Object.entries(SEXO_LABELS).map(([v, label]) => (
                <label key={v} className={`sexo-option ${sexo === v ? 'checked' : ''}`} title={`${label} (tecla ${v})`}>
                  <input type="radio" name={`cap-sexo-${editing?.id || 'nueva'}`} value={v} checked={sexo === v}
                    onChange={() => setSexo(v)} aria-label={label} />
                  <span className="sexo-check" aria-hidden="true" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-group capture-edad is-required">
            <label className="form-label" htmlFor="cap-edad">Edad</label>
            <input id="cap-edad" ref={edadRef} className="form-input num" value={edad} maxLength={8}
              onChange={(e) => setEdad(e.target.value.toUpperCase())} autoComplete="off"
              placeholder="Años" title="En años; para bebés, meses con M (por ejemplo 3M)" />
          </div>

          <div className="form-group capture-diagnostico">
            <label className="form-label" htmlFor="cap-diagnostico">
              Diagnóstico
              <span className="auto-note">varios, separados con +</span>
            </label>
            <Combobox id="cap-diagnostico" inputRef={diagnosticoRef} className="diagnostico-input" value={diagnostico}
              onChange={(v) => setDiagnostico(v.toUpperCase())} separator="+"
              options={diagnosticosPrevios.map(d => ({ value: d }))} placeholder="Ej. FARINGOAMIGDALITIS" />
          </div>
        </div>

        <fieldset className="capture-visita is-required">
          <legend className="form-label">Visita</legend>
          <div className="radio-row">
            {Object.entries(VISITA_LABELS).map(([v, label]) => (
              <label key={v} className="radio" title="Alt+V">
                <input type="radio" name={`cap-visita-${editing?.id || 'nueva'}`} value={v} checked={visita === v} onChange={() => setVisita(v)} aria-keyshortcuts="Alt+V" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="form-group capture-tipo-field is-required">
          <label className="form-label" htmlFor="cap-tipo">
            Tipo de pago
          </label>
          <select id="cap-tipo" ref={tipoRef} className="form-select" value={tipo} onChange={(e) => changeTipo(e.target.value)} aria-keyshortcuts="Alt+T">
            {TIPOS_PAGO.map(t => (
              <option key={t} value={t}>
                {TIPO_LABELS[t]}
              </option>
            ))}
            <option value={SIN_PAGO}>{TIPO_LABELS[SIN_PAGO]} (solo extras)</option>
          </select>
          {TIPO_NOTAS[tipo] && <span className="form-hint">{TIPO_NOTAS[tipo]}</span>}
        </div>

        {!esSinPago(tipo) && <div className="form-group capture-monto">
          <label className="form-label" htmlFor="cap-monto">
            Pago por {TIPO_LABELS[tipo].toLowerCase()}
            {montoEditado && <button type="button" className="link-btn" onClick={() => setMontoManual(null)}>usar {money(pago.baseSugerida)}</button>}
          </label>
          <input id="cap-monto" ref={montoRef} type="number" min="0" step="0.01" inputMode="decimal"
            className={`form-input num ${montoEditado ? 'is-edited' : ''}`} value={monto}
            onChange={(e) => setMontoManual(e.target.value)} onFocus={(e) => e.target.select()} aria-keyshortcuts="Alt+M" />
          {pago.anulaConsulta && montoManual === null && (
            <span className="form-hint rule-note">A partir del {PUNTOS_SIN_CONSULTA}.º punto de sutura no se paga la consulta.</span>
          )}
        </div>}

        <fieldset className="capture-extras">
          <legend className="form-label">Extras</legend>
          <div className="extras-row">
            <span className="check-group">
              <label className="check" title="Alt+C">
                <input type="checkbox" checked={programacion} aria-keyshortcuts="Alt+C"
                  onChange={(e) => { setProgramacion(e.target.checked); if (e.target.checked) setTimeout(() => progRef.current?.focus(), 0); }} />
                Programación de cirugía
              </label>
              {programacion && (
                // La cirugía del tabulador llena el precio (se puede cambiar); en la nómina sale como PROGRAMACION DE CIRUGIA
                <>
                  <select ref={progRef} className="form-select sm cirugia-select" value={cirugiaOtra ? OTRA_CIRUGIA : cirugiaProgramada} data-precio-proc=""
                    onChange={(e) => {
                      const nombre = e.target.value;
                      if (nombre === OTRA_CIRUGIA) {
                        // Otro: solo el precio, a mano
                        setCirugiaOtra(true);
                        setCirugiaProgramada('');
                        setProgramacionMonto('');
                        setTimeout(() => otraRef.current?.focus(), 0);
                        return;
                      }
                      setCirugiaOtra(false);
                      setCirugiaProgramada(nombre);
                      const cx = CIRUGIAS_PROGRAMADAS.find(x => x.nombre === nombre);
                      if (cx) setProgramacionMonto(String(cx.monto));
                    }}
                    aria-label="Cirugía programada" title="Elige la cirugía para llenar el precio">
                    <option value="">Cirugía…</option>
                    {CIRUGIAS_PROGRAMADAS.map(x => <option key={x.nombre} value={x.nombre}>{x.nombre}, {money(x.monto)}</option>)}
                    <option value={OTRA_CIRUGIA}>OTRO (no está en la lista)</option>
                  </select>
                  <span className="proc-precio">
                    <span aria-hidden="true">$</span>
                    <input ref={otraRef} type="number" min="0" step="0.01" inputMode="decimal" className="num" data-precio-proc=""
                      value={programacionMonto ?? String(pago.montoProgramacion)}
                      onChange={(e) => setProgramacionMonto(e.target.value)} onFocus={(e) => e.target.select()}
                      aria-label="Precio de la programación de cirugía" title="Precio de esta cirugía programada; se puede cambiar" />
                  </span>
                </>
              )}
            </span>

            <span className="check-group">
              <label className="check" title="Alt+S">
                <input type="checkbox" checked={sutura} onChange={(e) => toggle(setSutura, e.target.checked, puntosRef)} aria-keyshortcuts="Alt+S" />
                Puntos de sutura
              </label>
              {sutura && (
                <>
                  <select ref={puntosRef} className="form-select sm num puntos-select" value={puntos} onChange={(e) => setPuntos(Number(e.target.value))} aria-label="Número de puntos de sutura">
                    {Array.from({ length: MAX_PUNTOS_SUTURA }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} {n === 1 ? 'punto' : 'puntos'}</option>)}
                  </select>
                  <span className="muted num">{money(pago.montoSutura)}</span>
                </>
              )}
            </span>

            {tipo === 'hospitalizacion' ? (
              // Ingreso hospitalario: el primer día lo cubre el ingreso; cada día extra se paga aparte
              <span className="check-group">
                <label className="check" htmlFor="cap-dias-estancia" title="Alt+H">Días que estuvo</label>
                <select id="cap-dias-estancia" ref={diasRef} className="form-select sm num puntos-select" value={diasEstancia}
                  onChange={(e) => setDiasEstancia(Number(e.target.value))} aria-keyshortcuts="Alt+H">
                  {Array.from({ length: MAX_DIAS_HOSP + 1 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} {n === 1 ? 'día' : 'días'}</option>)}
                </select>
                <span className="muted num">
                  {diasEstancia > 1
                    ? `${diasEstancia - 1} ${diasEstancia - 1 === 1 ? 'día extra' : 'días extra'} × ${money(honorarios?.dia_hospitalizacion)} = ${money(pago.montoDiasHosp)}`
                    : 'sin días extra'}
                </span>
              </span>
            ) : (
              <span className="check-group">
                <label className="check" title="Alt+H">
                  <input type="checkbox" checked={hosp} onChange={(e) => toggle(setHosp, e.target.checked, diasRef)} aria-keyshortcuts="Alt+H" />
                  Hospitalización por día
                </label>
                {hosp && (
                  <>
                    <select ref={diasRef} className="form-select sm num puntos-select" value={dias} onChange={(e) => setDias(Number(e.target.value))} aria-label="Días de hospitalización">
                      {Array.from({ length: MAX_DIAS_HOSP }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} {n === 1 ? 'día' : 'días'}</option>)}
                    </select>
                    <span className="muted num">{money(pago.montoDiasHosp)}</span>
                  </>
                )}
              </span>
            )}

            <span className="check-group proc-group">
              <select ref={procRef} className="form-select sm" value={procPendiente}
                onChange={(e) => { setProcPendiente(e.target.value); if (e.target.value === PROC_OTRO) setTimeout(() => otroNombreRef.current?.focus(), 0); }}
                aria-label="Procedimiento" aria-keyshortcuts="Alt+P" title="Alt+P, Enter para agregar">
                <option value="">Procedimiento…</option>
                {PROCEDIMIENTOS.map(p => (
                  <option key={p.clave} value={p.clave}>{p.nombre}, {money(honorarios?.[procKey(p.clave)] ?? p.monto)}</option>
                ))}
                <option value={PROC_OTRO}>OTRO (escribe nombre y precio)</option>
              </select>
              {procPendiente === PROC_OTRO && (
                // Otro: procedimiento que no está en la lista; se escribe el nombre y el precio
                <>
                <input ref={otroNombreRef} className="form-input sm otro-nombre" value={otroNombre} data-otro-proc=""
                  onChange={(e) => setOtroNombre(e.target.value)} placeholder="Nombre del procedimiento"
                  aria-label="Nombre del otro procedimiento" title="Enter para pasar al precio" />
                <span className="proc-precio">
                  <span aria-hidden="true">$</span>
                  <input ref={otroProcRef} type="number" min="0" step="0.01" inputMode="decimal" className="num" data-otro-proc=""
                    value={otroPrecio} onChange={(e) => setOtroPrecio(e.target.value)} placeholder="Precio"
                    aria-label="Precio del otro procedimiento" title="Enter para agregar" />
                </span>
                </>
              )}
              <button type="button" className="btn" onClick={addProcedimiento} disabled={!procPendiente}>Agregar</button>
            </span>
          </div>

          {hosp && tipo !== 'hospitalizacion' && (
            <p className="form-hint rule-note">
              Solo si el ingreso lo captó el médico de guardia. No aplica a pacientes de médicos externos, del Dr. López Victoria ni a pacientes quirúrgicos.
            </p>
          )}

          {procedimientos.length > 0 && (
            <ul className="proc-list" aria-label="Procedimientos agregados">
              {pago.procedimientosDetalle.map((p, i) => (
                <li key={`${p.clave}-${i}`}>
                  {p.nombre}
                  <span className="proc-precio">
                    <span aria-hidden="true">$</span>
                    <input type="number" min="0" step="0.01" inputMode="decimal" className="num" data-precio-proc=""
                      value={typeof procedimientos[i] === 'object' && procedimientos[i].monto !== undefined ? procedimientos[i].monto : p.monto}
                      onChange={(e) => changePrecioProc(i, e.target.value)} onFocus={(e) => e.target.select()}
                      aria-label={`Precio de ${p.nombre}`} title="Precio; se puede cambiar" />
                  </span>
                  <button type="button" className="chip-remove" onClick={() => removeProcedimiento(i)} aria-label={`Quitar ${p.nombre}`}>
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        <div className="capture-total" aria-live="polite">
          <label className="form-label" htmlFor="cap-total">Total al médico</label>
          <span className="total-input-wrap">
            <span className="total-currency" aria-hidden="true">$</span>
            <input id="cap-total" type="number" min="0" step="0.01" inputMode="decimal"
              className={`form-input num total-input ${montoEditado ? 'is-edited' : ''} ${totalBajo ? 'is-invalid' : ''}`}
              value={totalDraft ?? String(pago.total)}
              onChange={(e) => changeTotal(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => setTotalDraft(null)}
              title="Al cambiar el total se ajusta el pago por el tipo; los extras no cambian" />
          </span>
          {totalBajo && <span className="form-hint rule-note">No puede ser menor que los extras, {money(montoExtras)}.</span>}
          {desglose.length > 0 && (
            <span className="muted capture-breakdown num">
              {esSinPago(tipo) ? desglose.join(' + ') : `${money(pago.base)} ${TIPO_LABELS[tipo].toLowerCase()} + ${desglose.join(' + ')}`}
            </span>
          )}
        </div>

        <div className="capture-submit">
          {(isEdit || preset) && <button type="button" className="btn btn-lg" onClick={onCancel}>Cancelar</button>}
          <button type="button" className="btn btn-lg btn-pendiente" disabled={saving} onClick={() => save('pendiente')}
            aria-keyshortcuts="Alt+E" title="El paciente sigue en la clínica (Alt+E)">
            <Hourglass size={15} aria-hidden="true" />
            {eraPendiente ? 'Sigue pendiente' : 'Dejar pendiente'}
          </button>
          <button type="submit" className={`btn btn-primary btn-lg ${eraPendiente ? 'btn-terminar' : ''}`} disabled={saving} aria-keyshortcuts="Control+Enter" title={`${MOD}+Enter`}>
            {saving ? 'Guardando…' : eraPendiente ? 'Terminar' : isEdit ? 'Guardar cambios' : 'Guardar'}
          </button>
        </div>
      </div>

      <div className="capture-foot">
        {error ? (
          <p className="form-error" role="alert"><AlertCircle size={14} /> {error}</p>
        ) : (
          <p className="form-hint">
            Siempre empieza en consulta general; si fue nocturna, elígela o dila al dictar. Los montos también se pueden cambiar.
          </p>
        )}
        <ul className="shortcuts" aria-label="Atajos de teclado">
          <li className="req-legend"><span className="req-dot" aria-hidden="true" /> En verde, obligatorios</li>
          <li><kbd>Enter</kbd> siguiente campo, guarda desde Diagnóstico</li>
          <li>En sexo: <kbd>M</kbd> masculino, <kbd>F</kbd> femenino</li>
          <li><kbd>{MOD}</kbd>+<kbd>Enter</kbd> guardar, <kbd>Alt</kbd>+<kbd>E</kbd> dejar pendiente</li>
          <li><kbd>Esc</kbd> {isEdit ? 'cancelar' : 'limpiar'}</li>
          <li><kbd>F2</kbd> folio, <kbd>Alt</kbd>+<kbd>F</kbd> sin folio</li>
          <li><kbd>Alt</kbd>+<kbd>V</kbd> visita, <kbd>Alt</kbd>+<kbd>T</kbd> tipo, <kbd>Alt</kbd>+<kbd>M</kbd> monto</li>
          <li><kbd>Alt</kbd>+<kbd>C</kbd> programación, <kbd>Alt</kbd>+<kbd>S</kbd> sutura, <kbd>Alt</kbd>+<kbd>H</kbd> hosp. por día, <kbd>Alt</kbd>+<kbd>P</kbd> procedimiento</li>
          <li>En fecha: <kbd>H</kbd> hoy, <kbd>−</kbd> <kbd>+</kbd> día</li>
        </ul>
      </div>
    </form>
  );
}
