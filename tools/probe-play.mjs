// Signed out: presses Play once on the first Explore song and reports what changes.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
await page.goto('https://suno.com/explore', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('button[aria-label^="Play "]', { timeout: 30000 });
await page.waitForTimeout(4000);

const snap = () => page.evaluate(() => ({
  url: location.href,
  audio: [...document.querySelectorAll('audio')].map((a) => ({ id: a.id, src: a.src, paused: a.paused, t: a.currentTime, d: a.duration })),
  play: [...document.querySelectorAll('button')].filter((b) => /play|pause|next|previous|skip/i.test(b.getAttribute('aria-label') || ''))
    .map((b) => b.getAttribute('aria-label') + (b.getBoundingClientRect().width ? '' : ' HIDDEN')).slice(0, 8)
    .concat([...document.querySelectorAll('button[aria-label*="ause"]')].map((b) => 'PAUSE:' + b.getAttribute('aria-label'))),
  dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText.replace(/\s+/g, ' ').slice(0, 200)),
  media: navigator.mediaSession?.metadata?.title,
  bodyChildren: [...document.body.children].filter((e) => !/SCRIPT|STYLE/.test(e.tagName)).map((e) => `${e.tagName}#${e.id} hidden=${e.getAttribute('aria-hidden')}`),
}));
const card = await page.evaluate(() => {
  const b = document.querySelector('button[aria-label^="Play "]');
  let e = b;
  while (e && !(e.querySelector('a[href^="/song/"]') && e.querySelector('button[aria-label^="Like "]'))) e = e.parentElement;
  return e?.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>').replace(/class="[^"]*"/g, '').slice(0, 3500);
});
console.log('CARD', card);
console.log('BEFORE', JSON.stringify(await snap(), null, 1));
await page.evaluate(() => document.querySelector('button[aria-label^="Play "]').click());
await page.waitForTimeout(6000);
console.log('AFTER', JSON.stringify(await snap(), null, 1));
await browser.close();
