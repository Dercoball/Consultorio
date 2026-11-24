import React, { useState } from 'react';
import { Lock, UserRound, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { getClient } from '../lib/supabase';
import { emailDeUsuario, usuarioDeSesion, DEMO_USERS, LOGIN_SIN_CONTRASENA, CONTRASENA_DEMO } from '../lib/sesion';
import logo from '../assets/logo-el-rosario.png';

export default function LoginView({ onLoginSuccess, demoEnabled = true }) {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verPassword, setVerPassword] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const client = getClient();
    if (!client) {
      onLoginSuccess(DEMO_USERS.medico);
      return;
    }
    if (!usuario.trim()) {
      setError('Escribe tu usuario.');
      return;
    }
    if (!LOGIN_SIN_CONTRASENA && !password) {
      setError('Escribe tu contraseña.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: authError } = await client.auth.signInWithPassword({
        email: emailDeUsuario(usuario),
        password: LOGIN_SIN_CONTRASENA ? CONTRASENA_DEMO : password,
      });
      if (authError) {
        const credencialesMal = authError.message === 'Invalid login credentials';
        setError(credencialesMal
          ? (LOGIN_SIN_CONTRASENA ? 'Ese usuario no existe. Revisa cómo lo escribiste.' : 'Usuario o contraseña incorrectos.')
          : authError.message);
        return;
      }
      const user = await usuarioDeSesion(data.user);
      if (!user) {
        await client.auth.signOut();
        setError('Tu cuenta no tiene un rol asignado. Pide a administración que la configure.');
        return;
      }
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login">
      <main className="login-panel">
        <div className="login-brand">
          <h1 className="logo-plate">
            <img src={logo} alt="Clínica Médica El Rosario" />
          </h1>
          <p>Panel interno. Entra con tu usuario de la clínica.</p>
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          {error && (
            <div className="alert alert-danger" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="login-usuario">Usuario</label>
            <div className="input-icon">
              <UserRound size={15} />
              <input
                id="login-usuario"
                type="text"
                className="form-input"
                placeholder="nombre.apellido"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
              />
            </div>
          </div>

          {!LOGIN_SIN_CONTRASENA && <div className="form-group">
            <label className="form-label" htmlFor="login-password">Contraseña</label>
            <div className="input-icon has-action">
              <Lock size={15} />
              <input
                id="login-password"
                type={verPassword ? 'text' : 'password'}
                className="form-input"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setVerPassword((v) => !v)}
                aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={verPassword}
              >
                {verPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        {demoEnabled ? (
          <div className="login-demo">
            <span>Probar sin cuenta:</span>
            <button type="button" className="link-btn" onClick={() => onLoginSuccess(DEMO_USERS.admin)}>administración</button>
            <button type="button" className="link-btn" onClick={() => onLoginSuccess(DEMO_USERS.recepcion)}>recepción</button>
            <button type="button" className="link-btn" onClick={() => onLoginSuccess(DEMO_USERS.medico)}>médico</button>
          </div>
        ) : (
          <p className="login-demo">{LOGIN_SIN_CONTRASENA ? 'Entra con el usuario que te dio administración.' : 'Entra con el usuario y la contraseña que te dio administración.'}</p>
        )}
      </main>

      <p className="login-contact">
        ¿Problemas para entrar? Conmutador <a href="tel:+525512095963" className="num">(55) 1209-5963</a>
      </p>
    </div>
  );
}
