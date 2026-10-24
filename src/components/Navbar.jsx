import React, { useState, useEffect } from 'react';
import { 
  Stethoscope, 
  Database, 
  Sun, 
  Moon, 
  Clock, 
  UserCheck, 
  LogOut,
  Sparkles
} from 'lucide-react';

export default function Navbar({ 
  supabaseConfig, 
  onOpenConfig, 
  activeUser, 
  onSwitchUser, 
  onLogout 
}) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('elrosario_theme') || localStorage.getItem('saludnova_theme');
    if (saved) return saved;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  });
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('elrosario_theme', theme);
  }, [theme]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const formattedTime = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const formattedDate = currentTime.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <header className="navbar">
      <div className="navbar-inner">
        {/* Marca y Logo */}
        <div className="brand">
          <div className="brand-icon-box">
            <Stethoscope size={24} strokeWidth={2.2} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="brand-title">Clínica El Rosario</span>
              <span className="brand-badge">Médica</span>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Clínica Médica El Rosario • Gestión Interna
            </div>
          </div>
        </div>

        {/* Reloj y Fecha del Consultorio */}
        <div style={{ display: 'none', md: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          <Clock size={16} color="var(--teal-400)" />
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formattedTime}</span>
          <span style={{ color: 'var(--text-muted)' }}>•</span>
          <span style={{ textTransform: 'capitalize' }}>{formattedDate}</span>
        </div>

        {/* Acciones y Conectividad */}
        <div className="nav-actions">
          {/* Píldora de Estado Supabase */}
          <button 
            className={`connection-pill ${supabaseConfig.isConfigured ? 'connected' : ''}`}
            onClick={onOpenConfig}
            title="Haz clic para configurar tu conexión a Supabase"
          >
            <span className={`dot-indicator ${supabaseConfig.isConfigured ? 'live' : ''}`}></span>
            <Database size={14} />
            <span>{supabaseConfig.isConfigured ? 'Supabase Conectado' : 'Modo Demo (Conectar)'}</span>
          </button>

          {/* Interruptor Deslizable de Tema Claro/Oscuro */}
          <button 
            className={`theme-toggle-switch ${theme}`} 
            onClick={toggleTheme} 
            role="switch"
            aria-checked={theme === 'dark'}
            title={`Actualmente en ${theme === 'dark' ? 'Modo Oscuro' : 'Modo Claro'}. Haz clic para cambiar.`}
          >
            <div className="theme-toggle-track">
              <span className={`theme-toggle-option ${theme === 'light' ? 'active' : ''}`}>
                <Sun size={13} color={theme === 'light' ? '#d97706' : 'var(--text-muted)'} />
                <span className="theme-toggle-label">Claro</span>
              </span>
              <span className={`theme-toggle-option ${theme === 'dark' ? 'active' : ''}`}>
                <Moon size={13} color={theme === 'dark' ? '#818cf8' : 'var(--text-muted)'} />
                <span className="theme-toggle-label">Oscuro</span>
              </span>
              <div className={`theme-toggle-thumb ${theme}`} />
            </div>
          </button>

          {/* Perfil del Usuario Activo */}
          {activeUser && (
            <div className="user-badge">
              <div className="user-avatar">
                {activeUser.name.charAt(0)}
              </div>
              <div className="user-info">
                <span className="user-name">{activeUser.name}</span>
                <span className="user-role">{activeUser.role}</span>
              </div>
              <button 
                className="btn-icon" 
                style={{ width: '28px', height: '28px', border: 'none', background: 'transparent' }}
                onClick={onSwitchUser}
                title="Cambiar entre Médico y Recepción"
              >
                <UserCheck size={16} />
              </button>
              <button 
                className="btn-icon" 
                style={{ width: '28px', height: '28px', border: 'none', background: 'transparent' }}
                onClick={onLogout}
                title="Cerrar sesión"
              >
                <LogOut size={16} color="#f87171" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
