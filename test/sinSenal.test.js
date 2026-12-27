import { beforeEach, expect, test, vi } from 'vitest';

const base = vi.hoisted(() => ({ filas: [], modo: 'ok', client: null }));
vi.mock('../src/lib/supabase', () => ({ getClient: () => base.client }));

const almacen = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => almacen.get(k) ?? null,
  setItem: (k, v) => { if (base.lleno) throw new Error('QuotaExceededError'); almacen.set(k, v); },
  removeItem: (k) => almacen.delete(k),
});
vi.stubGlobal('window', new EventTarget());
vi.stubGlobal('navigator', { onLine: true });

const { guardarConsulta, enviarPorEnviar, porEnviar } = await import('../src/lib/sinSenal.js');

const insertar = async (d) => {
  if (base.modo === 'sin señal') return { data: null, error: { message: 'Failed to fetch' } };
  if (base.modo === 'regla') return { data: null, error: { code: '23514', message: 'violates check constraint' } };
  if (base.filas.some(f => f.id === d.id)) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "consultas_pkey"' } };
  base.filas.push(d);
  if (base.modo === 'se pierde la respuesta') return { data: null, error: { message: 'Load failed' } };
  return { data: d, error: null };
};
beforeEach(() => {
  almacen.clear();
  Object.assign(base, {
    filas: [], modo: 'ok', lleno: false,
    client: { auth: { getSession: async () => ({}) }, from: () => ({ insert: ([d]) => ({ select: () => ({ single: () => insertar(d) }) }) }) },
  });
});
const registro = { folio: '1', paciente: 'Ana', fecha: '2026-12-23', hora: '10:00', doctor_name: 'X' };

test('sin señal se queda en el teléfono y se envía una sola vez', async () => {
  base.modo = 'sin señal';
  expect(await guardarConsulta(registro)).toMatchObject({ success: true, enTelefono: true });
  expect(await enviarPorEnviar()).toBe(0);
  expect(porEnviar()).toHaveLength(1);
  base.modo = 'ok';
  expect(await enviarPorEnviar()).toBe(1);
  expect(base.filas).toHaveLength(1);
  expect(porEnviar()).toHaveLength(0);
});

test('si se guardó pero se perdió la respuesta, no se duplica', async () => {
  base.modo = 'se pierde la respuesta';
  await guardarConsulta(registro);
  base.modo = 'ok';
  expect(await enviarPorEnviar()).toBe(1);
  expect(base.filas).toHaveLength(1);
});

test('dos pacientes con los mismos datos a la misma hora se guardan los dos', async () => {
  base.modo = 'sin señal';
  await guardarConsulta(registro);
  await guardarConsulta({ ...registro, folio: '2' });
  base.modo = 'ok';
  await enviarPorEnviar();
  expect(base.filas.map(f => f.folio)).toEqual(['1', '2']);
});

test('un error de datos se muestra, no se esconde en el teléfono', async () => {
  base.modo = 'regla';
  expect((await guardarConsulta(registro)).success).toBe(false);
  expect(porEnviar()).toHaveLength(0);
});

test('sin señal y sin espacio: dice que NO se guardó', async () => {
  base.modo = 'sin señal';
  base.lleno = true;
  const res = await guardarConsulta(registro);
  expect(res.success).toBe(false);
  expect(res.error).toMatch(/no dejó guardar/);
});
