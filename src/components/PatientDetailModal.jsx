import React from 'react';
import { X, Plus, ShieldAlert } from 'lucide-react';

const STATUS_LABELS = {
  atendida: 'Atendido',
  confirmada: 'Admitido',
  cancelada: 'Cancelada',
  pendiente: 'En espera',
};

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

  const schedule = () => {
    onClose();
    onScheduleAppointment(patient);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pd-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="pd-modal-title">{patient.full_name}</h2>
            <p className="modal-sub">
              <span className="num">{patient.document_id}</span>
              &emsp;{getAge(patient.birth_date)}
              &emsp;{patient.gender || 'Sexo sin registrar'}
            </p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {hasAllergies && (
            <div className="alert alert-danger" role="note">
              <ShieldAlert size={18} />
              <div>
                <strong>Alergias</strong>
                {patient.allergies}
              </div>
            </div>
          )}

          <dl className="facts">
            <div className="fact">
              <dt>Grupo sanguíneo</dt>
              <dd className="big num">{patient.blood_type || 'N/E'}</dd>
            </div>
            <div className="fact">
              <dt>Teléfono</dt>
              <dd className="num">{patient.phone || 'Sin registrar'}</dd>
            </div>
            <div className="fact">
              <dt>Correo</dt>
              <dd title={patient.email || ''}>{patient.email || 'Sin registrar'}</dd>
            </div>
          </dl>

          <div className="note-block">
            <h3>Antecedentes</h3>
            <p className={patient.medical_history ? '' : 'empty-note'}>
              {patient.medical_history || 'Sin antecedentes registrados.'}
            </p>
          </div>

          {patient.emergency_contact && (
            <div className="note-block">
              <h3>Contacto de emergencia</h3>
              <p>{patient.emergency_contact}</p>
            </div>
          )}

          <div className="note-block">
            <h3>Citas ({patientAppointments.length})</h3>
            {patientAppointments.length === 0 ? (
              <p className="empty-note">Este paciente aún no tiene citas.</p>
            ) : (
              <div className="history">
                {patientAppointments.map(app => (
                  <div key={app.id} className="history-item">
                    <span className="num">
                      {app.appointment_date}&ensp;{app.appointment_time?.slice(0, 5)}
                    </span>
                    <span>
                      {app.reason}
                      <span className="cell-sub">{app.doctor_name}</span>
                    </span>
                    <span className={`status status-${STATUS_LABELS[app.status] ? app.status : 'pendiente'}`}>
                      {STATUS_LABELS[app.status] || STATUS_LABELS.pendiente}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn btn-primary" onClick={schedule}>
            <Plus size={15} />
            Agendar cita
          </button>
        </div>
      </div>
    </div>
  );
}
