import React, { useState, useEffect, useCallback } from 'react';
import Combobox from './Combobox';
import { ChevronLeft, ChevronRight, Download, AlertTriangle, Plus, Eye, Pencil, Trash2, X, AlertCircle } from 'lucide-react';
import {
  mondayOf, addDays, toISODate, weekRange, weekLabel, shortDate, ddmmyy,
  buildWeeklyPayroll, downloadDoctorExcel, SECCIONES,
} from '../lib/payroll';
import {
  fetchConsultas, deleteConsulta, fetchTurnos, createTurno, updateTurno, deleteTurno,
  fetchAjustes, saveAjuste, deleteAjuste, fetchRoles, saveRol,
  TURNOS, turnoEnDiaTabulador, DIAS_24H_LABEL,
  ROLES_TURNO, guardiasDeRol, turnoDeRol, rolDeTurno, guardiaDeTurno, turnoDescripcion,
  TIPOS_PAGO, PROCEDIMIENTOS, procKey, CONCEPTO_LABELS, CONCEPTOS, HORARIO_LABELS, PUNTOS_SIN_CONSULTA,
} from '../lib/consultas';
import ConsultaForm, { money, resolveDoctor } from './ConsultaForm';

const SUBTOTAL_LABELS = {
  consultas: 'Consultas',
  corta_estancia: 'Corta estancia',
  ingresos: 'Ingresos',
  cirugias: 'Cirugías',
  turnos: 'Turnos',
};

/* ---------------------------------------------------------------
   Formulario de turno (nuevo o edición)
   --------------------------------------------------------------- */
function TurnoForm({ doctors, honorarios, editing = null, defaultFecha, defaultDoctor = '', medicoFijo = false, onSaved, onCancel, onNotify }) {
  const today = toISODate(new Date());
  const [fecha, setFecha] = useState(editing?.fecha || defaultFecha || today);
  const [doctorText, setDoctorText] = useState(editing?.doctor_name || defaultDoctor);
  const [rol, setRol] = useState(editing ? rolDeTurno(editing.tipo) : 'guardia');
  const [guardia, setGuardia] = useState(editing ? (guardiaDeTurno(editing) || 'MATUTINO') : 'MATUTINO');
  const [montoManual, setMontoManual] = useState(editing ? String(Number(editing.monto) || 0) : null);
  const tipo = turnoDeRol(rol, guardia);

  const changeRol = (r) => {
    setRol(r);
    const opciones = guardiasDeRol(r);
    if (!opciones.some(g => g.clave === guardia)) setGuardia(opciones[0].clave);
    setMontoManual(null);
  };
  const changeGuardia = (g) => {
    if (turnoDeRol(rol, g) !== tipo) setMontoManual(null);
    setGuardia(g);
  };
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const activeDoctors = doctors.filter(d => d.is_active !== false);
  const doctor = (medicoFijo && doctorText ? { full_name: doctorText } : null) || resolveDoctor(doctorText, activeDoctors)
    || (editing && doctorText === editing.doctor_name ? { full_name: editing.doctor_name } : null);
  const sugerido = Number(honorarios?.[tipo]) || 0;
  const monto = montoManual ?? String(sugerido);
  const fueraDeDia = !turnoEnDiaTabulador(tipo, fecha);

  const save = async (e) => {
    e?.preventDefault();
    setError('');
    if (!doctor) { setError(doctorText.trim() ? `"${doctorText.trim()}" no coincide con un solo médico.` : 'Elige al médico.'); return; }
    if (monto === '' || Number.isNaN(Number(monto)) || Number(monto) < 0) { setError('Escribe un monto válido.'); return; }
    setSaving(true);
    const datos = { fecha, doctor_name: doctor.full_name, tipo, guardia, monto: Number(monto) };
    const res = editing ? await updateTurno(editing.id, datos) : await createTurno(datos);
    setSaving(false);
    if (!res.success) { setError(res.error || 'No se pudo guardar el turno.'); return; }
    onNotify?.(editing ? 'Turno corregido.' : `Turno guardado: ${turnoDescripcion(datos)}, ${money(datos.monto)}.`);
    if (!editing) { setMontoManual(null); }
    onSaved?.(res.data);
  };

  return (
    <form className={`panel turno-form ${editing ? 'is-editing' : ''}`} onSubmit={save}
      onKeyDown={(e) => { if (e.key === 'Escape' && onCancel) { e.preventDefault(); onCancel(); } }} noValidate>
      {editing && <div className="edit-banner"><strong>Editando turno</strong></div>}
      <div className="turno-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="tur-fecha">Fecha</label>
          <input id="tur-fecha" type="date" className="form-input num" value={fecha} max={today} onChange={(e) => setFecha(e.target.value || today)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="tur-medico">Médico</label>
          {medicoFijo ? (
            <input id="tur-medico" className="form-input" value={doctorText} readOnly disabled />
          ) : (
            <Combobox id="tur-medico" className={doctorText.trim() && !doctor ? 'is-invalid' : ''}
              value={doctorText} onChange={setDoctorText}
              options={activeDoctors.map(d => ({ value: d.full_name, hint: d.specialty }))}
              onBlur={() => { if (doctor) setDoctorText(doctor.full_name); }}
              placeholder="Escribe parte del nombre" autoFocus={!editing} />
          )}
        </div>
        <fieldset className="turno-rol">
          <legend className="form-label">Médico</legend>
          <div className="radio-row">
            {ROLES_TURNO.map(r => (
              <label key={r.clave} className="radio">
                <input type="radio" name={`tur-rol-${editing?.id || 'nuevo'}`} value={r.clave} checked={rol === r.clave} onChange={() => changeRol(r.clave)} />
                {r.nombre}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="form-group">
          <label className="form-label" htmlFor="tur-guardia">Tipo de guardia</label>
          <select id="tur-guardia" className="form-select" value={guardia} onChange={(e) => changeGuardia(e.target.value)}>
            {guardiasDeRol(rol).map(g => <option key={g.clave} value={g.clave}>{g.nombre}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="tur-monto">
            Honorario (MXN)
            {!medicoFijo && montoManual !== null && Number(montoManual) !== sugerido && (
              <button type="button" className="link-btn" onClick={() => setMontoManual(null)}>usar {money(sugerido)}</button>
            )}
          </label>
          <input id="tur-monto" type="number" min="0" step="0.01" className="form-input num" value={monto} onChange={(e) => setMontoManual(e.target.value)} onFocus={(e) => e.target.select()}
            readOnly={medicoFijo} disabled={medicoFijo} title={medicoFijo ? 'Según el tabulador; administración puede ajustarlo' : undefined} />
        </div>
        <div className="turno-submit">
          {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancelar</button>}
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar turno'}</button>
        </div>
      </div>
      <div className="capture-foot">
        {error
          ? <p className="form-error" role="alert"><AlertCircle size={14} /> {error}</p>
          : fueraDeDia
            ? <p className="form-hint rule-note">El tabulador contempla este turno solo los {DIAS_24H_LABEL}. Se puede guardar, pero revísalo.</p>
            : <p className="form-hint">El turno se suma a la sección Turnos de la nómina del médico.</p>}
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------
   Total editable: guarda la diferencia como ajuste con motivo
   --------------------------------------------------------------- */
function TotalEditable({ doctor, onSave, onRemove, readOnly = false }) {
  const [editing, setEditing] = useState(false);
  const [valor, setValor] = useState(String(doctor.total));
  const [motivo, setMotivo] = useState(doctor.ajusteMotivo || '');
  const [error, setError] = useState('');

  const open = () => {
    setValor(String(doctor.total));
    setMotivo(doctor.ajusteMotivo || '');
    setError('');
    setEditing(true);
  };

  const save = async (e) => {
    e?.preventDefault();
    if (valor === '' || Number.isNaN(Number(valor)) || Number(valor) < 0) { setError('Escribe un total válido, mayor o igual a 0.'); return; }
    const res = await onSave(Number(valor), motivo);
    if (res?.success) setEditing(false);
    else setError(res?.error || 'No se pudo guardar el total.');
  };

  const diferencia = Number(valor) - doctor.totalCalculado;

  if (editing) {
    return (
      <form className="sheet-total total-edit" onSubmit={save}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditing(false); } }}>
        <div className="total-edit-fields">
          <div className="form-group">
            <label className="form-label" htmlFor="total-final">Total final (MXN)</label>
            <input id="total-final" type="number" min="0" step="0.01" className="form-input num total-input" value={valor}
              onChange={(e) => setValor(e.target.value)} onFocus={(e) => e.target.select()} autoFocus />
          </div>
          <div className="form-group grow">
            <label className="form-label" htmlFor="total-motivo">Motivo del ajuste</label>
            <input id="total-motivo" className="form-input" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. bono, descuento por anticipo, redondeo" />
          </div>
        </div>
        <p className="form-hint">
          Calculado: <span className="num">{money(doctor.totalCalculado)}</span>.
          {!Number.isNaN(diferencia) && diferencia !== 0 && <> Ajuste: <strong className="num">{diferencia > 0 ? '+' : ''}{money(diferencia)}</strong>.</>}
          {error && <span className="form-error"> {error}</span>}
        </p>
        <div className="total-edit-actions">
          <button type="button" className="btn" onClick={() => setEditing(false)}>Cancelar</button>
          <button type="submit" className="btn btn-primary">Guardar total</button>
        </div>
      </form>
    );
  }

  return (
    <div className="sheet-total-block">
      {doctor.ajuste !== 0 && (
        <>
          <div className="sheet-adjust-row">
            <span>Total calculado</span>
            <span className="num">{money(doctor.totalCalculado)}</span>
          </div>
          <div className="sheet-adjust-row">
            <span>
              Ajuste{doctor.ajusteMotivo && <span className="muted">: {doctor.ajusteMotivo}</span>}
              {!readOnly && <button type="button" className="link-btn" onClick={onRemove}>quitar</button>}
            </span>
            <span className="num">{doctor.ajuste > 0 ? '+' : ''}{money(doctor.ajuste)}</span>
          </div>
        </>
      )}
      <div className="sheet-total">
        <span>Total</span>
        <strong className="num">{money(doctor.total)}</strong>
        {!readOnly && (
          <button type="button" className="btn-icon bordered" onClick={open} aria-label="Editar total final" title="Editar total final">
            <Pencil size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

/** Botón "Agregar" de cada apartado y con qué viene lleno el formulario. */
const AGREGAR_LABELS = {
  consultas: 'Agregar consulta',
  corta_estancia: 'Agregar corta estancia',
  ingresos: 'Agregar ingreso',
  cirugias: 'Agregar cirugía',
  turnos: 'Agregar turno',
};
const PRESET_SECCION = {
  consultas: {},
  corta_estancia: { tipoPago: 'corta_estancia' },
  ingresos: { tipoPago: 'hospitalizacion' },
  cirugias: { programacion: true },
};

/* ---------------------------------------------------------------
   Vista previa de la nómina de un médico (mismo formato que el Excel)
   --------------------------------------------------------------- */
function NominaSheet({ doctor, monday, readOnly = false, turnosEditables = false, onEditConsulta, onDeleteConsulta, onEditTurno, onDeleteTurno, onAdd, onSaveTotal, onRemoveAjuste }) {
  return (
    <div className="sheet">
      <div className="sheet-head">
        <div className="sheet-title">
          <strong>Área de administración</strong>
          <span>Nómina semanal</span>
        </div>
        <dl className="sheet-meta">
          <div><dt>Semana</dt><dd>{weekLabel(monday)}</dd></div>
          <div><dt>Fecha de pago</dt><dd className="muted">Por definir</dd></div>
          <div><dt>Nombre</dt><dd className="strong">{doctor.name}</dd></div>
          <div><dt>Puesto</dt><dd>{doctor.rolNombre || doctor.specialty || 'Médico General'}</dd></div>
        </dl>
      </div>

      {SECCIONES.map(sec => {
        const lineas = doctor.secciones[sec.clave] || [];
        const esTurno = sec.clave === 'turnos';
        const editable = !readOnly || (esTurno && turnosEditables);
        return (
          <section key={sec.clave} className="sheet-section">
            <div className="sheet-section-head">
              <h4 className="sheet-section-title">{sec.titulo}</h4>
              {editable && (
                <button type="button" className="btn btn-sm sheet-add" onClick={() => onAdd(sec.clave)}>
                  <Plus size={14} />
                  {AGREGAR_LABELS[sec.clave]}
                </button>
              )}
            </div>
            <div className="table-scroll">
              <table className="data-table sheet-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    {esTurno ? <th>Turno</th> : <th>Folio</th>}
                    {esTurno ? <th>Guardia</th> : <th>Nombre</th>}
                    {!esTurno && <th>{sec.clave === 'cirugias' ? 'Cirugía' : 'Servicio'}</th>}
                    <th className="right">Honorarios</th>
                    {editable && <th><span className="sr-only">Acciones</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {lineas.length === 0 ? (
                    <tr><td colSpan={(esTurno ? 5 : 6) - (editable ? 0 : 1)} className="muted sheet-empty">Sin registros</td></tr>
                  ) : lineas.map((l, i) => (
                    <tr key={`${l.ref.id}-${i}`} className="row">
                      <td className="shrink num sh-fecha">{ddmmyy(l.fecha)}</td>
                      {esTurno ? (
                        <>
                          <td className="sh-nombre">{l.turno}</td>
                          <td className="sh-servicio">
                            {l.guardia}
                            {l.fueraDeDia && <span className="cell-sub rule-note">Fuera de los días del tabulador</span>}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="shrink num sh-folio">{l.folio}</td>
                          <td className="sh-nombre">{String(l.nombre || '').toUpperCase()}</td>
                          <td className="sh-servicio">{l.servicio}</td>
                        </>
                      )}
                      <td className={`right cell-money sh-monto ${l.monto ? '' : 'fee-missing'}`}>{money(l.monto)}</td>
                      {editable && <td className="shrink right sh-acc">
                        <div className="cell-actions">
                          {esTurno ? (
                            <>
                              <button className="btn-icon" onClick={() => onEditTurno(l.ref.id)} aria-label="Editar turno" title="Editar turno"><Pencil size={14} /></button>
                              <button className="btn-icon danger" onClick={() => onDeleteTurno(l.ref.id)} aria-label="Eliminar turno" title="Eliminar turno"><Trash2 size={14} /></button>
                            </>
                          ) : (
                            <>
                              <button className="btn-icon" onClick={() => onEditConsulta(l.ref.id)} aria-label={`Editar folio ${l.folio}`} title="Editar registro"><Pencil size={14} /></button>
                              <button className="btn-icon danger" onClick={() => onDeleteConsulta(l.ref.id)} aria-label={`Eliminar folio ${l.folio}`} title="Eliminar registro"><Trash2 size={14} /></button>
                            </>
                          )}
                        </div>
                      </td>}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={esTurno ? 3 : 4} className="total-label">Subtotal</td>
                    <td className="total-value">{money(doctor.subtotales[sec.clave])}</td>
                    {editable && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        );
      })}

      <TotalEditable key={`${doctor.name}-${doctor.total}`} doctor={doctor} readOnly={readOnly} onSave={onSaveTotal} onRemove={onRemoveAjuste} />
    </div>
  );
}

/* ---------------------------------------------------------------
   Nómina
   --------------------------------------------------------------- */
export default function PayrollView({
  doctors,
  honorarios,
  activeUser,
  medico = null, // nombre del médico con sesión: solo ve su nómina, sin editar
  onCreateDoctor,
  onUpdateDoctor,
  onSaveHonorarios,
  onNotify,
}) {
  const [selectedSection, setSection] = useState('corte'); // 'corte' | 'turnos' | 'medicos' | 'honorarios'
  const section = medico ? 'corte' : selectedSection;
  const [monday, setMonday] = useState(() => mondayOf(toISODate(new Date())));
  const [consultas, setConsultas] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [ajustes, setAjustes] = useState([]);
  const [roles, setRoles] = useState([]);
  const [downloading, setDownloading] = useState(null);

  // Vista previa y edición
  const [previewName, setPreviewName] = useState(null);
  const [editConsultaId, setEditConsultaId] = useState(null);
  const [editTurnoId, setEditTurnoId] = useState(null);
  const [adding, setAdding] = useState(null); // apartado al que se agrega un registro desde la vista previa

  // Alta de médico
  const [newName, setNewName] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('');
  const [doctorError, setDoctorError] = useState('');

  // Honorarios por concepto
  const toForm = (h) => Object.fromEntries(CONCEPTOS.map(k => [k, h?.[k] ?? '']));
  const [fees, setFees] = useState(() => toForm(honorarios));
  const [feeError, setFeeError] = useState('');
  useEffect(() => { setFees(toForm(honorarios)); }, [honorarios]);

  const loadWeek = useCallback(async () => {
    const { start, end } = weekRange(monday);
    const [c, t, a, r] = await Promise.all([fetchConsultas(start, end), fetchTurnos(start, end), fetchAjustes(start), fetchRoles(start)]);
    // La base ya filtra por médico (RLS); esto cubre el modo demo
    const mio = (x) => !medico || x.doctor_name === medico;
    setConsultas(c.filter(mio));
    setTurnos(t.filter(mio));
    setAjustes(a.filter(mio));
    setRoles(r.filter(mio));
  }, [monday, medico]);

  useEffect(() => { loadWeek(); }, [loadWeek]);

  const thisMonday = mondayOf(toISODate(new Date()));
  const payroll = buildWeeklyPayroll(consultas, turnos, monday, doctors, ajustes, roles);
  const missingTotal = payroll.doctors.reduce((s, d) => s + d.missingFees, 0);
  const previewDoctor = payroll.doctors.find(d => d.name === previewName) || null;
  // A quién se agrega un registro: el médico de la vista previa o, con sesión de médico, él mismo
  const addName = previewDoctor?.name || (medico && adding === 'turnos' ? medico : null);
  const editConsulta = consultas.find(c => c.id === editConsultaId) || null;
  const editTurno = turnos.find(t => t.id === editTurnoId) || null;

  // Esc cierra la vista previa cuando no hay una edición abierta
  useEffect(() => {
    if (!previewName || editConsultaId || editTurnoId || adding) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.activeElement?.closest?.('.total-edit')) return;
      setPreviewName(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewName, editConsultaId, editTurnoId, adding]);

  const handleDownload = async (doctor) => {
    setDownloading(doctor.name);
    try {
      await downloadDoctorExcel(doctor, monday, activeUser?.name);
    } catch (err) {
      console.error(err);
      onNotify?.('No se pudo generar el Excel. Intenta de nuevo.', 'error');
    }
    setDownloading(null);
  };

  const handleDownloadAll = async () => {
    setDownloading('__all__');
    try {
      for (const doc of payroll.doctors) {
        await downloadDoctorExcel(doc, monday, activeUser?.name);
        // pausa breve para que el navegador acepte varias descargas seguidas
        await new Promise(r => setTimeout(r, 400));
      }
      onNotify?.(`${payroll.doctors.length} archivos de nómina descargados.`);
    } catch (err) {
      console.error(err);
      onNotify?.('No se pudieron generar todos los Excel.', 'error');
    }
    setDownloading(null);
  };

  const handleSaveTotal = async (doctor, totalNuevo, motivo) => {
    const monto = Math.round((totalNuevo - doctor.totalCalculado) * 100) / 100;
    const res = monto === 0
      ? await deleteAjuste({ semana: monday, doctor_name: doctor.name })
      : await saveAjuste({ semana: monday, doctor_name: doctor.name, monto, motivo });
    if (res.success) {
      onNotify?.(monto === 0 ? 'Total sin ajuste.' : `Total de ${doctor.name} ajustado a ${money(totalNuevo)}.`);
      loadWeek();
    }
    return res;
  };

  const handleRemoveAjuste = async (doctor) => {
    const res = await deleteAjuste({ semana: monday, doctor_name: doctor.name });
    if (res.success) { onNotify?.('Ajuste quitado.'); loadWeek(); }
    else onNotify?.(res.error || 'No se pudo quitar el ajuste.', 'error');
  };

  const handleRol = async (doc, rol) => {
    const res = await saveRol({ semana: monday, doctor_name: doc.name, rol });
    if (res.success) {
      setRoles(prev => [...prev.filter(r => !(r.semana === monday && r.doctor_name === doc.name)), res.data]);
      onNotify?.(`${doc.name}: ${ROLES_TURNO.find(r => r.clave === rol)?.nombre.toLowerCase()} esta semana.`);
    } else {
      onNotify?.(res.error || 'No se pudo guardar el puesto.', 'error');
    }
  };

  const handleDeleteConsulta = async (id) => {
    const c = consultas.find(x => x.id === id);
    if (!c || !window.confirm(`¿Eliminar el folio ${c.folio} de ${c.paciente}? Se quitan también sus extras de la nómina.`)) return;
    const res = await deleteConsulta(id);
    if (res.success) { onNotify?.(`Folio ${c.folio} eliminado.`); loadWeek(); }
    else onNotify?.(res.error || 'No se pudo eliminar el registro.', 'error');
  };

  // Fecha sugerida al agregar desde la vista previa: hoy si cae en la semana; si no, el domingo de esa semana
  const fechaParaAgregar = () => {
    const today = toISODate(new Date());
    const { start, end } = weekRange(monday);
    if (today >= start && today <= end) return today;
    return end < today ? end : today;
  };

  const handleDeleteTurno = async (id) => {
    const t = turnos.find(x => x.id === id);
    if (!t || !window.confirm(`¿Eliminar el turno del ${ddmmyy(t.fecha)} de ${t.doctor_name}?`)) return;
    const res = await deleteTurno(id);
    if (res.success) { onNotify?.('Turno eliminado.'); loadWeek(); }
    else onNotify?.(res.error || 'No se pudo eliminar el turno.', 'error');
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setDoctorError('');
    const name = newName.trim();
    if (!name) { setDoctorError('Escribe el nombre completo.'); return; }
    if (doctors.some(d => d.full_name.toLowerCase() === name.toLowerCase())) { setDoctorError('Ese médico ya está en el catálogo.'); return; }
    const res = await onCreateDoctor({ full_name: name, specialty: newSpecialty.trim() || 'Médico General' });
    if (res?.success) { setNewName(''); setNewSpecialty(''); }
    else setDoctorError(res?.error || 'No se pudo agregar al médico.');
  };

  const handleSaveFees = async (e) => {
    e.preventDefault();
    setFeeError('');
    const bad = CONCEPTOS.find(k => fees[k] === '' || Number.isNaN(Number(fees[k])) || Number(fees[k]) < 0);
    if (bad) { setFeeError(`Escribe un monto válido para ${CONCEPTO_LABELS[bad].toLowerCase()}.`); return; }
    const res = await onSaveHonorarios(Object.fromEntries(CONCEPTOS.map(k => [k, Number(fees[k])])));
    if (!res?.success) setFeeError(res?.error || 'No se pudieron guardar los honorarios.');
  };

  const weekNav = (
    <div className="date-nav">
      <button className="btn-icon bordered" onClick={() => setMonday(addDays(monday, -7))} title="Semana anterior" aria-label="Semana anterior"><ChevronLeft size={16} /></button>
      <button className="btn" onClick={() => setMonday(thisMonday)} disabled={monday === thisMonday}>Esta semana</button>
      <button className="btn-icon bordered" onClick={() => setMonday(addDays(monday, 7))} title="Semana siguiente" aria-label="Semana siguiente"><ChevronRight size={16} /></button>
    </div>
  );

  const feeInput = (k, nota) => (
    <div key={k} className="form-group">
      <label className="form-label" htmlFor={`fee-${k}`}>
        {CONCEPTO_LABELS[k]}
        {nota && <span className="auto-note">{nota}</span>}
      </label>
      <input id={`fee-${k}`} type="number" min="0" step="0.01" className="form-input num" value={fees[k]} onChange={(e) => setFees(f => ({ ...f, [k]: e.target.value }))} />
    </div>
  );

  const weekTurnos = [...turnos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.doctor_name.localeCompare(b.doctor_name, 'es'));

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{medico ? 'Mi nómina' : 'Nómina de médicos'}</h1>
          <p className="page-summary">
            {medico
              ? 'Tus honorarios por consultas, ingresos, procedimientos y turnos, de lunes a domingo, según los folios que tienes asignados.'
              : 'Honorarios por consultas, ingresos, procedimientos y turnos, de lunes a domingo.'}
          </p>
        </div>
        {!medico && <nav className="subtabs" aria-label="Secciones de nómina">
          {[['corte', 'Corte semanal'], ['turnos', 'Turnos'], ['medicos', 'Médicos'], ['honorarios', 'Honorarios']].map(([k, label]) => (
            <button key={k} className={`subtab ${section === k ? 'active' : ''}`} onClick={() => setSection(k)}>
              {label}{k === 'medicos' && <span className="muted num"> {doctors.length}</span>}
            </button>
          ))}
        </nav>}
      </div>

      {section === 'corte' && (
        <>
          <div className="week-bar">
            {weekNav}
            <div>
              <h2 className="week-title">Semana del {weekLabel(monday)}</h2>
              <p className="page-summary">
                <strong>{payroll.totals.consults}</strong> {payroll.totals.consults === 1 ? 'registro' : 'registros'} y <strong>{payroll.totals.turnos}</strong> {payroll.totals.turnos === 1 ? 'turno' : 'turnos'} de <strong>{payroll.doctors.length}</strong> {payroll.doctors.length === 1 ? 'médico' : 'médicos'},{' '}
                <strong className="num">{money(payroll.totals.fees)}</strong> en honorarios
              </p>
            </div>
            {payroll.doctors.length > 1 && (
              <button className="btn btn-primary" onClick={handleDownloadAll} disabled={downloading !== null}>
                <Download size={15} />
                {downloading === '__all__' ? 'Generando…' : `Descargar los ${payroll.doctors.length} Excel`}
              </button>
            )}
          </div>

          {missingTotal > 0 && !medico && (
            <div className="alert alert-danger payroll-alert" role="note">
              <AlertTriangle size={16} />
              <div>
                <strong>{missingTotal} {missingTotal === 1 ? 'registro sin' : 'registros sin'} honorario</strong>
                Revísalos en la vista previa antes de mandar los Excel; en el Excel salen en rojo.
              </div>
            </div>
          )}

          {payroll.doctors.length === 0 ? (
            <section className="panel">
              <div className="empty">
                <strong>Sin registros en esta semana</strong>
                {medico
                  ? <>Aquí aparecen tus folios y turnos de la semana.<button type="button" className="btn btn-sm" onClick={() => setAdding('turnos')}><Plus size={14} />Agregar turno trabajado</button></>
                  : 'Aquí aparecen las consultas capturadas y los turnos registrados.'}
              </div>
            </section>
          ) : (
            <div className="doctor-cards">
              {payroll.doctors.map(doc => (
                <section key={doc.name} className="panel doctor-card">
                  <div className="doctor-card-head">
                    <div>
                      <h3 className="panel-title">{doc.name}</h3>
                      <p className="muted">
                        {doc.resumen || 'Sin registros'}
                        {!doc.inCatalog && <span className="not-in-catalog">. No está en el catálogo de médicos</span>}
                      </p>
                      {medico ? (
                        doc.rolNombre && <p className="muted">Puesto: {doc.rolNombre}</p>
                      ) : (
                      <fieldset className="rol-picker">
                        <legend className="sr-only">Puesto de {doc.name} esta semana</legend>
                        {ROLES_TURNO.map(r => (
                          <label key={r.clave} className={`rol-option ${doc.rol === r.clave ? 'checked' : ''}`}>
                            <input type="radio" name={`rol-${doc.name}`} value={r.clave} checked={doc.rol === r.clave}
                              onChange={() => handleRol(doc, r.clave)} />
                            {r.nombre}
                          </label>
                        ))}
                      </fieldset>
                      )}
                      {doc.guardias.length > 0 && (
                        <ul className="guardia-chips" aria-label="Guardias de la semana">
                          {doc.guardias.map(g => (
                            <li key={g.texto} className={`guardia-chip ${g.texto.startsWith('Médico de apoyo') ? 'is-apoyo' : ''}`}>
                              {g.texto}{g.n > 1 && <span className="num"> × {g.n}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {doc.pendientes > 0 && (
                        <p className="rule-note form-hint">
                          {doc.pendientes} {doc.pendientes === 1 ? 'registro pendiente' : 'registros pendientes'}: el paciente no se ha ido y el tipo de pago puede cambiar.
                        </p>
                      )}
                      {doc.turnosFueraDeDia > 0 && (
                        <p className="rule-note form-hint">{doc.turnosFueraDeDia} {doc.turnosFueraDeDia === 1 ? 'turno' : 'turnos'} de 24 h fuera de los días del tabulador.</p>
                      )}
                    </div>
                    <span className="doctor-total">
                      <span className="muted">Total</span>
                      <strong className="num">{money(doc.total)}</strong>
                      {doc.ajuste !== 0 && (
                        <span className="adjust-note num">con ajuste de {doc.ajuste > 0 ? '+' : ''}{money(doc.ajuste)}</span>
                      )}
                    </span>
                  </div>
                  <dl className="subtotals">
                    {SECCIONES.map(s => (
                      <div key={s.clave} className={doc.subtotales[s.clave] ? '' : 'is-zero'}>
                        <dt>{SUBTOTAL_LABELS[s.clave]}</dt>
                        <dd className="num">{money(doc.subtotales[s.clave])}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="doctor-card-actions">
                    <button className="btn" onClick={() => setPreviewName(doc.name)}>
                      <Eye size={14} />
                      Vista previa
                    </button>
                    <button className="btn" onClick={() => handleDownload(doc)} disabled={downloading !== null}>
                      <Download size={14} />
                      {downloading === doc.name ? 'Generando…' : 'Descargar Excel'}
                    </button>
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {section === 'turnos' && (
        <>
          <TurnoForm
            key="nuevo"
            doctors={doctors}
            honorarios={honorarios}
            defaultFecha={toISODate(new Date())}
            onSaved={(t) => { if (t?.fecha) setMonday(mondayOf(t.fecha)); loadWeek(); }}
            onNotify={onNotify}
          />
          <div className="week-bar">
            {weekNav}
            <div><h2 className="week-title">Turnos de la semana del {weekLabel(monday)}</h2></div>
          </div>
          <section className="panel">
            <div className="table-scroll">
              <table className="data-table stack">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Médico</th>
                    <th>Turno</th>
                    <th className="right">Honorario</th>
                    <th><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {weekTurnos.length === 0 ? (
                    <tr><td colSpan={5} className="empty"><strong>Sin turnos esta semana</strong>Registra el primero con el formulario de arriba.</td></tr>
                  ) : weekTurnos.map(t => (
                    <tr key={t.id} className="row">
                      <td className="shrink num st-lead">{shortDate(t.fecha)}</td>
                      <td className="st-main cell-main">{t.doctor_name}</td>
                      <td>
                        {turnoDescripcion(t)}
                        {!turnoEnDiaTabulador(t.tipo, t.fecha) && <span className="cell-sub rule-note">Fuera de los días del tabulador</span>}
                      </td>
                      <td className="right cell-money strong st-aside">{money(t.monto)}</td>
                      <td className="shrink right st-end st-late">
                        <div className="cell-actions">
                          <button className="btn-icon" onClick={() => setEditTurnoId(t.id)} aria-label="Editar turno" title="Editar"><Pencil size={15} /></button>
                          <button className="btn-icon danger" onClick={() => handleDeleteTurno(t.id)} aria-label="Eliminar turno" title="Eliminar"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {section === 'medicos' && (
        <section className="panel">
          <form className="panel-bar doctor-form" onSubmit={handleAddDoctor}>
            <div className="form-group grow">
              <label className="form-label" htmlFor="doc-name">Nombre completo</label>
              <input id="doc-name" className="form-input sm" placeholder="Ana Lucía Pérez Ortiz" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div className="form-group grow">
              <label className="form-label" htmlFor="doc-specialty">Puesto o especialidad</label>
              <input id="doc-specialty" className="form-input sm" placeholder="Médico General" value={newSpecialty} onChange={(e) => setNewSpecialty(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary"><Plus size={15} />Agregar médico</button>
            {doctorError && <p className="form-error">{doctorError}</p>}
          </form>
          <div className="table-scroll">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Médico</th>
                  <th>Puesto</th>
                  <th>Estado</th>
                  <th><span className="sr-only">Acción</span></th>
                </tr>
              </thead>
              <tbody>
                {doctors.map(doc => (
                  <tr key={doc.id} className="row">
                    <td className={`st-main ${doc.is_active === false ? 'muted' : 'cell-main'}`}>{doc.full_name}</td>
                    <td className="muted">{doc.specialty}</td>
                    <td className="st-a">{doc.is_active === false ? <span className="muted">Inactivo</span> : 'Activo'}</td>
                    <td className="shrink right st-aside">
                      <button className="btn" onClick={() => onUpdateDoctor(doc.id, { is_active: doc.is_active === false })}
                        title={doc.is_active === false ? 'Volver a mostrarlo en la captura' : 'Ya no aparecerá en la captura; su historial se conserva'}>
                        {doc.is_active === false ? 'Activar' : 'Dar de baja'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel-foot">
            <span>El nombre no se puede cambiar después: la nómina agrupa los registros por nombre.</span>
          </div>
        </section>
      )}

      {section === 'honorarios' && (
        <section className="panel">
          <form onSubmit={handleSaveFees}>
            <div className="panel-bar">
              <div>
                <h3 className="panel-title">Honorarios médico general 2026</h3>
                <p className="muted">Precios del tabulador, iguales para todos los médicos. Se aplican a lo que se capture a partir de ahora.</p>
              </div>
            </div>
            <div className="fees-blocks">
              <div>
                <h4 className="fees-title">Tipo de pago</h4>
                <div className="fees-grid">
                  {TIPOS_PAGO.map(k => feeInput(k, k === 'ayudantia' ? 'indicado por la clínica' : HORARIO_LABELS[k]))}
                </div>
              </div>
              <div>
                <h4 className="fees-title">Extras</h4>
                <div className="fees-grid">
                  {feeInput('punto_sutura')}
                  {feeInput('dia_hospitalizacion')}
                  {feeInput('programacion_cirugia', 'no viene en el tabulador')}
                </div>
                <p className="form-hint fees-rule">A partir del {PUNTOS_SIN_CONSULTA}.º punto de sutura no se paga la consulta.</p>
              </div>
              <div>
                <h4 className="fees-title">Procedimientos</h4>
                <div className="fees-grid">
                  {PROCEDIMIENTOS.map(p => feeInput(procKey(p.clave)))}
                </div>
              </div>
              <div>
                <h4 className="fees-title">Turnos</h4>
                <div className="fees-grid">
                  {TURNOS.map(t => feeInput(t.clave, t.dias ? 'L, Mi, V y S' : (t.clave === 'turno_apoyo' ? 'no viene en el tabulador' : '')))}
                </div>
              </div>
            </div>
            <div className="panel-foot fees-foot">
              {feeError ? <span className="form-error">{feeError}</span> : <span>Lo ya capturado conserva el monto con el que se registró.</span>}
              <button type="submit" className="btn btn-primary">Guardar honorarios</button>
            </div>
          </form>
        </section>
      )}

      {/* Vista previa de la nómina de un médico */}
      {previewDoctor && (
        <div className="modal-overlay" onClick={() => setPreviewName(null)}>
          <div className="modal sheet-modal" role="dialog" aria-modal="true" aria-labelledby="preview-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title" id="preview-title">Nómina de {previewDoctor.name}</h2>
                <p className="modal-sub">Semana del {weekLabel(monday)}.{medico ? ' Agrega aquí tus turnos trabajados; si algo más no coincide, avisa a administración.' : ' Corrige lo necesario antes de descargar.'}</p>
              </div>
              <button className="btn-icon" onClick={() => setPreviewName(null)} aria-label="Cerrar"><X size={18} /></button>
            </div>
            <div className="modal-body">
              <NominaSheet
                doctor={previewDoctor}
                monday={monday}
                readOnly={Boolean(medico)}
                turnosEditables
                onEditConsulta={setEditConsultaId}
                onDeleteConsulta={handleDeleteConsulta}
                onAdd={setAdding}
                onEditTurno={setEditTurnoId}
                onDeleteTurno={handleDeleteTurno}
                onSaveTotal={(total, motivo) => handleSaveTotal(previewDoctor, total, motivo)}
                onRemoveAjuste={() => handleRemoveAjuste(previewDoctor)}
              />
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setPreviewName(null)}>Cerrar</button>
              <button className="btn btn-primary" onClick={() => handleDownload(previewDoctor)} disabled={downloading !== null}>
                <Download size={15} />
                {downloading === previewDoctor.name ? 'Generando…' : 'Descargar Excel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Agregar un registro a un apartado desde la vista previa */}
      {addName && adding && (!medico || adding === 'turnos') && (
        <div className="modal-overlay modal-top" onClick={() => setAdding(null)}>
          <div className="modal edit-modal" role="dialog" aria-modal="true" aria-label={`${AGREGAR_LABELS[adding]} a ${addName}`} onClick={(e) => e.stopPropagation()}>
            {adding === 'turnos' ? (
              <TurnoForm
                key={`nuevo-turno-${addName}`}
                doctors={doctors}
                honorarios={honorarios}
                defaultFecha={fechaParaAgregar()}
                defaultDoctor={addName}
                medicoFijo={Boolean(medico)}
                onSaved={() => { setAdding(null); loadWeek(); }}
                onCancel={() => setAdding(null)}
                onNotify={onNotify}
              />
            ) : (
              <ConsultaForm
                key={`nuevo-${adding}-${addName}`}
                doctors={doctors}
                honorarios={honorarios}
                preset={{ ...PRESET_SECCION[adding], doctorText: addName, fecha: fechaParaAgregar() }}
                banner={`${AGREGAR_LABELS[adding]} a la nómina de ${addName}`}
                onSaved={() => { setAdding(null); loadWeek(); }}
                onCancel={() => setAdding(null)}
                onNotify={onNotify}
              />
            )}
          </div>
        </div>
      )}

      {/* Edición de un registro de consulta */}
      {editConsulta && !medico && (
        <div className="modal-overlay modal-top" onClick={() => setEditConsultaId(null)}>
          <div className="modal edit-modal" role="dialog" aria-modal="true" aria-label={`Editar folio ${editConsulta.folio}`} onClick={(e) => e.stopPropagation()}>
            <ConsultaForm
              key={editConsulta.id}
              doctors={doctors}
              honorarios={honorarios}
              editing={editConsulta}
              onSaved={() => { setEditConsultaId(null); loadWeek(); }}
              onCancel={() => setEditConsultaId(null)}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}

      {/* Edición de un turno */}
      {editTurno && (
        <div className="modal-overlay modal-top" onClick={() => setEditTurnoId(null)}>
          <div className="modal edit-modal" role="dialog" aria-modal="true" aria-label="Editar turno" onClick={(e) => e.stopPropagation()}>
            <TurnoForm
              key={editTurno.id}
              doctors={doctors}
              honorarios={honorarios}
              editing={editTurno}
              medicoFijo={Boolean(medico)}
              onSaved={() => { setEditTurnoId(null); loadWeek(); }}
              onCancel={() => setEditTurnoId(null)}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}
    </div>
  );
}
