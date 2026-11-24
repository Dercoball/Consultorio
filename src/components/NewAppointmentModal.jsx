import React, { useState, useEffect } from 'react';
import { X, Plus, AlertCircle } from 'lucide-react';


export default function NewAppointmentModal({ 
  isOpen, 
  onClose, 
  patients, 
  services,
  doctors = [],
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
  
  // Sin médico por defecto: recepción debe elegirlo (de esto depende la nómina)
  const [doctorName, setDoctorName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [doctorFee, setDoctorFee] = useState('');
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
        setDoctorFee(matched.doctor_fee ?? '');
      }
    }
  }, [admissionType, services]);

  const handleServiceChange = (e) => {
    const sId = e.target.value;
    setServiceId(sId);
    const srv = services.find(s => s.id === sId);
    if (srv) {
      setCost(srv.price);
      setDoctorFee(srv.doctor_fee ?? '');
    }
  };

  const handleDoctorChange = (e) => {
    const doc = doctors.find(d => d.full_name === e.target.value);
    setDoctorName(doc ? doc.full_name : '');
    setSpecialty(doc ? doc.specialty : '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!patientId) {
      setError('Debes seleccionar un paciente o registrar uno nuevo.');
      return;
    }
    if (!doctorName) {
      setError('Elige al médico que atiende. Sin médico no entra en su nómina.');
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
      doctor_fee: Number(doctorFee) || 0,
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


  const needsRoom = admissionType === 'hospitalizacion' || admissionType === 'cirugia_programada';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adm-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="adm-modal-title">Registrar admisión</h2>
            <p className="modal-sub">Llegada del paciente, tipo de ingreso y cobro</p>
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

            {/* Paciente */}
            <div className="form-group">
              <label className="form-label" htmlFor="adm-patient">
                Paciente
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    onClose();
                    onOpenNewPatient();
                  }}
                >
                  <Plus size={13} /> Paciente nuevo
                </button>
              </label>
              <select
                id="adm-patient"
                className="form-select"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                required
              >
                <option value="">Selecciona al paciente</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.document_id})
                  </option>
                ))}
              </select>
            </div>

            {/* Turno, fecha y hora */}
            <div className="form-group">
              <span className="form-label">Turno</span>
              <div className="radio-row" role="radiogroup" aria-label="Turno">
                <label className="radio">
                  <input
                    type="radio"
                    name="shift"
                    value="matutino"
                    checked={shift === 'matutino'}
                    onChange={() => {
                      setShift('matutino');
                      setAppointmentTime('09:00');
                    }}
                  />
                  Matutino <small className="num">08:00–14:00</small>
                </label>
                <label className="radio">
                  <input
                    type="radio"
                    name="shift"
                    value="vespertino"
                    checked={shift === 'vespertino'}
                    onChange={() => {
                      setShift('vespertino');
                      setAppointmentTime('16:00');
                    }}
                  />
                  Vespertino <small className="num">14:00–21:00</small>
                </label>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="adm-date">Fecha</label>
                <input
                  id="adm-date"
                  type="date"
                  className="form-input num"
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="adm-time">Hora</label>
                <input
                  id="adm-time"
                  type="time"
                  className="form-input num"
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Atención */}
            <div className="form-section">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="adm-type">Tipo de ingreso</label>
                  <select
                    id="adm-type"
                    className="form-select"
                    value={admissionType}
                    onChange={(e) => setAdmissionType(e.target.value)}
                  >
                    <option value="consulta_externa">Consulta externa</option>
                    <option value="hospitalizacion">Hospitalización</option>
                    <option value="cirugia_programada">Cirugía programada</option>
                    <option value="urgencias">Urgencias</option>
                    <option value="estudio">Estudio o laboratorio</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="adm-doctor">Médico</label>
                  <select
                    id="adm-doctor"
                    className="form-select"
                    value={doctorName}
                    onChange={handleDoctorChange}
                    required
                  >
                    <option value="">Selecciona al médico</option>
                    {doctors.map(doc => (
                      <option key={doc.id} value={doc.full_name}>
                        {doc.full_name}, {doc.specialty}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {needsRoom && (
                <div className="form-group">
                  <label className="form-label" htmlFor="adm-room">Habitación, cama o quirófano</label>
                  <input
                    id="adm-room"
                    type="text"
                    className="form-input"
                    placeholder="Habitación 204"
                    value={roomBed}
                    onChange={(e) => setRoomBed(e.target.value)}
                    required
                  />
                  <span className="form-hint">Escríbelo como en el censo (Habitación 204, Suite 201) para que aparezca en el plano de camas.</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="adm-reason">Motivo de ingreso o diagnóstico inicial</label>
                <input
                  id="adm-reason"
                  type="text"
                  className="form-input"
                  placeholder="Dolor abdominal en fosa iliaca derecha"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="adm-status">Estado</label>
                <select
                  id="adm-status"
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="confirmada">Admitido</option>
                  <option value="pendiente">En espera</option>
                  <option value="atendida">Atendido</option>
                </select>
              </div>
            </div>

            {/* Cobro */}
            <div className="form-section">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="adm-service">Servicio</label>
                  <select
                    id="adm-service"
                    className="form-select"
                    value={serviceId}
                    onChange={handleServiceChange}
                  >
                    <option value="">Sin servicio del catálogo</option>
                    {services && services.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} (${Number(s.price).toLocaleString('es-MX')})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="adm-cost">Cobro al paciente (MXN)</label>
                  <input
                    id="adm-cost"
                    type="number"
                    step="0.01"
                    className="form-input num"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    placeholder="0.00"
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="adm-fee">Honorario del médico (MXN)</label>
                  <input
                    id="adm-fee"
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-input num"
                    value={doctorFee}
                    onChange={(e) => setDoctorFee(e.target.value)}
                    placeholder="0.00"
                  />
                  <span className="form-hint">Viene de Tarifas. Es lo que se le paga en su nómina semanal.</span>
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">Pago</span>
                <div className="radio-row" role="radiogroup" aria-label="Estado de pago">
                  {[
                    { id: 'pagado', label: 'Pagado' },
                    { id: 'pendiente', label: 'Por cobrar' },
                    { id: 'anticipo', label: 'Anticipo' }
                  ].map(p => (
                    <label key={p.id} className="radio">
                      <input
                        type="radio"
                        name="payment_status"
                        value={p.id}
                        checked={paymentStatus === p.id}
                        onChange={() => setPaymentStatus(p.id)}
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="adm-notes">Notas de caja</label>
                <textarea
                  id="adm-notes"
                  className="form-textarea"
                  rows={2}
                  placeholder="Depósito en garantía, carta de aseguradora…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Registrando…' : 'Registrar admisión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
