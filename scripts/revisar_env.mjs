/**
 * Variables del .env que faltan o están mal para publicar. Sin ellas la app
 * publicada abre en modo de prueba o nadie puede entrar.
 */
export const variablesFaltantes = (env) => [
  !/^https:\/\/[^/]+\.supabase\.co\/?$/.test(env.VITE_SUPABASE_URL || '') && 'VITE_SUPABASE_URL',
  !(env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY) && 'VITE_SUPABASE_ANON_KEY',
  !env.VITE_CLAVE_LOGIN && 'VITE_CLAVE_LOGIN',
].filter(Boolean);
