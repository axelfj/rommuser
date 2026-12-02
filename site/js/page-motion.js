// Home page motion: the page is a radio. Each section is a station; the menu underlines the station on screen, and each time a new station comes in
// one red line sweeps down the screen. Each station opens like a slit of light the first time it is seen, and shows,
// contacts and the Golden Circle tip up into place. Transforms and opacity only, so iPhones keep 60 fps.
// It plays for everyone, also with the system's reduce-motion setting on (Axel, 18.11).
// The CSS is in css/components/motion.css. Everything that hides waits for html.motion, so without JavaScript
// nothing is hidden.

const STATIONS = ['#inicio', '#musica', '#vivo', '#artista', '#contacto'];
const RISE = [
  '#vivo .show-row',
  '#contacto .contact-entry',
  '.fan-strip > *',
].join(',');
const APERTURES = '.artist-home main > section:not(.hero)';

const clamp = (n) => Math.min(1, Math.max(0, n));

// How far through the stations a scroll position is: 0 at the first station's top, 1 at the second's, and so on.
export function stationProgress(scroll, tops) {
  if (!tops.length) return 0;
  let p = 0;
  for (let i = 0; i < tops.length; i++) {
    if (scroll < tops[i]) break;
    const next = tops[i + 1];
    p = next === undefined ? i : i + clamp((scroll - tops[i]) / Math.max(1, next - tops[i]));
  }
  return p;
}

function startStations(calm) {
  const stations = STATIONS.map((id) => ({ id, section: document.querySelector(id) })).filter((s) => s.section);
  if (stations.length < 2) return;
  const nav = document.querySelector('.artist-home > header nav');
  const links = stations.map((s) => nav?.querySelector(`a[href="${s.id}"]`));
  const sweep = document.createElement('span');
  sweep.className = 'tuner-sweep';
  sweep.setAttribute('aria-hidden', 'true');
  document.body.append(sweep);
  let on = -1;
  let lastSweep = 0;
  let frame = 0;
  const paint = () => {
    frame = 0;
    const header = document.querySelector('.artist-home > header')?.offsetHeight || 0;
    const tops = stations.map((s, i) => (i === 0 ? 0 : s.section.getBoundingClientRect().top + scrollY - header));
    // At the foot of the page the last station is on, even when it is too short to reach the top (BOOKINGS, Axel 02.12).
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const now = atEnd ? stations.length - 1 : Math.min(stations.length - 1, Math.floor(stationProgress(scrollY + 2, tops) + 0.2));
    if (now === on) return;
    const first = on === -1;
    on = now;
    links.forEach((a, i) => a?.classList.toggle('is-tuned', i === on));
    // One sweep per arrival: scrolling fast past several stations draws a single line, not a burst of them.
    if (!calm && !first && performance.now() - lastSweep > 1200) {
      lastSweep = performance.now();
      sweep.classList.remove('go');
      void sweep.offsetWidth;
      sweep.classList.add('go');
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('load', schedule);
  paint();
}

function onFirstSight(elements, options, show) {
  const seen = new IntersectionObserver((entries) => {
    const fresh = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    fresh.forEach((el, i) => {
      seen.unobserve(el);
      show(el, i);
    });
  }, options);
  elements.forEach((el) => seen.observe(el));
  return seen;
}

// How long a section takes to open, and its curve: the same numbers as .motion .aperture.is-open in motion.css.
export const OPEN_MS = 450;
const OPEN_CURVE = [0.6, 0, 0.25, 1];

// The time (0 to 1) at which a CSS cubic-bezier curve reaches a given progress, so a row can come in at the very
// moment the opening slit reaches it.
export function curveTime(progress, [x1, y1, x2, y2] = OPEN_CURVE) {
  const bez = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bez(mid, y1, y2) < progress) lo = mid;
    else hi = mid;
  }
  return bez((lo + hi) / 2, x1, x2);
}

const RISE_MS = 260;

function riseIn(el, delay) {
  el.style.transitionDelay = `${Math.round(delay)}ms`;
  el.classList.add('is-in');
  setTimeout(() => {
    el.classList.remove('rise', 'is-in');
    el.style.transitionDelay = '';
  }, delay + RISE_MS + 200);
}

export function initPageMotion() {
  if (!document.querySelector('.artist-home > header')) return;
  // The motion always plays, whatever the system's reduce-motion setting (Axel, 18.11: Windows and macOS alike).
  startStations(false);
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('motion');
  document.documentElement.style.setProperty('--open-ms', `${OPEN_MS}ms`);
  // Rows folded inside a <details> (older years of shows) are left alone: they appear when it opens.
  const rising = [...document.querySelectorAll(RISE)].filter((el) => !el.closest('details'));
  rising.forEach((el) => el.classList.add('rise'));
  // Rows further down, which the opening does not reach on screen, come in as they are scrolled to.
  const later = onFirstSight(rising, { rootMargin: '0px', threshold: 0 }, (el, i) => riseIn(el, Math.min(i, 5) * 50));
  const apertures = document.querySelectorAll(APERTURES);
  apertures.forEach((s) => s.classList.add('aperture'));
  // A section opens as soon as a tenth of the screen shows it, so the scan is seen and nothing waits half a screen
  // (Axel, 27.11), and each row on screen comes in just as the slit, opening from the middle, reaches it. This is
  // read from the scroll position and not an IntersectionObserver: Chrome counts a closed section as only its slit,
  // which is half a screen or more below the section's top, so the opening came late.
  const open = (section) => {
    section.classList.add('is-open');
    const box = section.getBoundingClientRect();
    const half = box.height / 2 || 1;
    for (const el of section.querySelectorAll('.rise:not(.is-in)')) {
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) continue;
      later.unobserve(el);
      const mid = r.top + r.height / 2 - box.top;
      const reach = Math.min(1, Math.abs(mid - half) / half);
      riseIn(el, curveTime(reach) * OPEN_MS * 0.85);
    }
  };
  const closed = new Set(apertures);
  let frame = 0;
  const look = () => {
    frame = 0;
    for (const section of closed) {
      const r = section.getBoundingClientRect();
      if (r.top < innerHeight * 0.9 && r.bottom > 0) {
        closed.delete(section);
        open(section);
      }
    }
    if (!closed.size) {
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(look);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('load', schedule);
  look();
}
