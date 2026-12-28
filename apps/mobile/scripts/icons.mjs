// Makes every app icon from assets/icon.svg. Needs Playwright's Chromium.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const dir = new URL('../assets/', import.meta.url).pathname;
const svg = await readFile(`${dir}icon.svg`, 'utf8');
const css = {
  full: '',
  mark: '#ground{display:none}',
  ground: '#mark{display:none}',
  // On a light or dark launch screen the shield itself carries the colour.
  splash: '#ground{display:none} #shield{fill:url(#bg)} #check{stroke:#fff}',
  mono: '#ground{display:none} #shield{fill:#000;mask:url(#cut)} #check{display:none}',
};
const cut = '<mask id="cut"><rect width="1024" height="1024" fill="#fff"/><path fill="none" stroke="#000" stroke-width="64" stroke-linecap="round" stroke-linejoin="round" d="M400 516 L482 598 L632 432"/></mask></defs>';
// Android crops its icon to the middle two thirds, so the mark is drawn smaller there.
const files = [
  ['icon.png', 1024, 'full', '0 0 1024 1024'],
  ['favicon.png', 48, 'full', '0 0 1024 1024'],
  ['splash-icon.png', 1024, 'splash', '212 212 600 624'],
  ['android-icon-foreground.png', 512, 'mark', '-128 -128 1280 1280'],
  ['android-icon-background.png', 512, 'ground', '0 0 1024 1024'],
  ['android-icon-monochrome.png', 432, 'mono', '-128 -128 1280 1280'],
];
const browser = await chromium.launch();
for (const [name, size, look, box] of files) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}${css[look]}</style>${svg.replace('0 0 1024 1024', box).replace('</defs>', cut)}`);
  await page.screenshot({ path: dir + name, omitBackground: look !== 'full' });
  await page.close();
}
await browser.close();
