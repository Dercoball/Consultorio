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

const instrucciones = (procedimientos: { clave: string; nombre: string }[], varios: boolean) => `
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

CAMPOS (omite los que no se dijeron, salvo que se hayan quitado):
- folio: texto tal cual, letras en mayúscula; "be 2003" → "B-2003", "2003" → "2003".
- sinFolio: true si dijo "sin folio".
- paciente: nombre completo con mayúscula inicial ("Juan Pérez López").
- sexo: "M" (masculino/hombre/niño) o "F" (femenino/mujer/niña).
- edad: años como número en texto ("34"); si son meses, número + "M" ("3M"). "3 meses de evolución" NO es la edad.
- diagnostico: en MAYÚSCULAS; varios se unen con " + " ("FARINGITIS + OTITIS").
- visita: "primera_vez" o "subsecuente" ("segunda vez" = subsecuente).
- medico: solo el nombre/apellido del médico como lo dijo (sin "doctor"/"doctora").
- tipo: una de ${Object.entries(TIPOS).map(([k, v]) => `"${k}" (${v})`).join(', ')}.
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

  let cuerpo: { texto?: string; varios?: boolean; procedimientos?: { clave: string; nombre: string }[] };
  try { cuerpo = await req.json(); } catch { return responder({ error: 'Cuerpo inválido' }, 400); }
  const texto = String(cuerpo.texto ?? '').trim().slice(0, 6000);
  if (!texto) return responder({ pacientes: [] });

  const r = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
    body: JSON.stringify({
      model: 'deepseek-chat',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: instrucciones(cuerpo.procedimientos ?? [], Boolean(cuerpo.varios)) },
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
