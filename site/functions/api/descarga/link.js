// GET /api/descarga/link?track=<slug> → { "url": "<Drive folder>" } for a browser that followed ROMMUSER on
// SoundCloud through /api/soundcloud (signed cookie), 403 otherwise. See ../../_lib/soundcloud.js.
import { DOWNLOADS } from '../../_lib/downloads.js';
import { cleanSlug, followVerified } from '../../_lib/soundcloud.js';

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, private' },
  });

export async function onRequestGet({ request, env }) {
  const slug = cleanSlug(new URL(request.url).searchParams.get('track'));
  const url = Object.hasOwn(DOWNLOADS, slug) ? DOWNLOADS[slug] : '';
  if (!url) return json(404, { error: 'not_found' });
  if (!(await followVerified(request, env.SC_CLIENT_SECRET))) return json(403, { error: 'follow_required' });
  return json(200, { url });
}
