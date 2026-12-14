/**
 * now-playing-embed のカード。1つのタグで貼れる。/embed とデモ画面も、このファイルでカードを描く。
 *
 *   <script src="https://your-api.example.com/embed.js"
 *           data-target="#now-playing"
 *           data-theme="dark"></script>
 *
 * data-theme: auto（既定。閲覧者の OS のダーク・ライトに合わせる）| dark | light
 * data-max-width: カードの最大幅。幅は中身に合わせて縮む。240〜1920 の数（px）か full（親の幅いっぱいに広げる）。既定は 460
 * data-transparent="true": 背景を透過する
 * data-refresh: 取得の間隔（秒）。10〜3600、既定は 30
 *
 * カードは Shadow DOM の中に作るので、貼り付け先サイトのCSSから
 * 影響を受けない（逆にこちらのCSSも漏れない）。
 */
(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) return;

  // 文字列の置き換えではなく URL として解決する（src にクエリやフラグメントが付いても、サブパスで配っていても取り違えない）
  var base = new URL('.', script.src).href.replace(/\/$/, '');

  // data-refresh は、数字だけの値を 10〜3600 秒に丸める（10abc・1e3 などは既定の 30）。
  // setInterval は約24.8日を超えると 0 扱いになる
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

  // accent が青の理由は src/render/theme.ts に書いた。緑には戻さない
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

  // 色は CSS 変数で渡す。auto はダークを既定にして、閲覧者がライトを選んでいるときだけ差し替える
  function themeVariables(theme) {
    return '--np-bg: ' + (options.transparent ? 'transparent' : theme.bg) + '; --np-fg: ' + theme.fg +
      '; --np-sub: ' + theme.sub + '; --np-muted: ' + theme.muted + '; --np-accent: ' + theme.accent +
      '; --np-border: ' + theme.border + '; --np-placeholder: ' + theme.placeholder + ';';
  }

  // 固定の文言。src/render/strings.ts と同じ（一致は spec で確かめている）
  var S = {
    nowPlaying: 'NOW PLAYING',
    lastPlayed: 'LAST PLAYED',
    nothingPlaying: 'NOTHING PLAYING',
    unavailableLabel: 'UNAVAILABLE',
    idle: '再生していません',
    unavailable: '取得できませんでした',
    speechPlaying: '再生中',
    speechLastPlayed: '最後に再生',
    openInSpotify: '（Spotifyで開く）',
    noArt: 'no art'
  };

  // 取得がこの回数続けて失敗したら、前の曲を出し続けずに「取得できませんでした」にする
  var STALE_AFTER_FAILURES = 3;

  // src/render/theme.ts の FONT_STACK と同じ（一致は spec で確かめている）
  var FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', 'Segoe UI', 'Yu Gothic UI', sans-serif";

  var host = document.createElement('div');
  host.className = 'now-playing-embed';

  /** data-target の要素の中か、無ければスクリプトの直後に置く。どちらにも置けなければ false。 */
  function mountHost() {
    var mount = null;
    if (options.target) {
      // 不正なセレクタ（"#" や数字で始まる ID など）は querySelector が SyntaxError を投げる。
      // 一致する要素が無いときと同じく、スクリプトの直後に描く。
      try {
        mount = document.querySelector(options.target);
        // eslint-disable-next-line no-unused-vars -- ES5 では catch の束縛を省けない
      } catch (err) {
        if (window.console) console.warn('[now-playing-embed] data-target が CSS セレクタとして不正です: ' + options.target);
      }
      if (!mount && window.console) {
        console.warn('[now-playing-embed] data-target の要素が見つからないため、スクリプトの位置に描きます: ' + options.target);
      }
    }
    if (mount) {
      mount.appendChild(host);
      return true;
    }
    // <head> の中には描けないので、本文の末尾に置く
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

  // <head> や data-target の要素より前で読まれたときは、本文を読み終えてから置く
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
      // 幅は中身に合わせる（短い曲名のときに右側を空けない）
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
      // 枠の上で 4.5:1 を満たす色（muted はライトテーマで 4.0:1 しかない）
      '.art-ph { display: grid; place-items: center; font-size: 12px; color: var(--np-sub); }',
      '.body { min-width: 0; padding-top: 2px; }',
      '.label { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; letter-spacing: .08em; color: var(--np-muted); margin-bottom: 6px; }',
      '.label.live { color: var(--np-accent); }',
      // 再生中インジケータ。SVG カード（src/render/card.ts の EQ_BARS）と同じ動き（一致は spec で確かめている）。
      // 高さは固定し、transform で伸び縮みさせる（height を動かすと毎フレームレイアウトが走る）
      '.eq { display: flex; align-items: flex-end; gap: 2px; height: 13px; }',
      '.eq i { width: 3px; border-radius: 1.5px; background: var(--np-accent); transform-origin: 50% 100%; }',
      '.eq i:nth-child(1) { height: 12px; animation: eq0 0.9s ease-in-out infinite; }',
      '@keyframes eq0 { 0%, 100% { transform: scaleY(0.333); } 50% { transform: scaleY(1.000); } }',
      '.eq i:nth-child(2) { height: 11px; animation: eq1 1.25s ease-in-out infinite; }',
      '@keyframes eq1 { 0%, 100% { transform: scaleY(1.000); } 50% { transform: scaleY(0.364); } }',
      '.eq i:nth-child(3) { height: 13px; animation: eq2 0.75s ease-in-out infinite; }',
      '@keyframes eq2 { 0%, 100% { transform: scaleY(0.462); } 50% { transform: scaleY(1.000); } }',
      '.track { font-size: 17px; line-height: 1.25; font-weight: 700; margin: 0; overflow-wrap: anywhere; }',
      // カード全体がリンクなので、選んだときに、押せることが分かるように曲名へ下線を引く
      'a.card:hover .track, a.card:focus-visible .track { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }',
      // 省略せずに折り返す（title 属性の全文は、タッチやキーボードでは読めない）
      '.artist { font-size: 12px; color: var(--np-muted); margin: 3px 0 0; overflow-wrap: anywhere; }',
      '.logo { display: block; width: 80px; margin-top: 12px; }',
      '.idle { font-size: 17px; font-weight: 700; color: var(--np-muted); margin: 0; }',
      '@media (prefers-reduced-motion: reduce) { .eq i:nth-child(n) { animation: none; transform: scaleY(0.667); } }'
    ].join('\n');
    root.appendChild(style);

    var container = document.createElement('div');
    container.className = 'root';
    // カードの文言は日本語。英語のページ（<html lang="en">）に貼られても、日本語として読み上げられるようにする
    container.lang = 'ja';
    root.appendChild(container);

    // Spotify のジャケットの URL は、プレフィックスがサイズ（640・300・64px）を表す。112px で描くので 300px 版にする
    // （640px 版だと表示が目に見えて遅れる）。src/render/image.ts の SIZE_PREFIX と同じ（一致は spec で確かめている）
    function artAt300(url) {
      return url.replace(/ab67616d0000b273|ab67616d00004851/, 'ab67616d00001e02');
    }

    function el(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      // API由来の文字列は必ず textContent で入れる（HTMLとして解釈させない）
      if (text != null) node.textContent = text;
      return node;
    }

    // API 由来の URL は https のものだけ使う（javascript: などを href に入れない）
    function isHttps(url) {
      return typeof url === 'string' && /^https:\/\//i.test(url);
    }

    /** Spotify のロゴ。曲の情報には必ず添える。背景が暗ければ白、明るければ黒（auto は閲覧者の設定に合わせる）。 */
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

    /** 「9/21 21:04」の形。閲覧者の時刻で出し、年は今年と違うときだけ付ける。日時でなければ空。 */
    function formatTime(iso) {
      var date = new Date(iso || NaN);
      if (isNaN(date.getTime())) return '';
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      var year = date.getFullYear() === new Date().getFullYear() ? '' : date.getFullYear() + '/';
      return year + (date.getMonth() + 1) + '/' + date.getDate() + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    /** data が null なら「取得できませんでした」のカードを描く。 */
    function renderCard(data) {
      var track = data && data.track;
      var playing = !!(data && data.is_playing && track);
      var when = data && !playing ? formatTime(data.played_at) : '';

      var linkable = !!(track && isHttps(track.spotify_url));
      var card = document.createElement(linkable ? 'a' : 'div');
      card.className = 'card';
      if (linkable) {
        card.href = track.spotify_url;
        // iframe の中では Spotify のページを開けない（Spotify が枠の中での表示を断る）ので、新しいタブで開く。
        // ページに直接貼ったカードは、戻るボタンで戻れるように同じタブで開く
        if (window.self !== window.top) card.target = '_blank';
        card.rel = 'noopener noreferrer';
        card.setAttribute(
          'aria-label',
          (playing ? S.speechPlaying : S.speechLastPlayed + (when ? '（' + when + '）' : '')) + ': ' +
            // アーティストが空なら「曲名 / 」で終わらせない
            (track.artist ? track.name + ' / ' + track.artist : track.name) + S.openInSpotify
        );
      }

      if (track && isHttps(track.album_art_url)) {
        // ジャケットは装飾。読み上げはリンク全体の aria-label に任せる。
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

    // 取得の方針:
    // 非表示のタブでは取得しない・表示に戻ったらすぐ取り直す・1回の取得は TIMEOUT_MS で
    // 打ち切る・続けて失敗したら間隔を倍々に伸ばす（上限 MAX_DELAY_MS）。
    var TIMEOUT_MS = 10000;
    var MAX_DELAY_MS = Math.max(options.refresh * 1000, 15 * 60 * 1000);

    // 429・503 の Retry-After（秒）。次の取得を少なくともその時間は待つ（倍々の間隔より長ければこちらを使う）
    function retryAfterMs(res) {
      var value = res.headers.get('Retry-After');
      return value && /^\d+$/.test(value) ? Number(value) * 1000 : 0;
    }

    // Retry-After が明けるまで取得しない時刻（表示に戻ったときの取り直しもこれを守る）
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

    // 前回描いた内容。同じなら DOM に触らない（作り直すとキーボードのフォーカスと
    // スクリーンリーダーの読み上げ位置が失われる）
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

    // 取り除かれたカード（SPA の画面遷移など）のためには取得しない。以後のタイマーと listener も止める
    function isConnected() {
      return host.isConnected !== undefined ? host.isConnected : document.documentElement.contains(host);
    }

    function refresh() {
      // 待機中の取得があれば取り消す（表示に戻ったときに呼ばれても、周期を1本に保つ）
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (!isConnected()) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        return;
      }
      // 非表示のタブでは取得しない（誰も見ていないカードのために API を叩かない）。
      // 表示に戻ったら下の visibilitychange ですぐ取り直す。
      if (document.hidden || loading) return;
      loading = true;
      get('/api/now-playing')
        .then(function (data) {
          failures = 0;
          show(data);
        }, function () {
          failures = Math.min(failures + 1, 10);
          // まだ何も描いていなければ「取得できませんでした」を出す。
          // 描いたものがあれば残し、次の更新に任せる。ただし失敗が続いたら、とうに再生を終えた曲を
          // 「NOW PLAYING」のまま出し続けないよう、取得できなかった表示に切り替える（成功すれば元に戻る）
          if (lastKey === null || failures >= STALE_AFTER_FAILURES) show(null);
        })
        .then(function () {
          loading = false;
          schedule();
        });
    }

    function onVisibilityChange() {
      if (document.hidden) return;
      // Retry-After の間は取り直さない。待機中のタイマーがあればそのまま、非表示の間に切れていれば待ち直す
      if (Date.now() < notBeforeMs) { if (timer === null) schedule(); }
      else refresh();
    }

    refresh();
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
