# Reserva y préstamo de portátiles — IES Galileo

Aplicación web sobre Firebase para sustituir la hoja en papel y el calendario actual en la gestión de los carros de portátiles del IES Galileo. Permite al profesorado autenticado (mediante código de un solo uso) reservar carros completos o portátiles sueltos en franjas horarias evitando solapes y abusos, y a la coordinadora TIC gestionar el inventario vivo y registrar los préstamos al alumnado con su estado de devolución.

## Estado actual (Fase 3 — andamiaje)

Estructura base preparada: frontend (Vite + TypeScript), Cloud Functions (TypeScript), emuladores Firebase y toolchain de pruebas (Vitest). Las piezas funcionales se implementarán siguiendo `docs/especificacion.md`.

## Arranque de emuladores en local

Requisitos: Node.js (>= 20) y Java (>= 21).

```bash
npm.cmd install
npm.cmd run emulators
```

*(En PowerShell del dominio educativo donde `npm.ps1` está bloqueado por política de ejecución, usar `npm.cmd`. En Linux/macOS o CMD estándar, `npm run emulators`.)*

### Desarrollo frontend

```bash
npm.cmd run dev
```

### Pruebas

```bash
npm.cmd run test          # Todas las pruebas unitarias
npm.cmd run test:unit     # Solo pruebas unitarias (src/utils)
npm.cmd run test:watch    # Modo watch
```

### Prueba mínima de Firestore (Fase 0)

```bash
npm.cmd run smoke
```

### Cloud Functions

```bash
cd functions
npm.cmd install
npm.cmd run build
```

## Documentación del proyecto

- [`PLAN.md`](PLAN.md): acuerdo funcional vigente con la coordinación TIC.
- [`guia/`](guia/README.md): guía de trabajo y rúbrica por fases.
- [`docs/especificacion.md`](docs/especificacion.md): especificación SDD (fuente de verdad).
- [`docs/decisiones.md`](docs/decisiones.md): decisiones técnicas.
- [`docs/diario.md`](docs/diario.md): diario de prompts, incidencias y decisiones.
- [`datos-sinteticos/`](datos-sinteticos/README.md): usuarios ficticios para pruebas (sin datos personales reales).