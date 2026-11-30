import { describe, it, expect } from 'vitest';
import {
  horizonteMaximo,
  esFechaPasada,
  esDentroDeHorizonte,
  franjaPorCodigo,
  franjasReservables,
  validarReservaInput,
  hayConflicto,
} from '../../src/utils/reservas';

describe('reservas - horizonte temporal', () => {
  it('horizonte máximo es mismo día del mes siguiente', () => {
    const ahora = new Date(2026, 0, 15); // 15 enero
    const max = horizonteMaximo(ahora);
    expect(max.getFullYear()).toBe(2026);
    expect(max.getMonth()).toBe(1); // febrero
    expect(max.getDate()).toBe(15);
  });

  it('horizonte ajusta al último día si el mes siguiente es más corto', () => {
    const ahora = new Date(2026, 0, 31); // 31 enero -> febrero tiene 28
    const max = horizonteMaximo(ahora);
    expect(max.getMonth()).toBe(1);
    expect(max.getDate()).toBe(28);
  });

  it('fecha pasada se detecta', () => {
    const ahora = new Date(2026, 0, 15);
    const ayer = new Date(2026, 0, 14);
    expect(esFechaPasada(ayer, ahora)).toBe(true);
  });

  it('fecha dentro de horizonte se acepta', () => {
    const ahora = new Date(2026, 0, 15);
    const futura = new Date(2026, 1, 10);
    expect(esDentroDeHorizonte(futura, ahora)).toBe(true);
  });

  it('fecha fuera de horizonte (>1 mes) se rechaza', () => {
    const ahora = new Date(2026, 0, 15);
    const lejana = new Date(2026, 2, 1);
    expect(esDentroDeHorizonte(lejana, ahora)).toBe(false);
  });
});

describe('reservas - franjas', () => {
  it('franja comida no es reservable', () => {
    const comida = franjaPorCodigo('COMIDA');
    expect(comida?.reservable).toBe(false);
  });

  it('franjas reservables excluyen comida', () => {
    const reservables = franjasReservables();
    expect(reservables.find((f) => f.codigo === 'COMIDA')).toBeUndefined();
    expect(reservables.length).toBe(15);
  });
});

describe('reservas - validación de input', () => {
  it('rechaza carro completo con portátiles', () => {
    const errores = validarReservaInput({
      carroId: 'A',
      tipo: 'carro_completo',
      portatilIds: ['p1'],
      fecha: '2026-02-01',
      franjaId: 'M2',
    });
    expect(errores).toContain('carro completo no lleva portátiles concretos');
  });

  it('rechaza parcial sin portátiles', () => {
    const errores = validarReservaInput({
      carroId: 'A',
      tipo: 'parcial',
      portatilIds: [],
      fecha: '2026-02-01',
      franjaId: 'M2',
    });
    expect(errores).toContain('parcial requiere portátiles');
  });

  it('acepta reserva válida', () => {
    const errores = validarReservaInput({
      carroId: 'A',
      tipo: 'parcial',
      portatilIds: ['p1'],
      fecha: '2026-02-01',
      franjaId: 'M2',
      observaciones: 'ok',
    });
    expect(errores).toEqual([]);
  });
});

describe('reservas - conflictos de bloqueo', () => {
  it('carro completo choca si ya hay portátiles ocupados', () => {
    const bloqueo: any = { carroCompletoReservaId: null, portatilesOcupados: ['p1'] };
    expect(hayConflicto(bloqueo, { tipo: 'carro_completo', portatilIds: [] })).toBe(true);
  });

  it('parcial choca si algún portátil ya está ocupado', () => {
    const bloqueo: any = { carroCompletoReservaId: null, portatilesOcupados: ['p1'] };
    expect(hayConflicto(bloqueo, { tipo: 'parcial', portatilIds: ['p1', 'p2'] })).toBe(true);
    expect(hayConflicto(bloqueo, { tipo: 'parcial', portatilIds: ['p2'] })).toBe(false);
  });

  it('cualquier reserva choca si ya hay carro completo', () => {
    const bloqueo: any = { carroCompletoReservaId: 'r1', portatilesOcupados: [] };
    expect(hayConflicto(bloqueo, { tipo: 'parcial', portatilIds: ['p2'] })).toBe(true);
  });

  it('sin bloqueo no hay conflicto', () => {
    expect(hayConflicto(null as any, { tipo: 'parcial', portatilIds: ['p1'] })).toBe(false);
  });
});
