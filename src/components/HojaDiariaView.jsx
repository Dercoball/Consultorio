import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { fetchConsultas, observacionesDe, VISITA_LABELS } from '../lib/consultas';
import { toISODate, addDays, longDate } from '../lib/payroll';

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

/**
 * Hoja diaria: los pacientes atendidos en un día, con sexo, visita,
 * diagnóstico y observaciones. Las observaciones se llenan solas cuando
 * hubo procedimiento u hospitalización; si no, quedan en blanco.
 */
export default function HojaDiariaView({ doctors }) {
  const today = toISODate(new Date());
  const [fecha, setFecha] = useState(today);
  const [medico, setMedico] = useState('');
  const [consultas, setConsultas] = useState([]);

  const load = useCallback(async () => {
    setConsultas(await fetchConsultas(fecha, fecha));
  }, [fecha]);

  useEffect(() => { load(); }, [load]);

  const medicosDelDia = [...new Set(consultas.map(c => c.doctor_name))].sort((a, b) => a.localeCompare(b, 'es'));
  const medicos = [...new Set([...medicosDelDia, ...doctors.filter(d => d.is_active !== false).map(d => d.full_name)])]
    .sort((a, b) => a.localeCompare(b, 'es'));
  const rows = medico ? consultas.filter(c => c.doctor_name === medico) : consultas;
  const cuenta = (pred) => rows.filter(pred).length;

  return (
    <div className="hoja-diaria">
      <div className="page-head">
        <div>
          <h1 className="page-title">Hoja diaria</h1>
          <p className="page-summary">Pacientes atendidos en el día. Las observaciones se llenan solas con los procedimientos y hospitalizaciones.</p>
        </div>
        <button type="button" className="btn no-print" onClick={() => window.print()} disabled={rows.length === 0}>
          <Printer size={14} />
          Imprimir
        </button>
      </div>

      <section className="panel">
        <div className="panel-bar">
          <div className="date-nav capture-date">
            <button type="button" className="btn-icon bordered no-print" onClick={() => setFecha(addDays(fecha, -1))} aria-label="Día anterior" title="Día anterior">
              <ChevronLeft size={16} />
            </button>
            <h2 className="panel-title">{fecha === today ? 'Hoy, ' : ''}{longDate(fecha)}</h2>
            <button type="button" className="btn-icon bordered no-print" onClick={() => setFecha(addDays(fecha, 1))} disabled={fecha >= today} aria-label="Día siguiente" title="Día siguiente">
              <ChevronRight size={16} />
            </button>
            <input type="date" className="form-input sm num no-print hoja-fecha" value={fecha} max={today}
              onChange={(e) => setFecha(e.target.value || today)} aria-label="Ir a la fecha" />
          </div>
          <div className="panel-bar-group">
            <label className="sr-only" htmlFor="hoja-medico">Médico</label>
            <select id="hoja-medico" className="form-select sm no-print" value={medico} onChange={(e) => setMedico(e.target.value)}>
              <option value="">Todos los médicos</option>
              {medicos.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            {medico && <span className="print-only strong">{medico}</span>}
            <span className="muted">
              {rows.length} {rows.length === 1 ? 'paciente' : 'pacientes'}
              {rows.length > 0 && <>, {cuenta(c => c.sexo === 'M')} M, {cuenta(c => c.sexo === 'F')} F</>}
            </span>
          </div>
        </div>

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
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={medico ? 6 : 7} className="empty">
                    <strong>Sin pacientes este día</strong>
                    Los registros de Captura aparecen aquí.
                  </td>
                </tr>
              ) : rows.map(c => {
                const obs = observacionesDe(c);
                return (
                  <tr key={c.id} className="row">
                    <td className="shrink num strong st-lead">{c.folio}</td>
                    <td className="st-main cell-main">{c.paciente}</td>
                    <td className="shrink" data-label="Sexo"><SexoCuadro sexo={c.sexo} /></td>
                    <td className="shrink" data-label="Visita">{VISITA_LABELS[c.visita] || ''}</td>
                    <td data-label={c.diagnostico ? 'Diagnóstico' : undefined}>{c.diagnostico || ''}</td>
                    {!medico && <td data-label="Médico">{c.doctor_name}</td>}
                    <td className="hoja-obs" data-label={obs ? 'Observaciones' : undefined}>{obs}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
