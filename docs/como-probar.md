# Cómo probar la app en un ordenador personal

Esta guía asume que trabajas en **Windows** (PowerShell o CMD) desde tu ordenador personal, donde no hay restricciones de permisos ni de puertos.

## 1. Requisitos

- **Node.js** (>= 20) instalado y en el PATH (`node -v`, `npm -v`).
- **Java** (>= 21) instalado y en el PATH (`java -version`).
- **Git** para clonar el repositorio.
- (Opcional) **Docker** si quieres usar el `Dockerfile`.

## 2. Clonar e instalar

Abre PowerShell (o CMD) y ejecuta:

```powershell
git clone https://github.com/ArthurSarmi/reservaPortatilesGalileo.git
cd reservaPortatilesGalileo
npm install
cd functions && npm install && cd ..
```

> **Nota en Windows:** si el comando `npm` te da error por la política de ejecución de PowerShell, usa `npm.cmd` en lugar de `npm` (por ejemplo: `npm.cmd install`).

## 3. Arrancar los emuladores de Firebase

Los emuladores corren localmente en tu ordenador (no necesitan internet ni cuenta de Google).

**Opción A – Con Cloud Functions (para probar OTP, reservas y préstamos):**

```powershell
npm run functions:serve
```

Arranca:
- Auth: `http://localhost:9099`
- Firestore: `http://localhost:8080`
- Functions: `http://localhost:5001`
- Hosting: `http://localhost:5000`
- UI: `http://localhost:4000`

**Opción B – Solo Firestore, Auth y Hosting (sin Cloud Functions):**

```powershell
npm run emulators
```

> **Nota:** Si el puerto 8080 ya está ocupado por otro programa, cámbialo en `firebase.json` (apartado `emulators.firestore.port`) y también en `scripts/cargar-inventario.mjs` (la URL base).

## 4. Cargar datos de prueba

Con los emuladores arrancados, en otra ventana de PowerShell:

```powershell
npm run inventario:load    # carga 3 carros y 55 portátiles desde data/inventario_inicial.csv
npm run usuarios:seed      # carga usuarios sintéticos desde datos-sinteticos/usuarios.csv
```

> **Nota:** Si `usuarios:seed` falla porque el script no existe, no es crítico para probar la app básica. El inventario sí es necesario.

## 5. Abrir la aplicación frontend

```powershell
npm run dev
```

Se abrirá en `http://localhost:5173` (Vite). También puedes usar `http://localhost:5000` si prefieres el emulador de Hosting.

## 6. Probar el login (código OTP)

Para recibir el código de un solo uso por correo, necesitas un servidor SMTP local. La opción más sencilla es **Mailpit**:

1. Descarga Mailpit (https://github.com/axllent/mailpit) y ejecútalo (puerto 1025 SMTP, puerto 8025 web).
2. Crea un archivo `.env` en la raíz del proyecto (copia de `.env.example`) con:

   ```
   SMTP_HOST=localhost
   SMTP_PORT=1025
   SMTP_FROM=reservasportatiles@iesgalileo.es
   ```

3. Asegúrate de que los emuladores de Functions estén arrancados (`npm run functions:serve`).
4. Abre la app en el navegador, introduce un correo autorizado, por ejemplo:
   - `profesor01@ejemplo.invalid`
   - `coordinadora@ejemplo.invalid`
   - `admin@ejemplo.invalid`

   Pulsa **"Enviar código"**.

5. El código aparecerá en Mailpit (http://localhost:8025). También puedes leerlo directamente en la colección `auth_otps` del emulador de Firestore en http://localhost:4000.

## 7. Probar reservas y préstamos

Una vez iniciada sesión:

- **Inventario:** ver los carros y portátiles con sus estados.
- **Mis reservas:** ver tus reservas activas y cancelarlas.
- **Préstamos:** (solo coordinadora TIC y admin) registrar préstamos a alumnos y devolverlos.

> **Nota:** La pantalla de reserva completa (seleccionar franja y portátiles) está pendiente de terminar en la UI. La función `crearReserva` existe en Cloud Functions y se puede invocar desde la consola del navegador o con un cliente HTTP.

## 8. Pruebas automáticas

```powershell
npm run test:unit    # pruebas unitarias (funciones puras)
npm run test:rules   # pruebas de reglas de seguridad (requiere emulador Firestore/Auth)
npm run lint         # comprueba tipos TypeScript
npm run build        # build completo (frontend + functions)
```

> **Nota en Windows:** `test:rules` puede fallar si `node` no está en el PATH del emulador. En ese caso, edita `package.json` y usa la ruta absoluta de node (por ejemplo, `E:\DWEC\SOFTWARE\node-v26.8.2-win-x64\node.exe`).

## Notas importantes

- Los emuladores corren solo en tu ordenador (`localhost`). No necesitas cuenta de Google ni tarjeta de crédito.
- No ejecutes `firebase deploy` ni hagas push de datos reales. El despliegue en producción lo hace el profesorado.
- Los datos de prueba son sintéticos (`@ejemplo.invalid`). No uses datos personales reales.
- Si cambias el puerto de Firestore en `firebase.json`, recuerda cambiarlo también en `scripts/cargar-inventario.mjs` para que la carga de inventario funcione.