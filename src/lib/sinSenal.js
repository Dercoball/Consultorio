/**
 * Mala señal en el hospital: lo que se captura sin internet se guarda en el teléfono
 * ("por enviar") y se manda solo en cuanto hay señal.
 */
import { getClient } from './supabase';
import { createConsulta } from './consultas';

const COLA_KEY = 'elrosario_por_enviar';
const EVENTO = 'por-enviar'; // cambió la cola (para refrescar el aviso)
export const EVENTO_ENVIADOS = 'por-enviar-enviados'; // se enviaron registros (para recargar listas)
const ESPERA_MS = 12000; // con señal muy mala una petición puede colgarse: se deja de esperar

// ---- Errores de red ----

/** El error es de conexión (no de datos): vale la pena guardar en el teléfono y reintentar. */
export const esErrorDeRed = (error) => (typeof navigator !== 'undefined' && navigator.onLine === false)
  || /failed to fetch|load failed|network|fetch|sin señal|timeout|tardó/i.test(String(error?.message ?? error ?? ''));

const conLimite = (promesa) => Promise.race([
  promesa,
  new Promise(resolve => { setTimeout(() => resolve({ success: false, error: 'La conexión tardó demasiado (sin señal)' }), ESPERA_MS); }),
]);

// ---- Cola "por enviar" ----

export const porEnviar = () => {
  try { return JSON.parse(localStorage.getItem(COLA_KEY) || '[]'); } catch { return []; }
};
const guardarCola = (cola) => {
  localStorage.setItem(COLA_KEY, JSON.stringify(cola));
  window.dispatchEvent(new Event(EVENTO));
};
export const alCambiarCola = (fn) => {
  window.addEventListener(EVENTO, fn);
  return () => window.removeEventListener(EVENTO, fn);
};

const encolar = (datos) => {
  const cola = porEnviar();
  cola.push({ id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, datos, error: null });
  try {
    guardarCola(cola);
  } catch {
    return { success: false, error: 'No hay señal y el teléfono no dejó guardar el registro (sin espacio o navegación privada). No cierres esta pantalla; intenta de nuevo cuando haya señal.' };
  }
  return { success: true, data: datos, enTelefono: true };
};

/** UUID para un registro nuevo. */
export const nuevoId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

/**
 * Guarda un registro nuevo. Sin señal (o si la conexión se cuelga) se queda en el
 * teléfono y se envía después; la captura sigue como si nada.
 */
export const guardarConsulta = async (registro) => {
  // El id se decide aquí: si la señal falla y se reintenta, la base reconoce que es el mismo registro
  const datos = { id: nuevoId(), ...registro };
  if (!getClient()) return createConsulta(datos); // modo demo: todo es local
  if (navigator.onLine !== false) {
    const res = await conLimite(createConsulta(datos));
    if (res.success || !esErrorDeRed(res.error)) return res;
  }
  return encolar(datos);
};

/** ¿Ya llegó? Solo para los que se guardaron en el teléfono antes de que llevaran su propio id. */
const yaEsta = async (client, d) => {
  const { data, error } = await client.from('consultas').select('id')
    .eq('fecha', d.fecha).eq('hora', d.hora).eq('paciente', d.paciente).eq('doctor_name', d.doctor_name).limit(1);
  if (error) throw error;
  return data.length > 0;
};

let enviando = false;

/** Manda lo que está por enviar. Devuelve cuántos se enviaron. */
export const enviarPorEnviar = async () => {
  const client = getClient();
  if (enviando || !client || navigator.onLine === false || !porEnviar().length) return 0;
  enviando = true;
  let enviados = 0;
  try {
    await client.auth.getSession(); // renueva la sesión si venció mientras no había señal
    for (const item of porEnviar()) {
      let res;
      try {
        res = (!item.datos.id && await yaEsta(client, item.datos)) ? { success: true } : await conLimite(createConsulta(item.datos));
      } catch (e) {
        res = { success: false, error: e.message };
      }
      if (!res.success && esErrorDeRed(res.error)) break; // se fue la señal otra vez: luego se sigue
      const cola = porEnviar();
      if (res.success) {
        enviados++;
        guardarCola(cola.filter(x => x.id !== item.id));
      } else {
        guardarCola(cola.map(x => (x.id === item.id ? { ...x, error: res.error || 'No se pudo enviar.' } : x)));
      }
    }
  } finally {
    enviando = false;
  }
  if (enviados) window.dispatchEvent(new CustomEvent(EVENTO_ENVIADOS, { detail: enviados }));
  return enviados;
};

/** Cambia el folio de uno que no se pudo enviar y lo reintenta. */
export const cambiarFolio = (id, folio) => {
  guardarCola(porEnviar().map(x => (x.id === id ? { ...x, datos: { ...x.datos, folio }, error: null } : x)));
  return enviarPorEnviar();
};

export const descartar = (id) => guardarCola(porEnviar().filter(x => x.id !== id));
