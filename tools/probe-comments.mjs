// Signed out, desktop layout (what signed-in phones get): how is the comments section built?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ ...devices['Desktop Chrome'] })).newPage();
await page.goto('https://suno.com/song/e8c8808f-e60b-4bfb-a875-74cfb7e79157?show_comments=true', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
await page.keyboard.press('Escape');
await page.waitForTimeout(1500);
console.log(await page.evaluate(() => {
  const t = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim();
  const h = [...document.querySelectorAll('h1,h2,h3,h4')];
  const c = h.find((e) => /^Comments|\bComments$/i.test(t(e)));
  if (!c) return 'NO COMMENTS HEADING: ' + h.map(t).join(' | ');
  let box = c;
  while (box.parentElement && box.querySelectorAll('a[href^="/@"]').length < 3 && !box.parentElement.querySelector('h1')) box = box.parentElement;
  const attrs = ['role', 'aria-label', 'aria-pressed', 'aria-expanded', 'placeholder', 'contenteditable', 'href', 'type', 'data-testid', 'title', 'disabled'];
  const out = [];
  const walk = (e, d) => {
    if (e.tagName === 'svg' || out.length > 170) return;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').slice(0, 70);
    const a = attrs.filter((k) => e.hasAttribute(k)).map((k) => `${k}=${e.getAttribute(k).slice(0, 50)}`).join(' ');
    if (own || a || /^(BUTTON|TEXTAREA|INPUT|H\d|UL|LI|FORM)$/.test(e.tagName)) out.push(' '.repeat(d) + e.tagName.toLowerCase() + (a ? ` [${a}]` : '') + (own ? ` "${own}"` : ''));
    for (const k of e.children) walk(k, d + 1);
  };
  walk(box, 0);
  return `inputs: ${[...document.querySelectorAll('textarea,input,[contenteditable=true]')].map((e) => `${e.tagName} ${e.placeholder || e.getAttribute('aria-label') || ''}`).join(' | ')}\nheadings: ${h.map(t).join(' | ')}\n` + out.join('\n');
}));
await browser.close();
