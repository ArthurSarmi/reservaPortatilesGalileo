# Prompt de código · Pieza 1 (v2 — mejorada con TDD y salida estructurada)

- **Tipo:** Código (parser e importador idempotente del inventario inicial en TypeScript).
- **Técnica:** Aprendizaje con ejemplos (*few-shot*) + TDD (casos de prueba previos) + salida estructurada + restricciones de seguridad.

## Texto del prompt

> Contexto: `docs/especificacion.md` (Pieza 1, §4 Modelo de datos) y `data/inventario_inicial.csv`. Ignora el resto de piezas y no toques `firebase deploy`.
>
> **Tarea:** Implementa en TypeScript dos funciones puras y su script de carga al emulador de Firestore (`FIRESTORE_EMULATOR_HOST`):
> 1. `parseInventarioCsv(csvText: string)`: devuelve un objeto JSON tipado `{ carros, portatiles, avisos, errores }` con esquema estricto:
>    - `carro` A -> modo `ambos`; B y C -> modo `reserva` (si aparece un carro nuevo sin configuración explícita, modo `reserva`).
>    - Si falta `numeroSerie` o `numeroEduca`, el portátil se importa con `estado: "disponible"` y se añade una entrada en `avisos` con `{ linea, nombre, motivo }`.
>    - Si falta `carro` o `nombre`, la fila se rechaza en `errores` sin detener el resto del CSV.
>    - Los campos de texto se limpian eliminando caracteres de control (`\u0000-\u001F`).
> 2. `importarInventarioEnEmulador(...)`: operación idempotente (si se ejecuta dos veces sobre el emulador no duplica carros ni portátiles).
>
> **Ejemplo de salida esperada para `B,CARRO B9,P2R360TJ21A05575,,Nº EDUCA incompleto`:**
> - Portátil creado en carro `B` con `numeroEduca: ""` y `estado: "disponible"`.
> - Aviso añadido: `{ linea: 27, nombre: "CARRO B9", motivo: "numeroEduca vacío o incompleto" }`.
>
> **Pruebas (TDD):** Escribe primero los tests unitarios cubriendo: CSV completo real de equipos (55 portátiles, 3 carros), fila con `numeroSerie` vacío, fila sin nombre (error), ejecución duplicada idempotente y texto con `<script>` o caracteres de control. Luego escribe el código mínimo que los pase.
