// The light band under the hero: the next releases and shows, read from the MÚSICA cards (data-release) and the
// next-show card (data-show-date), so a date only ever lives in one place. Mixtapes and free downloads that have no card
// until they come out are written in the band's own .dates-more list and link to SoundCloud, where they will appear. Past dates drop out on their own; with
// nothing ahead the band stays hidden. It is a tape that never stops moving (it waits under the pointer or the
// keyboard focus, so a date can be tapped), and it can be grabbed and dragged either way with a finger or the mouse; let
// go and it glides, then carries on by itself (Axel 02/01/2027); each date reads like a station on a dial, saying whether it is a release (with its label) or a show and jumping to its section; a date that is today pulses.
import { MONTHS, todayInCostaRica } from './lib/dates.js';
import { pageLanguage, tr } from './lib/i18n.js';

function upcomingDates(today) {
  const items = [];
  document.querySelectorAll('.tracks .track[data-release]').forEach((card) => {
    const title = card.querySelector('.track-info strong')?.textContent.trim();
    if (title && card.dataset.release >= today) {
      const label = card.querySelector('.track-info small')?.textContent.split('·')[0].trim();
      items.push({
        date: card.dataset.release,
        text: title,
        kind: [tr('LANZAMIENTO'), label].filter(Boolean).join(' · '),
        href: '#musica',
        presave: card.classList.contains('presave') ? card.href : '',
      });
    }
  });
  document.querySelectorAll('.next-show[data-show-date]').forEach((show) => {
    const name = show.querySelector('h3')?.textContent.trim();
    const text = [name, show.dataset.showPlace].filter(Boolean).join(', ');
    if (name && show.dataset.showDate >= today) items.push({ date: show.dataset.showDate, text, kind: tr('EN VIVO'), href: '#vivo' });
  });
  document.querySelectorAll('.dates-more [data-date]').forEach((row) => {
    if (row.dataset.date < today) return;
    const [name, kind] = ['b', 'small'].map((tag) => row.querySelector(tag).textContent.trim());
    items.push({ date: row.dataset.date, text: name, kind, href: 'https://soundcloud.com/rommuser' });
  });
  return items.sort((a, b) => (a.date < b.date ? -1 : 1));
}

function list(items, today) {
  const months = MONTHS[pageLanguage()];
  const g = document.createDocumentFragment();
  for (const { date, text, kind, href } of items) {
    const item = document.createElement('a');
    item.className = 'dates-item';
    item.href = href;
    if (!href.startsWith('#')) {
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
    }
    if (date === today) item.classList.add('is-today');
    const time = document.createElement('time');
    time.dateTime = date;
    const [, m, d] = date.split('-');
    const day = document.createElement('b');
    day.textContent = d;
    time.append(day, ` ${months[m - 1]}`);
    const label = document.createElement('small');
    label.textContent = kind;
    item.append(time, ` ${text} `, label);
    g.append(item);
  }
  return g;
}

// Two equal halves, each at least as wide as the screen, slide by exactly one half: the loop has no seam. Only the first
// list is for screen readers and the keyboard; the rest are copies. Returns the width of one half.
function roll(track, items, today) {
  const tape = document.createElement('div');
  tape.className = 'dates-tape';
  tape.append(list(items, today));
  track.append(tape);
  const width = Math.max(1, tape.scrollWidth);
  const repeats = Math.max(1, Math.ceil(Math.max(window.screen.width, window.innerWidth) / width));
  for (let i = 1; i < repeats * 2; i += 1) {
    const copy = list(items, today);
    copy.querySelectorAll('a').forEach((a) => {
      a.tabIndex = -1;
      a.setAttribute('aria-hidden', 'true');
    });
    tape.append(copy);
  }
  return { tape, loop: width * repeats };
}

// The tape's speed when left alone, in pixels a second, and how fast a flung tape slows back down to it.
export const SPEED = 55;
const GLIDE = 0.92;
// A press that moves less than this is a tap on a date, not a drag.
const TAP = 6;

// Where the tape sits, always inside one loop (0 to -loop), so it can be dragged forever either way.
export function wrap(x, loop) {
  const r = x % loop;
  return r > 0 ? r - loop : r;
}

// One frame: left alone the tape runs left at SPEED; a fling's speed eases back to it.
export function step(state, dt, loop) {
  const v = state.held ? 0 : SPEED + (state.v - SPEED) * GLIDE ** (dt * 60);
  return { ...state, v, x: wrap(state.x - v * dt, loop) };
}

// The tape follows the pointer while it is held; the last moves give the speed it is let go with.
function grab(track, tape, loop) {
  let state = { x: 0, v: SPEED, held: false, hover: false };
  let press = null;
  let last = performance.now();
  const paint = () => {
    tape.style.transform = `translate3d(${state.x.toFixed(1)}px,0,0)`;
  };
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const waiting = !state.held && (state.hover || track.matches(':has(:focus-visible)'));
    if (!waiting) state = step(state, dt, loop);
    paint();
    requestAnimationFrame(tick);
  };
  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    press = { id: e.pointerId, x: e.clientX, at: state.x, t: e.timeStamp, moved: false, samples: [] };
    state = { ...state, held: true, v: 0 };
  });
  track.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x;
    if (!press.moved && Math.abs(dx) < TAP) return;
    if (!press.moved) {
      press.moved = true;
      track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');
    }
    state = { ...state, x: wrap(press.at + dx, loop) };
    press.samples.push([e.timeStamp, e.clientX]);
    if (press.samples.length > 5) press.samples.shift();
  });
  const letGo = (e) => {
    if (!press || e.pointerId !== press.id) return;
    const [first, end] = [press.samples[0], press.samples.at(-1)];
    // The speed of the last moves, leftwards positive like the tape's own run.
    const fling = first && end && end[0] > first[0] ? ((first[1] - end[1]) / (end[0] - first[0])) * 1000 : SPEED;
    state = { ...state, held: false, v: press.moved ? Math.max(-3000, Math.min(3000, fling)) : SPEED };
    if (press.moved) track.dataset.dragged = '1';
    else delete track.dataset.dragged;
    track.classList.remove('is-dragging');
    press = null;
  };
  track.addEventListener('pointerup', letGo);
  track.addEventListener('pointercancel', letGo);
  // A drag is not a tap: the date it ends on does not open.
  track.addEventListener('click', (e) => {
    if (!track.dataset.dragged) return;
    e.preventDefault();
    delete track.dataset.dragged;
  }, true);
  track.addEventListener('dragstart', (e) => e.preventDefault());
  // Only a real pointer resting on it makes it wait: on a phone a tap would leave it stopped.
  if (matchMedia('(hover: hover)').matches) {
    track.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') state = { ...state, hover: true };
    });
    track.addEventListener('pointerleave', () => {
      state = { ...state, hover: false };
    });
  }
  paint();
  requestAnimationFrame(tick);
}

export function initDatesBand() {
  const band = document.querySelector('.dates-band');
  const track = band?.querySelector('.dates-track');
  if (!track) return;
  const today = todayInCostaRica();
  const items = upcomingDates(today);
  if (!items.length) return;
  band.hidden = false;
  const { tape, loop } = roll(track, items, today);
  grab(track, tape, loop);
  // The nearest pre-save gets its button beside the band's title.
  const next = items.find((i) => i.presave);
  if (next) {
    const cta = document.createElement('a');
    cta.className = 'dates-presave';
    cta.href = next.presave;
    cta.target = '_blank';
    cta.rel = 'noopener noreferrer';
    cta.textContent = `PRE-SAVE ${next.text}`;
    band.querySelector('.dates-label').after(cta);
  }
}
