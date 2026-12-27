// Signed out: Suno's public Music Library genre pages, with the player running on one.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const player = readFileSync(new URL('../player.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ ...devices['iPhone 15'] });
const open = async (path) => {
  const page = await context.newPage();
  const res = await page.goto('https://suno.com' + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(6000);
  console.log(`\n## ${path} ${res.status()} -> ${page.url()}`);
  return page;
};
let page = await open('/music-library/genres');
const genres = await page.evaluate(() => [...new Map([...document.querySelectorAll('a[href^="/music-library/genres/"]')].map((a) => [a.getAttribute('href'), a.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)])).entries()]);
console.log(genres.length, 'genres:', genres.map(([h, t]) => `${t} (${h.split('/').pop()})`).join('; ').slice(0, 5000));
await page.close();
const pick = genres.find(([h]) => /ambient$/.test(h)) || genres[0];
if (pick) {
  page = await open(pick[0]);
  console.log(await page.evaluate(() => {
    const t = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
    return [...document.querySelectorAll('h1,h2,h3,button,[role=button],a[href^="/song/"],a[href^="/playlist/"],a[href^="/@"],audio')].slice(0, 60).map((e) => `${e.tagName.toLowerCase()} "${t(e)}" ${e.getAttribute('href') || ''}`).join('\n');
  }));
  await page.evaluate(player);
  await page.waitForTimeout(4500);
  console.log('player:', JSON.stringify(await page.evaluate(() => {
    const r = document.getElementById('simple-player').shadowRoot;
    return { on: !r.querySelector('main').hidden, title: r.querySelector('h1').textContent, place: r.getElementById('place').textContent, bar: !r.getElementById('bar').hidden };
  })));
  await page.close();
}
page = await open('/mcp');
console.log((await page.evaluate(() => document.body.innerText)).replace(/\n+/g, '\n').slice(0, 5000));
await browser.close();
