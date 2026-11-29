import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Rutas relativas: la misma compilación sirve en la raíz o en GitHub Pages (/Consultorio/)
  base: './',
})
