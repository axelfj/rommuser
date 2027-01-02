// The ES / EN link remembers the visitor's choice. The browser's own language never picks the page: rommuser.com
// opens in English (/en/) and Spanish is one tap away (/es/). The section or tab in the address goes along.
import { pageLanguage } from './lib/i18n.js';

export function initLanguageLink() {
  const link = document.getElementById('site-language');
  link?.addEventListener('click', () => {
    // The twin page has the same sections and tabs, so the place in the page goes along (#descargas, #vivo).
    if (location.hash) link.hash = location.hash;
    try {
      localStorage.setItem('rommuser-language', pageLanguage() === 'es' ? 'en' : 'es');
    } catch {}
  });
}
