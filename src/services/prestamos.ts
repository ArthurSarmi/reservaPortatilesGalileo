// Servicio de préstamos (Pieza 4).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';

const functions = getFunctions();

export interface PrestamoDoc {
  id: string;
  portatilId: string;
  portatilNombre: string;
  carroId: string;
  alumnoNombre?: string;
  curso: string;
  grupo: string;
  telefonoContacto?: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  estadoDevolucion?: string | null;
  notas?: string;
}

export async function crearPrestamo(data: {
  portatilId: string;
  fechaInicio: string;
  fechaFin: string;
  alumnoNombre: string;
  curso: string;
  grupo: string;
  telefonoContacto: string;
  notas?: string;
}): Promise<string> {
  const fn = httpsCallable(functions, 'crearPrestamo');
  const res: any = await fn(data);
  return res.data?.prestamoId;
}

export async function devolverPrestamo(prestamoId: string, estadoDevolucion: string, notas?: string): Promise<void> {
  const fn = httpsCallable(functions, 'devolverPrestamo');
  await fn({ prestamoId, estadoDevolucion, notas });
}

export async function listarPrestamos(): Promise<PrestamoDoc[]> {
  const q = query(collection(db, 'prestamos'), orderBy('creadoEn', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PrestamoDoc, 'id'>) }));
}
