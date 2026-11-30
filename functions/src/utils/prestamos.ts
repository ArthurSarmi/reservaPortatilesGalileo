// Lógica pura de préstamos (Pieza 4).
export type EstadoDevolucion = 'optimas_condiciones' | 'pequenos_desperfectos' | 'no_apto';

export const ESTADOS_DEVOLUCION: EstadoDevolucion[] = [
  'optimas_condiciones',
  'pequenos_desperfectos',
  'no_apto',
];

export function estadoDevolucionValido(v: string): v is EstadoDevolucion {
  return (ESTADOS_DEVOLUCION as string[]).includes(v);
}

export function portatilEstadoTrasDevolucion(estado: EstadoDevolucion): 'disponible' | 'mantenimiento' {
  return estado === 'no_apto' ? 'mantenimiento' : 'disponible';
}

export function validarPrestamoInput(input: {
  portatilId: string;
  fechaInicio: string;
  fechaFin: string;
  alumnoNombre: string;
  curso: string;
  grupo: string;
  telefonoContacto: string;
}): string[] {
  const errores: string[] = [];
  if (!input.portatilId) errores.push('portatilId obligatorio');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fechaInicio)) errores.push('fechaInicio inválida');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fechaFin)) errores.push('fechaFin inválida');
  if (input.fechaInicio && input.fechaFin && input.fechaFin < input.fechaInicio) {
    errores.push('fechaFin anterior a fechaInicio');
  }
  if (!input.alumnoNombre?.trim()) errores.push('alumnoNombre obligatorio');
  if (!input.curso?.trim()) errores.push('curso obligatorio');
  if (!input.grupo?.trim()) errores.push('grupo obligatorio');
  if (!input.telefonoContacto?.trim()) errores.push('telefonoContacto obligatorio');
  return errores;
}
