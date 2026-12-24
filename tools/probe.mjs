// Loads public suno.com pages as an iPhone, signed out, and lists what is on them.
// Read-only: it never presses anything. Usage: node probe.mjs <url> [url...]
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ ...devices['iPhone 15'] });
for (const url of process.argv.slice(2)) {
  const page = await context.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(8000);
    console.log(`\n=== ${url}\nstatus ${res?.status()} final ${page.url()} title ${await page.title()}`);
    console.log('CSP:', (res?.headers()['content-security-policy'] || 'none').slice(0, 300));
    const info = await page.evaluate(() => {
      const clean = (s) => (s || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      const controls = [...document.querySelectorAll('button,a[href],[role=button],input,textarea,audio,video')].map((e) => {
        const r = e.getBoundingClientRect();
        return [
          e.tagName.toLowerCase(),
          `label="${clean(e.getAttribute('aria-label'))}"`,
          `text="${clean(e.innerText)}"`,
          e.getAttribute('href') ? `href=${clean(e.getAttribute('href'))}` : '',
          e.dataset.testid ? `testid=${e.dataset.testid}` : '',
          e.getAttribute('aria-pressed') ? `pressed=${e.getAttribute('aria-pressed')}` : '',
          e.src ? `src=${clean(e.src)}` : '',
          r.width && r.height ? '' : 'HIDDEN',
        ].filter(Boolean).join(' ');
      });
      return { count: controls.length, controls: controls.slice(0, 110), body: clean(document.body.innerText) };
    });
    console.log('body:', info.body, '\ncontrols:', info.count);
    console.log(info.controls.join('\n'));
  } catch (e) {
    console.log(`\n=== ${url}\nFAILED ${e.message}`);
  }
  await page.close();
}
await browser.close();
