// Scripts of /marca and /en/brand/. npm run site bundles this file into site/build/brand.js.
import { initBrandVideos } from '../brand-videos.js';
import { initFooterYear } from '../footer-year.js';
import { initLanguageLink } from '../language-link.js';
import { initMenu } from '../menu.js';

initLanguageLink();
initMenu();
initFooterYear();
initBrandVideos();
