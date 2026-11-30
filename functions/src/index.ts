// Cloud Functions — Reserva y Préstamo de Portátiles (IES Galileo)
// Fase 3: andamiaje. Las funciones se añadirán pieza por pieza.

import { initializeApp } from 'firebase-admin/app';

initializeApp();

// Placeholder: se sustituirá por las funciones reales en Piezas 1–5.
export const healthCheck = (req: any, res: any) => {
  res.status(200).json({ status: 'ok', fase: 'andamiaje' });
};