import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

let testEnv: any;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-reserva-portatiles',
    firestore: {
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
      host: 'localhost',
      port: 8080,
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

describe('rules - carros/portatiles', () => {
  it('profesor puede leer carros', async () => {
    const ctx = testEnv.authenticatedContext('prof1', { role: 'profesor' });
    const db = ctx.firestore();
    await assertSucceeds(db.collection('carros').get());
  });

  it('profesor no puede crear carros', async () => {
    const ctx = testEnv.authenticatedContext('prof1', { role: 'profesor' });
    const db = ctx.firestore();
    await assertFails(db.collection('carros').add({ codigo: 'D', nombre: 'X', modo: 'reserva', activo: true, orden: 99 }));
  });

  it('TIC puede crear carros', async () => {
    const ctx = testEnv.authenticatedContext('tic1', { role: 'coordinadora_tic' });
    const db = ctx.firestore();
    await assertSucceeds(db.collection('carros').add({ codigo: 'D', nombre: 'X', modo: 'reserva', activo: true, orden: 99 }));
  });

  it('no autenticado no puede leer carros', async () => {
    const ctx = testEnv.unauthenticatedContext();
    const db = ctx.firestore();
    await assertFails(db.collection('carros').get());
  });
});

describe('rules - auth_otps', () => {
  it('cliente no puede leer auth_otps', async () => {
    const ctx = testEnv.authenticatedContext('admin1', { role: 'admin' });
    const db = ctx.firestore();
    await assertFails(db.collection('auth_otps').doc('x').get());
  });

  it('cliente no puede escribir auth_otps', async () => {
    const ctx = testEnv.authenticatedContext('admin1', { role: 'admin' });
    const db = ctx.firestore();
    await assertFails(db.collection('auth_otps').doc('x').set({ email: 'a@b.com' }));
  });
});

describe('rules - reservas', () => {
  it('propietario puede leer su reserva', async () => {
    // seed con admin (bypass rules) via testEnv.withSecurityRulesDisabled
    await testEnv.withSecurityRulesDisabled(async (ctx: any) => {
      const db = ctx.firestore();
      await db.collection('reservas').doc('r1').set({ profesorUid: 'prof1', estado: 'confirmada' });
    });
    const ctx = testEnv.authenticatedContext('prof1', { role: 'profesor' });
    const db = ctx.firestore();
    await assertSucceeds(db.collection('reservas').doc('r1').get());
  });

  it('otro profesor no puede leer la reserva', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx: any) => {
      const db = ctx.firestore();
      await db.collection('reservas').doc('r2').set({ profesorUid: 'prof1', estado: 'confirmada' });
    });
    const ctx = testEnv.authenticatedContext('prof2', { role: 'profesor' });
    const db = ctx.firestore();
    await assertFails(db.collection('reservas').doc('r2').get());
  });

  it('cliente no puede crear reservas', async () => {
    const ctx = testEnv.authenticatedContext('prof1', { role: 'profesor' });
    const db = ctx.firestore();
    await assertFails(db.collection('reservas').add({ profesorUid: 'prof1', estado: 'confirmada' }));
  });
});

describe('rules - prestamos', () => {
  it('profesor no puede leer préstamos', async () => {
    const ctx = testEnv.authenticatedContext('prof1', { role: 'profesor' });
    const db = ctx.firestore();
    await assertFails(db.collection('prestamos').get());
  });

  it('TIC puede leer préstamos', async () => {
    const ctx = testEnv.authenticatedContext('tic1', { role: 'coordinadora_tic' });
    const db = ctx.firestore();
    await assertSucceeds(db.collection('prestamos').get());
  });

  it('cliente no puede crear préstamos', async () => {
    const ctx = testEnv.authenticatedContext('tic1', { role: 'coordinadora_tic' });
    const db = ctx.firestore();
    await assertFails(db.collection('prestamos').add({ portatilId: 'p1', estado: 'activo' }));
  });
});
