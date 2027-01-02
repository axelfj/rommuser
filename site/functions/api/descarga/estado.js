// GET /api/descarga/estado?track=<slug> → { "available": true|false, "release": "YYYY-MM-DD" | null }.
// Public and without the Drive link: the download page uses it to say "out on …" before anyone leaves an email.
import { DOWNLOADS, RELEASES, isAvailable } from '../../_lib/downloads.js';
import { cleanSlug } from '../../_lib/soundcloud.js';

export async function onRequestGet({ request }) {
  const slug = cleanSlug(new URL(request.url).searchParams.get('track'));
  const found = Object.hasOwn(DOWNLOADS, slug);
  const body = found ? { available: isAvailable(slug), release: RELEASES[slug] || null } : { error: 'not_found' };
  return new Response(JSON.stringify(body), {
    status: found ? 200 : 404,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
