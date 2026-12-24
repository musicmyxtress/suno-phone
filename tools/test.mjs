// Runs the real script on the live site, signed out. Playback is tested on the desktop
// page only: Chrome cannot decode the audio format Suno sends to iPhones.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const script = readFileSync(new URL('../suno-phone.user.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`); };

const pages = [['explore', 'https://suno.com/explore'], ['home', 'https://suno.com/discover'],
  ['playlist', 'https://suno.com/playlist/990fd5fe-70d2-449b-8a4d-3cb0a7d3e805']];
for (const device of ['iPhone 15', 'Desktop Chrome']) for (const [name, url] of pages) {
  console.log(`\n## ${device} / ${name}`);
  const context = await browser.newContext({ ...devices[device] });
  const page = await context.newPage();
  page.on('pageerror', (e) => { if (/simple-player|evaluate/.test(e.stack || '')) check('no script error', false, e.message); });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(7000);
    await page.evaluate(script);
    await page.waitForTimeout(4500);
    const ui = () => page.evaluate(() => {
      const r = document.getElementById('simple-player').shadowRoot;
      const t = (id) => { const e = r.getElementById(id); return e.hidden ? null : e.textContent; };
      return { on: !r.querySelector('main').hidden, title: r.querySelector('h1').textContent, place: t('place'), play: t('play'),
        like: t('like'), comments: t('comments'), status: t('status'), popup: r.getElementById('popup').hidden ? null : t('popup-text'),
        back: t('return'), bodyHidden: getComputedStyle(document.body).visibility,
        sounding: [...document.querySelectorAll('audio')].some((a) => !a.paused && a.currentTime > 0 && a.duration > 1) };
    });
    const press = async (id, wait = 1500) => { await page.locator(`#simple-player #${id}`).click({ timeout: 5000 }); await page.waitForTimeout(wait); return ui(); };
    let s = await ui();
    console.log(JSON.stringify(s));
    check('player is showing', s.on);
    check("Suno's page is hidden", s.bodyHidden === 'hidden');
    check('has title and artist', / by /.test(s.title), s.title);
    // What a screen reader is offered: only our controls should be left.
    const tree = await page.locator('html').ariaSnapshot();
    const buttons = tree.split('\n').filter((l) => /- (button|link)/.test(l));
    check('only our controls are readable', buttons.length <= 16, `${buttons.length}\n${buttons.join('\n')}`);
    if (s.popup) { s = await press('popup-close', 2000); check('pop-up closes', !s.popup, s.status); }
    const first = s.title;
    s = await press('next'); check('next moves', s.title !== first, `${s.title} | said: ${s.status}`);
    check('next speaks the song', s.status === s.title);
    s = await press('previous'); check('previous returns', s.title === first, s.title);
    s = await press('previous'); check('first song is announced', /first song/.test(s.status), s.status);
    if (name !== 'playlist') {
      const place = s.place;
      check('names the list', / in \S/.test(place), place);
      s = await press('next-list'); check('next list moves and is spoken', s.place !== place && s.status.endsWith(s.title) && s.status !== s.title, `${s.place} | said: ${s.status}`);
      s = await press('previous-list'); check('previous list returns', s.place === place, s.place);
    } else console.log('playlist place:', s.place);
    if (device === 'Desktop Chrome') {
      s = await press('play', 6000); check('play makes sound', s.sounding && s.play === 'Pause', JSON.stringify(s));
      const t = s.title;
      s = await press('next', 6000); check('next keeps playing', s.sounding && s.title !== t && s.play === 'Pause', s.title);
      s = await press('play', 1500); check('pause stops sound', !s.sounding && s.play === 'Play');
    }
    s = await press('show-suno'); check("can show Suno's page", !s.on && s.bodyHidden === 'visible' && !!s.back);
    s = await press('return'); check('can come back', s.on);
  } catch (e) { check('ran to the end', false, e.message.split('\n').slice(0, 6).join(' / ')); }
  await context.close();
}
await browser.close();
console.log(`\n${failures} failures`);
process.exit(failures ? 1 : 0);
