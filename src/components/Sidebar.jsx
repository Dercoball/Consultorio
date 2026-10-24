import React from 'react';
import { 
  Building2, 
  Users, 
  DollarSign, 
  BedDouble, 
  BarChart3, 
  ChevronLeft, 
  ChevronRight, 
  Stethoscope, 
  Sun, 
  Moon, 
  PhoneCall,
  ShieldCheck
} from 'lucide-react';

export default function Sidebar({ 
  activeTab, 
  onSelectTab, 
  collapsed, 
  onToggleCollapse, 
  theme, 
  onToggleTheme,
  patientCount,
  admissionCount
}) {
  const navItems = [
    { id: 'appointments', label: 'Recepción & Admisiones', icon: <Building2 size={18} />, badge: admissionCount },
    { id: 'patients', label: 'Expedientes de Pacientes', icon: <Users size={18} />, badge: patientCount },
    { id: 'beds', label: 'Camas y Quirófanos', icon: <BedDouble size={18} />, badge: 'NOM-026' },
    { id: 'prices', label: 'Tarifario & Servicios', icon: <DollarSign size={18} /> },
    { id: 'stats', label: 'Caja & Control Clínico', icon: <BarChart3 size={18} /> },
  ];

  return (
    <aside className={`hospital-sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Navegación principal">
      {/* Cabecera del Hospital */}
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <Stethoscope size={22} strokeWidth={2.4} />
          </div>
          {!collapsed && (
            <div className="sidebar-brand-text">
              <span className="sidebar-brand-name">Médica El Rosario</span>
              <span className="sidebar-brand-sub">Clínica SA de CV • CDMX</span>
            </div>
          )}
        </div>
        <button 
          className="btn-icon" 
          onClick={onToggleCollapse}
          title={collapsed ? "Expandir menú" : "Colapsar menú"}
          style={{ width: '28px', height: '28px' }}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Navegación por Módulos */}
      <nav className="sidebar-nav">
        {navItems.map(item => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
              title={collapsed ? item.label : undefined}
            >
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {item.icon}
              </span>
              {!collapsed && (
                <>
                  <span>{item.label}</span>
                  {item.badge && <span className="sidebar-badge">{item.badge}</span>}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer del Sidebar */}
      <div className="sidebar-footer">
        {!collapsed && (
          <div style={{ 
            padding: '8px 10px', 
            borderRadius: 'var(--radius-sm)', 
            background: 'rgba(13, 148, 136, 0.08)', 
            border: '1px solid rgba(13, 148, 136, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            fontSize: '0.72rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--teal-primary)', fontWeight: 700 }}>
              <PhoneCall size={12} />
              <span>Conmutador 24/7</span>
            </div>
            <span style={{ color: 'var(--text-secondary)' }}>(55) 1209-5963 / 5692-7265</span>
          </div>
        )}

        {/* Switch de Tema */}
        <div style={{ display: 'flex', justifyContent: collapsed ? 'center' : 'space-between', alignItems: 'center' }}>
          {!collapsed && (
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Tema Visual
            </span>
          )}
          <button 
            className={`theme-toggle-switch ${theme}`} 
            onClick={onToggleTheme} 
            role="switch"
            aria-checked={theme === 'dark'}
            title={`Cambiar a modo ${theme === 'dark' ? 'claro' : 'oscuro'}`}
          >
            <div className="theme-toggle-track" style={{ width: collapsed ? '60px' : '120px' }}>
              <span className={`theme-toggle-option ${theme === 'light' ? 'active' : ''}`}>
                <Sun size={12} color={theme === 'light' ? '#d97706' : 'var(--text-muted)'} />
                {!collapsed && <span>Claro</span>}
              </span>
              <span className={`theme-toggle-option ${theme === 'dark' ? 'active' : ''}`}>
                <Moon size={12} color={theme === 'dark' ? '#818cf8' : 'var(--text-muted)'} />
                {!collapsed && <span>Oscuro</span>}
              </span>
              <div className={`theme-toggle-thumb ${theme}`} />
            </div>
          </button>
        </div>

        {!collapsed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            <ShieldCheck size={12} color="#059669" />
            <span>Permisos COFEPRIS Vigentes</span>
          </div>
        )}
      </div>
    </aside>
  );
}
