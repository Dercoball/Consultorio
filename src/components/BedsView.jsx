import React from 'react';
import { 
  BedDouble, 
  Activity, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  User, 
  Clock, 
  FileText,
  Building2,
  Stethoscope
} from 'lucide-react';

export default function BedsView({ appointments, onSelectPatient }) {
  // Mapear ingresos activos con cama o quirófano asignado
  const activeAdmissions = appointments.filter(a => a.status !== 'cancelada');

  // Censo de Camas del Hospital
  const hospitalBeds = [
    { number: 'Habitación 101', type: 'Estándar', floor: 'Piso 1 - Hospitalización General' },
    { number: 'Habitación 102', type: 'Estándar', floor: 'Piso 1 - Hospitalización General' },
    { number: 'Habitación 103', type: 'Estándar', floor: 'Piso 1 - Hospitalización General' },
    { number: 'Quirófano 1 / Cama 104', type: 'Recuperación Quirúrgica', floor: 'Unidad Quirúrgica' },
    { number: 'Habitación 105', type: 'Estándar', floor: 'Piso 1 - Hospitalización General' },
    { number: 'Suite 201', type: 'Suite Privada', floor: 'Piso 2 - Hospitalización Ejecutiva' },
    { number: 'Habitación 202', type: 'Estándar', floor: 'Piso 2 - Hospitalización General' },
    { number: 'Habitación 203', type: 'Estándar', floor: 'Piso 2 - Hospitalización General' },
    { number: 'Habitación 204', type: 'Estándar', floor: 'Piso 2 - Hospitalización General' },
    { number: 'Habitación 205', type: 'Hospitalización Especializada', floor: 'Piso 2 - Hospitalización General' },
  ];

  // Quirófanos según sitio web (NOM-026-SSA3-2012 y COFEPRIS)
  const operatingRooms = [
    { 
      name: 'Quirófano 1 - Cirugía Mayor', 
      spec: 'Mesa multiposición, máquina de anestesia, carro de paro 100%, electrocauterio 300W',
      norm: 'NOM-026-SSA3-2012 / COFEPRIS',
      assignedAdmission: activeAdmissions.find(a => a.admission_type === 'cirugia_programada' || (a.room_bed && a.room_bed.includes('Quirófano 1')))
    },
    { 
      name: 'Quirófano 2 - Cirugía Menor y Ambulatoria', 
      spec: 'Mesa quirúrgica, lámpara satélite LED, instrumental de corte y sutura',
      norm: 'NOM-026-SSA3-2012 / COFEPRIS',
      assignedAdmission: null
    }
  ];

  // Asignar camas
  const mappedBeds = hospitalBeds.map(bed => {
    const admission = activeAdmissions.find(a => a.room_bed && a.room_bed.toLowerCase().includes(bed.number.toLowerCase()));
    return {
      ...bed,
      admission
    };
  });

  const occupiedBedsCount = mappedBeds.filter(b => b.admission).length;
  const availableBedsCount = mappedBeds.length - occupiedBedsCount;
  const activeSurgeriesCount = operatingRooms.filter(q => q.assignedAdmission).length;

  return (
    <div>
      {/* Tarjetas KPI de Censo */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <span className="kpi-label">Camas Ocupadas</span>
            <span className="kpi-value">{occupiedBedsCount}</span>
            <span className="kpi-subtext">Pacientes hospitalizados hoy</span>
          </div>
          <div className="kpi-icon-box amber">
            <BedDouble size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <span className="kpi-label">Camas Disponibles</span>
            <span className="kpi-value">{availableBedsCount}</span>
            <span className="kpi-subtext">Listas para admisión inmediata</span>
          </div>
          <div className="kpi-icon-box emerald">
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <span className="kpi-label">Quirófanos en Uso</span>
            <span className="kpi-value">{activeSurgeriesCount} / {operatingRooms.length}</span>
            <span className="kpi-subtext">Cirugías programadas activas</span>
          </div>
          <div className="kpi-icon-box teal">
            <Activity size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <span className="kpi-label">Cumplimiento Quirúrgico</span>
            <span className="kpi-value">100%</span>
            <span className="kpi-subtext">Norma NOM-026-SSA3-2012</span>
          </div>
          <div className="kpi-icon-box blue">
            <ShieldCheck size={22} />
          </div>
        </div>
      </div>

      {/* SECCIÓN: UNIDAD QUIRÚRGICA */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <Activity size={18} color="var(--indigo-surgery)" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Unidad Quirúrgica (Quirófanos COFEPRIS)
          </h3>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
          {operatingRooms.map(room => (
            <div 
              key={room.name}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderLeft: `4px solid ${room.assignedAdmission ? 'var(--indigo-surgery)' : 'var(--emerald-paid)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h4 style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>{room.name}</h4>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{room.norm}</span>
                </div>
                <span 
                  style={{
                    padding: '3px 8px',
                    borderRadius: 'var(--radius-xs)',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    background: room.assignedAdmission ? 'rgba(79, 70, 229, 0.15)' : 'rgba(5, 150, 105, 0.15)',
                    color: room.assignedAdmission ? '#818cf8' : '#34d399',
                    border: `1px solid ${room.assignedAdmission ? 'rgba(79, 70, 229, 0.3)' : 'rgba(5, 150, 105, 0.3)'}`
                  }}
                >
                  {room.assignedAdmission ? 'EN OPERACIÓN' : 'DISPONIBLE'}
                </span>
              </div>

              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {room.spec}
              </p>

              {room.assignedAdmission ? (
                <div style={{ 
                  background: 'var(--bg-surface)', 
                  border: '1px solid var(--border-subtle)', 
                  borderRadius: 'var(--radius-sm)', 
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                      {room.assignedAdmission.patient?.full_name}
                    </span>
                    <button 
                      className="btn-action-icon"
                      onClick={() => onSelectPatient(room.assignedAdmission.patient)}
                      title="Ver expediente"
                    >
                      <FileText size={14} />
                    </button>
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--indigo-surgery)', fontWeight: 600 }}>
                    {room.assignedAdmission.reason}
                  </span>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Cirujano: {room.assignedAdmission.doctor_name} • Hora: {room.assignedAdmission.appointment_time?.slice(0, 5)} hrs
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '8px 0' }}>
                  Listo para esterilización o cirugía de urgencia / programada 24/7.
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* SECCIÓN: CENSO DE CAMAS DE HOSPITALIZACIÓN */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <BedDouble size={18} color="var(--amber-hospital)" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Censo de Habitaciones y Camas de Hospitalización (Pisos 1 y 2)
          </h3>
        </div>

        <div className="census-grid">
          {mappedBeds.map(bed => {
            const isOccupied = Boolean(bed.admission);
            return (
              <div 
                key={bed.number}
                className={`bed-card ${isOccupied ? 'occupied' : 'available'}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {bed.number}
                    </h4>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{bed.floor}</span>
                  </div>
                  <span 
                    style={{
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-xs)',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: isOccupied ? 'rgba(217, 119, 6, 0.15)' : 'rgba(5, 150, 105, 0.15)',
                      color: isOccupied ? '#fbbf24' : '#34d399',
                      border: `1px solid ${isOccupied ? 'rgba(217, 119, 6, 0.3)' : 'rgba(5, 150, 105, 0.3)'}`
                    }}
                  >
                    {isOccupied ? 'OCUPADA' : 'DISPONIBLE'}
                  </span>
                </div>

                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  Tipo: <strong style={{ color: 'var(--text-primary)' }}>{bed.type}</strong>
                </div>

                {isOccupied ? (
                  <div style={{ 
                    background: 'var(--bg-surface)', 
                    border: '1px solid var(--border-subtle)', 
                    borderRadius: 'var(--radius-sm)', 
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                        {bed.admission.patient?.full_name}
                      </span>
                      <button 
                        className="btn-action-icon"
                        onClick={() => onSelectPatient(bed.admission.patient)}
                        title="Ver expediente"
                        style={{ width: '24px', height: '24px' }}
                      >
                        <FileText size={12} />
                      </button>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: '#fbbf24' }}>
                      {bed.admission.reason}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      Médico: {bed.admission.doctor_name}
                    </span>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Cama limpia y equipada con monitoreo de enfermería 24 hrs.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
