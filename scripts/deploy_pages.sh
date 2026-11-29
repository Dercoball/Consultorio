#!/usr/bin/env bash
# Publica la app en GitHub Pages: compila (con las variables de .env) y sube
# la carpeta dist a la rama gh-pages. En GitHub: Settings → Pages →
# "Deploy from a branch", rama gh-pages, carpeta / (root).
#
# Uso: npm run deploy:pages
set -euo pipefail

cd "$(dirname "$0")/.."
npx vite build

tmp="$(mktemp -d)"
trap 'git worktree remove --force "$tmp" >/dev/null 2>&1 || true' EXIT

if git ls-remote --exit-code --heads origin gh-pages >/dev/null 2>&1; then
  git fetch -q origin gh-pages
  git worktree add -q -B gh-pages "$tmp" origin/gh-pages
else
  git worktree add -q --detach "$tmp"
  git -C "$tmp" checkout -q --orphan gh-pages
fi

# Reemplaza todo el contenido por la compilación nueva
git -C "$tmp" rm -rq --ignore-unmatch . >/dev/null 2>&1 || true
find "$tmp" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$tmp/"
touch "$tmp/.nojekyll"   # que GitHub no procese la carpeta con Jekyll

git -C "$tmp" add -A
if git -C "$tmp" diff --cached --quiet; then
  echo "Sin cambios que publicar."
else
  git -C "$tmp" commit -q -m "Publicar app ($(git rev-parse --short HEAD))"
  git -C "$tmp" push -q origin gh-pages
  echo "Publicado en la rama gh-pages."
fi
