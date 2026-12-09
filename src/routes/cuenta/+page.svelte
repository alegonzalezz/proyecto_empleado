<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Cuenta · App de Empleados</title>
</svelte:head>

<section class="section-stack">
	<header class="page-header">
		<span class="eyebrow">Perfil</span>
		<h1>Cuenta</h1>
		<p>Datos de acceso, cambio de contraseña y cierre de sesión.</p>
	</header>

	<div class="card">
		<h2 class="card-title">Tu sesión</h2>
		<dl class="detail-list">
			<div class="detail-item">
				<dt>Email</dt>
				<dd>{data.email}</dd>
			</div>
		</dl>
	</div>

	<div class="card">
		<h2 class="card-title">Seguridad y acceso</h2>
		<div class="stack-actions">
			<a href={resolve('/cambiar-contrasena')} class="btn btn-primary btn-full">
				Cambiar contraseña
			</a>

			<form method="POST" action={resolve('/logout')}>
				<button type="submit" class="btn btn-danger-outline btn-full">Cerrar sesión</button>
			</form>
		</div>
	</div>
</section>
