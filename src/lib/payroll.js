// ================================================================
// Nómina semanal de médicos
// Cuentan todas las consultas capturadas de lunes a domingo.
// Honorario fijo por tipo (general / nocturna), congelado al capturar.
// Un Excel por médico.
// ================================================================
import { VISITA_LABELS, TIPO_LABELS, TIPOS_PAGO, totalDe, extrasDe, isConsulta, PUNTOS_SIN_CONSULTA } from './consultas';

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

/** Conteo por tipo de pago: "2 consultas generales, 1 cirugía programada". */
const PLURALES = {
  general: ['consulta general', 'consultas generales'],
  nocturna: ['consulta nocturna', 'consultas nocturnas'],
  hospitalizacion: ['hospitalización', 'hospitalizaciones'],
  cirugia_programada: ['cirugía programada', 'cirugías programadas'],
  ingreso_programado: ['ingreso programado', 'ingresos programados'],
  corta_estancia: ['corta estancia', 'cortas estancias'],
};
export const resumenTipos = (rows) => TIPOS_PAGO
  .map(t => [t, rows.filter(r => r.tipo === t).length])
  .filter(([, n]) => n > 0)
  .map(([t, n]) => `${n} ${(PLURALES[t] || [t, t])[n === 1 ? 0 : 1]}`)
  .join(', ');

/** Agrupa las consultas de la semana por médico. */
export const buildWeeklyPayroll = (consultas, monday, doctorsCatalog = []) => {
  const { start, end } = weekRange(monday);
  const inWeek = consultas.filter(c => c.fecha >= start && c.fecha <= end);

  const byDoctor = new Map();
  for (const c of inWeek) {
    const name = (c.doctor_name || 'Sin médico asignado').trim();
    if (!byDoctor.has(name)) {
      const fromCatalog = doctorsCatalog.find(d => d.full_name === name);
      byDoctor.set(name, {
        name,
        specialty: fromCatalog?.specialty || '',
        inCatalog: Boolean(fromCatalog),
        rows: [],
      });
    }
    byDoctor.get(name).rows.push({
      ...c,
      base: Number(c.honorario) || 0,
      extras: (Number(c.monto_programacion) || 0) + (Number(c.monto_sutura) || 0) + (Number(c.monto_procedimiento) || 0),
      fee: totalDe(c),
    });
  }

  const doctors = [...byDoctor.values()].map(doc => {
    doc.rows.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    return {
      ...doc,
      total: doc.rows.reduce((s, r) => s + r.fee, 0),
      resumen: resumenTipos(doc.rows),
      missingFees: doc.rows.filter(r => !r.fee).length,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return {
    start,
    end,
    doctors,
    totals: {
      consults: inWeek.length,
      fees: doctors.reduce((s, d) => s + d.total, 0),
    },
  };
};

const slug = (s) => s
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^A-Za-z0-9]+/g, '_')
  .replace(/^_|_$/g, '');

/** Genera y descarga el Excel de un médico. */
export const downloadDoctorExcel = async (doctor, monday, preparedBy) => {
  const { default: ExcelJS } = await import('exceljs');
  const { start, end } = weekRange(monday);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Clínica Médica El Rosario';
  wb.created = new Date();

  const ws = wb.addWorksheet('Nómina', {
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // A Folio, B Fecha, C Hora, D Paciente, E Visita, F Tipo de pago, G Extras, H Pago, I Extras $, J Total
  ws.columns = [
    { key: 'folio', width: 11 },
    { key: 'fecha', width: 12 },
    { key: 'hora', width: 8 },
    { key: 'paciente', width: 32 },
    { key: 'visita', width: 13 },
    { key: 'tipo', width: 20 },
    { key: 'extras', width: 34 },
    { key: 'base', width: 13 },
    { key: 'montoExtras', width: 13 },
    { key: 'total', width: 14 },
  ];

  const brand = 'FF1E3F89';
  const money = '"$"#,##0.00';

  ws.mergeCells('A1:J1');
  ws.getCell('A1').value = 'Clínica Médica El Rosario';
  ws.getCell('A1').font = { bold: true, size: 14, color: { argb: brand } };

  ws.mergeCells('A2:J2');
  ws.getCell('A2').value = `Honorarios de la semana del ${weekLabel(monday)}`;
  ws.getCell('A2').font = { size: 12 };

  ws.getCell('A4').value = 'Médico';
  ws.mergeCells('B4:E4');
  ws.getCell('B4').value = doctor.name;
  ws.getCell('A5').value = 'Especialidad';
  ws.mergeCells('B5:E5');
  ws.getCell('B5').value = doctor.specialty || '';
  ['A4', 'A5', 'B4'].forEach(c => { ws.getCell(c).font = { bold: true }; });

  const headerRow = ws.getRow(7);
  headerRow.values = ['Folio', 'Fecha', 'Hora', 'Paciente', 'Visita', 'Tipo de pago', 'Extras', 'Pago', 'Extras $', 'Total'];
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brand } };
  });
  [8, 9, 10].forEach(i => { headerRow.getCell(i).alignment = { horizontal: 'right' }; });

  let rowIndex = 8;
  for (const r of doctor.rows) {
    const row = ws.getRow(rowIndex++);
    const extrasTxt = extrasDe(r);
    const nota = isConsulta(r.tipo) && Number(r.puntos_sutura) >= PUNTOS_SIN_CONSULTA ? ' (no se paga consulta)' : '';
    row.values = [
      r.folio,
      fromISODate(r.fecha),
      r.hora?.slice(0, 5) || '',
      r.paciente,
      VISITA_LABELS[r.visita] || '',
      TIPO_LABELS[r.tipo] || r.tipo,
      extrasTxt ? extrasTxt + nota : '',
      r.base,
      r.extras,
      r.fee,
    ];
    row.getCell(2).numFmt = 'dd/mm/yyyy';
    [8, 9, 10].forEach(i => { row.getCell(i).numFmt = money; });
    row.getCell(10).font = { bold: true };
    if (!r.fee) {
      row.getCell(10).note = 'Sin honorario. Revisar antes de pagar.';
      row.getCell(10).font = { color: { argb: 'FFB42318' }, bold: true };
    }
    row.eachCell(cell => {
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFB8BDC5' } } };
    });
  }

  const last = Math.max(8, rowIndex - 1);
  const resumen = rowIndex + 1;
  ws.getCell(`D${resumen}`).value = doctor.resumen;
  ws.getCell(`I${resumen}`).value = 'Total';
  ws.getCell(`J${resumen}`).value = { formula: `SUM(J8:J${last})`, result: doctor.total };
  ws.getCell(`J${resumen}`).numFmt = money;
  ws.getRow(resumen).font = { bold: true };
  ws.getCell(`J${resumen}`).border = { top: { style: 'thin' }, bottom: { style: 'double' } };

  const notes = resumen + 3;
  ws.getCell(`A${notes}`).value = `Elaboró: ${preparedBy || 'Recepción'}`;
  ws.getCell(`G${notes}`).value = 'Recibí: ______________________________';
  ws.getCell(`A${notes + 1}`).value = `Generado el ${new Date().toLocaleString('es-MX')}`;
  ws.getCell(`A${notes + 1}`).font = { color: { argb: 'FF545D6A' }, size: 9 };

  ws.views = [{ state: 'frozen', ySplit: 7 }];

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Nomina_${slug(doctor.name)}_${start}_al_${end}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
