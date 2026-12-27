// Signed out: the small embedded player that public genre pages open. Can the page reach its
// Play button, and what does it report? Self-starting sound is refused, as on an iPhone.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
await page.addInitScript(() => {
  if (!location.pathname.startsWith('/embed/')) return;
  const real = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    (window.plays ||= []).push(`${this.src.slice(0, 90)} allowed=${!!top.allowSound}`);
    return top.allowSound ? real.call(this) : Promise.reject(new DOMException('blocked', 'NotAllowedError'));
  };
});
await page.goto('https://suno.com/music-library/genres/ambient', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(7000);
await page.locator('button[aria-label^="Play "]').first().click({ timeout: 6000 });
await page.waitForTimeout(6000);
const look = () => page.evaluate(() => {
  const f = document.querySelector('iframe[src*="/embed/"]');
  let d;
  try { d = f.contentDocument; } catch (e) { return 'cannot reach: ' + e.message; }
  return JSON.stringify({ src: f.getAttribute('src'), plays: f.contentWindow.plays,
    buttons: [...d.querySelectorAll('button,a,[role=button]')].map((b) => `${b.tagName} "${b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30)}" ${b.getAttribute('href') || ''}`),
    audio: [...d.querySelectorAll('audio')].map((a) => `${a.src.slice(0, 80)} paused=${a.paused} t=${a.currentTime} d=${a.duration} err=${a.error?.message}`) }, null, 1);
});
console.log('blocked:', await look());
await page.evaluate(() => {
  window.allowSound = true;
  const d = document.querySelector('iframe[src*="/embed/"]').contentDocument;
  [...d.querySelectorAll('button,[role=button]')].find((b) => /play/i.test(b.getAttribute('aria-label') || ''))?.click();
});
await page.waitForTimeout(4000);
console.log('after pressing inside:', await look());
await browser.close();
