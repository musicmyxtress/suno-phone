// Tests the Create screen on the stand-in page. Never touches the real Suno Create.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`); };
const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
page.on('pageerror', (e) => console.log('page error', e.message.slice(0, 200)));
await page.route('https://suno.com/**', (r) => r.fulfill({ contentType: 'text/html', body: read('./fixture-create.html') }));
await page.goto('https://suno.com/create');
await page.waitForSelector('button[aria-label="Create song"]', { timeout: 30000, state: 'attached' });
await page.evaluate(read('../player.js'));
await page.waitForTimeout(3500);
const p = (id) => page.locator(`#simple-player #${id}`);
const ui = () => page.evaluate(() => {
  const r = document.getElementById('simple-player').shadowRoot, g = (id) => r.getElementById(id);
  return {
    open: !g('create-view').hidden, menu: !g('menu-view').hidden, items: [...g('menu-list').children].map((b) => b.textContent),
    status: g('create-status').textContent, model: g('create-model').textContent, male: g('create-male').textContent,
    weird: g('create-weirdness').getAttribute('aria-valuetext'), variety: g('create-variety').getAttribute('aria-valuetext'), made: g('create-made').textContent,
    suno: { w: document.querySelector('[aria-label="Weirdness"]')?.value, v: document.querySelector('[aria-label="Variety"]')?.value },
    sent: window.made, closed: window.sheetClosed, hidden: getComputedStyle(document.body).visibility === 'hidden',
  };
});
const wait = async (ms) => { await page.waitForTimeout(ms); return ui(); };
const words = "[Verse 1]\nSnow on the wire, a hum in the wall\nI don't need the light to know it all\n\n[Chorus]\nSing it back, sing it slow";
const lines = (t) => (t || '').replace(/\n+/g, '\n').trim();
try {
  let s = await ui();
  check('Create opens with full controls', s.open && s.hidden && s.weird === '50%' && s.model === 'Model: v6.1', JSON.stringify(s));
  await p('create-go').click(); s = await wait(1800);
  check('empty form is refused', !s.sent.length && /unavailable/.test(s.status), s.status);
  await p('create-weirdness').focus(); await page.keyboard.press('ArrowRight'); s = await wait(1300);
  check('Weirdness moves on Suno too', s.weird === '55%' && s.suno.w === '55', `${s.weird} / ${s.suno.w}`);
  await p('create-variety').focus(); await page.keyboard.press('ArrowRight'); s = await wait(1300);
  check('Variety speaks its name', s.variety === 'Normal' && s.suno.v === '1', s.variety);
  await p('create-male').click(); s = await wait(100); check('vocals change at once', s.male === 'Male vocals, on', s.male);
  s = await wait(1800); check('vocals stay', s.male === 'Male vocals, on', s.male);
  await p('create-model').click(); s = await wait(900); check('model menu is listed', s.menu && s.items.join() === 'v6.1,v6.1-wild', s.items.join());
  await page.locator('#simple-player #menu-list button').nth(1).click(); s = await wait(4000);
  check('model changes and Create returns', s.open && s.model === 'Model: v6.1-wild', s.model);
  await p('create-title').fill('Wire Hum'); await p('create-lyrics').fill('first try'); await p('create-styles').fill('dulcimer, slow'); await wait(1200);
  await p('create-lyrics').fill(words); await p('create-exclude').fill('drums');
  await p('create-go').click(); await p('create-go').click(); s = await wait(2600);
  const got = s.sent[0] || {};
  check('one press, one song', s.sent.length === 1, `${s.sent.length} sent, said: ${s.status}`);
  check('lyrics arrive with their lines', lines(got.lyrics) === lines(words), JSON.stringify(got.lyrics));
  check('everything else arrives', got.title === 'Wire Hum' && got.styles === 'dulcimer, slow' && got.exclude === 'drums' && got.w === 55 && got.v === 1 && got.voice === 'Male' && got.model === 'v6.1-wild', JSON.stringify(got));
  s = await wait(5000); check('says when the song is ready', /Ready: Wire Hum/.test(s.status) && /Play new song 1, Wire Hum/.test(s.made), `${s.status} | ${s.made}`);
  check("using the player never closed Suno's sheet", s.closed === 0, `closed ${s.closed}`);
} catch (e) { check('ran to the end', false, e.message.split('\n').slice(0, 5).join(' / ')); }
await browser.close();
console.log(`${failures} failures`);
process.exit(failures ? 1 : 0);
