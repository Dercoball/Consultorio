import React from 'react';
import { FileText } from 'lucide-react';

export default function BedsView({ appointments, onSelectPatient }) {
  // Mapear ingresos activos con cama o quirófano asignado
  const activeAdmissions = appointments.filter(a => a.status !== 'cancelada');

  // Censo de camas (number se usa para empatar con room_bed de la admisión)
  const hospitalBeds = [
    { number: 'Habitación 101', label: '101', type: 'Estándar', level: 1 },
    { number: 'Habitación 102', label: '102', type: 'Estándar', level: 1 },
    { number: 'Habitación 103', label: '103', type: 'Estándar', level: 1 },
    { number: 'Quirófano 1 / Cama 104', label: '104', type: 'Recuperación', level: 1 },
    { number: 'Habitación 105', label: '105', type: 'Estándar', level: 1 },
    { number: 'Suite 201', label: '201', type: 'Suite privada', level: 2 },
    { number: 'Habitación 202', label: '202', type: 'Estándar', level: 2 },
    { number: 'Habitación 203', label: '203', type: 'Estándar', level: 2 },
    { number: 'Habitación 204', label: '204', type: 'Estándar', level: 2 },
    { number: 'Habitación 205', label: '205', type: 'Especializada', level: 2 },
  ];

  const floors = [
    { level: 2, name: 'Piso 2', note: 'Hospitalización y suites' },
    { level: 1, name: 'Piso 1', note: 'Hospitalización y recuperación' },
  ];

  const operatingRooms = [
    {
      name: 'Quirófano 1',
      use: 'Cirugía mayor',
      spec: 'Mesa multiposición, máquina de anestesia, carro de paro, electrocauterio',
      assignedAdmission: activeAdmissions.find(a => a.admission_type === 'cirugia_programada' || (a.room_bed && a.room_bed.includes('Quirófano 1')))
    },
    {
      name: 'Quirófano 2',
      use: 'Cirugía menor y ambulatoria',
      spec: 'Mesa quirúrgica, lámpara LED, instrumental de corte y sutura',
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
      <div className="page-head">
        <div>
          <h1 className="page-title">Camas y quirófanos</h1>
          <p className="page-summary">
            <strong>{occupiedBedsCount} de {mappedBeds.length}</strong> camas ocupadas, {availableBedsCount} libres.{' '}
            <strong>{activeSurgeriesCount} de {operatingRooms.length}</strong> quirófanos en uso.
          </p>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Quirófanos</h2>
        </div>
        <div className="or-grid">
          {operatingRooms.map(room => {
            const adm = room.assignedAdmission;
            return (
              <div key={room.name} className={`or-room ${adm ? 'in-use' : ''}`}>
                <div className="or-head">
                  <span className="or-name">{room.name} <span className="muted">{room.use}</span></span>
                  <span className={`or-state ${adm ? 'in-use' : 'free'}`}>{adm ? 'En uso' : 'Libre'}</span>
                </div>
                <span className="or-spec">{room.spec}</span>
                {adm && (
                  <div className="or-case">
                    <div>
                      <span className="cell-main">{adm.patient?.full_name}</span>
                      <span className="cell-sub">{adm.reason}</span>
                      <span className="cell-sub">
                        {adm.doctor_name}, <span className="num">{adm.appointment_time?.slice(0, 5)}</span> h
                      </span>
                    </div>
                    {adm.patient && (
                      <button
                        className="btn-icon"
                        onClick={() => onSelectPatient(adm.patient)}
                        title="Abrir expediente"
                        aria-label="Abrir expediente"
                      >
                        <FileText size={15} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Censo de camas</h2>
          <span className="section-note">Clic en una cama ocupada para abrir el expediente</span>
        </div>
        <div className="ward">
          {floors.map(floor => (
            <div key={floor.level} className="ward-floor">
              <div className="ward-floor-label">
                {floor.name}
                <small>{floor.note}</small>
              </div>
              <div className="ward-rooms">
                {mappedBeds.filter(b => b.level === floor.level).map(bed => {
                  const adm = bed.admission;
                  const head = (
                    <div className="room-head">
                      <span className="room-no">{bed.label}</span>
                      <span className="room-type">{bed.type}</span>
                    </div>
                  );

                  if (!adm) {
                    return (
                      <div key={bed.number} className="room free">
                        {head}
                        <span className="room-free-label">Libre</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={bed.number}
                      className="room"
                      onClick={() => adm.patient && onSelectPatient(adm.patient)}
                      title={`Abrir expediente de ${adm.patient?.full_name || 'paciente'}`}
                    >
                      {head}
                      <span className="room-patient">{adm.patient?.full_name}</span>
                      <span className="room-detail">{adm.reason}</span>
                      <span className="room-detail">{adm.doctor_name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
