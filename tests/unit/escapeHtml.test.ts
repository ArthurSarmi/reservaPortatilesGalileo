import { describe, it, expect } from 'vitest';
import { escapeHtml, stripControlChars, sanitizeUserText } from '../../src/utils/escapeHtml';

describe('escapeHtml', () => {
  it('escapa los 5 caracteres HTML peligrosos', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });

  it('escapa ampersand', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  it('no modifica texto seguro', () => {
    expect(escapeHtml('Hola mundo 123')).toBe('Hola mundo 123');
  });

  it('maneja string vacío', () => {
    expect(escapeHtml('')).toBe('');
  });
});

describe('stripControlChars', () => {
  it('elimina caracteres de control', () => {
    expect(stripControlChars('hola\x00mundo\x1F')).toBe('holamundo');
  });

  it('conserva texto normal', () => {
    expect(stripControlChars('texto normal')).toBe('texto normal');
  });
});

describe('sanitizeUserText', () => {
  it('recorta a maxLength', () => {
    const long = 'a'.repeat(500);
    expect(sanitizeUserText(long, 300).length).toBe(300);
  });

  it('elimina control chars y recorta espacios', () => {
    expect(sanitizeUserText('  hola\x00mundo  ', 300)).toBe('holamundo');
  });

  it('string vacío devuelve vacío', () => {
    expect(sanitizeUserText('', 300)).toBe('');
  });
});