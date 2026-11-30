// Configuración de entorno para Cloud Functions.
// Los valores se leen de process.env; en emulador se pueden definir en .env.

export const config = {
  smtp: {
    host: process.env.SMTP_HOST || 'localhost',
    port: Number(process.env.SMTP_PORT) || 1025,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'reservasportatiles@iesgalileo.es',
  },
  otp: {
    expiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES) || 10,
    maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS) || 5,
    codeLength: 6,
  },
  timezone: process.env.TZ || 'Europe/Madrid',
  observacionesMaxLength: 300,
};