# SpendWise — Product Brief (v1)

## 1. Visión y Propósito
**SpendWise** es una aplicación web de gestión de finanzas personales diseñada para registrar ingresos y gastos diarios de forma rápida, visualizar el origen de cada movimiento (billetera, banco o efectivo) y controlar presupuestos mensuales con alertas proactivas.

El proyecto cumple un doble objetivo:
1. **Uso real cotidiano:** herramienta práctica, rápida y clara para uso personal, familiar y de amigos en Argentina.
2. **Proyecto insignia de portfolio:** demostrar arquitectura full-stack limpia, modelado relacional sólido, buenas prácticas de seguridad backend y una interfaz moderna de nivel comercial.

---

## 2. Stack Tecnológico y Deploy
* **Frontend:** React + Vite + TypeScript + Tailwind CSS, TanStack Query, TanStack Form, Zustand, Recharts (gráficos) y Lucide Icons.
* **Backend:** FastAPI (Python), Pydantic, SQLAlchemy (async), Alembic (migraciones).
* **Base de datos:** PostgreSQL.
* **Infraestructura y Deploy:**
  * Desarrollo local con Docker (PostgreSQL).
  * Frontend en **Vercel**.
  * Backend en **Render** o **Railway**.
  * Base de datos en **Neon** o **Supabase**.

---

## 3. Alcance de la v1 (In-Scope)
Todo lo incluido en esta sección forma parte del MVP publicable:

1. **Landing Page pública:**
   * Estética limpia inspirada en fintech moderna: Hero oscuro con acento violeta/índigo y preview flotante del dashboard claro; resto de las secciones en modo claro.
   * Comunicación honesta (sin precios falsos ni métricas inventadas).
   * Dos CTAs principales: **"Empezar gratis"** (registro) y **"Probar Demo"** (acceso inmediato en un clic a cuenta precargada).
   * Secciones: Navbar, Hero con vista previa, 4 pilares de valor, grilla de categorías con íconos minimalistas, sección de estadísticas, CTA final y Footer.
2. **Autenticación y Cuenta Demo:**
   * Registro e inicio de sesión con email y contraseña (JWT).
   * Acceso de 1 clic a una **Cuenta Demo** con movimientos realistas en ARS para explorar el dashboard sin registrarse.
3. **Gestión de Cuentas / Billeteras (`accounts`):**
   * Permite saber de dónde sale cada gasto o adónde entra cada ingreso (ej. Efectivo, Mercado Pago, Ualá, Banco Galicia, Santander, Brubank, BBVA, Banco Nación, etc.).
   * Cada cuenta muestra el **logo oficial/reconocible** de la entidad (almacenado como SVG local en el frontend) o un **ícono minimalista genérico** para Efectivo / cuentas personalizadas.
4. **Categorías (`categories`):**
   * Set precargado al registrarse (gastos e ingresos), cada una con nombre, color e ícono minimalista.
   * CRUD para que cada usuario cree, edite o archive sus propias categorías.
5. **Transacciones (`transactions`):**
   * CRUD completo de ingresos y gastos en **ARS** (esquema preparado con columna `currency` para soportar USD en el futuro).
   * Listado paginado y filtrable por mes/rango de fechas, tipo (ingreso/gasto), categoría, cuenta y búsqueda por descripción.
6. **Dashboard y Estadísticas:**
   * Selector de mes/año.
   * **4 tarjetas KPI:** Balance Total acumulado (suma de cuentas), Ingresos del mes, Gastos del mes y Ahorro neto del mes (con variación porcentual respecto al mes anterior).
   * **Gráfico de evolución mensual:** líneas/área comparando ingresos y gastos de los últimos meses del año.
   * **Gráfico de distribución por categoría:** dona con porcentajes y leyenda por categoría de gasto.
   * **Últimas transacciones:** resumen rápido mostrando el logo de la cuenta de origen y el ícono de la categoría.
7. **Presupuestos mensuales y Alertas (`budgets`):**
   * Definición de límite mensual en ARS por categoría de gasto.
   * Barras de progreso con estado visual y alertas proactivas al alcanzar el **80%** (advertencia) y el **100%** (límite excedido).

---

## 4. Fuera de Alcance en v1 (Roadmap v2+)
No implementar ni sobre-diseñar en v1 (solo mantener el modelo limpio para no bloquear estas extensiones):
* Soporte multimoneda (USD) y conversión automática / cotizaciones.
* Login social con Google (OAuth).
* Modo privacidad (`$****`) para ocultar montos.
* Compras en cuotas y proyección de resúmenes de tarjeta.
* Suscripciones y gastos recurrentes automáticos.
* Metas de ahorro gamificadas.
* Presupuestos compartidos entre múltiples usuarios.
* Escáner OCR de tickets con IA y chatbot financiero.
* Exportación/importación masiva de CSV/PDF.

---

## 5. Catálogos Iniciales por Defecto

### Cuentas sugeridas (presets de logos en frontend)
El usuario puede crear las cuentas que necesite eligiendo un tipo (`cash`, `bank`, `wallet`, `card`) y un `icon_key`:
* **Genéricos (Lucide):** `cash` (Efectivo), `generic_bank` (Banco genérico), `generic_wallet` (Billetera virtual), `generic_card` (Tarjeta).
* **Entidades frecuentes en Argentina (SVGs locales):** `mercado_pago`, `uala`, `brubank`, `modo`, `lemon`, `naranja_x`, `banco_nacion`, `galicia`, `santander`, `bbva`, `macro`, `icbc`, `supervielle`.
* Al crear un usuario nuevo se le genera automáticamente al menos una cuenta inicial: **Efectivo** (`cash`, saldo inicial `$0`) para que pueda registrar su primer gasto sin fricción.

### Categorías por defecto (creadas al registrarse)
* **Gastos (`expense`):**
  1. Alimentación
  2. Transporte
  3. Vivienda y Servicios
  4. Compras
  5. Ocio y Entretenimiento
  6. Suscripciones
  7. Salud
  8. Otros gastos
* **Ingresos (`income`):**
  1. Sueldo
  2. Freelance / Extras
  3. Otros ingresos

---

## 6. Hoja de Ruta Sugerida para SDD (OPSX)
División recomendada de cambios incrementales:
1. `01-project-setup-and-db`: estructura monorepo (`backend/`, `frontend/`), Docker PostgreSQL, FastAPI base, Alembic, Vite + Tailwind y `/health`.
2. `02-auth-and-demo-account`: usuarios, JWT, registro/login, seed de cuenta demo y protección de rutas.
3. `03-accounts-and-categories`: CRUD de cuentas (con `icon_key`) y categorías (con seed automático por usuario).
4. `04-transactions-crud-and-filters`: CRUD de ingresos/gastos, cálculo de saldos y filtros.
5. `05-dashboard-kpis-and-charts`: endpoints de agregación SQL y vistas del dashboard con Recharts.
6. `06-budgets-and-alerts`: CRUD de presupuestos mensuales, barras de progreso y lógica de alertas (80% / 100%).
7. `07-landing-page-and-polish`: landing page pública fiel a `DESIGN.md`, estados vacíos, responsive y preparación para deploy.
   - **Pendiente (decidido al cerrar `04-transactions-crud-and-filters`)**: eliminar el badge "Modo Demo" del footer del sidebar — redundante con el banner superior de modo demo — y apoyarse solo en ese banner, para que el nombre del usuario no se trunque al ancho fijo de 240px.