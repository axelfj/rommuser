import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet as start } from '../site/functions/api/soundcloud/start.js';
import { onRequestGet as callback } from '../site/functions/api/soundcloud/callback.js';
import { onRequestGet as link } from '../site/functions/api/descarga/link.js';
import { DOWNLOADS } from '../site/functions/_lib/downloads.js';
import { followCookie } from '../site/functions/_lib/soundcloud.js';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

const PAGES = [
  { slug: 'addicted', folder: '15vW4GPa4QaCHcv9D1JoMRGGTgqFHe9CM' },
  { slug: 'mirage', folder: '1y0IyeHfIuhDDXirE6RkOrrbTLHJ_u0NE' },
  { slug: 'faded', folder: '17z5niS1gybhc6WJzzsoagTGD0579FQHv' },
  { slug: 'tastes-good-x-ballo', folder: null }, // out 08/01/2027, Drive folder pending
];

it.each(PAGES)('la descarga gratis de $slug pide el correo (hoja del Golden Circle), luego el follow en SoundCloud, y el link de Drive nunca está en la página', ({ slug, folder }) => {
  const page = read(`descarga/${slug}/index.html`);
  const home = read('index.html');
  const endpoint = home.match(/class="fan-form"\s+data-endpoint="([^"]+)"/)[1];
  expect(page).toContain(`data-endpoint="${endpoint}"`);
  expect(page).toContain(`data-source="descarga-${slug}"`);
  expect(page).toContain(`name="origen" value="descarga-${slug}"`);
  expect(page).toContain('data-sitekey=');
  expect(page).toContain('name="website"');
  const step = page.match(/<div class="download-step" hidden>([\s\S]*?)\n {8}<\/div>\n/)[1];
  expect(step).toContain(`href="/api/soundcloud/start?track=${slug}">SEGUIR EN SOUNDCLOUD<`);
  expect(step).not.toMatch(/instagram|spotify|youtube/i);
  const ready = page.match(/<div class="download-ready" data-track="([a-z-]+)" hidden>([\s\S]*?)\n {8}<\/div>\n/);
  expect(ready[1]).toBe(slug);
  expect(ready[2]).toMatch(/<a class="button download-link"[^>]*>DESCARGAR WAV</);
  for (const network of ['instagram.com/rommuser', 'open.spotify.com/artist/', 'youtube.com/channel/']) expect(ready[2]).toContain(network);
  expect(page).not.toContain('drive.google.com');
  expect(DOWNLOADS[slug]).toBe(folder ? `https://drive.google.com/drive/folders/${folder}?usp=sharing` : '');
  expect(page).toContain(`src="/assets/covers/${slug}.webp"`);
  expect(page).not.toMatch(/\.(mp3|wav)"/);
  expect(page).not.toMatch(/hypeddit/i);
  const en = read(`en/download/${slug}/index.html`);
  expect(en).toContain('<html lang="en">');
  expect(en).toContain('>CONTINUE<');
  expect(en).toContain('>FOLLOW ON SOUNDCLOUD<');
  expect(en).toContain('>DOWNLOAD WAV<');
  expect(en).not.toContain('drive.google.com');
  expect(en).toContain(`href="/descarga/${slug}/" hreflang="es"`);
  expect(read('sitemap.xml')).toContain(`https://rommuser.com/en/download/${slug}/</loc>`);
});

describe('follow de SoundCloud en un clic (site/functions/api/soundcloud)', () => {
  const env = { SC_CLIENT_ID: 'cid', SC_CLIENT_SECRET: 'secret' };
  afterEach(() => vi.unstubAllGlobals());

  it('sin la app de SoundCloud configurada no se desbloquea nada: vuelve a la página con ?sc=error', async () => {
    const response = await start({ request: new Request('https://rommuser.com/api/soundcloud/start?track=mirage'), env: {} });
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/descarga/mirage/?sc=error');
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
    const cookies = response.headers.getSetCookie();
    expect(cookies[0]).toMatch(/^rommuser_sc=; .*Max-Age=0/);
    expect(cookies[1]).toMatch(/^rommuser_follow=\d{10}\.[\w-]+; Path=\/api\/descarga; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/);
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
    const failedResponse = await callback({ request: failed, env });
    expect(failedResponse.headers.get('Location')).toBe('/en/download/addicted/?sc=error');
    expect(failedResponse.headers.getSetCookie().join()).not.toContain('rommuser_follow');
  });

  it('el link de Drive solo sale con la cookie firmada del follow, y no sirve una falsa, vencida o firmada con otra clave', async () => {
    const ask = async (cookie, track = 'mirage') =>
      link({ request: new Request(`https://rommuser.com/api/descarga/link?track=${track}`, { headers: cookie ? { Cookie: cookie } : {} }), env });
    const valid = (await followCookie('secret')).split(';')[0];
    const ok = await ask(valid);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ url: DOWNLOADS.mirage });
    expect(ok.headers.get('Cache-Control')).toContain('no-store');
    expect((await ask('')).status).toBe(403);
    expect((await ask('rommuser_follow=9999999999.fake')).status).toBe(403);
    expect((await ask((await followCookie('otra-clave')).split(';')[0])).status).toBe(403);
    expect((await ask((await followCookie('secret', Date.now() - 31 * 86400000)).split(';')[0])).status).toBe(403);
    expect((await ask(valid, 'no-existe')).status).toBe(404);
    // A page that is up before its release: followers hear "come back on release day", nobody gets a link.
    expect((await ask(valid, 'tastes-good-x-ballo')).status).toBe(503);
    expect((await ask('', 'tastes-good-x-ballo')).status).toBe(403);
    expect((await ask(valid, '__proto__')).status).toBe(404);
  });
});
