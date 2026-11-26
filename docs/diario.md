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
- **Commit(s) relacionados:** Commit inicial de cierre de Fase 0 en rama `main` (remoto `origin` en `https://github.com/ArthurSarmi/reservaPortatilesGalileo.git`).
