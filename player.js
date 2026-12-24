// Every action here presses one of Suno's own buttons, once, because the person
// pressed ours. Nothing is automatic, and nothing talks to Suno's servers directly.
(() => {
  'use strict';
  if (document.getElementById('simple-player')) return;
  const VERSION = '0.5.0';

  // ---- Finding songs on Suno's page ----

  const songId = (a) => (a.getAttribute('href').match(/^\/song\/([\w-]+)/) || [])[1];
  const songLinks = (el) => [...el.querySelectorAll('a[href^="/song/"]')];
  const label = (el) => el?.getAttribute('aria-label') || '';
  const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

  // A song card is the largest box around a Play button that holds only one song.
  function findSongs() {
    const songs = new Map();
    let list = '';
    for (const play of document.body.querySelectorAll('h1,h2,[aria-label^="Play "],[aria-label^="Pause "]')) {
      if (!play.getClientRects().length) continue;
      // Each list on the page starts with a heading; songs belong to the one above them.
      if (/^H[12]$/.test(play.tagName)) {
        if (!play.closest('[role=dialog]')) list = text(play);
        continue;
      }
      let card = null;
      for (let el = play.parentElement; el && el !== document.body; el = el.parentElement) {
        const ids = new Set(songLinks(el).map(songId));
        if (ids.size > 1) break;
        if (ids.size === 1) card = el;
      }
      if (!card) continue;
      const link = songLinks(card).find((a) => !a.getAttribute('href').includes('?') && text(a));
      // "Play playlist" and similar buttons do not carry the song's title.
      if (!link || !label(play).includes(text(link))) continue;
      const id = songId(link);
      if (songs.has(id)) continue;
      songs.set(id, {
        id,
        list,
        title: text(link),
        artist: text([...card.querySelectorAll('a[href^="/@"]')].find((a) => text(a))),
        card,
        play,
        like: [...card.querySelectorAll('button[aria-pressed]')].find((b) => /^(Like|Unlike|Liked)\b/.test(label(b))),
        comments: card.querySelector('a[href*="show_comments"]'),
      });
    }
    // Home has no Like beside its songs, but Suno's playback bar has one for the loaded song.
    const barLink = document.body.querySelector('a[aria-label^="Playbar: Title"][href^="/song/"]');
    const loaded = barLink && songs.get(songId(barLink));
    if (loaded) {
      loaded.like ||= [...document.body.querySelectorAll('button[aria-label^="Playbar: "][aria-pressed]')]
        .find((b) => /^Playbar: (Like|Unlike|Liked)\b/.test(label(b)));
      loaded.comments ||= document.body.querySelector('a[aria-label="Playbar: Comment"]');
    }
    return [...songs.values()];
  }

  // The song in Suno's own playback bar, which is on nearly every page but hard to reach.
  function findBarSong() {
    const all = [...document.body.querySelectorAll('[aria-label^="Playbar: "]')];
    const get = (pattern) => all.find((e) => pattern.test(label(e)));
    const link = all.find((e) => /^Playbar: Title/.test(label(e)) && e.getAttribute('href')?.startsWith('/song/'));
    if (link) {
      return {
        bar: true,
        id: songId(link),
        title: label(link).replace(/^Playbar: Title( for)? ?/, ''),
        artist: text(get(/^Playbar: Artist/)),
        play: get(/^Playbar: (Play|Pause) button/),
        next: get(/^Playbar: Next Song/),
        previous: get(/^Playbar: Previous Song/),
        like: all.find((e) => /^Playbar: (Like|Unlike|Liked)\b/.test(label(e)) && e.hasAttribute('aria-pressed')),
      };
    }
    // A song page without the bar still has a Play button carrying the song's title.
    const id = (location.pathname.match(/^\/song\/([\w-]+)/) || [])[1];
    const play = id && [...document.body.querySelectorAll('button[aria-label^="Play "],button[aria-label^="Pause "]')].find((b) => b.getClientRects().length);
    return play ? { bar: true, id, title: label(play).replace(/^(Play|Pause) /, ''), artist: '', play } : null;
  }

  const isPlaying = (song) => /^(Playbar: )?Pause\b/.test(label(song?.play));
  const isLiked = (song) => song?.like?.getAttribute('aria-pressed') === 'true';
  const describe = (song) => song.title + (song.artist ? `, by ${song.artist}` : '');
  // A list's heading or its "See all" link leads to the full list.
  const fullListLink = (name) =>
    name && [...document.body.querySelectorAll('a[href*="/playlist/"],a[href*="explore/feed/"]')].find((a) => [name, `See all ${name}`].includes(text(a)));
  const openDialog = () =>
    [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find((d) => d.getClientRects().length && text(d));

  // ---- The player ----

  const host = document.createElement('div');
  host.id = 'simple-player';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { all: initial; display: block; }
      * { box-sizing: border-box; font: 600 20px/1.4 system-ui, sans-serif; }
      [hidden] { display: none !important; }
      main { position: fixed; inset: 0; z-index: 2147483647; overflow: auto; background: #101014; color: #fff;
             padding: max(20px, env(safe-area-inset-top)) 16px 40px; display: flex; flex-direction: column; gap: 12px; }
      h1 { font-size: 26px; margin: 0; } p { margin: 0; font-weight: 400; }
      button, a { display: block; width: 100%; min-height: 60px; padding: 14px; border: 2px solid #8a8a99; border-radius: 12px;
                  background: #24242c; color: #fff; text-align: center; text-decoration: none; }
      button:focus-visible, a:focus-visible, h1:focus-visible { outline: 4px solid #ffd54a; }
      #bar { background: #101014; color: #fff; padding: 12px 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      #bar h2, #bar .wide { grid-column: 1 / -1; margin: 0; }
      #bar button { min-height: 52px; padding: 8px; }
      #status { min-height: 28px; }
    </style>
    <main hidden>
      <h1 tabindex="-1"></h1>
      <p id="place"></p>
      <div id="popup" hidden>
        <p id="popup-text"></p>
        <button id="popup-show">Go to Suno's pop-up</button>
        <button id="popup-close">Close Suno's pop-up</button>
      </div>
      <button id="play"></button>
      <button id="next">Next song</button>
      <button id="previous">Previous song</button>
      <button id="next-list"></button>
      <button id="previous-list"></button>
      <button id="like"></button>
      <p id="like-hint">To like this song, play it first.</p>
      <a id="comments"></a>
      <a id="full-list"></a>
      <p id="status" role="status"></p>
      <nav aria-label="Suno pages">
        <a href="/explore">Explore</a>
        <a href="/discover">Home</a>
        <a href="/me">Library</a>
      </nav>
      <button id="show-suno">Show Suno's own page</button>
      <button id="report">Copy a page report for Claude</button>
      <p>Player version ${VERSION}</p>
    </main>
    <section id="bar" aria-label="Song controls" hidden>
      <h2 id="bar-title"></h2>
      <button id="bar-play"></button>
      <button id="bar-like"></button>
      <button id="bar-next">Next song</button>
      <button id="bar-previous">Previous song</button>
      <button id="return" class="wide">Open simple player</button>
      <button id="bar-report" class="wide">Copy a page report for Claude</button>
      <p id="bar-status" class="wide" role="status"></p>
    </section>`;
  const $ = (id) => root.getElementById(id);
  const main = root.querySelector('main');
  const heading = root.querySelector('h1');

  // Hides Suno's page from the screen and VoiceOver while it keeps running underneath.
  const hider = document.createElement('style');
  hider.textContent = 'html.simple-player-on body { visibility: hidden !important; }';

  let songs = [];
  let current = null;
  let barSong = null;
  let lastPlayingId = null;
  let wantsSuno = false; // she chose to see Suno's own page
  let showPopup = false; // she chose to go to the open pop-up
  let popupAnnounced = false;
  let waitingForMore = 0;
  // VoiceOver re-reads a button the instant it is pressed, before Suno has answered. So show
  // the expected state straight away, then check it against Suno and say so if it was refused.
  let expectedPlay = null;
  let expectedLike = null;
  const shown = (expected, song, actual) => (expected?.id === song.id ? expected.value : actual);
  // Suno's lists arrive one by one, so let the page settle before choosing a first song.
  let settled = false;

  // VoiceOver drops announcements made while the screen is changing, so wait a moment.
  let sayTimer;
  function say(message) {
    clearTimeout(sayTimer);
    $('status').textContent = '';
    $('bar-status').textContent = '';
    sayTimer = setTimeout(() => { $(main.hidden ? 'bar-status' : 'status').textContent = message; }, 700);
  }
  const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };

  function refresh() {
    // Above Suno's page in its own space, so it is read first and covers nothing.
    if (!host.isConnected) document.documentElement.insertBefore(host, document.body);
    if (!hider.isConnected) document.head.append(hider);

    const dialog = openDialog();
    if (!dialog) { showPopup = false; popupAnnounced = false; }

    songs = findSongs();
    barSong = findBarSong();
    // Suno rebuilds its page often, so find the same song again by its id.
    const previousId = current?.id;
    const found = songs.find((s) => s.id === previousId);
    if (!settled) current = songs[0] || null;
    else if (found) current = found;
    else if (!current || !current.card.isConnected) current = songs[0] || null;

    // If Suno moves on by itself when a song ends, move with it.
    const playing = songs.find(isPlaying);
    if (playing && playing.id !== lastPlayingId && playing.id !== current?.id) {
      current = playing;
      if (!main.hidden) say(`Now playing ${describe(playing)}`);
    } else if (settled && previousId && current && current.id !== previousId) {
      if (!main.hidden) say(`The song list changed. Now on ${describe(current)}`);
    }
    if (playing) lastPlayingId = playing.id;

    if (waitingForMore && songs.length > waitingForMore) {
      waitingForMore = 0;
      if (!main.hidden) say('More songs loaded.');
    }

    // Song pages hold comments and sign-in pages hold forms: leave those to Suno.
    const available = settled && !!current && !location.pathname.startsWith('/song/');
    const on = available && !wantsSuno && !(dialog && showPopup);
    const wasOn = !main.hidden;
    main.hidden = !on;
    $('return').hidden = !available;
    refreshBar(!on && settled);
    document.documentElement.classList.toggle('simple-player-on', on);
    if (!on) return;

    setText(heading, describe(current));
    const inList = songs.filter((s) => s.list === current.list);
    const index = inList.findIndex((s) => s.id === current.id);
    setText($('place'), `Song ${index + 1} of ${inList.length}${current.list ? ` in ${current.list}` : ' loaded'}`);
    const lists = listNames();
    for (const [id, step, word] of [['next-list', 1, 'Next'], ['previous-list', -1, 'Previous']]) {
      const name = lists[lists.indexOf(current.list) + step];
      $(id).hidden = !name;
      setText($(id), `${word} list: ${name}`);
    }
    setText($('play'), shown(expectedPlay, current, isPlaying(current)) ? 'Pause' : 'Play');
    // The label is the state, not a command: "Liked" means it is liked.
    $('like').hidden = !current.like;
    $('like-hint').hidden = !!current.like;
    setText($('like'), shown(expectedLike, current, isLiked(current)) ? 'Liked' : 'Not liked');
    $('comments').hidden = !current.comments;
    if (current.comments) {
      $('comments').href = current.comments.getAttribute('href');
      const count = text(current.comments);
      setText($('comments'), count ? `Comments, ${count}` : 'Comments');
    }

    const fullList = fullListLink(current.list);
    const fullPath = fullList && new URL(fullList.href).pathname;
    $('full-list').hidden = !fullList || fullPath === location.pathname;
    if (fullList) {
      $('full-list').href = fullPath;
      setText($('full-list'), `Open full list: ${current.list}`);
    }

    $('popup').hidden = !dialog;
    if (dialog) {
      const words = text(dialog).slice(0, 100);
      setText($('popup-text'), `Suno opened a pop-up: ${words}`);
      if (!popupAnnounced) { popupAnnounced = true; say(`Suno opened a pop-up: ${words}`); }
    }
    if (!wasOn) setTimeout(() => heading.focus(), 100);
  }

  // The short controls shown above Suno's own page whenever the full player is not showing.
  function refreshBar(wanted) {
    const song = barSong;
    $('bar').hidden = !wanted || !(song || !$('return').hidden);
    for (const id of ['bar-title', 'bar-play']) $(id).hidden = !song?.play;
    $('bar-like').hidden = !song?.like;
    $('bar-next').hidden = !song?.next;
    $('bar-previous').hidden = !song?.previous;
    if (!song) return;
    setText($('bar-title'), describe(song));
    setText($('bar-play'), shown(expectedPlay, song, isPlaying(song)) ? 'Pause' : 'Play');
    setText($('bar-like'), shown(expectedLike, song, isLiked(song)) ? 'Liked' : 'Not liked');
  }

  function skip(direction) {
    refresh();
    const before = barSong;
    if (!before?.[direction]) return;
    before[direction].click();
    const started = Date.now();
    const check = setInterval(() => {
      refresh();
      const changed = barSong && barSong.id !== before.id;
      if (!changed && Date.now() - started < 5000) return;
      clearInterval(check);
      say(changed ? describe(barSong) : "Suno didn't change songs.");
    }, 300);
  }

  // Suno replaces its buttons often, so look the same song up again before trusting it.
  const latest = (song) => [song.bar ? barSong : current].find((s) => s?.id === song.id);

  const listNames = () => [...new Set(songs.map((s) => s.list))];

  function pressPlay(song) {
    const starting = !isPlaying(song);
    if (starting) lastPlayingId = song.id;
    const mine = (expectedPlay = { id: song.id, value: starting });
    song.play.click();
    refresh();
    setTimeout(() => {
      if (expectedPlay !== mine) return;
      expectedPlay = null;
      refresh();
      if (starting && latest(song) && !isPlaying(latest(song))) say("Suno hasn't started this song.");
    }, 6000);
  }

  function move(step) {
    refresh();
    const index = songs.findIndex((s) => s.id === current?.id);
    const target = songs[index + step];
    if (!target) {
      if (step < 0) return say('This is the first song.');
      waitingForMore = songs.length;
      songs.at(-1)?.card.scrollIntoView({ block: 'center' });
      return say('This is the last song loaded. Checking for more.');
    }
    goTo(target);
  }

  function moveList(step) {
    refresh();
    const lists = listNames();
    const name = lists[lists.indexOf(current?.list) + step];
    if (!name) return say(step > 0 ? 'This is the last list.' : 'This is the first list.');
    goTo(songs.find((s) => s.list === name));
  }

  function goTo(target) {
    const newList = target.list !== current?.list;
    const keepPlaying = songs.some(isPlaying);
    current = target;
    // Suno loads more songs as its page scrolls, so scroll along underneath.
    target.card.scrollIntoView({ block: 'center' });
    if (keepPlaying && !isPlaying(target)) pressPlay(target);
    refresh();
    say((newList && target.list ? `${target.list}. ` : '') + describe(target));
  }

  function toggleLike(song) {
    if (!song?.like) return;
    const mine = (expectedLike = { id: song.id, value: !shown(expectedLike, song, isLiked(song)) });
    song.like.click();
    refresh();
    setTimeout(() => {
      if (expectedLike !== mine) return;
      expectedLike = null;
      refresh();
      const now = latest(song);
      if (now && isLiked(now) !== mine.value && !openDialog()) {
        say(`Suno didn't accept that. ${isLiked(now) ? 'Liked' : 'Not liked'}.`);
      }
    }, 4000);
  }

  // Names and types of controls only: no typed text, no cookies, no account details.
  function pageReport() {
    const lines = [...document.body.querySelectorAll('h1,h2,h3,button,a[href],[role=button],[role=dialog],audio')].slice(0, 400).map((e) =>
      [e.tagName.toLowerCase(), `label="${label(e)}"`, `text="${text(e).slice(0, 60)}"`,
        (e.getAttribute('href') || '').split('?')[0], e.getAttribute('aria-pressed') ? `pressed=${e.getAttribute('aria-pressed')}` : '',
        e.tagName === 'AUDIO' ? `paused=${e.paused} time=${Math.round(e.currentTime)} error=${e.error?.message || 'none'}` : '',
      ].filter(Boolean).join(' '));
    return [`player ${VERSION}`, `page ${location.pathname}`, `songs found ${songs.length}`, navigator.userAgent, ...lines].join('\n');
  }

  $('play').onclick = () => { refresh(); if (current) pressPlay(current); };
  $('next').onclick = () => move(1);
  $('previous').onclick = () => move(-1);
  $('next-list').onclick = () => moveList(1);
  $('previous-list').onclick = () => moveList(-1);
  $('like').onclick = () => { refresh(); toggleLike(current); };
  $('bar-play').onclick = () => { refresh(); if (barSong?.play) pressPlay(barSong); };
  $('bar-like').onclick = () => { refresh(); toggleLike(barSong); };
  $('bar-next').onclick = () => skip('next');
  $('bar-previous').onclick = () => skip('previous');
  $('show-suno').onclick = () => { wantsSuno = true; refresh(); };
  $('return').onclick = () => { wantsSuno = false; showPopup = false; refresh(); };
  $('popup-show').onclick = () => { showPopup = true; refresh(); };
  $('popup-close').onclick = () => {
    const dialog = openDialog();
    const close = dialog && [...dialog.querySelectorAll('button')].find((b) => /^close$/i.test(label(b) || text(b)));
    if (close) close.click();
    else (dialog || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    setTimeout(() => {
      refresh();
      say(openDialog() ? "The pop-up wouldn't close. Use Go to Suno's pop-up." : 'Pop-up closed.');
    }, 800);
  };
  $('report').onclick = $('bar-report').onclick = () => navigator.clipboard.writeText(pageReport()).then(
    () => say('Report copied. Paste it to Claude.'),
    () => say("The report couldn't be copied."),
  );

  // Suno's page changes constantly; check at most a few times a second.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; refresh(); }, 400);
  }).observe(document.body, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'aria-pressed', 'href', 'role'],
  });
  setTimeout(() => { settled = true; refresh(); }, 2500);
  refresh();
})();
