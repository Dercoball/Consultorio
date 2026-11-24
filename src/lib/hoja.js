// ================================================================
// Hoja diaria de consulta externa
// Formato tomado de la hoja real de la clínica ("HOJA DIARIA DE
// CONSULTA EXTERNA"): una hoja por médico con FECHA, FOLIO, PACIENTE,
// EDAD, SEXO, DIAGNOSTICOS, PRIMERA VEZ, SUBSECUENTE y OBSERVACIONES.
// ================================================================
import { observacionesDe, esSinFolio } from './consultas';
import { addDays } from './payroll';

const sinAcentos = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const mayus = (s) => sinAcentos(s).toUpperCase().trim();

export const SEXO_HOJA = { M: 'MASCULINO', F: 'FEMENINO' };

/** Renglones de la hoja ordenados por fecha y hora. */
export const ordenarHoja = (rows) => [...rows].sort((a, b) =>
  (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));

/** Descarga la hoja diaria en Excel: una pestaña por médico. */
export const downloadHojaExcel = async (rows, monday, medico = '') => {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Clínica Médica El Rosario';

  const porMedico = new Map();
  for (const c of ordenarHoja(rows)) {
    const k = c.doctor_name || 'SIN MEDICO';
    if (!porMedico.has(k)) porMedico.set(k, []);
    porMedico.get(k).push(c);
  }

  const thin = { style: 'thin', color: { argb: 'FF000000' } };
  const box = { top: thin, left: thin, bottom: thin, right: thin };
  const usados = new Set();

  for (const [doctor, lista] of [...porMedico.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'))) {
    // Nombre de pestaña: máximo 31 caracteres, sin repetir
    let nombre = mayus(doctor).replace(/[\\/?*[\]:]/g, '').slice(0, 28) || 'HOJA';
    let n = 2;
    while (usados.has(nombre)) nombre = `${nombre.slice(0, 26)} ${n++}`;
    usados.add(nombre);

    const ws = wb.addWorksheet(nombre, {
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } },
    });
    // Anchos como en la hoja de la clínica (C:D paciente, G:H diagnósticos)
    ws.columns = [
      { width: 11.3 }, { width: 7.6 }, { width: 9 }, { width: 32.9 }, { width: 7.9 }, { width: 14 },
      { width: 11.4 }, { width: 38.7 }, { width: 17.3 }, { width: 18.9 }, { width: 30 },
    ];

    ws.mergeCells('A1:K1');
    Object.assign(ws.getCell('A1'), { value: 'HOJA DIARIA DE CONSULTA EXTERNA', font: { bold: true, size: 14 }, alignment: { horizontal: 'center' } });
    ws.mergeCells('A2:K2');
    Object.assign(ws.getCell('A2'), { value: `MÉDICO: ${mayus(doctor)}`, font: { bold: true, size: 12 }, alignment: { horizontal: 'left' } });

    const head = ['FECHA', 'FOLIO', 'PACIENTE', '', 'EDAD', 'SEXO', 'DIAGNOSTICOS', '', 'PRIMERA VEZ', 'SUBSECUENTE', 'OBSERVACIONES'];
    head.forEach((h, i) => {
      const cell = ws.getRow(3).getCell(i + 1);
      cell.value = h || null;
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = box;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
    });
    ws.mergeCells('C3:D3');
    ws.mergeCells('G3:H3');

    lista.forEach((c, i) => {
      const r = 4 + i;
      const row = ws.getRow(r);
      const [y, m, d] = c.fecha.split('-').map(Number);
      const folio = /^\d+$/.test(String(c.folio)) ? Number(c.folio) : (esSinFolio(c.folio) ? 'S/F' : c.folio);
      const edad = /^\d+$/.test(String(c.edad || '')) ? Number(c.edad) : (c.edad || '');
      const valores = [
        new Date(Date.UTC(y, m - 1, d)), folio, mayus(c.paciente), null, edad, SEXO_HOJA[c.sexo] || '',
        mayus(c.diagnostico), null, c.visita === 'primera_vez' ? 'X' : '', c.visita === 'subsecuente' ? 'X' : '',
        observacionesDe(c),
      ];
      valores.forEach((v, j) => {
        const cell = row.getCell(j + 1);
        cell.value = v === '' ? null : v;
        cell.border = box;
        cell.alignment = { vertical: 'middle', horizontal: [0, 1, 4, 5, 8, 9].includes(j) ? 'center' : 'left', wrapText: j === 10 || j === 6 };
      });
      row.getCell(1).numFmt = 'dd/mm/yyyy';
      row.getCell(1).font = { bold: true };
      ws.mergeCells(`C${r}:D${r}`);
      ws.mergeCells(`G${r}:H${r}`);
    });
    ws.views = [{ state: 'frozen', ySplit: 3 }];
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const quien = medico ? mayus(medico).replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '') : 'TODOS';
  a.download = `HOJA_DIARIA_${quien}_${monday}_al_${addDays(monday, 6)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
