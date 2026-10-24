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
  AlertCircle,
  Sun,
  Moon,
  Building2,
  DollarSign,
  CreditCard,
  BedDouble,
  Activity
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
  const [typeFilter, setTypeFilter] = useState('todos'); // 'todos' | 'consulta_externa' | 'hospitalizacion' | 'cirugia_programada' | 'urgencias'
  const [searchQuery, setSearchQuery] = useState('');

  // Navegación de fecha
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

  // Métricas financieras y de admisiones del día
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

  // Filtrado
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
        return { label: 'Hospitalización', bg: 'rgba(245, 158, 11, 0.15)', text: '#fbbf24', border: 'rgba(245, 158, 11, 0.3)', icon: <BedDouble size={13} /> };
      case 'cirugia_programada':
        return { label: 'Cirugía Programada', bg: 'rgba(99, 102, 241, 0.15)', text: '#818cf8', border: 'rgba(99, 102, 241, 0.3)', icon: <Activity size={13} /> };
      case 'urgencias':
        return { label: 'Urgencias', bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: 'rgba(239, 68, 68, 0.3)', icon: <AlertCircle size={13} /> };
      default:
        return { label: 'Consulta Externa', bg: 'rgba(20, 184, 166, 0.15)', text: 'var(--teal-400)', border: 'rgba(20, 184, 166, 0.3)', icon: <Building2 size={13} /> };
    }
  };

  const getPaymentStatusBadge = (status) => {
    switch (status) {
      case 'pagado':
        return { label: 'Pagado', bg: 'rgba(16, 185, 129, 0.15)', text: '#34d399', border: 'rgba(16, 185, 129, 0.3)' };
      case 'anticipo':
        return { label: 'Anticipo', bg: 'rgba(129, 140, 248, 0.15)', text: '#a5b4fc', border: 'rgba(129, 140, 248, 0.3)' };
      default:
        return { label: 'Por Cobrar', bg: 'rgba(245, 158, 11, 0.15)', text: '#fbbf24', border: 'rgba(245, 158, 11, 0.3)' };
    }
  };

  return (
    <div>
      {/* Resumen Administrativo y Financiero del Día */}
      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Ingresos / Admisiones</span>
            <span className="stat-value">{totalAdmissions}</span>
            <span className="stat-subtext">Matutino: {matutinoCount} • Vespertino: {vespertinoCount}</span>
          </div>
          <div className="stat-icon teal">
            <Building2 size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Facturado</span>
            <span className="stat-value">${totalBilled.toLocaleString('es-MX')}</span>
            <span className="stat-subtext">Tarifas del día registradas</span>
          </div>
          <div className="stat-icon indigo">
            <DollarSign size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Cobrado en Recepción</span>
            <span className="stat-value">${totalPaid.toLocaleString('es-MX')}</span>
            <span className="stat-subtext">Liquidado en caja</span>
          </div>
          <div className="stat-icon emerald">
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Pendiente / Por Cobrar</span>
            <span className="stat-value">${totalPending.toLocaleString('es-MX')}</span>
            <span className="stat-subtext">Saldos de hospitalización/cirugía</span>
          </div>
          <div className="stat-icon amber">
            <CreditCard size={22} />
          </div>
        </div>
      </div>

      {/* Barra de Controles: Fecha y Botón Registrar Llegada */}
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
          Registrar Llegada / Admisión
        </button>
      </div>

      {/* Filtros Administrativos: Turno y Tipo de Ingreso */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
          {/* Selector de Turno */}
          <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-surface)', padding: '4px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <button 
              className={`filter-chip ${shiftFilter === 'todos' ? 'active' : ''}`}
              onClick={() => setShiftFilter('todos')}
              style={{ borderRadius: 'var(--radius-sm)', padding: '5px 12px' }}
            >
              Todos los Turnos
            </button>
            <button 
              className={`filter-chip ${shiftFilter === 'matutino' ? 'active' : ''}`}
              onClick={() => setShiftFilter('matutino')}
              style={{ borderRadius: 'var(--radius-sm)', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Sun size={14} color="#fbbf24" /> Matutino ({matutinoCount})
            </button>
            <button 
              className={`filter-chip ${shiftFilter === 'vespertino' ? 'active' : ''}`}
              onClick={() => setShiftFilter('vespertino')}
              style={{ borderRadius: 'var(--radius-sm)', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Moon size={14} color="#818cf8" /> Vespertino ({vespertinoCount})
            </button>
          </div>

          {/* Filtro de Tipo de Ingreso */}
          <div className="filter-group">
            {[
              { id: 'todos', label: 'Todos los Ingresos' },
              { id: 'consulta_externa', label: 'Consultas' },
              { id: 'hospitalizacion', label: 'Hospitalización' },
              { id: 'cirugia_programada', label: 'Cirugías' },
              { id: 'urgencias', label: 'Urgencias' }
            ].map(t => (
              <button 
                key={t.id}
                className={`filter-chip ${typeFilter === t.id ? 'active' : ''}`}
                onClick={() => setTypeFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Buscador */}
        <div style={{ position: 'relative', minWidth: '260px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            placeholder="Buscar por paciente, habitación..." 
            className="form-input" 
            style={{ paddingLeft: '36px', width: '100%' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Lista de Admisiones y Llegadas */}
      {filteredAppointments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Building2 size={28} />
          </div>
          <h4 className="empty-title">No hay ingresos registrados con estos filtros</h4>
          <p className="empty-text">
            No se encontraron admisiones para el {readableDate} en el turno o tipo seleccionado.
          </p>
          <button className="btn-primary" onClick={onOpenNewAppointment} style={{ marginTop: '8px' }}>
            <Plus size={16} />
            Registrar Primera Admisión
          </button>
        </div>
      ) : (
        <div className="appointments-grid">
          {filteredAppointments.map(app => {
            const typeBadge = getAdmissionTypeBadge(app.admission_type);
            const paymentBadge = getPaymentStatusBadge(app.payment_status);

            return (
              <div 
                key={app.id} 
                className="appointment-card"
                style={{
                  gridTemplateColumns: '120px 1.4fr 1.3fr 130px 130px auto'
                }}
              >
                {/* Horario y Turno */}
                <div className="app-time-block">
                  <span className="app-time">
                    <Clock size={16} />
                    {app.appointment_time?.slice(0, 5)}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', marginTop: '3px' }}>
                    {app.shift === 'matutino' ? (
                      <span style={{ color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                        <Sun size={12} /> Matutino
                      </span>
                    ) : (
                      <span style={{ color: '#818cf8', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                        <Moon size={12} /> Vespertino
                      </span>
                    )}
                  </div>
                </div>

                {/* Información del Paciente y Cédula */}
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

                {/* Tipo de Ingreso y Diagnóstico / Motivo */}
                <div className="app-reason-block">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    <span 
                      style={{ 
                        padding: '2px 8px', 
                        borderRadius: 'var(--radius-full)', 
                        fontSize: '0.7rem', 
                        fontWeight: 700,
                        background: typeBadge.bg, 
                        color: typeBadge.text, 
                        border: `1px solid ${typeBadge.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      {typeBadge.icon}
                      {typeBadge.label}
                    </span>

                    {app.room_bed && (
                      <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <BedDouble size={12} /> {app.room_bed}
                      </span>
                    )}
                  </div>

                  <span className="app-reason">{app.reason}</span>
                  <span className="app-doctor">{app.doctor_name}</span>
                </div>

                {/* Cobro y Estado Financiero */}
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    ${Number(app.cost || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </div>
                  <button 
                    onClick={() => {
                      const next = app.payment_status === 'pagado' ? 'pendiente' : (app.payment_status === 'pendiente' ? 'anticipo' : 'pagado');
                      onUpdatePaymentStatus(app.id, next);
                    }}
                    style={{
                      background: paymentBadge.bg,
                      color: paymentBadge.text,
                      border: `1px solid ${paymentBadge.border}`,
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      marginTop: '4px',
                      display: 'inline-block'
                    }}
                    title="Haz clic para alternar estado de pago"
                  >
                    {paymentBadge.label}
                  </button>
                </div>

                {/* Estado de Admisión */}
                <div>
                  <span className={`status-badge ${app.status}`}>
                    {app.status === 'atendida' ? 'Alta / Atendida' : (app.status === 'confirmada' ? 'Admitido' : app.status)}
                  </span>
                </div>

                {/* Acciones */}
                <div className="app-actions">
                  {app.status !== 'atendida' && (
                    <button 
                      className="btn-action-icon success" 
                      title="Dar de Alta / Marcar como Atendida"
                      onClick={() => onUpdateStatus(app.id, 'atendida')}
                    >
                      <Check size={16} />
                    </button>
                  )}

                  {app.status !== 'confirmada' && app.status !== 'atendida' && (
                    <button 
                      className="btn-action-icon" 
                      title="Confirmar Admisión"
                      onClick={() => onUpdateStatus(app.id, 'confirmada')}
                    >
                      <CheckCircle2 size={16} color="#34d399" />
                    </button>
                  )}

                  {app.status !== 'cancelada' && app.status !== 'atendida' && (
                    <button 
                      className="btn-action-icon danger" 
                      title="Cancelar Ingreso"
                      onClick={() => onUpdateStatus(app.id, 'cancelada')}
                    >
                      <XCircle size={16} />
                    </button>
                  )}

                  {app.patient && (
                    <button 
                      className="btn-action-icon" 
                      title="Ver Expediente"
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
            );
          })}
        </div>
      )}
    </div>
  );
}
