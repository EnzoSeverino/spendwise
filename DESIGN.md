# SpendWise — Design System & UI Guidelines (`DESIGN.md`)

> **Fuente de verdad visual y de componentes** para SpendWise (v1).  
> Elaborado a partir de las pantallas y tokens exportados desde **Google Stitch** (Proyecto `SpendWise Finanzas Personales`, ID `977521898020005618`) y alineado con el alcance funcional de [docs/product-brief.md](docs/product-brief.md).
>
> **Referencias visuales en el repositorio:**
> - Dashboard Desktop: [docs/references/stitch-dashboard.png](docs/references/stitch-dashboard.png)
> - Transacciones Desktop: [docs/references/stitch-transactions.png](docs/references/stitch-transactions.png)

---

## 1. Principios de Diseño e Identidad

- **Estética:** Fintech moderna, precisa y minimalista (inspirada en Stripe y Linear), pensada para uso cotidiano en Argentina (montos en **ARS**).
- **Arquitectura de contraste (Dark + Light):**
  - **App autenticada (Dashboard, Transacciones, Cuentas, Presupuestos, Categorías):** 100% modo claro de alta legibilidad — tarjetas blanco puro (`#FFFFFF`) sobre lienzo frío lavanda/pizarra ultra suave (`#FAF8FF` / `#F2F3FF`), separadas por bordes sutiles de `1px` y sombras difusas mínimas.
  - **Landing Page pública:** Contraste alto mediante anclas oscuras atmosféricas (`#0B0F19` / `#171B26`) con resplandores radiales índigo/violeta en el Hero y el CTA final, combinadas con un preview flotante claro y secciones de contenido en modo claro.
- **Claridad financiera ante todo:** Cero ruido decorativo innecesario, números perfectamente alineados con `tabular-nums`, origen del dinero reconocible de un vistazo (logos de bancos/billeteras de Argentina) y estados semánticos inequívocos para ingresos y umbrales de presupuesto (80% y 100%).
- **Iconografía técnica:** Aunque el prototipo de Stitch utiliza Material Symbols para maquetado, la implementación en producción utiliza **Lucide Icons** (`lucide-react`, trazo `1.75` o `2`) para toda la UI y categorías, y **SVGs locales** para logos de bancos y billeteras argentinas (según `docs/product-brief.md`).

---

## 2. Paleta de Colores (Hexadecimal)

El sistema adopta los tokens tonales generados por Stitch (Material 3 / Tailwind) y los integra con los colores semánticos de marca definidos para SpendWise.

### 2.1 Fondos y Superficies (App en Modo Claro)

| Token / Rol | Hex | Uso principal |
| :--- | :--- | :--- |
| `surface-container-lowest` | `#FFFFFF` | Tarjetas KPI, gráficos, tabla de transacciones, sidebar fijo, modales, inputs y selects |
| `surface` / `background` | `#FAF8FF` | Fondo base del `<body>` y secciones alternas de la Landing |
| `surface-container-low` | `#F2F3FF` | Fondo principal del área de contenido del Dashboard (`#F2F3FF` al 50%), hover de ítems de menú/tabla y fondo de input de búsqueda |
| `surface-container` | `#EBEDFC` | Pista (track) de `BudgetProgressBar`, track de fondo del donut chart, contenedores neutrales |
| `surface-container-high` | `#E5E7F6` | Líneas de grilla horizontales de gráficos, fondos de barras inactivas |
| `surface-container-highest` | `#DFE2F1` | Superficies elevadas secundarias, divisores de mayor énfasis |
| `surface-dim` | `#D7D9E8` | Estados deshabilitados o superficies atenuadas |

### 2.2 Superficies Oscuras (Landing Page y Tooltips)

| Token / Rol | Hex | Uso principal |
| :--- | :--- | :--- |
| `dark-anchor` *(Hero / CTA)* | `#0B0F19` | Fondo profundo recomendado para el Hero y banner CTA final (alternativa tonal de Stitch: `#171B26`) |
| `on-surface` *(Stitch dark)* | `#171B26` | Superficie oscura de Stitch y tinta principal sobre fondos claros |
| `inverse-surface` | `#2C303B` | Tooltip flotante de gráficos Recharts, navbar sticky translúcida (`#2C303B` al 95% + `backdrop-blur-md`) y botones secundarios oscuros |
| `inverse-on-surface` | `#EEF0FF` | Texto principal sobre superficies oscuras (`#0B0F19`, `#171B26`, `#2C303B`) |

### 2.3 Textos y Bordes

| Token / Rol | Hex | Uso principal |
| :--- | :--- | :--- |
| `on-surface` / `on-background` | `#171B26` | Títulos, montos de gastos, encabezados de tarjetas, texto primario |
| `on-surface-variant` | `#464554` | Subtítulos, metadatos, fechas, encabezados de tabla, texto secundario e íconos inactivos |
| `muted-slate` *(Landing / placeholders)* | `#64748B` | Texto auxiliar terciario y prefijos fijos de moneda (`ARS $`) |
| `outline` | `#767586` | Bordes de mayor contraste, bordes translúcidos en modo oscuro (`#767586` al 30%) |
| `outline-variant` | `#C7C4D7` | Bordes hairline de tarjetas (`40%–50%` opacidad), sidebar (`40%`), divisores de filas (`20%–30%`) y línea vertical guía de gráficos |
| `border-slate` *(fallback neutro)* | `#E2E8F0` | Equivalente sólido aproximado de `outline-variant/50` sobre blanco (`#CBD5E1` en hover) |

### 2.4 Acento Primario (Índigo) y Secundario (Violeta)

| Token / Rol | Hex | Uso principal |
| :--- | :--- | :--- |
| `primary` | `#4648D4` | Botón CTA primario en App (`Nuevo movimiento`), texto de ítem activo en Sidebar, página activa en paginación, serie principal de gastos/presupuesto normal |
| `primary-container` | `#6063EE` | Hover del botón primario en App, CTA principal sobre fondo oscuro en Landing, línea/área de Gastos en gráfico de evolución |
| `brand-indigo` *(identidad)* | `#6366F1` | Color semilla de marca (anillos de foco `rgba(99, 102, 241, 0.15)`, glows del Hero, hover alternativo `#4F46E5`) |
| `primary-fixed` | `#E1E0FF` | Fondo de ítem activo del Sidebar (`60%–100%`), contenedor de ícono de Balance, selección de texto, badges de cuenta primaria |
| `primary-fixed-dim` / `inverse-primary` | `#C0C1FF` | Acento índigo claro sobre fondos oscuros (título del tooltip, gradiente del Hero, punto de logo) |
| `on-primary-fixed-variant` | `#2F2EBE` | Texto con contraste AA sobre `primary-fixed` (`#E1E0FF`) |
| `on-primary` | `#FFFFFF` | Texto e íconos sobre `primary` y `primary-container` |
| `secondary` | `#6B38D4` | Acento violeta secundario, categorías (Vivienda / Ocio / Transporte según mapeo), segmento del donut |
| `secondary-container` | `#8455EF` | Glow secundario del Hero (`15%` opacidad), serie secundaria en donut |
| `brand-violet` *(glow/gradiente)* | `#8B5CF6` | Extremo violeta de gradientes y glows ambientales en Landing |
| `secondary-fixed` | `#E9DDFF` | Fondo de íconos de categoría violetas y badges (ej. Ualá / Brubank) |
| `secondary-fixed-dim` | `#D0BCFF` | Parada intermedia en gradiente tipográfico del Hero |
| `on-secondary-fixed-variant` | `#5516BE` | Texto con contraste AA sobre `secondary-fixed` (`#E9DDFF`) |

### 2.5 Colores Semánticos Financieros

| Estado | Token / Rol | Hex | Uso exacto |
| :--- | :--- | :--- | :--- |
| **Ingresos / Ahorro / Positivo** | `income-text` (`tertiary`) | `#006C49` | Montos de ingresos (`+ $ 1.100.000`), texto de pills positivas (`+8,4%`, `-4,2% vs mes anterior`), ícono de Ingresos/Ahorro |
| **Ingresos / Ahorro / Positivo** | `income-fill` (`tertiary-container`) | `#00885D` | Línea y gradiente de área de Ingresos en gráfico de evolución (`18% → 0%`), barras positivas |
| **Ingresos / Ahorro / Positivo** | `income-brand` *(emerald)* | `#10B981` | Alternativa vibrante de marca para estados de éxito y gráficos |
| **Ingresos / Ahorro / Positivo** | `income-bg` (`tertiary-fixed`) | `#6FFBBE` | Fondo suave al **40%–50% de opacidad** para pills positivas, íconos de ingresos y badge de Efectivo |
| **Ingresos / Ahorro / Positivo** | `income-on-dark` (`tertiary-fixed-dim`) | `#4EDEA3` | Punto de Ingresos dentro del tooltip oscuro (`#2C303B`) e íconos check en el Hero oscuro |
| **Ingresos / Ahorro / Positivo** | `income-badge-text` (`on-tertiary-fixed-variant`) | `#005236` | Texto oscuro sobre `tertiary-fixed/40` |
| **Advertencia 80%–99% (Presupuestos)** | `warning` *(amber-500)* | `#F59E0B` | Relleno de barra `BudgetProgressBar` cuando el gasto está entre **80% y 99,9%** |
| **Advertencia 80%–99% (Presupuestos)** | `warning-strong` *(amber-600)* | `#D97706` | Ícono de advertencia y acento de borde/texto sobre superficies blancas |
| **Advertencia 80%–99% (Presupuestos)** | `warning-bg` *(amber-100)* | `#FEF3C7` | Fondo de pill `"85% alcanzado"`, fondo de ícono de categoría en alerta y tarjeta de alerta |
| **Advertencia 80%–99% (Presupuestos)** | `warning-text` *(amber-800)* | `#92400E` | Texto de alto contraste sobre `#FEF3C7` (cumple WCAG AA) |
| **Exceso ≥ 100% / Destructivo** | `error` | `#BA1A1A` | Relleno de barra excedida (`100%`), monto excedido en negrita (`$ 68.000`), hover de botones destructivos (`Eliminar`, `Cerrar sesión`) |
| **Exceso ≥ 100% / Destructivo** | `error-bright` *(coral)* | `#EF4444` | Variante brillante para estados de error en validaciones de formularios o gráficos |
| **Exceso ≥ 100% / Destructivo** | `error-container` | `#FFDAD6` | Fondo de pill `"Excedido"`, fondo de ícono de presupuesto excedido (`60%`), hover de botón eliminar (`40%`) |
| **Exceso ≥ 100% / Destructivo** | `on-error-container` | `#93000A` | Texto con contraste AA sobre `#FFDAD6` |

> **Nota de calibración sobre Stitch (Advertencia 80%):**  
> En los HTML generados por Stitch (`stitch-dashboard.png` y Landing), los comentarios indican *"amber + alert pill"*, pero el generador de tokens Material 3 carece de rol `warning` nativo y sustituyó el ámbar por `secondary-container` (`#8455EF`). En SpendWise **NO se debe usar violeta para advertencias de presupuesto**; usar siempre la escala **Ámbar (`#F59E0B` / `#FEF3C7` / `#92400E`)** para que la alerta del 80% sea inequívoca frente a las categorías violetas.

### 2.6 Paleta para Gráficos (Recharts)

- **Evolución Mensual (AreaChart):**
  - Serie **Ingresos:** stroke `#00885D` (`strokeWidth: 2.5`), gradiente vertical `rgba(0, 136, 93, 0.18)` → `rgba(0, 136, 93, 0)`. Punto activo: relleno `#00885D`, borde `#FFFFFF` (`2px`), radio `5px`.
  - Serie **Gastos:** stroke `#6063EE` (`strokeWidth: 2.5`), gradiente vertical `rgba(96, 99, 238, 0.18)` → `rgba(96, 99, 238, 0)`. Punto activo: relleno `#6063EE`, borde `#FFFFFF` (`2px`), radio `5px`.
  - **Grilla horizontal:** `#E5E7F6`, `strokeDasharray="4 4"`, sin líneas verticales (salvo el cursor vertical activo en `#C7C4D7`, `strokeDasharray="3 3"`).
  - **Tooltip flotante:** fondo `#2C303B`, texto `#EEF0FF`, título de mes en `#C0C1FF`, `rounded-lg` (`8px`), `px-3.5 py-2.5`, sombra `shadow-lg`, valores con `tabular-nums`.
- **Gastos por Categoría (Donut / PieChart):**
  - Track vacío: `#EBEDFC`. Grosor de anillo: `20px` (diámetro externo ~`176px` / `w-44 h-44`).
  - Paleta ordenada de segmentos:
    1. `#4648D4` (Índigo primario)
    2. `#6B38D4` (Violeta secundario)
    3. `#00885D` (Esmeralda)
    4. `#8455EF` (Lavanda brillante)
    5. `#C0C1FF` (Índigo pastel)
    6. `#4EDEA3` (Menta)
    7. `#F59E0B` (Ámbar — si hay más de 6 categorías activas)
    8. `#94A3B8` (Slate neutro — para *"Otros gastos"*)

---

## 3. Tipografía y Reglas para Montos en ARS

### 3.1 Familias Tipográficas

- **Headings, Display y Cifras KPI:** `Plus Jakarta Sans` (pesos cargados: `500`, `600`, `700`).
- **Cuerpo, Labels, Navegación, Tablas y Formularios:** `Inter` (pesos cargados: `400`, `500`, `600`).
- **Fallbacks:** `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif` y `'Inter', system-ui, -apple-system, sans-serif`.
- **Suavizado:** aplicar `antialiased` en `<body>`.

### 3.2 Escala Tipográfica

| Token | Familia | Tamaño | Line Height | Peso | Letter Spacing | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `display-lg` | Plus Jakarta Sans | `56px` | `64px` | `700` | `-0.025em` | H1 del Hero en Landing (desktop `≥ 768px`) |
| `display-lg-mobile` | Plus Jakarta Sans | `36px` | `42px` | `700` | `-0.02em` | H1 del Hero en Landing (móvil `< 768px`) |
| `headline-lg` | Plus Jakarta Sans | `36px` | `44px` | `600` | `-0.02em` | Título de página en App (`Dashboard`, `Transacciones`) y H2 de Landing (desktop) |
| `headline-lg-mobile` | Plus Jakarta Sans | `28px` | `34px` | `600` | `-0.015em` | Título de página en App y H2 de Landing (móvil) |
| `headline-md` | Plus Jakarta Sans | `24px` | `32px` | `600`–`700` | `-0.015em` | Monto principal dentro de `KpiCard` y `AccountSummaryCard` (`font-bold` para montos) |
| `headline-sm` | Plus Jakarta Sans | `18px` | `26px` | `600`–`700` | `-0.01em` | Wordmark `SpendWise`, títulos de tarjetas/paneles (`Evolución Mensual`, `Últimas Transacciones`), total central del Donut |
| `body-lg` | Inter | `18px` | `28px` | `400` | `0` | Subtítulo del Hero y párrafos destacados de la Landing |
| `body-md` | Inter | `15px` | `24px` | `400` | `0` | Cuerpo por defecto, subtítulos de página, descripción de transacciones en tabla |
| `body-sm` | Inter | `13px` | `20px` | `400` | `0` | Fechas/horas, metadatos debajo de KPIs (`En 3 cuentas activas`), subtítulos de gráficos, contadores de paginación y presupuestos (`$ 210.000 / $ 300.000`) |
| `label-lg` | Inter | `14px` | `20px` | `500`–`600` | `0` | Ítems del Sidebar, botones, selects de filtro, títulos de `KpiCard`, nombres de categorías y montos de `TransactionRow` (`font-semibold` en montos y activos) |
| `label-sm` | Inter | `12px` | `16px` | `500`–`600` | `+0.02em` | Badges (`AccountBadge`, pills de variación `+8,4%`, alertas `Excedido`), headers de tabla (`uppercase tracking-wider`), leyendas y ejes de gráficos |

### 3.3 Formato Monetario en ARS y `tabular-nums`

Todo valor numérico financiero debe renderizarse con `font-variant-numeric: tabular-nums` (clase Tailwind `tabular-nums`) y `whitespace-nowrap` para evitar desalineaciones verticales y saltos de línea indeseados.

**Dónde es obligatorio `tabular-nums`:**
1. Valores principales de `KpiCard` y `AccountSummaryCard`.
2. Pills de variación porcentual (`+8,4%`, `-4,2% vs mes anterior`).
3. Columna de **Monto** y columna de **Fecha** en `TransactionRow` y tabla de Transacciones.
4. Montos y porcentajes en `BudgetProgressBar` (`$ 210.000 / $ 300.000`, `85%`).
5. Ejes Y, tooltips y leyendas porcentuales de los gráficos Recharts.
6. Inputs numéricos de carga/edición de movimientos y límites de presupuesto.

**Convenciones de formato en Pesos Argentinos (`es-AR`):**
- **Separadores:** punto `.` para miles y coma `,` para decimales (ej. `$ 1.485.200`, `+8,4%`).
- **Decimales:** en KPIs, presupuestos y montos enteros se omiten los centavos para reducir ruido visual (`$ 742.500`); si una transacción tiene centavos distintos de cero, mostrar exactamente 2 decimales (`$ 14.950,50`).
- **Signo y color por tipo de movimiento:**
  - **Ingreso:** prefijo `+ $ ` + color `#006C49` (`text-tertiary`) + `font-semibold`. Ejemplo: `+ $ 1.100.000`.
  - **Gasto:** prefijo `- $ ` + color `#171B26` (`text-on-surface`) + `font-semibold`. Ejemplo: `- $ 64.200`. *(No usar rojo para gastos cotidianos; reservar el rojo exclusivamente para excesos de presupuesto ≥ 100% y acciones destructivas).*
  - **Balance / Saldos positivos:** `$ 1.485.200` en `#171B26` (si un balance total o ahorro neto del mes es negativo, usar `- $ ...` en `#BA1A1A`).
- **Alineación en listados y tablas:** siempre alineado a la derecha (`text-right`), con ancho mínimo reservado en listas compactas (`min-w-[112px]` / `w-28`).
- **Ejes compactos en gráficos:** abreviar miles y millones en el eje Y (`$0`, `$350k`, `$700k`, `$1.0M`, `$1.4M`) y mostrar el monto completo sin abreviar dentro del tooltip.

---

## 4. Radios de Borde, Sombras y Espaciados

### 4.1 Radios de Borde

> **Importante al configurar Tailwind:** Stitch redefinió en su config `lg = 8px` y `xl = 12px` (un escalón por debajo del default de Tailwind). Para evitar ambigüedades en React + Tailwind, guiarse por los **valores exactos en píxeles/rem** de esta tabla:

| Rol | Valor exacto | Tailwind estándar | Elementos |
| :--- | :--- | :--- | :--- |
| Pequeño (`xs/sm`) | `4px` (`0.25rem`) | `rounded` | Checkboxes, indicadores mínimos |
| Controles (`base`) | `8px` (`0.5rem`) | `rounded-lg` | Botones primarios/secundarios, inputs, selects, ítems del Sidebar, botones de paginación, badges cuadrados de ícono (`w-8 h-8` / `w-9 h-9`), tooltip de gráficos |
| Tarjetas (`card`) | `12px`–`16px` (`0.75rem`–`1rem`) | `rounded-xl` (`12px`) / `rounded-2xl` (`16px`) | `KpiCard`, contenedores de gráficos, tabla de transacciones, barra de filtros, `AccountSummaryCard`, modales, tarjeta de usuario en Sidebar (`12px` en Stitch; hasta `16px` en modales y tarjetas grandes) |
| Marcos Hero / CTA (`hero`) | `20px`–`24px` (`1.25rem`–`1.5rem`) | `rounded-2xl` / `rounded-3xl` | Dashboard flotante de la Landing y banner CTA final oscuro |
| Circular / Pill (`full`) | `9999px` | `rounded-full` | `AccountBadge`, `CategoryIcon` circular, selector de mes, pills de variación y alerta, avatar de iniciales, barras `BudgetProgressBar` |

### 4.2 Elevación, Bordes y Sombras

El sistema evita sombras pesadas: prioriza **bordes de 1px de bajo contraste** combinados con sombras ambientales muy suaves.

- **Tarjetas en modo claro (reposo):**
  - Borde: `1px solid rgba(199, 196, 215, 0.45)` (equivalente sólido `#E2E8F0`).
  - Sombra: `0 1px 2px rgba(23, 27, 38, 0.04), 0 4px 16px -2px rgba(11, 15, 25, 0.04)` (o `shadow-sm` de Tailwind).
- **Tarjetas interactivas (hover):**
  - Borde: `rgba(199, 196, 215, 0.9)` (`#CBD5E1`).
  - Sombra: `0 10px 25px -4px rgba(11, 15, 25, 0.08)`.
- **Dashboard flotante (Landing):**
  - Borde: `1px solid rgba(199, 196, 215, 0.5)`.
  - Sombra: `0 25px 50px -12px rgba(11, 15, 25, 0.25)` (`shadow-2xl`).
- **Tooltip flotante y alertas flotantes:**
  - Sombra: `0 10px 15px -3px rgba(11, 15, 25, 0.12)` (`shadow-lg`).
- **Elementos sobre superficies oscuras (Hero / CTA):**
  - Sin sombras negras; usar bordes translúcidos `1px solid rgba(255, 255, 255, 0.12)` (`border-outline/30`) y fondos semitransparentes (`rgba(44, 48, 59, 0.6)`).
  - Glows ambientales detrás de contenido clave: círculos radiales con `bg-[#6063EE]/20` y `bg-[#8455EF]/15` + `blur-3xl` (`pointer-events-none`).

### 4.3 Escala de Espaciados y Grilla

- **Escala base (`4px` grid):**
  - `space-xs`: `4px` (`0.25rem`) — separación mínima entre ícono y texto de badge.
  - `space-sm`: `8px` (`0.5rem`) — gap entre controles pequeños, margen de subtítulos.
  - `space-md`: `16px` (`1rem`) — padding de tarjetas compactas (`AccountSummaryCard`), gap entre cards en móvil y controles de formulario.
  - `space-card`: `20px` (`1.25rem`) — padding de `KpiCard`, gap entre KPIs y paneles del Dashboard (`gap-5`).
  - `space-lg` / `gutter`: `24px` (`1.5rem`) — padding interno de paneles principales (gráficos, listas, presupuestos), separación vertical entre secciones del Dashboard (`space-y-6`).
  - `space-xl`: `32px` (`2rem`) — padding horizontal del contenedor principal en desktop (`px-8 py-7` / `py-8`).
- **Contenedor principal:** `max-w-[1280px]` (`max-w-7xl`) centrado, sobre una grilla fluida de **12 columnas** en desktop.

---

## 5. Anatomía de Componentes Clave

### 5.1 `Sidebar`

Navegación lateral persistente en desktop para toda la aplicación autenticada.

- **Dimensiones y superficie:** ancho fijo `240px` (`w-60`), `fixed inset-y-0 left-0 z-30`, fondo `#FFFFFF`, borde derecho `1px solid rgba(199, 196, 215, 0.4)`, layout `flex flex-col justify-between`.
- **Zona superior — Marca (`h-20 px-6`):**
  - Isotipo cuadrado redondeado `36x36px` (`rounded-xl`, fondo `#4648D4`, `shadow-sm`) + wordmark `SpendWise` (`Plus Jakarta Sans`, `18px`, `font-bold`, `tracking-tight`, `#171B26`).
- **Zona central — Navegación (`px-3 mt-2 space-y-1`):**
  - 5 rutas exactas del MVP:
    1. **Dashboard** (`LayoutDashboard`)
    2. **Transacciones** (`ReceiptText`)
    3. **Cuentas** (`Wallet`)
    4. **Presupuestos** (`PieChart`)
    5. **Categorías** (`Tags` o `LayoutGrid`)
  - **Ítem inactivo:** `px-3.5 py-2.5 rounded-lg`, `Inter 14px font-medium`, texto `#464554`, ícono `20px`. Hover: fondo `#F2F3FF`, texto `#171B26`.
  - **Ítem activo:** fondo `#E1E0FF` (al `60%–100%`), texto e ícono `#4648D4`, `font-semibold`.
- **Zona inferior — Perfil de usuario (`p-4 border-t border-[#C7C4D7]/40`):**
  - Tarjeta compacta (`p-2 rounded-xl hover:bg-[#F2F3FF]`) con:
    - Avatar circular `36x36px` (`rounded-full bg-[#E1E0FF] text-[#4648D4] font-semibold text-sm`) con iniciales del usuario.
    - Nombre completo (`Inter 14px font-semibold #171B26 truncate`) + **email del usuario** (`Inter 13px #464554 truncate`). *(No mostrar textos de planes pagos ficticios como "Plan Personal"; si el usuario está en la Cuenta Demo, mostrar una pill sutil `"Modo Demo"` en `#E1E0FF` / `#2F2EBE`).*
    - Botón de cierre de sesión (`LogOut`, `18px–20px`, `p-1.5 rounded-lg`, `#464554` → hover `#BA1A1A` sobre `#FFDAD6/40`).

### 5.2 `KpiCard`

Tarjeta de métrica mensual utilizada en la fila superior del Dashboard (4 columnas en desktop).

- **Contenedor:** `#FFFFFF`, `rounded-xl` (`12px`), borde `1px solid #C7C4D7/50`, `p-5` (`20px`), `shadow-sm`, transición suave de borde en hover.
- **Estructura vertical (3 bloques):**
  1. **Encabezado (`flex items-center justify-between mb-3`):**
     - Etiqueta (`Inter 14px font-medium #464554`): `Balance Total`, `Ingresos del mes`, `Gastos del mes`, `Ahorro del mes`.
     - Contenedor de ícono `32x32px` (`rounded-lg`):
       - Balance Total: fondo `#E1E0FF/60`, ícono `Landmark` en `#4648D4` (`18px`).
       - Ingresos del mes: fondo `#6FFBBE/50`, ícono `TrendingUp` en `#006C49` (`18px`).
       - Gastos del mes: fondo `#EBEDFC`, ícono `TrendingDown` en `#464554` (`18px`).
       - Ahorro del mes: fondo `#6FFBBE/50`, ícono `PiggyBank` en `#006C49` (`18px`).
  2. **Cifra principal:** `Plus Jakarta Sans 24px font-bold #171B26 tabular-nums whitespace-nowrap` (ej. `$ 1.485.200`).
  3. **Pie contextual (`mt-2`):**
     - En *Balance Total*: texto auxiliar `Inter 13px #464554` (`En 3 cuentas activas`).
     - En *Ingresos / Gastos / Ahorro*: pill de variación (`rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums`):
       - Variación favorable (más ingresos, más ahorro o **menos gastos** que el mes anterior): fondo `#6FFBBE/50`, texto `#006C49` (ej. `+8,4%`, `-4,2% vs mes anterior`).
       - Variación desfavorable (menos ingresos, menos ahorro o **más gastos** que el mes anterior): fondo `#FFDAD6/70`, texto `#93000A`.
       - Sin historial previo (`0%` o primer mes): fondo `#EBEDFC`, texto `#464554` (`Sin datos mes ant.`).

### 5.3 `AccountBadge` (y `AccountSummaryCard`)

Identifica visualmente la cuenta o billetera de origen/destino de cada movimiento.

- **Anatomía de `AccountBadge` (usado en `TransactionRow` y tabla de Transacciones):**
  - Contenedor: `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium whitespace-nowrap`.
  - **Visual de entidad (evolución respecto al punto de `6px` en Stitch):**
    - Para entidades argentinas soportadas por `icon_key` (`mercado_pago`, `uala`, `brubank`, `modo`, `lemon`, `naranja_x`, `banco_nacion`, `galicia`, `santander`, `bbva`, `macro`, `icbc`, `supervielle`): renderizar el **SVG oficial local** en `14x14px`–`16x16px` (`shrink-0 rounded-sm`) a la izquierda del nombre.
    - Para cuentas genéricas (`cash`, `generic_bank`, `generic_wallet`, `generic_card`): renderizar el ícono **Lucide** correspondiente (`Banknote`, `Landmark`, `Wallet`, `CreditCard`, `14px`) o punto de color si el espacio es muy estrecho.
  - **Tintes sugeridos por familia de cuenta (fondo suave + texto con contraste AA):**
    - Billeteras celeste/índigo (Mercado Pago, BBVA, Banco Nación, MODO): fondo `#E1E0FF/50`, texto `#2F2EBE`.
    - Billeteras violeta/fintech (Ualá, Brubank, Naranja X): fondo `#E9DDFF/70`, texto `#5516BE`.
    - Bancos rojo/naranja (Galicia, Santander, ICBC, Supervielle): fondo `#FFDAD6/50`, texto `#93000A`.
    - Efectivo / Lemon / Cuentas verdes: fondo `#6FFBBE/40`, texto `#005236`.
    - Genérico / Macro / Personalizadas: fondo `#EBEDFC`, texto `#464554`.

- **Anatomía de `AccountSummaryCard` (tira superior en vista Transacciones y Cuentas):**
  - Grilla de 4 columnas en desktop (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`).
  - Tarjeta `#FFFFFF`, `rounded-xl`, borde `1px solid #C7C4D7/40`, `p-4`, `shadow-sm`.
  - Cabecera: caja de logo `36x36px` (`rounded-lg` con fondo tintado + SVG de entidad `20px` o ícono Lucide) + Nombre (`Inter 14px font-semibold #171B26`) + Tipo de cuenta (`Inter 12px #464554`: `Billetera virtual`, `Cuenta bancaria`, `Caja física`, `Tarjeta`).
  - Saldo abajo: `Plus Jakarta Sans 24px font-bold #171B26 tabular-nums`.
  - Última tarjeta de acción (`Agregar cuenta`): fondo `#FFFFFF/60`, borde `2px dashed #C7C4D7/70`, botón centrado con círculo `36x36px` (`#EBEDFC` + ícono `Plus`), hover borde `#4648D4`, texto `#4648D4` y fondo `#E1E0FF/20`.

### 5.4 `CategoryIcon`

Contenedor icónico minimalista para identificar categorías en filas de transacciones, presupuestos y selector de formularios.

- **Variantes de tamaño y forma:**
  - **Circular `md` (`40x40px`, `rounded-full`, ícono `20px`):** lista *Últimas Transacciones* del Dashboard.
  - **Circular `sm` (`32x32px`, `rounded-full`, ícono `16px–18px`):** columna *Categoría* en tabla de Transacciones.
  - **Cuadrado redondeado `sm` (`32x32px`, `rounded-lg`, ícono `18px`):** filas de *Presupuestos y Alertas*.
  - **Circular `lg` (`48x48px`, `rounded-full`, ícono `22px`):** grilla de categorías en Landing Page y pantalla de gestión de Categorías.
- **Regla de color:** el fondo siempre es un tinte suave (`15%–20%` del color hex de la categoría, o tokens `*-fixed`) y el trazo del ícono Lucide usa el color saturado de la categoría con contraste legible.

**Mapeo por defecto de las 11 categorías iniciales (`docs/product-brief.md`):**

| Categoría | Tipo | Ícono Lucide | Fondo suave | Color ícono |
| :--- | :--- | :--- | :--- | :--- |
| Alimentación | Gasto | `Utensils` / `ShoppingCart` | `#E1E0FF` (60%) | `#4648D4` |
| Transporte | Gasto | `Car` | `#E9DDFF` (60%) | `#6B38D4` |
| Vivienda y Servicios | Gasto | `Home` | `#E1E0FF` (70%) | `#2F2EBE` |
| Compras | Gasto | `ShoppingBag` | `#E9DDFF` (70%) | `#5516BE` |
| Ocio y Entretenimiento | Gasto | `Ticket` / `Clapperboard` | `#FEF3C7` | `#D97706` |
| Suscripciones | Gasto | `RefreshCw` / `Repeat` | `#EBEDFC` | `#464554` |
| Salud | Gasto | `HeartPulse` | `#FFDAD6` (50%) | `#BA1A1A` |
| Otros gastos | Gasto | `MoreHorizontal` | `#E5E7F6` | `#464554` |
| Sueldo | Ingreso | `Banknote` | `#6FFBBE` (50%) | `#006C49` |
| Freelance / Extras | Ingreso | `Briefcase` / `TrendingUp` | `#6FFBBE` (45%) | `#00885D` |
| Otros ingresos | Ingreso | `PlusCircle` | `#6FFBBE` (35%) | `#005236` |

### 5.5 `BudgetProgressBar`

Componente de seguimiento presupuestario por categoría con umbrales visuales claros al **80%** y **100%**.

- **Estructura vertical:**
  1. **Fila superior (`flex items-center justify-between gap-3 mb-2`):**
     - **Izquierda (`flex items-center gap-2.5 min-w-0`):** `CategoryIcon` cuadrado `32x32px` + nombre de categoría (`Inter 14px font-semibold #171B26 truncate`) + badge de alerta opcional (`shrink-0`, solo visible si `≥ 80%`).
     - **Derecha (`font-body-sm tabular-nums whitespace-nowrap shrink-0`):** `<strong class="...">$ Gastado</strong> / $ Límite`.
  2. **Barra de progreso:** pista `w-full h-2` (`8px`; `6px` en tarjetas compactas) `rounded-full bg-[#EBEDFC] overflow-hidden`; barra interna `h-full rounded-full transition-all duration-300`, ancho `Math.min(porcentaje, 100)%`.
- **Estados por umbral:**

| Umbral | Estado | Color barra | Pill de alerta | Color monto gastado | Color `CategoryIcon` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `< 80%` | Normal | `#4648D4` (`primary`) | *(ninguna)* | `#171B26` | Color de categoría (`#E1E0FF/50` + `#4648D4`) |
| `80% – 99%` | **Advertencia** | `#F59E0B` (`warning`) | `bg-[#FEF3C7] text-[#92400E]` — ej. `"85% alcanzado"` | `#92400E` o `#171B26` | `bg-[#FEF3C7] text-[#D97706]` |
| `≥ 100%` | **Excedido** | `#BA1A1A` (`error`) | `bg-[#FFDAD6] text-[#93000A]` — `"Excedido"` | `#BA1A1A` | `bg-[#FFDAD6]/60 text-[#BA1A1A]` |

> **Regla de layout:** usar `min-w-0 truncate` en el nombre de la categoría y `whitespace-nowrap shrink-0` tanto en la pill de alerta como en los montos ARS para evitar el quiebre en dos líneas observado en `stitch-dashboard.png` con *"Ocio y Entretenimiento"*.

### 5.6 `TransactionRow`

Se presenta en dos variantes que comparten exactamente los mismos tokens de color, badges y formato numérico:

1. **Variante Lista Compacta (Dashboard — *Últimas Transacciones*):**
   - Contenedor padre con divisores `divide-y divide-[#C7C4D7]/30`.
   - Fila: `py-3 flex items-center justify-between gap-3`.
   - **Izquierda (`min-w-0`):** `CategoryIcon` circular `40x40px` + stack de 2 líneas: descripción (`Inter 14px font-semibold #171B26 truncate`) y fecha/hora (`Inter 13px #464554 tabular-nums`, ej. `14 Dic, 18:40`).
   - **Derecha (`shrink-0 flex items-center gap-3`):** `AccountBadge` + monto alineado a la derecha (`w-28 text-right Inter 14px font-semibold tabular-nums`).

2. **Variante Fila de Tabla (Vista *Transacciones*):**
   - Encabezado de tabla: fondo `#F2F3FF/40`, borde inferior `#C7C4D7/30`, celdas `py-3.5 px-5`, texto `Inter 12px font-medium uppercase tracking-wider #464554`.
   - 6 columnas: `Categoría` | `Descripción` | `Cuenta de origen` | `Fecha` | `Monto` (derecha) | `Acciones` (derecha).
   - Filas separadas por `divide-y divide-[#C7C4D7]/20`, hover `bg-[#F2F3FF]/30 transition-colors`.
   - Celda `Categoría`: `CategoryIcon` circular `32x32px` + nombre (`Inter 14px font-medium #171B26`).
   - Celda `Descripción`: `Inter 15px #171B26`.
   - Celda `Cuenta de origen`: `AccountBadge`.
   - Celda `Fecha`: `Inter 13px #464554 tabular-nums`.
   - Celda `Monto`: `Inter 14px font-semibold tabular-nums text-right` (`+ $ ...` en `#006C49` para ingresos; `- $ ...` en `#171B26` para gastos).
   - Celda `Acciones`: botones icónicos (`p-1.5 rounded-lg text-[#464554]`) — `Pencil` (hover `#4648D4` sobre `#E1E0FF/40`) y `Trash2` (hover `#BA1A1A` sobre `#FFDAD6/40`).
   - Pie de tabla (Paginación): `px-5 py-4 border-t border-[#C7C4D7]/30 bg-[#FFFFFF]`, texto `Mostrando X–Y de Z movimientos` a la izquierda y controles `Anterior` / páginas `32x32px` (activa `#4648D4` texto blanco) / `Siguiente` a la derecha.

### 5.7 Controles Complementarios (Consistencia UI)

- **Botón Primario (`Nuevo movimiento`):** `inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4648D4] hover:bg-[#6063EE] text-white text-[14px] font-semibold shadow-sm active:scale-95 transition-all`. Ícono `Plus` (`18px–20px`) + texto `"Nuevo movimiento"` *(evitar duplicar el signo `+` en el texto como ocurrió en la vista Transacciones de Stitch)*.
- **Selector de Mes (Header Dashboard):** pill blanca `rounded-full border border-[#C7C4D7]/60 bg-[#FFFFFF] px-1.5 py-1 shadow-sm`, con flechas `ChevronLeft` / `ChevronRight` en botones circulares `28x28px` y mes/año centrado (`Inter 14px font-semibold #171B26`, ej. `Diciembre 2026`).
- **Inputs y Selects (Filtros y Formularios):** `rounded-lg bg-[#FFFFFF] border border-[#C7C4D7]/50`, texto `14px #171B26`, placeholder `#767586`. En foco: `border-[#6366F1] ring-3 ring-[#6366F1]/15 outline-none`. En `<select>` nativos o custom, garantizar `pr-8` / `pr-9` para que el chevron nunca se superponga al texto. Los inputs de monto incluyen un prefijo fijo `ARS $` en `#64748B`.

---

## 6. Convenciones para la Landing Page

La Landing Page pública mantiene exactamente la misma familia tipográfica (`Plus Jakarta Sans` + `Inter`), paleta índigo/violeta/esmeralda y componentes de tarjeta de la app, utilizando una **arquitectura Dark + Light** de alto contraste.

### 6.1 Estructura de Secciones y Alternancia de Fondos

1. **Navbar Sticky (Oscura):** `sticky top-0 z-50 h-16 bg-[#2C303B]/95 backdrop-blur-md border-b border-white/10`. Logo `SpendWise` a la izquierda, 3 anclas centrales (`Funcionalidades`, `Categorías`, `Estadísticas`) en `#C7C4D7` → hover `#EEF0FF`, y acciones a la derecha (`Iniciar sesión` ghost + `Empezar gratis` sólido `#6063EE`).
2. **Hero Oscuro con Acento Violeta:**
   - Fondo `#0B0F19` (o `#171B26`), padding `pt-20 pb-48` en desktop (`pb-28` en móvil), `overflow-hidden`.
   - Dos glows radiales sutiles (`pointer-events-none blur-3xl`): `#6063EE/20` centrado arriba y `#8455EF/15` desplazado a la izquierda.
   - H1 `display-lg` (`56px` desktop / `36px` móvil) en `#EEF0FF`, con segunda línea en gradiente `from-[#C0C1FF] via-[#D0BCFF] to-[#E1E0FF] bg-clip-text text-transparent`.
   - Subtítulo `body-lg` (`18px`) en `#C7C4D7`, ancho máximo `672px` (`max-w-2xl`).
   - **Dos CTAs principales:**
     - Primario: **"Empezar gratis"** (`bg-[#6063EE] hover:bg-[#4648D4] text-white shadow-lg shadow-[#6063EE]/25`).
     - Secundario: **"Probar Demo"** (`bg-[#2C303B]/60 hover:bg-[#2C303B] text-[#EEF0FF] border border-[#767586]/30` + ícono `PlayCircle`).
   - **3 Micro-badges honestos:** `100% gratuito`, `Sin tarjeta de crédito`, `Control en ARS` con ícono `CheckCircle2` en `#4EDEA3`.
3. **Dashboard Flotante Claro (Overlap):**
   - Contenedor `max-w-6xl mx-auto px-6 -mt-36 relative z-20`.
   - Tarjeta blanca `#FFFFFF`, `rounded-2xl` (`16px`–`24px`), borde `1px solid #C7C4D7/50`, `shadow-2xl`, `p-6 md:p-8`.
   - Muestra una vista realista del producto en **ARS**: 4 mini KPIs (`bg-[#F2F3FF]/60`), evolución de 6 meses y donut de categorías.
   - **Tarjeta flotante de alerta (esquina inferior derecha en `md+`):** `md:absolute md:-bottom-5 md:right-8 bg-[#FFFFFF] border border-[#FDE68A] shadow-lg rounded-xl px-4 py-3`, ícono `AlertTriangle` en círculo `#FEF3C7` (`text-[#D97706]`) y texto `"Alerta: alcanzaste el 85% de tu presupuesto de Ocio"`.
4. **Sección 4 Pilares de Valor:** fondo `#FFFFFF` (`py-24`), 4 tarjetas `bg-[#FAF8FF] border-[#C7C4D7]/40 rounded-xl p-6`, ícono Lucide en caja `44x44px bg-[#E1E0FF] text-[#4648D4]`.
5. **Grilla de Categorías:** fondo `#F2F3FF` (`py-24`), grilla `grid-cols-2 md:grid-cols-4 gap-5`, tarjetas blancas centradas con `CategoryIcon` `48x48px`.
6. **Sección de Estadísticas y Cuentas:** fondo `#FFFFFF` (`py-24`), layout asimétrico `5 cols` copy + `7 cols` preview interactivo de Ingresos vs. Gastos, 3 barras `BudgetProgressBar` (verde/normal, ámbar 85%, rojo 110%) y fila de `AccountBadge` (`Mercado Pago`, `Banco Galicia`, `Efectivo`).
7. **Banner CTA Final (Oscuro):** tarjeta contenida `max-w-5xl rounded-3xl bg-[#0B0F19] px-8 py-16 md:py-20` con glow radial superior `#6063EE/25`, titular `headline-lg` en `#EEF0FF` y los mismos dos CTAs (`Crear cuenta gratis` + `Probar Demo`).
8. **Footer Minimalista:** fondo `#FAF8FF`, borde superior `1px solid #C7C4D7/50`, `py-10`, logo + links de ancla + copyright limpio.

### 6.2 Reglas Editoriales de la Landing

- **Comunicación honesta:** prohibido mostrar tablas de precios ficticias, planes "Pro" inexistentes, logos de clientes inventados o métricas falsas ("+10.000 usuarios").
- **Consistencia de datos de demo:** todos los montos visibles en el preview deben estar expresados en **ARS** con formato `es-AR` y `tabular-nums`, reflejando cuentas reales de Argentina.

---

## 7. Reglas de Adaptación Responsive (Desktop vs. Tablet vs. Móvil)

### 7.1 Breakpoints y Grilla

| Rango | Breakpoint Tailwind | Columnas | Gutter | Margen lateral |
| :--- | :--- | :--- | :--- | :--- |
| **Móvil** (`< 768px`) | default / `sm:` | 4 columnas | `16px` (`gap-4`) | `16px` (`px-4`) |
| **Tablet** (`768px – 1023px`) | `md:` | 8 columnas | `20px`–`24px` (`gap-5`/`gap-6`) | `24px` (`px-6`) |
| **Desktop** (`≥ 1024px`) | `lg:` / `xl:` | 12 columnas (`max-w-[1280px]`) | `20px`–`24px` (`gap-5`/`gap-6`) | `32px` (`px-8`) |

### 7.2 Comportamiento por Módulo

- **Navegación (`Sidebar` → Móvil):**
  - **Desktop (`≥ 1024px`):** `Sidebar` fija a la izquierda (`240px`), `<main>` con `lg:ml-60`.
  - **Tablet y Móvil (`< 1024px`):** ocultar `Sidebar` fija (`hidden lg:flex`). Reemplazar por una **Topbar sticky** (`h-14 bg-[#FFFFFF] border-b border-[#C7C4D7]/40 px-4`) con botón hamburguesa (que abre el `Sidebar` como drawer deslizable con overlay `bg-[#171B26]/40`), logo `SpendWise` y avatar/botón de cuenta. Opcionalmente en móvil (`< 768px`), ofrecer una **Bottom Navigation Bar** fija (`h-16 bg-[#FFFFFF] border-t`) con las 4 rutas primarias + botón central `+` para carga rápida de gastos con una sola mano.
- **Header de Página (`Dashboard` / `Transacciones`):**
  - En desktop: fila horizontal (`flex items-center justify-between`).
  - En móvil: apilar verticalmente (`flex-col items-start gap-3`); el selector de mes y el CTA `"Nuevo movimiento"` ocupan ancho cómodo (`w-full sm:w-auto justify-center`).
- **`KpiCard` y `AccountSummaryCard`:**
  - Desktop (`≥ 1024px`): 4 columnas (`lg:grid-cols-4`).
  - Tablet (`768px–1023px`): 2 columnas (`sm:grid-cols-2`).
  - Móvil (`< 768px`): 1 columna (`grid-cols-1`) o 2x2 compacto solo si el monto no trunca; preferir `grid-cols-1` para cifras de millones en ARS (`$ 1.485.200`) sin compresión.
- **Gráficos y Paneles del Dashboard:**
  - Fila de gráficos: `12 cols` (`lg:col-span-8` + `lg:col-span-4`) en desktop → stack vertical `grid-cols-1` en `< 1024px`. Reducir altura del AreaChart de `256px` (`h-64`) a `208px` (`h-52`) en móvil y espaciar ticks del eje X.
  - Fila inferior (*Últimas Transacciones* + *Presupuestos y Alertas*): `lg:grid-cols-2` → `grid-cols-1` en `< 1024px`.
- **Tabla de Transacciones y Filtros (`< 768px`):**
  - **Barra de filtros:** el buscador ocupa el `100%` arriba y los selects (`Tipo`, `Categoría`, `Cuenta`, `Mes`) se agrupan en una grilla `grid-cols-2 gap-2` o dentro de un panel colapsable `"Filtros"` con contador de filtros activos.
  - **Listado en móvil:** **no forzar scroll horizontal** de una tabla de 6 columnas en pantallas de `360px–430px`. En `< 768px`, renderizar las transacciones usando la **variante compacta apilada de `TransactionRow`** (ícono de categoría + descripción + fecha + `AccountBadge` debajo a la izquierda; monto y menú de acciones a la derecha). Mantener la `<table>` completa a partir de `md:` (`≥ 768px`).
- **Landing Page en Móvil:**
  - Ocultar links del navbar central (`hidden md:flex`) dejando logo + `"Iniciar sesión"` / `"Empezar gratis"`.
  - Reducir el overlap del Dashboard flotante (`-mt-20 md:-mt-36`) y mostrar la alerta ámbar en flujo normal debajo de los gráficos (`mt-6 md:mt-0 md:absolute`) para no tapar cifras.
  - Tipografía escalada automáticamente (`display-lg-mobile` `36px`, `headline-lg-mobile` `28px`).
- **Accesibilidad táctil:** todos los elementos interactivos (botones, filas clickeables, flechas de mes, acciones editar/eliminar) deben tener un área táctil mínima de **`44x44px`** en dispositivos táctiles (`< 768px`), y foco visible accesible por teclado (`focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2`).
