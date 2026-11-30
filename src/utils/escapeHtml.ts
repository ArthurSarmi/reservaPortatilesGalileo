/**
 * Escapa caracteres HTML para prevenir XSS (RF de seguridad).
 * Usar siempre antes de insertar texto de usuario en plantillas HTML/correos.
 */
export function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, (char) => map[char] ?? char);
}

/**
 * Elimina caracteres de control del texto.
 */
export function stripControlChars(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\x00-\x1F\x7F]/g, '');
}

/**
 * Sanea texto de usuario: elimina control chars y limita longitud.
 */
export function sanitizeUserText(text: string, maxLength: number): string {
  const cleaned = stripControlChars(text).trim();
  return cleaned.slice(0, maxLength);
}