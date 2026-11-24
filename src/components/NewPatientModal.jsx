import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';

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
      <div
        className="modal wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="np-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="np-modal-title">Registrar paciente</h2>
            <p className="modal-sub">Abre un expediente nuevo</p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="alert alert-danger" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="np-name">Nombre completo</label>
                <input
                  id="np-name"
                  type="text"
                  className="form-input"
                  placeholder="Ana Lucía Mendoza Ortiz"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="np-doc">Cédula o identificación</label>
                <input
                  id="np-doc"
                  type="text"
                  className="form-input num"
                  placeholder="CURP o INE"
                  value={documentId}
                  onChange={(e) => setDocumentId(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="np-birth">Fecha de nacimiento</label>
                <input
                  id="np-birth"
                  type="date"
                  className="form-input num"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="np-gender">Sexo</label>
                <select
                  id="np-gender"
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
                <label className="form-label" htmlFor="np-phone">Teléfono</label>
                <input
                  id="np-phone"
                  type="tel"
                  className="form-input num"
                  placeholder="55 1234 5678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="np-email">Correo</label>
                <input
                  id="np-email"
                  type="email"
                  className="form-input"
                  placeholder="paciente@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-section">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="np-blood">Grupo sanguíneo</label>
                  <select
                    id="np-blood"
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
                  <label className="form-label" htmlFor="np-allergies">Alergias</label>
                  <input
                    id="np-allergies"
                    type="text"
                    className="form-input"
                    placeholder="Penicilina, AINEs. Vacío si no tiene"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="np-history">Antecedentes y enfermedades crónicas</label>
                <textarea
                  id="np-history"
                  className="form-textarea"
                  rows={2}
                  placeholder="Hipertensión en tratamiento, diabetes tipo 2, cirugías previas"
                  value={medicalHistory}
                  onChange={(e) => setMedicalHistory(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="np-emergency">Contacto de emergencia</label>
                <input
                  id="np-emergency"
                  type="text"
                  className="form-input"
                  placeholder="Nombre, parentesco y teléfono"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando…' : 'Registrar paciente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
