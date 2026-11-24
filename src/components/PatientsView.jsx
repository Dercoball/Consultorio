import React, { useState } from 'react';
import { Search, Plus, AlertTriangle, FileText, Calendar } from 'lucide-react';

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

  const hasAllergies = (p) =>
    p.allergies &&
    p.allergies.toLowerCase() !== 'ninguna' &&
    p.allergies.toLowerCase() !== 'ninguna conocida';

  const totalPatients = patients.length;
  const allergyPatientsCount = patients.filter(hasAllergies).length;

  // Calcular edad aproximada
  const getAge = (birthDate) => {
    if (!birthDate) return 'N/D';
    const diff = Date.now() - new Date(birthDate).getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970) + ' años';
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Pacientes</h1>
          <p className="page-summary">
            <strong>{totalPatients}</strong> expedientes, {allergyPatientsCount} con alergias registradas
          </p>
        </div>
        <div className="page-actions">
          <div className="input-icon search">
            <Search size={14} />
            <input
              type="search"
              placeholder="Nombre, cédula, teléfono o correo"
              className="form-input sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar paciente"
            />
          </div>
          <button className="btn btn-primary" onClick={onOpenNewPatient}>
            <Plus size={15} />
            Registrar paciente
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="table-scroll">
          <table className="data-table stack">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Edad</th>
                <th>Sexo</th>
                <th>Sangre</th>
                <th>Teléfono</th>
                <th>Alergias</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty">
                    <strong>{search ? 'Ningún paciente coincide' : 'Aún no hay pacientes'}</strong>
                    {search
                      ? `No hay resultados para "${search}". Revisa la cédula o registra al paciente.`
                      : 'Registra al primer paciente para abrir su expediente.'}
                    <div>
                      <button className="btn btn-primary" onClick={onOpenNewPatient}>
                        <Plus size={15} />
                        Registrar paciente
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPatients.map(patient => (
                  <tr
                    key={patient.id}
                    className="row clickable"
                    onClick={() => onSelectPatient(patient)}
                  >
                    <td className="st-main">
                      <span className="cell-main">{patient.full_name}</span>
                      <span className="cell-sub num">{patient.document_id}</span>
                    </td>
                    <td className="nowrap num st-a" data-label="Edad">{getAge(patient.birth_date)}</td>
                    <td className="st-b" data-label="Sexo">{patient.gender || 'N/D'}</td>
                    <td className="strong num st-a" data-label="Sangre">{patient.blood_type || 'N/E'}</td>
                    <td className="nowrap num st-b" data-label="Teléfono">{patient.phone || <span className="muted">N/D</span>}</td>
                    <td data-label="Alergias">
                      {hasAllergies(patient) ? (
                        <span className="allergy">
                          <AlertTriangle size={13} />
                          {patient.allergies}
                        </span>
                      ) : (
                        <span className="muted">Ninguna</span>
                      )}
                    </td>
                    <td className="shrink right st-late" onClick={(e) => e.stopPropagation()}>
                      <div className="cell-actions">
                        <button className="btn" onClick={() => onSelectPatient(patient)}>
                          <FileText size={14} />
                          Ficha
                        </button>
                        <button
                          className="btn"
                          onClick={() => onScheduleForPatient(patient)}
                          title="Agendar cita para este paciente"
                        >
                          <Calendar size={14} />
                          Cita
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="panel-foot">
          <span>
            {filteredPatients.length === totalPatients
              ? `${totalPatients} pacientes`
              : `${filteredPatients.length} de ${totalPatients} pacientes`}
          </span>
        </div>
      </section>
    </div>
  );
}
