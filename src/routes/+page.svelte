<script lang="ts">
	import {
		buildMapsHref,
		buildPhoneHref,
		formatFechaHoraArgentina,
		formatFechaVisita,
		formatRangoHorario
	} from '#lib/datetime.ts';
	import type {
		EmpleadoCatalogoHerramienta,
		EstadoCita,
		EstadoPedidoHerramienta,
		PedidoHerramienta
	} from '#lib/server/database.types.ts';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const referenceNow = $derived(new Date(data.loadedAt));

	const catalogoById = $derived.by(() => {
		const index: Record<string, EmpleadoCatalogoHerramienta> = {};
		for (const item of data.catalogoHerramientas) {
			index[item.herramienta_id] = item;
		}
		return index;
	});

	function getEstadoMeta(estado: EstadoCita): { label: string; badgeClass: string } {
		if (estado === 'suspendida') {
			return { label: 'Suspendida', badgeClass: 'badge badge-danger' };
		}
		if (estado === 'finalizada') {
			return { label: 'Finalizada', badgeClass: 'badge badge-success' };
		}
		return { label: 'Programada', badgeClass: 'badge badge-info' };
	}

	function getEstadoPedidoMeta(estado: EstadoPedidoHerramienta): {
		label: string;
		badgeClass: string;
	} {
		if (estado === 'aprobada') {
			return { label: 'Aprobada', badgeClass: 'badge badge-success' };
		}
		if (estado === 'rechazada') {
			return { label: 'Rechazada', badgeClass: 'badge badge-danger' };
		}
		if (estado === 'cancelada') {
			return { label: 'Cancelada', badgeClass: 'badge badge-neutral' };
		}
		return { label: 'Pendiente', badgeClass: 'badge badge-warning' };
	}

	function formatCompaneroNombre(nombre: string, apellido: string): string {
		return `${nombre} ${apellido}`.trim();
	}

	function getFlashMessage(flashOk: PageData['flashOk']): string | null {
		if (flashOk === 'comentario') {
			return 'Comentario guardado correctamente.';
		}
		if (flashOk === 'pedido') {
			return 'Pedido de herramienta enviado. El equipo lo revisará a la brevedad.';
		}
		if (flashOk === 'pedido_cancelado') {
			return 'Pedido cancelado correctamente.';
		}
		return null;
	}

	function getComentarioForm(citaId: string) {
		if (form && form.action === 'comentar' && form.citaId === citaId) {
			return form;
		}
		return null;
	}

	function getPedidoForm(citaId: string) {
		if (form && form.action === 'pedirHerramienta' && form.citaId === citaId) {
			return form;
		}
		return null;
	}

	const flashMessage = $derived(getFlashMessage(data.flashOk));
</script>

<svelte:head>
	<title>Inicio · App de Empleados</title>
</svelte:head>

{#snippet pedidoCard(pedido: PedidoHerramienta, citaId: string)}
	{@const estadoMeta = getEstadoPedidoMeta(pedido.estado)}
	{@const tool = pedido.herramienta_id ? (catalogoById[pedido.herramienta_id] ?? null) : null}
	{@const detalle = pedido.detalle?.trim() || null}
	{@const respuesta = pedido.comentario_respuesta?.trim() || null}
	<li class="pedido-item" class:pedido-item--canceled={pedido.estado === 'cancelada'}>
		<div class="pedido-item-header">
			<div class="pedido-item-title-group">
				{#if tool}
					<p class="pedido-title">{tool.nombre}</p>
					<span class="pedido-category">{tool.categoria}</span>
				{:else if pedido.herramienta_id}
					<p class="pedido-title">Herramienta solicitada</p>
				{:else}
					<p class="pedido-title">{detalle ?? 'Pedido de herramienta'}</p>
				{/if}
			</div>
			<span class={estadoMeta.badgeClass}>{estadoMeta.label}</span>
		</div>

		{#if detalle && pedido.herramienta_id}
			<p class="pedido-detail">{detalle}</p>
		{/if}

		<time class="pedido-meta tnum" datetime={pedido.created_at}>
			Pedido el {formatFechaHoraArgentina(pedido.created_at)}
		</time>

		{#if respuesta}
			<div class="pedido-response">
				<p class="pedido-response-title">Respuesta del equipo</p>
				<p>{respuesta}</p>
			</div>
		{/if}

		{#if pedido.estado === 'pendiente'}
			<form method="POST" action="?/cancelarPedido" class="pedido-cancel-form">
				<input type="hidden" name="pedido_id" value={pedido.id} />
				<input type="hidden" name="cita_id" value={citaId} />
				<button type="submit" class="btn btn-danger-outline btn-full">Cancelar pedido</button>
			</form>
		{/if}
	</li>
{/snippet}

{#snippet pedidoHerramientaForm(citaId: string, idPrefix: string)}
	{@const pedidoForm = getPedidoForm(citaId)}
	{@const selectedToolId = pedidoForm?.values?.herramienta_id ?? ''}
	{@const toolError = pedidoForm?.fieldErrors?.herramienta_id?.[0] ?? null}
	{@const detalleError = pedidoForm?.fieldErrors?.detalle?.[0] ?? null}
	{@const formError = pedidoForm?.fieldErrors?._form?.[0] ?? null}
	{@const detalleDescribedBy = [
		`${idPrefix}-detalle-hint`,
		detalleError ? `${idPrefix}-detalle-error` : null,
		formError ? `${idPrefix}-form-error` : null
	]
		.filter(Boolean)
		.join(' ')}
	<form method="POST" action="?/pedirHerramienta" class="inline-form pedido-form">
		<input type="hidden" name="cita_id" value={citaId} />

		<div class="field">
			<label for={`${idPrefix}-herramienta`}>Herramienta del catálogo (opcional)</label>
			<select
				id={`${idPrefix}-herramienta`}
				name="herramienta_id"
				class="select"
				aria-invalid={toolError || formError ? 'true' : undefined}
				aria-describedby={toolError
					? `${idPrefix}-herramienta-error`
					: formError
						? `${idPrefix}-form-error`
						: undefined}
			>
				<option value="" selected={!selectedToolId}>— Seleccionar del catálogo (opcional) —</option>
				{#each data.catalogoHerramientas as item (item.herramienta_id)}
					<option value={item.herramienta_id} selected={selectedToolId === item.herramienta_id}>
						{item.nombre} ({item.categoria})
					</option>
				{/each}
			</select>
			{#if toolError}
				<p id={`${idPrefix}-herramienta-error`} class="field-error">{toolError}</p>
			{/if}
		</div>

		<div class="field">
			<label for={`${idPrefix}-detalle`}>Detalle o herramienta adicional (opcional)</label>
			<textarea
				id={`${idPrefix}-detalle`}
				name="detalle"
				class="textarea textarea--compact"
				rows="2"
				maxlength="200"
				aria-invalid={detalleError || formError ? 'true' : undefined}
				aria-describedby={detalleDescribedBy}
				placeholder="Ej.: Escalera de 6 metros, alargue, mechas de 8 mm..."
				>{pedidoForm?.values?.detalle ?? ''}</textarea
			>
			<span id={`${idPrefix}-detalle-hint`} class="field-hint">
				Elegí del catálogo, escribí un detalle (máx. 200 caracteres) o completá ambos.
			</span>
			{#if detalleError}
				<p id={`${idPrefix}-detalle-error`} class="field-error">{detalleError}</p>
			{/if}
			{#if formError}
				<p id={`${idPrefix}-form-error`} class="field-error">{formError}</p>
			{/if}
		</div>

		<button type="submit" class="btn btn-primary btn-full">Pedir herramienta</button>
	</form>
{/snippet}

<section class="section-stack">
	<header class="page-header">
		<span class="eyebrow">Inicio</span>
		<h1>Próxima visita</h1>
		<p>Consultá tu próxima visita, dejá comentarios de lo hecho y pedí herramientas.</p>
	</header>

	{#if flashMessage}
		<div class="alert-success" role="status" aria-live="polite">
			{flashMessage}
		</div>
	{/if}

	{#if form?.error}
		<div class="alert-error" role="alert" aria-live="polite">
			{form.error}
		</div>
	{/if}

	{#if data.accionesErrorMessage}
		<div class="alert-error" role="alert" aria-live="polite">
			{data.accionesErrorMessage}
		</div>
	{/if}

	{#if data.errorMessage}
		<div class="alert-error" role="alert" aria-live="polite">
			{data.errorMessage}
		</div>
	{:else if !data.proxima}
		<div class="empty-state">
			<h2>No tenés visitas programadas</h2>
			<p>
				Cuando te asignen una nueva visita, la vas a ver acá con su horario, dirección y cuadrilla.
			</p>
		</div>
	{:else}
		{@const visita = data.proxima}
		{@const estadoMeta = getEstadoMeta(visita.estado)}
		{@const mapsHref = buildMapsHref(visita.cliente_direccion)}
		{@const phoneHref = buildPhoneHref(visita.cliente_telefono)}
		{@const observaciones = visita.observaciones?.trim() || null}
		{@const motivoSuspension = visita.comentario_estado?.trim() || null}
		{@const comentariosProxima = data.comentariosPorCita[visita.cita_id] ?? []}
		{@const pedidosProxima = data.pedidosPorCita[visita.cita_id] ?? []}
		{@const canComentarProxima = visita.fecha <= data.hoyArgentina}
		{@const canPedirProxima = visita.estado === 'pendiente' && visita.fecha >= data.hoyArgentina}
		{@const comentarioFormProxima = getComentarioForm(visita.cita_id)}

		<article
			class="card visit-hero"
			class:visit-hero--suspended={visita.estado === 'suspendida'}
			aria-labelledby="proxima-visita-cliente"
		>
			<div class="visit-card-top">
				<div>
					<p class="visit-date-label">{formatFechaVisita(visita.fecha, referenceNow)}</p>
					<h2 id="proxima-visita-cliente" class="visit-client">{visita.cliente_nombre}</h2>
				</div>
				<span class={estadoMeta.badgeClass}>{estadoMeta.label}</span>
			</div>

			<div class="visit-time-row tnum" aria-label="Horario de la visita">
				<svg
					viewBox="0 0 24 24"
					width="18"
					height="18"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="12" cy="12" r="9" />
					<polyline points="12 7 12 12 15.5 14" />
				</svg>
				<span>{formatRangoHorario(visita.hora_inicio, visita.hora_fin)}</span>
			</div>

			{#if visita.estado === 'suspendida'}
				<div class="suspension-notice" role="status">
					<p class="suspension-notice-title">Visita suspendida</p>
					<p>{motivoSuspension ?? 'Sin motivo informado. Consultá con el equipo.'}</p>
				</div>
			{/if}

			{#if mapsHref || phoneHref}
				<div class="visit-actions">
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					{#if mapsHref}
						<a
							href={mapsHref}
							target="_blank"
							rel="noopener noreferrer"
							class="visit-action-btn visit-action-btn--primary"
							aria-label={`Cómo llegar a ${visita.cliente_nombre} en Google Maps`}
						>
							<svg
								viewBox="0 0 24 24"
								width="18"
								height="18"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z" />
								<circle cx="12" cy="11" r="2.2" />
							</svg>
							<span>Ver mapa</span>
						</a>
					{/if}

					{#if phoneHref}
						<a
							href={phoneHref}
							class="visit-action-btn"
							aria-label={`Llamar a ${visita.cliente_nombre} al ${visita.cliente_telefono}`}
						>
							<svg
								viewBox="0 0 24 24"
								width="18"
								height="18"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path
									d="M22 16.92v3a2 2 0 0 1-2.18 2 19.86 19.86 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.86 19.86 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z"
								/>
							</svg>
							<span>Llamar</span>
						</a>
					{/if}
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</div>
			{/if}

			<hr class="visit-divider" />

			<dl class="detail-list">
				{#if visita.cliente_direccion?.trim()}
					<div class="detail-item">
						<dt>Dirección</dt>
						<dd>{visita.cliente_direccion.trim()}</dd>
					</div>
				{/if}

				{#if visita.cliente_telefono?.trim()}
					<div class="detail-item">
						<dt>Teléfono</dt>
						<dd class="tnum">{visita.cliente_telefono.trim()}</dd>
					</div>
				{/if}

				<div class="detail-item">
					<dt>Compañeros de cuadrilla</dt>
					<dd>
						{#if visita.companeros.length > 0}
							<ul class="crew-list">
								{#each visita.companeros as companero, index (`${companero.nombre}-${companero.apellido}-${index}`)}
									<li class="crew-chip">
										{formatCompaneroNombre(companero.nombre, companero.apellido)}
									</li>
								{/each}
							</ul>
						{:else}
							<span class="muted-text">Vas solo en esta visita</span>
						{/if}
					</dd>
				</div>

				{#if observaciones}
					<div class="detail-item">
						<dt>Observaciones</dt>
						<dd>
							<div class="visit-notes">{observaciones}</div>
						</dd>
					</div>
				{/if}
			</dl>

			<hr class="visit-divider" />

			<section class="visit-subsection" aria-labelledby="proxima-comentarios-heading">
				<div class="subsection-header">
					<h3 id="proxima-comentarios-heading" class="subsection-title">Comentarios de lo hecho</h3>
					{#if comentariosProxima.length > 0}
						<span class="count-pill tnum">{comentariosProxima.length}</span>
					{/if}
				</div>

				{#if canComentarProxima}
					{@const comentarioError = comentarioFormProxima?.fieldErrors?.comentario?.[0] ?? null}
					<form method="POST" action="?/comentar" class="inline-form">
						<input type="hidden" name="cita_id" value={visita.cita_id} />
						<div class="field">
							<label for="comentario-proxima">Registrar avance o novedades</label>
							<textarea
								id="comentario-proxima"
								name="comentario"
								class="textarea"
								rows="3"
								maxlength="500"
								required
								aria-invalid={comentarioError ? 'true' : undefined}
								aria-describedby={comentarioError
									? 'comentario-proxima-hint comentario-proxima-error'
									: 'comentario-proxima-hint'}
								placeholder="Contá qué tareas se realizaron o cualquier novedad de la visita..."
								>{comentarioFormProxima?.values?.comentario ?? ''}</textarea
							>
							<span id="comentario-proxima-hint" class="field-hint">
								Máximo 500 caracteres. Los comentarios quedan visibles para el equipo.
							</span>
							{#if comentarioError}
								<p id="comentario-proxima-error" class="field-error">{comentarioError}</p>
							{/if}
						</div>
						<button type="submit" class="btn btn-primary btn-full">Guardar comentario</button>
					</form>
				{:else}
					<p class="meta-note">
						Los comentarios de lo hecho se habilitan a partir del día de la visita.
					</p>
				{/if}

				{#if comentariosProxima.length > 0}
					<ul class="comment-list" aria-label="Historial de tus comentarios en esta visita">
						{#each comentariosProxima as item (item.id)}
							<li class="comment-item">
								<p class="comment-text">{item.comentario}</p>
								<time class="comment-meta tnum" datetime={item.created_at}>
									{formatFechaHoraArgentina(item.created_at)}
								</time>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="subsection-empty">Todavía no dejaste comentarios en esta visita.</p>
				{/if}
			</section>

			<hr class="visit-divider" />

			<section class="visit-subsection" aria-labelledby="proxima-pedidos-heading">
				<div class="subsection-header">
					<h3 id="proxima-pedidos-heading" class="subsection-title">Pedidos de herramientas</h3>
					{#if pedidosProxima.length > 0}
						<span class="count-pill tnum">{pedidosProxima.length}</span>
					{/if}
				</div>

				{#if pedidosProxima.length > 0}
					<ul class="pedido-list" aria-label="Tus pedidos de herramientas para esta visita">
						{#each pedidosProxima as pedido (pedido.id)}
							{@render pedidoCard(pedido, visita.cita_id)}
						{/each}
					</ul>
				{:else}
					<p class="subsection-empty">No tenés pedidos de herramientas para esta visita.</p>
				{/if}

				{#if canPedirProxima}
					<div class="subsection-form-block">
						<h4 class="subsection-subtitle">Nuevo pedido para esta visita</h4>
						{@render pedidoHerramientaForm(visita.cita_id, 'proxima')}
					</div>
				{:else if visita.estado === 'suspendida'}
					<p class="meta-note">
						Esta visita está suspendida; no se pueden realizar pedidos de herramientas.
					</p>
				{:else}
					<p class="meta-note">
						Solo se pueden pedir herramientas para visitas pendientes de hoy o futuras.
					</p>
				{/if}
			</section>
		</article>

		{#if data.siguientes.length > 0}
			<section aria-labelledby="siguientes-visitas-heading">
				<div class="section-header-row">
					<h2 id="siguientes-visitas-heading" class="section-heading">Siguientes visitas</h2>
					<span class="count-pill tnum">{data.siguientes.length}</span>
				</div>

				<ul class="visit-list">
					{#each data.siguientes as siguiente (siguiente.cita_id)}
						{@const siguienteEstado = getEstadoMeta(siguiente.estado)}
						{@const siguienteMotivo = siguiente.comentario_estado?.trim() || null}
						{@const siguienteDireccion = siguiente.cliente_direccion?.trim() || null}
						{@const pedidosSiguiente = data.pedidosPorCita[siguiente.cita_id] ?? []}
						{@const pendientesSiguiente = pedidosSiguiente.filter(
							(p) => p.estado === 'pendiente'
						).length}
						{@const canPedirSiguiente =
							siguiente.estado === 'pendiente' && siguiente.fecha >= data.hoyArgentina}
						{@const openSiguienteDisclosure =
							form?.citaId === siguiente.cita_id &&
							(form.action === 'pedirHerramienta' || form.action === 'cancelarPedido')}

						<li>
							<article
								class="card visit-item"
								class:visit-item--suspended={siguiente.estado === 'suspendida'}
							>
								<div class="visit-item-header">
									<div class="visit-item-when">
										<span class="visit-item-date">
											{formatFechaVisita(siguiente.fecha, referenceNow)}
										</span>
										<span class="visit-item-time tnum">
											{formatRangoHorario(siguiente.hora_inicio, siguiente.hora_fin)}
										</span>
									</div>
									<span class={siguienteEstado.badgeClass}>{siguienteEstado.label}</span>
								</div>

								<h3 class="visit-item-client">{siguiente.cliente_nombre}</h3>

								{#if siguiente.estado === 'suspendida'}
									<div class="suspension-notice suspension-notice--compact">
										<p>
											<strong>Motivo:</strong>
											{siguienteMotivo ?? 'Sin motivo informado.'}
										</p>
									</div>
								{/if}

								<div class="visit-item-meta">
									{#if siguienteDireccion}
										<p class="visit-meta-line">
											<svg
												viewBox="0 0 24 24"
												width="16"
												height="16"
												fill="none"
												stroke="currentColor"
												stroke-width="2"
												stroke-linecap="round"
												stroke-linejoin="round"
												aria-hidden="true"
											>
												<path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z" />
												<circle cx="12" cy="11" r="2.2" />
											</svg>
											<span>{siguienteDireccion}</span>
										</p>
									{/if}

									<p class="visit-meta-line">
										<svg
											viewBox="0 0 24 24"
											width="16"
											height="16"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
											aria-hidden="true"
										>
											<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
											<circle cx="9" cy="7" r="4" />
											<path d="M22 21v-2a4 4 0 0 0-3-3.87" />
											<path d="M16 3.13a4 4 0 0 1 0 7.75" />
										</svg>
										<span>
											{#if siguiente.companeros.length > 0}
												{siguiente.companeros
													.map((c) => formatCompaneroNombre(c.nombre, c.apellido))
													.join(', ')}
											{:else}
												<span class="muted-text">Vas solo</span>
											{/if}
										</span>
									</p>
								</div>

								{#if pedidosSiguiente.length > 0 || canPedirSiguiente}
									<details class="visit-disclosure" open={openSiguienteDisclosure || undefined}>
										<summary class="visit-disclosure-summary">
											<span class="visit-disclosure-label">
												{#if pedidosSiguiente.length > 0}
													Pedidos de herramientas ({pedidosSiguiente.length})
												{:else}
													Pedir herramientas
												{/if}
											</span>
											<span class="visit-disclosure-right">
												{#if pendientesSiguiente > 0}
													<span class="badge badge-warning tnum">
														{pendientesSiguiente}
														{pendientesSiguiente === 1 ? 'pendiente' : 'pendientes'}
													</span>
												{/if}
												<span class="visit-disclosure-chevron" aria-hidden="true">▾</span>
											</span>
										</summary>

										<div class="visit-disclosure-body">
											{#if pedidosSiguiente.length > 0}
												<ul
													class="pedido-list"
													aria-label={`Pedidos de herramientas para ${siguiente.cliente_nombre}`}
												>
													{#each pedidosSiguiente as pedido (pedido.id)}
														{@render pedidoCard(pedido, siguiente.cita_id)}
													{/each}
												</ul>
											{/if}

											{#if canPedirSiguiente}
												<div class="subsection-form-block">
													<h4 class="subsection-subtitle">Nuevo pedido</h4>
													{@render pedidoHerramientaForm(
														siguiente.cita_id,
														`sig-${siguiente.cita_id}`
													)}
												</div>
											{/if}
										</div>
									</details>
								{/if}
							</article>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</section>
