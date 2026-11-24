// ================================================================
// Captura de consultas para la nómina de médicos
// Folio (lo escribe recepción), fecha, paciente, médico, tipo de pago
// y extras (programación de cirugía, puntos de sutura).
//
// Reglas:
// - Consulta general o nocturna: la decide la hora (nocturna de 20:00 a 07:59).
// - Puntos de sutura: monto por punto (55 por omisión), de 1 a 25 puntos.
// - Con 3 o más puntos de sutura no se paga la consulta general/nocturna.
// - Los montos se congelan al capturar.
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

/** Tipos de pago, en el orden en que aparecen en la captura. */
export const TIPOS_PAGO = ['general', 'nocturna', 'hospitalizacion', 'cirugia_programada', 'ingreso_programado', 'corta_estancia'];

export const TIPO_LABELS = {
  general: 'Consulta general',
  nocturna: 'Consulta nocturna',
  hospitalizacion: 'Hospitalización',
  cirugia_programada: 'Cirugía programada',
  ingreso_programado: 'Ingreso programado',
  corta_estancia: 'Corta estancia',
};

export const VISITA_LABELS = { primera_vez: 'Primera vez', subsecuente: 'Subsecuente' };

export const isConsulta = (tipo) => tipo === 'general' || tipo === 'nocturna';

export const MAX_PUNTOS_SUTURA = 25;
export const PUNTOS_SIN_CONSULTA = 3;

/** Conceptos con monto configurable en Nómina > Honorarios. */
export const CONCEPTOS = [
  ...TIPOS_PAGO,
  'programacion_cirugia',
  'punto_sutura',
  'procedimiento',
];

export const CONCEPTO_LABELS = {
  ...TIPO_LABELS,
  programacion_cirugia: 'Programación de cirugía',
  punto_sutura: 'Punto de sutura (por punto)',
  procedimiento: 'Procedimientos (monto base)',
};

// Montos iniciales. Consulta general/nocturna y punto de sutura son los reales de la clínica;
// el resto son ejemplos del modo demo (en Supabase arrancan en 0).
const DEFAULT_FEES = {
  general: 125,   // precio real indicado por la clínica
  nocturna: 150,  // precio real indicado por la clínica
  hospitalizacion: 600,
  cirugia_programada: 3000,
  ingreso_programado: 500,
  corta_estancia: 400,
  programacion_cirugia: 300,
  punto_sutura: 55,
  procedimiento: 350,
};

/**
 * Calcula el pago al médico.
 * baseManual: monto escrito a mano para el tipo de pago (null = el configurado).
 */
export const calcularPago = ({ tipo, fees, programacion = false, puntos = 0, baseManual = null, procedimiento = false, procedimientoManual = null }) => {
  const n = Math.max(0, Math.min(MAX_PUNTOS_SUTURA, Number(puntos) || 0));
  const anulaConsulta = isConsulta(tipo) && n >= PUNTOS_SIN_CONSULTA;
  const baseSugerida = anulaConsulta ? 0 : (Number(fees?.[tipo]) || 0);
  const base = baseManual !== null && baseManual !== undefined && baseManual !== '' ? Number(baseManual) : baseSugerida;
  const montoProgramacion = programacion ? (Number(fees?.programacion_cirugia) || 0) : 0;
  const montoSutura = n * (Number(fees?.punto_sutura) || 0);
  const procedimientoSugerido = Number(fees?.procedimiento) || 0;
  const montoProcedimiento = !procedimiento ? 0
    : (procedimientoManual !== null && procedimientoManual !== undefined && procedimientoManual !== '' ? Number(procedimientoManual) : procedimientoSugerido);
  return {
    puntos: n,
    anulaConsulta,
    baseSugerida,
    base,
    montoProgramacion,
    montoSutura,
    procedimientoSugerido,
    montoProcedimiento,
    total: base + montoProgramacion + montoSutura + montoProcedimiento,
  };
};

/** Total pagado al médico por una consulta guardada (compatible con registros anteriores). */
export const totalDe = (c) => {
  if (c.total !== undefined && c.total !== null && c.total !== '') return Number(c.total) || 0;
  return (Number(c.honorario) || 0) + (Number(c.monto_programacion) || 0) + (Number(c.monto_sutura) || 0) + (Number(c.monto_procedimiento) || 0);
};

/** Descripción corta de los extras: "Programación de cirugía, 4 puntos de sutura". */
export const extrasDe = (c) => {
  const parts = [];
  if (c.programacion_cirugia) parts.push('Programación de cirugía');
  const p = Number(c.puntos_sutura) || 0;
  if (p > 0) parts.push(`${p} ${p === 1 ? 'punto' : 'puntos'} de sutura`);
  if (c.procedimiento) parts.push('Procedimientos');
  return parts.join(', ');
};

const pad = (n) => String(n).padStart(2, '0');
const isoDaysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const demoRow = (c) => {
  const pago = calcularPago({ tipo: c.tipo, fees: DEFAULT_FEES, programacion: c.programacion_cirugia, puntos: c.puntos_sutura, procedimiento: c.procedimiento });
  return {
    programacion_cirugia: false,
    puntos_sutura: 0,
    procedimiento: false,
    visita: 'primera_vez',
    ...c,
    monto_procedimiento: pago.montoProcedimiento,
    honorario: pago.base,
    monto_programacion: pago.montoProgramacion,
    monto_sutura: pago.montoSutura,
    total: pago.total,
  };
};

// Datos demo: algunas consultas de la semana pasada y de hoy
const seedDemo = () => [
  { folio: 'A-1001', fecha: isoDaysAgo(6), hora: '10:15', paciente: 'Valentina Reyes Gómez', visita: 'subsecuente', doctor_name: 'Dra. Natziely López López', tipo: 'general' },
  { folio: 'A-1002', fecha: isoDaysAgo(6), hora: '22:40', paciente: 'Jorge Luis Hernández', doctor_name: 'Dr. H. Jorge López Victoria', tipo: 'nocturna', puntos_sutura: 4 },
  { folio: 'A-1003', fecha: isoDaysAgo(5), hora: '12:05', paciente: 'Carlos Eduardo Mendoza', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'general', programacion_cirugia: true },
  { folio: 'A-1004', fecha: isoDaysAgo(4), hora: '02:30', paciente: 'Mariana Torres Silva', doctor_name: 'Dr. H. Jorge López Victoria', tipo: 'nocturna' },
  { folio: 'A-1005', fecha: isoDaysAgo(3), hora: '17:50', paciente: 'Rosa María Gutiérrez', visita: 'subsecuente', doctor_name: 'Dra. Natziely López López', tipo: 'general', puntos_sutura: 2, procedimiento: true },
  { folio: 'A-1006', fecha: isoDaysAgo(2), hora: '09:15', paciente: 'Luis Ángel Pacheco', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'cirugia_programada' },
  { folio: 'A-1007', fecha: isoDaysAgo(0), hora: '09:20', paciente: 'Fernanda Ruiz Castro', doctor_name: 'Dr. César Domingo Iñiguez Anaya', tipo: 'general' },
].map((c, i) => ({ ...demoRow(c), id: `c-${i + 1}`, created_at: new Date().toISOString() }));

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
  if (fields.total !== undefined) allowed.total = Number(fields.total) || 0;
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
        const fees = Object.fromEntries(CONCEPTOS.map(k => [k, 0]));
        fees.punto_sutura = DEFAULT_FEES.punto_sutura;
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
  const clean = Object.fromEntries(CONCEPTOS.map(k => [k, Math.max(0, Number(fees[k]) || 0)]));
  const client = getClient();
  if (client) {
    try {
      const { error } = await client
        .from('honorarios')
        .upsert(CONCEPTOS.map(k => ({ tipo: k, monto: clean[k] })), { onConflict: 'tipo' });
      if (!error) return { success: true, data: clean };
      return { success: false, error: error.message };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  localStorage.setItem(FEES_KEY, JSON.stringify(clean));
  return { success: true, data: clean };
};
