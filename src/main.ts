// Punto de entrada del frontend — Reserva y Préstamo de Portátiles (IES Galileo)
import { auth } from './firebase';
import { signInAnonymously, onAuthStateChanged, type User } from 'firebase/auth';
import { suscribirCarros, suscribirPortatiles } from './services/inventario';
import type { CarroDoc, PortatilDoc } from './services/inventario';

const contenido = document.getElementById('contenido');

let carros: CarroDoc[] = [];
let portatiles: PortatilDoc[] = [];

function render() {
  if (!contenido) return;
  const porCarro = new Map<string, PortatilDoc[]>();
  for (const p of portatiles) {
    if (!porCarro.has(p.carroId)) porCarro.set(p.carroId, []);
    porCarro.get(p.carroId)!.push(p);
  }

  const html = carros
    .map((c) => {
      const pts = porCarro.get(c.codigo) ?? [];
      const disponibles = pts.filter((p) => p.estado === 'disponible').length;
      const items = pts
        .map(
          (p) =>
            `<li>${escapeHtml(p.nombre)} — <span class="estado ${p.estado}">${p.estado}</span>${p.numeroSerie ? ` (Serie: ${escapeHtml(p.numeroSerie)})` : ''}</li>`
        )
        .join('');
      return `<section class="carro">
        <h3>Carro ${escapeHtml(c.codigo)} · ${escapeHtml(c.nombre)} <small>(modo: ${c.modo}, disponibles: ${disponibles}/${pts.length})</small></h3>
        <ul>${items}</ul>
      </section>`;
    })
    .join('');

  contenido.innerHTML = html || '<p>Sin datos. Carga el inventario con <code>npm.cmd run inventario:load</code>.</p>';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

onAuthStateChanged(auth, (user: User | null) => {
  if (user) {
    suscribirCarros((c) => {
      carros = c;
      render();
    });
    suscribirPortatiles((p) => {
      portatiles = p;
      render();
    });
  } else {
    signInAnonymously(auth).catch((e) => {
      if (contenido) contenido.textContent = `Error de autenticación: ${e.message}`;
    });
  }
});
