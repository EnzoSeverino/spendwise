# SpendWise — Historias de Usuario (v1)

---

## Épica 1: Landing Page y Acceso Demo

### US-01: Descubrir la aplicación en la Landing Page
**Como** visitante (reclutador, familiar o amigo),
**quiero** ver una presentación visual clara de SpendWise con una vista previa del dashboard y sus funcionalidades reales,
**para** entender rápidamente qué resuelve la app antes de registrarme.

**Criterios de aceptación:**
* La landing muestra Navbar, Hero oscuro con preview del dashboard, 4 tarjetas de valor, grilla de categorías con íconos minimalistas, sección de estadísticas, CTA final y Footer.
* No incluye precios falsos ni contadores ficticios de miles de usuarios.
* Los botones principales permiten ir al registro ("Empezar gratis") o iniciar sesión directa en modo demo ("Probar Demo").
* Es 100% responsive en escritorio y móvil.

### US-02: Explorar SpendWise en 1 clic con la Cuenta Demo
**Como** visitante que no quiere crear una cuenta todavía,
**quiero** hacer clic en "Probar Demo" y entrar directo a un dashboard con datos realistas en ARS,
**para** probar gráficos, filtros, cuentas y alertas de presupuesto al instante.

**Criterios de aceptación:**
* Hacer clic en "Probar Demo" autentica automáticamente con la cuenta demo y redirige al dashboard.
* La cuenta demo tiene al menos 3 cuentas (ej. Efectivo, Mercado Pago, Banco Galicia), 4+ meses de transacciones y presupuestos en los 3 estados (`ok`, `warning`, `exceeded`).
* Un banner discreto indica que está en modo demo (solo lectura) con un enlace para crear una cuenta propia.
* Si intenta guardar, editar o borrar un registro, recibe un mensaje claro explicando que la demo es de solo lectura.

---

## Épica 2: Autenticación

### US-03: Registro de nuevo usuario
**Como** persona nueva en la app,
**quiero** registrarme con nombre, email y contraseña,
**para** tener mi espacio privado de finanzas personales.

**Criterios de aceptación:**
* Valida formato de email, contraseña mínima (ej. 8 caracteres) y rechaza emails ya registrados (`409 Conflict`).
* Al registrarse exitosamente, el backend crea automáticamente las categorías por defecto y la cuenta inicial "Efectivo".
* Inicia sesión automáticamente o redirige al dashboard con sesión válida.

### US-04: Inicio y cierre de sesión
**Como** usuario registrado,
**quiero** iniciar sesión con mi email y contraseña y poder cerrar sesión cuando termine,
**para** proteger el acceso a mis finanzas.

**Criterios de aceptación:**
* Credenciales inválidas devuelven error genérico ("Email o contraseña incorrectos") sin revelar si el email existe.
* Las rutas internas (`/dashboard`, `/transactions`, `/accounts`, `/budgets`, `/categories`) redirigen a `/login` si no hay sesión válida.
* Cerrar sesión limpia el token y el caché de TanStack Query para no dejar datos del usuario anterior en memoria.

---

## Épica 3: Cuentas / Billeteras

### US-05: Gestionar cuentas con logo identificatorio
**Como** usuario,
**quiero** crear, editar y archivar mis cuentas (Efectivo, Mercado Pago, bancos, billeteras) eligiendo su logo o ícono,
**para** ver con claridad de dónde sale cada gasto y cuánto saldo tengo en cada medio.

**Criterios de aceptación:**
* Al crear una cuenta puedo indicar: nombre, tipo (`cash`, `bank`, `wallet`, `card`), saldo inicial en ARS y elegir el ícono/logo (presets de bancos/billeteras argentinas o genérico).
* La vista de cuentas muestra cada tarjeta con su logo, nombre y saldo actual calculado en tiempo real.
* Puedo editar nombre, ícono o saldo inicial.
* Si intento eliminar una cuenta con transacciones existentes, la app la archiva (`is_active = false`) avisando que el historial se conserva intacto.

---

## Épica 4: Categorías

### US-06: Administrar categorías personalizadas
**Como** usuario,
**quiero** usar las categorías precargadas y también crear o editar categorías propias con ícono minimalista y color,
**para** clasificar mis ingresos y gastos según mis hábitos reales.

**Criterios de aceptación:**
* Puedo listar mis categorías separadas en pestañas o grupos de "Gastos" e "Ingresos".
* Puedo crear una categoría eligiendo nombre, tipo (`expense`/`income`), color e ícono de la paleta minimalista.
* No puedo duplicar un nombre dentro del mismo tipo.
* Si elimino una categoría con transacciones asociadas, se archiva sin romper las transacciones ni los gráficos pasados.

---

## Épica 5: Transacciones (Ingresos y Gastos)

### US-07: Registrar un ingreso o gasto
**Como** usuario,
**quiero** cargar un nuevo movimiento en pocos segundos eligiendo monto en ARS, tipo, categoría, cuenta de origen, fecha y descripción opcional,
**para** mantener mis finanzas al día sin pereza.

**Criterios de aceptación:**
* El selector de categorías se filtra automáticamente según el tipo elegido (`Ingreso` o `Gasto`).
* El selector de cuentas muestra únicamente cuentas activas junto con su logo/ícono.
* Valida monto `> 0` y campos obligatorios antes de enviar.
* Al guardar, se actualizan automáticamente el listado, los saldos de cuenta, el dashboard y el progreso de los presupuestos del mes.

### US-08: Consultar, filtrar, editar y eliminar transacciones
**Como** usuario,
**quiero** ver mi historial de movimientos, filtrarlo por fecha, cuenta, categoría o texto, y poder corregir o borrar un registro,
**para** encontrar cualquier gasto rápido y enmendar errores de carga.

**Criterios de aceptación:**
* Cada fila del historial muestra claramente: ícono y color de la categoría, descripción, fecha, **logo + nombre de la cuenta de origen** y monto formateado en ARS (verde para ingresos, neutro/rojo para gastos, con `tabular-nums`).
* Soporta filtros combinables: mes/rango de fechas, tipo (`all`/`income`/`expense`), categoría, cuenta y búsqueda por descripción.
* Soporta paginación para evitar cargar cientos de filas de golpe.
* Editar o eliminar una transacción recalcula de inmediato los saldos y estadísticas afectadas.

---

## Épica 6: Dashboard y Estadísticas

### US-09: Visualizar el resumen financiero mensual
**Como** usuario,
**quiero** ver al entrar un dashboard claro con mis KPIs y gráficos del mes seleccionado,
**para** entender en 5 segundos cómo vienen mis finanzas.

**Criterios de aceptación:**
* Permite cambiar el mes y año consultado.
* Muestra las 4 tarjetas KPI (Balance Total, Ingresos del mes, Gastos del mes, Ahorro del mes) con indicador de variación frente al mes anterior (manejando correctamente meses previos en `$0`).
* Muestra el gráfico de evolución mensual (ingresos vs. gastos) con tooltips claros en ARS.
* Muestra el gráfico de dona de distribución de gastos por categoría con porcentajes.
* Muestra un bloque de "Últimas transacciones" (ej. top 5 recientes) con logo de cuenta e ícono de categoría.
* Cuando un usuario nuevo aún no tiene movimientos, muestra estados vacíos amigables con un botón directo para cargar su primer gasto o ingreso.

---

## Épica 7: Presupuestos y Alertas

### US-10: Definir presupuestos mensuales y recibir alertas de límite
**Como** usuario,
**quiero** fijar un tope mensual en ARS para categorías de gasto clave y ver alertas cuando me acerque o pase del límite,
**para** frenar gastos antes de quedarme sin margen a fin de mes.

**Criterios de aceptación:**
* Puedo crear, editar y eliminar presupuestos para cualquier categoría activa de tipo `expense` en un mes/año específico.
* No permite crear dos presupuestos para la misma categoría en el mismo mes.
* Cada presupuesto muestra: categoría con su ícono, monto gastado vs. límite (ej. `$160.000 / $200.000`), porcentaje y barra de progreso semántica (`< 80%` normal, `80%–99%` ámbar, `>= 100%` rojo).
* El dashboard destaca un widget de **Alertas de Presupuesto** mostrando automáticamente las categorías en estado `warning` o `exceeded` del mes actual.