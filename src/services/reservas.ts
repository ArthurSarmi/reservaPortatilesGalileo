// Servicio de reservas (Pieza 3).
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';

const functions = getFunctions();

export interface ReservaDoc {
  id: string;
  profesorUid: string;
  carroId: string;
  carroCodigo: string;
  tipo: 'carro_completo' | 'parcial';
  portatilIds: string[];
  fecha: string;
  franjaId: string;
  estado: string;
  observaciones: string;
}

export async function crearReserva(data: {
  carroId: string;
  tipo: 'carro_completo' | 'parcial';
  portatilIds: string[];
  fecha: string;
  franjaId: string;
  observaciones?: string;
}): Promise<string> {
  const fn = httpsCallable(functions, 'crearReserva');
  const res: any = await fn(data);
  return res.data?.reservaId;
}

export async function cancelarReserva(reservaId: string): Promise<void> {
  const fn = httpsCallable(functions, 'cancelarReserva');
  await fn({ reservaId });
}

export async function listarMisReservas(uid: string): Promise<ReservaDoc[]> {
  const q = query(
    collection(db, 'reservas'),
    where('profesorUid', '==', uid),
    orderBy('fecha', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReservaDoc, 'id'>) }));
}
