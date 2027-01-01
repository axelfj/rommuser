// GET /api/soundcloud/callback?code=…&state=… (SoundCloud sends the visitor here after they accept).
// Follows ROMMUSER with the visitor's token and returns them to the download page. See ../../_lib/soundcloud.js.
import { API, COOKIE, PROFILE, TOKEN, cleanLang, cleanSlug, cookie, followCookie, pagePath, readCookie, redirect } from '../../_lib/soundcloud.js';

const artistId = async (env, auth) => {
  if (/^\d+$/.test(env.SC_ARTIST_ID || '')) return env.SC_ARTIST_ID;
  const response = await fetch(`${API}/resolve?url=${encodeURIComponent(PROFILE)}`, { headers: auth });
  if (!response.ok) throw new Error(`resolve ${response.status}`);
  const user = await response.json();
  if (!user.id) throw new Error('resolve without id');
  return String(user.id);
};

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const [state, verifier, rawSlug, rawLang] = readCookie(request, COOKIE).split('.');
  const slug = cleanSlug(rawSlug);
  const lang = cleanLang(rawLang);
  const back = (result, proof) => redirect(`${pagePath(slug, lang)}?sc=${result}`, cookie('', 0), proof);
  const code = url.searchParams.get('code');
  if (!state || !verifier || !code || url.searchParams.get('state') !== state) return back('error');
  if (!env.SC_CLIENT_ID || !env.SC_CLIENT_SECRET) return back('error');
  try {
    const tokenResponse = await fetch(TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: env.SC_CLIENT_ID,
        client_secret: env.SC_CLIENT_SECRET,
        redirect_uri: `${url.origin}/api/soundcloud/callback`,
        code_verifier: verifier,
        code,
      }),
    });
    if (!tokenResponse.ok) throw new Error(`token ${tokenResponse.status}`);
    const { access_token: token } = await tokenResponse.json();
    if (!token) throw new Error('token missing');
    const auth = { Authorization: `OAuth ${token}`, Accept: 'application/json' };
    const follow = await fetch(`${API}/me/followings/${await artistId(env, auth)}`, { method: 'PUT', headers: auth });
    if (!follow.ok) throw new Error(`follow ${follow.status}`);
    return back('ok', await followCookie(env.SC_CLIENT_SECRET));
  } catch (error) {
    console.log('soundcloud follow failed', error.message);
    return back('error');
  }
}
