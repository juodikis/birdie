import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import pkg from './package.json';

export default defineConfig({
	define: {
		__APP_VERSION__: JSON.stringify(pkg.version),
	},
	plugins: [react(), tailwindcss()],
	server: {
		proxy: {
			'/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
			'/ws': { target: 'ws://127.0.0.1:3000', ws: true },
		},
	},
	build: {
		outDir: 'dist',
		emptyOutDir: true,
	},
});
