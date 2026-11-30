/**
 * Escapa caracteres HTML para plantillas de correo (RF de seguridad).
 * Idéntico al del frontend; se mantiene aquí para no acoplar functions a src/.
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

export function stripControlChars(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\x00-\x1F\x7F]/g, '');
}

export function sanitizeUserText(text: string, maxLength: number): string {
  const cleaned = stripControlChars(text).trim();
  return cleaned.slice(0, maxLength);
}