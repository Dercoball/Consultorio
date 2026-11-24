import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import CaptureView from './components/CaptureView';
import PayrollView from './components/PayrollView';
import HojaDiariaView from './components/HojaDiariaView';
import SupabaseConfigModal from './components/SupabaseConfigModal';
import LoginView from './components/LoginView';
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

  // Sesión. Con Supabase configurado, el usuario sale de Supabase Auth (no hay usuario por defecto).
  const [activeUser, setActiveUser] = useState(() => {
    if (getSupabaseConfig().isConfigured) return null;
    const saved = localStorage.getItem('elrosario_user') || localStorage.getItem('saludnova_user');
    return saved ? JSON.parse(saved) : {
      id: 'user-recepcion-1',
      name: 'Valeria Cordero',
      email: 'recepcion@medicaelrosario.com',
      role: 'Recepción y Admisión',
      specialty: 'Administración'
    };
  });

  // Pantallas: 'captura' | 'nomina' | 'hoja'
  const [activeTab, setActiveTab] = useState('captura');

  // Alt+1 Captura, Alt+2 Nómina, Alt+3 Hoja diaria
  useEffect(() => {
    const onKey = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === '1') { e.preventDefault(); setActiveTab('captura'); }
      if (e.key === '2') { e.preventDefault(); setActiveTab('nomina'); }
      if (e.key === '3') { e.preventDefault(); setActiveTab('hoja'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Catálogos
  const [doctors, setDoctors] = useState([]);
  const [honorarios, setHonorarios] = useState({ general: 0, nocturna: 0 });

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
    const toUser = (u) => ({
      id: u.id,
      name: u.user_metadata?.full_name || u.email?.split('@')[0] || 'Personal',
      email: u.email,
      role: 'Personal autorizado',
      specialty: '',
    });
    let cancelled = false;
    client.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const u = data?.session?.user;
      setActiveUser(u ? toUser(u) : null);
      if (!u) localStorage.removeItem('elrosario_user');
      setAuthChecked(true);
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setActiveUser(session?.user ? toUser(session.user) : null);
    });
    return () => {
      cancelled = true;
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
    try {
      setDoctors(await fetchDoctors() || []);
      setHonorarios(await fetchHonorarios());
    } catch (err) {
      console.error('Error cargando catálogos:', err);
      addToast('No se pudieron cargar los datos. Revisa la conexión.', 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadCatalogs();
  }, [loadCatalogs]);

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
  const handleSwitchUser = () => {
    const toRecepcion = activeUser.role.includes('Médico');
    const newUser = toRecepcion
      ? { id: 'user-recepcion-1', name: 'Valeria Cordero', email: 'recepcion@medicaelrosario.com', role: 'Recepción y Admisión', specialty: 'Administración' }
      : { id: 'user-medico-1', name: 'Dr. Ernesto Palma', email: 'dr.palma@medicaelrosario.com', role: 'Médico Cirujano', specialty: 'Cirugía General' };
    setActiveUser(newUser);
    localStorage.setItem('elrosario_user', JSON.stringify(newUser));
    addToast(toRecepcion ? 'Cambiado a vista de Recepción.' : 'Cambiado a vista de Médico.');
  };

  const handleLogout = () => {
    if (supabaseConfig.isConfigured) getClient()?.auth.signOut();
    setActiveUser(null);
    localStorage.removeItem('elrosario_user');
    addToast('Sesión cerrada.');
  };

  const handleLoginSuccess = (user) => {
    setActiveUser(user);
    localStorage.setItem('elrosario_user', JSON.stringify(user));
    addToast(`Bienvenido(a), ${user.name}`);
  };

  if (!authChecked) return null;

  if (!activeUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} demoEnabled={!supabaseConfig.isConfigured} />;
  }

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={theme}
        onToggleTheme={toggleTheme}
        supabaseConfig={supabaseConfig}
        onOpenConfig={() => setIsConfigModalOpen(true)}
        activeUser={activeUser}
        onSwitchUser={supabaseConfig.isConfigured ? null : handleSwitchUser}
        onLogout={handleLogout}
      />

      <main className="workspace">
        {activeTab === 'captura' && (
          <CaptureView
            doctors={doctors}
            honorarios={honorarios}
            onNotify={addToast}
          />
        )}

        {activeTab === 'nomina' && (
          <PayrollView
            doctors={doctors}
            honorarios={honorarios}
            activeUser={activeUser}
            onCreateDoctor={handleCreateDoctor}
            onUpdateDoctor={handleUpdateDoctor}
            onSaveHonorarios={handleSaveHonorarios}
            onNotify={addToast}
          />
        )}

        {activeTab === 'hoja' && <HojaDiariaView doctors={doctors} honorarios={honorarios} onNotify={addToast} />}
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
