// App Store screenshots (1320 x 2868, iPhone 6.9") from the demo page, in English
// and French. Build it first: scripts/build-demo-page.mjs. Needs Playwright.
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url).pathname;
// The page has no status bar, so that strip is added above it in the app's own colour.
const [WIDTH, HEIGHT, STATUS] = [440, 956, 54];
const words = {
  'en-CA': { signIn: 'Sign in', tabs: ['Documents', 'Tickets', 'Services'] },
  'fr-CA': { signIn: 'Se connecter', tabs: ['Documents', 'Amendes', 'Services'] },
};
const browser = await chromium.launch();
await Promise.all(
  Object.entries(words).map(async ([locale, w]) => {
    const out = `${root}store/screenshots/${locale}/`;
    await mkdir(out, { recursive: true });
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 3, colorScheme: 'light' });
    page.setDefaultTimeout(12_000);
    await page.goto(`file://${root}dist-demo/polis-pass-demo.html`);
    await page.addStyleTag({ content: `body{background:#EBE0E5!important}#root{position:absolute!important;top:${STATUS}px;left:0;right:0;bottom:0;height:auto!important}` });
    const shot = async (name) => {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 92 });
    };
    if (locale === 'fr-CA') await page.getByRole('button', { name: 'Français' }).click();
    await page.getByRole('button', { name: w.signIn }).first().click();
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: w.signIn }).last().click();
    await page.waitForTimeout(2500);
    await shot('1-home');
    const tab = (name) => page.getByText(name, { exact: true }).filter({ visible: true }).last().click();
    await tab(w.tabs[0]);
    await shot('2-documents');
    await tab(w.tabs[1]);
    await shot('4-tickets');
    await tab(w.tabs[2]);
    await shot('5-services');
    await tab(w.tabs[0]);
    await page.waitForTimeout(800);
    await page.getByText('T7654-32109-80514').filter({ visible: true }).last().click();
    await shot('3-licence');
  }),
);
await browser.close();
