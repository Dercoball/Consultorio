import React, { useState } from 'react';
import { X, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';
import { testSupabaseConnection } from '../lib/supabase';

// Se monta solo cuando está abierto (App lo condiciona), así cada apertura arranca con estado limpio
export default function SupabaseConfigModal({ onClose, currentConfig, onSaveConfig }) {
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
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sb-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="sb-modal-title">Base de datos</h2>
            <p className="modal-sub">Conecta el panel al proyecto de Supabase de la clínica</p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {currentConfig.isConfigured ? (
            <div className="alert alert-success">
              <CheckCircle2 size={16} />
              <div>
                <strong>Conectado</strong>
                Los cambios se guardan en Supabase.
              </div>
            </div>
          ) : (
            <div className="alert alert-warn">
              <AlertTriangle size={16} />
              <div>
                <strong>Modo demo</strong>
                Los datos son de prueba y solo existen en este navegador.
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="sb-url">URL del proyecto</label>
            <input
              id="sb-url"
              type="text"
              className="form-input num"
              placeholder="https://xyzprojectid.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <span className="form-hint">Supabase, Project Settings, API, Project URL</span>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sb-key">Clave pública (anon)</label>
            <input
              id="sb-key"
              type="password"
              className="form-input num"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <span className="form-hint">Supabase, Project Settings, API, Project API keys, anon public</span>
          </div>

          {testResult && (
            <div className={`alert ${testResult.success ? 'alert-success' : 'alert-danger'}`} role="status">
              {testResult.success ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              <span>{testResult.message}</span>
            </div>
          )}

          <p className="form-hint">
            Para crear las tablas, ejecuta <code>supabase_schema.sql</code> (en la raíz del proyecto) en el editor SQL de Supabase.
          </p>
        </div>

        <div className="modal-footer">
          <button className="btn btn-push" onClick={handleResetDemo}>
            <RotateCcw size={15} />
            Volver a modo demo
          </button>

          <button
            className="btn"
            onClick={handleTest}
            disabled={isTesting || !url || !key}
          >
            {isTesting ? 'Probando…' : 'Probar conexión'}
          </button>

          <button className="btn btn-primary" onClick={handleSave}>
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
