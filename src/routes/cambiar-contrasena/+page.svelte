<script lang="ts">
	import { resolve } from '$app/paths';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Cambiar contraseña · App de Empleados</title>
</svelte:head>

<div class="auth-wrap">
	<section class="card auth-card">
		<div class="auth-header">
			<span class="eyebrow">Seguridad de la cuenta</span>
			<h1>Cambiar contraseña</h1>
			{#if data.mustChangePassword}
				<p>Antes de continuar, elegí una contraseña personal para reemplazar la clave temporal.</p>
			{:else}
				<p>Ingresá tu contraseña actual y definí una nueva clave personal.</p>
			{/if}
		</div>

		{#if form?.error}
			<div class="alert-error alert-banner" role="alert" aria-live="polite">
				{form.error}
			</div>
		{/if}

		<form method="POST" class="auth-form">
			<div class="field">
				<label for="current_password">Contraseña actual</label>
				<input
					id="current_password"
					name="current_password"
					type="password"
					class="input"
					required
					autocomplete="current-password"
					aria-invalid={form?.fieldErrors?.current_password?.[0] ? 'true' : undefined}
					aria-describedby={form?.fieldErrors?.current_password?.[0]
						? 'current_password-error'
						: undefined}
				/>
				{#if form?.fieldErrors?.current_password?.[0]}
					<p id="current_password-error" class="field-error">
						{form.fieldErrors.current_password[0]}
					</p>
				{/if}
			</div>

			<div class="field">
				<label for="new_password">Nueva contraseña</label>
				<input
					id="new_password"
					name="new_password"
					type="password"
					class="input"
					required
					minlength="8"
					maxlength="72"
					autocomplete="new-password"
					aria-invalid={form?.fieldErrors?.new_password?.[0] ? 'true' : undefined}
					aria-describedby={form?.fieldErrors?.new_password?.[0]
						? 'new_password-hint new_password-error'
						: 'new_password-hint'}
				/>
				<span id="new_password-hint" class="field-hint">
					Mínimo 8 caracteres, con al menos una letra y un número.
				</span>
				{#if form?.fieldErrors?.new_password?.[0]}
					<p id="new_password-error" class="field-error">{form.fieldErrors.new_password[0]}</p>
				{/if}
			</div>

			<div class="field">
				<label for="confirm_password">Confirmar nueva contraseña</label>
				<input
					id="confirm_password"
					name="confirm_password"
					type="password"
					class="input"
					required
					minlength="8"
					maxlength="72"
					autocomplete="new-password"
					aria-invalid={form?.fieldErrors?.confirm_password?.[0] ? 'true' : undefined}
					aria-describedby={form?.fieldErrors?.confirm_password?.[0]
						? 'confirm_password-error'
						: undefined}
				/>
				{#if form?.fieldErrors?.confirm_password?.[0]}
					<p id="confirm_password-error" class="field-error">
						{form.fieldErrors.confirm_password[0]}
					</p>
				{/if}
			</div>

			<div class="stack-actions">
				<button type="submit" class="btn btn-primary btn-full">Guardar nueva contraseña</button>
				{#if !data.mustChangePassword}
					<a href={resolve('/cuenta')} class="btn btn-secondary btn-full">Cancelar</a>
				{/if}
			</div>
		</form>
	</section>
</div>
