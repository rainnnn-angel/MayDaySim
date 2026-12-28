/* 主線、回合、閱讀位置、故事摘要與告訴 AI */
(window.MaydayFeatures ||= {}).story = function (appContext) {

const GAME_TURN_STEP = 10;

let gameLoadingOlder = false;

function getVisibleTurnStartIndex() {
  const total = Array.isArray(appContext.state.turns) ? appContext.state.turns.length : 0;
  if (total <= appContext.gameVisibleCount) return 0;
  return Math.max(0, total - appContext.gameVisibleCount);
}

function renderOlderTurnsSentinel(remainingCount) {
  if (!remainingCount || remainingCount <= 0) return '';
  return '<button type="button" class="older-turns-sentinel" id="older-turns-sentinel" data-act="load-older-turns">' +
    '往上捲動自動載入更早的回合（還有 ' + remainingCount + ' 回）' +
  '</button>';
}

function loadOlderTurns() {
  if (appContext.state.view !== 'game' || gameLoadingOlder) return;
  const oldStart = getVisibleTurnStartIndex();
  if (oldStart <= 0) return;
  const main = document.getElementById('main');
  const sc = getGameScroller();
  if (!main || !sc) return;

  gameLoadingOlder = true;
  const newStart = Math.max(0, oldStart - GAME_TURN_STEP);
  appContext.gameVisibleCount = appContext.state.turns.length - newStart;

  const prevScrollHeight = sc.scrollHeight;
  const prevScrollTop = sc.scrollTop;

  const temp = document.createElement('div');
  temp.innerHTML = appContext.state.turns
    .slice(newStart, oldStart)
    .map((turn, offset) => renderTurn(turn, newStart + offset))
    .join('');

  const newTurns = Array.from(temp.querySelectorAll('.turn'));
  const newPapers = Array.from(temp.querySelectorAll('.chat-card, .post-card'));

  const sentinel = document.getElementById('older-turns-sentinel');
  const frag = document.createDocumentFragment();
  while (temp.firstChild) frag.appendChild(temp.firstChild);

  if (sentinel && sentinel.parentNode === main) {
    if (newStart > 0) {
      sentinel.textContent = '往上捲動自動載入更早的回合（還有 ' + newStart + ' 回）';
      main.insertBefore(frag, sentinel.nextSibling);
    } else {
      main.insertBefore(frag, sentinel);
      sentinel.remove();
    }
  } else {
    main.insertBefore(frag, main.firstChild);
  }

  if (appContext.state.lightTheme) {
    syncAutumnGameFramesForNodes(newTurns, newPapers);
    newTurns.forEach(watchLyricWrap);
  }

  const delta = sc.scrollHeight - prevScrollHeight;
  if (delta > 0) {
    sc.scrollTop = prevScrollTop + delta;
    appContext.gameScrollMemory = sc.scrollTop;
    appContext.lastMainScrollTop = sc.scrollTop;
  }
  syncScrollBottomBtn();

  setTimeout(function () {
    gameLoadingOlder = false;
  }, 120);
}

/* 這個版面有時候是中間的 main 在捲，有時候是整份文件在捲；兩種都要判斷 */
function getGameScroller() {
  const m = document.getElementById('main');
  if (m && m.scrollHeight > m.clientHeight + 2) return m;
  return document.scrollingElement || document.documentElement;
}

function scrollGameToBottom() {
  const sc = getGameScroller();
  if (!sc) return;
  sc.scrollTop = Math.max(0, sc.scrollHeight - sc.clientHeight);
  appContext.lastMainScrollTop = sc.scrollTop;
  syncScrollBottomBtn();
}

function syncScrollBottomBtn() {
  const btn = document.getElementById('scroll-bottom-btn');
  if (!btn) return;
  const sc = getGameScroller();
  if (!sc) {
    btn.classList.remove('is-visible');
    return;
  }
  const distFromBottom = sc.scrollHeight - sc.clientHeight - sc.scrollTop;
  btn.classList.toggle('is-visible', distFromBottom > 140);
}

/* 依固定在底部的行動列實際高度補齊主線底部留白；未手動收合時預留選項列高度，讓捲到底時選項列能順著捲動滑出並定住 */
function syncFooterPadding() {
  const m = document.getElementById('main');
  const f = document.querySelector('.footer');
  const btn = document.getElementById('scroll-bottom-btn');
  if (m) {
    if (appContext.state.view === 'game' && f) {
      const drawer = f.querySelector('#footer-choices-drawer');
      const inner = drawer ? drawer.querySelector('.choices-drawer-inner') : null;
      const baseH = f.offsetHeight - (drawer ? drawer.offsetHeight : 0);
      const fullChoicesH = inner ? inner.offsetHeight : 0;
      const reserveChoices = !appContext.state.isGenerating && !appContext.state.choicesAutoSuppressed;
      const targetFooterH = (appContext.state.choicesExpanded || reserveChoices)
        ? (baseH + fullChoicesH)
        : f.offsetHeight;
      m.style.paddingBottom = (targetFooterH + 24) + 'px';
    } else {
      m.style.paddingBottom = '';
    }
  }
  if (btn && f) {
    btn.style.bottom = (f.offsetHeight + 12) + 'px';
  }
}

/* 捲動到回合尾端時，讓底部選項列跟著捲動慢慢升起；完全展開後就維持開啟 */
function syncScrollRevealChoices(sc) {
  if (appContext.state.view !== 'game' || appContext.state.isGenerating) return;
  if (appContext.state.choicesExpanded || appContext.state.choicesAutoSuppressed) return;
  if (isAligningTurnStart) return;
  const scroller = sc || getGameScroller();
  const f = document.querySelector('.footer');
  const drawer = f ? f.querySelector('#footer-choices-drawer') : null;
  const inner = drawer ? drawer.querySelector('.choices-drawer-inner') : null;
  if (!scroller || !f || !drawer || !inner) return;

  const fullH = inner.offsetHeight;
  if (fullH <= 0) return;

  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  if (maxScroll <= 0) return;

  const distFromBottom = Math.max(0, maxScroll - scroller.scrollTop);
  const revealed = Math.max(0, Math.min(fullH, fullH - distFromBottom));
  const progress = revealed / fullH;

  if (progress >= 0.96 || distFromBottom <= 8) {
    appContext.state.choicesExpanded = true;
    appContext.state.choicesAutoSuppressed = false;
    drawer.classList.remove('is-scroll-revealing');
    drawer.style.height = '';
    drawer.style.opacity = '';
    drawer.style.pointerEvents = '';
    f.classList.add('expanded');
    const chevronBtn = f.querySelector('.footer-head .mini-btn');
    if (chevronBtn) chevronBtn.innerHTML = appContext.icon('chevronDown');
    syncFooterPadding();
    return;
  }

  if (revealed > 0) {
    drawer.classList.add('is-scroll-revealing');
    drawer.style.height = revealed.toFixed(1) + 'px';
    drawer.style.opacity = Math.min(1, progress * 1.25).toFixed(3);
    drawer.style.pointerEvents = 'none';
  } else if (drawer.classList.contains('is-scroll-revealing') || drawer.style.height) {
    drawer.classList.remove('is-scroll-revealing');
    drawer.style.height = '';
    drawer.style.opacity = '';
    drawer.style.pointerEvents = '';
  }

  const btn = document.getElementById('scroll-bottom-btn');
  if (btn) btn.style.bottom = (f.offsetHeight + 12) + 'px';
}

let autumnFrameUid = 0;

let autumnGameRo = null;

const AG_SIDE_THREAD_SVG = '<svg class="ag-side-thread" viewBox="0 0 40 232" fill="none" aria-hidden="true">' +
  '<defs>' +
    '<linearGradient id="ag-vine-stem" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#f0d39d" stop-opacity="0.78"/>' +
      '<stop offset="50%" stop-color="#d8b680" stop-opacity="0.62"/>' +
      '<stop offset="100%" stop-color="#ebd09e" stop-opacity="0.52"/>' +
    '</linearGradient>' +
    '<linearGradient id="ag-vine-leaf" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#f6dca9"/>' +
      '<stop offset="58%" stop-color="#dcb57e"/>' +
      '<stop offset="100%" stop-color="#b48a58"/>' +
    '</linearGradient>' +
    '<radialGradient id="ag-orb-glow" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#fff6de" stop-opacity="0.88"/>' +
      '<stop offset="22%" stop-color="#f5c97a" stop-opacity="0.48"/>' +
      '<stop offset="52%" stop-color="#e39c4c" stop-opacity="0.20"/>' +
      '<stop offset="80%" stop-color="#d4843a" stop-opacity="0.06"/>' +
      '<stop offset="100%" stop-color="#c9742c" stop-opacity="0"/>' +
    '</radialGradient>' +
  '</defs>' +
  '<path d="M 25 22 C 17 31, 11.5 40, 13 50 C 15.5 68, 30 88, 27 114 C 24 140, 9 156, 11.5 176 C 13.5 189, 17.5 198, 19.5 208" stroke="url(#ag-vine-stem)" stroke-width="0.85" stroke-linecap="round"/>' +
  '<g>' +
    '<path d="M 24.8 22.2 C 23.2 15.2, 26 9.8, 31 6.8 C 32.4 13.4, 29.8 19.2, 24.8 22.2 Z" fill="url(#ag-vine-leaf)"/>' +
    '<path d="M 25.4 21.2 C 27.2 16.8, 28.8 12.8, 30.2 8.8" stroke="#5c4328" stroke-width="0.58" stroke-linecap="round" opacity="0.68"/>' +
    '<path d="M 24.2 21.6 C 19.6 18.4, 17.6 13.8, 18.6 9.2 C 22.8 11.8, 25.2 16.4, 24.2 21.6 Z" fill="url(#ag-vine-leaf)" opacity="0.94"/>' +
    '<path d="M 23.6 20.6 C 21.8 17.2, 20.4 14, 19.4 11" stroke="#5c4328" stroke-width="0.52" stroke-linecap="round" opacity="0.62"/>' +
    '<path d="M 25.4 22.6 C 29.4 19, 33.8 17.2, 37.2 16.2 C 35 21.4, 30.6 24.4, 25.4 22.6 Z" fill="url(#ag-vine-leaf)" opacity="0.90"/>' +
    '<path d="M 26.4 22.2 C 29.8 20.2, 32.8 18.8, 35.4 17.4" stroke="#5c4328" stroke-width="0.52" stroke-linecap="round" opacity="0.62"/>' +
  '</g>' +
  '<g><circle cx="13" cy="50" r="15.5" fill="url(#ag-orb-glow)"/><circle cx="13" cy="50" r="2.2" fill="#fff7e2"/></g>' +
  '<g><circle cx="27" cy="114" r="15.5" fill="url(#ag-orb-glow)"/><circle cx="27" cy="114" r="2.2" fill="#fff7e2"/></g>' +
  '<g><circle cx="11.5" cy="176" r="14.5" fill="url(#ag-orb-glow)"/><circle cx="11.5" cy="176" r="2" fill="#fff7e2"/></g>' +
  '<g>' +
    '<path d="M 16.4 195.8 C 17.4 190.4, 20.6 186.6, 24 184.6 C 23.8 190, 21 194.4, 16.4 195.8 Z" fill="url(#ag-vine-leaf)" opacity="0.90"/>' +
    '<path d="M 17.2 194.8 C 19.2 191.6, 21 188.8, 22.8 186.4" stroke="#5c4328" stroke-width="0.5" stroke-linecap="round" opacity="0.62"/>' +
  '</g>' +
  '<circle cx="19.8" cy="213.5" r="0.95" fill="#f2d4a2" opacity="0.78"/>' +
  '<circle cx="20" cy="217.5" r="0.65" fill="#f2d4a2" opacity="0.55"/>' +
  '<circle cx="20" cy="224.5" r="8" fill="url(#ag-orb-glow)" opacity="0.55"/>' +
  '<path d="M 20 220 Q 20 224.5 24 224.5 Q 20 224.5 20 229 Q 20 224.5 16 224.5 Q 20 224.5 20 220 Z" fill="#f6dca8"/>' +
'</svg>';

const AG_CHAT_GROUP_IC = '<svg class="ag-chat-head-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';

const AG_CHAT_DM_IC = '<svg class="ag-chat-head-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>';

const AG_CHAT_TWIG_L = '<svg class="ag-chat-head-twig-l" viewBox="0 0 28 18" fill="none" aria-hidden="true"><path d="M 2 14 C 9 11, 16 8, 25 4" stroke="currentColor" stroke-width="0.9" stroke-linecap="round"/><path d="M 11 10 C 8 6, 10 3, 14 2 C 15 6, 13 9, 11 10 Z" fill="currentColor" opacity="0.65"/><path d="M 17 7 C 19 10, 22 12, 26 11 C 23 8, 20 7, 17 7 Z" fill="currentColor" opacity="0.55"/></svg>';

const AG_CHAT_TWIG_R = '<svg class="ag-chat-head-twig-r" viewBox="0 0 96 20" fill="none" aria-hidden="true"><path d="M 4 15 C 24 7, 46 6, 68 11 C 78 13, 86 11, 92 7" stroke="currentColor" stroke-width="0.85" stroke-linecap="round"/><path d="M 32 8 C 36 4, 41 3, 45 5 C 41 8, 36 9, 32 8 Z" fill="currentColor" opacity="0.62"/><path d="M 48 8 C 52 12, 57 14, 62 13 C 58 9, 53 7, 48 8 Z" fill="currentColor" opacity="0.58"/><path d="M 66 10 C 70 6, 75 5, 79 6 C 75 9, 71 11, 66 10 Z" fill="currentColor" opacity="0.52"/></svg>';

const AG_STATIONERY_DECO =
  '<div class="ag-chat-paper-bg" aria-hidden="true"></div>' +
  '<div class="ag-stationery-deco" aria-hidden="true">' +
    '<svg class="ag-parchment-leaf ag-parchment-leaf--bl" viewBox="0 0 92 92" fill="none">' +
      '<path d="M 22 70 C 13 59, 10 47, 15 36 C 21 44, 27 49, 32 51 C 29 41, 31 29, 40 21 C 43 32, 44 40, 43 46 C 51 40, 62 39, 72 44 C 62 51, 53 55, 46 56 C 53 62, 57 69, 57 78 C 47 74, 38 71, 31 68 Z" fill="#c9ad82" fill-opacity="0.55"/>' +
      '<path d="M 10 84 C 19 72, 29 60, 44 48 M 32 57 L 19 42 M 36 52 L 39 29 M 40 53 L 62 46 M 37 60 L 52 72" stroke="#5a452d" stroke-width="0.7" stroke-opacity="0.45" stroke-linecap="round"/>' +
    '</svg>' +
    '<svg class="ag-parchment-leaf ag-parchment-leaf--br" viewBox="0 0 104 94" fill="none">' +
      '<path d="M 79 74 C 87 62, 90 49, 85 38 C 78 47, 72 52, 66 54 C 69 43, 66 30, 57 20 C 54 32, 53 41, 54 47 C 45 41, 33 40, 22 45 C 33 52, 42 56, 49 57 C 42 63, 38 71, 39 80 C 49 75, 58 72, 67 69 Z" fill="#cfb488" fill-opacity="0.58"/>' +
      '<path d="M 92 86 C 80 74, 65 62, 46 49 M 65 59 L 81 44 M 60 54 L 58 28 M 56 55 L 31 47 M 58 62 L 43 75" stroke="#5a452d" stroke-width="0.7" stroke-opacity="0.45" stroke-linecap="round"/>' +
    '</svg>' +
  '</div>' +
  '<div class="ag-chat-paper-svg-slot" aria-hidden="true"></div>';

function buildAutumnTurnFrameSvg(w, h, idx, stretchToFit) {
  const W = Math.max(260, Math.round(w));
  const H = Math.max(120, Math.round(h));
  const totalH = H + 33;
  const T = 33.5;
  const B = totalH - 0.5;
  const L = 0.5;
  const R = W - 0.5;
  const C = W / 2;
  const g = 4;
  const Ti = T + g;
  const Bi = B - g;
  const Li = L + g;
  const Ri = R - g;
  const ro = 15.5;
  const ri = ro + g;
  const di = Math.sqrt(ri * ri - g * g);
  const aw = Math.min(130, Math.max(92, (W - 44) / 2));
  const k = aw / 130;
  const c1 = 84 * k;
  const c2 = 54 * k;
  const s1 = 9.5;
  const s2 = 8;

  const outerPath =
    'M ' + (C + s1).toFixed(2) + ' ' + (T - 25.9).toFixed(2) +
    ' C ' + (C + c2).toFixed(2) + ' ' + (T - 25.3).toFixed(2) + ', ' + (C + c1).toFixed(2) + ' ' + T + ', ' + (C + aw).toFixed(2) + ' ' + T +
    ' L ' + (R - ro).toFixed(2) + ' ' + T +
    ' A ' + ro + ' ' + ro + ' 0 0 0 ' + R + ' ' + (T + ro).toFixed(2) +
    ' L ' + R + ' ' + (B - ro).toFixed(2) +
    ' A ' + ro + ' ' + ro + ' 0 0 0 ' + (R - ro).toFixed(2) + ' ' + B +
    ' L ' + (L + ro).toFixed(2) + ' ' + B +
    ' A ' + ro + ' ' + ro + ' 0 0 0 ' + L + ' ' + (B - ro).toFixed(2) +
    ' L ' + L + ' ' + (T + ro).toFixed(2) +
    ' A ' + ro + ' ' + ro + ' 0 0 0 ' + (L + ro).toFixed(2) + ' ' + T +
    ' L ' + (C - aw).toFixed(2) + ' ' + T +
    ' C ' + (C - c1).toFixed(2) + ' ' + T + ', ' + (C - c2).toFixed(2) + ' ' + (T - 25.3).toFixed(2) + ', ' + (C - s1).toFixed(2) + ' ' + (T - 25.9).toFixed(2);

  const innerPath =
    'M ' + (C + s2).toFixed(2) + ' ' + (Ti - 25.9).toFixed(2) +
    ' C ' + (C + c2).toFixed(2) + ' ' + (Ti - 25.3).toFixed(2) + ', ' + (C + c1).toFixed(2) + ' ' + Ti + ', ' + (C + aw).toFixed(2) + ' ' + Ti +
    ' L ' + (R - di).toFixed(2) + ' ' + Ti +
    ' A ' + ri + ' ' + ri + ' 0 0 0 ' + Ri + ' ' + (T + di).toFixed(2) +
    ' L ' + Ri + ' ' + (B - di).toFixed(2) +
    ' A ' + ri + ' ' + ri + ' 0 0 0 ' + (R - di).toFixed(2) + ' ' + Bi +
    ' L ' + (L + di).toFixed(2) + ' ' + Bi +
    ' A ' + ri + ' ' + ri + ' 0 0 0 ' + Li + ' ' + (B - di).toFixed(2) +
    ' L ' + Li + ' ' + (T + di).toFixed(2) +
    ' A ' + ri + ' ' + ri + ' 0 0 0 ' + (L + di).toFixed(2) + ' ' + Ti +
    ' L ' + (C - aw).toFixed(2) + ' ' + Ti +
    ' C ' + (C - c1).toFixed(2) + ' ' + Ti + ', ' + (C - c2).toFixed(2) + ' ' + (Ti - 25.3).toFixed(2) + ', ' + (C - s2).toFixed(2) + ' ' + (Ti - 25.9).toFixed(2);

  function cornerStar(cx, cy) {
    return '<path d="M ' + cx + ' ' + (cy - 4.4) + ' Q ' + cx + ' ' + cy + ' ' + (cx + 4.4) + ' ' + cy +
      ' Q ' + cx + ' ' + cy + ' ' + cx + ' ' + (cy + 4.4) + ' Q ' + cx + ' ' + cy + ' ' + (cx - 4.4) + ' ' + cy +
      ' Q ' + cx + ' ' + cy + ' ' + cx + ' ' + (cy - 4.4) + ' Z" stroke="#f2d4a2" stroke-width="0.95" fill="none"/>';
  }

  const ox = C - 130;
  const gid = 'agf' + idx;
  return '<svg class="ag-frame-svg" viewBox="0 0 ' + W + ' ' + totalH + '"' +
    (stretchToFit ? ' preserveAspectRatio="none"' : '') + ' fill="none" aria-hidden="true">' +
    '<defs>' +
      '<linearGradient id="' + gid + '-outer" x1="0%" y1="0%" x2="100%" y2="0%">' +
        '<stop offset="0%" stop-color="#c6a980" stop-opacity="0.68"/>' +
        '<stop offset="32%" stop-color="#e2c495" stop-opacity="0.78"/>' +
        '<stop offset="50%" stop-color="#f7dfb2" stop-opacity="0.92"/>' +
        '<stop offset="68%" stop-color="#e2c495" stop-opacity="0.78"/>' +
        '<stop offset="100%" stop-color="#c6a980" stop-opacity="0.68"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + gid + '-inner" x1="0%" y1="0%" x2="100%" y2="0%">' +
        '<stop offset="0%" stop-color="#bda078" stop-opacity="0.38"/>' +
        '<stop offset="34%" stop-color="#ddc092" stop-opacity="0.50"/>' +
        '<stop offset="50%" stop-color="#f0d5a4" stop-opacity="0.66"/>' +
        '<stop offset="66%" stop-color="#ddc092" stop-opacity="0.50"/>' +
        '<stop offset="100%" stop-color="#bda078" stop-opacity="0.38"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + gid + '-leaf" x1="0%" y1="0%" x2="100%" y2="100%">' +
        '<stop offset="0%" stop-color="#f6dca9"/>' +
        '<stop offset="58%" stop-color="#dfba85"/>' +
        '<stop offset="100%" stop-color="#ba915e"/>' +
      '</linearGradient>' +
      '<radialGradient id="' + gid + '-glow" cx="50%" cy="50%" r="50%">' +
        '<stop offset="0%" stop-color="#fff4d8" stop-opacity="0.82"/>' +
        '<stop offset="42%" stop-color="#ecc280" stop-opacity="0.36"/>' +
        '<stop offset="100%" stop-color="#d8964e" stop-opacity="0"/>' +
      '</radialGradient>' +
    '</defs>' +
    '<path d="' + outerPath + '" stroke="url(#' + gid + '-outer)" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="' + innerPath + '" stroke="url(#' + gid + '-inner)" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="M ' + (L + 25.5) + ' ' + (T + 9) + ' A 20 20 0 0 0 ' + (L + 9) + ' ' + (T + 25.5) + '" stroke="rgba(226,208,182,0.46)" stroke-width="0.9" stroke-dasharray="1 2.4" stroke-linecap="round"/>' +
    cornerStar(5.2, T + 4.7) +
    cornerStar(W - 5.2, T + 4.7) +
    cornerStar(W - 5.2, B - 4.7) +
    cornerStar(5.2, B - 4.7) +
    '<g transform="translate(' + ox.toFixed(2) + ', 0)">' +
      '<circle cx="130" cy="7.5" r="13.5" fill="url(#' + gid + '-glow)"/>' +
      '<path d="M 130 -0.5 Q 130 7.5 137 7.5 Q 130 7.5 130 15.5 Q 130 7.5 123 7.5 Q 130 7.5 130 -0.5 Z" fill="#f7e0b0"/>' +
      '<path transform="translate(60.5 23.2) rotate(24) scale(0.8 1) rotate(-24) translate(-60.5 -23.2)" d="M 60.5 23.2 C 55.5 16.2, 48.5 13.8, 41.2 14.8 C 44.2 21.6, 51.4 25.2, 60.5 23.2 Z" fill="url(#' + gid + '-leaf)"/>' +
      '<path transform="translate(60.5 23.2) rotate(24) scale(0.8 1) rotate(-24) translate(-60.5 -23.2)" d="M 59.5 22.8 C 54 19.6, 48.8 17.4, 43.2 15.6" stroke="#5c4328" stroke-width="0.7" stroke-linecap="round" opacity="0.72"/>' +
      '<path transform="translate(62.2 24.4) rotate(36) scale(0.8 1) rotate(-36) translate(-62.2 -24.4)" d="M 62.2 24.4 C 69.2 25.2, 74.8 29.4, 77.6 35.4 C 70.6 35.2, 64.4 31.2, 62.2 24.4 Z" fill="url(#' + gid + '-leaf)"/>' +
      '<path transform="translate(62.2 24.4) rotate(36) scale(0.8 1) rotate(-36) translate(-62.2 -24.4)" d="M 63 25 C 67.6 28.2, 71.8 31.2, 75.8 34.2" stroke="#5c4328" stroke-width="0.7" stroke-linecap="round" opacity="0.72"/>' +
      '<path transform="translate(199.5 23.2) rotate(-24) scale(0.8 1) rotate(24) translate(-199.5 -23.2)" d="M 199.5 23.2 C 204.5 16.2, 211.5 13.8, 218.8 14.8 C 215.8 21.6, 208.6 25.2, 199.5 23.2 Z" fill="url(#' + gid + '-leaf)"/>' +
      '<path transform="translate(199.5 23.2) rotate(-24) scale(0.8 1) rotate(24) translate(-199.5 -23.2)" d="M 200.5 22.8 C 206 19.6, 211.2 17.4, 216.8 15.6" stroke="#5c4328" stroke-width="0.7" stroke-linecap="round" opacity="0.72"/>' +
      '<path transform="translate(197.8 24.4) rotate(-36) scale(0.8 1) rotate(36) translate(-197.8 -24.4)" d="M 197.8 24.4 C 190.8 25.2, 185.2 29.4, 182.4 35.4 C 189.4 35.2, 195.6 31.2, 197.8 24.4 Z" fill="url(#' + gid + '-leaf)"/>' +
      '<path transform="translate(197.8 24.4) rotate(-36) scale(0.8 1) rotate(36) translate(-197.8 -24.4)" d="M 197 25 C 192.4 28.2, 188.2 31.2, 184.2 34.2" stroke="#5c4328" stroke-width="0.7" stroke-linecap="round" opacity="0.72"/>' +
    '</g>' +
  '</svg>';
}

function buildAutumnPaperSvg(w, h, idx, squareOuterCorners) {
  const W = Math.max(200, Math.round(w));
  const H = Math.max(110, Math.round(h));
  const m = 8;
  const c = 24;
  const gid = 'agcp' + idx;

  function hash1(n) {
    const x = Math.sin(n * 127.1 + idx * 311.7 + 19.31) * 43758.5453123;
    return x - Math.floor(x);
  }
  function valueNoise(pos, seed) {
    const i = Math.floor(pos);
    const f = pos - i;
    const u = f * f * (3 - 2 * f);
    const a = hash1(i + seed * 97.3) * 2 - 1;
    const b = hash1(i + 1 + seed * 97.3) * 2 - 1;
    return a + (b - a) * u;
  }
  function deckleEdge(x1, y1, x2, y2, nx, ny, seed) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(18, Math.round(len / 5.5));
    const pts = [];
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const env = Math.min(1, Math.sin(t * Math.PI) * 3.4 + 0.18);
      const macro = valueNoise(t * 3.1 + seed * 0.7, seed + 1.1) * 3.6;
      const meso = valueNoise(t * 10.7 + seed * 1.9, seed + 4.3) * 1.55;
      const micro = valueNoise(t * 32.0 + seed * 3.7, seed + 9.7) * 0.85;
      const d = (macro + meso + micro) * env;
      pts.push([px + nx * d, py + ny * d]);
    }
    return pts;
  }

  const tl = [m + 1.4, m + 1.9];
  const tr = [W - m - 2.1, m + 1.2];
  const rightEdge = W - m - 1.3;
  const bottomEdge = H - m - 1.5;
  const brTop = [rightEdge, bottomEdge - c];
  const brBot = [rightEdge - c, bottomEdge];
  const bl = [m + 1.8, H - m - 1.1];

  const topLeft = squareOuterCorners ? [tl] : [
    [tl[0] - 0.2, tl[1] + 2.8], [tl[0] + 0.7, tl[1] + 0.6], [tl[0] + 2.6, tl[1] - 0.3]
  ];
  const topRight = squareOuterCorners ? [tr] : [
    [tr[0] - 3.2, tr[1] + 0.4], [tr[0] - 0.5, tr[1] + 1.1], [tr[0] + 0.3, tr[1] + 3.4]
  ];
  const bottomLeft = squareOuterCorners ? [bl] : [
    [bl[0] + 3.0, bl[1] + 0.2], [bl[0] + 0.6, bl[1] - 0.9], [bl[0] - 0.4, bl[1] - 3.6]
  ];
  const topStart = topLeft[topLeft.length - 1];
  const allPts = [topStart]
    .concat(deckleEdge(topStart[0], topStart[1], topRight[0][0], topRight[0][1], 0, 1, 1.3))
    .concat(topRight)
    .concat(deckleEdge(topRight[topRight.length - 1][0], topRight[topRight.length - 1][1], brTop[0], brTop[1], 1, 0, 3.7))
    .concat([brTop]);

  const creaseCx = (brTop[0] + brBot[0]) / 2 - 0.8;
  const creaseCy = (brTop[1] + brBot[1]) / 2 - 0.4;
  const creaseControl = ' Q ' + creaseCx.toFixed(2) + ' ' + creaseCy.toFixed(2) + ', ';
  const botStartIdx = allPts.length;

  Array.prototype.push.apply(
    allPts,
    [brBot]
      .concat(deckleEdge(brBot[0], brBot[1], bottomLeft[0][0], bottomLeft[0][1], 0, 1, 6.2))
      .concat(bottomLeft)
      .concat(deckleEdge(bottomLeft[bottomLeft.length - 1][0], bottomLeft[bottomLeft.length - 1][1], topLeft[0][0], topLeft[0][1], -1, 0, 8.9))
      .concat(topLeft.slice(0, -1))
  );

  let paperPath = 'M ' + allPts[0][0].toFixed(2) + ' ' + allPts[0][1].toFixed(2);
  for (let i = 1; i < allPts.length; i++) {
    if (i === botStartIdx) {
      paperPath += creaseControl + allPts[i][0].toFixed(2) + ' ' + allPts[i][1].toFixed(2);
    } else {
      paperPath += ' L ' + allPts[i][0].toFixed(2) + ' ' + allPts[i][1].toFixed(2);
    }
  }
  paperPath += ' Z';

  const foldedEdges = 'M ' + brTop[0].toFixed(2) + ' ' + brTop[1].toFixed(2) +
    ' Q ' + (brTop[0] - c * 0.46).toFixed(2) + ' ' + (brTop[1] + 1.8).toFixed(2) + ', ' +
      (brBot[0] - 0.8).toFixed(2) + ' ' + (brTop[1] + 0.8).toFixed(2) +
    ' Q ' + (brBot[0] + 1.5).toFixed(2) + ' ' + (brBot[1] - c * 0.54).toFixed(2) + ', ' +
      brBot[0].toFixed(2) + ' ' + brBot[1].toFixed(2);
  const foldPath = foldedEdges + creaseControl + brTop[0].toFixed(2) + ' ' + brTop[1].toFixed(2) + ' Z';
  const creaseLine = 'M ' + brTop[0].toFixed(2) + ' ' + brTop[1].toFixed(2) + creaseControl + brBot[0].toFixed(2) + ' ' + brBot[1].toFixed(2);

  let fiberDefs = '';
  let fiberGlints = '';
  let glintIdx = 0;
  let cursor = 2 + Math.floor(hash1(13.7) * 6);
  while (cursor < allPts.length - 5) {
    const rLen = hash1(cursor * 4.31 + glintIdx * 17.3 + 2.9);
    const rGap = hash1(cursor * 7.19 + glintIdx * 23.1 + 5.7);
    const rOp = hash1(cursor * 3.17 + glintIdx * 11.9 + 8.3);
    const rPeak = hash1(cursor * 5.83 + glintIdx * 13.1 + 1.4);
    let segLen;
    if (rLen < 0.35) segLen = 2 + Math.floor(rLen * 7);
    else if (rLen < 0.78) segLen = 5 + Math.floor((rLen - 0.35) * 14);
    else segLen = 13 + Math.floor((rLen - 0.78) * 42);
    const i = cursor;
    const end = Math.min(allPts.length - 2, i + segLen);
    const gap = rGap < 0.32
      ? 2 + Math.floor(rGap * 12)
      : (rGap < 0.70 ? 7 + Math.floor((rGap - 0.32) * 24) : 18 + Math.floor((rGap - 0.70) * 64));
    cursor = end + gap;
    if (end - i < 2) continue;
    if (i <= botStartIdx + 2 && end >= botStartIdx - 2) continue;

    const segPts = allPts.slice(i, end + 1);
    const pStart = segPts[0];
    const pEnd = segPts[segPts.length - 1];
    const lightBias = 1 - ((pStart[0] / W) * 0.45 + (pStart[1] / H) * 0.35);
    const op = (0.10 + rOp * 0.24) * (0.62 + lightBias * 0.58);
    const peakT = 0.26 + rPeak * 0.48;
    const maxHw = 0.38 + hash1(cursor * 2.71 + 9.1) * 0.34;

    const leftSide = [];
    const rightSide = [];
    const n = segPts.length - 1;
    for (let k = 0; k <= n; k++) {
      const prev = segPts[Math.max(0, k - 1)];
      const next = segPts[Math.min(n, k + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const mag = Math.hypot(dx, dy) || 1;
      const nx = -dy / mag;
      const ny = dx / mag;
      const t = k / n;
      const shape = t < peakT
        ? Math.sin((t / peakT) * (Math.PI * 0.5))
        : Math.sin(((1 - t) / (1 - peakT)) * (Math.PI * 0.5));
      const hw = maxHw * Math.max(0, shape);
      leftSide.push([segPts[k][0] + nx * hw, segPts[k][1] + ny * hw]);
      rightSide.push([segPts[k][0] - nx * hw, segPts[k][1] - ny * hw]);
    }
    let d = 'M ' + leftSide[0][0].toFixed(2) + ' ' + leftSide[0][1].toFixed(2);
    for (let k = 1; k <= n; k++) d += ' L ' + leftSide[k][0].toFixed(2) + ' ' + leftSide[k][1].toFixed(2);
    for (let k = n - 1; k >= 1; k--) d += ' L ' + rightSide[k][0].toFixed(2) + ' ' + rightSide[k][1].toFixed(2);
    d += ' Z';

    const fgId = gid + '-fg' + (glintIdx++);
    const peakPct = Math.round(peakT * 100);
    fiberDefs +=
      '<linearGradient id="' + fgId + '" gradientUnits="userSpaceOnUse" x1="' + pStart[0].toFixed(1) + '" y1="' + pStart[1].toFixed(1) + '" x2="' + pEnd[0].toFixed(1) + '" y2="' + pEnd[1].toFixed(1) + '">' +
        '<stop offset="0%" stop-color="#ebd6b2" stop-opacity="0"/>' +
        '<stop offset="' + peakPct + '%" stop-color="#f2e0c0" stop-opacity="' + op.toFixed(2) + '"/>' +
        '<stop offset="100%" stop-color="#ebd6b2" stop-opacity="0"/>' +
      '</linearGradient>';
    fiberGlints += '<path d="' + d + '" fill="url(#' + fgId + ')"/>';
  }

  return '<svg class="ag-chat-paper-svg" viewBox="0 0 ' + W + ' ' + H + '" fill="none" aria-hidden="true">' +
    '<defs>' +
      '<clipPath id="' + gid + '-clip"><path d="' + paperPath + '"/></clipPath>' +
      '<radialGradient id="' + gid + '-c1" cx="50%" cy="50%" r="50%">' +
        '<stop offset="0%" stop-color="#2e2923" stop-opacity="0.18"/>' +
        '<stop offset="60%" stop-color="#3a342c" stop-opacity="0.07"/>' +
        '<stop offset="100%" stop-color="#3a342c" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<radialGradient id="' + gid + '-c2" cx="50%" cy="50%" r="50%">' +
        '<stop offset="0%" stop-color="#2a2520" stop-opacity="0.16"/>' +
        '<stop offset="62%" stop-color="#363029" stop-opacity="0.06"/>' +
        '<stop offset="100%" stop-color="#363029" stop-opacity="0"/>' +
      '</radialGradient>' +
      fiberDefs +
      '<filter id="' + gid + '-fiber" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">' +
        '<feGaussianBlur stdDeviation="0.45"/>' +
      '</filter>' +
    '</defs>' +
    '<g clip-path="url(#' + gid + '-clip)">' +
      '<ellipse cx="' + (m + 18) + '" cy="' + (m + 16) + '" rx="64" ry="48" fill="url(#' + gid + '-c1)"/>' +
      '<ellipse cx="' + (W - m - 14) + '" cy="' + (m + 20) + '" rx="56" ry="52" fill="url(#' + gid + '-c2)"/>' +
      '<ellipse cx="' + (m + 22) + '" cy="' + (H - m - 16) + '" rx="72" ry="54" fill="url(#' + gid + '-c1)"/>' +
    '</g>' +
    '<g filter="url(#' + gid + '-fiber)">' + fiberGlints + '</g>' +
    '<path d="' + foldPath + '" fill="var(--ag-paper-detail)" fill-opacity="0.12"/>' +
    '<path d="' + foldedEdges + '" stroke="var(--ag-paper-detail)" stroke-opacity="0.24" stroke-width="0.75"/>' +
    '<path d="' + creaseLine + '" stroke="var(--ag-paper-line)" stroke-width="0.75"/>' +
  '</svg>';
}

function getAutumnFrameId(el) {
  if (!el.dataset.agFrameId) el.dataset.agFrameId = String(++autumnFrameUid);
  return el.dataset.agFrameId;
}

function syncAutumnTurnFrame(el, preW, preH) {
  const slot = el.querySelector('.ag-frame-slot');
  if (!slot) return;
  const w = typeof preW === 'number' ? preW : el.offsetWidth;
  const id = getAutumnFrameId(el);
  if (el.hasAttribute('data-gen-indicator')) {
    if (w < 40 || slot.dataset.frameSize === String(w)) return;
    slot.innerHTML =
      '<div class="ag-stream-frame-cap ag-stream-frame-cap--top">' +
        buildAutumnTurnFrameSvg(w, 120, id + '-top', true) +
      '</div>' +
      '<div class="ag-stream-frame-cap ag-stream-frame-cap--bottom">' +
        buildAutumnTurnFrameSvg(w, 120, id + '-bottom', true) +
      '</div>';
    slot.dataset.frameSize = String(w);
    return;
  }
  const h = typeof preH === 'number' ? preH : el.offsetHeight;
  if (w < 40 || h < 40) return;
  const frameSize = w + 'x' + h;
  if (slot.dataset.frameSize === frameSize) return;
  slot.innerHTML = buildAutumnTurnFrameSvg(w, h, id);
  slot.dataset.frameSize = frameSize;
}

function syncAutumnPaper(el, preW, preH) {
  const slot = el.querySelector('.ag-chat-paper-svg-slot');
  if (!slot) return;
  const w = typeof preW === 'number' ? preW : el.offsetWidth;
  const h = typeof preH === 'number' ? preH : el.offsetHeight;
  if (w < 40 || h < 40) return;
  const paperSize = w + 'x' + h;
  if (slot.dataset.paperSize === paperSize) return;
  const id = Number(getAutumnFrameId(el));
  slot.innerHTML = buildAutumnPaperSvg(w, h, id, el.classList.contains('chat-card'));
  slot.dataset.paperSize = paperSize;
  const clipVal = 'url(#agcp' + id + '-clip)';
  const bg = el.querySelector('.ag-chat-paper-bg');
  if (bg) {
    bg.style.webkitClipPath = clipVal;
    bg.style.clipPath = clipVal;
  }
  const head = el.querySelector('.chat-head, .post-bar');
  if (head) {
    head.style.webkitClipPath = clipVal;
    head.style.clipPath = clipVal;
  }
}

function syncAutumnGameFramesForNodes(turns, papers) {
  const turnList = Array.isArray(turns) ? turns : [];
  const paperList = Array.isArray(papers) ? papers : [];
  const turnSizes = turnList.map(function (el) {
    return { el: el, w: el.offsetWidth, h: el.offsetHeight };
  });
  const paperSizes = paperList.map(function (el) {
    return { el: el, w: el.offsetWidth, h: el.offsetHeight };
  });
  turnSizes.forEach(function (item) {
    syncAutumnTurnFrame(item.el, item.w, item.h);
  });
  paperSizes.forEach(function (item) {
    syncAutumnPaper(item.el, item.w, item.h);
  });
  if (autumnGameRo) {
    turnList.forEach(function (el) { autumnGameRo.observe(el); });
    paperList.forEach(function (el) { autumnGameRo.observe(el); });
  }
}

function initAutumnGameFrames() {
  if (appContext.cleanupAutumnGameFrames) appContext.cleanupAutumnGameFrames();
  const turns = Array.from(document.querySelectorAll('.main.autumn-game .turn'));
  const papers = Array.from(document.querySelectorAll('.main.autumn-game .chat-card, .main.autumn-game .post-card'));
  if (!turns.length && !papers.length) return;
  if (typeof ResizeObserver === 'function') {
    autumnGameRo = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) {
        const el = entry.target;
        if (el.classList.contains('turn')) syncAutumnTurnFrame(el);
        else if (el.classList.contains('chat-card') || el.classList.contains('post-card')) syncAutumnPaper(el);
      });
    });
  }
  syncAutumnGameFramesForNodes(turns, papers);
  appContext.cleanupAutumnGameFrames = function () {
    if (autumnGameRo) {
      autumnGameRo.disconnect();
      autumnGameRo = null;
    }
    appContext.cleanupAutumnGameFrames = null;
  };
}

let pendingPlayerChoice = null;
let streamUserScrolled = false;
let streamAutoScrollTop = null;
let isAligningTurnStart = false;

function renderChoiceEcho(choice) {
  return '<div class="choice-echo">' +
    (choice.tag ? '<span class="choice-tag">' + appContext.esc(choice.tag) + '</span>' : '') +
    appContext.esc(choice.text) +
  '</div>';
}

function renderAutumnTurnDecor(round) {
  return '<div class="ag-frame-fill" aria-hidden="true"></div>' +
    '<div class="ag-frame-slot" aria-hidden="true"></div>' +
    '<div class="ag-frame-top"><span class="ag-frame-round"><span class="ag-round-dot" aria-hidden="true"></span><span>第 ' + appContext.esc(round) + ' 回</span><span class="ag-round-dot" aria-hidden="true"></span></span></div>' +
    AG_SIDE_THREAD_SVG;
}

function renderGame() {
  const isAutumnGame = !!appContext.state.lightTheme;
  const startIdx = getVisibleTurnStartIndex();
  const visibleTurns = appContext.state.turns.slice(startIdx);
  return '<main class="main' + (isAutumnGame ? ' autumn-game' : '') + '" id="main">' +
    renderOlderTurnsSentinel(startIdx) +
    visibleTurns.map((turn, offset) => renderTurn(turn, startIdx + offset)).join('') +
    (appContext.state.isGenerating
      ? (pendingPlayerChoice ? '<div class="turn-reply" data-gen-start>' + renderChoiceEcho(pendingPlayerChoice) + '</div>' : '') +
        '<article class="turn" data-gen-indicator>' +
        (isAutumnGame ? renderAutumnTurnDecor(appContext.state.turns.length ? appContext.currentRound() + 1 : 1) : '<div class="card">') +
          '<div class="gen-status-row">' +
            '<div class="hint" id="gen-stream-hint">' +
              '<span id="gen-stream-text">AI 正在生成下一回…</span>' +
              '<span class="gen-dots" id="gen-dots" hidden aria-hidden="true"><i></i><i></i><i></i></span>' +
            '</div>' +
            '<button class="gen-cancel-btn" data-act="gen-cancel">取消生成</button>' +
          '</div>' +
          appContext.renderStreamThinking() +
        (isAutumnGame ? '' : '</div>') +
        '<div class="narrative" id="gen-stream-narrative" hidden></div>' +
        '<div id="gen-stream-pov" hidden></div>' +
        (isAutumnGame && appContext.pendingTurnLyric ? '<div class="turn-lyric">' + renderLyricText(appContext.pendingTurnLyric) + '</div>' : '') +
        '</article>'
      : '') +
  '</main>' + renderFooter();
}

function computeElementStartScrollTop(el, m, sc) {
  if (!el) return 0;
  if (sc === m) {
    const mRect = m.getBoundingClientRect();
    const tRect = el.getBoundingClientRect();
    return Math.max(0, Math.min(
      sc.scrollTop + (tRect.top - mRect.top) - 10,
      sc.scrollHeight - sc.clientHeight
    ));
  }
  const header = document.querySelector('.header');
  const headerH = header ? header.offsetHeight : 0;
  const tRect = el.getBoundingClientRect();
  return Math.max(0, Math.min(
    sc.scrollTop + tRect.top - headerH - 10,
    sc.scrollHeight - sc.clientHeight
  ));
}

function checkStreamUserScrolled(sc) {
  if (!streamUserScrolled && streamAutoScrollTop !== null && sc && Math.abs(sc.scrollTop - streamAutoScrollTop) > 16) {
    streamUserScrolled = true;
  }
  return streamUserScrolled;
}

/* 送出選項後（或思考過程出現／展開、串流增高時）：把新回合開頭對齊畫面頂端，不捲到最底 */
function scrollGameToGenerating(opts) {
  const immediate = !!(opts && opts.immediate);
  const respectUserScroll = !!(opts && opts.respectUserScroll);
  const run = function () {
    syncFooterPadding();
    const m = document.getElementById('main');
    const sc = getGameScroller();
    if (!m || !sc) return;
    if (respectUserScroll && checkStreamUserScrolled(sc)) {
      syncScrollBottomBtn();
      return;
    }
    const el = m.querySelector('[data-gen-start]') || m.querySelector('[data-gen-indicator]');
    sc.scrollTop = el
      ? computeElementStartScrollTop(el, m, sc)
      : Math.max(0, sc.scrollHeight - sc.clientHeight);
    streamAutoScrollTop = sc.scrollTop;
    appContext.lastMainScrollTop = sc.scrollTop;
    syncScrollBottomBtn();
  };
  if (immediate || typeof requestAnimationFrame !== 'function') {
    run();
  } else {
    requestAnimationFrame(function () { requestAnimationFrame(run); });
  }
}

/* 生成完成後：把最新一回（含你剛剛選的那句）的開頭對到畫面頂端 */
function scrollGameToTurnStart(idx) {
  const run = function () {
    const m = document.getElementById('main');
    if (!m) return;
    const el = m.querySelector('[data-turn-idx="' + idx + '"]');
    const sc = getGameScroller();
    if (!sc) return;
    isAligningTurnStart = true;
    sc.scrollTop = computeElementStartScrollTop(el, m, sc);
    appContext.lastMainScrollTop = sc.scrollTop;
    syncScrollBottomBtn();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () { isAligningTurnStart = false; });
    } else {
      isAligningTurnStart = false;
    }
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(function () { requestAnimationFrame(run); });
  } else run();
}

function getLyricsPool() {
  return Array.isArray(window.MAYDAY_LYRICS)
    ? window.MAYDAY_LYRICS.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
    : [];
}

function pickRandomLyric(previous) {
  const list = getLyricsPool().filter((lyric) => lyric !== previous);
  if (!list.length) return '';
  return list[Math.floor(Math.random() * list.length)];
}

function getTurnLyric(turn, i) {
  if (turn && typeof turn.lyric === 'string' && turn.lyric.trim()) return turn.lyric.trim();
  const list = getLyricsPool();
  if (!list.length) return '';
  const seed = Math.abs(Number((turn && turn.id) || 0) + Number((turn && turn.round) || i || 0));
  return list[seed % list.length];
}

function renderLyricText(lyric) {
  return '<span class="lyric-content"><span class="lyric-source">' + appContext.esc(lyric) +
    '</span><span class="lyric-display" aria-hidden="true"></span></span>';
}

function syncLyricLines(lyric) {
  const source = lyric.querySelector('.lyric-source');
  const display = source.nextElementSibling;
  const text = source.firstChild;
  const range = document.createRange();
  range.selectNodeContents(source);
  let centeredText = '';
  if (text && /[,，]/.test(text.data) && range.getClientRects().length > 1) {
    const lines = [];
    let offset = 0;
    let lineStart = 0;
    let lineBox = null;
    for (const char of text.data) {
      range.setStart(text, offset);
      range.setEnd(text, offset + char.length);
      const box = range.getBoundingClientRect();
      if (!/\s/.test(char) && box.width > 0) {
        if (lineBox && box.top > lineBox.top + lineBox.height / 2) {
          lines.push(text.data.slice(lineStart, offset));
          lineStart = offset;
        }
        lineBox = box;
      }
      offset += char.length;
    }
    lines.push(text.data.slice(lineStart));
    const displayLines = lines.map((line) => line.replace(/[\t\n\r\f ]+/g, ' ').trim());
    // 依原本的換行位置逐行置中，行尾省略的逗號不計入寬度。
    let hasWrappedComma = false;
    for (let i = 0; i < displayLines.length - 1; i++) {
      if (/[,，]$/.test(displayLines[i])) {
        displayLines[i] = displayLines[i].slice(0, -1).trimEnd();
        hasWrappedComma = true;
      }
    }
    if (hasWrappedComma) centeredText = displayLines.join('\n');
  }
  if (display.textContent !== centeredText) display.textContent = centeredText;
  source.classList.toggle('lyric-source-measure', !!centeredText);
}

function watchLyricWrap(container) {
  container.querySelectorAll('.save-lyric, .turn-lyric').forEach(function (lyric) {
    if (appContext.lyricWrapObserver) appContext.lyricWrapObserver.observe(lyric);
    else syncLyricLines(lyric);
  });
}

function renderTurn(turn, i) {
  const isEditingChoice = appContext.state.editingChoiceIdx === i && appContext.state.choiceEditDraft.turnId === turn.id;
  let choiceHTML = '';
  let adaptBannerHTML = '';
  if (i === 0) {
    const sc = appContext.getActiveScriptObj();
    const meta = sc && sc.cast && sc.cast.adaptMeta;
    if (meta) {
      const suffix = meta.verdict === 'keep' ? '沿用原版（keep）' : ('已改寫 ' + (meta.changedCount || 5) + ' 位');
      adaptBannerHTML = '<button class="adapt-banner" data-act="open-cast-from-banner">' +
        appContext.icon('wand') +
        '<span class="adapt-banner-text"><strong>AI 判定：</strong>' + appContext.esc(meta.reason) + ' → ' + appContext.esc(suffix) + '</span>' +
        '<span class="adapt-badge">查看／修改</span>' +
      '</button>';
    }
  }
  const sceneParts = [];
  if (turn.time) sceneParts.push(appContext.esc(turn.time));
  if (turn.timeNote) sceneParts.push('（' + appContext.esc(turn.timeNote) + '）');
  if (turn.location) sceneParts.push(appContext.esc(turn.location));

  if (turn.playerChoice) {
    if (isEditingChoice) {
      const opts = Array.isArray(turn.availableChoices) ? turn.availableChoices : [];
      const draft = appContext.state.choiceEditDraft;
      choiceHTML = '<div class="card choice-edit-form">' +
        '<div class="row between">' +
          '<span class="card-title" style="color:var(--bright)">修改第 ' + appContext.esc(turn.round) + ' 回的玩家行動</span>' +
          '<button class="mini-btn" data-act="choice-edit-cancel">' + appContext.icon('close') + '<span>取消</span></button>' +
        '</div>' +
        (opts.length
          ? '<div class="opt-stack">' +
              opts.map((c) =>
                '<button class="opt-row ' + (draft.text === c.text ? 'on' : '') + '" data-act="choice-edit-pick" data-key="' + appContext.esc(c.key) + '" data-text="' + appContext.esc(c.text) + '">' +
                  '<span class="choice-key">' + appContext.esc(c.key) + '</span><span>' + appContext.esc(c.text) + '</span>' +
                '</button>'
              ).join('') +
            '</div>'
          : '<div class="tiny muted">舊紀錄未保留選項</div>') +
        '<textarea class="textarea auto-grow" rows="3" data-min-height="84" data-bind="choiceEditDraft.text" placeholder="想做的事、想說的話…">' + appContext.esc(draft.text) + '</textarea>' +
        '<div class="edit-section">' +
          '<div class="edit-section-head">' +
            '<span class="edit-section-title">給 AI 的指示</span>' +
            '<button type="button" class="mini-btn" data-act="choice-edit-note-add">' + appContext.icon('plus') + '<span>新增指示</span></button>' +
          '</div>' +
          '<div class="hint">' + (Array.isArray(turn.aiNotes) ? '僅套用本回' : '原指示未保留，可重新新增。') + '</div>' +
          draft.aiNotes.map((note, noteIdx) =>
            '<div class="row">' +
              '<textarea class="textarea auto-grow grow" rows="2" data-min-height="48" data-max-height="132" data-bind="choiceEditDraft.aiNotes.' + noteIdx + '" aria-label="第 ' + (noteIdx + 1) + ' 條 AI 指示" placeholder="希望 AI 這一回怎麼寫？">' + appContext.esc(note) + '</textarea>' +
              '<button type="button" class="mini-btn" data-act="choice-edit-note-delete" data-i="' + noteIdx + '" aria-label="刪除第 ' + (noteIdx + 1) + ' 條指示">' + appContext.icon('trash') + '<span>刪除</span></button>' +
            '</div>'
          ).join('') +
        '</div>' +
        '<div class="row" style="justify-content:flex-end;gap:6px">' +
          '<button class="btn" data-act="choice-edit-cancel">取消</button>' +
          '<button class="btn btn-primary" data-act="choice-edit-apply" data-t="' + i + '"' + (appContext.state.isGenerating ? ' disabled' : '') + '>' + appContext.icon('rotate') + '<span>套用並重新生成</span></button>' +
        '</div>' +
      '</div>';
    } else {
      choiceHTML = '<div class="turn-reply" data-turn-idx="' + i + '">' +
        '<button class="mini-btn" data-act="choice-edit-open" data-t="' + i + '" aria-label="修改此回回答並重新生成"' + (appContext.state.isGenerating ? ' disabled' : '') + '>' + appContext.icon('pen') + '</button>' +
        renderChoiceEcho(turn.playerChoice) +
      '</div>';
    }
  }

  const isAutumnGame = !!appContext.state.lightTheme;
  const curtainClass = (appContext.justLaunchedFirstTurn && i === 0) ? ' turn-curtain-in' : '';
  if (curtainClass) appContext.justLaunchedFirstTurn = false;
  const autumnDecor = isAutumnGame ? renderAutumnTurnDecor(turn.round) : '';
  const lyric = turn.isEditing ? '' : getTurnLyric(turn, i);
  return adaptBannerHTML + ((!isEditingChoice && turn.playerChoice) ? choiceHTML : '') +
    '<article class="turn' + curtainClass + '" data-turn-idx="' + i + '">' +
    autumnDecor +
    '<div class="turn-head">' +
      '<div class="turn-head-main">' +
        (isAutumnGame
          ? (sceneParts.length ? '<div class="turn-scene">' + sceneParts.join(' · ') + '</div>' : '<div class="turn-scene"></div>')
          : '<div class="turn-title"><span class="turn-round">第 ' + appContext.esc(turn.round) + ' 回</span></div>') +
        '<div class="turn-actions">' +
        '<button class="mini-btn ' + (turn.isEditing ? 'on' : '') + '" data-act="turn-edit" data-t="' + i + '" aria-label="' + (turn.isEditing ? '完成編輯' : '直接修改此回正文') + '">' +
          appContext.icon(turn.isEditing ? 'check' : 'pen') + '<span>' + (turn.isEditing ? '完成' : '編輯') + '</span>' +
        '</button>' +
        '<button class="mini-btn" data-act="turn-reroll" data-t="' + i + '" aria-label="' + (i === appContext.state.turns.length - 1 ? '重新生成本回' : '回溯並從此回重新生成') + '"' + (appContext.state.isGenerating ? ' disabled' : '') + '>' +
          appContext.icon('rotate') + '<span>重骰</span>' +
        '</button>' +
        '</div>' +
      '</div>' +
      (isAutumnGame ? '' : (sceneParts.length ? '<div class="turn-scene">' + sceneParts.join(' · ') + '</div>' : '')) +
    '</div>' +
    (isEditingChoice ? choiceHTML : '') +
    (turn.reasoning ? renderThinking(turn, i) : '') +
    (turn.isEditing ? renderTurnEditor(turn, i) : renderTurnRead(turn, i)) +
    (lyric ? '<div class="turn-lyric">' + renderLyricText(lyric) + '</div>' : '') +
  '</article>';
}

function renderThinking(turn, i) {
  return '<div class="think">' +
    '<button class="think-head ' + (turn.reasoningCollapsed ? 'collapsed' : '') + '" data-act="reasoning-collapse" data-t="' + i + '">' +
      '<span>' + appContext.icon('wand') + '思考過程</span>' +
      appContext.icon(turn.reasoningCollapsed ? 'chevronDown' : 'chevronUp') +
    '</button>' +
    (turn.reasoningCollapsed ? '' : '<div class="think-body">' + appContext.esc(turn.reasoning) + '</div>') +
  '</div>';
}

function renderTurnRead(turn, i) {
  const body = (turn.blocks || []).map((b) => renderBlock(b)).join('');
  return '<div class="narrative">' + body + '</div>' +
    (appContext.state.showPov ? renderPov(turn, i) : '');
}

function formatChatMeta(meta) {
  if (!meta) return '';
  return String(meta).trim().split(/\s+/).map(appContext.esc).join('<br>');
}

function renderBlock(block) {
  if (!block) return '';
  if (block.type === 'text') return '<p>' + appContext.nl2br(block.content || '') + '</p>';
  if (block.type === 'chat') {
    const msgs = block.messages || [];
    if (!msgs.length) return '';
    const isAutumnGame = !!appContext.state.lightTheme;
    const isGroupChat = /[（(]\d+[）)]/.test(block.channel || '');
    return '<div class="chat-card">' +
      (isAutumnGame ? AG_STATIONERY_DECO : '') +
      '<div class="chat-head">' +
        (isAutumnGame
          ? AG_CHAT_TWIG_L + (isGroupChat ? AG_CHAT_GROUP_IC : AG_CHAT_DM_IC)
          : '<span class="dot"></span>') +
        '<span class="chat-title">' + appContext.esc(block.channel || '訊息紀錄') + '</span>' +
        (isAutumnGame ? AG_CHAT_TWIG_R : '') +
        (block.timeLabel ? '<span class="chat-time">' + appContext.esc(block.timeLabel) + '</span>' : '') +
      '</div>' +
      '<div class="chat-body">' +
        msgs.map((m, mi) => {
          const me = appContext.isPlayerMsg(m);
          const first = mi === 0 || !appContext.sameSender(msgs[mi - 1], m);
          const metaHTML = m.meta ? '<div class="msg-meta">' + formatChatMeta(m.meta) + '</div>' : '';
          return '<div class="msg ' + (me ? 'right ' : '') + (first ? 'first' : '') + '">' +
            (!me && first ? '<div class="msg-name">' + appContext.esc(appContext.msgName(m)) + '</div>' : '') +
            '<div class="msg-row">' +
              (!me ? (first ? appContext.avatarHTML(m) : appContext.avatarHTML(m, 'ghost')) : '') +
              '<div class="msg-bubble-wrap">' +
                '<div class="bubble ' + (me ? 'bubble-me' : 'bubble-other') + '">' + appContext.nl2br(m.text || '') + '</div>' +
                metaHTML +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';
  }
  if (block.type === 'post') return renderPostBlock(block);
  return '';
}

function formatPostBody(text) {
  return appContext.nl2br(text || '').replace(/(^|[\s>])(#[^\s#<]+)/g, '$1<span class="post-tag">$2</span>');
}

function renderPostBlock(block) {
  const app = String(block.app || 'X').trim();
  const isThreads = /threads/i.test(app);
  const isIG = /ig|instagram/i.test(app);
  const isPrivate = !!block.isPrivate;
  const rawAuthor = String(block.author || '匿名').trim();
  const rawHandle = String(block.handle || '').trim();
  const matchedChar = !isPrivate ? (appContext.matchCharacterByName(rawAuthor) || appContext.matchCharacterByName(rawHandle)) : null;
  const matchedMember = matchedChar ? appContext.getMember(matchedChar.id) : null;

  const author = matchedMember ? matchedMember.shortName : rawAuthor;
  const handle = (matchedMember && (isIG || isThreads)) ? matchedMember.socialId : rawHandle;
  const time = String(block.time || '').trim();
  const media = String(block.media || '').trim();
  const comments = Array.isArray(block.comments) ? block.comments : [];
  const stats = Array.isArray(block.stats) ? block.stats : [];

  const ch = matchedChar;
  const authorInitial = author.charAt(0) || '．';
  const plat = isThreads ? 'threads' : (isIG ? 'ig' : 'x');
  const avatarInner = ch ? appContext.avatarImgFor(ch, plat, author, authorInitial) : appContext.esc(authorInitial);

  const IC = {
    x: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11.7 16h4.3L8.3 4H4z"/><path d="M20 4l-6.7 7.6M10.7 12.4L4 20"/></svg>',
    ig: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg>',
    th: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.25 9.25 C9.5 9 10.5 8.5 11.75 8.5 C13 8.5 14.5 9.5 14.25 12.25 C14 15 12.5 15.5 11.25 15.75 C10 16 8.75 15.5 8.5 14 C8.25 12.5 9.75 11.75 12 11.75 C14.25 11.75 16.75 13 16.75 15 C16.75 17.75 13.6 19.5 11.5 19.5 C9.5 19.5 4.25 18.75 4.25 12.25 C4.25 5.75 9.7 4.5 11.5 4.5 C13.5 4.5 16 5.25 17.25 6.75"/></svg>',
    lock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    photo: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-5-5L5 19"/></svg>',
    heart: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7 C13.1 4.9 15.25 4.5 17.25 5 C19.25 5.5 20.75 8.5 19.75 11.25 C18.75 14 15.4 17.45 12 19.25 C8.6 17.45 5.25 14 4.25 11.25 C3.25 8.5 4.75 5.5 6.75 5 C8.75 4.5 10.9 4.9 12 7 Z"/></svg>',
    reply: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M11.8 4 C16.2 4 19.6 7.4 19.6 11.8 C19.6 13.4 19.4 14.6 18.8 15.6 L19.5 19.5 L15.8 18.6 C14.7 19.3 13.4 19.6 11.8 19.6 C7.4 19.6 4 16.2 4 11.8 C4 7.4 7.4 4 11.8 4 Z"/></svg>',
    repost: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M19.25 9.5 C18 6.5 15.25 4.75 12 4.75 C8.75 4.75 6 6.5 4.75 9.5"/><path d="M4.5 5.75 L4.5 9.75 L8 9.75"/><path d="M5 16 C6.5 19 9 20 12 20 C15 20 17.5 19 19 16"/><path d="M16 15.5 L20 15.5 L20 19.25"/></svg>',
    send: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4.25 C10.25 2.75 20.5 9.5 20.25 12 C20.5 14.5 10.25 21.25 7.5 19.75 C4.75 18.5 7 13.8 7.4 12 C7 10.2 4.75 5.5 7.5 4.25 Z"/><path d="M7.4 12 L19.2 12"/></svg>',
    save: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4.75 C7.8 4.75 16.2 4.75 17.5 4.75 C17.5 6.05 17.5 17.55 17.5 18.75 C16.6 19.15 13 16.65 12 16.25 C11 16.65 7.4 19.15 6.5 18.75 C6.5 17.55 6.5 6.05 6.5 4.75 Z"/></svg>'
  };

  function resolveCommentAuthor(c) {
    const raw = String(c.handle || c.user || '路人').trim().replace(/^@/, '');
    const mChar = appContext.matchCharacterByName(raw) || (c.user ? appContext.matchCharacterByName(c.user) : null);
    const mMem = mChar ? appContext.getMember(mChar.id) : null;
    const name = mMem ? ((isIG || isThreads) ? mMem.socialId : mMem.shortName) : raw;
    return { name: name, char: mChar };
  }

  function formatCommentUser(c) {
    return resolveCommentAuthor(c).name;
  }

  if (isThreads) {
    const likes = stats[0] || '';
    const replies = stats[1] || (comments.length ? String(comments.length) : '');
    const reposts = stats[2] || '';
    const shares = stats[3] || '';
    return '<div class="post-card' + (isPrivate ? ' is-private' : '') + '">' +
      (appContext.state.lightTheme ? AG_STATIONERY_DECO : '') +
      '<div class="post-bar"><span class="post-app post-app-threads">' + IC.th + 'Threads</span>' +
        (isPrivate ? '<span class="post-badge">私密</span>' : '') +
      '</div>' +
      '<div class="threads-post">' +
        '<div class="threads-avatar-wrap"><div class="post-avatar" data-initial="' + appContext.esc(authorInitial) + '">' + avatarInner + '</div><span class="threads-avatar-plus">+</span></div>' +
        '<div class="threads-main">' +
          '<div class="threads-head">' +
            '<span class="threads-user">' + appContext.esc(handle ? handle.replace(/^@/, '') : author) + '</span>' +
            (time ? '<span class="threads-time">' + appContext.esc(time) + '</span>' : '') +
            '<span class="threads-more">···</span>' +
          '</div>' +
          (media ? '<div class="post-media">' + IC.photo + '<div><span class="post-media-label">PHOTO</span>' + appContext.nl2br(media) + '</div></div>' : '') +
          '<div class="post-text">' + formatPostBody(block.text) + '</div>' +
          '<div class="threads-actions">' +
            '<span class="threads-act">' + IC.heart + (likes ? '<span>' + appContext.esc(likes) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.reply + (replies ? '<span>' + appContext.esc(replies) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.repost + (reposts ? '<span>' + appContext.esc(reposts) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.send + (shares ? '<span>' + appContext.esc(shares) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.save + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (comments.length
        ? '<div class="threads-replies">' + comments.map(function (c) {
            const resolved = resolveCommentAuthor(c);
            const u = resolved.name;
            const cInitial = (u.charAt(0) || '?').toUpperCase();
            const cAvatar = resolved.char ? appContext.avatarImgFor(resolved.char, plat, u, cInitial) : appContext.esc(cInitial);
            return '<div class="threads-reply">' +
              '<div class="post-avatar" data-initial="' + appContext.esc(cInitial) + '">' + cAvatar + '</div>' +
              '<div class="threads-main">' +
                '<div class="threads-head"><span class="threads-user">' + appContext.esc(u) + '</span>' +
                  (c.time ? '<span class="threads-time">' + appContext.esc(c.time) + '</span>' : '') + '</div>' +
                '<div class="post-text">' + appContext.nl2br(c.text || '') + '</div>' +
              '</div>' +
            '</div>';
          }).join('') + '</div>'
        : '') +
    '</div>';
  }

  const appIcon = isIG ? IC.ig : IC.x;
  const statsHTML = stats.length
    ? '<div class="post-stats">' +
        (isIG
          ? (stats[0] ? '<span class="post-stat">' + IC.heart + appContext.esc(stats[0]) + '</span>' : '') +
            (stats[1] ? '<span class="post-stat">' + IC.reply + appContext.esc(stats[1]) + '</span>' : '')
          : (stats[1] ? '<span class="post-stat">' + IC.reply + appContext.esc(stats[1]) + '</span>' : '') +
            (stats[2] ? '<span class="post-stat">' + IC.repost + appContext.esc(stats[2]) + '</span>' : '') +
            (stats[0] ? '<span class="post-stat">' + IC.heart + appContext.esc(stats[0]) + '</span>' : '')) +
      '</div>'
    : '';

  return '<div class="post-card' + (isPrivate ? ' is-private' : '') + '">' +
    (appContext.state.lightTheme ? AG_STATIONERY_DECO : '') +
    '<div class="post-bar">' +
      '<span class="post-app">' + appIcon + appContext.esc(app) + '</span>' +
      (isPrivate ? '<span class="post-badge">私密小號</span>' : '') +
      (time ? '<span class="post-time">' + appContext.esc(time) + '</span>' : '') +
    '</div>' +
    '<div class="post-body">' +
      '<div class="post-author-row">' +
        '<div class="post-avatar" data-initial="' + appContext.esc(authorInitial) + '">' + avatarInner + '</div>' +
        '<div class="post-author-meta">' +
          '<div class="post-author-name"><span>' + appContext.esc(isIG && handle ? handle.replace(/^@/, '') : author) + '</span>' +
            (isPrivate ? '<span class="post-lock" aria-label="鎖定帳號">' + IC.lock + '</span>' : '') +
          '</div>' +
          (!isIG && handle ? '<div class="post-handle">' + appContext.esc(handle) + '</div>' : '') +
        '</div>' +
      '</div>' +
      (media ? '<div class="post-media">' + IC.photo + '<div><span class="post-media-label">PHOTO</span>' + appContext.nl2br(media) + '</div></div>' : '') +
      (block.text ? '<div class="post-text">' + formatPostBody(block.text) + '</div>' : '') +
      statsHTML +
    '</div>' +
    (comments.length
      ? '<div class="post-comments">' + comments.map(function (c) {
          return '<div class="post-comment">' +
            '<span class="post-comment-user">' + appContext.esc(formatCommentUser(c)) + '</span>' +
            '<span class="post-comment-body">' + appContext.nl2br(c.text || '') + '</span>' +
            (c.time ? '<span class="post-comment-time">' + appContext.esc(c.time) + '</span>' : '') +
          '</div>';
        }).join('') + '</div>'
      : '') +
  '</div>';
}

function renderPov(turn, i) {
  if (!appContext.state.showPov) return '';
  const povs = appContext.getTurnPovs(turn);
  if (!povs.length) return '';
  const collapsed = !!turn.povCollapsed;
  const activeIdx = Math.min(Math.max(0, Number(turn.activePovIdx) || 0), povs.length - 1);
  const current = povs[activeIdx];
  const curMember = appContext.getMember(current.charId);
  const headerTitle = povs.length === 1
    ? (curMember ? '【' + curMember.shortName + '視角】' : (current.title || '【男主視角】'))
    : '男主視角（' + povs.map(function (p) {
        const m = appContext.getMember(p.charId);
        return m ? m.shortName : String(p.title || '角色').replace(/^【|】$/g, '').replace(/視角$/, '');
      }).join('・') + '）';
  const tabsHTML = povs.length > 1
    ? '<div class="pov-tabs">' + povs.map(function (p, idx) {
        const m = appContext.getMember(p.charId);
        const label = m ? m.shortName : String(p.title || ('視角 ' + (idx + 1))).replace(/^【|】$/g, '').replace(/視角$/, '');
        const colorStyle = m && m.color ? ' style="--tab-color:' + appContext.esc(m.color) + '"' : '';
        return '<button class="pov-tab' + (idx === activeIdx ? ' on' : '') + '"' + colorStyle +
          ' data-act="pov-tab" data-t="' + i + '" data-pov-idx="' + idx + '">' +
          '<span class="dot"></span><span>' + appContext.esc(label) + '</span></button>';
      }).join('') + '</div>'
    : '';
  const bodyHTML =
    '<div class="pov-collapse-wrap' + (collapsed ? ' is-collapsed' : '') + '">' +
      '<div class="pov-collapse-inner">' +
        tabsHTML +
        '<div class="pov-body">' +
          (current.paragraphs || []).map(function (p) { return '<p>' + appContext.nl2br(p) + '</p>'; }).join('') +
        '</div>' +
      '</div>' +
    '</div>';
  return '<div class="pov">' +
    '<button class="pov-head ' + (collapsed ? 'collapsed' : '') + '" data-act="pov-collapse" data-t="' + i + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '">' +
      '<span>' + appContext.icon('eye') + '<span>' + appContext.esc(headerTitle) + '</span></span>' +
      (appContext.state.lightTheme
        ? '<span class="ag-pov-right">' + appContext.AG_LEAF_SVG + appContext.icon('chevronDown') + '</span>'
        : appContext.icon('chevronDown')) +
    '</button>' +
    bodyHTML +
  '</div>';
}

/* ---------- turn editor ---------- */
function startEditTurn(i) {
  const turn = appContext.state.turns[i];
  if (!turn) return;
  const blocks = [];
  (turn.blocks || []).forEach((b) => {
    if (!b) return;
    if (b.type === 'chat') {
      blocks.push({
        type: 'chat',
        channel: b.channel || '訊息紀錄',
        timeLabel: b.timeLabel || '',
        messages: (b.messages || []).map((m) => {
          const c = appContext.resolveChar(m);
          return {
            characterId: (c && c.id) || m.characterId || ('custom:' + (m.sender || '角色')),
            fallbackName: (c && c.name) || m.sender || '角色',
            text: m.text || '',
            meta: m.meta || ''
          };
        })
      });
    } else if (b.type === 'post') {
      blocks.push({
        type: 'post',
        app: b.app || 'X',
        author: b.author || '匿名',
        handle: b.handle || '',
        time: b.time || '',
        isPrivate: !!b.isPrivate,
        media: b.media || '',
        stats: Array.isArray(b.stats) ? appContext.clone(b.stats) : [],
        text: b.text || '',
        commentsText: (b.comments || []).map(function (c) {
          return (c.user || '路人') + (c.time ? '（' + c.time + '）' : '') + '：' + (c.text || '');
        }).join('\n')
      });
    } else {
      const text = b.content || '';
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'text') {
        last.content = last.content ? (last.content + '\n\n' + text) : text;
      } else {
        blocks.push({ type: 'text', content: text });
      }
    }
  });
  if (!blocks.length) blocks.push({ type: 'text', content: '' });

  const existingPovs = appContext.getTurnPovs(turn);
  turn.editBuffer = {
    blocks: blocks,
    povs: existingPovs.map(function (p) {
      return {
        charId: p.charId || '',
        title: p.title || appContext.defaultPovTitle(),
        text: (p.paragraphs || []).join('\n\n')
      };
    })
  };
  turn.isEditing = true;
}

function saveEditTurn(i) {
  const turn = appContext.state.turns[i];
  if (!turn || !turn.editBuffer) return;
  const buf = turn.editBuffer;
  const newBlocks = [];

  (buf.blocks || []).forEach((b) => {
    if (!b) return;
    if (b.type === 'text') {
      String(b.content || '').split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)
        .forEach((p) => newBlocks.push({ type: 'text', content: p }));
      return;
    }
    if (b.type === 'chat') {
      const cleaned = (b.messages || []).filter((m) => m.text && m.text.trim()).map((m) => {
        const c = appContext.findChar(m.characterId);
        const out = {
          characterId: c ? c.id : m.characterId,
          sender: c ? c.name : (m.fallbackName || '角色'),
          text: m.text.trim()
        };
        if (m.meta) out.meta = m.meta;
        return out;
      });
      if (cleaned.length) {
        const chatBlock = { type: 'chat', channel: (b.channel || '').trim() || '訊息紀錄', messages: cleaned };
        if (b.timeLabel) chatBlock.timeLabel = b.timeLabel;
        newBlocks.push(chatBlock);
      }
    }
    if (b.type === 'post') {
      const txt = String(b.text || '').trim();
      const med = String(b.media || '').trim();
      if (txt || med) {
        newBlocks.push({
          type: 'post',
          app: (b.app || 'X').trim(),
          author: (b.author || '匿名').trim(),
          handle: (b.handle || '').trim(),
          time: (b.time || '').trim(),
          isPrivate: !!b.isPrivate,
          media: med,
          stats: Array.isArray(b.stats) ? appContext.clone(b.stats) : [],
          text: txt,
          comments: appContext.parsePostCommentsText(b.commentsText)
        });
      }
    }
  });

  turn.blocks = newBlocks;
  const savedPovs = (buf.povs || []).map(function (p) {
    const paragraphs = String(p && p.text || '').split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!paragraphs.length) return null;
    const title = (p.title || '').trim() || appContext.defaultPovTitle();
    const charId = p.charId || appContext.inferMemberIdFromTitle(title) || ((appContext.state.activeProtagonistIds && appContext.state.activeProtagonistIds[0]) || '');
    return { charId: charId, title: title, paragraphs: paragraphs };
  }).filter(Boolean);

  if (savedPovs.length) {
    turn.povs = savedPovs;
    turn.povTitle = savedPovs[0].title;
    turn.pov = savedPovs[0].paragraphs;
    if ((turn.activePovIdx || 0) >= savedPovs.length) turn.activePovIdx = 0;
  } else {
    turn.povs = [];
    turn.pov = [];
    turn.povTitle = '';
    turn.activePovIdx = 0;
  }
  turn.isEditing = false;
  turn.editBuffer = null;
  appContext.upsertAutoSave();
  appContext.saveSoon();
  appContext.showToast('已更新本回正文、聊天室與視角內容');
}

function renderTurnEditor(turn, i) {
  const buf = turn.editBuffer;
  if (!buf) return '';
  const base = 'turns.' + i + '.editBuffer';
  const blocks = buf.blocks || [];

  const povs = Array.isArray(buf.povs) ? buf.povs : [];

  return '<div class="edit-panel">' +
    '<div class="edit-head">' +
      '<span>' + appContext.icon('pen') + '單回合完整編輯（依原始順序保留區塊）</span>' +
      '<span class="muted tiny">第 ' + appContext.esc(turn.round) + ' 回</span>' +
    '</div>' +
    (blocks.length === 0
      ? '<div class="empty">尚無內容</div>'
      : blocks.map((b, bi) => {
      const bPath = base + '.blocks.' + bi;
      const moveBtns =
        '<span class="row" role="group" aria-label="區塊操作" style="gap:4px">' +
          '<button class="mini-btn" data-act="block-move" data-t="' + i + '" data-b="' + bi + '" data-dir="-1"' + (bi === 0 ? ' disabled' : '') + ' aria-label="上移">↑</button>' +
          '<button class="mini-btn" data-act="block-move" data-t="' + i + '" data-b="' + bi + '" data-dir="1"' + (bi === blocks.length - 1 ? ' disabled' : '') + ' aria-label="下移">↓</button>' +
          '<button class="icon-del" data-act="block-del" data-t="' + i + '" data-b="' + bi + '" aria-label="刪除此區塊">' + appContext.icon('trash') + '</button>' +
        '</span>';
      if (b.type === 'chat') {
        return '<div class="edit-section">' +
          '<div class="edit-section-head">' +
            '<span class="edit-section-title">' + appContext.icon('comment') + '聊天室區塊 #' + (bi + 1) + '</span>' +
            '<span class="row" style="gap:4px">' +
              '<button class="btn" data-act="msg-add" data-t="' + i + '" data-b="' + bi + '">' + appContext.icon('plus') + '<span>新增訊息</span></button>' +
              moveBtns +
            '</span>' +
          '</div>' +
          '<div class="row" style="gap:6px">' +
            '<div class="field grow"><input class="input" data-bind="' + bPath + '.channel" placeholder="聊天室／對象標題" value="' + appContext.esc(b.channel) + '"></div>' +
            '<div class="field" style="width:110px"><input class="input" data-bind="' + bPath + '.timeLabel" placeholder="時間" value="' + appContext.esc(b.timeLabel) + '"></div>' +
          '</div>' +
          ((b.messages || []).length === 0
            ? '<div class="empty">此聊天室目前無訊息，儲存時將自動移除。</div>'
            : b.messages.map((m, mi) => renderMessageEditor(m, i, bi, mi)).join('')) +
        '</div>';
      }
      if (b.type === 'post') {
        const appVal = b.app || 'X';
        return '<div class="edit-section">' +
          '<div class="edit-section-head">' +
            '<span class="edit-section-title">' + appContext.icon('comment') + '社交媒體貼文 #' + (bi + 1) + '</span>' +
            '<span class="row" style="gap:6px">' +
              '<select class="select-mini" data-bind="' + bPath + '.app">' +
                '<option value="X"' + (appVal === 'X' ? ' selected' : '') + '>X</option>' +
                '<option value="IG"' + (appVal === 'IG' ? ' selected' : '') + '>IG</option>' +
                '<option value="Threads"' + (appVal === 'Threads' ? ' selected' : '') + '>Threads</option>' +
              '</select>' +
              moveBtns +
            '</span>' +
          '</div>' +
          '<div class="row" style="gap:6px">' +
            '<div class="field grow"><input class="input" data-bind="' + bPath + '.author" placeholder="作者名稱" value="' + appContext.esc(b.author) + '"></div>' +
            '<div class="field" style="width:110px"><input class="input" data-bind="' + bPath + '.time" placeholder="時間" value="' + appContext.esc(b.time) + '"></div>' +
          '</div>' +
          '<div class="field"><textarea class="textarea auto-grow" rows="3" data-bind="' + bPath + '.text" placeholder="貼文正文...">' + appContext.esc(b.text) + '</textarea></div>' +
          '<div class="field"><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + bPath + '.media" placeholder="圖片描述（選填）">' + appContext.esc(b.media) + '</textarea></div>' +
          '<div class="field"><textarea class="textarea auto-grow" rows="2" data-bind="' + bPath + '.commentsText" placeholder="留言（每行一則，格式：名字（時間）：內容）">' + appContext.esc(b.commentsText) + '</textarea></div>' +
        '</div>';
      }
      const lineCount = String(b.content || '').split('\n').length;
      const textRows = Math.min(18, Math.max(5, lineCount + 1));
      return '<div class="edit-section">' +
        '<div class="edit-section-head">' +
          '<span class="edit-section-title">' + appContext.icon('fileText') + '正文區塊 #' + (bi + 1) + '</span>' +
          moveBtns +
        '</div>' +
        '<div class="field"><textarea class="textarea auto-grow" rows="' + textRows + '" data-bind="' + bPath + '.content" placeholder="正文（空行分段）">' + appContext.esc(b.content) + '</textarea></div>' +
      '</div>';
    }).join('')) +
    '<div class="edit-add-bar">' +
      '<span class="tiny muted">新增區塊：</span>' +
      '<button class="btn" data-act="block-add" data-t="' + i + '" data-type="text">' + appContext.icon('plus') + '<span>正文</span></button>' +
      '<button class="btn" data-act="block-add" data-t="' + i + '" data-type="chat">' + appContext.icon('plus') + '<span>聊天室</span></button>' +
      '<button class="btn" data-act="block-add" data-t="' + i + '" data-type="post">' + appContext.icon('plus') + '<span>社群貼文</span></button>' +
    '</div>' +
    '<div class="edit-section">' +
      '<div class="edit-section-head">' +
        '<span class="edit-section-title">' + appContext.icon('eye') + '角色視角卡片</span>' +
        '<button class="btn" data-act="pov-add" data-t="' + i + '">' + appContext.icon('plus') + '<span>新增視角</span></button>' +
      '</div>' +
      (povs.length === 0
        ? '<div class="hint tiny">尚無角色視角</div>'
        : povs.map(function (p, pi) {
            const pPath = base + '.povs.' + pi;
            return '<div class="edit-pov-item">' +
              '<div class="row between" style="gap:8px">' +
                '<span class="tiny muted">視角 #' + (pi + 1) + '</span>' +
                '<button class="icon-del" data-act="pov-remove" data-t="' + i + '" data-p="' + pi + '" aria-label="移除此視角">' + appContext.icon('trash') + '</button>' +
              '</div>' +
              '<div class="field"><input class="input" data-bind="' + pPath + '.title" placeholder="視角標題（例：【怪獸視角】）" value="' + appContext.esc(p.title) + '"></div>' +
              '<div class="field"><textarea class="textarea auto-grow" rows="4" data-bind="' + pPath + '.text" placeholder="內心獨白（空行分段）">' + appContext.esc(p.text) + '</textarea></div>' +
            '</div>';
          }).join('')) +
    '</div>' +
    '<div class="row" style="justify-content:flex-end;padding-top:4px">' +
      '<button class="btn" data-act="turn-cancel" data-t="' + i + '">取消</button>' +
      '<button class="btn btn-primary" data-act="turn-save" data-t="' + i + '">儲存修改</button>' +
    '</div>' +
  '</div>';
}

function renderMessageEditor(m, ti, bi, mi) {
  const base = 'turns.' + ti + '.editBuffer.blocks.' + bi + '.messages.' + mi;
  const c = appContext.findChar(m.characterId);
  const me = c ? !!c.isPlayer : false;
  const known = !!c;
  return '<div class="editor-msg">' +
    '<div class="editor-msg-top">' +
      '<select class="select-mini" data-act="msg-char" data-t="' + ti + '" data-b="' + bi + '" data-m="' + mi + '">' +
        appContext.getScriptCharacters(appContext.getActiveScriptObj(), true).map((ch) =>
          '<option value="' + appContext.esc(ch.id) + '"' + (ch.id === m.characterId ? ' selected' : '') + '>' +
            appContext.esc(ch.name) + (ch.isPlayer ? '（我方・靠右）' : '（對方・靠左）') +
          '</option>'
        ).join('') +
        (!known ? '<option value="' + appContext.esc(m.characterId) + '" selected>' + appContext.esc(m.fallbackName || '未命名角色') + '（自訂・靠左）</option>' : '') +
      '</select>' +
      '<span class="badge ' + (me ? 'me' : '') + '">' + (me ? '靠右發送' : '靠左接收') + '</span>' +
      '<button class="icon-del" data-act="msg-del" data-t="' + ti + '" data-b="' + bi + '" data-m="' + mi + '" aria-label="刪除此則訊息">' + appContext.icon('trash') + '</button>' +
    '</div>' +
    '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.text" placeholder="訊息內容">' + appContext.esc(m.text) + '</textarea>' +
  '</div>';
}

/* ---------- footer ---------- */
const GENERAL_CHOICES = [
  { key: 'A', text: '順其自然，讓事情繼續發展' },
  { key: 'B', text: '保持觀望，暫時不做決定' },
  { key: 'C', text: '主動出擊，掌握當下的主導權' },
  { key: 'D', text: '換個方向，打破目前的局面' }
];

// 顯示、送出和回頭編輯都使用同一份清單，不改寫原回合的 AI 回覆。
function currentStoryChoices() {
  const { choices, turns, isGenerating } = appContext.state;
  if (Array.isArray(choices) && choices.length) return choices;
  return !isGenerating && turns.length ? GENERAL_CHOICES : [];
}

function renderChoicesList(cls, busy) {
  const list = currentStoryChoices();
  if (!list.length) return '';
  const sel = appContext.state.selectedChoiceKeys || [];
  const isAutumnGame = !!appContext.state.lightTheme;
  return '<div class="' + cls + '">' + list.map((c) => {
    const isSel = sel.indexOf(c.key) >= 0;
    return '<div class="choice-row ' + (isSel ? 'selected' : '') + '">' +
      '<button class="choice-btn" data-act="choice" data-key="' + appContext.esc(c.key) + '"' + busy + '>' +
        '<span class="choice-key">' + appContext.esc(c.key) + '</span>' +
        (isAutumnGame ? '<span class="ag-choice-star" aria-hidden="true">✦</span>' : '') +
        '<span class="choice-text">' + appContext.esc(c.text) + '</span>' +
      '</button>' +
      '<button class="choice-check" data-act="choice-toggle" data-key="' + appContext.esc(c.key) + '" aria-pressed="' + (isSel ? 'true' : 'false') + '"' + busy + '>' +
        '<span class="check-box">' + appContext.icon('check') + '</span>' +
        '<span class="choice-check-label">多選</span>' +
      '</button>' +
    '</div>';
  }).join('') + '</div>';
}

function renderFooter() {
  const busy = appContext.state.isGenerating ? ' disabled' : '';
  const sel = appContext.state.selectedChoiceKeys || [];
  const showFooterChoices = !!appContext.state.choicesExpanded;
  const placeholder = appContext.state.isGenerating
    ? 'AI 生成中…'
    : (sel.length
        ? '已勾選 ' + sel.join('、') + '，可補充或直接送出'
        : (appContext.state.lightTheme ? '寫下此刻的行動或心聲…' : '輸入行動或台詞…'));

  const aiNoteEntries = Array.isArray(appContext.aiNoteState.entries) ? appContext.aiNoteState.entries : [];
  const aiNoteActive = aiNoteEntries.length > 0;
  const aiNoteRoundCount = getAiNoteRoundCount(aiNoteEntries);
  const aiNoteLabel = aiNoteRoundCount > 0 ? '告訴 AI · ' + aiNoteRoundCount : '告訴 AI';

  const isAutumnGame = !!appContext.state.lightTheme;
  return '<footer class="footer' + (showFooterChoices ? ' expanded' : '') + (appContext.state.isGenerating ? ' is-busy' : '') + (isAutumnGame ? ' autumn-game-footer' : '') + '">' +
    '<div class="footer-head" data-act="choices-toggle">' +
      '<button class="footer-toggle" data-act="choices-toggle">' +
        (isAutumnGame ? '<span class="ag-star" aria-hidden="true">✦</span>' : '<span class="dot"></span>') +
        '<span>選擇你的行動</span>' +
      '</button>' +
      (isAutumnGame ? '<span class="ag-footer-ornament" aria-hidden="true">' + appContext.AG_LEAF_SVG + '</span>' : '') +
      '<button class="mini-btn" data-act="choices-toggle">' + appContext.icon(showFooterChoices ? 'chevronDown' : 'chevronUp') + '</button>' +
    '</div>' +
    '<div class="choices-drawer" id="footer-choices-drawer">' +
      '<div class="choices-drawer-inner">' +
        renderChoicesList('choices', busy) +
      '</div>' +
    '</div>' +
    '<div class="free-row">' +
      '<div class="ai-note-anchor">' +
        '<button type="button" id="aiNoteToggleBtn" class="btn ai-note-btn' + (aiNoteActive ? ' active' : '') + '" data-act="ai-note-toggle" aria-haspopup="dialog" aria-expanded="' + (appContext.aiNoteState.open ? 'true' : 'false') + '">' +
          '<span class="ai-note-dot" id="aiNoteDot" aria-hidden="true"></span>' +
          '<span id="aiNoteBtnLabel">' + aiNoteLabel + '</span>' +
        '</button>' +
        '<div id="aiNotePopover" class="card ai-note-popover' + (appContext.aiNoteState.open ? '' : ' hidden') + '" role="dialog" aria-label="給 AI 的指示">' +
          aiNotePopoverHTML() +
        '</div>' +
      '</div>' +
      '<textarea class="free-input auto-grow" id="free-input" rows="1" data-max-height="132" data-bind="freeText" placeholder="' + appContext.esc(placeholder) + '"' + busy + '>' + appContext.esc(appContext.state.freeText) + '</textarea>' +
      '<button class="free-send" data-act="free-send" aria-label="送出"' + busy + '>' + appContext.icon('send') + '</button>' +
    '</div>' +
  '</footer>' +
  '<button type="button" class="scroll-bottom-btn' + (isAutumnGame ? ' autumn-scroll-bottom-btn' : '') + '" id="scroll-bottom-btn" data-act="scroll-to-bottom" aria-label="回到最底端">' +
    '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></svg>' +
  '</button>';
}

/* ---------- 「告訴 AI」互動：不重畫整個畫面，保留輸入焦點與游標 ---------- */
function aiNoteModeSwitchHTML(scope, mode) {
  const once = mode !== 'always';
  const act = scope === 'edit' ? 'ai-note-edit-mode' : 'ai-note-mode';
  const label = scope === 'edit' ? '編輯指示的套用範圍' : '新指示的套用範圍';
  return '<div class="seg-ctrl ai-note-mode-switch" data-note-scope="' + scope + '" role="group" aria-label="' + label + '">' +
    '<button type="button" class="seg-btn' + (once ? ' on' : '') + '" data-act="' + act + '" data-mode="once" aria-pressed="' + (once ? 'true' : 'false') + '">僅限下一輪</button>' +
    '<button type="button" class="seg-btn' + (once ? '' : ' on') + '" data-act="' + act + '" data-mode="always" aria-pressed="' + (once ? 'false' : 'true') + '">每輪持續</button>' +
  '</div>';
}

function aiNoteEntryHTML(entry) {
  if (!entry) return '';
  if (appContext.aiNoteState.editingId === entry.id) {
    return '<div class="ai-note-item editing" data-note-id="' + appContext.esc(entry.id) + '">' +
      '<div class="ai-note-edit-top">' +
        '<span class="ai-note-edit-label">編輯指示</span>' +
        aiNoteModeSwitchHTML('edit', appContext.aiNoteState.editMode) +
      '</div>' +
      '<textarea id="aiNoteEditInput" class="ai-note-textarea ai-note-edit-input auto-grow" rows="2" data-max-height="160" aria-label="編輯指示" placeholder="指示內容">' + appContext.esc(appContext.aiNoteState.editText) + '</textarea>' +
      '<div class="ai-note-edit-actions">' +
        '<button type="button" class="btn ai-note-mini-btn" data-act="ai-note-edit-cancel">取消</button>' +
        '<button type="button" class="btn btn-primary ai-note-mini-btn" data-act="ai-note-edit-save" data-id="' + appContext.esc(entry.id) + '">儲存</button>' +
      '</div>' +
    '</div>';
  }
  const isAlways = entry.mode === 'always';
  return '<div class="ai-note-item" data-note-id="' + appContext.esc(entry.id) + '">' +
    '<span class="ai-note-tag ' + (isAlways ? 'always' : 'once') + '">' + (isAlways ? '每輪' : '下一輪') + '</span>' +
    '<span class="ai-note-item-text">' + appContext.esc(entry.text) + '</span>' +
    '<button type="button" class="ai-note-item-act" data-act="ai-note-edit" data-id="' + appContext.esc(entry.id) + '">編輯</button>' +
    '<button type="button" class="ai-note-item-del" data-act="ai-note-delete" data-id="' + appContext.esc(entry.id) + '" aria-label="刪除這則指示">×</button>' +
  '</div>';
}

function aiNotePopoverHTML() {
  const entries = Array.isArray(appContext.aiNoteState.entries) ? appContext.aiNoteState.entries : [];
  return '<div class="ai-note-header">' +
      '<span class="ai-note-title">給 AI 的指示</span>' +
      aiNoteModeSwitchHTML('draft', appContext.aiNoteState.draftMode) +
    '</div>' +
    '<div class="ai-note-compose">' +
      '<textarea id="aiNoteInput" class="ai-note-textarea ai-note-draft auto-grow" rows="2" data-max-height="160" aria-label="新的 AI 指示" placeholder="指示內容">' + appContext.esc(appContext.aiNoteState.draftText) + '</textarea>' +
      '<button type="button" class="btn btn-primary ai-note-add-btn" data-act="ai-note-add">新增</button>' +
    '</div>' +
    '<div class="ai-note-list" id="aiNoteList">' +
      (entries.length
        ? entries.map(aiNoteEntryHTML).join('')
        : '<div class="ai-note-empty">Enter 可新增指示</div>') +
    '</div>' +
    (entries.length
      ? '<div class="ai-note-footer"><button type="button" class="btn ai-note-clear-all" data-act="ai-note-clear">全部清除</button></div>'
      : '');
}

function isTouchPrimaryDevice() {
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
  } catch (err) { /* ignore */ }
  return false;
}

function focusAiNoteInput() {
  if (isTouchPrimaryDevice()) return;
  setTimeout(function () {
    const el = document.getElementById('aiNoteInput');
    if (!el) return;
    el.focus();
    try {
      const end = el.value.length;
      el.setSelectionRange(end, end);
    } catch (err) { /* ignore */ }
  }, 0);
}

function focusAiNoteEditInput() {
  if (isTouchPrimaryDevice()) return;
  setTimeout(function () {
    const el = document.getElementById('aiNoteEditInput');
    if (!el) return;
    el.focus();
    try {
      const end = el.value.length;
      el.setSelectionRange(end, end);
    } catch (err) { /* ignore */ }
  }, 0);
}

function getAiNoteRoundCount(entries) {
  return (Array.isArray(entries) ? entries : []).filter(function (e) {
    return e && (e.mode !== 'always' || e.addedThisRound === true);
  }).length;
}

function syncAiNoteUI() {
  const entries = Array.isArray(appContext.aiNoteState.entries) ? appContext.aiNoteState.entries : [];
  const active = entries.length > 0;
  const roundCount = getAiNoteRoundCount(entries);

  const btn = document.getElementById('aiNoteToggleBtn');
  if (btn) {
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-expanded', appContext.aiNoteState.open ? 'true' : 'false');
  }
  const label = document.getElementById('aiNoteBtnLabel');
  if (label) label.textContent = roundCount > 0 ? ('告訴 AI · ' + roundCount) : '告訴 AI';

  const popover = document.getElementById('aiNotePopover');
  if (popover) popover.classList.toggle('hidden', !appContext.aiNoteState.open);

  document.querySelectorAll('#aiNotePopover .ai-note-mode-switch[data-note-scope]').forEach(function (group) {
    const scope = group.getAttribute('data-note-scope');
    const mode = scope === 'edit' ? appContext.aiNoteState.editMode : appContext.aiNoteState.draftMode;
    group.querySelectorAll('[data-mode]').forEach(function (el) {
      const on = (el.getAttribute('data-mode') === 'always') === (mode === 'always');
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });

  const input = document.getElementById('aiNoteInput');
  const draft = String(appContext.aiNoteState.draftText || '');
  if (input && input.value !== draft) input.value = draft;
}

function refreshAiNotePopover() {
  const popover = document.getElementById('aiNotePopover');
  if (popover) popover.innerHTML = aiNotePopoverHTML();
  syncAiNoteUI();
}

function setAiNoteOpen(open) {
  appContext.aiNoteState.open = !!open;
  if (!appContext.aiNoteState.open) {
    appContext.aiNoteState.editingId = '';
    appContext.aiNoteState.editText = '';
  }
  refreshAiNotePopover();
  if (appContext.aiNoteState.open) focusAiNoteInput();
}

function setAiNoteMode(mode) {
  appContext.aiNoteState.draftMode = mode === 'always' ? 'always' : 'once';
  syncAiNoteUI();
}

function addAiNoteEntry() {
  const input = document.getElementById('aiNoteInput');
  const text = String(input ? input.value : appContext.aiNoteState.draftText || '').trim();
  if (!text) return;
  appContext.aiNoteState.entries.push({
    id: appContext.newAiNoteId(),
    text: text,
    mode: appContext.aiNoteState.draftMode === 'always' ? 'always' : 'once',
    addedThisRound: true
  });
  appContext.aiNoteState.draftText = '';
  appContext.saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

function aiNoteEntryById(id) {
  return (appContext.aiNoteState.entries || []).find(function (e) { return e && e.id === id; }) || null;
}

function deleteAiNoteEntry(id) {
  if (!id) return;
  appContext.aiNoteState.entries = (appContext.aiNoteState.entries || []).filter(function (e) { return e && e.id !== id; });
  if (appContext.aiNoteState.editingId === id) {
    appContext.aiNoteState.editingId = '';
    appContext.aiNoteState.editText = '';
  }
  appContext.saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

function clearAllAiNoteEntries() {
  appContext.aiNoteState.entries = [];
  appContext.aiNoteState.editingId = '';
  appContext.aiNoteState.editText = '';
  appContext.saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

function beginAiNoteEdit(id) {
  const entry = aiNoteEntryById(id);
  if (!entry) return;
  appContext.aiNoteState.editingId = entry.id;
  appContext.aiNoteState.editText = entry.text;
  appContext.aiNoteState.editMode = entry.mode;
  refreshAiNotePopover();
  focusAiNoteEditInput();
}

function cancelAiNoteEdit() {
  appContext.aiNoteState.editingId = '';
  appContext.aiNoteState.editText = '';
  refreshAiNotePopover();
  focusAiNoteInput();
}

function setAiNoteEditMode(mode) {
  appContext.aiNoteState.editMode = mode === 'always' ? 'always' : 'once';
  syncAiNoteUI();
}

function saveAiNoteEdit() {
  const entry = aiNoteEntryById(appContext.aiNoteState.editingId);
  if (!entry) {
    cancelAiNoteEdit();
    return;
  }
  const input = document.getElementById('aiNoteEditInput');
  const text = String(input ? input.value : appContext.aiNoteState.editText || '').trim();
  if (!text) {
    appContext.showToast('請先輸入指示內容');
    return;
  }
  entry.text = text;
  entry.mode = appContext.aiNoteState.editMode === 'always' ? 'always' : 'once';
  appContext.aiNoteState.editingId = '';
  appContext.aiNoteState.editText = '';
  appContext.saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

/* 回合送出後：消耗「僅限下一輪」的指示；「每輪持續」保留，但標記為非本輪新增（不再計入按鈕數字）。 */
function consumeAiNoteOnceEntries(sentEntries) {
  const onceIds = {};
  const sentIds = {};
  (sentEntries || []).forEach(function (e) {
    if (!e || !e.id) return;
    sentIds[e.id] = true;
    if (e.mode === 'once') onceIds[e.id] = true;
  });
  if (!Object.keys(sentIds).length) return;
  let changed = false;
  const nextEntries = [];
  (appContext.aiNoteState.entries || []).forEach(function (e) {
    if (!e) return;
    if (e.mode === 'once' && onceIds[e.id]) {
      changed = true;
      return;
    }
    if (e.mode === 'always' && sentIds[e.id] && e.addedThisRound) {
      e.addedThisRound = false;
      changed = true;
    }
    nextEntries.push(e);
  });
  if (!changed) return;
  appContext.aiNoteState.entries = nextEntries;
  if (appContext.aiNoteState.editingId && !aiNoteEntryById(appContext.aiNoteState.editingId)) {
    appContext.aiNoteState.editingId = '';
    appContext.aiNoteState.editText = '';
  }
  appContext.saveAiNoteState();
  refreshAiNotePopover();
}

/* 組一個「回合」資料包：開局第一回與之後每一回共用這一份（稽核 DUP-01）
   opts: { parsed, result, round, playerChoice, aiNotes, beforeSnap, availableChoices }
   之後要幫回合加欄位，只改這裡，兩條路徑都會一起生效。 */
function buildTurnRecord(opts) {
  const o = opts || {};
  const parsed = o.parsed || {};
  const result = o.result || {};
  const meta = parsed.meta || {};
  const rec = {
    id: Date.now(),
    round: o.round,
    time: meta.time || appContext.state.meta.time,
    location: meta.location || appContext.state.meta.location,
    timeNote: meta.timeNote || '',
    playerChoice: o.playerChoice || null,
    isEditing: false,
    editBuffer: null,
    povCollapsed: false,
    activePovIdx: 0,
    povTitle: appContext.state.showPov ? (parsed.povTitle || '') : '',
    blocks: parsed.blocks.length ? parsed.blocks : [{ type: 'text', content: result.content }],
    povs: appContext.state.showPov ? (
      Array.isArray(parsed.povs) && parsed.povs.length
        ? parsed.povs
        : (Array.isArray(parsed.pov) && parsed.pov.length
            ? [{ charId: (appContext.state.activeProtagonistIds && appContext.state.activeProtagonistIds[0]) || '', title: parsed.povTitle || '', paragraphs: parsed.pov }]
            : [])
    ) : [],
    pov: appContext.state.showPov ? parsed.pov : [],
    reasoning: result.reasoning || '',
    reasoningCollapsed: true,
    plan: typeof parsed.plan === 'string' ? parsed.plan : '',
    model: result.model || '',
    lyric: appContext.pendingTurnLyric || pickRandomLyric()
  };
  // 只有「之後每一回」會帶這兩個（重骰時用來復原）
  if ('beforeSnap' in o) {
    rec.beforeSnap = o.beforeSnap;
    rec.availableChoices = o.availableChoices;
  }
  if (Array.isArray(o.aiNotes)) rec.aiNotes = o.aiNotes;
  return rec;
}

function formatTurnsForSummary(turnsList) {
 return turnsList.map(function (t) {
   const parts = [];
   parts.push('=== 第 ' + t.round + ' 回｜' + (t.time || '未定時間') + '｜' + (t.location || '未定地點') + ' ===');
   if (t.playerChoice && t.playerChoice.text) {
     parts.push('【玩家行動】' + t.playerChoice.text);
   }
   (t.blocks || []).forEach(function (b) {
     if (!b) return;
     if (b.type === 'text' && b.content) {
       parts.push(b.content);
     } else if (b.type === 'chat' && Array.isArray(b.messages) && b.messages.length) {
       const lines = b.messages.map(function (m) { return appContext.msgName(m) + '：' + (m.text || ''); }).join('\n');
       parts.push('【聊天室：' + (b.channel || '訊息紀錄') + '】\n' + lines);
     } else if (b.type === 'post') {
       const cms = (b.comments || []).map(function (c) { return (c.user || '路人') + '：' + (c.text || ''); }).join(' / ');
       parts.push('【社交媒體：' + (b.app || 'X') + '｜' + (b.author || '匿名') + (b.isPrivate ? '（私密小號）' : '') + '】' + (b.text || '') + (cms ? '\n留言：' + cms : ''));
     }
   });
   appContext.getTurnPovs(t).forEach(function (p) {
     const m = appContext.getMember(p.charId);
     const label = String(p.title || (m ? m.shortName + '視角' : '角色視角')).replace(/^【|】$/g, '');
     parts.push('【' + label + '（玩家不在場正史）】\n' + (p.paragraphs || []).join('\n'));
   });
   return parts.join('\n');
 }).join('\n\n');
}

async function runStorySummary(isAuto) {
 if (appContext.state.isSummarizing) return false;
 const sum = appContext.state.storySummary;
 if (!sum || !Array.isArray(sum.sections)) return false;
 const runScriptId = appContext.state.activeScriptId;

 const curRound = appContext.currentRound();
 const fromRound = (sum.lastUpdatedRound || 0) + 1;
 // 自動模式在第 21/41/61 回觸發，只總結到上一回（20/40/60），避開當回合重骰風險
 const targetEnd = isAuto ? Math.floor((curRound - 1) / 20) * 20 : curRound;

 if (targetEnd < fromRound) {
   if (!isAuto) appContext.showToast('目前已整理至最新回合，無需更新');
   return false;
 }

 const slice = (appContext.state.turns || []).filter(function (t) {
   const r = Number(t && t.round);
   return r >= fromRound && r <= targetEnd;
 });
 if (!slice.length) {
   if (!isAuto) appContext.showToast('找不到可整理的新增回合');
   return false;
 }

 appContext.state.isSummarizing = true;
 if (appContext.state.view === 'game') appContext.render();
 appContext.showToast('正在背景整理第 ' + fromRound + '–' + targetEnd + ' 回劇情摘要…');

 const script = appContext.getScript(appContext.state.activeScriptId);
 const completedBatches = Array.isArray(sum.batches) ? sum.batches.filter(function (b) {
   return b && b.sections && Object.keys(b.sections).some(function (k) { return String(b.sections[k] || '').trim(); });
 }) : [];
 const baseSecs = {};
 appContext.DEFAULTS.storySummary.sections.forEach(function (s) {
   for (let i = completedBatches.length - 1; i >= 0; i--) {
     const val = String((completedBatches[i].sections && completedBatches[i].sections[s.id]) || '').trim();
     if (val) { baseSecs[s.id] = val; break; }
   }
 });
 const existingText = appContext.DEFAULTS.storySummary.sections.map(function (s) {
   return '<' + s.id + '>\n' + (baseSecs[s.id] || '（尚無內容）') + '\n</' + s.id + '>';
 }).join('\n\n');

 const systemPrompt =
   '你是互動式文字模擬器的「長期記憶整理師」。\n系統只保留最近 20 回的完整原文；你這份摘要會被直接放進之後每一回的上下文，所以「精準」比「完整」重要。你的任務是把「既有摘要」與「本次新增區間」合併成一份能讓劇情無損接軌的長期記憶檔。\n\n【適用範圍與語言】\n- 適用任何劇本類型（單人戀愛、多人攻略、群像日常、懸疑冒險、事業線為主等）。先判斷本局的主要張力在哪，不要預設是感情線。\n- 全程繁體中文（台灣用語），條列式純文字，不要表格、不要 Markdown 程式碼框。\n- 嚴禁編造。原文沒寫的寫「未提供」；合理推測標〔推論〕。\n\n【兩種寫法，不要搞混】\n- <timeline>、<events>：只輸出「本次新增區間」。既有內容只是給你理解脈絡，不要重寫、不要重述、不要摘要舊段。程式會自己把每一段接起來。\n- <engine>、<characters>、<unresolved>、<player>：輸出「合併後的完整現況」，把既有內容更新進去，只留最新狀態。\n\n【分級：用「摘要後會不會失真」判斷，不要用場面大小】\nA 級——只要中下列任一項，就是 A 級，場面再小也算：\n1. 一句話讓某人的認定改變（原本以為 X，聽完變成 Y）。\n2. 一個動作讓距離突然改變（第一次靠近、第一次推開、第一次沉默）。\n3. 秘密被半揭開（說了一半、被偷聽、說漏嘴）。\n4. 承諾被給出，或被違背。\n5. 一個選擇讓某種未來被打開或關閉。\n6. 「差一點」的時刻（差點告白、差點牽手、差點說破）。\n7. 此後某人對某人的稱呼、態度或距離不一樣了。\n8. 事後會被記住的是那句話，而不是那件事。\n9. 任何不可逆的事實變化（簽約、解約、受傷、搬家、借錢、人事決定、誰退團），即使沒人吵架。\n→ 寫進 <events>，一則一張卡。\nB 級——明顯升溫／降溫、關鍵誤會、重要助攻、關鍵試探、重要承諾。→ 只進 <timeline>，一兩句帶過（可附一句關鍵對白），不要開卡。\nC 級——日常、玩樂、一般對話、重複相處。→ 併成一句「期間質地」。\n反向測試：能壓成「他們去吃了飯」而不損失任何東西 → C 級；壓成「他爆發了」會失去「為什麼爆、爆完改變什麼」→ A 級；只寫得出「他很難過」而寫不出「哪句話讓他難過」→ 你還沒抓到節點，回去找那句話。\n\n【核心整理原則】\n1. 禁止逐回流水帳。不得出現「第 1 回…第 2 回…」式條列，一律以「事件／場景」為單位。\n2. A 級禁止壓成括號關鍵字。不合格：「他爆發（喜歡她、不敢追、怕自己）」。必須展開前因、導火線、經過與對白。\n3. 禁止把節點卡寫成感想或評論（「他其實很愛她」），要寫成可重演的場景：誰先開口、停頓在哪、誰先移開視線。\n4. 日常不等於不重要。凡是「日後可能被自然提起」的具體細節，一律進細節帳（見 <unresolved>），不得因為沒有推進關係就刪掉。日常甜劇、懸疑、群像尤其如此。\n5. 20 回前的原文之後完全看不到，所以時間線的段落要能獨立讀懂；但只留「日後可能被自然提起」的細節，純過場合併。\n6. 不在場正史（POV、其他角色私下對話、群組、電話）一樣是正史，必須收錄並標明玩家是否知情。\n7. 不要重抄規則書、開局設定與靜態人設，只寫這一局實際發生與演變。\n\n【嚴格輸出格式：只輸出以下 6 組 XML 標籤，標籤外不得有任何說明】\n\n<engine>\n【合併為最新現況，200–300 字】\n- 本局張力來源：感情 __%／事業 __%／家庭 __%／金錢 __%／懸疑 __%／其他 __%\n- 一句話現況：\n- 核心張力（2–4 條）：是什麼／誰在拉扯／可能怎麼爆\n- 核心錯位（一句話）：「A 越 X，B 越 Y」或「雙方都在 Z，所以誰也不動」；多線／群像請改成寫出「主要卡點」或「各線交錯點」\n- 節奏契約（硬約束）：沿用既有條目，只有本段劇情已明確達成時才可刪；一律寫成「在＿＿之前，不能＿＿」\n- 接續點：目前回數／時間／地點／在場人物\n</engine>\n\n<timeline>\n【只寫本次新增區間（■ 第 ' + fromRound + '–' + targetEnd + ' 回）。既有區間不要重寫、不要重述、不要摘要。】\n■ 第 ' + fromRound + '–' + targetEnd + ' 回\n・[第 a–b 回｜地點｜在場人物]\n  起因與經過：（做了什麼、聊了什麼、氣氛怎麼變化）\n  結果與氣氛變化：\n・默契帳（關係沒移動也要寫，3–5 條）：角色與玩家之間（或各角色之間）新形成的自動習慣、敢開的玩笑、固定說法、固定路線、固定座位\n・[純日常區間] 期間質地：…（C 級合併成一至兩句，不逐回列）\n</timeline>\n\n<events>\n【只寫本次新增的 A 級節點。舊節點不要重貼。以「第 X 回」當識別，不要編流水號。若本段真的沒有 A 級節點，輸出「（本段無 A 級節點）」，不要硬編。】\n### 第 X 回｜地點｜A\n- 在場人物：\n- 為什麼重要（改變了誰的什麼信念／關係／選擇）：\n- 前因 → 導火線：\n- 經過（誰先開口、停頓、動作、誰先移開視線）：\n- 關鍵對白（至少 2 句實際說出口的台詞，逐字或近逐字，註明說話者；心聲另標）：\n- 轉折（此刻之前／此刻之後）：\n- 留下的鉤子：\n- 玩家知情狀態（知情／不知情／僅知部分）：\n</events>\n\n<characters>\n【合併為最新狀態，不要重寫靜態人設】\n- 資訊落差三行結論：誰知道全貌／誰只知道一半／誰完全不知道\n- 每個有戲的角色（各四行，不要寫成形容詞堆疊）：\n  ・想要什麼：\n  ・相信什麼（該角色以為的事實是什麼）：\n  ・正在做什麼：\n  ・不知道什麼：\n- 本局新登場原創配角（無則省略）\n- 尚未發生的邊界（依本局目前鋪陳，還沒越過或還沒發生的重要進度，一行一條）\n</characters>\n\n<unresolved>\n【合併更新：新增未解項，刪除已解決的】\n- 未兌現約定／待處理事項（註明回數）\n- 已埋伏筆與未說破的線（註明回數）\n- 之後會重複用到的關鍵地點、物件、稱呼（註明回數）\n- 細節帳（可回收素材，每段 8–15 條，總量上限 60 條）：\n  判準（任一成立就記，與情緒強度無關）：① 日後能被某人在對話裡自然提起 ② 能當「只有在場者才知道」的證據 ③ 能當連續性錨點（天氣、傷口、買的東西、誰不吃什麼、誰坐哪）\n  格式：一行一條、30 字內、必須有具體名詞、必須標在場者\n  ・〈具體細節〉（在場：A、B｜未回收）\n  禁止「吃了好吃的」「玩得很開心」「聊了很多」這類沒有名詞、無法被回收的寫法。\n  在場者即防火牆：不在場的角色之後不得主動說出該細節，除非先演出該角色得知的過程（轉述、看到照片、被誰告知）。\n  已回收的（本段有人提起、或已被當成證據）直接刪除；額滿時先淘汰最舊、最不可能再被提起的。\n</unresolved>\n\n<player>\n【合併更新：只記開局之後在劇情中新增的玩家偏好、雷區、稱呼變化、作息與風格修正；本段無新增就寫「（本段無新增）」】\n</player>\n\n【輸出前自檢，不要輸出這段】\n1. 有沒有出現逐回流水帳？→ 合併成階段。\n2. A 級有沒有被壓成括號關鍵字，或寫成感想？→ 改寫成卡。\n3. 有沒有因為「很日常」而漏掉細節帳？→ 補到 8 條以上。\n4. <engine>、<characters> 有沒有變成「只寫這 20 回」？→ 要是完整現況。\n5. 六個標籤是否齊全、標籤外是否乾淨？';

 const userContent =
   '【本局資訊】劇本：' + (script ? script.title : '未命名') + '｜主角：' + appContext.formatProtagonistNames(appContext.state.activeProtagonistIds) + '\n\n' +
   '=== 既有摘要（僅供理解脈絡；<timeline>、<events> 只寫本次新增，不要重寫） ===\n' + existingText + '\n\n' +
   '=== 本次新增回合（第 ' + fromRound + '–' + targetEnd + ' 回） ===\n' + formatTurnsForSummary(slice);

 function parseSummarySections(text) {
   const secs = {};
   const present = {};
   let count = 0;
   appContext.DEFAULTS.storySummary.sections.forEach(function (def) {
     const m = String(text).match(new RegExp('<' + def.id + '>([\\s\\S]*?)<\\/' + def.id + '>', 'i'));
     if (m) {
       present[def.id] = true;
       if (m[1].trim()) {
         secs[def.id] = m[1].trim();
         count++;
       }
     }
   });
   const missing = [];
   if (!present.timeline) missing.push('時間線 <timeline>');
   else if (!secs.timeline) missing.push('時間線內容為空');
   if (!present.events) missing.push('事件 <events>');
   return { secs: secs, count: count, missing: missing };
 }

 try {
   let parsed = null;
   for (let attempt = 1; attempt <= 2; attempt++) {
     const retryNote = (attempt > 1 && parsed)
       ? '\n\n=== 補充要求（上一次不合格） ===\n上一次的輸出缺少：' + parsed.missing.join('、') + '。\n請重新完整輸出全部六個 XML 標籤，標籤外不要有任何文字。<timeline> 一定要有內容（即使只有一兩句）；就算本區間全是日常，也要寫出「期間質地」。'
       : '';
     const res = await appContext.callLLM([
       { role: 'system', content: systemPrompt },
       { role: 'user', content: userContent + retryNote }
     ], null, null, null, null, { kind: 'memory', source: window.MaydayDiagnostics.storySource(appContext), title: '主線劇情摘要' });
     let raw = String(res.content || '').trim();
     const fence = raw.match(/^```(?:xml)?\s*\n([\s\S]*?)\n```\s*$/i);
     if (fence) raw = fence[1].trim();
     parsed = parseSummarySections(raw);
     if (parsed.count && !parsed.missing.length) break;
   }
   if (!parsed || !parsed.count) throw new Error('摘要格式解析失敗，保留原摘要內容');
   if (parsed.missing.length) throw new Error('摘要缺少「' + parsed.missing.join('、') + '」，已保留原摘要與進度；請再按一次「立即更新摘要」');
   if (appContext.state.storySummary !== sum || appContext.state.activeScriptId !== runScriptId) return false;
   const newSecs = Object.assign({}, parsed.secs);
   ['engine', 'characters', 'unresolved', 'player'].forEach(function (k) {
     if (!String(newSecs[k] || '').trim() && baseSecs[k]) {
       newSecs[k] = baseSecs[k];
     }
   });

   if (!Array.isArray(sum.batches)) sum.batches = [];
   const batchId = 'batch_' + fromRound + '_' + targetEnd;
   const batchObj = {
     id: batchId,
     from: fromRound,
     to: targetEnd,
     label: '第 ' + fromRound + '–' + targetEnd + ' 回',
     compressed: false,
     sections: newSecs
   };
   const existIdx = sum.batches.findIndex(function (b) { return b.id === batchId; });
   if (existIdx >= 0) sum.batches[existIdx] = batchObj;
   else sum.batches.push(batchObj);

   sum.lastUpdatedRound = targetEnd;
   sum.nextAutoRound = Math.floor(targetEnd / 20) * 20 + 21;
   appContext.upsertAutoSave();
   appContext.saveSoon();
   if (appContext.state.view === 'game') appContext.render();
   appContext.showToast('已生成「' + batchObj.label + '」劇情摘要');

   // 第 61 回起：自動將往前第 3 個區間的時間線單獨精簡
   const oldBatch = sum.batches.find(function (b) { return !b.compressed && (targetEnd - b.to) >= 40; });
   if (oldBatch) await compressOldTimeline(oldBatch, sum, runScriptId);
   return true;
 } catch (err) {
   appContext.showToast('劇情摘要更新失敗：' + (err.message || err));
   return false;
 } finally {
   appContext.state.isSummarizing = false;
   if (appContext.state.view === 'game') appContext.render();
 }
}

async function compressOldTimeline(batch, sumRef, runScriptId) {
 if (!batch || !batch.sections || !batch.sections.timeline) return;
 const targetSum = sumRef || appContext.state.storySummary;
 const targetScriptId = runScriptId || appContext.state.activeScriptId;
 appContext.showToast('正在精簡遠期時間線（' + batch.label + '）…');
 try {
   const res = await appContext.callLLM([
     {
       role: 'system',
       content:
         '你是互動式文字模擬器的「遠期記憶壓縮師」。\n' +
         '請將以下「' + batch.label + '」的詳細時間線精簡：\n' +
         '1. 刪除細碎日常互動、過場對話與重複生活細節；只保留整體氛圍、實質推進的事件脈絡（B 級以上）與後續仍有關聯的關鍵事實。\n' +
         '2. 不硬性限制行數，依實際事件密度精煉呈現；全程使用繁體中文（台灣用語），嚴禁編造。\n' +
         '只輸出精簡後的純文字，不要加任何多餘說明。'
     },
     { role: 'user', content: batch.sections.timeline }
   ], null, null, null, null, { kind: 'memory', source: window.MaydayDiagnostics.storySource(appContext), title: '精簡遠期時間線' });
   if (appContext.state.storySummary !== targetSum || appContext.state.activeScriptId !== targetScriptId) return;
   const clean = String(res.content || '').trim();
   if (clean) {
     batch.sections.timeline = clean;
     batch.compressed = true;
     targetSum.compressedUpTo = Math.max(targetSum.compressedUpTo || 0, batch.to);
     appContext.upsertAutoSave();
     appContext.saveSoon();
     if (appContext.state.view === 'game') appContext.render();
     appContext.showToast('已精簡遠期時間線（' + batch.label + '）');
   }
 } catch (err) {
   appContext.showToast('遠期時間線精簡失敗：' + (err.message || err));
 }
}

/* 將 AI 在 <char_now> 裡自然提到的新配角自動收進本劇本的「其他 NPC」名單 */
function applyParsedNewNpcs(script, newNpcs) {
  if (!script || !Array.isArray(newNpcs) || !newNpcs.length) return [];
  const cast = appContext.ensureScriptCast(script);
  if (!appContext.state.charNow) appContext.state.charNow = {};
  const addedNames = [];
  const nowBase = Date.now();
  newNpcs.forEach(function (item, idx) {
    if (!item || !item.name) return;
    if (appContext.matchCharacterByName(item.name)) return;
    const npc = {
      id: 'npc_' + nowBase + '_' + idx,
      name: item.name,
      role: item.role || '',
      age: item.age || '',
      relation: item.relation || '',
      avatarMain: '',
      isPlayer: false,
      tier: 'other',
      romanceable: false,
      autoAdded: true,
      profile: {
        appearance: item.appearance || '',
        personality: item.personality || '',
        speech: '',
        habits: '',
        background: ''
      }
    };
    cast.npcs.push(npc);
    if (item.charNow && Object.keys(item.charNow).length) {
      appContext.state.charNow[npc.id] = Object.assign({}, item.charNow);
    }
    addedNames.push(npc.name);
  });
  return addedNames;
}

function applyGeneratedTurnResult(result, opts) {
  const parsed = appContext.parseAIResponse(result.content);
  opts.trace?.parsed(parsed, appContext.state.showPov);
  if (!parsed.blocks || !parsed.blocks.length) {
    throw new Error('模型沒有回傳可用正文，請重試');
  }

  if (parsed.meta.time) appContext.state.meta.time = parsed.meta.time;
  if (parsed.meta.location) appContext.state.meta.location = parsed.meta.location;

  if (parsed.nowUpdates && Object.keys(parsed.nowUpdates).length) {
    if (!appContext.state.nowValues) appContext.state.nowValues = {};
    Object.keys(parsed.nowUpdates).forEach(function (k) {
      appContext.state.nowValues[k] = parsed.nowUpdates[k];
    });
  }

  if (parsed.charNowUpdates && Object.keys(parsed.charNowUpdates).length) {
    if (!appContext.state.charNow) appContext.state.charNow = {};
    Object.keys(parsed.charNowUpdates).forEach(function (cid) {
      if (!appContext.state.charNow[cid]) appContext.state.charNow[cid] = {};
      Object.assign(appContext.state.charNow[cid], parsed.charNowUpdates[cid]);
    });
  }
  const addedNpcNames = applyParsedNewNpcs(appContext.getActiveScriptObj(), parsed.newNpcs);

  // 模型沒回 <choices> 時就清空，不沿用上一回的舊選項
  appContext.state.choices = Array.isArray(parsed.choices) ? parsed.choices : [];
  appContext.state.selectedChoiceKeys = [];
  appContext.state.choicesExpanded = false;
  appContext.state.choicesAutoSuppressed = false;

  appContext.state.turns.push(buildTurnRecord({
    parsed: parsed,
    result: result,
    round: appContext.state.turns.length ? appContext.currentRound() + 1 : 1,
    playerChoice: opts.playerChoice || null,
    aiNotes: opts.aiNotes || [],
    beforeSnap: opts.beforeSnap || null,
    availableChoices: opts.availableChoices || []
  }));
  appContext.gameVisibleCount += 1;
  appContext.activeRunSaveOverride = null;
  appContext.upsertAutoSave();
  appContext.saveSoon();
  opts.trace?.finish('回合已加入');
  if (appContext.state.storySummary && appContext.currentRound() >= (appContext.state.storySummary.nextAutoRound || 21) && !appContext.state.isSummarizing) {
    runStorySummary(true);
  }
  return { parsed: parsed, addedNpcNames: addedNpcNames };
}

function applyCompletedBgTurn(job, result) {
  const trace = window.MaydayDiagnostics.story(appContext, '背景領回', job.expectedRound, job.playerChoice?.text, job.aiNotes, job.traceId);
  try {
    trace.response(result);
    const applied = applyGeneratedTurnResult(result, {
      trace,
      playerChoice: job.playerChoice || null,
      aiNotes: Array.isArray(job.aiNotes) ? job.aiNotes : [],
      beforeSnap: job.beforeSnap || null,
      availableChoices: Array.isArray(job.availableChoices) ? job.availableChoices : []
    });
    if (appContext.state.view === 'game') {
      appContext.render();
      scrollGameToTurnStart(appContext.state.turns.length - 1);
      if (applied.addedNpcNames.length) {
        setTimeout(function () {
          appContext.showToast('新角色已加入「其他角色」：' + applied.addedNpcNames.join('、'));
        }, 300);
      }
    } else {
      appContext.state.unreadTurnRound = appContext.currentRound();
      appContext.syncTurnReadyIndicator();
    }
    return true;
  } catch (err) {
    trace.fail(err);
    appContext.showToast('領回背景回合失敗：' + ((err && err.message) || err));
    return false;
  }
}

async function attachRunningBgTurn(job) {
  if (appContext.state.isGenerating) return false;
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  appContext.activeGenAbort = genCtrl;
  appContext.lastGenAborted = false;
  appContext.state.isGenerating = true;
  appContext.state.unreadTurnRound = 0;
  appContext.state.choicesExpanded = false;
  appContext.state.choicesAutoSuppressed = false;
  streamUserScrolled = false;
  streamAutoScrollTop = null;
  appContext.acquireScreenWakeLock();
  appContext.startStreamPreview();
  pendingPlayerChoice = job.playerChoice || null;
  if (appContext.state.view === 'game') {
    appContext.render();
    scrollGameToGenerating();
  }

  let generatedTurn = false;
  const trace = window.MaydayDiagnostics.story(appContext, '背景領回', job.expectedRound, job.playerChoice?.text, job.aiNotes, job.traceId);

  try {
    const result = await appContext.streamBgJob({
      helperUrl: job.helperUrl,
      jobId: job.jobId,
      token: job.token,
      onDelta: delta => { trace.progress(delta); appContext.onStreamDelta(delta); },
      signal: genCtrl ? genCtrl.signal : null
    });
    trace.response(result);
    const applied = applyGeneratedTurnResult(result, {
      trace,
      playerChoice: job.playerChoice || null,
      aiNotes: Array.isArray(job.aiNotes) ? job.aiNotes : [],
      beforeSnap: job.beforeSnap || null,
      availableChoices: Array.isArray(job.availableChoices) ? job.availableChoices : []
    });
    if (appContext.state.view !== 'game') {
      appContext.state.unreadTurnRound = appContext.currentRound();
      appContext.showToast('第 ' + appContext.state.unreadTurnRound + ' 回已生成完成，可以回到主線閱讀');
    } else if (applied.addedNpcNames.length) {
      setTimeout(function () {
        appContext.showToast('新角色已加入「其他角色」：' + applied.addedNpcNames.join('、'));
      }, 300);
    }
    generatedTurn = true;
    return true;
  } catch (err) {
    trace.fail(err);
    if (err && err.aborted) {
      appContext.lastGenAborted = true;
      appContext.showToast('已取消生成');
    } else if (err && err.bgDetached) {
      appContext.showToast('已切到背景繼續生成，回來後會自動領回這回合');
    } else {
      appContext.showToast('背景生成失敗：' + ((err && err.message) || err));
    }
    return false;
  } finally {
    const streamedLive = !!appContext.streamHadNarrative;
    const userScrolledAway = checkStreamUserScrolled(getGameScroller());
    pendingPlayerChoice = null;
    streamAutoScrollTop = null;
    appContext.stopStreamPreviewTimers();
    if (appContext.activeGenAbort === genCtrl) appContext.activeGenAbort = null;
    appContext.state.isGenerating = false;
    appContext.releaseScreenWakeLock();
    if (appContext.state.view === 'game') {
      appContext.render();
      if (generatedTurn) {
        if (!streamedLive || !userScrolledAway) scrollGameToTurnStart(appContext.state.turns.length - 1);
      } else {
        scrollGameToBottom();
      }
    } else {
      appContext.syncTurnReadyIndicator();
    }
  }
}

async function sendPlayerAction(tag, text, turnAiNotes, action = '接續') {
  if (appContext.state.isGenerating) return false;
  const cleanText = String(text || '').trim();
  if (!cleanText) return false;
  const playerChoice = { tag: tag, text: cleanText };

  const activeScript = appContext.getActiveScriptObj();
  const activeCast = activeScript ? appContext.ensureScriptCast(activeScript) : null;
  const beforeSnap = {
    meta: appContext.clone(appContext.state.meta),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    charNow: appContext.clone(appContext.state.charNow || {}),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    npcs: activeCast ? appContext.clone(activeCast.npcs || []) : []
  };
  const availableChoices = appContext.clone(currentStoryChoices());
  const wasChoicesExpanded = !!appContext.state.choicesExpanded;

  const hasTurnAiNotes = Array.isArray(turnAiNotes);
  const aiNoteEntries = hasTurnAiNotes
    ? turnAiNotes.map((note) => ({ text: note, mode: 'once' }))
    : (appContext.aiNoteState.entries || []).map((e) => ({ id: e.id, text: e.text, mode: e.mode === 'always' ? 'always' : 'once' }));

  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  appContext.activeGenAbort = genCtrl;
  appContext.lastGenAborted = false;
  appContext.state.isGenerating = true;
  appContext.state.unreadTurnRound = 0;
  appContext.state.choicesExpanded = false;
  appContext.state.choicesAutoSuppressed = false;
  streamUserScrolled = false;
  streamAutoScrollTop = null;
  appContext.acquireScreenWakeLock();
  appContext.startStreamPreview();
  pendingPlayerChoice = playerChoice;
  appContext.render();
  scrollGameToGenerating();

  let generatedTurn = false;
  const expectedRound = appContext.state.turns.length ? appContext.currentRound() + 1 : 1;
  const trace = window.MaydayDiagnostics.story(appContext, action, expectedRound, cleanText, aiNoteEntries);
  try {
    const requestMessages = appContext.buildMessages(cleanText, aiNoteEntries, trace);
    const onDispatched = function () {
      // API 請求真的送出後才消耗「僅限下一輪」的指示；每輪持續的保留。
      if (!hasTurnAiNotes) consumeAiNoteOnceEntries(aiNoteEntries);
    };
    const background = appContext.isBgHelperReady();
    if (background) trace.request(requestMessages, appContext.activeProfile());
    const request = background
      ? appContext.startAndStreamBgTurn({
          messages: requestMessages, trace,
          onDispatched: onDispatched,
          onDelta: delta => { trace.progress(delta); appContext.onStreamDelta(delta); },
          profile: null,
          signal: genCtrl ? genCtrl.signal : null,
          meta: {
            kind: 'turn',
            scriptId: appContext.state.activeScriptId || '',
            expectedRound: expectedRound,
            playerChoice: playerChoice,
            aiNotes: aiNoteEntries.map((entry) => entry.text),
            beforeSnap: beforeSnap,
            availableChoices: availableChoices
          }
        })
      : appContext.callLLM(requestMessages, onDispatched, appContext.onStreamDelta, null, genCtrl ? genCtrl.signal : null, trace);

    const result = await request;
    if (background) trace.response(result);
    const applied = applyGeneratedTurnResult(result, {
      trace,
      playerChoice: playerChoice,
      aiNotes: aiNoteEntries.map((entry) => entry.text),
      beforeSnap: beforeSnap,
      availableChoices: availableChoices
    });
    const parsed = applied.parsed;
    const addedNpcNames = applied.addedNpcNames;
    if (appContext.state.view !== 'game') {
      appContext.state.unreadTurnRound = appContext.currentRound();
      appContext.showToast('第 ' + appContext.state.unreadTurnRound + ' 回已生成完成，可以回到主線閱讀');
    } else if (appContext.state.showPov && !parsed.povs.length) {
      setTimeout(function () {
        appContext.showToast('這次 AI 少了視角，可以按「重骰」重新生成。');
      }, 500);
    } else if (addedNpcNames.length) {
      setTimeout(function () {
        appContext.showToast('新角色已加入「其他角色」：' + addedNpcNames.join('、'));
      }, 300);
    }
    generatedTurn = true;
    return true;
  } catch (err) {
    trace.fail(err);
    appContext.state.choicesExpanded = wasChoicesExpanded;
    if (err && err.aborted) {
      appContext.lastGenAborted = true;
      appContext.showToast('已取消生成');
    } else if (err && err.bgDetached) {
      appContext.showToast('已切到背景繼續生成，回來後會自動領回這回合');
    } else {
      appContext.showToast('生成失敗：' + (err.message || err));
    }
    return false;
  } finally {
    const streamedLive = !!appContext.streamHadNarrative;
    const userScrolledAway = checkStreamUserScrolled(getGameScroller());
    pendingPlayerChoice = null;
    streamAutoScrollTop = null;
    appContext.stopStreamPreviewTimers();
    if (appContext.activeGenAbort === genCtrl) appContext.activeGenAbort = null;
    appContext.state.isGenerating = false;
    appContext.releaseScreenWakeLock();
    if (appContext.state.view === 'game') {
      appContext.render();
      if (generatedTurn) {
        if (!streamedLive || !userScrolledAway) scrollGameToTurnStart(appContext.state.turns.length - 1);
      } else {
        scrollGameToBottom();
      }
    } else {
      appContext.syncTurnReadyIndicator();
    }
  }
}

function rollbackSummaryRangesAfter(keepMaxRound) {
  const sum = appContext.state.storySummary;
  if (!sum) return;
  const beforeLast = Number(sum.lastUpdatedRound || 0);

  if (Array.isArray(sum.batches)) {
    sum.batches = sum.batches.filter(function (b) {
      return Number(b.to) <= keepMaxRound;
    });
    const completed = sum.batches.filter(function (b) {
      return b && b.sections && Object.keys(b.sections).some(function (k) { return String(b.sections[k] || '').trim(); });
    });
    const lastBatch = completed[completed.length - 1];
    sum.lastUpdatedRound = lastBatch ? Number(lastBatch.to) : 0;
    sum.nextAutoRound = Math.floor(sum.lastUpdatedRound / 20) * 20 + 21;
    const compBatches = sum.batches.filter(function (b) { return b.compressed; });
    sum.compressedUpTo = compBatches.length ? Number(compBatches[compBatches.length - 1].to) : 0;
   }

  if (Array.isArray(sum.sections) && beforeLast > keepMaxRound) {
    sum.sections.forEach(function (sec) { if (sec) sec.content = ''; });
  }
}

async function rerollFirstTurn() {
  if (appContext.state.isGenerating) return false;
  const script = appContext.getActiveScriptObj();
  if (!script) {
    appContext.showToast('找不到目前的劇本資料，無法重新生成');
    return false;
  }
  const cast = appContext.ensureScriptCast(script);
  const backup = {
    turns: appContext.clone(appContext.state.turns || []),
    meta: appContext.clone(appContext.state.meta || { time: '', location: '' }),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    nowState: appContext.clone(appContext.state.nowState || {}),
    charNow: appContext.clone(appContext.state.charNow || {}),
    choices: appContext.clone(appContext.state.choices || []),
    selectedChoiceKeys: appContext.clone(appContext.state.selectedChoiceKeys || []),
    storySummary: appContext.clone(appContext.state.storySummary),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    npcs: appContext.clone(cast.npcs || [])
  };

  const aiNoteEntries = (appContext.aiNoteState.entries || []).map(function (e) {
    return { id: e.id, text: e.text, mode: e.mode === 'always' ? 'always' : 'once' };
  });
  const aiNoteInstruction = appContext.buildAiNoteInstruction(aiNoteEntries);

  const wasChoicesExpanded = !!appContext.state.choicesExpanded;
  appContext.state.logRunId ||= window.MaydayDiagnostics.runId(appContext.state);
  appContext.activeRunSaveOverride = appContext.captureActiveRunSaveOverride();
  cast.npcs = (cast.npcs || []).filter(function (n) { return !n || !n.autoAdded; });
  appContext.state.editingChoiceIdx = -1;
  appContext.state.turns = [];
  appContext.state.nowValues = appContext.initNowValuesForScript(script);
  appContext.state.charNow = {};
  appContext.state.meta = { time: '', location: '' };
  appContext.state.nowState = { betweenUs: '', hisFocus: '', bandStatus: '', unresolved: '', worldStatus: '' };
  appContext.state.storySummary = appContext.clone(appContext.DEFAULTS.storySummary);
  appContext.state.choices = [];
  appContext.state.selectedChoiceKeys = [];
  appContext.state.styleEnabledAt = {};
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  appContext.activeGenAbort = genCtrl;
  appContext.lastGenAborted = false;
  appContext.state.isGenerating = true;
  appContext.state.unreadTurnRound = 0;
  appContext.state.choicesExpanded = false;
  appContext.state.choicesAutoSuppressed = false;
  streamUserScrolled = false;
  streamAutoScrollTop = null;
  appContext.acquireScreenWakeLock();
  appContext.startStreamPreview();
  appContext.render();
  scrollGameToGenerating();

  let ok = false;
  const trace = window.MaydayDiagnostics.story(appContext, '開局重骰', 1, '', aiNoteEntries);
  try {
    const enabledNames = appContext.getScriptCharacters(script, false)
      .filter(function (c) { return !c.isPlayer; })
      .map(function (c) { return c.name + (c.role ? '（' + c.role + '）' : ''); })
      .join('、');
    const userContent = appContext.buildDynamicContext() +
      '\n\n=== 開局指令（第 1 回） ===\n' +
      '1. 直接開始「第 1 回」，依玩家設定的關係位置與世界觀定調自然切入場景，不要輸出角色確認表。\n' +
      '2. 務必完整填寫 <meta>（合理時間與地點；time 固定用「M月D日 星期X HH:MM」24小時制，如 9月13日 星期三 02:12，不寫年份）與 <now>（填寫所有本局全域狀態欄位，如世界動態、目前局勢／還懸著的事）。\n' +
      '3. 務必輸出 <char_now name="...">：\n' +
      '   - 為本劇本的攻略對象與本回有出場角色（名單：' + (enabledNames || '無') + '），填寫：與你的關係、在做什麼／接下來要做什麼、內心想法、知道／不知道、藏著的事，並務必先為該角色在【各角色狀態與認知】裡所有「待推算」的數值欄位推算出「開局起始值」（不要全部填 0 或略過）：依開局關係、認識時間與劇本設定給出對應起點（如初識／陌生人依第一印象給低起點約 5–15；朋友／熟人／同事約 25–45；曖昧／暗戀／交往中／前任依實際親密度給出相符起點，並依欄位分別評估，例如熟悉度高但心動值低，例：好感度: 35）。\n' +
      '   - 若第 1 回有自然登場且後續會有戲份的重要新配角（如閨蜜／摯友、情敵／男二等），才可為他輸出 <char_now name="新角色名">（填寫：身分、與你的關係、在做什麼／接下來要做什麼），系統會自動收進「其他 NPC」；路人、店員、司機、助理或「陳老闆」這類功能性角色請勿輸出。\n' +
      '   - 可為 <char_now name="你"> 填寫「目前處境／在忙的事」（僅限劇情內處境，不要寫入雷區或期待）。' +
      (aiNoteInstruction ? '\n\n' + aiNoteInstruction : '');
    const msgs = [
      { role: 'system', content: appContext.buildSystemPrompt() + '\n\n' + appContext.OPENING_GUIDE },
      { role: 'user', content: userContent }
    ];
    const result = await appContext.callLLM(msgs, function () {
      consumeAiNoteOnceEntries(aiNoteEntries);
    }, appContext.onStreamDelta, null, genCtrl ? genCtrl.signal : null, trace);
    const parsed = appContext.parseAIResponse(result.content);
    trace.parsed(parsed, appContext.state.showPov);
    if (!parsed.blocks || !parsed.blocks.length) {
      throw new Error('模型沒有回傳可用正文，請重試');
    }

    if (parsed.meta.time) appContext.state.meta.time = parsed.meta.time;
    if (parsed.meta.location) appContext.state.meta.location = parsed.meta.location;

    if (parsed.nowUpdates && Object.keys(parsed.nowUpdates).length) {
      Object.assign(appContext.state.nowValues, parsed.nowUpdates);
    }
    if (parsed.charNowUpdates && Object.keys(parsed.charNowUpdates).length) {
      Object.keys(parsed.charNowUpdates).forEach(function (cid) {
        if (!appContext.state.charNow[cid]) appContext.state.charNow[cid] = {};
        Object.assign(appContext.state.charNow[cid], parsed.charNowUpdates[cid]);
      });
    }
    const addedNpcNames = applyParsedNewNpcs(script, parsed.newNpcs);
    appContext.state.choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    appContext.state.choicesExpanded = false;
    appContext.state.choicesAutoSuppressed = false;

    appContext.state.turns.push(buildTurnRecord({
      parsed: parsed,
      result: result,
      round: 1,
      playerChoice: null
    }));

    appContext.activeRunSaveOverride = null;
    appContext.upsertAutoSave();
    appContext.saveSoon();
    trace.finish('開局已加入');
    ok = true;
    if (appContext.state.view !== 'game') {
      appContext.state.unreadTurnRound = appContext.currentRound();
      appContext.showToast('第 ' + appContext.state.unreadTurnRound + ' 回已生成完成，可以回到主線閱讀');
    } else if (addedNpcNames.length) {
      setTimeout(function () {
        appContext.showToast('新角色已加入「其他角色」：' + addedNpcNames.join('、'));
      }, 300);
    }
  } catch (err) {
    trace.fail(err);
    const msg = (err && err.message) ? err.message : String(err);
    appContext.state.turns = backup.turns;
    appContext.state.meta = backup.meta;
    appContext.state.nowValues = backup.nowValues;
    appContext.state.nowState = backup.nowState;
    appContext.state.charNow = backup.charNow;
    appContext.state.choices = backup.choices;
    appContext.state.selectedChoiceKeys = backup.selectedChoiceKeys;
    appContext.state.choicesExpanded = wasChoicesExpanded;
    appContext.state.storySummary = backup.storySummary;
    appContext.state.styleEnabledAt = backup.styleEnabledAt;
    cast.npcs = backup.npcs;
    if (err && err.aborted) {
      appContext.showToast('已取消重新生成，已保留原本的第 1 回');
    } else {
      appContext.showToast('重新生成第 1 回失敗，已還原原本的進度：' + msg);
    }
  } finally {
    const streamedLive = !!appContext.streamHadNarrative;
    const userScrolledAway = checkStreamUserScrolled(getGameScroller());
    streamAutoScrollTop = null;
    appContext.activeRunSaveOverride = null;
    appContext.stopStreamPreviewTimers();
    if (appContext.activeGenAbort === genCtrl) appContext.activeGenAbort = null;
    appContext.state.isGenerating = false;
    appContext.releaseScreenWakeLock();
    if (appContext.state.view === 'game') {
      appContext.render();
      if (ok && (!streamedLive || !userScrolledAway)) {
        scrollGameToTurnStart(0);
      }
    } else {
      appContext.syncTurnReadyIndicator();
    }
  }
  return ok;
}

async function rerollFromTurn(turnIdx, overrideChoice, skipConfirm) {
  if (appContext.state.isGenerating) return;
  if (appContext.state.isSummarizing) {
    appContext.showToast('背景正在整理劇情摘要，請稍候再重新生成');
    return;
  }
  const idx = Number(turnIdx);
  if (isNaN(idx) || idx < 0 || idx >= appContext.state.turns.length) return;

  const targetTurn = appContext.state.turns[idx];
  const dropAfter = appContext.state.turns.length - 1 - idx;

  if (dropAfter > 0 && !skipConfirm) {
    appContext.state.confirmReroll = {
      turnIdx: idx,
      round: targetTurn.round,
      dropAfter: dropAfter,
      overrideChoice: overrideChoice || null
    };
    appContext.openConfirmModal('rerollTurn');
    return;
  }

  const useChoice = overrideChoice || (targetTurn && targetTurn.playerChoice);
  if (!useChoice || !useChoice.text) {
    if (idx === 0) {
      await rerollFirstTurn();
      return;
    }
    appContext.showToast('找不到該回合的玩家行動紀錄，無法重新生成');
    return;
  }

  const fullBackup = {
    turns: appContext.clone(appContext.state.turns),
    meta: appContext.clone(appContext.state.meta),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    charNow: appContext.clone(appContext.state.charNow || {}),
    choices: appContext.clone(appContext.state.choices || []),
    selectedChoiceKeys: appContext.clone(appContext.state.selectedChoiceKeys || []),
    storySummary: appContext.clone(appContext.state.storySummary),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    npcs: (function () {
      const sc = appContext.getActiveScriptObj();
      return sc ? appContext.clone(appContext.ensureScriptCast(sc).npcs || []) : [];
    })()
  };

  const wasEditingChoice = appContext.state.editingChoiceIdx === idx;
  const wasChoicesExpanded = !!appContext.state.choicesExpanded;
  appContext.activeRunSaveOverride = appContext.captureActiveRunSaveOverride();
  try {
    appContext.state.editingChoiceIdx = -1;
    appContext.state.turns = appContext.state.turns.slice(0, idx);

    if (targetTurn.beforeSnap) {
      appContext.state.meta = appContext.clone(targetTurn.beforeSnap.meta);
      appContext.state.nowValues = appContext.clone(targetTurn.beforeSnap.nowValues || {});
      appContext.state.charNow = appContext.clone(targetTurn.beforeSnap.charNow || {});
      if (targetTurn.beforeSnap.styleEnabledAt && typeof targetTurn.beforeSnap.styleEnabledAt === 'object') {
        appContext.state.styleEnabledAt = appContext.clone(targetTurn.beforeSnap.styleEnabledAt);
      }
      if (Array.isArray(targetTurn.beforeSnap.npcs)) {
        const sc = appContext.getActiveScriptObj();
        if (sc) appContext.ensureScriptCast(sc).npcs = appContext.clone(targetTurn.beforeSnap.npcs);
      }
    } else if (appContext.state.turns.length > 0) {
      const prevTurn = appContext.state.turns[appContext.state.turns.length - 1];
      appContext.state.meta.time = prevTurn.time || appContext.state.meta.time;
      appContext.state.meta.location = prevTurn.location || appContext.state.meta.location;
    }

    // 還原當時的選項清單，確保新生成的回合也保有同一份 availableChoices
    appContext.state.choices = Array.isArray(targetTurn.availableChoices)
      ? appContext.clone(targetTurn.availableChoices)
      : [];

    // 同步回滾受影響的區間摘要
    const keepMaxRound = appContext.state.turns.length ? appContext.currentRound() : 0;
    rollbackSummaryRangesAfter(keepMaxRound);

    const ok = await sendPlayerAction(useChoice.tag || '', useChoice.text, overrideChoice && overrideChoice.aiNotes, overrideChoice ? '修改後重骰' : '重骰');
    if (!ok) {
      appContext.state.turns = fullBackup.turns;
      appContext.state.meta = fullBackup.meta;
      appContext.state.nowValues = fullBackup.nowValues;
      appContext.state.charNow = fullBackup.charNow;
      appContext.state.choices = fullBackup.choices;
      appContext.state.selectedChoiceKeys = fullBackup.selectedChoiceKeys;
      appContext.state.storySummary = fullBackup.storySummary;
      appContext.state.styleEnabledAt = fullBackup.styleEnabledAt;
      if (wasEditingChoice) appContext.state.editingChoiceIdx = idx;
      const sc = appContext.getActiveScriptObj();
      if (sc && Array.isArray(fullBackup.npcs)) appContext.ensureScriptCast(sc).npcs = appContext.clone(fullBackup.npcs);
      if (appContext.state.view === 'game') appContext.render();
      appContext.showToast(appContext.lastGenAborted ? '已取消重新生成，已還原原本的進度' : '重新生成失敗，已還原原本的進度');
    }
  } finally {
    appContext.activeRunSaveOverride = null;
  }
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, d) {
  switch (act) {
    case 'view-game':
      if (appContext.state.view === 'home') {
        appContext.gameVisibleCount = appContext.GAME_TURN_INITIAL;
        appContext.gameScrollMemory = -1;
      }
      appContext.state.view = 'game';
      appContext.state.unreadTurnRound = 0;
      appContext.state.editingTitle = false;
      appContext.pendingGameScrollRestore = true;
      appContext.render(true);
      break;

    case 'load-older-turns':
      loadOlderTurns();
      break;

    case 'jump-to-turn': {
      const ti = Number(d.t);
      const jumpEl = document.getElementById('round-jump');
      if (jumpEl) jumpEl.open = false;
      if (isNaN(ti) || ti < 0 || ti >= appContext.state.turns.length) break;
      if (ti < getVisibleTurnStartIndex()) {
        appContext.gameVisibleCount = appContext.state.turns.length - ti + 2;
        appContext.render();
      }
      scrollGameToTurnStart(ti);
      break;
    }

    case 'scroll-to-bottom': {
      const sc = getGameScroller();
      if (!sc) break;
      const targetTop = Math.max(0, sc.scrollHeight - sc.clientHeight);
      const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (typeof sc.scrollTo === 'function') {
        sc.scrollTo({ top: targetTop, behavior: reduceMotion ? 'auto' : 'smooth' });
      } else {
        sc.scrollTop = targetTop;
      }
      appContext.gameScrollMemory = targetTop;
      appContext.lastMainScrollTop = targetTop;
      syncScrollBottomBtn();
      break;
    }

    case 'summary-batch-open':
      appContext.state.activeBatchId = d.id || '';
      appContext.state.sidebarPage = 'summary-detail';
      appContext.state.editingSummary = false;
      appContext.render();
      break;

    case 'summary-generate':
      runStorySummary(false);
      break;

    case 'summary-edit-toggle':
      appContext.state.editingSummary = !appContext.state.editingSummary;
      if (!appContext.state.editingSummary) appContext.saveSoon();
      appContext.render();
      break;

    case 'reasoning-collapse': {
      const turn = appContext.state.turns[Number(d.t)];
      if (turn) turn.reasoningCollapsed = !turn.reasoningCollapsed;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'turn-edit': {
      const i = Number(d.t);
      const turn = appContext.state.turns[i];
      if (!turn) return;
      if (turn.isEditing) saveEditTurn(i);
      else startEditTurn(i);
      appContext.render();
      break;
    }

    case 'turn-save':
      saveEditTurn(Number(d.t));
      appContext.render();
      break;

    case 'turn-cancel': {
      const turn = appContext.state.turns[Number(d.t)];
      if (turn) { turn.isEditing = false; turn.editBuffer = null; }
      appContext.render();
      break;
    }

    case 'turn-reroll':
      rerollFromTurn(Number(d.t));
      break;

    case 'choice-edit-open': {
      const ti = Number(d.t);
      const t = appContext.state.turns[ti];
      if (!t || !t.playerChoice) return;
      appContext.state.editingChoiceIdx = ti;
      appContext.state.choiceEditDraft = {
        turnId: t.id,
        tag: t.playerChoice.tag || '',
        text: t.playerChoice.text || '',
        aiNotes: appContext.copyTurnAiNotes(t.aiNotes)
      };
      appContext.render();
      break;
    }

    case 'choice-edit-pick':
      appContext.state.choiceEditDraft.tag = d.key || '';
      appContext.state.choiceEditDraft.text = d.text || '';
      appContext.render();
      break;

    case 'choice-edit-note-add': {
      const notes = appContext.state.choiceEditDraft.aiNotes;
      const noteIdx = notes.push('') - 1;
      appContext.render();
      document.querySelector('[data-bind="choiceEditDraft.aiNotes.' + noteIdx + '"]')?.focus();
      break;
    }

    case 'choice-edit-note-delete':
      appContext.state.choiceEditDraft.aiNotes.splice(Number(d.i), 1);
      appContext.render();
      break;

    case 'choice-edit-cancel':
      appContext.state.editingChoiceIdx = -1;
      appContext.render();
      break;

    case 'choice-edit-apply': {
      const ti = Number(d.t);
      const draft = appContext.state.choiceEditDraft;
      const txt = draft.text.trim();
      if (!txt) { appContext.showToast('請輸入玩家行動內容'); return; }
      const t = appContext.state.turns[ti];
      if (!t || t.id !== draft.turnId || appContext.state.editingChoiceIdx !== ti) return;
      const opts = (t && Array.isArray(t.availableChoices)) ? t.availableChoices : [];
      const matched = opts.find((c) => c.text === txt);
      rerollFromTurn(ti, { tag: matched ? matched.key : '', text: txt, aiNotes: appContext.copyTurnAiNotes(draft.aiNotes) });
      break;
    }

    case 'msg-add': {
      const turn = appContext.state.turns[Number(d.t)];
      const blk = turn && turn.editBuffer && turn.editBuffer.blocks && turn.editBuffer.blocks[Number(d.b)];
      if (!blk || blk.type !== 'chat') return;
      const other = appContext.state.characters.find((c) => !c.isPlayer) || appContext.state.characters[0];
      blk.messages.push({
        characterId: other ? other.id : 'char_player',
        fallbackName: other ? other.name : '角色',
        text: ''
      });
      appContext.render();
      break;
    }

    case 'msg-del': {
      const turn = appContext.state.turns[Number(d.t)];
      const blk = turn && turn.editBuffer && turn.editBuffer.blocks && turn.editBuffer.blocks[Number(d.b)];
      if (!blk || blk.type !== 'chat') return;
      blk.messages.splice(Number(d.m), 1);
      appContext.render();
      break;
    }

    case 'block-move': {
      const turn = appContext.state.turns[Number(d.t)];
      const blocks = turn && turn.editBuffer && turn.editBuffer.blocks;
      if (!Array.isArray(blocks)) return;
      const from = Number(d.b);
      const to = from + Number(d.dir);
      if (to < 0 || to >= blocks.length) return;
      const item = blocks.splice(from, 1)[0];
      blocks.splice(to, 0, item);
      appContext.render();
      break;
    }

    case 'block-add': {
      const turn = appContext.state.turns[Number(d.t)];
      const blocks = turn && turn.editBuffer && turn.editBuffer.blocks;
      if (!Array.isArray(blocks)) return;
      const type = d.type || 'text';
      if (type === 'chat') {
        const other = appContext.state.characters.find((c) => !c.isPlayer) || appContext.state.characters[0];
        blocks.push({
          type: 'chat',
          channel: '訊息紀錄',
          timeLabel: '',
          messages: [{
            characterId: other ? other.id : 'char_player',
            fallbackName: other ? other.name : '角色',
            text: ''
          }]
        });
      } else if (type === 'post') {
        const protag = appContext.getMember((appContext.state.activeProtagonistIds && appContext.state.activeProtagonistIds[0]) || '');
        blocks.push({
          type: 'post',
          app: 'X',
          author: protag ? protag.shortName : '匿名',
          handle: '',
          time: '',
          isPrivate: false,
          media: '',
          stats: [],
          text: '',
          commentsText: ''
        });
      } else {
        blocks.push({ type: 'text', content: '' });
      }
      appContext.render();
      break;
    }

    case 'block-del': {
      const turn = appContext.state.turns[Number(d.t)];
      const blocks = turn && turn.editBuffer && turn.editBuffer.blocks;
      if (!Array.isArray(blocks)) return;
      blocks.splice(Number(d.b), 1);
      appContext.render();
      break;
    }

    case 'pov-add': {
      const turn = appContext.state.turns[Number(d.t)];
      if (!turn || !turn.editBuffer) return;
      if (!Array.isArray(turn.editBuffer.povs)) turn.editBuffer.povs = [];
      turn.editBuffer.povs.push({ charId: '', title: appContext.defaultPovTitle(), text: '' });
      appContext.render();
      break;
    }

    case 'pov-remove': {
      const turn = appContext.state.turns[Number(d.t)];
      if (!turn || !turn.editBuffer || !Array.isArray(turn.editBuffer.povs)) return;
      turn.editBuffer.povs.splice(Number(d.p), 1);
      appContext.render();
      break;
    }

    case 'pov-collapse': {
      const turnIdx = Number(d.t);
      const turn = appContext.state.turns[turnIdx];
      if (!turn) break;
      turn.povCollapsed = !turn.povCollapsed;
      appContext.saveSoon();
      const headBtn = document.querySelector('.pov-head[data-act="pov-collapse"][data-t="' + turnIdx + '"]');
      const povBox = headBtn ? headBtn.closest('.pov') : null;
      const wrap = povBox ? povBox.querySelector('.pov-collapse-wrap') : null;
      if (headBtn && wrap) {
        headBtn.classList.toggle('collapsed', !!turn.povCollapsed);
        headBtn.setAttribute('aria-expanded', turn.povCollapsed ? 'false' : 'true');
        wrap.classList.toggle('is-collapsed', !!turn.povCollapsed);
      } else {
        appContext.render();
      }
      break;
    }

    case 'pov-tab': {
      const turn = appContext.state.turns[Number(d.t)];
      if (turn) {
        turn.activePovIdx = Number(d.povIdx) || 0;
        appContext.saveSoon();
        appContext.render();
      }
      break;
    }

    case 'ai-note-toggle':
      setAiNoteOpen(!appContext.aiNoteState.open);
      break;

    case 'ai-note-mode':
      setAiNoteMode(d.mode);
      break;

    case 'ai-note-add':
      addAiNoteEntry();
      break;

    case 'ai-note-clear':
      clearAllAiNoteEntries();
      break;

    case 'ai-note-delete':
      deleteAiNoteEntry(d.id);
      break;

    case 'ai-note-edit':
      beginAiNoteEdit(d.id);
      break;

    case 'ai-note-edit-save':
      saveAiNoteEdit();
      break;

    case 'ai-note-edit-cancel':
      cancelAiNoteEdit();
      break;

    case 'ai-note-edit-mode':
      setAiNoteEditMode(d.mode);
      break;

    case 'choices-toggle': {
      const nextExpanded = !appContext.state.choicesExpanded;
      appContext.state.choicesExpanded = nextExpanded;
      appContext.state.choicesAutoSuppressed = !nextExpanded;
      const f = document.querySelector('.footer');
      const drawer = f ? f.querySelector('#footer-choices-drawer') : null;
      const inner = drawer ? drawer.querySelector('.choices-drawer-inner') : null;
      if (f && drawer && inner) {
        drawer.classList.remove('is-scroll-revealing');
        drawer.style.opacity = '';
        drawer.style.pointerEvents = '';
        if (drawer._onTransitionEnd) {
          drawer.removeEventListener('transitionend', drawer._onTransitionEnd);
          drawer._onTransitionEnd = null;
        }
        const fullH = inner.offsetHeight;
        if (nextExpanded) {
          drawer.style.height = drawer.offsetHeight + 'px';
          void drawer.offsetHeight;
          f.classList.add('expanded');
          drawer.style.height = fullH + 'px';
          const onEnd = function (ev) {
            if (ev && ev.propertyName !== 'height') return;
            drawer.removeEventListener('transitionend', onEnd);
            if (drawer._onTransitionEnd === onEnd) drawer._onTransitionEnd = null;
            if (appContext.state.choicesExpanded) drawer.style.height = '';
          };
          drawer._onTransitionEnd = onEnd;
          drawer.addEventListener('transitionend', onEnd);
        } else {
          drawer.style.height = drawer.offsetHeight + 'px';
          void drawer.offsetHeight;
          f.classList.remove('expanded');
          drawer.style.height = '0px';
          const onEnd = function (ev) {
            if (ev && ev.propertyName !== 'height') return;
            drawer.removeEventListener('transitionend', onEnd);
            if (drawer._onTransitionEnd === onEnd) drawer._onTransitionEnd = null;
            if (!appContext.state.choicesExpanded) drawer.style.height = '';
          };
          drawer._onTransitionEnd = onEnd;
          drawer.addEventListener('transitionend', onEnd);
        }
        const chevronBtn = f.querySelector('.footer-head .mini-btn');
        if (chevronBtn) chevronBtn.innerHTML = appContext.icon(nextExpanded ? 'chevronDown' : 'chevronUp');
        syncFooterPadding();
        setTimeout(syncFooterPadding, 320);
      } else {
        appContext.render();
      }
      appContext.lastMainScrollTop = getGameScroller().scrollTop;
      break;
    }

    case 'choice': {
      const list = currentStoryChoices();
      const picked = list.find((c) => c.key === d.key);
      if (!picked) return;
      appContext.state.selectedChoiceKeys = [];
      sendPlayerAction(picked.key, picked.text);
      break;
    }

    case 'choice-toggle': {
      const key = d.key;
      if (!key) return;
      if (!Array.isArray(appContext.state.selectedChoiceKeys)) appContext.state.selectedChoiceKeys = [];
      const idx = appContext.state.selectedChoiceKeys.indexOf(key);
      if (idx >= 0) appContext.state.selectedChoiceKeys.splice(idx, 1);
      else appContext.state.selectedChoiceKeys.push(key);
      appContext.render();
      break;
    }

    case 'free-send': {
      if (appContext.state.isGenerating) return;
      const val = String(appContext.state.freeText || '').trim();
      const list = currentStoryChoices();
      const selKeys = Array.isArray(appContext.state.selectedChoiceKeys) ? appContext.state.selectedChoiceKeys : [];
      const selected = list.filter((c) => selKeys.indexOf(c.key) >= 0);

      if (!selected.length && !val) return;

      const parts = selected.map((c) => c.text);
      if (val) parts.push(val);
      const combinedText = parts.join('；');
      const combinedTag = selected.length ? selected.map((c) => c.key).join('+') : '';

      // 先不清空輸入；只有成功才清，失敗可原地重試
      sendPlayerAction(combinedTag, combinedText).then(function (ok) {
        if (ok) {
          appContext.state.freeText = '';
          appContext.state.selectedChoiceKeys = [];
          appContext.saveSoon();
          if (appContext.state.view === 'game') appContext.render();
        }
      });
      break;
    }

    case 'pov-switch':
      appContext.state.showPov = !appContext.state.showPov;
      appContext.saveSoon();
      appContext.render();
      break;
    default:
      return false;
  }
  return true;
}

return {
  addAiNoteEntry,
  applyCompletedBgTurn,
  applyParsedNewNpcs,
  attachRunningBgTurn,
  buildTurnRecord,
  cancelAiNoteEdit,
  getGameScroller,
  getVisibleTurnStartIndex,
  initAutumnGameFrames,
  loadOlderTurns,
  pickRandomLyric,
  renderBlock,
  renderGame,
  renderLyricText,
  rerollFromTurn,
  saveAiNoteEdit,
  scrollGameToBottom,
  scrollGameToGenerating,
  setAiNoteOpen,
  syncFooterPadding,
  syncLyricLines,
  syncScrollBottomBtn,
  syncScrollRevealChoices,
  watchLyricWrap,
  handleAction
};
};
