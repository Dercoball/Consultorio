import React, { useState } from 'react';
import { 
  Calendar, 
  Clock, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Check, 
  CheckCircle2, 
  XCircle, 
  Trash2, 
  FileText, 
  Phone, 
  Sun, 
  Moon, 
  Building2, 
  DollarSign, 
  CreditCard, 
  BedDouble, 
  Activity, 
  AlertCircle,
  Filter
} from 'lucide-react';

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

  const readableDate = new Date(selectedDate + 'T00:00:00').toLocaleDateString('es-ES', {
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

  const getAdmissionTypeBadge = (type) => {
    switch (type) {
      case 'hospitalizacion':
        return { label: 'Hospitalización', class: 'hospitalizacion', icon: <BedDouble size={12} /> };
      case 'cirugia_programada':
        return { label: 'Cirugía Programada', class: 'cirugia', icon: <Activity size={12} /> };
      case 'urgencias':
        return { label: 'Urgencias', class: 'urgencias', icon: <AlertCircle size={12} /> };
      default:
        return { label: 'Consulta Externa', class: 'consulta', icon: <Building2 size={12} /> };
    }
  };

  const getPaymentStatusBadge = (status) => {
    switch (status) {
      case 'pagado':
        return { label: 'Liquidado', color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' };
      case 'anticipo':
        return { label: 'Anticipo', color: '#4f46e5', bg: 'rgba(79, 70, 229, 0.12)' };
      default:
        return { label: 'Por Cobrar', color: '#d97706', bg: 'rgba(217, 119, 6, 0.12)' };
    }
  };

  return (
    <div>
      {/* TARJETAS KPI EJECUTIVAS */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <span className="kpi-label">Admisiones del Día</span>
            <span className="kpi-value">{totalAdmissions}</span>
            <span className="kpi-subtext">☀️ Matutino: {matutinoCount} • 🌙 Vespertino: {vespertinoCount}</span>
          </div>
          <div className="kpi-icon-box teal">
            <Building2 size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <span className="kpi-label">Total Facturado</span>
            <span className="kpi-value">${totalBilled.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
            <span className="kpi-subtext">Tarifas acumuladas del día</span>
          </div>
          <div className="kpi-icon-box blue">
            <DollarSign size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <span className="kpi-label">Cobrado en Caja</span>
            <span className="kpi-value">${totalPaid.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
            <span className="kpi-subtext">Ingresos liquidados en recepción</span>
          </div>
          <div className="kpi-icon-box emerald">
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <span className="kpi-label">Saldo por Cobrar</span>
            <span className="kpi-value">${totalPending.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
            <span className="kpi-subtext">Saldos pendientes al alta</span>
          </div>
          <div className="kpi-icon-box amber">
            <CreditCard size={22} />
          </div>
        </div>
      </div>

      {/* TABLA CLÍNICA EJECUTIVA (REEMPLAZO DE CARDS HORIZONTALES) */}
      <div className="clinical-table-wrapper">
        {/* Barra de Herramientas de la Tabla */}
        <div className="table-toolbar">
          {/* Navegación de Fecha */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button className="btn-icon" onClick={() => handleShiftDate(-1)} title="Día anterior">
              <ChevronLeft size={16} />
            </button>
            <button className="btn-secondary" onClick={handleSetToday} style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
              Hoy
            </button>
            <button className="btn-icon" onClick={() => handleShiftDate(1)} title="Día siguiente">
              <ChevronRight size={16} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '4px 10px' }}>
              <Calendar size={14} color="var(--teal-primary)" />
              <input 
                type="date" 
                value={selectedDate} 
                onChange={(e) => onChangeDate(e.target.value)} 
                style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 700, outline: 'none' }}
              />
            </div>
            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'capitalize', marginLeft: '6px' }}>
              {readableDate}
            </span>
          </div>

          {/* Filtros de Turno e Ingreso */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Turno */}
            <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-input)', padding: '2px', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)' }}>
              <button 
                className={`filter-chip ${shiftFilter === 'todos' ? 'active' : ''}`}
                onClick={() => setShiftFilter('todos')}
                style={{ border: 'none', padding: '4px 10px', fontSize: '0.72rem' }}
              >
                Todos
              </button>
              <button 
                className={`filter-chip ${shiftFilter === 'matutino' ? 'active' : ''}`}
                onClick={() => setShiftFilter('matutino')}
                style={{ border: 'none', padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <Sun size={12} color="#d97706" /> Matutino ({matutinoCount})
              </button>
              <button 
                className={`filter-chip ${shiftFilter === 'vespertino' ? 'active' : ''}`}
                onClick={() => setShiftFilter('vespertino')}
                style={{ border: 'none', padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <Moon size={12} color="#4f46e5" /> Vespertino ({vespertinoCount})
              </button>
            </div>

            {/* Categoría de Ingreso */}
            <select 
              className="form-select" 
              value={typeFilter} 
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{ padding: '5px 10px', fontSize: '0.78rem', height: '32px' }}
            >
              <option value="todos">Todos los Ingresos</option>
              <option value="consulta_externa">Consultas</option>
              <option value="hospitalizacion">Hospitalización</option>
              <option value="cirugia_programada">Cirugías</option>
              <option value="urgencias">Urgencias</option>
            </select>

            {/* Buscador Rápido */}
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                placeholder="Buscar paciente o cama..."
                className="form-input"
                style={{ paddingLeft: '32px', height: '32px', fontSize: '0.78rem', width: '200px' }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <button className="btn-primary" onClick={onOpenNewAppointment} style={{ height: '32px', padding: '0 14px' }}>
              <Plus size={15} />
              Registrar Admisión
            </button>
          </div>
        </div>

        {/* Tabla */}
        <div style={{ overflowX: 'auto' }}>
          <table className="clinical-table">
            <thead>
              <tr>
                <th style={{ width: '130px' }}>Hora & Turno</th>
                <th>Paciente & Expediente</th>
                <th>Ingreso & Ubicación</th>
                <th>Médico Asignado</th>
                <th>Tarifa & Cobro</th>
                <th>Estado Clínico</th>
                <th style={{ textAlign: 'right', width: '150px' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted)' }}>
                    <Building2 size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block', opacity: 0.5 }} />
                    <strong style={{ display: 'block', color: 'var(--text-primary)', marginBottom: '4px' }}>
                      No se encontraron registros de admisión
                    </strong>
                    <span>No hay pacientes registrados para esta fecha o los filtros seleccionados.</span>
                  </td>
                </tr>
              ) : (
                filteredAppointments.map(app => {
                  const typeBadge = getAdmissionTypeBadge(app.admission_type);
                  const paymentBadge = getPaymentStatusBadge(app.payment_status);

                  return (
                    <tr key={app.id}>
                      {/* Hora & Turno */}
                      <td>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Clock size={13} color="var(--teal-primary)" />
                          {app.appointment_time?.slice(0, 5)}
                        </div>
                        <div style={{ marginTop: '3px' }}>
                          {app.shift === 'matutino' ? (
                            <span style={{ fontSize: '0.7rem', color: '#d97706', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 700 }}>
                              <Sun size={11} /> Matutino
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.7rem', color: '#4f46e5', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 700 }}>
                              <Moon size={11} /> Vespertino
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Paciente */}
                      <td>
                        <div className="table-patient-cell">
                          <div className="table-patient-avatar">
                            {app.patient?.full_name?.charAt(0) || 'P'}
                          </div>
                          <div>
                            <span 
                              style={{ fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer', display: 'block' }}
                              onClick={() => app.patient && onSelectPatient(app.patient)}
                              title="Ver expediente clínico"
                            >
                              {app.patient?.full_name || 'Paciente no registrado'}
                            </span>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', gap: '6px' }}>
                              <span>{app.patient?.document_id}</span>
                              {app.patient?.phone && (
                                <>
                                  <span>•</span>
                                  <span>{app.patient.phone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Tipo de Ingreso y Ubicación (Cama/Habitación) */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span className={`triage-badge ${typeBadge.class}`}>
                            {typeBadge.icon}
                            {typeBadge.label}
                          </span>

                          {app.room_bed && (
                            <span style={{ 
                              fontSize: '0.7rem', 
                              fontWeight: 700, 
                              color: '#d97706',
                              background: 'rgba(217, 119, 6, 0.1)',
                              border: '1px solid rgba(217, 119, 6, 0.25)',
                              padding: '2px 7px',
                              borderRadius: 'var(--radius-xs)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}>
                              <BedDouble size={11} />
                              {app.room_bed}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {app.reason}
                        </div>
                      </td>

                      {/* Médico Asignado */}
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.82rem' }}>
                          {app.doctor_name}
                        </div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {app.specialty}
                        </span>
                      </td>

                      {/* Tarifa & Cobro */}
                      <td>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                          ${Number(app.cost || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </div>
                        <button 
                          onClick={() => {
                            const next = app.payment_status === 'pagado' ? 'pendiente' : (app.payment_status === 'pendiente' ? 'anticipo' : 'pagado');
                            onUpdatePaymentStatus(app.id, next);
                          }}
                          style={{
                            background: paymentBadge.bg,
                            color: paymentBadge.color,
                            border: `1px solid ${paymentBadge.color}40`,
                            padding: '2px 8px',
                            borderRadius: 'var(--radius-xs)',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            marginTop: '3px'
                          }}
                          title="Alternar estado de cobro"
                        >
                          {paymentBadge.label}
                        </button>
                      </td>

                      {/* Estado Clínico */}
                      <td>
                        <span 
                          style={{
                            padding: '3px 8px',
                            borderRadius: 'var(--radius-xs)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-block',
                            background: app.status === 'atendida' ? 'rgba(5, 150, 105, 0.12)' : (app.status === 'confirmada' ? 'rgba(37, 99, 235, 0.12)' : 'rgba(217, 119, 6, 0.12)'),
                            color: app.status === 'atendida' ? '#059669' : (app.status === 'confirmada' ? '#2563eb' : '#d97706'),
                            border: `1px solid ${app.status === 'atendida' ? '#05966940' : (app.status === 'confirmada' ? '#2563eb40' : '#d9770640')}`
                          }}
                        >
                          {app.status === 'atendida' ? 'Alta / Atendida' : (app.status === 'confirmada' ? 'Admitido' : 'En Espera')}
                        </span>
                      </td>

                      {/* Acciones */}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {app.status !== 'atendida' && (
                            <button 
                              className="btn-action-icon success" 
                              title="Dar de Alta / Atendido"
                              onClick={() => onUpdateStatus(app.id, 'atendida')}
                            >
                              <Check size={14} />
                            </button>
                          )}

                          {app.status !== 'confirmada' && app.status !== 'atendida' && (
                            <button 
                              className="btn-action-icon" 
                              title="Confirmar Admisión"
                              onClick={() => onUpdateStatus(app.id, 'confirmada')}
                            >
                              <CheckCircle2 size={14} color="#059669" />
                            </button>
                          )}

                          {app.patient && (
                            <button 
                              className="btn-action-icon" 
                              title="Ver Expediente Clínico"
                              onClick={() => onSelectPatient(app.patient)}
                            >
                              <FileText size={14} />
                            </button>
                          )}

                          <button 
                            className="btn-action-icon danger" 
                            title="Eliminar de Agenda"
                            onClick={() => onDeleteAppointment(app.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación y Resumen */}
        <div className="table-pagination-footer">
          <span>
            Mostrando <strong>{filteredAppointments.length}</strong> de <strong>{appointments.length}</strong> admisiones registradas hoy
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            Clínica Médica El Rosario SA de CV • Sistema de Admisiones
          </span>
        </div>
      </div>
    </div>
  );
}
