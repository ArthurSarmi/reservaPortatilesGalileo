// Cloud Functions — Reserva y Préstamo de Portátiles (IES Galileo)
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as crypto from 'node:crypto';
import * as nodemailer from 'nodemailer';
import { config } from './config';
import { escapeHtml } from './utils/escapeHtml';
import {
  validarReservaInput,
  esDentroDeHorizonte,
  hayConflicto,
  franjaReservable,
} from './utils/reservas';
import { generarCorreoConfirmacion } from './utils/correo';
import { avisoUsoReiterado, bloqueoQuintaSemana } from './utils/reservas';
import {
  validarPrestamoInput,
  estadoDevolucionValido,
  portatilEstadoTrasDevolucion,
} from './utils/prestamos';

initializeApp();
const FRANJA_HORA: Record<string, string> = {
  M1: '08:15', M2: '09:10', M3: '10:05', MR: '10:55',
  M4: '11:20', M5: '12:15', M6: '13:10', M7: '14:10',
  T1: '15:45', T2: '16:35', T3: '17:25', TR: '18:15',
  T4: '18:35', T5: '19:25', T6: '20:15',
};

function esRolAutorizadoReserva(rol: string): boolean {
  return rol === 'profesor' || rol === 'coordinadora_tic' || rol === 'admin';
}


const db = getFirestore();

function hashEmail(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

function hashCode(code: string, salt: string): string {
  return crypto.createHash('sha256').update(salt + code).digest('hex');
}

function generateCode(length: number): string {
  const max = 10 ** length;
  return String(crypto.randomInt(0, max)).padStart(length, '0');
}

async function sendMail(to: string, subject: string, html: string): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: false,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  await transporter.sendMail({
    from: config.smtp.from,
    to,
    subject,
    html,
  });
}

export const requestOtp = onCall(async (request) => {
  const email = String(request.data?.email ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    // Respuesta idéntica para no revelar existencia
    return { message: 'Si tu correo está autorizado, recibirás un código en unos instantes.' };
  }

  // Buscar usuario activo
  const usersSnap = await db.collection('usuarios').where('email', '==', email).limit(1).get();
  const userDoc = usersSnap.empty ? null : usersSnap.docs[0];

  if (!userDoc || userDoc.data()?.activo !== true) {
    // No revelar existencia
    return { message: 'Si tu correo está autorizado, recibirás un código en unos instantes.' };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const code = generateCode(config.otp.codeLength);
  const codeHash = hashCode(code, salt);
  const now = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(now.toMillis() + config.otp.expiryMinutes * 60 * 1000);

  const emailHash = hashEmail(email);
  await db.collection('auth_otps').doc(emailHash).set({
    email,
    codeHash: `${salt}:${codeHash}`,
    expiresAt,
    attempts: 0,
    used: false,
    createdAt: now,
    uid: userDoc.id,
  });

  try {
    await sendMail(
      email,
      'Código de acceso — Reserva de Portátiles IES Galileo',
      `<p>Tu código de acceso es: <strong>${code}</strong></p>
       <p>Caduca en ${config.otp.expiryMinutes} minutos. No lo compartas con nadie.</p>`
    );
  } catch (err) {
    // La reserva/OTP se conserva; se marca error pero no se revela
    console.error('Error enviando correo OTP:', err);
  }

  return { message: 'Si tu correo está autorizado, recibirás un código en unos instantes.' };
});

export const verifyOtp = onCall(async (request) => {
  const email = String(request.data?.email ?? '').trim().toLowerCase();
  const code = String(request.data?.code ?? '').trim();

  if (!email || !code) {
    throw new HttpsError('invalid-argument', 'Correo y código son obligatorios.');
  }

  const emailHash = hashEmail(email);
  const otpRef = db.collection('auth_otps').doc(emailHash);
  const otpSnap = await otpRef.get();

  if (!otpSnap.exists) {
    throw new HttpsError('not-found', 'Código inválido o caducado.');
  }

  const otp = otpSnap.data()!;
  if (otp.used === true) {
    throw new HttpsError('failed-precondition', 'El código ya fue utilizado.');
  }

  const now = Timestamp.now();
  if (otp.expiresAt.toMillis() < now.toMillis()) {
    throw new HttpsError('deadline-exceeded', 'El código ha caducado.');
  }

  if ((otp.attempts ?? 0) >= config.otp.maxAttempts) {
    throw new HttpsError('resource-exhausted', 'Demasiados intentos fallidos.');
  }

  const [salt, storedHash] = String(otp.codeHash).split(':');
  const inputHash = hashCode(code, salt);

  if (inputHash !== storedHash) {
    await otpRef.update({ attempts: FieldValue.increment(1) });
    throw new HttpsError('permission-denied', 'Código incorrecto.');
  }

  // Marcar como usado
  await otpRef.update({ used: true });

  const uid = otp.uid;
  const userSnap = await db.collection('usuarios').doc(uid).get();
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'Usuario no encontrado.');
  }
  const userData = userSnap.data()!;
  if (userData.activo !== true) {
    throw new HttpsError('permission-denied', 'Usuario inactivo.');
  }

  const role = userData.rol;
  const customToken = await getAuth().createCustomToken(uid, { role });

  return { token: customToken, role, uid };
});

export const healthCheck = onCall(async () => {
  return { status: 'ok', fase: 'pieza2' };
});


export const crearReserva = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login requerido.');
  const uid = request.auth.uid;
  const userSnap = await db.collection('usuarios').doc(uid).get();
  if (!userSnap.exists || userSnap.data()?.activo !== true) {
    throw new HttpsError('permission-denied', 'Usuario inactivo o no autorizado.');
  }
  const userData = userSnap.data()!;
  if (!esRolAutorizadoReserva(userData.rol)) {
    throw new HttpsError('permission-denied', 'Rol no autorizado para reservar.');
  }

  const data = request.data || {};
  const errores = validarReservaInput(data);
  if (errores.length > 0) {
    throw new HttpsError('invalid-argument', errores.join('; '));
  }
  if (!franjaReservable(data.franjaId)) {
    throw new HttpsError('invalid-argument', 'Franja no reservable.');
  }

  const fechaStr: string = data.fecha;
  const [y, m, d] = fechaStr.split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  const ahora = new Date();
  if (!esDentroDeHorizonte(fecha, ahora)) {
    throw new HttpsError('failed-precondition', 'Fecha fuera del horizonte de reserva (máx. 1 mes).');
  }

  const carroSnap = await db.collection('carros').doc(data.carroId).get();
  if (!carroSnap.exists) throw new HttpsError('not-found', 'Carro no existe.');
  const carro = carroSnap.data()!;
  if (!carro.activo) throw new HttpsError('failed-precondition', 'Carro inactivo.');
  if (carro.modo !== 'reserva' && carro.modo !== 'ambos') {
    throw new HttpsError('failed-precondition', 'El carro no permite reservas.');
  }

  const portatilIds: string[] = data.portatilIds || [];
  if (data.tipo === 'parcial') {
    for (const pid of portatilIds) {
      const pSnap = await db.collection('portatiles').doc(pid).get();
      if (!pSnap.exists) throw new HttpsError('not-found', `Portátil ${pid} no existe.`);
      const p = pSnap.data()!;
      if (p.estado !== 'disponible') {
        throw new HttpsError('failed-precondition', `Portátil ${pid} no disponible.`);
      }
      if (p.carroId !== data.carroId) {
        throw new HttpsError('invalid-argument', `Portátil ${pid} no pertenece al carro.`);
      }
    }
  } else {
    const ptsSnap = await db.collection('portatiles').where('carroId', '==', data.carroId).get();
    const disponibles = ptsSnap.docs.filter((p) => p.data().estado === 'disponible');
    if (disponibles.length === 0) {
      throw new HttpsError('failed-precondition', 'No hay portátiles disponibles en el carro.');
    }
  }

  // Historial para aviso/bloqueo de uso reiterado (mismo día y franja)
  const histSnap = await db.collection('reservas')
    .where('profesorUid', '==', uid)
    .where('franjaId', '==', data.franjaId)
    .get();
  const previas = histSnap.docs
    .filter((doc) => doc.data().estado !== 'cancelada')
    .map((doc) => ({ fecha: doc.data().fecha, franjaId: doc.data().franjaId }));

  if (bloqueoQuintaSemana(previas, fechaStr, data.franjaId)) {
    throw new HttpsError('failed-precondition', 'Bloqueado: 5.ª semana consecutiva en el mismo hueco.');
  }
  const aviso = avisoUsoReiterado(previas, fechaStr, data.franjaId);

  const bloqueoId = `${fechaStr}_${data.franjaId}_${data.carroId}`;
  const bloqueoRef = db.collection('bloqueos_franja').doc(bloqueoId);
  const reservaRef = db.collection('reservas').doc();

  await db.runTransaction(async (tx) => {
    const bloqueoSnap = await tx.get(bloqueoRef);
    const bloqueo = bloqueoSnap.exists ? (bloqueoSnap.data() as any) : null;
    const nueva = { tipo: data.tipo, portatilIds };
    if (hayConflicto(bloqueo, nueva)) {
      throw new HttpsError('already-exists', 'Conflicto: el hueco o los portátiles ya están ocupados.');
    }

    tx.set(reservaRef, {
      profesorUid: uid,
      profesorEmail: userData.email,
      profesorNombre: userData.nombre,
      carroId: data.carroId,
      carroCodigo: carro.codigo,
      tipo: data.tipo,
      portatilIds: data.tipo === 'carro_completo' ? [] : portatilIds,
      fecha: fechaStr,
      franjaId: data.franjaId,
      inicioIso: `${fechaStr}T${FRANJA_HORA[data.franjaId] || '00:00'}:00`,
      diaSemana: fecha.getDay(),
      estado: 'confirmada',
      avisoReiterado: aviso,
      observaciones: (data.observaciones || '').trim().slice(0, 300),
      qrToken: crypto.randomBytes(16).toString('hex'),
      recogidaEn: null,
      devueltaEn: null,
      incidenciaDevolucion: null,
      correoConfirmacionEstado: 'pendiente',
      recordatorio24hEnviado: false,
      creadoEn: FieldValue.serverTimestamp(),
      actualizadoEn: FieldValue.serverTimestamp(),
    });

    const ocupados = data.tipo === 'carro_completo'
      ? (bloqueo?.portatilesOcupados || [])
      : Array.from(new Set([...(bloqueo?.portatilesOcupados || []), ...portatilIds]));
    const carroCompletoId = data.tipo === 'carro_completo'
      ? reservaRef.id
      : (bloqueo?.carroCompletoReservaId || null);

    tx.set(bloqueoRef, {
      fecha: fechaStr,
      franjaId: data.franjaId,
      carroId: data.carroId,
      carroCompletoReservaId: carroCompletoId,
      portatilesOcupados: ocupados,
    }, { merge: true });
  });

  // Correo de confirmación (no bloqueante)
  try {
    const html = generarCorreoConfirmacion({
      profesorNombre: userData.nombre,
      carroCodigo: carro.codigo,
      carroNombre: carro.nombre,
      fecha: fechaStr,
      franjaEtiqueta: data.franjaId,
      tipo: data.tipo === 'carro_completo' ? 'Carro completo' : 'Portátiles sueltos',
      observaciones: (data.observaciones || '').trim().slice(0, 300),
    });
    const transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: false,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
    await transporter.sendMail({
      from: config.smtp.from,
      to: userData.email,
      subject: 'Confirmación de reserva — IES Galileo',
      html,
    });
    await db.collection('reservas').doc(reservaRef.id).update({ correoConfirmacionEstado: 'enviado' });
  } catch (e) {
    console.error('Error enviando correo de confirmación:', e);
    await db.collection('reservas').doc(reservaRef.id).update({ correoConfirmacionEstado: 'error' });
  }

  return { reservaId: reservaRef.id, avisoReiterado: aviso };
});


export const cancelarReserva = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login requerido.');
  const uid = request.auth.uid;
  const userSnap = await db.collection('usuarios').doc(uid).get();
  if (!userSnap.exists || userSnap.data()?.activo !== true) {
    throw new HttpsError('permission-denied', 'Usuario inactivo.');
  }
  const userData = userSnap.data()!;
  const rol = userData.rol;
  const esTic = rol === 'coordinadora_tic' || rol === 'admin';

  const reservaId = String(request.data?.reservaId ?? '');
  if (!reservaId) throw new HttpsError('invalid-argument', 'reservaId obligatorio.');
  const reservaRef = db.collection('reservas').doc(reservaId);
  const reservaSnap = await reservaRef.get();
  if (!reservaSnap.exists) throw new HttpsError('not-found', 'Reserva no encontrada.');
  const r = reservaSnap.data()!;
  if (r.profesorUid !== uid && !esTic) {
    throw new HttpsError('permission-denied', 'No puedes cancelar esta reserva.');
  }
  if (r.estado !== 'confirmada') {
    throw new HttpsError('failed-precondition', 'La reserva no está confirmada.');
  }

  const inicio = new Date(r.inicioIso);
  const ahora = new Date();
  const diffMin = (inicio.getTime() - ahora.getTime()) / 60000;
  if (diffMin < 60) {
    throw new HttpsError('failed-precondition', 'No se puede cancelar con menos de 60 minutos de antelación.');
  }

  const bloqueoId = `${r.fecha}_${r.franjaId}_${r.carroId}`;
  const bloqueoRef = db.collection('bloqueos_franja').doc(bloqueoId);

  await db.runTransaction(async (tx) => {
    tx.update(reservaRef, { estado: 'cancelada', actualizadoEn: FieldValue.serverTimestamp() });

    const bloqueoSnap = await tx.get(bloqueoRef);
    if (bloqueoSnap.exists) {
      const b = bloqueoSnap.data() as any;
      if (r.tipo === 'carro_completo') {
        tx.update(bloqueoRef, { carroCompletoReservaId: null });
      } else {
        const nuevos = (b.portatilesOcupados || []).filter((id: string) => !r.portatilIds.includes(id));
        tx.update(bloqueoRef, { portatilesOcupados: nuevos });
      }
    }
  });

  return { ok: true };
});

function esTicORol(rol: string): boolean {
  return rol === 'coordinadora_tic' || rol === 'admin';
}

export const crearPrestamo = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login requerido.');
  const uid = request.auth.uid;
  const userSnap = await db.collection('usuarios').doc(uid).get();
  if (!userSnap.exists || userSnap.data()?.activo !== true) {
    throw new HttpsError('permission-denied', 'Usuario inactivo.');
  }
  const userData = userSnap.data()!;
  if (!esTicORol(userData.rol)) {
    throw new HttpsError('permission-denied', 'Solo coordinadora TIC o admin pueden prestar.');
  }

  const data = request.data || {};
  const errores = validarPrestamoInput(data);
  if (errores.length > 0) throw new HttpsError('invalid-argument', errores.join('; '));

  const portatilSnap = await db.collection('portatiles').doc(data.portatilId).get();
  if (!portatilSnap.exists) throw new HttpsError('not-found', 'Portátil no existe.');
  const portatil = portatilSnap.data()!;
  if (portatil.estado !== 'disponible') {
    throw new HttpsError('failed-precondition', 'Portátil no disponible.');
  }
  const carroSnap = await db.collection('carros').doc(portatil.carroId).get();
  if (!carroSnap.exists) throw new HttpsError('not-found', 'Carro no existe.');
  const carro = carroSnap.data()!;
  if (carro.modo !== 'prestamo' && carro.modo !== 'ambos') {
    throw new HttpsError('failed-precondition', 'El carro no permite préstamos.');
  }

  const prestamoRef = db.collection('prestamos').doc();
  await db.runTransaction(async (tx) => {
    const pSnap = await tx.get(db.collection('portatiles').doc(data.portatilId));
    if (!pSnap.exists || pSnap.data()?.estado !== 'disponible') {
      throw new HttpsError('failed-precondition', 'Portátil ya no disponible.');
    }
    tx.update(db.collection('portatiles').doc(data.portatilId), {
      estado: 'prestado',
      actualizadoEn: FieldValue.serverTimestamp(),
    });
    tx.set(prestamoRef, {
      portatilId: data.portatilId,
      portatilNombre: portatil.nombre,
      carroId: portatil.carroId,
      alumnoNombre: String(data.alumnoNombre).trim(),
      curso: String(data.curso).trim(),
      grupo: String(data.grupo).trim(),
      telefonoContacto: String(data.telefonoContacto).trim(),
      fechaInicio: data.fechaInicio,
      fechaFin: data.fechaFin,
      estado: 'activo',
      estadoDevolucion: null,
      notas: String(data.notas || '').trim().slice(0, 300),
      aviso48hEnviado: false,
      creadoPorUid: uid,
      creadoEn: FieldValue.serverTimestamp(),
      devueltoEn: null,
    });
  });

  return { prestamoId: prestamoRef.id };
});

export const devolverPrestamo = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login requerido.');
  const uid = request.auth.uid;
  const userSnap = await db.collection('usuarios').doc(uid).get();
  if (!userSnap.exists || userSnap.data()?.activo !== true) {
    throw new HttpsError('permission-denied', 'Usuario inactivo.');
  }
  if (!esTicORol(userSnap.data()!.rol)) {
    throw new HttpsError('permission-denied', 'Solo coordinadora TIC o admin pueden devolver.');
  }

  const prestamoId = String(request.data?.prestamoId ?? '');
  const estadoDevolucion = String(request.data?.estadoDevolucion ?? '');
  if (!prestamoId) throw new HttpsError('invalid-argument', 'prestamoId obligatorio.');
  if (!estadoDevolucionValido(estadoDevolucion)) {
    throw new HttpsError('invalid-argument', 'estadoDevolucion inválido.');
  }

  const prestamoRef = db.collection('prestamos').doc(prestamoId);
  const prestamoSnap = await prestamoRef.get();
  if (!prestamoSnap.exists) throw new HttpsError('not-found', 'Préstamo no encontrado.');
  const prestamo = prestamoSnap.data()!;
  if (prestamo.estado !== 'activo') {
    throw new HttpsError('failed-precondition', 'El préstamo no está activo.');
  }

  const nuevoEstadoPortatil = portatilEstadoTrasDevolucion(estadoDevolucion as any);

  await db.runTransaction(async (tx) => {
    tx.update(prestamoRef, {
      estado: 'devuelto',
      estadoDevolucion,
      notas: String(request.data?.notas || prestamo.notas || '').trim().slice(0, 300),
      devueltoEn: FieldValue.serverTimestamp(),
      // Purga RGPD: borrar datos personales del menor
      alumnoNombre: FieldValue.delete(),
      telefonoContacto: FieldValue.delete(),
    });
    tx.update(db.collection('portatiles').doc(prestamo.portatilId), {
      estado: nuevoEstadoPortatil,
      actualizadoEn: FieldValue.serverTimestamp(),
    });
  });

  return { ok: true, estadoPortatil: nuevoEstadoPortatil };
});

export const recogerReserva = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login requerido.');
  const uid = request.auth.uid;
  const reservaId = String(request.data?.reservaId ?? '');
  const qrToken = String(request.data?.qrToken ?? '');
  if (!reservaId) throw new HttpsError('invalid-argument', 'reservaId obligatorio.');

  const reservaRef = db.collection('reservas').doc(reservaId);
  const reservaSnap = await reservaRef.get();
  if (!reservaSnap.exists) throw new HttpsError('not-found', 'Reserva no encontrada.');
  const r = reservaSnap.data()!;
  if (r.profesorUid !== uid && !(userDataIsTic(uid))) {
    // check tic
  }
  // verify token
  if (qrToken && r.qrToken !== qrToken) {
    throw new HttpsError('permission-denied', 'Token QR inválido.');
  }
  if (r.estado !== 'confirmada') {
    throw new HttpsError('failed-precondition', 'La reserva no está confirmada.');
  }

  const inicio = new Date(r.inicioIso);
  const ahora = new Date();
  const diffMin = (ahora.getTime() - inicio.getTime()) / 60000;
  // válido desde 10 min antes hasta 15 min después
  if (diffMin < -10 || diffMin > 15) {
    throw new HttpsError('failed-precondition', 'Fuera de la ventana de recogida (10 min antes a 15 min después).');
  }

  await reservaRef.update({
    estado: 'recogida',
    recogidaEn: FieldValue.serverTimestamp(),
    actualizadoEn: FieldValue.serverTimestamp(),
  });

  return { ok: true };
});

export const devolverReserva = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login requerido.');
  const uid = request.auth.uid;
  const userSnap = await db.collection('usuarios').doc(uid).get();
  if (!userSnap.exists || userSnap.data()?.activo !== true) {
    throw new HttpsError('permission-denied', 'Usuario inactivo.');
  }
  const reservaId = String(request.data?.reservaId ?? '');
  const estado = String(request.data?.estado ?? 'todo_correcto');
  if (!reservaId) throw new HttpsError('invalid-argument', 'reservaId obligatorio.');

  const reservaRef = db.collection('reservas').doc(reservaId);
  const reservaSnap = await reservaRef.get();
  if (!reservaSnap.exists) throw new HttpsError('not-found', 'Reserva no encontrada.');
  const r = reservaSnap.data()!;
  if (r.profesorUid !== uid && !(userSnap.data()!.rol === 'coordinadora_tic' || userSnap.data()!.rol === 'admin')) {
    throw new HttpsError('permission-denied', 'No autorizado.');
  }
  if (r.estado !== 'recogida') {
    throw new HttpsError('failed-precondition', 'La reserva no está recogida.');
  }

  await reservaRef.update({
    estado: 'devuelta',
    devueltaEn: FieldValue.serverTimestamp(),
    incidenciaDevolucion: estado === 'todo_correcto' ? null : String(request.data?.incidencia || ''),
    actualizadoEn: FieldValue.serverTimestamp(),
  });

  return { ok: true };
});

function userDataIsTic(uid: string): boolean {
  return false;
}

export const liberarNoPresentados = onSchedule('every 5 minutes', async () => {
  const ahora = new Date();
  const snap = await db.collection('reservas').where('estado', '==', 'confirmada').get();
  for (const doc of snap.docs) {
    const r = doc.data();
    const inicio = new Date(r.inicioIso);
    const diffMin = (ahora.getTime() - inicio.getTime()) / 60000;
    if (diffMin >= 15) {
      await doc.ref.update({ estado: 'no_presentado', actualizadoEn: FieldValue.serverTimestamp() });
      const bloqueoId = `${r.fecha}_${r.franjaId}_${r.carroId}`;
      const bloqueoRef = db.collection('bloqueos_franja').doc(bloqueoId);
      const bSnap = await bloqueoRef.get();
      if (bSnap.exists) {
        const b = bSnap.data() as any;
        if (r.tipo === 'carro_completo') {
          await bloqueoRef.update({ carroCompletoReservaId: null });
        } else {
          const nuevos = (b.portatilesOcupados || []).filter((id: string) => !r.portatilIds.includes(id));
          await bloqueoRef.update({ portatilesOcupados: nuevos });
        }
      }
    }
  }
});

export const recordatorios24h = onSchedule('every 1 hours', async () => {
  const ahora = new Date();
  const manana = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);
  const desde = new Date(manana.getTime() - 60 * 60 * 1000);
  const hasta = new Date(manana.getTime() + 60 * 60 * 1000);
  const snap = await db.collection('reservas').where('estado', '==', 'confirmada').get();
  for (const doc of snap.docs) {
    const r = doc.data();
    if (r.recordatorio24hEnviado === true) continue;
    const inicio = new Date(r.inicioIso);
    if (inicio.getTime() >= desde.getTime() && inicio.getTime() <= hasta.getTime()) {
      try {
        const transporter = nodemailer.createTransport({
          host: config.smtp.host,
          port: config.smtp.port,
          secure: false,
          auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
        });
        await transporter.sendMail({
          from: config.smtp.from,
          to: r.profesorEmail,
          subject: 'Recordatorio: reserva mañana — IES Galileo',
          html: generarCorreoConfirmacion({
            profesorNombre: r.profesorNombre,
            carroCodigo: r.carroCodigo,
            carroNombre: r.carroId,
            fecha: r.fecha,
            franjaEtiqueta: r.franjaId,
            tipo: r.tipo === 'carro_completo' ? 'Carro completo' : 'Portátiles sueltos',
            observaciones: r.observaciones,
          }),
        });
        await doc.ref.update({ recordatorio24hEnviado: true });
      } catch (e) {
        console.error('Error recordatorio 24h:', e);
      }
    }
  }
});

export const avisoPrestamos48h = onSchedule('every 1 hours', async () => {
  const ahora = new Date();
  const en48 = new Date(ahora.getTime() + 48 * 60 * 60 * 1000);
  const desde = new Date(en48.getTime() - 60 * 60 * 1000);
  const hasta = new Date(en48.getTime() + 60 * 60 * 1000);
  const snap = await db.collection('prestamos').where('estado', '==', 'activo').get();
  for (const doc of snap.docs) {
    const p = doc.data();
    if (p.aviso48hEnviado === true) continue;
    const fin = new Date(p.fechaFin + 'T00:00:00');
    if (fin.getTime() >= desde.getTime() && fin.getTime() <= hasta.getTime()) {
      try {
        const transporter = nodemailer.createTransport({
          host: config.smtp.host,
          port: config.smtp.port,
          secure: false,
          auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
        });
        await transporter.sendMail({
          from: config.smtp.from,
          to: 'coordinadora@ejemplo.invalid',
          subject: 'Aviso: préstamo próximo a vencer — IES Galileo',
          html: `<p>El préstamo del portátil ${escapeHtml(p.portatilNombre)} (alumno ${escapeHtml(p.curso)}/${escapeHtml(p.grupo)}) vence el ${escapeHtml(p.fechaFin)}.</p>`,
        });
        await doc.ref.update({ aviso48hEnviado: true });
      } catch (e) {
        console.error('Error aviso 48h:', e);
      }
    }
  }
});
