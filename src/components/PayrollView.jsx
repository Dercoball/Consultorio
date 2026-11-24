import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Download, AlertTriangle, Plus, Sun, Moon } from 'lucide-react';
import {
  mondayOf,
  addDays,
  toISODate,
  weekRange,
  weekLabel,
  shortDate,
  buildWeeklyPayroll,
  downloadDoctorExcel,
} from '../lib/payroll';
import { fetchConsultas, TIPO_LABELS } from '../lib/consultas';

const money = (n) =>
  '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PayrollView({
  doctors,
  honorarios,
  activeUser,
  onCreateDoctor,
  onUpdateDoctor,
  onSaveHonorarios,
  onNotify,
}) {
  const [section, setSection] = useState('corte'); // 'corte' | 'medicos' | 'honorarios'
  const [monday, setMonday] = useState(() => mondayOf(toISODate(new Date())));
  const [consultas, setConsultas] = useState([]);
  const [downloading, setDownloading] = useState(null);

  // Alta de médico
  const [newName, setNewName] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('');
  const [doctorError, setDoctorError] = useState('');

  // Honorarios por tipo
  const [feeGeneral, setFeeGeneral] = useState(honorarios?.general ?? '');
  const [feeNocturna, setFeeNocturna] = useState(honorarios?.nocturna ?? '');
  const [feeError, setFeeError] = useState('');

  useEffect(() => {
    setFeeGeneral(honorarios?.general ?? '');
    setFeeNocturna(honorarios?.nocturna ?? '');
  }, [honorarios]);

  const loadWeek = useCallback(async () => {
    const { start, end } = weekRange(monday);
    setConsultas(await fetchConsultas(start, end));
  }, [monday]);

  useEffect(() => { loadWeek(); }, [loadWeek]);

  const thisMonday = mondayOf(toISODate(new Date()));
  const payroll = buildWeeklyPayroll(consultas, monday, doctors);
  const missingTotal = payroll.doctors.reduce((s, d) => s + d.missingFees, 0);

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

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setDoctorError('');
    const name = newName.trim();
    if (!name) {
      setDoctorError('Escribe el nombre completo, con Dr. o Dra.');
      return;
    }
    if (doctors.some(d => d.full_name.toLowerCase() === name.toLowerCase())) {
      setDoctorError('Ese médico ya está en el catálogo.');
      return;
    }
    const res = await onCreateDoctor({ full_name: name, specialty: newSpecialty.trim() || 'Medicina General' });
    if (res?.success) {
      setNewName('');
      setNewSpecialty('');
    } else {
      setDoctorError(res?.error || 'No se pudo agregar al médico.');
    }
  };

  const handleSaveFees = async (e) => {
    e.preventDefault();
    setFeeError('');
    if (feeGeneral === '' || feeNocturna === '' || Number(feeGeneral) < 0 || Number(feeNocturna) < 0) {
      setFeeError('Escribe los dos montos, mayores o iguales a 0.');
      return;
    }
    const res = await onSaveHonorarios({ general: Number(feeGeneral), nocturna: Number(feeNocturna) });
    if (!res?.success) setFeeError(res?.error || 'No se pudieron guardar los honorarios.');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Nómina de médicos</h1>
          <p className="page-summary">Honorarios por las consultas capturadas, de lunes a domingo.</p>
        </div>
        <nav className="subtabs" aria-label="Secciones de nómina">
          <button className={`subtab ${section === 'corte' ? 'active' : ''}`} onClick={() => setSection('corte')}>
            Corte semanal
          </button>
          <button className={`subtab ${section === 'medicos' ? 'active' : ''}`} onClick={() => setSection('medicos')}>
            Médicos <span className="muted num">{doctors.length}</span>
          </button>
          <button className={`subtab ${section === 'honorarios' ? 'active' : ''}`} onClick={() => setSection('honorarios')}>
            Honorarios
          </button>
        </nav>
      </div>

      {section === 'corte' && (
        <>
          <div className="week-bar">
            <div className="date-nav">
              <button className="btn-icon bordered" onClick={() => setMonday(addDays(monday, -7))} title="Semana anterior" aria-label="Semana anterior">
                <ChevronLeft size={16} />
              </button>
              <button className="btn" onClick={() => setMonday(thisMonday)} disabled={monday === thisMonday}>
                Esta semana
              </button>
              <button className="btn-icon bordered" onClick={() => setMonday(addDays(monday, 7))} title="Semana siguiente" aria-label="Semana siguiente">
                <ChevronRight size={16} />
              </button>
            </div>
            <div>
              <h2 className="week-title">Semana del {weekLabel(monday)}</h2>
              <p className="page-summary">
                <strong>{payroll.totals.consults}</strong> {payroll.totals.consults === 1 ? 'consulta' : 'consultas'} de <strong>{payroll.doctors.length}</strong> {payroll.doctors.length === 1 ? 'médico' : 'médicos'},{' '}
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

          {missingTotal > 0 && (
            <div className="alert alert-danger payroll-alert" role="note">
              <AlertTriangle size={16} />
              <div>
                <strong>{missingTotal} {missingTotal === 1 ? 'consulta no tiene' : 'consultas no tienen'} honorario</strong>
                Se capturaron cuando el honorario de su tipo estaba en $0. En el Excel salen en rojo.
              </div>
            </div>
          )}

          {payroll.doctors.length === 0 ? (
            <section className="panel">
              <div className="empty">
                <strong>Sin consultas en esta semana</strong>
                Las consultas aparecen aquí en cuanto se capturan.
              </div>
            </section>
          ) : (
            payroll.doctors.map(doc => (
              <section key={doc.name} className="panel payroll-doctor">
                <div className="panel-bar">
                  <div>
                    <h3 className="panel-title">{doc.name}</h3>
                    <p className="muted">
                      {doc.general} {doc.general === 1 ? 'general' : 'generales'}, {doc.nocturna} {doc.nocturna === 1 ? 'nocturna' : 'nocturnas'}
                      {!doc.inCatalog && <span className="not-in-catalog">. No está en el catálogo de médicos</span>}
                    </p>
                  </div>
                  <div className="panel-bar-group">
                    <span className="doctor-total">
                      <span className="muted">Honorarios</span>
                      <strong className="num">{money(doc.total)}</strong>
                    </span>
                    <button className="btn" onClick={() => handleDownload(doc)} disabled={downloading !== null}>
                      <Download size={14} />
                      {downloading === doc.name ? 'Generando…' : 'Descargar Excel'}
                    </button>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table stack">
                    <thead>
                      <tr>
                        <th>Folio</th>
                        <th>Fecha</th>
                        <th>Paciente</th>
                        <th>Consulta</th>
                        <th className="right">Honorario</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.rows.map(r => (
                        <tr key={r.id} className="row">
                          <td className="shrink num strong st-lead">{r.folio}</td>
                          <td className="shrink num st-a st-late" data-label="Fecha">{shortDate(r.fecha)} <span className="muted">{r.hora?.slice(0, 5)}</span></td>
                          <td className="st-main cell-main">{r.paciente}</td>
                          <td className="st-b st-late" data-label="Consulta">
                            <span className={`tipo tipo-${r.tipo}`}>
                              {r.tipo === 'nocturna' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
                              {TIPO_LABELS[r.tipo] || r.tipo}
                            </span>
                          </td>
                          <td className="right st-aside">
                            {r.fee ? <span className="cell-money strong">{money(r.fee)}</span> : <span className="fee-missing">Sin honorario</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={3} className="total-label">
                          {doc.rows.length} {doc.rows.length === 1 ? 'consulta' : 'consultas'}
                        </td>
                        <td className="total-label">Total</td>
                        <td className="total-value">{money(doc.total)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            ))
          )}
        </>
      )}

      {section === 'medicos' && (
        <section className="panel">
          <form className="panel-bar doctor-form" onSubmit={handleAddDoctor}>
            <div className="form-group grow">
              <label className="form-label" htmlFor="doc-name">Nombre completo</label>
              <input
                id="doc-name"
                className="form-input sm"
                placeholder="Dra. Ana Lucía Pérez Ortiz"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="form-group grow">
              <label className="form-label" htmlFor="doc-specialty">Especialidad</label>
              <input
                id="doc-specialty"
                className="form-input sm"
                placeholder="Medicina General"
                value={newSpecialty}
                onChange={(e) => setNewSpecialty(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Plus size={15} />
              Agregar médico
            </button>
            {doctorError && <p className="form-error">{doctorError}</p>}
          </form>
          <div className="table-scroll">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Médico</th>
                  <th>Especialidad</th>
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
                      <button
                        className="btn"
                        onClick={() => onUpdateDoctor(doc.id, { is_active: doc.is_active === false })}
                        title={doc.is_active === false ? 'Volver a mostrarlo en la captura' : 'Ya no aparecerá en la captura; su historial se conserva'}
                      >
                        {doc.is_active === false ? 'Activar' : 'Dar de baja'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel-foot">
            <span>El nombre no se puede cambiar después: la nómina agrupa las consultas por nombre.</span>
          </div>
        </section>
      )}

      {section === 'honorarios' && (
        <section className="panel">
          <form onSubmit={handleSaveFees}>
            <div className="panel-bar">
              <div>
                <h3 className="panel-title">Honorario por consulta</h3>
                <p className="muted">Igual para todos los médicos. Se aplica a las consultas que se capturen a partir de ahora.</p>
              </div>
            </div>
            <div className="fees-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="fee-general">
                  <span className="tipo tipo-general"><Sun size={14} aria-hidden="true" /> General, de 08:00 a 19:59</span>
                </label>
                <input id="fee-general" type="number" min="0" step="0.01" className="form-input num" value={feeGeneral} onChange={(e) => setFeeGeneral(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="fee-nocturna">
                  <span className="tipo tipo-nocturna"><Moon size={14} aria-hidden="true" /> Nocturna, de 20:00 a 07:59</span>
                </label>
                <input id="fee-nocturna" type="number" min="0" step="0.01" className="form-input num" value={feeNocturna} onChange={(e) => setFeeNocturna(e.target.value)} />
              </div>
              <div className="fees-submit">
                <button type="submit" className="btn btn-primary">Guardar honorarios</button>
              </div>
            </div>
            <div className="panel-foot">
              {feeError
                ? <span className="form-error">{feeError}</span>
                : <span>Las consultas ya capturadas conservan el honorario con el que se registraron.</span>}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
