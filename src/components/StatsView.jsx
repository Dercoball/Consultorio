import React from 'react';
import { 
  TrendingUp, 
  CheckCircle2, 
  Calendar, 
  Users, 
  Clock, 
  Award, 
  ShieldCheck,
  Activity
} from 'lucide-react';

export default function StatsView({ appointments, patients }) {
  const totalApps = appointments.length;
  const attendedApps = appointments.filter(a => a.status === 'atendida').length;
  const confirmedApps = appointments.filter(a => a.status === 'confirmada').length;
  const canceledApps = appointments.filter(a => a.status === 'cancelada').length;

  const attendanceRate = totalApps > 0 ? Math.round((attendedApps / totalApps) * 100) : 0;

  // Doctores y conteo
  const doctorsMap = {};
  appointments.forEach(a => {
    const doc = a.doctor_name || 'Sin asignar';
    doctorsMap[doc] = (doctorsMap[doc] || 0) + 1;
  });

  return (
    <div>
      <div className="stats-grid" style={{ marginBottom: '28px' }}>
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Tasa de Asistencia</span>
            <span className="stat-value">{attendanceRate}%</span>
            <span className="stat-subtext">Consultas efectivas atendidas</span>
          </div>
          <div className="stat-icon emerald">
            <TrendingUp size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Expedientes</span>
            <span className="stat-value">{patients.length}</span>
            <span className="stat-subtext">Base de datos de pacientes</span>
          </div>
          <div className="stat-icon teal">
            <Users size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Citas del Ciclo</span>
            <span className="stat-value">{totalApps}</span>
            <span className="stat-subtext">Registros en agenda activa</span>
          </div>
          <div className="stat-icon indigo">
            <Calendar size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Canceladas / Ausentes</span>
            <span className="stat-value">{canceledApps}</span>
            <span className="stat-subtext">Citas no concretadas</span>
          </div>
          <div className="stat-icon amber">
            <Clock size={22} />
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
        {/* Distribución por Médico */}
        <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--teal-400)', fontWeight: 700, marginBottom: '16px' }}>
            <Award size={18} />
            <span>Consultas por Especialista</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {Object.entries(doctorsMap).map(([doctor, count]) => (
              <div key={doctor} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>{doctor}</span>
                <span className="brand-badge" style={{ fontSize: '0.75rem' }}>{count} citas</span>
              </div>
            ))}
          </div>
        </div>

        {/* Buenas Prácticas y Seguridad Clínica */}
        <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--teal-400)', fontWeight: 700, marginBottom: '16px' }}>
            <ShieldCheck size={18} />
            <span>Seguridad y Privacidad del Consultorio</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <CheckCircle2 size={16} color="#34d399" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span><strong>Row Level Security (RLS) activo:</strong> Solo el personal autenticado del consultorio puede consultar expedientes y notas médicas.</span>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <CheckCircle2 size={16} color="#34d399" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span><strong>Respaldo en PostgreSQL:</strong> Toda la información sensible y el historial de visitas se sincroniza en tu infraestructura de Supabase.</span>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <CheckCircle2 size={16} color="#34d399" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span><strong>Alertas de Alergia Críticas:</strong> El sistema advierte automáticamente a recepción y médicos sobre pacientes con intolerancias a fármacos.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
