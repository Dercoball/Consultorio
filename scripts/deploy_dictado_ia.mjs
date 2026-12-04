// Publica la función dictado-ia en Supabase y le guarda la clave de DeepSeek.
// La página sigue en GitHub Pages; solo la llamada a la IA vive en Supabase.
// Funciona en PowerShell, CMD o Git Bash.
//
// Primera vez: npx supabase login   (abre el navegador)
// Uso:         npm run deploy:dictado
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const env = Object.fromEntries(readFileSync('.env', 'utf8').split(/\r?\n/)
  .map(l => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean)
  .map(([, k, v]) => [k, v.trim().replace(/^["']|["']$/g, '')]));

const ref = (env.VITE_SUPABASE_URL || '').match(/^https?:\/\/([^.]+)\.supabase\.co/)?.[1];
const clave = env.DEEPSEEK_API_KEY;
if (!ref) { console.error('Falta VITE_SUPABASE_URL en .env'); process.exit(1); }
if (!clave) { console.error('Falta DEEPSEEK_API_KEY en .env'); process.exit(1); }
if (!/^[\w-]+$/.test(clave)) { console.error('DEEPSEEK_API_KEY tiene caracteres raros; revísala en .env'); process.exit(1); }

const correr = (args) => {
  // Un solo texto: en Windows npx necesita la terminal (los valores ya se revisaron arriba)
  const r = spawnSync(['npx', 'supabase', ...args, '--project-ref', ref].join(' '), { stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

correr(['secrets', 'set', `DEEPSEEK_API_KEY=${clave}`]);
correr(['functions', 'deploy', 'dictado-ia', '--use-api']);
console.log('Función dictado-ia publicada.');
