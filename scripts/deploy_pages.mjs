// Publica la app en GitHub Pages: compila (con las variables de .env) y sube
// la carpeta dist a la rama gh-pages. En GitHub: Settings → Pages →
// "Deploy from a branch", rama gh-pages, carpeta / (root).
// Funciona en PowerShell, CMD o Git Bash.
//
// Antes de publicar revisa que el .env esté completo y corre las pruebas: si algo
// falla no se publica nada y la clínica sigue con la versión anterior.
//
// Uso: npm run deploy:pages
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { variablesFaltantes } from './revisar_env.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const git = (args, opciones = {}) => String(execFileSync('git', args, { encoding: 'utf8', ...opciones }) ?? '').trim();
const hayRemota = () => {
  try { execFileSync('git', ['ls-remote', '--exit-code', '--heads', 'origin', 'gh-pages'], { stdio: 'ignore' }); return true; } catch { return false; }
};

const alto = (mensaje) => { console.error(`\nNO SE PUBLICÓ. ${mensaje}`); process.exit(1); };

const faltan = variablesFaltantes(loadEnv('production', process.cwd(), 'VITE_'));
if (faltan.length) alto(`Falta o está mal en .env: ${faltan.join(', ')}.`);
if (git(['status', '--porcelain', '--untracked-files=no'])) alto('Hay cambios sin guardar en git: haz commit primero, para saber qué versión quedó publicada.');

const correr = (args, mensaje) => {
  try { execFileSync(process.execPath, args, { stdio: 'inherit' }); } catch { alto(mensaje); }
};
correr(['node_modules/vitest/vitest.mjs', 'run'], 'Fallaron las pruebas (arriba dice cuáles).');
correr(['node_modules/vite/bin/vite.js', 'build'], 'La app no compiló.');

const tmp = mkdtempSync(join(tmpdir(), 'gh-pages-'));
try {
  if (hayRemota()) {
    git(['fetch', '-q', 'origin', 'gh-pages']);
    git(['worktree', 'add', '-q', '-B', 'gh-pages', tmp, 'origin/gh-pages']);
  } else {
    git(['worktree', 'add', '-q', '--detach', tmp]);
    git(['-C', tmp, 'checkout', '-q', '--orphan', 'gh-pages']);
  }

  // Reemplaza todo el contenido por la compilación nueva
  for (const f of readdirSync(tmp)) if (f !== '.git') rmSync(join(tmp, f), { recursive: true, force: true });
  cpSync('dist', tmp, { recursive: true });
  writeFileSync(join(tmp, '.nojekyll'), ''); // que GitHub no procese la carpeta con Jekyll

  git(['-C', tmp, 'add', '-A']);
  let sinCambios = false;
  try { git(['-C', tmp, 'diff', '--cached', '--quiet']); sinCambios = true; } catch { /* hay cambios */ }
  if (sinCambios) {
    console.log('Sin cambios que publicar.');
  } else {
    git(['-C', tmp, 'commit', '-q', '-m', `Publicar app (${git(['rev-parse', '--short', 'HEAD'])})`]);
    git(['-C', tmp, 'push', '-q', 'origin', 'gh-pages'], { stdio: 'inherit' });
    console.log('Publicado en la rama gh-pages.');
  }
} finally {
  try { git(['worktree', 'remove', '--force', tmp], { stdio: 'ignore' }); } catch { /* ya no existe */ }
}
