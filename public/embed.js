/**
 * The now-playing-embed card, added with a single tag. /embed and the demo page draw their cards with this file too.
 *
 *   <script src="https://your-api.example.com/embed.js"
 *           data-target="#now-playing"
 *           data-theme="dark"></script>
 *
 * data-theme: auto (default; follows the dark or light setting of the viewer's OS) | dark | light
 * data-max-width: maximum width of the card, which shrinks to fit its content. A number from 240 to 1920 (px), or full (fill the parent). Default 460
 * data-transparent="true": make the background transparent
 * data-refresh: seconds between requests. 10 to 3600, default 30
 *
 * The card lives in a Shadow DOM, so the CSS of the host page does not
 * affect it (and its CSS does not leak out).
 */
(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) return;

  // Resolve as a URL instead of replacing strings (so that a query, a fragment, or a subpath in src cannot confuse it)
  var base = new URL('.', script.src).href.replace(/\/$/, '');

  // Clamp data-refresh to 10-3600 seconds if it is all digits (10abc, 1e3, and so on fall back to 30).
  // setInterval treats anything above about 24.8 days as 0
  var refreshAttribute = script.getAttribute('data-refresh');
  var refreshSeconds = refreshAttribute && /^\d+$/.test(refreshAttribute) ? Math.min(Math.max(Number(refreshAttribute), 10), 3600) : 30;

  var maxWidthAttribute = script.getAttribute('data-max-width');
  var maxWidth = maxWidthAttribute === 'full'
    ? '100%'
    : (maxWidthAttribute && /^\d+$/.test(maxWidthAttribute) ? Math.min(Math.max(Number(maxWidthAttribute), 240), 1920) : 460) + 'px';

  var themeAttribute = script.getAttribute('data-theme');
  var options = {
    target: script.getAttribute('data-target'),
    theme: themeAttribute === 'light' || themeAttribute === 'dark' ? themeAttribute : 'auto',
    transparent: script.getAttribute('data-transparent') === 'true',
    refresh: refreshSeconds,
    maxWidth: maxWidth
  };

  // src/render/theme.ts explains why the accent is blue. Do not change it back to green
  var THEMES = {
    dark: {
      bg: '#0e1013', fg: '#f2f4f7', sub: '#c7cdd6', muted: '#8b95a1',
      accent: '#7cc4ff', border: '#232931', placeholder: '#1e242b'
    },
    light: {
      bg: '#ffffff', fg: '#11151a', sub: '#39424d', muted: '#6b7681',
      accent: '#0969da', border: '#e4e8ed', placeholder: '#eceff3'
    }
  };

  // Pass colors as CSS variables. auto starts from dark and switches only when the viewer has chosen light
  function themeVariables(theme) {
    return '--np-bg: ' + (options.transparent ? 'transparent' : theme.bg) + '; --np-fg: ' + theme.fg +
      '; --np-sub: ' + theme.sub + '; --np-muted: ' + theme.muted + '; --np-accent: ' + theme.accent +
      '; --np-border: ' + theme.border + '; --np-placeholder: ' + theme.placeholder + ';';
  }

  // Fixed text. Same as src/render/strings.ts (a spec checks that they match)
  var S = {
    nowPlaying: 'NOW PLAYING',
    lastPlayed: 'LAST PLAYED',
    nothingPlaying: 'NOTHING PLAYING',
    unavailableLabel: 'UNAVAILABLE',
    idle: 'Nothing is playing right now',
    unavailable: 'Could not load the track',
    speechPlaying: 'Now playing',
    speechLastPlayed: 'Last played',
    openInSpotify: ' (opens in Spotify)',
    noArt: 'no art'
  };

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // After this many failures in a row, stop showing the previous track and say that it could not be loaded
  var STALE_AFTER_FAILURES = 3;

  // Same as FONT_STACK in src/render/theme.ts (a spec checks that they match)
  var FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', 'Segoe UI', 'Yu Gothic UI', sans-serif";

  var host = document.createElement('div');
  host.className = 'now-playing-embed';

  /** Place the host inside the data-target element, or right after the script if there is none. Returns false if neither works. */
  function mountHost() {
    var mount = null;
    if (options.target) {
      // querySelector throws a SyntaxError for an invalid selector (such as "#" or an ID that starts with a digit).
      // Treat it like a selector that matches nothing, and draw right after the script.
      try {
        mount = document.querySelector(options.target);
        // eslint-disable-next-line no-unused-vars -- ES5 cannot omit the catch binding
      } catch (err) {
        if (window.console) console.warn('[now-playing-embed] data-target is not a valid CSS selector: ' + options.target);
      }
      if (!mount && window.console) {
        console.warn('[now-playing-embed] No element matches data-target, so the card is drawn next to the script: ' + options.target);
      }
    }
    if (mount) {
      mount.appendChild(host);
      return true;
    }
    // Nothing can be drawn inside <head>, so append to the end of the body
    if (script.parentNode && script.parentNode !== document.head) {
      script.parentNode.insertBefore(host, script.nextSibling);
      return true;
    }
    if (document.body) {
      document.body.appendChild(host);
      return true;
    }
    return false;
  }

  // When loaded from <head> or before the data-target element, wait until the body has been parsed
  function start() {
    if (!mountHost()) return;
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;

    var style = document.createElement('style');
    style.textContent = [
      ':host, * { box-sizing: border-box; }',
      '.root { ' + themeVariables(THEMES[options.theme === 'light' ? 'light' : 'dark']) + ' }',
      options.theme === 'auto' ? '@media (prefers-color-scheme: light) { .root { ' + themeVariables(THEMES.light) + ' } }' : '',
      '.card {',
      '  display: flex; gap: 16px; align-items: flex-start; max-width: ' + options.maxWidth + ';',
      // Fit the content (so that a short title leaves no empty space on the right)
      '  width: ' + (maxWidthAttribute === 'full' ? '100%' : 'fit-content') + ';',
      '  padding: 14px; border: 1px solid var(--np-border); border-radius: 12px;',
      '  background: var(--np-bg);',
      '  color: var(--np-fg); text-decoration: none;',
      '  font-family: ' + FONT_STACK + ';',
      '  transition: border-color .18s ease;',
      '}',
      'a.card:hover { border-color: var(--np-accent); }',
      'a.card:focus-visible { outline: 2px solid var(--np-accent); outline-offset: 2px; }',
      '.art, .art-ph { width: 112px; height: 112px; flex: none; border-radius: 8px; object-fit: contain; background: var(--np-placeholder); }',
      // A color with 4.5:1 contrast on the placeholder (muted only reaches 4.0:1 in the light theme)
      '.art-ph { display: grid; place-items: center; font-size: 12px; color: var(--np-sub); }',
      '.body { min-width: 0; padding-top: 2px; }',
      '.label { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; letter-spacing: .08em; color: var(--np-muted); margin-bottom: 6px; }',
      '.label.live { color: var(--np-accent); }',
      // Playing indicator. Moves like the SVG card (EQ_BARS in src/render/card.ts; a spec checks that they match).
      // The height is fixed and transform does the scaling (animating height would trigger layout on every frame)
      '.eq { display: flex; align-items: flex-end; gap: 2px; height: 13px; }',
      '.eq i { width: 3px; border-radius: 1.5px; background: var(--np-accent); transform-origin: 50% 100%; }',
      '.eq i:nth-child(1) { height: 12px; animation: eq0 0.9s ease-in-out infinite; }',
      '@keyframes eq0 { 0%, 100% { transform: scaleY(0.333); } 50% { transform: scaleY(1.000); } }',
      '.eq i:nth-child(2) { height: 11px; animation: eq1 1.25s ease-in-out infinite; }',
      '@keyframes eq1 { 0%, 100% { transform: scaleY(1.000); } 50% { transform: scaleY(0.364); } }',
      '.eq i:nth-child(3) { height: 13px; animation: eq2 0.75s ease-in-out infinite; }',
      '@keyframes eq2 { 0%, 100% { transform: scaleY(0.462); } 50% { transform: scaleY(1.000); } }',
      '.track { font-size: 17px; line-height: 1.25; font-weight: 700; margin: 0; overflow-wrap: anywhere; }',
      // The whole card is a link, so underline the title on hover and focus to show that it can be clicked
      'a.card:hover .track, a.card:focus-visible .track { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }',
      // Wrap instead of truncating (the full text in a title attribute cannot be read by touch or keyboard)
      '.artist { font-size: 12px; color: var(--np-muted); margin: 3px 0 0; overflow-wrap: anywhere; }',
      '.logo { display: block; width: 80px; margin-top: 12px; }',
      '.idle { font-size: 17px; font-weight: 700; color: var(--np-muted); margin: 0; }',
      '@media (prefers-reduced-motion: reduce) { .eq i:nth-child(n) { animation: none; transform: scaleY(0.667); } }'
    ].join('\n');
    root.appendChild(style);

    var container = document.createElement('div');
    container.className = 'root';
    // The fixed text of the card is in English. Declare it, so that screen readers read it as English even on pages in other languages.
    // The language of the track and artist names is unknown
    container.lang = 'en';
    root.appendChild(container);

    // The prefix in a Spotify artwork URL encodes its size (640, 300, or 64px). The card draws it at 112px, so use the 300px version
    // (the 640px one is visibly slower). Same as SIZE_PREFIX in src/render/image.ts (a spec checks that they match)
    function artAt300(url) {
      return url.replace(/ab67616d0000b273|ab67616d00004851/, 'ab67616d00001e02');
    }

    function el(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      // Always insert strings from the API through textContent (never let them be parsed as HTML)
      if (text != null) node.textContent = text;
      return node;
    }

    // Use URLs from the API only if they are https (keeps javascript: and the like out of href)
    function isHttps(url) {
      return typeof url === 'string' && /^https:\/\//i.test(url);
    }

    /** The Spotify logo, which must accompany track information. White on dark, black on light (auto follows the viewer's setting). */
    function renderLogo() {
      function logoUrl(theme) { return base + '/spotify-logo.svg?theme=' + theme; }
      var picture = el('picture');
      if (options.theme === 'auto') {
        var light = el('source');
        light.media = '(prefers-color-scheme: light)';
        light.srcset = logoUrl('light');
        picture.appendChild(light);
      }
      var img = el('img', 'logo');
      img.src = logoUrl(options.theme === 'light' ? 'light' : 'dark');
      img.alt = 'Spotify';
      picture.appendChild(img);
      return picture;
    }

    /** Formats like "Sep 21 21:04" in the viewer's time zone. The year appears only when it is not the current one. Empty if not a date. */
    function formatTime(iso) {
      var date = new Date(iso || NaN);
      if (isNaN(date.getTime())) return '';
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      var year = date.getFullYear() === new Date().getFullYear() ? '' : ', ' + date.getFullYear();
      return MONTHS[date.getMonth()] + ' ' + date.getDate() + year + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    /** Draws the "could not load" card when data is null. */
    function renderCard(data) {
      var track = data && data.track;
      var playing = !!(data && data.is_playing && track);
      var when = data && !playing ? formatTime(data.played_at) : '';

      var linkable = !!(track && isHttps(track.spotify_url));
      var card = document.createElement(linkable ? 'a' : 'div');
      card.className = 'card';
      if (linkable) {
        card.href = track.spotify_url;
        // Spotify refuses to be displayed inside a frame, so open a new tab from an iframe.
        // A card placed directly on a page opens in the same tab, so that the back button works
        if (window.self !== window.top) card.target = '_blank';
        card.rel = 'noopener noreferrer';
        card.setAttribute(
          'aria-label',
          (playing ? S.speechPlaying : S.speechLastPlayed + (when ? ' (' + when + ')' : '')) + ': ' +
            // Without an artist, do not end with "by"
            (track.artist ? track.name + ' by ' + track.artist : track.name) + S.openInSpotify
        );
      }

      if (track && isHttps(track.album_art_url)) {
        // The artwork is decorative. The aria-label of the link covers it for screen readers.
        var img = el('img', 'art');
        img.src = artAt300(track.album_art_url);
        img.alt = '';
        img.decoding = 'async';
        card.appendChild(img);
      } else if (track) {
        var noArt = el('div', 'art-ph', S.noArt);
        noArt.setAttribute('aria-hidden', 'true');
        card.appendChild(noArt);
      }

      var body = el('div', 'body');

      var label = el('div', 'label' + (playing ? ' live' : ''));
      if (playing) {
        var eq = el('span', 'eq');
        eq.appendChild(el('i'));
        eq.appendChild(el('i'));
        eq.appendChild(el('i'));
        label.appendChild(eq);
      }
      var labelText = S.nothingPlaying;
      if (!data) labelText = S.unavailableLabel;
      else if (playing) labelText = S.nowPlaying;
      else if (track) labelText = S.lastPlayed + (when ? ' · ' : '');
      var labelNode = el('span', null, labelText);
      if (track && when) {
        var time = el('time', null, when);
        time.dateTime = data.played_at;
        labelNode.appendChild(time);
      }
      label.appendChild(labelNode);
      body.appendChild(label);

      if (!track) {
        body.appendChild(el('p', 'idle', data ? S.idle : S.unavailable));
      } else {
        body.appendChild(el('p', 'track', track.name));
        if (track.artist) body.appendChild(el('p', 'artist', track.artist));
        body.appendChild(renderLogo());
      }

      card.appendChild(body);
      return card;
    }

    // How requests are made:
    // none while the tab is hidden, one as soon as it is visible again, each aborted after TIMEOUT_MS,
    // and the interval doubles after every consecutive failure (up to MAX_DELAY_MS).
    var TIMEOUT_MS = 10000;
    var MAX_DELAY_MS = Math.max(options.refresh * 1000, 15 * 60 * 1000);

    // Retry-After (seconds) of a 429 or 503. Wait at least that long before the next request (it wins over the doubled interval if longer)
    function retryAfterMs(res) {
      var value = res.headers.get('Retry-After');
      return value && /^\d+$/.test(value) ? Number(value) * 1000 : 0;
    }

    // No requests before this time, when Retry-After ends (becoming visible again respects it too)
    var notBeforeMs = 0;

    function get(path) {
      var controller = typeof AbortController === 'function' ? new AbortController() : null;
      var abort = setTimeout(function () { if (controller) controller.abort(); }, TIMEOUT_MS);
      return fetch(base + path, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined
      }).then(function (res) {
        if (!res.ok) {
          if (res.status === 429 || res.status === 503) notBeforeMs = Date.now() + retryAfterMs(res);
          throw new Error('request failed: ' + res.status);
        }
        return res.json();
      }).then(
        function (data) { clearTimeout(abort); return data; },
        function (err) { clearTimeout(abort); throw err; }
      );
    }

    function clear(node) {
      while (node.firstChild) node.removeChild(node.firstChild);
    }

    // What was drawn last. If nothing changed, leave the DOM alone (rebuilding it would lose keyboard focus
    // and the reading position of screen readers)
    var lastKey = null;

    function show(data) {
      var key = JSON.stringify(data ? [
        !!data.is_playing,
        formatTime(data.played_at),
        data.track ? [data.track.id, data.track.name, data.track.artist, data.track.album_art_url, data.track.spotify_url] : null
      ] : 'unavailable');
      if (key === lastKey) return;
      lastKey = key;
      clear(container);
      container.appendChild(renderCard(data));
    }

    var failures = 0;
    var timer = null;
    var loading = false;

    function schedule() {
      if (timer !== null) clearTimeout(timer);
      var delay = Math.max(Math.min(options.refresh * 1000 * Math.pow(2, failures), MAX_DELAY_MS), notBeforeMs - Date.now());
      timer = setTimeout(refresh, delay);
    }

    // Do not make requests for a card that was removed (for example by navigation in an SPA). Stop the timer and the listener too
    function isConnected() {
      return host.isConnected !== undefined ? host.isConnected : document.documentElement.contains(host);
    }

    function refresh() {
      // Cancel a pending request timer (keeps a single cycle even when called because the tab became visible)
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (!isConnected()) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        return;
      }
      // No requests while the tab is hidden (do not call the API for a card that nobody sees).
      // The visibilitychange handler below refreshes as soon as it is visible again.
      if (document.hidden || loading) return;
      loading = true;
      get('/api/now-playing')
        .then(function (data) {
          failures = 0;
          show(data);
        }, function () {
          failures = Math.min(failures + 1, 10);
          // If nothing has been drawn yet, say that the track could not be loaded.
          // Otherwise keep the card and leave it to the next update. After repeated failures, though, switch to the
          // "could not load" card, so that a track that ended long ago does not stay "NOW PLAYING" (a success restores it)
          if (lastKey === null || failures >= STALE_AFTER_FAILURES) show(null);
        })
        .then(function () {
          loading = false;
          schedule();
        });
    }

    function onVisibilityChange() {
      if (document.hidden) return;
      // Do not refresh before Retry-After ends. Keep a pending timer, or start a new one if it fired while hidden
      if (Date.now() < notBeforeMs) { if (timer === null) schedule(); }
      else refresh();
    }

    refresh();
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
