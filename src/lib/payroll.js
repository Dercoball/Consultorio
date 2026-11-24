// ================================================================
// Nómina semanal de médicos
// Formato tomado de la nómina real de la clínica ("NOMINA SEMANAL"):
// secciones CONSULTAS, CORTA ESTANCIA, INGRESOS, CIRUGIAS y TURNOS,
// cada una con su SUBTOTAL, y un TOTAL al final.
// Semana de lunes a domingo; un Excel por médico.
// ================================================================
import {
  TIPOS_PAGO, SERVICIO_NOMINA, isConsulta, totalDe, procedimientosGuardados,
  turnoInfo, turnoEnDiaTabulador, guardiaDeTurno, turnoDescripcion, rolDeTurno, rolNombre, esPendiente, PUNTOS_SIN_CONSULTA,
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
  return 'ingresos';
};

/** Renglones de nómina que genera una consulta (el pago principal y cada extra). */
export const lineasDeConsulta = (c) => {
  const seccion = seccionDeTipo(c.tipo);
  const base = { fecha: c.fecha, folio: c.folio, nombre: c.paciente, ref: { tipo: 'consulta', id: c.id } };
  const lineas = [];
  const puntos = Number(c.puntos_sutura) || 0;
  const sinConsulta = isConsulta(c.tipo) && puntos >= PUNTOS_SIN_CONSULTA && !(Number(c.honorario) > 0);
  lineas.push({
    ...base,
    seccion,
    servicio: (SERVICIO_NOMINA[c.tipo] || c.tipo) + (sinConsulta ? ` (NO SE PAGA, ${PUNTOS_SIN_CONSULTA}+ PUNTOS)` : ''),
    monto: Number(c.honorario) || 0,
    principal: true,
  });
  if (puntos > 0) {
    lineas.push({ ...base, seccion, servicio: `SUTURA (${puntos} ${puntos === 1 ? 'PUNTO' : 'PUNTOS'})`, monto: Number(c.monto_sutura) || 0 });
  }
  const procs = procedimientosGuardados(c);
  if (procs.length) {
    for (const p of procs) lineas.push({ ...base, seccion, servicio: p.nombre.toUpperCase(), monto: Number(p.monto) || 0 });
  } else if (Number(c.monto_procedimiento) > 0) {
    lineas.push({ ...base, seccion, servicio: 'PROCEDIMIENTOS', monto: Number(c.monto_procedimiento) || 0 });
  }
  const dias = Number(c.dias_hospitalizacion) || 0;
  if (dias > 0) {
    lineas.push({ ...base, seccion: 'ingresos', servicio: `HOSPITALIZACION (${dias} ${dias === 1 ? 'DIA' : 'DIAS'})`, monto: Number(c.monto_dias_hosp) || 0 });
  }
  if (c.programacion_cirugia) {
    lineas.push({ ...base, seccion: 'cirugias', servicio: 'PROGRAMACION DE CIRUGIA', monto: Number(c.monto_programacion) || 0 });
  }
  return lineas;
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
    fueraDeDia: !turnoEnDiaTabulador(t.tipo, t.fecha),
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
    doc.consultas.sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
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
      turnosFueraDeDia: secciones.turnos.filter(l => l.fueraDeDia).length,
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

const slug = (s) => s
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^A-Za-z0-9]+/g, '_')
  .replace(/^_|_$/g, '');

const semanaTexto = (monday) => {
  const a = fromISODate(monday);
  const b = fromISODate(addDays(monday, 6));
  const ma = MONTHS[a.getMonth()].toUpperCase();
  const mb = MONTHS[b.getMonth()].toUpperCase();
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} AL ${b.getDate()} DE ${mb} ${b.getFullYear()}`
    : `${a.getDate()} DE ${ma} AL ${b.getDate()} DE ${mb} ${b.getFullYear()}`;
};

/** Genera y descarga el Excel de un médico con el formato de nómina de la clínica. */
export const downloadDoctorExcel = async (doctor, monday, preparedBy) => {
  const { default: ExcelJS } = await import('exceljs');
  const { start, end } = weekRange(monday);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Clínica Médica El Rosario';
  wb.created = new Date();

  const ws = wb.addWorksheet('CONSULTAS', {
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } },
  });

  // Columnas como en la nómina de la clínica: B fecha, C folio, D:E nombre, F:G servicio, H:I honorarios
  ws.columns = [
    { width: 3 }, { width: 11 }, { width: 10 }, { width: 22 }, { width: 22 },
    { width: 18 }, { width: 12 }, { width: 6 }, { width: 12 },
  ];

  const brand = 'FF1E3F89';
  const money = '"$"#,##0.00';
  const thin = { style: 'thin', color: { argb: 'FF9AA3AF' } };
  const box = { top: thin, left: thin, bottom: thin, right: thin };
  const fillHead = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EDF8' } };

  const set = (addr, value, style = {}) => {
    const cell = ws.getCell(addr);
    cell.value = value;
    Object.assign(cell, style);
    return cell;
  };
  const merge = (range, value, style) => {
    ws.mergeCells(range);
    return set(range.split(':')[0], value, style);
  };

  merge('D1:F1', 'AREA DE ADMINISTRACION', { font: { bold: true, size: 13, color: { argb: brand } }, alignment: { horizontal: 'center' } });
  merge('G1:I1', 'NOMINA SEMANAL', { font: { bold: true, size: 13 }, alignment: { horizontal: 'center' } });
  set('B2', 'Clínica Médica El Rosario', { font: { size: 9, color: { argb: 'FF545D6A' } } });

  set('B3', 'SEMANA:', { font: { bold: true } });
  merge('C3:D3', semanaTexto(monday));
  set('E3', 'FECHA DE PAGO:', { font: { bold: true }, alignment: { horizontal: 'right' } });
  merge('F3:I3', '', { border: { bottom: thin } });

  set('B5', 'NOMBRE:', { font: { bold: true } });
  merge('C5:D5', doctor.name.toUpperCase(), { font: { bold: true } });
  set('E5', 'PUESTO:', { font: { bold: true }, alignment: { horizontal: 'right' } });
  merge('F5:I5', (doctor.rolNombre || doctor.specialty || 'Médico General').toUpperCase());

  let r = 7;
  const subtotalCells = [];

  const headerRow = (cols) => {
    const [a, b, c, d] = cols;
    if (b === null) {
      merge(`B${r}:C${r}`, a);
    } else {
      set(`B${r}`, a);
      set(`C${r}`, b);
    }
    merge(`D${r}:E${r}`, c);
    merge(`F${r}:G${r}`, d);
    merge(`H${r}:I${r}`, 'HONORARIOS');
    for (const col of ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) {
      const cell = ws.getCell(`${col}${r}`);
      cell.font = { bold: true, size: 9 };
      cell.fill = fillHead;
      cell.border = box;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    }
    r++;
  };

  for (const sec of SECCIONES) {
    const lineas = doctor.secciones[sec.clave] || [];
    set(`B${r}`, sec.titulo, { font: { bold: true, color: { argb: brand } } });
    r++;

    if (sec.clave === 'turnos') headerRow(['FECHA', null, 'TURNO', 'GUARDIA']);
    else if (sec.clave === 'cirugias') headerRow(['FECHA', 'FOLIO', 'NOMBRE DE PX', 'CIRUGIA']);
    else headerRow(['FECHA', 'FOLIO', 'NOMBRE', 'SERVICIO']);

    const first = r;
    const filas = lineas.length ? lineas : [null];
    for (const l of filas) {
      if (sec.clave === 'turnos') {
        merge(`B${r}:C${r}`, l ? fromISODate(l.fecha) : null, { numFmt: 'dd/mm/yy', alignment: { horizontal: 'center' } });
        merge(`D${r}:E${r}`, l ? l.turno : null);
        merge(`F${r}:G${r}`, l ? l.guardia : null, { alignment: { horizontal: 'center' } });
      } else {
        set(`B${r}`, l ? fromISODate(l.fecha) : null, { numFmt: 'dd/mm/yy', alignment: { horizontal: 'center' } });
        const folioNum = l && /^\d+$/.test(String(l.folio)) ? Number(l.folio) : (l ? l.folio : null);
        set(`C${r}`, folioNum, { alignment: { horizontal: 'center' } });
        merge(`D${r}:E${r}`, l ? String(l.nombre || '').toUpperCase() : null);
        merge(`F${r}:G${r}`, l ? l.servicio : null);
      }
      merge(`H${r}:I${r}`, l ? l.monto : null, { numFmt: money });
      for (const col of ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) ws.getCell(`${col}${r}`).border = box;
      if (l && !l.monto) ws.getCell(`H${r}`).font = { color: { argb: 'FFB42318' } };
      r++;
    }
    const last = r - 1;

    merge(`F${r}:G${r}`, 'SUBTOTAL', { font: { bold: true }, alignment: { horizontal: 'right' } });
    merge(`H${r}:I${r}`, { formula: `SUM(H${first}:I${last})`, result: doctor.subtotales[sec.clave] }, { numFmt: money, font: { bold: true }, border: box });
    subtotalCells.push(`H${r}`);
    r += 2;
  }

  if (doctor.ajuste) {
    merge(`B${r}:E${r}`, doctor.ajusteMotivo ? `Motivo: ${doctor.ajusteMotivo}` : 'Ajuste capturado en la vista previa', { font: { italic: true, size: 9, color: { argb: 'FF545D6A' } } });
    merge(`F${r}:G${r}`, 'AJUSTE', { font: { bold: true }, alignment: { horizontal: 'right' } });
    merge(`H${r}:I${r}`, doctor.ajuste, { numFmt: money, font: { bold: true }, border: box });
    subtotalCells.push(`H${r}`);
    r += 2;
  }

  merge(`F${r}:G${r}`, 'TOTAL', { font: { bold: true, size: 12 }, alignment: { horizontal: 'right' } });
  merge(`H${r}:I${r}`, { formula: `SUM(${subtotalCells.join(',')})`, result: doctor.total }, {
    numFmt: money,
    font: { bold: true, size: 12 },
    border: { top: thin, left: thin, right: thin, bottom: { style: 'double' } },
  });

  r += 4;
  set(`B${r}`, `Elaboró: ${preparedBy || 'Recepción'}`);
  merge(`E${r}:I${r}`, 'Recibí: ______________________________');
  set(`B${r + 1}`, `Generado el ${new Date().toLocaleString('es-MX')}`, { font: { size: 8, color: { argb: 'FF545D6A' } } });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `NOMINA_${slug(doctor.name).toUpperCase()}_${start}_al_${end}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
