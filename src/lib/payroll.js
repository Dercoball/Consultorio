// ================================================================
// Nómina semanal de médicos
// Formato tomado de la nómina real de la clínica ("NOMINA SEMANAL"):
// secciones CONSULTAS, CORTA ESTANCIA, INGRESOS, CIRUGIAS y TURNOS,
// cada una con su SUBTOTAL, y un TOTAL al final.
// Semana de lunes a domingo; un Excel por médico.
// ================================================================
import {
  TIPOS_PAGO, SERVICIO_NOMINA, isConsulta, totalDe, procedimientosGuardados,
  turnoInfo, guardiaDeTurno, turnoDescripcion, rolDeTurno, rolNombre, esPendiente, PUNTOS_SIN_CONSULTA, compararFechaFolio, esCirugiaProc, esSinPago,
} from './consultas';

const pad = (n) => String(n).padStart(2, '0');
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISODate = (s) => new Date(s + 'T00:00:00');

/** Lunes (YYYY-MM-DD) de la semana que contiene la fecha dada. */
export const mondayOf = (isoDate) => {
  const d = fromISODate(isoDate);
  const offset = (d.getDay() + 6) % 7; // lunes = 0 … domingo = 6
  d.setDate(d.getDate() - offset);
  return toISODate(d);
};

export const addDays = (isoDate, days) => {
  const d = fromISODate(isoDate);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const weekRange = (monday) => ({ start: monday, end: addDays(monday, 6) });

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "16 al 22 de noviembre de 2026" / "30 de noviembre al 6 de diciembre de 2026" */
export const weekLabel = (monday) => {
  const a = fromISODate(monday);
  const b = fromISODate(addDays(monday, 6));
  if (a.getFullYear() !== b.getFullYear()) {
    return `${a.getDate()} de ${MONTHS[a.getMonth()]} de ${a.getFullYear()} al ${b.getDate()} de ${MONTHS[b.getMonth()]} de ${b.getFullYear()}`;
  }
  if (a.getMonth() !== b.getMonth()) {
    return `${a.getDate()} de ${MONTHS[a.getMonth()]} al ${b.getDate()} de ${MONTHS[b.getMonth()]} de ${b.getFullYear()}`;
  }
  return `${a.getDate()} al ${b.getDate()} de ${MONTHS[b.getMonth()]} de ${b.getFullYear()}`;
};

export const longDate = (iso) => {
  const d = fromISODate(iso);
  const s = d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const shortDate = (iso) => {
  const d = fromISODate(iso);
  const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  return `${days[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};

export const ddmmyy = (iso) => {
  const d = fromISODate(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
};

/** Secciones de la nómina, en el orden del formato de la clínica. */
export const SECCIONES = [
  { clave: 'consultas', titulo: 'CONSULTAS' },
  { clave: 'corta_estancia', titulo: 'CORTA ESTANCIA' },
  { clave: 'ingresos', titulo: 'INGRESOS' },
  { clave: 'cirugias', titulo: 'CIRUGIAS' },
  { clave: 'turnos', titulo: 'TURNOS' },
];

const seccionDeTipo = (tipo) => {
  if (isConsulta(tipo)) return 'consultas';
  if (tipo === 'corta_estancia') return 'corta_estancia';
  if (tipo === 'ayudantia') return 'cirugias';
  return 'ingresos'; // ingresos y "sin tipo de pago" (paciente ya ingresado)
};

/** Renglones de nómina de una consulta: uno por apartado, con el pago principal y sus extras juntos. */
export const lineasDeConsulta = (c) => {
  const seccion = seccionDeTipo(c.tipo);
  const base = { fecha: c.fecha, folio: c.folio, nombre: c.paciente, ref: { tipo: 'consulta', id: c.id } };
  const lineas = [];
  const puntos = Number(c.puntos_sutura) || 0;
  const sinConsulta = isConsulta(c.tipo) && puntos >= PUNTOS_SIN_CONSULTA && !(Number(c.honorario) > 0);
  // Sin tipo de pago: no hay renglón principal, solo los extras
  if (!esSinPago(c.tipo)) {
    lineas.push({
      ...base,
      seccion,
      servicio: (SERVICIO_NOMINA[c.tipo] || c.tipo) + (sinConsulta ? ` (NO SE PAGA, ${PUNTOS_SIN_CONSULTA}+ PUNTOS)` : ''),
      monto: Number(c.honorario) || 0,
      principal: true,
    });
  }
  if (puntos > 0) {
    lineas.push({ ...base, seccion, servicio: `SUTURA (${puntos} ${puntos === 1 ? 'PUNTO' : 'PUNTOS'})`, monto: Number(c.monto_sutura) || 0 });
  }
  const todos = procedimientosGuardados(c);
  // Registros anteriores con "Cirugía" como procedimiento: se suman a la programación de cirugía
  const montoCirugiaProc = todos.filter(esCirugiaProc).reduce((s, p) => s + (Number(p.monto) || 0), 0);
  const procs = todos.filter(p => !esCirugiaProc(p));
  if (procs.length) {
    for (const p of procs) lineas.push({ ...base, seccion, servicio: p.nombre.toUpperCase(), monto: Number(p.monto) || 0 });
  } else if (!todos.length && Number(c.monto_procedimiento) > 0) {
    lineas.push({ ...base, seccion, servicio: 'PROCEDIMIENTOS', monto: Number(c.monto_procedimiento) || 0 });
  }
  const dias = Number(c.dias_hospitalizacion) || 0;
  if (dias > 0) {
    // En un ingreso hospitalario son los días después del primero
    const diasTxt = `${dias} ${dias === 1 ? 'DIA' : 'DIAS'}`;
    // En un ingreso se junta con HOSPITALIZACION: "HOSPITALIZACION + 2 DIAS EXTRA"
    const servicio = c.tipo === 'hospitalizacion' ? `${diasTxt} EXTRA` : `HOSPITALIZACION (${diasTxt})`;
    lineas.push({ ...base, seccion: 'ingresos', servicio, monto: Number(c.monto_dias_hosp) || 0 });
  }
  // Una sola línea en CIRUGIAS por registro
  if (c.programacion_cirugia || montoCirugiaProc > 0) {
    lineas.push({ ...base, seccion: 'cirugias', servicio: 'PROGRAMACION DE CIRUGIA', monto: (Number(c.monto_programacion) || 0) + montoCirugiaProc });
  }
  // Un solo renglón por registro en cada apartado: los servicios se juntan y los honorarios se suman
  const porSeccion = new Map();
  for (const l of lineas) {
    const previa = porSeccion.get(l.seccion);
    if (!previa) { porSeccion.set(l.seccion, { ...l, servicios: [l.servicio] }); continue; }
    previa.servicios.push(l.servicio);
    previa.monto += l.monto;
    previa.principal = previa.principal || l.principal;
  }
  return [...porSeccion.values()].map(({ servicios, ...l }) => ({ ...l, servicio: servicios.join(" + ") }));
};

export const lineaDeTurno = (t) => {
  const info = turnoInfo(t.tipo);
  return {
    seccion: 'turnos',
    fecha: t.fecha,
    turno: info.turno,
    guardia: guardiaDeTurno(t) || info.guardia,
    nombre: info.nombre,
    monto: Number(t.monto) || 0,
    ref: { tipo: 'turno', id: t.id },
  };
};

/** Conteo por tipo de pago: "2 consultas generales, 1 cirugía programada". */
const PLURALES = {
  general: ['consulta general', 'consultas generales'],
  nocturna: ['consulta nocturna', 'consultas nocturnas'],
  corta_estancia: ['corta estancia', 'cortas estancias'],
  hospitalizacion: ['ingreso hospitalario', 'ingresos hospitalarios'],
  cirugia_programada: ['cirugía programada', 'cirugías programadas'],
  ingreso_programado: ['ingreso programado', 'ingresos programados'],
  ayudantia: ['ayudantía', 'ayudantías'],
};
export const resumenTipos = (rows, turnos = []) => {
  const parts = TIPOS_PAGO
    .map(t => [t, rows.filter(r => r.tipo === t).length])
    .filter(([, n]) => n > 0)
    .map(([t, n]) => `${n} ${(PLURALES[t] || [t, t])[n === 1 ? 0 : 1]}`);
  if (turnos.length) parts.push(`${turnos.length} ${turnos.length === 1 ? 'turno' : 'turnos'}`);
  return parts.join(', ');
};

/** Guardias de la semana por tipo: [{ texto: 'Médico de guardia, nocturno', n: 2 }]. */
export const resumenGuardias = (turnos = []) => {
  const conteo = new Map();
  for (const t of turnos) {
    const texto = turnoDescripcion(t);
    conteo.set(texto, (conteo.get(texto) || 0) + 1);
  }
  return [...conteo.entries()].map(([texto, n]) => ({ texto, n }));
};

/**
 * Puesto del médico en la semana: el elegido en la nómina o, si no se ha
 * elegido, el de los turnos que más registró (sin turnos: médico de guardia).
 */
const rolDelMedico = (doc, guardado) => {
  let rol = guardado?.rol;
  if (!rol) {
    const conteo = {};
    for (const t of doc.turnos) conteo[rolDeTurno(t.tipo)] = (conteo[rolDeTurno(t.tipo)] || 0) + 1;
    rol = Object.entries(conteo).sort((a, b) => b[1] - a[1])[0]?.[0] || 'guardia';
  }
  return { rol, rolNombre: rolNombre(rol), rolElegido: Boolean(guardado?.rol) };
};

/** Agrupa la semana por médico, con las secciones de la nómina. */
export const buildWeeklyPayroll = (consultas, turnos, monday, doctorsCatalog = [], ajustes = [], roles = []) => {
  const { start, end } = weekRange(monday);
  const enSemana = (x) => x.fecha >= start && x.fecha <= end;
  const byDoctor = new Map();
  const doctorEntry = (rawName) => {
    const name = (rawName || 'Sin médico asignado').trim();
    if (!byDoctor.has(name)) {
      const fromCatalog = doctorsCatalog.find(d => d.full_name === name);
      byDoctor.set(name, {
        name,
        specialty: fromCatalog?.specialty || '',
        inCatalog: Boolean(fromCatalog),
        consultas: [],
        turnos: [],
      });
    }
    return byDoctor.get(name);
  };

  for (const c of consultas.filter(enSemana)) doctorEntry(c.doctor_name).consultas.push(c);
  for (const t of turnos.filter(enSemana)) doctorEntry(t.doctor_name).turnos.push(t);
  for (const a of ajustes.filter(x => x.semana === monday && Number(x.monto))) doctorEntry(a.doctor_name);

  const doctors = [...byDoctor.values()].map(doc => {
    doc.consultas.sort(compararFechaFolio);
    doc.turnos.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const secciones = Object.fromEntries(SECCIONES.map(s => [s.clave, []]));
    for (const c of doc.consultas) for (const l of lineasDeConsulta(c)) secciones[l.seccion].push(l);
    for (const t of doc.turnos) secciones.turnos.push(lineaDeTurno(t));
    const subtotales = Object.fromEntries(SECCIONES.map(s => [s.clave, secciones[s.clave].reduce((sum, l) => sum + l.monto, 0)]));
    const totalCalculado = Object.values(subtotales).reduce((a, b) => a + b, 0);
    const aj = ajustes.find(x => x.semana === monday && x.doctor_name === doc.name);
    const ajuste = aj ? Number(aj.monto) || 0 : 0;
    return {
      ...doc,
      secciones,
      subtotales,
      totalCalculado,
      ajuste,
      ajusteMotivo: aj?.motivo || '',
      total: totalCalculado + ajuste,
      resumen: resumenTipos(doc.consultas, doc.turnos),
      missingFees: doc.consultas.filter(c => !totalDe(c)).length + doc.turnos.filter(t => !Number(t.monto)).length,
      guardias: resumenGuardias(doc.turnos),
      pendientes: doc.consultas.filter(esPendiente).length,
      ...rolDelMedico(doc, roles.find(r => r.semana === monday && r.doctor_name === doc.name)),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return {
    start,
    end,
    doctors,
    totals: {
      consults: consultas.filter(enSemana).length,
      turnos: turnos.filter(enSemana).length,
      fees: doctors.reduce((s, d) => s + d.total, 0),
    },
  };
};
