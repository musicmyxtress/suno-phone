// Live, signed out. First the real pop-up Suno opens (its login box), then a stand-in menu
// with a submenu, since the real menus need an account.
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
await page.goto('https://suno.com/explore', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
await page.keyboard.press('Escape');
await page.evaluate(player);
await page.waitForTimeout(4500);
const ui = () => page.evaluate(() => {
  const r = document.getElementById('simple-player').shadowRoot, shown = (id) => !r.getElementById(id).hidden;
  return { main: !r.querySelector('main').hidden, menu: shown('menu-view'), title: r.getElementById('menu-title').textContent, words: r.getElementById('menu-words').textContent,
    items: [...r.getElementById('menu-list').children].map((b) => b.textContent), status: ['status', 'menu-status', 'bar-status'].map((i) => r.getElementById(i).textContent).join(''),
    remix: shown('remix'), more: shown('more'), focus: r.activeElement?.id, picked: window.picked, hidden: getComputedStyle(document.body).visibility === 'hidden' };
});
const press = async (sel, wait = 1800) => { await page.locator(`#simple-player ${sel}`).first().click({ timeout: 5000 }); await page.waitForTimeout(wait); return ui(); };
try {
  let s = await ui(); check('Remix and More options are offered', s.main && s.remix && s.more);
  s = await press('#more'); console.log(JSON.stringify(s));
  check("Suno's real pop-up becomes buttons", s.menu && !s.main && s.items.includes('Continue with Google') && s.focus === 'menu-title', s.items.join(', '));
  s = await press('#menu-close', 2500); check('cancel closes it', !s.menu && s.main && /Cancelled/.test(s.status), s.status);
  await page.evaluate(() => {
    window.picked = [];
    const open = (names, sub) => {
      const layer = document.createElement('div');
      layer.innerHTML = `<div role="menu" style="position:fixed;top:0">${names.map((n) => `<div role="menuitem" ${n === 'Mashup' ? 'aria-disabled="true"' : ''}><span>${n}</span></div>`).join('')}</div>`;
      layer.addEventListener('keydown', (e) => { if (e.key === 'Escape') layer.remove(); });
      layer.querySelectorAll('[role=menuitem]').forEach((i) => i.addEventListener('click', () => { window.picked.push(i.textContent); if (i.textContent === sub) open(['From the start', 'From a time']); else document.querySelectorAll('.fake').forEach((f) => f.remove()); }));
      layer.className = 'fake'; document.body.append(layer);
    };
    window.addEventListener('click', (e) => { if (e.target.closest?.('button[aria-label^="Remix"]')) { e.stopImmediatePropagation(); setTimeout(() => open(['Cover', 'Extend', 'Mashup'], 'Extend'), 300); } }, true);
  });
  s = await press('#remix'); check('menu is listed', s.items.join() === 'Cover,Extend,Mashup, unavailable' && /3 choices/.test(s.title), `${s.title}: ${s.items.join(', ')}`);
  s = await press('#menu-list button:nth-child(3)'); check('unavailable item is not pressed', s.picked.length === 0 && /unavailable/.test(s.status), s.status);
  s = await press('#menu-list button:nth-child(2)'); check('submenu replaces the menu', s.items.join() === 'From the start,From a time', `${s.title}: ${s.items.join(', ')}`);
  s = await press('#menu-list button:nth-child(1)', 4800); check('choice is pressed once and confirmed', s.picked.join() === 'Extend,From the start' && !s.menu && s.main && /Chose From the start/.test(s.status), `${s.picked} | ${s.status}`);
} catch (e) { check('ran to the end', false, e.message.split('\n').slice(0, 5).join(' / ')); }
await browser.close();
console.log(`${failures} failures`);
process.exit(failures ? 1 : 0);
