import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The studio page had no link from the home page: the footer now carries one, in each language.
const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

it('el pie de la portada lleva a Mezcla y mastering en cada idioma', () => {
  expect(read('index.html')).toContain('<a class="footer-studio" href="/estudio/">MEZCLA Y MASTERING</a>');
  expect(read('en/index.html')).toContain('<a class="footer-studio" href="/en/studio/">MIXING AND MASTERING</a>');
});
