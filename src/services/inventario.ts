// Acceso a inventario en Firestore (Pieza 1).
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';

export interface CarroDoc {
  codigo: string;
  nombre: string;
  modo: 'reserva' | 'prestamo' | 'ambos';
  activo: boolean;
  orden: number;
}

export interface PortatilDoc {
  id: string;
  carroId: string;
  nombre: string;
  numeroSerie: string;
  numeroEduca: string;
  estado: 'disponible' | 'prestado' | 'mantenimiento';
  notas: string;
}

export async function listarCarros(): Promise<CarroDoc[]> {
  const snap = await getDocs(collection(db, 'carros'));
  return snap.docs.map((d) => d.data() as CarroDoc).sort((a, b) => a.orden - b.orden);
}

export async function listarPortatiles(): Promise<PortatilDoc[]> {
  const snap = await getDocs(collection(db, 'portatiles'));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PortatilDoc, 'id'>) }));
}

export function suscribirCarros(cb: (carros: CarroDoc[]) => void): Unsubscribe {
  return onSnapshot(collection(db, 'carros'), (snap) => {
    const carros = snap.docs.map((d) => d.data() as CarroDoc).sort((a, b) => a.orden - b.orden);
    cb(carros);
  });
}

export function suscribirPortatiles(cb: (portatiles: PortatilDoc[]) => void): Unsubscribe {
  return onSnapshot(collection(db, 'portatiles'), (snap) => {
    const portatiles = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PortatilDoc, 'id'>) }));
    cb(portatiles);
  });
}

export async function cambiarEstadoPortatil(id: string, estado: PortatilDoc['estado']): Promise<void> {
  await updateDoc(doc(db, 'portatiles', id), { estado });
}
