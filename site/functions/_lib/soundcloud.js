// One-click SoundCloud follow for the free download pages (/descarga/<track>/).
// start.js sends the visitor to SoundCloud's own consent screen (OAuth 2.1 with PKCE); callback.js trades the code
// for a token, follows ROMMUSER on the visitor's behalf (PUT /me/followings/<id>) and sends them back to the page
// with ?sc=ok, where the download opens. Nothing about the visitor is stored; the token is used once and dropped.
//
// Cloudflare Pages > rommuser-web > Settings > Environment variables (encrypted):
//   SC_CLIENT_ID, SC_CLIENT_SECRET  from soundcloud.com/you/apps (needs Artist Pro), with redirect URI
//                                   https://rommuser.com/api/soundcloud/callback
//   SC_ARTIST_ID (optional)         ROMMUSER's numeric SoundCloud id; without it the profile URL is resolved each time.
// Without SC_CLIENT_ID the button still works: it opens soundcloud.com/rommuser like the other networks.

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

export const redirect = (location, setCookie) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  if (setCookie) headers.append('Set-Cookie', setCookie);
  return new Response(null, { status: 302, headers });
};
