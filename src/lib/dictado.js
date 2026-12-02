/**
 * Dictado por voz para la captura: convierte lo que se dijo en campos del formulario.
 *
 * Funciona con palabras clave, sin enviar nada a internet (el reconocimiento de voz
 * lo hace el navegador). Ejemplo:
 *   "folio B 2003 paciente Juan Pérez López masculino 34 años diagnóstico faringitis
 *    primera vez doctor Iñiguez sutura 5 puntos"
 * Solo devuelve los campos que reconoció; lo demás se queda como estaba.
 */

/** Minúsculas y sin acentos, conservando la longitud (para cortar el texto original). */
const plano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpiar = (s) => String(s || '').replace(/[.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();

const NUMEROS = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
};
const NUM = `(\\d+|${Object.keys(NUMEROS).join('|')})`;
const aNumero = (s) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s]);

// Palabras clave que abren un campo: lo que sigue (hasta la siguiente clave) es su valor
const CLAVES = [
  { campo: 'folio', re: /\bfolio\b/g },
  { campo: 'paciente', re: /\b(paciente|nombre)\b/g },
  { campo: 'diagnostico', re: /\b(diagnostico|dx)\b/g },
  { campo: 'medico', re: /\b(doctora?|dra?|medic[oa])\b/g },
  { campo: null, re: /\b(sexo|edad|visita|tipo de pago|tipo)\b/g }, // solo cortan; su valor lo leen los detectores
];

// Valores que se reconocen en cualquier parte del dictado
const DETECTORES = [
  { campo: 'sexo', re: /\b(masculino|hombre|varon|nino)\b/g, valor: () => 'M' },
  { campo: 'sexo', re: /\b(femenino|mujer|nina)\b/g, valor: () => 'F' },
  { campo: 'edad', re: new RegExp(`\\b${NUM}\\s+(anos?|meses|mes)\\b`, 'g'),
    valor: (m) => `${aNumero(m[1])}${m[2].startsWith('mes') ? 'M' : ''}` },
  { campo: 'edad', re: new RegExp(`\\bedad\\s+(?:de\\s+)?${NUM}\\b(?!\\s+(?:anos?|mes))`, 'g'), valor: (m) => String(aNumero(m[1])) },
  { campo: 'visita', re: /\bprimera vez\b/g, valor: () => 'primera_vez' },
  { campo: 'visita', re: /\b(subsecuente|segunda vez)\b/g, valor: () => 'subsecuente' },
  { campo: 'puntos', re: new RegExp(`\\b(?:sutura\\s+(?:de\\s+)?)?${NUM}\\s+puntos?\\b`, 'g'), valor: (m) => aNumero(m[1]) },
  { campo: 'puntos', re: /\bsutura\b(?!\s+(?:de\s+)?(?:\d|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez))/g, valor: () => 1 },
  { campo: 'tipo', re: /\bconsulta nocturna\b/g, valor: () => 'nocturna' },
  { campo: 'tipo', re: /\bconsulta general\b/g, valor: () => 'general' },
  { campo: 'tipo', re: /\bcorta estancia\b/g, valor: () => 'corta_estancia' },
  { campo: 'tipo', re: /\bingreso hospitalario\b/g, valor: () => 'hospitalizacion' },
  { campo: 'tipo', re: /\bingreso programado\b/g, valor: () => 'ingreso_programado' },
  { campo: 'tipo', re: /\bayudantia\b/g, valor: () => 'ayudantia' },
];

/** "b 2003" → "B-2003"; "2003" → "2003". */
const formatoFolio = (s) => {
  const t = limpiar(s).toUpperCase().replace(/\s*-\s*/g, '-');
  const m = t.match(/^([A-Z])[\s-]?(\d+)$/);
  if (m) return `${m[1]}-${m[2]}`;
  return t.replace(/(\d)\s+(?=\d)/g, '$1');
};

const tituloPersona = (s) => limpiar(s).toLowerCase().replace(/(^|\s)(\S)/g, (_, sp, c) => sp + c.toUpperCase())
  .replace(/\b(De|Del|La|Las|Los|Y)\b/g, (w) => w.toLowerCase());

/**
 * Interpreta el texto dictado.
 * @param {string} texto lo que reconoció el navegador
 * @param {{ diagnosticos?: string[] }} opciones diagnósticos del catálogo para escribirlos igual
 * @returns {{ folio?, paciente?, medico?, sexo?, edad?, diagnostico?, visita?, puntos?, tipo? }}
 */
export const interpretarDictado = (texto, { diagnosticos = [] } = {}) => {
  const original = String(texto || '');
  const p = plano(original);
  const res = {};
  const marcas = []; // posiciones donde empieza otro dato: cortan el valor de una clave

  for (const d of DETECTORES) {
    for (const m of p.matchAll(d.re)) {
      if (res[d.campo] === undefined) res[d.campo] = d.valor(m);
      marcas.push(m.index);
    }
  }
  const aperturas = [];
  for (const c of CLAVES) {
    for (const m of p.matchAll(c.re)) {
      marcas.push(m.index);
      if (c.campo) aperturas.push({ campo: c.campo, desde: m.index + m[0].length });
    }
  }

  for (const { campo, desde } of aperturas.sort((a, b) => a.desde - b.desde)) {
    if (res[campo] !== undefined) continue;
    const hasta = Math.min(p.length, ...marcas.filter(i => i >= desde));
    // Sin conectores sueltos: "paciente es Juan Pérez de 34 años" → "Juan Pérez"
    const valor = limpiar(original.slice(desde, hasta))
      .replace(/^(?:(?:es|de|del|el|la)\s+)+/i, '')
      .replace(/(?:\s+(?:de|del|con|y|es|el|la|sexo|edad))+$/i, '');
    if (!valor) continue;
    if (campo === 'folio') res.folio = formatoFolio(valor);
    else if (campo === 'paciente') res.paciente = tituloPersona(valor);
    else if (campo === 'medico') res.medico = valor;
    else if (campo === 'diagnostico') {
      // Varios diagnósticos: "faringitis más otitis" → "FARINGITIS + OTITIS"; si está en el catálogo, se escribe igual
      res.diagnostico = valor.split(/\s+(?:mas|más|\+)\s+/i).map(d => {
        const enCatalogo = diagnosticos.find(x => plano(x) === plano(d));
        return enCatalogo || d.toUpperCase();
      }).join(' + ');
    }
  }
  return res;
};

/** El navegador puede reconocer voz (Chrome, Edge, Safari). */
export const dictadoDisponible = () => typeof window !== 'undefined'
  && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

/** Crea el reconocedor de voz en español de México. */
export const crearReconocedor = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const r = new SR();
  r.lang = 'es-MX';
  r.continuous = true;
  r.interimResults = true;
  return r;
};
