import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sun, Moon, BedDouble, Scissors, CalendarCheck, Clock,
  Trash2, AlertCircle, ChevronLeft, ChevronRight, Pencil, Check, X
} from 'lucide-react';
import {
  fetchConsultas, createConsulta, updateConsulta, deleteConsulta,
  detectTipo, isConsulta, calcularPago, totalDe, extrasDe,
  TIPOS_PAGO, TIPO_LABELS, VISITA_LABELS, MAX_PUNTOS_SUTURA, PUNTOS_SIN_CONSULTA
} from '../lib/consultas';
import { toISODate, addDays, longDate, resumenTipos } from '../lib/payroll';

const money = (n) =>
  '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
const resolveDoctor = (text, list) => {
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
const MOD = isMac ? '⌘' : 'Ctrl';

const TIPO_ICONS = {
  general: Sun,
  nocturna: Moon,
  hospitalizacion: BedDouble,
  cirugia_programada: Scissors,
  ingreso_programado: CalendarCheck,
  corta_estancia: Clock,
};

function TipoLabel({ tipo }) {
  const Icon = TIPO_ICONS[tipo] || Sun;
  return (
    <span className={`tipo tipo-${tipo}`}>
      <Icon size={14} aria-hidden="true" />
      {TIPO_LABELS[tipo] || tipo}
    </span>
  );
}

const validAmount = (v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0;

export default function CaptureView({ doctors, honorarios, onNotify }) {
  const today = toISODate(new Date());
  const [folio, setFolio] = useState('');
  const [fecha, setFecha] = useState(today);
  const [paciente, setPaciente] = useState('');
  const [doctorText, setDoctorText] = useState('');
  const [hora, setHora] = useState(nowHHMM());
  const [visita, setVisita] = useState('primera_vez');

  // Tipo de pago: null = consulta general o nocturna, la decide la hora
  const [tipoPago, setTipoPago] = useState(null);
  const [montoManual, setMontoManual] = useState(null);

  // Extras
  const [programacion, setProgramacion] = useState(false);
  const [sutura, setSutura] = useState(false);
  const [puntos, setPuntos] = useState(1);
  const [procedimiento, setProcedimiento] = useState(false);
  const [procedimientoManual, setProcedimientoManual] = useState(null);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [consultas, setConsultas] = useState([]);
  const [folioSugerido, setFolioSugerido] = useState(() => nextFolio(localStorage.getItem(LAST_FOLIO_KEY)));

  // Edición en línea del pago de una consulta guardada
  const [editId, setEditId] = useState(null);
  const [editMonto, setEditMonto] = useState('');

  const formRef = useRef(null);
  const folioRef = useRef(null);
  const fechaRef = useRef(null);
  const pacienteRef = useRef(null);
  const medicoRef = useRef(null);
  const tipoRef = useRef(null);
  const montoRef = useRef(null);
  const puntosRef = useRef(null);
  const procRef = useRef(null);

  // La hora (y con ella consulta general o nocturna) se toma del reloj al capturar
  useEffect(() => {
    const t = setInterval(() => setHora(nowHHMM()), 15000);
    return () => clearInterval(t);
  }, []);

  const tipoHora = detectTipo(hora);
  const tipo = tipoPago ?? tipoHora;
  const pago = calcularPago({
    tipo,
    fees: honorarios,
    programacion,
    puntos: sutura ? puntos : 0,
    baseManual: montoManual,
    procedimiento,
    procedimientoManual,
  });
  const monto = montoManual ?? String(pago.baseSugerida);
  const montoProc = procedimientoManual ?? String(pago.procedimientoSugerido);
  const montoEditado = montoManual !== null && Number(montoManual) !== pago.baseSugerida;

  const activeDoctors = doctors.filter(d => d.is_active !== false);
  const doctor = resolveDoctor(doctorText, activeDoctors);

  const load = useCallback(async () => {
    setConsultas(await fetchConsultas(fecha, fecha));
  }, [fecha]);

  useEffect(() => { load(); }, [load]);

  const focusFolio = () => {
    folioRef.current?.focus();
    folioRef.current?.select();
  };

  const resetPago = () => {
    setVisita('primera_vez');
    setTipoPago(null);
    setMontoManual(null);
    setProgramacion(false);
    setSutura(false);
    setPuntos(1);
    setProcedimiento(false);
    setProcedimientoManual(null);
  };

  const clearForm = () => {
    setFolio('');
    setPaciente('');
    resetPago();
    setError('');
    focusFolio();
  };

  const changeTipo = (value) => {
    // Consulta general/nocturna siempre la decide la hora
    setTipoPago(isConsulta(value) ? null : value);
    setMontoManual(null);
  };

  const save = async () => {
    if (saving) return;
    setError('');
    if (!folio.trim()) { setError('Escribe el folio de la consulta.'); folioRef.current?.focus(); return; }
    if (!paciente.trim()) { setError('Escribe el nombre del paciente.'); pacienteRef.current?.focus(); return; }
    if (!doctor) {
      setError(doctorText.trim()
        ? `"${doctorText.trim()}" no coincide con un solo médico del catálogo. Escribe más letras o elígelo de la lista.`
        : 'Escribe o elige al médico que dio la consulta.');
      medicoRef.current?.focus();
      return;
    }
    if (!validAmount(monto)) {
      setError('Escribe un monto válido para el tipo de pago, mayor o igual a 0.');
      montoRef.current?.focus();
      return;
    }
    if (procedimiento && !validAmount(montoProc)) {
      setError('Escribe el monto del procedimiento, mayor o igual a 0.');
      procRef.current?.focus();
      return;
    }

    const horaCaptura = nowHHMM();
    const tipoCaptura = tipoPago ?? detectTipo(horaCaptura);
    const p = calcularPago({
      tipo: tipoCaptura,
      fees: honorarios,
      programacion,
      puntos: sutura ? puntos : 0,
      baseManual: montoManual,
      procedimiento,
      procedimientoManual,
    });

    setSaving(true);
    const res = await createConsulta({
      folio: folio.trim(),
      fecha,
      hora: horaCaptura,
      paciente: paciente.trim(),
      doctor_name: doctor.full_name,
      visita,
      tipo: tipoCaptura,
      honorario: p.base,
      programacion_cirugia: programacion,
      monto_programacion: p.montoProgramacion,
      puntos_sutura: p.puntos,
      monto_sutura: p.montoSutura,
      procedimiento,
      monto_procedimiento: p.montoProcedimiento,
      total: p.total,
    });
    setSaving(false);

    if (!res.success) {
      setError(res.error || 'No se pudo guardar la consulta.');
      focusFolio();
      return;
    }
    onNotify?.(`Consulta ${res.data.folio} guardada, ${money(p.total)} al médico.`);
    localStorage.setItem(LAST_FOLIO_KEY, res.data.folio);
    setFolioSugerido(nextFolio(res.data.folio));
    // Se conservan fecha y médico para capturar la siguiente más rápido
    setDoctorText(doctor.full_name);
    setFolio('');
    setPaciente('');
    resetPago();
    setHora(nowHHMM());
    load();
    focusFolio();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    save();
  };

  const toggleSutura = (on) => {
    setSutura(on);
    if (on) setTimeout(() => puntosRef.current?.focus(), 0);
  };

  const toggleProcedimiento = (on) => {
    setProcedimiento(on);
    if (on) setTimeout(() => { procRef.current?.focus(); procRef.current?.select(); }, 0);
  };

  // Atajos de toda la pantalla
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const alt = e.altKey && !mod;
      const key = e.key.toLowerCase();
      if (mod && (e.key === 'Enter' || key === 's')) {
        e.preventDefault();
        save();
      } else if (alt && key === 'v') {
        e.preventDefault();
        setVisita(v => (v === 'primera_vez' ? 'subsecuente' : 'primera_vez'));
      } else if (alt && key === 't') {
        e.preventDefault();
        tipoRef.current?.focus();
      } else if (alt && key === 'm') {
        e.preventDefault();
        montoRef.current?.focus();
        montoRef.current?.select();
      } else if (alt && key === 'c') {
        e.preventDefault();
        setProgramacion(v => !v);
      } else if (alt && key === 's') {
        e.preventDefault();
        toggleSutura(!sutura);
      } else if (alt && key === 'p') {
        e.preventDefault();
        toggleProcedimiento(!procedimiento);
      } else if (e.key === 'F2') {
        e.preventDefault();
        focusFolio();
      } else if (e.key === 'Escape' && formRef.current?.contains(document.activeElement) && document.activeElement !== medicoRef.current) {
        // en Médico, Esc solo cierra la lista de sugerencias
        e.preventDefault();
        clearForm();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Enter avanza entre folio, fecha y paciente; en cualquier otro campo guarda
  const order = [folioRef, fechaRef, pacienteRef, medicoRef];
  const handleFormKeyDown = (e) => {
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'BUTTON') return;
    if (e.target.type === 'radio' || e.target.type === 'checkbox') { e.preventDefault(); save(); return; }
    e.preventDefault();
    if (e.target === folioRef.current && !folio.trim() && folioSugerido) {
      setFolio(folioSugerido);
    }
    const i = order.findIndex(r => r.current === e.target);
    if (i >= 0 && i < 3) {
      const next = order[i + 1].current;
      next.focus();
      if (next.select && next.type !== 'date') next.select();
      return;
    }
    if (e.target === medicoRef.current && doctor) setDoctorText(doctor.full_name);
    save();
  };

  // Fecha: H = hoy, - = día anterior, + = día siguiente
  const handleFechaKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'h') { e.preventDefault(); setFecha(today); }
    else if (k === '-' || k === 'subtract') { e.preventDefault(); setFecha(addDays(fecha, -1)); }
    else if ((k === '+' || k === 'add') && fecha < today) { e.preventDefault(); setFecha(addDays(fecha, 1)); }
  };

  // Corrección del pago por tipo en una consulta guardada (los extras se conservan)
  const startEdit = (c) => {
    setEditId(c.id);
    setEditMonto(String(Number(c.honorario) || 0));
  };

  const cancelEdit = () => setEditId(null);

  const saveEdit = async (c) => {
    if (!validAmount(editMonto)) {
      onNotify?.('Escribe un monto válido, mayor o igual a 0.', 'error');
      return;
    }
    const extras = totalDe(c) - (Number(c.honorario) || 0);
    const res = await updateConsulta(c.id, { honorario: Number(editMonto), total: Number(editMonto) + extras });
    if (res.success) {
      onNotify?.(`Consulta ${c.folio} corregida.`);
      setEditId(null);
      load();
    } else {
      onNotify?.(res.error || 'No se pudo corregir la consulta.', 'error');
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`¿Eliminar la consulta con folio ${c.folio} de ${c.paciente}?`)) return;
    const res = await deleteConsulta(c.id);
    if (res.success) {
      onNotify?.(`Consulta ${c.folio} eliminada.`);
      load();
    } else {
      onNotify?.(res.error || 'No se pudo eliminar.', 'error');
    }
  };

  const totalDia = consultas.reduce((s, c) => s + totalDe(c), 0);
  const doctorHint = doctorText.trim() && !doctor;
  const tipoNoAplicable = tipoHora === 'general' ? 'nocturna' : 'general';

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Captura de consultas</h1>
          <p className="page-summary">Cada consulta entra en la nómina semanal del médico.</p>
        </div>
      </div>

      <form ref={formRef} className="panel capture-form" onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} noValidate>
        <div className="capture-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="cap-folio">Folio</label>
            <input
              id="cap-folio"
              ref={folioRef}
              className="form-input num"
              value={folio}
              onChange={(e) => setFolio(e.target.value)}
              placeholder={folioSugerido ? `${folioSugerido} con Enter` : ''}
              aria-keyshortcuts="F2"
              autoFocus
              autoComplete="off"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cap-fecha">Fecha</label>
            <input
              id="cap-fecha"
              ref={fechaRef}
              type="date"
              className="form-input num"
              value={fecha}
              max={today}
              onChange={(e) => setFecha(e.target.value || today)}
              onKeyDown={handleFechaKeyDown}
              title="H: hoy, −: día anterior, +: día siguiente"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cap-paciente">Nombre del paciente</label>
            <input
              id="cap-paciente"
              ref={pacienteRef}
              className="form-input"
              value={paciente}
              onChange={(e) => setPaciente(e.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cap-medico">
              Médico
              {doctor && normalize(doctorText) !== normalize(doctor.full_name) && (
                <span className="doctor-match">{doctor.full_name}</span>
              )}
            </label>
            <input
              id="cap-medico"
              ref={medicoRef}
              className={`form-input ${doctorHint ? 'is-invalid' : ''}`}
              list="cap-medicos"
              value={doctorText}
              onChange={(e) => setDoctorText(e.target.value)}
              onBlur={() => { if (doctor) setDoctorText(doctor.full_name); }}
              onFocus={(e) => e.target.select()}
              placeholder="Escribe parte del nombre"
              autoComplete="off"
              required
            />
            <datalist id="cap-medicos">
              {activeDoctors.map(d => <option key={d.id} value={d.full_name}>{d.specialty}</option>)}
            </datalist>
          </div>

          {/* Segundo renglón: visita, tipo de pago y monto */}
          <fieldset className="capture-visita">
            <legend className="form-label">Visita</legend>
            <div className="radio-row">
              {Object.entries(VISITA_LABELS).map(([v, label]) => (
                <label key={v} className="radio" title="Alt+V">
                  <input type="radio" name="cap-visita" value={v} checked={visita === v} onChange={() => setVisita(v)} aria-keyshortcuts="Alt+V" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-group capture-tipo-field">
            <label className="form-label" htmlFor="cap-tipo">
              Tipo de pago
              {isConsulta(tipo) && <span className="auto-note">consulta automática por la hora, <span className="num">{hora}</span></span>}
            </label>
            <select
              id="cap-tipo"
              ref={tipoRef}
              className="form-select"
              value={tipo}
              onChange={(e) => changeTipo(e.target.value)}
              aria-keyshortcuts="Alt+T"
            >
              {TIPOS_PAGO.map(t => (
                <option key={t} value={t} disabled={t === tipoNoAplicable}>
                  {TIPO_LABELS[t]}{t === tipoNoAplicable ? (t === 'nocturna' ? ' (de 20:00 a 07:59)' : ' (de 08:00 a 19:59)') : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group capture-monto">
            <label className="form-label" htmlFor="cap-monto">
              Pago por {TIPO_LABELS[tipo].toLowerCase()}
              {montoEditado && (
                <button type="button" className="link-btn" onClick={() => setMontoManual(null)}>usar {money(pago.baseSugerida)}</button>
              )}
            </label>
            <input
              id="cap-monto"
              ref={montoRef}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              className={`form-input num ${montoEditado ? 'is-edited' : ''}`}
              value={monto}
              onChange={(e) => setMontoManual(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-keyshortcuts="Alt+M"
            />
            {pago.anulaConsulta && montoManual === null && (
              <span className="form-hint rule-note">Con {PUNTOS_SIN_CONSULTA} o más puntos de sutura no se paga la consulta.</span>
            )}
          </div>

          {/* Tercer renglón: extras, total y guardar */}
          <fieldset className="capture-extras">
            <legend className="form-label">Extras</legend>
            <div className="extras-row">
              <label className="check" title="Alt+C">
                <input type="checkbox" checked={programacion} onChange={(e) => setProgramacion(e.target.checked)} aria-keyshortcuts="Alt+C" />
                Programación de cirugía
                {programacion && <span className="muted num">{money(pago.montoProgramacion)}</span>}
              </label>

              <span className="check-group">
                <label className="check" title="Alt+S">
                  <input type="checkbox" checked={sutura} onChange={(e) => toggleSutura(e.target.checked)} aria-keyshortcuts="Alt+S" />
                  Puntos de sutura
                </label>
                {sutura && (
                  <>
                    <select
                      ref={puntosRef}
                      className="form-select sm num puntos-select"
                      value={puntos}
                      onChange={(e) => setPuntos(Number(e.target.value))}
                      aria-label="Número de puntos de sutura"
                    >
                      {Array.from({ length: MAX_PUNTOS_SUTURA }, (_, i) => i + 1).map(n => (
                        <option key={n} value={n}>{n} {n === 1 ? 'punto' : 'puntos'}</option>
                      ))}
                    </select>
                    <span className="muted num">{money(pago.montoSutura)}</span>
                  </>
                )}
              </span>

              <span className="check-group">
                <label className="check" title="Alt+P">
                  <input type="checkbox" checked={procedimiento} onChange={(e) => toggleProcedimiento(e.target.checked)} aria-keyshortcuts="Alt+P" />
                  Procedimientos
                </label>
                {procedimiento && (
                  <input
                    ref={procRef}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    className="form-input sm num proc-monto"
                    value={montoProc}
                    onChange={(e) => setProcedimientoManual(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    aria-label="Monto de los procedimientos"
                  />
                )}
              </span>
            </div>
          </fieldset>

          <div className="capture-total" aria-live="polite">
            <span className="form-label">Total al médico</span>
            <strong className="num">{money(pago.total)}</strong>
            {(pago.montoProgramacion > 0 || pago.montoSutura > 0 || pago.montoProcedimiento > 0) && (
              <span className="muted capture-breakdown num">
                {money(pago.base)} {TIPO_LABELS[tipo].toLowerCase()}
                {pago.montoProgramacion > 0 && <> + {money(pago.montoProgramacion)} programación</>}
                {pago.montoSutura > 0 && <> + {money(pago.montoSutura)} sutura</>}
                {pago.montoProcedimiento > 0 && <> + {money(pago.montoProcedimiento)} procedimientos</>}
              </span>
            )}
          </div>

          <div className="capture-submit">
            <button type="submit" className="btn btn-primary btn-lg" disabled={saving} aria-keyshortcuts="Control+Enter" title={`${MOD}+Enter`}>
              {saving ? 'Guardando…' : 'Guardar consulta'}
            </button>
          </div>
        </div>

        <div className="capture-foot">
          {error ? (
            <p className="form-error" role="alert"><AlertCircle size={14} /> {error}</p>
          ) : (
            <p className="form-hint">
              Consulta general o nocturna la decide la hora (nocturna de 20:00 a 07:59). Los montos se pueden cambiar.
            </p>
          )}
          <ul className="shortcuts" aria-label="Atajos de teclado">
            <li><kbd>Enter</kbd> siguiente campo, guarda desde Médico</li>
            <li><kbd>{MOD}</kbd>+<kbd>Enter</kbd> guardar</li>
            <li><kbd>Esc</kbd> limpiar</li>
            <li><kbd>F2</kbd> folio</li>
            <li><kbd>Alt</kbd>+<kbd>V</kbd> visita, <kbd>Alt</kbd>+<kbd>T</kbd> tipo de pago, <kbd>Alt</kbd>+<kbd>M</kbd> monto</li>
            <li><kbd>Alt</kbd>+<kbd>C</kbd> programación, <kbd>Alt</kbd>+<kbd>S</kbd> sutura, <kbd>Alt</kbd>+<kbd>P</kbd> procedimientos</li>
            <li>En fecha: <kbd>H</kbd> hoy, <kbd>−</kbd> <kbd>+</kbd> día</li>
          </ul>
        </div>
      </form>

      <section className="panel">
        <div className="panel-bar">
          <div className="date-nav capture-date">
            <button type="button" className="btn-icon bordered" onClick={() => setFecha(addDays(fecha, -1))} aria-label="Día anterior" title="Día anterior">
              <ChevronLeft size={16} />
            </button>
            <h2 className="panel-title">{fecha === today ? 'Hoy, ' : ''}{longDate(fecha)}</h2>
            <button type="button" className="btn-icon bordered" onClick={() => setFecha(addDays(fecha, 1))} disabled={fecha >= today} aria-label="Día siguiente" title="Día siguiente">
              <ChevronRight size={16} />
            </button>
          </div>
          <span className="muted">
            {consultas.length} {consultas.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        <div className="table-scroll">
          <table className="data-table stack">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Hora</th>
                <th>Paciente</th>
                <th>Médico</th>
                <th>Tipo de pago</th>
                <th>Extras</th>
                <th className="right">Total</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {consultas.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty">
                    <strong>Sin registros este día</strong>
                    Captura el primero con el formulario de arriba.
                  </td>
                </tr>
              ) : (
                consultas.map(c => {
                  const editing = editId === c.id;
                  const extras = extrasDe(c);
                  const onEditKey = (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); saveEdit(c); }
                    if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
                  };
                  return (
                    <tr key={c.id} className={`row ${editing ? 'row-editing' : ''}`}>
                      <td className="shrink num strong st-lead">{c.folio}</td>
                      <td className="shrink num st-a st-late" data-label="Hora">{c.hora?.slice(0, 5)}</td>
                      <td className="st-main">
                        <span className="cell-main">{c.paciente}</span>
                        {c.visita && <span className="cell-sub">{VISITA_LABELS[c.visita]}</span>}
                      </td>
                      <td>{c.doctor_name}</td>
                      <td className="st-b st-late" data-label="Tipo de pago">
                        <TipoLabel tipo={c.tipo} />
                        {editing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="form-input sm num edit-monto"
                            value={editMonto}
                            onChange={(e) => setEditMonto(e.target.value)}
                            onKeyDown={onEditKey}
                            onFocus={(e) => e.target.select()}
                            autoFocus
                            aria-label={`Pago por tipo de la consulta ${c.folio}`}
                          />
                        ) : (
                          <span className="cell-sub num">{money(c.honorario)}</span>
                        )}
                      </td>
                      <td className="st-late" data-label={extras ? 'Extras' : undefined}>
                        {extras ? (
                          <>
                            {extras}
                            <span className="cell-sub num">{money(totalDe(c) - (Number(c.honorario) || 0))}</span>
                          </>
                        ) : <span className="muted">Sin extras</span>}
                      </td>
                      <td className="right cell-money strong st-aside">{money(totalDe(c))}</td>
                      <td className="shrink right st-end st-late">
                        <div className="cell-actions">
                          {editing ? (
                            <>
                              <button className="btn-icon confirm" onClick={() => saveEdit(c)} aria-label={`Guardar corrección del folio ${c.folio}`} title="Guardar (Enter)">
                                <Check size={15} />
                              </button>
                              <button className="btn-icon" onClick={cancelEdit} aria-label="Cancelar" title="Cancelar (Esc)">
                                <X size={15} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button className="btn-icon" onClick={() => startEdit(c)} aria-label={`Corregir monto del folio ${c.folio}`} title="Corregir pago por tipo">
                                <Pencil size={15} />
                              </button>
                              <button className="btn-icon danger" onClick={() => handleDelete(c)} aria-label={`Eliminar folio ${c.folio}`} title="Eliminar">
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {consultas.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={5} className="total-label">{resumenTipos(consultas)}</td>
                  <td className="total-label">Total del día</td>
                  <td className="total-value">{money(totalDia)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
