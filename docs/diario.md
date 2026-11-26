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
- **Commit(s) relacionados:** Commit de cierre de Fase 1 en rama `main`.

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
- **Commit(s) relacionados:** Commit de cierre de Fase 1 en rama `main`.
