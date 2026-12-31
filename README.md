# SpendWise — Finanzas Personales Multi-Moneda Full-Stack

Plataforma full-stack de seguimiento financiero personal diseñada para presupuestos reales en **ARS y USD**, compras en cuotas, gastos recurrentes, metas de ahorro e insights mensuales automatizados.

Desarrollada con **Clean Architecture** en backend (**FastAPI + SQLAlchemy 2 Async + PostgreSQL 17**) y **Feature-First + Clean Architecture + Atomic UI** en frontend (**React 19 + TypeScript + Vite 8 + Tailwind CSS v4**).

![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.168+-009688?logo=fastapi&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![uv](https://img.shields.io/badge/uv-package_manager-DE5FE9?logo=uv&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-package_manager-F69220?logo=pnpm&logoColor=white)
![Ruff](https://img.shields.io/badge/Lint-Ruff-D7FF64?logo=ruff&logoColor=black)
![Oxlint](https://img.shields.io/badge/Lint-Oxlint-8A2BE2)
![Tests](https://img.shields.io/badge/Tests-177_passed-success)

> **Live Demo:** [spendwise-alpha-orcin.vercel.app](https://spendwise-alpha-orcin.vercel.app)  
> **Modo Demo integrado:** SpendWise incluye un **Modo Demo de solo lectura en un clic**, precargado con cuentas ARS/USD de varios meses, movimientos, presupuestos, reglas recurrentes y metas de ahorro para explorar la aplicación sin crear una cuenta.

---

## Vista previa

![Dashboard principal de SpendWise](docs/screenshots/04-dashboard.png)

| Movimientos, cuotas y filtros | Presupuestos y alertas mensuales |
|---|---|
| ![Transacciones de SpendWise](docs/screenshots/07-transactions.png) | ![Presupuestos de SpendWise](docs/screenshots/08-budgets.png) |

| Metas de ahorro | Dashboard Mobile (`375px`) |
|---|---|
| ![Metas de ahorro de SpendWise](docs/screenshots/09-goals.png) | <img src="docs/screenshots/12-mobile-dashboard.png" alt="Dashboard mobile" width="260" /> |

---

## Qué resuelve y modos de acceso

El sistema unifica la gestión financiera diaria en pesos y dólares bajo tres contextos de uso bien delimitados:

| Modo / Rol | Home | Capacidades principales |
|------------|------|-------------------------|
| **Visitante** | `/` | Landing pública, acceso a `/login` y `/register`, y entrada directa al **Modo Demo** de solo lectura. |
| **Demo (read-only)** | `/dashboard` | Exploración completa de datos multi-mes ARS/USD (dashboard, cuentas, movimientos, presupuestos, metas y recurrentes). Toda mutación es bloqueada en backend con `403 DEMO_READ_ONLY`. |
| **Usuario autenticado** | `/dashboard` | CRUD completo de cuentas, categorías, movimientos (simples, transferencias y cuotas), presupuestos con alertas, metas de ahorro con historial, reglas recurrentes, exportación CSV y perfil. |

---

## Decisiones de ingeniería destacadas

### 1. Seguridad y autenticación lista para producción
- **Sesiones `PyJWT` + cookie `HttpOnly` con rotación:** `access_token` HS256 de vida corta y `refresh_token` opaco con hash SHA-256 en PostgreSQL, **rotación en cada uso** y **detección de reutilización** (revoca todas las sesiones activas del usuario ante replay).
- **Coordinación multi-pestaña:** el frontend utiliza la **Web Locks API** (`spendwise-auth-refresh`) en `shared/api/client.ts` para evitar carreras de refresh concurrente entre pestañas.
- **Hardening de autenticación y CSRF:** validación de `Origin` contra allowlist y header `X-Requested-With: fetch` en endpoints con cookie, verificación `bcrypt` timing-safe con dummy hash para emails inexistentes o demo, y validación de ID Tokens de **Google OAuth**.
- **Aislamiento Demo y exportación segura:** el middleware `demo_read_only_guard` se registra antes de `CORSMiddleware` para preservar headers CORS incluso en respuestas `403 DEMO_READ_ONLY`, y la exportación CSV neutraliza fórmulas peligrosas (CSV injection).

### 2. Integridad financiera y concurrencia
- **Estado derivado como fuente de verdad:** los saldos de cuentas y lo gastado en cada presupuesto se calculan siempre a partir de movimientos con precisión `Decimal` (nunca se duplican ni quedan desfasados al editar o borrar).
- **Archivado seguro:** eliminar cuentas o categorías con historial (movimientos, presupuestos o reglas) las archiva (`200 OK`) preservando la integridad referencial; las que no tienen referencias se eliminan físicamente (`204 No Content`).
- **Control de concurrencia en SQL:** bloqueos `FOR UPDATE` en retiros de metas, ejecución/materialización de reglas recurrentes (`SKIP LOCKED`) y validación de inmutabilidad de moneda en cuentas.
- **Cuotas exactas e idempotencia:** división de compras en cuotas con asignación exacta del resto y materialización idempotente de reglas recurrentes por fecha de vencimiento.

### 3. Arquitectura limpia en backend (Clean Architecture)
- **`domain/` sin dependencias externas:** reglas puras de errores (`http.HTTPStatus`), catálogos, fechas (UTC-3 Argentina) y cálculo de cuotas (**cero imports de FastAPI o SQLAlchemy**).
- **`application/`:** casos de uso enfocados que orquestan reglas de dominio y sesiones `AsyncSession` (`accounts`, `auth`, `balances`, `budgets`, `categories`, `dashboard`, `goals`, `rates`, `recurring`, `refresh_tokens`, `transactions`).
- **`infrastructure/`:** motor/sesión SQLAlchemy Async, 8 modelos ORM e integraciones HTTP externas (`google_oauth`, `rates_client` con caché TTL de 15 minutos y fallback *stale-while-error*).
- **`presentation/`:** routers HTTP delgados (cero queries SQLAlchemy), contratos Pydantic v2, dependencias de autenticación, helpers de cookies/CSRF y envelope uniforme `{"code", "message"}`.

### 4. Frontend moderno y experiencia de usuario
- **React 19 + TypeScript + Feature-First + Atomic UI:** `shared/ui/` organizado en `atoms/`, `molecules/` y `organisms/` (sin imports desde `features/` ni `app/`), y 10 módulos de dominio autocontenidos con capas `domain/ → infrastructure/ → application/ → components/ → pages/`.
- **Límites limpios y caché centralizado:** alias `@/`, almacenamiento de token desacoplado (`tokenStorage.ts`) para evitar dependencias circulares entre HTTP client y `AuthContext`, e invalidación cruzada mediante `QUERY_KEYS`.
- **Cotizaciones en vivo y analítica:** patrimonio neto consolidado con dólar **Oficial, MEP y Blue**, KPIs mensuales con variaciones, evolución 6 meses, donut por categoría e insights automáticos.
- **Privacidad, accesibilidad y rendimiento:** ocultamiento de montos en un clic, atajo de teclado (`N` para nuevo movimiento), focus trapping en modales, drawer mobile, lazy loading de rutas y mensajes claros durante cold starts.

---

## Arquitectura

```mermaid
flowchart LR
    U["Usuario (Browser / Mobile)"] --> FE["SPA React 19 + Vite 8\n(Vercel)"]
    FE -- "HTTPS + Bearer JWT\nCookie HttpOnly /api/auth" --> API["FastAPI API\n(Render / Railway)\nRouter → Use-Case → Domain → Infra"]
    API --> PG[("PostgreSQL 17\nAlembic 0001–0012\nDecimal + FOR UPDATE")]
    API --> FX["dolarapi.com\nOficial / MEP / Blue\n(TTL cache 15 min)"]
    FE -. "ID Token" .-> G["Google OAuth"]
    API -. "tokeninfo verification" .-> G
```

---

## Stack tecnológico

| Capa | Tecnologías |
|------|-------------|
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2 (Async), PostgreSQL 17, asyncpg, Alembic, Pydantic Settings, PyJWT, bcrypt, email-validator, Uvicorn |
| **Frontend** | React 19, TypeScript 7, Vite 8, Tailwind CSS v4, TanStack Query v5, React Router v7, Recharts 3, Lucide React, Vercel Analytics |
| **Testing & Calidad** | `uv`, Ruff, Pytest (`pytest-asyncio`, `httpx`), `pnpm`, Oxlint |
| **CI/CD & Deploy** | Docker Compose (PostgreSQL local), Vercel (`frontend/vercel.json`), Render / Railway (Backend), Neon / Supabase (PostgreSQL) |

---

## Galería completa (12 pantallas)

| Flujo | Ruta | Captura |
|-------|------|---------|
| **Público** | `/` | [01-landing.png](docs/screenshots/01-landing.png) — Landing page con vista previa y acceso al Modo Demo |
| **Autenticación** | `/login` | [02-login.png](docs/screenshots/02-login.png) — Inicio de sesión, Google OAuth y Probar Demo |
| | `/register` | [03-register.png](docs/screenshots/03-register.png) — Registro con seed inicial atómico |
| **Principal** | `/dashboard` | [04-dashboard.png](docs/screenshots/04-dashboard.png) — KPIs mensuales, patrimonio consolidado e insights |
| | `/accounts` | [05-accounts.png](docs/screenshots/05-accounts.png) — Cuentas ARS/USD, cotizaciones y saldos derivados |
| | `/categories` | [06-categories.png](docs/screenshots/06-categories.png) — Categorías de gastos e ingresos |
| | `/transactions` | [07-transactions.png](docs/screenshots/07-transactions.png) — Filtros avanzados, cuotas y exportación CSV |
| | `/budgets` | [08-budgets.png](docs/screenshots/08-budgets.png) — Presupuestos mensuales y alertas `80%`/`100%` |
| | `/goals` | [09-goals.png](docs/screenshots/09-goals.png) — Metas de ahorro, ritmo sugerido e historial |
| | `/recurring` | [10-recurring.png](docs/screenshots/10-recurring.png) — Reglas recurrentes y pendientes por registrar |
| | `/profile` | [11-profile.png](docs/screenshots/11-profile.png) — Perfil de usuario y cambio de contraseña |
| **Responsive** | `/dashboard` (`375×812`) | [12-mobile-dashboard.png](docs/screenshots/12-mobile-dashboard.png) — Vista mobile con drawer y KPIs |

---

## Resumen de API (`/api`)

La documentación interactiva completa está disponible en **`http://localhost:8000/docs`** al correr el backend localmente.

| Prefijo | Módulo | Descripción |
|---------|--------|-------------|
| `/health` | Health | Sonda de conectividad real contra PostgreSQL (`200` / `503`) |
| `/api/auth` | Auth | Registro, login, demo, `refresh` (cookie `HttpOnly`), logout, Google OAuth, `/me` y contraseña |
| `/api/accounts` | Accounts | CRUD de cuentas con saldos derivados, inmutabilidad de moneda y archivado (`200` vs `204`) |
| `/api/categories` | Categories | CRUD de categorías de ingreso/gasto con archivado si tienen historial |
| `/api/transactions` | Transactions | Listado paginado/filtrable, creación simple o en cuotas, edición, borrado y exportación CSV |
| `/api/budgets` | Budgets | Límites mensuales con progreso en vivo, alertas (`ok`/`warning`/`exceeded`) y copy-previous |
| `/api/dashboard` | Dashboard | KPIs, evolución 6 meses, gastos por categoría e insights automatizados |
| `/api/goals` | Goals | CRUD de metas de ahorro y ledger de depósitos/retiros |
| `/api/recurring` | Recurring | CRUD de reglas recurrentes, pausa/reanudar, ejecución manual y materialización |
| `/api/rates` | Rates | Cotizaciones en vivo USD Oficial, MEP y Blue |

---

## Setup local rápido

### Prerrequisitos
- **Docker** (Desktop en Windows/macOS)
- **uv** (Python `3.12+`)
- **pnpm** (Node.js `20+`)

### 1. Base de datos y variables de entorno

```bash
cp .env.example .env
docker compose up -d
```

### 2. Backend

```bash
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:create_app --factory --reload --port 8000
```

> Verificación rápida: `http://localhost:8000/health` → `{"status":"ok","database":"ok"}` y Swagger en `http://localhost:8000/docs`.

### 3. Frontend

En una segunda terminal:

```bash
cd frontend
pnpm install
pnpm dev               # http://localhost:5173
```

### Variables de entorno clave

Referencia completa en [`.env.example`](.env.example):

| Archivo / Entorno | Variable | Propósito |
|-------------------|----------|-----------|
| `.env` (Docker) | `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` / `POSTGRES_PORT` | Credenciales y puerto local de PostgreSQL 17 (default `5433`) |
| Backend | `DATABASE_URL` | Cadena async `postgresql+asyncpg://...` |
| Backend | `SECRET_KEY` | Firma JWT HS256 (generar un valor aleatorio fuerte en producción) |
| Backend | `ACCESS_TOKEN_EXPIRE_MINUTES` / `REFRESH_TOKEN_EXPIRE_DAYS` | TTL de access token (`60` min) y refresh token (`30` días) |
| Backend | `COOKIE_SECURE` | `false` en dev; `true` en HTTPS producción (`Secure; SameSite=None`) |
| Backend | `CORS_ORIGINS` | Orígenes permitidos separados por coma (ej. `http://localhost:5173`) |
| Backend | `GOOGLE_CLIENT_ID` | OAuth Web Client ID opcional (vacío deshabilita Google Sign-In) |
| Frontend | `VITE_API_BASE_URL` | URL pública del backend **incluyendo `/api`** (omitida en dev para usar el proxy de Vite) |
| Frontend | `VITE_GOOGLE_CLIENT_ID` | Debe coincidir con `GOOGLE_CLIENT_ID` del backend |

---

## Calidad y Testing

### Baseline verificado

| Suite | Comando | Resultado |
|-------|---------|-----------|
| **Alembic** | `cd backend && uv run alembic upgrade head && uv run alembic current` | Head `0012_hardening_indexes` |
| **Backend Lint** | `cd backend && uv run ruff check .` | `0` errores (`All checks passed!`) |
| **Backend Unit Tests** | `cd backend && uv run pytest tests/test_domain.py tests/test_security.py tests/test_demo_guard.py tests/test_rates.py tests/test_health.py` | Incluidos en la suite completa (corren sin DB) |
| **Backend Integración** | `cd backend && uv run pytest` | **177/177 passed** (`29.65s`, 15 archivos de test contra PostgreSQL 17) |
| **Frontend Lint** | `cd frontend && pnpm lint` | `0` errores, `0` warnings (`109` archivos, `116` reglas, `267ms`) |
| **Frontend Build** | `cd frontend && pnpm build` | `tsc -b && vite build` OK (`1.85s`) |

> **Guardia de seguridad en tests:** los fixtures en `backend/tests/conftest.py` ejecutan `alembic upgrade head` y `TRUNCATE` de tablas, y se niegan explícitamente a correr si `DATABASE_URL` no apunta a `localhost`, `127.0.0.1` o `::1`.

---

## Deploy a producción

SpendWise se despliega en tres servicios configurados únicamente por variables de entorno (sin commitear secretos):

### 1. Base de datos (Neon o Supabase)
Crear una base PostgreSQL y copiar la cadena **pooled** usando el driver `postgresql+asyncpg://`.

### 2. Backend (Render o Railway)
- **Root directory:** `backend/`
- **Release command:** `uv run alembic upgrade head`
- **Start command:** `uv run uvicorn app.main:create_app --factory --host 0.0.0.0 --port $PORT`
- **Health check:** `GET /health`
- **Variables:** `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `COOKIE_SECURE=true`, `REFRESH_TOKEN_EXPIRE_DAYS`, `GOOGLE_CLIENT_ID` (opcional).

### 3. Frontend (Vercel)
- **Root directory:** `frontend/`
- **Build command:** `pnpm build` · **Output:** `dist/`
- [`frontend/vercel.json`](frontend/vercel.json) gestiona los rewrites SPA para rutas profundas.
- **Variables:** `VITE_API_BASE_URL` (incluyendo `/api`, ej. `https://spendwise-api.onrender.com/api`) y `VITE_GOOGLE_CLIENT_ID` (opcional).

---

## Estructura del repositorio

```text
spendwise/
├── backend/                    # Ver backend/README.md
│   ├── alembic/                # Migraciones (0001_baseline → 0012_hardening_indexes)
│   ├── app/
│   │   ├── core/               # Settings y primitivas puras de criptografía/JWT
│   │   ├── domain/             # Reglas puras sin FastAPI ni SQLAlchemy
│   │   ├── application/        # Casos de uso y orquestación de negocio
│   │   ├── infrastructure/     # SQLAlchemy Async, modelos ORM y clientes externos
│   │   ├── presentation/       # Routers delgados, schemas, cookies y auth deps
│   │   └── main.py             # App factory y wiring de middlewares
│   └── tests/                  # Suites unitarias y de integración contra PostgreSQL
├── frontend/                   # Ver frontend/README.md
│   ├── src/
│   │   ├── app/                # App root, QueryClient, rutas y AppLayout
│   │   ├── shared/             # Cliente HTTP, tokenStorage, queryKeys, privacidad y Atomic UI
│   │   └── features/           # 10 módulos de dominio (accounts, auth, budgets, categories,
│   │                           # dashboard, goals, landing, rates, recurring, transactions)
│   └── vercel.json             # Rewrite SPA
├── docs/                       # Product brief, reglas de negocio, historias y referencias
│   └── screenshots/            # 12 capturas reales de portafolio
├── openspec/                   # Especificaciones y cambios SDD
├── DESIGN.md                   # Lineamientos de diseño
└── docker-compose.yml          # PostgreSQL 17 local
```

Para reglas detalladas por capa, endpoints y comandos específicos, consultá **[backend/README.md](backend/README.md)** y **[frontend/README.md](frontend/README.md)**.

---

## Convenciones

- Commits siguiendo [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`).
- Documentación de producto y reglas en [`docs/product-brief.md`](docs/product-brief.md), [`docs/business-rules.md`](docs/business-rules.md) y [`docs/user-stories.md`](docs/user-stories.md).
