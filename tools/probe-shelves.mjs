// Signed out: which shelf does each song on Explore and Home belong to, in page order?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const path of ['explore', 'discover']) {
  const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
  await page.goto(`https://suno.com/${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  console.log(`\n## ${path}`);
  console.log((await page.evaluate(() => {
    const t = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const out = [];
    for (const e of document.body.querySelectorAll('h1,h2,h3,h4,[role=heading],section,[role=region],a[href*="/playlist/"],a[href^="/song/"]:not([href*="?"])')) {
      if (!e.getClientRects().length || (e.tagName === 'A' && !t(e))) continue;
      const kind = e.matches('a[href^="/song/"]') ? '   song' : e.tagName.toLowerCase();
      out.push(`${kind} ${e.getAttribute('aria-label') || ''} "${t(e)}" ${kind === 'a' ? e.getAttribute('href') : ''}`);
    }
    return out;
  })).join('\n'));
  await page.close();
}
await browser.close();
