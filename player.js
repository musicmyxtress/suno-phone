// Every action here presses one of Suno's own buttons, once, because the person
// pressed ours. Nothing is automatic, and nothing talks to Suno's servers directly.
(() => {
  'use strict';
  if (document.getElementById('simple-player')) return;
  const VERSION = '0.9.1';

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
        remix: card.querySelector('button[aria-label="Remix"],button[aria-label^="Remix "]'),
        more: card.querySelector('button[aria-label^="More options"]'),
        styles: [...card.querySelectorAll('a[href^="/style/"]')].filter((a) => text(a)).map((a) => ({ name: text(a), href: a.getAttribute('href') })),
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

  // A song page also lists other songs, each with Remix. The page's own one sits between the
  // song's title and the first section heading; if it is not there, this song has none.
  function pageRemixButton() {
    const [title, section] = [document.body.querySelector('h1'), document.body.querySelector('h3')];
    const after = (a, b) => a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    return [...document.body.querySelectorAll('button[aria-label="Remix"]')].find((b) => after(title, b) && after(b, section)) || null;
  }

  // The song in Suno's own playback bar, which is on nearly every page but hard to reach.
  function findBarSong() {
    const all = [...document.body.querySelectorAll('[aria-label^="Playbar: "]')];
    const get = (pattern) => all.find((e) => pattern.test(label(e)));
    const link = all.find((e) => /^Playbar: Title/.test(label(e)) && e.getAttribute('href')?.startsWith('/song/'));
    if (link) {
      const title = label(link).replace(/^Playbar: Title( for)? ?/, '');
      return {
        more: [...document.body.querySelectorAll('button[aria-label^="More options for "]')].filter((b) => label(b) === `More options for ${title}`).at(-1),
        remix: location.pathname === `/song/${songId(link)}` ? pageRemixButton() : null,
        bar: true,
        id: songId(link),
        title,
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

  // ---- Finding comments on a song page ----

  const commentBox = () => document.body.querySelector('textarea[placeholder="Write a comment"]');
  const commentCount = () => {
    const heading = [...document.body.querySelectorAll('h3')].find((h) => /^Comments/.test(text(h)));
    return heading ? text(heading.querySelector('span')) : '';
  };

  function findComments() {
    const found = [];
    for (const item of document.body.querySelectorAll('li')) {
      const when = item.querySelector('span[title$="GMT"]');
      const header = when?.closest('p');
      const author = header?.querySelector('a[href^="/@"]');
      if (!author) continue;
      const words = text([...item.querySelectorAll('p')].find((p) => p !== header));
      const like = item.querySelector('button[aria-label="Like comment"],button[aria-label="Unlike comment"]');
      found.push({
        key: [author.getAttribute('href'), when.title, words].join('|'),
        heading: [text(author), text(when), text(header.querySelector('button'))].filter(Boolean).join(', '),
        words: words || 'No text',
        like,
        // Suno marks a comment you have not liked as inactive.
        liked: !!like && (label(like).startsWith('Unlike') || !like.hasAttribute('data-inactive')),
        likes: text(like),
        item,
      });
    }
    return found;
  }

  function moreCommentsButton(comments) {
    const list = comments[0]?.item.closest('ul');
    return list && [...list.parentElement.querySelectorAll('button')].find((b) =>
      !b.closest('li') && /^(show|load|view) more/i.test(text(b)) && list.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  }

  // Suno's public genre pages play short samples in a small framed player. iPhones refuse to
  // let it start by itself, though Suno's button then claims to be playing, so ask the frame.
  function sampleFor(song) {
    const frame = song && document.body.querySelector(`iframe[src^="/embed/${song.id}"]`);
    const inside = frame?.contentDocument;
    const audio = inside?.querySelector('audio');
    return audio ? { audio, button: inside.querySelector('button') } : null;
  }
  const isPlaying = (song) => {
    if (/^(Playbar: )?Pause\b/.test(label(song?.play))) return true;
    const sample = song?.play?.hasAttribute('aria-pressed') && sampleFor(song);
    return !!sample && !sample.audio.paused;
  };
  const isLiked = (song) => song?.like?.getAttribute('aria-pressed') === 'true';
  const describe = (song) => song.title + (song.artist ? `, by ${song.artist}` : '');
  // A list's heading or its "See all" link leads to the full list.
  const fullListLink = (name) =>
    name && [...document.body.querySelectorAll('a[href*="/playlist/"],a[href*="explore/feed/"]')].find((a) => [name, `See all ${name}`].includes(text(a)));
  const stylePath = (name) => `/style/${encodeURIComponent(name)}`;
  const genreName = (name) => name.replace(/\s+(music|songs)$/i, '').toLowerCase();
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
      .full { position: fixed; inset: 0; z-index: 2147483647; overflow: auto; background: #101014; color: #fff;
             padding: max(20px, env(safe-area-inset-top)) 16px 40px; display: flex; flex-direction: column; gap: 12px; }
      input { width: 100%; min-height: 52px; padding: 12px; border: 2px solid #8a8a99; border-radius: 12px; background: #24242c; color: #fff; }
      input[type=range] { padding: 0; accent-color: #ffd54a; } h2 { margin: 12px 0 0; }
      #create-lyrics { min-height: 220px; }
      textarea { width: 100%; min-height: 110px; padding: 12px; border: 2px solid #8a8a99; border-radius: 12px; background: #24242c; color: #fff; }
      #style-links:empty { display: none; } #style-links, form { display: flex; flex-direction: column; gap: 12px; }
      h3 { margin: 12px 0 0; } #comment-list { display: flex; flex-direction: column; gap: 8px; }
      h1 { font-size: 26px; margin: 0; } p { margin: 0; font-weight: 400; }
      button, a { display: block; width: 100%; min-height: 60px; padding: 14px; border: 2px solid #8a8a99; border-radius: 12px;
                  background: #24242c; color: #fff; text-align: center; text-decoration: none; }
      button:focus-visible, a:focus-visible, h1:focus-visible { outline: 4px solid #ffd54a; }
      #bar { background: #101014; color: #fff; padding: 12px 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      #bar h2, #bar .wide { grid-column: 1 / -1; margin: 0; }
      #bar button { min-height: 52px; padding: 8px; }
      #status { min-height: 28px; }
    </style>
    <main class="full" hidden>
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
      <button id="remix">Remix</button>
      <button id="more">More options</button>
      <a id="comments"></a>
      <a id="full-list"></a>
      <div id="style-links"></div>
      <form id="genre-form">
        <label for="genre">Find a genre or style</label>
        <input id="genre" type="text" autocomplete="off" autocapitalize="none" enterkeyhint="go">
        <button id="genre-go" type="submit">Go to genre</button>
      </form>
      <p id="status" role="status"></p>
      <nav aria-label="Suno pages">
        <a href="/explore">Explore</a>
        <a href="/discover">Home</a>
        <a href="/music-library/genres">All genres</a>
        <a href="/create">Create</a>
        <a href="/me">Library</a>
      </nav>
      <button id="show-suno">Show Suno's own page</button>
      <button id="report">Copy a page report for Claude</button>
      <p>Player version ${VERSION}</p>
    </main>
    <div id="create-view" class="full" hidden>
      <h1 id="create-heading" tabindex="-1">Create a song</h1>
      <button id="create-model"></button>
      <label for="create-title">Song title, optional</label>
      <input id="create-title" type="text" autocomplete="off">
      <label for="create-lyrics">Lyrics</label>
      <textarea id="create-lyrics"></textarea>
      <label for="create-styles">Styles</label>
      <textarea id="create-styles"></textarea>
      <label for="create-exclude">Exclude styles</label>
      <input id="create-exclude" type="text" autocomplete="off">
      <label for="create-weirdness">Weirdness</label>
      <input id="create-weirdness" type="range" min="0" max="100" step="5">
      <label for="create-influence">Style Influence</label>
      <input id="create-influence" type="range" min="0" max="100" step="5">
      <label for="create-variety">Variety</label>
      <input id="create-variety" type="range" min="0" max="4" step="1">
      <button id="create-male"></button>
      <button id="create-female"></button>
      <button id="create-audio">Add audio</button>
      <button id="create-voice">Add voice</button>
      <button id="create-inspo">Add inspiration from a playlist</button>
      <div id="create-attached"></div>
      <button id="create-go">Create song, uses credits</button>
      <p id="create-status" role="status"></p>
      <div id="create-made"></div>
      <nav aria-label="Suno pages">
        <a href="/explore">Explore</a>
        <a href="/discover">Home</a>
        <a href="/me">Library</a>
      </nav>
      <button id="create-show">Show Suno's own page</button>
      <button id="create-report">Copy a page report for Claude</button>
    </div>
    <div id="menu-view" class="full" hidden>
      <h1 id="menu-title" tabindex="-1"></h1>
      <p id="menu-words"></p>
      <div id="menu-list" style="display:flex;flex-direction:column;gap:12px"></div>
      <button id="menu-show">Show this in Suno's own page</button>
      <button id="menu-close">Cancel</button>
      <button id="menu-report">Copy a page report for Claude</button>
      <p id="menu-status" role="status"></p>
    </div>
    <div id="comments-view" class="full" hidden>
      <h1 id="comments-title" tabindex="-1"></h1>
      <button id="comments-play"></button>
      <button id="comments-back">Back to the song's page</button>
      <label for="comment-text">Write a comment</label>
      <textarea id="comment-text" maxlength="500"></textarea>
      <button id="comment-post">Post comment</button>
      <p id="comments-status" role="status"></p>
      <p id="comments-none">No comments yet.</p>
      <div id="comment-list"></div>
      <button id="comments-more">Load more comments</button>
    </div>
    <section id="bar" aria-label="Song controls" hidden>
      <h2 id="bar-title"></h2>
      <button id="bar-play"></button>
      <button id="bar-like"></button>
      <button id="bar-next">Next song</button>
      <button id="bar-previous">Previous song</button>
      <button id="bar-remix">Remix</button>
      <button id="bar-more">More options</button>
      <button id="bar-comments" class="wide"></button>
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
  // The player's Comments link asks for comments, so go straight to them.
  let wantsComments = location.search.includes('show_comments=true');
  let comments = [];
  let expectedComment = null;
  let revealing = false;
  let menu = null; // the Suno menu being shown as plain buttons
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
    $('comments-status').textContent = '';
    $('menu-status').textContent = '';
    $('create-status').textContent = '';
    sayTimer = setTimeout(() => {
      $(!$('menu-view').hidden ? 'menu-status' : !$('create-view').hidden ? 'create-status' : !main.hidden ? 'status' : !$('comments-view').hidden ? 'comments-status' : 'bar-status').textContent = message;
    }, 700);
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

    const inMenu = refreshMenu();
    // Song pages hold comments and Create holds the song form: leave those to Suno.
    const available = settled && !!current && !/^\/(song|create|sign-in)(\/|$)/.test(location.pathname);
    const on = !inMenu && available && !wantsSuno && !(dialog && showPopup);
    const wasOn = !main.hidden;
    main.hidden = !on;
    $('return').hidden = !available;
    const inComments = !inMenu && refreshComments(dialog);
    if (inMenu) $('comments-view').hidden = true;
    const inCreate = refreshCreate(inMenu);
    if (location.pathname === '/create') {
      $('return').hidden = false;
      setText($('return'), createButton() ? 'Open simple Create' : "Open Suno's create form");
    } else setText($('return'), 'Open simple player');
    refreshBar(!on && !inComments && !inMenu && !inCreate && settled);
    // Suno's lyrics box only accepts text while its page is showing, so allow that briefly.
    document.documentElement.classList.toggle('simple-player-on', (on || inComments || inMenu || inCreate) && !revealing);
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
    $('remix').hidden = !current.remix;
    $('more').hidden = !current.more;
    $('comments').hidden = !current.comments;
    if (current.comments) {
      $('comments').href = current.comments.getAttribute('href');
      const count = text(current.comments);
      setText($('comments'), count ? `Comments, ${count}` : 'Comments');
    }

    const styleKey = current.styles.map((x) => x.href).join('|');
    const styleBox = $('style-links');
    if ((styleBox.dataset.key || '') !== styleKey) {
      styleBox.dataset.key = styleKey;
      styleBox.replaceChildren(...current.styles.map(({ name, href }) => {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = `More like this: ${name}`;
        return link;
      }));
    }
    const fullList = fullListLink(current.list);
    const fullPath = fullList && new URL(fullList.href).pathname;
    $('full-list').hidden = !fullList || fullPath === location.pathname;
    if (/^\/music-library\/genres\/./.test(location.pathname)) {
      const genre = genreName(text(document.body.querySelector('h1')));
      $('full-list').hidden = false;
      $('full-list').href = stylePath(genre);
      setText($('full-list'), `These are short samples. Open full songs: ${genre}`);
    }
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
    const canComment = location.pathname.startsWith('/song/') && !!commentBox();
    $('bar').hidden = !wanted;
    $('bar-comments').hidden = !canComment;
    if (canComment) setText($('bar-comments'), `Comments, ${commentCount() || 'none yet'}`);
    for (const id of ['bar-title', 'bar-play']) $(id).hidden = !song?.play;
    $('bar-like').hidden = !song?.like;
    $('bar-next').hidden = !song?.next;
    $('bar-previous').hidden = !song?.previous;
    $('bar-remix').hidden = !song?.remix;
    $('bar-more').hidden = !song?.more;
    if (!song) return;
    setText($('bar-title'), describe(song));
    setText($('bar-play'), shown(expectedPlay, song, isPlaying(song)) ? 'Pause' : 'Play');
    setText($('bar-like'), shown(expectedLike, song, isLiked(song)) ? 'Liked' : 'Not liked');
  }

  // One heading, one paragraph and one button per comment. Existing entries are updated in
  // place, never rebuilt, so VoiceOver keeps its position while Suno's page changes.
  const shownComments = new Map();
  function refreshComments(dialog) {
    const view = $('comments-view');
    const wasOpen = !view.hidden;
    if (!location.pathname.startsWith('/song/')) wantsComments = false;
    const open = settled && wantsComments && !!commentBox() && !dialog;
    if (wasOpen && dialog) say(`Suno opened a pop-up: ${text(dialog).slice(0, 100)}`);
    view.hidden = !open;
    if (!open) return false;

    const count = commentCount();
    setText($('comments-title'), `${count ? `${count} comments` : 'Comments'} on ${text(document.body.querySelector('h1')) || 'this song'}`);
    $('comments-play').hidden = !barSong?.play;
    if (barSong?.play) setText($('comments-play'), shown(expectedPlay, barSong, isPlaying(barSong)) ? 'Pause' : 'Play');

    comments = findComments();
    $('comments-none').hidden = comments.length > 0;
    $('comments-more').hidden = !moreCommentsButton(comments);
    const keys = new Set(comments.map((c) => c.key));
    for (const [key, entry] of shownComments) if (!keys.has(key)) { entry.box.remove(); shownComments.delete(key); }
    let after = null;
    for (const comment of comments) {
      let entry = shownComments.get(comment.key);
      if (!entry) {
        const box = document.createElement('div');
        const [title, words, like] = ['h3', 'p', 'button'].map((tag) => box.appendChild(document.createElement(tag)));
        title.tabIndex = -1;
        like.onclick = () => likeComment(comment.key);
        entry = { box, title, words, like };
        shownComments.set(comment.key, entry);
        if (after) after.after(box); else $('comment-list').prepend(box);
      }
      after = entry.box;
      setText(entry.title, comment.heading);
      setText(entry.words, comment.words);
      entry.like.hidden = !comment.like;
      const liked = expectedComment?.id === comment.key ? expectedComment.value : comment.liked;
      setText(entry.like, (liked ? 'Liked' : 'Not liked') + (comment.likes ? `, ${comment.likes} ${comment.likes === '1' ? 'like' : 'likes'}` : ''));
    }
    if (!wasOpen) setTimeout(() => $('comments-title').focus(), 100);
    return true;
  }

  function likeComment(key) {
    refresh();
    const comment = comments.find((c) => c.key === key);
    if (!comment?.like) return;
    const mine = (expectedComment = { id: key, value: !comment.liked });
    comment.like.click();
    refresh();
    setTimeout(() => {
      if (expectedComment !== mine) return;
      expectedComment = null;
      refresh();
      const now = comments.find((c) => c.key === key);
      if (now && now.liked !== mine.value && !openDialog()) say("Suno didn't accept that.");
    }, 4000);
  }

  function loadMoreComments() {
    refresh();
    const before = new Set(comments.map((c) => c.key));
    const button = moreCommentsButton(comments);
    if (!button) return;
    button.click();
    const started = Date.now();
    const check = setInterval(() => {
      refresh();
      const fresh = comments.filter((c) => !before.has(c.key));
      if (!fresh.length && Date.now() - started < 8000) return;
      clearInterval(check);
      if (!fresh.length) return say('No more comments loaded.');
      say(`${fresh.length} more comments.`);
      shownComments.get(fresh[0].key)?.title.focus();
    }, 400);
  }

  let posting = false;
  function postComment() {
    const words = $('comment-text').value.trim();
    if (!words) return say('Write something first.');
    if (posting) return say('Still posting.');
    const box = commentBox();
    if (!box) return say("Suno's comment box isn't available.");
    posting = true;
    const known = new Set(box.closest('section')?.querySelectorAll('button'));
    // Suno only notices text that arrives the way typing does.
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, words);
    box.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => {
      const buttons = [...(box.closest('section')?.querySelectorAll('header button') || [])];
      const send = buttons.find((b) => /^(post|send|submit|comment)( comment)?$/i.test(label(b) || text(b)) || (b.type === 'submit' && !known.has(b)));
      if (send) send.click();
      else for (const type of ['keydown', 'keyup']) box.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
      const started = Date.now();
      const check = setInterval(() => {
        const sent = !commentBox()?.value.trim();
        if (!sent && Date.now() - started < 6000) return;
        clearInterval(check);
        posting = false;
        if (sent) $('comment-text').value = '';
        refresh();
        say(sent ? 'Comment posted.' : "Suno didn't post it. Your words are still here.");
      }, 300);
    }, 600);
  }

  // ---- Suno's pop-up menus, as plain buttons ----

  const visible = (el) => el.isConnected && el.getClientRects().length > 0;
  const layers = () => [...document.body.querySelectorAll('[role=menu],[role=dialog],[role=alertdialog],[role=listbox]')].filter((e) => visible(e) && text(e));
  const nameOf = (el) => label(el) || text(el);
  const isOff = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled');

  function menuItems(layer) {
    const all = [...layer.querySelectorAll('[role^=menuitem],[role=option],button,a[href]')].filter((e) => visible(e) && nameOf(e) && !/^close$/i.test(nameOf(e)));
    return all.filter((e) => !all.some((other) => other !== e && other.contains(e)));
  }

  // Presses one of Suno's buttons, then shows whatever menu or pop-up it opens.
  function pressForMenu(button, title, whenNothing) {
    const before = new Set(layers());
    const added = [];
    const watcher = new MutationObserver((changes) => changes.forEach((c) => c.addedNodes.forEach((n) => { if (n.nodeType === 1) added.push(n); })));
    watcher.observe(document.body, { childList: true });
    const address = location.href;
    button.click();
    const started = Date.now();
    const check = setInterval(() => {
      // Prefer something Suno calls a menu; otherwise a new layer added over the page.
      const layer = layers().filter((l) => !before.has(l)).at(-1) || added.find((n) => visible(n) && menuItems(n).length);
      const moved = location.href !== address;
      if (!layer && !moved && Date.now() - started < 3000) return;
      clearInterval(check);
      watcher.disconnect();
      if (layer && !moved) {
        const isNew = menu?.layer !== layer;
        menu = { layer, title };
        refresh();
        if (isNew) setTimeout(() => $('menu-title').focus(), 100);
        return;
      }
      menu = null;
      refresh();
      say(moved ? `${title}. Suno opened a new page.` : whenNothing);
    }, 200);
  }

  let menuKey = '';
  function refreshMenu() {
    if (menu && !visible(menu.layer)) menu = null;
    $('menu-view').hidden = !menu;
    if (!menu) { menuKey = ''; return false; }
    main.hidden = true;
    const items = menuItems(menu.layer);
    setText($('menu-title'), `${menu.title}, ${items.length} ${items.length === 1 ? 'choice' : 'choices'}`);
    const isPopup = /dialog/.test(menu.layer.getAttribute('role') || '');
    $('menu-words').hidden = !isPopup;
    if (isPopup) setText($('menu-words'), text(menu.layer.querySelector('h1,h2,h3')));
    const key = items.map((i) => nameOf(i) + isOff(i)).join('|');
    if (key === menuKey) return true;
    menuKey = key;
    $('menu-list').replaceChildren(...items.map((item, index) => {
      const button = document.createElement('button');
      const name = nameOf(item);
      button.textContent = name + (isOff(item) ? ', unavailable' : '');
      button.onclick = () => {
        const now = menu && menuItems(menu.layer)[index];
        if (!now || nameOf(now) !== name) return say('The menu changed. Try again.');
        if (isOff(now)) return say(`${name} is unavailable.`);
        pressForMenu(now, name, `Chose ${name}.`);
      };
      return button;
    }));
    return true;
  }

  function closeMenu() {
    const layer = menu?.layer;
    if (!layer) return;
    const close = [...layer.querySelectorAll('button')].find((b) => /^close$/i.test(nameOf(b)));
    if (close) close.click();
    else layer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    setTimeout(() => {
      const stuck = visible(layer);
      menu = null;
      refresh();
      say(stuck ? "Suno's menu may still be open." : 'Cancelled.');
    }, 700);
  }

  function openMenu(song, which) {
    const name = which === 'remix' ? 'Remix' : 'More options';
    if (song?.[which]) pressForMenu(song[which], `${name} for ${song.title}`, `Suno didn't open ${name}.`);
  }

  // ---- Create ----

  const createButton = () => document.body.querySelector('button[aria-label="Create song"]');
  const createForm = () => createButton()?.closest('[role=dialog]') || document.body;
  const inForm = (selector) => createForm().querySelector(selector);
  const formButton = (pattern) => [...createForm().querySelectorAll('button')].find((b) => pattern.test(nameOf(b)));
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));

  // Suno's lyrics box is a rich text editor, so its lines are separate elements.
  function editorText(node) {
    if (node.nodeType === 3) return node.textContent.replace(/\u200b|\ufeff/g, '');
    if (node.nodeName === 'BR') return '\n';
    const inner = [...node.childNodes].map(editorText);
    const blocks = [...(node.children || [])].some((c) => /^(P|DIV)$/.test(c.nodeName));
    return blocks ? inner.map((line) => line.replace(/\n$/, '')).join('\n') : inner.join('');
  }
  const sameWords = (a, b) => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

  const FIELDS = {
    title: { name: 'title', find: () => inForm('input[placeholder^="Song Title"]') },
    lyrics: { name: 'lyrics', find: () => inForm('[aria-label="Lyrics editor"]') },
    styles: { name: 'styles', find: () => inForm('textarea[aria-label="Styles"]') },
    exclude: { name: 'excluded styles', find: () => inForm('input[placeholder="Exclude styles"]') },
  };
  const readField = (el) => ('value' in el ? el.value : editorText(el));

  function typeInto(el, value) {
    const kind = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function writeEditor(el, words) {
    const returnTo = root.activeElement;
    const matches = async () => { await pause(150); return sameWords(editorText(el), words); };
    const selectAll = async () => {
      el.focus({ preventScroll: true });
      getSelection().selectAllChildren(el);
      await pause(80);
    };
    revealing = true;
    refresh();
    try {
      await selectAll();
      if (!words) document.execCommand('delete');
      else {
        const data = new DataTransfer();
        data.setData('text/plain', words);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      }
      if (!(await matches())) {
        await selectAll();
        document.execCommand(words ? 'insertText' : 'delete', false, words);
        await matches();
      }
    } finally {
      el.blur();
      revealing = false;
      refresh();
      returnTo?.focus({ preventScroll: true });
    }
  }

  const edited = new Set();
  const DRAFT = 'simple-player-draft';
  const drafts = (() => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch { return {}; } })();
  function keepDraft(id, value) {
    drafts[id] = value;
    try { sessionStorage.setItem(DRAFT, JSON.stringify(drafts)); } catch { /* the words are still on screen */ }
  }

  // One at a time, so leaving a box and pressing Create straight away cannot collide.
  let sending = Promise.resolve();
  const sendField = (id) => (sending = sending.then(async () => {
    if (!edited.has(id)) return true;
    const el = FIELDS[id].find();
    const words = $(`create-${id}`).value;
    if (!el) return !words.trim();
    if (!sameWords(readField(el), words)) {
      if ('value' in el) { typeInto(el, words); await pause(150); } else await writeEditor(el, words);
    }
    const now = FIELDS[id].find();
    const ok = !!now && sameWords(readField(now), words);
    if (ok && $(`create-${id}`).value === words) edited.delete(id);
    return ok;
  }).catch(() => false));

  const VARIETY = ['Off', 'Normal', 'High', 'Extra', 'Max'];
  const SLIDERS = { weirdness: 'Weirdness', influence: 'Style Influence', variety: 'Variety' };
  const sunoSlider = (id) => inForm(`input[type=range][aria-label="${SLIDERS[id]}"]`);
  const sliderText = (id, value) => (id === 'variety' ? VARIETY[value] || value : `${value}%`);
  const sliderMoved = {};
  function moveSlider(id) {
    const ours = $(`create-${id}`);
    const value = ours.value;
    ours.setAttribute('aria-valuetext', sliderText(id, value));
    const mine = (sliderMoved[id] = {});
    const target = sunoSlider(id);
    if (target) typeInto(target, value);
    setTimeout(() => {
      if (sliderMoved[id] !== mine) return;
      delete sliderMoved[id];
      const now = sunoSlider(id)?.value;
      refresh();
      if (now !== value) say(`Suno didn't accept that. ${SLIDERS[id]} is ${now === undefined ? 'unavailable' : sliderText(id, now)}.`);
    }, 900);
  }

  let expectedVoice = null;
  function refreshCreate(inMenu) {
    const view = $('create-view');
    const wasOpen = !view.hidden;
    const open = settled && !inMenu && !wantsSuno && location.pathname === '/create' && !!createButton();
    view.hidden = !open;
    if (!open) return false;
    if (!wasOpen) {
      // This screen is for songs with full controls, so choose those two tabs.
      for (const name of ['Songs', 'Advanced']) {
        const tab = [...createForm().querySelectorAll('[role=tab]')].find((t) => text(t) === name);
        if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();
      }
    }
    for (const id in FIELDS) {
      const ours = $(`create-${id}`);
      const theirs = FIELDS[id].find();
      if (!theirs || edited.has(id) || root.activeElement === ours) continue;
      const value = readField(theirs);
      // If the phone reloaded the page and Suno lost the words, bring them back.
      if (!value.trim() && drafts[id]?.trim()) { ours.value = drafts[id]; edited.add(id); } else if (!sameWords(ours.value, value)) ours.value = value;
    }
    for (const id in SLIDERS) {
      const theirs = sunoSlider(id);
      const ours = $(`create-${id}`);
      ours.hidden = root.querySelector(`label[for=create-${id}]`).hidden = !theirs;
      if (!theirs || sliderMoved[id]) continue;
      if (ours.value !== theirs.value) ours.value = theirs.value;
      const spoken = sliderText(id, theirs.value);
      if (ours.getAttribute('aria-valuetext') !== spoken) ours.setAttribute('aria-valuetext', spoken);
    }
    const model = formButton(/ Model$/);
    $('create-model').hidden = !model;
    if (model) setText($('create-model'), `Model: ${text(model)}`);
    for (const name of ['Male', 'Female']) {
      const button = formButton(new RegExp(`^${name}$`));
      const ours = $(`create-${name.toLowerCase()}`);
      ours.hidden = !button;
      const isOn = expectedVoice ? expectedVoice === name : button?.getAttribute('aria-pressed') === 'true';
      setText(ours, `${name} vocals, ${isOn ? 'on' : 'off'}`);
    }
    const attached = [...createForm().querySelectorAll('button')].filter((b) => /^(Remove|Detach) /i.test(label(b)) && visible(b));
    const names = attached.map(label).join('|');
    const box = $('create-attached');
    if ((box.dataset.names || '') !== names) {
      box.dataset.names = names;
      box.replaceChildren(...attached.map((b) => {
        const ours = document.createElement('button');
        const name = label(b);
        ours.textContent = name;
        ours.onclick = () => { [...createForm().querySelectorAll('button')].find((x) => label(x) === name)?.click(); setTimeout(refresh, 400); };
        return ours;
      }));
    }
    refreshMade();
    if (!wasOpen) setTimeout(() => $('create-heading').focus(), 100);
    return true;
  }

  function chooseVoice(name) {
    refresh();
    const button = formButton(new RegExp(`^${name}$`));
    if (!button) return;
    expectedVoice = button.getAttribute('aria-pressed') === 'true' ? 'None' : name;
    button.click();
    refresh();
    setTimeout(() => { expectedVoice = null; refresh(); }, 1500);
  }

  // Songs that appear after pressing Create, announced when they arrive and when ready.
  let making = null;
  function refreshMade() {
    if (!making) return;
    const fresh = songs.filter((song) => !making.before.has(song.id));
    // Finished songs have their length in the Play button's name.
    const ready = fresh.filter((song) => /\d+:\d\d/.test(label(song.play)));
    if (fresh.length && !making.started) { making.started = true; say('Suno is making your song.'); }
    const news = ready.filter((song) => !making.ready.has(song.id));
    if (news.length) {
      news.forEach((song) => making.ready.add(song.id));
      say(`Ready: ${news.map((song) => song.title).join(', and ')}.`);
    }
    const key = ready.map((song) => song.id + isPlaying(song)).join();
    if ((making.key || '') === key) return;
    making.key = key;
    $('create-made').replaceChildren(...ready.map((song, i) => {
      const button = document.createElement('button');
      button.textContent = `${isPlaying(song) ? 'Pause' : 'Play'} new song ${i + 1}, ${song.title}`;
      button.onclick = () => { refresh(); songs.find((x) => x.id === song.id)?.play.click(); setTimeout(refresh, 500); };
      return button;
    }));
  }

  const humanCheck = () => [...document.querySelectorAll('iframe[src*="captcha"],iframe[title*="challenge" i]')].some((f) => {
    const r = f.getBoundingClientRect();
    return r.width > 200 && r.height > 200 && r.bottom > 0 && r.top < innerHeight;
  });

  let creating = false;
  async function createSong() {
    if (creating) return say('Already sent. Nothing extra was created.');
    creating = true;
    let pressed = false;
    try {
      for (const id in FIELDS) {
        if (!(await sendField(id))) return say(`Suno didn't take your ${FIELDS[id].name}. Nothing was created.`);
      }
      await pause(300);
      const button = createButton();
      if (!button) return say("Suno's create form has closed. Nothing was created.");
      if (isOff(button)) return say("Suno's Create button is unavailable. Nothing was created. It may need lyrics or styles first.");
      making = { before: new Set(songs.map((song) => song.id)), ready: new Set(), started: false };
      const before = new Set(layers());
      button.click();
      pressed = true;
      say('Sent to Suno.');
      for (let i = 0; i < 40; i++) {
        await pause(500);
        refresh();
        if (making.started) return;
        const popup = layers().find((l) => !before.has(l));
        if (humanCheck() || popup) {
          wantsSuno = true;
          refresh();
          return say(popup ? `Suno opened a pop-up: ${text(popup).slice(0, 100)}` : "Suno wants to check you're human. It is on Suno's own page, below.");
        }
      }
      say('No new song has shown up yet. Check your library before pressing Create again.');
    } finally {
      if (pressed) await pause(3000);
      creating = false;
    }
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
    const sample = sampleFor(song);
    if (sample?.button) sample.button.click();
    else song.play.click();
    refresh();
    if (!sample && song.play.hasAttribute('aria-pressed')) return waitForSample(song, mine);
    setTimeout(() => {
      if (expectedPlay !== mine) return;
      expectedPlay = null;
      refresh();
      if (starting && latest(song) && !isPlaying(latest(song))) say("Suno hasn't started this song.");
    }, 6000);
  }

  function waitForSample(song, mine) {
    const started = Date.now();
    const check = setInterval(() => {
      if (expectedPlay !== mine) return clearInterval(check);
      const sample = sampleFor(song);
      const loaded = sample?.button && sample.audio.readyState > 0;
      if (sample && !sample.audio.paused) { clearInterval(check); expectedPlay = null; return refresh(); }
      // Give it a moment to start by itself before asking for another press.
      mine.loadedAt ||= loaded ? Date.now() : 0;
      if (Date.now() - started < 10000 && !(mine.loadedAt && Date.now() - mine.loadedAt > 1000)) return;
      clearInterval(check);
      expectedPlay = null;
      refresh();
      if (current?.id === song.id) say(loaded ? 'The sample is ready. Press Play again to hear it.' : "Suno hasn't started this song.");
    }, 250);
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
    const lines = [...document.body.querySelectorAll('h1,h2,h3,button,a[href],[role=button],[role=dialog],[role=menu],[role^=menuitem],[role=slider],[role=switch],[role=tab],[role=combobox],[contenteditable=true],textarea,input,audio')].slice(0, 400).map((e) =>
      [e.tagName.toLowerCase(), `label="${label(e)}"`, e.labels?.length ? `for="${text(e.labels[0]).slice(0, 40)}"` : '', `text="${e.matches('textarea,[contenteditable=true],[role=textbox]') ? '' : text(e).slice(0, 60)}"`,
        (e.getAttribute('href') || '').split('?')[0], ...['role', 'type', 'placeholder', 'aria-pressed', 'aria-checked', 'aria-selected', 'aria-expanded', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext', 'min', 'max', 'step', 'data-testid']
          .map((k) => (e.hasAttribute(k) ? `${k}=${e.getAttribute(k).slice(0, 50)}` : '')),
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
  for (const id in FIELDS) {
    const box = $(`create-${id}`);
    box.oninput = () => { edited.add(id); keepDraft(id, box.value); };
    // Handing over lyrics borrows the keyboard, so that waits until Create is pressed.
    if (id !== 'lyrics') box.onchange = async () => { if (!(await sendField(id))) say(`Suno hasn't taken your ${FIELDS[id].name} yet.`); };
  }
  for (const id in SLIDERS) $(`create-${id}`).oninput = () => moveSlider(id);
  $('create-male').onclick = () => chooseVoice('Male');
  $('create-female').onclick = () => chooseVoice('Female');
  for (const [id, pattern, title] of [['model', / Model$/, 'Model'], ['audio', /^Add audio/, 'Add audio'], ['voice', /^Add Voice/, 'Add voice'], ['inspo', /^Inspo/, 'Add inspiration']]) {
    $(`create-${id}`).onclick = () => {
      const button = formButton(pattern);
      if (button) pressForMenu(button, title, `Suno didn't open ${title}.`);
      else say(`${title} is unavailable.`);
    };
  }
  // Pressing Go on the phone's keyboard presses this button too.
  $('genre-form').onsubmit = (e) => e.preventDefault();
  $('genre-go').onclick = () => {
    const words = $('genre').value.trim();
    if (!words) return say('Type a genre first.');
    say(`Opening ${words}.`);
    location.assign(stylePath(words));
  };
  $('create-go').onclick = createSong;
  $('create-show').onclick = () => { wantsSuno = true; refresh(); };

  // Suno's list of genres leads to pages of short samples; go to the full songs instead.
  document.addEventListener('click', (e) => {
    const link = location.pathname === '/music-library/genres' && e.target.closest?.('a[href^="/music-library/genres/"]');
    if (!link) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    location.assign(stylePath(genreName(text(link))));
  }, true);
  // The framed player's changes are not visible to the observer below, so look regularly.
  setInterval(() => { if (document.body.querySelector('iframe[src^="/embed/"]')) refresh(); }, 1000);

  // Suno's pop-up sheets close or shift when anything outside them is touched, so touches
  // and keys used on the player never reach Suno. Buttons are pressed from here instead.
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'focusin', 'focusout', 'keydown', 'keyup', 'keypress']) {
    window.addEventListener(type, (e) => { if (e.target === host) e.stopImmediatePropagation(); }, true);
  }
  window.addEventListener('click', (e) => {
    if (e.target !== host) return;
    e.stopImmediatePropagation();
    e.composedPath().find((n) => n.nodeName === 'BUTTON')?.onclick?.(e);
  }, true);

  for (const which of ['remix', 'more']) {
    $(which).onclick = () => { refresh(); openMenu(current, which); };
    $(`bar-${which}`).onclick = () => { refresh(); openMenu(barSong, which); };
  }
  $('menu-close').onclick = closeMenu;
  $('menu-show').onclick = () => { menu = null; showPopup = true; if (!location.pathname.startsWith('/song/')) wantsSuno = true; wantsComments = false; refresh(); };
  $('bar-comments').onclick = () => {
    wantsComments = true;
    refresh();
    if ($('comments-view').hidden) say('Suno has a pop-up open. Close it first.');
  };
  $('comments-back').onclick = () => { wantsComments = false; refresh(); setTimeout(() => $('bar-comments').focus(), 100); };
  $('comments-play').onclick = $('bar-play').onclick;
  $('comments-more').onclick = loadMoreComments;
  $('comment-post').onclick = postComment;
  $('bar-next').onclick = () => skip('next');
  $('bar-previous').onclick = () => skip('previous');
  $('show-suno').onclick = () => { wantsSuno = true; refresh(); };
  $('return').onclick = () => {
    if (location.pathname === '/create' && !createButton()) document.body.querySelector('a[aria-label="Create"]')?.click();
    wantsSuno = false; showPopup = false; refresh(); };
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
  $('report').onclick = $('bar-report').onclick = $('menu-report').onclick = $('create-report').onclick = () => navigator.clipboard.writeText(pageReport()).then(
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
    subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'aria-pressed', 'href', 'role', 'data-inactive', 'aria-valuenow', 'aria-valuetext', 'aria-selected'],
  });
  setTimeout(() => { settled = true; refresh(); }, 2500);
  refresh();
})();
