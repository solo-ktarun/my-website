import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// src/assets/root holds the icon and the sharing picture: they need an address that never changes
export default defineConfig({ base: './', publicDir: 'src/assets/root', plugins: [react(), tailwindcss()] });
