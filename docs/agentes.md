# Flujo de trabajo con agentes — Reserva y préstamo de portátiles

## Agente principal
- **OpenCode** (modelo Beam Free) con acceso de lectura/escritura al workspace y ejecución de comandos en PowerShell.
- Contexto fijo: `GEMINI.md` (reglas inviolables) + `docs/especificacion.md` + `docs/decisiones.md` + `PLAN.md`.

## Herramientas conectadas
- Shell (PowerShell) para `npm.cmd`, Git y emuladores.
- Lectura/escritura de archivos del repositorio.
- Búsqueda web (solo para dudas técnicas; no para lógica de negocio).

## Permisos y límites
- Sin `firebase deploy` ni `git push` sin confirmación expresa del usuario.
- Sin datos personales reales: solo `datos-sinteticos/` y valores inventados.
- Secretos solo en `.env` (ignorado); `.env.example` como plantilla.
- Toda lógica de negocio determinista; la IA solo asiste en desarrollo.

## Reparto de tareas
- **Un agente principal** para implementación y revisión; subagentes (`explore`, `general`) para búsquedas paralelas o tareas aisladas cuando no tocan los mismos ficheros.
- Commits pequeños y una PR (o commit agrupado) por pieza, siguiendo el orden de `guia/03-desarrollo-con-agentes.md`.

## Puertas de calidad
- `npm.cmd run test:unit` (Vitest) para reglas puras.
- `npm.cmd run lint` (tsc --noEmit) para tipado.
- `npm.cmd run functions:build` para Cloud Functions.
- Emuladores de Firebase para pruebas de integración (Fase 4).

## Revisión crítica
- Anotar al menos tres defectos reales del código generado en `docs/revision-critica.md` (pendiente de crear en Fase 3/4).