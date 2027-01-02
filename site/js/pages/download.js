// Scripts of the free download pages (/descarga/<track>/ and /en/download/<track>/). npm run site bundles this
// file into site/build/download.js.
import { initDownloadForm } from '../download-form.js';
import { initFooterYear } from '../footer-year.js';
import { initLanguageLink } from '../language-link.js';
import { initMenu } from '../menu.js';

initLanguageLink();
initMenu();
initFooterYear();
initDownloadForm();
