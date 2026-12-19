import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

it('la descarga gratis de Addicted pide el correo a la misma hoja del Golden Circle y abre la carpeta de Drive del track (MP3 + WAV), sin audio en el sitio ni seguir a nadie', () => {
  const page = read('descarga/addicted/index.html');
  const home = read('index.html');
  const endpoint = home.match(/class="fan-form"\s+data-endpoint="([^"]+)"/)[1];
  expect(page).toContain(`data-endpoint="${endpoint}"`);
  expect(page).toContain('data-source="descarga-addicted"');
  expect(page).toContain('data-sitekey=');
  expect(page).toContain('name="website"');
  expect(page).toMatch(/<div class="download-ready" hidden>[\s\S]*?href="https:\/\/drive\.google\.com\/drive\/folders\/[\w-]+[^"]*"/);
  expect(page).not.toMatch(/\.(mp3|wav)"/);
  expect(page).not.toMatch(/follow-gate|hypeddit/i);
  const en = read('en/download/addicted/index.html');
  expect(en).toContain('<html lang="en">');
  expect(en).toContain('>DOWNLOAD<');
  expect(en).toContain('href="/descarga/addicted/" hreflang="es"');
});
