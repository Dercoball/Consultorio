import React, { useState, useEffect, useCallback } from 'react';
import { Trash2, ChevronLeft, ChevronRight, Pencil, Hourglass, CheckCircle2 } from 'lucide-react';
import { fetchConsultas, fetchPendientes, deleteConsulta, totalDe, extrasDe, extrasMonto, esPendiente, VISITA_LABELS, SEXO_LABELS } from '../lib/consultas';
import { toISODate, addDays, longDate, shortDate, resumenTipos } from '../lib/payroll';
import ConsultaForm, { TipoLabel, money } from './ConsultaForm';
import { EVENTO_ENVIADOS } from '../lib/sinSenal';
import AvisoCarga from './AvisoCarga';
import { useCarga } from '../lib/useCarga';

const DIA_VACIO = { consultas: [], pendientes: [] };

export default function CaptureView({ doctors, honorarios, medico = null, onNotify }) {
  const today = toISODate(new Date());
  // null = hoy: con la página abierta de un día para otro, la lista pasa sola al día nuevo
  const [fechaElegida, setFechaElegida] = useState(null);
  const fecha = fechaElegida ?? today;
  const setFecha = (f) => setFechaElegida(f === today ? null : f);
  const [editing, setEditing] = useState(null);

  const leerDia = useCallback(async () => {
    const [dia, pend] = await Promise.all([fetchConsultas(fecha, fecha), fetchPendientes()]);
    // La base ya filtra por médico (RLS); esto cubre el modo demo
    const mio = (c) => !medico || c.doctor_name === medico;
    return { consultas: dia.filter(mio), pendientes: pend.filter(mio) };
  }, [fecha, medico]);
  const { datos, estado, recargar: load } = useCarga(leerDia);
  const { consultas, pendientes } = datos || DIA_VACIO;

  // Al llegar la señal se envían los guardados en el teléfono: aparecen en la lista
  useEffect(() => {
    window.addEventListener(EVENTO_ENVIADOS, load);
    return () => window.removeEventListener(EVENTO_ENVIADOS, load);
  }, [load]);

  const startEdit = (c) => {
    setEditing(c);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaved = (saved, wasEdit) => {
    if (wasEdit) setEditing(null);
    if (saved?.fecha && saved.fecha !== fecha) setFecha(saved.fecha);
    else load();
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`¿Eliminar el folio ${c.folio} de ${c.paciente}?`)) return;
    const res = await deleteConsulta(c.id);
    if (res.success) {
      onNotify?.(`Folio ${c.folio} eliminado.`);
      if (editing?.id === c.id) setEditing(null);
      load();
    } else {
      onNotify?.(res.error || 'No se pudo eliminar.', 'error');
    }
  };

  const totalDia = consultas.reduce((s, c) => s + totalDe(c), 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Captura de consultas</h1>
          <p className="page-summary">{medico
            ? 'Tus registros entran en tu nómina semanal. Aquí solo ves los que van a tu nombre.'
            : 'Cada registro entra en la nómina semanal del médico.'}</p>
        </div>
      </div>

      <ConsultaForm
        key={editing?.id || 'nueva'}
        doctors={doctors}
        honorarios={honorarios}
        editing={editing}
        medicoFijo={medico}
        onSaved={handleSaved}
        onCancel={() => setEditing(null)}
        onNotify={onNotify}
      />

      {pendientes.length > 0 && (
        <section className="panel pendientes-panel" aria-labelledby="pendientes-title">
          <div className="panel-bar">
            <h2 className="panel-title" id="pendientes-title">
              <Hourglass size={16} aria-hidden="true" />
              {pendientes.length} {pendientes.length === 1 ? 'paciente pendiente' : 'pacientes pendientes'}
            </h2>
            <span className="muted">Termínalos cuando se vaya el paciente, con el tipo de pago que corresponda.</span>
          </div>
          <ul className="pendientes-list">
            {pendientes.map(c => (
              <li key={c.id} className={editing?.id === c.id ? 'is-editing' : ''}>
                <span className="num strong">{c.folio}</span>
                <span className="pend-main">
                  <span className="cell-main">{c.paciente}</span>
                  <span className="cell-sub">
                    {c.doctor_name}, {c.fecha === today ? 'hoy' : shortDate(c.fecha)} a las <span className="num">{c.hora?.slice(0, 5)}</span>
                  </span>
                </span>
                <TipoLabel tipo={c.tipo} />
                <button type="button" className="btn btn-terminar-sm" onClick={() => startEdit(c)}>
                  <CheckCircle2 size={14} aria-hidden="true" />
                  Terminar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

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
          {datos && <span className="muted">
            {consultas.length} {consultas.length === 1 ? 'registro' : 'registros'}
          </span>}
        </div>

        <AvisoCarga estado={estado} que="la lista del día" onReintentar={load} />
        {datos && <div className="table-scroll">
          <table className="data-table stack">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Hora</th>
                <th>Estado</th>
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
                  <td colSpan={9} className="empty">
                    <strong>Sin registros este día</strong>
                    Captura el primero con el formulario de arriba.
                  </td>
                </tr>
              ) : (
                consultas.map(c => {
                  const extras = extrasDe(c);
                  return (
                    <tr key={c.id} className={`row ${editing?.id === c.id ? 'row-editing' : ''} ${esPendiente(c) ? 'row-pendiente' : 'row-terminado'}`}>
                      <td className="shrink num strong st-lead">{c.folio}</td>
                      <td className="shrink num st-a st-late" data-label="Hora">{c.hora?.slice(0, 5)}</td>
                      <td className="shrink st-b st-late" data-label="Estado">
                        {esPendiente(c)
                          ? <span className="estado estado-pendiente"><Hourglass size={13} aria-hidden="true" />Pendiente</span>
                          : <span className="estado estado-terminado"><CheckCircle2 size={13} aria-hidden="true" />Terminado</span>}
                      </td>
                      <td className="st-main">
                        <span className="cell-main">{c.paciente}</span>
                        {(c.visita || c.sexo) && <span className="cell-sub">{[SEXO_LABELS[c.sexo], VISITA_LABELS[c.visita]].filter(Boolean).join(', ')}</span>}
                        {c.diagnostico && <span className="cell-sub">{c.diagnostico}</span>}
                      </td>
                      <td>{c.doctor_name}</td>
                      <td className="st-late" data-label="Tipo de pago">
                        <TipoLabel tipo={c.tipo} />
                        <span className="cell-sub num">{money(c.honorario)}</span>
                      </td>
                      <td className="st-late" data-label={extras ? 'Extras' : undefined}>
                        {extras ? (
                          <>
                            {extras}
                            <span className="cell-sub num">{money(extrasMonto(c))}</span>
                          </>
                        ) : <span className="muted">Sin extras</span>}
                      </td>
                      <td className="right cell-money strong st-aside">{money(totalDe(c))}</td>
                      <td className="shrink right st-end st-late">
                        <div className="cell-actions">
                          <button className="btn-icon" onClick={() => startEdit(c)} aria-label={`Editar folio ${c.folio}`} title="Editar">
                            <Pencil size={15} />
                          </button>
                          <button className="btn-icon danger" onClick={() => handleDelete(c)} aria-label={`Eliminar folio ${c.folio}`} title="Eliminar">
                            <Trash2 size={15} />
                          </button>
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
                  <td colSpan={6} className="total-label">{resumenTipos(consultas)}</td>
                  <td className="total-label">Total del día</td>
                  <td className="total-value">{money(totalDia)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>}
      </section>
    </div>
  );
}
