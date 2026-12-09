<script lang="ts">
	import { formatFechaCorta } from '#lib/datetime.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Mis herramientas · App de Empleados</title>
</svelte:head>

<section class="section-stack">
	<header class="page-header">
		<span class="eyebrow">Equipamiento</span>
		<h1>Mis herramientas</h1>
		<p>
			{#if data.herramientas.length > 0}
				{data.herramientas.length}
				{data.herramientas.length === 1
					? 'herramienta con asignación activa a tu nombre.'
					: 'herramientas con asignación activa a tu nombre.'}
			{:else}
				Herramientas con asignación activa a tu nombre.
			{/if}
		</p>
	</header>

	{#if data.errorMessage}
		<div class="alert-error" role="alert" aria-live="polite">
			{data.errorMessage}
		</div>
	{:else if data.herramientas.length === 0}
		<div class="empty-state">
			<h2>No tenés herramientas asignadas</h2>
			<p>
				Cuando tengas herramientas entregadas, vas a ver acá el nombre, código de serie, categoría y
				fecha de entrega.
			</p>
		</div>
	{:else}
		<ul class="tool-list" aria-label="Herramientas asignadas">
			{#each data.herramientas as herramienta (herramienta.asignacion_id)}
				{@const observaciones = herramienta.observaciones?.trim() || null}
				<li>
					<article class="card tool-card">
						<div class="tool-card-header">
							<h2 class="tool-name">{herramienta.nombre}</h2>
							<span class="badge badge-neutral">{herramienta.categoria}</span>
						</div>

						<div class="serial-row">
							<span class="serial-label">N.° de serie</span>
							<span class="serial-badge">{herramienta.codigo_serie}</span>
						</div>

						<dl class="detail-list tool-details">
							<div class="detail-item">
								<dt>Fecha de entrega</dt>
								<dd class="tnum">{formatFechaCorta(herramienta.fecha_entrega)}</dd>
							</div>

							{#if observaciones}
								<div class="detail-item">
									<dt>Observaciones</dt>
									<dd>{observaciones}</dd>
								</div>
							{/if}
						</dl>
					</article>
				</li>
			{/each}
		</ul>
	{/if}
</section>
