# Especificación del sistema — Reserva y préstamo de portátiles (IES Galileo)

Documento rector de **Fase 2** (SDD) basado en [`PLAN.md`](../PLAN.md), [`docs/correo_reserva.md`](correo_reserva.md) y las decisiones de [`docs/datos.md`](datos.md) y [`docs/decisiones.md`](decisiones.md).

---

## 1. Roles de usuario

| Rol | Identificador | Permisos principales |
| --- | --- | --- |
| **Profesorado** | `profesor` | Login por código OTP, consultar disponibilidad, crear/cancelar sus reservas, ver «mis reservas», hacer check-in/devolución QR de sus reservas. **No ve préstamos ni datos de alumnos.** |
| **Coordinadora TIC** | `coordinadora_tic` | Todo lo del profesorado + gestionar inventario (carros, portátiles, mantenimiento), gestionar usuarios autorizados (`profesor`), ver todas las reservas, gestionar bloqueos manuales por incidencias, registrar y cerrar préstamos a alumnado. |
| **Administrador** | `admin` | Todo lo de `coordinadora_tic` + alta/edición de roles (`coordinadora_tic`, `admin`), carga inicial del inventario y configuración global de franjas/parámetros. |

---

## 2. Requisitos funcionales y criterios de aceptación

### Pieza 1 · Inventario y administración (Mínimo)
* **RF-1.1 Gestión viva de carros:** `coordinadora_tic` y `admin` pueden crear, editar y activar/desactivar carros sin tocar código. Cada carro tiene `nombre`, `codigo` (A, B, C…), `modo` (`reserva` | `prestamo` | `ambos`) y `activo`.
  * *CA-1.1:* Dado un 4.º carro creado desde el panel con `modo: "reserva"` y 5 portátiles, al instante aparece en la pantalla de reservas sin reiniciar ni modificar código.
* **RF-1.2 Gestión viva de portátiles:** Crear, editar (`nombre`, `numeroSerie`, `numeroEduca`, `carroId`, `estado`) y cambiar estado (`disponible`, `prestado`, `mantenimiento`). Un equipo en `mantenimiento` o `prestado` no es reservable ni prestable.
  * *CA-1.2:* Dado un portátil pasado a `mantenimiento` por la coordinadora, desaparece como seleccionable en reservas parciales; si un profesor intenta reservar el carro completo, solo se reservan/cuentan los operativos (si no queda ninguno operativo, no se permite reservar el carro).
* **RF-1.3 Carga inicial CSV con avisos:** Script/acción de carga desde [`data/inventario_inicial.csv`](../data/inventario_inicial.csv) que crea los 3 carros (A «Biblioteca» en modo `ambos`, B y C «Música» en modo `reserva`) y sus 55 portátiles, avisando de los registros con `numeroSerie` o `numeroEduca` incompletos sin bloquear la carga.
  * *CA-1.3:* Al importar `inventario_inicial.csv` en el emulador limpio, se crean exactamente 3 carros y 55 portátiles y se listan los avisos de campos incompletos en A (9 sin EDUCA), B9 (EDUCA incompleto) y C (9 sin serie completa).
* **RF-1.4 Gestión de usuarios autorizados:** `coordinadora_tic` y `admin` dan de alta/baja correos permitidos y asignan rol (`admin` asigna cualquier rol; `coordinadora_tic` da de alta/edita docentes).

### Pieza 2 · Acceso por código y roles (Mínimo)
* **RF-2.1 Solicitud de código OTP:** El usuario introduce su correo. Si está en la lista de usuarios activos, se genera un código numérico de 6 dígitos de un solo uso, con **caducidad de 10 minutos**, almacenado como hash SHA-256 + sal en `auth_otps`, y se envía al servidor SMTP.
  * *CA-2.1:* La respuesta HTTP/interfaz ante un correo autorizado y uno no autorizado es **idéntica** («Si tu correo está autorizado, recibirás un código en unos instantes»), sin revelar si la cuenta existe.
* **RF-2.2 Verificación y sesión Firebase Auth:** El usuario introduce el correo y el código. Si coincide y no ha caducado ni superado **5 intentos fallidos**, la Cloud Function marca el OTP como usado, emite un *Custom Token* de Firebase Auth con el *claim* `role` y crea la sesión en el cliente.
  * *CA-2.2:* Un código usado, caducado (> 10 min), perteneciente a otro correo o tras 5 fallos es rechazado con error claro y nunca inicia sesión.
* **RF-2.3 Aislamiento por rol:** Tanto en la UI como en `firestore.rules`, un `profesor` no puede acceder a pantallas ni leer documentos de `prestamos`, `auth_otps` ni editar `carros`/`portatiles`/`usuarios`.

### Pieza 3 · Reservas y disponibilidad (Mínimo)
* **RF-3.1 Franjas horarias como dato:** Se cargan desde la colección `franjas`:
  * Mañana: `M1` (8:15–9:05), `M2` (9:10–10:00), `M3` (10:05–10:55), `MR` Recreo (10:55–11:20), `M4` (11:20–12:10), `M5` (12:15–13:05), `M6` (13:10–14:00), `M7` (14:10–15:00).
  * Comida (15:00–15:45): no reservable (`reservable: false`).
  * Tarde: `T1` (15:45–16:35), `T2` (16:35–17:25), `T3` (17:25–18:15), `TR` Recreo (18:15–18:35), `T4` (18:35–19:25), `T5` (19:25–20:15), `T6` (20:15–21:05).
* **RF-3.2 Horizonte temporal:** Solo se permite reservar desde el instante actual (no en franjas ya iniciadas/pasadas) hasta **1 mes vista** (fecha ≤ mismo día del mes siguiente; si el mes siguiente tiene menos días, último día de ese mes) en zona horaria `Europe/Madrid`.
  * *CA-3.2:* Una reserva para ayer o para dentro de 35 días se rechaza con mensaje claro; una reserva exactamente a 1 mes vista se acepta.
* **RF-3.3 Carro completo vs parcial y no solape atómico:**
  * **Carro completo:** bloquea todo el carro en `(fecha, franja)` salvo si ya existe cualquier reserva parcial o completa en ese carro/franja.
  * **Reserva parcial:** selecciona 1..N portátiles concretos en estado `disponible` (no `prestado` ni `mantenimiento`); el carro sigue disponible para otros docentes con los portátiles restantes.
  * **Concurrencia:** toda reserva se valida y persiste en una transacción sobre `bloqueos_franja/{fecha}_{franja}_{carroId}`.
  * *CA-3.3:* Si dos peticiones simultáneas intentan reservar el mismo portátil o el carro completo, exactamente una tiene éxito y la otra recibe error de conflicto (`409` / `already-exists`), sin duplicar ni corromper el bloqueo.
* **RF-3.4 Pantallas del profesorado:** Vista de disponibilidad por fecha/franja, formulario de reserva (con `observaciones` opcional saneado y límite 300 caracteres) y vista «Mis reservas».

### Pieza 4 · Préstamos al alumnado (Mínimo)
* **RF-4.1 Registro de préstamo:** Solo `coordinadora_tic` y `admin` pueden prestar portátiles de carros con `modo` `prestamo` o `ambos` (por defecto Carro A). Se elige portátil en estado `disponible`, `fechaInicio`, `fechaFin` y datos del alumno (`alumnoNombre`, `curso`, `grupo`, `telefonoContacto`). En transacción, el portátil pasa a `prestado` y el préstamo queda `activo`.
  * *CA-4.1:* Un portátil prestado desaparece inmediatamente de la lista de disponibles para reservas y nuevos préstamos. Un `profesor` que intente leer o crear un documento en `prestamos` recibe `PERMISSION_DENIED`.
* **RF-4.2 Devolución y minimización RGPD:** Al registrar la devolución se marca `estadoDevolucion`: `optimas_condiciones`, `pequenos_desperfectos` o `no_apto`.
  * Si es `no_apto`, el portátil pasa automáticamente a `mantenimiento`; en los otros dos casos vuelve a `disponible`.
  * **Purga automática (decisión Fase 1):** al devolver, se borran `alumnoNombre` y `telefonoContacto` del préstamo (conservando `curso`, `grupo`, fechas y `estadoDevolucion`). *(Si `estadoDevolucion === 'no_apto'`, queda pendiente de confirmar con Soraya si retener contacto 15 días).*
  * *CA-4.2:* Tras devolver como `no_apto`, el portátil figura en `mantenimiento`, no se puede reservar, y `alumnoNombre`/`telefonoContacto` son `null`/eliminados en Firestore.

### Pieza 5 · Reglas de uso, check-in y correos

#### Mínimo (obligatorio para aprobar)
* **RF-5.1 Aviso por uso reiterado (4.ª semana):** Función pura que comprueba si el docente tiene reservas activas/pasadas no canceladas el **mismo día de la semana y misma franja** en las **3 semanas inmediatamente anteriores** (la nueva sería la **4.ª semana seguida**). Si se cumple, devuelve un aviso explícito en la confirmación/pantalla sin impedir todavía la reserva.
  * *CA-5.1:* Con 2 semanas previas seguidas no avisa; con 3 previas seguidas (4.ª reserva) muestra aviso; si hubo una semana intermedia sin reserva, el contador se reinicia.
* **RF-5.2 Cancelación hasta 1 hora antes:** El docente puede cancelar su reserva si faltan `>= 60 minutos` para el inicio de la franja en `Europe/Madrid`. Con `< 60 minutos` no se permite cancelar desde el flujo normal (y si la coordinadora cancela o marca ausencia, cuenta en el historial).
  * *CA-5.2:* A 61 min del inicio permite cancelar; a 59 min rechaza la cancelación con motivo claro.
* **RF-5.3 Correo de confirmación al reservar:** Al confirmarse una reserva, se envía correo al profesor usando el texto base de [`docs/correo_reserva.md`](correo_reserva.md) (con `observaciones` y datos dinámicos escapados en HTML) al servidor SMTP local/producción. Si el correo falla, **la reserva se conserva** y se marca `correoConfirmacionEstado: "error"` para reintento, avisando al usuario.

#### Ampliación (progresiva tras asegurar el mínimo)
* **RF-5.4 Bloqueo en la 5.ª semana seguida:** Si la nueva reserva supone la **5.ª semana consecutiva** en el mismo día y franja, la creación de reserva se rechaza (`FAILED_PRECONDITION`).
* **RF-5.5 Penalización 5 de las últimas 10:** Si en las últimas 10 reservas finalizadas/canceladas del docente constan `>= 5` cancelaciones o `no_presentado`, queda bloqueado **7 días naturales** sin poder reservar.
* **RF-5.6 Check-in y devolución QR (15 min):** URL/QR único por reserva para que el profesor pulse «Recoger» (válido desde 10 min antes hasta **15 min después** del inicio de la franja) y «Devolver» indicando `todo_correcto` o `incidencia` (con enlace al formulario TIC de incidencias). Función programada cada 5 min: pasada la tolerancia de 15 min sin recogida, libera `bloqueos_franja` y pasa la reserva a `no_presentado`. *(Respaldo operativo: `coordinadora_tic` / `admin` pueden registrar recogida/devolución manual en caso de fallo de móvil).*
* **RF-5.7 Recordatorio programado 24 h antes y aviso préstamos 48 h:** Tareas programadas idempotentes (marcan `recordatorio24hEnviado: true` / `aviso48hEnviado: true` para nunca enviar correos duplicados).

---

## 3. Requisitos no funcionales

1. **Privacidad y RGPD:** Cero datos personales reales en el repositorio; purga de datos de menores al devolver préstamos; **ningún dato personal ni secreto en logs**.
2. **Seguridad y saneamiento:** Todo texto introducido por el usuario (`observaciones`, nombres de equipos, incidencias) se renderiza con `textContent` en el navegador y se escapa en HTML (`& < > " '`) antes de insertarse en plantillas de correo, eliminando caracteres de control.
3. **Trazabilidad:** Cada reserva, cambio de estado de portátil, préstamo y bloqueo manual guarda `creadoPorUid`, `actualizadoPorUid` y marca de tiempo servidor (`Timestamp`).
4. **Concurrencia y tolerancia a fallos:** Cero dobles reservas bajo peticiones simultáneas; si falla el SMTP, nunca se pierde una reserva ni se corrompen los contadores.
5. **Zona horaria:** Todos los cálculos de fechas, franjas y recordatorios usan `Europe/Madrid`.

---

## 4. Modelo de datos en Firestore

* `usuarios/{uid}`: `{ email, nombre, rol, activo, bloqueadoHasta, motivoBloqueo, creadoEn }`
* `auth_otps/{emailHash}`: `{ email, codeHash, expiresAt, attempts, used, createdAt }` *(solo accesible desde Cloud Functions; bloqueado en `firestore.rules`)*
* `carros/{carroId}`: `{ codigo, nombre, modo, activo, orden }`
* `portatiles/{portatilId}`: `{ carroId, nombre, numeroSerie, numeroEduca, estado, notas, actualizadoEn }`
* `franjas/{franjaId}`: `{ codigo, turno, etiqueta, horaInicio, horaFin, reservable, orden }`
* `reservas/{reservaId}`: `{ profesorUid, profesorEmail, profesorNombre, carroId, carroCodigo, tipo, portatilIds, fecha, franjaId, inicioIso, diaSemana, estado, avisoReiterado, observaciones, qrToken, recogidaEn, devueltaEn, incidenciaDevolucion, correoConfirmacionEstado, recordatorio24hEnviado, creadoEn, actualizadoEn }`
* `bloqueos_franja/{fecha}_{franjaId}_{carroId}`: `{ fecha, franjaId, carroId, carroCompletoReservaId, portatilesOcupados }`
* `prestamos/{prestamoId}`: `{ portatilId, portatilNombre, carroId, alumnoNombre, curso, grupo, telefonoContacto, fechaInicio, fechaFin, estado, estadoDevolucion, notas, aviso48hEnviado, creadoPorUid, creadoEn, devueltoEn }` *(solo lectura/escritura `coordinadora_tic` y `admin`)*
* `auditoria/{eventoId}`: `{ tipo, entidad, entidadId, actorUid, detalleTecnico, creadoEn }` *(sin emails, nombres ni teléfonos)*

---

## 5. Estados y transiciones

### Portátil
* `disponible` ↔ `mantenimiento` (panel TIC o devolución préstamo/reserva con avería)
* `disponible` → `prestado` (al crear préstamo) → `disponible` (devolución `optimas_condiciones` / `pequenos_desperfectos`) o `mantenimiento` (`no_apto`)

### Reserva
* `confirmada` → `recogida` → `devuelta` (flujo normal con QR o respaldo manual)
* `confirmada` → `cancelada` (con ≥ 60 min de antelación; libera bloqueo inmediatamente)
* `confirmada` → `no_presentado` (sin check-in a los 15 min; libera bloqueo y suma a penalización)

---

## 6. Bocetos de pantallas principales

```text
[1. LOGIN POR CÓDIGO]
+---------------------------------------------------+
| IES Galileo · Reserva de Portátiles               |
| Correo Educacyl: [ profesor01@ejemplo.invalid ]   |
| [ Enviar código ]                                 |
| Código (6 dígitos): [ ______ ]  [ Entrar ]        |
+---------------------------------------------------+

[2. RESERVAR Y DISPONIBILIDAD]
+-------------------------------------------------------------------+
| Fecha: [2026-12-01] (máx +1 mes)   Franja: [M2 · 9:10-10:00 v]    |
+-------------------------------------------------------------------+
| Carro A «Biblioteca» (14/17 libres)   [ Reservar carro completo ] |
|   [x] BIBLIO 1  [x] BIBLIO 2  [ ] BIBLIO 3 (Prestado) ...         |
| Carro B (0/15 libres — Ocupado carro completo)                    |
| Observaciones (opc.): [___________________________________]       |
| [ Confirmar reserva ]                                             |
+-------------------------------------------------------------------+

[3. MIS RESERVAS]  |  [4. INVENTARIO (TIC)]  |  [5. PRÉSTAMOS (TIC)]
- Lista cronológica  - Alta/edición carros     - Nuevo préstamo (Carro A)
- Botón Cancelar     - Alta/edición equipos    - Datos alumno + fechas
  (si > 1 h antes)   - Estado: disp/mant       - Botón Devolver + estado
- Enlace QR recogida - Avisos sin serie/EDUCA    (purga nombre/teléfono)
```
