import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

const DOWNLOADS = [
  { slug: 'addicted', folder: '15vW4GPa4QaCHcv9D1JoMRGGTgqFHe9CM' },
  { slug: 'mirage', folder: '1y0IyeHfIuhDDXirE6RkOrrbTLHJ_u0NE' },
  { slug: 'faded', folder: '17z5niS1gybhc6WJzzsoagTGD0579FQHv' },
];

it.each(DOWNLOADS)('la descarga gratis de $slug pide el correo a la misma hoja del Golden Circle y abre su carpeta de Drive (WAV), sin audio en el sitio ni seguir a nadie', ({ slug, folder }) => {
  const page = read(`descarga/${slug}/index.html`);
  const home = read('index.html');
  const endpoint = home.match(/class="fan-form"\s+data-endpoint="([^"]+)"/)[1];
  expect(page).toContain(`data-endpoint="${endpoint}"`);
  expect(page).toContain(`data-source="descarga-${slug}"`);
  expect(page).toContain(`name="origen" value="descarga-${slug}"`);
  expect(page).toContain('data-sitekey=');
  expect(page).toContain('name="website"');
  expect(page).toMatch(new RegExp(`<div class="download-ready" hidden>[\\s\\S]*?href="https://drive\\.google\\.com/drive/folders/${folder}[^"]*"[^>]*>DESCARGAR WAV<`));
  expect(page).toContain(`src="/assets/covers/${slug}.webp"`);
  expect(page).not.toMatch(/\.(mp3|wav)"/);
  expect(page).not.toMatch(/follow-gate|hypeddit/i);
  const en = read(`en/download/${slug}/index.html`);
  expect(en).toContain('<html lang="en">');
  expect(en).toContain('>DOWNLOAD<');
  expect(en).toContain('>DOWNLOAD WAV<');
  expect(en).toContain(`href="/descarga/${slug}/" hreflang="es"`);
  expect(read('sitemap.xml')).toContain(`https://rommuser.com/en/download/${slug}/</loc>`);
});
