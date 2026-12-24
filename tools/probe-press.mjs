// Signed out: does Play respond to a real tap, and to a scripted click, on each page type?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const song = 'https://suno.com/song/e8c8808f-e60b-4bfb-a875-74cfb7e79157';
const list = 'https://suno.com/playlist/990fd5fe-70d2-449b-8a4d-3cb0a7d3e805';
const cases = [
  ['explore', 'https://suno.com/explore', 'button[aria-label^="Play "]'],
  ['song', song, 'button[aria-label^="Play "]'],
  ['playlist', list, 'div[aria-label^="Play "]'],
];
const state = (page) => page.evaluate(() => ({
  url: location.pathname,
  audio: [...document.querySelectorAll('audio')].map((a) => `${a.id || '-'} ${a.src.slice(0, 70)} paused=${a.paused} t=${a.currentTime.toFixed(1)} err=${a.error?.message || ''}`),
  pause: [...document.querySelectorAll('[aria-label^="Pause"]')].map((b) => b.getAttribute('aria-label')),
  dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText.replace(/\s+/g, ' ').slice(0, 120) + ' | buttons: ' + [...d.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.innerText).join(', ')),
}));
for (const device of ['iPhone 15', 'Desktop Chrome']) for (const [name, url, sel] of cases) for (const how of ['tap', 'script']) {
  const context = await browser.newContext({ ...devices[device] });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector(sel, { timeout: 30000, state: 'attached' });
    await page.waitForTimeout(5000);
    console.log(`\n## ${device} / ${name} / ${how}\nbefore`, JSON.stringify(await state(page)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
    if (how === 'tap') await page.locator(sel).first().click({ timeout: 6000 });
    else await page.evaluate((s) => document.querySelector(s).click(), sel);
    await page.waitForTimeout(6000);
    console.log('after ', JSON.stringify(await state(page)));
  } catch (e) { console.log('FAILED', e.message.split('\n').slice(0, 12).join(' / ')); }
  await context.close();
}
await browser.close();
