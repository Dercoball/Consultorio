import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Printer, Eye, Pencil, Trash2, X } from 'lucide-react';
import { fetchConsultas, deleteConsulta, observacionesDe, esSinFolio, VISITA_LABELS } from '../lib/consultas';
import { toISODate, addDays, longDate, mondayOf, weekRange, weekLabel } from '../lib/payroll';
import ConsultaForm from './ConsultaForm';

/** Cuadritos M / F con el sexo del paciente marcado. */
function SexoCuadro({ sexo }) {
  return (
    <span className="sexo-cuadro" aria-label={sexo === 'M' ? 'Masculino' : sexo === 'F' ? 'Femenino' : 'Sin dato'}>
      {['M', 'F'].map(s => (
        <span key={s} className={`sexo-box ${sexo === s ? 'on' : ''}`} aria-hidden="true">
          <span className="sexo-mark">{sexo === s ? '✕' : ''}</span>
          {s}
        </span>
      ))}
    </span>
  );
}

const conteo = (rows) => {
  const m = rows.filter(c => c.sexo === 'M').length;
  const f = rows.filter(c => c.sexo === 'F').length;
  return `${rows.length} ${rows.length === 1 ? 'paciente' : 'pacientes'}, ${m} M, ${f} F`;
};

/** Tabla de la hoja: solo los días que tienen registros, cada uno con su encabezado. */
function HojaTabla({ rows, medico, today, onEdit, onDelete }) {
  const dias = [...new Set(rows.map(c => c.fecha))].sort();
  const cols = (medico ? 6 : 7) + (onEdit ? 1 : 0);
  return (
    <div className="table-scroll">
      <table className="data-table stack hoja-table">
        <thead>
          <tr>
            <th>Folio</th>
            <th>Nombre del paciente</th>
            <th>Sexo</th>
            <th>Visita</th>
            <th>Diagnóstico</th>
            {!medico && <th>Médico</th>}
            <th>Observaciones</th>
            {onEdit && <th className="no-print"><span className="sr-only">Acciones</span></th>}
          </tr>
        </thead>
        {dias.map(dia => {
          const delDia = rows.filter(c => c.fecha === dia);
          return (
            <tbody key={dia} className="hoja-dia">
              <tr className="hoja-dia-head">
                <th colSpan={cols} scope="colgroup">
                  <span>{dia === today ? 'Hoy, ' : ''}{longDate(dia)}</span>
                  <span className="muted">{conteo(delDia)}</span>
                </th>
              </tr>
              {delDia.map(c => {
                const obs = observacionesDe(c);
                return (
                  <tr key={c.id} className="row">
                    <td className={`shrink num strong st-lead ${esSinFolio(c.folio) ? 'sin-folio' : ''}`}>{c.folio}</td>
                    <td className="st-main cell-main">{c.paciente}</td>
                    <td className="shrink st-a" data-label="Sexo"><SexoCuadro sexo={c.sexo} /></td>
                    <td className="shrink st-b" data-label="Visita">{VISITA_LABELS[c.visita] || ''}</td>
                    <td className="hoja-dx" data-label="Diagnóstico">{c.diagnostico || <span className="muted no-print">Sin diagnóstico</span>}</td>
                    {!medico && <td data-label="Médico">{c.doctor_name}</td>}
                    <td className="hoja-obs" data-label={obs ? 'Observaciones' : undefined}>{obs}</td>
                    {onEdit && (
                      <td className="shrink right st-end no-print">
                        <div className="cell-actions">
                          <button className="btn-icon" onClick={() => onEdit(c)} aria-label={`Editar folio ${c.folio}`} title="Editar"><Pencil size={15} /></button>
                          <button className="btn-icon danger" onClick={() => onDelete(c)} aria-label={`Eliminar folio ${c.folio}`} title="Eliminar"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          );
        })}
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
export default function HojaDiariaView({ doctors, honorarios, onNotify }) {
  const today = toISODate(new Date());
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(thisMonday);
  const [medico, setMedico] = useState('');
  const [consultas, setConsultas] = useState([]);
  const [preview, setPreview] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const { start, end } = weekRange(monday);
    setConsultas(await fetchConsultas(start, end));
  }, [monday]);

  useEffect(() => { load(); }, [load]);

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
  const rows = medico ? consultas.filter(c => c.doctor_name === medico) : consultas;

  const handleDelete = async (c) => {
    if (!window.confirm(`¿Eliminar el folio ${c.folio} de ${c.paciente}? También sale de la nómina.`)) return;
    const res = await deleteConsulta(c.id);
    if (res.success) { onNotify?.(`Folio ${c.folio} eliminado.`); load(); }
    else onNotify?.(res.error || 'No se pudo eliminar.', 'error');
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
          <h1 className="page-title">Hoja diaria</h1>
          <p className="page-summary">Pacientes de la semana, solo los días con registros. Las observaciones se llenan solas con los procedimientos y hospitalizaciones.</p>
        </div>
        <div className="page-actions no-print">
          <button type="button" className="btn" onClick={() => setPreview(true)} disabled={rows.length === 0}>
            <Eye size={14} />
            Vista previa
          </button>
          <button type="button" className="btn" onClick={imprimir} disabled={rows.length === 0}>
            <Printer size={14} />
            Imprimir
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
          <p className="muted">{conteo(rows)}</p>
        </div>
        <div className="no-print">
          <label className="sr-only" htmlFor="hoja-medico">Médico</label>
          <select id="hoja-medico" className="form-select sm" value={medico} onChange={(e) => setMedico(e.target.value)}>
            <option value="">Todos los médicos</option>
            {medicos.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      </div>

      <section className="panel">
        {rows.length === 0 ? (
          <div className="empty">
            <strong>{medico ? `Sin folios de ${medico} esta semana` : 'Sin registros esta semana'}</strong>
            Los registros de Captura aparecen aquí, agrupados por día.
          </div>
        ) : (
          <HojaTabla rows={rows} medico={medico} today={today} onEdit={setEditing} onDelete={handleDelete} />
        )}
      </section>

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
                    <strong>Clínica Médica El Rosario</strong>
                    <span>Hoja diaria</span>
                  </div>
                  <dl className="sheet-meta">
                    <div><dt>Semana</dt><dd>{weekLabel(monday)}</dd></div>
                    <div><dt>Médico</dt><dd className="strong">{medico || 'Todos los médicos'}</dd></div>
                    <div><dt>Pacientes</dt><dd>{conteo(rows)}</dd></div>
                  </dl>
                </div>
                {rows.length === 0
                  ? <p className="muted">Sin registros.</p>
                  : <HojaTabla rows={rows} medico={medico} today={today} onEdit={setEditing} onDelete={handleDelete} />}
              </div>
            </div>
            <div className="modal-footer no-print">
              <button className="btn" onClick={() => setPreview(false)}>Cerrar</button>
              <button className="btn btn-primary" onClick={imprimir} disabled={rows.length === 0}>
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
