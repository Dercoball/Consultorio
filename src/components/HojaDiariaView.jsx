import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Printer, Eye, EyeOff, Pencil, Trash2, X, Download, Undo2 } from 'lucide-react';
import { fetchConsultas, deleteConsulta, updateConsulta, observacionesDe, esSinFolio, enHoja, vaEnHojaDiaria, VISITA_LABELS } from '../lib/consultas';
import { toISODate, addDays, mondayOf, weekRange, weekLabel, ddmmyy } from '../lib/payroll';
import { downloadHojaExcel, ordenarHoja, SEXO_HOJA } from '../lib/hoja';
import ConsultaForm from './ConsultaForm';
import AvisoCarga from './AvisoCarga';
import { useCarga } from '../lib/useCarga';

const conteo = (rows) => {
  const m = rows.filter(c => c.sexo === 'M').length;
  const f = rows.filter(c => c.sexo === 'F').length;
  return `${rows.length} ${rows.length === 1 ? 'paciente' : 'pacientes'}, ${m} M, ${f} F`;
};

/**
 * Tabla con el formato de la clínica: FECHA, FOLIO, PACIENTE, EDAD, SEXO,
 * DIAGNOSTICOS, PRIMERA VEZ, SUBSECUENTE y OBSERVACIONES. Solo aparecen los
 * días con registros; el primer renglón de cada día lleva una línea más marcada.
 */
function HojaTabla({ rows, medico, onEdit, onDelete, onQuitar }) {
  const lista = ordenarHoja(rows);
  const acciones = Boolean(onEdit || onQuitar);
  return (
    <div className="table-scroll">
      <table className="data-table stack hoja-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Folio</th>
            <th>Paciente</th>
            <th className="center">Edad</th>
            <th className="center">Sexo</th>
            <th>Diagnósticos</th>
            {!medico && <th>Médico</th>}
            <th className="center">Primera vez</th>
            <th className="center">Subsecuente</th>
            <th>Observaciones</th>
            {acciones && <th className="no-print"><span className="sr-only">Acciones</span></th>}
          </tr>
        </thead>
        <tbody>
          {lista.map((c, i) => {
            const obs = observacionesDe(c);
            const nuevoDia = i === 0 || lista[i - 1].fecha !== c.fecha;
            return (
              <tr key={c.id} className={`row ${nuevoDia ? 'nuevo-dia' : ''}`}>
                <td className="shrink num strong st-aside hoja-fecha-cell">{ddmmyy(c.fecha)}</td>
                <td className={`shrink num strong st-lead ${esSinFolio(c.folio) ? 'sin-folio' : ''}`}>{c.folio}</td>
                <td className="st-main cell-main hoja-mayus">{c.paciente}</td>
                <td className="shrink num center st-a" data-label="Edad">{c.edad || <span className="muted">—</span>}</td>
                <td className="shrink center st-b" data-label="Sexo">{SEXO_HOJA[c.sexo] || <span className="muted">—</span>}</td>
                <td className="hoja-dx hoja-mayus" data-label="Diagnósticos">{c.diagnostico || <span className="muted no-print">Sin diagnóstico</span>}</td>
                {!medico && <td className="hoja-mayus" data-label="Médico">{c.doctor_name}</td>}
                <td className="shrink center hoja-x" data-label="Primera vez">{c.visita === 'primera_vez' ? 'X' : ''}</td>
                <td className="shrink center hoja-x" data-label="Subsecuente">{c.visita === 'subsecuente' ? 'X' : ''}</td>
                <td className="hoja-visita-movil" data-label="Visita">{VISITA_LABELS[c.visita] || ''}</td>
                <td className="hoja-obs" data-label={obs ? 'Observaciones' : undefined}>{obs}</td>
                {acciones && (
                  <td className="shrink right st-end no-print">
                    <div className="cell-actions">
                      {onQuitar && (
                        <button className="btn-icon" onClick={() => onQuitar(c)} aria-label={`Quitar folio ${c.folio} de la hoja diaria`}
                          title="Quitar de la hoja diaria (sigue en la nómina)"><EyeOff size={15} /></button>
                      )}
                      {onEdit && <button className="btn-icon" onClick={() => onEdit(c)} aria-label={`Editar folio ${c.folio}`} title="Editar"><Pencil size={15} /></button>}
                      {onDelete && <button className="btn-icon danger" onClick={() => onDelete(c)} aria-label={`Eliminar folio ${c.folio}`} title="Eliminar (también sale de la nómina)"><Trash2 size={15} /></button>}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Hoja diaria de la semana: los pacientes separados por día (solo los días
 * con registros), con sexo, visita, diagnóstico y observaciones. Las
 * observaciones se llenan solas cuando hubo procedimiento u hospitalización;
 * si no, quedan en blanco. Cada registro se puede editar.
 */
export default function HojaDiariaView({ doctors, honorarios, medico: medicoSesion = null, fechaInicial = null, onNotify }) {
  const today = toISODate(new Date());
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(() => mondayOf(fechaInicial || today)); // la semana de lo último que se capturó
  // Un médico con sesión solo ve sus folios; los puede editar pero no eliminar
  const [medicoElegido, setMedico] = useState('');
  const medico = medicoSesion || medicoElegido;
  const puedeEliminar = !medicoSesion;
  const [preview, setPreview] = useState(false);
  const [editing, setEditing] = useState(null);
  const [descargando, setDescargando] = useState(false);

  const leerSemana = useCallback(async () => {
    const { start, end } = weekRange(monday);
    const rows = await fetchConsultas(start, end);
    // La base ya filtra por médico (RLS); esto cubre el modo demo
    return medicoSesion ? rows.filter(c => c.doctor_name === medicoSesion) : rows;
  }, [monday, medicoSesion]);
  const { datos, estado, recargar: load } = useCarga(leerSemana);
  const consultas = datos || [];
  const incompleta = estado !== 'listo'; // no se imprime ni se descarga una hoja a medias

  // Esc cierra la vista previa cuando no se está editando un registro
  useEffect(() => {
    if (!preview || editing) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setPreview(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview, editing]);

  const medicos = [...new Set([
    ...consultas.map(c => c.doctor_name),
    ...doctors.filter(d => d.is_active !== false).map(d => d.full_name),
  ])].sort((a, b) => a.localeCompare(b, 'es'));
  // Cirugías e ingresos programados y "sin tipo de pago" no salen en la hoja diaria (siguen en la nómina)
  const delMedico = (medico ? consultas.filter(c => c.doctor_name === medico) : consultas).filter(vaEnHojaDiaria);
  // Los quitados de la hoja no salen en la vista, la impresión ni el Excel, pero siguen en la nómina
  const rows = delMedico.filter(enHoja);
  const quitados = delMedico.filter(c => !enHoja(c));

  const cambiarEnHoja = async (c, valor) => {
    const res = await updateConsulta(c.id, { en_hoja: valor });
    if (res.success) {
      onNotify?.(valor ? `Folio ${c.folio} regresó a la hoja diaria.` : `Folio ${c.folio} quitado de la hoja diaria; sigue en la nómina.`);
      load();
    } else onNotify?.(res.error || 'No se pudo cambiar.', 'error');
  };
  const quitar = (c) => cambiarEnHoja(c, false);

  const handleDelete = async (c) => {
    if (!window.confirm(`¿Eliminar el folio ${c.folio} de ${c.paciente}? También sale de la nómina.`)) return;
    const res = await deleteConsulta(c.id);
    if (res.success) { onNotify?.(`Folio ${c.folio} eliminado.`); load(); }
    else onNotify?.(res.error || 'No se pudo eliminar.', 'error');
  };

  const descargar = async () => {
    setDescargando(true);
    try {
      await downloadHojaExcel(rows, monday, medico);
    } catch (e) {
      console.error(e);
      onNotify?.('No se pudo generar el Excel.', 'error');
    } finally {
      setDescargando(false);
    }
  };

  const imprimir = () => {
    document.body.classList.toggle('print-hoja-preview', preview);
    window.print();
    document.body.classList.remove('print-hoja-preview');
  };

  return (
    <div className="hoja-diaria">
      <div className="page-head">
        <div>
          <h1 className="page-title">{medicoSesion ? 'Mi hoja diaria' : 'Hoja diaria'}</h1>
          <p className="page-summary">Consulta externa de la semana con el formato de la clínica, solo los días con folios. Las observaciones se llenan solas con hospitalización, cirugía y procedimientos.</p>
        </div>
        <div className="page-actions no-print">
          <button type="button" className="btn" onClick={() => setPreview(true)} disabled={rows.length === 0 || incompleta}>
            <Eye size={14} />
            Vista previa
          </button>
          <button type="button" className="btn" onClick={imprimir} disabled={rows.length === 0 || incompleta}>
            <Printer size={14} />
            Imprimir
          </button>
          <button type="button" className="btn" onClick={descargar} disabled={rows.length === 0 || descargando || incompleta}>
            <Download size={14} />
            {descargando ? 'Generando…' : 'Descargar Excel'}
          </button>
        </div>
      </div>

      <div className="week-bar">
        <div className="date-nav no-print">
          <button type="button" className="btn-icon bordered" onClick={() => setMonday(addDays(monday, -7))} aria-label="Semana anterior" title="Semana anterior">
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="btn" onClick={() => setMonday(thisMonday)} disabled={monday === thisMonday}>Esta semana</button>
          <button type="button" className="btn-icon bordered" onClick={() => setMonday(addDays(monday, 7))} disabled={monday >= thisMonday} aria-label="Semana siguiente" title="Semana siguiente">
            <ChevronRight size={16} />
          </button>
        </div>
        <div>
          <h2 className="week-title">Semana del {weekLabel(monday)}{medico && <span className="print-only">, {medico}</span>}</h2>
          {datos && <p className="muted">{conteo(rows)}</p>}
        </div>
        {!medicoSesion && <div className="no-print">
          <label className="sr-only" htmlFor="hoja-medico">Médico</label>
          <select id="hoja-medico" className="form-select sm" value={medico} onChange={(e) => setMedico(e.target.value)}>
            <option value="">Todos los médicos</option>
            {medicos.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>}
      </div>

      <AvisoCarga estado={estado} que="la hoja diaria" onReintentar={load} />
      {datos && <section className="panel">
        {rows.length === 0 ? (
          <div className="empty">
            <strong>{medicoSesion ? 'Sin folios asignados esta semana' : medico ? `Sin folios de ${medico} esta semana` : 'Sin registros esta semana'}</strong>
            {medicoSesion ? 'Aquí aparecen los folios que recepción te asigne, ordenados por fecha.' : 'Los registros de Captura aparecen aquí, ordenados por fecha.'}
          </div>
        ) : (
          <HojaTabla rows={rows} medico={medico} onEdit={setEditing} onDelete={puedeEliminar ? handleDelete : null} onQuitar={quitar} />
        )}
      </section>}

      {quitados.length > 0 && (
        <section className="panel no-print hoja-quitados">
          <h3 className="section-title">Quitados de la hoja diaria ({quitados.length})</h3>
          <p className="muted">No salen en la hoja ni en el Excel, pero se siguen pagando en la nómina.</p>
          <ul>
            {ordenarHoja(quitados).map(c => (
              <li key={c.id}>
                <span className="num">{ddmmyy(c.fecha)}</span>
                <span className={`num ${esSinFolio(c.folio) ? 'sin-folio' : ''}`}>{c.folio}</span>
                <span className="hoja-mayus">{c.paciente}</span>
                {!medico && <span className="muted">{c.doctor_name}</span>}
                <button type="button" className="btn btn-sm" onClick={() => cambiarEnHoja(c, true)}>
                  <Undo2 size={14} /> Regresar a la hoja
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Vista previa con el formato de hoja */}
      {preview && (
        <div className="modal-overlay hoja-preview-overlay" onClick={() => setPreview(false)}>
          <div className="modal sheet-modal" role="dialog" aria-modal="true" aria-labelledby="hoja-preview-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header no-print">
              <div>
                <h2 className="modal-title" id="hoja-preview-title">Vista previa de la hoja diaria</h2>
                <p className="modal-sub">Revisa y corrige los datos antes de imprimir.</p>
              </div>
              <button className="btn-icon" onClick={() => setPreview(false)} aria-label="Cerrar"><X size={18} /></button>
            </div>
            <div className="modal-body">
              <div className="sheet">
                <div className="sheet-head">
                  <div className="sheet-title">
                    <strong>Hoja diaria de consulta externa</strong>
                    <span>Médico: {medico || 'Todos los médicos'}</span>
                  </div>
                  <dl className="sheet-meta">
                    <div><dt>Semana</dt><dd>{weekLabel(monday)}</dd></div>
                    <div><dt>Clínica</dt><dd>Clínica Médica El Rosario</dd></div>
                    <div><dt>Pacientes</dt><dd>{conteo(rows)}</dd></div>
                  </dl>
                </div>
                {rows.length === 0
                  ? <p className="muted">Sin registros.</p>
                  : <HojaTabla rows={rows} medico={medico} onEdit={setEditing} onDelete={puedeEliminar ? handleDelete : null} onQuitar={quitar} />}
              </div>
            </div>
            <div className="modal-footer no-print">
              <button className="btn" onClick={() => setPreview(false)}>Cerrar</button>
              <button className="btn" onClick={descargar} disabled={rows.length === 0 || descargando || incompleta}>
                <Download size={15} />
                {descargando ? 'Generando…' : 'Descargar Excel'}
              </button>
              <button className="btn btn-primary" onClick={imprimir} disabled={rows.length === 0 || incompleta}>
                <Printer size={15} />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edición de un registro */}
      {editing && (
        <div className="modal-overlay modal-top" onClick={() => setEditing(null)}>
          <div className="modal edit-modal" role="dialog" aria-modal="true" aria-label={`Editar folio ${editing.folio}`} onClick={(e) => e.stopPropagation()}>
            <ConsultaForm
              key={editing.id}
              doctors={doctors}
              honorarios={honorarios}
              editing={editing}
              medicoFijo={medicoSesion}
              onSaved={() => { setEditing(null); load(); }}
              onCancel={() => setEditing(null)}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}
    </div>
  );
}
