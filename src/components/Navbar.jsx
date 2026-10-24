import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Users, 
  BedDouble, 
  DollarSign, 
  BarChart3, 
  Stethoscope, 
  PhoneCall, 
  Sun, 
  Moon, 
  Database, 
  UserCheck, 
  LogOut,
  Clock
} from 'lucide-react';

export default function Navbar({ 
  activeTab, 
  onSelectTab, 
  admissionCount = 0, 
  patientCount = 0, 
  currentShift = 'matutino', 
  onToggleShift, 
  theme = 'light', 
  onToggleTheme, 
  supabaseConfig, 
  onOpenConfig, 
  activeUser, 
  onSwitchUser, 
  onLogout 
}) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const navTabs = [
    { id: 'appointments', label: 'Recepción & Admisiones', icon: <Building2 size={16} />, badge: admissionCount },
    { id: 'patients', label: 'Expedientes', icon: <Users size={16} />, badge: patientCount },
    { id: 'beds', label: 'Camas y Quirófanos', icon: <BedDouble size={16} />, badge: 'NOM-026' },
    { id: 'prices', label: 'Tarifario & Precios', icon: <DollarSign size={16} /> },
    { id: 'stats', label: 'Caja & Métricas', icon: <BarChart3 size={16} /> },
  ];

  return (
    <header className="unified-navbar">
      <div className="unified-navbar-inner">
        {/* IZQUIERDA: Marca institucional, COFEPRIS y Conmutador */}
        <div className="navbar-brand-section">
          <div className="navbar-logo-box">
            <Stethoscope size={22} strokeWidth={2.4} />
          </div>
          <div className="navbar-brand-details">
            <div className="navbar-brand-title">
              <span>Clínica Médica El Rosario</span>
              <span style={{ 
                fontSize: '0.64rem', 
                fontWeight: 800, 
                padding: '1px 6px', 
                borderRadius: 'var(--radius-xs)', 
                background: 'rgba(13, 148, 136, 0.14)', 
                color: 'var(--teal-primary)',
                border: '1px solid rgba(13, 148, 136, 0.3)',
                letterSpacing: '0.04em'
              }}>
                COFEPRIS
              </span>
            </div>
            <div className="navbar-brand-meta">
              <span style={{ fontWeight: 600 }}>SA de CV</span>
              <span>•</span>
              <span className="phone-tag">
                <PhoneCall size={11} /> Conmutador (55) 1209-5963
              </span>
            </div>
          </div>
        </div>

        {/* CENTRO: Pestañas de Navegación Horizontales Unificadas */}
        <nav className="navbar-tabs-container" aria-label="Módulos hospitalarios">
          {navTabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                className={`nav-tab-btn ${isActive ? 'active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="tab-badge">{tab.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* DERECHA: Turno Activo, Conexión, Switch de Tema y Perfil */}
        <div className="navbar-actions-section">
          {/* Selector / Banner de Turno Activo */}
          <button 
            className={`shift-pill-btn ${currentShift === 'vespertino' ? 'vespertino' : ''}`}
            onClick={onToggleShift}
            title="Haz clic para alternar entre Turno Matutino y Turno Vespertino"
          >
            {currentShift === 'matutino' ? (
              <span>☀️ Turno Matutino | 08:00 - 14:00</span>
            ) : (
              <span>🌙 Turno Vespertino | 14:00 - 21:00</span>
            )}
          </button>

          {/* Switch Deslizable de Tema Claro/Oscuro */}
          <button 
            className={`theme-toggle-switch ${theme}`} 
            onClick={onToggleTheme} 
            role="switch"
            aria-checked={theme === 'dark'}
            title={`Actualmente en ${theme === 'dark' ? 'Modo Oscuro' : 'Modo Claro'}. Haz clic para cambiar.`}
          >
            <div className="theme-toggle-track">
              <span className={`theme-toggle-option ${theme === 'light' ? 'active' : ''}`}>
                <Sun size={12} color={theme === 'light' ? '#d97706' : 'var(--text-muted)'} />
                <span>Claro</span>
              </span>
              <span className={`theme-toggle-option ${theme === 'dark' ? 'active' : ''}`}>
                <Moon size={12} color={theme === 'dark' ? '#818cf8' : 'var(--text-muted)'} />
                <span>Oscuro</span>
              </span>
              <div className={`theme-toggle-thumb ${theme}`} />
            </div>
          </button>

          {/* Estado de Supabase */}
          <button 
            className="btn-secondary"
            onClick={onOpenConfig}
            style={{ padding: '5px 10px', fontSize: '0.74rem', height: '30px', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Conexión de base de datos Supabase"
          >
            <span style={{ 
              width: '7px', 
              height: '7px', 
              borderRadius: '50%', 
              background: supabaseConfig?.isConfigured ? '#059669' : '#d97706',
              boxShadow: supabaseConfig?.isConfigured ? '0 0 6px #059669' : 'none'
            }} />
            <Database size={12} />
            <span>{supabaseConfig?.isConfigured ? 'Supabase' : 'Demo'}</span>
          </button>

          {/* Perfil del Usuario en Turno */}
          {activeUser && (
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px', 
              background: 'var(--bg-card)', 
              padding: '3px 8px', 
              borderRadius: 'var(--radius-sm)', 
              border: '1px solid var(--border-subtle)' 
            }}>
              <div style={{ 
                width: '26px', 
                height: '26px', 
                borderRadius: 'var(--radius-xs)', 
                background: 'linear-gradient(135deg, #0d9488, #2563eb)', 
                color: 'white', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontWeight: 800, 
                fontSize: '0.74rem' 
              }}>
                {activeUser.name.charAt(0)}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                  {activeUser.name}
                </span>
                <span style={{ fontSize: '0.65rem', color: 'var(--teal-primary)', fontWeight: 600 }}>
                  {activeUser.role}
                </span>
              </div>

              <button 
                className="btn-action-icon" 
                onClick={onSwitchUser}
                title="Cambiar entre Médico y Recepción"
                style={{ width: '24px', height: '24px' }}
              >
                <UserCheck size={13} />
              </button>

              <button 
                className="btn-action-icon danger" 
                onClick={onLogout}
                title="Cerrar sesión"
                style={{ width: '24px', height: '24px' }}
              >
                <LogOut size={13} />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
