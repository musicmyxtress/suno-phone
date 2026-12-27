// Signed out, iPhone layout: exactly how do public genre pages make sound?
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/User/Documents/projects/sound-lab/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const { chromium, devices } = pw;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ ...devices['iPhone 15'] })).newPage();
await page.addInitScript(() => {
  const t0 = performance.now();
  for (const type of ['play', 'playing', 'pause', 'error', 'waiting', 'canplay', 'volumechange']) document.addEventListener(type, (e) => window.logIt(`event ${type} on ${e.target.tagName}`), true);
  const make = Document.prototype.createElement;
  Document.prototype.createElement = function (n, ...r) { const e = make.call(this, n, ...r); if (/^(audio|video|iframe)$/i.test(n)) { window.logIt('created ' + n); (window.made ||= []).push(e); } return e; };
  window.logged = [];
  const log = (m) => window.logged.push(`${Math.round(performance.now() - t0)}ms active=${navigator.userActivation?.isActive} ${m}`);
  window.logIt = log;
  const wrap = (proto, name, tell) => { const real = proto?.[name]; if (real) proto[name] = function (...a) { log(tell(this, a)); return real.apply(this, a); }; };
  const Real = window.AudioContext;
  window.AudioContext = class extends Real { constructor(...a) { super(...a); (window.contexts ||= []).push(this); log(`new AudioContext state=${this.state}`); this.addEventListener('statechange', () => log(`context ${this.state}`)); } };
  wrap(Real.prototype, 'resume', (c) => `resume from ${c.state}`);
  wrap(BaseAudioContext.prototype, 'decodeAudioData', (c, a) => `decode ${a[0].byteLength} bytes`);
  wrap(AudioBufferSourceNode.prototype, 'start', (n) => `source start, ${n.buffer?.duration}s, context ${n.context.state}`);
  wrap(HTMLMediaElement.prototype, 'play', (e) => `media play ${e.tagName} ${e.src.slice(0, 80)} muted=${e.muted}`);
  wrap(BaseAudioContext.prototype, 'createMediaElementSource', () => 'media element routed through context');
});
await page.goto('https://suno.com/music-library/genres/ambient', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(7000);
const button = page.locator('button[aria-label^="Play "]').first();
await page.evaluate(() => window.logIt('--- pressing Play'));
await button.click({ timeout: 6000 });
await page.waitForTimeout(6000);
console.log((await page.evaluate(() => [...window.logged, `contexts: ${(window.contexts || []).map((c) => `${c.state} t=${c.currentTime.toFixed(1)}`)}`, `audioSession: ${navigator.audioSession?.type}`])).join('\n'));
console.log(await page.evaluate(() => [...new Set([...(window.made || []), ...document.querySelectorAll('audio,video')])].map((e) => `${e.outerHTML.slice(0, 330)} || paused=${e.paused} t=${e.currentTime} dur=${e.duration} muted=${e.muted} vol=${e.volume} attached=${e.isConnected} parent=${e.parentElement?.outerHTML.slice(0, 120)}`).join('\n')));
console.log('button now:', await button.evaluate((b) => `${b.getAttribute('aria-label')} pressed=${b.getAttribute('aria-pressed')}`));
await browser.close();
