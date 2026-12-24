// Live, signed out, desktop layout (what signed-in phones get). Suno's answers to liking and
// posting are faked inside the page, so nothing is ever liked or posted.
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
const page = await (await browser.newContext({ ...devices['Desktop Chrome'], viewport: { width: 393, height: 659 } })).newPage();
await page.goto('https://suno.com/song/e8c8808f-e60b-4bfb-a875-74cfb7e79157?show_comments=true', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
await page.keyboard.press('Escape');
await page.waitForTimeout(1000);
console.log('address after load', page.url());
await page.evaluate(() => {
  window.accept = true; window.sent = [];
  for (const type of ['click', 'keydown', 'keyup']) window.addEventListener(type, (e) => {
    const like = type === 'click' && e.target.closest?.('button[aria-label="Like comment"]');
    const enter = type !== 'click' && e.target.matches?.('textarea[placeholder="Write a comment"]') && e.key === 'Enter';
    if (!like && !enter) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!window.accept) return;
    if (like) setTimeout(() => like.toggleAttribute('data-inactive'), 1200);
    else if (type === 'keydown') { window.sent.push(e.target.value); setTimeout(() => { e.target.value = ''; }, 800); }
  }, true);
});
await page.evaluate(player);
await page.waitForTimeout(4500);
const ui = () => page.evaluate(() => {
  const r = document.getElementById('simple-player').shadowRoot, t = (id) => { const e = r.getElementById(id); return e.hidden ? null : e.textContent; };
  return { open: !r.getElementById('comments-view').hidden, bar: !r.getElementById('bar').hidden, title: t('comments-title'), status: t('comments-status'), barComments: t('bar-comments'),
    items: [...r.getElementById('comment-list').children].map((d) => [...d.children].map((c) => c.textContent)), draft: r.getElementById('comment-text').value,
    focus: r.activeElement?.textContent.slice(0, 40), hidden: getComputedStyle(document.body).visibility === 'hidden',
    dialog: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 40)) };
});
const press = async (sel, wait) => { await page.locator(`#simple-player ${sel}`).first().click({ timeout: 5000 }); await page.waitForTimeout(wait); return ui(); };
let s = await ui();
console.log(JSON.stringify({ ...s, items: s.items.slice(0, 2) }));
try {
  if (!s.open) { check('comments open by themselves', false); s = await press('#bar-comments', 1500); }
  check("comments are open and Suno's page is hidden", s.open && s.hidden && !s.bar, s.title);
  check('comments are listed', s.items.length >= 5 && s.items.every((i) => i.length === 3 && i[1]), `${s.items.length}`);
  const like = '#comment-list button';
  s = await press(like, 100); check('comment like changes at once', /^Liked/.test(s.items[0][2]), s.items[0][2]);
  await page.waitForTimeout(5000); s = await ui(); check('comment like stays', /^Liked/.test(s.items[0][2]), s.items[0][2]);
  const n = s.items.length;
  s = await press('#comments-more', 6000); check('more comments load and get focus', s.items.length > n && s.focus.startsWith(s.items[n][0].slice(0, 40)), `${n} -> ${s.items.length}, said: ${s.status}, focus: ${s.focus}`);
  s = await press('#comment-post', 1200); check('empty comment is not sent', /Write something/.test(s.status), s.status);
  await page.locator('#simple-player #comment-text').fill('Test words');
  await page.evaluate(() => { window.accept = false; });
  s = await press('#comment-post', 8500); check('failed post keeps the words', s.draft === 'Test words' && /didn't post/.test(s.status), s.status || JSON.stringify(s.dialog));
  await page.evaluate(() => { window.accept = true; });
  s = await press('#comment-post', 4000);
  const sent = await page.evaluate(() => window.sent);
  check('post sends once and clears', sent.length === 1 && sent[0] === 'Test words' && s.draft === '' && s.status === 'Comment posted.', `${JSON.stringify(sent)} ${s.status}`);
  s = await press('#comments-back', 800); check('back to the song page', !s.open && s.bar && !s.hidden && /Comments, 2/.test(s.barComments), s.barComments);
} catch (e) { check('ran to the end', false, e.message.split('\n').slice(0, 5).join(' / ') + JSON.stringify((await ui()).dialog)); }
await browser.close();
console.log(`${failures} failures`);
process.exit(failures ? 1 : 0);
