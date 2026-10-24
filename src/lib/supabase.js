import { createClient } from '@supabase/supabase-js';

// Datos demo predefinidos con IDs válidos para pruebas locales inmediatas
const INITIAL_DEMO_PATIENTS = [
  {
    id: 'p-1',
    full_name: 'Valentina Reyes Gómez',
    document_id: 'ID-10823491',
    phone: '+52 55 1234 5678',
    email: 'valentina.reyes@email.com',
    birth_date: '1992-06-15',
    gender: 'Femenino',
    blood_type: 'O+',
    allergies: 'Penicilina',
    medical_history: 'Hipertensión leve controlada con dieta y ejercicio regular.',
    emergency_contact: 'Roberto Reyes (+52 55 9988 7766)',
    created_at: new Date(Date.now() - 86400000 * 30).toISOString()
  },
  {
    id: 'p-2',
    full_name: 'Carlos Eduardo Mendoza',
    document_id: 'ID-20948512',
    phone: '+52 55 9876 5432',
    email: 'carlos.mendoza@email.com',
    birth_date: '1985-11-20',
    gender: 'Masculino',
    blood_type: 'A+',
    allergies: 'Ninguna conocida',
    medical_history: 'Intervención de rodilla derecha (meniscos) en 2021. Sin secuelas.',
    emergency_contact: 'Lorena Sánchez (+52 55 4433 2211)',
    created_at: new Date(Date.now() - 86400000 * 15).toISOString()
  },
  {
    id: 'p-3',
    full_name: 'Mariana Torres Silva',
    document_id: 'ID-31847192',
    phone: '+52 55 4567 8901',
    email: 'mariana.ts@email.com',
    birth_date: '2001-03-08',
    gender: 'Femenino',
    blood_type: 'B+',
    allergies: 'Sulfamidas, Mariscos',
    medical_history: 'Asma bronquial estacional. Usa inhalador de salbutamol según necesidad.',
    emergency_contact: 'Elena Silva (+52 55 7766 5544)',
    created_at: new Date(Date.now() - 86400000 * 7).toISOString()
  },
  {
    id: 'p-4',
    full_name: 'Dr. Roberto Galván Soto',
    document_id: 'ID-44910238',
    phone: '+52 55 3322 1100',
    email: 'r.galvan@email.com',
    birth_date: '1978-09-14',
    gender: 'Masculino',
    blood_type: 'O-',
    allergies: 'Ibuprofeno',
    medical_history: 'Gastritis recurrente. Monitoreo anual de perfil lipídico.',
    emergency_contact: 'Patricia Galván (+52 55 1122 3344)',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString()
  }
];

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const INITIAL_DEMO_APPOINTMENTS = [
  {
    id: 'a-1',
    patient_id: 'p-1',
    doctor_name: 'Dr. Alejandro Morales',
    specialty: 'Medicina General',
    appointment_date: getTodayString(),
    appointment_time: '09:00',
    duration_minutes: 30,
    reason: 'Control mensual de presión arterial',
    status: 'confirmada',
    notes: 'Traer bitácora de tomas matutinas de presión.',
    created_at: new Date().toISOString()
  },
  {
    id: 'a-2',
    patient_id: 'p-2',
    doctor_name: 'Dr. Alejandro Morales',
    specialty: 'Medicina General',
    appointment_date: getTodayString(),
    appointment_time: '10:30',
    duration_minutes: 45,
    reason: 'Evaluación de dolor lumbar agudo',
    status: 'pendiente',
    notes: 'Presenta molestia al flexionar desde hace 4 días. Posible contractura.',
    created_at: new Date().toISOString()
  },
  {
    id: 'a-3',
    patient_id: 'p-3',
    doctor_name: 'Dra. Sofía Valenzuela',
    specialty: 'Pediatría y Alergias',
    appointment_date: getTodayString(),
    appointment_time: '11:45',
    duration_minutes: 30,
    reason: 'Revisión por cuadro de alergia estacional',
    status: 'atendida',
    notes: 'Se ajustó antihistamínico a desloratadina 5mg cada 24 horas por 14 días.',
    created_at: new Date().toISOString()
  },
  {
    id: 'a-4',
    patient_id: 'p-4',
    doctor_name: 'Dr. Alejandro Morales',
    specialty: 'Medicina General',
    appointment_date: getTodayString(),
    appointment_time: '16:00',
    duration_minutes: 30,
    reason: 'Chequeo general y lectura de exámenes de laboratorio',
    status: 'confirmada',
    notes: 'Pendiente enviar resultados de biometría hemática.',
    created_at: new Date().toISOString()
  }
];

// Gestión de configuración de credenciales
export const getSupabaseConfig = () => {
  const localUrl = localStorage.getItem('saludnova_supabase_url');
  const localKey = localStorage.getItem('saludnova_supabase_anon_key');
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  const url = localUrl || envUrl || '';
  const key = localKey || envKey || '';

  return {
    url,
    key,
    isConfigured: Boolean(url && key && url.includes('supabase.co'))
  };
};

let supabaseClient = null;

export const initSupabaseClient = () => {
  const { url, key, isConfigured } = getSupabaseConfig();
  if (isConfigured) {
    try {
      supabaseClient = createClient(url, key);
      return supabaseClient;
    } catch (e) {
      console.warn('Error inicializando cliente de Supabase:', e);
      supabaseClient = null;
    }
  }
  supabaseClient = null;
  return null;
};

// Inicializar al cargar módulo
initSupabaseClient();

export const getClient = () => supabaseClient;

export const saveSupabaseConfig = (url, key) => {
  if (url && key) {
    localStorage.setItem('saludnova_supabase_url', url.trim());
    localStorage.setItem('saludnova_supabase_anon_key', key.trim());
  } else {
    localStorage.removeItem('saludnova_supabase_url');
    localStorage.removeItem('saludnova_supabase_anon_key');
  }
  return initSupabaseClient();
};

// Verificar conectividad real con Supabase
export const testSupabaseConnection = async () => {
  const client = getClient();
  if (!client) {
    return { success: false, message: 'No hay credenciales válidas de Supabase configuradas.' };
  }
  try {
    const { error } = await client.from('patients').select('id').limit(1);
    if (error) {
      if (error.code === '42P01') {
        return { 
          success: false, 
          message: 'Conexión exitosa, pero la tabla "patients" no existe aún en tu base de datos. Ejecuta el script supabase_schema.sql en tu SQL Editor.' 
        };
      }
      return { success: false, message: `Error de Supabase: ${error.message}` };
    }
    return { success: true, message: '¡Conexión establecida con éxito con tu base de datos Supabase!' };
  } catch (err) {
    return { success: false, message: err.message || 'Error al conectar con Supabase.' };
  }
};

// Almacenamiento demo en localStorage
const getLocalDemoData = () => {
  let patients = localStorage.getItem('saludnova_demo_patients');
  let appointments = localStorage.getItem('saludnova_demo_appointments');

  if (!patients) {
    localStorage.setItem('saludnova_demo_patients', JSON.stringify(INITIAL_DEMO_PATIENTS));
    patients = JSON.stringify(INITIAL_DEMO_PATIENTS);
  }
  if (!appointments) {
    localStorage.setItem('saludnova_demo_appointments', JSON.stringify(INITIAL_DEMO_APPOINTMENTS));
    appointments = JSON.stringify(INITIAL_DEMO_APPOINTMENTS);
  }

  return {
    patients: JSON.parse(patients),
    appointments: JSON.parse(appointments)
  };
};

const saveLocalDemoData = (type, data) => {
  localStorage.setItem(`saludnova_demo_${type}`, JSON.stringify(data));
};

// SERVICIOS DE PACIENTES
export const fetchPatients = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('patients')
        .select('*')
        .order('full_name', { ascending: true });
      if (!error && data) return data;
      console.warn('Fallback a datos demo por error en Supabase:', error);
    } catch (e) {
      console.warn('Excepción en fetchPatients:', e);
    }
  }
  return getLocalDemoData().patients;
};

export const createPatient = async (patientData) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('patients')
        .insert([patientData])
        .select()
        .single();
      if (!error && data) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  // Demo fallback
  const demo = getLocalDemoData();
  const newPatient = {
    ...patientData,
    id: `p-${Date.now()}`,
    created_at: new Date().toISOString()
  };
  demo.patients.unshift(newPatient);
  saveLocalDemoData('patients', demo.patients);
  return { success: true, data: newPatient };
};

// SERVICIOS DE CITAS
export const fetchAppointments = async (date = null) => {
  const client = getClient();
  if (client) {
    try {
      let query = client
        .from('appointments')
        .select('*, patient:patients(*)');
      
      if (date) {
        query = query.eq('appointment_date', date);
      }
      
      const { data, error } = await query.order('appointment_time', { ascending: true });
      if (!error && data) return data;
      console.warn('Fallback a citas demo por error en Supabase:', error);
    } catch (e) {
      console.warn('Excepción en fetchAppointments:', e);
    }
  }

  // Demo fallback
  const demo = getLocalDemoData();
  let filtered = demo.appointments;
  if (date) {
    filtered = filtered.filter(a => a.appointment_date === date);
  }
  // Enriquecer con datos del paciente
  return filtered.map(app => {
    const patient = demo.patients.find(p => p.id === app.patient_id);
    return { ...app, patient };
  }).sort((a, b) => a.appointment_time.localeCompare(b.appointment_time));
};

export const createAppointment = async (appointmentData) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('appointments')
        .insert([appointmentData])
        .select('*, patient:patients(*)')
        .single();
      if (!error && data) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  // Demo fallback
  const demo = getLocalDemoData();
  const newApp = {
    ...appointmentData,
    id: `a-${Date.now()}`,
    status: appointmentData.status || 'pendiente',
    created_at: new Date().toISOString()
  };
  demo.appointments.push(newApp);
  saveLocalDemoData('appointments', demo.appointments);

  const patient = demo.patients.find(p => p.id === newApp.patient_id);
  return { success: true, data: { ...newApp, patient } };
};

export const updateAppointmentStatus = async (appointmentId, status) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('appointments')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', appointmentId)
        .select()
        .single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  // Demo fallback
  const demo = getLocalDemoData();
  demo.appointments = demo.appointments.map(a => a.id === appointmentId ? { ...a, status } : a);
  saveLocalDemoData('appointments', demo.appointments);
  return { success: true };
};

export const deleteAppointment = async (appointmentId) => {
  const client = getClient();
  if (client) {
    try {
      const { error } = await client
        .from('appointments')
        .delete()
        .eq('id', appointmentId);
      if (!error) return { success: true };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  // Demo fallback
  const demo = getLocalDemoData();
  demo.appointments = demo.appointments.filter(a => a.id !== appointmentId);
  saveLocalDemoData('appointments', demo.appointments);
  return { success: true };
};
