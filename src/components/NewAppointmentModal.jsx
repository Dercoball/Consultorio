import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calendar, 
  Clock, 
  User, 
  Stethoscope, 
  FileText, 
  Save, 
  Plus, 
  AlertCircle 
} from 'lucide-react';

export default function NewAppointmentModal({ 
  isOpen, 
  onClose, 
  patients, 
  preSelectedPatient, 
  initialDate, 
  onSaveAppointment,
  onOpenNewPatient 
}) {
  if (!isOpen) return null;

  const [patientId, setPatientId] = useState('');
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

  const doctorsList = [
    { name: 'Dr. Alejandro Morales', specialty: 'Medicina General' },
    { name: 'Dra. Sofía Valenzuela', specialty: 'Pediatría y Alergias' },
    { name: 'Dr. Gabriel Soto', specialty: 'Traumatología y Ortopedia' }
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
      setError('Por favor indica el motivo de la consulta.');
      return;
    }

    setIsSubmitting(true);
    const appointmentData = {
      patient_id: patientId,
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
      setError(res.error || 'Ocurrió un error al guardar la cita.');
    } else {
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="brand-icon-box" style={{ width: '36px', height: '36px' }}>
              <Calendar size={20} />
            </div>
            <div>
              <h3 className="modal-title">Agendar Nueva Cita</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Programa una consulta médica en la agenda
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

            {/* Selector de Paciente */}
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Paciente</label>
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
                <option value="">-- Selecciona un paciente --</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.document_id})
                  </option>
                ))}
              </select>
            </div>

            {/* Médico y Especialidad */}
            <div className="form-group">
              <label className="form-label">Médico Especialista</label>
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

            {/* Fecha, Hora y Duración */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Fecha de Cita</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Hora</label>
                <input 
                  type="time" 
                  className="form-input" 
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Duración Estimada</label>
                <select 
                  className="form-select"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                >
                  <option value={15}>15 minutos</option>
                  <option value={30}>30 minutos (Estándar)</option>
                  <option value={45}>45 minutos</option>
                  <option value={60}>60 minutos (Primera vez / Completa)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Estado Inicial</label>
                <select 
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="confirmada">Confirmada</option>
                  <option value="pendiente">Pendiente por confirmar</option>
                </select>
              </div>
            </div>

            {/* Motivo de consulta */}
            <div className="form-group">
              <label className="form-label">Motivo de Consulta</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Ej. Chequeo rutinario, dolor de cabeza constante, revisión de estudios..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            {/* Notas / Observaciones */}
            <div className="form-group">
              <label className="form-label">Instrucciones Previas o Notas (Opcional)</label>
              <textarea 
                className="form-textarea" 
                rows={2}
                placeholder="Ej. Venir en ayuno de 8 horas, traer radiografía previa..."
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
              {isSubmitting ? 'Guardando...' : 'Agendar Cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
