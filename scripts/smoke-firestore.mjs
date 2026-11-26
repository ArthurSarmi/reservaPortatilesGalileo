// Comprobación mínima de Fase 0: escribe y lee un documento en el emulador de Firestore.
const projectId = 'demo-reserva-portatiles';
const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const baseUrl = `http://${host}/v1/projects/${projectId}/databases/(default)/documents/_smoke_test`;
const docId = `fase0-${Date.now()}`;

async function main() {
  const payload = {
    fields: {
      mensaje: { stringValue: 'Smoke test Fase 0' },
      timestamp: { stringValue: new Date().toISOString() }
    }
  };

  const writeRes = await fetch(`${baseUrl}/${docId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!writeRes.ok) {
    throw new Error(`Fallo al escribir en Firestore (${writeRes.status}): ${await writeRes.text()}`);
  }

  const readRes = await fetch(`${baseUrl}/${docId}`);
  if (!readRes.ok) {
    throw new Error(`Fallo al leer de Firestore (${readRes.status}): ${await readRes.text()}`);
  }

  const doc = await readRes.json();
  if (doc?.fields?.mensaje?.stringValue !== 'Smoke test Fase 0') {
    throw new Error(`Contenido inesperado: ${JSON.stringify(doc)}`);
  }

  console.log('OK: Documento escrito y leído correctamente en Firestore Emulator:', doc.name);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
