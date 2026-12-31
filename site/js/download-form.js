// Free download pages (/descarga/<track>/), in the spirit of Hypeddit but ours: 1) the visitor leaves an e-mail,
// 2) follows ROMMUSER on at least one network, 3) gets the track's public Drive folder (the WAV; no audio is hosted
// on the site).
// 1) The e-mail goes to the same Apps Script as the Golden Circle (integraciones/fans-sheet.gs), so it lands in the
//    "FANS DE ROMMUSER" sheet with Origen "rommuser.com · <data-source>" and gets the welcome e-mail. Behind the same
//    Turnstile check.
// 2) SoundCloud is a real follow: /api/soundcloud/start (site/functions) asks SoundCloud for permission, follows
//    ROMMUSER for the visitor and comes back with ?sc=ok. Instagram, TikTok, Spotify and YouTube can't be checked
//    from a website, so opening one counts, as on Hypeddit.
// A browser that already did a step skips it on every free download page.
import { isEmail, sendToAppsScript } from './lib/forms.js';
import { pageLanguage, tr } from './lib/i18n.js';
import { createChallenge } from './lib/turnstile.js';

const EMAIL_DONE = 'rommuser-descarga-correo';
const FOLLOW_DONE = 'rommuser-descarga-follow';

const remembered = (key) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

const remember = (key) => {
  try {
    localStorage.setItem(key, '1');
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

export function initDownloadForm(form = document.querySelector('.download-form')) {
  const step = document.querySelector('.download-step');
  const ready = document.querySelector('.download-ready');
  if (!form || !step || !ready) return;
  const followStatus = ready.querySelector('.download-follow-status');

  const show = () => {
    const emailDone = remembered(EMAIL_DONE);
    const followDone = remembered(FOLLOW_DONE);
    form.hidden = emailDone;
    step.hidden = !emailDone || followDone;
    ready.hidden = !(emailDone && followDone);
  };

  const result = soundcloudResult();
  if (result === 'ok') {
    remember(FOLLOW_DONE);
    followStatus.textContent = tr('Ya me sigues en SoundCloud.');
  } else if (result === 'error') {
    followStatus.textContent = tr('SoundCloud no confirmó el follow. Puedes probar otra vez cuando quieras.');
  }

  const soundcloud = step.querySelector('.download-soundcloud');
  if (soundcloud) {
    const url = new URL(soundcloud.getAttribute('href'), window.location.origin);
    url.searchParams.set('lang', pageLanguage() === 'en' ? 'en' : 'es');
    soundcloud.href = url.pathname + url.search;
  }
  for (const link of step.querySelectorAll('[data-follow]')) {
    link.addEventListener('click', () => {
      remember(FOLLOW_DONE);
      // The other networks open in a new tab: the download is waiting when the visitor comes back.
      window.setTimeout(show, 300);
    });
  }

  show();
  if (form.hidden) {
    window.initDownloadChallenge = () => {}; // Turnstile still loads and calls back; nothing to render
    return;
  }
  initEmailStep(form, () => {
    remember(EMAIL_DONE);
    show();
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
