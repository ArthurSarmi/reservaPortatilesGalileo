# Reserva y préstamo de portátiles — IES Galileo

Aplicación web sobre Firebase para sustituir la hoja en papel y el calendario actual en la gestión de los carros de portátiles del IES Galileo. Permite al profesorado autenticado (mediante código de un solo uso) reservar carros completos o portátiles sueltos en franjas horarias evitando solapes y abusos, y a la coordinadora TIC gestionar el inventario vivo y registrar los préstamos al alumnado con su estado de devolución.

## Arranque en local

Requisitos: Node.js (>= 20) y Java (>= 21).

```bash
npm.cmd install
cd functions && npm.cmd install && cd ..
npm.cmd run emulators          # Firestore + Auth + Hosting (sin functions)
npm.cmd run functions:serve     # Firestore + Auth + Functions (para probar OTP/reservas)
npm.cmd run dev                 # Frontend Vite (http://localhost:5173)
```

En PowerShell del dominio educativo donde `npm.ps1` está bloqueado por política de ejecución, usar `npm.cmd`.

### Cargar datos de prueba

```bash
npm.cmd run inventario:load     # carros y portátiles desde data/inventario_inicial.csv
npm.cmd run usuarios:seed       # usuarios sintéticos desde datos-sinteticos/usuarios.csv
```

### Pruebas

```bash
npm.cmd run test:unit           # tests unitarios (funciones puras)
npm.cmd run test:rules          # tests de seguridad (Firestore rules, requiere emulador)
npm.cmd run lint                # TypeScript
npm.cmd run build               # build frontend + functions
```

### Estructura

- `src/` — Frontend (Vite + TypeScript).
- `functions/` — Cloud Functions (TypeScript).
- `docs/` — Especificación, decisiones, diario, revisión crítica.
- `data/` — Inventario inicial CSV.
- `datos-sinteticos/` — Usuarios ficticios para pruebas.
- `scripts/` — Emuladores, carga de inventario, seed de usuarios.
- `guia/` — Guía de trabajo y rúbrica.

## Documentación

- [`PLAN.md`](PLAN.md): acuerdo funcional vigente con la coordinación TIC.
- [`docs/especificacion.md`](docs/especificacion.md): especificación SDD (fuente de verdad).
- [`docs/decisiones.md`](docs/decisiones.md): decisiones técnicas.
- [`docs/diario.md`](docs/diario.md): diario de prompts y decisiones.
- [`docs/revision-critica.md`](docs/revision-critica.md): defectos encontrados y corregidos.
- [`docs/agentes.md`](docs/agentes.md): flujo de trabajo con agentes.
- [`skills/cargar-inventario/SKILL.md`](skills/cargar-inventario/SKILL.md): skill de carga de inventario.

## Notas de entorno

- El emulador de Cloud Functions puede fallar en equipos donde `node` no está en el PATH del proceso del emulador. En ese caso, usar la ruta absoluta de node en `package.json` (`test:rules`) o probar en un equipo con Docker.
- No se realizan despliegues reales (`firebase deploy`) ni push automáticos sin confirmación expresa.