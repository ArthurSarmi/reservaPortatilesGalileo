// LÃ³gica pura de reservas para Cloud Functions (duplicada del frontend).
export interface Franja {
  codigo: string;
  reservable: boolean;
}

const FRANJAS: Record<string, Franja> = {
  M1: { codigo: 'M1', reservable: true },
  M2: { codigo: 'M2', reservable: true },
  M3: { codigo: 'M3', reservable: true },
  MR: { codigo: 'MR', reservable: true },
  M4: { codigo: 'M4', reservable: true },
  M5: { codigo: 'M5', reservable: true },
  M6: { codigo: 'M6', reservable: true },
  M7: { codigo: 'M7', reservable: true },
  COMIDA: { codigo: 'COMIDA', reservable: false },
  T1: { codigo: 'T1', reservable: true },
  T2: { codigo: 'T2', reservable: true },
  T3: { codigo: 'T3', reservable: true },
  TR: { codigo: 'TR', reservable: true },
  T4: { codigo: 'T4', reservable: true },
  T5: { codigo: 'T5', reservable: true },
  T6: { codigo: 'T6', reservable: true },
};

export function franjaReservable(codigo: string): boolean {
  return FRANJAS[codigo]?.reservable === true;
}

export function horizonteMaximo(ahora: Date): Date {
  const y = ahora.getFullYear();
  const m = ahora.getMonth();
  const nextMonth = m === 11 ? 0 : m + 1;
  const nextYear = m === 11 ? y + 1 : y;
  const lastDay = new Date(nextYear, nextMonth + 1, 0).getDate();
  const day = Math.min(ahora.getDate(), lastDay);
  const max = new Date(nextYear, nextMonth, day);
  max.setHours(23, 59, 59, 999);
  return max;
}

export function esFechaPasada(fecha: Date, ahora: Date): boolean {
  const f = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const a = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return f < a;
}

export function esDentroDeHorizonte(fecha: Date, ahora: Date): boolean {
  if (esFechaPasada(fecha, ahora)) return false;
  const max = horizonteMaximo(ahora);
  return fecha.getTime() <= max.getTime();
}

export interface BloqueoFranja {
  carroCompletoReservaId: string | null;
  portatilesOcupados: string[];
}

export function hayConflicto(bloqueo: BloqueoFranja | null, nueva: { tipo: string; portatilIds: string[] }): boolean {
  if (!bloqueo) return false;
  if (bloqueo.carroCompletoReservaId) return true;
  if (nueva.tipo === 'carro_completo') {
    return bloqueo.portatilesOcupados.length > 0;
  }
  return nueva.portatilIds.some((id) => bloqueo.portatilesOcupados.includes(id));
}

export function validarReservaInput(input: {
  carroId: string;
  tipo: string;
  portatilIds: string[];
  fecha: string;
  franjaId: string;
  observaciones?: string;
}): string[] {
  const errores: string[] = [];
  if (!input.carroId) errores.push('carroId obligatorio');
  if (input.tipo !== 'carro_completo' && input.tipo !== 'parcial') errores.push('tipo invÃ¡lido');
  if (input.tipo === 'parcial' && (!input.portatilIds || input.portatilIds.length === 0)) {
    errores.push('parcial requiere portÃ¡tiles');
  }
  if (input.tipo === 'carro_completo' && input.portatilIds && input.portatilIds.length > 0) {
    errores.push('carro completo no lleva portÃ¡tiles concretos');
  }
  if (!franjaReservable(input.franjaId)) errores.push('franja no reservable');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fecha)) errores.push('fecha invÃ¡lida');
  if (input.observaciones && input.observaciones.length > 300) errores.push('observaciones demasiado largas');
  return errores;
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
