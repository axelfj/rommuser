// English pages: builds site/en/... from each Spanish page (the source) and the dictionary in site/i18n/en.json,
// so English visitors and search engines get a real English page at /en/. Also writes site/es/index.html, the
// Spanish home served at /es/. scripts/build-site.mjs runs it: npm run site
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const siteDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');

export const ORIGIN = 'https://rommuser.com';

// Spanish source -> English twin. Every link to a Spanish page is rewritten to its twin.
export const PAGES = [
  {
    es: 'index.html', en: 'en/index.html', esPath: '/es/', enPath: '/en/',
    description: 'ROMMUSER, house and techno DJ and producer with a melodic soul from Costa Rica. Releases, live sets and bookings for clubs, festivals and events.',
    ogDescription: 'House and techno, with a melodic soul. Music, live sets and bookings from Costa Rica.',
    ogImageAlt: 'ROMMUSER, DJ and producer from Costa Rica',
    ld: [['DJ y productor de house y techno con alma melódica desde Costa Rica.', 'House and techno DJ and producer with a melodic soul from Costa Rica.'], ['"knowsAbout":["Mezcla",', '"knowsAbout":["Mixing",']],
  },
  {
    es: 'estudio/index.html', en: 'en/studio/index.html', esPath: '/estudio/', enPath: '/en/studio/',
    description: 'House and techno mixing and mastering by ROMMUSER, a Costa Rican DJ and producer signed to Decypher, DENAR RCRDS and Electric Eden. Mixing USD 250, mixing and mastering USD 300, mastering USD 70 and ghost production on request.',
    ogTitle: 'ROMMUSER Studio | Mixing, mastering and ghost production',
    ogDescription: 'Mixing USD 250, mixing and mastering USD 300, mastering USD 70 and ghost production for house and techno.',
    ogImageAlt: 'ROMMUSER, DJ and producer from Costa Rica',
    ld: [['Mezcla, mastering y ghost production de house y techno.', 'House and techno mixing, mastering and ghost production.'], ['"name":"Mixdown","price":"250","priceCurrency":"USD","description":"Hasta 20 stems agrupados, 2 revisiones."', '"name":"Mixing","price":"250","priceCurrency":"USD","description":"Up to 20 grouped stems, 2 revisions."'], ['"name":"Mixdown y mastering","price":"300","priceCurrency":"USD","description":"Hasta 20 stems agrupados, 2 revisiones."', '"name":"Mixing and mastering","price":"300","priceCurrency":"USD","description":"Up to 20 grouped stems, 2 revisions."'], ['Por track, 2 revisiones.', 'Per track, 2 revisions.'], ['"name":"Mixdown extendido","price":"350","priceCurrency":"USD","description":"De 21 a 40 stems agrupados o 3 revisiones."', '"name":"Extended mixing","price":"350","priceCurrency":"USD","description":"21 to 40 grouped stems or 3 revisions."']],
  },
  {
    es: 'tienda/index.html', en: 'en/store/index.html', esPath: '/tienda/', enPath: '/en/store/',
    description: 'The ROMMUSER store is under construction.',
    ogTitle: 'Store | ROMMUSER',
    ogDescription: 'The ROMMUSER store is under construction.',
    ogImageAlt: 'ROMMUSER, DJ and producer from Costa Rica',
    ld: [],
  },
  {
    es: 'descarga/addicted/index.html', en: 'en/download/addicted/index.html', esPath: '/descarga/addicted/', enPath: '/en/download/addicted/',
    description: 'Free download: Addicted (ROMMUSER Remix) by Larry Latenight. Leave your e-mail and the track is yours.',
    ogTitle: 'Addicted (ROMMUSER Remix) · Free download',
    ogDescription: 'Free download: Addicted (ROMMUSER Remix) by Larry Latenight. Leave your e-mail and the track is yours.',
    ogImageAlt: 'Addicted (ROMMUSER Remix) cover',
    ld: [],
  },
  {
    es: 'descarga/mirage/index.html', en: 'en/download/mirage/index.html', esPath: '/descarga/mirage/', enPath: '/en/download/mirage/',
    description: 'Free download: Mirage (ROMMUSER Remix) by MPH & Skrillex. Leave your e-mail and the track is yours.',
    ogTitle: 'Mirage (ROMMUSER Remix) · Free download',
    ogDescription: 'Free download: Mirage (ROMMUSER Remix) by MPH & Skrillex. Leave your e-mail and the track is yours.',
    ogImageAlt: 'Mirage (ROMMUSER Remix) cover',
    ld: [],
  },
  {
    es: 'descarga/faded/index.html', en: 'en/download/faded/index.html', esPath: '/descarga/faded/', enPath: '/en/download/faded/',
    description: 'Free download: Faded (ROMMUSER Remix) by ZHU. Leave your e-mail and the track is yours.',
    ogTitle: 'Faded (ROMMUSER Remix) · Free download',
    ogDescription: 'Free download: Faded (ROMMUSER Remix) by ZHU. Leave your e-mail and the track is yours.',
    ogImageAlt: 'Faded (ROMMUSER Remix) cover',
    ld: [],
  },
  {
    es: 'descarga/tastes-good-x-ballo/index.html', en: 'en/download/tastes-good-x-ballo/index.html', esPath: '/descarga/tastes-good-x-ballo/', enPath: '/en/download/tastes-good-x-ballo/',
    description: 'Free download: Tastes Good x Ballo (ROMMUSER Mashup) by Curbi & Biscits. Leave your e-mail and the track is yours.',
    ogTitle: 'Tastes Good x Ballo (ROMMUSER Mashup) · Free download',
    ogDescription: 'Free download: Tastes Good x Ballo (ROMMUSER Mashup) by Curbi & Biscits. Leave your e-mail and the track is yours.',
    ogImageAlt: 'Tastes Good x Ballo (ROMMUSER Mashup) cover',
    ld: [],
  },
];

export const readDictionary = () => JSON.parse(readFileSync(join(siteDir, 'i18n', 'en.json'), 'utf8'));

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const encodeText = (s) => s.replace(/&/g, '&amp;').replace(/ /g, '&nbsp;').replace(/</g, '&lt;');
const encodeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// Returns [english html, list of visible text left as is because the dictionary has no entry].
export function buildEnglishPage(html, dictionary, page = PAGES[0]) {
  const missing = new Set();
  const translate = (raw) => {
    const text = decode(raw);
    const core = text.trim();
    if (!core) return raw;
    if (!(core in dictionary)) {
      missing.add(core);
      return raw;
    }
    return encodeText(text.replace(core, dictionary[core]));
  };
  const replaceOnce = (source, from, to) => {
    if (!source.includes(from)) throw new Error('No se encontró en index.html: ' + from);
    return source.replace(from, to);
  };

  // Text between tags, except inside <script> and <style>.
  const [head, body] = html.split(/(?=<body)/);
  if (!body) throw new Error('No se encontró <body> en index.html');
  const translateSegment = (segment) => segment.replace(/>([^<]+)</g, (_, text) => '>' + translate(text) + '<');
  const translateMarkup = (markup) => markup
    .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/)
    .map((part, i) => (i % 2 ? part : translateSegment(part)))
    .join('');
  let out = translateMarkup(head) + translateMarkup(body);

  // Attributes people and screen readers see.
  out = out.replace(/ (aria-label|alt|title)="([^"]+)"/g, (whole, attr, value) => {
    const core = decode(value);
    if (core in dictionary) return ` ${attr}="${encodeAttr(dictionary[core])}"`;
    if (/[a-záéíóúñ]/i.test(core) && attr !== 'title') missing.add(core);
    return whole;
  });

  // Head: language, canonical URL and share cards.
  out = replaceOnce(out, '<html lang="es">', '<html lang="en">');
  out = out.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${encodeAttr(page.description)}">`);
  out = replaceOnce(out, `<link rel="canonical" href="${ORIGIN}${page.esPath}">`, `<link rel="canonical" href="${ORIGIN}${page.enPath}">`);
  out = out.replace(/<meta property="og:title" content="([^"]*)">/, (_, title) => `<meta property="og:title" content="${encodeAttr(page.ogTitle || dictionary[decode(title)] || title)}">`);
  out = out.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${encodeAttr(page.ogDescription)}">`);
  out = replaceOnce(out, `<meta property="og:url" content="${ORIGIN}${page.esPath}">`, `<meta property="og:url" content="${ORIGIN}${page.enPath}">`);
  out = out.replace(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${encodeAttr(page.ogImageAlt)}">`);
  out = replaceOnce(out, '<meta property="og:locale" content="es_CR">', '<meta property="og:locale" content="en_US">');
  out = replaceOnce(out, '<meta property="og:locale:alternate" content="en_US">', '<meta property="og:locale:alternate" content="es_CR">');
  for (const [from, to] of page.ld) out = replaceOnce(out, from, to);

  // The page lives one folder down: local files load from the site root.
  out = out.replace(/ (src|href)="(?![a-z]+:|#|\/)([^"]+)"/g, ' $1="/$2"');

  // Links between pages go to the English twins.
  out = out.replace(/ href="(\/[^"#]*)(#[^"]*)?"/g, (whole, path, hash = '') => {
    const twin = PAGES.find((p) => p.esPath === path);
    return twin ? ` href="${twin.enPath}${hash}"` : whole;
  });

  // Language link points back to the Spanish page.
  const toggle = /<a\s+class="language-toggle"\s+id="site-language"\s+href="[^"]*"\s+hreflang="en"([^>]*)>ES<\/a>/;
  if (!toggle.test(out)) throw new Error('No se encontró el enlace de idioma');
  out = out.replace(toggle, `<a class="language-toggle" id="site-language" href="${page.esPath}" hreflang="es"$1>EN</a>`);

  // Press documents in English.
  out = out.replace(/<a\s[^>]*data-en="[^"]+"[^>]*>/g, (tag) => {
    const en = tag.match(/data-en="([^"]+)"/);
    return en ? tag.replace(/ href="[^"]*"/, ` href="${en[1]}"`) : tag;
  });

  out = out.replace('<!DOCTYPE html>', `<!DOCTYPE html>\n<!-- Generado desde site/${page.es} por scripts/build-site-en.mjs. No editar a mano: npm run site -->`);
  return [out, [...missing]];
}

// Returns [{ page, html, missing }] for every page.
export function buildFromDisk() {
  const dictionary = readDictionary();
  return PAGES.map((page) => {
    const [html, missing] = buildEnglishPage(readFileSync(join(siteDir, page.es), 'utf8'), dictionary, page);
    return { page, html, missing };
  });
}

// /es/ serves the Spanish home from one folder down, so its local files load from the site root.
export const spanishHome = () => readFileSync(join(siteDir, 'index.html'), 'utf8').replace(/ (src|href)="(?![a-z]+:|#|\/)([^"]+)"/g, ' $1="/$2"');

// Writes site/es/index.html and every English page; returns what it wrote, with the text left untranslated.
export function writePages() {
  const written = [{ path: 'es/index.html', missing: [] }];
  writeFileSync(join(siteDir, 'es/index.html'), spanishHome());
  for (const { page, html, missing } of buildFromDisk()) {
    mkdirSync(dirname(join(siteDir, page.en)), { recursive: true });
    writeFileSync(join(siteDir, page.en), html);
    written.push({ path: page.en, missing });
  }
  return written;
}
