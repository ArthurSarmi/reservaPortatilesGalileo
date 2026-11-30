// Script de carga inicial del inventario en el emulador de Firestore.
// Uso: npm.cmd run inventario:load  (requiere emuladores arrancados)
//      o: node scripts/cargar-inventario.mjs
//
// Lee data/inventario_inicial.csv y crea los carros y portátiles en Firestore.

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-reserva-portatiles';
const BASE = `http://localhost:8080/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) { result.push(current); current = ''; }
    else current += ch;
  }
  result.push(current);
  return result;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (name) => header.indexOf(name);
  const carros = new Map();
  const portatiles = [];
  const avisos = [];
  const nombresCarro = { A: 'Biblioteca', B: 'Carro B', C: 'Música' };
  const modosCarro = { A: 'ambos', B: 'reserva', C: 'reserva' };
  let orden = 0;
  const ordenes = new Map();

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const carro = (cols[idx('carro')] ?? '').trim();
    const nombre = (cols[idx('nombre')] ?? '').trim();
    const serie = (cols[idx('numero_serie')] ?? '').trim();
    const educa = (cols[idx('numero_educa')] ?? '').trim();
    const notas = (cols[idx('notas')] ?? '').trim();
    if (!carro || !nombre) {
      avisos.push({ carro, nombre, detalle: 'Fila inválida' });
      continue;
    }
    if (!carros.has(carro)) {
      ordenes.set(carro, orden++);
      carros.set(carro, {
        codigo: carro,
        nombre: nombresCarro[carro] ?? `Carro ${carro}`,
        modo: modosCarro[carro] ?? 'reserva',
        activo: true,
        orden: ordenes.get(carro),
      });
    }
    if (!serie || !educa) {
      avisos.push({ carro, nombre, detalle: notas || 'Dato incompleto' });
    }
    portatiles.push({ carroId: carro, nombre, numeroSerie: serie, numeroEduca: educa, estado: 'disponible', notas });
  }
  return { carros: [...carros.values()], portatiles, avisos };
}

function toFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'boolean') fields[k] = { booleanValue: v };
    else if (typeof v === 'number') fields[k] = { integerValue: String(v) };
    else fields[k] = { stringValue: String(v ?? '') };
  }
  return { fields };
}

async function patchDoc(collection, id, data) {
  const url = `${BASE}/${collection}/${id}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toFields(data)),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Error ${res.status} en ${collection}/${id}: ${text}`);
  }
}

async function main() {
  const csv = readFileSync(resolve(ROOT, 'data/inventario_inicial.csv'), 'utf8');
  const { carros, portatiles, avisos } = parseCsv(csv);

  console.log(`Cargando ${carros.length} carros y ${portatiles.length} portátiles...`);

  for (const carro of carros) {
    await patchDoc('carros', carro.codigo, carro);
  }

  for (const p of portatiles) {
    // id estable: carro + nombre normalizado
    const id = `${p.carroId}_${p.nombre.replace(/\s+/g, '_')}`;
    await patchDoc('portatiles', id, p);
  }

  console.log(`Avisos de datos incompletos: ${avisos.length}`);
  for (const a of avisos) {
    console.log(`  - Carro ${a.carro} · ${a.nombre}: ${a.detalle}`);
  }
  console.log('Carga completada.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
