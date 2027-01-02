import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGES, buildFromDisk, spanishHome } from '../scripts/build-site-en.mjs';
import { buildBundles } from '../scripts/build-site.mjs';

const raw = (path) => readFileSync(new URL('../site/' + path, import.meta.url), 'utf8');
// The pages are written one element per line; the checks below read them with the whitespace between tags removed.
const flat = (html) => html.replace(/<[^>]+>/g, (tag) => tag.replace(/\s+/g, ' ').replace(/ (\/?>)$/, '$1')).replace(/>\s+</g, '><');
const read = (path) => (path.endsWith('.html') ? flat(raw(path)) : raw(path));
const scripts = () => readdirSync(new URL('../site/js', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => read('js/' + f)).join('\n');
const SPANISH = /\b(el|la|los|las|de|del|y|tu|tus|para|con|que|una?|más|sin|por)\b|[ñ¿¡]/i;
const PLACES = new Set(['EL BOILER', 'Amón Solar, El Sótano · San José', 'Ivo Villalobos · San José', 'EL BOTECITO DELUXE,', 'San José, Costa Rica']);

describe('rommuser.com', () => {
  const built = buildFromDisk();

  it.each(built.map((b) => [b.page.en, b]))('%s está al día con su página en español e i18n/en.json (npm run site)', (path, { html }) => {
    expect(raw(path)).toBe(html);
  });

  it('es/index.html está al día con index.html (npm run site)', () => {
    expect(raw('es/index.html')).toBe(spanishHome());
  });

  it('build/ está al día con site/css y site/js (npm run site)', async () => {
    for (const { to, text } of await buildBundles()) expect(raw(to), to).toBe(text);
  });

  it.each(built.map((b) => [b.page.es, b]))('todo texto en español visible de %s tiene traducción', (_, { missing }) => {
    expect(missing.filter((text) => SPANISH.test(text) && !PLACES.has(text))).toEqual([]);
  });

  it.each(PAGES.map((p) => [p.esPath, p]))('%s y su versión en inglés se enlazan entre sí para los buscadores', (_, page) => {
    for (const path of [page.es, page.en]) {
      const html = read(path);
      expect(html).toContain(`hreflang="es" href="https://rommuser.com${page.esPath}"`);
      expect(html).toContain(`hreflang="en" href="https://rommuser.com${page.enPath}"`);
    }
    expect(read(page.en)).toContain(`<link rel="canonical" href="https://rommuser.com${page.enPath}">`);
    expect(read('sitemap.xml')).toContain(`<loc>https://rommuser.com${page.esPath}</loc>`);
    expect(read('sitemap.xml')).toContain(`<loc>https://rommuser.com${page.enPath}</loc>`);
  });

  it('English is the default entry and Spanish remains explicitly accessible', () => {
    expect(read('_redirects')).toMatch(/^\/ \/en\/ 302/m);
    expect(read('es/index.html')).toContain('<html lang="es">');
    expect(read('es/index.html')).toContain('href="/build/site.css"');
    expect(read('en/index.html')).toContain('href="/es/" hreflang="es"');
    expect(scripts()).not.toContain('navigator.languages');
  });

  it('un solo reproductor: el hero, y las filas de MÚSICA suenan con SoundCloud, leyendo las filas de la lista', () => {
    const player = read('js/player.js');
    expect(player).toContain("'#musica .tracks .track[data-soundcloud]:not(.presave)'");
    for (const name of ['HOLY', 'PIECES', 'JUST GROOVE', 'TIKIKAI']) expect(player).not.toContain(name);
    expect(read('index.html')).toContain('<script src="build/home.js"></script>');
    const headers = read('_headers');
    expect(headers.match(/script-src ([^;]+);/)[1].split(' ')).toContain('https://w.soundcloud.com');
    expect(headers.match(/frame-src ([^;]+);/)[1].split(' ')).toContain('https://w.soundcloud.com');
  });

  it('las tres pestañas de MÚSICA usan la misma tarjeta: cover, título, crédito, fecha o tipo, y la acción', () => {
    for (const page of ['index.html', 'en/index.html']) {
      const html = read(page);
      for (const id of ['originales', 'remixes', 'mixtapes']) {
        const panel = html.match(new RegExp(`<div id="${id}" role="tabpanel"[^>]*>(.*?)</div></div>`, 's'))[1];
        expect(panel.startsWith('<div class="tracks">')).toBe(true);
        const rows = panel.match(/<(a|button) class="track music-choice[^"]*"[^>]*>.*?<\/\1>/gs);
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) expect(row).toMatch(/^<(a|button)[^>]*><span class="track-cover"/);
        for (const row of rows) expect(row).toMatch(/<span class="track-n">\d\d<\/span><span class="track-info"><strong>[^<]+<\/strong><small>[^<]+<\/small><\/span><(time|span) class="release-date[^"]*"[^>]*>[^<]+<\/\1><span class="track-type">[^<]+<\/span>/);
      }
      expect(html).not.toContain('collection-card');
      // Every cover the page points at is in the repo.
      for (const [, file] of html.matchAll(/src="\/?(assets\/covers\/[^"]+)"/g)) expect(existsSync(new URL(`../site/${file}`, import.meta.url))).toBe(true);
    }
    // A collection is a plain link out; it must not open the platform list meant for a single track.
    expect(read('js/listen-dialog.js')).toContain(".music-choice:not(.presave)");
  });

  it('cada sesión de Mixtapes tiene su tarjeta y suena en el reproductor', () => {
    for (const page of ['index.html', 'en/index.html']) {
      const panel = read(page).match(/<div id="mixtapes" role="tabpanel"[^>]*>(.*?)<\/div><\/div>/s)[1];
      const sessions = panel.match(/<button class="track music-choice" type="button" data-track="[^"]+" data-soundcloud="https:\/\/soundcloud\.com\/rommuser\/[a-z0-9-]+"(?: data-youtube="https:\/\/www\.youtube\.com\/watch\?v=[\w-]+")?>/g);
      // Only the sessions that are public on SoundCloud (Axel, 31.12).
      expect(sessions.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('FIRMADO EN está en la primera pantalla y solo una vez', () => {
    const page = read('index.html');
    const hero = page.match(/<section class="hero"[^>]*>.*?<\/section>/s)[0];
    expect(hero).toContain('<div class="music-labels"><p class="eyebrow">FIRMADO EN</p>');
    expect(page.match(/class="music-labels"/g)).toHaveLength(1);
  });

  it('la política de seguridad deja que el formulario de NÚCLEO envíe', () => {
    const endpoint = read('index.html').match(/class="fan-form" data-endpoint="([^"]+)"/)[1];
    const connect = read('_headers').match(/connect-src ([^;]+);/)[1].split(' ');
    expect(connect).toContain(new URL(endpoint).origin);
    expect(connect).toContain('https://script.googleusercontent.com');
  });

  it('Just Groove ya salió (11.12.2026, Decypher): ESCUCHAR con sus plataformas y el visualizer', () => {
    const row = read('index.html').match(/<button\s+class="track music-choice"\s+data-track="JUST GROOVE"[^>]*>.*?<\/button>/s)?.[0];
    expect(row).toContain('data-video="https://www.youtube.com/watch?v=FqLTUEdSlsI"');
    for (const key of ['spotify', 'apple', 'youtube', 'soundcloud', 'amazon', 'tidal', 'beatport']) expect(row).toContain(`data-${key}="https://`);
    expect(row).toContain('<span class="track-type">ESCUCHAR</span>');
    expect(row).toContain('<time class="release-date" datetime="2026-12-11">11.12.2026</time>');
    expect(row).not.toContain('data-release');
    expect(read('en/index.html')).toContain('<strong>JUST GROOVE</strong><small>DECYPHER</small>');
  });

  it('MÚSICA tiene un tab DESCARGAS con las cuatro descargas gratis, cada una a su página', () => {
    const page = read('index.html');
    expect(page).toContain('<button id="tab-descargas" role="tab" aria-selected="false" aria-controls="descargas" tabindex="-1">DESCARGAS</button>');
    const panel = page.match(/<div id="descargas" role="tabpanel"[^>]*>.*?<\/div>\s*<\/div>/s)[0];
    for (const slug of ['tastes-good-x-ballo', 'addicted', 'mirage', 'faded']) {
      expect(panel).toContain(`href="descarga/${slug}/"`);
      expect(read(`descarga/${slug}/index.html`)).toContain('download-form');
    }
    expect(panel.match(/<span class="track-type">DESCARGAR<\/span>/g)).toHaveLength(4);
    expect(panel).not.toContain('drive.google.com');
    const en = read('en/index.html');
    expect(en).toContain('aria-controls="descargas" tabindex="-1">DOWNLOADS</button>');
    expect(en).toContain('href="/en/download/mirage/"');
  });

  it('el pie de página ya dice 2027 antes de que cargue el script', () => {
    for (const page of ['index.html', 'estudio/index.html', 'tienda/index.html', 'en/index.html', 'descarga/mirage/index.html']) {
      expect(read(page)).toContain('© 2027 ROMMUSER / COSTA RICA');
    }
  });

  it('Obsidian Bug ya salió (25.12.2026, Electric Eden): una fila como las demás, la más nueva', () => {
    const row = read('index.html').match(/<button\s+class="track music-choice"\s+data-track="OBSIDIAN BUG"[^>]*>.*?<\/button>/s)?.[0];
    for (const key of ['spotify', 'apple', 'youtube', 'amazon', 'deezer', 'beatport']) expect(row).toContain(`data-${key}="https://`);
    expect(row).toContain('<span class="track-type">ESCUCHAR</span>');
    expect(row).toContain('<time class="release-date latest-release" datetime="2026-12-25">25.12.2026</time>');
    expect(read('index.html').match(/latest-release/g)).toHaveLength(1);
  });

  it('separa remixes de mashups y edits igual que los títulos de SoundCloud', () => {
    const panel = read('index.html').match(/<div id="remixes"[^>]*>.*?<\/div>\s*<\/div>/s)[0];
    const [remixes, edits] = panel.split('MASHUPS &amp; EDITS');
    const names = (html) => [...html.matchAll(/data-track="([^"]+)"/g)].map((match) => match[1]);
    expect(names(remixes).every((name) => name.endsWith('(ROMMUSER REMIX)'))).toBe(true);
    expect(names(edits)).toEqual(['MACHINES (ROMMUSER EDIT)', 'THRILLER (ROMMUSER EDIT)']);
  });

  it('suma el remix de Addicted (Larry Latenight) como descarga gratis, primero en REMIXES', () => {
    const panel = read('index.html').match(/<div id="remixes"[^>]*>.*?<\/div>\s*<\/div>/s)[0];
    const row = panel.match(/<button[^>]*data-track="ADDICTED \(ROMMUSER REMIX\)"[^>]*>.*?<\/button>/s)?.[0];
    expect(row).toContain('data-soundcloud="https://soundcloud.com/rommuser/larry-latenight-addicted"');
    expect(row).toContain('data-youtube="https://www.youtube.com/watch?v=vMCObUbnnrI"');
    expect(row).toContain('<span class="track-n">01</span>');
    expect(row).toContain('<small>LARRY LATENIGHT · DESCARGA GRATIS</small>');
    expect(read('en/index.html')).toContain('<small>LARRY LATENIGHT · FREE DOWNLOAD</small>');
  });

  it('el correo de bookings llega con los datos que hace falta para cotizar, en cada idioma', () => {
    const es = decodeURIComponent(read('index.html').match(/href="mailto:bookings@rommuser\.com\?([^"]+)"/)[1]);
    const en = decodeURIComponent(read('en/index.html').match(/href="mailto:bookings@rommuser\.com\?([^"]+)"/)[1]);
    for (const field of ['Fecha:', 'Ciudad y venue:', 'Capacidad:', 'Presupuesto:']) expect(es).toContain(field);
    for (const field of ['Date:', 'City and venue:', 'Capacity:', 'Budget:']) expect(en).toContain(field);
  });

  it('la ventana de escuchar pone Spotify primero y no muestra plataformas sin enlace', () => {
    const ids = [...read('index.html').matchAll(/id="listen-([a-z]+)"/g)].map((m) => m[1]).filter((id) => !['dialog', 'title'].includes(id));
    expect(ids.slice(0, 3)).toEqual(['spotify', 'apple', 'soundcloud']);
    const app = read('js/listen-dialog.js');
    expect(app).not.toContain('ENLACE PENDIENTE');
    expect(app).toContain("element.hidden = isTrack && !href;");
  });

  it('BOOKINGS, sin credenciales escritas, NÚCLEO después de la música, sin repetir enlaces en la página', () => {
    for (const path of ['index.html', 'en/index.html']) {
      const html = read(path);
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      expect(html).toContain('<a href="#contacto">BOOKINGS</a>');
      expect(html).not.toContain('>CONTACTO</a>');
      expect(html).not.toContain('originales y un remix firmados');
      expect(html.indexOf('id="musica"')).toBeLessThan(html.indexOf('id="lista"'));
      expect(html).not.toMatch(/docs\.google\.com\/document\/d\/[\w-]+\/edit/);
      // Every outbound link (EPK, rider, set videos, mailto) appears once in the page body.
      const hrefs = [...main.matchAll(/<a [^>]*href="((?:https|mailto)[^"]+)"/g)].map((m) => m[1]);
      expect(hrefs.filter((h, k) => hrefs.indexOf(h) !== k)).toEqual([]);
    }
  });

  // Regla del sitio: una sola etiqueta por acción en todo rommuser.com, en cada idioma.
  it.each([
    ['index.html', { download: 'DESCARGAR', presave: 'PRE-SAVE', upcoming: 'PRÓXIMAMENTE', listen: 'ESCUCHAR' }],
    ['en/index.html', { download: 'DOWNLOAD', presave: 'PRE-SAVE', upcoming: 'COMING SOON', listen: 'LISTEN' }],
  ])('%s usa la misma etiqueta para la misma acción en cada lanzamiento', (path, labels) => {
    const html = read(path);
    const rows = [...html.matchAll(/<(a|button) class="track music-choice([^"]*)"[^>]*>.*?<span class="track-type">([^<]*)<\/span><\/\1>/gs)];
    expect(rows.length).toBeGreaterThan(0);
    for (const [, , classes, label] of rows) {
      const action = classes.includes('download') ? 'download' : classes.includes('presave') ? 'presave' : classes.includes('upcoming') ? 'upcoming' : 'listen';
      expect(label).toBe(labels[action]);
    }
    for (const synonym of ['PREVENTA', 'PRE-ORDER', 'PREORDER', 'PRE-GUARDAR', 'VER LANZAMIENTO', 'VIEW RELEASE']) expect(html).not.toContain(synonym);
  });

  it('/estudio: una sola acción (PEDIR COTIZACIÓN), sin credenciales escritas, sin repetir enlaces', () => {
    for (const [path, cta] of [['estudio/index.html', 'PEDIR COTIZACIÓN'], ['en/studio/index.html', 'GET A QUOTE']]) {
      const html = read(path);
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      // The hero button and the form submit carry the same label; nothing else competes with it.
      expect(main.match(new RegExp(`>${cta}</(a|button)>`, 'g'))).toHaveLength(2);
      expect(main).toContain(`<a class="button" href="#pedir">${cta}</a>`);
      expect(main).toContain('id="pedir"');
      expect(html).not.toMatch(/10\+ (años|years)|originales y un remix|originals and one remix|graduado/);
      const hrefs = [...main.matchAll(/<a [^>]*href="((?:https|mailto)[^"]+)"/g)].map((m) => m[1]);
      expect(hrefs.filter((h, k) => hrefs.indexOf(h) !== k)).toEqual([]);
    }
  });

  it('la banda roja no escribe fechas propias: las toma de los lanzamientos y la próxima fecha', () => {
    for (const page of ['index.html', 'es/index.html', 'en/index.html']) {
      const band = read(page).match(/<div class="dates-band"[^]*?<div class="dates-track"><\/div><\/div>/);
      expect(band).not.toBeNull();
      expect(band[0]).not.toMatch(/\d{2}\.\d{2}/);
    }
    const script = read('js/dates-band.js');
    expect(script).toContain("'.tracks .track[data-release]'");
    expect(script).toContain("'.next-show[data-show-date]'");
    expect(script).toContain("'.dates-more [data-date]'");
  });

  it('los tres tabs de MÚSICA son la misma cuadrícula de portadas, y ya no hay sección EL ARTISTA', () => {
    const css = read('css/components/music.css');
    expect(css).not.toMatch(/#(originales|remixes|mixtapes)/);
    for (const page of ['index.html', 'es/index.html', 'en/index.html', 'estudio/index.html', 'tienda/index.html']) {
      expect(read(page)).not.toMatch(/href="[^"]*#artista"|class="[^"]*(tracks-year|artist-bio)/);
    }
  });

  it('próximas fechas es una cinta que se mueve siempre, sin depender de reducir movimiento', () => {
    const css = read('css/components/dates-band.css');
    expect(css).toMatch(/\.dates-tape \{[^}]*animation: dates-roll [^;]*infinite/);
    expect(css).not.toContain('prefers-reduced-motion');
  });

  it('próximas fechas suma los mixtapes y los tracks de enero, en los dos idiomas', () => {
    for (const page of ['index.html', 'es/index.html', 'en/index.html']) {
      const rows = [...read(page).matchAll(/<li data-date="(2027-01-\d{2})"(?: data-download="[a-z-]+")?><b>([^<]+)<\/b>/g)].map((m) => [m[1], m[2]]);
      expect(rows.filter(([, name]) => name.startsWith('ROMMUSER RADIO')).map(([date]) => date.slice(-2))).toEqual(['06', '13', '20', '27']);
      expect(rows[1]).toEqual(['2027-01-08', 'TASTES GOOD X BALLO']);
      expect(rows).toHaveLength(5);
    }
  });

  it('acredita los sellos confirmados para Never Be y Echoes', () => {
    for (const path of ['index.html', 'en/index.html']) {
      expect(read(path)).toContain('<strong>NEVER BE</strong><small>HOUSE OF BOOGIE</small>');
      expect(read(path)).toContain('<strong>ECHOES</strong><small>LVLD MUSIC</small>');
    }
  });

  it('acredita los sellos de FIRMADO EN, con LVLD Music en lugar de LFTD Global', () => {
    const html = read('index.html');
    for (const label of ['HouseYouNite', 'DENAR RCRDS', 'LVLD Music', 'Electric Eden', 'Late Hours', 'Jendex', 'Decypher']) expect(html).toContain(label);
    expect(html).not.toContain('LFTD');
  });

  it('ordena FIRMADO EN / SIGNED TO de mayor a menor renombre, igual en español, inglés y /estudio', () => {
    const order = ['Decypher', 'DENAR RCRDS', 'Electric Eden', 'HouseYouNite', 'LVLD Music', 'House Of Boogie', 'Jendex', 'Late Hours'];
    for (const page of ['index.html', 'es/index.html', 'en/index.html']) {
      const labels = read(page).match(/<ul class="label-list">.*?<\/ul>/s)[0];
      const names = [...labels.matchAll(/<\/svg> ([^<]+)<\/li>/g)].map((m) => m[1]);
      expect(names).toEqual(order);
      expect(labels).toMatch(/aria-label="Australia"[^]*?<\/svg> Decypher<\/li>/);
    }
    for (const page of ['estudio/index.html', 'en/studio/index.html']) {
      expect(read(page)).toContain('Decypher · DENAR RCRDS · Electric Eden · HouseYouNite · LVLD Music · House Of Boogie · Jendex · Late Hours');
    }
  });
});
