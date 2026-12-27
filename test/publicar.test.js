import { expect, test } from 'vitest';
import { variablesFaltantes } from '../scripts/revisar_env.mjs';

const completo = { VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: 'x', VITE_CLAVE_LOGIN: 'y' };

test('no deja publicar con el .env incompleto', () => {
  expect(variablesFaltantes(completo)).toEqual([]);
  expect(variablesFaltantes({ ...completo, VITE_CLAVE_LOGIN: '' })).toEqual(['VITE_CLAVE_LOGIN']);
  expect(variablesFaltantes({ ...completo, VITE_SUPABASE_URL: 'abc' })).toEqual(['VITE_SUPABASE_URL']);
  expect(variablesFaltantes({})).toHaveLength(3);
});
