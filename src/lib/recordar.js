/**
 * Lo último que se leyó de la base (médicos, precios, diagnósticos, perfil), guardado
 * en el teléfono: sin señal la app abre y captura con estos datos.
 */
export const recordar = (clave, valor) => {
  try { localStorage.setItem(`elrosario_rec_${clave}`, JSON.stringify(valor)); } catch { /* sin espacio */ }
};

export const recordado = (clave) => {
  try { return JSON.parse(localStorage.getItem(`elrosario_rec_${clave}`) || 'null'); } catch { return null; }
};
