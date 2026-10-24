import React, { useState } from 'react';
import { 
  Users, 
  Search, 
  Plus, 
  Phone, 
  Mail, 
  Calendar, 
  Droplet, 
  AlertTriangle, 
  FileText,
  HeartPulse
} from 'lucide-react';

export default function PatientsView({ 
  patients, 
  onOpenNewPatient, 
  onSelectPatient, 
  onScheduleForPatient 
}) {
  const [search, setSearch] = useState('');

  const filteredPatients = patients.filter(p => {
    const q = search.toLowerCase();
    return (
      p.full_name?.toLowerCase().includes(q) ||
      p.document_id?.toLowerCase().includes(q) ||
      p.phone?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q)
    );
  });

  const totalPatients = patients.length;
  const allergyPatientsCount = patients.filter(p => p.allergies && p.allergies.toLowerCase() !== 'ninguna' && p.allergies.toLowerCase() !== 'ninguna conocida').length;

  // Calcular edad aproximada
  const getAge = (birthDate) => {
    if (!birthDate) return 'N/D';
    const diff = Date.now() - new Date(birthDate).getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970) + ' años';
  };

  return (
    <div>
      {/* Resumen de Pacientes */}
      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Pacientes Registrados</span>
            <span className="stat-value">{totalPatients}</span>
            <span className="stat-subtext">Expedientes activos en sistema</span>
          </div>
          <div className="stat-icon teal">
            <Users size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Con Alergias / Alertas</span>
            <span className="stat-value">{allergyPatientsCount}</span>
            <span className="stat-subtext">Pacientes con advertencias médicas</span>
          </div>
          <div className="stat-icon amber">
            <AlertTriangle size={22} />
          </div>
        </div>
      </div>

      {/* Barra de Búsqueda y Botón Registrar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '280px' }}>
          <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            placeholder="Buscar por nombre, cédula/DNI, teléfono o correo..." 
            className="form-input" 
            style={{ paddingLeft: '44px', width: '100%', height: '46px', fontSize: '0.95rem' }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button className="btn-primary" onClick={onOpenNewPatient} style={{ height: '46px' }}>
          <Plus size={18} />
          Registrar Paciente
        </button>
      </div>

      {/* Rejilla de Pacientes */}
      {filteredPatients.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Users size={28} />
          </div>
          <h4 className="empty-title">No se encontraron pacientes</h4>
          <p className="empty-text">
            {search ? `No hay resultados que coincidan con "${search}".` : 'No hay expedientes clínicos registrados aún.'}
          </p>
          <button className="btn-primary" onClick={onOpenNewPatient} style={{ marginTop: '8px' }}>
            <Plus size={16} />
            Crear Primer Expediente
          </button>
        </div>
      ) : (
        <div className="patients-grid">
          {filteredPatients.map(patient => {
            const hasAllergies = patient.allergies && 
              patient.allergies.toLowerCase() !== 'ninguna' && 
              patient.allergies.toLowerCase() !== 'ninguna conocida';

            return (
              <div key={patient.id} className="patient-card" onClick={() => onSelectPatient(patient)}>
                <div className="patient-header">
                  <div className="patient-avatar">
                    {patient.full_name?.charAt(0) || 'P'}
                  </div>
                  <div className="patient-title-group">
                    <span className="patient-name">{patient.full_name}</span>
                    <span className="patient-doc">{patient.document_id}</span>
                  </div>
                </div>

                <div className="patient-details-grid">
                  <div className="detail-item">
                    <span className="detail-label">Edad / Nacimiento</span>
                    <span className="detail-val">{getAge(patient.birth_date)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Grupo Sanguíneo</span>
                    <span className="detail-val" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Droplet size={13} color="#f87171" />
                      {patient.blood_type || 'N/E'}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Teléfono</span>
                    <span className="detail-val">{patient.phone || 'N/D'}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Género</span>
                    <span className="detail-val">{patient.gender || 'N/D'}</span>
                  </div>
                </div>

                {/* Chip de Alergias */}
                <div>
                  {hasAllergies ? (
                    <span className="allergies-chip">
                      <AlertTriangle size={13} />
                      Alergia: {patient.allergies}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      Sin alergias registradas
                    </span>
                  )}
                </div>

                {/* Acciones de Tarjeta */}
                <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }} onClick={(e) => e.stopPropagation()}>
                  <button 
                    className="btn-secondary" 
                    style={{ flex: 1, padding: '8px 12px', fontSize: '0.8rem', justifyContent: 'center' }}
                    onClick={() => onSelectPatient(patient)}
                  >
                    <FileText size={14} />
                    Ver Ficha
                  </button>

                  <button 
                    className="btn-primary" 
                    style={{ padding: '8px 14px', fontSize: '0.8rem' }}
                    onClick={() => onScheduleForPatient(patient)}
                    title="Agendar cita para este paciente"
                  >
                    <Calendar size={14} />
                    Cita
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
