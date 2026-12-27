import { expect, test, vi } from 'vitest';

vi.mock('../src/lib/supabase', () => ({ getClient: () => null }));
const { fechaVigente } = await import('../src/lib/fechaCaptura.js');

const en = (s) => new Date(s);
const elegida = (fecha, cuando) => ({ fecha, t: en(cuando).getTime() });

test('sin elegir no supone que es hoy', () => {
  expect(fechaVigente(null)).toBe('');
  expect(fechaVigente({})).toBe('');
});
test('la de un día anterior se queda mientras se use, aunque pase la medianoche', () => {
  expect(fechaVigente(elegida('2026-12-23', '2026-12-26T23:50:00'), en('2026-12-27T00:30:00'))).toBe('2026-12-23');
  expect(fechaVigente(elegida('2026-12-23', '2026-12-26T10:00:00'), en('2026-12-27T11:00:00'))).toBe('');
});
test('"hoy" deja de valer al cambiar el día', () => {
  const e = elegida('2026-12-26', '2026-12-26T20:00:00');
  expect(fechaVigente(e, en('2026-12-26T23:59:00'))).toBe('2026-12-26');
  expect(fechaVigente(e, en('2026-12-27T00:01:00'))).toBe('');
});
