# App de Empleados

Aplicación web SSR **mobile-first** e instalable como PWA en español (Argentina, zona `America/Argentina/Buenos_Aires`) para que los **empleados** consulten su próxima visita, vean con quién trabajan, sepan si una cita fue suspendida, registren comentarios de lo hecho, pidan herramientas y revisen las herramientas que tienen asignadas.

- **URL de producción:** https://empleados.solsoftgonzalez.com.ar
- **Stack:** SvelteKit 3 (TypeScript, SSR) + `@sveltejs/adapter-cloudflare` (Cloudflare Workers) + Supabase (`@supabase/ssr` + Postgres RLS y funciones `security definer`) + Zod + Cloudflare Turnstile.
- **Base de datos compartida:** usa la misma base de Supabase que el backoffice (`../proyecto_backoffice`) y el portal de clientes (`../proyecto_cliente`), pero **este repo no tiene migraciones propias**; todas las migraciones y seeds viven y se aplican desde el backoffice.

---

## Alcance y relación con los otros repos

### Pantallas de la app

La interfaz está pensada para el celular (áreas táctiles ≥ 44 px y barra de navegación inferior con 3 secciones):

1. **Inicio – Próxima visita (`/`):**
   - Tarjeta destacada con los datos de la próxima visita: cliente, dirección y teléfono (con accesos directos a mapa y llamada), fecha, horario, compañeros de cuadrilla (`nombre` y `apellido`), observaciones y estado visible (si está `suspendida`, badge rojo con el motivo).
   - Listado de las siguientes visitas programadas con su estado.
   - **Comentarios de lo hecho:** formulario (≤ 500 caracteres) e historial de comentarios propios por visita, habilitado en visitas de hoy o pasadas.
   - **Pedidos de herramientas:** solicitud desde el catálogo y/o con detalle libre (≤ 200 caracteres) para visitas pendientes de hoy o futuras, seguimiento del estado (`pendiente`, `aprobada`, `rechazada`, `cancelada`) con respuesta del backoffice y cancelación de pedidos pendientes.
2. **Mis herramientas (`/herramientas`):** listado de herramientas con asignación activa a nombre del empleado (nombre, número de serie, categoría, fecha de entrega y observaciones).
3. **Cuenta (`/cuenta`):** email de la sesión actual, acceso a cambio de contraseña (`/cambiar-contrasena`) y cierre de sesión (`/logout`).

### Repositorios relacionados

| Repo                   | Ruta                     | Rol                                                                                                                                                                                                                               |
| ---------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backoffice**         | `../proyecto_backoffice` | Uso interno (`backoffice.solsoftgonzalez.com.ar`). Dueño de **todas las migraciones SQL y seeds**. Crea, desactiva, reactiva y resetea los accesos de empleados, visualiza comentarios y aprueba/rechaza pedidos de herramientas. |
| **Portal de clientes** | `../proyecto_cliente`    | Uso externo (`clientes.solsoftgonzalez.com.ar`). Comparte la base de Supabase y sirve como referencia técnica de autenticación, RLS y hardening HTTP.                                                                             |
| **App de empleados**   | `./`                     | Uso por empleados desde el celular (`empleados.solsoftgonzalez.com.ar`). Sin migraciones propias ni Cloudflare Access.                                                                                                            |

---

## Arquitectura y seguridad

- **Sin `service_role`:** la app solo utiliza `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (clave pública/anon). Nunca se usa `service_role` ni credenciales administrativas en este proyecto.
- **Lectura acotada solo vía funciones `security definer`:** las tablas del negocio (`empleados`, `clientes`, `citas`, `citas_empleados`, `herramientas`, `asignaciones`) **no tienen policies** para el rol `authenticated`. Toda lectura pasa por funciones `security definer` (`stable`, `set search_path = ''`) filtradas por `mi_empleado_id()`:
  - `empleado_proximas_visitas()` y `empleado_visita_equipo()` (devuelve solo `nombre` y `apellido` de compañeros de cuadrilla; nunca `salario`, `email` ni `puesto`).
  - `empleado_mis_herramientas()` y `empleado_catalogo_herramientas()`.
- **RLS y grants mínimos en las tablas nuevas:**
  - `empleado_usuarios`: solo `SELECT` sobre la propia fila activa.
  - `cita_comentarios_empleado`: `SELECT` propio e `INSERT` únicamente en citas de su cuadrilla con `fecha <= hoy` (registro inmutable, sin `UPDATE` ni `DELETE`).
  - `pedidos_herramientas`: `SELECT` propio, `INSERT` únicamente en citas `pendiente` de hoy o futuras (tope de 10 pendientes por empleado y cita con trigger + `pg_advisory_xact_lock`) y `UPDATE` restringido por columna `estado` solo para pasar `pendiente → cancelada`.
- **Autenticación y sesiones:**
  - Login con email y contraseña (Supabase Auth) + **Cloudflare Turnstile** en `/login`, verificado en el servidor contra `siteverify` con política _fail-closed_ ([turnstile.ts](src/lib/server/turnstile.ts)).
  - Sin registro público: las cuentas se crean (1 usuario ↔ 1 empleado), desactivan, reactivan o resetean desde `../proyecto_backoffice`.
  - Cookies de sesión `httpOnly`, `SameSite=Lax` y `Secure` en HTTPS vía `@supabase/ssr` ([supabase.ts](src/lib/server/supabase.ts)).
  - [hooks.server.ts](src/hooks.server.ts) valida la sesión en cada request con `auth.getUser()` y verifica el vínculo activo llamando a `mi_empleado_id()`: si el acceso fue desactivado o el empleado dejó de estar `activo` (`inactivo`, `licencia` o baja lógica), cierra sesión al instante y bloquea el ingreso.
  - Cambio obligatorio de contraseña en `/cambiar-contrasena` en el primer ingreso y tras cada reseteo (`must_change_password`).
- **Hardening HTTP:**
  - `Content-Security-Policy` estricta con nonce automático por request ([csp.ts](src/lib/csp.ts) y [vite.config.ts](vite.config.ts)), habilitando únicamente `https://challenges.cloudflare.com` para Turnstile.
  - Protección CSRF de SvelteKit activa (`trustedOrigins: []`).
  - Headers `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies: none`, `Strict-Transport-Security` (en HTTPS) y `Cache-Control: private, no-store` aplicados en [security.ts](src/lib/server/security.ts).
  - `workers_dev = false` en [wrangler.toml](wrangler.toml): el único punto de entrada es `empleados.solsoftgonzalez.com.ar`.
  - Todas las mutaciones usan **form actions (`POST`)** con patrón PRG y funcionan sin JavaScript.

---

## Requisitos

- Node.js 22+ y npm
- Cuenta de Cloudflare (Workers Free + Turnstile) autenticada con `npx wrangler login`
- Proyecto de Supabase con la migración `20261209000001_app_empleados.sql` aplicada desde `../proyecto_backoffice/supabase/migrations/` (y opcionalmente el seed `../proyecto_backoffice/supabase/seed_app_empleados.sql` para pruebas locales)

---

## Puesta en marcha en local

1. Instalar dependencias:

   ```bash
   npm install
   ```

2. Crear `.dev.vars` en la raíz a partir de [.dev.vars.example](.dev.vars.example):

   ```bash
   cp .dev.vars.example .dev.vars
   ```

3. Completar las 4 variables en `.dev.vars` (nunca se commitea; está en `.gitignore`):

   ```dotenv
   SUPABASE_URL="https://<tu-project-ref>.supabase.co"
   SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."

   # Cloudflare Turnstile (en dev local, si se dejan vacías se muestra un aviso y se omite Turnstile;
   # en producción son obligatorias)
   PUBLIC_TURNSTILE_SITE_KEY="0x4AAAAAAA..."
   TURNSTILE_SECRET_KEY="0x4AAAAAAA..."
   ```

4. Levantar el servidor de desarrollo:

   ```bash
   npm run dev
   ```

   Disponible en `http://localhost:5173`.

### Usuarios de prueba (`seed_app_empleados.sql`)

Si aplicaste `../proyecto_backoffice/supabase/seed_app_empleados.sql` (después de los seeds base del backoffice), disponés de dos empleados de prueba listos para ingresar:

| Empleado     | Email                         | Contraseña inicial |
| ------------ | ----------------------------- | ------------------ |
| Martín Gómez | `martin.gomez@ejemplo.com.ar` | `Empleado123!`     |
| Diego Pérez  | `diego.perez@ejemplo.com.ar`  | `Empleado123!`     |

Ambos usuarios se crean con `must_change_password = true`, por lo que al ingresar por primera vez la app redirige a `/cambiar-contrasena`. El seed también incluye una cita para hoy (permite probar comentarios), citas futuras (entre ellas una `suspendida` con motivo), asignaciones activas de herramientas y un pedido de herramienta `pendiente` de ejemplo.

### Scripts útiles

| Comando          | Descripción                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`    | Servidor local con emulación de Cloudflare Workers (`.dev.vars`)                                                       |
| `npm run check`  | Chequeo de tipos (`svelte-kit sync && svelte-check`)                                                                   |
| `npm run lint`   | Validación de formato (Prettier) y ESLint                                                                              |
| `npm run format` | Formatea el proyecto con Prettier                                                                                      |
| `npm test`       | Tests unitarios (`auth-guard`, `csp`, `datetime`, `security`, `turnstile`, `visitas-acciones`, `visitas-herramientas`) |
| `npm run build`  | Build de producción para Cloudflare Workers                                                                            |
| `npm run deploy` | Build + despliegue manual con `wrangler deploy`                                                                        |

---

## Variables de entorno

| Variable                    | Visibilidad         | Uso                                                                                                             |
| --------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`              | Servidor            | URL del proyecto de Supabase (`https://<tu-project-ref>.supabase.co`).                                          |
| `SUPABASE_PUBLISHABLE_KEY`  | Servidor            | Clave pública/anon (`sb_publishable_...`) usada por `@supabase/ssr`. **Nunca** usar `service_role` en esta app. |
| `PUBLIC_TURNSTILE_SITE_KEY` | Pública (navegador) | Site Key del widget de Cloudflare Turnstile renderizado en `/login`.                                            |
| `TURNSTILE_SECRET_KEY`      | Secreta (servidor)  | Secret Key de Turnstile usada solo en el servidor para validar tokens contra `siteverify`.                      |

En desarrollo local (`npm run dev`), si `PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY` quedan vacías, el login muestra un aviso y omite la validación de Turnstile. En producción ambas son obligatorias: si faltan, el login rechaza el ingreso (_fail-closed_).

---

## Configuración previa a producción y despliegue manual

### 1. Verificar registro público desactivado en Supabase Auth

En el Dashboard de Supabase → **Authentication → Sign In / Providers → User Signups**, confirmar que **Allow new users to sign up** esté desactivado.

### 2. Crear widget de Cloudflare Turnstile

En el Dashboard de Cloudflare → **Turnstile → Add widget** (crear un widget propio, separado del portal de clientes):

- **Hostnames:** `empleados.solsoftgonzalez.com.ar` y `localhost`
- **Widget Mode:** `Managed`
- Copiar la **Site Key** y la **Secret Key**.

### 3. Cargar Cloudflare Secrets

Las 4 variables de producción se guardan como **Cloudflare Secrets** (nunca en [wrangler.toml](wrangler.toml) ni en git):

```bash
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_PUBLISHABLE_KEY
npx wrangler secret put PUBLIC_TURNSTILE_SITE_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
```

### 4. Desplegar en `https://empleados.solsoftgonzalez.com.ar`

El Worker `proyecto-empleado` está configurado en [wrangler.toml](wrangler.toml) con `workers_dev = false`, `nodejs_compat` y custom domain `empleados.solsoftgonzalez.com.ar`. Para validar y desplegar manualmente:

```bash
npm run check && npm run lint && npm test && npm run deploy
```

### Presupuesto del plan Free de Cloudflare Workers

- **Tamaño del bundle:** límite de `3 MB` comprimido (`gzip`) por Worker. La app evita dependencias pesadas en el servidor para mantenerse ampliamente por debajo del límite.
- **CPU por request:** límite de `10 ms` de CPU sincrónica por invocación (las esperas de red a Supabase y Turnstile no consumen CPU). El hashing de contraseñas corre en Supabase Auth y todas las consultas en Postgres están acotadas e indexadas.

---

## Mantenimiento: reactivar Supabase si se pausa (plan Free)

En el plan Free de Supabase, el proyecto se pausa automáticamente tras **7 días sin actividad**. Si la app muestra un error de conexión o no permite iniciar sesión:

1. Entrar a https://supabase.com/dashboard y abrir el proyecto.
2. Hacer clic en **Restore project** (Restaurar proyecto).
3. Esperar 1–2 minutos a que Postgres y Auth vuelvan a estar activos; los datos y el esquema se conservan intactos.
4. No hace falta redesplegar el Worker.

---

## Cómo instalar la PWA en el celular

La app incluye [manifest.webmanifest](static/manifest.webmanifest) e íconos para instalarse en la pantalla de inicio y abrirse en modo pantalla completa (`standalone`). No usa _service worker_ ni caché offline por el momento, por lo que necesita conexión a internet.

### Android (Google Chrome)

1. Abrir https://empleados.solsoftgonzalez.com.ar en **Chrome**.
2. Tocar el menú de tres puntos (**⋮**) arriba a la derecha (o el aviso de instalación si aparece).
3. Seleccionar **Agregar a la pantalla principal** o **Instalar aplicación** y confirmar.
4. Aparecerá el ícono **Empleados** en el inicio del teléfono.

### iPhone / iPad (Safari)

1. Abrir https://empleados.solsoftgonzalez.com.ar en **Safari** (en iOS la instalación debe hacerse desde Safari).
2. Tocar el botón **Compartir** (cuadrado con flecha hacia arriba, en la barra inferior).
3. Desplazarse hacia abajo y tocar **Agregar a inicio** (_Add to Home Screen_).
4. Confirmar el nombre (**Empleados**) y tocar **Agregar**.
