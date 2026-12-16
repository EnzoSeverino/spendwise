# Design

## Context

- Changes 01–06 shipped the full authenticated app; the public surface today is only `Login`/`Register`, and `/` (via the `*` catch-all) bounces anonymous visitors to `/login`. The routing seam is `routes.tsx`'s `RequireAuth` + `Navigate` pattern; the demo-entry seam is `Login.tsx`'s `demoMutation` (`POST /auth/demo` → `TokenEnvelope` → `startSession` → `/dashboard`).
- DESIGN.md is the binding visual contract for the landing (§6: full section anatomy with exact tokens; §7.2: responsive and touch/focus mandates). The fonts (`Inter`, `Plus Jakarta Sans`) are already loaded in `index.html`, and `font-sans`/`font-display` theme tokens exist in `index.css`.
- Reusable presentational seams (verified): `CategoryIcon` already has the `lg` 48px size §5.4 reserves for the landing grid; `AccountBadge`, `EntityLogo`, `BudgetProgressBar`, `MonthlyEvolutionChart`, and `CategoryDonutChart` are pure presentation over data props; `formatARS`/`formatCompactARS` handle the `es-AR` + `tabular-nums` mandates.
- Deploy seams: `.env.example` already flags `SECRET_KEY` as "deploy prep in change 07"; `core/config.py` reads `database_url`, `cors_origins` (comma list), `secret_key` from env; `client.ts` hardcodes `API_BASE = '/api'`; no `vite-env.d.ts` exists (no consumer of `import.meta.env` yet); the backend already exposes `create_app()` as a factory and `GET /health`.
- Polish seams: `AppLayout.tsx` lines 85–89 hold the redundant sidebar demo pill (the product brief's pending decision from change 04 — the top banner alone satisfies the demo-account spec's visible-mode requirement); `Transactions.tsx` line 437 renders the same no-movement copy for every zero-result view including filter misses; `focus-visible` rings exist only on `MonthSelector` (§7.2 mandates them app-wide); the empty states of Dashboard, Budgets, and the charts already shipped with changes 04–06.
- **Data-contract rule (binding, from `openspec/config.yaml`)**: snake_case public TS interfaces mirroring the backend JSON. The landing consumes no backend JSON — its figures are presentation constants — but where it reuses existing wire types (`EvolutionPoint`, `CategoryDistributionItem`, `Budget`) it uses them as-is, never inventing camelCase variants.

## Goals / Non-Goals

**Goals:**

- The landing faithful to DESIGN.md §6 at `/`, fully responsive, with honest content and the two working CTAs (register navigation, one-click demo entry).
- A public routing contract that welcomes anonymous visitors at `/` and unknown paths, and sends authenticated users straight into the app.
- The three documented polish closures: sidebar pill removal, transactions empty-state split, app-wide focus/touch accessibility.
- One unified demo-mode UX across the four management screens — explorable but read-only: controls visible, modals explorable with an in-modal notice, confirming actions disabled, backend guard as the safety net.
- A deployment-ready repository: env-driven endpoints, SPA hosting fallback, and a README guide covering the brief's host matrix — without touching backend code.

**Non-Goals:**

- No live deployment, domain, or provider account creation in this change — preparation only.
- No backend code changes, migrations, or backend tests (no backend behavior changes to test).
- No analytics, cookie banners, social/og images, or SEO tooling beyond the page title and meta description.
- No mobile bottom navigation bar — §7.2 lists it as optional; the drawer pattern stays.
- No i18n, no A/B copy variants, no CMS for landing content.
- No frontend test harness — still the recorded house non-goal from change 04.

## Decisions

**D1 — Route architecture: session-aware public root; catch-all becomes the landing.**
`routes.tsx` gains `<Route path="/" element={<PublicHome />} />`. `PublicHome` mirrors `RequireAuth`: `status === 'loading'` → the house loading shell; `anonymous` → `<Landing />`; `authenticated` → `<Navigate to="/dashboard" replace />`. The `*` route changes from `/dashboard` to `/` so unknown paths reach the session-aware root (anonymous visitors get the landing instead of a login bounce; authenticated ones still land in the app). `/login` and `/register` stay exactly as they are.
*Alternatives rejected:* serving the landing under `/landing` with `/` redirecting (an extra hop and a non-canonical URL for the marketing home); letting authenticated users view the landing at `/` (industry pattern for app-plus-marketing products is redirect-into-app; revisiting requires logout, which nobody does deliberately); keeping `*` → `/dashboard` (a typo'd URL becomes a login wall for anonymous visitors — hostile first touch).

**D2 — Landing composition: one page file plus a `components/landing/` section folder.**
`src/pages/Landing.tsx` composes eight single-consumer section components: `LandingNavbar`, `LandingHero`, `LandingPreview`, `LandingPillars`, `LandingCategories`, `LandingStats`, `LandingCtaBanner`, `LandingFooter` — each a small file carrying its §6.1 tokens (dark navbar `#2C303B/95 backdrop-blur-md`, hero `#0B0F19` + the two `blur-3xl` glows + gradient headline line, `-mt-36` preview overlap, `#0B0F19` final banner, footer). A monolithic page would exceed 600 lines and make review painful; flat `components/` would mix single-use marketing sections with shared app components. The subfolder keeps the marketing surface cohesive and greppable.
*Alternatives rejected:* one big `Landing.tsx` (unreviewable, §6.1 sections blur together); flat files in `components/` (namespace pollution — `Modal`, `KpiCard` are shared, landing sections are not); a `features/landing/` tree (introduces a second organization convention the repo doesn't have).

**D3 — Honest mock figures live in one auditable module: `src/lib/landing-data.ts`.**
One module exports every figure the landing shows: the four mini KPI amounts, the six-month evolution series, the donut items, the three budget bars, and the grid's eleven default categories (names/icons/colors mirroring the backend seed catalog and DESIGN.md §5.4's mapping). Evolution months are computed as the trailing six `YYYY-MM` values at render time with fixed amount arrays, so the page never shows a stale month axis; the types are the existing `EvolutionPoint` and `CategoryDistributionItem` imported type-only from `api/dashboard.ts`. Honesty invariants hold inside the module: savings equals income minus expense; the donut's amounts sum to the preview month's expenses; the Ocio budget bar sits at exactly 85% to match the floating alert card's copy ("alcanzaste el 85% de tu presupuesto de Ocio"); the three budget states cover normal/amber/red as §6.1.6 requires. No user counts, no pricing, anywhere.
*Alternatives rejected:* hardcoded month labels (stale axis the moment December ends); fetching demo-account data for the preview (makes the public page depend on an API round-trip and a seeded database just to paint marketing copy — the brief calls it a *preview*, not live data); local duplicate type shapes (drift from the wire types the app components already render).

**D4 — The preview reuses the real chart and row components; mini KPIs are bespoke.**
`LandingPreview` feeds the mock series to `MonthlyEvolutionChart` and the mock items to `CategoryDonutChart` — the landing shows the actual product rendering, which is the whole point of the preview. `LandingStats` renders its three bars through `BudgetProgressBar` (mock `Budget` literals: ok/warning/exceeded) and its account row through `AccountBadge` (Mercado Pago, Banco Galicia, Efectivo — the demo account's trio). The four mini KPIs use small bespoke markup (`bg-[#F2F3FF]/60` tiles per §6.1.3) because §6.1.3 specifies a compact tile, not a `KpiCard` — adding a `compact` variant to the shared component for one consumer would churn a spec'd §5.2 anatomy.
*Alternatives rejected:* a `KpiCard` compact prop (single-consumer variant of a spec'd component); rebuilding two Recharts configs inside the landing (drifts from the real charts the visitor would see after signing up).

**D5 — Demo entry runs from the page level: one mutation, inline errors, no navigation until success.**
`Landing.tsx` owns a single `demoMutation` (the exact `Login.tsx` pattern: `apiFetch<TokenEnvelope>('/auth/demo', { method: 'POST' })`, `onSuccess` → `startSession` + `navigate('/dashboard', { replace: true })`) and passes `onDemo` plus pending/error state down to `LandingHero` and `LandingCtaBanner`. On failure the hero surfaces a `role="alert"` message near the CTAs and the page stays put — the same no-navigation error contract the auth screens and forms follow. While pending, both demo buttons disable and label "Entrando…".
*Alternatives rejected:* redirecting to `/login` to run the demo (breaks US-02's one-click promise on the surface that promises it); a mutation per button (two pending states to keep coherent); navigating optimistically (a failed demo entry stranded on `/dashboard` with no session).

**D6 — Sidebar demo pill removal closes the documented seam; no spec delta.**
`AppLayout.tsx` deletes the `Modo Demo` pill span; name and email regain the footer's full width. The top banner (`is_demo` block above `<main>`) remains the single demo notice and alone satisfies the demo-account spec's visible-mode requirement — no requirement changes, hence no delta. This is the decision the product brief records as pending since change 04.
*Alternatives rejected:* keeping pill and banner (redundant and the documented truncation culprit); removing the banner instead (it is the spec'd notice carrying the register link).

**D7 — Transactions empty-state split keyed on active filters.**
`Transactions.tsx` derives `hasActiveFilters` from its existing `filters` state (non-empty search, `type !== 'all'`, or a non-null `category_id`/`account_id`/`month`). Zero rows without active filters keeps today's "Todavía no hay movimientos" invitation with the `Nuevo movimiento` CTA (hidden in demo, as today). Zero rows with active filters renders "Ningún movimiento coincide con los filtros aplicados." with a `Limpiar filtros` button that resets the filter state — a dead end is rescued without destroying intent (the user's filters are cleared explicitly, never silently).
*Alternatives rejected:* keeping one copy for both cases (the exact gap the transactions delta closes); auto-clearing filters on a miss (silently discards what the user set up); a new empty-state component (two short inline blocks, house pattern is inline copy).

**D8 — Accessibility: one global focus rule, plus targeted touch-area bumps.**
The §7.2 keyboard mandate lands as a base-layer rule in `index.css` — `:focus-visible` gets the indigo ring via `box-shadow` (offset white ring + `#6366F1`), matching `MonthSelector`'s existing utilities — covering every current and future interactive element without a class-by-class sweep. The existing per-element `focus-visible` utilities on `MonthSelector` stay (same token, no visual conflict). Touch comfort (44×44 on coarse pointers) is handled where the small icon-only controls live: row action buttons, pagination controls, month arrows, drawer toggle, and logout get responsive padding (`p-2.5` → `p-1.5` from `sm:` up) so phones get comfortable targets while desktop keeps its compact rhythm.
*Alternatives rejected:* per-element utility sweep for focus (missable in future components — the exact drift that left only `MonthSelector` ringed today); a `@media (pointer: coarse)` global padding rule (too blunt — it would resize controls that already meet the minimum); skipping touch bumps (§7.2 explicitly mandates them).

**D9 — Deploy prep: env-driven API base, SPA rewrites, and the host-matrix guide — all prep, no deployment.**
`client.ts` resolves `const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api')` with a new `src/vite-env.d.ts` (`vite/client` reference plus an `ImportMetaEnv` augmentation typing the variable). Local dev is byte-identical without the var. `frontend/vercel.json` ships the SPA fallback (`rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]`) — Vercel serves built assets first, so only unmatched paths fall through to the shell. `.env.example` gains `CORS_ORIGINS` (dev default plus the production note) and its `SECRET_KEY` comment now points at the README guide. The README's new Deployment section covers the brief's matrix: Vercel (Root Directory `frontend/`, env `VITE_API_BASE_URL`), Render/Railway (start command `uv run uvicorn app.main:create_app --factory --host 0.0.0.0 --port $PORT`, envs `DATABASE_URL`/`SECRET_KEY`/`CORS_ORIGINS`, release step `uv run alembic upgrade head`), and Neon/Supabase (pooled `postgresql+asyncpg://` connection string).
*Alternatives rejected:* a Vercel rewrite proxying `/api` to the Render URL (bakes one deploy target into the repo; the env var is provider-agnostic); runtime `window.__ENV__` injection (Vite bakes env at build time — the Vercel/Render flow is rebuild-on-deploy); Dockerizing the frontend (outside the brief's matrix); actually creating the deployments here (out of scope — no accounts or secrets at hand, and the brief says *preparación*).

**D10 — Small public-surface completions: back links and page metadata.**
`Login` and `Register` gain a quiet "Volver al inicio" link (→ `/`) so the public loop is closed; `index.html` gains an honest `es` title and meta description for the now-public page.
*Alternatives rejected:* leaving the auth screens as dead ends (the landing is now the home; every public page should link home); full og/social card set (non-goal — nothing to attach an image to yet).

**D11 — Demo-mode UX unification: one shared notice, disabled confirms, controls never hidden.**
All four management screens converge on the explorable-but-read-only pattern. A new self-contained `src/components/DemoNotice.tsx` renders the in-modal notice — "Modo Demo: creá tu cuenta gratis para guardar cambios" with a `Link` to `/register` — in the banner's information tones (`#E1E0FF`/`#2F2EBE`, not the red error palette, because it is guidance rather than an error); it reads `useAuth()` itself and renders nothing outside a demo session, so no modal threads a new conditional. The `{!isDemo && ...}` wrappers go away: `Transactions` (header create button, empty-state CTA, table and stacked-row actions), `Categories` (per-group `Agregar` buttons, row actions), and `Accounts` (the `Agregar cuenta` card, row actions); `Budgets` already shows every control (change-06 D11) and only gains the notice. Every create/edit form and every delete/archive confirmation disables its confirming button while in demo — the pages already hold an `isDemo` const, which flows to the inline form components (`AccountForm`, category and transaction forms, `BudgetFormModal`) as a prop beside the existing `isPending`/`error` props. The `DEMO_READ_ONLY` middleware and the forms' error handling stay untouched as the safety net. This supersedes change-06 D11's note that demo submits surface the backend's read-only error on the form — the primary path no longer submits at all.
*Alternatives rejected:* keeping the per-screen split (a demo visitor currently sees a degraded app on three screens and a form that ends in a `403` on the fourth — the exact inconsistency and the surprise error this closes); letting demo submits hit the guard and surfacing the `403` on every form (works, but the surprise error is what the visitor should never meet); a bespoke notice per screen (four copies of the same copy drift); disabling the buttons that open modals (the value is exploring the real forms, per the user's chosen option A).

## File Structure (target)

```
frontend/vercel.json                                   # NEW — SPA rewrites (D9)
frontend/index.html                                     # MOD — title + meta description (D10)
frontend/src/vite-env.d.ts                              # NEW — typed import.meta.env (D9)
frontend/src/index.css                                  # MOD — global :focus-visible ring (D8)
frontend/src/api/client.ts                              # MOD — VITE_API_BASE_URL override (D9)
frontend/src/routes.tsx                                 # MOD — PublicHome + catch-all → / (D1)
frontend/src/lib/landing-data.ts                        # NEW — honest mock figures (D3)
frontend/src/components/AppLayout.tsx                   # MOD — demo pill removed + touch bumps (D6, D8)
frontend/src/components/DemoNotice.tsx                   # NEW — in-modal demo notice (D11)
frontend/src/components/MonthSelector.tsx               # MOD — touch-area bumps (D8)
frontend/src/components/Modal.tsx                       # MOD — touch-area bumps on close/actions (D8)
frontend/src/components/BudgetFormModal.tsx             # MOD — demo notice + disabled save (D11)
frontend/src/components/landing/LandingNavbar.tsx       # NEW — §6.1.1 sticky dark navbar
frontend/src/components/landing/LandingHero.tsx         # NEW — §6.1.2 dark hero + CTAs + badges
frontend/src/components/landing/LandingPreview.tsx      # NEW — §6.1.3 floating light preview
frontend/src/components/landing/LandingPillars.tsx       # NEW — §6.1.4 four value cards
frontend/src/components/landing/LandingCategories.tsx   # NEW — §6.1.5 category grid
frontend/src/components/landing/LandingStats.tsx       # NEW — §6.1.6 stats + budget bars + badges
frontend/src/components/landing/LandingCtaBanner.tsx    # NEW — §6.1.7 final dark CTA
frontend/src/components/landing/LandingFooter.tsx       # NEW — §6.1.8 footer
frontend/src/pages/Landing.tsx                          # NEW — composition + demo mutation (D2, D5)
frontend/src/pages/Login.tsx                            # MOD — back link (D10)
frontend/src/pages/Register.tsx                         # MOD — back link (D10)
frontend/src/pages/Transactions.tsx                    # MOD — empty-state split + touch bumps + demo unification (D7, D8, D11)
frontend/src/pages/Budgets.tsx                          # MOD — touch bumps + demo notice/disabled confirm (D8, D11)
frontend/src/pages/Accounts.tsx                         # MOD — touch bumps + demo unification (D8, D11)
frontend/src/pages/Categories.tsx                       # MOD — touch bumps + demo unification (D8, D11)
README.md                                               # MOD — deployment guide (D9)
.env.example                                            # MOD — CORS_ORIGINS + deploy notes (D9)
```

## Risks / Trade-offs

- [The landing is token-dense; drift from DESIGN.md §6 is the main quality risk] → every section component mirrors its §6.1 clause's exact classes; the manual pass compares against the design doc and the reference captures; mock figures are pinned in one module with invariants rather than sprinkled literals.
- [`/` changes observable behavior for authenticated users] → deliberate (D1): the only routing change is the root's redirect target, documented in the proposal; every existing route and screen is untouched.
- [The global `:focus-visible` rule overlaps `MonthSelector`'s utilities] → same token color, visually identical double-application; harmless, and the utilities can be trimmed opportunistically.
- [Mock figures could read as fabricated claims] → the honesty requirement is spec'd (no pricing, no metrics, no logos), and the figures stay self-consistent (savings arithmetic, donut sums, the 85% Ocio/alert-card match) in the single auditable module.
- [`VITE_API_BASE_URL` is a build-time value] → the default keeps local dev identical; the README documents it as a deploy-time env on Vercel; a missing value can never break the local workflow.
- [The `vercel.json` catch-all rewrite could swallow real assets] → Vercel (and every major static host) serves existing files before rewrites; the "built assets still serve directly" scenario is verified in the preview deployment before calling the change done.
- [The touch-area sweep touches six screen files] → mechanical, no intended behavior change beyond padding; gated by `pnpm build`, `pnpm lint`, and a manual keyboard/phone pass.
- [The demo unification touches four screens and five modals (D11)] → mechanical removals plus one shared component; the behavior is specced in one place (demo-account's new requirement) and gated by a dedicated demo-mode manual pass; real-user flows are untouched outside a demo session (the `isDemo` const stays false, so the disabled states and notice never render).
- [Removing the empty-state CTA hiding in `Transactions` looks like a demo behavior change] → dead branch in practice: the demo account's seeded history means the no-movement empty state cannot occur in a demo session.

## Migration Plan

1. Routing first: `PublicHome` + catch-all change, `vite-env.d.ts`, `client.ts` override — `pnpm build` proves the app compiles and `/` behaves (anonymous → landing placeholder import order can wait; landing ships in the same commit anyway).
2. Landing: `landing-data.ts` → section components (navbar/hero/preview → pillars/categories/stats → banner/footer) → `Landing.tsx` wiring the demo mutation → back links + `index.html` metadata.
3. Polish: `AppLayout` pill removal, `Transactions` empty-state split, `index.css` focus rule, touch bumps across the listed files.
4. Demo unification: `DemoNotice` component → strip the `{!isDemo && ...}` wrappers in `Transactions`/`Categories`/`Accounts` → notice plus disabled confirms in all four create/edit forms and delete/archive confirmations.
5. Deploy prep: `vercel.json`, `.env.example`, README guide.
6. Verification: `pnpm build` + `pnpm lint` green; manual passes — anonymous root and bogus path show the landing, authenticated root redirects to the dashboard, `Probar Demo` from hero and banner enters demo mode with the banner visible, register CTA reaches `/register`, sections scroll to their anchors, the transactions filter-miss copy appears with `Limpiar filtros` and the no-history invitation still shows for a fresh user, the four management screens show full controls in demo with explorable modals and disabled confirms, keyboard tabbing shows rings everywhere, and a Vercel preview (or `pnpm build && pnpm preview` with a local static check) confirms deep-link fallback.
7. Rollback: revert the file set — frontend-only plus two root docs; no data, no migrations, no backend state to unwind.
