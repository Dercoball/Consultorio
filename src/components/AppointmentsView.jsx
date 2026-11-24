import React, { useState } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Check,
  CheckCircle2,
  Trash2,
  FileText,
  Sun,
  Moon
} from 'lucide-react';

const money = (n) =>
  '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ADMISSION_TYPES = {
  hospitalizacion: { label: 'Hospitalización' },
  cirugia_programada: { label: 'Cirugía' },
  urgencias: { label: 'Urgencias', urgent: true },
  estudio: { label: 'Estudio' },
  consulta_externa: { label: 'Consulta' },
};

const PAYMENT_LABELS = {
  pagado: 'Pagado',
  anticipo: 'Anticipo',
  pendiente: 'Por cobrar',
};

const STATUS_LABELS = {
  atendida: 'Atendido',
  confirmada: 'Admitido',
  cancelada: 'Cancelada',
  pendiente: 'En espera',
};

const SHIFT_GROUPS = [
  { id: 'matutino', label: 'Turno matutino', hours: '08:00–14:00', Icon: Sun },
  { id: 'vespertino', label: 'Turno vespertino', hours: '14:00–21:00', Icon: Moon },
];

export default function AppointmentsView({
  appointments,
  selectedDate,
  onChangeDate,
  onOpenNewAppointment,
  onUpdateStatus,
  onUpdatePaymentStatus,
  onDeleteAppointment,
  onSelectPatient
}) {
  const [shiftFilter, setShiftFilter] = useState('todos'); // 'todos' | 'matutino' | 'vespertino'
  const [typeFilter, setTypeFilter] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Control de fechas
  const handleShiftDate = (days) => {
    const current = new Date(selectedDate + 'T00:00:00');
    current.setDate(current.getDate() + days);
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    onChangeDate(`${y}-${m}-${d}`);
  };

  const handleSetToday = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    onChangeDate(`${y}-${m}-${d}`);
  };

  const readableDate = new Date(selectedDate + 'T00:00:00').toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Métricas financieras y de admisiones
  const totalAdmissions = appointments.length;
  const matutinoCount = appointments.filter(a => a.shift === 'matutino').length;
  const vespertinoCount = appointments.filter(a => a.shift === 'vespertino').length;

  const totalBilled = appointments.reduce((sum, a) => sum + (Number(a.cost) || 0), 0);
  const totalPaid = appointments
    .filter(a => a.payment_status === 'pagado')
    .reduce((sum, a) => sum + (Number(a.cost) || 0), 0);
  const totalPending = appointments
    .filter(a => a.payment_status === 'pendiente' || a.payment_status === 'anticipo')
    .reduce((sum, a) => sum + (Number(a.cost) || 0), 0);

  // Filtrado de la tabla
  const filteredAppointments = appointments.filter(app => {
    const matchesShift = shiftFilter === 'todos' || app.shift === shiftFilter;
    const matchesType = typeFilter === 'todos' || app.admission_type === typeFilter;

    const patientName = app.patient?.full_name?.toLowerCase() || '';
    const docId = app.patient?.document_id?.toLowerCase() || '';
    const doctorName = app.doctor_name?.toLowerCase() || '';
    const reason = app.reason?.toLowerCase() || '';
    const room = app.room_bed?.toLowerCase() || '';
    const query = searchQuery.toLowerCase();

    const matchesSearch = patientName.includes(query) || docId.includes(query) || doctorName.includes(query) || reason.includes(query) || room.includes(query);

    return matchesShift && matchesType && matchesSearch;
  });

  // Agrupar por turno (los registros sin turno van al final)
  const groups = [
    ...SHIFT_GROUPS.map(g => ({ ...g, rows: filteredAppointments.filter(a => a.shift === g.id) })),
    {
      id: 'otro',
      label: 'Sin turno',
      rows: filteredAppointments.filter(a => a.shift !== 'matutino' && a.shift !== 'vespertino'),
    },
  ].filter(g => g.rows.length > 0);

  const nextPayment = (current) =>
    current === 'pagado' ? 'pendiente' : (current === 'pendiente' ? 'anticipo' : 'pagado');

  const renderRow = (app) => {
    const type = ADMISSION_TYPES[app.admission_type] || ADMISSION_TYPES.consulta_externa;
    const payment = PAYMENT_LABELS[app.payment_status] ? app.payment_status : 'pendiente';
    const statusKey = STATUS_LABELS[app.status] ? app.status : 'pendiente';

    return (
      <tr key={app.id} className="row">
        <td className="shrink st-lead">
          <span className="cell-time">{app.appointment_time?.slice(0, 5)}</span>
        </td>

        <td className="st-main">
          {app.patient ? (
            <button
              className="name-btn"
              onClick={() => onSelectPatient(app.patient)}
              title="Abrir expediente"
            >
              {app.patient.full_name}
            </button>
          ) : (
            <span className="cell-main muted">Paciente no registrado</span>
          )}
          <span className="cell-sub num">
            {app.patient?.document_id}
            {app.patient?.phone && <>&emsp;{app.patient.phone}</>}
          </span>
        </td>

        <td>
          {type.urgent ? (
            <span className="tag-urgent">Urgencias</span>
          ) : (
            <span className="cell-main">{type.label}</span>
          )}
          {app.room_bed && <span className="muted">, {app.room_bed}</span>}
          {app.reason && <span className="cell-reason" title={app.reason}>{app.reason}</span>}
        </td>

        <td>
          <span className="cell-main">{app.doctor_name}</span>
          <span className="cell-sub">{app.specialty}</span>
        </td>

        <td className="right st-aside">
          <div className="cell-stack">
            <span className="cell-money">{money(app.cost)}</span>
            <button
              className={`pay pay-${payment}`}
              onClick={() => onUpdatePaymentStatus(app.id, nextPayment(app.payment_status))}
              title="Cambiar estado de cobro"
            >
              {PAYMENT_LABELS[payment]}
            </button>
          </div>
        </td>

        <td className="st-main">
          <span className={`status status-${statusKey}`}>{STATUS_LABELS[statusKey]}</span>
        </td>

        <td className="shrink right st-end">
          <div className="cell-actions">
            {app.status !== 'confirmada' && app.status !== 'atendida' && (
              <button
                className="btn-icon"
                title="Admitir"
                aria-label="Admitir"
                onClick={() => onUpdateStatus(app.id, 'confirmada')}
              >
                <CheckCircle2 size={15} />
              </button>
            )}
            {app.status !== 'atendida' && (
              <button
                className="btn-icon confirm"
                title="Marcar como atendido"
                aria-label="Marcar como atendido"
                onClick={() => onUpdateStatus(app.id, 'atendida')}
              >
                <Check size={15} />
              </button>
            )}
            {app.patient && (
              <button
                className="btn-icon"
                title="Abrir expediente"
                aria-label="Abrir expediente"
                onClick={() => onSelectPatient(app.patient)}
              >
                <FileText size={15} />
              </button>
            )}
            <button
              className="btn-icon danger"
              title="Eliminar de la agenda"
              aria-label="Eliminar de la agenda"
              onClick={() => onDeleteAppointment(app.id)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div>
      <div className="date-nav">
        <button className="btn-icon bordered" onClick={() => handleShiftDate(-1)} title="Día anterior" aria-label="Día anterior">
          <ChevronLeft size={16} />
        </button>
        <button className="btn" onClick={handleSetToday}>Hoy</button>
        <button className="btn-icon bordered" onClick={() => handleShiftDate(1)} title="Día siguiente" aria-label="Día siguiente">
          <ChevronRight size={16} />
        </button>
        <input
          type="date"
          className="form-input sm"
          value={selectedDate}
          onChange={(e) => onChangeDate(e.target.value)}
          aria-label="Fecha"
        />
      </div>

      <div className="page-head">
        <div>
          <h1 className="page-title">{readableDate}</h1>
          <p className="page-summary">
            <strong>{totalAdmissions}</strong> {totalAdmissions === 1 ? 'admisión' : 'admisiones'}:{' '}
            {matutinoCount} en el turno matutino y {vespertinoCount} en el vespertino
          </p>
        </div>

        <div className="page-actions">
          <div className="input-icon search">
            <Search size={14} />
            <input
              type="search"
              placeholder="Paciente, cédula, médico o cama"
              className="form-input sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar admisión"
            />
          </div>
          <button className="btn btn-primary" onClick={onOpenNewAppointment}>
            <Plus size={15} />
            Registrar admisión
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="panel-bar">
          <div className="panel-bar-group">
            <label className="inline-field">
              Turno
              <select
                className="form-select sm"
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
              >
                <option value="todos">Todos ({totalAdmissions})</option>
                <option value="matutino">Matutino ({matutinoCount})</option>
                <option value="vespertino">Vespertino ({vespertinoCount})</option>
              </select>
            </label>

            <label className="inline-field">
              Tipo
              <select
                className="form-select sm"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="todos">Todos</option>
                <option value="consulta_externa">Consulta</option>
                <option value="hospitalizacion">Hospitalización</option>
                <option value="cirugia_programada">Cirugía</option>
                <option value="urgencias">Urgencias</option>
              </select>
            </label>
          </div>
          <span className="muted">
            {filteredAppointments.length === appointments.length
              ? `${appointments.length} en la lista`
              : `${filteredAppointments.length} de ${appointments.length} en la lista`}
          </span>
        </div>

        <div className="table-scroll">
          <table className="data-table stack">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Paciente</th>
                <th>Ingreso</th>
                <th>Médico</th>
                <th className="right">Monto</th>
                <th>Estado</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            {groups.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={7} className="empty">
                    <strong>{appointments.length === 0 ? 'Sin admisiones este día' : 'Ninguna admisión coincide'}</strong>
                    {appointments.length === 0
                      ? 'Registra la primera llegada del día o cambia de fecha.'
                      : 'Cambia el turno, el tipo o la búsqueda.'}
                    {appointments.length === 0 && (
                      <div>
                        <button className="btn btn-primary" onClick={onOpenNewAppointment}>
                          <Plus size={15} />
                          Registrar admisión
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            ) : (
              groups.map(group => (
                <tbody key={group.id}>
                  <tr className="group-row">
                    <td colSpan={7}>
                      <span className="group-label">
                        {group.Icon && <group.Icon size={14} />}
                        {group.label}
                      </span>
                      {group.hours && <span className="group-meta num">{group.hours}</span>}
                    </td>
                  </tr>
                  {group.rows.map(renderRow)}
                </tbody>
              ))
            )}
            {appointments.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={4} className="total-label">Facturado del día</td>
                  <td className="total-value">{money(totalBilled)}</td>
                  <td colSpan={2} />
                </tr>
                <tr>
                  <td colSpan={4} className="total-label">Cobrado en caja</td>
                  <td className="total-value">{money(totalPaid)}</td>
                  <td colSpan={2} />
                </tr>
                <tr>
                  <td colSpan={4} className="total-label">Por cobrar, incluye anticipos</td>
                  <td className={`total-value ${totalPending > 0 ? 'ocre' : ''}`}>{money(totalPending)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
