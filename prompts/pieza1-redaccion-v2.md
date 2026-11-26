# Prompt de redacción · Pieza 1 (v2 — mejorada)

- **Tipo:** Redacción (especificación y mensajes de error de usuario).
- **Técnica:** Instrucción directa + contexto acotado + restricciones + salida estructurada en tabla JSON/Markdown + ejemplo de criterio de aceptación.

## Texto del prompt

> Actúa como analista funcional del proyecto descritos en `docs/especificacion.md` (solo sección Pieza 1) y `data/inventario_inicial.csv`.
>
> **Tarea:** Redacta los mensajes de validación y criterios de aceptación para el panel de inventario (`coordinadora_tic` y `admin`) al:
> 1. Dar de alta/editar un carro (`codigo`, `nombre`, `modo`: `reserva | prestamo | ambos`).
> 2. Cambiar el estado de un portátil (`disponible`, `prestado`, `mantenimiento`).
> 3. Importar `data/inventario_inicial.csv` con filas válidas e incompletas.
>
> **Restricciones:**
> - No inventes cifras fijas de carros ni portátiles (es base de datos viva).
> - No incluyas datos personales ni nombres de personas reales.
> - Si un campo técnico (`numeroSerie`, `numeroEduca`) falta en el CSV, debe importarse generando un **aviso** no bloqueante.
> - No permitas pasar manualmente a `prestado` desde inventario (solo desde Pieza 4 Préstamos).
>
> **Formato de salida:** Devuelve una tabla Markdown con columnas `Caso | Entrada | Resultado esperado | Mensaje exacto al usuario` (mínimo 8 casos, incluyendo fila vacía, código duplicado y portátil en mantenimiento).
