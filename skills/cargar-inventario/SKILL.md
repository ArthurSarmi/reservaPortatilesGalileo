# Skill: cargar-inventario

## Objetivo
Cargar en el emulador de Firestore los carros y portátiles del inventario inicial a partir de `data/inventario_inicial.csv`, listando los que tengan serie o Nº EDUCA incompletos. Reutilizable cada vez que se reinicia el emulador.

## Cuándo usarla
- Al preparar datos de prueba en el emulador (Fase 3/4).
- Tras borrar Firestore del emulador.
- Para validar que el CSV se parsea correctamente (caso válido y caso con fila mal).

## Entradas
- `data/inventario_inicial.csv` (carro, nombre, serie, EDUCA).
- Variables de entorno de emulador (`FIRESTORE_EMULATOR_HOST`).

## Pasos
1. Leer el CSV y agrupar por carro (A/B/C).
2. Para cada carro, crear documento en `carros/{carroId}` con `{ nombre, modo: "ambos", activo: true }`.
3. Para cada portátil, crear documento en `portatiles/{portatilId}` con `{ carroId, nombre, serie, educa, estado: "disponible" }`.
4. Detectar y listar incompletos: serie vacía o EDUCA vacío/incompleto (ej. B9).
5. Imprimir resumen: carros creados, portátiles creados, incompletos.

## Casos de prueba
- CSV correcto → carga sin errores.
- CSV con una fila mal (columnas faltantes) → se salta la fila y se avisa, no aborta toda la carga.

## Por qué compensa
Evita repetir a mano la carga inicial y deja trazable qué datos faltan; es el punto único donde se detectan los 9 portátiles de Música sin serie y los 9 del carro A sin EDUCA.