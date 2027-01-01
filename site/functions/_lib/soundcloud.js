// The SoundCloud follow that unlocks the free downloads (/descarga/<track>/). Following ROMMUSER on SoundCloud is
// required (Axel, 01/01/2027); the Drive link is never in the page.
// start.js sends the visitor to SoundCloud's own consent screen (OAuth 2.1 with PKCE); callback.js trades the code
// for a token, follows ROMMUSER on the visitor's behalf (PUT /me/followings/<id>), leaves a signed 30-day "follows"
// cookie and sends them back to the page with ?sc=ok. The page then asks ../api/descarga/link for the track's Drive
// folder, which only answers with that cookie. Nothing about the visitor is stored; the token is used once and dropped.
//
// Cloudflare Pages > rommuser-web > Settings > Environment variables (encrypted):
//   SC_CLIENT_ID, SC_CLIENT_SECRET  from soundcloud.com/you/apps (needs Artist Pro), with redirect URI
//                                   https://rommuser.com/api/soundcloud/callback
//   SC_ARTIST_ID (optional)         ROMMUSER's numeric SoundCloud id; without it the profile URL is resolved each time.
// SC_CLIENT_SECRET also signs the "follows" cookie. Without the credentials nobody can unlock a download.

export const PROFILE = 'https://soundcloud.com/rommuser';
export const AUTHORIZE = 'https://secure.soundcloud.com/authorize';
export const TOKEN = 'https://secure.soundcloud.com/oauth/token';
export const API = 'https://api.soundcloud.com';
export const COOKIE = 'rommuser_sc';

const SLUG = /^[a-z0-9-]{1,40}$/;

export const cleanSlug = (value) => (SLUG.test(value || '') ? value : '');
export const cleanLang = (value) => (value === 'en' ? 'en' : 'es');

// Only our own download pages, never a URL from the query string: no open redirect.
export const pagePath = (slug, lang) => {
  if (!slug) return lang === 'en' ? '/en/' : '/es/';
  return lang === 'en' ? `/en/download/${slug}/` : `/descarga/${slug}/`;
};

const base64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const randomToken = (size = 32) => base64url(crypto.getRandomValues(new Uint8Array(size)));

export const challengeFor = async (verifier) =>
  base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));

export const readCookie = (request, name) => {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
};

export const cookie = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/api/soundcloud; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

export const redirect = (location, ...setCookies) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  for (const value of setCookies) if (value) headers.append('Set-Cookie', value);
  return new Response(null, { status: 302, headers });
};

// The proof that this browser followed ROMMUSER through our SoundCloud app: "<expiry>.<HMAC-SHA256(expiry)>".
export const FOLLOW_COOKIE = 'rommuser_follow';
export const FOLLOW_DAYS = 30;

const hmac = async (secret, text) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`follows:${text}`)));
};

export const followCookie = async (secret, now = Date.now()) => {
  const expiry = String(Math.floor(now / 1000) + FOLLOW_DAYS * 86400);
  return `${FOLLOW_COOKIE}=${expiry}.${await hmac(secret, expiry)}; Path=/api/descarga; Max-Age=${FOLLOW_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
};

export const followVerified = async (request, secret, now = Date.now()) => {
  const [expiry, signature] = readCookie(request, FOLLOW_COOKIE).split('.');
  if (!secret || !/^\d{10}$/.test(expiry || '') || !signature) return false;
  if (Number(expiry) * 1000 < now) return false;
  const expected = await hmac(secret, expiry);
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
};
