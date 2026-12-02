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
  { campo: 'medico', re: /(?<!certificado )\b(doctora?|dra?|medic[oa])\b/g }, // "certificado médico" es procedimiento
  { campo: null, re: /\b(sexo|edad|visita|tipo de pago|tipo|procedimientos?)\b/g }, // solo cortan; su valor lo leen los detectores
];

// Procedimientos del tabulador (claves de PROCEDIMIENTOS en consultas.js), como se dicen.
// Van de lo más específico a lo más general: "reanimación con intubación" no cuenta también como reanimación.
const PROCS_DICHOS = [
  { clave: 'reanimacion_intubacion', re: /\b(reanimacion (con|mas|e|y) )?intubacion( endotraqueal)?\b/g },
  { clave: 'reanimacion', re: /\b(reanimacion( cardiopulmonar)?|rcp)\b/g },
  { clave: 'lavado_oidos_2', re: /\blavado de (ambos|los dos) oidos\b|\blavado de oidos (2|dos)\b/g },
  { clave: 'lavado_oidos_1', re: /\blavado de(l)? oidos?( (1|uno))?\b/g },
  { clave: 'lavado_ocular', re: /\blavado (ocular|de ojos?)\b/g },
  { clave: 'retiro_diu', re: /\bretiro de(l)? (diu|dispositivo intrauterino)\b/g },
  { clave: 'retiro_implante', re: /\bretiro de(l)? implante\b/g },
  { clave: 'retiro_una', re: /\bretiro de (la )?una\b/g },
  { clave: 'sonda_foley', re: /\b(colocacion de )?sonda( de)? foley\b|\bsonda vesical\b/g },
  { clave: 'tapon_nasal', re: /\btapon nasal\b/g },
  { clave: 'col_dispositivo', re: /\bcolocacion de(l)? dispositivo\b/g },
  { clave: 'col_implante', re: /\bcolocacion de(l)? implante\b/g },
  { clave: 'certificado_laboral', re: /\bcertificado laboral\b/g },
  { clave: 'certificado_medico', re: /\bcertificado medico\b/g },
  { clave: 'paracentesis', re: /\bparacentesis\b/g },
  { clave: 'ferula', re: /\b(colocacion de )?ferula\b/g },
];

// Valores que se reconocen en cualquier parte del dictado
const DETECTORES = [
  // Sin "niño/niña": Niño es apellido y cortaría el nombre del paciente
  { campo: 'sexo', re: /\b(masculino|hombre)\b/g, valor: () => 'M' },
  { campo: 'sexo', re: /\b(femenino|mujer)\b/g, valor: () => 'F' },
  { campo: 'sinFolio', re: /\bsin folio\b/g, valor: () => true },
  // "3 meses de evolución" es parte del diagnóstico, no la edad
  { campo: 'edad', re: new RegExp(`\\b${NUM}\\s+(anos?|meses|mes)\\b(?!\\s+de\\s+evolucion)`, 'g'),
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
  // "2 días de hospitalización", "hospitalizado 3 días", "estancia de 2 días" (no "corta estancia")
  { campo: 'diasHosp', re: new RegExp(`\\b${NUM}\\s+dias?\\s+(?:de\\s+)?(?:hospitalizacion|hospitalizad[oa]|internad[oa]|estancia)\\b`, 'g'),
    valor: (m) => aNumero(m[1]) },
  { campo: 'diasHosp', re: new RegExp(`(?<!corta )\\b(?:ingreso hospitalario|hospitalizacion|hospitalizad[oa]|internad[oa]|estancia)\\s+(?:de\\s+|por\\s+)?${NUM}\\s+dias?\\b`, 'g'),
    valor: (m) => aNumero(m[1]) },
];

// Letras como las escribe el reconocedor de voz: "be 2003" → "B 2003"
const LETRAS = {
  be: 'B', ce: 'C', efe: 'F', ge: 'G', hache: 'H', jota: 'J', ka: 'K', ele: 'L', eme: 'M', ene: 'N',
  pe: 'P', cu: 'Q', erre: 'R', ese: 'S', te: 'T', ve: 'V', uve: 'V', equis: 'X', ye: 'Y', zeta: 'Z',
};

/** "b 2003" o "be 2003" → "B-2003"; "2003" → "2003". */
const formatoFolio = (s) => {
  const v = limpiar(s);
  const letra = /^\S+\s+\d/.test(v) && LETRAS[plano(v.split(' ')[0])];
  const t = (letra ? `${letra} ${v.slice(v.indexOf(' ') + 1)}` : v).toUpperCase().replace(/\s*-\s*/g, '-');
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
 * @returns {{ folio?, sinFolio?, paciente?, medico?, sexo?, edad?, diagnostico?, visita?, puntos?, tipo?, diasHosp?, procedimientos?: string[] }}
 */
export const interpretarDictado = (texto, { diagnosticos = [] } = {}) => {
  const original = String(texto || '');
  const p = plano(original);
  const res = {};
  const marcas = []; // posiciones donde empieza otro dato: cortan el valor de una clave

  // Si un dato se dice dos veces gana el último: "masculino… no, femenino"
  const hallados = [];
  for (const d of DETECTORES) {
    for (const m of p.matchAll(d.re)) {
      hallados.push({ campo: d.campo, en: m.index, valor: d.valor(m) });
      marcas.push(m.index);
    }
  }
  for (const h of hallados.sort((x, y) => x.en - y.en)) res[h.campo] = h.valor;

  // Procedimientos: todos los que se dijeron, en orden y sin contar dos veces el mismo tramo
  const tomados = [];
  const procs = [];
  for (const pr of PROCS_DICHOS) {
    for (const m of p.matchAll(pr.re)) {
      const fin = m.index + m[0].length;
      if (tomados.some(([a, b]) => m.index < b && fin > a)) continue;
      tomados.push([m.index, fin]);
      procs.push({ clave: pr.clave, en: m.index });
      marcas.push(m.index);
    }
  }
  if (procs.length) res.procedimientos = procs.sort((x, y) => x.en - y.en).map(x => x.clave);

  const aperturas = [];
  for (const c of CLAVES) {
    for (const m of p.matchAll(c.re)) {
      marcas.push(m.index);
      if (c.campo) aperturas.push({ campo: c.campo, desde: m.index + m[0].length });
    }
  }

  for (const { campo, desde } of aperturas.sort((a, b) => a.desde - b.desde)) {
    if (campo === 'folio' && res.sinFolio) continue;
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
