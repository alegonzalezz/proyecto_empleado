<script lang="ts">
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Iniciar sesión · App de Empleados</title>
	{#if data.turnstileSiteKey}
		<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
	{/if}
</svelte:head>

<div class="auth-wrap">
	<section class="card auth-card">
		<div class="auth-header">
			<span class="eyebrow">Acceso exclusivo para empleados</span>
			<h1>Iniciar sesión</h1>
			<p>Ingresá con el email y la contraseña que te entregó el equipo.</p>
		</div>

		{#if data.motivo === 'salio'}
			<div class="alert-success alert-banner" role="status" aria-live="polite">
				Cerraste sesión correctamente.
			</div>
		{:else if data.motivo === 'sin_acceso'}
			<div class="alert-error alert-banner" role="alert" aria-live="polite">
				Tu acceso a la app no está habilitado. Contactá al equipo si necesitás ayuda.
			</div>
		{/if}

		{#if data.devTurnstileBypass}
			<div class="meta-note alert-banner">
				Modo desarrollo: Turnstile desactivado hasta configurar <code>
					PUBLIC_TURNSTILE_SITE_KEY
				</code>
				y <code>TURNSTILE_SECRET_KEY</code> en <code>.dev.vars</code>.
			</div>
		{/if}

		{#if data.turnstileMissingInProd}
			<div class="alert-error alert-banner" role="alert" aria-live="polite">
				El inicio de sesión no está disponible temporalmente. Contactá al equipo.
			</div>
		{/if}

		{#if form?.error}
			<div class="alert-error alert-banner" role="alert" aria-live="polite">
				{form.error}
			</div>
		{/if}

		<form method="POST" class="auth-form">
			<div class="field">
				<label for="email">Email</label>
				<input
					id="email"
					name="email"
					type="email"
					inputmode="email"
					autocapitalize="none"
					class="input"
					required
					autocomplete="email"
					aria-invalid={form?.fieldErrors?.email?.[0] ? 'true' : undefined}
					aria-describedby={form?.fieldErrors?.email?.[0] ? 'email-error' : undefined}
					value={form?.email ?? ''}
					placeholder="nombre@empresa.com.ar"
				/>
				{#if form?.fieldErrors?.email?.[0]}
					<p id="email-error" class="field-error">{form.fieldErrors.email[0]}</p>
				{/if}
			</div>

			<div class="field">
				<label for="password">Contraseña</label>
				<input
					id="password"
					name="password"
					type="password"
					class="input"
					required
					autocomplete="current-password"
					aria-invalid={form?.fieldErrors?.password?.[0] ? 'true' : undefined}
					aria-describedby={form?.fieldErrors?.password?.[0] ? 'password-error' : undefined}
					placeholder="Tu contraseña"
				/>
				{#if form?.fieldErrors?.password?.[0]}
					<p id="password-error" class="field-error">{form.fieldErrors.password[0]}</p>
				{/if}
			</div>

			{#if data.turnstileSiteKey}
				<div class="turnstile-box">
					<div class="cf-turnstile" data-sitekey={data.turnstileSiteKey} data-language="es"></div>
				</div>
			{/if}

			<div class="stack-actions">
				<button
					type="submit"
					class="btn btn-primary btn-full"
					disabled={data.turnstileMissingInProd}
				>
					Ingresar
				</button>
			</div>
		</form>

		<p class="auth-footer-note">
			¿Olvidaste tu contraseña o necesitás un acceso? Pedile el reseteo al equipo.
		</p>
	</section>
</div>
