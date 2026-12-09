# Roadmap – App de Empleados

App web **mobile-first** para que los **empleados** consulten su próxima visita, con quién trabajan, si se suspendió, dejen comentarios de lo hecho, pidan herramientas para la próxima visita y vean las herramientas que tienen asignadas. Es una app **separada** del backoffice y del portal de clientes, pero comparte **la misma base de Supabase**.

> Fuente de verdad del proyecto, pensada para que cualquier agente (Claude Code, Antigravity, etc.) trabaje fase por fase sin contexto previo. **No avanzar a una fase sin cumplir el "Listo cuando" de la anterior.**

## Repos relacionados

| Repo | Ruta | Rol |
|---|---|---|
| Backoffice | `../proyecto_backoffice` | Uso interno. Dueño de **todas las migraciones SQL** (`supabase/migrations/`). Crea los accesos de empleados y atiende los pedidos. Dominio `backoffice.solsoftgonzalez.com.ar` (Cloudflare Access + `service_role`) |
| Portal de clientes | `../proyecto_cliente` | Uso externo. Es la **referencia técnica** de este proyecto (auth, RLS, hardening). Dominio `clientes.solsoftgonzalez.com.ar` |
| App de empleados (este) | `./` | Uso por empleados desde el celular. **Sin migraciones propias.** Dominio propuesto `empleados.solsoftgonzalez.com.ar`. GitHub: `alegonzalezz/proyecto_empleado` |

Leer antes de empezar: `../proyecto_cliente/README.md` y `ROADMAP.md`, `../proyecto_backoffice/README.md` y `supabase/migrations/`.

---

## Análisis de los proyectos existentes

### Stack común (se replica tal cual)
SvelteKit 3 + TypeScript SSR, `@sveltejs/adapter-cloudflare` (Workers, plan Free), Supabase (Postgres + Auth), Zod, Prettier/ESLint, tests con `node --test`, alias `#lib`, español (Argentina), zona `America/Argentina/Buenos_Aires`. Mutaciones con **form actions** (funcionan sin JS). Hardening: CSP con nonce (vite.config.ts + `csp.ts`), CSRF de SvelteKit (`trustedOrigins: []`), headers en `security.ts`.

### Supabase (un solo proyecto, compartido)
- Las migraciones viven **solo en el backoffice** y se aplican con el MCP de Supabase (`apply_migration`), revisadas antes; luego `get_advisors` (security) y se regenera `database.types.ts`.
- Tablas relevantes:
  - `empleados`: `nombre, apellido, email (único activo), puesto, area, fecha_ingreso, estado (activo|inactivo|licencia), salario (SENSIBLE), deleted_at`.
  - `clientes`: razón social, contacto, email, teléfono, dirección, estado, horas_semanales.
  - `citas`: `cliente_id, fecha, hora_inicio, hora_fin, estado (pendiente|finalizada|suspendida), comentario_estado (obligatorio si suspendida), observaciones (≤100)`.
  - `citas_empleados (cita_id, empleado_id)`: la cuadrilla de cada cita.
  - `herramientas` y `asignaciones (herramienta_id, empleado_id, fecha_entrega, fecha_devolucion, observaciones)`: asignación **activa** = `fecha_devolucion is null and deleted_at is null` (índice único: una herramienta no puede tener dos asignaciones activas).
- Patrón de seguridad del portal de clientes (se reutiliza): tablas con RLS, `revoke all ... from anon, authenticated` y grants mínimos; tabla puente `cliente_usuarios (user_id → auth.users)`; función `mi_cliente_id()` `security definer`/`stable`/`search_path = ''` que devuelve `null` si el vínculo o el cliente están dados de baja; lectura de datos de otras tablas **solo mediante funciones `security definer`** (`portal_citas_equipo()`) que devuelven columnas acotadas; **sin `service_role`** en la app pública, solo URL + publishable key.
- Gestión de accesos desde el backoffice (`repositories/portal-usuarios.ts`): Admin API con `service_role` para crear usuario (`email_confirm`, contraseña inicial, `must_change_password = true`), desactivar (`deleted_at` del vínculo **+** ban `876000h`), reactivar y resetear contraseña. Sin registro público ni "olvidé mi contraseña" por mail.

### Cloudflare
- Cada app es un **Worker propio** con custom domain y `workers_dev = false`; deploy manual con `npm run deploy` (`wrangler deploy`). Secrets con `wrangler secret put`; `.dev.vars` local (gitignored) + `.dev.vars.example`.
- Backoffice: protegido por **Cloudflare Access** (OTP por mail, lista de emails). Portal de clientes: **sin Access**, auth propia con Supabase + **Turnstile** en el login (widget Managed con hostname del dominio y `localhost`).
- Límites Free a respetar: bundle ≤ 3 MB gzip (hoy ~320 KiB), 10 ms CPU/request (el hash de contraseñas lo hace Supabase).

### GitHub
- Un repo por proyecto bajo `alegonzalezz/` (`proyecto_backoffice`, `proyecto_cliente`, `proyecto_empleado`), rama `main`, commits por fase con formato `Fase N: descripción`. **No hay CI ni GitHub Actions** (el portal lo lista como "más adelante"). `proyecto_empleado` ya tiene el remoto configurado pero **no tiene commits**.

---

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Framework / hosting | SvelteKit + adapter-cloudflare, Worker `proyecto-empleado`, dominio `empleados.solsoftgonzalez.com.ar`, `workers_dev = false`, sin Cloudflare Access |
| Mobile | **Mobile-first** (viewport móvil, áreas táctiles ≥ 44 px, barra de navegación inferior). **PWA instalable** (manifest + íconos, "Agregar a pantalla de inicio"). Sin service worker/offline por ahora |
| Autenticación | **Supabase Auth email + contraseña**, sin registro público. Cookies `httpOnly` con `@supabase/ssr`, validación con `auth.getUser()` en `hooks.server.ts`, Turnstile en el login, cambio obligatorio de contraseña en el primer ingreso (`must_change_password`) |
| Credenciales de la app | Solo `SUPABASE_URL` y publishable key. **Nunca `service_role`** |
| Vínculo con el empleado | Tabla `empleado_usuarios (user_id PK → auth.users, empleado_id UNIQUE → empleados)`: **1 usuario ↔ 1 empleado**. Solo se puede crear para un empleado existente y no borrado. El acceso lo crea el backoffice |
| Quién puede entrar | Función `mi_empleado_id()` devuelve `null` si el vínculo está borrado o el empleado tiene `deleted_at` o `estado <> 'activo'`. Desactivar = `deleted_at` del vínculo + ban en Auth (igual que clientes) |
| Email del usuario | Por defecto el de `empleados.email` (editable al crear el acceso) |
| Lectura de datos | **Solo funciones `security definer`** con columnas acotadas, filtradas por `mi_empleado_id()`. `empleados`, `clientes`, `citas`, `herramientas`, `asignaciones` **no reciben policies** para `authenticated` |
| Escritura | Solo dos tablas nuevas con RLS + grants por columna: comentarios y pedidos de herramientas |
| Zona horaria | "Hoy" y "próxima visita" se calculan en `America/Argentina/Buenos_Aires` dentro de la DB |
| Notificaciones | Ninguna por ahora (los pedidos y comentarios se ven en el backoffice) |
| Tests | Unitarios (guard, schemas, headers, CSP, helpers de fecha). El aislamiento se verifica a mano con SQL en la Fase 1 |
| Migraciones | Se redactan y aplican desde `../proyecto_backoffice` |

---

## Qué ve y hace el empleado (alcance cerrado)

Tres pantallas con barra inferior:

1. **Inicio – Próxima visita**
   - Tarjeta de la próxima visita: cliente, dirección y teléfono (con link a mapa/llamar), fecha, horario, **compañeros de cuadrilla (nombre y apellido)**, observaciones de la cita.
   - **Estado visible**: si la cita está `suspendida`, badge rojo + `comentario_estado` (motivo). Debajo, lista corta de las siguientes visitas (también con su estado).
   - **Comentarios de lo hecho**: formulario (≤ 500 caracteres) sobre la visita; historial de comentarios propios de esa visita. Solo en visitas de hoy o pasadas.
   - **Pedir herramientas para la próxima visita**: elegir del catálogo y/o escribir un detalle libre; ver estado del pedido (`pendiente`, `aprobada`, `rechazada`, `cancelada`) y cancelar los pendientes.
2. **Mis herramientas**: herramientas con asignación activa (nombre, código de serie, categoría, fecha de entrega, observaciones).
3. **Cuenta**: datos básicos (nombre, email), cambio de contraseña, cerrar sesión.

**Fuera de alcance:** marcar citas como finalizadas/suspendidas (lo hace el backoffice), ver salario u otros empleados, crear citas, notificaciones, adjuntos, offline.

---

## Esquema nuevo (lo define y aplica el backoffice, Fase 1)

Migración `supabase/migrations/<fecha>_app_empleados.sql`:

**Tablas**
- `empleado_usuarios (user_id uuid PK → auth.users on delete cascade, empleado_id uuid NOT NULL UNIQUE → empleados on delete restrict, created_at, deleted_at)`.
- `cita_comentarios_empleado (id, cita_id → citas, empleado_id → empleados, comentario text NOT NULL 1–500 chars, created_at)`. Log inmutable: sin UPDATE/DELETE para el empleado. Índice `(cita_id, created_at)`.
- `estado_pedido_herramienta` enum: `pendiente`, `aprobada`, `rechazada`, `cancelada`.
- `pedidos_herramientas (id, cita_id → citas, empleado_id → empleados, herramienta_id → herramientas NULL, detalle text NULL ≤ 200, estado, comentario_respuesta ≤ 500, created_at, updated_at)`. Check: `herramienta_id is not null or btrim(detalle) <> ''`. Trigger `updated_at` (`set_updated_at()` existente). Trigger `before insert`: máximo **10 pedidos `pendiente` por empleado** y por cita, con `pg_advisory_xact_lock` (mismo patrón que `solicitudes_citas`).

**Funciones** (todas `security definer`, `stable` las de lectura, `set search_path = ''`, `revoke ... from public, anon`, `grant execute ... to authenticated`)
- `mi_empleado_id()` → `uuid` (descrita arriba).
- `empleado_proximas_visitas(p_limite int default 6)` → `cita_id, fecha, hora_inicio, hora_fin, estado, comentario_estado, observaciones, cliente_nombre (razon_social), cliente_direccion, cliente_telefono`. Solo citas con `deleted_at is null` donde el empleado está en `citas_empleados`, `estado in ('pendiente','suspendida')` y fecha/hora_fin ≥ ahora (hora Buenos Aires), orden `fecha, hora_inicio`.
- `empleado_visita_equipo(p_cita_ids uuid[])` → `cita_id, nombre, apellido` de los **otros** empleados de esas citas (solo si el solicitante está en la cuadrilla). Nunca email, puesto ni salario.
- `empleado_mis_herramientas()` → asignaciones activas propias: `asignacion_id, nombre, codigo_serie, categoria, fecha_entrega, observaciones`.
- `empleado_catalogo_herramientas()` → `herramienta_id, nombre, categoria` de herramientas no dadas de baja (sin códigos de serie ni asignatarios).

**RLS y grants** (rol `authenticated`; recordar que la migración del portal ya hizo `revoke all` sobre las tablas existentes, así que **cada tabla nueva se concede explícitamente**)
| Tabla | SELECT | INSERT | UPDATE |
|---|---|---|---|
| `empleado_usuarios` | solo su fila activa | no | no |
| `cita_comentarios_empleado` | solo los propios (`empleado_id = mi_empleado_id()`) | `cita_id` debe ser una cita donde está en la cuadrilla, `fecha <= hoy`, `empleado_id = mi_empleado_id()` | no |
| `pedidos_herramientas` | solo los propios | `cita_id` en su cuadrilla, cita `pendiente` con fecha ≥ hoy, `estado = 'pendiente'`, `comentario_respuesta is null` | solo `pendiente → cancelada` en filas propias (grant de columna `estado`) |

`empleados`, `herramientas`, `asignaciones`, `citas`, `citas_empleados`, `clientes`: **sin policies** para `authenticated`.

---

## Riesgos y mitigaciones

- **Fuga de salario/datos de otros empleados:** `empleados` sin policy; funciones devuelven solo nombre y apellido de compañeros. Verificación manual con la clave `authenticated` (select directo sobre `empleados` debe fallar).
- **Un empleado ve visitas ajenas:** todas las funciones filtran por `mi_empleado_id()`; probar con dos empleados de prueba.
- **Empleado dado de baja/licencia con sesión abierta:** `mi_empleado_id()` devuelve `null` al instante + ban en Auth impide refrescar el token.
- **Datos de clientes expuestos de más:** solo razón social, dirección y teléfono de **sus** visitas; no CUIT, email ni horas.
- **Abuso de comentarios/pedidos:** límites de largo, tope de pendientes por trigger, validación Zod en servidor, comentarios solo en visitas propias.
- **Fuerza bruta:** rate limiting de Supabase Auth + Turnstile.
- **Esquema compartido:** un cambio puede romper otra app; toda migración se redacta en el backoffice y se verifica contra las 3 apps (`npm run check` en cada una).
- **Supabase Free pausado a los 7 días:** documentar reactivación igual que en las otras apps.
- **Móvil con red mala:** respuestas livianas (consultas acotadas con `limit`), sin dependencias pesadas; el bundle debe seguir muy por debajo de 3 MB gzip.

---

## Fase 0 – Proyecto base y repo
- [x] Scaffold SvelteKit (TypeScript) + `adapter-cloudflare` copiando la config del portal (`vite.config.ts`, `eslint`, `prettier`, `tsconfig`, alias `#lib`, `package.json` scripts)
- [x] `wrangler.toml`: `name = "proyecto-empleado"`, `nodejs_compat`, `workers_dev = false`, custom domain `empleados.solsoftgonzalez.com.ar`
- [x] `.gitignore` (con `.dev.vars`) y `.dev.vars.example` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`)
- [x] Portar `csp.ts`, `security.ts` y `turnstile.ts`; CSP con nonce y `challenges.cloudflare.com`
- [x] Layout mobile-first (viewport, `theme-color`, safe-area, barra inferior) y `manifest.webmanifest` + íconos
- [x] Primer commit y push a `main` de `alegonzalezz/proyecto_empleado` (`Fase 0: ...`)

**Listo cuando:** `npm run dev` levanta en el celular (o emulador) y `npm run check && npm run lint && npm test` pasan.

## Fase 1 – Esquema, funciones y RLS (en `../proyecto_backoffice`)
- [x] Redactar la migración de la sección "Esquema nuevo"
- [x] Seed `seed_app_empleados.sql`: 2 empleados con usuario de prueba, citas futuras (una suspendida), asignaciones activas y un pedido de ejemplo
- [x] Revisar y aplicar con el MCP de Supabase (`apply_migration`); correr `get_advisors` (security)
- [x] Actualizar `database.types.ts` del backoffice y de este proyecto; documentar en README/ROADMAP del backoffice
- [x] Verificación manual con SQL (rol `authenticated` simulado): cada empleado ve solo lo suyo; `empleados` no legible; baja de empleado corta el acceso

**Listo cuando:** migración aplicada, advisors sin hallazgos nuevos y las verificaciones SQL pasan.

## Fase 2 – Gestión de accesos en el backoffice (`../proyecto_backoffice`)
- [x] En el detalle del empleado: sección "Acceso a la app" → crear (email + contraseña inicial vía Admin API, `must_change_password = true`), desactivar (`deleted_at` + ban), reactivar y resetear contraseña. Nuevo `repositories/empleado-usuarios.ts` calcado de `portal-usuarios.ts`
- [x] Impedir crear acceso para empleados inactivos/borrados; 1 acceso por empleado
- [x] Al dar de baja o inactivar un empleado, desactivar también su acceso
- [x] Zod, errores en español y tests de validación
- [ ] Verificar que **Allow new users to sign up** siga desactivado en Supabase Auth (chequeo manual en Dashboard)

**Listo cuando:** se crea, desactiva, reactiva y resetea el acceso de un empleado desde el backoffice.

## Fase 3 – Autenticación de la app
- [ ] Widget de Turnstile (nuevo, hostnames `empleados.solsoftgonzalez.com.ar` y `localhost`) y claves en `.dev.vars` (claves de prueba en `.dev.vars` local; crear widget real en Cloudflare antes de Fase 7)
- [x] `supabase.ts` con `@supabase/ssr` y `hooks.server.ts` (`getUser()`, resolver empleado vía `mi_empleado_id()`/RLS, cerrar sesión si no está vinculado o está de baja)
- [x] `/login` (form action + Turnstile, errores genéricos), `/logout`, `/cambiar-contrasena` y `auth-guard.ts` (copiar del portal, con tests)

**Listo cuando:** un empleado creado en el backoffice entra, cambia su contraseña y sale; sin sesión va a `/login`; un empleado desactivado no entra.

## Fase 4 – Próxima visita y herramientas asignadas
- [x] Inicio: tarjeta de próxima visita (cliente, dirección, teléfono, horario), compañeros, badge y motivo si está suspendida, lista de siguientes visitas
- [x] "Mis herramientas" con `empleado_mis_herramientas()`
- [x] Estados vacíos ("No tenés visitas programadas"), helpers de fecha/hora en `America/Argentina/Buenos_Aires` con tests

**Listo cuando:** con los datos de seed cada empleado ve su próxima visita (incluida la suspendida) y sus herramientas, y nada ajeno.

## Fase 5 – Comentarios y pedidos de herramientas
- [x] Comentarios de la visita (form action, Zod ≤ 500, historial propio)
- [x] Pedido de herramientas para la próxima visita (catálogo + detalle libre), listado con estado y cancelar pendientes
- [x] Errores de trigger/RLS traducidos a mensajes en español

**Listo cuando:** el flujo ver visita → comentar → pedir herramienta → cancelar pedido funciona en local y en el celular.

## Fase 6 – Ver comentarios y pedidos en el backoffice (`../proyecto_backoffice`)
- [x] En el detalle de la cita: comentarios de los empleados y pedidos de herramientas
- [x] Bandeja de pedidos pendientes (filtros por estado/empleado), aprobar (opcionalmente creando la asignación) o rechazar con comentario
- [x] El empleado ve el estado y el comentario de respuesta en la app

**Listo cuando:** un pedido hecho en la app se aprueba o rechaza desde el backoffice y el empleado ve el resultado.

## Fase 7 – Revisión final y despliegue
- [x] Revisión de bundle/CPU contra los límites de Free; revisión de accesibilidad y tamaños táctiles (bundle 321.89 KiB gzip / 10.5% del límite de 3 MB)
- [ ] Secrets (`wrangler secret put` ×4), dominio `empleados.solsoftgonzalez.com.ar` y `npm run check && npm run lint && npm test && npm run deploy`
- [x] README (puesta en marcha, variables, despliegue, reactivación de Supabase, cómo instalar la PWA)
- [ ] Prueba con un empleado real de prueba en un celular

**Listo cuando:** la app está en producción y el flujo completo funciona desde un celular.

---

## Preguntas abiertas (defaults propuestos)
1. ¿Empleados en `licencia` pueden entrar? **Default: no** (solo `activo`).
2. ¿El empleado puede marcar la cita como finalizada? **Default: no**, solo comentar (el estado lo maneja el backoffice).
3. ¿Pedido de herramientas: catálogo, texto libre o ambos? **Default: ambos.**
4. ¿Dominio `empleados.solsoftgonzalez.com.ar`? **Default: sí.**
5. ¿Widget de Turnstile nuevo o reutilizar el del portal? **Default: nuevo** (claves aisladas).

## Más adelante (fuera de alcance)
- Offline / service worker, notificaciones push o WhatsApp
- Fotos adjuntas en comentarios
- Marcar visita como iniciada/finalizada con geolocalización
- Reseteo de contraseña por mail (SMTP propio), MFA
- CI con GitHub Actions y tests de aislamiento automáticos
