# Fase 1 · Decisión y riesgos

Análisis previo de alcance de la IA, tratamiento de datos y riesgos para la aplicación de **reserva y préstamo de portátiles del IES Galileo**, basado en [`PLAN.md`](../PLAN.md), [`docs/encargo/transcripcion.md`](encargo/transcripcion.md) y [`guia/01-decision-y-riesgos.md`](../guia/01-decision-y-riesgos.md).

---

## 1. Datos, base legal y minimización (resumen)

El inventario completo de datos, el análisis RGPD (incluyendo los datos de menores en préstamos), la distinción entre anonimización y seudonimización y el plan de datos sintéticos se detallan en [`docs/datos.md`](datos.md).

Resumen de decisiones clave:
* **Datos personales identificados:** correo, nombre, rol y `uid` del profesorado; historial de reservas/cancelaciones/penalizaciones; y en préstamos al alumnado (**menores de edad**), nombre, curso, grupo y teléfono de contacto.
* **Base legal (hipótesis a confirmar con Dirección / DPD del centro):** interés público en la prestación del servicio educativo y gestión de recursos del centro (art. 6.1.e RGPD), confirmando con el centro la cláusula informativa/autorización en préstamos a familias.
* **Minimización aplicada:** no se almacenan contraseñas ni DNI/NIA; el **nombre y el teléfono de contacto del alumno se purgan automáticamente al registrar la devolución**, conservando únicamente `curso`, `grupo`, fechas y estado técnico del equipo (salvo retención temporal acotada a confirmar con Soraya si existen desperfectos graves).

---

## 2. Matriz de decisión: ¿qué hace la IA y qué no?

La aplicación en producción **no utiliza IA**: todas las reglas de negocio requieren resultados exactos, reproducibles y auditables. La IA participa únicamente como herramienta de desarrollo asistido.

| Tarea del proyecto | ¿Código determinista o IA? | Riesgo si se usara IA | ¿Datos reales implicados? | Decisión y por qué |
| --- | --- | --- | --- | --- |
| Comprobar disponibilidad de carros/portátiles y evitar solapes | Código determinista (transacción Firestore) | Alucinación o condición de carrera provocando dobles reservas | No (inventario de equipos y IDs de reserva) | **Código determinista:** una transacción atómica garantiza integridad matemática frente a concurrencia. |
| Aplicar regla de 4.ª semana (aviso) y 5.ª semana (bloqueo) | Código determinista (función pura) | Inconsistencia entre usuarios o fallos de calendario | Sí (`uid`/docente y su histórico) | **Código determinista:** la misma secuencia de reservas debe producir siempre el mismo resultado y poder probarse con tests unitarios. |
| Decidir penalización automática (5 de las últimas 10) | Código determinista (conteo sobre ventana móvil) | Penalización arbitraria o sesgada sin criterio fijo | Sí (historial del docente) | **Código determinista:** el conteo exacto es objetivo y verificable; la excepción/levantamiento manual queda en manos humanas (Soraya). |
| Decidir bloqueo por devolución en mal estado | Decisión humana + registro en código | Injusticia automatizada sin contexto real del aula | Sí (docente responsable y estado del equipo) | **Humano (`coordinadora_tic`):** `PLAN.md` §6 establece que Soraya decide caso por caso; la app solo registra la incidencia y permite aplicar el bloqueo manual. |
| Generar y verificar códigos OTP de acceso y expiración | Código determinista (criptografía estándar) | Códigos predecibles, validación insegura o fuga de emails | Sí (correo del docente) | **Código determinista:** la seguridad de acceso debe basarse en generadores criptográficos (`crypto`), hash y caducidad exacta. |
| Liberación automática a los 15 min (check-in QR) | Código determinista (tarea programada) | Liberar reservas válidas o no liberar a tiempo | Sí (`reservaId`, `uid`) | **Código determinista:** comparación exacta de marca de tiempo con zona horaria `Europe/Madrid`. |
| Redactar el correo de confirmación y recordatorio 24 h | Código determinista (plantilla fija) | Cambiar normas de uso, romper enlaces o introducir HTML inseguro | Sí (correo y datos de reserva) | **Código determinista (plantilla):** el texto ya viene fijado en [`docs/correo_reserva.md`](correo_reserva.md); solo se interpolan datos validados y escapados. |
| Recordatorio de préstamo cercano a fin (48 h antes) | Código determinista (consulta + plantilla) | Enviar datos de menores a un modelo externo o equivocar fecha | **Sí (datos de menor en préstamo)** | **Código determinista:** prohibido enviar datos de alumnado a APIs de IA; una plantilla interna genera el aviso para Soraya. |
| Sugerir qué carro reservar según nº de portátiles | Código determinista (ordenación/filtro simple) | Recomendación innecesariamente compleja o errónea si un equipo está en mantenimiento | No (solo capacidad y estado) | **Código determinista:** un filtro ordenado por capacidad libre resuelve la necesidad en milisegundos y sin coste. |
| Validar estado al devolver (óptimas / desperfectos / no apto) | Código determinista (enum estricto + transición de estado) | Interpretar mal texto libre y no pasar un equipo roto a mantenimiento | Sí (docente/alumno asociado) | **Código determinista:** selector cerrado con transición automática a `mantenimiento` si es `no_apto`. |

### ¿Qué le puedo dar a la IA mientras desarrollamos?
Lista cerrada de elementos permitidos en prompts y contexto del agente:
1. **Documentación funcional del proyecto:** `PLAN.md`, `guia/`, `docs/correo_reserva.md`, especificaciones y decisiones de diseño.
2. **Inventario físico de equipos:** `data/inventario_inicial.csv` (carros y portátiles sin personas).
3. **Datos sintéticos:** exclusivamente los ficheros de `datos-sinteticos/` (`@ejemplo.invalid`, alumnos ficticios y reservas de prueba).
4. **Código fuente, reglas de Firestore, tests y logs técnicos sin secretos ni datos personales** (sin `.env`, sin credenciales SMTP, sin listados reales del claustro ni teléfonos reales).

---

## 3. Lectura crítica del encargo (`transcripcion.md` vs `PLAN.md`)

Al contrastar la petición original sin corregir ([`docs/encargo/transcripcion.md`](encargo/transcripcion.md)) con el acuerdo vigente ([`PLAN.md`](../PLAN.md)), se detectan estas tres incoherencias o ambigüedades relevantes:

1. **Cantidad de portátiles por carro y datos incompletos del inventario:**
   * *Qué ocurre:* La transcripción afirma primero que hay «tres carros» con «10 portátiles» cada uno y líneas después habla de «carro completo con sus 20 portátiles». En cambio, `PLAN.md` §3 y `data/inventario_inicial.csv` reflejan **55 portátiles repartidos de forma desigual** (Carro A «Biblioteca»: 17, Carro B: 15, Carro C «Música»: 23), con varios números de serie y EDUCA incompletos.
   * *Propuesta de resolución:* Tomar `PLAN.md` y el CSV como fuente de verdad, modelar carros y portátiles como **base de datos viva** sin asumir nunca 10 ni 20 en el código («carro completo» = todos los portátiles activos del carro en ese momento) y permitir completar los campos faltantes desde el panel TIC sin bloquear el funcionamiento inicial.

2. **Qué carros permiten préstamo al alumnado:**
   * *Qué ocurre:* La transcripción dice que «únicamente» los portátiles del carro A pueden prestarse, mientras que `PLAN.md` §3 introduce un **modo configurable por carro** (`reserva`, `préstamo` o `ambos`) y confirma que el carro A admite préstamo y reserva.
   * *Propuesta de resolución:* Implementar en el modelo de inventario el atributo `modo` por carro (`reserva` | `prestamo` | `ambos`), inicializando el carro A en `ambos` y los carros B y C en `reserva`. Así se cumple la situación actual y si el centro añade un 4.º carro exclusivo para préstamos no hay que tocar código.

3. **Regla de la 5.ª semana, doble control presencial (firma + QR) y plazos abiertos en préstamos:**
   * *Qué ocurre:* (a) La transcripción solo mencionaba un aviso a la 4.ª semana seguida, pero `PLAN.md` §5 añade un **bloqueo automático en la 5.ª semana**, lo cual puede chocar con asignaturas o desdobles semanales legítimos si no hay demanda de otros compañeros. (b) `PLAN.md` §6 exige firma presencial en hoja de papel en Conserjería *y* escaneo de QR de recogida/devolución en 15 min, lo que duplica gestiones si un docente no lleva el móvil encima o falla la cobertura en Conserjería. (c) `PLAN.md` §7 deja sin concretar la antelación del aviso de fin de préstamo.
   * *Propuesta de resolución:* Cumplir `PLAN.md` implementando el aviso en la 4.ª semana y el bloqueo en la 5.ª (aislando el parámetro en configuración para poder ajustarlo fácilmente tras el periodo de prueba que menciona el propio plan), añadir botón de confirmación manual de recogida/devolución para `coordinadora_tic` / `admin` como respaldo al QR en caso de incidencia técnica, y fijar **48 horas de antelación** para el aviso previo a la fecha fin de un préstamo.

---

## 4. Mapa de la IA en el proyecto

En este proyecto la **Inteligencia Artificial** aparece únicamente en la fase de construcción a través de un agente de desarrollo impulsado por un **modelo de lenguaje generativo (LLM)** —una rama del **procesamiento del lenguaje natural (PLN)** basada en **aprendizaje profundo** y redes neuronales dentro del **aprendizaje automático**— que asiste en el análisis, la redacción de especificaciones, la generación de código, pruebas y revisión técnica. Por el contrario, se ha decidido **no incorporar ninguna rama de IA (ni LLMs, ni clasificadores ni sistemas de recomendación)** dentro de la aplicación en ejecución: las reglas de disponibilidad, plazos, penalizaciones y acceso requieren determinismo absoluto, trazabilidad exacta y cero exposición de datos personales o de menores a servicios externos.

---

## 5. Riesgos y oportunidades

### Cinco riesgos concretos

| # | Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | :---: | :---: | --- |
| 1 | **Fuga o acceso indebido a datos de menores en préstamos** (teléfonos/nombres visibles a docentes o volcados en logs) | Media | Muy alto | Reglas estrictas de Firestore (solo `coordinadora_tic` y `admin` leen `prestamos`), purga automática de nombre/teléfono al devolver el equipo, prohibición de loguear datos personales y trabajo exclusivo con `datos-sinteticos/` en desarrollo. |
| 2 | **Doble reserva por concurrencia** (dos profesores reservan el mismo carro o portátil a la vez) | Media | Alto | Validar disponibilidad y crear la reserva dentro de una **transacción atómica de Firestore** (o bloqueos por documento de franja/equipo), comprobada con una prueba automática de dos peticiones simultáneas. |
| 3 | **Penalización o liberación injusta por fallos técnicos o zona horaria** (check-in de 15 min o regla de 1 h mal calculados por cambio de hora/UTC) | Media | Alto | Usar siempre zona horaria explícita `Europe/Madrid` en cálculos y Cloud Functions programadas, pruebas unitarias en bordes (59/61 min, cambio de mes) y capacidad de la coordinadora TIC para desbloquear o corregir un estado excepcionalmente. |
| 4 | **Fallo silencioso en el envío de correos (OTP, confirmación o recordatorio 24 h)** | Media | Alto | Separar la persistencia de la reserva del envío SMTP (la reserva se guarda aunque falle el correo, mostrando aviso claro y estado de reintento), y probar con servidor SMTP local en emulación antes de producción. |
| 5 | **Abuso de login OTP o enumeración de cuentas autorizadas** | Baja-Media | Alto | Respuesta idéntica para correos autorizados y no autorizados, códigos con caducidad corta (p. ej. 10 min), límite máximo de intentos fallidos y almacenamiento del código mediante hash en colección inaccesible desde cliente. |

### Oportunidad real de la automatización
* **Visibilidad en tiempo real y descarga de trabajo en Conserjería y Coordinación TIC:** Automatizar el cálculo de disponibilidad por franja, la liberación a los 15 minutos y los avisos de recogida/devolución elimina las hojas de papel desactualizadas y los solapes manuales, garantizando trazabilidad exacta de quién tiene cada portátil en cada momento sin añadir carga administrativa al centro.
