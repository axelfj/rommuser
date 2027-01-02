// The light band under the hero: the next releases and shows, read from the MÚSICA cards (data-release) and the
// next-show card (data-show-date), so a date only ever lives in one place. Mixtapes and free downloads that have no card
// until they come out are written in the band's own .dates-more list and link to SoundCloud, where they will appear; a free
// download with its own page (data-download = its slug) links to that page, taken from its DESCARGAS card so the link is
// already in the page's language. Past dates drop out on their own; with
// nothing ahead the band stays hidden. It is a tape that never stops moving (it waits under the pointer or the
// keyboard focus, so a date can be tapped); each date reads like a station on a dial, saying whether it is a release (with its label) or a show and jumping to its section; a date that is today pulses.
import { MONTHS, todayInCostaRica } from './lib/dates.js';
import { pageLanguage, tr } from './lib/i18n.js';

export function upcomingDates(today) {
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
        // On release day the card already reads ESCUCHAR (release-day.js), so only a date still ahead asks for a pre-save.
        presave: card.dataset.release > today && card.classList.contains('presave') ? card.href : '',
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
    const slug = row.dataset.download;
    const card = slug && [...document.querySelectorAll('.tracks a.download')].find((a) => a.getAttribute('href').split('/').includes(slug));
    items.push({ date: row.dataset.date, text: name, kind, href: card ? card.getAttribute('href') : 'https://soundcloud.com/rommuser' });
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
    if (/^[a-z]+:/.test(href)) {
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
// list is for screen readers and the keyboard; the rest are copies.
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
  tape.style.setProperty('--roll', `${Math.round((width * repeats) / 55)}s`);
}

export function initDatesBand() {
  const band = document.querySelector('.dates-band');
  const track = band?.querySelector('.dates-track');
  if (!track) return;
  const today = todayInCostaRica();
  const items = upcomingDates(today);
  if (!items.length) return;
  band.hidden = false;
  roll(track, items, today);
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
