import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Clock, 
  Sun, 
  Moon, 
  UserCheck, 
  LogOut, 
  Activity,
  Calendar,
  Building
} from 'lucide-react';

export default function Navbar({ 
  supabaseConfig, 
  onOpenConfig, 
  activeUser, 
  onSwitchUser, 
  onLogout,
  currentShift = 'matutino',
  onToggleShift
}) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const formattedDate = currentTime.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <header className="hospital-header">
      {/* Lado Izquierdo: Turno Hospitalario Activo y Reloj */}
      <div className="header-left">
        {/* Banner de Turno Activo */}
        <div 
          className={`active-shift-banner ${currentShift === 'vespertino' ? 'vespertino' : ''}`}
          onClick={onToggleShift}
          style={{ cursor: 'pointer' }}
          title="Haz clic para alternar filtro rápido de turno"
        >
          {currentShift === 'matutino' ? (
            <>
              <Sun size={15} color="#d97706" />
              <span>Turno Matutino (08:00 - 14:00 hrs)</span>
            </>
          ) : (
            <>
              <Moon size={15} color="#818cf8" />
              <span>Turno Vespertino (14:00 - 21:00 hrs)</span>
            </>
          )}
        </div>

        {/* Reloj y Fecha Clínica */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
          <Clock size={15} color="var(--teal-primary)" />
          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{formattedTime}</span>
          <span>•</span>
          <span style={{ textTransform: 'capitalize' }}>{formattedDate}</span>
        </div>
      </div>

      {/* Lado Derecho: Estado Supabase y Personal en Turno */}
      <div className="header-right">
        {/* Píldora de Estado Supabase */}
        <button 
          className="btn-secondary"
          onClick={onOpenConfig}
          style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '7px' }}
          title="Configurar base de datos Supabase"
        >
          <span style={{ 
            width: '8px', 
            height: '8px', 
            borderRadius: '50%', 
            background: supabaseConfig.isConfigured ? '#059669' : '#d97706',
            boxShadow: supabaseConfig.isConfigured ? '0 0 6px #059669' : 'none'
          }} />
          <Database size={13} />
          <span>{supabaseConfig.isConfigured ? 'Supabase Conectado' : 'Modo Demo (Conectar)'}</span>
        </button>

        {/* Perfil del Personal en Turno */}
        {activeUser && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '10px', 
            background: 'var(--bg-surface)', 
            padding: '4px 10px', 
            borderRadius: 'var(--radius-sm)', 
            border: '1px solid var(--border-subtle)' 
          }}>
            <div style={{ 
              width: '28px', 
              height: '28px', 
              borderRadius: 'var(--radius-xs)', 
              background: 'linear-gradient(135deg, #0d9488, #2563eb)', 
              color: 'white', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              fontWeight: 800, 
              fontSize: '0.76rem' 
            }}>
              {activeUser.name.charAt(0)}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                {activeUser.name}
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--teal-primary)', fontWeight: 600 }}>
                {activeUser.role} • {activeUser.specialty || 'Clínica'}
              </span>
            </div>

            <button 
              className="btn-action-icon" 
              onClick={onSwitchUser}
              title="Cambiar usuario (Médico / Recepción)"
              style={{ width: '26px', height: '26px' }}
            >
              <UserCheck size={14} />
            </button>

            <button 
              className="btn-action-icon danger" 
              onClick={onLogout}
              title="Cerrar sesión"
              style={{ width: '26px', height: '26px' }}
            >
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
