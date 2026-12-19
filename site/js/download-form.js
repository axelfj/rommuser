// Free download pages (/descarga/<track>/): the visitor leaves an e-mail and gets the track's public Drive folder
// (MP3 + WAV; no audio is hosted on the site), with no follow gate.
// The e-mail goes to the same Apps Script as the Golden Circle (integraciones/fans-sheet.gs), so it lands in the
// "FANS DE ROMMUSER" sheet with Origen "rommuser.com · <data-source>" and gets the welcome e-mail. Behind the same
// Turnstile check. Once a browser has sent an e-mail, every free download page opens straight on the file.
import { isEmail, sendToAppsScript } from './lib/forms.js';
import { pageLanguage, tr } from './lib/i18n.js';
import { createChallenge } from './lib/turnstile.js';

const UNLOCKED = 'rommuser-descarga';

const wasUnlocked = () => {
  try {
    return localStorage.getItem(UNLOCKED) === '1';
  } catch {
    return false;
  }
};

const rememberUnlocked = () => {
  try {
    localStorage.setItem(UNLOCKED, '1');
  } catch {}
};

export function initDownloadForm(form = document.querySelector('.download-form')) {
  const ready = document.querySelector('.download-ready');
  if (!form || !ready) return;
  const reveal = () => {
    form.hidden = true;
    ready.hidden = false;
  };
  if (wasUnlocked()) {
    reveal();
    return;
  }
  const email = form.querySelector('#fan-email');
  const status = form.querySelector('.fan-status');
  const button = form.querySelector('button[type="submit"]');
  const challenge = createChallenge(form.querySelector('#fan-challenge'), 'free_download');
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
      rememberUnlocked();
      reveal();
    } catch {
      status.textContent = tr('No pudimos confirmar el envío. Inténtalo otra vez.');
      challenge.reset();
    } finally {
      sending = false;
      button.disabled = false;
      button.textContent = tr('DESCARGAR');
    }
  });
}
