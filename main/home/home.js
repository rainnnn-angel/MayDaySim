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

function renderAutumnPrimaryCta(hasActive, isTurnReady, isChatMode) {
  if (isChatMode) {
    return '<button class="btn-action btn-continue" type="button" data-act="view-chat">' +
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="15" height="11" rx="1.2" /><path d="M3.2 5.4 10 10.7l6.8-5.3" /></svg>' +
      '<span>進入聊天室</span>' +
    '</button>';
  }
  if (hasActive) {
    return '<button class="btn-action btn-continue' + (isTurnReady ? ' is-turn-ready' : '') + '" type="button" data-act="view-game">' +
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><polygon points="5.5,3.5 16.5,10 5.5,16.5" /></svg>' +
      '<span>繼續主線</span>' +
    '</button>';
  }
  return '<button class="btn-action btn-continue" type="button" data-act="view-scripts">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>' +
    '<span>選擇劇本</span>' +
  '</button>';
}

function buildAutumnChatPresenceHtml() {
  if (typeof window.maydayChatPreview !== 'function') {
    return '<div class="memo-chat-fallback">暫時無法顯示成員，仍可進入聊天室</div>';
  }
  try {
    const { time, members } = window.maydayChatPreview();
    const pad = n => String(n).padStart(2, '0');
    const stamp = time.month + ' 月 ' + time.day + ' 日 · 台北 ' + pad(time.hours) + ':' + pad(time.minutes);
    const signature = JSON.stringify([stamp, members.map(({ id, name, avatar }) => [id, name, avatar])]);
    const membersHtml = members.map(function (m) {
      return '<button class="memo-chat-member" type="button" data-act="view-chat" data-id="' + appContext.esc(m.id) + '" aria-label="私訊' + appContext.esc(m.name) + '">' +
        '<span class="memo-chat-avatar-wrap"><img class="memo-chat-avatar" src="' + appContext.esc(m.avatar) + '" alt="" /></span>' +
        '<strong class="memo-chat-name">' + appContext.esc(m.name) + '</strong>' +
      '</button>';
    }).join('');
    return {
      signature,
      html:
        '<div class="memo-chat-stamp"><span class="memo-chat-dot" aria-hidden="true"></span><span>' + appContext.esc(stamp) + '</span></div>' +
        '<div class="memo-chat-members">' + membersHtml + '</div>' +
        '<div class="memo-chat-note">今天的小事，想先說給誰聽？</div>' +
        '<div class="memo-chat-hint">點選頭像即可私訊</div>'
    };
  } catch (error) {
    console.warn('無法讀取成員近況', error);
    return {
      signature: '',
      html: '<div class="memo-chat-fallback">暫時無法顯示成員，仍可進入聊天室</div>'
    };
  }
}

function renderAutumnPaperTab(mode, label, isActive) {
  const src = mode === 'story' ? 'assets/bg/home/tab-story.webp' : 'assets/bg/home/tab-chat.webp';
  return '<button class="memo-tab memo-tab--' + mode + '" type="button" data-act="home-mode" data-mode="' + mode + '" data-toggle="1" aria-pressed="' + String(isActive) + '">' +
    '<img class="memo-tab-img" src="' + src + '" alt="" />' +
    '<span class="memo-tab-label">' + appContext.esc(label) + '</span>' +
  '</button>';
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

    navRestartHtml = renderMemoryNav(
      'restart',
      'init-start',
      '重新開局',
      'Restart',
      ' data-script-id="' + appContext.esc(activeScript.id) + '"' + (showChat ? ' style="display:none"' : ''),
      '',
      ''
    );
  } else {
    memoInnerHtml =
      '<div class="memo-status memo-status--note">寫給你的備忘</div>' +
      '<div class="memo-details memo-details--empty">' +
        '<div class="memo-line memo-line--empty">燈海熄滅之後，</div>' +
        '<div class="memo-line memo-line--empty">屬於你們的夜晚才剛開始。</div>' +
        '<div class="memo-line memo-line--sign">—— 第一頁，留給你</div>' +
      '</div>';
  }

  const navPrimaryHtml = renderAutumnPrimaryCta(hasActive, isTurnReady, showChat);
  const chatPreview = buildAutumnChatPresenceHtml();
  const chatPresenceHtml = typeof chatPreview === 'string' ? chatPreview : chatPreview.html;
  const chatSignatureAttr = (typeof chatPreview === 'object' && chatPreview.signature)
    ? ' data-status="' + appContext.esc(chatPreview.signature) + '"'
    : '';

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
    (hasActive ? '' : ' is-empty-home') +
    (autumnFontsReady ? '' : ' fonts-pending') +
    (autumnFontsLocal ? ' fonts-local' : '');

  return '<div class="' + shellClasses + '" id="main">' +
    '<main class="stage" aria-label="五月天戀愛模擬器主畫面">' +
      '<div id="layer-bg">' +
        '<img src="assets/bg/home/autumn-background.webp" alt="秋日楓葉暖陽背景" />' +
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
          '<div class="polaroid-photo"><img class="polaroid-photo-img" src="assets/bg/home/photos/home-polaroid-right.webp" data-base="assets/bg/home/photos/home-polaroid-right" onerror="var e=[\'jpg\',\'png\',\'PNG\',\'JPG\',\'jpeg\',\'webp\'],i=+(this.dataset.ei||0);if(i<e.length){this.dataset.ei=i+1;this.src=this.dataset.base+\'.\'+e[i];}else{this.onerror=null;}" alt="" /></div>' +
        '</div>' +
      '</section>' +
      '<header id="layer-header">' +
        '<div class="header-right">' +
          '<div class="brand-title">MAYDAY SIMULATOR</div>' +
          '<div class="brand-version" data-act="tap-version">' + appContext.esc(appContext.APP_VERSION) + '</div>' +
        '</div>' +
      '</header>' +
      '<section id="layer-memo" class="' + (hasActive ? '' : 'is-empty-state') + (showChat ? ' is-chat' : '') + '" aria-label="主線與聊天室便條紙">' +
        '<div class="memo-stack">' +
          '<div class="memo-sheet memo-sheet--story ' + (showChat ? 'is-back' : 'is-front') + '">' +
            renderAutumnPaperTab('story', '主線', !showChat) +
            '<img class="memo-paper-img" src="assets/bg/home/memo1.webp" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'assets/bg/home/memo1.png\';}else{this.onerror=null;}" alt="" />' +
            '<button class="memo-sheet-hit" type="button" data-act="home-mode" data-mode="story" aria-label="切換至主線紙張" tabindex="-1"></button>' +
            '<div class="memo-content memo-content--story">' + memoInnerHtml + '</div>' +
          '</div>' +
          '<div class="memo-sheet memo-sheet--chat ' + (showChat ? 'is-front' : 'is-back') + '">' +
            renderAutumnPaperTab('chat', '聊天室', showChat) +
            '<img class="memo-paper-img" src="assets/bg/home/memo2.webp" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'assets/bg/home/memo2.png\';}else{this.onerror=null;}" alt="" />' +
            '<button class="memo-sheet-hit" type="button" data-act="home-mode" data-mode="chat" aria-label="切換至聊天室紙張" tabindex="-1"></button>' +
            '<div class="memo-content memo-content--chat">' +
              '<div class="memo-chat-presence"' + chatSignatureAttr + '>' + chatPresenceHtml + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<nav id="layer-menu" aria-label="主選單">' +
        renderMemoryNav('script', 'view-scripts', '劇本', 'Script', '', '', '') +
        renderMemoryNav('character', 'view-characters', '角色', 'Character', '', '', '') +
        renderMemoryNav('settings', 'view-settings', '設定', 'Settings', '', '', '') +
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
const modeKey = 'mayday_sim_home_mode_v1';
let showChat = false;
try { showChat = localStorage.getItem(modeKey) === 'chat'; } catch {}

function homeModes() {
  const book =
    '<g class="hm-book">' +
      '<path class="hm-book-left" d="M36 12Q26 5 13 8Q11 8.5 11 11V35Q11 37 13 36.5Q26 34 36 41"/>' +
      '<g class="hm-book-right">' +
        '<path d="M36 12Q46 5 59 8Q61 8.5 61 11V35Q61 37 59 36.5Q46 34 36 41"/>' +
        '<path class="hm-bookmark" d="M47 7.5V22L51 19L55 22V7.5"/>' +
      '</g>' +
      '<path class="hm-book-spine" d="M36 12V41"/>' +
    '</g>' +
    '<path class="hm-spark hm-spark-1" d="M4 -2.2L4.9 0.1L7.2 1L4.9 1.9L4 4.2L3.1 1.9L0.8 1L3.1 0.1Z" fill="currentColor" stroke="none"/>' +
    '<path class="hm-spark hm-spark-2" d="M69 -0.3L69.6 1.4L71.3 2L69.6 2.6L69 4.3L68.4 2.6L66.7 2L68.4 1.4Z" fill="currentColor" stroke="none"/>';
  const frontBubblePath = 'M20 5H39Q49 5 49 15V20Q49 30 39 30H26L15 37L16 29Q10 27 10 20V15Q10 5 20 5Z';
  const bubbles =
    '<defs><mask id="hm-chat-mask" maskUnits="userSpaceOnUse" x="-24" y="-24" width="120" height="96">' +
      '<rect x="-24" y="-24" width="120" height="96" fill="#fff"/>' +
      '<path class="hm-bubble-front" d="' + frontBubblePath + '" fill="#000" stroke="#000" stroke-width="8.8" stroke-linejoin="round"/>' +
    '</mask></defs>' +
    '<g mask="url(#hm-chat-mask)">' +
      '<path class="hm-bubble-back" d="M38 16H53Q62 16 62 25V29Q62 35 57 37L58 43L49 38H38Q29 38 29 29V25Q29 16 38 16Z"/>' +
    '</g>' +
    '<g class="hm-bubble-front">' +
      '<path d="' + frontBubblePath + '"/>' +
      '<g class="hm-dots" fill="currentColor" stroke="none">' +
        '<circle class="hm-dot hm-dot-1" cx="21" cy="17.5" r="1.9"/>' +
        '<circle class="hm-dot hm-dot-2" cx="29.5" cy="17.5" r="1.9"/>' +
        '<circle class="hm-dot hm-dot-3" cx="38" cy="17.5" r="1.9"/>' +
      '</g>' +
    '</g>' +
    '<path class="hm-spark hm-spark-1" d="M66 -0.2L66.9 2.1L69.2 3L66.9 3.9L66 6.2L65.1 3.9L62.8 3L65.1 2.1Z" fill="currentColor" stroke="none"/>' +
    '<path class="hm-spark hm-spark-2" d="M2 31.7L2.6 33.4L4.3 34L2.6 34.6L2 36.3L1.4 34.6L-0.3 34L1.4 33.4Z" fill="currentColor" stroke="none"/>';
  function mode(id, name, english, art) {
    return '<button class="home-mode home-mode--'+id+'" data-act="home-mode" data-mode="'+id+'" aria-pressed="'+(showChat === (id === 'chat'))+'">' +
      '<span class="home-mode-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 72 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+art+'</svg>' +
      '</span>' +
      '<span>'+name+'</span><small lang="en">'+english+'</small></button>';
  }
  return '<div class="home-modes" role="group" aria-label="遊玩方式">'+
    mode('story','主綫','STORY',book)+mode('chat','聊天室','MESSAGES',bubbles)+'</div>';
}

function refreshHomeChat() {
  if (document.hidden) return;
  const darkStrip = document.querySelector('.home-panels.is-chat .home-presence');
  if (darkStrip) {
    try {
      const {time, members} = window.maydayChatPreview();
      const pad = n => String(n).padStart(2,'0');
      const shared = members.every(m => m.state === 'band' && m.label === members[0].label);
      const stamp = time.month+' 月 '+time.day+' 日 · 台北 '+pad(time.hours)+':'+pad(time.minutes);
      const signature = JSON.stringify([stamp, members]);
      if (darkStrip.dataset.status !== signature) {
        const focused = darkStrip.contains(document.activeElement) && document.activeElement.dataset.id;
        darkStrip.innerHTML = '<div class="home-clock"><span class="dot"></span>'+stamp+'</div>' +
          '<div class="home-members">'+members.map(m =>
            '<button data-act="view-chat" data-id="'+m.id+'" aria-label="私訊'+appContext.esc(m.name+'，'+m.label)+'">'+
              '<img class="home-face" src="'+appContext.esc(m.avatar)+'" alt=""><strong>'+appContext.esc(m.name)+'</strong>'+
              (shared ? '' : '<small>'+appContext.esc(m.label)+'</small>')+'</button>'
          ).join('')+'</div>'+(shared ? '<div class="home-band">♫　五月天 · '+appContext.esc(members[0].label)+'</div>' : '');
        darkStrip.dataset.status = signature;
        if (focused) darkStrip.querySelector('[data-id="'+focused+'"]')?.focus({preventScroll:true});
      }
    } catch (error) {
      console.warn('無法讀取成員近況', error);
      delete darkStrip.dataset.status;
      darkStrip.textContent = '暫時無法顯示近況，仍可進入聊天室';
    }
  }
  const autumnStrip = document.querySelector('.autumn-home-shell .memo-chat-presence');
  if (autumnStrip) {
    const result = buildAutumnChatPresenceHtml();
    if (typeof result === 'string') {
      delete autumnStrip.dataset.status;
      autumnStrip.innerHTML = result;
    } else if (!result.signature || autumnStrip.dataset.status !== result.signature) {
      const focused = autumnStrip.contains(document.activeElement) && document.activeElement.dataset.id;
      autumnStrip.innerHTML = result.html;
      if (result.signature) autumnStrip.dataset.status = result.signature;
      else delete autumnStrip.dataset.status;
      if (focused) autumnStrip.querySelector('[data-id="'+focused+'"]')?.focus({preventScroll:true});
    }
  }
}
setInterval(refreshHomeChat, 15000);
document.addEventListener('visibilitychange', refreshHomeChat);
window.addEventListener('pageshow', refreshHomeChat);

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

 if (showChat) requestAnimationFrame(refreshHomeChat);
 const stageActionHTML = hasActive
   ? '<section class="home-story-panel">' +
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
         '</button>' +
         '<button class="home-ghost-link" data-act="init-start" data-script-id="' + appContext.esc(activeScript.id) + '">' + appContext.icon('rotate') + '<span>重新開局</span></button>' +
       '</div>' +
     '</section>'
   : '<section class="home-story-panel is-new"><div class="home-clock"><span class="dot"></span>尚未開局</div>' +
       '<div class="session-title">選一個故事，遇見他們</div><div class="session-meta">從劇本開始，設定你的角色與故事背景。</div>' +
       '<div class="session-actions"><button class="home-cta" data-act="view-scripts">' + appContext.icon('layers') + '<span>選擇劇本</span></button></div>' +
     '</section>';

 return '<main class="main home' + (shouldIntro ? ' is-intro' : '') + '" id="main">' +
   '<div class="home-atmos" aria-hidden="true"></div>' +
   '<div class="home-wrap">' +
     '<div class="home-stage">' +
       '<section class="home-hero">' +
         '<div class="home-emblem">' + appContext.icon('crown') + '</div>' +
         '<div class="home-kicker">AFTER THE ENCORE · MAYDAY</div>' +
         '<h1 class="home-title">五月紀事</h1>' +
         '<p class="home-quote">「燈海熄滅之後，屬於你們的夜晚才剛開始。」</p>' +
       '</section>' +
       homeModes() +
       '<div class="session-card home-panels'+(showChat?' is-chat':'')+'">'+stageActionHTML+
         '<section class="home-chat-panel"><div class="home-presence"></div>'+
           '<div class="session-actions"><button class="home-cta" data-act="view-chat">進入聊天室 →</button>' +
           '<span class="session-meta">點選頭像即可私訊</span></div></section></div>' +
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
           '<span class="util-main">' + appContext.icon('gear') + '<span>設定</span></span>' +
         '</button>' +
       '</nav>' +
       '<footer class="home-foot" data-act="tap-version">MAYDAY SIMULATOR · ' + appContext.esc(appContext.APP_VERSION) + '</footer>' +
     '</div>' +
   '</div>' +
 '</main>';
}

const DEV_MODE_KEY = 'mayday_sim_dev_mode_v1';
const DEV_MODE_PASS = 'angelina5525';
let versionTapCount = 0;
let versionTapTimer = null;

function isDevModeOn() {
  try { return localStorage.getItem(DEV_MODE_KEY) === '1'; } catch (e) { return false; }
}

function openDevModeModal() {
  const existing = document.getElementById('dev-mode-modal');
  if (existing) existing.remove();
  const unlocked = isDevModeOn();
  const bd = document.createElement('div');
  bd.id = 'dev-mode-modal';
  bd.className = 'modal-backdrop';
  bd.innerHTML =
    '<div class="modal-box" role="dialog" aria-modal="true" aria-label="開發者模式" style="max-width:360px">' +
      '<div class="modal-head">' +
        '<h3>' + (unlocked ? '開發者模式（已開啟）' : '進入開發者模式') + '</h3>' +
        '<button class="icon-btn" type="button" data-dev-close="1" aria-label="關閉">✕</button>' +
      '</div>' +
      '<div class="modal-body">' +
        (unlocked
          ? '<p style="margin:0;line-height:1.7">目前為開發者模式，聊天列表會顯示獨立的 <b>Test</b> 測試窗口。要關閉並隱藏嗎？</p>'
          : '<p style="margin:0 0 10px;line-height:1.6">請輸入開發者密碼以顯示 <b>Test</b> 測試窗口：</p>' +
            '<input class="input" id="dev-mode-pass-input" type="password" autocomplete="off" placeholder="輸入密碼" />' +
            '<div id="dev-mode-err" style="margin-top:8px;font-size:12px;color:var(--danger-text);min-height:16px"></div>') +
      '</div>' +
      '<div class="modal-foot">' +
        '<button class="btn" type="button" data-dev-close="1">取消</button>' +
        (unlocked
          ? '<button class="btn danger" type="button" id="dev-mode-disable-btn">關閉開發者模式</button>'
          : '<button class="btn primary" type="button" id="dev-mode-confirm-btn">確認開啟</button>') +
      '</div>' +
    '</div>';
  document.body.appendChild(bd);

  const closeModal = function () { bd.remove(); };
  bd.addEventListener('click', function (e) {
    if (e.target === bd || (e.target && e.target.closest && e.target.closest('[data-dev-close]'))) {
      closeModal();
    }
  });

  if (unlocked) {
    const offBtn = bd.querySelector('#dev-mode-disable-btn');
    if (offBtn) {
      offBtn.addEventListener('click', function () {
        try { localStorage.removeItem(DEV_MODE_KEY); } catch (e) {}
        closeModal();
        appContext.showToast('已關閉開發者模式（Test 測試室已隱藏）');
      });
    }
  } else {
    const input = bd.querySelector('#dev-mode-pass-input');
    const errEl = bd.querySelector('#dev-mode-err');
    const confirmBtn = bd.querySelector('#dev-mode-confirm-btn');
    const submit = function () {
      const val = String((input && input.value) || '').trim();
      if (val === DEV_MODE_PASS) {
        try { localStorage.setItem(DEV_MODE_KEY, '1'); } catch (e) {}
        closeModal();
        appContext.showToast('已開啟開發者模式（Test 測試室已顯示）');
      } else if (errEl) {
        errEl.textContent = '密碼不正確';
        if (input) input.focus();
      }
    };
    if (confirmBtn) confirmBtn.addEventListener('click', submit);
    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      });
      setTimeout(function () { input.focus(); }, 30);
    }
  }
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, d) {
  switch (act) {
    case 'tap-version':
      versionTapCount += 1;
      if (versionTapTimer) clearTimeout(versionTapTimer);
      versionTapTimer = setTimeout(function () { versionTapCount = 0; }, 3000);
      if (versionTapCount >= 5) {
        versionTapCount = 0;
        clearTimeout(versionTapTimer);
        openDevModeModal();
      }
      return true;

    case 'view-home':
      appContext.state.view = 'home';
      appContext.state.settingsFromGame = false;
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.state.searchOpen = false;
      appContext.state.exitModalOpen = false;
      appContext.render(true);
      break;

    case 'home-mode': {
      const nextChat = d.mode === 'chat';
      const autumnMemo = document.querySelector('.autumn-home-shell #layer-memo');
      if (autumnMemo) {
        const targetMode = (d.toggle === '1' && nextChat === showChat)
          ? (showChat ? 'story' : 'chat')
          : d.mode;
        const targetChat = targetMode === 'chat';
        if (targetChat === showChat) break;
        showChat = targetChat;
        try { localStorage.setItem(modeKey, targetMode); } catch {}
        document.querySelectorAll('.autumn-home-shell .memo-tab').forEach(btn => {
          btn.setAttribute('aria-pressed', String(btn.dataset.mode === targetMode));
        });
        autumnMemo.classList.remove('is-swapping-to-chat', 'is-swapping-to-story');
        void autumnMemo.offsetWidth;
        autumnMemo.classList.toggle('is-chat', showChat);
        const storySheet = autumnMemo.querySelector('.memo-sheet--story');
        const chatSheet = autumnMemo.querySelector('.memo-sheet--chat');
        if (storySheet) {
          storySheet.classList.toggle('is-front', !showChat);
          storySheet.classList.toggle('is-back', showChat);
        }
        if (chatSheet) {
          chatSheet.classList.toggle('is-front', showChat);
          chatSheet.classList.toggle('is-back', !showChat);
        }
        const swapClass = showChat ? 'is-swapping-to-chat' : 'is-swapping-to-story';
        autumnMemo.classList.add(swapClass);
        // 快速連點時，只讓最新一次交換清除動畫樣式。
        const swap = storySheet?.getAnimations?.().find(a => a.animationName?.startsWith('autumn-paper-'));
        autumnMemo._swapAnimation = swap;
        const finishSwap = () => {
          if (autumnMemo._swapAnimation !== swap) return;
          autumnMemo.classList.remove(swapClass);
          delete autumnMemo._swapAnimation;
        };
        if (swap) swap.finished.then(finishSwap, finishSwap);
        else finishSwap();

        const ctaBtn = document.querySelector('.autumn-home-shell .btn-action.btn-continue');
        if (ctaBtn) {
          const hasActive = !!(appContext.state.activeScriptId && appContext.state.scripts.some((s) => s.id === appContext.state.activeScriptId));
          const isTurnReady = !!appContext.state.unreadTurnRound;
          ctaBtn.outerHTML = renderAutumnPrimaryCta(hasActive, isTurnReady, showChat);
        }
        const restartBtn = document.querySelector('.autumn-home-shell .mem-nav-item--restart');
        if (restartBtn) restartBtn.style.display = showChat ? 'none' : '';
        if (showChat) refreshHomeChat();
        break;
      }

      showChat = nextChat;
      try { localStorage.setItem(modeKey, d.mode); } catch {}
      document.querySelectorAll('.home-mode').forEach(btn => {
        const active = btn.dataset.mode === d.mode;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.remove('is-just-picked');
        if (active) {
          void btn.offsetWidth;
          btn.classList.add('is-just-picked');
        }
      });
      const panels = document.querySelector('.home-panels');
      if (panels) panels.classList.toggle('is-chat', showChat);
      if (showChat) refreshHomeChat();
      break;
    }
    case 'view-chat':
      if (window.MaydayChatApp && typeof window.MaydayChatApp.open === 'function') {
        window.MaydayChatApp.open(d.id || '');
      } else {
        window.location.href = 'chat.html?display-language=' + (appContext.displayLanguage?.isSimplified() ? 'zh-Hans' : 'zh-TW') +
          (d.id ? '&room=' + encodeURIComponent(d.id) : '');
      }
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
