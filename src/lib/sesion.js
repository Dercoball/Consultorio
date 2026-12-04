import { getClient } from './supabase';
import { recordar, recordado } from './recordar';

/**
 * Roles de la app. El filtro de datos lo hace Supabase (RLS, ver
 * supabase_usuarios.sql); aquí solo se decide qué pantallas se muestran.
 */
export const ROL_LABELS = {
  admin: 'Administración',
  recepcion: 'Recepción',
  medico: 'Médico',
};

/** Pantallas por rol, en el orden de la barra. */
export const TABS_POR_ROL = {
  admin: ['captura', 'nomina', 'hoja'],
  recepcion: ['captura'],
  medico: ['captura', 'nomina', 'hoja'],
};

export const tabsDe = (user) => TABS_POR_ROL[user?.rol] || [];

/**
 * DEMO: entrar solo con el usuario. La app usa por dentro la contraseña de
 * prueba que tienen todas las cuentas, así la sesión sigue siendo de
 * Supabase y la base sigue filtrando por rol y médico. Cualquiera que sepa
 * un usuario puede entrar: poner en false (y cambiar las contraseñas)
 * antes de usar la app con datos reales.
 */
export const LOGIN_SIN_CONTRASENA = true;
// Viene del .env (VITE_CLAVE_LOGIN), no del código; sin ella se usa la de pruebas locales
export const CONTRASENA_DEMO = import.meta.env.VITE_CLAVE_LOGIN || '123456';

/** Las cuentas se crean como usuario@elrosario.local; se puede entrar solo con el usuario. */
export const DOMINIO_USUARIOS = 'elrosario.local';
export const emailDeUsuario = (texto) => {
  const t = String(texto || '').trim().toLowerCase();
  return t.includes('@') ? t : `${t}@${DOMINIO_USUARIOS}`;
};

/**
 * Usuario de la app a partir de la sesión de Supabase y su perfil. null si no tiene perfil;
 * undefined si no se pudo revisar (sin señal y sin perfil recordado).
 */
export const usuarioDeSesion = async (authUser) => {
  const client = getClient();
  if (!client || !authUser) return null;
  const { data, error } = await client
    .from('perfiles')
    .select('usuario, nombre, rol, doctor_name')
    .eq('user_id', authUser.id)
    .maybeSingle();
  // Sin señal: el perfil de la última vez, para que la app abra en la guardia
  if (error) return recordado(`perfil_${authUser.id}`) ?? undefined;
  if (!data) return null;
  const usuario = {
    id: authUser.id,
    name: data.nombre,
    email: data.usuario,
    rol: data.rol,
    role: ROL_LABELS[data.rol] || 'Personal',
    doctor_name: data.doctor_name || null,
  };
  recordar(`perfil_${authUser.id}`, usuario);
  return usuario;
};

/** Usuarios para probar sin base de datos. */
export const DEMO_USERS = {
  admin: { id: 'demo-admin', name: 'Administración', email: 'admin', rol: 'admin', role: ROL_LABELS.admin, doctor_name: null },
  recepcion: { id: 'demo-recepcion', name: 'Recepción', email: 'recepcion', rol: 'recepcion', role: ROL_LABELS.recepcion, doctor_name: null },
  medico: { id: 'demo-medico', name: 'Jonathan Morales Quiroga', email: 'jonathan.morales', rol: 'medico', role: ROL_LABELS.medico, doctor_name: 'Jonathan Morales Quiroga' },
};
