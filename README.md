# Suno simple player

A plain, VoiceOver-friendly player on top of suno.com, for Safari on iPhone. It shows one song at a time with Play, Next, Previous and Like, and hides the rest of the page from the screen reader. It only presses Suno's own buttons, once per press of yours.

Unofficial; not affiliated with Suno.

1. Install the free [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) Safari extension and allow it on suno.com.
2. Open [the script](https://musicmyxtress.github.io/suno-phone/suno-phone.user.js) in Safari, then open Userscripts from Safari's page menu and choose to install.
3. Open [Suno Explore](https://suno.com/explore).

The installed script fetches the newest `player.js` each time Suno opens, and falls back to a built-in copy. To change the player, edit `player.js`, raise `VERSION`, run `node build.mjs`, then test with `node tools/test.mjs` and `node tools/test-bar.mjs`.
