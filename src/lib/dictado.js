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
// También como los parte o los pega el reconocedor: "treintaicuatro", "30 y 4", "veinti cuatro", "ciento dos"
const UNI = `(?:${alternativas(UNIDADES)}|[1-9])`;
const DEC = `(?:${alternativas(DECENAS)}|veinte|veinti|[2-9]0)`;
const NUM_SIMPLE = `(?:ciento\\s+)?(?:${DEC}\\s*[yi]\\s*${UNI}|veinti\\s+${UNI}|${alternativas(DECENAS)}|${alternativas(BASICOS)})|\\d+`;
const NUM = `(${NUM_SIMPLE})`;
// Para la edad también sin la "y": "treinta cuatro años"
const NUM_EDAD = `((?:ciento\\s+)?(?:${alternativas(DECENAS)})\\s+(?:${alternativas(UNIDADES)})|${NUM_SIMPLE})`;
const aNumero = (s) => {
  if (/^\d+$/.test(s)) return Number(s);
  const cien = s.match(/^ciento\s+/)?.[0] || '';
  const t = s.slice(cien.length);
  const valor = (x) => (/^\d+$/.test(x) ? Number(x) : DECENAS[x] ?? BASICOS[x] ?? 20); // 20: "veinti"
  const m = t.match(new RegExp(`^(${DEC})(?:\\s*[yi]\\s*|\\s+)(${UNI})$`));
  return (cien ? 100 : 0) + (m ? valor(m[1]) + valor(m[2]) : valor(t));
};

// Palabras clave que abren un campo: lo que sigue (hasta la siguiente clave) es su valor
const CLAVES = [
  { campo: 'folio', re: /\bfolio\b/g },
  { campo: 'paciente', re: /\b(paciente|nombre)\b/g },
  { campo: 'diagnostico', re: /\b(diagnostico|dx)\b/g },
  { campo: 'medico', re: /(?<!certificado )\b(doctora?|dra?|medic[oa])\b/g }, // "certificado médico" es procedimiento
  { campo: null, re: /\b(fecha|sexo|edad|visita|tipo de pago|tipo|procedimientos?)\b/g }, // solo cortan; su valor lo leen los detectores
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

// Fechas: "fecha 15 12 26", "fecha 15 de diciembre", "15 de diciembre del 2026", "fecha ayer"
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES = `(\\d{1,2}|${MESES.join('|')}|setiembre)`;
const ANIO = '(?:[\\s/.-]+(?:de(?:l)?\\s+)?(?:ano\\s+)?(\\d{4}|\\d{2}))?';
const FECHA_NUM = new RegExp(`\\bfecha\\s+(?:(?:es|de|del|el|dia)\\s+)*${NUM}[\\s/.-]+(?:de\\s+)?${MES}${ANIO}\\b`, 'g');
const FECHA_MES = new RegExp(`\\b(?:fecha\\s+(?:(?:es|de|del|el|dia)\\s+)*)?${NUM}\\s+de\\s+(${MESES.join('|')}|setiembre)${ANIO}\\b`, 'g');
// Sin decir "fecha": "Pablo Zacarías 15 12 26 55 años" (día mes año, con el año para no confundirla)
const FECHA_SUELTA = /(?<!\bfolio\s+)(?<!\d\s*)\b(\d{1,2})[\s/.-]+(\d{1,2})[\s/.-]+(\d{4}|\d{2})\b(?!\s*(?:anos?|mes|meses|puntos?|dias?)\b)/g;
const FECHA_REL = /\bfecha\s+(?:(?:es|de|del)\s+)*(hoy|ayer|antier|anteayer|antes de ayer)\b/g;
const pad2 = (n) => String(n).padStart(2, '0');
const isoLocal = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const hoyISO = () => isoLocal(new Date());

/** Día, mes y año dichos → "AAAA-MM-DD"; sin año, el más reciente que no sea futuro. Fecha inválida o futura: null. */
const armarFecha = (diaDicho, mesDicho, anioDicho, hoy) => {
  const dia = aNumero(diaDicho);
  const mes = /^\d+$/.test(mesDicho) ? Number(mesDicho) : (mesDicho === 'setiembre' ? 9 : MESES.indexOf(mesDicho) + 1);
  const anioHoy = Number(hoy.slice(0, 4));
  let anio = anioDicho ? Number(anioDicho) : anioHoy;
  if (anio < 100) anio += 2000;
  const valida = (a) => {
    const d = new Date(a, mes - 1, dia);
    return d.getMonth() === mes - 1 && d.getDate() === dia ? isoLocal(d) : null;
  };
  let iso = valida(anio);
  if (iso && !anioDicho && iso > hoy) iso = valida(anio - 1);
  return iso && iso <= hoy ? iso : null;
};
const fechaRelativa = (palabra, hoy) => {
  const d = new Date(`${hoy}T12:00:00`);
  d.setDate(d.getDate() - (palabra === 'hoy' ? 0 : palabra === 'ayer' ? 1 : 2));
  return isoLocal(d);
};

// "Hospitalización" sola (sin días) es el tipo de pago: ingreso hospitalario.
// No cuenta en "2 días de hospitalización", "hospitalización 3 días" ni "sin hospitalización".
const HOSP_SOLA = new RegExp(`(?<!\\bdias? (?:de )?)(?<!\\bcorta )\\b(?:hospitalizacion|hospitalizad[oa]|se hospitaliza|se interna|internamiento)\\b(?!\\s+(?:de\\s+|por\\s+)?${NUM}\\s+dias?\\b)`, 'g');

// Primera vez o subsecuente, como se dice y como lo escribe el reconocedor de voz: "1ra vez",
// "sub secuente", "su secuente", "consecuente". "Consecuente a una caída" es parte del diagnóstico.
const ANTES_VISITA = '\\b(?:(?:consulta|visita|cita|viene|vino|acude|de|por|su|la)\\s+)*';
const OCASION = '(?:vez|consulta|visita|cita)';
const PRIMERA_VEZ = new RegExp(`${ANTES_VISITA}(?:primera?|1\\s*\\.?\\s*(?:era|ra|er|a|ª)\\.?)\\s+${OCASION}\\b`, 'g');
const SUBSECUENTE = new RegExp(`${ANTES_VISITA}(?:${[
  '(?:sub\\s*|con\\s*)?secuentes?(?!\\s+(?:al?|de|con)\\b)', 'sub\\s*secuencia', 'subsiguientes?',
  `(?:segunda|tercera|2\\s*\\.?\\s*(?:da|a|ª)\\.?|3\\s*\\.?\\s*(?:era|ra|a|ª)\\.?)\\s+${OCASION}`,
  '(?<=\\b(?:consulta|visita|cita|paciente)\\s+(?:de\\s+)?)seguimiento',
].join('|')})\\b`, 'g');

// Sexo. "Niño" y "Varón" son también apellidos: solo cuentan con "sexo…" o "niña de 5 años"
const HOMBRE = 'masculin[oa]s?|hombre';
const MUJER = 'fem[ei]nin[oa]s?|mujer';
const sexoRe = (palabras, sueltas) => new RegExp(`\\bsexo\\s*:?\\s*(?:es\\s+)?(?:${palabras}|${sueltas})\\b|\\b(?:${palabras})\\b|\\b(?:${sueltas.split('|').filter(x => x.length > 4 || x.startsWith('nin')).join('|')})\\b(?=\\s+de\\s+${NUM}\\s*(?:anos?|mes|meses)\\b)`, 'g');

// Edad. Un número sin "años" cuenta junto al sexo ("femenino 34") o después de "edad"
const NO_EDAD = `\\b(?!\\s*(?:[yi]\\s|(?:${alternativas(UNIDADES)})\\b|[\\d/%-]|\\.\\d|anos?\\b|anitos\\b|mes\\b|meses\\b|puntos?\\b|dias?\\b|semanas?\\b|horas?\\b|de\\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)\\b))`;
const edadValida = (n) => (n > 0 && n <= 120 ? String(n) : null);
// "Hipertensión hace 3 años" no es la edad
const HACE = new RegExp(`\\b(?:hace|desde hace)\\s+(?:(?:como|unos|mas de)\\s+)?(?:(?:${DEC})\\s+(?:y\\s+)?)?$`);
// "folio 40 femenino", "15 12 26 femenino", "40 femenino" al inicio: folio y fecha, no la edad
const NO_ANTES_SEXO = /(?:\d|\bfolio|\b(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)(?:\s+del?)?)[\s/.-]*$|^\s*$/;

// Valores que se reconocen en cualquier parte del dictado
const DETECTORES = [
  { campo: 'fecha', re: FECHA_NUM, valor: (m, hoy) => armarFecha(m[1], m[2], m[3], hoy) },
  { campo: 'fecha', re: FECHA_MES, valor: (m, hoy) => armarFecha(m[1], m[2], m[3], hoy) },
  { campo: 'fecha', re: FECHA_SUELTA, valor: (m, hoy) => armarFecha(m[1], m[2], m[3], hoy) },
  { campo: 'fecha', re: FECHA_REL, valor: (m, hoy) => fechaRelativa(m[1], hoy) },
  { campo: 'sexo', re: sexoRe(HOMBRE, 'masc|varon|nino|m|h'), valor: () => 'M' },
  { campo: 'sexo', re: sexoRe(MUJER, 'fem|nina|f'), valor: () => 'F' },
  { campo: 'sinFolio', re: /\bsin folio\b/g, valor: () => true },
  // "3 meses de evolución" es parte del diagnóstico, no la edad. "1 año y 3 meses" → 1 año
  { campo: 'edad', re: new RegExp(`\\b${NUM_EDAD}\\s*(anos?|anitos?|meses|mes)\\b(?!\\s+(?:de\\s+(?:evolucion|antiguedad)|con\\s+(?:dolor|tos|fiebre))\\b)(?:\\s*,?\\s*(?:y\\s+|con\\s+)?(?:medio|${NUM_SIMPLE})(?:\\s+mes(?:es)?)?\\b(?<=medio|mes|meses))?`, 'g'), noAntes: HACE,
    valor: (m) => { const v = edadValida(aNumero(m[1])); return v && `${v}${m[2].startsWith('mes') ? 'M' : ''}`; } },
  { campo: 'edad', re: /\b(?:un\s+)?ano\s+y\s+medio\b/g, noAntes: HACE, valor: () => '1' },
  { campo: 'edad', re: new RegExp(`\\bedad\\s*[:,]?\\s*(?:(?:es|de|la|los|tiene|son)\\s+)*${NUM}${NO_EDAD}`, 'g'), valor: (m) => edadValida(aNumero(m[1])) },
  { campo: 'edad', re: new RegExp(`(?<=\\b(?:${HOMBRE}|${MUJER})\\s*,?\\s+(?:de\\s+)?)${NUM}${NO_EDAD}`, 'g'), valor: (m) => edadValida(aNumero(m[1])) },
  { campo: 'edad', re: new RegExp(`(?<![\\d\\p{L}])${NUM}(?=\\s*,?\\s+(?:sexo\\s+)?(?:${HOMBRE}|${MUJER})\\b)`, 'gu'), noAntes: NO_ANTES_SEXO, valor: (m) => edadValida(aNumero(m[1])) },
  { campo: 'visita', re: PRIMERA_VEZ, valor: () => 'primera_vez' },
  { campo: 'visita', re: SUBSECUENTE, valor: () => 'subsecuente' },
  { campo: 'puntos', re: new RegExp(`\\b(?:sutura\\s+(?:de\\s+)?)?${NUM}\\s+puntos?\\b`, 'g'), valor: (m) => aNumero(m[1]) },
  { campo: 'puntos', re: new RegExp(`\\bsutura\\b(?!\\s+(?:de\\s+)?${NUM}\\s+puntos?)`, 'g'), valor: () => 1 },
  // "Consulta general nocturna" es nocturna
  { campo: 'tipo', re: /\b(?:consultas?|cita|tipo(?: de pago)?)\s+(?:(?:es|de|en|la|consulta|medic[ao]|medicina|general)\s+)*nocturn[ao]s?\b/g, valor: () => 'nocturna' },
  { campo: 'tipo', re: /\b(?:consultas?|cita|tipo(?: de pago)?)\s+(?:(?:es|de|en|la|consulta|medic[ao]|medicina)\s+)*(?:general(?:es)?|normal|diurna)\b(?!\s+nocturn)/g, valor: () => 'general' },
  { campo: 'tipo', re: /\bcorta estancia\b/g, valor: () => 'corta_estancia' },
  { campo: 'tipo', re: /\bingreso hospitalario\b/g, valor: () => 'hospitalizacion' },
  { campo: 'tipo', re: /\bingreso programado\b/g, valor: () => 'ingreso_programado' },
  { campo: 'tipo', re: /\bayudantia\b/g, valor: () => 'ayudantia' },
  { campo: 'tipo', re: HOSP_SOLA, valor: () => 'hospitalizacion', hospSola: true },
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
// Dónde empieza "quítale la…" / "sin…": ahí se corta el dato anterior ("cefalea sin hospitalización" → CEFALEA)
const inicioQuitar = (p, en) => {
  const desde = Math.max(0, en - 40);
  const m = p.slice(desde, en).match(QUITAR_ANTES);
  return m ? desde + m.index : en;
};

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

/**
 * Separa el folio de lo que se dijo después: "407 Pablo Zacarías" → { codigo: "407", resto: "Pablo Zacarías" }.
 * Folio = una letra opcional ("B", "be") y números. Si no empieza así, todo es folio.
 */
const separarFolio = (valor) => {
  const letras = Object.keys(LETRAS).join('|');
  const m = plano(valor).match(new RegExp(`^(?:(?:[a-z]|${letras})(?:\\s*-\\s*|\\s+)?)?\\d+(?:[\\s-]+\\d+)*(?:-?[a-z](?![a-z]))?`));
  if (!m) return { codigo: valor, resto: '' };
  // Sin muletillas sueltas: "folio 2003 no, perdón, folio 2004" no es un paciente llamado "No"
  const resto = limpiar(valor.slice(m[0].length))
    .replace(/^(?:(?:paciente|nombre|es|de|del|el|la|no|si|sí|este|eh|y|o)\b\s*)+/i, '')
    .replace(/(?:\s*\b(?:no|si|sí|este|eh|y|o))+$/i, '');
  return { codigo: valor.slice(0, m[0].length), resto: /[a-záéíóúñ]{3}/i.test(resto) ? resto : '' };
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

// Palabras sueltas que no son un dato: no se avisa de ellas
const RELLENO = 'a|al|ah|ahora|bueno|con|consulta|cita|de|del|e|eh|el|ella|en|entonces|es|este|esta|la|las|le|listo|lo|los|no|o|ok|paciente|para|pues|por|que|se|si|siguiente|su|tiene|un|una|vez|viene|visita|y|ya';
const RELLENO_INICIO = new RegExp(`^(?:(?:${RELLENO})(?:\\s+|$))+`);
const RELLENO_FIN = new RegExp(`(?:(?:^|\\s+)(?:${RELLENO}))+$`);
/** Quita el relleno de las orillas: "y este neumonía" → "neumonía". */
const sinRelleno = (s) => {
  const v = limpiar(s);
  const t = v.slice(plano(v).match(RELLENO_INICIO)?.[0].length || 0);
  return t.slice(0, t.length - (plano(t).match(RELLENO_FIN)?.[0].length || 0));
};
// Dos a seis palabras sin números ni verbos de consulta: "Ana López", no "acude por dolor"
const pareceNombre = (s) => /^\p{L}+(?:\s+\p{L}+){1,5}$/u.test(s)
  && !/\b(acude|viene|presenta|refiere|tiene|trae|con|por|sin|dolor|fiebre|tos)\b/.test(plano(s));

/**
 * Interpreta el texto dictado y dice también qué palabras no supo dónde poner.
 * @param {string} texto lo que reconoció el navegador
 * @param {{ diagnosticos?: string[], hoy?: string }} opciones diagnósticos del catálogo para escribirlos igual; hoy "AAAA-MM-DD"
 * @returns {{ datos: { folio?, sinFolio?, fecha?, paciente?, medico?, sexo?, edad?, diagnostico?, visita?, puntos?, tipo?, diasHosp?, procedimientos?: string[] }, sueltos: string[] }}
 */
export const interpretarConSueltos = (texto, { diagnosticos = [], hoy = hoyISO() } = {}) => {
  const original = String(texto || '');
  const p = plano(original);
  const res = {};
  const marcas = []; // posiciones donde empieza otro dato: cortan el valor de una clave
  const usados = []; // tramos [desde, hasta) que sí se entendieron; el resto queda suelto

  // Si un dato se dice dos veces gana el último: "masculino… no, femenino"
  const hallados = [];
  for (const d of DETECTORES) {
    for (const m of p.matchAll(d.re)) {
      // "quítale la sutura" / "sin hospitalización": se quita (0) en lugar de llenarse
      const fuera = (d.campo === 'puntos' || d.campo === 'diasHosp') && quitado(p, m.index);
      if (d.soloQuitar && !fuera) continue;
      if (d.hospSola && quitado(p, m.index)) { usados.push([inicioQuitar(p, m.index), m.index + m[0].length]); continue; } // "sin hospitalización" no es ingreso
      if (d.noAntes?.test(p.slice(0, m.index))) continue;
      const valor = fuera ? 0 : d.valor(m, hoy);
      if (valor === null) continue; // fecha que no existe o futura, edad imposible
      hallados.push({ campo: d.campo, en: m.index, valor });
      const inicio = fuera ? inicioQuitar(p, m.index) : m.index;
      marcas.push(inicio);
      usados.push([inicio, m.index + m[0].length]);
    }
  }
  // "No es primera vez", sin decir nada más de la visita, es subsecuente (y al revés).
  // "Primera vez, no, es subsecuente" es una corrección: gana lo último, como siempre.
  const visitas = hallados.filter(h => h.campo === 'visita');
  if (visitas.length === 1 && /\bno\s+(?:es\s+)?$/.test(p.slice(0, visitas[0].en))) {
    visitas[0].valor = visitas[0].valor === 'primera_vez' ? 'subsecuente' : 'primera_vez';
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
      const fuera = quitado(p, m.index);
      procs.push({ clave: pr.clave, en: m.index, fuera });
      const inicio = fuera ? inicioQuitar(p, m.index) : m.index;
      marcas.push(inicio);
      usados.push([inicio, fin]);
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
      usados.push([m.index, m.index + m[0].length]);
      if (c.campo) aperturas.push({ campo: c.campo, desde: m.index + m[0].length });
    }
  }
  // Sin decir "folio": si empieza con el número ("407 Pablo Zacarías…"), ese es el folio
  if (!aperturas.some(a => a.campo === 'folio') && !/\bsin folio\b/.test(p)) {
    const inicio = p.match(/^\s*(?:(?:el|es|este)\s+)*/)[0].length;
    // "15 días de nacido" no es el folio 15
    if (/^(?:[a-z]\s*-?\s*)?\d+\b(?!\s*(?:dias?|semanas?|horas?)\b)/.test(p.slice(inicio)) && !hallados.some(h => h.en === inicio)) {
      aperturas.push({ campo: 'folio', desde: inicio });
    }
  }

  // Correcciones: lo que sigue a "no, perdón…" reemplaza al último dato que se dijo antes
  const correcciones = [...p.matchAll(CORRECCION)];
  for (const m of correcciones) {
    marcas.push(m.index);
    usados.push([m.index, m.index + m[0].length]);
  }
  for (const m of correcciones) {
    const desde = m.index + m[0].length;
    const hasta = Math.min(p.length, ...marcas.filter(i => i >= desde));
    const resto = limpiar(p.slice(desde, hasta));
    if (!resto) continue; // "no, perdón, diagnóstico otitis": la clave que sigue ya lo dice
    // El último que se dijo, no el último que se buscó: "sutura 5 puntos 34 años digo 43" corrige la edad
    const ultApertura = aperturas.filter(a => a.desde <= m.index).sort((x, y) => x.desde - y.desde).at(-1);
    const ultDato = hallados.filter(h => h.en < m.index && h.valor).sort((x, y) => x.en - y.en).at(-1);
    if (ultDato && (!ultApertura || ultDato.en > ultApertura.desde)) {
      const n = resto.match(NUMERO_SOLO);
      if (!n) continue;
      usados.push([desde, hasta]);
      const v = aNumero(n[1]);
      if (ultDato.campo === 'edad') hallados.push({ campo: 'edad', en: desde, valor: `${v}${String(ultDato.valor).endsWith('M') ? 'M' : ''}` });
      else if (ultDato.campo === 'puntos' || ultDato.campo === 'diasHosp') hallados.push({ campo: ultDato.campo, en: desde, valor: v });
    } else if (ultApertura) {
      aperturas.push({ campo: ultApertura.campo, desde });
    }
  }
  for (const h of hallados.sort((x, y) => x.en - y.en)) if (h.valor !== null) res[h.campo] = h.valor;

  // Lo que se dijo después de cada clave. Vacío si solo hay conectores: "paciente de primera vez"
  // no es un paciente llamado "de"
  for (const a of aperturas.sort((x, y) => x.desde - y.desde)) {
    a.hasta = Math.min(p.length, ...marcas.filter(i => i >= a.desde));
    // Sin conectores sueltos: "paciente es Juan Pérez de 34 años" → "Juan Pérez"
    a.valor = limpiar(original.slice(a.desde, a.hasta))
      .replace(/^(?:(?:es|de|del|el|la)(?:\s+|$))+/i, '')
      .replace(/(?:(?:^|\s+)(?:de|del|con|y|es|el|la|sexo|edad))+$/i, '');
  }

  const sueltos = [];
  // "Ana López 34": un nombre no lleva números; si falta la edad, es esa
  const ponerPaciente = (dicho) => {
    const m = dicho.match(/^(\D*?)\s+(\d+)$/);
    if (m && !res.edad && edadValida(Number(m[2]))) res.edad = m[2];
    else if (m) sueltos.push(m[2]);
    res.paciente = tituloPersona(m ? m[1] : dicho);
  };
  for (const { campo, desde, hasta, valor } of aperturas) {
    if (!valor) continue;
    if (campo === 'folio' && res.sinFolio) continue;
    usados.push([desde, hasta]);
    if (campo === 'folio') {
      // "folio 407 Pablo Zacarías Galván": el folio es solo el número (con su letra);
      // el nombre que sigue sin decir "paciente" es el del paciente
      let { codigo, resto } = separarFolio(valor);
      // "folio 408 15 12 26": los tres últimos números son la fecha si forman una válida
      const g = plano(codigo).trim().split(/\s+/);
      const fechaPegada = g.length >= 4 && /^\d+$/.test(g.at(-4)) && armarFecha(g.at(-3), g.at(-2), g.at(-1), hoy);
      if (fechaPegada && g.slice(-3).every(x => /^\d+$/.test(x))) {
        codigo = codigo.trim().split(/\s+/).slice(0, -3).join(' ');
        if (!res.fecha) res.fecha = fechaPegada;
      }
      res.folio = formatoFolio(codigo);
      if (resto) {
        if (aperturas.some(a => a.campo === 'paciente' && a.valor && a.desde > desde)) sueltos.push(resto);
        else ponerPaciente(resto);
      }
    } else if (campo === 'paciente') ponerPaciente(valor);
    else if (campo === 'medico') {
      if (plano(valor) !== 'general') res.medico = valor; // "médico general" no es un apellido
    } else if (campo === 'diagnostico') {
      // "diagnóstico faringitis general": si así no está en el catálogo pero FARINGITIS sí, "general" es el tipo
      const fin = plano(valor).match(/\s+(general|nocturna)$/);
      if (fin && !res.tipo && !buscarDiagnostico(valor, diagnosticos) && buscarDiagnostico(valor.slice(0, fin.index), diagnosticos)) {
        res.tipo = fin[1];
        res.diagnostico = buscarDiagnostico(valor.slice(0, fin.index), diagnosticos);
        continue;
      }
      // Varios diagnósticos: "faringitis más otitis" → "FARINGITIS + OTITIS"; si está en el catálogo, se escribe igual
      res.diagnostico = valor.split(/\s+(?:mas|más|\+)\s+/i)
        .map(d => buscarDiagnostico(d, diagnosticos) || d.toUpperCase())
        .join(' + ');
    }
  }

  // Lo que quedó entre un dato y otro sin que nadie lo tomara
  let hasta = 0;
  for (const [desde, fin] of [...usados.sort((x, y) => x[0] - y[0]), [p.length, p.length]]) {
    if (desde > hasta) {
      const t = sinRelleno(original.slice(hasta, desde));
      // "paciente subsecuente Ana López", "paciente femenino de 34 años Ana López": el nombre va después
      if (!res.paciente && pareceNombre(t) && !buscarDiagnostico(t, diagnosticos)
        && aperturas.some(a => a.campo === 'paciente' && !a.valor && a.desde <= hasta)) res.paciente = tituloPersona(t);
      else if (!res.tipo && /^(general|nocturna)$/.test(plano(t))) res.tipo = plano(t);
      else if (!res.diagnostico && buscarDiagnostico(t, diagnosticos)) res.diagnostico = buscarDiagnostico(t, diagnosticos);
      else if (/\d|\p{L}{3}/u.test(t)) sueltos.push(t);
    }
    hasta = Math.max(hasta, fin);
  }
  return { datos: res, sueltos };
};

/** Solo los campos que se reconocieron (ver interpretarConSueltos). */
export const interpretarDictado = (texto, opciones) => interpretarConSueltos(texto, opciones).datos;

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
const limpiarIA = (x, { diagnosticos, procedimientos, hoy }) => {
  if (!x || typeof x !== 'object') return {};
  const d = {};
  if (x.sinFolio === true) d.sinFolio = true;
  else if (x.folio) d.folio = formatoFolio(String(x.folio));
  const f = String(x.fecha ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (f) {
    const iso = armarFecha(String(Number(f[3])), String(Number(f[2])), f[1], hoy);
    if (iso) d.fecha = iso;
  }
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
export const interpretarConIA = async (texto, { cliente, varios = false, diagnosticos = [], procedimientos = [], hoy = hoyISO(), espera = 15000 } = {}) => {
  if (!cliente?.functions || !String(texto || '').trim()) return null;
  try {
    const tiempo = new Promise((_, no) => { setTimeout(() => no(new Error('tiempo')), espera); });
    const { data, error } = await Promise.race([
      cliente.functions.invoke('dictado-ia', {
        body: { texto, varios, hoy, procedimientos: procedimientos.map(({ clave, nombre }) => ({ clave, nombre })) },
      }),
      tiempo,
    ]);
    if (error || !Array.isArray(data?.pacientes)) return null;
    const pacientes = data.pacientes.map(x => limpiarIA(x, { diagnosticos, procedimientos, hoy }))
      .filter(d => Object.keys(d).length);
    // General o nocturna solo si se dijo: la IA no la adivina
    const p = plano(texto);
    for (const d of pacientes) {
      if ((d.tipo === 'nocturna' && !/nocturn/.test(p)) || (d.tipo === 'general' && !/general|normal|diurna/.test(p))) delete d.tipo;
    }
    return pacientes.length ? pacientes : null;
  } catch {
    return null;
  }
};

/** Lo que quedó suelto y la IA tampoco puso en ningún campo. */
export const sueltosSinIA = (sueltos, ia) => {
  const puesto = plano(Object.values(ia).flat().join(' '));
  return sueltos.filter(s => !puesto.includes(plano(s)));
};

/** El navegador puede reconocer voz (Chrome, Edge, Safari). */
export const dictadoDisponible = () => typeof window !== 'undefined'
  && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Todo lo dicho en una sesión del reconocedor, incluido lo que aún no marca como final: Safari
 * en iPhone a menudo cierra sin marcar el último tramo ("…femenino 34 años consulta general").
 * Chrome en Android repite lo ya dicho en cada resultado: se queda el más completo.
 */
export const textoDeResultados = (results) => {
  const partes = [];
  for (const res of Array.from(results)) {
    const t = res[0].transcript.trim();
    if (!t) continue;
    const prev = partes.at(-1)?.toLowerCase();
    if (prev && t.toLowerCase().startsWith(prev)) partes[partes.length - 1] = t;
    else if (!prev || !prev.startsWith(t.toLowerCase())) partes.push(t);
  }
  return partes.join(' ');
};

/** Crea el reconocedor de voz en español de México. */
export const crearReconocedor = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const r = new SR();
  r.lang = 'es-MX';
  r.continuous = true;
  r.interimResults = true;
  return r;
};
