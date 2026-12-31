# SpendWise Frontend

Single-page application for SpendWise built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **TanStack Query v5**, **React Router v7**, and **Recharts**, managed with **pnpm** and linted with **Oxlint**.

---

## Architecture (Feature-First + Clean Architecture + Atomic UI)

The codebase uses the `@/` path alias (configured in `vite.config.ts` and `tsconfig.app.json`) and separates global primitives from domain features:

```text
src/
  main.tsx              Entrypoint mounting App and Vercel Analytics
  index.css             Tailwind v4 entry and custom animation/design tokens
  app/
    App.tsx             ErrorBoundary, QueryClientProvider, AuthProvider, BrowserRouter
    routes.tsx          Lazy-loaded routes with session-aware PublicHome & RequireAuth
    layouts/            AppLayout shell (sidebar, mobile drawer, privacy toggle, demo banner)
  shared/               Zero imports from features/ or app/
    api/
      client.ts         Fetch wrapper with auto token refresh & Web Locks coordination
      tokenStorage.ts   Access token storage helpers (breaks auth/client cycle)
      queryKeys.ts      Centralized TanStack Query cache key registry
    lib/                Formatters (ARS/USD, dates), months, motion, error helpers
    privacy/            Amount-masking context & provider
    ui/                 Pure Atomic Design components
      atoms/            BrandLogo, CategoryIcon (+ constants), EntityLogo (+ constants), GoalIcon
      molecules/        AccountBadge, DemoNotice, KpiCard, Modal, MonthSelector
      organisms/        ErrorBoundary
  features/             Self-contained domain modules
    accounts/           Each organized inward as:
    auth/                 domain/         Pure types, constants, pure helpers
    budgets/              infrastructure/ Raw API functions returning typed data
    categories/           application/    React Query hooks & context/state
    dashboard/            components/     Feature-specific UI components
    goals/                pages/          Route-level page orchestrators
    landing/
    rates/
    recurring/
    transactions/
```

### Key Patterns
- **Single-flight multi-tab token refresh:** `shared/api/client.ts` coordinates `/auth/refresh` calls via the Web Locks API (`spendwise-auth-refresh`) and retries the original request transparently.
- **No Fast Refresh warnings:** Constants and helpers live in `.constants.ts` / `.context.ts` / `.helpers.ts` files instead of alongside React component exports.
- **Cross-feature cache invalidation:** Mutations invalidate related domains through `QUERY_KEYS` in `shared/api/queryKeys.ts` without circular hook imports.

---

## Scripts

Run from `frontend/`:

```sh
# Install dependencies
pnpm install

# Start Vite dev server (http://localhost:5173)
pnpm dev

# Type-check (tsc -b) and build production bundle (dist/)
pnpm build

# Run Oxlint
pnpm lint

# Preview production build locally
pnpm preview
```

---

## Environment Variables & Proxy

- **Local development:** Without `VITE_API_BASE_URL`, requests go to same-origin `/api`, which `vite.config.ts` proxies to `http://localhost:8000`.
- **Production (Vercel):** `vercel.json` rewrites SPA routes to `index.html`.

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Backend public origin **including `/api`**, e.g. `https://spendwise-api.onrender.com/api` |
| `VITE_GOOGLE_CLIENT_ID` | Optional Google OAuth Web Client ID (must match backend `GOOGLE_CLIENT_ID`) |
