import React from 'react';

const STATUS_ROWS = [
  { id: 'atendida', label: 'Atendido' },
  { id: 'confirmada', label: 'Admitido' },
  { id: 'pendiente', label: 'En espera' },
  { id: 'cancelada', label: 'Cancelada' },
];

export default function StatsView({ appointments, patients }) {
  const totalApps = appointments.length;
  const attendedApps = appointments.filter(a => a.status === 'atendida').length;
  const canceledApps = appointments.filter(a => a.status === 'cancelada').length;

  const attendanceRate = totalApps > 0 ? Math.round((attendedApps / totalApps) * 100) : 0;

  // Doctores y conteo
  const doctorsMap = {};
  appointments.forEach(a => {
    const doc = a.doctor_name || 'Sin asignar';
    doctorsMap[doc] = (doctorsMap[doc] || 0) + 1;
  });
  const doctorRows = Object.entries(doctorsMap).sort((a, b) => b[1] - a[1]);
  const maxDoctor = doctorRows.length ? doctorRows[0][1] : 0;

  const statusRows = STATUS_ROWS.map(s => ({
    ...s,
    count: appointments.filter(a => (a.status || 'pendiente') === s.id).length,
  }));

  const pct = (n, total) => (total > 0 ? Math.round((n / total) * 100) : 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Estadísticas</h1>
          <p className="page-summary">
            <strong>{totalApps}</strong> citas registradas, {attendedApps} atendidas ({attendanceRate}%) y {canceledApps} canceladas.
            {' '}<strong>{patients.length}</strong> pacientes con expediente.
          </p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-bar">
          <h2 className="panel-title">Citas por médico</h2>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Médico</th>
                <th className="right">Citas</th>
                <th className="right">% del total</th>
                <th className="meter-col"><span className="sr-only">Proporción</span></th>
              </tr>
            </thead>
            <tbody>
              {doctorRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty">
                    <strong>Sin citas registradas</strong>
                    Las cifras aparecen en cuanto se registre la primera admisión.
                  </td>
                </tr>
              ) : (
                doctorRows.map(([doctor, count]) => (
                  <tr key={doctor} className="row">
                    <td className="cell-main">{doctor}</td>
                    <td className="right num strong">{count}</td>
                    <td className="right num">{pct(count, totalApps)}%</td>
                    <td>
                      <div className="meter" style={{ '--pct': `${pct(count, maxDoctor)}%` }}>
                        <span />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-bar">
          <h2 className="panel-title">Citas por estado</h2>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Estado</th>
                <th className="right">Citas</th>
                <th className="right">% del total</th>
                <th className="meter-col"><span className="sr-only">Proporción</span></th>
              </tr>
            </thead>
            <tbody>
              {statusRows.map(s => (
                <tr key={s.id} className="row">
                  <td><span className={`status status-${s.id}`}>{s.label}</span></td>
                  <td className="right num strong">{s.count}</td>
                  <td className="right num">{pct(s.count, totalApps)}%</td>
                  <td>
                    <div className="meter" style={{ '--pct': `${pct(s.count, totalApps)}%` }}>
                      <span />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
