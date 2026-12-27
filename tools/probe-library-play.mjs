// Signed out: what does Play do on a public genre page, by mouse and by script, without the player?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const how of ['mouse', 'script']) {
  const page = await (await browser.newContext({ ...devices['Desktop Chrome'] })).newPage();
  await page.addInitScript(() => {
    window.plays = [];
    const real = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.plays.push(this); return real.call(this); };
  });
  const media = [];
  page.on('response', (r) => { if (/\.(mp3|m4a|m3u8|mp4)|audio/.test(r.url())) media.push(`${r.status()} ${r.url().slice(0, 90)}`); });
  await page.goto('https://suno.com/music-library/genres/bluegrass', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const b = page.locator('button[aria-label^="Play "]').first();
  const before = await b.evaluate((e) => e.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>').replace(/ class="[^"]*"/g, ''));
  if (how === 'mouse') await b.click({ timeout: 6000 }).catch((e) => console.log(e.message.split('\n')[0])); else await b.evaluate((e) => e.click());
  await page.waitForTimeout(6000);
  console.log(`\n## ${how} ${page.url()}\n${before}\n`, JSON.stringify(await page.evaluate(() => ({
    plays: window.plays.map((a) => ({ src: a.src.slice(0, 90), paused: a.paused, t: a.currentTime, d: a.duration, attached: a.isConnected, err: a.error?.message })),
    labels: [...document.querySelectorAll('button[aria-label]')].map((e) => e.getAttribute('aria-label')).filter((l) => /pause|stop|playing/i.test(l)),
    first: document.querySelector('main button[aria-label], h1 ~ * button[aria-label]')?.getAttribute('aria-label'),
    dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 80)),
  })), null, 1), media.slice(0, 5));
  await page.close();
}
await browser.close();
