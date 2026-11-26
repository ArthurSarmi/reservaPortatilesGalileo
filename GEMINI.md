# Contexto del proyecto — Reserva y préstamo de portátiles (IES Galileo)

## Documentación rectora (fuente de verdad)
- Requisitos y modelo de datos: `docs/especificacion.md`
- Decisiones técnicas y método (SDD + TDD): `docs/decisiones.md`
- Acuerdo funcional del centro: `PLAN.md`

## Comandos principales (Windows / dominio educativo)
- Arrancar emuladores: `npm.cmd run emulators` *(en Linux/Docker: `npm run emulators`)*
- Prueba rápida de emuladores (Fase 0): `npm.cmd run smoke`
- En este equipo PowerShell bloquea `npm.ps1`: usar siempre `npm.cmd`. El wrapper `scripts/with-java21.mjs` inyecta `E:\SOFTWARE\java21` si el `PATH` tiene Java < 21.

## Arquitectura
- Plataforma obligatoria: Firebase (`auth`, `firestore`, `functions`, `hosting`) con **Emulator Suite** en local.
- Backend (`functions/`): TypeScript sobre Node.js.
- Frontend: HTML + CSS + TypeScript modular con Vite (compila a estáticos para Hosting).
- Desarrollo guiado por `docs/especificacion.md` (SDD) y **TDD estricto** para reglas puras, transacciones de concurrencia y `firestore.rules`.

## Reglas inviolables
1. **Nunca datos reales ni secretos:** trabajar solo con `datos-sinteticos/` (`@ejemplo.invalid`) y variables de entorno (`.env` ignorado). Prohibido volcar nombres, correos o teléfonos en logs.
2. **Nada de `firebase deploy` ni `git push` sin confirmación expresa.** Todo se prueba contra emuladores locales y servidor SMTP local.
3. **La app en producción no usa IA:** toda la lógica de negocio es determinista.
4. **Control de concurrencia y saneado:** reservas y préstamos siempre en transacción (`bloqueos_franja` / estado del portátil); todo texto de usuario se renderiza con `textContent` y se escapa en HTML de correos.
5. **No inventar cifras fijas** (carros, portátiles o franjas): leer siempre desde Firestore.
6. **Mantener `docs/diario.md` al día** en cada cambio importante.
