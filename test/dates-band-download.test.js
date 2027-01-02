import { readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';

// A free download announced on the band (.dates-more, data-download = slug) links to its own page, taken from its
// DESCARGAS card so the link keeps the page's language; a mixtape with no page of its own still links to SoundCloud.
const row = (date, name, kind, download) => ({
  dataset: download ? { date, download } : { date },
  querySelector: (tag) => ({ textContent: tag === 'b' ? name : kind }),
});
const rows = [row('2027-01-08', 'TASTES GOOD X BALLO', 'MASHUP · DESCARGA GRATIS', 'tastes-good-x-ballo'), row('2027-01-13', 'ROMMUSER RADIO 002', 'MIXTAPE')];
let downloadCards = [];
const link = (href) => ({ getAttribute: () => href });

let upcomingDates;
beforeAll(async () => {
  vi.stubGlobal('document', {
    documentElement: { lang: 'es' },
    querySelectorAll: (sel) => (sel === '.dates-more [data-date]' ? rows : sel === '.tracks a.download' ? downloadCards : []),
  });
  ({ upcomingDates } = await import('../site/js/dates-band.js'));
});

it('el 8 el anuncio de Tastes Good abre su página de descarga en español, y el mixtape sigue yendo a SoundCloud', () => {
  downloadCards = [link('descarga/addicted/'), link('descarga/tastes-good-x-ballo/')];
  const [tastes, radio] = upcomingDates('2027-01-08');
  expect(tastes.href).toBe('descarga/tastes-good-x-ballo/');
  expect(radio.href).toBe('https://soundcloud.com/rommuser');
});

it('en inglés usa el enlace ya traducido de la tarjeta', () => {
  downloadCards = [link('/en/download/tastes-good-x-ballo/')];
  expect(upcomingDates('2027-01-08')[0].href).toBe('/en/download/tastes-good-x-ballo/');
});

it('el 9 el anuncio ya no está', () => {
  expect(upcomingDates('2027-01-09').map((i) => i.text)).toEqual(['ROMMUSER RADIO 002']);
});

it('las dos portadas tienen el anuncio con su slug y la tarjeta de descarga en su idioma', () => {
  const es = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const en = readFileSync(new URL('../site/en/index.html', import.meta.url), 'utf8');
  for (const page of [es, en]) expect(page).toContain('<li data-date="2027-01-08" data-download="tastes-good-x-ballo">');
  expect(es).toContain('href="descarga/tastes-good-x-ballo/"');
  expect(en).toContain('href="/en/download/tastes-good-x-ballo/"');
});
