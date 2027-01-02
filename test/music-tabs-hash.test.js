import { expect, it } from 'vitest';
import { tabForHash } from '../site/js/music-tabs.js';

// /es/#descargas opens DESCARGAS: each MÚSICA tab answers to its panel's id (review of #83, 02/01/2027).
const tab = (id) => ({ getAttribute: (name) => (name === 'aria-controls' ? id : null) });
const tabs = ['originales', 'remixes', 'mixtapes', 'descargas'].map(tab);

it('cada tab responde al nombre de su panel en la dirección', () => {
  expect(tabForHash('#descargas', tabs)).toBe(tabs[3]);
  expect(tabForHash('#remixes', tabs)).toBe(tabs[1]);
});

it('una sección que no es tab no cambia el tab', () => {
  expect(tabForHash('#vivo', tabs)).toBeUndefined();
  expect(tabForHash('', tabs)).toBeUndefined();
});
