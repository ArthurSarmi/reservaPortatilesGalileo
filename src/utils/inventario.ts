// Utilidades puras de inventario (Pieza 1).
// No dependen de Firebase: se testean con Vitest.

export type ModoCarro = 'reserva' | 'prestamo' | 'ambos';
export type EstadoPortatil = 'disponible' | 'prestado' | 'mantenimiento';

export interface Carro {
  codigo: string;
  nombre: string;
  modo: ModoCarro;
  activo: boolean;
  orden: number;
}

export interface Portatil {
  carroId: string; // codigo del carro (A, B, C)
  nombre: string;
  numeroSerie: string;
  numeroEduca: string;
  estado: EstadoPortatil;
  notas: string;
}

export interface AvisoInventario {
  carro: string;
  nombre: string;
  campo: 'numeroSerie' | 'numeroEduca' | 'ambos';
  detalle: string;
}

export const MODOS_VALIDOS: ModoCarro[] = ['reserva', 'prestamo', 'ambos'];
export const ESTADOS_VALIDOS: EstadoPortatil[] = ['disponible', 'prestado', 'mantenimiento'];

export function esPortatilReservable(estado: EstadoPortatil): boolean {
  return estado === 'disponible';
}

export function esPortatilPrestable(estado: EstadoPortatil): boolean {
  return estado === 'disponible';
}

export function carroPermiteReserva(modo: ModoCarro): boolean {
  return modo === 'reserva' || modo === 'ambos';
}

export function carroPermitePrestamo(modo: ModoCarro): boolean {
  return modo === 'prestamo' || modo === 'ambos';
}

export function modoValido(modo: string): modo is ModoCarro {
  return (MODOS_VALIDOS as string[]).includes(modo);
}

export function estadoValido(estado: string): estado is EstadoPortatil {
  return (ESTADOS_VALIDOS as string[]).includes(estado);
}

/**
 * Parsea el CSV de inventario inicial.
 * Formato: carro,nombre,numero_serie,numero_educa,notas
 * Devuelve carros únicos ordenados, portátiles y avisos de campos incompletos.
 */
export function parseInventarioCsv(csvText: string): {
  carros: Carro[];
  portatiles: Portatil[];
  avisos: AvisoInventario[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { carros: [], portatiles: [], avisos: [] };
  }

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxCarro = header.indexOf('carro');
  const idxNombre = header.indexOf('nombre');
  const idxSerie = header.indexOf('numero_serie');
  const idxEduca = header.indexOf('numero_educa');
  const idxNotas = header.indexOf('notas');

  if (idxCarro < 0 || idxNombre < 0) {
    throw new Error('CSV inválido: faltan columnas carro/nombre');
  }

  const carrosMap = new Map<string, Carro>();
  const portatiles: Portatil[] = [];
  const avisos: AvisoInventario[] = [];

  // nombres de carros conocidos para asignar nombre/modo por defecto
  const nombresCarro: Record<string, string> = {
    A: 'Biblioteca',
    B: 'Carro B',
    C: 'Música',
  };
  const modosCarro: Record<string, ModoCarro> = {
    A: 'ambos',
    B: 'reserva',
    C: 'reserva',
  };

  let ordenCarro = 0;
  const ordenesCarro = new Map<string, number>();

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const carro = (cols[idxCarro] ?? '').trim();
    const nombre = (cols[idxNombre] ?? '').trim();
    const serie = idxSerie >= 0 ? (cols[idxSerie] ?? '').trim() : '';
    const educa = idxEduca >= 0 ? (cols[idxEduca] ?? '').trim() : '';
    const notas = idxNotas >= 0 ? (cols[idxNotas] ?? '').trim() : '';

    if (!carro || !nombre) {
      // fila mal: se omite y se avisa
      avisos.push({
        carro: carro || '?',
        nombre: nombre || '(sin nombre)',
        campo: 'ambos',
        detalle: 'Fila inválida: faltan carro o nombre',
      });
      continue;
    }

    if (!carrosMap.has(carro)) {
      ordenesCarro.set(carro, ordenCarro++);
      carrosMap.set(carro, {
        codigo: carro,
        nombre: nombresCarro[carro] ?? `Carro ${carro}`,
        modo: modosCarro[carro] ?? 'reserva',
        activo: true,
        orden: ordenesCarro.get(carro) ?? 0,
      });
    }

    // avisos de campos incompletos
    const sinSerie = serie.length === 0;
    const sinEduca = educa.length === 0;
    if (sinSerie || sinEduca) {
      avisos.push({
        carro,
        nombre,
        campo: sinSerie && sinEduca ? 'ambos' : sinSerie ? 'numeroSerie' : 'numeroEduca',
        detalle: notas || 'Dato incompleto',
      });
    }

    portatiles.push({
      carroId: carro,
      nombre,
      numeroSerie: serie,
      numeroEduca: educa,
      estado: 'disponible',
      notas,
    });
  }

  const carros = Array.from(carrosMap.values()).sort((a, b) => a.orden - b.orden);
  return { carros, portatiles, avisos };
}

/**
 * Divide una línea CSV respetando comillas simples (no anidadas).
 * Suficiente para el inventario del centro.
 */
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}
