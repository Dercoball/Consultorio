import { beforeEach, describe, expect, test, vi } from 'vitest';

const estado = vi.hoisted(() => ({ client: null }));
vi.mock('../src/lib/supabase', () => ({ getClient: () => estado.client }));

const { calcularPago, construirConsulta, DEFAULT_FEES, totalDe, TIPOS_PAGO, SIN_PAGO, vaEnHojaDiaria, fetchConsultas, fetchTurnos, fetchAjustes, fetchRoles, fetchPendientes } = await import('../src/lib/consultas.js');
const { buildWeeklyPayroll, lineasDeConsulta, mondayOf, weekRange } = await import('../src/lib/payroll.js');
const { buildNominaWorkbook } = await import('../src/lib/nominaExcel.js');

const registro = (x) => ({
  id: Math.random().toString(36), ...construirConsulta({
    folio: '1', fecha: '2026-12-23', hora: '23:30', paciente: 'X', sexo: 'F', edad: '30', doctor_name: 'Ana', visita: 'primera_vez',
    tipo: 'general', fees: DEFAULT_FEES, programacion: false, puntos: 0, procedimientos: [], diasHosp: 0, ...x,
  }),
});

describe('pago', () => {
  test('la hora no cambia el tipo ni el monto', () => {
    expect(registro({ hora: '23:30' })).toMatchObject({ tipo: 'general', total: 125 });
    expect(registro({ hora: '10:00', tipo: 'nocturna' })).toMatchObject({ tipo: 'nocturna', total: 150 });
  });
  test('desde 5 puntos no se paga la consulta', () => {
    expect(calcularPago({ tipo: 'general', fees: DEFAULT_FEES, puntos: 4 }).total).toBe(125 + 4 * 55);
    expect(calcularPago({ tipo: 'general', fees: DEFAULT_FEES, puntos: 5 }).total).toBe(5 * 55);
    expect(calcularPago({ tipo: 'corta_estancia', fees: DEFAULT_FEES, puntos: 5 }).total).toBe(180 + 5 * 55);
  });
});

test('la nómina suma exactamente lo que se guardó, con cualquier tipo y extras', async () => {
  const consultas = [...TIPOS_PAGO, SIN_PAGO].flatMap(tipo => [0, 3, 6].flatMap(puntos => [0, 2].map(diasHosp => registro({
    tipo, puntos, diasHosp, procedimientos: puntos ? ['ferula', { clave: 'otro', nombre: 'CURACION', monto: '70' }] : [], programacion: diasHosp > 0, programacionMonto: 600,
  }))));
  for (const c of consultas) expect(lineasDeConsulta(c).reduce((s, l) => s + l.monto, 0)).toBe(totalDe(c));
  const turnos = [{ id: 't', fecha: '2026-12-27', doctor_name: 'Ana', tipo: 'turno_24h', monto: 300 }];
  const fuera = registro({ fecha: '2026-12-28' });
  const nomina = buildWeeklyPayroll([...consultas, fuera], turnos, '2026-12-21', [], [{ semana: '2026-12-21', doctor_name: 'Ana', monto: -50 }]);
  const esperado = consultas.reduce((s, c) => s + totalDe(c), 0) + 300 - 50;
  expect(nomina.doctors).toHaveLength(1);
  expect(nomina.doctors[0].total).toBe(esperado);

  // Y el Excel trae el mismo total
  const { default: ExcelJS } = await import('exceljs');
  const ws = (await buildNominaWorkbook(ExcelJS, nomina.doctors[0], '2026-12-21')).worksheets[0];
  let total;
  ws.eachRow((row) => { if (row.getCell('F').value === 'TOTAL') total = row.getCell('H').value.result; });
  expect(total).toBe(esperado);
});

test('semana de lunes a domingo, también en fin de año', () => {
  expect(mondayOf('2026-12-27')).toBe('2026-12-21');
  expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  expect(weekRange('2026-12-28').end).toBe('2027-01-03');
});

test('fuera de la hoja diaria', () => {
  expect(['cirugia_programada', 'ingreso_programado', SIN_PAGO].some(tipo => vaEnHojaDiaria({ tipo }))).toBe(false);
  expect(vaEnHojaDiaria({ tipo: 'nocturna' })).toBe(true);
});

describe('leer de la base', () => {
  /** Consulta simulada: encadena filtros y al final responde. */
  const cliente = (responder) => ({
    from: (tabla) => {
      const q = { desde: 0 };
      const proxy = new Proxy(q, {
        get: (_, k) => {
          if (k === 'then') return (ok, no) => Promise.resolve(responder(tabla, q)).then(ok, no);
          return (...a) => { if (k === 'range') [q.desde, q.hasta] = a; return proxy; };
        },
      });
      return proxy;
    },
  });
  beforeEach(() => { estado.client = null; });

  test('si falla, avisa: nunca regresa una lista vacía', async () => {
    estado.client = cliente(() => ({ data: null, error: { message: 'Failed to fetch' } }));
    for (const leer of [() => fetchConsultas('a', 'b'), () => fetchTurnos('a', 'b'), () => fetchAjustes('a'), () => fetchRoles('a'), () => fetchPendientes()]) {
      await expect(leer()).rejects.toThrow(/No se pudieron leer/);
    }
  });
  test('trae todo aunque pase de 1000 registros', async () => {
    const todas = Array.from({ length: 2300 }, (_, i) => ({ id: String(i), fecha: '2026-12-23', folio: String(i) }));
    estado.client = cliente((_, q) => ({ data: todas.slice(q.desde, q.hasta + 1), error: null }));
    expect(await fetchConsultas('a', 'b')).toHaveLength(2300);
  });
});
