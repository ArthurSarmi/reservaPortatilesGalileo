// Cloud Functions — Reserva y Préstamo de Portátiles (IES Galileo)
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as crypto from 'node:crypto';
import * as nodemailer from 'nodemailer';
import { config } from './config';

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
