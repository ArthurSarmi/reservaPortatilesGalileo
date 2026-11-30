import { describe, it, expect } from 'vitest';
import {
  parseInventarioCsv,
  esPortatilReservable,
  esPortatilPrestable,
  carroPermiteReserva,
  carroPermitePrestamo,
  modoValido,
  estadoValido,
} from '../../src/utils/inventario';

const CSV_MINI = `carro,nombre,numero_serie,numero_educa,notas
A,BIBLIO 1,SERIE1,EDU1,
A,BIBLIO 2,SERIE2,,sin EDUCA
C,MÚSICA 1,,,incompleto
`;

describe('inventario - funciones puras', () => {
  it('parsea carros únicos y portátiles', () => {
    const { carros, portatiles } = parseInventarioCsv(CSV_MINI);
    expect(carros.map((c) => c.codigo)).toEqual(['A', 'C']);
    expect(portatiles).toHaveLength(3);
  });

  it('genera avisos de campos incompletos', () => {
    const { avisos } = parseInventarioCsv(CSV_MINI);
    expect(avisos).toHaveLength(2);
    expect(avisos.find((a) => a.nombre === 'BIBLIO 2')?.campo).toBe('numeroEduca');
    expect(avisos.find((a) => a.nombre === 'MÚSICA 1')?.campo).toBe('ambos');
  });

  it('asigna modo ambos al carro A y reserva a C', () => {
    const { carros } = parseInventarioCsv(CSV_MINI);
    expect(carros.find((c) => c.codigo === 'A')?.modo).toBe('ambos');
    expect(carros.find((c) => c.codigo === 'C')?.modo).toBe('reserva');
  });

  it('estado disponible es reservable y prestable', () => {
    expect(esPortatilReservable('disponible')).toBe(true);
    expect(esPortatilPrestable('disponible')).toBe(true);
    expect(esPortatilReservable('mantenimiento')).toBe(false);
    expect(esPortatilPrestable('prestado')).toBe(false);
  });

  it('permisos de modo de carro', () => {
    expect(carroPermiteReserva('ambos')).toBe(true);
    expect(carroPermiteReserva('prestamo')).toBe(false);
    expect(carroPermitePrestamo('ambos')).toBe(true);
    expect(carroPermitePrestamo('reserva')).toBe(false);
  });

  it('valida modos y estados', () => {
    expect(modoValido('ambos')).toBe(true);
    expect(modoValido('foo')).toBe(false);
    expect(estadoValido('mantenimiento')).toBe(true);
    expect(estadoValido('foo')).toBe(false);
  });

  it('carga inicial real: 3 carros y 55 portátiles con avisos', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const csv = fs.readFileSync(
      path.resolve(process.cwd(), 'data/inventario_inicial.csv'),
      'utf8'
    );
    const { carros, portatiles, avisos } = parseInventarioCsv(csv);
    expect(carros).toHaveLength(3);
    expect(portatiles).toHaveLength(55);
    // A: 9 sin EDUCA; C: 9 sin serie (algunos también sin EDUCA); B9 EDUCA incompleto
    expect(avisos.length).toBeGreaterThanOrEqual(18);
  });
});
