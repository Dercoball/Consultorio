// ================================================================
// Nómina semanal de médicos
// Cuentan todas las consultas capturadas de lunes a domingo.
// Honorario fijo por tipo (general / nocturna), congelado al capturar.
// Un Excel por médico.
// ================================================================
import { TIPO_LABELS } from './consultas';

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
    byDoctor.get(name).rows.push({ ...c, fee: Number(c.honorario) || 0 });
  }

  const doctors = [...byDoctor.values()].map(doc => {
    doc.rows.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    return {
      ...doc,
      total: doc.rows.reduce((s, r) => s + r.fee, 0),
      general: doc.rows.filter(r => r.tipo === 'general').length,
      nocturna: doc.rows.filter(r => r.tipo === 'nocturna').length,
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
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws.columns = [
    { key: 'folio', width: 12 },
    { key: 'fecha', width: 12 },
    { key: 'hora', width: 8 },
    { key: 'paciente', width: 36 },
    { key: 'tipo', width: 12 },
    { key: 'honorario', width: 15 },
  ];

  const brand = 'FF1E3F89';
  const money = '"$"#,##0.00';

  ws.mergeCells('A1:F1');
  ws.getCell('A1').value = 'Clínica Médica El Rosario';
  ws.getCell('A1').font = { bold: true, size: 14, color: { argb: brand } };

  ws.mergeCells('A2:F2');
  ws.getCell('A2').value = `Honorarios de la semana del ${weekLabel(monday)}`;
  ws.getCell('A2').font = { size: 12 };

  ws.getCell('A4').value = 'Médico';
  ws.mergeCells('B4:D4');
  ws.getCell('B4').value = doctor.name;
  ws.getCell('A5').value = 'Especialidad';
  ws.mergeCells('B5:D5');
  ws.getCell('B5').value = doctor.specialty || '';
  ['A4', 'A5', 'B4'].forEach(c => { ws.getCell(c).font = { bold: true }; });

  const headerRow = ws.getRow(7);
  headerRow.values = ['Folio', 'Fecha', 'Hora', 'Paciente', 'Consulta', 'Honorario'];
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brand } };
  });
  headerRow.getCell(6).alignment = { horizontal: 'right' };

  let rowIndex = 8;
  for (const r of doctor.rows) {
    const row = ws.getRow(rowIndex++);
    row.values = [
      r.folio,
      fromISODate(r.fecha),
      r.hora?.slice(0, 5) || '',
      r.paciente,
      TIPO_LABELS[r.tipo] || r.tipo,
      r.fee,
    ];
    row.getCell(2).numFmt = 'dd/mm/yyyy';
    row.getCell(6).numFmt = money;
    if (!r.fee) {
      row.getCell(6).note = 'Sin honorario. Revisar antes de pagar.';
      row.getCell(6).font = { color: { argb: 'FFB42318' }, bold: true };
    }
    row.eachCell(cell => {
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFB8BDC5' } } };
    });
  }

  const last = Math.max(8, rowIndex - 1);
  const resumen = rowIndex + 1;
  ws.getCell(`D${resumen}`).value = `${doctor.general} ${doctor.general === 1 ? 'general' : 'generales'}, ${doctor.nocturna} ${doctor.nocturna === 1 ? 'nocturna' : 'nocturnas'}`;
  ws.getCell(`E${resumen}`).value = 'Total';
  ws.getCell(`F${resumen}`).value = { formula: `SUM(F8:F${last})`, result: doctor.total };
  ws.getCell(`F${resumen}`).numFmt = money;
  ws.getRow(resumen).font = { bold: true };
  ws.getCell(`F${resumen}`).border = { top: { style: 'thin' }, bottom: { style: 'double' } };

  const notes = resumen + 3;
  ws.getCell(`A${notes}`).value = `Elaboró: ${preparedBy || 'Recepción'}`;
  ws.getCell(`D${notes}`).value = 'Recibí: ______________________________';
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
