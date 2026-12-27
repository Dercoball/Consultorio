/**
 * Fecha en que se atendió al paciente. En la clínica se captura otro día, así que nunca se
 * supone que es hoy: se elige una vez y se queda para las siguientes capturas y dictados.
 */
import { toISODate } from './payroll';

const FECHA_KEY = 'elrosario_fecha_captura';
const VIGENCIA = 24 * 60 * 60 * 1000;

/**
 * La fecha elegida ({ fecha, t: última vez que se usó }) si todavía sirve; si no, '' y hay que
 * elegirla otra vez. Se olvida a las 24 h sin usarse, y "hoy" al cambiar el día: con la página
 * abierta en el teléfono, el "hoy" de ayer ya no es hoy.
 */
export const fechaVigente = (elegida, ahora = new Date()) => {
  if (!elegida || !/^\d{4}-\d{2}-\d{2}$/.test(elegida.fecha)) return '';
  const hoy = toISODate(ahora);
  const usada = toISODate(new Date(elegida.t));
  if (elegida.fecha > hoy || !(ahora.getTime() - elegida.t < VIGENCIA)) return '';
  return elegida.fecha === usada && usada !== hoy ? '' : elegida.fecha;
};

export const fechaRecordada = () => {
  try { return JSON.parse(localStorage.getItem(FECHA_KEY) || 'null'); } catch { return null; }
};

export const recordarFecha = (elegida) => {
  try {
    if (elegida) localStorage.setItem(FECHA_KEY, JSON.stringify(elegida));
    else localStorage.removeItem(FECHA_KEY);
  } catch { /* sin almacenamiento: solo dura mientras esté abierta la página */ }
};
