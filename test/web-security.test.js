// Security checks for rommuser.com that run on every PR (the site is static, plus the SoundCloud Pages Function).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const list = (dir, ext) =>
  readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true })
    .filter((f) => f.endsWith(ext))
    .map((f) => `${dir}/${f}`);
const htmlPages = list('site', '.html').filter((f) => !f.startsWith('site/build/'));
const headers = read('site/_headers');
const csp = Object.fromEntries(
  headers.match(/Content-Security-Policy: ([^\n]+)/)[1].split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]),
);

describe('seguridad de rommuser.com', () => {
  it('cada formulario usa una acción de Turnstile que el Apps Script acepta (si no, los correos se pierden sin aviso)', () => {
    const accepted = [...read('integraciones/fans-sheet.gs').matchAll(/result\.action === '([\w-]+)'/g)].map((m) => m[1]);
    const used = list('site/js', '.js').flatMap((f) => [...read(f).matchAll(/createChallenge\([^,]+,\s*'([\w-]+)'\)/g)].map((m) => [f, m[1]]));
    const fanForms = used.filter(([f]) => /fan-form|download-form/.test(f));
    expect(fanForms.length).toBe(2);
    for (const [, action] of fanForms) expect(accepted).toContain(action);
  });

  it('la política de seguridad bloquea iframes ajenos, plugins y scripts de terceros no listados', () => {
    expect(csp['default-src']).toEqual(["'self'"]);
    expect(csp['frame-ancestors']).toEqual(["'none'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
    expect(csp['base-uri']).toEqual(["'self'"]);
    expect(csp['script-src']).not.toContain("'unsafe-inline'");
    expect(csp['script-src']).not.toContain("'unsafe-eval'");
    for (const host of csp['script-src'].filter((s) => s.startsWith('http'))) expect(host).toMatch(/^https:\/\//);
    expect(headers).toMatch(/X-Content-Type-Options: nosniff/);
    expect(headers).toMatch(/X-Frame-Options: DENY/);
    expect(headers).toMatch(/Strict-Transport-Security: max-age=\d+/);
    expect(headers).toMatch(/Referrer-Policy: strict-origin-when-cross-origin/);
  });

  it('ninguna página tiene scripts en línea ni manejadores onclick (la política los bloquearía)', () => {
    for (const page of htmlPages) {
      const html = read(page);
      for (const tag of html.match(/<script\b[^>]*>/g) || []) expect(tag, page).toMatch(/\bsrc=|type="application\/ld\+json"/);
      expect(html, page).not.toMatch(/\son[a-z]+="/);
      expect(html, page).not.toMatch(/href="javascript:/i);
    }
  });

  it('cada script externo de las páginas viene de un host permitido en la política', () => {
    for (const page of htmlPages) {
      for (const [, src] of read(page).matchAll(/<script[^>]*\bsrc="(https:[^"]+)"/g)) {
        expect(csp['script-src'], `${page}: ${src}`).toContain(new URL(src).origin);
      }
    }
  });

  it('los enlaces que abren otra pestaña no le dan control de la página al sitio ajeno (noopener)', () => {
    for (const page of htmlPages) {
      for (const tag of read(page).match(/<a\b[^>]*target="_blank"[^>]*>/g) || []) expect(tag, page).toMatch(/rel="[^"]*noopener/);
    }
  });

  it('no hay secretos en el sitio público ni en la función de SoundCloud', () => {
    const files = [...list('site', '.html'), ...list('site/js', '.js'), ...list('site/functions', '.js'), 'site/_headers'];
    for (const file of files) {
      const text = read(file);
      expect(text, file).not.toMatch(/-----BEGIN|sk_live_|AKIA[0-9A-Z]{16}|xox[bp]-/);
      expect(text, file).not.toMatch(/(client_secret|SC_CLIENT_SECRET|TURNSTILE_SECRET)\s*[:=]\s*['"][^'"]{8,}/);
    }
    // The function reads its credentials from Cloudflare's encrypted variables only.
    expect(read('site/functions/api/soundcloud/callback.js')).toContain('client_secret: env.SC_CLIENT_SECRET');
  });

  it('los formularios de correo tienen el campo trampa para bots y la verificación de Turnstile', () => {
    for (const page of htmlPages.filter((p) => /class="fan-form/.test(read(p)))) {
      const html = read(page);
      expect(html, page).toMatch(/<input class="fan-trap" name="website"[^>]*tabindex="-1"/);
      expect(html, page).toMatch(/id="fan-challenge" data-sitekey="0x[\w-]+"/);
    }
  });
});
