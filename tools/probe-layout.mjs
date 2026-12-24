// Signed out: what sits at the top and bottom of pages the full player does not cover?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const path of ['song/e8c8808f-e60b-4bfb-a875-74cfb7e79157', 'song/e8c8808f-e60b-4bfb-a875-74cfb7e79157?show_comments=true', '@fwb_fieldtrip', 'create', 'style/ballad']) {
  const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
  const res = await page.goto(`https://suno.com/${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  console.log(`\n## ${path} -> ${page.url()}\nCSP ${res.headers()['content-security-policy']}`);
  console.log(await page.evaluate(() => {
    const H = innerHeight, name = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const box = (e) => { const r = e.getBoundingClientRect(); return `y${Math.round(r.top)}-${Math.round(r.bottom)} x${Math.round(r.left)}-${Math.round(r.right)}`; };
    const css = (e) => { const c = getComputedStyle(e); return `${c.position} overflow=${c.overflowY} h=${e.clientHeight} scroll=${e.scrollHeight}`; };
    const fixed = [...document.body.querySelectorAll('*')].filter((e) => ['fixed', 'sticky'].includes(getComputedStyle(e).position) && e.getClientRects().length && e.clientHeight).slice(0, 14).map((e) => `  ${getComputedStyle(e).position} ${box(e)} "${name(e)}"`);
    const scrollers = [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 100 && /auto|scroll/.test(getComputedStyle(e).overflowY)).slice(0, 5).map((e) => `  ${e.tagName}#${e.id} ${box(e)} scroll=${e.scrollHeight}`);
    const ctl = [...document.body.querySelectorAll('button,a[href],input,textarea,[role=button]')].filter((e) => e.getClientRects().length).map((e) => [e.getBoundingClientRect(), `  ${box(e)} "${name(e)}"`]);
    return [`viewport ${H}`, `html ${css(document.documentElement)}`, `body ${css(document.body)}`, 'fixed', ...fixed, 'scrollers', ...scrollers,
      'top 130px', ...ctl.filter(([r]) => r.top >= 0 && r.top < 130).map((x) => x[1]).slice(0, 14), 'bottom 160px', ...ctl.filter(([r]) => r.bottom > H - 160 && r.top < H).map((x) => x[1]).slice(0, 14),
      'playbar', ...[...document.querySelectorAll('[aria-label^="Playbar"]')].map((e) => `  ${box(e)} ${name(e)}`)].join('\n');
  }));
  await page.close();
}
await browser.close();
