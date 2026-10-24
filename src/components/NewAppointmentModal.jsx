import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calendar, 
  Clock, 
  User, 
  Stethoscope, 
  Save, 
  Plus, 
  AlertCircle, 
  Sun, 
  Moon, 
  Building2, 
  DollarSign, 
  CreditCard,
  BedDouble
} from 'lucide-react';

export default function NewAppointmentModal({ 
  isOpen, 
  onClose, 
  patients, 
  services,
  preSelectedPatient, 
  initialDate, 
  onSaveAppointment,
  onOpenNewPatient 
}) {
  if (!isOpen) return null;

  const [patientId, setPatientId] = useState('');
  const [shift, setShift] = useState('matutino'); // 'matutino' | 'vespertino'
  const [admissionType, setAdmissionType] = useState('consulta_externa'); 
  const [serviceId, setServiceId] = useState('');
  const [cost, setCost] = useState('500');
  const [paymentStatus, setPaymentStatus] = useState('pagado');
  const [roomBed, setRoomBed] = useState('');
  
  const [doctorName, setDoctorName] = useState('Dr. Alejandro Morales');
  const [specialty, setSpecialty] = useState('Medicina General');
  const [appointmentDate, setAppointmentDate] = useState(initialDate || new Date().toISOString().split('T')[0]);
  const [appointmentTime, setAppointmentTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('confirmada');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (preSelectedPatient) {
      setPatientId(preSelectedPatient.id);
    } else if (patients.length > 0 && !patientId) {
      setPatientId(patients[0].id);
    }
  }, [preSelectedPatient, patients]);

  // Si cambia el tipo de ingreso, sugerir servicio por defecto
  useEffect(() => {
    if (services && services.length > 0) {
      let matched = null;
      if (admissionType === 'hospitalizacion') {
        matched = services.find(s => s.category === 'Hospitalización');
      } else if (admissionType === 'cirugia_programada') {
        matched = services.find(s => s.category === 'Cirugía');
      } else if (admissionType === 'urgencias') {
        matched = services.find(s => s.category === 'Urgencias');
      } else {
        matched = services.find(s => s.category === 'Consulta');
      }

      if (matched) {
        setServiceId(matched.id);
        setCost(matched.price);
      }
    }
  }, [admissionType, services]);

  const handleServiceChange = (e) => {
    const sId = e.target.value;
    setServiceId(sId);
    const srv = services.find(s => s.id === sId);
    if (srv) {
      setCost(srv.price);
    }
  };

  const doctorsList = [
    { name: 'Dr. Ernesto Javier Palma Ramírez', specialty: 'Cirugía General' },
    { name: 'Dr. Arturo Ramírez Munguía', specialty: 'Cirugía General' },
    { name: 'Dr. Alejandro Urban Baeza', specialty: 'Cirugía de Columna y Ortopedia' },
    { name: 'Dr. César Domingo Iñiguez Anaya', specialty: 'Ortopedia y Traumatología' },
    { name: 'Dra. María Elena Cernas Romero', specialty: 'Cardiología' },
    { name: 'Dra. Yadira Verdi Flores', specialty: 'Ginecología' },
    { name: 'Dr. H. Jorge López Victoria', specialty: 'Medicina Interna' },
    { name: 'Dr. Alejandro Ayala Berra', specialty: 'Pediatría' },
    { name: 'Dr. Adrián Díaz Vega', specialty: 'Urología' },
    { name: 'Dra. Gardenia Melo Lua', specialty: 'Angiología' },
    { name: 'Dra. Natziely López López', specialty: 'Medicina Familiar y Gerontología' }
  ];

  const handleDoctorChange = (e) => {
    const doc = doctorsList.find(d => d.name === e.target.value);
    if (doc) {
      setDoctorName(doc.name);
      setSpecialty(doc.specialty);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!patientId) {
      setError('Debes seleccionar un paciente o registrar uno nuevo.');
      return;
    }
    if (!reason.trim()) {
      setError('Por favor indica el motivo de la consulta o ingreso.');
      return;
    }

    setIsSubmitting(true);
    const appointmentData = {
      patient_id: patientId,
      service_id: serviceId || null,
      shift: shift,
      admission_type: admissionType,
      room_bed: (admissionType === 'hospitalizacion' || admissionType === 'cirugia_programada') ? roomBed.trim() : null,
      cost: Number(cost) || 0,
      payment_status: paymentStatus,
      doctor_name: doctorName,
      specialty: specialty,
      appointment_date: appointmentDate,
      appointment_time: appointmentTime,
      duration_minutes: Number(durationMinutes),
      reason: reason.trim(),
      status: status,
      notes: notes.trim()
    };

    const res = await onSaveAppointment(appointmentData);
    setIsSubmitting(false);

    if (res && !res.success) {
      setError(res.error || 'Ocurrió un error al guardar la admisión.');
    } else {
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="brand-icon-box" style={{ width: '36px', height: '36px' }}>
              <Building2 size={20} />
            </div>
            <div>
              <h3 className="modal-title">Recepción y Admisión del Paciente</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Registro administrativo: Turno, tipo de ingreso y cobro
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{ 
                background: 'rgba(239, 68, 68, 0.15)', 
                border: '1px solid rgba(239, 68, 68, 0.3)', 
                color: '#f87171', 
                padding: '10px 14px', 
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* SELECCIÓN DE TURNO (MATUTINO / VESPERTINO) */}
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={14} color="var(--teal-400)" />
                Turno de Llegada / Atención *
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <label 
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-sm)',
                    border: `2px solid ${shift === 'matutino' ? 'var(--teal-500)' : 'var(--border-subtle)'}`,
                    background: shift === 'matutino' ? 'rgba(20, 184, 166, 0.15)' : 'var(--bg-input)',
                    cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                >
                  <input 
                    type="radio" 
                    name="shift" 
                    value="matutino" 
                    checked={shift === 'matutino'}
                    onChange={() => {
                      setShift('matutino');
                      setAppointmentTime('09:00');
                    }}
                    style={{ accentColor: 'var(--teal-500)' }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sun size={16} color="#fbbf24" /> Turno Matutino
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>08:00 hrs a 14:00 hrs</span>
                  </div>
                </label>

                <label 
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-sm)',
                    border: `2px solid ${shift === 'vespertino' ? 'var(--teal-500)' : 'var(--border-subtle)'}`,
                    background: shift === 'vespertino' ? 'rgba(20, 184, 166, 0.15)' : 'var(--bg-input)',
                    cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                >
                  <input 
                    type="radio" 
                    name="shift" 
                    value="vespertino" 
                    checked={shift === 'vespertino'}
                    onChange={() => {
                      setShift('vespertino');
                      setAppointmentTime('16:00');
                    }}
                    style={{ accentColor: 'var(--teal-500)' }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Moon size={16} color="#818cf8" /> Turno Vespertino
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>14:00 hrs a 21:00 hrs</span>
                  </div>
                </label>
              </div>
            </div>

            {/* TIPO DE INGRESO */}
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Building2 size={14} color="var(--teal-400)" />
                Tipo de Ingreso Clínico *
              </label>
              <select 
                className="form-select"
                value={admissionType}
                onChange={(e) => setAdmissionType(e.target.value)}
                style={{ fontWeight: 600 }}
              >
                <option value="consulta_externa">🩺 Consulta Externa / Rutinaria</option>
                <option value="hospitalizacion">🏥 Hospitalización (Ingreso en Cama / Habitación)</option>
                <option value="cirugia_programada">🔬 Cirugía Programada (Quirófano)</option>
                <option value="urgencias">🚨 Urgencia Médica (Atención Inmediata)</option>
                <option value="estudio">🧪 Estudio Clínico / Laboratorio</option>
              </select>
            </div>

            {/* Habitación o Cama asignada si es Hospitalización o Cirugía */}
            {(admissionType === 'hospitalizacion' || admissionType === 'cirugia_programada') && (
              <div className="form-group" style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                <label className="form-label" style={{ color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <BedDouble size={16} /> Habitación / Cama / Quirófano Asignado *
                </label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ej. Habitación 204, Cama 12, Quirófano 2..."
                  value={roomBed}
                  onChange={(e) => setRoomBed(e.target.value)}
                  required
                />
              </div>
            )}

            {/* SERVICIO DEL CATÁLOGO Y PRECIO */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Servicio del Catálogo</label>
                <select 
                  className="form-select"
                  value={serviceId}
                  onChange={handleServiceChange}
                >
                  <option value="">-- Seleccionar Tarifa --</option>
                  {services && services.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} (${Number(s.price).toLocaleString()} MXN)
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <DollarSign size={14} color="var(--teal-400)" /> Precio / Cobro ($ MXN) *
                </label>
                <input 
                  type="number" 
                  step="0.01"
                  className="form-input" 
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>
            </div>

            {/* ESTADO DE PAGO */}
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CreditCard size={14} color="var(--teal-400)" /> Estado de Pago en Admisión
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {[
                  { id: 'pagado', label: 'Liquidado / Pagado', color: '#34d399' },
                  { id: 'pendiente', label: 'Pendiente de Pago', color: '#fbbf24' },
                  { id: 'anticipo', label: 'Anticipo Parcial', color: '#818cf8' }
                ].map(p => (
                  <label 
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: paymentStatus === p.id ? 'rgba(255, 255, 255, 0.08)' : 'var(--bg-input)',
                      border: `1px solid ${paymentStatus === p.id ? p.color : 'var(--border-subtle)'}`,
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: paymentStatus === p.id ? p.color : 'var(--text-secondary)'
                    }}
                  >
                    <input 
                      type="radio" 
                      name="payment_status" 
                      value={p.id}
                      checked={paymentStatus === p.id}
                      onChange={() => setPaymentStatus(p.id)}
                      style={{ accentColor: p.color }}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Selector de Paciente */}
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Paciente *</label>
                <button 
                  type="button" 
                  style={{ background: 'none', border: 'none', color: 'var(--teal-400)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  onClick={() => {
                    onClose();
                    onOpenNewPatient();
                  }}
                >
                  <Plus size={14} /> Registrar nuevo paciente
                </button>
              </div>

              <select 
                className="form-select"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                required
              >
                <option value="">-- Selecciona el paciente que llegó --</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.document_id})
                  </option>
                ))}
              </select>
            </div>

            {/* Médico y Fecha/Hora */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Médico Asignado</label>
                <select 
                  className="form-select"
                  value={doctorName}
                  onChange={handleDoctorChange}
                >
                  {doctorsList.map(doc => (
                    <option key={doc.name} value={doc.name}>
                      {doc.name} - {doc.specialty}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Fecha de Ingreso</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Hora Estimada</label>
                <input 
                  type="time" 
                  className="form-input" 
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Estado de Admisión</label>
                <select 
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="confirmada">Admitido / Confirmado</option>
                  <option value="pendiente">En Espera de Admisión</option>
                  <option value="atendida">Atendido / Alta</option>
                </select>
              </div>
            </div>

            {/* Motivo de consulta o ingreso */}
            <div className="form-group">
              <label className="form-label">Diagnóstico Inicial o Motivo de Ingreso *</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Ej. Cirugía programada de apéndice, paciente con dolor torácico para observación..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            {/* Notas / Observaciones administrativas */}
            <div className="form-group">
              <label className="form-label">Observaciones Administrativas / Notas de Caja</label>
              <textarea 
                className="form-textarea" 
                rows={2}
                placeholder="Ej. Se solicitó depósito de garantía de $5,000. Trae carta de seguro médico..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              <Save size={16} />
              {isSubmitting ? 'Registrando...' : 'Confirmar Admisión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
