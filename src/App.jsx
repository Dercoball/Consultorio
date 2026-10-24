import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import AppointmentsView from './components/AppointmentsView';
import PatientsView from './components/PatientsView';
import BedsView from './components/BedsView';
import StatsView from './components/StatsView';
import PricesView from './components/PricesView';
import NewAppointmentModal from './components/NewAppointmentModal';
import NewPatientModal from './components/NewPatientModal';
import PatientDetailModal from './components/PatientDetailModal';
import SupabaseConfigModal from './components/SupabaseConfigModal';
import LoginView from './components/LoginView';
import { 
  AlertCircle, 
  CheckCircle2 
} from 'lucide-react';
import { 
  getSupabaseConfig, 
  saveSupabaseConfig, 
  fetchPatients, 
  fetchAppointments, 
  fetchServices,
  createService,
  updateService,
  deleteService,
  createPatient, 
  createAppointment, 
  updateAppointmentStatus, 
  updatePaymentStatus,
  deleteAppointment 
} from './lib/supabase';

export default function App() {
  // Manejo de Tema Global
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

  // Estado del Sidebar Colapsable
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem('elrosario_sidebar_collapsed') === 'true';
  });

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('elrosario_sidebar_collapsed', String(next));
      return next;
    });
  };

  // Turno Activo en la cabecera
  const [currentShift, setCurrentShift] = useState('matutino');
  const toggleShift = () => setCurrentShift(prev => prev === 'matutino' ? 'vespertino' : 'matutino');

  // Estado de usuario y autenticación
  const [activeUser, setActiveUser] = useState(() => {
    const saved = localStorage.getItem('elrosario_user') || localStorage.getItem('saludnova_user');
    return saved ? JSON.parse(saved) : {
      id: 'user-medico-1',
      name: 'Dr. Ernesto Palma',
      email: 'dr.palma@medicaelrosario.com',
      role: 'Médico Cirujano',
      specialty: 'Cirugía General'
    };
  });

  // Pestaña activa ('appointments' | 'patients' | 'beds' | 'prices' | 'stats')
  const [activeTab, setActiveTab] = useState('appointments');

  // Fecha seleccionada para admisiones (formato YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Datos principales
  const [patients, setPatients] = useState([]);
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [allAppointments, setAllAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Configuración de Supabase
  const [supabaseConfig, setSupabaseConfig] = useState(getSupabaseConfig());
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Modales
  const [isNewAppointmentModalOpen, setIsNewAppointmentModalOpen] = useState(false);
  const [isNewPatientModalOpen, setIsNewPatientModalOpen] = useState(false);
  const [isPatientDetailModalOpen, setIsPatientDetailModalOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);

  // Sistema de Notificaciones Toast
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Carga de datos
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const pts = await fetchPatients();
      setPatients(pts || []);

      const srvs = await fetchServices();
      setServices(srvs || []);

      const dayApps = await fetchAppointments(selectedDate);
      setAppointments(dayApps || []);

      const totalApps = await fetchAppointments(null);
      setAllAppointments(totalApps || []);
    } catch (err) {
      console.error('Error cargando datos:', err);
      addToast('Error al sincronizar datos', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Manejo de Configuración de Supabase
  const handleSaveConfig = (url, key) => {
    saveSupabaseConfig(url, key);
    const updated = getSupabaseConfig();
    setSupabaseConfig(updated);
    loadData();
    if (updated.isConfigured) {
      addToast('Conectado exitosamente con Supabase.');
    } else {
      addToast('Se ha activado el Modo Demo.');
    }
  };

  // Guardar nueva cita / admisión
  const handleSaveAppointment = async (appointmentData) => {
    const res = await createAppointment(appointmentData);
    if (res.success) {
      addToast('¡Admisión de paciente registrada correctamente!');
      loadData();
      return { success: true };
    } else {
      addToast(res.error || 'No se pudo registrar la admisión', 'error');
      return { success: false, error: res.error };
    }
  };

  // Actualizar estado clínico de la cita
  const handleUpdateStatus = async (appointmentId, newStatus) => {
    const res = await updateAppointmentStatus(appointmentId, newStatus);
    if (res.success) {
      setAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status: newStatus } : a));
      addToast(`Estado actualizado a "${newStatus}".`);
    } else {
      addToast(res.error || 'Error al actualizar estado', 'error');
    }
  };

  // Actualizar estado de cobro / pago
  const handleUpdatePaymentStatus = async (appointmentId, newPaymentStatus) => {
    const res = await updatePaymentStatus(appointmentId, newPaymentStatus);
    if (res.success) {
      setAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, payment_status: newPaymentStatus } : a));
      addToast(`Pago actualizado a "${newPaymentStatus}".`);
    } else {
      addToast(res.error || 'Error al actualizar pago', 'error');
    }
  };

  // Eliminar admisión / cita
  const handleDeleteAppointment = async (appointmentId) => {
    if (window.confirm('¿Seguro que deseas eliminar esta admisión de la agenda?')) {
      const res = await deleteAppointment(appointmentId);
      if (res.success) {
        setAppointments(prev => prev.filter(a => a.id !== appointmentId));
        addToast('Registro eliminado de la agenda.');
      } else {
        addToast(res.error || 'Error al eliminar', 'error');
      }
    }
  };

  // Guardar nuevo paciente
  const handleSavePatient = async (patientData) => {
    const res = await createPatient(patientData);
    if (res.success) {
      addToast('¡Paciente registrado con éxito!');
      loadData();
      return { success: true };
    } else {
      addToast(res.error || 'No se pudo registrar el paciente', 'error');
      return { success: false, error: res.error };
    }
  };

  // Gestión de Tarifas / Servicios
  const handleSaveService = async (serviceData) => {
    const res = await createService(serviceData);
    if (res.success) {
      addToast('¡Nueva tarifa configurada!');
      loadData();
      return { success: true };
    } else {
      addToast(res.error || 'Error al guardar tarifa', 'error');
      return { success: false, error: res.error };
    }
  };

  const handleUpdateService = async (serviceId, fields) => {
    const res = await updateService(serviceId, fields);
    if (res.success) {
      addToast('Tarifa actualizada con éxito.');
      loadData();
      return { success: true };
    } else {
      addToast(res.error || 'Error al actualizar tarifa', 'error');
      return { success: false, error: res.error };
    }
  };

  const handleDeleteService = async (serviceId) => {
    const res = await deleteService(serviceId);
    if (res.success) {
      addToast('Tarifa eliminada del catálogo.');
      loadData();
      return { success: true };
    } else {
      addToast(res.error || 'Error al eliminar tarifa', 'error');
      return { success: false, error: res.error };
    }
  };

  // Ver Ficha de Paciente
  const handleSelectPatient = (patient) => {
    setSelectedPatient(patient);
    setIsPatientDetailModalOpen(true);
  };

  // Agendar cita directa para un paciente específico
  const handleScheduleForPatient = (patient) => {
    setSelectedPatient(patient);
    setIsNewAppointmentModalOpen(true);
  };

  // Intercambiar rol rápido (Médico <-> Recepción)
  const handleSwitchUser = () => {
    if (activeUser.role.includes('Médico')) {
      const newUser = {
        id: 'user-recepcion-1',
        name: 'Valeria Cordero',
        email: 'recepcion@medicaelrosario.com',
        role: 'Recepción y Admisión',
        specialty: 'Administración Hospitalaria'
      };
      setActiveUser(newUser);
      localStorage.setItem('elrosario_user', JSON.stringify(newUser));
      addToast('Cambiado a vista de Recepción.');
    } else {
      const newUser = {
        id: 'user-medico-1',
        name: 'Dr. Ernesto Palma',
        email: 'dr.palma@medicaelrosario.com',
        role: 'Médico Cirujano',
        specialty: 'Cirugía General'
      };
      setActiveUser(newUser);
      localStorage.setItem('elrosario_user', JSON.stringify(newUser));
      addToast('Cambiado a vista de Médico.');
    }
  };

  const handleLogout = () => {
    setActiveUser(null);
    localStorage.removeItem('elrosario_user');
    addToast('Sesión cerrada.');
  };

  const handleLoginSuccess = (user) => {
    setActiveUser(user);
    localStorage.setItem('elrosario_user', JSON.stringify(user));
    addToast(`Bienvenido(a), ${user.name}`);
  };

  if (!activeUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const selectedPatientAppointments = selectedPatient 
    ? allAppointments.filter(a => a.patient_id === selectedPatient.id)
    : [];

  return (
    <div className="hospital-layout">
      {/* BARRA LATERAL IZQUIERDA (SIDEBAR) */}
      <Sidebar 
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        theme={theme}
        onToggleTheme={toggleTheme}
        patientCount={patients.length}
        admissionCount={appointments.length}
      />

      {/* ÁREA DE TRABAJO PRINCIPAL */}
      <div className="hospital-main">
        {/* HEADER EJECUTIVO SUPERIOR */}
        <Navbar 
          supabaseConfig={supabaseConfig}
          onOpenConfig={() => setIsConfigModalOpen(true)}
          activeUser={activeUser}
          onSwitchUser={handleSwitchUser}
          onLogout={handleLogout}
          currentShift={currentShift}
          onToggleShift={toggleShift}
        />

        {/* CONTENEDOR DE CONTENIDO */}
        <main className="content-container">
          {activeTab === 'appointments' && (
            <AppointmentsView 
              appointments={appointments}
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              onOpenNewAppointment={() => {
                setSelectedPatient(null);
                setIsNewAppointmentModalOpen(true);
              }}
              onUpdateStatus={handleUpdateStatus}
              onUpdatePaymentStatus={handleUpdatePaymentStatus}
              onDeleteAppointment={handleDeleteAppointment}
              onSelectPatient={handleSelectPatient}
            />
          )}

          {activeTab === 'patients' && (
            <PatientsView 
              patients={patients}
              onOpenNewPatient={() => setIsNewPatientModalOpen(true)}
              onSelectPatient={handleSelectPatient}
              onScheduleForPatient={handleScheduleForPatient}
            />
          )}

          {activeTab === 'beds' && (
            <BedsView 
              appointments={allAppointments}
              onSelectPatient={handleSelectPatient}
            />
          )}

          {activeTab === 'prices' && (
            <PricesView 
              services={services}
              onSaveService={handleSaveService}
              onUpdateService={handleUpdateService}
              onDeleteService={handleDeleteService}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView 
              appointments={allAppointments}
              patients={patients}
            />
          )}
        </main>
      </div>

      {/* MODALES */}
      <NewAppointmentModal 
        isOpen={isNewAppointmentModalOpen}
        onClose={() => setIsNewAppointmentModalOpen(false)}
        patients={patients}
        services={services}
        preSelectedPatient={selectedPatient}
        initialDate={selectedDate}
        onSaveAppointment={handleSaveAppointment}
        onOpenNewPatient={() => setIsNewPatientModalOpen(true)}
      />

      <NewPatientModal 
        isOpen={isNewPatientModalOpen}
        onClose={() => setIsNewPatientModalOpen(false)}
        onSavePatient={handleSavePatient}
      />

      <PatientDetailModal 
        patient={selectedPatient}
        isOpen={isPatientDetailModalOpen}
        onClose={() => setIsPatientDetailModalOpen(false)}
        patientAppointments={selectedPatientAppointments}
        onScheduleAppointment={handleScheduleForPatient}
      />

      <SupabaseConfigModal 
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        currentConfig={supabaseConfig}
        onSaveConfig={handleSaveConfig}
      />

      {/* NOTIFICACIONES TOAST */}
      <div className="toast-container" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'error' ? <AlertCircle size={18} color="#dc2626" /> : <CheckCircle2 size={18} color="#059669" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
