// Signed out, desktop layout: what appears after pressing Remix or More options, by script and by mouse?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const song = 'https://suno.com/song/e8c8808f-e60b-4bfb-a875-74cfb7e79157';
for (const [url, sel] of [[song, 'button[aria-label^="More options for"]'], [song, 'button[aria-label="Remix"]'], ['https://suno.com/explore', 'button[aria-label^="More options for"]'], ['https://suno.com/explore', 'button[aria-label^="Remix "]'], ['https://suno.com/discover', 'button[aria-label="More options"]']]) {
  for (const how of ['script', 'pointer events', 'mouse']) {
    const page = await (await browser.newContext({ ...devices['Desktop Chrome'] })).newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(7500);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
      await page.evaluate(() => {
        window.added = [];
        new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && window.added.push(n)))).observe(document.body, { subtree: true, childList: true });
      });
      const b = page.locator(sel).first();
      if (how === 'mouse') await b.click({ timeout: 5000 });
      else await b.evaluate((e, full) => {
        if (full) for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) e.dispatchEvent(new (t.startsWith('p') ? PointerEvent : MouseEvent)(t, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse', pointerId: 1, isPrimary: true }));
        e.click();
      }, how !== 'script');
      await page.waitForTimeout(2500);
      console.log(`\n## ${url.slice(16, 30)} ${sel} / ${how} -> ${page.url().slice(16, 90)}\n` + await page.evaluate(() => {
        const t = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        const box = window.added.filter((n) => n.isConnected && n.getClientRects().length && n.querySelector?.('button,a,[role^=menuitem]'));
        const top = box.filter((n) => !box.some((o) => o !== n && o.contains(n))).slice(0, 3);
        return top.map((n) => `<${n.tagName} role=${n.getAttribute('role')} inner=${[...n.querySelectorAll('[role]')].map((r) => r.getAttribute('role')).filter((v, i, a) => a.indexOf(v) === i)}>\n` + [...n.querySelectorAll('button,a,[role^=menuitem]')].slice(0, 30).map((i) => `  ${i.tagName} role=${i.getAttribute('role')} popup=${i.getAttribute('aria-haspopup')} "${t(i)}"`).join('\n')).join('\n') || 'nothing appeared';
      }));
    } catch (e) { console.log(`\n## ${sel} / ${how} FAILED ${e.message.split('\n')[0]}`); }
    await page.close();
  }
}
await browser.close();
