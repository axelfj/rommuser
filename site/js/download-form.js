// Free download pages (/descarga/<track>/), in the spirit of Hypeddit but ours: 1) the visitor leaves an e-mail,
// 2) follows ROMMUSER on SoundCloud (required, Axel 01/01/2027), 3) gets the track's public Drive folder (the WAV; no
// audio is hosted on the site). Instagram, Spotify and YouTube are offered afterwards, optional.
// 1) The e-mail goes to the same Apps Script as the Golden Circle (integraciones/fans-sheet.gs), so it lands in the
//    "FANS DE ROMMUSER" sheet with Origen "rommuser.com · <data-source>" and gets the welcome e-mail. Behind the same
//    Turnstile check.
// 2) /api/soundcloud/start (site/functions) asks SoundCloud for permission, follows ROMMUSER for the visitor and
//    comes back with ?sc=ok and a signed cookie.
// 3) /api/descarga/link hands over the Drive folder only with that cookie; the link is never in the page.
// A browser that already left its e-mail, or followed in the last 30 days, skips that step on every download page.
import { isEmail, sendToAppsScript } from './lib/forms.js';
import { todayInCostaRica } from './lib/dates.js';
import { pageLanguage, tr } from './lib/i18n.js';
import { createChallenge } from './lib/turnstile.js';

const EMAIL_DONE = 'rommuser-descarga-correo';

const remembered = () => {
  try {
    return localStorage.getItem(EMAIL_DONE) === '1';
  } catch {
    return false;
  }
};

const remember = () => {
  try {
    localStorage.setItem(EMAIL_DONE, '1');
  } catch {}
};

// ?sc=ok | ?sc=error, left by the SoundCloud callback. Read once and taken out of the address bar.
const soundcloudResult = () => {
  const url = new URL(window.location.href);
  const result = url.searchParams.get('sc');
  if (!result) return '';
  url.searchParams.delete('sc');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  return result;
};

// The Drive folder, if this browser followed; '' if it still has to.
const driveLink = async (track) => {
  const response = await fetch(`/api/descarga/link?track=${encodeURIComponent(track)}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (response.status === 403) return '';
  if (response.status === 503) return 'soon';
  if (!response.ok) throw new Error(`link ${response.status}`);
  const { url } = await response.json();
  if (!/^https:\/\/drive\.google\.com\//.test(url || '')) throw new Error('unexpected link');
  return url;
};

// "Out on …" above the form while a download isn't open yet: from its date in the page, then from the server, which also
// knows whether the Drive folder is set (never the link itself).
async function showAvailability(note = document.querySelector('.download-soon'), track = document.querySelector('.download-ready')?.dataset.track) {
  if (!note || !track) return;
  note.hidden = !(note.dataset.release > todayInCostaRica());
  try {
    const response = await fetch(`/api/descarga/estado?track=${encodeURIComponent(track)}`, { headers: { Accept: 'application/json' } });
    if (response.ok) note.hidden = !!(await response.json()).available;
  } catch {
    // Offline or no server: the date in the page decides.
  }
}

export function initDownloadForm(form = document.querySelector('.download-form')) {
  showAvailability();
  const step = document.querySelector('.download-step');
  const ready = document.querySelector('.download-ready');
  if (!form || !step || !ready) return;
  const status = step.querySelector('.download-follow-status');
  const link = ready.querySelector('.download-link');

  const result = soundcloudResult();
  if (result === 'error') status.textContent = tr('SoundCloud no confirmó el follow. Puedes probar otra vez cuando quieras.');

  const soundcloud = step.querySelector('.download-soundcloud');
  const url = new URL(soundcloud.getAttribute('href'), window.location.origin);
  url.searchParams.set('lang', pageLanguage() === 'en' ? 'en' : 'es');
  soundcloud.href = url.pathname + url.search;

  const unlock = async () => {
    form.hidden = true;
    try {
      const drive = await driveLink(ready.dataset.track);
      if (drive === 'soon') {
        status.textContent = tr('Ya me sigues. La descarga se abre el día del lanzamiento: vuelve pronto.');
        step.querySelector('.download-soundcloud').hidden = true;
      } else if (drive) {
        link.href = drive;
        step.hidden = true;
        ready.hidden = false;
        return;
      }
    } catch {
      status.textContent = tr('No pudimos abrir la descarga. Recarga la página.');
    }
    step.hidden = false;
  };

  if (remembered()) {
    window.initDownloadChallenge = () => {}; // Turnstile still loads and calls back; nothing to render
    unlock();
    return;
  }
  form.hidden = false;
  initEmailStep(form, () => {
    remember();
    unlock();
  });
}

function initEmailStep(form, done) {
  const email = form.querySelector('#fan-email');
  const status = form.querySelector('.fan-status');
  const button = form.querySelector('button[type="submit"]');
  const challenge = createChallenge(form.querySelector('#fan-challenge'), 'fan_signup'); // the action the Apps Script accepts
  window.initDownloadChallenge = challenge.render;
  challenge.render();
  email.placeholder = email.dataset[pageLanguage() === 'en' ? 'placeholderEn' : 'placeholderEs'];
  form.elements.lang.value = document.documentElement.lang;
  let sending = false;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    const address = email.value.trim();
    if (!isEmail(address)) {
      status.textContent = tr('Escribe un correo válido.');
      email.focus();
      return;
    }
    if (form.elements.website.value) return; // a bot filled the hidden trap field
    if (!challenge.passed) {
      status.textContent = tr('Completa la verificación. Si no aparece, recarga la página.');
      return;
    }
    sending = true;
    button.disabled = true;
    button.textContent = tr('ENVIANDO');
    try {
      const body = new URLSearchParams(new FormData(form));
      body.set('email', address);
      body.set('origen', form.dataset.source || '');
      body.set('cf-turnstile-response', challenge.token);
      await sendToAppsScript(form.dataset.endpoint, body);
      // The answer is opaque: the request left, which is all a free download needs.
      done();
    } catch {
      status.textContent = tr('No pudimos confirmar el envío. Inténtalo otra vez.');
      challenge.reset();
    } finally {
      sending = false;
      button.disabled = false;
      button.textContent = tr('CONTINUAR');
    }
  });
}
