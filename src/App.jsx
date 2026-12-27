import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import CaptureView from './components/CaptureView';
import PayrollView from './components/PayrollView';
import HojaDiariaView from './components/HojaDiariaView';
import SupabaseConfigModal from './components/SupabaseConfigModal';
import LoginView from './components/LoginView';
import PorEnviar from './components/PorEnviar';
import AvisoVersion from './components/AvisoVersion';
import { porEnviar } from './lib/sinSenal';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  getSupabaseConfig,
  saveSupabaseConfig,
  getClient,
  fetchDoctors,
  createDoctor,
  updateDoctor
} from './lib/supabase';
import { fetchHonorarios, saveHonorarios } from './lib/consultas';
import { tabsDe, usuarioDeSesion } from './lib/sesion';
import { recordado } from './lib/recordar';
import { recordarLote } from './lib/borrador';

/** La sesión de Supabase guardada en el teléfono (aunque haya vencido). */
const sesionGuardada = () => {
  try {
    const clave = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
    return clave ? JSON.parse(localStorage.getItem(clave)) : null;
  } catch {
    return null;
  }
};

export default function App() {
  // Tema
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('elrosario_theme') || localStorage.getItem('saludnova_theme');
    if (saved) return saved;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('elrosario_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  // Sesión. Con Supabase configurado, el usuario sale de Supabase Auth y de su perfil (rol).
  const [activeUser, setActiveUser] = useState(() => {
    if (getSupabaseConfig().isConfigured) return null;
    try {
      const saved = JSON.parse(localStorage.getItem('elrosario_user') || 'null');
      return saved?.rol ? saved : null;
    } catch { return null; }
  });

  // Pantallas: 'captura' | 'nomina' | 'hoja', según el rol
  const allowedTabs = tabsDe(activeUser);
  const [selectedTab, setSelectedTab] = useState('captura');
  const [ultimaFecha, setUltimaFecha] = useState(null); // fecha de lo último que se capturó: Nómina y Hoja abren en esa semana
  const activeTab = allowedTabs.includes(selectedTab) ? selectedTab : allowedTabs[0];
  const allowedKey = allowedTabs.join(',');

  // Alt+1 Captura, Alt+2 Nómina, Alt+3 Hoja diaria (solo las del rol)
  useEffect(() => {
    const porTecla = { 1: 'captura', 2: 'nomina', 3: 'hoja' };
    const permitidas = allowedKey.split(',');
    const onKey = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const tab = porTecla[e.key];
      if (tab && permitidas.includes(tab)) { e.preventDefault(); setSelectedTab(tab); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allowedKey]);

  // Catálogos
  const [doctors, setDoctors] = useState([]);
  const [honorarios, setHonorarios] = useState(() => recordado('honorarios')); // null = aún no cargan: no se puede guardar en $0

  // Supabase
  const [supabaseConfig, setSupabaseConfig] = useState(getSupabaseConfig());
  const [authChecked, setAuthChecked] = useState(() => !getSupabaseConfig().isConfigured);

  // Con Supabase: validar la sesión real y seguir sus cambios (expiración, cierre en otra pestaña)
  useEffect(() => {
    const client = supabaseConfig.isConfigured ? getClient() : null;
    if (!client) {
      setAuthChecked(true);
      return undefined;
    }
    let cancelled = false;
    // Con señal muy mala la revisión puede colgarse: a los 6 s se abre con el perfil de la última vez
    const espera = setTimeout(() => {
      const u = sesionGuardada()?.user;
      const perfil = u && recordado(`perfil_${u.id}`);
      if (cancelled || !perfil) return;
      setActiveUser(actual => actual || perfil);
      setAuthChecked(true);
    }, 6000);
    client.auth.getSession().then(async ({ data }) => {
      // Sin señal una sesión vencida no se puede renovar, pero sigue guardada en el teléfono:
      // se usa para abrir la app en la guardia (se renueva sola al volver la señal)
      const authUser = data?.session?.user || sesionGuardada()?.user;
      const user = await usuarioDeSesion(authUser);
      if (cancelled) return;
      // Sesión sin perfil (cuenta sin rol): cerrarla. undefined = no se pudo revisar (sin señal)
      if (data?.session && user === null) client.auth.signOut();
      setActiveUser(user || null);
      setAuthChecked(true);
    }).catch((e) => {
      console.error('No se pudo revisar la sesión:', e);
      if (!cancelled) setAuthChecked(true);
    }).finally(() => clearTimeout(espera));
    // El inicio de sesión lo maneja LoginView; aquí solo el cierre (expiración u otra pestaña)
    const { data: sub } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setActiveUser(null);
    });
    return () => {
      cancelled = true;
      clearTimeout(espera);
      sub?.subscription?.unsubscribe();
    };
  }, [supabaseConfig.isConfigured]);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Avisos
  const [toasts, setToasts] = useState([]);
  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const loadCatalogs = useCallback(async () => {
    // Cada uno por su lado: que falle uno no deja sin el otro
    const [medicos, precios] = await Promise.allSettled([fetchDoctors(), fetchHonorarios()]);
    const siCambio = (nuevo) => (previo) => (JSON.stringify(previo) === JSON.stringify(nuevo) ? previo : nuevo);
    if (medicos.status === 'fulfilled') setDoctors(siCambio(medicos.value || []));
    if (precios.status === 'fulfilled') setHonorarios(siCambio(precios.value));
    const fallo = [medicos, precios].find(x => x.status === 'rejected');
    if (fallo) {
      console.error('Error cargando catálogos:', fallo.reason);
      addToast('No se pudieron cargar los datos. Revisa la conexión.', 'error');
    }
  }, [addToast]);

  // Los catálogos se leen con la sesión iniciada (la base no los muestra sin sesión)
  const userId = activeUser?.id;
  useEffect(() => {
    if (!userId) return undefined;
    loadCatalogs();
    // La app se queda abierta días en el teléfono: al volver a ella o a la señal, precios y médicos vigentes
    const alVolver = () => { if (document.visibilityState === 'visible' && navigator.onLine !== false) loadCatalogs(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alVolver);
    };
  }, [loadCatalogs, userId]);

  const handleSaveConfig = (url, key) => {
    saveSupabaseConfig(url, key);
    const updated = getSupabaseConfig();
    setSupabaseConfig(updated);
    loadCatalogs();
    addToast(updated.isConfigured ? 'Conectado a Supabase.' : 'Modo demo activado.');
  };

  // Médicos
  const handleCreateDoctor = async (doctorData) => {
    const res = await createDoctor(doctorData);
    if (res.success) {
      addToast(`Médico agregado: ${doctorData.full_name}.`);
      setDoctors(await fetchDoctors());
    } else {
      addToast(res.error || 'No se pudo agregar al médico.', 'error');
    }
    return res;
  };

  const handleUpdateDoctor = async (doctorId, fields) => {
    const res = await updateDoctor(doctorId, fields);
    if (res.success) {
      setDoctors(prev => prev.map(d => d.id === doctorId ? { ...d, ...fields } : d));
      if ('is_active' in fields) addToast(fields.is_active ? 'Médico activado.' : 'Médico dado de baja.');
    } else {
      addToast(res.error || 'No se pudo actualizar al médico.', 'error');
    }
    return res;
  };

  // Honorarios por tipo
  const handleSaveHonorarios = async (fees) => {
    const res = await saveHonorarios(fees);
    if (res.success) {
      setHonorarios(res.data);
      addToast('Honorarios guardados.');
    } else {
      addToast(res.error || 'No se pudieron guardar los honorarios.', 'error');
    }
    return res;
  };

  // Sesión
  const handleLogout = () => {
    const n = porEnviar().length;
    if (n && !window.confirm(`Tienes ${n} ${n === 1 ? 'registro' : 'registros'} sin enviar por falta de señal. Si cierras sesión no se enviarán hasta que vuelvas a entrar. ¿Cerrar sesión?`)) return;
    if (supabaseConfig.isConfigured) getClient()?.auth.signOut();
    setActiveUser(null);
    setDoctors([]);
    setUltimaFecha(null);
    localStorage.removeItem('elrosario_user');
    recordarLote([]);
    addToast('Sesión cerrada.');
  };

  const handleLoginSuccess = (user) => {
    setActiveUser(user);
    localStorage.setItem('elrosario_user', JSON.stringify(user));
    addToast(`Bienvenido(a), ${user.name}`);
  };

  if (!authChecked) return <p className="abriendo" role="status">Abriendo…</p>;

  if (!activeUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} demoEnabled={!supabaseConfig.isConfigured} />;
  }

  return (
    <div className="app-shell">
      <Navbar
        tabs={allowedTabs}
        activeTab={activeTab}
        onSelectTab={setSelectedTab}
        theme={theme}
        onToggleTheme={toggleTheme}
        supabaseConfig={supabaseConfig}
        onOpenConfig={activeUser.rol === 'admin' ? () => setIsConfigModalOpen(true) : null}
        activeUser={activeUser}
        onLogout={handleLogout}
      />

      <main className="workspace">
        <AvisoVersion />
        <PorEnviar onNotify={addToast} />
        {activeTab === 'captura' && (
          <CaptureView
            doctors={doctors}
            honorarios={honorarios}
            medico={activeUser.rol === 'medico' ? activeUser.doctor_name : null}
            onNotify={addToast}
            onCapturado={setUltimaFecha}
          />
        )}

        {activeTab === 'nomina' && (
          <PayrollView
            fechaInicial={ultimaFecha}
            doctors={doctors}
            honorarios={honorarios}
            activeUser={activeUser}
            medico={activeUser.rol === 'medico' ? activeUser.doctor_name : null}
            onCreateDoctor={handleCreateDoctor}
            onUpdateDoctor={handleUpdateDoctor}
            onSaveHonorarios={handleSaveHonorarios}
            onNotify={addToast}
          />
        )}

        {activeTab === 'hoja' && (
          <HojaDiariaView
            fechaInicial={ultimaFecha}
            doctors={doctors}
            honorarios={honorarios}
            medico={activeUser.rol === 'medico' ? activeUser.doctor_name : null}
            onNotify={addToast}
          />
        )}
      </main>

      {isConfigModalOpen && (
        <SupabaseConfigModal
          onClose={() => setIsConfigModalOpen(false)}
          currentConfig={supabaseConfig}
          onSaveConfig={handleSaveConfig}
        />
      )}

      <div className="toast-container" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
