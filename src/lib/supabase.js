import { createClient } from '@supabase/supabase-js';
import { recordar, recordado } from './recordar';

// CATÁLOGO DE SERVICIOS Y TARIFAS PREDEFINIDO (CLÍNICA MÉDICA EL ROSARIO)
const INITIAL_DEMO_SERVICES = [
  {
    id: 's-1',
    code: 'SRV-CON-01',
    name: 'Consulta Medicina General',
    category: 'Consulta',
    price: 500.00,
    doctor_fee: 250.00,
    description: 'Valoración médica general, exploración física y prescripción.',
    is_active: true
  },
  {
    id: 's-2',
    code: 'SRV-CON-02',
    name: 'Consulta Especialista',
    category: 'Consulta',
    price: 850.00,
    doctor_fee: 450.00,
    description: 'Interconsulta con especialista (Pediatría, Cirugía, Ortopedia).',
    is_active: true
  },
  {
    id: 's-3',
    code: 'SRV-HOSP-01',
    name: 'Hospitalización Estándar (Día/Cama)',
    category: 'Hospitalización',
    price: 2800.00,
    doctor_fee: 600.00,
    description: 'Incluye estancia hospitalaria, monitoreo de enfermería y alimentación.',
    is_active: true
  },
  {
    id: 's-4',
    code: 'SRV-HOSP-02',
    name: 'Hospitalización Suite / Privada (Día)',
    category: 'Hospitalización',
    price: 4200.00,
    doctor_fee: 600.00,
    description: 'Habitación ejecutiva privada con cama para acompañante.',
    is_active: true
  },
  {
    id: 's-5',
    code: 'SRV-CIR-01',
    name: 'Cirugía Menor Ambulatoria',
    category: 'Cirugía',
    price: 7500.00,
    doctor_fee: 3000.00,
    description: 'Quirófano menor, anestesia local y área de recuperación.',
    is_active: true
  },
  {
    id: 's-6',
    code: 'SRV-CIR-02',
    name: 'Cirugía Mayor Programada',
    category: 'Cirugía',
    price: 18500.00,
    doctor_fee: 8000.00,
    description: 'Derechos de quirófano general, instrumental y recuperación.',
    is_active: true
  },
  {
    id: 's-7',
    code: 'SRV-URG-01',
    name: 'Atención Médica en Urgencias',
    category: 'Urgencias',
    price: 1200.00,
    doctor_fee: 400.00,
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

const toDateString = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getTodayString = () => toDateString(new Date());

// Fecha relativa a hoy (n días atrás), para que el demo tenga historial
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateString(d);
};

// Cambiar la versión cada vez que se actualice la plantilla de médicos,
// para que los navegadores con un catálogo guardado tomen el nuevo.
const DEMO_DOCTORS_VERSION_KEY = 'elrosario_demo_doctors_version';
const DEMO_DOCTORS_VERSION = '2026-11-24c';

// CATÁLOGO DE MÉDICOS (plantilla actual del consultorio)
const INITIAL_DEMO_DOCTORS = [
  { id: 'd-1', full_name: 'Jonathan Morales Quiroga', specialty: 'Medicina General', is_active: true },
  { id: 'd-2', full_name: 'Justine Alitzel Zenil Jimenez', specialty: 'Medicina General', is_active: true },
  { id: 'd-3', full_name: 'Carlos Angel Hernandez Belmont', specialty: 'Medicina General', is_active: true },
  { id: 'd-4', full_name: 'Sailor Carolina Stephani Guillen Sanchez', specialty: 'Medicina General', is_active: true },
  { id: 'd-5', full_name: 'Abraham Alvarez Avila', specialty: 'Medicina General', is_active: true },
  { id: 'd-6', full_name: 'Angel Mikael Hernández León', specialty: 'Medicina General', is_active: true },
  { id: 'd-7', full_name: 'Leslie Ericka Delgado Najera', specialty: 'Medicina General', is_active: true },
  { id: 'd-8', full_name: 'José Antonio García Domínguez', specialty: 'Medicina General', is_active: true },
  { id: 'd-9', full_name: 'Alexis Garcia Lopez', specialty: 'Medicina General', is_active: true },
  { id: 'd-10', full_name: 'Mariana Rodriguez Peralta', specialty: 'Medicina General', is_active: true }
];

const demoAppointment = (fields) => ({
  duration_minutes: 30,
  shift: 'matutino',
  admission_type: 'consulta_externa',
  room_bed: null,
  payment_status: 'pagado',
  status: 'atendida',
  notes: '',
  created_at: new Date().toISOString(),
  ...fields
});

// ADMISIONES DEMO: hoy y días anteriores, para poder probar el corte semanal
const INITIAL_DEMO_APPOINTMENTS = [
  demoAppointment({
    id: 'a-1', patient_id: 'p-1', service_id: 's-1',
    doctor_name: 'Dra. Natziely López López', specialty: 'Medicina Familiar y Gerontología',
    appointment_date: getTodayString(), appointment_time: '09:00',
    room_bed: 'Consultorio 1', cost: 500.00, doctor_fee: 250.00,
    reason: 'Control mensual de presión arterial',
    notes: 'Recibo No. 1042 emitido en caja.'
  }),
  demoAppointment({
    id: 'a-2', patient_id: 'p-2', service_id: 's-6',
    doctor_name: 'Dr. César Domingo Iñiguez Anaya', specialty: 'Ortopedia y Traumatología',
    appointment_date: getTodayString(), appointment_time: '11:30', duration_minutes: 90,
    admission_type: 'cirugia_programada', room_bed: 'Quirófano 1 / Cama 104',
    cost: 18500.00, doctor_fee: 8000.00, payment_status: 'anticipo', status: 'confirmada',
    reason: 'Cirugía de meniscos rodilla derecha',
    notes: 'Anticipo de $9,000 liquidado. Saldo pendiente al alta.'
  }),
  demoAppointment({
    id: 'a-3', patient_id: 'p-3', service_id: 's-3',
    doctor_name: 'Dr. H. Jorge López Victoria', specialty: 'Medicina Interna',
    appointment_date: getTodayString(), appointment_time: '16:00', duration_minutes: 45,
    shift: 'vespertino', admission_type: 'hospitalizacion', room_bed: 'Habitación 205',
    cost: 2800.00, doctor_fee: 600.00, payment_status: 'pendiente', status: 'confirmada',
    reason: 'Ingreso hospitalario por cuadro asmático severo',
    notes: 'Pendiente cobro de depósito.'
  }),
  demoAppointment({
    id: 'a-4', patient_id: 'p-2', service_id: 's-2',
    doctor_name: 'Dr. César Domingo Iñiguez Anaya', specialty: 'Ortopedia y Traumatología',
    appointment_date: daysAgo(3), appointment_time: '10:00',
    cost: 850.00, doctor_fee: 450.00,
    reason: 'Valoración prequirúrgica de rodilla'
  }),
  demoAppointment({
    id: 'a-5', patient_id: 'p-1', service_id: 's-1',
    doctor_name: 'Dra. Natziely López López', specialty: 'Medicina Familiar y Gerontología',
    appointment_date: daysAgo(4), appointment_time: '12:30',
    cost: 500.00, doctor_fee: 250.00,
    reason: 'Revisión de estudios de laboratorio'
  }),
  demoAppointment({
    id: 'a-6', patient_id: 'p-3', service_id: 's-7',
    doctor_name: 'Dr. H. Jorge López Victoria', specialty: 'Medicina Interna',
    appointment_date: daysAgo(2), appointment_time: '18:40', shift: 'vespertino',
    admission_type: 'urgencias', cost: 1200.00, doctor_fee: 400.00, payment_status: 'pendiente',
    reason: 'Crisis asmática, nebulización y observación'
  }),
  demoAppointment({
    id: 'a-7', patient_id: 'p-2', service_id: 's-5',
    doctor_name: 'Dr. Ernesto Javier Palma Ramírez', specialty: 'Cirugía General',
    appointment_date: daysAgo(5), appointment_time: '08:30', duration_minutes: 60,
    admission_type: 'cirugia_programada', room_bed: 'Quirófano 2',
    cost: 7500.00, doctor_fee: 3000.00,
    reason: 'Resección de lipoma en espalda'
  }),
  demoAppointment({
    id: 'a-8', patient_id: 'p-1', service_id: 's-2',
    doctor_name: 'Dra. María Elena Cernas Romero', specialty: 'Cardiología',
    appointment_date: daysAgo(1), appointment_time: '15:00', shift: 'vespertino',
    cost: 850.00, doctor_fee: 450.00, payment_status: 'anticipo',
    reason: 'Valoración cardiológica por hipertensión'
  })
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
  let doctors = localStorage.getItem('elrosario_demo_doctors');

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

  if (!doctors) {
    localStorage.setItem('elrosario_demo_doctors', JSON.stringify(INITIAL_DEMO_DOCTORS));
    doctors = JSON.stringify(INITIAL_DEMO_DOCTORS);
    localStorage.setItem(DEMO_DOCTORS_VERSION_KEY, DEMO_DOCTORS_VERSION);
  } else if (localStorage.getItem(DEMO_DOCTORS_VERSION_KEY) !== DEMO_DOCTORS_VERSION) {
    // Catálogo guardado de una versión anterior: dejar activos solo los de la
    // plantilla actual. Los demás se desactivan (no se borran) para conservar historial.
    const activos = new Set(INITIAL_DEMO_DOCTORS.map(d => d.full_name.toLowerCase()));
    const guardados = JSON.parse(doctors).map(d => ({ ...d, is_active: activos.has(d.full_name.toLowerCase()) }));
    for (const d of INITIAL_DEMO_DOCTORS) {
      if (!guardados.some(g => g.full_name.toLowerCase() === d.full_name.toLowerCase())) {
        guardados.push({ ...d, id: `d-${Date.now()}-${Math.random().toString(36).slice(2)}` });
      }
    }
    doctors = JSON.stringify(guardados);
    localStorage.setItem('elrosario_demo_doctors', doctors);
    localStorage.setItem(DEMO_DOCTORS_VERSION_KEY, DEMO_DOCTORS_VERSION);
  }

  // Datos demo creados antes de la nómina: completar honorarios faltantes
  const parsedServices = JSON.parse(services);
  let migrated = false;
  for (const srv of parsedServices) {
    if (srv.doctor_fee === undefined) {
      const seed = INITIAL_DEMO_SERVICES.find(s => s.id === srv.id);
      srv.doctor_fee = seed ? seed.doctor_fee : 0;
      migrated = true;
    }
  }
  if (migrated) localStorage.setItem('elrosario_demo_services', JSON.stringify(parsedServices));

  return {
    doctors: JSON.parse(doctors),
    services: parsedServices,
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
// MÉDICOS (catálogo para captura y nómina)
// El nombre no se edita después de crearlo: la nómina agrupa por nombre.
// -----------------------------------------------------------------
export const fetchDoctors = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('doctors')
        .select('*')
        .order('full_name', { ascending: true });
      if (!error && data && data.length > 0) {
        recordar('doctors', data);
        return data;
      }
    } catch (e) {
      console.warn('Fallback a médicos locales:', e);
    }
    // Sin señal: los últimos médicos que se leyeron (nunca los de prueba)
    if (recordado('doctors')) return recordado('doctors');
    throw new Error('No se pudo leer el catálogo de médicos.');
  }
  return [...getLocalDemoData().doctors].sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'));
};

export const createDoctor = async (doctorData) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('doctors')
        .insert([doctorData])
        .select()
        .single();
      if (!error && data) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  const exists = demo.doctors.some(d => d.full_name.trim().toLowerCase() === doctorData.full_name.trim().toLowerCase());
  if (exists) return { success: false, error: 'Ya existe un médico con ese nombre.' };
  const newDoctor = { is_active: true, ...doctorData, id: `d-${globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)}` };
  demo.doctors.push(newDoctor);
  saveLocalDemoData('doctors', demo.doctors);
  return { success: true, data: newDoctor };
};

export const updateDoctor = async (doctorId, updatedFields) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('doctors')
        .update(updatedFields)
        .eq('id', doctorId)
        .select()
        .single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const demo = getLocalDemoData();
  demo.doctors = demo.doctors.map(d => d.id === doctorId ? { ...d, ...updatedFields } : d);
  saveLocalDemoData('doctors', demo.doctors);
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
    doctor_fee: Number(appointmentData.doctor_fee) || 0,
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
