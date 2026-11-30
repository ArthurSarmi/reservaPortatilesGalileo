# Cómo probar la app en un ordenador personal

## 1. Requisitos
- **Node.js** (>= 20) instalado de forma estándar (que quede en el PATH).
- **Java** (>= 21) instalado y en el PATH (`java -version`).
- **Git** para clonar el repositorio.
- (Opcional) **Docker** si quieres usar el `Dockerfile`.

## 2. Clonar e instalar
```bash
git clone https://github.com/ArthurSarmi/reservaPortatilesGalileo.git
cd reservaPortatilesGalileo
npm install
cd functions && npm install && cd ..
```

## 3. Arrancar emuladores

**Opción A – Todo junto (recomendada para probar OTP/reservas):**
```bash
npm run functions:serve
```
Arranca Firestore (8080), Auth (9099) y Functions (5001).

**Opción B – Solo Firestore/Auth/Hosting (sin functions):**
```bash
npm run emulators
```

## 4. Cargar datos de prueba
Con los emuladores arrancados:
```bash
npm run inventario:load   # 3 carros y 55 portátiles
npm run usuarios:seed     # usuarios sintéticos
```

## 5. Frontend
```bash
npm run dev               # Vite en http://localhost:5173
```
O usa el hosting emulator en `http://localhost:5000` (sirve `dist/`).

## 6. Probar el login (OTP)
Para recibir el código por correo necesitas un servidor SMTP local. La opción más sencilla es **Mailpit**:

- Descarga Mailpit (https://github.com/axllent/mailpit) y ejecútalo (puerto 1025 SMTP, 8025 web).
- Configura `.env` (copia de `.env.example`) con:
  ```
  SMTP_HOST=localhost
  SMTP_PORT=1025
  SMTP_FROM=reservasportatiles@iesgalileo.es
  ```
- Arranca emuladores de functions y frontend.
- Abre la app, introduce `profesor01@ejemplo.invalid` y pulsa "Enviar código".
- El código aparecerá en la bandeja de Mailpit (http://localhost:8025) y en la UI del emulador de Firestore (http://localhost:4000) en la colección `auth_otps`.

## 7. Probar reservas y préstamos
- Inicia sesión con un usuario de `datos-sinteticos/usuarios.csv`.
- Ve a "Inventario", "Mis reservas" y "Préstamos".
- Para reservar, usa la función `crearReserva` (actualmente solo accesible vía Cloud Function; la UI de reserva completa está pendiente, pero puedes invocarla desde la consola del navegador o con un cliente).

## 8. Pruebas automáticas
```bash
npm run test:unit          # 34 tests
npm run test:rules         # 12 tests (requiere emulador firestore/auth)
npm run lint               # TypeScript
npm run build              # build completo
```

## Notas
- En tu PC personal, el emulador de functions **debería funcionar** si Node está en el PATH (a diferencia del equipo del instituto).
- Si `npm run functions:serve` falla por PATH, edita `package.json` → `test:rules` y `functions:serve` para usar la ruta absoluta de node (como hicimos en el instituto).
- Para probar correos sin Mailpit, puedes leer el código OTP directamente de la colección `auth_otps` en el emulador de Firestore (http://localhost:4000).