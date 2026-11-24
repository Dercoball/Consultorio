// ================================================================
// Captura de consultas para la nómina de médicos
// Folio (lo escribe recepción), fecha, paciente, médico y tipo.
// Tipo: nocturna de 20:00 a 07:59, general el resto del día.
// El honorario se congela al capturar según el monto vigente del tipo.
// ================================================================
import { getClient } from './supabase';

const DEMO_KEY = 'elrosario_demo_consultas';
const FEES_KEY = 'elrosario_demo_honorarios';

export const NIGHT_START = 20; // 20:00
export const NIGHT_END = 8;    // hasta 07:59

/** 'nocturna' si la hora (HH:MM) cae entre 20:00 y 07:59; si no, 'general'. */
export const detectTipo = (hhmm) => {
  const hour = Number(String(hhmm).slice(0, 2));
  return hour >= NIGHT_START || hour < NIGHT_END ? 'nocturna' : 'general';
};

export const TIPO_LABELS = { general: 'General', nocturna: 'Nocturna' };

const DEFAULT_FEES = { general: 250, nocturna: 400 };

const pad = (n) => String(n).padStart(2, '0');
const isoDaysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Datos demo: algunas consultas de la semana pasada y de hoy
const seedDemo = () => [
  { folio: 'A-1001', fecha: isoDaysAgo(6), hora: '10:15', paciente: 'Valentina Reyes Gómez', doctor_name: 'Dra. Natziely López López', tipo: 'general', honorario: 250 },
  { folio: 'A-1002', fecha: isoDaysAgo(6), hora: '22:40', paciente: 'Jorge Luis Hernández', doctor_name: 'Dr. H. Jorge López Victoria', tipo: 'nocturna', honorario: 400 },
  { folio: 'A-1003', fecha: isoDaysAgo(5), hora: '12:05', paciente: 'Carlos Eduardo Mendoza', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'general', honorario: 250 },
  { folio: 'A-1004', fecha: isoDaysAgo(4), hora: '02:30', paciente: 'Mariana Torres Silva', doctor_name: 'Dr. H. Jorge López Victoria', tipo: 'nocturna', honorario: 400 },
  { folio: 'A-1005', fecha: isoDaysAgo(3), hora: '17:50', paciente: 'Rosa María Gutiérrez', doctor_name: 'Dra. Natziely López López', tipo: 'general', honorario: 250 },
  { folio: 'A-1006', fecha: isoDaysAgo(2), hora: '21:15', paciente: 'Luis Ángel Pacheco', doctor_name: 'Dra. Natziely López López', tipo: 'nocturna', honorario: 400 },
  { folio: 'A-1007', fecha: isoDaysAgo(0), hora: '09:20', paciente: 'Fernanda Ruiz Castro', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'general', honorario: 250 },
].map((c, i) => ({ ...c, id: `c-${i + 1}`, created_at: new Date().toISOString() }));

const readDemo = () => {
  const raw = localStorage.getItem(DEMO_KEY);
  if (raw) return JSON.parse(raw);
  const seeded = seedDemo();
  localStorage.setItem(DEMO_KEY, JSON.stringify(seeded));
  return seeded;
};
const writeDemo = (rows) => localStorage.setItem(DEMO_KEY, JSON.stringify(rows));

const sortByFechaHora = (a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora);

// ---------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------
/** Consultas entre dos fechas (YYYY-MM-DD, inclusivas). */
export const fetchConsultas = async (desde, hasta) => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('consultas')
        .select('*')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true });
      if (!error && data) return data;
      if (error) console.warn('Fallback a consultas locales:', error.message);
    } catch (e) {
      console.warn('Fallback a consultas locales:', e);
    }
  }
  return readDemo().filter(c => c.fecha >= desde && c.fecha <= hasta).sort(sortByFechaHora);
};

export const createConsulta = async (consulta) => {
  const folio = consulta.folio.trim();
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('consultas').insert([{ ...consulta, folio }]).select().single();
      if (!error && data) return { success: true, data };
      if (error?.code === '23505') return { success: false, error: `El folio ${folio} ya está capturado.` };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const rows = readDemo();
  if (rows.some(c => c.folio.toLowerCase() === folio.toLowerCase())) {
    return { success: false, error: `El folio ${folio} ya está capturado.` };
  }
  const nueva = { ...consulta, folio, id: `c-${Date.now()}`, created_at: new Date().toISOString() };
  rows.push(nueva);
  writeDemo(rows);
  return { success: true, data: nueva };
};

/** Corrige tipo y/o honorario de una consulta ya capturada. */
export const updateConsulta = async (id, fields) => {
  const allowed = {};
  if (fields.tipo !== undefined) allowed.tipo = fields.tipo;
  if (fields.honorario !== undefined) allowed.honorario = Number(fields.honorario) || 0;
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('consultas').update(allowed).eq('id', id).select().single();
      if (!error) return { success: true, data };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  const rows = readDemo().map(c => (c.id === id ? { ...c, ...allowed } : c));
  writeDemo(rows);
  return { success: true, data: rows.find(c => c.id === id) };
};

export const deleteConsulta = async (id) => {
  const client = getClient();
  if (client) {
    try {
      const { error } = await client.from('consultas').delete().eq('id', id);
      if (!error) return { success: true };
      return { success: false, error: error?.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  writeDemo(readDemo().filter(c => c.id !== id));
  return { success: true };
};

// ---------------------------------------------------------------
// Honorarios por tipo (iguales para todos los médicos)
// ---------------------------------------------------------------
export const fetchHonorarios = async () => {
  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client.from('honorarios').select('tipo, monto');
      if (!error && data && data.length) {
        const fees = { ...DEFAULT_FEES };
        for (const row of data) fees[row.tipo] = Number(row.monto);
        return fees;
      }
    } catch (e) {
      console.warn('Fallback a honorarios locales:', e);
    }
  }
  const raw = localStorage.getItem(FEES_KEY);
  return raw ? { ...DEFAULT_FEES, ...JSON.parse(raw) } : { ...DEFAULT_FEES };
};

export const saveHonorarios = async (fees) => {
  const clean = { general: Number(fees.general) || 0, nocturna: Number(fees.nocturna) || 0 };
  const client = getClient();
  if (client) {
    try {
      const { error } = await client
        .from('honorarios')
        .upsert([{ tipo: 'general', monto: clean.general }, { tipo: 'nocturna', monto: clean.nocturna }], { onConflict: 'tipo' });
      if (!error) return { success: true, data: clean };
      return { success: false, error: error.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  localStorage.setItem(FEES_KEY, JSON.stringify(clean));
  return { success: true, data: clean };
};
