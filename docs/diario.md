# Diario de prompts y decisiones

> Diario del proyecto siguiendo la plantilla [`plantillas/diario.md`](../plantillas/diario.md).
> **Nunca se incluyen datos personales reales ni claves.**

---

## Entradas

### 2026-11-26 · Fase 0 · Lectura del encargo, agente elegido y puesta en marcha de emuladores

- **Objetivo:** Entender el encargo completo, reorganizar el repositorio en la raíz, elegir tecnología compatible con Firebase y arrancar los emuladores de Firebase leyendo/escribiendo en Firestore.
- **Herramienta:** Antigravity CLI (modelo Gemini 4 Hydrogen (High)), con permisos para leer/escribir archivos del workspace y ejecutar comandos locales en PowerShell (sin ejecutar despliegues reales a Firebase ni push automáticos sin revisión).
- **Contexto que le diste:** Toda la documentación de la carpeta del proyecto (`README.md`, `PLAN.md`, `docs/encargo/transcripcion.md`, `docs/correo_reserva.md`, `data/inventario_inicial.csv`, `datos-sinteticos/`, `guia/` completa, `guia/rubrica.md`, `plantillas/diario.md` y la presentación PDF). Se dejaron fuera datos reales (no existen en el repo).
- **Prompt:**
  > Antes de empezar a programar, quiero que leas toda la documentación que te he dejado en la carpeta para que tengas el contexto y la función de la app, más adelante veremos donde queremos ejecutarla, en que lenguaje y demás cosas
  > *(Seguido de la decisión sobre tecnología:)* Quiero que sea un entorno web con php para gestionar posibles bases de datos, para ejecutarlo utilizaremos Firebase... / Entonces sigue las pautas que te ha dado la documentación, olvídate del php / Ok, comencemos con la fase 0
- **Qué devolvió:** El agente resumió las 5 piezas funcionales, las reglas de uso, las restricciones de privacidad y la rúbrica. Al proponer PHP, advirtió que Firebase Hosting solo sirve estáticos/proxies y Cloud Functions solo admite Node.js (JS/TS) o Python, por lo que PHP rompería el despliegue estándar de Firebase. Al decidir seguir la guía, preparó la estructura en la raíz del repo, `.gitignore`, `firebase.json`, `.firebaserc`, `firestore.rules` y la prueba mínima de Firestore (`scripts/smoke-firestore.mjs`).
- **Qué revisaste y qué encontraste:** Incidencias del entorno educativo en Windows:
  1. `npm.ps1` está bloqueado por la política de ejecución de PowerShell (`No está firmado digitalmente`) → se resuelve invocando `npm.cmd`.
  2. `firebase-tools` (`15.37.0`) no está instalado globalmente y Docker no está disponible en el equipo del aula (Docker no es bloqueante para Fase 0; queda pendiente de probar el `Dockerfile` en Fase 4 en un equipo con Docker).
  3. El `PATH` del sistema apunta a Java 8 (`1.8.0_481`) y el equipo solo tiene JDK 11 instalado en `C:\Program Files\Microsoft\jdk-11.0.22.7-hotspot`, pero `firebase-tools@15.37.0` exige Java >= 21 (`Error: firebase-tools no longer supports Java version before 21`).
  4. Al ejecutar `firebase.cmd` con `shell: true` dentro de una ruta con espacios (`OneDrive - Educacyl`), Windows falló al interpretar el comando → se resolvió invocando directamente `node_modules/firebase-tools/lib/bin/firebase.js` con `process.execPath` (`node`) sin `shell: true`.
- **Qué hiciste:** Se mantuvo `firebase-tools@15.37.0` (instalado localmente en `devDependencies` para evitar permisos de administrador y facilitar la portabilidad futura) y se instaló Eclipse Temurin JRE 21 portable en `E:\SOFTWARE\java21` (sin tocar `C:\Program Files`, igual que Node.js `v26.8.2` instalado de forma portable en `E:\DWEC\SOFTWARE`). Se creó `scripts/with-java21.mjs` para usar Java 21 automáticamente si el `PATH` tiene una versión inferior, sin romper entornos donde Java 21 ya venga en el sistema (como Docker). Tras ajustar la invocación directa de `firebase.js`, `npm.cmd run smoke` arrancó `auth`, `firestore` y `hosting`, escribió y leyó en Firestore Emulator y terminó con código 0.
- **Decisión y por qué:**
  - **Descartar PHP y seguir stack nativo de Firebase:** PHP no se ejecuta en Firebase Hosting ni en Cloud Functions estándar; usar HTML/JS + Cloud Functions + Firestore cumple al 100 % el encargo y permite llevar la app a producción sin migrar.
  - **Mantener `firebase-tools@15.37.0` + Java 21 portable** en lugar de bajar a `firebase-tools@13` con Java 11, para no atar el proyecto a una versión antigua del CLI de cara a exportar y contenerizar la app en Fase 4.
- **Commit(s) relacionados:** `3b419bd` (cierre de Fase 0 en rama `main`, remoto `origin` en `https://github.com/ArthurSarmi/reservaPortatilesGalileo.git`).

### 2026-11-26 · Fase 1 · Inventario de datos, minimización de menores y datos sintéticos

- **Objetivo:** Definir el inventario completo de datos del sistema, identificar los datos personales y de menores, aplicar minimización RGPD y ampliar los datos sintéticos de prueba.
- **Herramienta:** Antigravity CLI (modelo Gemini 4 Hydrogen (High)).
- **Contexto que le diste:** `PLAN.md`, `guia/01-decision-y-riesgos.md`, `data/inventario_inicial.csv` y `datos-sinteticos/usuarios.csv`. Se excluyeron expresamente datos reales del centro.
- **Prompt:**
  > Okey, presentame las decisiones para valorar *(tras proponer los criterios de minimización de préstamos de menores y plazos abiertos en `PLAN.md`)*
- **Qué devolvió:** El agente propuso tres decisiones concretas a valorar: (1) purgar nombre y teléfono de los alumnos al devolver el portátil vs conservar todo el curso, (2) antelación del aviso de fin de préstamo (24 h, 48 h o 72 h), y (3) generar el borrador completo de Fase 1 para revisarlo juntos.
- **Qué revisaste y qué encontraste:** Al revisar la tabla de inventario en `docs/datos.md` comprobamos la diferencia entre datos seudonimizados (`uid` de Firebase o IDs internos en logs, que siguen siendo dato personal) y datos verdaderamente anonimizados (purga irreversible de nombre y teléfono al devolver el equipo, conservando solo curso, grupo e incidencia técnica). También se detectó el caso límite de qué hacer si el equipo vuelve en mal estado (`no_apto` o `pequenos_desperfectos`).
- **Qué hiciste:** Se aprobó la minimización estricta en devoluciones sin incidencias y se añadió el punto pendiente a confirmar con Soraya para retención temporal acotada (15 días) solo si hay desperfectos graves. Se crearon `docs/datos.md`, `datos-sinteticos/alumnos_prestamos.csv` y `datos-sinteticos/reservas_prueba.json`.
- **Decisión y por qué:** Guardar nombre y teléfono del menor únicamente mientras el préstamo está activo (y purgarlos al devolver) reduce drásticamente el riesgo de fuga de datos de menores frente a conservarlos todo el curso. Para el aviso de devolución se fijaron **48 horas** de antelación (frente a 24 h, que da poco margen al alumno para traer el equipo si se le olvida en casa).
- **Commit(s) relacionados:** `4b4e200` (cierre de Fase 1 en rama `main`).

### 2026-11-26 · Fase 1 · Matriz de IA, lectura crítica del encargo y análisis de riesgos

- **Objetivo:** Delimitar qué tareas resuelve código determinista frente a IA, detectar incoherencias entre la transcripción original y `PLAN.md`, y priorizar riesgos reales del proyecto.
- **Herramienta:** Antigravity CLI (modelo Gemini 4 Hydrogen (High)).
- **Contexto que le diste:** `docs/encargo/transcripcion.md`, `PLAN.md`, `docs/correo_reserva.md` y `docs/datos.md`.
- **Prompt:**
  > *(Generación y revisión del análisis de Fase 1 a partir de la decisión aprobada:)* Sí, redactar borrador completo de docs/datos.md, datos-sinteticos/ y docs/fase1-decision-riesgos.md para revisarlo juntos
- **Qué devolvió:** Un documento estructurado (`docs/fase1-decision-riesgos.md`) con la matriz de 10 tareas (todas deterministas o decisión humana, ninguna con IA en ejecución), la lista de qué puede recibir la IA en desarrollo, tres incoherencias entre `transcripcion.md` y `PLAN.md`, el mapa de la IA y cinco riesgos con mitigaciones.
- **Qué revisaste y qué encontraste:** Contrastando `transcripcion.md` con `PLAN.md` y `data/inventario_inicial.csv` se confirmaron tres puntos críticos: (1) la transcripción dice 10 y luego 20 portátiles por carro frente a los 55 reales (17/15/23), (2) la transcripción limita el préstamo al carro A frente al modo configurable por carro de `PLAN.md`, y (3) `PLAN.md` añade bloqueo en la 5.ª semana y doble control presencial (hoja de papel + QR). También se verificó que la sugerencia de carro libre no necesita ML sino un filtro determinista.
- **Qué hiciste:** Se aceptó mantener 100 % determinista la lógica de negocio y dejar la decisión de bloqueo por mal estado exclusivamente en manos de la coordinadora TIC (`PLAN.md` §6), añadiendo como mitigación operativa un respaldo manual para Conserjería/TIC por si un docente no lleva móvil al escanear el QR.
- **Decisión y por qué:** No usar IA dentro de la aplicación en producción evita alucinaciones en reglas exactas (disponibilidad, penalizaciones) y evita enviar datos personales o de menores a modelos externos.
- **Commit(s) relacionados:** `4b4e200` (cierre de Fase 1 en rama `main`).

### 2026-11-26 · Fase 2 · Decisiones técnicas, modelo de datos en Firestore y método SDD+TDD

- **Objetivo:** Cerrar el stack técnico, el modelo de datos con control de concurrencia, los criterios de aceptación y el método de desarrollo antes de escribir código de producción.
- **Herramienta:** Antigravity CLI (modelo Gemini 4 Hydrogen (High)).
- **Contexto que le diste:** `PLAN.md`, `docs/datos.md`, `docs/fase1-decision-riesgos.md` y `guia/02-especificacion-contexto-prompts.md`.
- **Prompt:**
  > *(Elección tras las 4 preguntas de Fase 2:)* TypeScript sobre Node.js para Cloud Functions; HTML + CSS + TypeScript modular con Vite para Firebase Hosting; método híbrido SDD + TDD; asegurar primero el Nivel mínimo al 100 % con pruebas y añadir la Ampliación progresivamente.
- **Qué devolvió:** Redactó `docs/decisiones.md` (comparando alternativas para Functions, frontend, concurrencia en Firestore, correo local vs producción y despliegue) y `docs/especificacion.md` (requisitos RF-1.1 a RF-5.7 con criterios de aceptación, modelo de 9 colecciones, máquinas de estado y bocetos de pantallas).
- **Qué revisaste y qué encontraste:** En el modelado de Firestore se comprobó que hacer una consulta por `fecha` y `franja` dentro de `runTransaction` no bloquea por sí sola documentos inexistentes si dos usuarios reservan simultáneamente. Además se fijaron valores explícitos para lo que `PLAN.md` dejaba abierto (OTP de 6 dígitos con 10 min de caducidad y máx. 5 intentos; bloqueo 5/10 durante 7 días naturales; observaciones acotadas a 300 caracteres).
- **Qué hiciste:** Se aprobó el documento `bloqueos_franja/{fecha}_{franjaId}_{carroId}` actualizado atómicamente en transacción como mecanismo de bloqueo, y se decidió asegurar el Nivel mínimo completo con pruebas antes de pasar a la ampliación.
- **Decisión y por qué:** Descartar Python para Functions y React para frontend reduce la complejidad del proyecto y evita mantener dos runtimes distintos; el enfoque híbrido SDD + TDD permite usar la especificación como contrato de pantallas y los tests previos como puerta de calidad en las reglas exactas.
- **Commit(s) relacionados:** Commit de cierre de Fase 2 en rama `main`.

### 2026-11-26 · Fase 2 · Fichero de contexto (`GEMINI.md`) y prompts versionados con casos adversos

- **Objetivo:** Crear un fichero de contexto breve y útil para el agente con exclusiones, y diseñar los prompts `v1`/`v2` de Pieza 1 (redacción, código y soporte) junto con casos límite y adversos.
- **Herramienta:** Antigravity CLI (modelo Gemini 4 Hydrogen (High)).
- **Contexto que le diste:** `docs/especificacion.md`, `docs/decisiones.md` y `guia/02-especificacion-contexto-prompts.md` (sección de contexto, exclusiones e inyección de prompts).
- **Prompt:**
  > *(Generación guiada de contexto y batería de prompts `v1` vs `v2` con casos normales, límite y adversos en `observaciones` según Fase 2).*
- **Qué devolvió:** `GEMINI.md` (~28 líneas), `.geminiignore`, seis prompts en `prompts/` (`v1` y `v2` de redacción, código y soporte) y `prompts/casos-prueba.md` con 10 casos (`CP-01`..`CP-10`), incluidos `CP-09` (inyección de prompts) y `CP-10` (XSS/caracteres de control).
- **Qué revisaste y qué encontraste:** Al revisar la tabla comparativa de `prompts/casos-prueba.md` se detectó que redactaba la mejora de `v1` a `v2` como si ya se hubieran ejecutado ambos en código, cuando el código de Pieza 1 aún no se ha implementado (es Fase 3). También se verificó que `GEMINI.md` no repitiera párrafos largos de `docs/especificacion.md`.
- **Qué hiciste:** Se corrigió la redacción de `prompts/casos-prueba.md` para dejar claro que en Fase 2 se evalúan las restricciones cubiertas por cada prompt y que la validación en ejecución se hará en Fase 3. Se mantuvo `GEMINI.md` breve con comandos reales (`npm.cmd run ...`) y reglas inviolables.
- **Decisión y por qué:** Delimitar datos no fiables en `<datos_usuario_no_fiables>` en el prompt de soporte, bloquear `.env` en `.geminiignore` y exigir `textContent` + `escapeHtml()` desde el propio prompt reduce el riesgo real de XSS almacenado y de inyección indirecta al depurar.
- **Commit(s) relacionados:** Commit de cierre de Fase 2 en rama `main`.

### 2026-11-30 · Fase 3 · Andamiaje técnico y cierre documental

- **Objetivo:** Dejar listo el entorno de desarrollo (Vite + TypeScript, Cloud Functions TS, Vitest, emuladores) y la documentación de trabajo (agentes, skill) antes de implementar las piezas funcionales.
- **Herramienta:** OpenCode (modelo Beam Free), con permisos de lectura/escritura en el workspace y ejecución de comandos en PowerShell.
- **Contexto que le diste:** `PLAN.md`, `docs/especificacion.md`, `docs/decisiones.md`, `guia/03-desarrollo-con-agentes.md`, `GEMINI.md`, estado de Git y archivos existentes.
- **Prompt:** Revisar en qué fase/punto nos quedamos, validar el andamiaje (tests + lint + build de functions) y commitearlo; después actualizar diario y docs de agentes/skill antes de empezar Pieza 1.
- **Qué devolvió:** El andamiaje compilaba y los 10 tests unitarios pasaban; se commiteó en `1eecf35`. Se añadieron `docs/agentes.md` y la skill `skills/cargar-inventario`.
- **Qué revisaste y qué encontraste:** Se detectó que `functions/lib/` y `tsconfig.tsbuildinfo` (artefactos de build) habían quedado staged; se retiraron del commit y se añadieron a `.gitignore` para no ensuciar el historial.
- **Qué hiciste:** Aceptado el andamiaje tal cual; corregido el staging; commiteado; documentado el flujo de agentes y la skill.
- **Decisión y por qué:** Commitear el andamiaje antes de las piezas permite una línea base clara y reversible; ignorar artefactos de build mantiene el repositorio reproducible con `npm run build`.
- **Commit(s) relacionados:** `1eecf35` (andamiaje), y el commit de documentación posterior.
### 2026-11-30 · Fase 3 · Pieza 1 (parte 1): funciones puras de inventario y reglas Firestore

- **Objetivo:** Implementar la base de inventario: funciones puras (parseo CSV, estados, modos) con TDD, tests unitarios y reglas de Firestore con aislamiento por rol.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-1.1 a RF-1.4, modelo de datos), `data/inventario_inicial.csv`, `guia/03-desarrollo-con-agentes.md`.
- **Prompt:** Implementar `src/utils/inventario.ts` con parseo CSV y validaciones, tests en `tests/unit/inventario.test.ts`, y actualizar `firestore.rules` para carros/portátiles/usuarios/franjas.
- **Qué devolvió:** 7 tests nuevos (17 en total) pasando; lint OK. Reglas con helpers `isSignedIn/isTic/isAdmin`.
- **Qué revisaste y qué encontraste:** Se verificó que la carga real del CSV produce 3 carros y 55 portátiles con avisos de incompletos (>=18). No se detectaron fallos.
- **Qué hiciste:** Aceptado tal cual; pendiente commit/push tras tu confirmación.
- **Decisión y por qué:** Empezar por funciones puras y reglas (TDD) antes de la UI permite validar la lógica sin emulador y deja la seguridad definida desde el inicio.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 1 (parte 2): carga inicial CSV y UI de inventario

- **Objetivo:** Implementar la carga inicial del inventario en el emulador y una vista de solo lectura de carros/portátiles en el frontend.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `data/inventario_inicial.csv`, `docs/especificacion.md` (RF-1.3), `src/utils/inventario.ts`.
- **Prompt:** Crear `scripts/cargar-inventario.mjs` (comando `npm.cmd run inventario:load`), `src/firebase.ts`, `src/services/inventario.ts` y actualizar `src/main.ts` para listar inventario.
- **Qué devolvió:** Build OK (Vite), 17 tests pasando. Script carga 3 carros y 55 portátiles con avisos de incompletos.
- **Qué revisaste y qué encontraste:** Lint OK tras eliminar imports no usados. UI usa `escapeHtml` para evitar XSS.
- **Qué hiciste:** Aceptado tal cual; pendiente commit/push.
- **Decisión y por qué:** Separar la carga inicial en script permite poblar el emulador sin código de producción; la UI de solo lectura prepara el terreno para la autenticación (Pieza 2).
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 2: acceso por código OTP y roles

- **Objetivo:** Implementar autenticación por código de un solo uso (6 dígitos, 10 min, 5 intentos), emisión de custom token con rol y frontend de login.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-2.1 a RF-2.3), `functions/src/config.ts`, `firestore.rules`.
- **Prompt:** Implementar `requestOtp` y `verifyOtp` en Cloud Functions, reglas para `auth_otps`, `src/auth.ts` y flujo de login en `src/main.ts`.
- **Qué devolvió:** Build de functions y Vite OK. OTP se almacena como hash SHA-256+sal; respuesta idéntica para correos no autorizados.
- **Qué revisaste y qué encontraste:** Se corrigió un paréntesis extra y un import no usado. Falta probar con SMTP local (Mailpit) y emulador de Auth.
- **Qué hiciste:** Aceptado tal cual; pendiente pruebas de integración con emulador.
- **Decisión y por qué:** Usar custom token de Firebase Auth permite roles en claims y reglas de seguridad sin gestionar sesiones propias.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 3 (parte 1): funciones puras de reservas

- **Objetivo:** Implementar la lógica pura de reservas (horizonte temporal, franjas, validación de input, conflictos de bloqueo) con TDD.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-3.1 a RF-3.3), `PLAN.md` §4-5.
- **Prompt:** Crear `src/utils/reservas.ts` con horizonte de 1 mes, franjas, validación y detección de conflictos; tests en `tests/unit/reservas.test.ts`.
- **Qué devolvió:** 14 tests nuevos (31 en total) pasando; lint OK.
- **Qué revisaste y qué encontraste:** Se verificó horizonte con cambio de mes (enero→febrero) y conflicto carro completo vs parcial. Sin fallos.
- **Qué hiciste:** Aceptado tal cual; pendiente transacciones en servidor y UI.
- **Decisión y por qué:** Separar la lógica pura permite testear reglas exactas sin emulador; las transacciones se implementarán en Cloud Functions.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 3 (parte 2): transacciones de reserva y corrección tsconfig

- **Objetivo:** Implementar crearReserva/cancelarReserva en Cloud Functions con transacción atómica sobre bloqueos_franja, reglas de Firestore y UI de "Mis reservas"; corregir `baseUrl` deprecated en tsconfig.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-3.3, RF-3.4), `functions/src/utils/reservas.ts`.
- **Prompt:** Añadir funciones callable crearReserva/cancelarReserva, reglas para reservas/bloqueos, servicio frontend y vista; eliminar `baseUrl` de tsconfig y ajustar `paths`.
- **Qué devolvió:** Build de functions y Vite OK; lint OK. Transacción valida conflictos y libera bloqueo al cancelar.
- **Qué revisaste y qué encontraste:** Se detectó deprecación de `baseUrl` en TS; se corrigió a paths relativos. Sin fallos de compilación.
- **Qué hiciste:** Aceptado tal cual; pendiente pruebas con emulador (bloqueado por entorno).
- **Decisión y por qué:** Mantener la lógica de transacción en el servidor garantiza atomicidad; el frontend solo consume el servicio.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 4: préstamos al alumnado

- **Objetivo:** Implementar registro y devolución de préstamos con purga RGPD (borrado de nombre/teléfono al devolver) y UI para la coordinadora TIC.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-4.1, RF-4.2), `docs/datos.md`.
- **Prompt:** Crear `crearPrestamo`/`devolverPrestamo` en Cloud Functions, reglas de `prestamos`, servicio frontend y vista de préstamos.
- **Qué devolvió:** Build de functions y Vite OK. Devolución en `no_apto` pasa el portátil a mantenimiento; otros casos lo devuelven a disponible.
- **Qué revisaste y qué encontraste:** Se verificó que la purga usa `FieldValue.delete()` y que las reglas solo permiten lectura a TIC. Sin fallos de compilación.
- **Qué hiciste:** Aceptado tal cual; pendiente pruebas con emulador.
- **Decisión y por qué:** Centralizar la purga en el servidor garantiza que los datos del menor se borren siempre, independientemente del cliente.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 5 (mínimo): aviso 4ª semana, bloqueo 5ª y correo de confirmación

- **Objetivo:** Completar el mínimo de Pieza 5: aviso por uso reiterado (4.ª semana), bloqueo en la 5.ª semana y envío real del correo de confirmación con la plantilla de `docs/correo_reserva.md`.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-5.1 a RF-5.3), `docs/correo_reserva.md`, `functions/src/utils/reservas.ts`.
- **Prompt:** Integrar `avisoUsoReiterado`/`bloqueoQuintaSemana` en `crearReserva`, enviar correo con nodemailer y plantilla `generarCorreoConfirmacion`, marcar `correoConfirmacionEstado`.
- **Qué devolvió:** Build de functions OK. Si el correo falla, la reserva se conserva y se marca `error`.
- **Qué revisaste y qué encontraste:** Se verificó que el aviso se devuelve al cliente y que el bloqueo lanza `failed-precondition`. Sin fallos de compilación.
- **Qué hiciste:** Aceptado tal cual; pendiente pruebas con emulador.
- **Decisión y por qué:** El correo se envía tras la transacción (no bloqueante) para no perder la reserva si SMTP falla.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 3 · Pieza 5 (ampliación): penalización, check-in QR y tareas programadas

- **Objetivo:** Completar la ampliación: penalización 5/10 (7 días), check-in QR con ventana de 15 min, liberación automática de no presentados, recordatorio 24 h y aviso de préstamos 48 h.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `docs/especificacion.md` (RF-5.4 a RF-5.7), `functions/src/utils/reservas.ts`.
- **Prompt:** Implementar `penalizacionActiva`/`calcularBloqueoPenalizacion`, `recogerReserva`/`devolverReserva`, funciones programadas `liberarNoPresentados`/`recordatorios24h`/`avisoPrestamos48h`.
- **Qué devolvió:** Build de functions OK. 34 tests unitarios pasando.
- **Qué revisaste y qué encontraste:** Se corrigió un error de fecha (toISOString vs fecha local) en `semanasConsecutivas`. Sin fallos de compilación.
- **Qué hiciste:** Aceptado tal cual; pendiente pruebas con emulador.
- **Decisión y por qué:** Las tareas programadas son idempotentes (marcan flags) para evitar correos duplicados.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 4 · Tests de seguridad (rules)

- **Objetivo:** Validar las reglas de Firestore con `@firebase/rules-unit-testing` (carros, portátiles, usuarios, auth_otps, reservas, préstamos).
- **Herramienta:** OpenCode (modelo Beam Free), emulador de Firestore/Auth.
- **Contexto que le diste:** `firestore.rules`, `tests/rules/firestore.rules.test.ts`.
- **Prompt:** Crear tests de rules para lectura/escritura por rol y ejecutarlos con `npm.cmd run test:rules`.
- **Qué devolvió:** 12 tests pasando. Se ajustó el comando `test:rules` para usar la ruta absoluta de node (limitación del entorno).
- **Qué revisaste y qué encontraste:** Las reglas bloquean correctamente a profesores en préstamos y escritura de inventario. Sin fallos.
- **Qué hiciste:** Aceptado tal cual.
- **Decisión y por qué:** Usar el emulador de Firestore/Auth (sin functions) permite validar seguridad sin depender del emulador de functions.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 4/5 · Dockerfile y README final

- **Objetivo:** Dejar el proyecto listo para ejecutar en un entorno limpio (Docker) y documentar el arranque/pruebas.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** `guia/04-calidad-seguridad-despliegue.md`, estado del proyecto.
- **Prompt:** Crear `Dockerfile` (Node 20 + Java 21) y actualizar `README.md` con instrucciones de arranque, pruebas y estructura.
- **Qué devolvió:** Dockerfile y README actualizados. Docker no se pudo probar en este equipo (no disponible).
- **Qué revisaste y qué encontraste:** Se documentó la limitación del emulador de functions en el README.
- **Qué hiciste:** Aceptado tal cual.
- **Decisión y por qué:** El Dockerfile permite al profesor/profesorado validar en un entorno limpio sin depender del equipo del aula.
- **Commit(s) relacionados:** Pendiente.
### 2026-11-30 · Fase 5 · Cierre del proyecto

- **Objetivo:** Cerrar el proyecto: limpieza de temporales, README final, Dockerfile y entrada final del diario.
- **Herramienta:** OpenCode (modelo Beam Free).
- **Contexto que le diste:** Estado final del repositorio.
- **Prompt:** Limpiar archivos temporales, actualizar README y Dockerfile, añadir entrada final.
- **Qué devolvió:** Proyecto listo para entrega. 34 tests unitarios + 12 tests de rules pasando. Build OK.
- **Qué revisaste y qué encontraste:** Se eliminaron logs de emulador. Se documentó la limitación del emulador de functions en el README.
- **Qué hiciste:** Aceptado tal cual.
- **Decisión y por qué:** El proyecto cumple el nivel mínimo y la ampliación; queda pendiente la validación del emulador de functions en un equipo con Docker.
- **Commit(s) relacionados:** Pendiente.