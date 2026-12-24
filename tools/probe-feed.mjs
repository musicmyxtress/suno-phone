// Signed out: does the player work on the /explore/feed/ pages that Home's lists link to?
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const script = readFileSync(new URL('../suno-phone.user.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const feed of ['for-you', 'new-from-your-creators', 'editorial-new-albums']) {
  const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
  await page.goto(`https://suno.com/explore/feed/${feed}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await page.evaluate(script);
  await page.waitForTimeout(4500);
  console.log(feed, page.url(), JSON.stringify(await page.evaluate(() => {
    const r = document.getElementById('simple-player').shadowRoot;
    return { on: !r.querySelector('main').hidden, title: r.querySelector('h1').textContent, place: r.getElementById('place').textContent,
      like: !r.getElementById('like').hidden, headings: [...document.querySelectorAll('h1,h2')].map((h) => h.textContent.slice(0, 50)),
      controls: [...document.querySelectorAll('button[aria-label],[role=button][aria-label],div[aria-label^="Play "]')].map((b) => b.getAttribute('aria-label')).slice(0, 25) };
  })));
  await page.close();
}
await browser.close();
