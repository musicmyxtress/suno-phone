# Suno simple player

A plain, VoiceOver-friendly player on top of suno.com, for Safari on iPhone. It shows one song at a time with Play, Next, Previous and Like, and hides the rest of the page from the screen reader. It only presses Suno's own buttons, once per press of yours.

Unofficial; not affiliated with Suno.

1. Install the free [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) Safari extension and allow it on suno.com.
2. Open [the script](https://musicmyxtress.github.io/suno-phone/suno-phone.user.js) in Safari, then open Userscripts from Safari's page menu and choose to install.
3. Open [Suno Explore](https://suno.com/explore).

When changing the script, raise `@version` in both `suno-phone.user.js` and `suno-phone.meta.js`. Test with `node tools/test.mjs`.