import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet as start } from '../site/functions/api/soundcloud/start.js';
import { onRequestGet as callback } from '../site/functions/api/soundcloud/callback.js';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

const DOWNLOADS = [
  { slug: 'addicted', folder: '15vW4GPa4QaCHcv9D1JoMRGGTgqFHe9CM' },
  { slug: 'mirage', folder: '1y0IyeHfIuhDDXirE6RkOrrbTLHJ_u0NE' },
  { slug: 'faded', folder: '17z5niS1gybhc6WJzzsoagTGD0579FQHv' },
];

it.each(DOWNLOADS)('la descarga gratis de $slug pide el correo (hoja del Golden Circle), luego un follow, y abre su carpeta de Drive (WAV), sin audio en el sitio', ({ slug, folder }) => {
  const page = read(`descarga/${slug}/index.html`);
  const home = read('index.html');
  const endpoint = home.match(/class="fan-form"\s+data-endpoint="([^"]+)"/)[1];
  expect(page).toContain(`data-endpoint="${endpoint}"`);
  expect(page).toContain(`data-source="descarga-${slug}"`);
  expect(page).toContain(`name="origen" value="descarga-${slug}"`);
  expect(page).toContain('data-sitekey=');
  expect(page).toContain('name="website"');
  const step = page.match(/<div class="download-step" hidden>([\s\S]*?)\n {8}<\/div>\n/)[1];
  expect(step).toContain(`href="/api/soundcloud/start?track=${slug}" data-follow>SEGUIR EN SOUNDCLOUD<`);
  for (const network of ['instagram.com/rommuser', 'tiktok.com/@rommuser', 'open.spotify.com/artist/', 'youtube.com/channel/']) {
    expect(step).toMatch(new RegExp(`href="https://[^"]*${network.replace(/[./]/g, '\\$&')}[^"]*"[^>]*data-follow`));
  }
  expect(step).not.toContain('drive.google.com');
  expect(page).toMatch(new RegExp(`<div class="download-ready" hidden>[\\s\\S]*?href="https://drive\\.google\\.com/drive/folders/${folder}[^"]*"[^>]*>DESCARGAR WAV<`));
  expect(page).toContain(`src="/assets/covers/${slug}.webp"`);
  expect(page).not.toMatch(/\.(mp3|wav)"/);
  expect(page).not.toMatch(/hypeddit/i);
  const en = read(`en/download/${slug}/index.html`);
  expect(en).toContain('<html lang="en">');
  expect(en).toContain('>CONTINUE<');
  expect(en).toContain('>FOLLOW ON SOUNDCLOUD<');
  expect(en).toContain('>DOWNLOAD WAV<');
  expect(en).toContain(`href="/descarga/${slug}/" hreflang="es"`);
  expect(read('sitemap.xml')).toContain(`https://rommuser.com/en/download/${slug}/</loc>`);
});

describe('follow de SoundCloud en un clic (site/functions/api/soundcloud)', () => {
  const env = { SC_CLIENT_ID: 'cid', SC_CLIENT_SECRET: 'secret' };
  afterEach(() => vi.unstubAllGlobals());

  it('sin la app de SoundCloud configurada, el botón abre el perfil como las demás redes', async () => {
    const response = await start({ request: new Request('https://rommuser.com/api/soundcloud/start?track=mirage'), env: {} });
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('https://soundcloud.com/rommuser');
  });

  it('con la app, manda a SoundCloud con PKCE y guarda el estado en una cookie corta', async () => {
    const response = await start({ request: new Request('https://rommuser.com/api/soundcloud/start?track=mirage&lang=en'), env });
    const location = new URL(response.headers.get('Location'));
    expect(location.origin + location.pathname).toBe('https://secure.soundcloud.com/authorize');
    expect(location.searchParams.get('client_id')).toBe('cid');
    expect(location.searchParams.get('redirect_uri')).toBe('https://rommuser.com/api/soundcloud/callback');
    expect(location.searchParams.get('code_challenge_method')).toBe('S256');
    expect(location.searchParams.get('client_secret')).toBeNull();
    const cookie = response.headers.get('Set-Cookie');
    expect(cookie).toMatch(/^rommuser_sc=[\w-]+\.[\w-]+\.mirage\.en; Path=\/api\/soundcloud; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/);
    expect(cookie.split('=')[1].split('.')[0]).toBe(location.searchParams.get('state'));
  });

  it('al volver, cambia el código por un token, sigue a ROMMUSER y regresa a la página con ?sc=ok', async () => {
    const calls = [];
    vi.stubGlobal('fetch', async (url, init = {}) => {
      calls.push([String(url), init.method || 'GET', init.headers?.Authorization]);
      if (String(url).endsWith('/oauth/token')) return Response.json({ access_token: 'tok' });
      if (String(url).includes('/resolve?')) return Response.json({ id: 123 });
      return new Response(null, { status: 200 });
    });
    const request = new Request('https://rommuser.com/api/soundcloud/callback?code=abc&state=st', {
      headers: { Cookie: 'other=1; rommuser_sc=st.verifier.faded.es' },
    });
    const response = await callback({ request, env });
    expect(response.headers.get('Location')).toBe('/descarga/faded/?sc=ok');
    expect(response.headers.get('Set-Cookie')).toContain('Max-Age=0');
    expect(calls.map(([url, method]) => `${method} ${url.split('?')[0]}`)).toEqual([
      'POST https://secure.soundcloud.com/oauth/token',
      'GET https://api.soundcloud.com/resolve',
      'PUT https://api.soundcloud.com/me/followings/123',
    ]);
    expect(calls[2][2]).toBe('OAuth tok');
  });

  it('si el estado no coincide o SoundCloud falla, regresa con ?sc=error y nunca a otra web', async () => {
    const forged = new Request('https://rommuser.com/api/soundcloud/callback?code=abc&state=otro', {
      headers: { Cookie: 'rommuser_sc=st.verifier.https:--evil.en' },
    });
    expect((await callback({ request: forged, env })).headers.get('Location')).toBe('/en/?sc=error');
    vi.stubGlobal('fetch', async () => new Response('no', { status: 401 }));
    const failed = new Request('https://rommuser.com/api/soundcloud/callback?code=abc&state=st', {
      headers: { Cookie: 'rommuser_sc=st.verifier.addicted.en' },
    });
    expect((await callback({ request: failed, env })).headers.get('Location')).toBe('/en/download/addicted/?sc=error');
  });
});
