import React, { useState } from 'react';
import { Lock, Mail, AlertCircle } from 'lucide-react';
import { getClient } from '../lib/supabase';
import logo from '../assets/logo-el-rosario.png';

export default function LoginView({ onLoginSuccess, demoEnabled = true }) {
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
    <div className="login">
      <main className="login-panel">
        <div className="login-brand">
          <h1 className="logo-plate">
            <img src={logo} alt="Clínica Médica El Rosario" />
          </h1>
          <p>Panel interno. Entra con tu correo de la clínica.</p>
        </div>

        <form className="login-form" onSubmit={handleSupabaseLogin}>
          {error && (
            <div className="alert alert-danger" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Correo</label>
            <div className="input-icon">
              <Mail size={15} />
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="nombre@clinicaelrosario.com"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Contraseña</label>
            <div className="input-icon">
              <Lock size={15} />
              <input
                id="login-password"
                type="password"
                className="form-input"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        {demoEnabled ? (
        <div className="login-demo">
          <span>Probar sin cuenta:</span>
          <button type="button" className="link-btn" onClick={() => handleQuickLogin('medico')}>
            entrar como médico
          </button>
          <button type="button" className="link-btn" onClick={() => handleQuickLogin('recepcion')}>
            entrar como recepción
          </button>
        </div>
        ) : (
          <p className="login-demo">Entra con el correo y la contraseña que te dio administración.</p>
        )}
      </main>

      <p className="login-contact">
        ¿Problemas para entrar? Conmutador <strong className="num">(55) 1209-5963</strong>
      </p>
    </div>
  );
}
