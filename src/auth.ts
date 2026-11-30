// Autenticación por código de un solo uso (Pieza 2).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from './firebase';

const functions = getFunctions();

export async function solicitarCodigo(email: string): Promise<string> {
  const fn = httpsCallable(functions, 'requestOtp');
  const res: any = await fn({ email });
  return res.data?.message ?? 'Si tu correo está autorizado, recibirás un código en unos instantes.';
}

export async function verificarCodigo(email: string, code: string): Promise<{ role: string; uid: string }> {
  const fn = httpsCallable(functions, 'verifyOtp');
  const res: any = await fn({ email, code });
  const token = res.data?.token;
  if (!token) throw new Error('No se recibió token.');
  await signInWithCustomToken(auth, token);
  return { role: res.data.role, uid: res.data.uid };
}
