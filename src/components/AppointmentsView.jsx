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
  User, 
  Phone,
  AlertCircle
} from 'lucide-react';

export default function AppointmentsView({ 
  appointments, 
  selectedDate, 
  onChangeDate, 
  onOpenNewAppointment, 
  onUpdateStatus, 
  onDeleteAppointment,
  onSelectPatient 
}) {
  const [statusFilter, setStatusFilter] = useState('todas');
  const [searchQuery, setSearchQuery] = useState('');

  // Cambiar día con botones < y >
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

  // Formato legible de fecha
  const readableDate = new Date(selectedDate + 'T00:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Estadísticas del día
  const totalCount = appointments.length;
  const pendingCount = appointments.filter(a => a.status === 'pendiente').length;
  const confirmedCount = appointments.filter(a => a.status === 'confirmada').length;
  const completedCount = appointments.filter(a => a.status === 'atendida').length;

  // Filtrado
  const filteredAppointments = appointments.filter(app => {
    const matchesStatus = statusFilter === 'todas' || app.status === statusFilter;
    const patientName = app.patient?.full_name?.toLowerCase() || '';
    const doctorName = app.doctor_name?.toLowerCase() || '';
    const reason = app.reason?.toLowerCase() || '';
    const query = searchQuery.toLowerCase();
    const matchesSearch = patientName.includes(query) || doctorName.includes(query) || reason.includes(query);
    return matchesStatus && matchesSearch;
  });

  return (
    <div>
      {/* Resumen de Métricas */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Citas del Día</span>
            <span className="stat-value">{totalCount}</span>
            <span className="stat-subtext">Agendadas para hoy</span>
          </div>
          <div className="stat-icon teal">
            <Calendar size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Por Confirmar</span>
            <span className="stat-value">{pendingCount}</span>
            <span className="stat-subtext">Requieren atención</span>
          </div>
          <div className="stat-icon amber">
            <AlertCircle size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Confirmadas</span>
            <span className="stat-value">{confirmedCount}</span>
            <span className="stat-subtext">Listas para consulta</span>
          </div>
          <div className="stat-icon emerald">
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Atendidas</span>
            <span className="stat-value">{completedCount}</span>
            <span className="stat-subtext">Consultas finalizadas</span>
          </div>
          <div className="stat-icon indigo">
            <Check size={22} />
          </div>
        </div>
      </div>

      {/* Barra de Controles: Fecha, Búsqueda y Botón Nueva Cita */}
      <div className="controls-bar">
        <div className="date-controls">
          <button className="btn-icon" onClick={() => handleShiftDate(-1)} title="Día anterior">
            <ChevronLeft size={18} />
          </button>
          
          <button className="btn-secondary" onClick={handleSetToday} style={{ padding: '6px 14px' }}>
            Hoy
          </button>

          <button className="btn-icon" onClick={() => handleShiftDate(1)} title="Día siguiente">
            <ChevronRight size={18} />
          </button>

          <div className="date-input-wrapper">
            <Calendar size={16} color="var(--teal-400)" />
            <input 
              type="date" 
              className="date-input" 
              value={selectedDate} 
              onChange={(e) => onChangeDate(e.target.value)} 
            />
          </div>

          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'capitalize', marginLeft: '8px' }}>
            {readableDate}
          </span>
        </div>

        <button className="btn-primary" onClick={onOpenNewAppointment}>
          <Plus size={18} />
          Nueva Cita
        </button>
      </div>

      {/* Filtros de Estado y Búsqueda */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
        <div className="filter-group">
          {['todas', 'pendiente', 'confirmada', 'atendida', 'cancelada'].map(st => (
            <button 
              key={st}
              className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
              style={{ textTransform: 'capitalize' }}
            >
              {st === 'todas' ? `Todas (${totalCount})` : st}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '260px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            placeholder="Buscar por paciente, motivo..." 
            className="form-input" 
            style={{ paddingLeft: '36px', width: '100%' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Lista de Citas */}
      {filteredAppointments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Calendar size={28} />
          </div>
          <h4 className="empty-title">No hay citas para esta fecha o filtro</h4>
          <p className="empty-text">
            No se encontraron consultas registradas para el {readableDate} con los criterios seleccionados.
          </p>
          <button className="btn-primary" onClick={onOpenNewAppointment} style={{ marginTop: '8px' }}>
            <Plus size={16} />
            Agendar Primera Cita
          </button>
        </div>
      ) : (
        <div className="appointments-grid">
          {filteredAppointments.map(app => (
            <div key={app.id} className="appointment-card">
              {/* Horario */}
              <div className="app-time-block">
                <span className="app-time">
                  <Clock size={16} />
                  {app.appointment_time?.slice(0, 5)}
                </span>
                <span className="app-duration">{app.duration_minutes || 30} minutos</span>
              </div>

              {/* Información del Paciente */}
              <div className="app-patient-info">
                <span 
                  className="app-patient-name"
                  onClick={() => app.patient && onSelectPatient(app.patient)}
                  title="Ver expediente clínico"
                >
                  {app.patient?.full_name || 'Paciente no asignado'}
                </span>
                <div className="app-patient-meta">
                  <span>{app.patient?.document_id}</span>
                  {app.patient?.phone && (
                    <>
                      <span>•</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Phone size={12} />
                        {app.patient.phone}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Motivo y Especialista */}
              <div className="app-reason-block">
                <span className="app-reason">{app.reason}</span>
                <span className="app-doctor">{app.doctor_name}</span>
                {app.notes && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    "{app.notes}"
                  </span>
                )}
              </div>

              {/* Estado */}
              <div>
                <span className={`status-badge ${app.status}`}>
                  {app.status}
                </span>
              </div>

              {/* Acciones Rápidas */}
              <div className="app-actions">
                {app.status !== 'atendida' && (
                  <button 
                    className="btn-action-icon success" 
                    title="Marcar como Atendida"
                    onClick={() => onUpdateStatus(app.id, 'atendida')}
                  >
                    <Check size={16} />
                  </button>
                )}

                {app.status !== 'confirmada' && app.status !== 'atendida' && (
                  <button 
                    className="btn-action-icon" 
                    title="Confirmar Cita"
                    onClick={() => onUpdateStatus(app.id, 'confirmada')}
                  >
                    <CheckCircle2 size={16} color="#34d399" />
                  </button>
                )}

                {app.status !== 'cancelada' && app.status !== 'atendida' && (
                  <button 
                    className="btn-action-icon danger" 
                    title="Cancelar Cita"
                    onClick={() => onUpdateStatus(app.id, 'cancelada')}
                  >
                    <XCircle size={16} />
                  </button>
                )}

                {app.patient && (
                  <button 
                    className="btn-action-icon" 
                    title="Ver Ficha Médica"
                    onClick={() => onSelectPatient(app.patient)}
                  >
                    <FileText size={16} />
                  </button>
                )}

                <button 
                  className="btn-action-icon danger" 
                  title="Eliminar registro"
                  onClick={() => onDeleteAppointment(app.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
