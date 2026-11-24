import React, { useRef } from 'react';
import { Sun, Moon, Database, UserCheck, LogOut, ChevronDown, UserRound } from 'lucide-react';
import logo from '../assets/logo-el-rosario.png';

export default function Navbar({
  activeTab,
  onSelectTab,
  theme = 'light',
  onToggleTheme,
  supabaseConfig,
  onOpenConfig,
  activeUser,
  onSwitchUser,
  onLogout
}) {
  const menuRef = useRef(null);
  const closeMenu = () => menuRef.current?.removeAttribute('open');

  const navTabs = [
    { id: 'captura', label: 'Captura', key: '1' },
    { id: 'nomina', label: 'Nómina', key: '2' },
  ];

  const isLive = Boolean(supabaseConfig?.isConfigured);
  const isMedico = activeUser?.role?.includes('Médico');

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <span className="logo-plate">
          <img src={logo} alt="Clínica Médica El Rosario" />
        </span>

        <nav className="tabs" aria-label="Módulos">
          {navTabs.map(tab => (
            <button
              key={tab.id}
              className={`tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={(e) => {
                onSelectTab(tab.id);
                // en celular la barra de pestañas hace scroll: mantener visible la activa
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
              }}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              aria-keyshortcuts={`Alt+${tab.key}`}
              title={`Alt+${tab.key}`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <button
            className="bar-chip"
            onClick={onOpenConfig}
            title={isLive ? 'Conectado a la base de datos' : 'Datos de prueba guardados en este navegador'}
            aria-label={isLive ? 'Base de datos en línea' : 'Modo demo'}
          >
            <span className={`conn-dot ${isLive ? 'live' : ''}`} />
            <Database size={13} />
            <span className="chip-text">{isLive ? 'En línea' : 'Demo'}</span>
          </button>

          <button
            className="theme-switch"
            onClick={onToggleTheme}
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label="Tema oscuro"
            title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          >
            <span className={theme === 'light' ? 'on' : ''}><Sun size={14} /></span>
            <span className={theme === 'dark' ? 'on' : ''}><Moon size={14} /></span>
          </button>

          {activeUser && (
            <details className="user-menu" ref={menuRef}>
              <summary aria-label={`Sesión de ${activeUser.name}`}>
                <span className="user-text">
                  <span className="user-name">{activeUser.name}</span>
                  <span className="user-role">{activeUser.role}</span>
                </span>
                <UserRound size={16} className="user-icon" />
                <ChevronDown size={14} />
              </summary>
              <div className="user-pop">
                <div className="user-pop-head">{activeUser.email}</div>
                {onSwitchUser && (
                  <button
                    className="menu-item"
                    onClick={() => { closeMenu(); onSwitchUser(); }}
                  >
                    <UserCheck size={14} />
                    {isMedico ? 'Cambiar a recepción' : 'Cambiar a médico'}
                  </button>
                )}
                <button
                  className="menu-item"
                  onClick={() => { closeMenu(); onLogout(); }}
                >
                  <LogOut size={14} />
                  Cerrar sesión
                </button>
              </div>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}
