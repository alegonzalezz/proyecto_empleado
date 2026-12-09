// Ver https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace Cloudflare {
		interface Env {
			SUPABASE_URL?: string;
			SUPABASE_PUBLISHABLE_KEY?: string;
			PUBLIC_TURNSTILE_SITE_KEY?: string;
			TURNSTILE_SECRET_KEY?: string;
		}
	}

	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		interface Platform {
			env: Cloudflare.Env;
			cf: CfProperties;
			ctx: ExecutionContext;
		}
	}
}

export {};
