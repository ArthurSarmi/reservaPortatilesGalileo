// Punto de entrada del frontend — Reserva y Préstamo de Portátiles (IES Galileo)
import { auth } from './firebase';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { solicitarCodigo, verificarCodigo } from './auth';
import { listarMisReservas, cancelarReserva } from './services/reservas';
import { listarPrestamos, crearPrestamo, devolverPrestamo } from './services/prestamos';
import { listarPortatiles } from './services/inventario';
import { suscribirCarros, suscribirPortatiles } from './services/inventario';
import type { CarroDoc, PortatilDoc } from './services/inventario';

const contenido = document.getElementById('contenido');
let carros: CarroDoc[] = [];
let portatiles: PortatilDoc[] = [];
let unsubs: (() => void)[] = [];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInventario() {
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
        .map((p) => `<li>${escapeHtml(p.nombre)} — <span class="estado ${p.estado}">${p.estado}</span></li>`)
        .join('');
      return `<section class="carro">
        <h3>Carro ${escapeHtml(c.codigo)} · ${escapeHtml(c.nombre)} <small>(modo: ${c.modo}, disponibles: ${disponibles}/${pts.length})</small></h3>
        <ul>${items}</ul>
      </section>`;
    })
    .join('');
  contenido.innerHTML = `<div class="barra"><button id="btn-inv">Inventario</button><button id="btn-res">Mis reservas</button><button id="btn-pres">Préstamos</button><button id="logout">Cerrar sesión</button></div>` + (html || '<p>Sin datos. Carga el inventario con <code>npm.cmd run inventario:load</code>.</p>');
  document.getElementById('btn-inv')?.addEventListener('click', () => renderInventario());
  document.getElementById('btn-res')?.addEventListener('click', () => renderReservas());
  document.getElementById('btn-pres')?.addEventListener('click', () => renderPrestamos());
  document.getElementById('logout')?.addEventListener('click', () => signOut(auth));
}

function renderLogin(mensaje = '') {
  if (!contenido) return;
  contenido.innerHTML = `
    <form id="form-email">
      <h2>Acceso por código</h2>
      <label>Correo Educacyl: <input type="email" id="email" required></label>
      <button type="submit">Enviar código</button>
    </form>
    ${mensaje ? `<p class="msg">${escapeHtml(mensaje)}</p>` : ''}
  `;
  document.getElementById('form-email')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = (document.getElementById('email') as HTMLInputElement).value.trim();
    try {
      const msg = await solicitarCodigo(email);
      renderCodigo(email, msg);
    } catch (err: any) {
      renderLogin(err?.message ?? 'Error al solicitar código.');
    }
  });
}

function renderCodigo(email: string, mensaje = '') {
  if (!contenido) return;
  contenido.innerHTML = `
    <form id="form-codigo">
      <h2>Introduce el código</h2>
      <p>Correo: ${escapeHtml(email)}</p>
      <label>Código (6 dígitos): <input type="text" id="code" maxlength="6" required></label>
      <button type="submit">Entrar</button>
    </form>
    ${mensaje ? `<p class="msg">${escapeHtml(mensaje)}</p>` : ''}
  `;
  document.getElementById('form-codigo')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = (document.getElementById('code') as HTMLInputElement).value.trim();
    try {
      await verificarCodigo(email, code);
    } catch (err: any) {
      renderCodigo(email, err?.message ?? 'Código incorrecto.');
    }
  });
}

async function renderReservas() {
  if (!contenido || !auth.currentUser) return;
  const reservas = await listarMisReservas(auth.currentUser.uid);
  const html = reservas
    .map(
      (r) =>
        `<li>${escapeHtml(r.fecha)} ${escapeHtml(r.franjaId)} — Carro ${escapeHtml(r.carroId)} (${r.tipo}) — ${r.estado}
         ${r.estado === 'confirmada' ? `<button data-cancel="${r.id}">Cancelar</button>` : ''}</li>`
    )
    .join('');
  contenido.innerHTML = `<div class="barra"><button id="btn-inv">Inventario</button><button id="btn-res">Mis reservas</button><button id="logout">Cerrar sesión</button></div>
    <h2>Mis reservas</h2><ul>${html || '<li>Sin reservas.</li>'}</ul>`;
  document.getElementById('btn-inv')?.addEventListener('click', () => renderInventario());
  document.getElementById('btn-res')?.addEventListener('click', () => renderReservas());
  document.getElementById('btn-pres')?.addEventListener('click', () => renderPrestamos());
  document.getElementById('logout')?.addEventListener('click', () => signOut(auth));
  contenido.querySelectorAll('[data-cancel]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = (btn as HTMLElement).dataset.cancel!;
      try {
        await cancelarReserva(id);
        renderReservas();
      } catch (e: any) {
        alert(e?.message ?? 'Error al cancelar');
      }
    });
  });
}

async function renderPrestamos() {
  if (!contenido) return;
  const prestamos = await listarPrestamos();
  const portatiles = await listarPortatiles();
  const disponibles = portatiles.filter((p) => p.estado === 'disponible');
  const opts = disponibles.map((p) => `<option value="${p.id}">${escapeHtml(p.nombre)} (${escapeHtml(p.carroId)})</option>`).join('');
  const html = prestamos
    .map(
      (p) =>
        `<li>${escapeHtml(p.portatilNombre)} — ${escapeHtml(p.curso)}/${escapeHtml(p.grupo)} — ${p.fechaInicio} a ${p.fechaFin} — ${p.estado}${p.estado === 'activo' ? ` <button data-dev="${p.id}">Devolver</button>` : ''}</li>`
    )
    .join('');
  contenido.innerHTML = `<div class="barra"><button id="btn-inv">Inventario</button><button id="btn-res">Mis reservas</button><button id="btn-pres">Préstamos</button><button id="logout">Cerrar sesión</button></div>
    <h2>Préstamos</h2>
    <form id="form-prestamo">
      <label>Portátil: <select id="portatil" required>${opts}</select></label>
      <label>Alumno: <input id="alumno" required></label>
      <label>Curso: <input id="curso" required></label>
      <label>Grupo: <input id="grupo" required></label>
      <label>Teléfono: <input id="tel" required></label>
      <label>Inicio: <input type="date" id="inicio" required></label>
      <label>Fin: <input type="date" id="fin" required></label>
      <label>Notas: <input id="notas"></label>
      <button type="submit">Registrar préstamo</button>
    </form>
    <h3>Listado</h3><ul>${html || '<li>Sin préstamos.</li>'}</ul>`;
  document.getElementById('btn-inv')?.addEventListener('click', () => renderInventario());
  document.getElementById('btn-res')?.addEventListener('click', () => renderReservas());
  document.getElementById('btn-pres')?.addEventListener('click', () => renderPrestamos());
  document.getElementById('logout')?.addEventListener('click', () => signOut(auth));
  document.getElementById('form-prestamo')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await crearPrestamo({
        portatilId: (document.getElementById('portatil') as HTMLSelectElement).value,
        alumnoNombre: (document.getElementById('alumno') as HTMLInputElement).value.trim(),
        curso: (document.getElementById('curso') as HTMLInputElement).value.trim(),
        grupo: (document.getElementById('grupo') as HTMLInputElement).value.trim(),
        telefonoContacto: (document.getElementById('tel') as HTMLInputElement).value.trim(),
        fechaInicio: (document.getElementById('inicio') as HTMLInputElement).value,
        fechaFin: (document.getElementById('fin') as HTMLInputElement).value,
        notas: (document.getElementById('notas') as HTMLInputElement).value.trim(),
      });
      renderPrestamos();
    } catch (err: any) {
      alert(err?.message ?? 'Error al registrar préstamo');
    }
  });
  contenido.querySelectorAll('[data-dev]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = (btn as HTMLElement).dataset.dev!;
      const estado = prompt('Estado devolución: optimas_condiciones, pequenos_desperfectos, no_apto');
      if (!estado) return;
      try {
        await devolverPrestamo(id, estado);
        renderPrestamos();
      } catch (err: any) {
        alert(err?.message ?? 'Error al devolver');
      }
    });
  });
}

onAuthStateChanged(auth, (user: User | null) => {
  // limpiar suscripciones anteriores
  unsubs.forEach((u) => u());
  unsubs = [];
  if (user) {
    unsubs.push(suscribirCarros((c) => { carros = c; renderInventario(); }));
    unsubs.push(suscribirPortatiles((p) => { portatiles = p; renderInventario(); }));
  } else {
    carros = [];
    portatiles = [];
    renderLogin();
  }
});
