import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sun, Moon, Trash2, AlertCircle, ChevronLeft, ChevronRight, Pencil, Check, X } from 'lucide-react';
import { fetchConsultas, createConsulta, updateConsulta, deleteConsulta, detectTipo, TIPO_LABELS } from '../lib/consultas';
import { toISODate, addDays, longDate } from '../lib/payroll';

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

function TipoLabel({ tipo }) {
  const Icon = tipo === 'nocturna' ? Moon : Sun;
  return (
    <span className={`tipo tipo-${tipo}`}>
      <Icon size={14} aria-hidden="true" />
      {TIPO_LABELS[tipo] || tipo}
    </span>
  );
}

export default function CaptureView({ doctors, honorarios, onNotify }) {
  const today = toISODate(new Date());
  const [folio, setFolio] = useState('');
  const [fecha, setFecha] = useState(today);
  const [paciente, setPaciente] = useState('');
  const [doctorText, setDoctorText] = useState('');
  const [hora, setHora] = useState(nowHHMM());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [consultas, setConsultas] = useState([]);
  // El tipo siempre lo decide la hora. Monto: null = el honorario configurado para ese tipo.
  const [montoManual, setMontoManual] = useState(null);
  // Edición en línea de consultas ya guardadas
  const [editId, setEditId] = useState(null);
  const [editMonto, setEditMonto] = useState('');
  const [folioSugerido, setFolioSugerido] = useState(() => nextFolio(localStorage.getItem(LAST_FOLIO_KEY)));
  const formRef = useRef(null);
  const folioRef = useRef(null);
  const fechaRef = useRef(null);
  const pacienteRef = useRef(null);
  const medicoRef = useRef(null);
  const montoRef = useRef(null);

  // La hora (y con ella el tipo) se toma del reloj al momento de capturar
  useEffect(() => {
    const t = setInterval(() => setHora(nowHHMM()), 15000);
    return () => clearInterval(t);
  }, []);

  const tipo = detectTipo(hora);
  const montoSugerido = Number(honorarios?.[tipo]) || 0;
  const monto = montoManual ?? String(montoSugerido);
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

  const clearForm = () => {
    setFolio('');
    setPaciente('');
    setMontoManual(null);
    setError('');
    focusFolio();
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

    if (monto === '' || Number.isNaN(Number(monto)) || Number(monto) < 0) {
      setError('Escribe un monto válido, mayor o igual a 0.');
      montoRef.current?.focus();
      return;
    }

    const horaCaptura = nowHHMM();
    const tipoCaptura = detectTipo(horaCaptura);
    const montoCaptura = montoManual !== null ? Number(montoManual) : (Number(honorarios?.[tipoCaptura]) || 0);
    setSaving(true);
    const res = await createConsulta({
      folio: folio.trim(),
      fecha,
      hora: horaCaptura,
      paciente: paciente.trim(),
      doctor_name: doctor.full_name,
      tipo: tipoCaptura,
      honorario: montoCaptura,
    });
    setSaving(false);

    if (!res.success) {
      setError(res.error || 'No se pudo guardar la consulta.');
      focusFolio();
      return;
    }
    onNotify?.(`Consulta ${res.data.folio} guardada.`);
    localStorage.setItem(LAST_FOLIO_KEY, res.data.folio);
    setFolioSugerido(nextFolio(res.data.folio));
    // Se conservan fecha y médico para capturar la siguiente más rápido
    setDoctorText(doctor.full_name);
    setFolio('');
    setPaciente('');
    setMontoManual(null);
    setHora(nowHHMM());
    load();
    focusFolio();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    save();
  };

  // Atajos de toda la pantalla
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
        e.preventDefault();
        save();
      } else if (e.altKey && !mod && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        montoRef.current?.focus();
        montoRef.current?.select();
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

  // Enter avanza al siguiente campo; en Médico guarda
  const order = [folioRef, fechaRef, pacienteRef, medicoRef];
  const handleFormKeyDown = (e) => {
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    if (e.target === folioRef.current && !folio.trim() && folioSugerido) {
      setFolio(folioSugerido);
    }
    if (e.target === medicoRef.current || e.target === montoRef.current) {
      if (doctor) setDoctorText(doctor.full_name);
      save();
      return;
    }
    const i = order.findIndex(r => r.current === e.target);
    const next = order[i + 1]?.current;
    if (next) {
      next.focus();
      if (next.select && next.type !== 'date') next.select();
    }
  };

  // Fecha: H = hoy, - = día anterior, + = día siguiente
  const handleFechaKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'h') { e.preventDefault(); setFecha(today); }
    else if (k === '-' || k === 'subtract') { e.preventDefault(); setFecha(addDays(fecha, -1)); }
    else if ((k === '+' || k === 'add') && fecha < today) { e.preventDefault(); setFecha(addDays(fecha, 1)); }
  };

  const startEdit = (c) => {
    setEditId(c.id);
    setEditMonto(String(Number(c.honorario) || 0));
  };

  const cancelEdit = () => setEditId(null);

  const saveEdit = async (c) => {
    if (editMonto === '' || Number.isNaN(Number(editMonto)) || Number(editMonto) < 0) {
      onNotify?.('Escribe un monto válido, mayor o igual a 0.', 'error');
      return;
    }
    const res = await updateConsulta(c.id, { honorario: Number(editMonto) });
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

  const generales = consultas.filter(c => c.tipo === 'general').length;
  const nocturnas = consultas.filter(c => c.tipo === 'nocturna').length;
  const totalHonorarios = consultas.reduce((s, c) => s + (Number(c.honorario) || 0), 0);
  const doctorHint = doctorText.trim() && !doctor;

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

          <div className="form-group capture-wide">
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

          <div className="form-group capture-wide">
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

          <div className="form-group capture-tipo-field">
            <span className="form-label">
              Consulta
              <span className="auto-note">automática por la hora</span>
            </span>
            <div className="capture-tipo" aria-live="polite">
              <TipoLabel tipo={tipo} />
              <span className="muted num">{hora}</span>
            </div>
          </div>

          <div className="form-group capture-monto">
            <label className="form-label" htmlFor="cap-monto">
              Honorario (MXN)
              {montoManual !== null && Number(montoManual) !== montoSugerido && (
                <button type="button" className="link-btn" onClick={() => setMontoManual(null)}>usar {money(montoSugerido)}</button>
              )}
            </label>
            <input
              id="cap-monto"
              ref={montoRef}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              className={`form-input num ${montoManual !== null && Number(montoManual) !== montoSugerido ? 'is-edited' : ''}`}
              value={monto}
              onChange={(e) => setMontoManual(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-keyshortcuts="Alt+M"
            />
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
              El tipo lo decide la hora de captura: nocturna de 20:00 a 07:59, general el resto del día. El monto se puede cambiar.
            </p>
          )}
          <ul className="shortcuts" aria-label="Atajos de teclado">
            <li><kbd>Enter</kbd> siguiente campo, guarda en Médico o Monto</li>
            <li><kbd>{MOD}</kbd>+<kbd>Enter</kbd> guardar</li>
            <li><kbd>Esc</kbd> limpiar</li>
            <li><kbd>F2</kbd> ir al folio</li>
            <li><kbd>Alt</kbd>+<kbd>M</kbd> monto</li>
            <li>En fecha: <kbd>H</kbd> hoy, <kbd>−</kbd> <kbd>+</kbd> cambiar día</li>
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
            {consultas.length} {consultas.length === 1 ? 'consulta' : 'consultas'}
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
                <th>Consulta</th>
                <th className="right">Honorario</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {consultas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty">
                    <strong>Sin consultas este día</strong>
                    Captura la primera con el formulario de arriba.
                  </td>
                </tr>
              ) : (
                consultas.map(c => {
                  const editing = editId === c.id;
                  const onEditKey = (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); saveEdit(c); }
                    if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
                  };
                  return (
                    <tr key={c.id} className={`row ${editing ? 'row-editing' : ''}`}>
                      <td className="shrink num strong st-lead">{c.folio}</td>
                      <td className="shrink num st-a st-late" data-label="Hora">{c.hora?.slice(0, 5)}</td>
                      <td className="st-main cell-main">{c.paciente}</td>
                      <td>{c.doctor_name}</td>
                      <td className="st-b st-late" data-label="Consulta">
                        <TipoLabel tipo={c.tipo} />
                      </td>
                      <td className="right cell-money st-aside">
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
                            aria-label={`Honorario de la consulta ${c.folio}`}
                          />
                        ) : money(c.honorario)}
                      </td>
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
                              <button className="btn-icon" onClick={() => startEdit(c)} aria-label={`Corregir monto del folio ${c.folio}`} title="Corregir monto">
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
                  <td colSpan={4} className="total-label">{generales} {generales === 1 ? 'general' : 'generales'}, {nocturnas} {nocturnas === 1 ? 'nocturna' : 'nocturnas'}</td>
                  <td className="total-label">Honorarios</td>
                  <td className="total-value">{money(totalHonorarios)}</td>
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
