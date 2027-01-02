import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// At 320 px the release date printed over DESCARGAR / PRE-SAVE: under 375 px each takes its own line.
it('en los teléfonos más angostos la fecha y la acción van en líneas separadas', () => {
  const css = readFileSync(new URL('../site/css/components/music.css', import.meta.url), 'utf8');
  const narrow = css.match(/@media \(max-width: 374px\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  expect(narrow).toContain('grid-template-areas: "cover" "info" "date" "action"');
  expect(narrow).toContain('grid-template-columns: minmax(0,1fr)');
});
