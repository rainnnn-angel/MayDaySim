/* 側邊欄、角色列表與狀態視窗 */
(window.MaydayFeatures ||= {}).sidebar = function (appContext) {

/* ---------- 本體 vs 劇本層 Cast 系統 ---------- */
const BASE_PROFILE_FIELDS = window.MaydayMemberProfile.fields;

function buildSidebarCornerSvg(pos) {
  const id = 'sb-corner-' + pos;
  return '<svg class="preview-sidebar-corner is-' + pos + '" viewBox="0 0 68 46" fill="none" aria-hidden="true">' +
    '<defs>' +
      '<radialGradient id="' + id + '-outer" cx="6" cy="6" r="56" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="#ebd0a2" stop-opacity="0.74"/>' +
        '<stop offset="52%" stop-color="#dec194" stop-opacity="0.46"/>' +
        '<stop offset="100%" stop-color="#c6a980" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<radialGradient id="' + id + '-inner" cx="6" cy="6" r="50" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="#dec194" stop-opacity="0.42"/>' +
        '<stop offset="50%" stop-color="#cfb082" stop-opacity="0.22"/>' +
        '<stop offset="100%" stop-color="#bda078" stop-opacity="0"/>' +
      '</radialGradient>' +
    '</defs>' +
    '<path d="M 2.2 43 Q 1.0 27 1.5 13 A 11.5 11.5 0 0 0 13 1.5 Q 38 0.7 65 2.5" stroke="url(#' + id + '-outer)" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M 5.4 39 Q 4.2 26 4.7 15.85 A 14.7 14.7 0 0 0 15.85 4.7 Q 37 3.9 59 5.6" stroke="url(#' + id + '-inner)" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M 4.4 1.3 Q 4.4 4.4 7.5 4.4 Q 4.4 4.4 4.4 7.5 Q 4.4 4.4 1.3 4.4 Q 4.4 4.4 4.4 1.3 Z" fill="#f2d4a2" opacity="0.84"/>' +
  '</svg>';
}

function sidebarSectionHeading(label, subtitle) {
  return '<div class="sidebar-section-label">' + label + '<em lang="en">' + subtitle + '</em></div>' +
    '<svg class="preview-sidebar-branch" viewBox="0 0 340 18" preserveAspectRatio="xMidYMid meet" fill="none" aria-hidden="true">' +
      '<path d="M2 13C58 7.5 118 8.8 186 11.2C244 13.2 292 10.2 338 8.8" stroke="currentColor" stroke-width="0.72" stroke-linecap="round" opacity="0.68"/>' +
      '<path d="M240 11.5C245.5 6.2 253.2 3.8 261.2 4.4C255.6 9.8 247.8 12.4 240 11.5Z" fill="currentColor" opacity="0.68"/>' +
      '<path d="M241.8 11C247.2 8.4 252.6 6.6 258.2 5.3" stroke="#34261b" stroke-width="0.55" stroke-linecap="round" opacity="0.34"/>' +
    '</svg>';
}

function renderCharactersView() {
  const playerBase = appContext.getBaseChar('char_player');
  const bases = appContext.MAYDAY_MEMBERS.map(function (m) { return appContext.getBaseChar(m.id); }).filter(Boolean);
  const playerName = (playerBase && playerBase.name && playerBase.name.trim()) || '你';
  const playerCardHTML = playerBase
    ? '<div class="sidebar-group char-base-list">' +
        '<button class="sidebar-row" data-act="global-char-open" data-id="char_player">' +
          charAvatarHTML(playerBase) +
          '<span class="sidebar-row-main">' +
            '<span class="row" style="gap:6px">' +
              '<span class="sidebar-row-title">' + appContext.esc(playerName) + '</span>' +
              (playerName !== '你' ? '<span class="mini-tag subtle">你</span>' : '') +
            '</span>' +
          '</span>' +
          '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
        '</button>' +
      '</div>'
    : '';
  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      appContext.backButton('返回主頁', 'view-home') +
      appContext.renderBookletTitle('角色本體', 'Characters', true) +
      appContext.renderBookletStoryButton() +
    '</div>' +

    playerCardHTML +

    '<div class="sidebar-group char-base-list">' +
      bases.map(function (c) {
        const m = appContext.getMember(c.id);
        return '<button class="sidebar-row" data-act="global-char-open" data-id="' + appContext.esc(c.id) + '">' +
          charAvatarHTML(c) +
          '<span class="sidebar-row-main">' +
            '<span class="row" style="gap:6px">' +
              '<span class="sidebar-row-title">' + appContext.esc(c.name) + '</span>' +
              (m ? '<span class="cast-dot" style="background:' + appContext.esc(m.color) + '"></span>' : '') +
            '</span>' +
          '</span>' +
          '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
        '</button>';
      }).join('') +
    '</div>' +
  '</div></main>';
}

function profileScopeBadge(scope) {
  const label = scope === 'story' ? '主線' : scope === 'chat' ? '聊天室' : '共用';
  return ' <span class="wb-global-tag" style="display:inline-block;white-space:nowrap">' + label + '</span>';
}

function renderGlobalCharDetailView() {
  const c = appContext.getBaseChar(appContext.state.activeCharId);
  const isPlayerBase = !!(c && c.id === 'char_player');
  if (!c || (!isPlayerBase && !appContext.getMember(c.id))) { appContext.state.view = 'characters'; return renderCharactersView(); }
  appContext.ensureCharProfile(c);
  const i = appContext.state.characters.indexOf(c);
  const base = 'characters.' + i;
  const mainOwn = String(c.avatarMain || '');
  const mainIsSet = !!mainOwn && !isAutoAvatarValue(c, 'main', mainOwn);

  if (isPlayerBase) {
    const displayName = (c.name && c.name.trim()) || '你';
    const roleVal = c.role === '玩家本人' ? '' : (c.role || '');
    const storyOnlyPlayerFields = [
      { key: 'appearance', label: '外貌與氣質', placeholder: '長相、身形、穿搭風格、第一印象…' },
      { key: 'personality', label: '性格特質', placeholder: '例：活潑開朗、慢熟、吐槽系、容易心軟…' },
      { key: 'speech', label: '說話方式', placeholder: '語氣、口頭禪、習慣的表達方式…' },
      { key: 'habits', label: '生活習慣', placeholder: '作息、飲食偏好、興趣、小習慣…' }
    ];
    return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
      '<div class="page-head">' +
        appContext.backButton('角色列表', 'view-characters') +
        appContext.renderBookletTitle(appContext.esc(displayName), 'Player', false) +
        '<div class="row" style="gap:6px;justify-content:flex-end">' +
          (appContext.getBuiltinCharacterSource(c.id) && c.userEdited
            ? '<button class="mini-btn" data-act="char-reset-default">' + appContext.icon('rotate') + '<span>還原預設</span></button>'
            : appContext.renderBookletStoryButton()) +
        '</div>' +
      '</div>' +

      '<div class="char-card">' +
        '<div class="char-top">' +
          '<div class="char-avatar-col">' +
            '<label class="char-avatar" aria-label="點擊上傳主要頭像">' +
              charAvatarHTML(c) +
              '<span class="char-avatar-badge">' + appContext.icon('camera') + '</span>' +
              '<input type="file" accept="image/*" data-file data-field="avatarMain" data-cid="char_player" style="display:none">' +
            '</label>' +
            (mainIsSet
              ? '<button class="char-avatar-clear" data-act="char-clear-avatar" data-field="avatarMain" data-id="char_player">清除主圖</button>'
              : '<span class="char-avatar-sub">主要頭像</span>') +
          '</div>' +
          '<div class="char-fields">' +
            '<div class="char-name-row">' +
              '<div class="card-title" style="font-size:15px">' + appContext.esc(displayName) + '</div>' +
              (displayName !== '你' ? '<span class="mini-tag subtle">你</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        avatarSlotsHTML(c) +
      '</div>' +

      '<div class="card">' +
        '<div>' +
          '<div class="card-title">基本資料' + profileScopeBadge('both') + '</div>' +
          '<div class="hint">與聊天室「個人檔案」同步。</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">姓名／暱稱</label>' +
          '<input class="input" data-bind="' + base + '.name" placeholder="" value="' + appContext.esc(c.name === '你' ? '' : (c.name || '')) + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">年齡</label>' +
          '<input class="input" data-bind="' + base + '.age" placeholder="" value="' + appContext.esc(c.age || '') + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">職業</label>' +
          '<input class="input" data-bind="' + base + '.role" placeholder="" value="' + appContext.esc(roleVal) + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">簡短自介</label>' +
          '<textarea class="textarea" rows="3" data-bind="' + base + '.profile.background" placeholder="">' + appContext.esc((c.profile && c.profile.background) || '') + '</textarea>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div>' +
          '<div class="card-title">社群帳號（選填）' + profileScopeBadge('story') + '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">X 帳號</label>' +
          '<input class="input" data-bind="' + base + '.handleX" placeholder="" value="' + appContext.esc(c.handleX || '') + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">IG 帳號</label>' +
          '<input class="input" data-bind="' + base + '.handleIG" placeholder="" value="' + appContext.esc(c.handleIG || '') + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">Threads 帳號</label>' +
          '<input class="input" data-bind="' + base + '.handleThreads" placeholder="" value="' + appContext.esc(c.handleThreads || '') + '">' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div>' +
          '<div class="card-title">角色卡' + profileScopeBadge('story') + '</div>' +
          '<div class="hint">開局時按「套用預設主角」帶入一次。</div>' +
        '</div>' +
        storyOnlyPlayerFields.map(function (f) {
          return '<div class="field">' +
            '<label class="label">' + appContext.esc(f.label) + '</label>' +
            '<textarea class="textarea" rows="3" data-bind="' + base + '.profile.' + f.key + '" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc((c.profile && c.profile[f.key]) || '') + '</textarea>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div></main>';
  }

  const memberObj = appContext.getMember(c.id);
  const enSub = memberObj && memberObj.id ? String(memberObj.id).replace(/^char_/, '').replace(/^(.)/, function (s) { return s.toUpperCase(); }) : 'Profile';
  const hasPhoneCall = !!window.MaydayChatCall;
  const dm = window.MaydayMemberProfile && typeof window.MaydayMemberProfile.getMemberDm === 'function'
    ? window.MaydayMemberProfile.getMemberDm(c.id)
    : null;
  function renderReadonlyField(label, value, badgeText) {
    const val = String(value || '').trim();
    const badge = badgeText ? ' <span class="wb-global-tag" style="display:inline-block;white-space:nowrap">' + appContext.esc(badgeText) + '</span>' : '';
    return '<div class="field">' +
      '<div class="label">' + appContext.esc(label) + badge + '</div>' +
      '<div class="style-readonly-box">' + (val ? appContext.esc(val) : '<span class="muted">（暫無內容）</span>') + '</div>' +
    '</div>';
  }
  function renderOfficialSection(title, note, bodyHTML) {
    return '<div class="official-profile-section">' +
      '<div class="official-profile-section-head">' +
        '<span class="official-profile-section-title">' + appContext.esc(title) + '</span>' +
        (note ? '<span class="official-profile-section-note">' + appContext.esc(note) + '</span>' : '') +
      '</div>' +
      bodyHTML +
    '</div>';
  }
  const sharedBaseFields = BASE_PROFILE_FIELDS.filter(function (f) { return !f.scope; });
  const storyOnlyBaseFields = BASE_PROFILE_FIELDS.filter(function (f) { return f.scope === 'story'; });
  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      appContext.backButton('角色列表', 'view-characters') +
      appContext.renderBookletTitle(appContext.esc(c.name), appContext.esc(enSub), false) +
      '<div class="row" style="gap:6px;justify-content:flex-end">' +
        appContext.renderBookletStoryButton() +
      '</div>' +
    '</div>' +

    '<div class="char-card">' +
      '<div class="char-top">' +
        '<div class="char-avatar-col">' +
          '<label class="char-avatar" aria-label="點擊上傳主要頭像（P2・角色卡・預設退回）">' +
            charAvatarHTML(c) +
            '<span class="char-avatar-badge">' + appContext.icon('camera') + '</span>' +
            '<input type="file" accept="image/*" data-file data-field="avatarMain" data-cid="' + appContext.esc(c.id) + '" style="display:none">' +
          '</label>' +
          (mainIsSet
            ? '<button class="char-avatar-clear" data-act="char-clear-avatar" data-field="avatarMain" data-id="' + appContext.esc(c.id) + '">清除主圖</button>'
            : '<span class="char-avatar-sub">主要頭像</span>') +
        '</div>' +
        '<div class="char-fields">' +
          '<div class="char-name-row">' +
            '<div class="card-title" style="font-size:15px">' + appContext.esc(c.name) + '</div>' +
          '</div>' +
          '<div class="hint">各劇本可另設身分、背景與關係。</div>' +
        '</div>' +
      '</div>' +
      avatarSlotsHTML(c) +
    '</div>' +

    '<div class="card">' +
      '<div>' +
        '<div class="card-title">自訂補充設定' + profileScopeBadge('both') + '</div>' +
        '<div class="hint">想額外加的私設、相處偏好或補充提醒寫在這裡；官方人設隨版本更新時不會覆蓋這一塊，主線劇情與聊天室都會生效。</div>' +
      '</div>' +
      '<div class="field">' +
        '<textarea class="textarea auto-grow" rows="4" data-bind="' + base + '.customPreset" placeholder="例：希望他私下更愛吃醋一點、特定的相處小習慣或額外設定…">' + appContext.esc(c.customPreset || '') + '</textarea>' +
      '</div>' +
    '</div>' +

    '<div class="card official-profile-card">' +
      '<details class="official-profile-collapse">' +
        '<summary class="official-profile-summary">' +
          '<span class="official-profile-summary-main">' +
            '<span class="card-title">角色本體</span>' +
            '<span class="wb-global-tag">唯讀</span>' +
          '</span>' +
          '<span class="official-profile-summary-hint">點開檢視</span>' +
        '</summary>' +
        '<div class="official-profile-body">' +
          '<div class="hint">由作者維護，每次更新會自動同步最新版本。各劇本另設的背景優先。</div>' +
          renderOfficialSection(
            '共用',
            '主線、私訊、電話都會參考',
            sharedBaseFields.map(function (f) {
              return renderReadonlyField(f.label, c.profile && c.profile[f.key], '');
            }).join('')
          ) +
          renderOfficialSection(
            '僅主線',
            '只在主線劇情帶入',
            storyOnlyBaseFields.map(function (f) {
              return renderReadonlyField(f.label, c.profile && c.profile[f.key], '');
            }).join('')
          ) +
        '</div>' +
      '</details>' +
    '</div>' +

    '<div class="card official-profile-card">' +
      '<details class="official-profile-collapse">' +
        '<summary class="official-profile-summary">' +
          '<span class="official-profile-summary-main">' +
            '<span class="card-title">' + (hasPhoneCall ? '聊天室與通話' : '聊天室設定') + '</span>' +
            '<span class="wb-global-tag">唯讀</span>' +
          '</span>' +
          '<span class="official-profile-summary-hint">點開檢視</span>' +
        '</summary>' +
        '<div class="official-profile-body">' +
          '<div class="hint">由作者維護，每次更新會自動同步最新版本。會依目前關係自動套用對應階段。</div>' +
          renderOfficialSection(
            '打字與群組',
            '',
            renderReadonlyField('打字習慣', dm && dm.typingStyle, '主線手機・聊天室共用') +
            renderReadonlyField('團員群組互動', c.profile && c.profile.typing, '群組')
          ) +
          renderOfficialSection(
            '一對一私訊',
            '依關係自動套用',
            renderReadonlyField('通用', dm && dm.common, '') +
            renderReadonlyField('曖昧', dm && dm.flirting, '') +
            renderReadonlyField('交往', dm && dm.dating, '')
          ) +
          (hasPhoneCall ? renderOfficialSection(
            '日常通話',
            '電話專用 · 方括號語氣標記僅用於播音',
            renderReadonlyField('通用', c.profile && c.profile.dailyCall, '')
          ) : '') +
        '</div>' +
      '</details>' +
    '</div>' +
  '</div></main>';
}

/* ============================================================
   Slide-over Sidebar (Unified Menu + Subpages)
   ============================================================ */

function sidebarSubTitle(page) {
  if (page === 'char-detail') {
    const c = appContext.findChar(appContext.state.activeCharId);
    return c ? (c.name || '角色檔案') : '角色檔案';
  }
  if (page === 'summary-detail') {
    const b = appContext.state.storySummary && appContext.state.storySummary.batches.find((x) => x.id === appContext.state.activeBatchId);
    return b ? b.label : '區間摘要';
  }
  const subTitles = {
    state: '此刻局勢',
    characters: '人物檔案',
    saves: '存檔紀錄',
    summary: '劇情摘要'
  };
  return subTitles[page] || '本局選單';
}

function renderSidebarHead() {
 const page = appContext.state.sidebarPage || 'menu';
 const backTarget = page === 'char-detail' ? 'characters' : (page === 'summary-detail' ? 'summary' : 'menu');
 return '' +
   '<div class="drawer-head-left">' +
     (page === 'menu'
       ? '<div class="drawer-title">' + appContext.icon('menu') + '<span>本局選單</span>' + appContext.AG_LEAF_SVG + '</div>'
       : '<button class="drawer-back-btn" data-act="sidebar-page" data-page="' + backTarget + '">' + appContext.icon('arrowLeft') + '<span>返回</span></button>' +
         '<div class="drawer-title"><span>' + appContext.esc(sidebarSubTitle(page)) + '</span></div>') +
   '</div>' +
   '<div class="drawer-head-actions">' +
     '<button class="drawer-icon-btn" data-act="sidebar-settings" aria-label="前往設定（API・世界書）">' + appContext.icon('gear') + '</button>' +
     '<button class="drawer-icon-btn" data-act="close-sidebar" aria-label="關閉側邊欄">' + appContext.icon('close') + '</button>' +
   '</div>';
}

function renderSidebarFoot() {
  const page = appContext.state.sidebarPage || 'menu';
  const backTarget = page === 'char-detail' ? 'characters' : (page === 'summary-detail' ? 'summary' : 'menu');
  return (page === 'menu'
    ? '<button class="drawer-exit" data-act="exit-modal-open">' + appContext.icon('logOut') + '<span>退出劇本</span></button>'
    : '<button class="btn" data-act="sidebar-page" data-page="' + backTarget + '">' + appContext.icon('arrowLeft') + '<span>' + (page === 'char-detail' ? '返回檔案' : (page === 'summary-detail' ? '返回摘要' : '返回選單')) + '</span></button>' +
      '<button class="btn btn-primary grow" data-act="sidebar-done">完成並返回閱讀</button>');
}

function renderSidebar() {
  if (!appContext.state.sidebarOpen) return '';
  const page = appContext.state.sidebarPage || 'menu';
  return '<div class="overlay" data-act="close-sidebar"></div>' +
    '<aside class="drawer preview-sidebar' + (page === 'menu' ? ' preview-sidebar-menu' : '') + '">' +
      '<div class="drawer-head">' + renderSidebarHead() + '</div>' +
      '<div class="drawer-body">' + renderSidebarBody(page) + '</div>' +
      '<div class="drawer-foot">' + renderSidebarFoot() + '</div>' +
    '</aside>';
}

/* 側邊欄採持久化節點：只更新內容，不重建 overlay / drawer，
   否則每次點按鈕都會重播 fade / slide 動畫（畫面會閃回主線頁再開） */
let sidebarCloseTimer = null;
let lastSidebarPage = '';

function renderSidebarHost() {
  const host = document.getElementById('sidebar-host');
  if (!host) return;

  if (!appContext.state.sidebarOpen) {
    lastSidebarPage = '';
    const overlay = host.querySelector('.overlay');
    const drawer = host.querySelector('.drawer');
    if (!overlay && !drawer) return;
    if (overlay) overlay.classList.remove('is-open');
    if (drawer) drawer.classList.remove('is-open');
    clearTimeout(sidebarCloseTimer);
    sidebarCloseTimer = setTimeout(() => {
      if (!appContext.state.sidebarOpen) host.innerHTML = '';
    }, 280);
    return;
  }

  clearTimeout(sidebarCloseTimer);
  const currentPage = appContext.state.sidebarPage || 'menu';
  let drawer = host.querySelector('.drawer');
  if (!drawer) {
    host.innerHTML = renderSidebar();
    lastSidebarPage = currentPage;
    appContext.autoGrowAllTextareas(host);
    const overlay = host.querySelector('.overlay');
    drawer = host.querySelector('.drawer');
    if (drawer) void drawer.offsetWidth;
    if (overlay) overlay.classList.add('is-open');
    if (drawer) drawer.classList.add('is-open');
    return;
  }
  const overlay = host.querySelector('.overlay');
  if (overlay) overlay.classList.add('is-open');
  drawer.classList.add('is-open');
  drawer.classList.toggle('preview-sidebar-menu', currentPage === 'menu');

  const head = host.querySelector('.drawer-head');
  const body = host.querySelector('.drawer-body');
  const foot = host.querySelector('.drawer-foot');
  const pageChanged = currentPage !== lastSidebarPage;
  lastSidebarPage = currentPage;
  const scroll = body ? body.scrollTop : 0;

  if (head) head.innerHTML = renderSidebarHead();
  if (body) {
    body.innerHTML = renderSidebarBody(currentPage);
    appContext.autoGrowAllTextareas(body);
    body.scrollTop = pageChanged ? 0 : scroll;
    if (pageChanged) {
      body.classList.remove('is-page-in');
      void body.offsetWidth;
      body.classList.add('is-page-in');
    }
  }
  if (foot) foot.innerHTML = renderSidebarFoot();
}

function renderSidebarBody(page) {
  if (page === 'state') return renderStateSubpage();
  if (page === 'characters') return renderCharacterSubpage();
  if (page === 'char-detail') return renderCharacterDetailSubpage();
  if (page === 'saves') return renderSavesSubpage();
  if (page === 'summary') return renderSummarySubpage();
  if (page === 'summary-detail') return renderSummaryDetailSubpage();
  return renderSidebarMenu();
}

function renderStatBarHTML(f, val) {
  const k = String(f.key || '').trim();
  const isUnset = val === undefined || val === null || val === '';
  if (f.noEnd) {
    return '<div class="stat-unbounded">' +
      '<span class="stat-bar-key">' + appContext.esc(k) + '</span>' +
      '<span class="stat-pill">' + (isUnset ? '<span class="muted">待推算</span>' : '<span class="muted tiny">∞</span>' + appContext.esc(val)) + '</span>' +
    '</div>';
  }
  const start = f.startVal != null ? Number(f.startVal) : 0;
  const end = f.endVal != null ? Number(f.endVal) : 100;
  const num = isUnset ? start : Number(val);
  const span = end - start;
  const pct = isUnset ? 0 : (span > 0 ? Math.max(0, Math.min(100, ((num - start) / span) * 100)) : 100);
  return '<div class="stat-bar-item">' +
    '<div class="stat-bar-head">' +
      '<span class="stat-bar-key">' + appContext.esc(k) + '</span>' +
      '<span class="stat-bar-val">' + (isUnset ? '待推算' : appContext.esc(num) + ' / ' + appContext.esc(end)) + '</span>' +
    '</div>' +
    '<div class="stat-track"><div class="stat-fill" style="transform:scaleX(' + (pct / 100).toFixed(4) + ')"></div></div>' +
  '</div>';
}

function renderSidebarMenu() {
 const activeScript = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
 const activeSource = appContext.activeProfile();
 const activeSourceId = activeSource ? activeSource.id : '';
 const saveCount = (appContext.state.saves || []).filter((s) => s.scriptId === appContext.state.activeScriptId).length;
 const castHTML = appContext.state.activeProtagonistIds.map((id) => {
   const m = appContext.getMember(id);
   return m
     ? '<span class="info-cast-member"><span class="dot" style="background:' + appContext.esc(m.color) + '"></span>' + appContext.esc(m.shortName) + '</span>'
     : '';
 }).filter(Boolean).join('') || '<span class="info-cast-member muted">無特定對象</span>';

 return '' +
   '<div class="info-toggle-card preview-sidebar-session">' + appContext.SIDEBAR_SESSION_FRAME +
     '<div class="row between">' +
       '<span class="info-session-title">' + appContext.esc(activeScript ? activeScript.title : '戀愛模擬器') + '</span>' +
       '<span class="round-pill preview-session-round">' + (appContext.state.lightTheme ? '第 ' + appContext.esc(appContext.currentRound()) + ' 回' : '# 第 ' + appContext.esc(appContext.currentRound()) + ' 回') + '</span>' +
     '</div>' +
     '<div class="info-cast-row">' +
       '<div class="info-cast-list">' + castHTML + '</div>' +
       '<button class="info-reconfig-btn" data-act="init-start" data-script-id="' + appContext.esc(appContext.state.activeScriptId) + '">重新配置</button>' +
     '</div>' +
     '<div class="info-toggle-divider"></div>' +
     '<button class="info-toggle-row" data-act="pov-switch" aria-pressed="' + (appContext.state.showPov ? 'true' : 'false') + '">' +
       '<span class="info-toggle-label">顯示角色視角卡片</span>' +
       '<span class="switch ' + (appContext.state.showPov ? 'on' : '') + '" aria-hidden="true"></span>' +
     '</button>' +
   '</div>' +

   '<div class="sidebar-section">' +
     sidebarSectionHeading('狀態', 'Status') +
     '<div class="sidebar-group">' +
       '<button class="sidebar-row" data-act="now-modal-open">' +
         '<span class="sidebar-row-ic">' + appContext.icon('compass') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">此刻局勢</span></span>' +
         '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
       '</button>' +
       '<button class="sidebar-row" data-act="char-status-modal-open">' +
         '<span class="sidebar-row-ic">' + appContext.icon('eye') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">人物動態</span></span>' +
         '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
       '</button>' +
     '</div>' +
   '</div>' +

   '<div class="sidebar-section">' +
     sidebarSectionHeading('紀錄', 'Records') +
     '<div class="sidebar-group">' +
       '<button class="sidebar-row" data-act="sidebar-page" data-page="characters">' +
         '<span class="sidebar-row-ic">' + appContext.icon('users') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">人物檔案</span></span>' +
         '<span class="sidebar-row-meta">' + appContext.getScriptCharacters(activeScript, false).length + ' 位</span>' +
         '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
       '</button>' +
       '<button class="sidebar-row" data-act="sidebar-page" data-page="saves">' +
         '<span class="sidebar-row-ic">' + appContext.icon('save') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">存檔</span></span>' +
         '<span class="sidebar-row-meta">' + saveCount + ' 筆</span>' +
         '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
       '</button>' +
       '<button class="sidebar-row" data-act="sidebar-page" data-page="summary">' +
         '<span class="sidebar-row-ic">' + appContext.icon('fileText') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">摘要</span></span>' +
         '<span class="sidebar-row-meta">每 20 回</span>' +
         '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
       '</button>' +
     '</div>' +
   '</div>' +

   '<div class="sidebar-section">' +
     sidebarSectionHeading('連線', 'Connection') +
     '<div class="sidebar-group">' +
       '<div class="api-pick-anchor">' +
         '<button class="sidebar-row" data-act="api-pick-toggle" aria-expanded="' + (appContext.state.apiPickOpen ? 'true' : 'false') + '">' +
           '<span class="sidebar-row-ic">' + appContext.icon('plug') + '</span>' +
           '<span class="sidebar-row-main"><span class="sidebar-row-title">API 來源</span></span>' +
           '<span class="sidebar-row-meta sidebar-row-meta-api">' + appContext.esc(activeSource ? (activeSource.name || '未命名來源') : '未設定') + '</span>' +
           '<span class="sidebar-row-arrow">' + appContext.icon(appContext.state.apiPickOpen ? 'chevronDown' : 'chevronRight') + '</span>' +
         '</button>' +
         (appContext.state.apiPickOpen
           ? '<div class="api-pick-panel">' +
               (appContext.state.apiProfiles.length
                 ? appContext.state.apiProfiles.map(function (p) {
                     const isOn = p.id === activeSourceId;
                     return '<button class="api-pick-item' + (isOn ? ' on' : '') + '" data-act="api-quick-use" data-id="' + appContext.esc(p.id) + '">' +
                       '<span class="api-pick-main">' +
                         '<span class="api-pick-name-row">' +
                           '<span class="api-pick-name">' + appContext.esc(p.name || '未命名 API 來源') + '</span>' +
                           (isOn ? '<span class="mini-tag">使用中</span>' : '') +
                         '</span>' +
                         '<span class="api-pick-model">' + appContext.esc(p.model || '未填寫模型') + '</span>' +
                       '</span>' +
                       (isOn ? '<span class="api-pick-check">' + appContext.icon('check') + '</span>' : '') +
                     '</button>';
                   }).join('')
                 : '<div class="api-pick-empty">尚未設定 API 來源，請先到設定新增</div>') +
             '</div>'
           : '') +
       '</div>' +
     '</div>' +
   '</div>';
}

function renderStateSubpage() {
  const editing = appContext.state.editingNowState;
  const script = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const fields = appContext.getGlobalNowFields(script);
  const vals = appContext.state.nowValues || {};

  return '' +
    '<div class="row between">' +
      '<div><div class="card-title">此刻局勢</div><div class="hint">AI 隨劇情更新，也可手動編輯。</div></div>' +
      '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="now-edit-toggle">' +
        appContext.icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
      '</button>' +
    '</div>' +

    (editing
      ? '<div class="stack">' +
          '<div class="grid2">' +
            '<div class="field"><label class="label">當前時間</label><input class="input" data-bind="meta.time" value="' + appContext.esc(appContext.state.meta.time) + '"></div>' +
            '<div class="field"><label class="label">當前地點</label><input class="input" data-bind="meta.location" value="' + appContext.esc(appContext.state.meta.location) + '"></div>' +
          '</div>' +
          fields.map((f) => {
            const k = String(f.key || '').trim();
            if (!k) return '';
            const cur = vals[k];
            const isUnset = cur === undefined || cur === null;
            if (f.type === 'number') {
              const rangeHint = f.noEnd ? '無上限' : ('上限 ' + (f.endVal != null ? f.endVal : 100));
              return '<div class="field">' +
                '<label class="label">・' + appContext.esc(k) + '（數值｜' + appContext.esc(rangeHint) + '）</label>' +
                '<input class="input mono" type="number" data-now-val="' + appContext.esc(k) + '" data-now-type="number" placeholder="留空待 AI 推算" value="' + (isUnset ? '' : appContext.esc(cur)) + '">' +
              '</div>';
            }
            return '<div class="field">' +
              '<label class="label">・' + appContext.esc(k) + '</label>' +
              '<textarea class="textarea" rows="2" data-now-val="' + appContext.esc(k) + '" data-now-type="text" placeholder="留空待 AI 推算">' + (isUnset ? '' : appContext.esc(cur)) + '</textarea>' +
            '</div>';
          }).join('') +
        '</div>'
      : '<div class="now-list">' +
          '<div class="now-row"><span class="now-key">・時間</span><span class="now-val">' + appContext.esc(appContext.state.meta.time || '（尚無紀錄）') + '</span></div>' +
          '<div class="now-row"><span class="now-key">・地點</span><span class="now-val">' + appContext.esc(appContext.state.meta.location || '（尚無紀錄）') + '</span></div>' +
          fields.map((f) => {
            const k = String(f.key || '').trim();
            if (!k) return '';
            const cur = vals[k];
            const isUnset = cur === undefined || cur === null || cur === '';
            let display = '';
            if (isUnset) {
              display = '<span class="muted">待 AI 推算</span>';
            } else if (f.type === 'number') {
              display = '<span class="mono">' + appContext.esc(cur) + (f.noEnd ? '' : ' / ' + appContext.esc(f.endVal != null ? f.endVal : 100)) + '</span>';
            } else {
              display = appContext.esc(cur);
            }
            return '<div class="now-row">' +
              '<span class="now-key">・' + appContext.esc(k) + '</span>' +
              '<span class="now-val">' + display + '</span>' +
            '</div>';
          }).join('') +
        '</div>');
}

function charAvatarHTML(c) {
  const initial = (c.name || '?').trim().charAt(0) || '?';
  return '<div class="avatar ' + (c.isPlayer ? 'me ' : '') + '" data-initial="' + appContext.esc(initial) + '">' +
    avatarImgFor(c, 'main', c.name || '', initial) +
  '</div>';
}

/* ---------- 頭像解析：一個「主要」＋四個「分開自訂」（同一個角色最多 5 張） ----------
   1. 主要：什麼都沒設定時，全部地方都用這張；左側角色卡、「選男主（P2）」那一頁也是用這張
        assets/ashin.png              （或放 assets/common/ashin.png，同義）
   2. 聊天：      assets/chat/ashin.png
   3. X：         assets/social/x/ashin.png
   4. IG：        assets/social/ig/ashin.png
   5. Threads：   assets/social/threads/ashin.png
   有放的才蓋掉「主要」，沒放就自動往上退；全部都找不到才退回姓名首字。
   角色編輯頁「上傳頭像／上傳社交頭像」上傳的圖，優先度最高（存在存檔裡）。 */
function avatarSlug(c) {
  if (!c) return '';
  const id = String(c.id || '');
  return appContext.getMember(id) ? id.replace(/^char_/, '') : id;
}

function isUploadedSrc(s) { return /^(data:|https?:|blob:|file:)/i.test(String(s || '')); }

function platformOf(kind) {
  if (/threads/i.test(kind)) return 'threads';
  if (/ig|instagram/i.test(kind)) return 'ig';
  return 'x';
}

function charAvatarFieldOf(kind) {
  if (kind === 'main') return 'avatarMain';
  if (kind === 'chat') return 'avatar';
  const p = platformOf(kind);
  return p === 'ig' ? 'socialIG' : (p === 'threads' ? 'socialThreads' : 'socialX');
}

/* 系統自動填入的預設路徑（不是使用者自己選的），不該影響優先順序 */
function isAutoAvatarValue(c, kind, value) {
  const s = String(value || '').replace(/\.[a-z0-9]{2,5}(?:[?#].*)?$/i, '');
  if (!s || !c) return false;
  const slug = avatarSlug(c), id = String(c.id || '');
  if (kind === 'chat') return s === appContext.ASSETS.chat + slug || s === appContext.ASSETS.chat + id;
  if (kind !== 'main') return s === appContext.ASSETS.social + slug || s === appContext.ASSETS.social + id;
  return false;
}

function charAvatarBases(c, kind) {
  if (!c) return [];
  const slug = avatarSlug(c), id = String(c.id || '');
  const stripExt = function (v) { return String(v || '').replace(/\.[a-z0-9]{2,5}(?:[?#].*)?$/i, ''); };
  const own = String(c[charAvatarFieldOf(kind)] || '');
  if (isUploadedSrc(own)) return [own];
  const ownBase = stripExt(own);
  const customOwn = (ownBase && !isAutoAvatarValue(c, kind, own)) ? ownBase : '';

  // 「主要」那張也可能是上傳的圖或手打的路徑 → 其他四格都拿它當退路
  const mainVal = String(c.avatarMain || '');
  let mainFallback = '';
  if (kind !== 'main' && mainVal) {
    if (isUploadedSrc(mainVal)) mainFallback = mainVal;
    else if (!isAutoAvatarValue(c, 'main', mainVal)) mainFallback = stripExt(mainVal);
  }
  const mainFiles = [appContext.ASSETS.common + slug, appContext.ASSETS.common + id, appContext.ASSETS.root + slug, appContext.ASSETS.root + id];
  const tail = (mainFallback ? [mainFallback] : []).concat(mainFiles);

  let list;
  if (kind === 'main') {
    list = mainFiles.slice();
  } else if (kind === 'chat') {
    list = [appContext.ASSETS.chat + slug, appContext.ASSETS.chat + id].concat(tail);
  } else {
    const p = platformOf(kind);
    const plate = [appContext.ASSETS.social + p + '/' + slug, appContext.ASSETS.social + p + '/' + id];
    list = plate.concat(tail);
    // 舊版「一張社群共用」的欄位：五格都還沒設定時才當備援
    const legacy = String(c.socialAvatar || '');
    if (isUploadedSrc(legacy) && !own) list = plate.concat([legacy], tail);
  }
  if (customOwn) list.unshift(customOwn);
  return list.filter(function (v, i) { return v && list.indexOf(v) === i; });
}

function avatarSlotsHTML(c) {
  const initial = (c.name || '?').trim().charAt(0) || '?';
  const secondary = appContext.AVATAR_SLOT_DEFS.filter(function (s2) { return s2.kind !== 'main'; });
  return '<div class="avatar-slots-head">' +
      '<span class="avatar-slots-title">其他場合頭像（選填）</span>' +
      '<span class="avatar-slots-hint">預設使用主要頭像</span>' +
    '</div>' +
    '<div class="avatar-rows">' +
      secondary.map(function (s2) {
        const own = String(c[s2.field] || '');
        const isSet = !!own && !isAutoAvatarValue(c, s2.kind, own);
        return '<div class="avatar-row' + (isSet ? ' set' : '') + '">' +
          '<div class="avatar avatar-row-img" data-initial="' + appContext.esc(initial) + '">' +
            avatarImgFor(c, s2.kind, c.name || '', initial) +
          '</div>' +
          '<div class="avatar-row-info">' +
            '<div class="avatar-row-title">' + appContext.esc(s2.label) + '</div>' +
          '</div>' +
          '<div class="avatar-row-actions">' +
            '<label class="btn">' + appContext.icon('upload') + '<span>' + (isSet ? '更換' : '上傳') + '</span>' +
              '<input type="file" accept="image/*" data-file data-field="' + s2.field + '" data-cid="' + appContext.esc(c.id) + '" style="display:none">' +
            '</label>' +
            (isSet ? '<button class="icon-del" data-act="char-clear-avatar" data-field="' + s2.field + '" data-id="' + appContext.esc(c.id) + '" aria-label="清除自訂，改回沿用主要頭像">' + appContext.icon('close') + '</button>' : '') +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
}

function avatarImgFor(c, kind, alt, initial) {
  if (!c) return appContext.esc(initial);
  const bases = charAvatarBases(c, kind);
  return appContext.avatarImgHTML(bases[0] || '', alt, initial, '', bases.slice(1));
}

function renderCharacterSubpage() {
  const sc = appContext.getActiveScriptObj();
  if (!sc) return '<div class="empty">尚未選擇劇本</div>';
  const cast = appContext.ensureScriptCast(sc);
  const activeMayday = appContext.MAYDAY_MEMBERS.map(function (m) { return appContext.getMergedChar(sc, m.id); }).filter(function (c) { return c && c.enabled; });
  const hiddenMayday = appContext.MAYDAY_MEMBERS.map(function (m) { return appContext.getMergedChar(sc, m.id); }).filter(function (c) { return c && !c.enabled; });
  const player = appContext.getMergedChar(sc, 'char_player');
  const npcs = (cast.npcs || []).map(function (n) { return appContext.getMergedChar(sc, n.id); }).filter(Boolean);

  return '' +
    '<div class="sidebar-section">' +
      '<div class="sidebar-section-label">女主</div>' +
      '<div class="sidebar-group">' +
        '<button class="sidebar-row" data-act="char-open" data-id="char_player">' +
          charAvatarHTML(player) +
          '<span class="sidebar-row-main">' +
            '<span class="row" style="gap:6px">' +
              '<span class="sidebar-row-title">' + appContext.esc(player.name || '你') + '</span>' +
              '<span class="player-tag">本劇本女主</span>' +
            '</span>' +
            '<span class="sidebar-row-sub">' + appContext.esc((player.role && player.role !== '玩家本人') ? player.role : '每個劇本獨立名字、頭像與角色檔案') + '</span>' +
          '</span>' +
          '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
        '</button>' +
      '</div>' +
    '</div>' +

    '<div class="sidebar-section">' +
      '<div class="sidebar-section-label">五月天（本劇本登場 ' + activeMayday.length + ' / 5）</div>' +
      (activeMayday.length
        ? '<div class="sidebar-group">' +
            activeMayday.map(function (c) {
              return '<button class="sidebar-row" data-act="char-open" data-id="' + appContext.esc(c.id) + '">' +
                charAvatarHTML(c) +
                '<span class="sidebar-row-main">' +
                  '<span class="row" style="gap:6px">' +
                    '<span class="sidebar-row-title">' + appContext.esc(c.name) + '</span>' +
                    (c.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
                  '</span>' +
                  '<span class="sidebar-row-sub">' + appContext.esc(c.role || '編輯劇本設定') + '</span>' +
                '</span>' +
                '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
              '</button>';
            }).join('') +
          '</div>'
        : '<div class="empty">尚無登場成員</div>') +
      (hiddenMayday.length
        ? '<div class="cast-disabled-box">' +
            '<div class="tiny muted">未在本劇本登場（不進 AI prompt，設定資料仍保留）：</div>' +
            '<div class="row-wrap">' +
              hiddenMayday.map(function (c) {
                return '<button class="btn" style="padding:4px 9px;font-size:11px" data-act="cast-toggle-enabled" data-id="' + appContext.esc(c.id) + '">' +
                  appContext.icon('plus') + '<span>' + appContext.esc(appContext.getMember(c.id).shortName) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="sidebar-section">' +
      '<div class="row between">' +
        '<div class="sidebar-section-label">其他角色' + (npcs.length ? '（' + npcs.length + '）' : '') + '</div>' +
        '<button class="btn" style="padding:4px 9px;font-size:11px" data-act="cast-npc-add">' + appContext.icon('userPlus') + '<span>新增 NPC</span></button>' +
      '</div>' +
      (npcs.length
        ? '<div class="sidebar-group">' +
            npcs.map(function (c) {
              return '<button class="sidebar-row" data-act="char-open" data-id="' + appContext.esc(c.id) + '">' +
                charAvatarHTML(c) +
                '<span class="sidebar-row-main">' +
                  '<span class="row" style="gap:6px">' +
                    '<span class="sidebar-row-title">' + appContext.esc(c.name || '未命名 NPC') + '</span>' +
                    (c.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
                  '</span>' +
                  (c.role ? '<span class="sidebar-row-sub">' + appContext.esc(c.role) + '</span>' : '') +
                '</span>' +
                '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
              '</button>';
            }).join('') +
          '</div>'
        : '<div class="empty">尚無其他角色</div>') +
    '</div>';
}

function renderCharacterDetailSubpage() {
  const sc = appContext.getActiveScriptObj();
  // 刻意保留（稽核 MIX-08）：資料異常時直接把側邊欄切回角色列表，避免卡在空白頁。
  if (!sc) { appContext.state.sidebarPage = 'characters'; return renderCharacterSubpage(); }
  const cast = appContext.ensureScriptCast(sc);
  const id = appContext.state.activeCharId;

  /* 1. 五月天成員（單劇本設定） */
  if (appContext.getMember(id)) {
    const base = appContext.getBaseChar(id);
    const sub = cast.members[id];
    const merged = appContext.getMergedChar(sc, id);
    if (!sub || !merged) { appContext.state.sidebarPage = 'characters'; return renderCharacterSubpage(); }
    const hasOverride = !!sub.avatarOverride;

    return '' +
      '<div class="char-card">' +
        '<div class="char-top">' +
          '<div class="char-avatar-col">' +
            '<label class="char-avatar" aria-label="上傳本劇本專屬主要頭像（覆寫本體；其餘場合沿用本體）">' +
              charAvatarHTML(merged) +
              '<span class="char-avatar-badge">' + appContext.icon('camera') + '</span>' +
              '<input type="file" accept="image/*" data-cast-file data-cid="' + appContext.esc(id) + '" style="display:none">' +
            '</label>' +
            (hasOverride
              ? '<button class="char-avatar-clear" data-act="cast-clear-override" data-id="' + appContext.esc(id) + '">還原本體圖</button>'
              : '<span class="char-avatar-sub">覆寫主圖</span>') +
          '</div>' +
          '<div class="char-fields">' +
            '<div class="char-name-row">' +
              '<span class="card-title" style="font-size:14.5px">' + appContext.esc(merged.name) + '</span>' +
              (sub.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
            '</div>' +
            '<div class="tiny muted">僅影響本劇本。本體請至「角色」修改。</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="gap:10px">' +
        '<div class="row between">' +
          '<span class="info-toggle-label">本劇本登場</span>' +
          '<button class="switch ' + (sub.enabled ? 'on' : '') + '" data-act="cast-toggle-enabled" data-id="' + appContext.esc(id) + '"></button>' +
        '</div>' +
        '<div class="info-toggle-divider"></div>' +
        '<div class="row between">' +
          '<span class="info-toggle-label">可攻略（僅本劇本）</span>' +
          '<button class="switch ' + (sub.romanceable ? 'on' : '') + '" data-act="cast-toggle-romance" data-id="' + appContext.esc(id) + '"></button>' +
        '</div>' +
        '<div class="info-toggle-divider"></div>' +
        '<div class="row between">' +
          '<span class="info-toggle-label">角色層級（僅本劇本）</span>' +
          '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr;padding:2px;width:152px;flex:0 0 auto">' +
            '<button class="seg-btn ' + (sub.tier === 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px" data-act="cast-toggle-tier" data-id="' + appContext.esc(id) + '" data-tier="important">重要 NPC</button>' +
            '<button class="seg-btn ' + (sub.tier !== 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px;' + (sub.romanceable ? 'opacity:.35;cursor:not-allowed;' : '') + '" data-act="cast-toggle-tier" data-id="' + appContext.esc(id) + '" data-tier="other">其他 NPC</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<span class="card-title">單劇本設定</span>' +
        '<div class="field"><label class="label">身分／職業／稱號</label>' +
          '<input class="input" data-cast-bind="members.' + appContext.esc(id) + '.role" placeholder="例：身分或職業，如醫師、學生、攝影師" value="' + appContext.esc(sub.role || '') + '"></div>' +
        '<div class="field"><label class="label">與你的關係</label>' +
          '<input class="input" data-cast-bind="members.' + appContext.esc(id) + '.relation" placeholder="例：同事、大學同學、鄰居" value="' + appContext.esc(sub.relation || '') + '"></div>' +
        '<div class="field"><label class="label">外貌補充（不覆蓋本體）</label>' +
          '<div class="base-readonly-box">【本體外貌（唯讀）】' + appContext.esc(((base && base.profile && base.profile.appearance) || '').slice(0, 120)) + (base && base.profile && base.profile.appearance && base.profile.appearance.length > 120 ? '…' : '') + '</div>' +
          '<textarea class="textarea" rows="2" data-cast-bind="members.' + appContext.esc(id) + '.appearance_add" placeholder="例：本劇本中的穿著或外貌特徵，如白袍、短髮…">' + appContext.esc(sub.appearance_add || '') + '</textarea></div>' +
        '<div class="field"><label class="label">本劇本背景與所屬</label>' +
          '<textarea class="textarea" rows="4" data-cast-bind="members.' + appContext.esc(id) + '.background" placeholder="此劇本世界觀下的經歷與現況…">' + appContext.esc(appContext.memberBackground(id, sub.background)) + '</textarea></div>' +
      '</div>';
  }

  /* 2. 本劇本女主 */
  if (id === 'char_player') {
    const p = cast.player;
    const mergedP = appContext.getMergedChar(sc, 'char_player');
    const roleVal = p.role === '玩家本人' ? '' : (p.role || '');
    const baseP = appContext.getBaseChar ? appContext.getBaseChar('char_player') : null;
    const hasDefP = !!(baseP && (
      (baseP.name && baseP.name !== '你') ||
      String(baseP.age || '').trim() ||
      (baseP.role && baseP.role !== '玩家本人') ||
      String((baseP.profile && baseP.profile.background) || '').trim() ||
      String(baseP.avatarMain || '').trim()
    ));
    return '' +
      '<div class="char-card me">' +
        '<div class="char-top">' +
          '<div class="char-avatar-col">' +
            '<label class="char-avatar" aria-label="上傳本劇本女主頭像">' +
              charAvatarHTML(mergedP) +
              '<span class="char-avatar-badge">' + appContext.icon('camera') + '</span>' +
              '<input type="file" accept="image/*" data-cast-file data-cid="char_player" style="display:none">' +
            '</label>' +
            (p.avatarMain ? '<button class="char-avatar-clear" data-act="cast-clear-override" data-id="char_player">清除頭像</button>' : '<span class="char-avatar-sub">女主頭像</span>') +
          '</div>' +
          '<div class="char-fields">' +
            '<div class="char-name-row">' +
              '<input class="input grow" data-cast-bind="player.name" placeholder="本劇本女主名字" value="' + appContext.esc(p.name || '你') + '">' +
              '<span class="player-tag">本劇本女主</span>' +
            '</div>' +
            '<input class="input" style="font-size:11px" data-cast-bind="player.role" placeholder="身分／職業（選填）" value="' + appContext.esc(roleVal) + '">' +
            '<div class="tiny muted">僅影響本劇本，不影響預設主角。</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row between">' +
          '<span class="card-title">女主檔案</span>' +
          (hasDefP ? '<button class="mini-btn" type="button" data-act="cast-apply-default-player">' + appContext.icon('userPlus') + '<span>套用預設主角</span></button>' : '') +
        '</div>' +
        '<div class="field"><label class="label">年齡</label><input class="input" data-cast-bind="player.age" placeholder="例：25歲" value="' + appContext.esc(p.age || '') + '"></div>' +
        appContext.CHAR_PROFILE_FIELDS.map(function (f) {
          return '<div class="field"><label class="label">' + appContext.esc(f.label) + '</label>' +
            '<textarea class="textarea" rows="3" data-cast-bind="player.profile.' + f.key + '" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc((p.profile && p.profile[f.key]) || '') + '</textarea></div>';
        }).join('') +
      '</div>' +
      '<div class="card">' +
        '<div>' +
          '<span class="card-title">本劇本社群帳號（選填）</span>' +
          '<div class="tiny muted">改名時會自動清空，避免帳號與本劇本名字不一致。</div>' +
        '</div>' +
        '<div class="field"><label class="label">X 帳號</label><input class="input" data-cast-bind="player.handleX" placeholder="" value="' + appContext.esc(p.handleX || '') + '"></div>' +
        '<div class="field"><label class="label">IG 帳號</label><input class="input" data-cast-bind="player.handleIG" placeholder="" value="' + appContext.esc(p.handleIG || '') + '"></div>' +
        '<div class="field"><label class="label">Threads 帳號</label><input class="input" data-cast-bind="player.handleThreads" placeholder="" value="' + appContext.esc(p.handleThreads || '') + '"></div>' +
      '</div>';
  }

  /* 3. 本劇本自訂 NPC */
  const ni = (cast.npcs || []).findIndex(function (x) { return x && x.id === id; });
  if (ni < 0) { appContext.state.sidebarPage = 'characters'; return renderCharacterSubpage(); }
  const npc = cast.npcs[ni];
  const mergedNpc = appContext.getMergedChar(sc, id);

  return '' +
    '<div class="char-card">' +
      '<div class="char-top">' +
        '<div class="char-avatar-col">' +
          '<label class="char-avatar" aria-label="上傳 NPC 頭像">' +
            charAvatarHTML(mergedNpc) +
            '<span class="char-avatar-badge">' + appContext.icon('camera') + '</span>' +
            '<input type="file" accept="image/*" data-cast-file data-cid="' + appContext.esc(id) + '" style="display:none">' +
          '</label>' +
          (npc.avatarMain ? '<button class="char-avatar-clear" data-act="cast-clear-override" data-id="' + appContext.esc(id) + '">清除頭像</button>' : '<span class="char-avatar-sub">頭像</span>') +
        '</div>' +
        '<div class="char-fields">' +
          '<input class="input" data-cast-bind="npcs.' + ni + '.name" placeholder="NPC 名字" value="' + appContext.esc(npc.name || '') + '">' +
          '<input class="input" style="font-size:11px" data-cast-bind="npcs.' + ni + '.role" placeholder="身分／職業" value="' + appContext.esc(npc.role || '') + '">' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="card" style="gap:10px">' +
      '<div class="row between"><span class="info-toggle-label">可攻略</span><button class="switch ' + (npc.romanceable ? 'on' : '') + '" data-act="cast-toggle-romance" data-id="' + appContext.esc(id) + '"></button></div>' +
      '<div class="info-toggle-divider"></div>' +
      '<div class="row between">' +
        '<span class="info-toggle-label">角色層級</span>' +
        '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr;padding:2px;width:152px;flex:0 0 auto">' +
          '<button class="seg-btn ' + (npc.tier === 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px" data-act="cast-toggle-tier" data-id="' + appContext.esc(id) + '" data-tier="important">重要 NPC</button>' +
          '<button class="seg-btn ' + (npc.tier !== 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px;' + (npc.romanceable ? 'opacity:.35;cursor:not-allowed;' : '') + '" data-act="cast-toggle-tier" data-id="' + appContext.esc(id) + '" data-tier="other">其他 NPC</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<span class="card-title">NPC 檔案</span>' +
      '<div class="field"><label class="label">年齡</label><input class="input" data-cast-bind="npcs.' + ni + '.age" value="' + appContext.esc(npc.age || '') + '"></div>' +
      '<div class="field"><label class="label">與你的關係</label><input class="input" data-cast-bind="npcs.' + ni + '.relation" value="' + appContext.esc(npc.relation || '') + '"></div>' +
      appContext.CHAR_PROFILE_FIELDS.map(function (f) {
        return '<div class="field"><label class="label">' + appContext.esc(f.label) + '</label>' +
          '<textarea class="textarea" rows="3" data-cast-bind="npcs.' + ni + '.profile.' + f.key + '" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc((npc.profile && npc.profile[f.key]) || '') + '</textarea></div>';
      }).join('') +
    '</div>' +
    '<button class="btn btn-danger btn-lg" data-act="cast-npc-del" data-id="' + appContext.esc(id) + '">' + appContext.icon('trash') + '<span>刪除此 NPC</span></button>';
}

/* 進存檔頁時才確保「自動存檔」存在；畫面本身只讀不寫（稽核 MIX-01） */
function ensureAutoSaveExists() {
  if (!appContext.state.activeScriptId || !(appContext.state.turns || []).length) return;
  if ((appContext.state.saves || []).some((s) => s.scriptId === appContext.state.activeScriptId && s.isAuto)) return;
  appContext.upsertAutoSave();
  appContext.saveSoon();
}

function renderSavesSubpage() {
  const script = appContext.getScript(appContext.state.activeScriptId);
  const filter = appContext.state.saveFilter || 'all';
  const allForScript = (appContext.state.saves || []).filter((s) => s.scriptId === appContext.state.activeScriptId);
  const autoRec = allForScript.find((s) => s.isAuto);
  const allManual = allForScript
    .filter((s) => !s.isAuto)
    .sort((a, b) => appContext.saveSlotOrder(a) - appContext.saveSlotOrder(b));
  const manualWithNum = allManual
    .map((rec, idx) => ({ rec: rec, num: idx + 1 }))
    .filter((item) => appContext.matchesSaveFilter(item.rec, filter));
  const visibleCount = (autoRec ? 1 : 0) + manualWithNum.length;
  const nextSlotNum = allManual.length + 1;

  const filterOptions = [
    // 「全部／其他」兩個圓點用固定中性色，不跟角色主題走（2026-12-02 決定保留）。
    { v: 'all', label: '全部', dot: '#00bcf1', glow: 'rgba(0, 188, 241, .8)' }
  ].concat(
    appContext.MAYDAY_MEMBERS.map((m) => ({ v: m.id, label: m.shortName, dot: m.color, glow: m.color + 'cc' })),
    [{ v: 'other', label: '其他（無男主／多個）', dot: '#8a93a3', glow: 'rgba(138, 147, 163, .65)' }]
  );
  const currentFilter = filterOptions.find((o) => o.v === filter) || filterOptions[0];

  const newSlotCard =
    '<div class="save-slot-card">' +
      '<div class="save-slot-head"><span class="save-slot-num">存檔位 ' + nextSlotNum + '</span></div>' +
      '<div class="save-slot-empty">空存檔位</div>' +
      '<div class="save-slot-row2">' +
        '<button class="btn" data-act="save-create">' + appContext.icon('save') + '<span>保存到這裡</span></button>' +
        '<label class="btn">' + appContext.icon('upload') + '<span>匯入</span>' +
          '<input type="file" accept=".json,application/json" data-run-import="" style="display:none">' +
        '</label>' +
      '</div>' +
    '</div>';

  const autoCard = autoRec ? appContext.saveSlotCard(autoRec, { variant: 'sidebar', slotLabel: '自動存檔' }) : '';

  const manualCards = manualWithNum.map((item) => appContext.saveSlotCard(item.rec, { variant: 'sidebar', slotLabel: '存檔位 ' + item.num })).join('');

  return '<div class="save-top-bar">' +
      '<div class="hint grow">' + appContext.esc(script ? script.title : '本劇本') + ' · 共 ' + visibleCount + ' 筆</div>' +
      '<details class="save-filter-wrap">' +
        '<summary class="save-filter-btn" aria-label="依男主篩選存檔">' +
          '<span class="save-filter-dot" style="background:' + appContext.esc(currentFilter.dot) + ';color:' + appContext.esc(currentFilter.glow) + '"></span>' +
          '<span class="save-filter-label">' + appContext.esc(currentFilter.label) + '</span>' +
          '<span class="save-filter-chevron">' + appContext.icon('chevronDown') + '</span>' +
        '</summary>' +
        '<div class="save-filter-menu" role="listbox" aria-label="依男主篩選存檔">' +
          filterOptions.map((o) =>
            '<button class="save-filter-option' + (filter === o.v ? ' on' : '') + '" data-act="save-filter-pick" data-value="' + appContext.esc(o.v) + '" role="option" aria-selected="' + (filter === o.v ? 'true' : 'false') + '">' +
              '<span class="save-filter-option-main"><span class="save-filter-dot" style="background:' + appContext.esc(o.dot) + ';color:' + appContext.esc(o.glow) + '"></span><span>' + appContext.esc(o.label) + '</span></span>' +
              '<span class="save-filter-check">' + (filter === o.v ? appContext.icon('check') : '') + '</span>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</details>' +
    '</div>' +
    '<div class="stack">' +
      autoCard +
      manualCards +
      (manualCards || filter === 'all' ? '' : '<div class="empty">此篩選條件下尚無手動存檔</div>') +
      newSlotCard +
    '</div>';
}

function renderSaveConflictModal() {
  const c = appContext.state.saveImportConflict;
  if (!c) return '';
  return '<div class="modal-backdrop center" data-act="save-conflict-close">' +
    '<div class="modal-box compact" role="dialog" aria-label="劇本設定差異確認">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + appContext.icon('alertTriangle') + '<span>劇本設定有差異</span></div>' +
        '<button class="icon-btn" data-act="save-conflict-close">' + appContext.icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="hint">這台裝置已經有「<strong>' + appContext.esc(c.existingTitle) + '</strong>」，但匯入存檔裡的規則或數值欄位略有不同。請問要怎麼處理？</div>' +
      '</div>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-primary btn-lg" data-act="save-conflict-resolve" data-mode="keep">保留這台裝置的劇本，只匯入進度</button>' +
        '<button class="btn btn-lg" data-act="save-conflict-resolve" data-mode="update">用存檔裡的劇本覆蓋這台裝置</button>' +
        '<button class="btn btn-lg" data-act="save-conflict-resolve" data-mode="copy">另存為新副本（兩邊都保留）</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function ensureSummaryBatches() {
  const sum = appContext.state.storySummary;
  if (!sum) return;
  if (!Array.isArray(sum.batches)) sum.batches = [];


  // 舊版：若 storySummary.sections 已有內容，也接成第一個區間
  if (!sum.batches.length && Array.isArray(sum.sections) && sum.sections.some(function (s) { return s && String(s.content || '').trim(); })) {
    const secs = {};
    sum.sections.forEach(function (sec) { if (sec && sec.id) secs[sec.id] = String(sec.content || ''); });
    sum.batches.push({ id: 'batch_1_20', from: 1, to: 20, label: '第 1–20 回', compressed: false, sections: secs });
  }

  // 讓目前所在的 20 回區間先有一個可點入的區間入口
  const current = Math.max(1, appContext.currentRound());
  const blockStart = Math.floor((current - 1) / 20) * 20 + 1;
  const blockEnd = blockStart + 19;
  const hasCurrent = sum.batches.some(function (b) {
    return Number(b.from) <= current && Number(b.to) >= current;
  });
  if (!hasCurrent) {
    sum.batches.push({
      id: 'batch_' + blockStart + '_' + blockEnd,
      from: blockStart,
      to: blockEnd,
      label: '第 ' + blockStart + '–' + blockEnd + ' 回',
      compressed: false,
      sections: {}
    });
  }
  sum.batches.sort(function (a, b) { return Number(a.from) - Number(b.from); });
}

// 刻意保留（稽核 MIX-03）：這是幂等的補齊（開機已跑過），這裡只是保險。
function renderSummarySubpage() {
 ensureSummaryBatches();
 const sum = appContext.state.storySummary;
 const batches = Array.isArray(sum.batches) ? sum.batches : [];
 const curRound = appContext.currentRound();
 const pending = Math.max(0, curRound - (sum.lastUpdatedRound || 0));
 const busy = !!appContext.state.isSummarizing;
 const nextAuto = sum.nextAutoRound || 21;
 const updatedText = sum.lastUpdatedRound > 0
   ? '已整理至第 ' + sum.lastUpdatedRound + ' 回'
   : '尚未生成總結';
 const compressNote = sum.compressedUpTo > 0
   ? '・遠期已精簡至第 ' + sum.compressedUpTo + ' 回'
   : '';

 return '' +
   '<div class="info-toggle-card">' +
     '<div class="row between">' +
       '<span class="card-title">' + appContext.esc(updatedText) + '</span>' +
       (pending > 0 ? '<span class="mini-tag subtle">尚有 ' + pending + ' 回待整理</span>' : '<span class="mini-tag">已同步</span>') +
     '</div>' +
     '<div class="tiny muted" style="line-height:1.5">' +
       '下次自動總結：第 ' + appContext.esc(nextAuto) + ' 回（整理至第 ' + appContext.esc(nextAuto - 1) + ' 回）' + appContext.esc(compressNote) +
     '</div>' +
     '<button class="btn btn-primary btn-lg" data-act="summary-generate"' + (busy ? ' disabled' : '') + '>' +
       appContext.icon('rotate') + '<span>' + (busy ? '背景整理中…' : '立即更新摘要') + '</span>' +
     '</button>' +
   '</div>' +

   '<div class="sidebar-group">' +
     batches.map(function (b) {
       const secs = b.sections || {};
       const hasContent = Object.keys(secs).some(function (k) { return String(secs[k] || '').trim(); });
       const status = b.compressed ? '已精簡' : (hasContent ? '詳細' : '待整理');
       const summaryLine = secs.engine ? String(secs.engine).split('\n')[0] : '';
       return '<button class="sidebar-row" data-act="summary-batch-open" data-id="' + appContext.esc(b.id) + '">' +
         '<span class="sidebar-row-ic">' + appContext.icon('fileText') + '</span>' +
         '<span class="sidebar-row-main">' +
           '<span class="sidebar-row-title">' + appContext.esc(b.label) + '</span>' +
           (summaryLine ? '<span class="sidebar-row-sub">' + appContext.esc(summaryLine) + '</span>' : '') +
         '</span>' +
         '<span class="mini-tag ' + (b.compressed || !hasContent ? 'subtle' : '') + '">' + status + '</span>' +
         '<span class="sidebar-row-arrow">' + appContext.icon('chevronRight') + '</span>' +
       '</button>';
     }).join('') +
   '</div>';
}

// 刻意保留（稽核 MIX-03）：同上，幂等補齊。
function renderSummaryDetailSubpage() {
  ensureSummaryBatches();
  const batches = (appContext.state.storySummary && appContext.state.storySummary.batches) || [];
  const bi = batches.findIndex((x) => x.id === appContext.state.activeBatchId);
  if (bi < 0) { appContext.state.sidebarPage = 'summary'; return renderSummarySubpage(); }

  const batch = batches[bi];
  const editing = appContext.state.editingSummary;
  const defs = appContext.DEFAULTS.storySummary.sections;

  return '' +
    '<div class="row between" style="align-items:flex-start">' +
      '<div class="row-wrap" style="gap:6px">' +
        '<span class="card-title">' + appContext.esc(batch.label) + '</span>' +
        (batch.compressed ? '<span class="mini-tag subtle">時間線已精簡</span>' : '') +
      '</div>' +
      '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="summary-edit-toggle">' +
        appContext.icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
      '</button>' +
    '</div>' +

    '<div class="stack">' +
      defs.map(function (def) {
        const val = (batch.sections && batch.sections[def.id]) || '';
        const hasVal = !!String(val).trim();
        return '<div class="summary-card ' + (editing ? 'editing' : '') + '">' +
          '<div class="summary-head" style="cursor:default">' +
            '<span>' + appContext.esc(def.title) + '</span>' +
            '<span class="mini-tag ' + (hasVal ? '' : 'subtle') + '">' + (hasVal ? '已記錄' : '待補') + '</span>' +
          '</div>' +
          '<div class="summary-body">' +
            '<div class="tiny muted" style="margin-bottom:2px">' + appContext.esc(def.hint) + '</div>' +
            (editing
              ? '<textarea class="textarea mono" rows="5" data-bind="storySummary.batches.' + bi + '.sections.' + def.id + '">' + appContext.esc(val) + '</textarea>'
              : '<div class="summary-text">' + (hasVal ? appContext.esc(val) : '<span class="muted">（本區間無紀錄）</span>') + '</div>') +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
}

function startSidebarReconfigure(mode) {
  if (appContext.guardNotGenerating('重新配置')) return;
  const sid = appContext.state.activeScriptId;
  appContext.state.sidebarOpen = false;
  appContext.state.sidebarDirty = false;
  if (mode === 'fresh') {
    appContext.initDraftSuppressed = true;
    appContext.clearInitDraft();
    appContext.state.init = appContext.defaultInitDraft(sid, appContext.state.activeProtagonistIds);
    appContext.state.view = 'init';
    appContext.render(true);
    appContext.initDraftSuppressed = false;
    return;
  }
  const savedInit = appContext.state.runInitAnswers;
  const hasSavedInit = !!(savedInit && typeof savedInit === 'object' && (!savedInit.scriptId || savedInit.scriptId === sid));
  if (hasSavedInit) {
    const restored = appContext.buildInitDraftFromSaved(savedInit, sid, appContext.state.activeProtagonistIds);
    if (mode === 'keep-s3' && restored.stage3World) {
      restored.stage = 4;
      restored.step = 5;
      const sc = appContext.getScript(sid);
      const wbCands = sc ? appContext.getAdaptCandidateWorldbooks(sc, restored.protagonistIds) : [];
      const wbOverrides = (appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {};
      const wbEnabled = {};
      wbCands.forEach(function (w) {
        wbEnabled[w.id] = (typeof wbOverrides[w.id] === 'boolean') ? wbOverrides[w.id] : !!w.defaultOn;
      });
      restored.adaptWbEnabled = wbEnabled;
      restored.adaptWbCheck = {};
      restored.adaptWbCheckOk = true;
      restored.adaptExpandedChars = {};
      restored.adaptDone = true;
      restored.adaptConfirmOpen = true;
    } else {
      restored.stage = 1;
      restored.step = 1;
    }
    appContext.state.init = restored;
  } else {
    appContext.state.init = appContext.defaultInitDraft(sid, appContext.state.activeProtagonistIds);
  }
  appContext.state.view = 'init';
  appContext.render(true);
}

function resetMaydayCast() {
  const sc = appContext.getActiveScriptObj();
  if (!sc) return;
  appContext.applyOriginalMaydayDefaults(sc);
  appContext.saveSoon();
  appContext.render();
  appContext.showToast('已一鍵帶入原版五月天設定');
}

/* ============================================================
   此刻 Modal
   ============================================================ */

function renderNowModal() {
  if (!appContext.state.nowModalOpen) return '';
  const editing = appContext.state.editingNowState;
  const script = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const fields = appContext.getGlobalNowFields(script);
  const vals = appContext.state.nowValues || {};
  const numFields = fields.filter((f) => f.type === 'number');
  const textFields = fields.filter((f) => f.type !== 'number');
  const player = appContext.ensureScriptCast(script).player;
  const pVals = (player && appContext.state.charNow && appContext.state.charNow[player.id]) || {};

  return '<div class="modal-backdrop center" data-act="now-modal-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="此刻局勢">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + appContext.icon('compass') + '<span>此刻局勢</span></div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="now-edit-toggle">' +
            appContext.icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
          '</button>' +
          '<button class="icon-btn" data-act="now-modal-close" aria-label="關閉">' + appContext.icon('close') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="modal-body">' +
        (editing
          ? '<div class="stack">' +
              fields.map((f) => {
                const k = f.key.trim();
                const cur = vals[k];
                const isUnset = cur === undefined || cur === null;
                if (f.type === 'number') {
                  const rangeHint = f.noEnd ? '無上限' : ('範圍 ' + f.startVal + '–' + f.endVal);
                  return '<div class="field"><label class="label">・' + appContext.esc(k) + '（' + appContext.esc(rangeHint) + '）</label>' +
                    '<input class="input mono" type="number" data-now-val="' + appContext.esc(k) + '" data-now-type="number" placeholder="留空待 AI 推算" value="' + (isUnset ? '' : appContext.esc(cur)) + '"></div>';
                }
                return '<div class="field"><label class="label">・' + appContext.esc(k) + '</label>' +
                  '<textarea class="textarea" rows="2" data-now-val="' + appContext.esc(k) + '" data-now-type="text" placeholder="留空待 AI 推算">' + (isUnset ? '' : appContext.esc(cur)) + '</textarea></div>';
              }).join('') +
              (player
                ? '<div style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.8)" class="stack">' +
                    '<span class="card-title">關於你（玩家狀態）</span>' +
                    appContext.PLAYER_NOW_FIELDS.map((f) =>
                      '<div class="field"><label class="label">・' + appContext.esc(f.label) + '</label>' +
                        '<textarea class="textarea" rows="2" data-char-now-cid="' + appContext.esc(player.id) + '" data-char-now-key="' + appContext.esc(f.key) + '" data-char-now-type="text" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc(pVals[f.key] || '') + '</textarea></div>'
                    ).join('') +
                  '</div>'
                : '') +
            '</div>'
          : (numFields.length ? '<div class="stat-group">' + numFields.map((f) => renderStatBarHTML(f, vals[f.key.trim()])).join('') + '</div>' : '') +
            (textFields.length
              ? '<div class="now-list">' + textFields.map((f) => {
                  const k = f.key.trim();
                  const cur = vals[k];
                  return '<div class="now-row"><span class="now-key">・' + appContext.esc(k) + '</span>' +
                    '<span class="now-val">' + (cur ? appContext.esc(cur) : '<span class="muted">待 AI 推算</span>') + '</span></div>';
                }).join('') + '</div>'
              : '') +
            (player
              ? '<div class="now-list">' +
                  appContext.PLAYER_NOW_FIELDS.map((f) => {
                    const v = pVals[f.key];
                    return '<div class="now-row"><span class="now-key">・' + appContext.esc(f.label) + '</span>' +
                      '<span class="now-val">' + (v && String(v).trim() ? appContext.esc(v) : '<span class="muted">（尚無紀錄）</span>') + '</span></div>';
                  }).join('') +
                '</div>'
              : '')) +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderCharStatusCard(c, script, editing) {
  appContext.ensureCharProfile(c);
  const isOpen = !!(appContext.state.charNowOpen && appContext.state.charNowOpen[c.id]);
  const cVals = (appContext.state.charNow && appContext.state.charNow[c.id]) || {};
  const isImportant = c.tier === 'important';
  const nowFields = isImportant ? appContext.NPC_NOW_FIELDS : appContext.OTHER_NPC_NOW_FIELDS;
  const customFields = appContext.getNpcCustomFields(script, c);
  const numFields = customFields.filter((f) => f.type === 'number');
  const textFields = customFields.filter((f) => f.type !== 'number');
  const otherLockStyle = c.romanceable ? 'opacity:.35;cursor:not-allowed;' : '';

  return '<div class="summary-card">' +
    '<button class="summary-head ' + (isOpen ? '' : 'collapsed') + '" data-act="char-now-toggle" data-id="' + appContext.esc(c.id) + '">' +
      '<span class="row" style="gap:7px">' +
        '<span>' + appContext.esc(c.name) + '</span>' +
        (c.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
      '</span>' +
      appContext.icon(isOpen ? 'chevronUp' : 'chevronDown') +
    '</button>' +
    (isOpen
      ? '<div class="summary-body">' +
          '<div class="row between" style="gap:8px;padding:2px 0 9px;margin-bottom:4px;border-bottom:1px solid rgba(var(--border-rgb),.75)">' +
            '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr;padding:2px;flex:1;max-width:170px">' +
              '<button class="seg-btn ' + (isImportant ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px" data-act="cast-toggle-tier" data-id="' + appContext.esc(c.id) + '" data-tier="important">重要 NPC</button>' +
              '<button class="seg-btn ' + (!isImportant ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px;' + otherLockStyle + '" data-act="cast-toggle-tier" data-id="' + appContext.esc(c.id) + '" data-tier="other" aria-label="' + (c.romanceable ? '請先關閉可攻略' : '') + '">其他 NPC</button>' +
            '</div>' +
            '<div class="row" style="gap:6px;flex:0 0 auto">' +
              '<span class="tiny muted">可攻略</span>' +
              '<button class="switch ' + (c.romanceable ? 'on' : '') + '" data-act="cast-toggle-romance" data-id="' + appContext.esc(c.id) + '"></button>' +
            '</div>' +
          '</div>' +
          (editing
            ? customFields.map((f) => {
                const k = f.key.trim();
                const cur = cVals[k];
                const isUnset = cur === undefined || cur === null;
                if (f.type === 'number') {
                  const rangeHint = f.noEnd ? '無上限' : ('範圍 ' + f.startVal + '–' + f.endVal);
                  return '<div class="field"><label class="label">・' + appContext.esc(k) + '（' + appContext.esc(rangeHint) + '）</label>' +
                    '<input class="input mono" type="number" data-char-now-cid="' + appContext.esc(c.id) + '" data-char-now-key="' + appContext.esc(k) + '" data-char-now-type="number" placeholder="留空待 AI 推算" value="' + (isUnset ? '' : appContext.esc(cur)) + '"></div>';
                }
                return '<div class="field"><label class="label">・' + appContext.esc(k) + '</label>' +
                  '<textarea class="textarea" rows="2" data-char-now-cid="' + appContext.esc(c.id) + '" data-char-now-key="' + appContext.esc(k) + '" data-char-now-type="text" placeholder="留空待 AI 推算">' + (isUnset ? '' : appContext.esc(cur)) + '</textarea></div>';
              }).join('') +
              nowFields.map((f) =>
                '<div class="field"><label class="label">・' + appContext.esc(f.label) + '</label>' +
                  '<textarea class="textarea" rows="2" data-char-now-cid="' + appContext.esc(c.id) + '" data-char-now-key="' + appContext.esc(f.key) + '" data-char-now-type="text" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc(cVals[f.key] || '') + '</textarea></div>'
              ).join('')
            : (numFields.length ? '<div class="stat-group" style="margin-bottom:6px">' + numFields.map((f) => renderStatBarHTML(f, cVals[f.key.trim()])).join('') + '</div>' : '') +
              '<div class="now-list" style="padding:4px 2px;background:transparent;border:none">' +
                textFields.map((f) => {
                  const k = f.key.trim();
                  const v = cVals[k];
                  return '<div class="now-row"><span class="now-key">・' + appContext.esc(k) + '</span>' +
                    '<span class="now-val">' + (v && String(v).trim() ? appContext.esc(v) : '<span class="muted">（尚無紀錄）</span>') + '</span></div>';
                }).join('') +
                nowFields.map((f) => {
                  const v = cVals[f.key];
                  return '<div class="now-row"><span class="now-key">・' + appContext.esc(f.label) + '</span>' +
                    '<span class="now-val">' + (v && String(v).trim() ? appContext.esc(v) : '<span class="muted">（尚無紀錄）</span>') + '</span></div>';
                }).join('') +
              '</div>') +
        '</div>'
      : '') +
  '</div>';
}

function renderCharStatusModal() {
  if (!appContext.state.charStatusModalOpen) return '';
  const editing = appContext.state.editingNowState;
  const script = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const npcs = appContext.getScriptCharacters(script, false).filter((c) => !c.isPlayer);

  return '<div class="modal-backdrop center" data-act="char-status-modal-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="人物動態">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + appContext.icon('eye') + '<span>人物動態</span></div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="now-edit-toggle">' +
            appContext.icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
          '</button>' +
          '<button class="icon-btn" data-act="char-status-modal-close" aria-label="關閉">' + appContext.icon('close') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="hint">點名字查看數值與心聲。</div>' +
        '<div class="stack">' +
          npcs.map((c) => renderCharStatusCard(c, script, editing)).join('') +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, el, e, d) {
  switch (act) {
    case 'view-characters':
      appContext.state.view = 'characters';
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.state.exitModalOpen = false;
      appContext.render(true);
      break;

    case 'global-char-open':
      appContext.state.activeCharId = d.id;
      appContext.state.view = 'char-detail';
      appContext.render(true);
      break;

    case 'global-char-add': {
      const newChar = {
        id: 'char_' + Date.now(),
        name: '新角色',
        role: '登場人物',
        avatar: '',
        socialAvatar: '',
        isPlayer: false,
        tier: 'other',
        romanceable: false,
        profile: { appearance: '', personality: '', speech: '', habits: '', background: '' }
      };
      appContext.state.characters.push(newChar);
      appContext.state.activeCharId = newChar.id;
      appContext.state.view = 'char-detail';
      appContext.saveSoon();
      appContext.render(true);
      appContext.showToast('已新增角色，請填寫通用人物檔案');
      break;
    }

    case 'global-char-del': {
      const c = appContext.findChar(d.id);
      if (!c || c.isPlayer || appContext.getMember(c.id)) return;
      const charId = d.id;
      const charName = c.name || '未命名';
      appContext.openAppConfirm({
        title: '刪除角色',
        lead: '確定要刪除角色「' + charName + '」嗎？',
        iconName: 'trash',
        confirmLabel: '確定刪除',
        danger: true,
        onConfirm: function () {
          appContext.state.characters = appContext.state.characters.filter(function (x) { return x.id !== charId; });
          if (appContext.state.charNow) delete appContext.state.charNow[charId];
          appContext.state.activeCharId = '';
          appContext.state.view = 'characters';
          appContext.saveSoon();
          appContext.render(true);
          appContext.showToast('已移除角色「' + charName + '」');
        }
      });
      break;
    }

    case 'cast-apply-default-player': {
      const sc = appContext.getActiveScriptObj();
      const baseP = appContext.getBaseChar ? appContext.getBaseChar('char_player') : null;
      if (!sc || !baseP) break;
      const cast = appContext.ensureScriptCast(sc);
      const cp = cast.player;
      if (baseP.name && baseP.name !== '你') cp.name = baseP.name;
      if (String(baseP.age || '').trim()) cp.age = baseP.age;
      if (baseP.role && baseP.role !== '玩家本人') cp.role = baseP.role;
      if (!cp.profile || typeof cp.profile !== 'object') cp.profile = {};
      ['appearance', 'personality', 'speech', 'habits', 'background'].forEach(function (k) {
        if (String((baseP.profile && baseP.profile[k]) || '').trim()) {
          cp.profile[k] = baseP.profile[k];
        }
      });
      if (String(baseP.avatarMain || '').trim()) cp.avatarMain = baseP.avatarMain;
      cp.handleX = String(baseP.handleX || '').trim();
      cp.handleIG = String(baseP.handleIG || '').trim();
      cp.handleThreads = String(baseP.handleThreads || '').trim();
      appContext.saveSoon();
      renderSidebarHost();
      appContext.showToast('已套用預設主角（只影響本劇本，之後修改不影響預設角色）');
      break;
    }

    case 'open-sidebar':
      appContext.state.sidebarOpen = true;
      appContext.state.sidebarDirty = false;
      appContext.state.sidebarPage = d.page || 'menu';
      appContext.state.apiPickOpen = false;
      appContext.state.searchOpen = false;
      renderSidebarHost();
      break;

    case 'close-sidebar': {
      const dirty = !!appContext.state.sidebarDirty;
      appContext.state.sidebarOpen = false;
      appContext.state.sidebarDirty = false;
      appContext.state.apiPickOpen = false;
      appContext.state.editingNowState = false;
      appContext.state.editingSummary = false;
      if (dirty) appContext.render();
      else renderSidebarHost();
      break;
    }

    case 'sidebar-page':
      appContext.state.sidebarPage = d.page || 'menu';
      appContext.state.apiPickOpen = false;
      appContext.state.editingNowState = false;
      appContext.state.editingSummary = false;
      if (appContext.state.sidebarPage === 'saves') ensureAutoSaveExists();
      renderSidebarHost();
      break;

    case 'now-modal-open':
      appContext.state.nowModalOpen = true;
      appContext.state.editingNowState = false;
      appContext.renderModalHost();
      break;

    case 'now-modal-close':
      appContext.state.nowModalOpen = false;
      if (appContext.state.editingNowState) appContext.saveSoon();
      appContext.state.editingNowState = false;
      appContext.renderModalHost();
      break;

    case 'now-modal-close-backdrop':
      if (e && e.target !== el) return;
      appContext.state.nowModalOpen = false;
      if (appContext.state.editingNowState) appContext.saveSoon();
      appContext.state.editingNowState = false;
      appContext.renderModalHost();
      break;

    case 'char-status-modal-open':
      appContext.state.charStatusModalOpen = true;
      appContext.state.editingNowState = false;
      appContext.renderModalHost();
      break;

    case 'char-status-modal-close':
      appContext.state.charStatusModalOpen = false;
      appContext.state.editingNowState = false;
      appContext.saveSoon();
      appContext.renderModalHost();
      break;

    case 'char-status-modal-close-backdrop':
      if (e && e.target !== el) return;
      appContext.state.charStatusModalOpen = false;
      appContext.state.editingNowState = false;
      appContext.saveSoon();
      appContext.renderModalHost();
      break;

    case 'sidebar-settings':
      appContext.state.sidebarOpen = false;
      appContext.state.apiPickOpen = false;
      appContext.state.settingsFromGame = true;
      appContext.state.view = 'settings';
      appContext.state.settingsPage = 'menu';
      appContext.render(true);
      break;

    case 'now-edit-toggle':
      appContext.state.editingNowState = !appContext.state.editingNowState;
      if (!appContext.state.editingNowState) appContext.saveSoon();
      if (appContext.state.nowModalOpen || appContext.state.charStatusModalOpen) appContext.renderModalHost();
      else appContext.render();
      break;

    case 'char-toggle-romance': {
      const c = appContext.findChar(d.id);
      if (!c || c.isPlayer) return;
      c.romanceable = !c.romanceable;
      if (c.romanceable) c.tier = 'important';
      if (appContext.getMember(c.id)) {
        if (c.romanceable && appContext.state.activeProtagonistIds.indexOf(c.id) < 0) appContext.state.activeProtagonistIds.push(c.id);
        if (!c.romanceable) appContext.state.activeProtagonistIds = appContext.state.activeProtagonistIds.filter((id) => id !== c.id);
      }
      if (!appContext.state.titleManual && appContext.state.activeScriptId) {
        const sessionScript = appContext.getScript(appContext.state.activeScriptId);
        appContext.state.simulatorTitle = appContext.buildSessionTitle(sessionScript ? sessionScript.title : '戀愛模擬器', appContext.state.activeProtagonistIds);
      }
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'char-toggle-tier': {
      const c = appContext.findChar(d.id);
      if (!c || c.isPlayer) return;
      const next = (d.tier === 'important' || d.tier === 'other')
        ? d.tier
        : (c.tier === 'important' ? 'other' : 'important');
      if (next === 'other' && c.romanceable) {
        appContext.showToast('可攻略角色不能切換為其他 NPC，請先關閉「可攻略」');
        return;
      }
      if (c.tier === next) return;
      c.tier = next;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'char-open':
      appContext.state.activeCharId = d.id;
      appContext.state.sidebarPage = 'char-detail';
      renderSidebarHost();
      break;

    case 'char-now-toggle':
      if (!appContext.state.charNowOpen) appContext.state.charNowOpen = {};
      appContext.state.charNowOpen[d.id] = !appContext.state.charNowOpen[d.id];
      appContext.renderModalHost();
      break;

    case 'char-add': {
      const newChar = {
        id: 'char_' + Date.now(),
        name: '新角色',
        role: '登場人物',
        avatar: '',
        socialAvatar: '',
        isPlayer: false,
        tier: 'other',
        romanceable: false,
        profile: { appearance: '', personality: '', speech: '', habits: '', background: '' }
      };
      appContext.state.characters.push(newChar);
      appContext.state.activeCharId = newChar.id;
      appContext.state.sidebarPage = 'char-detail';
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已新增角色，請填寫人物檔案');
      break;
    }

    case 'char-del': {
      const c = appContext.findChar(d.id);
      if (!c || c.isPlayer) return;
      appContext.state.characters = appContext.state.characters.filter((x) => x.id !== d.id);
      if (appContext.state.charNow) delete appContext.state.charNow[d.id];
      if (appContext.state.activeCharId === d.id) {
        appContext.state.activeCharId = '';
        appContext.state.sidebarPage = 'characters';
      }
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已移除角色「' + c.name + '」');
      break;
    }

    case 'char-clear-avatar': {
      const c = appContext.findChar(d.id);
      const field = appContext.AVATAR_FIELDS.indexOf(d.field) >= 0 ? d.field : 'avatar';
      if (c) {
        c[field] = '';
        c[field + 'Cleared'] = true;
        appContext.markBuiltinCharacterEdited(c);
      }
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'char-reset-default': {
      const c = appContext.getBaseChar(appContext.state.activeCharId);
      if (!c) return;
      const src = appContext.getBuiltinCharacterSource(c.id);
      if (!src) return;
      const charId = c.id;
      appContext.openAppConfirm({
        title: '還原預設角色',
        lead: '確定要將「' + c.name + '」還原成最新預設內容嗎？',
        detail: '角色卡的所有欄位和自訂頭像都會被還原。',
        iconName: 'rotate',
        confirmLabel: '確定還原',
        danger: true,
        onConfirm: function () {
          const cur = appContext.getBaseChar(charId);
          if (!cur) return;
          const idx = appContext.state.characters.indexOf(cur);
          const fresh = appContext.mergeBuiltinCharacter(null, src);
          delete fresh.userEdited;
          appContext.state.characters[idx] = fresh;
          appContext.saveNow();
          appContext.render(true);
          appContext.showToast('已將「' + fresh.name + '」還原成最新預設內容');
        }
      });
      break;
    }

    case 'sidebar-done': {
      const dirty = !!appContext.state.sidebarDirty;
      appContext.state.sidebarOpen = false;
      appContext.state.sidebarDirty = false;
      appContext.state.apiPickOpen = false;
      appContext.state.editingNowState = false;
      appContext.state.editingSummary = false;
      if (dirty) {
        appContext.storage.confirmSave('已儲存設定並套用');
        appContext.render();
      } else {
        renderSidebarHost();
      }
      break;
    }
    default:
      return false;
  }
  return true;
}

return {
  avatarImgFor,
  buildSidebarCornerSvg,
  ensureAutoSaveExists,
  ensureSummaryBatches,
  renderCharStatusModal,
  renderCharactersView,
  renderGlobalCharDetailView,
  renderNowModal,
  renderSaveConflictModal,
  renderSidebarHost,
  resetMaydayCast,
  startSidebarReconfigure,
  handleAction
};
};
