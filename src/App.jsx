import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import AppointmentsView from './components/AppointmentsView';
import PatientsView from './components/PatientsView';
import StatsView from './components/StatsView';
import NewAppointmentModal from './components/NewAppointmentModal';
import NewPatientModal from './components/NewPatientModal';
import PatientDetailModal from './components/PatientDetailModal';
import SupabaseConfigModal from './components/SupabaseConfigModal';
import LoginView from './components/LoginView';
import { 
  Calendar, 
  Users, 
  BarChart3, 
  AlertCircle, 
  CheckCircle2, 
  X 
} from 'lucide-react';
import { 
  getSupabaseConfig, 
  saveSupabaseConfig, 
  fetchPatients, 
  fetchAppointments, 
  createPatient, 
  createAppointment, 
  updateAppointmentStatus, 
  deleteAppointment 
} from './lib/supabase';

export default function App() {
  // Estado de usuario y autenticación (por defecto logueado para facilitar el desarrollo)
  const [activeUser, setActiveUser] = useState(() => {
    const saved = localStorage.getItem('elrosario_user') || localStorage.getItem('saludnova_user');
    return saved ? JSON.parse(saved) : {
      id: 'user-medico-1',
      name: 'Dr. Alejandro Morales',
      email: 'dr.morales@clinicaelrosario.com',
      role: 'Médico Titular',
      specialty: 'Medicina General'
    };
  });

  // Pestaña activa ('appointments' | 'patients' | 'stats')
  const [activeTab, setActiveTab] = useState('appointments');

  // Fecha seleccionada para la agenda (formato YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Datos principales
  const [patients, setPatients] = useState([]);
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
      addToast('Configuración de Supabase guardada con éxito.');
    } else {
      addToast('Se ha activado el Modo Demo.');
    }
  };

  // Guardar nueva cita
  const handleSaveAppointment = async (appointmentData) => {
    const res = await createAppointment(appointmentData);
    if (res.success) {
      addToast('¡Cita agendada correctamente!');
      loadData();
      return { success: true };
    } else {
      addToast(res.error || 'No se pudo agendar la cita', 'error');
      return { success: false, error: res.error };
    }
  };

  // Actualizar estado de cita
  const handleUpdateStatus = async (appointmentId, newStatus) => {
    const res = await updateAppointmentStatus(appointmentId, newStatus);
    if (res.success) {
      setAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status: newStatus } : a));
      addToast(`Cita marcada como "${newStatus}".`);
    } else {
      addToast(res.error || 'Error al actualizar estado', 'error');
    }
  };

  // Eliminar cita
  const handleDeleteAppointment = async (appointmentId) => {
    if (window.confirm('¿Seguro que deseas eliminar esta cita de la agenda?')) {
      const res = await deleteAppointment(appointmentId);
      if (res.success) {
        setAppointments(prev => prev.filter(a => a.id !== appointmentId));
        addToast('Cita eliminada de la agenda.');
      } else {
        addToast(res.error || 'Error al eliminar cita', 'error');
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
    if (activeUser.role === 'Médico Titular') {
      const newUser = {
        id: 'user-recepcion-1',
        name: 'Valeria Cordero',
        email: 'recepcion@clinicaelrosario.com',
        role: 'Recepción y Citas',
        specialty: 'Administración'
      };
      setActiveUser(newUser);
      localStorage.setItem('elrosario_user', JSON.stringify(newUser));
      addToast('Cambiado a vista de Recepción.');
    } else {
      const newUser = {
        id: 'user-medico-1',
        name: 'Dr. Alejandro Morales',
        email: 'dr.morales@clinicaelrosario.com',
        role: 'Médico Titular',
        specialty: 'Medicina General'
      };
      setActiveUser(newUser);
      localStorage.setItem('elrosario_user', JSON.stringify(newUser));
      addToast('Cambiado a vista de Médico.');
    }
  };

  const handleLogout = () => {
    setActiveUser(null);
    localStorage.removeItem('saludnova_user');
    addToast('Sesión cerrada.');
  };

  const handleLoginSuccess = (user) => {
    setActiveUser(user);
    localStorage.setItem('saludnova_user', JSON.stringify(user));
    addToast(`Bienvenido(a), ${user.name}`);
  };

  // Si no hay usuario activo, mostrar pantalla de inicio de sesión
  if (!activeUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  // Citas del paciente seleccionado para su expediente
  const selectedPatientAppointments = selectedPatient 
    ? allAppointments.filter(a => a.patient_id === selectedPatient.id)
    : [];

  return (
    <div className="app-container">
      {/* Barra de Navegación Superior */}
      <Navbar 
        supabaseConfig={supabaseConfig}
        onOpenConfig={() => setIsConfigModalOpen(true)}
        activeUser={activeUser}
        onSwitchUser={handleSwitchUser}
        onLogout={handleLogout}
      />

      {/* Contenido Principal */}
      <main className="content-wrapper">
        {/* Pestañas de Navegación */}
        <nav className="tabs-container" aria-label="Módulos del consultorio">
          <button 
            className={`tab-btn ${activeTab === 'appointments' ? 'active' : ''}`}
            onClick={() => setActiveTab('appointments')}
          >
            <Calendar size={18} />
            Agenda y Citas
          </button>

          <button 
            className={`tab-btn ${activeTab === 'patients' ? 'active' : ''}`}
            onClick={() => setActiveTab('patients')}
          >
            <Users size={18} />
            Expedientes de Pacientes
          </button>

          <button 
            className={`tab-btn ${activeTab === 'stats' ? 'active' : ''}`}
            onClick={() => setActiveTab('stats')}
          >
            <BarChart3 size={18} />
            Control Clínico
          </button>
        </nav>

        {/* Vistas según pestaña activa */}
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

        {activeTab === 'stats' && (
          <StatsView 
            appointments={allAppointments}
            patients={patients}
          />
        )}
      </main>

      {/* Modales */}
      <NewAppointmentModal 
        isOpen={isNewAppointmentModalOpen}
        onClose={() => setIsNewAppointmentModalOpen(false)}
        patients={patients}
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

      {/* Toast Notifications Container */}
      <div className="toast-container" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'error' ? <AlertCircle size={18} color="#ef4444" /> : <CheckCircle2 size={18} color="#10b981" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
