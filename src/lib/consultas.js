// ================================================================
// Captura de consultas y turnos para la nómina de médicos
// Basado en "Honorarios médico general 2026 (50 %)" y en el formato
// de nómina semanal de la clínica.
//
// Reglas del tabulador:
// - Consulta general de 07:00 a 21:59; nocturna de 22:00 a 06:59 (la decide la hora).
// - Sutura: $55 por punto; a partir del 5.º punto no se paga la consulta.
// - Hospitalización por día: $150 cada 24 h, solo si el ingreso lo captó el
//   médico de guardia (no externos, no pacientes del Dr. López Victoria,
//   no pacientes quirúrgicos).
// - Turnos de 24 h: se pueden registrar cualquier día (la clínica los paga
//   todos los días, aunque el tabulador mencione lunes, miércoles, viernes y sábado).
// - Los montos se congelan al capturar.
// ================================================================
import { getClient } from './supabase';
import { recordar, recordado } from './recordar';

const DEMO_KEY = 'elrosario_demo_consultas';
const TURNOS_KEY = 'elrosario_demo_turnos';
const FEES_KEY = 'elrosario_demo_honorarios';

export const NIGHT_START = 22; // 22:00
export const NIGHT_END = 7;    // hasta 06:59

/** 'nocturna' si la hora (HH:MM) cae entre 22:00 y 06:59; si no, 'general'. */
export const detectTipo = (hhmm) => {
  const hour = Number(String(hhmm).slice(0, 2));
  return hour >= NIGHT_START || hour < NIGHT_END ? 'nocturna' : 'general';
};

export const HORARIO_LABELS = {
  general: 'de 07:00 a 21:59',
  nocturna: 'de 22:00 a 06:59',
};

/** Tipos de pago, en el orden en que aparecen en la captura. */
export const TIPOS_PAGO = ['general', 'nocturna', 'corta_estancia', 'hospitalizacion', 'cirugia_programada', 'ingreso_programado', 'ayudantia'];

/**
 * Sin tipo de pago: el registro solo paga extras (por ejemplo, la programación de
 * cirugía que detectó el médico en un paciente que ya estaba ingresado).
 * No va en TIPOS_PAGO porque no tiene honorario configurable.
 */
export const SIN_PAGO = 'sin_pago';
export const esSinPago = (tipo) => tipo === SIN_PAGO;

export const TIPO_LABELS = {
  sin_pago: 'Sin tipo de pago',
  general: 'Consulta general',
  nocturna: 'Consulta nocturna',
  corta_estancia: 'Corta estancia',
  hospitalizacion: 'Ingreso hospitalario',
  cirugia_programada: 'Cirugía programada',
  ingreso_programado: 'Ingreso programado',
  ayudantia: 'Ayudantía',
};

/** Texto del servicio como aparece en la nómina de la clínica. */
export const SERVICIO_NOMINA = {
  general: 'CONSULTA GENERAL',
  nocturna: 'CONSULTA NOCTURNA',
  corta_estancia: 'CE',
  hospitalizacion: 'HOSPITALIZACION',
  cirugia_programada: 'CX PROGRAMADA',
  ingreso_programado: 'INGRESO PROGRAMADO',
  ayudantia: 'AYUDANTIA',
};

export const TIPO_NOTAS = {
  sin_pago: 'Solo se pagan los extras (por ejemplo, programación de cirugía de un paciente ya ingresado).',
  hospitalizacion: 'Ingreso captado en consulta o por el médico de hospitalización.',
  cirugia_programada: 'Ingreso programado de cirugía.',
  ingreso_programado: 'Ingreso programado (cirugías y rentas).',
  ayudantia: 'Ayudantía en cirugía.',
};

export const VISITA_LABELS = { primera_vez: 'Primera vez', subsecuente: 'Subsecuente' };

/** Sexo del paciente: M (masculino) o F (femenino). */
export const SEXO_LABELS = { M: 'Masculino', F: 'Femenino' };

export const isConsulta = (tipo) => tipo === 'general' || tipo === 'nocturna';

export const MAX_PUNTOS_SUTURA = 25;
export const PUNTOS_SIN_CONSULTA = 5;
export const MAX_DIAS_HOSP = 30;

/** Procedimientos del tabulador. */
export const PROCEDIMIENTOS = [
  { clave: 'reanimacion', nombre: 'Reanimación cardiopulmonar (segundo reanimador)', monto: 500 },
  { clave: 'reanimacion_intubacion', nombre: 'Reanimación + intubación endotraqueal', monto: 1200 },
  { clave: 'lavado_oidos_1', nombre: 'Lavado de oídos (1)', monto: 90 },
  { clave: 'lavado_oidos_2', nombre: 'Lavado de oídos (2)', monto: 140 },
  { clave: 'retiro_una', nombre: 'Retiro de uña', monto: 150 },
  { clave: 'retiro_diu', nombre: 'Retiro de DIU', monto: 250 },
  { clave: 'lavado_ocular', nombre: 'Lavado ocular', monto: 125 },
  { clave: 'sonda_foley', nombre: 'Colocación de sonda Foley', monto: 100 },
  { clave: 'tapon_nasal', nombre: 'Tapón nasal', monto: 75 },
  { clave: 'col_dispositivo', nombre: 'Colocación de dispositivo', monto: 250 },
  { clave: 'col_implante', nombre: 'Colocación de implante', monto: 250 },
  { clave: 'retiro_implante', nombre: 'Retiro de implante', monto: 250 },
  { clave: 'certificado_laboral', nombre: 'Certificado laboral', monto: 100 },
  { clave: 'certificado_medico', nombre: 'Certificado médico', monto: 75 },
  { clave: 'paracentesis', nombre: 'Paracentesis', monto: 500 },
  { clave: 'ferula', nombre: 'Colocación de férula', monto: 350 },
];
/**
 * "HONORARIOS PROGRAMACIÓN DE CIRUGÍAS" del tabulador 2026 (pág. 8), con los nombres
 * tal como vienen. Solo sirve para llenar el precio al marcar Programación de cirugía;
 * en la nómina sale como PROGRAMACION DE CIRUGIA. El precio se puede cambiar.
 */
export const CIRUGIAS_PROGRAMADAS = [
  { nombre: "AMEU", monto: 600 },
  { nombre: "AMPUTACION", monto: 1100 },
  { nombre: "APENDICECTOMIA", monto: 1100 },
  { nombre: "CESAREA", monto: 1100 },
  { nombre: "CIRCUNCISIÓN", monto: 600 },
  { nombre: "COLECISTECTOMÍA LAPAROSCOPICA", monto: 1100 },
  { nombre: "COLOCACIÓN DE CATETER JJ", monto: 1100 },
  { nombre: "COLOCACIÓN DE CATETER MAHURKAR", monto: 600 },
  { nombre: "COLOCACIÓN DE CATETER TENKHOFF", monto: 1100 },
  { nombre: "COLONOSCOPIA", monto: 600 },
  { nombre: "COLPOPERINO PLASTIA", monto: 1100 },
  { nombre: "CRIPTORQUIDEA", monto: 600 },
  { nombre: "DRENAJE DE ABSCESO", monto: 600 },
  { nombre: "ELECTROCIRUGÍA", monto: 600 },
  { nombre: "EMBARAZO ECTÓPICO", monto: 1100 },
  { nombre: "ENDOSCOPIA", monto: 600 },
  { nombre: "ESPLENECTOMIA", monto: 1100 },
  { nombre: "EXCERSIS DE LIPOMA", monto: 600 },
  { nombre: "FASCIOTOMIA", monto: 1100 },
  { nombre: "FISTULA ANAL", monto: 600 },
  { nombre: "FISTULERECTOMIA", monto: 600 },
  { nombre: "HEMORREIDOCTOMIA", monto: 600 },
  { nombre: "HERNIA HIATAL", monto: 1100 },
  { nombre: "HISTERCTOMÍA", monto: 1100 },
  { nombre: "LAPAROTOMIA EXPLORATORIA", monto: 1100 },
  { nombre: "LIGADURA DE VARICES ESOFAGICAS", monto: 600 },
  { nombre: "LUI", monto: 600 },
  { nombre: "NEFRECTOMIA", monto: 1100 },
  { nombre: "ORQUIECTOMÍA", monto: 600 },
  { nombre: "PARTO", monto: 1100 },
  { nombre: "PLASTIA DE PARED", monto: 1100 },
  { nombre: "PLASTIA INGUINAL", monto: 1100 },
  { nombre: "PLASTIA UMBILICAL", monto: 1100 },
  { nombre: "QUISTE OVARICO", monto: 1100 },
  { nombre: "RESECCIÓN DE QUISTE VIA LAPARO", monto: 1100 },
];

export const procKey = (clave) => `proc_${clave}`;
export const procedimientoNombre = (clave) => PROCEDIMIENTOS.find(p => p.clave === clave)?.nombre || clave;

/** Cirugía guardada como procedimiento (registros anteriores); hoy se usa Programación de cirugía con su precio. */
export const PROC_CIRUGIA = 'cirugia';
export const esCirugiaProc = (p) => p?.clave === PROC_CIRUGIA;

/**
 * Turnos de guardia, como en la nómina: TURNO (quién) y GUARDIA (cuál).
 */
export const TURNOS = [
  { clave: 'turno_matutino', nombre: 'Médico de guardia, matutino (09:00 a 21:00)', turno: 'MEDICO DE GUARDIA', guardia: 'MATUTINO', monto: 200 },
  { clave: 'turno_nocturno', nombre: 'Médico de guardia, nocturno (21:00 a 09:00)', turno: 'MEDICO DE GUARDIA', guardia: 'NOCTURNO', monto: 250 },
  { clave: 'turno_24h', nombre: 'Médico de guardia, 24 h', turno: 'MEDICO DE GUARDIA', guardia: '24 HRS', monto: 300 },
  { clave: 'turno_hosp_24h', nombre: 'Médico de hospitalización, 24 h', turno: 'MEDICO DE HOSPITALIZACION', guardia: '24 HRS', monto: 1500 },
  { clave: 'turno_apoyo', nombre: 'Médico de apoyo', turno: 'MEDICO DE APOYO', guardia: 'APOYO', monto: 300 },
];
/** Rol del médico en el turno y guardias que puede cubrir (rol + guardia definen el concepto y su precio). */
export const ROLES_TURNO = [
  { clave: 'guardia', nombre: 'Médico de guardia' },
  { clave: 'apoyo', nombre: 'Médico de apoyo' },
  { clave: 'hospitalizacion', nombre: 'Médico de hospitalización' },
];
export const GUARDIAS = [
  { clave: 'MATUTINO', nombre: 'Matutino (09:00 a 21:00)' },
  { clave: 'NOCTURNO', nombre: 'Nocturno (21:00 a 09:00)' },
  { clave: '24 HRS', nombre: '24 h' },
];
const TURNO_POR_ROL = {
  guardia: { MATUTINO: 'turno_matutino', NOCTURNO: 'turno_nocturno', '24 HRS': 'turno_24h' },
  apoyo: { MATUTINO: 'turno_apoyo', NOCTURNO: 'turno_apoyo', '24 HRS': 'turno_apoyo' },
  hospitalizacion: { '24 HRS': 'turno_hosp_24h' },
};
export const guardiasDeRol = (rol) => GUARDIAS.filter(g => TURNO_POR_ROL[rol]?.[g.clave]);
export const turnoDeRol = (rol, guardia) => TURNO_POR_ROL[rol]?.[guardia] || null;
export const rolDeTurno = (tipo) => (tipo === 'turno_apoyo' ? 'apoyo' : tipo === 'turno_hosp_24h' ? 'hospitalizacion' : 'guardia');
/** Guardia de un turno guardado: la del concepto o, en médico de apoyo, la elegida. */
export const guardiaDeTurno = (t) => (t.tipo === 'turno_apoyo' ? (t.guardia || '') : turnoInfo(t.tipo).guardia);
/** "Médico de guardia, nocturno" / "Médico de apoyo, 24 h". */
export const turnoDescripcion = (t) => {
  const rol = ROLES_TURNO.find(r => r.clave === rolDeTurno(t.tipo))?.nombre || turnoInfo(t.tipo).nombre;
  const g = guardiaDeTurno(t);
  if (!g) return rol;
  return `${rol}, ${g === '24 HRS' ? '24 h' : g.toLowerCase()}`;
};

export const turnoInfo = (clave) => TURNOS.find(t => t.clave === clave) || { clave, nombre: clave, turno: clave, guardia: '' };

/** Conceptos con monto configurable en Nómina > Honorarios. */
export const CONCEPTOS = [
  ...TIPOS_PAGO,
  'programacion_cirugia',
  'punto_sutura',
  'dia_hospitalizacion',
  ...PROCEDIMIENTOS.map(p => procKey(p.clave)),
  ...TURNOS.map(t => t.clave),
];

export const CONCEPTO_LABELS = {
  ...TIPO_LABELS,
  programacion_cirugia: 'Programación de cirugía',
  punto_sutura: 'Sutura, por punto',
  dia_hospitalizacion: 'Hospitalización, por día',
  ...Object.fromEntries(PROCEDIMIENTOS.map(p => [procKey(p.clave), p.nombre])),
  ...Object.fromEntries(TURNOS.map(t => [t.clave, t.nombre])),
};

/** Precios del tabulador 2026 ("Programación de cirugía" y "Médico de apoyo" no vienen en él). */
export const DEFAULT_FEES = {
  general: 125,
  nocturna: 150,
  corta_estancia: 180,
  hospitalizacion: 500,
  cirugia_programada: 300,
  ingreso_programado: 300,
  ayudantia: 800, // indicado por la clínica (no viene en el tabulador)
  programacion_cirugia: 0,
  punto_sutura: 55,
  dia_hospitalizacion: 150,
  ...Object.fromEntries(PROCEDIMIENTOS.map(p => [procKey(p.clave), p.monto])),
  ...Object.fromEntries(TURNOS.map(t => [t.clave, t.monto])),
};

/**
 * Calcula el pago al médico por un registro.
 * baseManual: monto escrito a mano para el tipo de pago (null = el del tabulador).
 * procedimientos: lista de claves (se permiten repetidas) u objetos
 * {clave, nombre?, tipo?, monto?}; si traen monto, ese precio manda sobre el tabulador.
 */
export const calcularPago = ({ tipo, fees, programacion = false, programacionMonto = null, puntos = 0, baseManual = null, procedimientos = [], diasHosp = 0 }) => {
  const n = Math.max(0, Math.min(MAX_PUNTOS_SUTURA, Number(puntos) || 0));
  const d = Math.max(0, Math.min(MAX_DIAS_HOSP, Number(diasHosp) || 0));
  const anulaConsulta = isConsulta(tipo) && n >= PUNTOS_SIN_CONSULTA;
  const baseSugerida = anulaConsulta || esSinPago(tipo) ? 0 : (Number(fees?.[tipo]) || 0);
  const base = esSinPago(tipo) ? 0 : baseManual !== null && baseManual !== undefined && baseManual !== '' ? Number(baseManual) : baseSugerida;
  const conPrecio = programacionMonto !== null && programacionMonto !== undefined && programacionMonto !== '';
  const montoProgramacion = programacion ? (conPrecio ? Number(programacionMonto) || 0 : Number(fees?.programacion_cirugia) || 0) : 0;
  const montoSutura = n * (Number(fees?.punto_sutura) || 0);
  const procedimientosDetalle = procedimientos.map(p => {
    const o = typeof p === 'string' ? { clave: p } : p;
    const conMonto = o.monto !== undefined && o.monto !== null && o.monto !== '';
    return {
      ...o,
      nombre: o.nombre || procedimientoNombre(o.clave),
      monto: conMonto ? Number(o.monto) || 0 : Number(fees?.[procKey(o.clave)]) || 0,
    };
  });
  const montoProcedimientos = procedimientosDetalle.reduce((s, p) => s + p.monto, 0);
  const montoDiasHosp = d * (Number(fees?.dia_hospitalizacion) || 0);
  return {
    puntos: n,
    dias: d,
    anulaConsulta,
    baseSugerida,
    base,
    montoProgramacion,
    montoSutura,
    procedimientosDetalle,
    montoProcedimientos,
    montoDiasHosp,
    total: base + montoProgramacion + montoSutura + montoProcedimientos + montoDiasHosp,
  };
};

/** Monto de extras guardado en un registro (compatible con registros anteriores). */
export const extrasMonto = (c) =>
  (Number(c.monto_programacion) || 0) + (Number(c.monto_sutura) || 0) +
  (Number(c.monto_procedimiento) || 0) + (Number(c.monto_dias_hosp) || 0);

/** Total pagado al médico por una consulta guardada. */
export const totalDe = (c) => {
  if (c.total !== undefined && c.total !== null && c.total !== '') return Number(c.total) || 0;
  return (Number(c.honorario) || 0) + extrasMonto(c);
};

/** Procedimientos guardados en un registro como [{clave, nombre, monto}]. */
export const procedimientosGuardados = (c) => {
  if (!Array.isArray(c.procedimientos)) return [];
  return c.procedimientos.map(p => (typeof p === 'string'
    ? { clave: p, nombre: procedimientoNombre(p), monto: 0 }
    : p));
};

/** Descripción corta de los extras. */
export const extrasDe = (c) => {
  const parts = [];
  if (c.programacion_cirugia) parts.push('Programación de cirugía');
  const p = Number(c.puntos_sutura) || 0;
  if (p > 0) parts.push(`${p} ${p === 1 ? 'punto' : 'puntos'} de sutura`);
  const procs = procedimientosGuardados(c);
  if (procs.length) parts.push(...procs.map(x => x.nombre));
  else if (c.procedimiento) parts.push('Procedimientos');
  const d = Number(c.dias_hospitalizacion) || 0;
  if (d > 0) parts.push(`${d} ${d === 1 ? 'día' : 'días'} de hospitalización`);
  return parts.join(', ');
};

const TIPOS_HOSPITALIZADO = ['hospitalizacion', 'ingreso_programado'];

const mayusculas = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const TIPOS_CIRUGIA = ['cirugia_programada', 'ayudantia'];

/**
 * Observaciones de la hoja diaria, con las palabras del formato de la clínica:
 * HOSPITALIZACION, CIRUGIA y los procedimientos realizados (incluida la sutura).
 * Sin nada de eso, quedan en blanco.
 */
export const observacionesDe = (c) => {
  const parts = [];
  const dias = Number(c.dias_hospitalizacion) || 0;
  // En un ingreso hospitalario se anota la estancia completa (primer día + días extra)
  const estancia = c.tipo === 'hospitalizacion' && dias > 0 ? dias + 1 : dias;
  if (estancia > 0) parts.push(`HOSPITALIZACION ${estancia} ${estancia === 1 ? 'DIA' : 'DIAS'}`);
  else if (TIPOS_HOSPITALIZADO.includes(c.tipo)) parts.push('HOSPITALIZACION');
  if (c.cirugia_programada) parts.push(`CIRUGIA: ${mayusculas(c.cirugia_programada)}`);
  else if (TIPOS_CIRUGIA.includes(c.tipo) || c.programacion_cirugia) parts.push('CIRUGIA');
  const procs = procedimientosGuardados(c).map(p => mayusculas(p.nombre));
  const puntos = Number(c.puntos_sutura) || 0;
  if (puntos > 0) procs.unshift(`SUTURA ${puntos} ${puntos === 1 ? 'PUNTO' : 'PUNTOS'}`);
  if (procs.length) parts.push(...procs);
  else if (c.procedimiento) parts.push('PROCEDIMIENTO');
  return parts.join(', ');
};

/** El registro sale en la hoja diaria (se puede quitar de ella sin sacarlo de la nómina). */
export const enHoja = (c) => c?.en_hoja !== false;

/** Un registro queda pendiente mientras el paciente no se ha ido (aún no se sabe si fue corta estancia u hospitalización). */
export const esPendiente = (c) => c?.estado === 'pendiente';

/** Arma los campos a guardar de una consulta a partir del formulario. */
export const construirConsulta = ({ folio, fecha, hora, paciente, sexo = null, edad = '', diagnostico = '', doctor_name, visita, tipo, fees, programacion, programacionMonto = null, cirugiaProgramada = '', puntos, baseManual, procedimientos, diasHosp, estado = 'terminado' }) => {
  const p = calcularPago({ tipo, fees, programacion, programacionMonto, puntos, baseManual, procedimientos, diasHosp });
  return {
    folio: String(folio).trim(),
    fecha,
    hora,
    paciente: String(paciente).trim(),
    sexo: sexo === 'M' || sexo === 'F' ? sexo : null,
    edad: String(edad || '').trim().toUpperCase(),
    diagnostico: String(diagnostico || '').trim(),
    doctor_name,
    visita,
    tipo,
    honorario: p.base,
    programacion_cirugia: Boolean(programacion),
    monto_programacion: p.montoProgramacion,
    // Qué cirugía fue (solo para la hoja diaria; la nómina dice PROGRAMACION DE CIRUGIA)
    cirugia_programada: programacion && String(cirugiaProgramada || '').trim() ? String(cirugiaProgramada).trim() : null,
    puntos_sutura: p.puntos,
    monto_sutura: p.montoSutura,
    procedimientos: p.procedimientosDetalle,
    procedimiento: p.procedimientosDetalle.length > 0,
    monto_procedimiento: p.montoProcedimientos,
    dias_hospitalizacion: p.dias,
    monto_dias_hosp: p.montoDiasHosp,
    total: p.total,
    estado: estado === 'pendiente' ? 'pendiente' : 'terminado',
  };
};

const pad = (n) => String(n).padStart(2, '0');
const isoDaysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const demoRow = (c) => construirConsulta({
  visita: 'primera_vez',
  programacion: false,
  puntos: 0,
  procedimientos: [],
  diasHosp: 0,
  ...c,
  fees: DEFAULT_FEES,
});

// Datos demo: algunos registros de la semana pasada y de hoy
const seedDemo = () => [
  { folio: '1001', fecha: isoDaysAgo(6), hora: '10:15', paciente: 'Valentina Reyes Gómez', doctor_name: 'Dra. Natziely López López', tipo: 'general', visita: 'subsecuente' },
  { folio: '1002', fecha: isoDaysAgo(6), hora: '23:40', paciente: 'Jorge Luis Hernández', doctor_name: 'Dra. Natziely López López', tipo: 'nocturna', puntos: 6 },
  { folio: '1003', fecha: isoDaysAgo(5), hora: '12:05', paciente: 'Carlos Eduardo Mendoza', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'general', procedimientos: ['ferula'] },
  { folio: '1004', fecha: isoDaysAgo(5), hora: '15:30', paciente: 'Gabriela García Reyes', doctor_name: 'Dra. Natziely López López', tipo: 'corta_estancia' },
  { folio: '1005', fecha: isoDaysAgo(4), hora: '02:30', paciente: 'Mariana Torres Silva', doctor_name: 'Dra. Natziely López López', tipo: 'hospitalizacion', diasHosp: 2 },
  { folio: '1006', fecha: isoDaysAgo(3), hora: '17:50', paciente: 'Rosa María Gutiérrez', doctor_name: 'Dra. Natziely López López', tipo: 'general', visita: 'subsecuente', puntos: 2, procedimientos: ['certificado_medico'] },
  { folio: '1007', fecha: isoDaysAgo(2), hora: '09:15', paciente: 'Luis Ángel Pacheco', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'cirugia_programada', programacion: true },
  { folio: '1008', fecha: isoDaysAgo(0), hora: '09:20', paciente: 'Fernanda Ruiz Castro', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'general' },
].map((c, i) => ({ ...demoRow(c), id: `c-${i + 1}`, created_at: new Date().toISOString() }));

const readDemo = () => {
  const raw = localStorage.getItem(DEMO_KEY);
  if (raw) return JSON.parse(raw);
  const seeded = seedDemo();
  localStorage.setItem(DEMO_KEY, JSON.stringify(seeded));
  return seeded;
};
const writeDemo = (rows) => localStorage.setItem(DEMO_KEY, JSON.stringify(rows));

/** Identificador único local (los de Date.now() pueden repetirse en el mismo milisegundo). */
const newId = (prefix) => `${prefix}-${(globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`)}`;

/**
 * Orden de las listas: fecha y, dentro del día, folio numérico (98 antes de 102;
 * los "SIN FOLIO" al final del día). La hora solo desempata.
 * No depende del orden en que se capturaron.
 */
export const compararFechaFolio = (a, b) => {
  const f = String(a.fecha || '').localeCompare(String(b.fecha || ''));
  if (f) return f;
  const sa = esSinFolio(a.folio), sb = esSinFolio(b.folio);
  if (sa !== sb) return sa ? 1 : -1;
  const fo = String(a.folio || '').localeCompare(String(b.folio || ''), 'es', { numeric: true, sensitivity: 'base' });
  if (fo) return fo;
  return String(a.hora || '').localeCompare(String(b.hora || ''));
};
const sortByFechaHora = compararFechaFolio;

// ---------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------
/** Consultas entre dos fechas (YYYY-MM-DD, inclusivas). */
export const fetchConsultas = async (desde, hasta) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('consultas')
        .select('*')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true });
      if (!error && data) return [...data].sort(sortByFechaHora);
      console.error('No se pudieron leer las consultas de Supabase:', error?.message);
    } catch (e) {
      console.error('No se pudieron leer las consultas de Supabase:', e);
    }
    // Con Supabase configurado nunca se muestran datos demo: se confundirían con reales
    return [];
  }
  return readDemo().filter(c => c.fecha >= desde && c.fecha <= hasta).sort(sortByFechaHora);
};

/** Diagnósticos ya capturados (los más usados primero), para sugerirlos al escribir. */
/** Separa "A + B" en diagnósticos sueltos, limpios y en mayúsculas (igual que la base). */
export const partesDiagnostico = (texto) => [...new Set(String(texto || '').split('+')
  .map(p => p.trim().replace(/\s+/g, ' ').toUpperCase()).filter(Boolean))];

/**
 * Diagnósticos para autocompletar, los más usados primero. Con Supabase salen de la
 * tabla diagnosticos (base de conocimiento compartida que se llena sola al guardar);
 * si aún no existe, de las consultas capturadas.
 */
export const fetchDiagnosticos = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('diagnosticos')
        .select('nombre')
        .order('usos', { ascending: false })
        .order('nombre', { ascending: true })
        .limit(2000);
      if (!error && data) {
        const nombres = data.map(r => r.nombre);
        recordar('diagnosticos', nombres);
        return nombres;
      }
      console.warn('No se pudo leer la tabla de diagnósticos:', error?.message);
      if (recordado('diagnosticos')) return recordado('diagnosticos'); // sin señal
    } catch (e) {
      console.warn('No se pudo leer la tabla de diagnósticos:', e);
    }
  }
  let lista = [];
  if (client) {
    try {
      const { data, error } = await client
        .from('consultas')
        .select('diagnostico')
        .neq('diagnostico', '')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (!error && data) lista = data.map(r => r.diagnostico);
    } catch (e) {
      console.warn('No se pudieron leer los diagnósticos:', e);
    }
  } else {
    lista = readDemo().map(c => c.diagnostico).filter(Boolean);
  }
  const conteo = new Map();
  for (const d of lista) for (const k of partesDiagnostico(d)) conteo.set(k, (conteo.get(k) || 0) + 1);
  return [...conteo.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([k]) => k).slice(0, 2000);
};

/** Todos los registros pendientes, de cualquier fecha (los más antiguos primero). */
export const fetchPendientes = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('consultas')
        .select('*')
        .eq('estado', 'pendiente')
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true });
      if (!error && data) return data;
      console.error('No se pudieron leer los pendientes de Supabase:', error?.message);
    } catch (e) {
      console.error('No se pudieron leer los pendientes de Supabase:', e);
    }
    return [];
  }
  return readDemo().filter(esPendiente).sort(sortByFechaHora);
};

/** Folio de los registros que no tienen uno; puede repetirse. */
export const SIN_FOLIO = 'SIN FOLIO';
export const esSinFolio = (folio) => String(folio || '').trim().toUpperCase() === SIN_FOLIO;

const folioDuplicado = (folio) => `El folio ${folio} ya está capturado.`;
const folioRepetido = (rows, folio, id = null) => !esSinFolio(folio)
  && rows.some(c => c.id !== id && c.folio.toLowerCase() === folio.toLowerCase());

export const createConsulta = async (consulta) => {
  const folio = consulta.folio.trim();
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('consultas').insert([{ ...consulta, folio }]).select().single();
      if (!error && data) return { success: true, data };
      if (error?.code === '23505') return { success: false, error: folioDuplicado(folio) };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const rows = readDemo();
  if (folioRepetido(rows, folio)) {
    return { success: false, error: folioDuplicado(folio) };
  }
  const nueva = { ...consulta, folio, id: newId('c'), created_at: new Date().toISOString() };
  rows.push(nueva);
  writeDemo(rows);
  return { success: true, data: nueva };
};

/** Actualiza una consulta guardada (cualquier campo). */
export const updateConsulta = async (id, fields) => {
  const clean = { ...fields };
  delete clean.id;
  delete clean.created_at;
  if (clean.folio !== undefined) clean.folio = String(clean.folio).trim();
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('consultas').update(clean).eq('id', id).select().single();
      if (!error) return { success: true, data };
      if (error?.code === '23505') return { success: false, error: folioDuplicado(clean.folio) };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  const rows = readDemo();
  if (clean.folio && folioRepetido(rows, clean.folio, id)) {
    return { success: false, error: folioDuplicado(clean.folio) };
  }
  const next = rows.map(c => (c.id === id ? { ...c, ...clean } : c));
  writeDemo(next);
  return { success: true, data: next.find(c => c.id === id) };
};

export const deleteConsulta = async (id) => {
  const client = getClient();
  if (client) {
    try {
      const { error } = await client.from('consultas').delete().eq('id', id);
      if (!error) return { success: true };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  writeDemo(readDemo().filter(c => c.id !== id));
  return { success: true };
};

// ---------------------------------------------------------------
// Turnos de guardia
// ---------------------------------------------------------------
const seedTurnos = () => [
  { fecha: isoDaysAgo(6), doctor_name: 'Dra. Natziely López López', tipo: 'turno_apoyo' },
  { fecha: isoDaysAgo(5), doctor_name: 'Dra. Natziely López López', tipo: 'turno_24h' },
  { fecha: isoDaysAgo(4), doctor_name: 'Dr. H. Jorge López Victoria', tipo: 'turno_nocturno' },
].map((t, i) => ({ ...t, monto: DEFAULT_FEES[t.tipo], id: `t-${i + 1}`, created_at: new Date().toISOString() }));

const readTurnos = () => {
  const raw = localStorage.getItem(TURNOS_KEY);
  if (raw) return JSON.parse(raw);
  const seeded = seedTurnos();
  localStorage.setItem(TURNOS_KEY, JSON.stringify(seeded));
  return seeded;
};
const writeTurnos = (rows) => localStorage.setItem(TURNOS_KEY, JSON.stringify(rows));

export const fetchTurnos = async (desde, hasta) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('turnos')
        .select('*')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true });
      if (!error && data) return data;
      console.error('No se pudieron leer los turnos de Supabase:', error?.message);
    } catch (e) {
      console.error('No se pudieron leer los turnos de Supabase:', e);
    }
    return [];
  }
  return readTurnos().filter(t => t.fecha >= desde && t.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha));
};

export const createTurno = async (turno) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('turnos').insert([turno]).select().single();
      if (!error && data) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  const rows = readTurnos();
  const nuevo = { ...turno, id: newId('t'), created_at: new Date().toISOString() };
  rows.push(nuevo);
  writeTurnos(rows);
  return { success: true, data: nuevo };
};

export const updateTurno = async (id, fields) => {
  const clean = { ...fields };
  delete clean.id;
  delete clean.created_at;
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('turnos').update(clean).eq('id', id).select().single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  const next = readTurnos().map(t => (t.id === id ? { ...t, ...clean } : t));
  writeTurnos(next);
  return { success: true, data: next.find(t => t.id === id) };
};

export const deleteTurno = async (id) => {
  const client = getClient();
  if (client) {
    try {
      const { error } = await client.from('turnos').delete().eq('id', id);
      if (!error) return { success: true };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  writeTurnos(readTurnos().filter(t => t.id !== id));
  return { success: true };
};

// ---------------------------------------------------------------
// Ajustes al total de la nómina (uno por médico y semana)
// Se guarda la diferencia contra lo calculado, no el total fijo: si
// después se corrige un registro, el total se recalcula y el ajuste
// se conserva.
// ---------------------------------------------------------------
const AJUSTES_KEY = 'elrosario_demo_ajustes';
const readAjustes = () => JSON.parse(localStorage.getItem(AJUSTES_KEY) || '[]');
const writeAjustes = (rows) => localStorage.setItem(AJUSTES_KEY, JSON.stringify(rows));

/** Ajustes de la semana que empieza en `semana` (lunes, YYYY-MM-DD). */
export const fetchAjustes = async (semana) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('ajustes_nomina').select('*').eq('semana', semana);
      if (!error && data) return data;
      console.error('No se pudieron leer los ajustes de Supabase:', error?.message);
    } catch (e) {
      console.error('No se pudieron leer los ajustes de Supabase:', e);
    }
    return [];
  }
  return readAjustes().filter(a => a.semana === semana);
};

/** Guarda (o reemplaza) el ajuste de un médico en una semana. monto = total editado − total calculado. */
export const saveAjuste = async ({ semana, doctor_name, monto, motivo }) => {
  const row = { semana, doctor_name, monto: Number(monto) || 0, motivo: (motivo || '').trim() };
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('ajustes_nomina')
        .upsert([{ ...row, updated_at: new Date().toISOString() }], { onConflict: 'semana,doctor_name' })
        .select()
        .single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  const rows = readAjustes().filter(a => !(a.semana === semana && a.doctor_name === doctor_name));
  const nuevo = { ...row, id: newId('a') };
  rows.push(nuevo);
  writeAjustes(rows);
  return { success: true, data: nuevo };
};

export const deleteAjuste = async ({ semana, doctor_name }) => {
  const client = getClient();
  if (client) {
    try {
      const { error } = await client.from('ajustes_nomina').delete().eq('semana', semana).eq('doctor_name', doctor_name);
      if (!error) return { success: true };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  writeAjustes(readAjustes().filter(a => !(a.semana === semana && a.doctor_name === doctor_name)));
  return { success: true };
};

// ---------------------------------------------------------------
// Puesto del médico en la nómina de la semana: de guardia, de apoyo
// o de hospitalización (uno por médico y semana)
// ---------------------------------------------------------------
const ROLES_KEY = 'elrosario_demo_roles';
const readRoles = () => JSON.parse(localStorage.getItem(ROLES_KEY) || '[]');
const writeRoles = (rows) => localStorage.setItem(ROLES_KEY, JSON.stringify(rows));

export const rolNombre = (clave) => ROLES_TURNO.find(r => r.clave === clave)?.nombre || '';

/** Puestos elegidos en la semana que empieza en `semana` (lunes, YYYY-MM-DD). */
export const fetchRoles = async (semana) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('roles_nomina').select('*').eq('semana', semana);
      if (!error && data) return data;
      console.error('No se pudieron leer los puestos de Supabase:', error?.message);
    } catch (e) {
      console.error('No se pudieron leer los puestos de Supabase:', e);
    }
    return [];
  }
  return readRoles().filter(r => r.semana === semana);
};

export const saveRol = async ({ semana, doctor_name, rol }) => {
  const row = { semana, doctor_name, rol };
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('roles_nomina')
        .upsert([{ ...row, updated_at: new Date().toISOString() }], { onConflict: 'semana,doctor_name' })
        .select()
        .single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  const rows = readRoles().filter(r => !(r.semana === semana && r.doctor_name === doctor_name));
  const nuevo = { ...row, id: newId('r') };
  rows.push(nuevo);
  writeRoles(rows);
  return { success: true, data: nuevo };
};

// ---------------------------------------------------------------
// Honorarios por concepto (iguales para todos los médicos)
// ---------------------------------------------------------------
export const fetchHonorarios = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('honorarios').select('tipo, monto');
      if (!error && data && data.length) {
        const fees = { ...DEFAULT_FEES };
        for (const row of data) fees[row.tipo] = Number(row.monto);
        recordar('honorarios', fees);
        return fees;
      }
    } catch (e) {
      console.warn('Fallback a honorarios locales:', e);
    }
    if (recordado('honorarios')) return recordado('honorarios'); // sin señal: los últimos que se leyeron
  }
  const raw = localStorage.getItem(FEES_KEY);
  return raw ? { ...DEFAULT_FEES, ...JSON.parse(raw) } : { ...DEFAULT_FEES };
};

export const saveHonorarios = async (fees) => {
  const clean = Object.fromEntries(CONCEPTOS.map(k => [k, Math.max(0, Number(fees[k]) || 0)]));
  const client = getClient();
  if (client) {
    try {
      const { error } = await client
        .from('honorarios')
        .upsert(CONCEPTOS.map(k => ({ tipo: k, monto: clean[k] })), { onConflict: 'tipo' });
      if (!error) return { success: true, data: clean };
      return { success: false, error: error.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  localStorage.setItem(FEES_KEY, JSON.stringify(clean));
  return { success: true, data: clean };
};
