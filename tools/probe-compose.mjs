// Signed out: type into Suno's comment box the way the player would. Never presses send.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ ...devices['Desktop Chrome'] })).newPage();
await page.goto('https://suno.com/song/e8c8808f-e60b-4bfb-a875-74cfb7e79157', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
await page.keyboard.press('Escape');
await page.waitForTimeout(1500);
const look = () => page.evaluate(() => {
  const strip = (e) => e?.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>').replace(/ (class|style|id)="[^"]*"/g, '');
  const box = document.querySelector('textarea[placeholder="Write a comment"]');
  let form = box;
  for (let i = 0; i < 5 && form?.parentElement; i++) form = form.parentElement;
  const items = [...document.querySelectorAll('li')].filter((l) => l.querySelector('[aria-label*="ike comment"]'));
  return { value: box?.value, dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 80)), form: strip(form)?.slice(0, 2600), items: items.length, first: strip(items[1])?.slice(0, 2200) };
});
let s = await look();
console.log('BEFORE\n' + s.form + '\n\nCOMMENT\n' + s.first + '\ncount ' + s.items);
await page.evaluate(() => {
  const box = document.querySelector('textarea[placeholder="Write a comment"]');
  box.focus();
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, 'hello');
  box.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForTimeout(1500);
s = await look();
console.log('\nAFTER TYPING value=' + s.value, s.dialogs, '\n' + s.form);
console.log(await page.evaluate(async () => {
  const count = () => [...document.querySelectorAll('li')].filter((l) => l.querySelector('[aria-label*="ike comment"]')).length;
  const li = [...document.querySelectorAll('li')].find((l) => l.querySelector('[aria-label*="ike comment"]'));
  const more = [...li.closest('ul').parentElement.querySelectorAll('button')].find((b) => !b.closest('li') && /show more/i.test(b.textContent));
  const before = count();
  more?.click();
  await new Promise((r) => setTimeout(r, 4000));
  return `more button: ${!!more}, comments ${before} -> ${count()}, dialogs: ${[...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 80))}`;
}));
await browser.close();
