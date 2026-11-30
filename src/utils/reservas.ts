// Funciones puras de reservas (Pieza 3).
// Zona horaria: Europe/Madrid. Se pasa 'ahora' como Date para testear.

export interface Franja {
  codigo: string;
  turno: 'manana' | 'tarde';
  etiqueta: string;
  horaInicio: string; // HH:MM
  horaFin: string; // HH:MM
  reservable: boolean;
  orden: number;
}

export const FRANJAS: Franja[] = [
  { codigo: 'M1', turno: 'manana', etiqueta: '1.Âª', horaInicio: '08:15', horaFin: '09:05', reservable: true, orden: 1 },
  { codigo: 'M2', turno: 'manana', etiqueta: '2.Âª', horaInicio: '09:10', horaFin: '10:00', reservable: true, orden: 2 },
  { codigo: 'M3', turno: 'manana', etiqueta: '3.Âª', horaInicio: '10:05', horaFin: '10:55', reservable: true, orden: 3 },
  { codigo: 'MR', turno: 'manana', etiqueta: 'Recreo', horaInicio: '10:55', horaFin: '11:20', reservable: true, orden: 4 },
  { codigo: 'M4', turno: 'manana', etiqueta: '4.Âª', horaInicio: '11:20', horaFin: '12:10', reservable: true, orden: 5 },
  { codigo: 'M5', turno: 'manana', etiqueta: '5.Âª', horaInicio: '12:15', horaFin: '13:05', reservable: true, orden: 6 },
  { codigo: 'M6', turno: 'manana', etiqueta: '6.Âª', horaInicio: '13:10', horaFin: '14:00', reservable: true, orden: 7 },
  { codigo: 'M7', turno: 'manana', etiqueta: '7.Âª', horaInicio: '14:10', horaFin: '15:00', reservable: true, orden: 8 },
  { codigo: 'COMIDA', turno: 'manana', etiqueta: 'Comida', horaInicio: '15:00', horaFin: '15:45', reservable: false, orden: 9 },
  { codigo: 'T1', turno: 'tarde', etiqueta: '1.Âª', horaInicio: '15:45', horaFin: '16:35', reservable: true, orden: 10 },
  { codigo: 'T2', turno: 'tarde', etiqueta: '2.Âª', horaInicio: '16:35', horaFin: '17:25', reservable: true, orden: 11 },
  { codigo: 'T3', turno: 'tarde', etiqueta: '3.Âª', horaInicio: '17:25', horaFin: '18:15', reservable: true, orden: 12 },
  { codigo: 'TR', turno: 'tarde', etiqueta: 'Recreo', horaInicio: '18:15', horaFin: '18:35', reservable: true, orden: 13 },
  { codigo: 'T4', turno: 'tarde', etiqueta: '4.Âª', horaInicio: '18:35', horaFin: '19:25', reservable: true, orden: 14 },
  { codigo: 'T5', turno: 'tarde', etiqueta: '5.Âª', horaInicio: '19:25', horaFin: '20:15', reservable: true, orden: 15 },
  { codigo: 'T6', turno: 'tarde', etiqueta: '6.Âª', horaInicio: '20:15', horaFin: '21:05', reservable: true, orden: 16 },
];

export function franjaPorCodigo(codigo: string): Franja | undefined {
  return FRANJAS.find((f) => f.codigo === codigo);
}

export function franjasReservables(): Franja[] {
  return FRANJAS.filter((f) => f.reservable).sort((a, b) => a.orden - b.orden);
}

/**
 * Calcula el Ãºltimo dÃ­a del mes siguiente (horizonte de 1 mes vista).
 * Si el mes siguiente tiene menos dÃ­as, se usa el Ãºltimo dÃ­a de ese mes.
 */
export function horizonteMaximo(ahora: Date): Date {
  const y = ahora.getFullYear();
  const m = ahora.getMonth();
  // mes siguiente
  const nextMonth = m === 11 ? 0 : m + 1;
  const nextYear = m === 11 ? y + 1 : y;
  // Ãºltimo dÃ­a del mes siguiente
  const lastDay = new Date(nextYear, nextMonth + 1, 0).getDate();
  const day = Math.min(ahora.getDate(), lastDay);
  const max = new Date(nextYear, nextMonth, day);
  max.setHours(23, 59, 59, 999);
  return max;
}

export function esFechaPasada(fecha: Date, ahora: Date): boolean {
  // Comparar solo por dÃ­a (sin hora)
  const f = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const a = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return f < a;
}

export function esDentroDeHorizonte(fecha: Date, ahora: Date): boolean {
  if (esFechaPasada(fecha, ahora)) return false;
  const max = horizonteMaximo(ahora);
  return fecha.getTime() <= max.getTime();
}

export function diaSemana(fecha: Date): number {
  return fecha.getDay(); // 0=domingo ... 6=sÃ¡bado
}

export type TipoReserva = 'carro_completo' | 'parcial';

export interface ReservaInput {
  carroId: string;
  tipo: TipoReserva;
  portatilIds: string[];
  fecha: string; // YYYY-MM-DD
  franjaId: string;
  observaciones?: string;
}

export function validarReservaInput(input: ReservaInput): string[] {
  const errores: string[] = [];
  if (!input.carroId) errores.push('carroId obligatorio');
  if (input.tipo !== 'carro_completo' && input.tipo !== 'parcial') {
    errores.push('tipo invÃ¡lido');
  }
  if (input.tipo === 'parcial' && (!input.portatilIds || input.portatilIds.length === 0)) {
    errores.push('parcial requiere portátiles');
  }
  if (input.tipo === 'carro_completo' && input.portatilIds && input.portatilIds.length > 0) {
    errores.push('carro completo no lleva portátiles concretos');
  }
  const franja = franjaPorCodigo(input.franjaId);
  if (!franja) errores.push('franja invÃ¡lida');
  else if (!franja.reservable) errores.push('franja no reservable');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fecha)) errores.push('fecha invÃ¡lida');
  if (input.observaciones && input.observaciones.length > 300) {
    errores.push('observaciones demasiado largas');
  }
  return errores;
}

/**
 * LÃ³gica de bloqueo: dado un bloqueo existente y una nueva reserva,
 * determina si hay conflicto.
 */
export interface BloqueoFranja {
  carroCompletoReservaId: string | null;
  portatilesOcupados: string[];
}

export function hayConflicto(bloqueo: BloqueoFranja | null, nueva: { tipo: TipoReserva; portatilIds: string[] }): boolean {
  if (!bloqueo) return false;
  // Si ya hay carro completo reservado, cualquier nueva reserva en ese carro/franja choca
  if (bloqueo.carroCompletoReservaId) return true;
  if (nueva.tipo === 'carro_completo') {
    // carro completo choca si hay algÃºn portÃ¡til ocupado
    return bloqueo.portatilesOcupados.length > 0;
  }
  // parcial: choca si algÃºn portÃ¡til solicitado ya estÃ¡ ocupado
  return nueva.portatilIds.some((id) => bloqueo.portatilesOcupados.includes(id));
}

export function penalizacionActiva(bloqueadoHasta: Date | null, ahora: Date): boolean {
  return !!bloqueadoHasta && bloqueadoHasta.getTime() > ahora.getTime();
}

export function calcularBloqueoPenalizacion(reservas: { estado: string }[]): boolean {
  const ultimas10 = reservas.slice(-10);
  const canceladas = ultimas10.filter(
    (r) => r.estado === 'cancelada' || r.estado === 'no_presentado'
  ).length;
  return canceladas >= 5;
}
export function semanasConsecutivas(
  reservasPrevias: { fecha: string; franjaId: string }[],
  nuevaFecha: string,
  nuevaFranjaId: string
): number {
  let count = 1;
  const fechaBase = new Date(nuevaFecha + 'T00:00:00');
  for (let i = 1; i <= 4; i++) {
    const prev = new Date(fechaBase);
    prev.setDate(prev.getDate() - 7 * i);
    const prevStr = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;
    const existe = reservasPrevias.some(
      (r) => r.fecha === prevStr && r.franjaId === nuevaFranjaId
    );
    if (existe) count++;
    else break;
  }
  return count;
}

export function avisoUsoReiterado(
  reservasPrevias: { fecha: string; franjaId: string }[],
  nuevaFecha: string,
  nuevaFranjaId: string
): boolean {
  return semanasConsecutivas(reservasPrevias, nuevaFecha, nuevaFranjaId) >= 4;
}

export function bloqueoQuintaSemana(
  reservasPrevias: { fecha: string; franjaId: string }[],
  nuevaFecha: string,
  nuevaFranjaId: string
): boolean {
  return semanasConsecutivas(reservasPrevias, nuevaFecha, nuevaFranjaId) >= 5;
}
