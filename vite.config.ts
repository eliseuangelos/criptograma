import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' => todos os caminhos gerados (JS, CSS e JSON) são relativos.
// Funciona em https://usuario.github.io/nome-do-repositorio/ e em domínio próprio.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
});
