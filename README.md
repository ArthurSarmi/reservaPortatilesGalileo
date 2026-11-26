# Reserva y préstamo de portátiles — IES Galileo

Aplicación web sobre Firebase para sustituir la hoja en papel y el calendario actual en la gestión de los carros de portátiles del IES Galileo. Permite al profesorado autenticado (mediante código de un solo uso) reservar carros completos o portátiles sueltos en franjas horarias evitando solapes y abusos, y a la coordinadora TIC gestionar el inventario vivo y registrar los préstamos al alumnado con su estado de devolución.

## Estado actual (Fase 0)

Entorno base preparado con Firebase Emulator Suite (`auth`, `firestore`, `hosting`) y comprobación mínima de lectura/escritura en Firestore con datos sintéticos.

## Arranque de emuladores en local

Requisitos: Node.js (>= 20) y Java (>= 21).

```bash
npm.cmd install
npm.cmd run emulators
```

*(En PowerShell del dominio educativo donde `npm.ps1` esté bloqueado por política de ejecución, usar `npm.cmd`. En Linux/macOS o CMD estándar, `npm run emulators`.)*

### Prueba mínima de Firestore (Fase 0)

```bash
npm.cmd run smoke
```

## Documentación del proyecto

- [`PLAN.md`](PLAN.md): acuerdo funcional vigente con la coordinación TIC.
- [`guia/`](guia/README.md): guía de trabajo y rúbrica por fases.
- [`docs/diario.md`](docs/diario.md): diario de prompts, incidencias y decisiones.
- [`datos-sinteticos/`](datos-sinteticos/README.md): usuarios ficticios para pruebas (sin datos personales reales).
