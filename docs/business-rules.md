# SpendWise — Reglas de Negocio (v1)

Todas las reglas listadas aquí son obligatorias tanto en la validación de backend (fuente de verdad) como en el feedback de interfaz.

---

## 1. Dinero, Moneda y Precisión
* **BR-01 (Precisión exacta):** Todos los montos monetarios (`amount`, `initial_balance`, `budget_limit`) deben almacenarse en PostgreSQL como `NUMERIC(12, 2)` y manipularse en Python con `Decimal`. Está estrictamente prohibido usar `float` para almacenar o calcular dinero.
* **BR-02 (Montos positivos):** El monto de una transacción y el límite de un presupuesto deben ser estrictamente mayores a cero (`> 0`). El signo del movimiento lo determina el campo `type` (`income` o `expense`), nunca un número negativo.
* **BR-03 (Moneda v1):** Toda cuenta, transacción y presupuesto almacena un campo `currency` (ISO 4217 de 3 letras) con valor por defecto `'ARS'`. En v1 solo se acepta `'ARS'`, dejando el esquema listo para multimoneda en v2.

---

## 2. Seguridad, Autenticación y Aislamiento (Anti-IDOR)
* **BR-04 (Aislamiento estricto por usuario):** Toda entidad (`account`, `category`, `transaction`, `budget`) pertenece a un único `user_id`. Todas las consultas y mutaciones deben filtrar por el `user_id` extraído del token JWT autenticado. Nunca confiar en un `user_id` enviado en el body o query params.
* **BR-05 (Prevención de IDOR):** Si un usuario intenta leer, editar o eliminar un recurso cuyo ID no existe o pertenece a otro usuario, el backend debe responder `404 Not Found` (o `403` consistente) sin filtrar información del recurso ajeno.
* **BR-06 (Contraseñas y tokens):** Las contraseñas se almacenan hasheadas (bcrypt o Argon2). La autenticación se realiza mediante JWT firmado con expiración configurada.
* **BR-07 (Regla de la Cuenta Demo):** Existe un usuario marcado con `is_demo = true`, precargado con datos realistas en ARS (últimos 4–6 meses) y accesible mediante un endpoint público `POST /auth/demo` sin pedir credenciales.
  * Para evitar que un visitante rompa o borre los datos que ve otro visitante en simultáneo, la cuenta demo opera en **modo solo lectura en el backend**: cualquier intento de crear, editar o eliminar recursos (`POST`, `PUT`, `PATCH`, `DELETE` fuera de `/auth/*`) devuelve `403 Forbidden` con un código de error claro (`DEMO_READ_ONLY`), y el frontend muestra un aviso invitando a crear una cuenta gratuita.

---

## 3. Cuentas / Billeteras (`accounts`)
* **BR-08 (Saldo calculado, no editable a mano):** Cada cuenta tiene un `initial_balance` (puede ser `>= 0`). Su saldo actual se calcula dinámicamente como:
  `current_balance = initial_balance + SUM(income de la cuenta) - SUM(expense de la cuenta)`
  *(Esto evita desincronizaciones al editar o borrar transacciones pasadas).*
* **BR-09 (Identidad visual de cuentas):** Cada cuenta almacena un `icon_key` validado contra el catálogo permitido y un `type` (`cash`, `bank`, `wallet`, `card`). Los logos de bancos y billeteras se sirven como activos SVG estáticos desde el frontend; el backend no almacena URLs externas ni archivos binarios de logos.
* **BR-10 (Eliminación segura de cuentas):**
  * Si una cuenta **no tiene** transacciones asociadas, puede eliminarse físicamente.
  * Si una cuenta **tiene** transacciones asociadas, no se permite eliminarla físicamente ni borrar sus movimientos en cascada; se realiza un archivado lógico (`is_active = false`). Las cuentas archivadas siguen visibles en el historial y en los cálculos históricos, pero no aparecen en el selector al crear nuevas transacciones.
* **BR-11 (Nombre único por usuario):** Un usuario no puede tener dos cuentas activas con el mismo nombre (insensible a mayúsculas/minúsculas).

---

## 4. Categorías (`categories`)
* **BR-12 (Tipado estricto):** Cada categoría tiene un `type` obligatorio: `'expense'` o `'income'`.
* **BR-13 (Seed al registrarse):** Al completarse el registro de un nuevo usuario, el sistema crea automáticamente su set de categorías por defecto (8 de gasto y 3 de ingreso) más la cuenta inicial "Efectivo". Cada usuario es dueño de su copia y puede personalizarla sin afectar a otros.
* **BR-14 (Eliminación segura de categorías):**
  * Si una categoría **no tiene** transacciones ni presupuestos asociados, puede eliminarse físicamente.
  * Si ya tiene historial, se archiva (`is_active = false`) para preservar la integridad de los gráficos y reportes pasados, ocultándola de los selectores de nuevos movimientos.
* **BR-15 (Nombre único por tipo y usuario):** Un usuario no puede crear dos categorías activas con el mismo nombre y el mismo `type`.

---

## 5. Transacciones (`transactions`)
* **BR-16 (Coherencia de relaciones):** Al crear o editar una transacción:
  * La `account_id` debe existir, pertenecer al usuario y estar activa (`is_active = true`).
  * La `category_id` debe existir, pertenecer al usuario y estar activa (`is_active = true`).
  * El `type` de la transacción (`income` o `expense`) debe coincidir exactamente con el `type` de la categoría seleccionada. Si no coincide, responder `422 Unprocessable Entity` / `400 Bad Request`.
* **BR-17 (Fecha y ordenamiento):** Toda transacción requiere una fecha (`transaction_date`, tipo `DATE`). Por defecto el listado se ordena por `transaction_date DESC, created_at DESC`.
* **BR-18 (Descripción):** El campo `description` es opcional en base de datos o admite hasta 140 caracteres para mantener limpias las tablas del dashboard.

---

## 6. Presupuestos y Alertas (`budgets`)
* **BR-19 (Solo gastos):** Solo se pueden crear presupuestos para categorías de tipo `'expense'`. Intentar presupuestar una categoría de ingreso debe ser rechazado.
* **BR-20 (Unicidad mensual):** Un usuario puede tener como máximo **un presupuesto** por combinación `(user_id, category_id, year, month)`.
* **BR-21 (Cálculo de consumo y umbrales de alerta):** Para un mes y año dados, `spent_amount` es la suma de todas las transacciones `'expense'` de esa categoría dentro de ese mes calendario (sin importar la cuenta de origen).
  * `percentage = (spent_amount / limit_amount) * 100` (redondeado a 1 decimal).
  * Estado **`ok`**: `percentage < 80` (color verde/índigo).
  * Estado **`warning`**: `80 <= percentage < 100` (color ámbar + alerta preventiva en dashboard).
  * Estado **`exceeded`**: `percentage >= 100` (color rojo/coral + alerta crítica en dashboard).

---

## 7. Cálculos del Dashboard (KPIs y Gráficos)
* **BR-22 (Definición de los 4 KPIs):** Para el mes/año seleccionado:
  * **Balance Total:** suma de `current_balance` de todas las cuentas del usuario (valor acumulado global).
  * **Ingresos del mes:** suma de transacciones `'income'` del mes seleccionado.
  * **Gastos del mes:** suma de transacciones `'expense'` del mes seleccionado.
  * **Ahorro del mes:** `Ingresos del mes - Gastos del mes` (puede ser negativo si gastó más de lo que ingresó).
* **BR-23 (Variación porcentual sin división por cero):** El porcentaje de variación respecto al mes anterior se calcula como `((actual - anterior) / anterior) * 100`.
  * Si `anterior == 0` y `actual == 0` → variación es `0%`.
  * Si `anterior == 0` y `actual > 0` → retornar `null` (el frontend muestra `"Nuevo"` o `"Sin datos previos"` en lugar de un porcentaje infinito o `NaN`).
* **BR-24 (Gráfico de evolución mensual):** Devuelve una serie continua mes a mes (por defecto últimos 6 o 12 meses). Los meses sin movimientos deben devolverse explícitamente con `income: 0, expense: 0` para que el gráfico de líneas no tenga huecos rotos.