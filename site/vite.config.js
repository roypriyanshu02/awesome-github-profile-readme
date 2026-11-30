import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

/** @type {import('vite').UserConfig} */
const config = {
	plugins: [
		sveltekit({
			adapter: adapter({
				pages: 'build',
				assets: 'build'
			}),
			paths: {
				base:
					process.env.BASE_PATH ??
					(process.env.NODE_ENV === 'production' ? '/awesome-github-profile-readme' : '')
			},
			prerender: {
				handleHttpError: 'warn',
				handleMissingId: 'warn'
			}
		})
	]
};

export default config;
