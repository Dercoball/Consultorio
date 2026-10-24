import React, { useState } from 'react';
import { 
  X, 
  Database, 
  CheckCircle2, 
  AlertTriangle, 
  ExternalLink, 
  FileCode, 
  Save, 
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { testSupabaseConnection } from '../lib/supabase';

export default function SupabaseConfigModal({ isOpen, onClose, currentConfig, onSaveConfig }) {
  if (!isOpen) return null;

  const [url, setUrl] = useState(currentConfig.url || '');
  const [key, setKey] = useState(currentConfig.key || '');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    // Guardamos temporalmente para probar
    onSaveConfig(url, key);
    const result = await testSupabaseConnection();
    setTestResult(result);
    setIsTesting(false);
  };

  const handleSave = () => {
    onSaveConfig(url, key);
    onClose();
  };

  const handleResetDemo = () => {
    setUrl('');
    setKey('');
    onSaveConfig('', '');
    setTestResult({ success: true, message: 'Modo demostración restaurado correctamente.' });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="brand-icon-box" style={{ width: '36px', height: '36px' }}>
              <Database size={20} />
            </div>
            <div>
              <h3 className="modal-title">Conexión con Supabase</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Vincula tu base de datos PostgreSQL de Supabase directamente
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Alerta de estado actual */}
          <div style={{ 
            padding: '12px 16px', 
            borderRadius: 'var(--radius-sm)', 
            background: currentConfig.isConfigured ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            border: `1px solid ${currentConfig.isConfigured ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            {currentConfig.isConfigured ? (
              <>
                <CheckCircle2 size={20} color="#34d399" />
                <div style={{ fontSize: '0.84rem' }}>
                  <strong style={{ color: '#34d399' }}>Conexión Activa con Supabase</strong>
                  <div style={{ color: 'var(--text-secondary)' }}>Los datos se están sincronizando en vivo con tu proyecto.</div>
                </div>
              </>
            ) : (
              <>
                <AlertTriangle size={20} color="#fbbf24" />
                <div style={{ fontSize: '0.84rem' }}>
                  <strong style={{ color: '#fbbf24' }}>Actualmente en Modo Demo Local</strong>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    Puedes ingresar tus credenciales de Supabase abajo para conectar tus tablas reales.
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Formulario de credenciales */}
          <div className="form-group">
            <label className="form-label">Project URL (Supabase URL)</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="https://xyzprojectid.supabase.co" 
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Se encuentra en: Supabase Dashboard &gt; Project Settings &gt; API &gt; Project URL
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">Anon / Public API Key</label>
            <input 
              type="password" 
              className="form-input" 
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." 
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Se encuentra en: Supabase Dashboard &gt; Project Settings &gt; API &gt; Project API Keys (anon / public)
            </span>
          </div>

          {/* Resultado de prueba */}
          {testResult && (
            <div style={{ 
              padding: '10px 14px', 
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.82rem',
              fontWeight: 500,
              background: testResult.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: testResult.success ? '#34d399' : '#f87171',
              border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
            }}>
              {testResult.message}
            </div>
          )}

          {/* Guía rápida de esquema SQL */}
          <div style={{ 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border-subtle)', 
            borderRadius: 'var(--radius-sm)', 
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--teal-400)', fontWeight: 600, fontSize: '0.85rem' }}>
              <FileCode size={16} />
              <span>Esquema SQL incluido en tu proyecto</span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              El archivo <code>supabase_schema.sql</code> en la raíz del proyecto contiene la estructura completa de tablas (<code>patients</code>, <code>appointments</code>), políticas de seguridad RLS y datos demo para ejecutar en tu consola de Supabase.
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={handleResetDemo} style={{ marginRight: 'auto' }}>
            <RotateCcw size={16} />
            Usar Modo Demo
          </button>
          
          <button 
            className="btn-secondary" 
            onClick={handleTest} 
            disabled={isTesting || !url || !key}
          >
            {isTesting ? 'Comprobando...' : 'Probar Conexión'}
          </button>

          <button className="btn-primary" onClick={handleSave}>
            <Save size={16} />
            Guardar Configuración
          </button>
        </div>
      </div>
    </div>
  );
}
