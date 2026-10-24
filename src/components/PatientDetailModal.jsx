import React from 'react';
import { 
  X, 
  Calendar, 
  Phone, 
  Mail, 
  Droplet, 
  AlertTriangle, 
  Clock, 
  Plus, 
  FileText, 
  ShieldAlert,
  UserCheck
} from 'lucide-react';

export default function PatientDetailModal({ 
  patient, 
  isOpen, 
  onClose, 
  patientAppointments, 
  onScheduleAppointment 
}) {
  if (!isOpen || !patient) return null;

  const hasAllergies = patient.allergies && 
    patient.allergies.toLowerCase() !== 'ninguna' && 
    patient.allergies.toLowerCase() !== 'ninguna conocida';

  const getAge = (birthDate) => {
    if (!birthDate) return 'N/D';
    const diff = Date.now() - new Date(birthDate).getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970) + ' años';
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '680px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div className="patient-avatar" style={{ width: '48px', height: '48px', fontSize: '1.2rem' }}>
              {patient.full_name?.charAt(0) || 'P'}
            </div>
            <div>
              <h3 className="modal-title">{patient.full_name}</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Expediente: <strong style={{ color: 'var(--text-primary)' }}>{patient.document_id}</strong> • {getAge(patient.birth_date)} • {patient.gender || 'Sin especificar'}
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Advertencia médica de alergias si existen */}
          {hasAllergies && (
            <div style={{ 
              background: 'rgba(239, 68, 68, 0.12)', 
              border: '1px solid rgba(239, 68, 68, 0.3)', 
              borderRadius: 'var(--radius-sm)', 
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <ShieldAlert size={22} color="#f87171" />
              <div>
                <strong style={{ color: '#f87171', fontSize: '0.88rem' }}>ALERTA CLÍNICA: Alergias Registradas</strong>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>{patient.allergies}</p>
              </div>
            </div>
          )}

          {/* Ficha Resumen de Contacto y Datos */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            <div style={{ background: 'var(--bg-card)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Grupo Sanguíneo</span>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                <Droplet size={15} color="#f87171" />
                {patient.blood_type || 'N/E'}
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Teléfono</span>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                <Phone size={14} color="var(--teal-400)" />
                {patient.phone || 'No registrado'}
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Correo</span>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <Mail size={14} color="var(--teal-400)" />
                {patient.email || 'No registrado'}
              </div>
            </div>
          </div>

          {/* Antecedentes Clínicos */}
          <div style={{ background: 'var(--bg-card)', padding: '16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--teal-400)', fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px' }}>
              <FileText size={16} />
              <span>Antecedentes Médicos y Enfermedades Crónicas</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', lineHeight: 1.6 }}>
              {patient.medical_history || 'Sin antecedentes clínicos patológicos registrados en el expediente.'}
            </p>
          </div>

          {/* Contacto de Emergencia */}
          {patient.emergency_contact && (
            <div style={{ background: 'var(--bg-card)', padding: '12px 16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '0.82rem' }}>
              <span style={{ color: 'var(--text-muted)', textTransform: 'uppercase', fontSize: '0.7rem' }}>En caso de emergencia avisar a:</span>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>
                {patient.emergency_contact}
              </div>
            </div>
          )}

          {/* Historial de Citas Médicas */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={16} color="var(--teal-400)" />
                Historial de Consultas ({patientAppointments.length})
              </h4>
              <button 
                className="btn-primary" 
                style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                onClick={() => {
                  onClose();
                  onScheduleAppointment(patient);
                }}
              >
                <Plus size={14} /> Agendar Cita
              </button>
            </div>

            {patientAppointments.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '12px', textAlign: 'center', background: 'var(--bg-card)', borderRadius: 'var(--radius-sm)' }}>
                No hay consultas registradas para este paciente.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                {patientAppointments.map(app => (
                  <div 
                    key={app.id} 
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'space-between', 
                      padding: '10px 14px', 
                      background: 'var(--bg-card)', 
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.82rem'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {app.appointment_date} • {app.appointment_time?.slice(0, 5)} hrs
                      </div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '0.76rem' }}>
                        {app.reason} ({app.doctor_name})
                      </div>
                    </div>
                    <span className={`status-badge ${app.status}`} style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                      {app.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>
            Cerrar Expediente
          </button>
          <button 
            className="btn-primary" 
            onClick={() => {
              onClose();
              onScheduleAppointment(patient);
            }}
          >
            <Plus size={16} />
            Agendar Nueva Cita
          </button>
        </div>
      </div>
    </div>
  );
}
