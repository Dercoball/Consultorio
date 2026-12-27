// Dictado con IA: convierte lo dictado en los campos de la captura, entendiendo
// correcciones ("no, perdón, ponle 5 puntos") como lo haría una persona.
//
// La clave de DeepSeek vive aquí (secreto de Supabase), nunca en la página de GitHub Pages.
// Solo responde a usuarios con sesión iniciada en la app.
//
// Publicar:  npm run deploy:dictado  (sube la función y la clave)
// Clave:     npx supabase secrets set DEEPSEEK_API_KEY=sk-...

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), {
  status,
  headers: { ...CORS, 'Content-Type': 'application/json' },
});

const TIPOS = {
  general: 'consulta general',
  nocturna: 'consulta nocturna',
  corta_estancia: 'corta estancia',
  hospitalizacion: 'ingreso hospitalario',
  ingreso_programado: 'ingreso programado',
  ayudantia: 'ayudantía',
};

const instrucciones = (procedimientos: { clave: string; nombre: string }[], varios: boolean, hoy: string) => `
Eres el asistente de captura de un consultorio médico en México. Recibes lo que una doctora
dictó por voz (transcrito automáticamente, puede traer errores de reconocimiento y no trae
puntuación) y devuelves los datos de ${varios ? 'cada paciente' : 'UN solo paciente'} en JSON.

CORRECCIONES (lo más importante): la doctora se corrige mientras dicta. Siempre gana lo
ÚLTIMO que dijo para cada dato, y lo que corrigió se descarta por completo. Ejemplos de cómo
se corrige: "no", "no no", "no perdón", "perdón", "disculpa", "me equivoqué", "error mío",
"corrijo", "corrige", "corrígelo", "corrección", "rectifico", "mejor", "mejor ponle",
"más bien", "digo", "o sea", "quise decir", "quiero decir", "en realidad", "en vez de",
"en lugar de", "cámbialo a", "cambia", "ponle", "ponlo", "que sea", "era", "eran", "es",
"no era", "no es … es …", "espera", "ah no", "olvídalo", "bórralo", "quita", "quítale",
"sin", "ya no", "cancela", "elimina". Ejemplos:
- "sutura 5 puntos no no ponle 3" → puntos 3
- "diagnóstico faringitis perdón otitis media" → diagnóstico OTITIS MEDIA
- "34 años digo 43" → edad 43
- "masculino no espera femenino" → sexo F
- "férula y certificado médico, quita el certificado" → solo férula
- "sutura 4 puntos… bórrala, no lleva sutura" → puntos 0
- "2 días de hospitalización, no, mejor 3" → diasHosp 3
- "doctor Pérez, corrígelo, es la doctora Iñiguez" → médico Iñiguez
Si quitan algo que ya se había dicho, devuélvelo vacío/0 en lugar de omitirlo.

DÓNDE VA CADA COSA (el dictado no trae comas; sepáralo por el sentido, no por el orden):
- Suele dictar así: "folio 407 Pablo Zacarías Galván fecha 15 12 26 edad 55 años sexo masculino
  diagnóstico neumonía adquirida en la comunidad hospitalización". Ahí: folio "407", paciente
  "Pablo Zacarías Galván", fecha 2026-12-15, edad "55", sexo "M", diagnóstico "NEUMONÍA ADQUIRIDA
  EN LA COMUNIDAD" y tipo "hospitalizacion".
- El folio es SOLO el código (números y a veces una letra). Las palabras que siguen al número
  (un nombre de persona) son el paciente aunque no diga "paciente" o "nombre".
- Palabras como "fecha", "edad", "sexo", "diagnóstico", "tipo" abren su dato y cierran el anterior:
  nunca las metas dentro de otro campo.
- A veces NO dice la palabra clave: "407 Pablo Zacarías Galván 15 12 26 55 años masculino neumonía".
  Igual reconoce cada dato por su forma: el número del inicio es el folio, el nombre de persona es el
  paciente, tres números día-mes-año son la fecha, "N años/meses" es la edad, y la enfermedad o
  padecimiento (aunque no diga "diagnóstico") es el diagnóstico.
- Un tipo de pago dicho al final ("hospitalización", "corta estancia", "nocturna") es el tipo, no
  parte del diagnóstico.

CAMPOS (omite los que no se dijeron, salvo que se hayan quitado):
- folio: solo el código, letras en mayúscula; "be 2003" → "B-2003", "2003" → "2003".
- sinFolio: true si dijo "sin folio".
- fecha: "AAAA-MM-DD". Hoy es ${hoy}. Se dicta día, mes y año: "15 12 26" o "15 de diciembre del 26"
  → 2026-12-15 (año de 2 cifras = 20xx; sin año, el más reciente que no sea futuro). "hoy", "ayer",
  "antier" cuentan desde hoy. Nunca una fecha futura. Omítela si no la dijo.
- paciente: nombre completo con mayúscula inicial ("Juan Pérez López").
- sexo: "M" (masculino/hombre/niño) o "F" (femenino/mujer/niña).
- edad: años como número en texto ("34"); si son meses, número + "M" ("3M"). "3 meses de evolución" NO es la edad.
  Un número junto al sexo es la edad aunque no diga "años": "femenino 34", "Ana López 34 femenino" → "34".
- diagnostico: en MAYÚSCULAS; varios se unen con " + " ("FARINGITIS + OTITIS").
- visita: "primera_vez" o "subsecuente" ("segunda vez" = subsecuente). El reconocedor de voz la escribe
  mal a menudo: "sub secuente", "su secuente", "consecuente" = subsecuente; "1ra vez" = primera_vez.
  "paciente subsecuente" y "paciente de primera vez" son la visita, NUNCA el nombre del paciente.
- medico: solo el nombre/apellido del médico como lo dijo (sin "doctor"/"doctora").
- tipo: una de ${Object.entries(TIPOS).map(([k, v]) => `"${k}" (${v})`).join(', ')}.
  "hospitalización", "se hospitaliza", "se interna" sin días = "hospitalizacion"; "nocturna" = "nocturna"; "general" = "general".
  Nunca lo deduzcas de la hora: si no lo dijo, omítelo.
- puntos: número de puntos de sutura (sutura sin número = 1; quitada = 0).
- diasHosp: número de días de hospitalización (quitada = 0).
- procedimientos: lista de claves, solo de esta lista (quitado = no lo incluyas; si quitaron todos, []):
${procedimientos.map(p => `  ${p.clave}: ${p.nombre}`).join('\n')}

Convierte números dichos con palabras ("treinta y cuatro" → 34). No inventes datos.
${varios
    ? 'Puede haber VARIOS pacientes: cada "folio", "sin folio" o "siguiente paciente" empieza uno nuevo (un folio corregido de inmediato no es otro paciente).'
    : 'Es UN solo paciente: aunque diga varios folios, son correcciones; queda el último.'}

Responde SOLO con JSON: {"pacientes": [ { ...campos } ]}
`.trim();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder({ error: 'Método no permitido' }, 405);

  // Solo usuarios con sesión iniciada (no basta la clave pública de la página)
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return responder({ error: 'Inicia sesión para usar el dictado con IA' }, 401);

  const clave = Deno.env.get('DEEPSEEK_API_KEY');
  if (!clave) return responder({ error: 'Falta DEEPSEEK_API_KEY en los secretos de Supabase' }, 500);

  let cuerpo: { texto?: string; varios?: boolean; hoy?: string; procedimientos?: { clave: string; nombre: string }[] };
  try { cuerpo = await req.json(); } catch { return responder({ error: 'Cuerpo inválido' }, 400); }
  const texto = String(cuerpo.texto ?? '').trim().slice(0, 6000);
  if (!texto) return responder({ pacientes: [] });
  // La fecha de hoy la manda el teléfono (hora de México); si no, la del servidor
  const hoy = /^\d{4}-\d{2}-\d{2}$/.test(String(cuerpo.hoy)) ? String(cuerpo.hoy) : new Date().toISOString().slice(0, 10);

  const r = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
    body: JSON.stringify({
      model: 'deepseek-chat',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: instrucciones(cuerpo.procedimientos ?? [], Boolean(cuerpo.varios), hoy) },
        { role: 'user', content: texto },
      ],
    }),
  });
  if (!r.ok) return responder({ error: `DeepSeek respondió ${r.status}` }, 502);

  try {
    const data = await r.json();
    const json = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
    return responder({ pacientes: Array.isArray(json.pacientes) ? json.pacientes : [] });
  } catch {
    return responder({ error: 'DeepSeek no devolvió JSON' }, 502);
  }
});
