// Live, signed out: style links and the genre box. Style pages need an account, so this checks
// that Suno was asked for the right page, and runs the player on a public genre page.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const player = readFileSync(new URL('../player.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`); };
const open = async (path, device = 'iPhone 15', first) => {
  const page = await (await browser.newContext({ ...devices[device] })).newPage();
  page.asked = [];
  if (first) await page.addInitScript(first);
  page.on('request', (r) => { if (r.isNavigationRequest()) page.asked.push(new URL(r.url()).pathname); });
  await page.goto('https://suno.com' + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await page.keyboard.press('Escape');
  await page.evaluate(player);
  await page.waitForTimeout(4500);
  return page;
};
const p = (page, id) => page.locator(`#simple-player #${id}`);
const get = (page, id) => page.evaluate((i) => document.getElementById('simple-player').shadowRoot.getElementById(i).textContent, id);
try {
  let page = await open('/discover');
  let links = await get(page, 'style-links');
  for (let i = 0; i < 4 && !links; i++) { await p(page, 'next').click(); await page.waitForTimeout(600); links = await get(page, 'style-links'); }
  check('songs show their styles', /^More like this: \S/.test(links), links);
  await p(page, 'genre-go').click(); await page.waitForTimeout(1200);
  check('empty genre is refused', /Type a genre/.test(await get(page, 'status')), await get(page, 'status'));
  await p(page, 'genre').fill('dark folk & drone'); await page.keyboard.press('Enter'); await page.waitForTimeout(5000);
  check('keyboard Go opens the style', page.asked.filter((a) => a === '/style/dark%20folk%20%26%20drone').length === 1, page.asked.join(', '));
  await page.close();
  page = await open('/discover');
  await p(page, 'genre').fill('ambient'); await p(page, 'genre-go').click(); await page.waitForTimeout(5000);
  check('the button opens the style once', page.asked.filter((a) => a === '/style/ambient').length === 1, page.asked.join(', '));
  await page.close();
  page = await open('/music-library/genres');
  await page.locator('a[href="/music-library/genres/ambient"]').first().evaluate((a) => a.click()); await page.waitForTimeout(5000);
  check('choosing a genre opens its full songs', page.asked.includes('/style/ambient') && !page.asked.includes('/music-library/genres/ambient'));
  await page.close();
  // Like an iPhone, refuse sound unless it starts during a press.
  page = await open('/music-library/genres/bluegrass', 'iPhone 15', () => {
    if (top === window) {
      window.addEventListener('click', () => { window.pressing = true; setTimeout(() => { window.pressing = false; }, 0); }, true);
      return;
    }
    // Every frame, whatever its address: a frame looked at early keeps its first window.
    if (window.guarded) return;
    window.guarded = true;
    const real = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { let ok = false; try { ok = top.pressing; } catch { /* another site */ } return ok ? real.call(this) : Promise.reject(new DOMException('blocked', 'NotAllowedError')); };
  });
  check('player works on a genre page', /Bluegrass/.test(await get(page, 'place')), await get(page, 'place'));
  check('offers the full songs', /Open full songs: bluegrass$/.test(await get(page, 'full-list')), await get(page, 'full-list'));
  // Real sound: the framed audio is moving forward.
  const sounding = async () => {
    const at = () => page.evaluate(() => { const a = document.querySelector('iframe[src^="/embed/"]')?.contentDocument.querySelector('audio'); return a && !a.paused ? a.currentTime : -1; });
    const first = await at(); await page.waitForTimeout(700); const second = await at();
    return first >= 0 && second > first;
  };
  await p(page, 'play').click(); await page.waitForTimeout(9000);
  check('blocked sample is reported honestly', !(await sounding()) && (await get(page, 'play')) === 'Play' && /Press Play again/.test(await get(page, 'status')), await get(page, 'status'));
  await p(page, 'play').click(); await page.waitForTimeout(2500);
  check('second press makes sound', (await sounding()) && (await get(page, 'play')) === 'Pause', await get(page, 'play'));
  await p(page, 'play').click(); await page.waitForTimeout(1500);
  check('pause stops the sound', !(await sounding()) && (await get(page, 'play')) === 'Play');
} catch (e) { check('ran to the end', false, e.message.split('\n').slice(0, 5).join(' / ')); }
await browser.close();
console.log(`${failures} failures`);
process.exit(failures ? 1 : 0);
