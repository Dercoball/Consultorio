// ================================================================
// Excel de nómina semanal por médico
// Copia el formato EXACTO de la nómina de la clínica
// ("NOMINA DRA CAROLINA 21.xlsx"): logo en A1:A2, recuadro
// "AREA DE ADMINISTRACION", "NOMINA SEMANAL", fuentes Arial Black /
// Calibri / Arial, nombres en lila, servicios en verde, títulos de
// apartado en azul claro, SUBTOTAL y TOTAL en azul, mismos anchos,
// bordes y formato de impresión (horizontal, una página de ancho).
// ================================================================
import { weekRange, SECCIONES } from './payroll';
import logoNomina from '../assets/logo-nomina.jpg';

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const fromISODate = (s) => new Date(s + 'T00:00:00');

const slug = (s) => s
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^A-Za-z0-9]+/g, '_')
  .replace(/^_|_$/g, '');

/** Como en el original: el lunes de la semana, "16 DE NOVIEMBRE". */
const semanaTexto = (monday) => {
  const a = fromISODate(monday);
  return `${a.getDate()} DE ${MESES[a.getMonth()]}`;
};

// ---- Estilos tomados celda por celda del archivo de la clínica ----
const NEGRO = { argb: 'FF000000' };
const VERDE_TEXTO = { argb: 'FF006100' };
const font = (name, size, bold = false, color = NEGRO) => ({ name, size, bold, color, family: 2 });
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb }, bgColor: { indexed: 64 } });
const LILA = fill('FFCCC1DA');
const VERDE = fill('FFC6EFCE');
const AZUL_TITULO = fill('FFDCE6F1');
const AZUL_TOTAL = fill('FF8EA9DB'); // "Énfasis 1, 40 % más claro" del original
const T = { style: 'thin' };
const M = { style: 'medium' };
const caja = { top: T, left: T, bottom: T, right: T };
const centro = { horizontal: 'center', vertical: 'middle' };
const centroW = { ...centro, wrapText: true };
const FECHA = 'mm-dd-yy'; // fecha corta del sistema (dd/mm/aaaa en Windows en español), como en el original
const CONTABLE = '_-"$"* #,##0.00_-;-"$"* #,##0.00_-;_-"$"* "-"??_-;_-@_-';
const PESOS = '$#,##0.00';

const S = {
  fecha: { font: font('Calibri', 9, true), border: caja, alignment: centro, numFmt: FECHA },
  folio: { font: font('Calibri', 9, true), border: caja, alignment: centro },
  folioArial: { font: font('Arial', 9), border: caja, alignment: centro },
  nombre: { font: font('Calibri', 9, true), fill: LILA, border: caja, alignment: centro },
  nombreArial: { font: font('Arial', 9, true), fill: LILA, border: caja, alignment: centroW },
  servicio: { font: font('Calibri', 11, false, VERDE_TEXTO), fill: VERDE, border: caja, alignment: { horizontal: 'center' } },
  servicioW: { font: font('Calibri', 11, false, VERDE_TEXTO), fill: VERDE, border: caja, alignment: centroW },
  honorario: { font: font('Calibri', 9, true), border: caja, alignment: { horizontal: 'center' }, numFmt: CONTABLE },
  honorarioCE: { font: font('Calibri', 11), border: caja, alignment: { horizontal: 'center' }, numFmt: CONTABLE },
  honorarioArial: { font: font('Arial', 9, true), border: caja, alignment: centro, numFmt: PESOS },
  honorarioTurno: { font: font('Calibri', 9, true), border: caja, alignment: { horizontal: 'center' }, numFmt: '"$"#,##0.00' },
  encabezado: { font: font('Calibri', 9, true), border: caja, alignment: centro },
  encabezadoLila: { font: font('Calibri', 9, true), fill: LILA, border: caja, alignment: centro },
  encabezadoServicio: { font: font('Calibri', 10, true), border: caja, alignment: { horizontal: 'center' } },
  encabezadoHon: { font: font('Calibri', 9, true), border: caja, alignment: { horizontal: 'center' } },
  seccion: { font: { name: 'Calibri', size: 11, bold: true, family: 2 }, fill: AZUL_TITULO, border: caja },
  subtotalConsultas: { font: font('Calibri', 12, true), fill: AZUL_TOTAL, border: caja, alignment: centro },
  subtotal: { font: font('Calibri', 10, true), fill: AZUL_TOTAL, border: caja, alignment: centro },
  subtotalValor: { font: font('Calibri', 10, true), border: caja, alignment: { horizontal: 'center' }, numFmt: PESOS },
  total: { font: { name: 'Calibri', size: 14, bold: true, family: 2 }, fill: AZUL_TOTAL, border: caja, alignment: { horizontal: 'center' } },
  totalValor: { font: { name: 'Calibri', size: 11, bold: true, family: 2 }, border: caja, alignment: { horizontal: 'center' }, numFmt: PESOS },
};

const colNum = (letra) => letra.charCodeAt(0) - 64;

/** Arma el libro de nómina de un médico (sin descargarlo). */
export const buildNominaWorkbook = async (ExcelJS, doctor, monday, logoBuffer = null) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Clínica Médica El Rosario';
  wb.created = new Date();

  const ws = wb.addWorksheet('CONSULTAS', {
    properties: { defaultColWidth: 10.7109375, defaultRowHeight: 15 },
    views: [{ zoomScale: 110, zoomScaleNormal: 110 }],
    pageSetup: {
      orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, scale: 62,
      horizontalDpi: 300, verticalDpi: 300,
      margins: { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddHeader: '&R&P' },
  });
  ws.columns = [10.28515625, 17, 17.42578125, 24.7109375, 33.85546875, 16.85546875, 6.140625, 5.28515625, 12.42578125, 10.28515625]
    .map(width => ({ width }));

  const estilo = (addr, st) => {
    const c = ws.getCell(addr);
    for (const k of ['font', 'fill', 'border', 'alignment', 'numFmt']) if (st[k]) c[k] = st[k];
    return c;
  };
  /** Escribe en una celda o en un rango combinado, con el estilo en todas sus celdas. */
  const poner = (rango, valor, st) => {
    const [a, b] = rango.split(':');
    if (b) {
      ws.mergeCells(rango);
      const [, ca, fa] = a.match(/([A-Z])(\d+)/);
      const [, cb, fb] = b.match(/([A-Z])(\d+)/);
      for (let f = Number(fa); f <= Number(fb); f++) {
        for (let c = colNum(ca); c <= colNum(cb); c++) estilo(ws.getRow(f).getCell(c).address, st);
      }
    } else {
      estilo(a, st);
    }
    ws.getCell(a).value = valor;
  };

  // ---- Encabezado ----
  [15, 15, 15, 9, 12].forEach((h, i) => { ws.getRow(i + 1).height = h; });
  const calibri11 = font('Calibri', 11);
  for (let f = 1; f <= 5; f++) {
    estilo(`A${f}`, { font: calibri11, border: f === 5 ? { left: T, bottom: T } : { left: T } });
    estilo(`J${f}`, { font: calibri11, border: f === 5 ? { right: T, bottom: T } : { right: T } });
  }
  poner('D1:F2', 'AREA DE ADMINISTRACION', { font: font('Arial Black', 11, true), border: { top: M, left: M, bottom: M, right: M }, alignment: centro });
  poner('G1', 'NOMINA SEMANAL', { font: font('Arial Black', 12), border: { left: M } });
  estilo('G2', { font: font('Arial Black', 11), alignment: { vertical: 'middle' } });

  const etiqueta = { font: font('Arial Black', 9, true), alignment: centro };
  const dato = { font: font('Calibri', 11, true), alignment: centroW };
  const abajo = { bottom: T };
  poner('B3:B4', 'SEMANA: ', etiqueta);
  poner('C3:D4', semanaTexto(monday), dato);
  poner('E3:E4', 'FECHA DE PAGO:', etiqueta);
  poner('F3:H4', null, { font: font('Calibri', 11, true), alignment: centro });
  poner('B5', 'NOMBRE:', { ...etiqueta, border: abajo });
  poner('C5:D5', doctor.name, { ...dato, border: abajo });
  poner('E5', 'PUESTO:', { ...etiqueta, border: abajo });
  poner('F5:H5', doctor.rolNombre || doctor.specialty || 'Medico General', { ...dato, border: abajo });
  estilo('I5', { font: calibri11, border: abajo });

  // Logo de la clínica en A1:A2, del mismo tamaño que en el original
  if (logoBuffer) {
    const logo = wb.addImage({ buffer: logoBuffer, extension: 'jpeg' });
    ws.addImage(logo, { tl: { col: 0, row: 0 }, ext: { width: 69, height: 40 }, editAs: 'oneCell' });
  }

  // ---- Apartados ----
  let r = 6;
  const subtotales = [];
  const folioValor = (folio) => (/^\d+$/.test(String(folio)) ? Number(folio) : folio);
  // Con varios servicios juntos ("CONSULTA GENERAL + SUTURA") el texto se ajusta en la celda
  const servicioDe = (l) => (l && String(l.servicio).includes(' + ') ? S.servicioW : S.servicio);

  for (const sec of SECCIONES) {
    const lineas = doctor.secciones[sec.clave] || [];
    poner(`B${r}`, sec.titulo, S.seccion);
    r++;

    // Encabezados como en el original: CONSULTAS, CIRUGIAS y TURNOS
    if (sec.clave === 'consultas') {
      poner(`B${r}`, 'FECHA', S.encabezado);
      poner(`C${r}`, 'FOLIO', S.encabezado);
      poner(`D${r}:E${r}`, 'NOMBRE', S.encabezadoLila);
      poner(`F${r}:G${r}`, 'SERVICIO', S.encabezadoServicio);
      poner(`H${r}:I${r}`, 'HONORARIOS', S.encabezadoHon);
      r++;
    } else if (sec.clave === 'cirugias' || sec.clave === 'turnos') {
      const esTurno = sec.clave === 'turnos';
      poner(`B${r}:C${r}`, 'FECHA', S.encabezado);
      poner(`D${r}:E${r}`, esTurno ? 'TURNO' : 'NOMBRE DE PX', S.encabezado);
      poner(`F${r}:G${r}`, esTurno ? 'GUARDIA' : 'CIRUGIA', S.encabezado);
      poner(`H${r}:I${r}`, 'HONORARIO', S.encabezado);
      r++;
    }

    const primera = r;
    for (const l of (lineas.length ? lineas : [null])) {
      const fecha = l ? fromISODate(l.fecha) : null;
      const folio = l ? folioValor(l.folio) : null;
      const nombre = l ? String(l.nombre || '').toUpperCase() : null;
      const monto = l ? l.monto : null;
      if (sec.clave === 'consultas') {
        poner(`B${r}`, fecha, S.fecha);
        poner(`C${r}`, folio, S.folio);
        poner(`D${r}:E${r}`, nombre, S.nombre);
        poner(`F${r}:G${r}`, l ? l.servicio : null, servicioDe(l));
        poner(`H${r}:I${r}`, monto, S.honorario);
      } else if (sec.clave === 'corta_estancia') {
        poner(`B${r}`, fecha, S.fecha);
        poner(`C${r}`, folio, S.folio);
        poner(`D${r}:E${r}`, nombre, S.nombre);
        poner(`F${r}:G${r}`, l ? l.servicio : null, servicioDe(l));
        poner(`H${r}:I${r}`, monto, S.honorarioCE);
      } else if (sec.clave === 'ingresos') {
        poner(`B${r}`, fecha, S.fecha);
        poner(`C${r}`, folio, S.folioArial);
        poner(`D${r}:E${r}`, nombre, S.nombreArial);
        poner(`F${r}:G${r}`, l ? l.servicio : null, S.servicioW);
        poner(`H${r}:I${r}`, monto, S.honorarioArial);
      } else if (sec.clave === 'cirugias') {
        poner(`B${r}:C${r}`, fecha, S.fecha);
        poner(`D${r}:E${r}`, nombre, S.nombreArial);
        // Sin cirugías el original deja la celda de CIRUGIA en blanco, sin verde
        poner(`F${r}:G${r}`, l ? l.servicio : null, l ? S.servicioW : S.encabezado);
        poner(`H${r}:I${r}`, monto, S.honorarioArial);
      } else {
        poner(`B${r}:C${r}`, fecha, S.fecha);
        poner(`D${r}:E${r}`, l ? l.turno : null, S.nombreArial);
        poner(`F${r}:G${r}`, l ? l.guardia : null, S.servicioW);
        poner(`H${r}:I${r}`, monto, S.honorarioTurno);
      }
      r++;
    }

    const esConsultas = sec.clave === 'consultas';
    if (esConsultas) ws.getRow(r).height = 15.75;
    poner(`F${r}:G${r}`, 'SUBTOTAL', esConsultas ? S.subtotalConsultas : S.subtotal);
    poner(`H${r}:I${r}`, { formula: `SUM(H${primera}:I${r - 1})`, result: doctor.subtotales[sec.clave] }, S.subtotalValor);
    subtotales.push(`H${r}`);
    r++;
  }

  // Ajuste al total (solo si se capturó uno en la vista previa)
  if (doctor.ajuste) {
    poner(`F${r}:G${r}`, 'AJUSTE', S.subtotal);
    poner(`H${r}:I${r}`, doctor.ajuste, S.subtotalValor);
    subtotales.push(`H${r}`);
    r++;
  }

  r++; // renglón en blanco antes del TOTAL, como en el original
  ws.getRow(r).height = 18.75;
  poner(`F${r}:G${r}`, 'TOTAL', S.total);
  poner(`H${r}:I${r}`, { formula: `SUM(${subtotales.join(',')})`, result: doctor.total }, S.totalValor);

  return wb;
};

/** Genera y descarga el Excel de nómina de un médico. */
export const downloadDoctorExcel = async (doctor, monday) => {
  const { default: ExcelJS } = await import('exceljs');
  const { start, end } = weekRange(monday);

  let logoBuffer = null;
  try {
    logoBuffer = await (await fetch(logoNomina)).arrayBuffer();
  } catch (err) {
    console.error('No se pudo cargar el logo de la nómina:', err);
  }

  const wb = await buildNominaWorkbook(ExcelJS, doctor, monday, logoBuffer);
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
