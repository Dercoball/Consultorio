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

// Números dichos con palabras (el reconocedor a veces no los convierte): "treinta y cuatro" → 34
const UNIDADES = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const BASICOS = {
  ...UNIDADES, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
  veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, cien: 100,
};
const alternativas = (o) => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const NUM = `(\\d+|(?:${alternativas(DECENAS)})(?:\\s+y\\s+(?:${alternativas(UNIDADES)}))?|${alternativas(BASICOS)})`;
const aNumero = (s) => {
  if (/^\d+$/.test(s)) return Number(s);
  const [dec, uni] = s.split(/\s+y\s+/);
  return DECENAS[dec] !== undefined ? DECENAS[dec] + (UNIDADES[uni] || 0) : BASICOS[s];
};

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
  { campo: 'puntos', re: new RegExp(`\\bsutura\\b(?!\\s+(?:de\\s+)?${NUM}\\s+puntos?)`, 'g'), valor: () => 1 },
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
  // Solo cuenta si se quitó: "quítale la hospitalización" (detector de abajo pone 0)
  { campo: 'diasHosp', re: /\b(?:hospitalizacion|dias de hospitalizacion)\b/g, valor: () => null, soloQuitar: true },
];

// Frases con las que alguien se corrige al dictar: "5 puntos, no no, ponle 3".
// Lo que sigue reemplaza al último dato dicho. Sin "no" ni "error" solos: "diabetes no
// controlada" y "error de refracción" son diagnósticos.
const CORRECCION = new RegExp(`\\b(?:${[
  'no no', 'no perdon', 'no espera', 'no mejor', 'no es', 'no era', 'no eran', 'ah no', 'este no',
  'perdon', 'perdona', 'perdoname', 'disculpa', 'disculpame', 'me equivoque', 'error mio',
  'corrijo', 'corrige', 'corrigelo', 'corrigela', 'corregir', 'correccion', 'rectifico', 'rectifica',
  'mejor ponle', 'mejor ponlo', 'mejor', 'mas bien', 'digo', 'o sea', 'quise decir', 'quiero decir',
  'en realidad', 'en vez de eso', 'en lugar de eso', 'cambialo a', 'cambiala a', 'cambialo por',
  'cambiala por', 'cambia a', 'cambia', 'ponle', 'ponlo', 'ponla', 'pon', 'que sea', 'que sean',
  'espera', 'olvidalo', 'olvida eso',
].sort((a, b) => b.length - a.length).join('|')})\\b`, 'g');

// Quitar algo ya dicho: "quítale la sutura", "ya no lleva certificado médico", "sin hospitalización"
const QUITAR_ANTES = /(?:\b(?:quita\w*|borra\w*|elimina\w*|cancela\w*|ya no(?: lleva| tiene| hubo)?|no lleva|no tiene|no hubo|sin))\s+(?:(?:el|la|los|las|lo|le|de|del|un|una|tambien|lo de)\s+)*$/;
const quitado = (p, en) => QUITAR_ANTES.test(p.slice(Math.max(0, en - 40), en));

// Tras una corrección: "…no, ponle 3" (número solo, sin "puntos" / "años" / "días")
const NUMERO_SOLO = new RegExp(`^(?:(?:a|que|sean?|son|eran?|es|el|la|de|en|por|tiene|tenia)\\s+)*${NUM}\\b(?!\\s+(?:anos?|mes|meses|puntos?|dias?)\\b)`);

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

/** Letras distintas entre dos textos (distancia de Levenshtein). */
const distancia = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
};

/**
 * Diagnóstico del catálogo que corresponde a lo dictado, para no crear duplicados:
 * sin importar espacios ("faringo amigdalitis" = FARINGOAMIGDALITIS) y con errores
 * pequeños del reconocedor ("gastroenteritis agudo" = GASTROENTERITIS AGUDA).
 */
const buscarDiagnostico = (dicho, catalogo) => {
  const clave = (s) => plano(s).replace(/[^a-z0-9]/g, '');
  const d = clave(dicho);
  if (!d) return null;
  const exacto = catalogo.find(x => clave(x) === d);
  if (exacto) return exacto;
  // Tolerancia según el largo: palabras cortas casi no se parecen por error (otitis ≠ colitis)
  const tolerancia = d.length >= 16 ? 2 : d.length >= 9 ? 1 : 0;
  if (!tolerancia) return null;
  let mejor = null;
  let mejorDist = tolerancia + 1;
  let empate = false;
  for (const x of catalogo) {
    const k = clave(x);
    if (Math.abs(k.length - d.length) > tolerancia) continue;
    const dist = distancia(k, d);
    if (dist < mejorDist) { mejor = x; mejorDist = dist; empate = false; }
    else if (dist === mejorDist) empate = true;
  }
  return mejor && !empate ? mejor : null;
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
      // "quítale la sutura" / "sin hospitalización": se quita (0) en lugar de llenarse
      const fuera = (d.campo === 'puntos' || d.campo === 'diasHosp') && quitado(p, m.index);
      if (d.soloQuitar && !fuera) continue;
      hallados.push({ campo: d.campo, en: m.index, valor: fuera ? 0 : d.valor(m) });
      marcas.push(m.index);
    }
  }

  // Procedimientos: todos los que se dijeron, en orden y sin contar dos veces el mismo tramo;
  // "quita el certificado médico" lo saca de la lista
  const tomados = [];
  const procs = [];
  for (const pr of PROCS_DICHOS) {
    for (const m of p.matchAll(pr.re)) {
      const fin = m.index + m[0].length;
      if (tomados.some(([a, b]) => m.index < b && fin > a)) continue;
      tomados.push([m.index, fin]);
      procs.push({ clave: pr.clave, en: m.index, fuera: quitado(p, m.index) });
      marcas.push(m.index);
    }
  }
  if (procs.length) {
    const lista = [];
    const quitar = [];
    for (const x of procs.sort((a, b) => a.en - b.en)) {
      if (x.fuera) {
        const i = lista.lastIndexOf(x.clave);
        if (i >= 0) lista.splice(i, 1);
        else quitar.push(x.clave); // dictado por partes: se quita del formulario
      } else lista.push(x.clave);
    }
    res.procedimientos = lista;
    if (quitar.length) res.quitarProcedimientos = quitar;
  }

  const aperturas = [];
  for (const c of CLAVES) {
    for (const m of p.matchAll(c.re)) {
      marcas.push(m.index);
      if (c.campo) aperturas.push({ campo: c.campo, desde: m.index + m[0].length });
    }
  }

  // Correcciones: lo que sigue a "no, perdón…" reemplaza al último dato que se dijo antes
  const correcciones = [...p.matchAll(CORRECCION)];
  for (const m of correcciones) marcas.push(m.index);
  for (const m of correcciones) {
    const desde = m.index + m[0].length;
    const hasta = Math.min(p.length, ...marcas.filter(i => i >= desde));
    const resto = limpiar(p.slice(desde, hasta));
    if (!resto) continue; // "no, perdón, diagnóstico otitis": la clave que sigue ya lo dice
    const ultApertura = aperturas.filter(a => a.desde <= m.index).at(-1);
    const ultDato = hallados.filter(h => h.en < m.index && h.valor).at(-1);
    if (ultDato && (!ultApertura || ultDato.en > ultApertura.desde)) {
      const n = resto.match(NUMERO_SOLO);
      if (!n) continue;
      const v = aNumero(n[1]);
      if (ultDato.campo === 'edad') hallados.push({ campo: 'edad', en: desde, valor: `${v}${String(ultDato.valor).endsWith('M') ? 'M' : ''}` });
      else if (ultDato.campo === 'puntos' || ultDato.campo === 'diasHosp') hallados.push({ campo: ultDato.campo, en: desde, valor: v });
    } else if (ultApertura) {
      aperturas.push({ campo: ultApertura.campo, desde });
    }
  }
  for (const h of hallados.sort((x, y) => x.en - y.en)) if (h.valor !== null) res[h.campo] = h.valor;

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
      res.diagnostico = valor.split(/\s+(?:mas|más|\+)\s+/i)
        .map(d => buscarDiagnostico(d, diagnosticos) || d.toUpperCase())
        .join(' + ');
    }
  }
  return res;
};

/**
 * Varios pacientes en un mismo dictado: cada "folio", "sin folio" o "siguiente paciente"
 * empieza uno nuevo. Devuelve el texto de cada paciente (uno solo si no hay separadores).
 * Un tramo que solo trae el folio ("folio 2003… no, folio 2004") se une al siguiente:
 * es una corrección, no otro paciente.
 */
export const separarPacientes = (texto) => {
  const original = String(texto || '');
  const p = plano(original);
  const cortes = [...p.matchAll(/\b(sin folio|folio|siguiente paciente)\b/g)].map(m => m.index);
  if (cortes[0] !== 0) cortes.unshift(0);
  const tramos = cortes
    .map((desde, i) => original.slice(desde, cortes[i + 1] ?? original.length).trim())
    .filter(Boolean);
  const pacientes = [];
  let pendiente = '';
  for (const t of tramos) {
    const tramo = pendiente ? `${pendiente} ${t}` : t;
    const d = interpretarDictado(t);
    const soloFolio = Object.keys(d).every(k => k === 'folio' || k === 'sinFolio');
    if (soloFolio) { pendiente = tramo; continue; }
    pacientes.push(tramo);
    pendiente = '';
  }
  if (pendiente) {
    if (pacientes.length) pacientes[pacientes.length - 1] += ` ${pendiente}`;
    else pacientes.push(pendiente);
  }
  return pacientes;
};

const TIPOS_IA = ['general', 'nocturna', 'corta_estancia', 'hospitalizacion', 'ingreso_programado', 'ayudantia'];
const entero = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : undefined);

/**
 * Lo que devolvió la IA, con la misma forma que interpretarDictado. Solo se aceptan
 * campos y valores conocidos: nada raro llega al formulario.
 */
const limpiarIA = (x, { diagnosticos, procedimientos }) => {
  if (!x || typeof x !== 'object') return {};
  const d = {};
  if (x.sinFolio === true) d.sinFolio = true;
  else if (x.folio) d.folio = formatoFolio(String(x.folio));
  if (x.paciente) d.paciente = tituloPersona(String(x.paciente));
  if (x.medico) d.medico = limpiar(String(x.medico)).replace(/^(doctora?|dra?\.?)\s+/i, '');
  if (x.sexo === 'M' || x.sexo === 'F') d.sexo = x.sexo;
  const edad = String(x.edad ?? '').toUpperCase().match(/^(\d{1,3})\s*(M)?$/);
  if (edad) d.edad = `${Number(edad[1])}${edad[2] || ''}`;
  if (x.diagnostico) {
    d.diagnostico = String(x.diagnostico).split(/\s*\+\s*/).filter(Boolean)
      .map(t => buscarDiagnostico(t, diagnosticos) || limpiar(t).toUpperCase()).join(' + ');
  }
  if (x.visita === 'primera_vez' || x.visita === 'subsecuente') d.visita = x.visita;
  if (TIPOS_IA.includes(x.tipo)) d.tipo = x.tipo;
  if (entero(x.puntos) !== undefined) d.puntos = entero(x.puntos);
  if (entero(x.diasHosp) !== undefined) d.diasHosp = entero(x.diasHosp);
  if (Array.isArray(x.procedimientos)) {
    const validas = new Set(procedimientos.map(p => p.clave));
    d.procedimientos = [...new Set(x.procedimientos.filter(c => validas.has(c)))];
  }
  return d;
};

/**
 * Interpreta el dictado con IA (DeepSeek, desde la función dictado-ia de Supabase): entiende
 * correcciones libres ("no, mejor ponle 3 puntos"). Devuelve la lista de pacientes con la
 * misma forma que interpretarDictado, o null si no se pudo (sin internet, sin sesión, la
 * función no está publicada…): entonces se usa el dictado sin IA.
 */
export const interpretarConIA = async (texto, { cliente, varios = false, diagnosticos = [], procedimientos = [], espera = 15000 } = {}) => {
  if (!cliente?.functions || !String(texto || '').trim()) return null;
  try {
    const tiempo = new Promise((_, no) => { setTimeout(() => no(new Error('tiempo')), espera); });
    const { data, error } = await Promise.race([
      cliente.functions.invoke('dictado-ia', {
        body: { texto, varios, procedimientos: procedimientos.map(({ clave, nombre }) => ({ clave, nombre })) },
      }),
      tiempo,
    ]);
    if (error || !Array.isArray(data?.pacientes)) return null;
    const pacientes = data.pacientes.map(x => limpiarIA(x, { diagnosticos, procedimientos }))
      .filter(d => Object.keys(d).length);
    return pacientes.length ? pacientes : null;
  } catch {
    return null;
  }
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
