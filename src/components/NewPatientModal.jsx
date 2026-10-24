import React, { useState } from 'react';
import { 
  X, 
  UserPlus, 
  Save, 
  AlertCircle, 
  Droplet, 
  AlertTriangle, 
  Phone, 
  Mail, 
  FileText 
} from 'lucide-react';

export default function NewPatientModal({ isOpen, onClose, onSavePatient }) {
  if (!isOpen) return null;

  const [fullName, setFullName] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('Masculino');
  const [bloodType, setBloodType] = useState('O+');
  const [allergies, setAllergies] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('El nombre completo del paciente es obligatorio.');
      return;
    }
    if (!documentId.trim()) {
      setError('El número de identificación / cédula es obligatorio.');
      return;
    }

    setIsSubmitting(true);
    const patientData = {
      full_name: fullName.trim(),
      document_id: documentId.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      birth_date: birthDate || null,
      gender: gender,
      blood_type: bloodType,
      allergies: allergies.trim() || 'Ninguna conocida',
      medical_history: medicalHistory.trim() || null,
      emergency_contact: emergencyContact.trim() || null
    };

    const res = await onSavePatient(patientData);
    setIsSubmitting(false);

    if (res && !res.success) {
      setError(res.error || 'Ocurrió un error al registrar el paciente.');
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
              <UserPlus size={20} />
            </div>
            <div>
              <h3 className="modal-title">Registrar Nuevo Paciente</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Crea un nuevo expediente clínico para el consultorio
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

            {/* Nombre y Documento */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nombre Completo *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ej. Ana Lucía Mendoza Ortiz"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Cédula / Documento ID *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ej. ID-4091823"
                  value={documentId}
                  onChange={(e) => setDocumentId(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Contacto */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Teléfono / WhatsApp</label>
                <input 
                  type="tel" 
                  className="form-input" 
                  placeholder="+52 55 1234 5678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Correo Electrónico</label>
                <input 
                  type="email" 
                  className="form-input" 
                  placeholder="paciente@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {/* Datos Clínicos y Demográficos */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Fecha de Nacimiento</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Género</label>
                <select 
                  className="form-select"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                >
                  <option value="Masculino">Masculino</option>
                  <option value="Femenino">Femenino</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Droplet size={14} color="#f87171" /> Grupo Sanguíneo
                </label>
                <select 
                  className="form-select"
                  value={bloodType}
                  onChange={(e) => setBloodType(e.target.value)}
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(bt => (
                    <option key={bt} value={bt}>{bt}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <AlertTriangle size={14} color="#fbbf24" /> Alergias Conocidas
                </label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ej. Penicilina, AINEs, Polen (o dejar vacío)"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                />
              </div>
            </div>

            {/* Historial y Contacto de emergencia */}
            <div className="form-group">
              <label className="form-label">Antecedentes Médicos / Enfermedades Crónicas</label>
              <textarea 
                className="form-textarea" 
                rows={2}
                placeholder="Ej. Hipertensión arterial en tratamiento, diabetes tipo 2, cirugías previas..."
                value={medicalHistory}
                onChange={(e) => setMedicalHistory(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contacto de Emergencia</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Nombre del familiar y teléfono (ej. Carlos Pérez +52 55 9988 7766)"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              <Save size={16} />
              {isSubmitting ? 'Registrando...' : 'Guardar Expediente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
