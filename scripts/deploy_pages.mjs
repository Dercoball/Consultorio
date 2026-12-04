// Publica la app en GitHub Pages: compila (con las variables de .env) y sube
// la carpeta dist a la rama gh-pages. En GitHub: Settings → Pages →
// "Deploy from a branch", rama gh-pages, carpeta / (root).
// Funciona en PowerShell, CMD o Git Bash.
//
// Uso: npm run deploy:pages
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const git = (args, opciones = {}) => String(execFileSync('git', args, { encoding: 'utf8', ...opciones }) ?? '').trim();
const hayRemota = () => {
  try { execFileSync('git', ['ls-remote', '--exit-code', '--heads', 'origin', 'gh-pages'], { stdio: 'ignore' }); return true; } catch { return false; }
};

execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'inherit' });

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
