// Live, signed out: the starter's loading paths, and the controls above Suno's own pages.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const starter = read('suno-phone.user.js'), player = read('player.js');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`); };
const song = '/song/e8c8808f-e60b-4bfb-a875-74cfb7e79157';
const open = async (device, path, code, route) => {
  const page = await (await browser.newContext({ ...devices[device] })).newPage();
  if (route) await page.route('**/suno-phone/player.js*', route);
  await page.goto('https://suno.com' + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await page.keyboard.press('Escape');
  await page.evaluate(code);
  return page;
};
const ui = (page) => page.evaluate(() => {
  const r = document.getElementById('simple-player')?.shadowRoot;
  if (!r) return null;
  const t = (id) => { const e = r.getElementById(id); return e.hidden ? null : e.textContent; };
  const box = r.getElementById('bar').getBoundingClientRect();
  return { full: !r.querySelector('main').hidden, bar: !r.getElementById('bar').hidden, title: t('bar-title'), play: t('bar-play'), like: t('bar-like'),
    next: t('bar-next'), back: t('return'), status: t('bar-status'), version: r.querySelector('main').textContent.match(/version ([\d.]+)/)?.[1],
    first: document.documentElement.children[1]?.id, pageTop: Math.round(document.body.getBoundingClientRect().top), barBottom: Math.round(box.bottom),
    path: location.pathname, bodyVisible: getComputedStyle(document.body).visibility === 'visible',
    sounding: [...document.querySelectorAll('audio')].some((a) => !a.paused && a.currentTime > 0 && a.duration > 1) };
});
const press = async (page, id, wait) => { await page.locator(`#simple-player #${id}`).click({ timeout: 5000 }); await page.waitForTimeout(wait); return ui(page); };

const marked = player.replace(/VERSION = '[\d.]+'/, "VERSION = '9.9.9'");
let page = await open('iPhone 15', '/explore', starter, (r) => r.fulfill({ contentType: 'application/javascript', body: marked }));
await page.waitForTimeout(8000);
let s = await ui(page); check('starter runs the newest player', s?.version === '9.9.9' && s.full, s?.version);
await page.close();
page = await open('iPhone 15', '/explore', starter, (r) => r.abort());
await page.waitForTimeout(3500);
s = await ui(page); check('built-in copy runs when offline', !!s?.full && s.version !== '9.9.9', s?.version);
await page.close();
page = await open('iPhone 15', '/explore', starter, (r) => r.fulfill({ contentType: 'application/javascript', body: 'broken(' }));
await page.waitForTimeout(9500);
s = await ui(page); check('built-in copy runs when the published one is broken', !!s?.full, s?.version);
await page.close();

page = await open('iPhone 15', song, player);
await page.waitForTimeout(3500);
s = await ui(page); console.log(JSON.stringify(s));
check('phone song page: controls above a visible page', s.bar && !s.full && s.bodyVisible && s.first === 'simple-player' && s.pageTop >= s.barBottom);
check('phone song page: song named', /FIELD TRIP/.test(s.title || ''), s.title);
await page.close();

page = await open('Desktop Chrome', '/explore', player);
await page.waitForTimeout(3500);
await press(page, 'play', 6000);
s = await press(page, 'show-suno', 1000); console.log(JSON.stringify(s));
check('bar shows with the loaded song', s.bar && s.play === 'Pause' && !!s.like && !!s.next && !!s.back && s.pageTop >= s.barBottom, s.title);
s = await press(page, 'bar-play', 100); check('pause changes at once', s.play === 'Play');
await page.waitForTimeout(1000); s = await ui(page); check('pause stops sound', !s.sounding);
s = await press(page, 'bar-play', 3000); check('play resumes', s.sounding && s.play === 'Pause');
const before = s.title;
s = await press(page, 'bar-next', 6500); check('next changes and speaks the song', s.title !== before && s.status === s.title, s.status);
s = await press(page, 'return', 1000); check('returns to the full player', s.full && !s.bar);
await browser.close();
console.log(`${failures} failures`);
process.exit(failures ? 1 : 0);
