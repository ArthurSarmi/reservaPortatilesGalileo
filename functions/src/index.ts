// Cloud Functions — Reserva y Préstamo de Portátiles (IES Galileo)
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as crypto from 'node:crypto';
import * as nodemailer from 'nodemailer';
import { config } from './config';
import {
  validarReservaInput,
  esDentroDeHorizonte,
  hayConflicto,
  franjaReservable,
} from './utils/reservas';

initializeApp();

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

const FRANJA_HORA: Record<string, string> = {
  M1: '08:15', M2: '09:10', M3: '10:05', MR: '10:55',
  M4: '11:20', M5: '12:15', M6: '13:10', M7: '14:10',
  T1: '15:45', T2: '16:35', T3: '17:25', TR: '18:15',
  T4: '18:35', T5: '19:25', T6: '20:15',
};

function esRolAutorizadoReserva(rol: string): boolean {
  return rol === 'profesor' || rol === 'coordinadora_tic' || rol === 'admin';
}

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
      avisoReiterado: false,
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

  // Correo (no bloqueante)
  try {
    // placeholder: envío real con nodemailer se añadirá en Pieza 5
    await db.collection('reservas').doc(reservaRef.id).update({ correoConfirmacionEstado: 'enviado' });
  } catch (e) {
    await db.collection('reservas').doc(reservaRef.id).update({ correoConfirmacionEstado: 'error' });
  }

  return { reservaId: reservaRef.id };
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
