import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { fetchConsultas, observacionesDe, VISITA_LABELS } from '../lib/consultas';
import { toISODate, addDays, longDate, mondayOf, weekRange, weekLabel } from '../lib/payroll';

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

/**
 * Hoja diaria de la semana: los pacientes de lunes a domingo, separados
 * por día, con sexo, visita, diagnóstico y observaciones. Las observaciones
 * se llenan solas cuando hubo procedimiento u hospitalización; si no,
 * quedan en blanco.
 */
export default function HojaDiariaView({ doctors }) {
  const today = toISODate(new Date());
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(thisMonday);
  const [medico, setMedico] = useState('');
  const [consultas, setConsultas] = useState([]);

  const load = useCallback(async () => {
    const { start, end } = weekRange(monday);
    setConsultas(await fetchConsultas(start, end));
  }, [monday]);

  useEffect(() => { load(); }, [load]);

  const medicos = [...new Set([
    ...consultas.map(c => c.doctor_name),
    ...doctors.filter(d => d.is_active !== false).map(d => d.full_name),
  ])].sort((a, b) => a.localeCompare(b, 'es'));
  const rows = medico ? consultas.filter(c => c.doctor_name === medico) : consultas;
  const dias = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const cols = medico ? 6 : 7;

  return (
    <div className="hoja-diaria">
      <div className="page-head">
        <div>
          <h1 className="page-title">Hoja diaria</h1>
          <p className="page-summary">Pacientes de la semana, día por día. Las observaciones se llenan solas con los procedimientos y hospitalizaciones.</p>
        </div>
        <button type="button" className="btn no-print" onClick={() => window.print()} disabled={rows.length === 0}>
          <Printer size={14} />
          Imprimir semana
        </button>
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
            {dias.map(dia => {
              const delDia = rows.filter(c => c.fecha === dia);
              const futuro = dia > today;
              return (
                <tbody key={dia} className="hoja-dia">
                  <tr className="hoja-dia-head">
                    <th colSpan={cols} scope="colgroup">
                      <span>{dia === today ? 'Hoy, ' : ''}{longDate(dia)}</span>
                      <span className="muted">{delDia.length ? conteo(delDia) : (futuro ? '' : 'Sin pacientes')}</span>
                    </th>
                  </tr>
                  {delDia.map(c => {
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
              );
            })}
          </table>
        </div>
      </section>
    </div>
  );
}
