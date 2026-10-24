import { createClient } from '@supabase/supabase-js';

// CATÁLOGO DE SERVICIOS Y TARIFAS PREDEFINIDO (CLÍNICA MÉDICA EL ROSARIO)
const INITIAL_DEMO_SERVICES = [
  {
    id: 's-1',
    code: 'SRV-CON-01',
    name: 'Consulta Medicina General',
    category: 'Consulta',
    price: 500.00,
    description: 'Valoración médica general, exploración física y prescripción.',
    is_active: true
  },
  {
    id: 's-2',
    code: 'SRV-CON-02',
    name: 'Consulta Especialista',
    category: 'Consulta',
    price: 850.00,
    description: 'Interconsulta con especialista (Pediatría, Cirugía, Ortopedia).',
    is_active: true
  },
  {
    id: 's-3',
    code: 'SRV-HOSP-01',
    name: 'Hospitalización Estándar (Día/Cama)',
    category: 'Hospitalización',
    price: 2800.00,
    description: 'Incluye estancia hospitalaria, monitoreo de enfermería y alimentación.',
    is_active: true
  },
  {
    id: 's-4',
    code: 'SRV-HOSP-02',
    name: 'Hospitalización Suite / Privada (Día)',
    category: 'Hospitalización',
    price: 4200.00,
    description: 'Habitación ejecutiva privada con cama para acompañante.',
    is_active: true
  },
  {
    id: 's-5',
    code: 'SRV-CIR-01',
    name: 'Cirugía Menor Ambulatoria',
    category: 'Cirugía',
    price: 7500.00,
    description: 'Quirófano menor, anestesia local y área de recuperación.',
    is_active: true
  },
  {
    id: 's-6',
    code: 'SRV-CIR-02',
    name: 'Cirugía Mayor Programada',
    category: 'Cirugía',
    price: 18500.00,
    description: 'Derechos de quirófano general, instrumental y recuperación.',
    is_active: true
  },
  {
    id: 's-7',
    code: 'SRV-URG-01',
    name: 'Atención Médica en Urgencias',
    category: 'Urgencias',
    price: 1200.00,
    description: 'Valoración inicial inmediata, signos vitales y estabilización.',
    is_active: true
  }
];

// PACIENTES DEMO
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
    medical_history: 'Hipertensión leve controlada con dieta.',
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
    medical_history: 'Intervención de rodilla derecha en 2021.',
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
    medical_history: 'Asma bronquial estacional.',
    emergency_contact: 'Elena Silva (+52 55 7766 5544)',
    created_at: new Date(Date.now() - 86400000 * 7).toISOString()
  }
];

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// ADMISIONES DEMO CON ENFOQUE ADMINISTRATIVO
const INITIAL_DEMO_APPOINTMENTS = [
  {
    id: 'a-1',
    patient_id: 'p-1',
    service_id: 's-1',
    doctor_name: 'Dr. Alejandro Morales',
    specialty: 'Medicina General',
    appointment_date: getTodayString(),
    appointment_time: '09:00',
    duration_minutes: 30,
    shift: 'matutino',
    admission_type: 'consulta_externa',
    room_bed: 'Consultorio 1',
    cost: 500.00,
    payment_status: 'pagado',
    reason: 'Control mensual de presión arterial',
    status: 'atendida',
    notes: 'Recibo No. 1042 emitido en caja.',
    created_at: new Date().toISOString()
  },
  {
    id: 'a-2',
    patient_id: 'p-2',
    service_id: 's-6',
    doctor_name: 'Dr. Gabriel Soto',
    specialty: 'Traumatología y Cirugía',
    appointment_date: getTodayString(),
    appointment_time: '11:30',
    duration_minutes: 90,
    shift: 'matutino',
    admission_type: 'cirugia_programada',
    room_bed: 'Quirófano 1 / Cama 104',
    cost: 18500.00,
    payment_status: 'anticipo',
    reason: 'Cirugía de meniscos rodilla derecha',
    status: 'confirmada',
    notes: 'Anticipo de $9,000 liquidado. Saldo pendiente al alta.',
    created_at: new Date().toISOString()
  },
  {
    id: 'a-3',
    patient_id: 'p-3',
    service_id: 's-3',
    doctor_name: 'Dra. Sofía Valenzuela',
    specialty: 'Medicina Interna',
    appointment_date: getTodayString(),
    appointment_time: '16:00',
    duration_minutes: 45,
    shift: 'vespertino',
    admission_type: 'hospitalizacion',
    room_bed: 'Habitación 205',
    cost: 2800.00,
    payment_status: 'pendiente',
    reason: 'Ingreso hospitalario por cuadro asmático severo',
    status: 'confirmada',
    notes: 'Ingreso admitido por turno vespertino. Pendiente cobro de depósito.',
    created_at: new Date().toISOString()
  }
];

// GESTIÓN DE CONFIGURACIÓN SUPABASE
export const getSupabaseConfig = () => {
  const localUrl = localStorage.getItem('elrosario_supabase_url') || localStorage.getItem('saludnova_supabase_url');
  const localKey = localStorage.getItem('elrosario_supabase_anon_key') || localStorage.getItem('saludnova_supabase_anon_key');
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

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
      console.warn('Error inicializando Supabase:', e);
      supabaseClient = null;
    }
  }
  supabaseClient = null;
  return null;
};

export const supabase = initSupabaseClient();
export const getClient = () => supabaseClient || supabase;

export const saveSupabaseConfig = (url, key) => {
  if (url && key) {
    localStorage.setItem('elrosario_supabase_url', url.trim());
    localStorage.setItem('elrosario_supabase_anon_key', key.trim());
  } else {
    localStorage.removeItem('elrosario_supabase_url');
    localStorage.removeItem('elrosario_supabase_anon_key');
  }
  return initSupabaseClient();
};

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
          message: 'Conexión exitosa, pero las tablas aún no existen. Ejecuta el archivo supabase_schema.sql en tu SQL Editor.' 
        };
      }
      return { success: false, message: `Error de Supabase: ${error.message}` };
    }
    return { success: true, message: '¡Conexión establecida con éxito con Clínica Médica El Rosario en Supabase!' };
  } catch (err) {
    return { success: false, message: err.message || 'Error al conectar con Supabase.' };
  }
};

// STORAGE LOCAL DEMO
const getLocalDemoData = () => {
  let services = localStorage.getItem('elrosario_demo_services');
  let patients = localStorage.getItem('elrosario_demo_patients');
  let appointments = localStorage.getItem('elrosario_demo_appointments');

  if (!services) {
    localStorage.setItem('elrosario_demo_services', JSON.stringify(INITIAL_DEMO_SERVICES));
    services = JSON.stringify(INITIAL_DEMO_SERVICES);
  }
  if (!patients) {
    localStorage.setItem('elrosario_demo_patients', JSON.stringify(INITIAL_DEMO_PATIENTS));
    patients = JSON.stringify(INITIAL_DEMO_PATIENTS);
  }
  if (!appointments) {
    localStorage.setItem('elrosario_demo_appointments', JSON.stringify(INITIAL_DEMO_APPOINTMENTS));
    appointments = JSON.stringify(INITIAL_DEMO_APPOINTMENTS);
  }

  return {
    services: JSON.parse(services),
    patients: JSON.parse(patients),
    appointments: JSON.parse(appointments)
  };
};

const saveLocalDemoData = (type, data) => {
  localStorage.setItem(`elrosario_demo_${type}`, JSON.stringify(data));
};

// -----------------------------------------------------------------
// SERVICIOS Y PRECIOS (TARIFARIO)
// -----------------------------------------------------------------
export const fetchServices = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('services')
        .select('*')
        .order('category', { ascending: true });
      if (!error && data && data.length > 0) return data;
    } catch (e) {
      console.warn('Fallback a servicios locales:', e);
    }
  }
  return getLocalDemoData().services;
};

export const createService = async (serviceData) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('services')
        .insert([serviceData])
        .select()
        .single();
      if (!error && data) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  const newService = {
    ...serviceData,
    id: `s-${Date.now()}`,
    created_at: new Date().toISOString()
  };
  demo.services.push(newService);
  saveLocalDemoData('services', demo.services);
  return { success: true, data: newService };
};

export const updateService = async (serviceId, updatedFields) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('services')
        .update(updatedFields)
        .eq('id', serviceId)
        .select()
        .single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  demo.services = demo.services.map(s => s.id === serviceId ? { ...s, ...updatedFields } : s);
  saveLocalDemoData('services', demo.services);
  return { success: true };
};

export const deleteService = async (serviceId) => {
  const client = getClient();
  if (client) {
    try {
      const { error } = await client.from('services').delete().eq('id', serviceId);
      if (!error) return { success: true };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  demo.services = demo.services.filter(s => s.id !== serviceId);
  saveLocalDemoData('services', demo.services);
  return { success: true };
};

// -----------------------------------------------------------------
// PACIENTES
// -----------------------------------------------------------------
export const fetchPatients = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('patients')
        .select('*')
        .order('full_name', { ascending: true });
      if (!error && data) return data;
    } catch (e) {
      console.warn('Fallback a pacientes locales:', e);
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

// -----------------------------------------------------------------
// ADMISIONES / CITAS
// -----------------------------------------------------------------
export const fetchAppointments = async (date = null) => {
  const client = getClient();
  if (client) {
    try {
      let query = client
        .from('appointments')
        .select('*, patient:patients(*), service:services(*)');
      
      if (date) {
        query = query.eq('appointment_date', date);
      }
      
      const { data, error } = await query.order('appointment_time', { ascending: true });
      if (!error && data) return data;
    } catch (e) {
      console.warn('Fallback a citas locales:', e);
    }
  }

  const demo = getLocalDemoData();
  let filtered = demo.appointments;
  if (date) {
    filtered = filtered.filter(a => a.appointment_date === date);
  }

  return filtered.map(app => {
    const patient = demo.patients.find(p => p.id === app.patient_id);
    const service = demo.services.find(s => s.id === app.service_id);
    return { ...app, patient, service };
  }).sort((a, b) => a.appointment_time.localeCompare(b.appointment_time));
};

export const createAppointment = async (appointmentData) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('appointments')
        .insert([appointmentData])
        .select('*, patient:patients(*), service:services(*)')
        .single();
      if (!error && data) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  const newApp = {
    ...appointmentData,
    id: `a-${Date.now()}`,
    status: appointmentData.status || 'pendiente',
    shift: appointmentData.shift || 'matutino',
    admission_type: appointmentData.admission_type || 'consulta_externa',
    payment_status: appointmentData.payment_status || 'pendiente',
    cost: Number(appointmentData.cost) || 0,
    created_at: new Date().toISOString()
  };
  demo.appointments.push(newApp);
  saveLocalDemoData('appointments', demo.appointments);

  const patient = demo.patients.find(p => p.id === newApp.patient_id);
  const service = demo.services.find(s => s.id === newApp.service_id);
  return { success: true, data: { ...newApp, patient, service } };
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

  const demo = getLocalDemoData();
  demo.appointments = demo.appointments.map(a => a.id === appointmentId ? { ...a, status } : a);
  saveLocalDemoData('appointments', demo.appointments);
  return { success: true };
};

export const updatePaymentStatus = async (appointmentId, payment_status) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('appointments')
        .update({ payment_status, updated_at: new Date().toISOString() })
        .eq('id', appointmentId)
        .select()
        .single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  demo.appointments = demo.appointments.map(a => a.id === appointmentId ? { ...a, payment_status } : a);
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

  const demo = getLocalDemoData();
  demo.appointments = demo.appointments.filter(a => a.id !== appointmentId);
  saveLocalDemoData('appointments', demo.appointments);
  return { success: true };
};
