import { expect, it } from 'vitest';
import { SPEED, step, wrap } from '../site/js/dates-band.js';

// The dates band can be grabbed and dragged either way, then glides and carries on by itself (Axel 02/01/2027).
it('la cinta siempre queda dentro de una vuelta, se arrastre para donde se arrastre', () => {
  expect(wrap(-50, 400)).toBe(-50);
  expect(wrap(-450, 400)).toBe(-50);
  expect(wrap(30, 400)).toBe(-370);
  expect(wrap(830, 400)).toBe(-370);
});

it('sola corre a su velocidad hacia la izquierda, y agarrada no se mueve', () => {
  const alone = step({ x: 0, v: SPEED, held: false }, 1, 10000);
  expect(alone.x).toBeCloseTo(-SPEED);
  const held = step({ x: -20, v: 0, held: true }, 1, 10000);
  expect(held.x).toBe(-20);
});

it('lanzada hacia la derecha, frena y vuelve a correr sola hacia la izquierda', () => {
  let s = { x: -500, v: -2000, held: false };
  s = step(s, 1 / 60, 10000);
  expect(s.v).toBeLessThan(0);
  for (let i = 0; i < 180; i += 1) s = step(s, 1 / 60, 10000);
  expect(s.v).toBeCloseTo(SPEED, 0);
});
