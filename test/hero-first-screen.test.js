import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('../site/css/components/hero.css', import.meta.url), 'utf8');

// ESCUCHAR and BOOKINGS show on a phone's first screen: the top rows and the photo follow the screen's height too.
it('en teléfonos el logo, la foto y el nombre se ajustan a la altura de la pantalla', () => {
  expect(css).toContain('--r1: clamp(92px,15svh,200px)');
  expect(css).toContain('--lens: min(61vw,29svh,380px)');
  expect(css).toContain('grid-template-rows: var(--r1) auto var(--r3)');
});

it('en pantallas bajas los botones van antes de la línea secundaria', () => {
  const short = css.match(/@media \(max-width: 639px\) and \(max-height: 740px\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  expect(short).toContain('"h2" "actions" "line"');
});

it('con el teléfono de lado la foto va a la izquierda y los botones a la derecha', () => {
  const side = css.match(/@media \(max-width: 900px\) and \(max-height: 640px\) and \(orientation: landscape\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  expect(side).toContain('"lens name" "lens h2" "lens actions"');
  expect(side).not.toMatch(/\bheight: \d+(px|svh|vh);/);
});
