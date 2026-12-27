/**
 * Pacientes dictados que aún no se guardan. Van en sessionStorage: sobreviven a cambiar de
 * pantalla o a que el teléfono recargue la página, y se borran al cerrar la pestaña o la sesión.
 */
const LOTE_KEY = 'elrosario_lote_dictado';

export const loteGuardado = () => {
  try {
    const lote = JSON.parse(sessionStorage.getItem(LOTE_KEY) || '[]');
    return Array.isArray(lote) ? lote.filter(f => f?.id && f.d) : [];
  } catch { return []; }
};

export const recordarLote = (lote) => {
  try {
    if (lote.length) sessionStorage.setItem(LOTE_KEY, JSON.stringify(lote));
    else sessionStorage.removeItem(LOTE_KEY);
  } catch { /* sin almacenamiento: la lista dura mientras esté abierta la pantalla */ }
};
