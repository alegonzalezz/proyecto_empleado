import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { CSP_DIRECTIVES } from './src/lib/csp.ts';

export default defineConfig({
	plugins: [
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter(),
			csrf: {
				trustedOrigins: []
			},
			csp: {
				mode: 'auto',
				directives: {
					'default-src': [...CSP_DIRECTIVES['default-src']],
					'script-src': [...CSP_DIRECTIVES['script-src']],
					'style-src': [...CSP_DIRECTIVES['style-src']],
					'img-src': [...CSP_DIRECTIVES['img-src']],
					'font-src': [...CSP_DIRECTIVES['font-src']],
					'connect-src': [...CSP_DIRECTIVES['connect-src']],
					'frame-src': [...CSP_DIRECTIVES['frame-src']],
					'form-action': [...CSP_DIRECTIVES['form-action']],
					'frame-ancestors': [...CSP_DIRECTIVES['frame-ancestors']],
					'base-uri': [...CSP_DIRECTIVES['base-uri']],
					'object-src': [...CSP_DIRECTIVES['object-src']]
				}
			}
		})
	]
});
