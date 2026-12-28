// /marca: the button under each video pauses it and plays it again. The videos are silent loops.
import { tr } from './lib/i18n.js';

export function initBrandVideos() {
  for (const box of document.querySelectorAll('.brand-video')) {
    const video = box.querySelector('video');
    const button = box.querySelector('.brand-video-toggle');
    const label = () => {
      button.textContent = tr(video.paused ? 'VER VIDEO' : 'PAUSAR VIDEO');
    };
    button.addEventListener('click', () => (video.paused ? video.play().catch(() => {}) : video.pause()));
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    label();
  }
}
