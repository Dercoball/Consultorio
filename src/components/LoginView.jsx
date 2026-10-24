import React, { useState } from 'react';
import { 
  Stethoscope, 
  Lock, 
  Mail, 
  ArrowRight, 
  UserCheck, 
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { getClient } from '../lib/supabase';

export default function LoginView({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleQuickLogin = (role) => {
    if (role === 'medico') {
      onLoginSuccess({
        id: 'user-medico-1',
        name: 'Dr. Alejandro Morales',
        email: 'dr.morales@clinicaelrosario.com',
        role: 'Médico Titular',
        specialty: 'Medicina General'
      });
    } else {
      onLoginSuccess({
        id: 'user-recepcion-1',
        name: 'Valeria Cordero',
        email: 'recepcion@clinicaelrosario.com',
        role: 'Recepción y Citas',
        specialty: 'Administración'
      });
    }
  };

  const handleSupabaseLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const client = getClient();
    if (client) {
      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password: password.trim()
        });
        if (error) {
          setError(error.message);
          setLoading(false);
          return;
        }
        if (data.user) {
          onLoginSuccess({
            id: data.user.id,
            name: data.user.user_metadata?.full_name || email.split('@')[0],
            email: data.user.email,
            role: 'Personal Autorizado',
            specialty: 'Clínica Médica El Rosario'
          });
        }
      } catch (err) {
        setError(err.message || 'Error al iniciar sesión.');
      }
    } else {
      // Si no hay Supabase configurado, ingresa como médico por defecto
      handleQuickLogin('medico');
    }
    setLoading(false);
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center', 
      padding: '24px',
      position: 'relative'
    }}>
      <div style={{ 
        width: '100%', 
        maxWidth: '460px', 
        background: 'var(--bg-surface)', 
        border: '1px solid var(--border-subtle)', 
        borderRadius: 'var(--radius-lg)', 
        padding: '36px 32px',
        boxShadow: 'var(--shadow-lg), var(--shadow-glow)',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px'
      }}>
        {/* Encabezado del Consultorio */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <div className="brand-icon-box" style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-md)' }}>
            <Stethoscope size={30} strokeWidth={2.4} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              Clínica Médica El Rosario
            </h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Acceso Exclusivo al Sistema Interno
            </p>
          </div>
        </div>

        {/* Acceso Rápido Demo (1-Click) */}
        <div style={{ 
          background: 'var(--bg-card)', 
          border: '1px dashed var(--border-subtle)', 
          borderRadius: 'var(--radius-sm)', 
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--teal-400)', fontWeight: 700 }}>
            <Sparkles size={14} />
            <span>Acceso Rápido para Pruebas (Demo)</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button 
              type="button" 
              className="btn-secondary" 
              style={{ fontSize: '0.78rem', padding: '10px 8px', justifyContent: 'center', textAlign: 'center' }}
              onClick={() => handleQuickLogin('medico')}
            >
              Dr. Morales (Médico)
            </button>
            <button 
              type="button" 
              className="btn-secondary" 
              style={{ fontSize: '0.78rem', padding: '10px 8px', justifyContent: 'center', textAlign: 'center' }}
              onClick={() => handleQuickLogin('recepcion')}
            >
              Recepción / Asistente
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ height: '1px', background: 'var(--border-subtle)', flex: 1 }}></div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>O con credenciales</span>
          <div style={{ height: '1px', background: 'var(--border-subtle)', flex: 1 }}></div>
        </div>

        {/* Formulario Estándar */}
        <form onSubmit={handleSupabaseLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {error && (
            <div style={{ 
              background: 'rgba(239, 68, 68, 0.15)', 
              border: '1px solid rgba(239, 68, 68, 0.3)', 
              color: '#f87171', 
              padding: '10px 14px', 
              borderRadius: 'var(--radius-sm)', 
              fontSize: '0.82rem' 
            }}>
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Correo Institucional</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="email" 
                className="form-input" 
                style={{ paddingLeft: '38px', width: '100%' }}
                placeholder="medico@consultorio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Contraseña</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="password" 
                className="form-input" 
                style={{ paddingLeft: '38px', width: '100%' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ width: '100%', justifyContent: 'center', height: '44px', marginTop: '6px' }}
            disabled={loading}
          >
            <ShieldCheck size={18} />
            {loading ? 'Verificando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
          Uso protegido bajo políticas de confidencialidad médica y Supabase Row Level Security.
        </div>
      </div>
    </div>
  );
}
