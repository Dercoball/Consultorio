#!/usr/bin/env bash
# Publica la función dictado-ia en Supabase y le guarda la clave de DeepSeek.
# La página sigue en GitHub Pages; solo la llamada a la IA vive en Supabase.
#
# Primera vez: npx supabase login   (abre el navegador)
# Uso:         npm run deploy:dictado
set -euo pipefail

cd "$(dirname "$0")/.."

leer() { grep -E "^$1=" .env | tail -1 | cut -d= -f2- | tr -d '\r"'"'"; }
url="$(leer VITE_SUPABASE_URL)"
ref="$(echo "$url" | sed -E 's#https?://([^.]+)\.supabase\.co.*#\1#')"
clave="$(leer DEEPSEEK_API_KEY)"

[ -n "$ref" ] || { echo "Falta VITE_SUPABASE_URL en .env"; exit 1; }
[ -n "$clave" ] || { echo "Falta DEEPSEEK_API_KEY en .env"; exit 1; }

npx supabase secrets set "DEEPSEEK_API_KEY=$clave" --project-ref "$ref"
npx supabase functions deploy dictado-ia --project-ref "$ref" --use-api
echo "Función dictado-ia publicada."
