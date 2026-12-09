<script lang="ts">
	import '../app.css';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { children, data }: { children: Snippet; data: LayoutData } = $props();

	const navItems = [
		{ href: '/', label: 'Inicio', exact: true, icon: 'home' },
		{ href: '/herramientas', label: 'Mis herramientas', exact: false, icon: 'tools' },
		{ href: '/cuenta', label: 'Cuenta', exact: false, icon: 'account' }
	] as const;

	const showBottomNav = $derived(
		data.authenticated &&
			!data.user?.mustChangePassword &&
			page.url.pathname !== '/login' &&
			page.url.pathname !== '/cambiar-contrasena'
	);

	function isActive(href: string, exact: boolean): boolean {
		if (exact) return page.url.pathname === href;
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}
</script>

<a href="#main-content" class="skip-link">Saltar al contenido principal</a>

<div class="app-shell">
	<header class="app-header">
		<div class="app-header-inner">
			<a href={resolve('/')} class="app-brand">
				<span class="app-brand-mark" aria-hidden="true">E</span>
				<span class="app-brand-copy">
					<span class="app-brand-title">Empleados</span>
					<span class="app-brand-sub">Sol Soft González</span>
				</span>
			</a>

			{#if data.authenticated && data.user?.mustChangePassword}
				<form method="POST" action={resolve('/logout')}>
					<button type="submit" class="btn btn-secondary btn-header">Salir</button>
				</form>
			{/if}
		</div>
	</header>

	<main id="main-content" class="app-main" class:app-main--no-nav={!showBottomNav} tabindex="-1">
		{#if data.authenticated && data.claveActualizada}
			<div class="alert-success alert-banner" role="status" aria-live="polite">
				Tu contraseña se actualizó correctamente.
			</div>
		{/if}
		{@render children()}
	</main>

	{#if showBottomNav}
		<nav class="bottom-nav" aria-label="Navegación principal">
			<ul class="bottom-nav-list">
				{#each navItems as item (item.href)}
					{@const active = isActive(item.href, item.exact)}
					<li class="bottom-nav-item">
						<a
							href={resolve(item.href)}
							class="bottom-nav-link"
							aria-current={active ? 'page' : undefined}
						>
							<span class="bottom-nav-icon" aria-hidden="true">
								{#if item.icon === 'home'}
									<svg
										viewBox="0 0 24 24"
										width="22"
										height="22"
										fill="none"
										stroke="currentColor"
										stroke-width="1.9"
										stroke-linecap="round"
										stroke-linejoin="round"
									>
										<path d="M3 10.5 12 3l9 7.5" />
										<path d="M5.5 9.5V20h13V9.5" />
										<path d="M9.5 20v-6h5v6" />
									</svg>
								{:else if item.icon === 'tools'}
									<svg
										viewBox="0 0 24 24"
										width="22"
										height="22"
										fill="none"
										stroke="currentColor"
										stroke-width="1.9"
										stroke-linecap="round"
										stroke-linejoin="round"
									>
										<path
											d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"
										/>
									</svg>
								{:else}
									<svg
										viewBox="0 0 24 24"
										width="22"
										height="22"
										fill="none"
										stroke="currentColor"
										stroke-width="1.9"
										stroke-linecap="round"
										stroke-linejoin="round"
									>
										<circle cx="12" cy="8" r="4" />
										<path d="M4 20a8 8 0 0 1 16 0" />
									</svg>
								{/if}
							</span>
							<span class="bottom-nav-label">{item.label}</span>
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}
</div>

<style>
	.app-shell {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}

	.app-header {
		position: sticky;
		top: 0;
		z-index: 20;
		padding-top: var(--safe-top);
		padding-left: var(--safe-left);
		padding-right: var(--safe-right);
		border-bottom: 1px solid var(--color-border);
		background-color: rgb(255 255 255 / 0.94);
		backdrop-filter: saturate(180%) blur(10px);
	}

	.app-header-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: var(--header-height);
		max-width: var(--content-max-width);
		margin: 0 auto;
		padding: 0.4rem 1rem;
	}

	.btn-header {
		padding: 0.45rem 0.95rem;
		font-size: 0.875rem;
	}

	.app-brand {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
		min-height: var(--touch-target);
	}

	.app-brand-mark {
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: var(--radius-sm);
		background-color: var(--color-brand-dark);
		color: #ffffff;
		font-weight: 700;
		font-size: 0.95rem;
		flex-shrink: 0;
	}

	.app-brand-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.18;
	}

	.app-brand-title {
		font-weight: 600;
		font-size: 0.98rem;
		letter-spacing: -0.015em;
		color: var(--color-text);
	}

	.app-brand-sub {
		font-size: 0.74rem;
		color: var(--color-text-muted);
	}

	.app-main {
		flex: 1;
		width: 100%;
		max-width: var(--content-max-width);
		margin: 0 auto;
		padding: 1.25rem max(1rem, var(--safe-right))
			calc(var(--bottom-nav-height) + var(--safe-bottom) + 1.5rem) max(1rem, var(--safe-left));
	}

	.app-main--no-nav {
		padding-bottom: calc(var(--safe-bottom) + 1.5rem);
	}

	.app-main:focus {
		outline: none;
	}

	.bottom-nav {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 30;
		padding-bottom: var(--safe-bottom);
		padding-left: var(--safe-left);
		padding-right: var(--safe-right);
		border-top: 1px solid var(--color-border);
		background-color: rgb(255 255 255 / 0.96);
		backdrop-filter: saturate(180%) blur(10px);
	}

	.bottom-nav-list {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-items: stretch;
		max-width: var(--content-max-width);
		margin: 0 auto;
		padding: 0.25rem 0.5rem;
		list-style: none;
	}

	.bottom-nav-item {
		display: flex;
	}

	.bottom-nav-link {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		min-height: 3.25rem;
		min-width: var(--touch-target);
		padding: 0.35rem 0.25rem;
		border-radius: var(--radius);
		color: var(--color-text-muted);
		font-size: 0.75rem;
		font-weight: 500;
		line-height: 1.15;
		text-align: center;
		transition:
			background-color 0.14s ease,
			color 0.14s ease;
	}

	.bottom-nav-link:hover {
		color: var(--color-text);
	}

	.bottom-nav-link[aria-current='page'] {
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
		font-weight: 600;
	}

	.bottom-nav-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.bottom-nav-label {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
