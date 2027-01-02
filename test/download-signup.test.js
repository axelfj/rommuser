import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// An opaque Apps Script answer opens the download but never counts as a confirmed signup: the page offers to leave the
// e-mail again, here and on the next download page, where the form is skipped (reviewer, PR 83; same lesson as #73).
class El {
  constructor(props = {}) {
    Object.assign(this, { hidden: false, textContent: '', dataset: {}, children: [], listeners: {}, attrs: {} }, props);
  }
  querySelector(sel) { return this.find?.[sel] ?? null; }
  getAttribute(name) { return this.attrs[name] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async fire(type, event = { preventDefault() {} }) { for (const fn of this.listeners[type] || []) await fn(event); }
  append(...nodes) { this.children.push(...nodes); }
  after(node) { this.next = node; }
  focus() {}
}

let page;
const build = () => {
  const email = new El({ value: 'fan@example.com', dataset: { placeholderEs: 'tu@correo.com' } });
  const button = new El();
  const formStatus = new El();
  const form = new El({
    hidden: true,
    dataset: { endpoint: 'https://script.google.com/x', source: 'descarga-mirage' },
    elements: { website: { value: '' }, lang: { value: '' } },
  });
  form.find = { '#fan-email': email, '.fan-status': formStatus, 'button[type="submit"]': button, '#fan-challenge': new El({ dataset: { sitekey: 'test' } }) };
  const followStatus = new El();
  const soundcloud = new El({ attrs: { href: '/api/soundcloud/start?track=mirage' } });
  const step = new El({ hidden: true });
  step.find = { '.download-follow-status': followStatus, '.download-soundcloud': soundcloud };
  const ready = new El({ hidden: true, dataset: { track: 'mirage' } });
  ready.find = { '.download-link': new El() };
  return { email, form, formStatus, followStatus, step, ready };
};

beforeEach(() => {
  page = build();
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) });
  vi.stubGlobal('document', {
    documentElement: { lang: 'es' },
    querySelector: (sel) => ({ '.download-form': page.form, '.download-step': page.step, '.download-ready': page.ready })[sel] ?? null,
    createElement: () => new El(),
  });
  vi.stubGlobal('window', { location: { href: 'https://rommuser.com/descarga/mirage/', origin: 'https://rommuser.com' }, turnstile: undefined });
  vi.stubGlobal('history', { replaceState() {} });
  vi.stubGlobal('FormData', class { [Symbol.iterator]() { return [][Symbol.iterator](); } });
  // Apps Script: opaque. The link endpoint: not followed yet.
  vi.stubGlobal('fetch', vi.fn(async (url) => (String(url).startsWith('https://script') ? { type: 'opaque', ok: false, status: 0 } : { status: 403, ok: false })));
});
afterEach(() => vi.unstubAllGlobals());

const load = async () => {
  vi.resetModules();
  return (await import('../site/js/download-form.js')).initDownloadForm;
};
const flush = () => new Promise((r) => setTimeout(r, 0));

it('con respuesta opaca pasa al follow, no da por confirmada el alta y ofrece dejar el correo otra vez', async () => {
  const init = await load();
  init(page.form);
  expect(page.form.hidden).toBe(false);
  // No Turnstile in tests: mark the check as passed by giving the widget a token.
  window.turnstile = { render: (_, opts) => { opts.callback('token'); return 1; }, reset() {} };
  window.initDownloadChallenge();
  await page.form.fire('submit');
  await flush();
  expect(localStorage.getItem('rommuser-descarga-correo')).toBe('1');
  expect(page.form.hidden).toBe(true);
  expect(page.step.hidden).toBe(false);
  const retry = page.ready.next;
  expect(retry.hidden).toBe(false);
  expect(retry.children[0]).toContain('¿No te llegó la bienvenida de NÚCLEO?');
  expect(`${page.formStatus.textContent}${page.followStatus.textContent}`).not.toMatch(/confirm|registrad|suscrit/i);
});

it('en otra descarga salta el formulario pero deja reintentar la suscripción', async () => {
  localStorage.setItem('rommuser-descarga-correo', '1');
  const init = await load();
  init(page.form);
  await flush();
  expect(page.form.hidden).toBe(true);
  const retry = page.ready.next;
  expect(retry.hidden).toBe(false);
  await retry.children[1].fire('click');
  expect(page.form.hidden).toBe(false);
  expect(page.step.hidden).toBe(true);
  expect(retry.hidden).toBe(true);
});
