// Signed out: what does "More options" on a Home song offer, and what does the menu look like?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const how of ['script', 'tap']) {
  const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
  await page.goto('https://suno.com/discover', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
  const button = page.locator('button[aria-label="More options"]').first();
  try {
    if (how === 'tap') await button.click({ timeout: 6000 }); else await button.evaluate((b) => b.click());
  } catch (e) { console.log(e.message.split('\n')[0]); }
  await page.waitForTimeout(2000);
  console.log(`\n## ${how}`, JSON.stringify(await page.evaluate(() => ({
    expanded: document.querySelector('button[aria-label="More options"]')?.getAttribute('aria-expanded'),
    menus: [...document.querySelectorAll('[role=menu],[role=dialog],[data-context-menu]')].map((m) => ({
      role: m.getAttribute('role'),
      items: [...m.querySelectorAll('button,a,[role^=menuitem]')].map((i) => `${i.tagName} ${i.getAttribute('aria-label') || ''} "${i.textContent.trim().slice(0, 40)}"`),
    })),
  })), null, 1));
  await page.close();
}
await browser.close();
