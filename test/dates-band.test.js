import { beforeAll, expect, it, vi } from 'vitest';

// PACMAN (15/01/2027, no SoundCloud link) keeps .presave on its day so the card can reuse the smartlink, but the
// band must stop asking for a pre-save once the card reads ESCUCHAR. A later pre-save still gets the button.
const card = (title, release, href) => ({
  dataset: { release },
  href,
  classList: { contains: (c) => c === 'presave' },
  querySelector: (sel) => (sel.endsWith('strong') ? { textContent: title } : { textContent: 'DECYPHER' }),
});
const cards = [card('PACMAN', '2027-01-15', 'https://create.ffm.to/rommuserpacmanpacman'), card('FORGET', '2027-02-19', 'https://example.com/forget')];

let upcomingDates;
beforeAll(async () => {
  vi.stubGlobal('document', {
    documentElement: { lang: 'es' },
    querySelectorAll: (sel) => (sel.startsWith('.tracks') ? cards : []),
  });
  ({ upcomingDates } = await import('../site/js/dates-band.js'));
});

it('asks for the pre-save the day before release', () => {
  const [pacman, forget] = upcomingDates('2027-01-14');
  expect(pacman.presave).toBe('https://create.ffm.to/rommuserpacmanpacman');
  expect(forget.presave).toBe('https://example.com/forget');
});

it('on release day keeps the date on the band but drops its PRE-SAVE, leaving the next pre-save', () => {
  const [pacman, forget] = upcomingDates('2027-01-15');
  expect(pacman.text).toBe('PACMAN');
  expect(pacman.presave).toBe('');
  expect(forget.presave).toBe('https://example.com/forget');
});

it('the day after, the release leaves the band', () => {
  expect(upcomingDates('2027-01-16').map((i) => i.text)).toEqual(['FORGET']);
});
