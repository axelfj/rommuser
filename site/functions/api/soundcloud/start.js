// GET /api/soundcloud/start?track=<slug>&lang=es|en → SoundCloud's consent screen. See ../../_lib/soundcloud.js.
import { AUTHORIZE, challengeFor, cleanLang, cleanSlug, cookie, pagePath, randomToken, redirect } from '../../_lib/soundcloud.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const slug = cleanSlug(url.searchParams.get('track'));
  const lang = cleanLang(url.searchParams.get('lang'));
  if (!env.SC_CLIENT_ID || !env.SC_CLIENT_SECRET) {
    console.log('soundcloud follow: SC_CLIENT_ID / SC_CLIENT_SECRET missing');
    return redirect(`${pagePath(slug, lang)}?sc=error`);
  }
  const state = randomToken(18);
  const verifier = randomToken(48);
  const authorize = new URL(AUTHORIZE);
  authorize.search = new URLSearchParams({
    client_id: env.SC_CLIENT_ID,
    redirect_uri: `${url.origin}/api/soundcloud/callback`,
    response_type: 'code',
    code_challenge: await challengeFor(verifier),
    code_challenge_method: 'S256',
    state,
  }).toString();
  return redirect(authorize.toString(), cookie([state, verifier, slug, lang].join('.'), 600));
}
