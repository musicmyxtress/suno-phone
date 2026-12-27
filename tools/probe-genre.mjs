// Signed out: which ways of browsing by genre exist, and does the player work on them?
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const player = readFileSync(new URL('../player.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const open = async (path) => {
  const page = await (await browser.newContext({ ...devices['Desktop Chrome'] })).newPage();
  await page.goto('https://suno.com' + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  return page;
};
const look = (page) => page.evaluate(() => {
  const t = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const seen = (e) => e.getClientRects().length > 0;
  return {
    at: location.pathname + location.search,
    headings: [...document.querySelectorAll('h1,h2,h3')].filter(seen).map(t).slice(0, 25),
    tabs: [...document.querySelectorAll('[role=tab],[role=combobox],input')].filter(seen).map((e) => `${e.getAttribute('role') || e.tagName} ${t(e) || e.placeholder}`).slice(0, 25),
    styles: [...new Set([...document.querySelectorAll('a[href*="/style/"],a[href*="/genre"],a[href*="explore/"]')].map((e) => `${t(e)} ${e.getAttribute('href')}`))].slice(0, 30),
    songs: new Set([...document.querySelectorAll('a[href^="/song/"]')].map((a) => a.getAttribute('href').split('?')[0])).size,
  };
});
for (const path of ['/explore', '/style/ambient', '/search?q=ambient', '/explore/search?q=ambient', '/discover']) {
  const page = await open(path);
  console.log(`\n## ${path}\n${JSON.stringify(await look(page), null, 1)}`);
  await page.close();
}
const page = await open('/explore');
const box = page.locator('input[aria-label^="Search for songs"]').first();
try {
  await box.fill('ambient', { timeout: 6000 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(6000);
  console.log(`\n## typed ambient into Explore's search\n${JSON.stringify(await look(page), null, 1)}`);
  await page.evaluate(player);
  await page.waitForTimeout(4500);
  console.log('player:', JSON.stringify(await page.evaluate(() => {
    const r = document.getElementById('simple-player').shadowRoot;
    return { on: !r.querySelector('main').hidden, title: r.querySelector('h1').textContent, place: r.getElementById('place').textContent };
  })));
} catch (e) { console.log('search box failed', e.message.split('\n')[0]); }
await browser.close();
