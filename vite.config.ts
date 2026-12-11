// vite.config.js
import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import Icons from 'unplugin-icons/vite';
import tailwindcss from '@tailwindcss/vite';


export default defineConfig({
	server: {
		host: '0.0.0.0'
	},
	build: {
		// Skip per-file gzip size reporting; it adds time and is only informational.
		reportCompressedSize: false
	},
	plugins: [
		sveltekit(),
		tailwindcss(),
		Icons({
			compiler: 'svelte'
		})
	]
});
