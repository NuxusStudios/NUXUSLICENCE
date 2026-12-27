import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
const SHOTS = tmpdir() + '/';
const APP = 'http://localhost:8082';
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

async function run(theme) {
  const ctx = await browser.newContext({
    viewport: { width: theme === 'dark' ? 1280 : 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: theme,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(APP);
  await page.getByText('CivicPass').first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  await page.getByLabel('Email or licence number', { exact: true }).filter({ visible: true }).first().fill('demo@civicpass.example');
  await page.getByLabel('Password', { exact: true }).filter({ visible: true }).first().fill('Demo1234!');
  await page.getByRole('button', { name: 'Sign in' }).last().click();
  await page.getByText('Service activity', { exact: true }).waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}bento-home-${theme}.png` });
  await page.screenshot({ path: `${SHOTS}bento-home-full-${theme}.png`, fullPage: true });
  await page.getByText('Health card', { exact: true }).first().click();
  await page.getByText('•••• •••• 0-XY', { exact: true }).waitFor({ timeout: 4000 });
  await page.getByText('1W', { exact: true }).click();
  await page.getByText('1Y', { exact: true }).click();
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(180);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['wallet', 'services', 'fines', 'account']) {
    const name = { wallet: 'Documents', services: 'Services', fines: 'Tickets', account: 'Account' }[path];
    await page.getByText(name, { exact: true }).last().click({ timeout: 3000 });
    await page.waitForURL('**/' + path);
    await page.waitForTimeout(950);

    await page.screenshot({ path: SHOTS + 'bento-home-' + path + '-' + theme + '.png' });
  }
  await page.getByText('Glass appearance', { exact: true }).last().click();
  await page.getByText('Live glass preview').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await page.getByText('8 px', { exact: true }).waitFor({ timeout: 3000 });
  await page.screenshot({ path: SHOTS + 'glass-' + theme + '.png' });
  const track = await page.getByLabel('Blur', { exact: true }).boundingBox();
  assert.ok(track);
  await page.mouse.move(track.x + 5, track.y + 20);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width / 2, track.y + 20, { steps: 5 });
  await page.mouse.up();
  await page.getByText('20 px', { exact: true }).waitFor({ timeout: 3000 });
  await page.getByRole('button', { name: 'Solid', exact: true }).click();
  await page.getByText('32 px', { exact: true }).waitFor({ timeout: 3000 });
  await page.getByRole('button', { name: 'Reset appearance' }).click();
  await page.getByText('22 px', { exact: true }).waitFor({ timeout: 3000 });
  await page.waitForFunction(() => JSON.parse(sessionStorage.getItem('civic.glass.v1') || '{}').blur === 22, null, { timeout: 3000 });
  assert.deepEqual(errors, []);
  await ctx.close();
}

await run('light');
await run('dark');
await browser.close();
console.log('bento shots done');
