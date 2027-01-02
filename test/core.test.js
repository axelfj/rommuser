import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

// The list is NÚCLEO in Spanish and CORE in English (Axel 02/01/2027): no English page says NÚCLEO.
const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');
const pages = ['en/index.html', 'en/studio/index.html', 'en/store/index.html', ...readdirSync(new URL('../site/en/download/', import.meta.url)).map((s) => `en/download/${s}/index.html`)];

it.each(pages)('%s dice CORE, nunca NÚCLEO', (page) => {
  expect(read(page)).not.toContain('NÚCLEO');
});

it('el correo de bienvenida en inglés también dice CORE', () => {
  const script = readFileSync(new URL('../integraciones/fans-sheet.gs', import.meta.url), 'utf8');
  expect(script).toMatch(/en:\s*\{[^}]*name:\s*'CORE'/s);
});
