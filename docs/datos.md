# Inventario de datos, privacidad y plan de datos sintéticos

Documento de **Fase 1** elaborado a partir de [`PLAN.md`](../PLAN.md) y [`guia/01-decision-y-riesgos.md`](../guia/01-decision-y-riesgos.md).

---

## 1. Inventario completo de datos

| Dato | De dónde sale | ¿Es personal? | ¿De menores o categoría especial? | Para qué se usa | ¿Es necesario? | Cuánto se conserva |
| --- | --- | --- | --- | --- | --- | --- |
| Correo electrónico del docente / coordinadora / admin (`email`) | Alta manual por admin o coordinadora TIC | Sí | No | Identificar al usuario autorizado, validar acceso por código y enviar confirmaciones/recordatorios | Sí | Mientras el usuario pertenezca al centro / esté autorizado |
| Nombre del docente (`nombre`) | Alta manual por admin o coordinadora TIC | Sí | No | Mostrar quién realizó la reserva o recogida en Conserjería y en los paneles de control | Sí | Mientras el usuario pertenezca al centro |
| Rol de acceso (`profesor`, `coordinadora_tic`, `admin`) | Alta/edición por admin o coordinadora TIC | Sí (vinculado al usuario) | No | Controlar permisos en interfaz, Cloud Functions y reglas de Firestore | Sí | Mientras el usuario esté dado de alta |
| Identificador interno (`uid` de Firebase Auth) | Generado automáticamente por Firebase Auth | Sí (seudónimo) | No | Vincular sesión autenticada con reservas, reglas de seguridad y auditoría | Sí | Mientras exista la cuenta |
| Código OTP de acceso (hash + caducidad + intentos) | Generado por Cloud Function al solicitar login | Sí (asociado al correo) | No | Verificar acceso sin contraseña de forma segura (un solo uso) | Sí | Caducidad corta (p. ej. 10 min) y limpieza automática tras uso/expiración |
| Datos de inventario (carro, nombre, modo, portátil, nº serie, nº EDUCA, estado) | Carga inicial (`data/inventario_inicial.csv`) y panel TIC | No (equipos del centro) | No | Calcular disponibilidad por franja, modo de uso y mantenimiento | Sí | Vida útil del equipo |
| Franjas horarias (código, etiqueta, turno, hora inicio/fin, reservable) | Configuración del centro | No | No | Mostrar horarios disponibles y validar plazos (1 h, 15 min, 24 h) | Sí | Mientras siga vigente el horario escolar |
| Datos de reserva (fecha, franja, carro, lista de portátiles, estado, timestamps) | Formulario de reserva del profesorado | Sí (vinculado a `uid`/profesor) | No | Evitar solapes, mostrar «mis reservas», enviar avisos y verificar recogida/devolución | Sí | Curso escolar vigente (para trazabilidad y regla de 4/5 semanas / últimas 10 reservas) |
| Observaciones / incidencias de reserva o devolución | Texto libre del docente al reservar o devolver | Potencialmente sí (si nombra a alguien o incluye incidencias asociadas a un docente) | No (salvo que un usuario introduzca datos de terceros por error; hay que validarlo/avisar) | Comunicar incidencias técnicas o contexto de reserva a Conserjería/TIC | Opcional (máx. longitud acotada) | Curso escolar vigente |
| Contadores/estado de penalización (cancelaciones/no presentados, fecha fin bloqueo) | Calculado automáticamente por Cloud Functions; bloqueo manual por desperfectos decidido por Soraya | Sí (evalúa conducta del docente) | No | Aplicar regla 5 de las últimas 10 y bloqueo de 1 semana o bloqueo administrativo | Sí | Ventana móvil / curso escolar vigente |
| Datos del préstamo: equipo, fechas inicio/fin, estado devolución | Formulario de préstamo de la coordinadora TIC | Parcialmente (si se asocia a un alumno concreto) | **Sí (alumnado menor de edad)** mientras el préstamo está vinculado al alumno | Saber qué equipo está prestado, hasta cuándo y su estado técnico al volver | Sí | Curso escolar (el estado técnico del portátil, de forma permanente sin datos del alumno) |
| Nombre completo del alumno | Introducido por la coordinadora TIC al crear préstamo | **Sí** | **Sí (datos de menor)** | Identificar quién tiene el portátil durante el préstamo y reclamarlo si vence | Solo mientras dura el préstamo | **Se purga al devolver el portátil** *(salvo incidencia abierta con desperfectos que requiera seguimiento por la coordinadora; ver §2)* |
| Curso y grupo del alumno | Introducido por la coordinadora TIC al crear préstamo | Indirectamente sí (combinado con nombre/fecha) | **Sí (datos de menor)** | Localizar el aula del alumno durante el préstamo y estadísticas agregadas por grupo | Sí | Durante el préstamo; tras devolución puede conservarse solo para estadística agregada |
| Teléfono de contacto del alumno / familia | Introducido por la coordinadora TIC al crear préstamo | **Sí** | **Sí (dato de contacto de menor/familia)** | Contactar si vence la fecha de devolución o no se entrega el equipo | Solo mientras el préstamo está activo | **Se purga automáticamente al registrar la devolución** |
| Registros técnicos de auditoría y envío de correos (`logs`) | Generados por Cloud Functions | Seudonimizado (solo `uid` / `idReserva` / `idPrestamo`) | No (prohibido volcar nombres, correos o teléfonos en logs) | Depurar errores de envío SMTP, concurrencia o intentos fallidos | Sí (solo IDs técnicos) | Rotación corta (p. ej. 30–90 días) |

### Datos descartados por minimización
* **Contraseña:** No se pide ni almacena contraseña (autenticación por código de un solo uso).
* **DNI/NIA del alumno o dirección postal:** No se solicitan porque no los pide `PLAN.md` ni son necesarios para localizar el préstamo en el centro.
* **Historial de IP o huella del navegador:** No se almacena en Firestore; basta con `uid` y marca de tiempo de las acciones relevantes.
* **Teléfono y nombre del alumno tras la devolución:** Una vez devuelto el portátil sin incidencias, dejan de ser necesarios y se eliminan.

---

## 2. Base legal y minimización (RGPD)

* **Base legal (HIPÓTESIS a confirmar con Dirección / Delegado de Protección de Datos del centro):**
  * **Profesorado / personal del centro:** Tratamiento necesario para la ejecución de tareas organizativas y gestión de recursos públicos del centro docente (art. 6.1.e RGPD — misión realizada en interés público o ejercicio de poderes públicos asignados al centro educativo, y relación de servicio con la administración educativa).
  * **Alumnado (préstamos):** Gestión del servicio educativo y custodia de equipamiento público cedido temporalmente al alumnado (art. 6.1.e RGPD en el marco de la normativa educativa aplicable, **a confirmar por el centro** si requiere cláusula informativa/consentimiento de las familias en la hoja de préstamo de portátiles del IES Galileo).
* **Criterio de minimización aplicado a menores (decisión de diseño):**
  1. Los campos `alumnoNombre` y `telefonoContacto` se almacenan **únicamente mientras el préstamo está activo**.
  2. Al registrar la devolución del equipo, el sistema **purga automáticamente** el nombre y el teléfono de contacto del documento del préstamo, conservando solo el `curso`, `grupo`, las fechas y el estado de devolución del equipo (`optimas_condiciones`, `pequenos_desperfectos`, `no_apto`).
  3. **Punto a confirmar con Soraya / Jefatura:** qué ocurre si el portátil se devuelve como `no_apto` o con `pequenos_desperfectos` graves y hace falta contactar con la familia después de entregar el equipo (hipótesis recomendada: retención temporal de un máximo de 15 días hasta cierre de incidencia, nunca indefinida).
  4. El acceso a la colección `prestamos` queda restringido estrictamente en las reglas de Firestore a los roles `coordinadora_tic` y `admin` (ningún profesor ni usuario no autenticado puede leerlos).

---

## 3. Anonimizar frente a seudonimizar (aplicado al proyecto)

* **Seudonimizar** consiste en sustituir los datos identificativos directos (como el correo o el nombre) por un identificador o código (`uid`, `PREST-001`), manteniendo en otra colección o tabla la relación que permite volver a identificar a la persona. **Un dato seudonimizado sigue siendo un dato personal** bajo el RGPD.
  * *Ejemplo en nuestra app:* Guardar `profesorUid: "u123"` en la colección `reservas` mientras en `usuarios/u123` figuran su correo y nombre. Si un listado muestra `u123` o `"Profesor 04"`, sigue siendo identificable para quien tenga acceso a `usuarios`. Lo mismo ocurre en los `logs` técnicos si contienen `uid`.
* **Anonimizar** consiste en eliminar o transformar de forma irreversible cualquier vínculo con la persona, de manera que ya no sea posible identificarla ni cruzando otras tablas. Un dato verdaderamente anónimo deja de ser dato personal.
  * *Ejemplo en nuestra app:* Cuando un préstamo se cierra al devolver el portátil y se borran `alumnoNombre` y `telefonoContacto` (conservando únicamente `curso: "2º ESO"`, `portatilId`, fechas y `estadoDevolucion`), o al generar estadísticas anuales agregadas («en 2º ESO se prestaron 12 portátiles del carro A»), ya no es posible reidentificar al menor concreto a partir de la aplicación.

---

## 4. Plan de datos sintéticos

Para garantizar que **ningún dato real de profesorado o alumnado entra en el repositorio, en los emuladores ni en el contexto de la IA**:

1. **Separación estricta:**
   * [`data/inventario_inicial.csv`](../data/inventario_inicial.csv) contiene únicamente equipamiento físico del centro (sin datos personales), por lo que puede usarse directamente para la carga inicial.
   * Toda la información de personas en desarrollo y pruebas procede exclusivamente de `datos-sinteticos/`, usando el dominio reservado `.invalid` (`@ejemplo.invalid`) y teléfonos ficticios del rango `600000001`–`600000099`.
2. **Conjunto sintético disponible:**
   * [`datos-sinteticos/usuarios.csv`](../datos-sinteticos/usuarios.csv): 12 docentes, 1 coordinadora TIC y 1 administrador ficticios.
   * [`datos-sinteticos/alumnos_prestamos.csv`](../datos-sinteticos/alumnos_prestamos.csv): 5 préstamos ficticios que cubren préstamos activos, próximos a vencer (para probar el aviso a 48 h) y devueltos en los 3 estados posibles.
   * [`datos-sinteticos/reservas_prueba.json`](../datos-sinteticos/reservas_prueba.json): 5 reservas ficticias que cubren carro completo, parciales compatibles, cancelación tardía y no presentado.
3. **Regla en el flujo de trabajo con IA:**
   * Nunca pegar hojas de cálculo reales, listas del claustro ni capturas con nombres o teléfonos en prompts, diarios ni issues.
   * Cuando la mejor versión pase a producción, la carga de usuarios reales y el alta de la cuenta `reservasportatiles@iesgalileo.es` la realizará exclusivamente el profesorado responsable fuera de este repositorio.
