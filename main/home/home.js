/* 首頁，含深色、秋日與首頁選單 */
(window.MaydayFeatures ||= {}).home = function (appContext) {

/* ============================================================
   淺色美化主題（秋季暖金玻璃／羊皮紙）專用裝飾與渲染工具
   ============================================================ */
let autumnFontsReady = false;

let autumnFontsLocal = false;

function initAutumnHome() {
  const shell = document.querySelector('.autumn-home-shell');
  if (!shell) return;
  const lyric = shell.querySelector('.save-lyric');

  let fontDeadline = null;
  if (!autumnFontsReady) {
    fontDeadline = setTimeout(function () {
      autumnFontsReady = true;
      autumnFontsLocal = true;
      shell.classList.add('fonts-local');
      shell.classList.remove('fonts-pending');
      if (lyric) appContext.syncLyricLines(lyric);
    }, 500);
    const stage = shell.querySelector('.stage');
    if (stage) stage.getBoundingClientRect();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        clearTimeout(fontDeadline);
        autumnFontsReady = true;
        shell.classList.remove('fonts-pending');
      });
    }
  }

  const lyricTimer = lyric ? setInterval(function () {
    const source = lyric.querySelector('.lyric-source');
    const previous = appContext.displayLanguage ? appContext.displayLanguage.originalText(source.firstChild) : source.textContent;
    const next = appContext.pickRandomLyric(previous);
    if (next) {
      lyric.innerHTML = appContext.renderLyricText(next);
      appContext.syncLyricLines(lyric);
    }
  }, 10000) : null;

  appContext.cleanupAutumnHome = function () {
    clearTimeout(fontDeadline);
    clearInterval(lyricTimer);
    appContext.cleanupAutumnHome = null;
  };
}

function renderAutumnHome(hasActive, activeScript, playerName, apiReady) {
  const isTurnReady = !!appContext.state.unreadTurnRound;
  const apiHintHtml = apiReady
    ? ''
    : '<button class="autumn-api-hint" type="button" data-act="api-hint-open">' +
        '<span>尚未設定 API · 前往設定</span>' +
        '<span class="autumn-api-hint-arrow" aria-hidden="true">→</span>' +
      '</button>';

  function renderMemoryNav(modifier, action, zh, en, extraAttrs, extraClass, badgeHtml) {
    return '<button class="mem-nav-item mem-nav-item--' + modifier + (extraClass ? ' ' + extraClass : '') + '" type="button" data-act="' + appContext.esc(action) + '"' + (extraAttrs || '') + '>' +
      '<span class="mem-nav-dot" aria-hidden="true"></span>' +
      '<span class="mem-nav-text">' +
        '<span class="mem-nav-zh"><span>' + appContext.esc(zh) + '</span>' + (badgeHtml || '') + '</span>' +
        '<span class="mem-nav-en" lang="en">' + appContext.esc(en) + '</span>' +
      '</span>' +
    '</button>';
  }

  let memoInnerHtml = '';
  let navPrimaryHtml = '';
  let navRestartHtml = '';

  if (hasActive) {
    const rawTitle = appContext.state.simulatorTitle || (activeScript && activeScript.title) || '五月天｜戀愛模擬器';
    const titleParts = rawTitle.split('｜');
    const titleName = titleParts[0] || '五月天';
    const titleSub = titleParts.slice(1).join('｜');
    const round = appContext.currentRound();
    const castItems = (appContext.state.activeProtagonistIds || []).map(function (id) {
      const m = appContext.getMember(id);
      if (!m) return '';
      const dotStyle = m.color ? ' style="--member-color:' + appContext.esc(m.color) + '"' : '';
      return '<span class="memo-member"><span class="memo-member-dot"' + dotStyle + ' aria-hidden="true"></span><span class="memo-v">' + appContext.esc(m.shortName) + '</span></span>';
    }).filter(Boolean);
    const castHtml = castItems.length
      ? '<span class="memo-k">對象</span>' + castItems.join('')
      : '<span class="memo-v">無特定對象</span>';
    const location = String(appContext.state.meta.location || '');
    const city = location.replace(/\s/g, '').length > 12
      ? location.match(/^\s*(?:[台臺]北|新北|桃園|[台臺]中|[台臺]南|高雄|基隆|新竹|嘉義|苗栗|彰化|南投|雲林|屏東|宜蘭|花蓮|[台臺]東|澎湖|金門|連江)[縣市]?\s*[·・]\s*(?=\S)/)?.[0]
      : '';
    const locationHtml = location
      ? '<div class="memo-line memo-line--location">' +
          (city ? '<span class="memo-wide-only">' + appContext.esc(city) + '</span><wbr>' : '') +
          '<span>' + appContext.esc(location.slice(city?.length || 0)).replace(/([·・])(\s*)/g, '$1</span>$2<wbr><span>') +
        '</span></div>'
      : '';
    const timeHtml = appContext.state.meta.time
      ? '<div class="memo-line memo-line--time">' + appContext.esc(appContext.state.meta.time)
          .replace(/(星期[一二三四五六日天]\s*)/, '<span class="memo-wide-only">$1</span>') + '</div>'
      : '';

    memoInnerHtml =
      '<div class="memo-status' + (isTurnReady ? ' is-turn-ready' : '') + '">' +
        (isTurnReady
          ? '<span class="memo-ready-dot" aria-hidden="true"></span><span>新回合已就緒 · 第 ' + appContext.esc(round) + ' 回</span>'
          : '目前存檔 · 第 ' + appContext.esc(round) + ' 回') +
      '</div>' +
      '<h1 class="memo-title">' +
        '<span>' + appContext.esc(titleName) + '</span>' +
        '<span class="memo-title-sep" aria-hidden="true"' + (titleSub ? '' : ' hidden') + '></span>' +
        (titleSub ? '<span>' + appContext.esc(titleSub) + '</span>' : '') +
      '</h1>' +
      '<div class="memo-details">' +
        '<div class="memo-line memo-line--people">' +
          '<span class="memo-pair"><span class="memo-k">玩家</span><span class="memo-v">' + appContext.esc(playerName) + '</span></span>' +
          '<span class="memo-sep" aria-hidden="true">·</span>' +
          '<span class="memo-pair">' + castHtml + '</span>' +
        '</div>' +
        locationHtml +
        timeHtml +
      '</div>';

    navPrimaryHtml =
      '<button class="btn-action btn-continue' + (isTurnReady ? ' is-turn-ready' : '') + '" type="button" data-act="view-game">' +
        '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><polygon points="5.5,3.5 16.5,10 5.5,16.5" /></svg>' +
        '<span>繼續主線</span>' +
        (isTurnReady ? '<span class="save-ready-tag">新回合</span>' : '') +
      '</button>';
    navRestartHtml = renderMemoryNav(
      'restart',
      'init-start',
      '重新開局',
      'Restart',
      ' data-script-id="' + appContext.esc(activeScript.id) + '"',
      '',
      ''
    );
  } else {
    const titleParts = (appContext.state.simulatorTitle || '五月天｜戀愛模擬器').split('｜');
    const titleName = titleParts[0] || '五月天';
    const titleSub = titleParts.slice(1).join('｜') || '戀愛模擬器';

    memoInnerHtml =
      '<div class="memo-status">故事尚未開始</div>' +
      '<h1 class="memo-title">' +
        '<span>' + appContext.esc(titleName) + '</span>' +
        '<span class="memo-title-sep" aria-hidden="true"' + (titleSub ? '' : ' hidden') + '></span>' +
        (titleSub ? '<span>' + appContext.esc(titleSub) + '</span>' : '') +
      '</h1>' +
      '<div class="memo-details memo-details--empty">' +
        '<div class="memo-line memo-line--empty">燈海熄滅之後，</div>' +
        '<div class="memo-line memo-line--empty">屬於你們的夜晚才剛開始。</div>' +
      '</div>';

    navPrimaryHtml =
      '<button class="btn-action btn-continue" type="button" data-act="view-scripts">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>' +
        '<span>選擇劇本</span>' +
      '</button>';
  }

  const homeLyric = appContext.pickRandomLyric() || '然後呢，一起走吧';
  const footerHtml =
    '<footer id="layer-footer">' +
      apiHintHtml +
      '<div class="save-footer" aria-hidden="true">' +
        (apiReady ? '<div class="save-lyric">' + appContext.renderLyricText(homeLyric) + '</div>' : '') +
        '<div class="save-eq"><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
      '</div>' +
    '</footer>';

  const shellClasses = 'autumn-home-shell' +
    (autumnFontsReady ? '' : ' fonts-pending') +
    (autumnFontsLocal ? ' fonts-local' : '');

  return '<div class="' + shellClasses + '" id="main">' +
    '<main class="stage" aria-label="五月天戀愛模擬器主畫面">' +
      '<div id="layer-bg">' +
        '<img src="assets/bg/home/autumn-background.png" alt="秋日楓葉暖陽背景" />' +
        '<div aria-hidden="true">' +
          '<span class="sunlight-orb" style="--light-x: 1%; --light-y: 9%; --light-size: 19cqw; --light-duration: 18s; --light-delay: -5s; --light-drift: 21px; --light-peak: .23"></span>' +
          '<span class="sunlight-orb" style="--light-x: 18%; --light-y: 17%; --light-size: 15cqw; --light-color: var(--gold-amber); --light-duration: 16s; --light-delay: -9s; --light-drift: -16px; --light-peak: .19"></span>' +
          '<span class="sunlight-orb" style="--light-x: 30%; --light-y: 23%; --light-size: 12cqw; --light-duration: 20s; --light-delay: -12s; --light-drift: 15px; --light-peak: .17"></span>' +
          '<span class="sunlight-mote" style="--light-x: 8%; --light-y: 16%; --light-size: 1px; --light-duration: 13s; --light-delay: -3s; --light-drift: 7px; --light-peak: .72"></span>' +
          '<span class="sunlight-mote" style="--light-x: 14%; --light-y: 26%; --light-size: 2px; --light-duration: 17s; --light-delay: -11s; --light-drift: -6px; --light-peak: .61"></span>' +
          '<span class="sunlight-mote" style="--light-x: 21%; --light-y: 13%; --light-size: 1.5px; --light-color: var(--gold-warm); --light-duration: 14s; --light-delay: -8s; --light-drift: 10px; --light-peak: .79"></span>' +
          '<span class="sunlight-mote" style="--light-x: 27%; --light-y: 28%; --light-size: 1px; --light-duration: 18s; --light-delay: -5s; --light-drift: 4px; --light-peak: .58"></span>' +
          '<span class="sunlight-mote" style="--light-x: 32%; --light-y: 20%; --light-size: 3px; --light-color: var(--gold-warm); --light-duration: 19s; --light-delay: -12s; --light-drift: 12px; --light-peak: .51"></span>' +
          '<span class="sunlight-mote" style="--light-x: 38%; --light-y: 29%; --light-size: 1px; --light-duration: 16s; --light-delay: -2s; --light-drift: -8px; --light-peak: .75"></span>' +
          '<span class="sunlight-mote" style="--light-x: 43%; --light-y: 17%; --light-size: 2px; --light-color: var(--gold-warm); --light-duration: 21s; --light-delay: -15s; --light-drift: 5px; --light-peak: .63"></span>' +
          '<span class="sunlight-mote" style="--light-x: 54%; --light-y: 24%; --light-size: 1.5px; --light-duration: 20s; --light-delay: -9s; --light-drift: -11px; --light-peak: .56"></span>' +
          '<span class="sunlight-mote" style="--light-x: 67%; --light-y: 9%; --light-size: 1px; --light-duration: 23s; --light-delay: -14s; --light-drift: 8px; --light-peak: .53"></span>' +
          '<span class="sunlight-mote" style="--light-x: 91%; --light-y: 19%; --light-size: 2px; --light-color: var(--gold-warm); --light-duration: 18s; --light-delay: -4s; --light-drift: -8px; --light-peak: .52"></span>' +
          '<span class="sunlight-mote" style="--light-x: 12%; --light-y: 42%; --light-size: 1.5px; --light-duration: 22s; --light-delay: -15s; --light-drift: 9px; --light-peak: .48"></span>' +
          '<span class="sunlight-mote" style="--light-x: 37%; --light-y: 39%; --light-size: 1px; --light-duration: 16s; --light-delay: -7s; --light-drift: 6px; --light-peak: .60"></span>' +
          '<span class="sunlight-mote" style="--light-x: 79%; --light-y: 41%; --light-size: 2px; --light-color: var(--gold-warm); --light-duration: 24s; --light-delay: -18s; --light-drift: -10px; --light-peak: .48"></span>' +
          '<span class="sunlight-mote" style="--light-x: 93%; --light-y: 56%; --light-size: 1px; --light-duration: 19s; --light-delay: -6s; --light-drift: -5px; --light-peak: .62"></span>' +
          '<span class="sunlight-mote" style="--light-x: 6%; --light-y: 67%; --light-size: 2px; --light-color: var(--gold-warm); --light-duration: 25s; --light-delay: -20s; --light-drift: 8px; --light-peak: .44"></span>' +
          '<span class="sunlight-mote" style="--light-x: 51%; --light-y: 70%; --light-size: 1px; --light-duration: 20s; --light-delay: -12s; --light-drift: -8px; --light-peak: .47"></span>' +
          '<span class="sunlight-mote" style="--light-x: 85%; --light-y: 83%; --light-size: 1.5px; --light-duration: 18s; --light-delay: -13s; --light-drift: 6px; --light-peak: .52"></span>' +
          '<span class="sunlight-mote" style="--light-x: 20%; --light-y: 89%; --light-size: 1px; --light-color: var(--gold-warm); --light-duration: 21s; --light-delay: -3s; --light-drift: -7px; --light-peak: .56"></span>' +
          '<span class="sunlight-mote" style="--light-x: 64%; --light-y: 96%; --light-size: 2px; --light-color: var(--gold-warm); --light-duration: 23s; --light-delay: -17s; --light-drift: 12px; --light-peak: .43"></span>' +
        '</div>' +
      '</div>' +
      '<div id="layer-atmosphere" aria-hidden="true"></div>' +
      '<div class="drifting-leaves" aria-hidden="true"><span class="drifting-leaf"></span><span class="drifting-leaf"></span><span class="drifting-leaf"></span></div>' +
      '<div class="stage-content">' +
      '<div id="layer-windchime" aria-hidden="true">' +
        '<svg viewBox="0 0 576 1024" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' +
          '<defs><symbol id="chime-raindrop" viewBox="48 748 39 57" overflow="hidden"><image href="assets/bg/home/windchime/raindrop.png" width="941" height="1671" /></symbol></defs>' +
          '<g id="chime-strand-left">' +
            '<line x1="19" y1="0" x2="19" y2="470" stroke="rgba(255, 241, 220, 0.44)" stroke-width="0.9" />' +
            '<circle cx="19" cy="142" r="1.4" fill="#fff2dc" opacity="0.72" />' +
            '<circle cx="19" cy="238" r="1.6" fill="#fff2dc" opacity="0.78" />' +
            '<circle cx="19" cy="336" r="2.0" fill="#fff4e0" opacity="0.86" />' +
            '<circle cx="19" cy="426" r="1.8" fill="#fff2dc" opacity="0.78" />' +
            '<use href="#chime-raindrop" x="12.4" y="469" width="13.2" height="19.3" />' +
          '</g>' +
          '<g id="chime-strand-mid">' +
            '<line x1="32" y1="0" x2="32" y2="266" stroke="rgba(255, 241, 220, 0.40)" stroke-width="0.85" />' +
            '<circle cx="32" cy="146" r="1.3" fill="#fff2dc" opacity="0.68" />' +
            '<circle cx="32" cy="190" r="1.5" fill="#fff2dc" opacity="0.76" />' +
            '<circle cx="32" cy="234" r="1.4" fill="#fff2dc" opacity="0.74" />' +
            '<use href="#chime-raindrop" x="26.2" y="265" width="11.6" height="17" />' +
          '</g>' +
        '</svg>' +
        '<div class="windchime-mobile">' +
          '<img class="windchime-img windchime-img--glow" src="assets/bg/home/windchime/glow.png" alt="" />' +
          '<img class="windchime-img windchime-img--back" src="assets/bg/home/windchime/back.png" alt="" />' +
          '<img class="windchime-img windchime-img--tag" src="assets/bg/home/windchime/tag.png" alt="" />' +
          '<img class="windchime-img windchime-img--front" src="assets/bg/home/windchime/front.png" alt="" />' +
        '</div>' +
      '</div>' +
      '<section id="layer-polaroids" aria-hidden="true">' +
        '<div class="polaroid polaroid--sunset">' +
          '<div class="polaroid-photo"><img class="polaroid-photo-img" src="assets/bg/home/photos/home-polaroid-left.jpg" data-base="assets/bg/home/photos/home-polaroid-left" onerror="var e=[\'png\',\'PNG\',\'jpg\',\'JPG\',\'jpeg\',\'webp\'],i=+(this.dataset.ei||0);if(i<e.length){this.dataset.ei=i+1;this.src=this.dataset.base+\'.\'+e[i];}else{this.onerror=null;}" alt="" /></div>' +
        '</div>' +
        '<div class="polaroid polaroid--group">' +
          '<div class="polaroid-photo"><img class="polaroid-photo-img" src="assets/bg/home/photos/home-polaroid-right.png" data-base="assets/bg/home/photos/home-polaroid-right" onerror="var e=[\'jpg\',\'png\',\'PNG\',\'JPG\',\'jpeg\',\'webp\'],i=+(this.dataset.ei||0);if(i<e.length){this.dataset.ei=i+1;this.src=this.dataset.base+\'.\'+e[i];}else{this.onerror=null;}" alt="" /></div>' +
        '</div>' +
      '</section>' +
      '<header id="layer-header">' +
        '<div class="header-right">' +
          '<div class="brand-title">MAYDAY SIMULATOR</div>' +
          '<div class="brand-version">' + appContext.esc(appContext.APP_VERSION) + '</div>' +
        '</div>' +
      '</header>' +
      '<section id="layer-memo" class="' + (hasActive ? '' : 'is-empty-state') + '" aria-label="' + (hasActive ? '目前存檔資訊' : '故事尚未開始') + '">' +
        '<div class="memo-sheet">' +
          '<img class="memo-paper-img" src="assets/bg/home/memo-paper.png" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'assets/bg/home/memo-paper.PNG\';}else{this.onerror=null;}" alt="" />' +
          '<div class="memo-content">' + memoInnerHtml + '</div>' +
        '</div>' +
      '</section>' +
      '<nav id="layer-menu" aria-label="主選單">' +
        renderMemoryNav('script', 'view-scripts', '劇本', 'Script', '', '', '') +
        renderMemoryNav('character', 'view-characters', '角色', 'Character', '', '', '') +
        renderMemoryNav('settings', 'view-settings', '設定中心', 'Settings', '', '', '') +
        navRestartHtml +
        navPrimaryHtml +
      '</nav>' +
      footerHtml +
      '</div>' +
    '</main>' +
  '</div>';
}

/* ============================================================
   Home (五月天模擬器主頁)
   ============================================================ */

let homeIntroPlayed = false;

function renderHomeFeature(action, label, subtitle) {
  return '<button class="home-feature" type="button" data-act="' + appContext.esc(action) + '">' +
    '<span class="home-feature-text"><span>' + appContext.esc(label) + '</span>' +
      '<span class="home-feature-subtitle" lang="en" aria-hidden="true">' + appContext.esc(subtitle) + '</span></span>' +
    '<span class="home-feature-dot" aria-hidden="true"></span>' +
  '</button>';
}

function renderHome() {
  const shouldIntro = !homeIntroPlayed;
  homeIntroPlayed = true;
 const hasActive = !!(appContext.state.activeScriptId && appContext.state.scripts.some((s) => s.id === appContext.state.activeScriptId));
 const activeScript = hasActive ? appContext.getScript(appContext.state.activeScriptId) : null;
 const playerChar = activeScript && activeScript.cast && activeScript.cast.player ? activeScript.cast.player : null;
 const playerName = (playerChar && playerChar.name) ? playerChar.name : '你';

 const castList = appContext.state.activeProtagonistIds.map((id) => {
   const m = appContext.getMember(id);
   return m
     ? '<strong class="cast-member"><span class="cast-dot" style="background:' + appContext.esc(m.color) + '"></span><span>' + appContext.esc(m.shortName) + '</span></strong>'
     : '';
 }).filter(Boolean);
 const castHTML = castList.length
   ? '<span class="session-info-group"><span>對象</span><span class="cast-list">' + castList.join('') + '</span></span>'
   : '<span class="session-info-group"><strong>無特定對象</strong></span>';

 const metaLine = [appContext.state.meta.location, appContext.state.meta.time].filter(Boolean).map(appContext.esc).join(' · ');

 const apiProfile = appContext.activeProfile();
 const apiReady = !!(apiProfile
   && String(apiProfile.baseUrl || '').trim()
   && String(apiProfile.apiKey || '').trim()
   && String(apiProfile.model || '').trim());

 if (appContext.state.lightTheme) {
   return renderAutumnHome(hasActive, activeScript, playerName, apiReady);
 }
 const apiHintHTML = apiReady
   ? ''
   : '<button class="home-api-hint" data-act="api-hint-open">' +
     '<span class="home-api-hint-main"><span class="home-api-hint-dot" aria-hidden="true"></span><span>尚未設定 API</span></span>' +
      '<span class="home-api-hint-sep" aria-hidden="true"></span>' +
      '<span class="home-api-hint-action">前往設定 <span class="home-api-hint-arrow">→</span></span>' +
      '</button>';

 const stageActionHTML = hasActive
   ? '<section class="session-card">' +
       '<div class="session-kicker' + (appContext.state.unreadTurnRound ? ' is-turn-ready' : '') + '"><span class="dot"></span><span>' +
         (appContext.state.unreadTurnRound ? '新回合已就緒 · 第 ' + appContext.esc(appContext.currentRound()) + ' 回' : '進行中 · 第 ' + appContext.esc(appContext.currentRound()) + ' 回') +
       '</span></div>' +
       '<div class="session-title">' + appContext.esc(appContext.state.simulatorTitle || activeScript.title) + '</div>' +
       '<div class="session-info">' +
         '<span class="session-info-group"><span>玩家</span><strong>' + appContext.esc(playerName) + '</strong></span>' +
         '<span class="session-info-dot" aria-hidden="true">·</span>' +
         castHTML +
       '</div>' +
       (metaLine ? '<div class="session-divider" aria-hidden="true"><span>✦</span></div><div class="session-meta">' + metaLine + '</div>' : '') +
       '<div class="session-actions">' +
         '<button class="home-cta' + (appContext.state.unreadTurnRound ? ' is-turn-ready' : '') + '" data-act="view-game">' +
           appContext.icon('book') + '<span>繼續主線</span>' +
           (appContext.state.unreadTurnRound ? '<span class="turn-ready-badge">新回合</span>' : '') +
         '</button>' +
         '<button class="home-ghost-link" data-act="init-start" data-script-id="' + appContext.esc(activeScript.id) + '">' + appContext.icon('rotate') + '<span>重新開局</span></button>' +
       '</div>' +
     '</section>'
   : '<div class="home-empty-action">' +
       '<button class="home-cta" data-act="view-scripts">' + appContext.icon('layers') + '<span>選擇劇本</span></button>' +
       '<span class="home-empty-note">目前尚未開場</span>' +
     '</div>';

 return '<main class="main home' + (shouldIntro ? ' is-intro' : '') + '" id="main">' +
   '<div class="home-atmos" aria-hidden="true"></div>' +
   '<div class="home-wrap">' +
     '<div class="home-stage">' +
       '<section class="home-hero">' +
         '<div class="home-emblem">' + appContext.icon('crown') + '</div>' +
         '<div class="home-kicker">AFTER THE ENCORE · MAYDAY</div>' +
         '<h1 class="home-title">五月天模擬器</h1>' +
         '<p class="home-quote">「燈海熄滅之後，屬於你們的夜晚才剛開始。」</p>' +
       '</section>' +
       stageActionHTML +
        apiHintHTML +
     '</div>' +

     '<div class="home-bottom">' +
       '<nav class="home-util">' +
         '<button class="util-btn" data-act="view-scripts">' +
           '<span class="util-main">' + appContext.icon('layers') + '<span>劇本</span></span>' +
         '</button>' +
         '<span class="util-sep" aria-hidden="true"></span>' +
         '<button class="util-btn" data-act="view-characters">' +
           '<span class="util-main">' + appContext.icon('users') + '<span>角色</span></span>' +
         '</button>' +
         '<span class="util-sep" aria-hidden="true"></span>' +
         '<button class="util-btn" data-act="view-settings">' +
           '<span class="util-main">' + appContext.icon('gear') + '<span>設定中心</span></span>' +
         '</button>' +
       '</nav>' +
       '<footer class="home-foot">MAYDAY SIMULATOR · ' + appContext.esc(appContext.APP_VERSION) + '</footer>' +
     '</div>' +
   '</div>' +
 '</main>';
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, d) {
  switch (act) {
    case 'view-home':
      appContext.state.view = 'home';
      appContext.state.settingsFromGame = false;
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.state.searchOpen = false;
      appContext.state.exitModalOpen = false;
      appContext.render(true);
      break;

    case 'view-chat':
      window.location.href = 'chat.html?display-language=' + (appContext.displayLanguage?.isSimplified() ? 'zh-Hans' : 'zh-TW');
      break;
    default:
      return false;
  }
  return true;
}

return {
  initAutumnHome,
  renderHome,
  handleAction
};
};
