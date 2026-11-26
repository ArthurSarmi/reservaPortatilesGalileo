# Decisiones técnicas, de diseño y despliegue

Documento de **Fase 2** siguiendo [`guia/02-especificacion-contexto-prompts.md`](../guia/02-especificacion-contexto-prompts.md). Compara alternativas reales y justifica la elección final cumpliendo los mínimos obligatorios sobre **Firebase**.

---

## 1. Lenguaje de Cloud Functions

| Opción | Ventajas | Inconvenientes |
| --- | --- | --- |
| **TypeScript sobre Node.js 20/22 (Elegida)** | Mismo ecosistema que `firebase-tools` y el frontend; tipado estático fuerte para transacciones, fechas, estados y reglas de uso; soporte nativo en Firebase Functions v2 y testing rápido con Vitest/Node y Emulator Suite. | Requiere paso de compilación (`tsc`) antes de emular o desplegar. |
| **JavaScript sobre Node.js 20/22** | Cero compilación; arranque inmediato. | Sin comprobación estática de tipos; mayor riesgo de errores silenciosos en estructuras de reservas, franjas o fechas. |
| **Python 3.12** | Sintaxis clara y tipado opcional (`pydantic`). | Obliga a mantener dos entornos separados (Node para Hosting, Vite y pruebas de `firestore.rules` + Python venv para Functions) y complica compartir tipos y utilidades con el frontend. |

**Decisión:** **TypeScript sobre Node.js** para las Cloud Functions. Permite compartir contratos de datos/validaciones con el frontend, evita errores de tipos en reglas críticas (4/5 semanas, 1 mes, 5 de 10) y simplifica el `Dockerfile` único basado en Node + Java 21.

---

## 2. Interfaz web (Firebase Hosting)

| Opción | Ventajas | Inconvenientes |
| --- | --- | --- |
| **HTML + CSS + TypeScript modular con Vite (Elegida)** | Compila a estáticos puros (`dist/`) listos para Firebase Hosting; sin dependencias pesadas de framework; fácil de entender y mantener por otro desarrollador en producción; permite tests unitarios rápidos y tipado compartido. | Requiere manipular el DOM de forma ordenada (módulos por vista) en lugar de JSX declarativo. |
| **HTML + CSS + JS vanilla sin bundler** | Cero paso de build; archivos directos en `public/`. | Sin tipado estático, imports menos limpios para SDK modular de Firebase v11 y más propenso a duplicar código. |
| **React + TypeScript con Vite** | Componentes reactivos cómodos para tablas/filtros complejos. | Añade ecosistema React (router, estado, dependencias extra) innecesario para 5–6 pantallas bien acotadas y dificulta que alguien sin React continúe el proyecto. |

**Decisión:** **HTML + CSS + TypeScript modular con Vite**, compilando hacia el directorio de salida configurado en `firebase.json` para Firebase Hosting.

*(Nota previa descartada en Fase 0: se descartó **PHP** porque Firebase Hosting solo sirve estáticos/proxies y Cloud Functions no ejecuta PHP de forma nativa, lo que habría roto el despliegue estándar de Firebase exigido en el encargo.)*

---

## 3. Modelado de disponibilidad y control de concurrencia en Firestore

En Firestore, una consulta (`where('fecha', '==', ...).where('franja', '==', ...)`) dentro de una transacción **no bloquea documentos inexistentes** de forma automática si otro proceso crea un documento nuevo a la vez.

| Opción | Cómo funciona | Riesgos / Coste |
| --- | --- | --- |
| **Colección `reservas` + documento determinista de bloqueo `bloqueos_franja/{fecha}_{franja}_{carroId}` en transacción (Elegida)** | Cada combinación única `(fecha, franja, carroId)` tiene un documento con ID determinista que guarda `{ carroCompletoPor: reservaId \| null, portatilesOcupados: { [portatilId]: reservaId } }`. Al crear o cancelar una reserva, la Cloud Function lee y actualiza ese único documento dentro de `db.runTransaction(...)`. | Requiere mantener sincronizado `reservas` y `bloqueos_franja` dentro de la misma transacción (si falla, se revierte todo). |
| **Leer toda la colección `reservas` antes de escribir (sin lock por ID)** | Consulta por fecha/franja y luego `add()`. | **Condición de carrera:** dos peticiones simultáneas ven «libre» antes de que la otra escriba y ambas crean reserva (doble reserva). |
| **Un documento por cada portátil y franja (`portatiles_franja/{fecha}_{franja}_{portatilId}`)** | Bloquea cada portátil individualmente. | Para reservar un carro completo de 23 portátiles obligaría a leer/escribir 24 documentos por transacción y dificultaría añadir portátiles en caliente. |

**Decisión:** Usar **`bloqueos_franja/{fecha}_{franja}_{carroId}` + `reservas/{reservaId}` actualizados atómicamente dentro de una transacción de Firestore** ejecutada en Cloud Function (las escrituras de reservas no se permiten directamente desde el cliente en `firestore.rules`, solo a través de la lógica transaccional verificada).

---

## 4. Correo electrónico en desarrollo y en producción

| Opción | En desarrollo (Emuladores) | En producción (IES Galileo) |
| --- | --- | --- |
| **Nodemailer con transporte configurable por `.env` + receptor SMTP local (`Mailpit` / servidor SMTP local integrado en desarrollo) (Elegida)** | Sin salida a Internet y 0 riesgo de enviar correos reales: los correos OTP, de confirmación y recordatorios llegan a un servidor SMTP local (p. ej. receptor SMTP local en puerto `1025` con visor/consulta local en emulación o Mailpit en Docker). | Basta configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` (`reservasportatiles@iesgalileo.es`) y `SMTP_PASS` en variables de entorno/Secret Manager sin cambiar una sola línea de código. |
| **Solo `console.log()` en Functions** | Rápido, pero no prueba plantillas MIME/HTML ni errores de conexión SMTP reales. | Obliga a reescribir el envío para producción. |

**Decisión:** **Nodemailer** abstraído tras una variable `SMTP_HOST`/`SMTP_PORT`, conectado en desarrollo a un servidor SMTP local de pruebas (que captura HTML, asunto y destinatario para inspección y tests automáticos) y preparado para Google Workspace en producción.

---

## 5. Método de desarrollo (SDD y TDD)

| Enfoque | Dónde se aplica | Justificación |
| --- | --- | --- |
| **Híbrido SDD + TDD (Elegido)** | **SDD** en toda la aplicación (`docs/especificacion.md` es la fuente de verdad para pantallas, modelo y flujos) + **TDD estricto** en reglas puras, concurrencia, validaciones y `firestore.rules`. | Las reglas exactas (1 mes vista, 4.ª/5.ª semana, 5 de las últimas 10, cancelación a 60 min, check-in 15 min, transacciones simultáneas y aislamiento por rol en Firestore) son deterministas: escribir primero los casos de prueba evita que la IA genere tests «a medida» de código erróneo. |
| **Solo SDD** | Toda la app, escribiendo tests al final. | Mayor riesgo de que las pruebas unitarias cubran solo el camino feliz. |
| **Solo TDD** | Incluso para maquetado HTML/CSS. | Poco práctico para iterar interfaz visual y bocetos de pantallas. |

---

## 6. Empaquetado y despliegue

* **Desarrollo y evaluación:** Todo arranca en local con **Firebase Emulator Suite** (`auth`, `firestore`, `functions`, `hosting` + receptor SMTP local) mediante un único comando (`npm run emulators` / `npm.cmd run emulators`). En la **Fase 4** se empaquetará en un **`Dockerfile`** (Node + OpenJDK 21 + Firebase CLI) para garantizar reproducibilidad en cualquier máquina sin depender del entorno local.
* **Producción (ejecutado por el profesorado, fuera del alcance del alumno):** Proyecto Firebase con **plan Blaze** (obligatorio para Cloud Functions y Cloud Scheduler en `Europe/Madrid`), creación explícita del sitio de **Firebase Hosting** (evitando errores *404 Site Not Found*), configuración de secretos SMTP por variables de entorno y carga inicial de usuarios reales + inventario completo.
