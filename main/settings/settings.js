/* 設定中心、API 設定畫面、世界書與文風素材 */
(window.MaydayFeatures ||= {}).settings = function (appContext) {

/* ============================================================
   Settings centre (API & Worldbook)
   ============================================================ */

function availableBooks() {
  return (appContext.state.worldbooks || []).filter(window.MaydayMemberProfile.isBookAvailable);
}
function currentBook() { return availableBooks().find((b) => b.id === appContext.state.activeWbId) || null; }

function currentEntry() {
  const b = currentBook();
  if (!b) return null;
  return b.entries.find((e) => e.id === appContext.state.activeEntryId) || null;
}

function activeProfile() {
  return appContext.state.apiProfiles.find((p) => p.id === appContext.state.activeApiId) || appContext.state.apiProfiles[0] || null;
}

/* 目前「展開編輯」的那一個來源（可能不等於使用中的那一張） */
function editProfile() {
  return appContext.state.apiProfiles.find((p) => p.id === appContext.state.apiEditId) || null;
}

function isApiBaseUrlInput(el) {
  return !!(el && el.getAttribute && /^apiProfiles\.\d+\.baseUrl$/.test(el.getAttribute('data-bind') || ''));
}

/* API 來源類型：OpenAI / DeepSeek / 其他（自訂端點） */
const API_PRESETS = {
  openai:   { label: 'OpenAI',   name: 'OpenAI',   baseUrl: 'https://api.openai.com/v1' },
  deepseek: { label: 'DeepSeek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  custom:   { label: '其他',     name: '其他來源', baseUrl: '' }
};

function apiProviderOf(p) { return (p && p.provider) || 'custom'; }

function apiProviderLabel(p) { return (API_PRESETS[apiProviderOf(p)] || API_PRESETS.custom).label; }

let lastRenderedSettingsPage = '';
const wbOpenFolders = {};
const VOICE_MEMBERS = {
  char_ashin: { name: '阿信' },
  char_monster: { name: '怪獸' },
  char_stone: { name: '石頭' },
  char_masa: { name: '瑪莎' },
  char_ming: { name: '冠佑' }
};
let mountedVoiceSettings = null;

function closeMountedVoiceSettings() {
  if (!mountedVoiceSettings) return;
  try { mountedVoiceSettings.stopPreview(); } catch (e) {}
  mountedVoiceSettings = null;
}

function mountVoiceSettings() {
  const isVoice = appContext.state.view === 'settings' && appContext.state.settingsPage === 'voice';
  const host = isVoice ? document.getElementById('settings-voice-mount') : null;
  if (!host || !window.MaydayChatVoice || typeof window.MaydayChatVoice.createSettings !== 'function') {
    closeMountedVoiceSettings();
    return;
  }
  if (!mountedVoiceSettings) {
    mountedVoiceSettings = window.MaydayChatVoice.createSettings(VOICE_MEMBERS, function () {
      const returnToChat = !!appContext.state.settingsReturnToChat;
      closeMountedVoiceSettings();
      if (returnToChat && window.MaydayChatApp && typeof window.MaydayChatApp.openProfileMenu === 'function') {
        appContext.state.settingsFromChat = false;
        appContext.state.settingsReturnToChat = false;
        window.MaydayChatApp.openProfileMenu();
      } else {
        appContext.state.settingsPage = 'menu';
        appContext.state.settingsReturnToChat = false;
        appContext.render(true);
      }
    });
  }
  host.append(mountedVoiceSettings.guide, mountedVoiceSettings.panel);
}

function renderSettings() {
  const page = appContext.state.settingsPage || 'menu';
  const pageChanged = page !== lastRenderedSettingsPage;
  lastRenderedSettingsPage = page;
  let inner;
  if (page === 'api') inner = renderApiPage();
  else if (page === 'diagnostics') inner = window.renderDiagnostics(appContext);
  else if (page === 'voice') inner = renderVoicePage();
  else if (page === 'lorebook') inner = renderLorebookPage();
  else if (page === 'style') inner = renderStylePage();
  else inner = renderSettingsMenu();
  return '<main class="main settings settings-center settings-booklet' + (page === 'menu' ? '' : ' settings-inner-page') + '" id="main"><div class="settings-wrap' + (pageChanged ? ' is-page-in' : '') + '">' + inner + '</div></main>';
}

function isStandaloneApp() {
  try {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  } catch (e) {
    return false;
  }
}

function isIOSDevice() {
  try {
    return /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  } catch (e) {
    return false;
  }
}

/* 偵測是否從 Threads／IG／LINE／FB／微信等 App 內建瀏覽器開啟 */
function detectInAppBrowser() {
  try {
    if (location.protocol === 'file:' || isStandaloneApp()) return '';
    const ua = String(navigator.userAgent || '');
    if (/Barcelona|Threads/i.test(ua)) return 'Threads 內建瀏覽器';
    if (/Instagram/i.test(ua)) return 'Instagram 內建瀏覽器';
    if (/\bLine\//i.test(ua)) return 'LINE 內建瀏覽器';
    if (/MicroMessenger/i.test(ua)) return '微信內建瀏覽器';
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook 內建瀏覽器';
    if (/Twitter|X-Client/i.test(ua)) return 'X 內建瀏覽器';
    if (/XiaoHongShu|xhs/i.test(ua)) return '小紅書內建瀏覽器';
    if (/; wv\)/i.test(ua)) return 'App 內建瀏覽器';
  } catch (e) { /* ignore */ }
  return '';
}

function copyCurrentPageUrl() {
  const url = String(location.href || '');
  if (!url) {
    appContext.showToast('目前無法取得網址，請直接從網址列複製');
    return;
  }
  const fallbackCopy = function () {
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      appContext.showToast(ok ? '已複製網址，請貼到瀏覽器開啟' : '無法自動複製，請手動複製網址列');
    } catch (e) {
      appContext.showToast('無法自動複製，請手動複製網址列');
    }
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(url).then(function () {
      appContext.showToast('已複製網址，請貼到瀏覽器開啟');
    }).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

function triggerInstallAppPrompt() {
  if (!appContext.deferredInstallPrompt) return;
  const promptEvt = appContext.deferredInstallPrompt;
  appContext.deferredInstallPrompt = null;
  try {
    promptEvt.prompt();
    if (promptEvt.userChoice && typeof promptEvt.userChoice.then === 'function') {
      promptEvt.userChoice.then(function (choice) {
        appContext.state.confirmKind = '';
        appContext.renderModalHost();
        if (choice && choice.outcome === 'accepted') {
          appContext.showToast('已加入主螢幕');
        }
        if (appContext.state.view === 'settings') appContext.render();
      }).catch(function () {
        appContext.state.confirmKind = '';
        appContext.renderModalHost();
      });
    } else {
      appContext.state.confirmKind = '';
      appContext.renderModalHost();
    }
  } catch (e) {
    appContext.state.confirmKind = '';
    appContext.renderModalHost();
  }
}

function getDisplayLanguageLabels() {
  return appContext.displayLanguage?.isSimplified()
    ? { current: '目前：简体中文', action: '切换成繁体' }
    : { current: '目前：繁體中文', action: '切換成簡體' };
}

function renderSettingsMenu() {
  const styleList = Array.isArray(appContext.state.styleExcerpts) ? appContext.state.styleExcerpts : [];
  const inGame = isInGameWorldbookContext();
  const styleActiveCount = styleList.filter(function (x) {
    return x && x.enabled !== false && (!inGame || isStyleApplicableToCurrentRun(x));
  }).length;
  const installedApp = isStandaloneApp();
  const language = getDisplayLanguageLabels();
  const bgOn = !!appContext.state.bgHelperEnabled;
  const bgUrl = appContext.getBgHelperUrl ? appContext.getBgHelperUrl() : '';
  const isFileProtocol = typeof location !== 'undefined' && location.protocol === 'file:';
  const bgDefaultUrl = (window.AIRP_DATA && window.AIRP_DATA.BG_HELPER_DEFAULT_URL) || '';
  const bgSubText = !bgOn
    ? '鎖屏或切出畫面時，劇情不會中斷'
    : isFileProtocol
      ? '電腦直接開檔時無法使用，目前維持一般連線'
      : bgUrl
        ? '已開啟 · 鎖屏或切去別的 App 也會繼續寫完'
        : '已開啟，但尚未設定伺服器網址';
  const iosNeedsHomeScreen = isIOSDevice() && !installedApp;
  const pushSupported = !!(appContext.isPushSupported && appContext.isPushSupported());
  const bgNotifyOn = !!(bgOn && appContext.state.bgNotifyEnabled);
  const bgNotifySubText = iosNeedsHomeScreen
    ? 'iPhone 請先點下方「加入主螢幕」，從主畫面開啟後才能收通知'
    : !pushSupported
      ? '這個瀏覽器目前不支援鎖屏通知'
      : bgNotifyOn
        ? '已開啟 · 鎖屏寫完會通知「新一回合已經寫好了」'
        : '鎖屏或離開畫面時，寫完會提醒你回來閱讀';
  const voiceOn = Boolean(window.MaydayChatVoice && typeof window.MaydayChatVoice.enabled === 'function' && window.MaydayChatVoice.enabled());
  return '<div class="page-head">' +
      (appContext.state.settingsFromChat
        ? appContext.backButton('返回聊天室設定', 'back-to-chat')
        : appContext.backButton('返回主頁', 'view-home')) +
      appContext.renderBookletTitle('設定', 'Settings', true) +
      appContext.renderBookletStoryButton() +
    '</div>' +
    '<div class="settings-nav">' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="lorebook">' +
        '<span class="nav-icon">' + appContext.icon('bookmark') + '</span>' +
        '<span class="nav-text"><span class="nav-title">世界書</span><span class="nav-desc">' + availableBooks().length + ' 本</span></span>' +
        '<span class="nav-arrow">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="style">' +
        '<span class="nav-icon">' + appContext.icon('pen') + '</span>' +
        '<span class="nav-text"><span class="nav-title">文風素材</span><span class="nav-desc">' + (inGame ? '本局生效 ' : '已啟用 ') + styleActiveCount + ' / ' + styleList.length + ' 則</span></span>' +
        '<span class="nav-arrow">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="api">' +
        '<span class="nav-icon">' + appContext.icon('plug') + '</span>' +
        '<span class="nav-text"><span class="nav-title">API 連線設定</span><span class="nav-desc">' + (activeProfile() ? appContext.esc(activeProfile().name) + ' · 共 ' + appContext.state.apiProfiles.length + ' 組來源' : '無') + '</span></span>' +
        '<span class="nav-arrow">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="voice">' +
        '<span class="nav-icon">' + appContext.icon('mic') + '</span>' +
        '<span class="nav-text"><span class="nav-title">語音合成</span><span class="nav-desc">Fish Audio · ' + (voiceOn ? '已開啟，點播放才生成' : '已關閉，使用模擬播放') + '</span></span>' +
        '<span class="nav-arrow">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="diagnostics">' +
        '<span class="nav-icon">' + appContext.icon('clock') + '</span>' +
        '<span class="nav-text"><span class="nav-title">生成紀錄</span><span class="nav-desc">查看生成步驟、標記問題與匯出紀錄</span></span>' +
        '<span class="nav-arrow">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="open-chat-settings">' +
        '<span class="nav-icon">' + appContext.icon('chatBubbles') + '</span>' +
        '<span class="nav-text"><span class="nav-title">聊天室設定</span><span class="nav-desc">個人檔案、總記憶庫、行事曆、主動訊息、聊天存檔</span></span>' +
        '<span class="nav-arrow">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
    '</div>' +
    '<div class="backup-group settings-display settings-menu-card">' +
      '<button class="backup-row backup-row-split" data-act="toggle-light-theme" aria-pressed="' + (appContext.state.lightTheme ? 'true' : 'false') + '">' +
        '<span class="nav-icon">' + appContext.icon('wand') + '</span>' +
        '<span class="settings-toggle-text">' +
          '<span class="settings-toggle-title">主題<span class="settings-theme-name">《后青春期的詩》</span></span>' +
          '<span class="settings-toggle-sub">然後呢，一起走吧</span>' +
        '</span>' +
        '<span class="switch ' + (appContext.state.lightTheme ? 'on' : '') + '" aria-hidden="true"></span>' +
      '</button>' +
      '<button class="backup-row backup-row-split" type="button" data-act="toggle-display-language"' + (appContext.displayLanguage?.available ? '' : ' disabled') + '>' +
        '<span class="nav-icon">' + appContext.icon('globe') + '</span>' +
        '<span class="settings-toggle-text">' +
          '<span class="settings-toggle-title">顯示語言</span>' +
          '<span class="settings-toggle-sub settings-language-current" aria-live="polite">' + language.current + '</span>' +
        '</span>' +
        '<span class="settings-language-action">' + language.action + '</span>' +
      '</button>' +
    '</div>' +
    '<div class="stack settings-bg-helper">' +
      '<div class="backup-group settings-display settings-menu-card">' +
        '<button class="backup-row backup-row-split" type="button" data-act="toggle-bg-helper" aria-pressed="' + (bgOn ? 'true' : 'false') + '">' +
          '<span class="nav-icon">' + appContext.icon('server') + '</span>' +
          '<span class="settings-toggle-text">' +
            '<span class="settings-toggle-title">背景生成</span>' +
            '<span class="settings-toggle-sub">' + appContext.esc(bgSubText) + '</span>' +
          '</span>' +
          '<span class="switch ' + (bgOn ? 'on' : '') + '" aria-hidden="true"></span>' +
        '</button>' +
        (bgOn && !isFileProtocol
          ? '<button class="backup-row backup-row-split" type="button" data-act="toggle-bg-notify" aria-pressed="' + (bgNotifyOn ? 'true' : 'false') + '">' +
              '<span class="nav-icon">' + appContext.icon('smartphone') + '</span>' +
              '<span class="settings-toggle-text">' +
                '<span class="settings-toggle-title">完成時通知我</span>' +
                '<span class="settings-toggle-sub">' + appContext.esc(bgNotifySubText) + '</span>' +
              '</span>' +
              '<span class="switch ' + (bgNotifyOn ? 'on' : '') + '" aria-hidden="true"></span>' +
            '</button>'
          : '') +
        (bgOn && !bgDefaultUrl
          ? '<div class="bg-helper-url-row">' +
              '<label class="label" for="bg-helper-url-input">背景生成網址</label>' +
              '<input id="bg-helper-url-input" class="input" type="url" inputmode="url" autocomplete="off" data-bind="bgHelperUrl" placeholder="https://mayday-sim-bg-helper.<你的子網域>.workers.dev" value="' + appContext.esc(appContext.state.bgHelperUrl || '') + '">' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="backup-hint">隱私說明：預設關閉，關閉時資料只留在你的裝置並直接連到 AI。開啟後，主線生成時會暫時透過本站伺服器幫你把劇情與 API 金鑰轉給 AI，讓你在手機鎖屏或切去別的 App 時也能順利寫完。伺服器不會記錄或保存你的金鑰與內容；寫好的回合回來領取後立刻刪除，未領回也會在 15 分鐘後自動清除。</div>' +
    '</div>' +
    '<div class="backup-group settings-install settings-menu-card">' +
      '<button class="backup-row backup-row-split" data-act="install-app">' +
        '<span>' + (installedApp ? '已加入主螢幕' : '加入主螢幕') + '</span>' +
        '<span class="backup-row-meta">' + (installedApp ? '獨立 App 模式' : '全螢幕 · 存檔更穩') + '</span>' +
      '</button>' +
    '</div>' +
    '<div class="stack settings-data">' +
      '<div class="backup-group settings-data-actions settings-menu-card">' +
        '<button class="backup-row accent" data-act="data-export">匯出全部資料</button>' +
        '<label class="backup-row" tabindex="0" role="button">匯入全部資料' +
          '<input type="file" accept=".json,application/json" data-backup-import style="display:none">' +
        '</label>' +
        '<button class="backup-row" data-act="local-backups">本機自動備份</button>' +
        '<button class="backup-row settings-delete" data-act="data-clear-all">刪除所有資料</button>' +
      '</div>' +
      '<div class="backup-hint">匯出時可自選主線故事、聊天室、世界書與偏好設定，以及 API 金鑰（預設全選、不含金鑰）；匯入時只會覆蓋備份檔內包含的項目。</div>' +
    '</div>';
}

/* ---------- 文風素材 ---------- */
function currentStyleExcerpt() {
  const list = Array.isArray(appContext.state.styleExcerpts) ? appContext.state.styleExcerpts : [];
  return list.find(function (x) { return x && x.id === appContext.state.activeStyleId; }) || null;
}

function isStyleApplicableToCurrentRun(item) {
  if (!item) return false;
  const pIds = Array.isArray(appContext.state.activeProtagonistIds) ? appContext.state.activeProtagonistIds : [];
  if (item.requireProtag && pIds.indexOf(item.requireProtag) < 0) return false;
  if (item.requireScript && item.requireScript !== (appContext.state.activeScriptId || '')) return false;
  return true;
}

function getStyleScopeLabel(item) {
  const parts = [];
  if (item && item.requireProtag) {
    const m = appContext.getMember(item.requireProtag);
    parts.push('僅限攻略：' + (m ? m.shortName : item.requireProtag));
  }
  if (!item || !item.requireScript) parts.push('所有劇本');
  else {
    const sc = (appContext.state.scripts || []).find(function (s) { return s && s.id === item.requireScript; });
    parts.push('只限：' + (sc ? sc.title : '指定劇本'));
  }
  return parts.join(' · ');
}

function importStyleTxtFile(file, targetId) {
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    appContext.showToast('檔案超過 2MB，請精簡文風素材後再匯入');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { appContext.showToast('讀取 .txt 檔案失敗'); };
  reader.onload = function (ev) {
    const raw = String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    if (!raw) {
      appContext.showToast('這個檔案沒有文字內容');
      return;
    }
    if (!Array.isArray(appContext.state.styleExcerpts)) appContext.state.styleExcerpts = [];
    if (targetId) {
      const target = appContext.state.styleExcerpts.find(function (x) { return x && x.id === targetId && !x.isDefault; });
      if (!target) return;
      target.content = raw;
      if (target.enabled !== false) appContext.touchStyleAnchor(target.id, true);
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已從 .txt 覆寫素材內容');
      return;
    }
    const baseName = String(file.name || '未命名文風素材').replace(/\.txt$/i, '').trim() || '未命名文風素材';
    const item = {
      id: 'style_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: baseName,
      content: raw,
      note: '',
      enabled: true,
      isDefault: false,
      requireScript: ''
    };
    appContext.state.styleExcerpts.push(item);
    appContext.touchStyleAnchor(item.id, true);
    appContext.state.activeStyleId = item.id;
    appContext.state.stylePage = 2;
    appContext.state.styleNewOpen = false;
    appContext.saveSoon();
    appContext.render(true);
    appContext.showToast('已匯入文風素材：' + baseName);
  };
  reader.readAsText(file, 'utf-8');
}

function renderStylePage() {
  if (appContext.state.stylePage === 2) return renderStyleDetailPage();
  return renderStyleListPage();
}

function renderStyleListPage() {
  const list = Array.isArray(appContext.state.styleExcerpts) ? appContext.state.styleExcerpts : [];
  const inGame = isInGameWorldbookContext();
  const activeCount = list.filter(function (x) {
    return x && x.enabled !== false && (!inGame || isStyleApplicableToCurrentRun(x));
  }).length;
  const draft = appContext.state.styleNewDraft || { title: '', content: '', requireScript: '', note: '' };
  const draftLen = String(draft.content || '').length;
  const injectMode = appContext.state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';

  const modeCardHtml =
    '<div class="card" style="gap:8px">' +
      '<div class="row between"><span class="label">AI 參考節奏</span></div>' +
      '<div class="wb-scope-grid">' +
        '<button type="button" class="wb-scope-opt ' + (injectMode === 'anchor3' ? 'active' : '') + '" data-act="style-mode" data-mode="anchor3">' +
          '<div class="wb-scope-title">前 3 回錨定（推薦）</div>' +
          '<div class="wb-scope-desc">開啟或修改後僅套用前 3 回。</div>' +
        '</button>' +
        '<button type="button" class="wb-scope-opt ' + (injectMode === 'periodic' ? 'active' : '') + '" data-act="style-mode" data-mode="periodic">' +
          '<div class="wb-scope-title">定期校準</div>' +
          '<div class="wb-scope-desc">前 2 回套用，之後每 8 回一次。</div>' +
        '</button>' +
      '</div>' +
    '</div>';

  const newFormHtml = appContext.state.styleNewOpen
    ? '<div class="card wb-new-card">' +
        '<div class="row between">' +
          '<strong style="font-size:14px">新增文風素材</strong>' +
          '<button type="button" class="mini-btn" data-act="style-new-cancel" aria-label="取消新增">' + appContext.icon('close') + '</button>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">名稱</label>' +
          '<input id="style-new-title-input" class="input" data-bind="styleNewDraft.title" placeholder="例如：雨夜練團室文風、偏電影感節奏" value="' + appContext.esc(draft.title || '') + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">參考重點（選填）</label>' +
          '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="styleNewDraft.note" placeholder="例如：只學對話節奏、參考留白氛圍">' + appContext.esc(draft.note || '') + '</textarea>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">適用範圍</label>' +
          '<select class="select" data-bind="styleNewDraft.requireScript">' +
            '<option value=""' + (!draft.requireScript ? ' selected' : '') + '>所有劇本</option>' +
            (appContext.state.scripts || []).map(function (sc) {
              return '<option value="' + appContext.esc(sc.id) + '"' + (draft.requireScript === sc.id ? ' selected' : '') + '>' + appContext.esc(sc.title) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="field">' +
          '<div class="row between"><label class="label">範例段落</label><span class="count" id="style-new-char-count">' + draftLen + ' 字</span></div>' +
          '<textarea class="textarea style-editor" data-bind="styleNewDraft.content">' + appContext.esc(draft.content || '') + '</textarea>' +
          '<div class="hint" id="style-new-length-hint"' + (draftLen > 2000 ? '' : ' style="display:none"') + '>這則素材超過 2,000 字，建議精簡成最具代表性的片段，AI 更容易抓到語氣節奏。</div>' +
        '</div>' +
        '<div class="row" style="justify-content:flex-end;gap:8px">' +
          '<button type="button" class="btn" data-act="style-new-cancel">取消</button>' +
          '<button type="button" class="btn btn-primary" data-act="style-new-confirm">' + appContext.icon('plus') + '<span>新增素材</span></button>' +
        '</div>' +
      '</div>'
    : '';

  const rowsHtml = list.length === 0
    ? '<div class="empty">尚無文風素材</div>'
    : '<div class="stack">' + list.map(function (item) {
        const isOn = item.enabled !== false;
        const applicable = !inGame || isStyleApplicableToCurrentRun(item);
        const isEffectivelyOn = isOn && applicable;
        const preview = String(item.content || '').replace(/\s+/g, ' ').trim();
        const charLen = String(item.content || '').length;
        const scopeLabel = getStyleScopeLabel(item);
        const noteText = String(item.note || '').trim();
        return '<div class="wb-item ' + (isEffectivelyOn ? '' : 'off') + '" data-act="style-open" data-id="' + appContext.esc(item.id) + '">' +
          '<div class="wb-main">' +
            '<div class="wb-title">' +
              '<span>' + appContext.esc(item.title || '未命名文風素材') + '</span>' +
              '<span class="count">' + charLen + ' 字</span>' +
              (item.isDefault
                ? '<span class="wb-global-tag">預設</span>'
                : '<span class="wb-custom-tag">自訂</span>') +
              (inGame && !applicable ? '<span class="wb-global-tag">本局未套用</span>' : '') +
            '</div>' +
            '<div class="wb-desc">' +
              appContext.esc(scopeLabel) + (noteText ? ' · 重點：' + appContext.esc(noteText) : '') + (preview ? ' · ' + appContext.esc(preview) : ' · 尚無內容') +
            '</div>' +
          '</div>' +
          '<div class="row" style="gap:7px;align-items:center">' +
            '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="style-toggle" data-id="' + appContext.esc(item.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '"></button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';

  return '<div class="page-head">' +
      appContext.backButton('設定', 'settings-page', ' data-page="menu"') +
      appContext.renderBookletTitle('文風素材', 'Writing Samples', false) +
      appContext.renderBookletStoryButton() +
    '</div>' +
    '<div class="row between" style="gap:12px;flex-wrap:wrap">' +
      '<div class="wb-tab-hint" style="flex:1;min-width:220px">可同時啟用多則素材。內建素材唯讀。</div>' +
      '<label class="btn" tabindex="0" role="button" style="cursor:pointer;flex:0 0 auto">' + appContext.icon('fileImport') + '<span>匯入 .txt</span>' +
        '<input type="file" accept=".txt,text/plain" data-style-import style="display:none">' +
      '</label>' +
    '</div>' +
    modeCardHtml +
    '<div class="row-wrap" style="gap:8px">' +
      '<button type="button" class="btn btn-primary" data-act="style-new-open">' + appContext.icon('plus') + '<span>貼上新增</span></button>' +
    '</div>' +
    newFormHtml +
    rowsHtml;
}

function renderStyleDetailPage() {
  const item = currentStyleExcerpt();
  if (!item) { appContext.state.stylePage = 1; return renderStyleListPage(); }
  const idx = appContext.state.styleExcerpts.indexOf(item);
  const isOn = item.enabled !== false;
  const charLen = String(item.content || '').length;

  return '<div class="page-head">' +
      appContext.backButton('文風素材', 'style-back') +
      appContext.renderBookletTitle(appContext.esc(item.title || '未命名文風素材'), 'Writing Sample', false) +
      '<div class="row" style="gap:6px;justify-content:flex-end">' +
        (item.isDefault
          ? '<span class="wb-global-tag">預設唯讀</span>'
          : '<button type="button" class="trash" data-act="style-delete" data-id="' + appContext.esc(item.id) + '" aria-label="刪除此文風素材">' + appContext.icon('trash') + '</button>') +
      '</div>' +
    '</div>' +
    '<div class="card" style="gap:10px">' +
      (item.isDefault
        ? ''
        : '<div class="field">' +
            '<label class="label">名稱</label>' +
            '<input class="input" data-bind="styleExcerpts.' + idx + '.title" value="' + appContext.esc(item.title || '') + '">' +
          '</div>' +
          '<div class="field">' +
            '<label class="label">參考重點（選填）</label>' +
            '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="styleExcerpts.' + idx + '.note" placeholder="例如：只學對話節奏、參考留白氛圍">' + appContext.esc(item.note || '') + '</textarea>' +
          '</div>') +
      '<div class="wb-global-toggle-row">' +
        '<div class="wb-global-toggle-text">' +
          '<div class="label" style="color:var(--text)">啟用</div>' +
        '</div>' +
        '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="style-toggle" data-id="' + appContext.esc(item.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '"></button>' +
      '</div>' +
      '<div class="field" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
        '<label class="label">適用範圍</label>' +
        '<select class="select" data-bind="styleExcerpts.' + idx + '.requireScript">' +
          '<option value=""' + (!item.requireScript ? ' selected' : '') + '>所有劇本</option>' +
          (appContext.state.scripts || []).map(function (sc) {
            return '<option value="' + appContext.esc(sc.id) + '"' + (item.requireScript === sc.id ? ' selected' : '') + '>' + appContext.esc(sc.title) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div class="card" style="gap:8px">' +
      '<div class="row between">' +
        '<div class="row" style="gap:6px"><span class="label">範例內容</span><span class="count" id="style-char-count">' + charLen + ' 字</span></div>' +
        (item.isDefault
          ? ''
          : '<label class="mini-btn" tabindex="0" role="button">' + appContext.icon('fileImport') + '<span>從 .txt 覆寫</span>' +
              '<input type="file" accept=".txt,text/plain" data-style-replace="' + appContext.esc(item.id) + '" style="display:none">' +
            '</label>') +
      '</div>' +
      (item.isDefault
        ? '<div class="style-readonly-box">' + appContext.esc(item.content || '') + '</div>'
        : '<textarea class="textarea style-editor-lg" data-bind="styleExcerpts.' + idx + '.content">' + appContext.esc(item.content || '') + '</textarea>' +
          '<div class="hint" id="style-length-hint"' + (charLen > 2000 ? '' : ' style="display:none"') + '>這則素材超過 2,000 字，建議精簡成最具代表性的片段，AI 更容易抓到語氣節奏。</div>') +
    '</div>';
}

function isApiTutorialOpen() {
  if (typeof appContext.state.apiTutorialOpen === 'boolean') return appContext.state.apiTutorialOpen;
  return !appContext.state.apiProfiles || appContext.state.apiProfiles.length === 0;
}

function renderApiTutorialCard() {
  const open = isApiTutorialOpen();
  const tab = appContext.state.apiTutorialTab === 'relay' ? 'relay' : 'official';
  const chip = (t) => '<span class="api-chip">' + t + '</span>';
  const mono = (t) => '<span class="api-code">' + t + '</span>';
  return '<div class="card api-guide-card">' +
      '<button class="api-guide-toggle" type="button" data-act="api-tutorial-toggle" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span class="row" style="gap:10px;min-width:0">' +
          '<span class="nav-icon api-guide-icon" style="width:32px;height:32px">' + appContext.icon('book') + '</span>' +
          '<span class="grow" style="text-align:left;min-width:0">' +
            '<span class="row" style="gap:7px;flex-wrap:wrap">' +
              '<span class="api-guide-badge">新手教學</span>' +
              '<span class="card-title">第一次接 API？點這裡照步驟做</span>' +
            '</span>' +
            '<span class="hint" style="display:block;margin-top:3px">' + (open ? '點這裡收合教學' : '分成「DeepSeek / OpenAI」與「中轉站」兩種，點開照做就好') + '</span>' +
          '</span>' +
        '</span>' +
        appContext.icon(open ? 'chevronUp' : 'chevronDown', 'api-guide-chevron') +
      '</button>' +
      (open
        ? '<div class="api-guide-body">' +
            '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr">' +
              '<button class="seg-btn ' + (tab === 'official' ? 'on' : '') + '" type="button" data-act="api-tutorial-tab" data-tab="official">DeepSeek / OpenAI</button>' +
              '<button class="seg-btn ' + (tab === 'relay' ? 'on' : '') + '" type="button" data-act="api-tutorial-tab" data-tab="relay">中轉站（其他來源）</button>' +
            '</div>' +
            (tab === 'official'
              ? '<div class="api-timeline">' +
                  '<div class="api-tl-item"><span class="api-tl-num">1</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">官網註冊並儲值</div>' +
                    '<div class="api-tl-line">DeepSeek：' + mono('platform.deepseek.com') + '</div>' +
                    '<div class="api-tl-line">OpenAI：' + mono('platform.openai.com') + '</div>' +
                    '<div class="api-tl-warn">✕ OpenAI 的 API 額度與 ChatGPT Plus 月費分開計費</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">2</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">建立 API Key</div>' +
                    '<div class="api-tl-line">進後台 ' + chip('API Keys') + ' 建立金鑰</div>' +
                    '<div class="api-tl-line">立刻複製 ' + mono('sk-') + ' 開頭的整串字（關掉後常無法再看）</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">3</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">回到本頁貼上 Key</div>' +
                    '<div class="api-tl-line">按右上角 ' + chip('新增來源') + '，選 ' + chip('DeepSeek') + ' 或 ' + chip('OpenAI') + '</div>' +
                    '<div class="api-tl-line">Base URL 會自動填好，把金鑰貼進 ' + chip('API Key') + '</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">4</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">選模型並測試</div>' +
                    '<div class="api-tl-line">按 ' + chip('讀取模型') + ' 選型號</div>' +
                    '<div class="api-tl-line">按 ' + chip('測試連線') + ' 成功後，點 ' + chip('確認選用並返回主頁') + '</div>' +
                  '</div></div>' +
                '</div>'
              : '<div class="api-timeline">' +
                  '<div class="api-tl-item"><span class="api-tl-num">1</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">登入中轉站並確認餘額</div>' +
                    '<div class="api-tl-line">進 ' + chip('錢包') + ' 或 ' + chip('儲值') + ' 儲值／填兌換碼</div>' +
                    '<div class="api-tl-line">手機看不到選單：點左上或右上 ' + chip('≡') + ' 打開</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">2</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">建立「令牌」（就是 Key）</div>' +
                    '<div class="api-tl-line">點選單 ' + chip('令牌') + '（或密鑰 / Token）→ ' + chip('新增令牌') + '</div>' +
                    '<div class="api-tl-line">過期選 ' + chip('永不過期') + '、額度選 ' + chip('無限額度') + '，名稱隨意</div>' +
                    '<div class="api-tl-line">有分組照賣家說明選，其餘留空 → 送出</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">3</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">複製金鑰貼回遊戲</div>' +
                    '<div class="api-tl-line">點剛建好那列的 ' + chip('複製') + '，取得 ' + mono('sk-') + ' 金鑰</div>' +
                    '<div class="api-tl-line">本頁按 ' + chip('新增來源') + ' → 選 ' + chip('其他') + ' → 貼進 ' + chip('API Key') + '</div>' +
                    '<div class="api-tl-warn">✕ 別複製「名稱」，也別用個人設定的「系統訪問令牌」</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">4</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">填入 Base URL</div>' +
                    '<div class="api-tl-line">照中轉站首頁或公告的 API 地址填（如 ' + mono('https://網址/v1') + '）</div>' +
                    '<div class="api-tl-warn">✕ 結尾別加 ' + mono('/chat/completions') + '，也別把 ' + mono('sk-') + ' 貼這</div>' +
                  '</div></div>' +
                  '<div class="api-tl-item"><span class="api-tl-num">5</span><div class="api-tl-content">' +
                    '<div class="api-tl-title">選模型並測試</div>' +
                    '<div class="api-tl-line">按 ' + chip('讀取模型') + ' 挑選；讀不到去網站 ' + chip('模型廣場') + ' 抄名稱</div>' +
                    '<div class="api-tl-line">按 ' + chip('測試連線') + ' 成功後，點 ' + chip('確認選用並返回主頁') + '</div>' +
                  '</div></div>' +
                '</div>') +
            '<div class="api-guide-tips">' +
              '<div class="api-guide-tips-title">測試失敗快速檢查</div>' +
              '<div class="api-guide-tip-row"><span class="api-tip-tag">401</span><span>金鑰漏字／前後多空白，或帳號尚未儲值</span></div>' +
              '<div class="api-guide-tip-row"><span class="api-tip-tag">404</span><span>Base URL 多了 ' + mono('/chat/completions') + ' 或少了 ' + mono('/v1') + '</span></div>' +
              '<div class="api-guide-tip-row"><span class="api-tip-tag">CORS</span><span>該服務擋瀏覽器直連，換成支援瀏覽器的來源</span></div>' +
            '</div>' +
          '</div>'
        : '') +
    '</div>';
}

const CHAT_API_OVERRIDE_KEY = 'mayday_sim_chat_api_id_v1';
let apiAssignOpenSlot = '';

function readChatApiOverrideId() {
  try { return String(localStorage.getItem(CHAT_API_OVERRIDE_KEY) || '').trim(); } catch (e) { return ''; }
}

function saveChatApiOverrideId(id) {
  try {
    const val = String(id || '').trim();
    if (val) localStorage.setItem(CHAT_API_OVERRIDE_KEY, val);
    else localStorage.removeItem(CHAT_API_OVERRIDE_KEY);
  } catch (e) {}
}

function renderApiAssignCard() {
  const profiles = appContext.state.apiProfiles || [];
  if (!profiles.length) return '';
  const storyProf = activeProfile();
  const chatOverrideId = readChatApiOverrideId();
  const chatOverrideProf = chatOverrideId ? profiles.find((p) => p.id === chatOverrideId) : null;
  const chatProf = chatOverrideProf || storyProf;

  const renderSlot = function (slot, label, activeProf, isFollowStory) {
    const isOpen = apiAssignOpenSlot === slot;
    const rightTitle = activeProf ? (activeProf.name || '未命名 API 來源') : '未設定';
    const rightSub = activeProf
      ? ((isFollowStory ? '沿用主線 · ' : '') + (activeProf.model || '未填寫模型'))
      : '請先新增 API 來源';
    const panelHTML = isOpen
      ? '<div class="api-pick-panel api-assign-panel">' +
          (slot === 'chat'
            ? '<button class="api-pick-item' + (!chatOverrideProf ? ' on' : '') + '" type="button" data-act="api-assign-pick" data-slot="chat" data-id="">' +
                '<span class="api-pick-main">' +
                  '<span class="api-pick-name-row"><span class="api-pick-name">沿用主線 AI</span>' + (!chatOverrideProf ? '<span class="mini-tag">使用中</span>' : '') + '</span>' +
                  '<span class="api-pick-model">' + appContext.esc(storyProf ? ((storyProf.name || '未命名來源') + ' · ' + (storyProf.model || '未填寫模型')) : '跟隨主線設定') + '</span>' +
                '</span>' +
                (!chatOverrideProf ? '<span class="api-pick-check">' + appContext.icon('check') + '</span>' : '') +
              '</button>'
            : '') +
          profiles.map(function (p) {
            const isOn = slot === 'story' ? (p.id === appContext.state.activeApiId) : (chatOverrideProf && p.id === chatOverrideProf.id);
            return '<button class="api-pick-item' + (isOn ? ' on' : '') + '" type="button" data-act="api-assign-pick" data-slot="' + slot + '" data-id="' + appContext.esc(p.id) + '">' +
              '<span class="api-pick-main">' +
                '<span class="api-pick-name-row">' +
                  '<span class="api-pick-name">' + appContext.esc(p.name || '未命名 API 來源') + '</span>' +
                  (isOn ? '<span class="mini-tag">使用中</span>' : '') +
                '</span>' +
                '<span class="api-pick-model">' + appContext.esc(p.model || '未填寫模型') + '</span>' +
              '</span>' +
              (isOn ? '<span class="api-pick-check">' + appContext.icon('check') + '</span>' : '') +
            '</button>';
          }).join('') +
        '</div>'
      : '';
    return '<div class="api-assign-group">' +
      '<button class="api-assign-row" type="button" data-act="api-assign-toggle" data-slot="' + slot + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
        '<span class="api-assign-label">' + label + '</span>' +
        '<span class="api-assign-val">' +
          '<span class="api-assign-name">' + appContext.esc(rightTitle) + '</span>' +
          '<span class="api-assign-sub">' + appContext.esc(rightSub) + '</span>' +
        '</span>' +
        '<span class="api-assign-arrow">' + appContext.icon(isOpen ? 'chevronDown' : 'chevronRight') + '</span>' +
      '</button>' +
      panelHTML +
    '</div>';
  };

  return '<div class="card api-assign-card">' +
    '<div class="card-title">每個地方用什麼</div>' +
    '<div class="api-assign-list">' +
      renderSlot('story', '主線', storyProf, false) +
      renderSlot('chat', '聊天', chatProf, !chatOverrideProf) +
    '</div>' +
  '</div>';
}

function renderVoicePage() {
  return '<div class="page-head">' +
      (appContext.state.settingsReturnToChat
        ? appContext.backButton('返回聊天室設定', 'back-to-chat-settings')
        : appContext.backButton('設定', 'settings-page', ' data-page="menu"')) +
      appContext.renderBookletTitle('語音合成', 'Voice Synthesis', false) +
      appContext.renderBookletStoryButton() +
    '</div>' +
    '<div class="stack settings-voice-wrap" id="settings-voice-mount"></div>';
}

function renderApiPage() {
  const profile = appContext.state.apiEditOpen ? editProfile() : null;
  const idx = profile ? appContext.state.apiProfiles.indexOf(profile) : -1;
  const chatOverrideId = readChatApiOverrideId();
  return '<div class="page-head">' +
      (appContext.state.settingsFromInit
        ? appContext.backButton('返回開局設定', 'back-to-init')
        : (appContext.state.settingsReturnToChat
          ? appContext.backButton('返回聊天室設定', 'back-to-chat-settings')
          : appContext.backButton('設定', 'settings-page', ' data-page="menu"'))) +
      appContext.renderBookletTitle('API 連線設定', 'API Connections', false) +
      appContext.renderBookletStoryButton() +
    '</div>' +
    renderApiTutorialCard() +
    renderApiAssignCard() +
    '<div class="card">' +
      '<div class="row between">' +
        '<div><div class="card-title">管理自己的 API' + (appContext.state.apiProfiles.length ? ' <span class="mini-tag subtle">' + appContext.state.apiProfiles.length + ' 個</span>' : '') + '</div><div class="hint">按「新增來源」選 OpenAI、DeepSeek 或「其他」；點一下來源可展開編輯，再點一次收起。</div></div>' +
        '<button class="btn btn-primary" data-act="api-add">' + appContext.icon('plus') + '<span>新增來源</span></button>' +
      '</div>' +
      '<div class="stack">' +
        appContext.state.apiProfiles.map((p) =>
          // 藍色外框＝「正在編輯」的那一張（跟「使用中」無關）；編輯面板收起時大家都沒有外框
          '<div class="list-item ' + (appContext.state.apiEditOpen && p.id === appContext.state.apiEditId ? 'on' : '') + '" data-act="api-select" data-id="' + appContext.esc(p.id) + '">' +
            '<span class="grow"><span class="row" style="gap:6px"><span class="item-name">' + appContext.esc(p.name || '未命名 API 來源') + '</span>' +
              (String(p.name || '').indexOf(apiProviderLabel(p)) !== 0 ? '<span class="mini-tag subtle">' + appContext.esc(apiProviderLabel(p)) + '</span>' : '') +
              (p.id === appContext.state.activeApiId ? '<span class="mini-tag">主線</span>' : '') +
              (chatOverrideId && p.id === chatOverrideId ? '<span class="mini-tag">聊天</span>' : '') + '</span>' +
              '<span class="item-sub">' + appContext.esc(p.model || '未填寫模型') + '</span>' +
            '</span>' +
            (p.id === appContext.state.activeApiId
              ? ''
              : '<button class="api-use-btn" data-act="api-use" data-id="' + appContext.esc(p.id) + '">設為主線</button>') +
            '<button class="trash" data-act="api-del" data-id="' + appContext.esc(p.id) + '" aria-label="刪除此 API 來源">' + appContext.icon('trash') + '</button>' +
          '</div>'
        ).join('') +
      '</div>' +
    '</div>' +
    (appContext.state.apiProfiles.length === 0
      ? '<div class="card"><div class="card-title">尚未新增 API 來源</div><div class="hint">按右上角「新增來源」，選擇 OpenAI、DeepSeek，或「其他」自行填寫 Base URL 與模型。</div></div>'
      : '') +
    (profile
      ? '<div class="card">' +
          '<div class="row"><span class="nav-icon" style="width:34px;height:34px">' + appContext.icon('server') + '</span>' +
            '<div><div class="card-title">編輯選中來源參數</div><div class="hint">OpenAI 相容格式 — 修改內容自動保存在清單中</div></div>' +
          '</div>' +
          '<div class="field"><label class="label">來源類型</label>' +
            '<div class="seg-ctrl" style="grid-template-columns:repeat(3,1fr)">' +
              '<button class="seg-btn ' + (apiProviderOf(profile) === 'openai' ? 'on' : '') + '" data-act="api-provider" data-provider="openai">OpenAI</button>' +
              '<button class="seg-btn ' + (apiProviderOf(profile) === 'deepseek' ? 'on' : '') + '" data-act="api-provider" data-provider="deepseek">DeepSeek</button>' +
              '<button class="seg-btn ' + (apiProviderOf(profile) === 'custom' ? 'on' : '') + '" data-act="api-provider" data-provider="custom">其他</button>' +
            '</div>' +
            '<div class="hint" style="margin-top:6px">' + (apiProviderOf(profile) === 'custom'
              ? '自訂來源：請自行填寫 Base URL 與 Model ID（需 OpenAI 相容格式）。'
              : '已帶入 ' + appContext.esc((API_PRESETS[apiProviderOf(profile)] || API_PRESETS.custom).label) + ' 官方端點；模型可自行調整。') + '</div>' +
          '</div>' +
          '<div class="field"><label class="label">來源備註名稱</label><input class="input" data-bind="apiProfiles.' + idx + '.name" value="' + appContext.esc(profile.name) + '"></div>' +
          '<div class="field"><label class="label">Base URL</label><input class="input mono" data-bind="apiProfiles.' + idx + '.baseUrl" placeholder="https://api.openai.com/v1" value="' + appContext.esc(profile.baseUrl) + '"></div>' +
          '<div class="field"><label class="label">API Key</label>' +
            '<div class="row control-row"><input class="input mono grow" type="' + (appContext.state.showApiKey ? 'text' : 'password') + '" data-bind="apiProfiles.' + idx + '.apiKey" placeholder="sk-••••••••••••••••••••" value="' + appContext.esc(profile.apiKey) + '">' +
            '<button class="icon-btn" data-act="api-show-key">' + appContext.icon(appContext.state.showApiKey ? 'eyeOff' : 'eye') + '</button></div></div>' +
          '<div class="field"><label class="label">Model ID</label>' +
            '<div class="model-menu-anchor">' +
              '<div class="row control-row" style="gap:6px">' +
                '<input class="input mono grow" data-bind="apiProfiles.' + idx + '.model" placeholder="請填 Model ID（或按右側「讀取模型」選）" value="' + appContext.esc(profile.model) + '">' +
                '<button class="btn" data-act="api-models"' + (appContext.state.isFetchingModels ? ' disabled' : '') + '>' + appContext.icon('rotate') + '<span>' + (appContext.state.isFetchingModels ? '讀取中…' : '讀取模型') + '</span></button>' +
              '</div>' +
              (appContext.state.modelListFor === profile.id && appContext.state.modelList.length && modelSearchNeeded() && appContext.state.modelPickOpen
                ? '<div class="model-menu">' +
                    '<div class="model-menu-head">' +
                      '<input class="input model-search" data-model-search placeholder="搜尋模型..." autocomplete="off" spellcheck="false" value="' + appContext.esc(appContext.state.modelQuery) + '">' +
                      '<span class="model-count" data-model-count>' + modelCountText() + '</span>' +
                    '</div>' +
                    '<div class="model-menu-rows" id="api-model-rows">' + modelRowsHTML(profile.model) + '</div>' +
                  '</div>'
                : '') +
            '</div>' +
            /* 10 個以內沿用原本的標籤排法：一眼看完，不需要下拉與搜尋 */
            (appContext.state.modelListFor === profile.id && appContext.state.modelList.length && !modelSearchNeeded()
              ? '<div class="hint" style="margin-top:6px">已讀取 ' + appContext.state.modelList.length + ' 個模型，點一下即可套用：</div>' +
                '<div class="model-pick">' + appContext.state.modelList.map(function (id) {
                  return '<button class="opt-pill ' + (profile.model === id ? 'on' : '') + '" data-act="api-model-pick" data-id="' + appContext.esc(id) + '">' + appContext.esc(id) + '</button>';
                }).join('') + '</div>'
              : '') +
            (appContext.state.modelListFor === profile.id && appContext.state.modelList.length && modelSearchNeeded()
              ? '<button class="model-reopen" data-act="api-models-open">已讀取 ' + appContext.state.modelList.length + ' 個模型，點一下打開清單</button>'
              : '') +
          '</div>' +
          '<div class="field"><label class="label">Temperature</label><input class="input mono" data-bind="apiProfiles.' + idx + '.temperature" value="' + appContext.esc(profile.temperature) + '"></div>' +
          (function () {
            const apiTest = (appContext.state.apiTest && appContext.state.apiTest.profileId === profile.id) ? appContext.state.apiTest : null;
            const isTesting = !!(apiTest && apiTest.status === 'testing');
            return '<div class="row" style="padding-top:4px">' +
              '<button class="btn" data-act="api-test"' + (isTesting ? ' disabled' : '') + '>' + (isTesting ? '測試中…' : '測試連線') + '</button>' +
              '<button class="btn btn-primary grow" data-act="api-apply">' + appContext.icon('check') + '<span>確認選用並返回主頁</span></button>' +
            '</div>' +
            (apiTest
              ? '<div class="api-test-bar ' + appContext.esc(apiTest.status) + '" role="status" aria-live="polite">' +
                  appContext.icon(apiTest.status === 'ok' ? 'check' : (apiTest.status === 'err' ? 'alertTriangle' : 'rotate')) +
                  '<span class="api-test-text">' + appContext.esc(apiTest.text) + '</span>' +
                '</div>'
              : '');
          })() +
        '</div>'
      : '') +
    '<div class="card"><div class="hint">金鑰只儲存在此瀏覽器的本機資料庫（IndexedDB）；按下「測試連線」或生成劇情時，瀏覽器會把金鑰直接送到你設定的 API 端點（Base URL），不會傳給其他伺服器。</div></div>';
}

/* ---------- Model ID 下拉清單 ----------
   讀取模型後，模型清單用「直式下拉」呈現：一列一個、固定高度可捲動，
   超過 10 個才出現搜尋框。列表浮在內容上，開／關不會把下面的欄位推走。 */
function modelSearchNeeded() {
  return Array.isArray(appContext.state.modelList) && appContext.state.modelList.length > 10;
}

function filteredModelIds() {
  const list = Array.isArray(appContext.state.modelList) ? appContext.state.modelList : [];
  const q = String(appContext.state.modelQuery || '').trim().toLowerCase();
  if (!q) return list.slice();
  return list.filter(function (id) { return String(id).toLowerCase().indexOf(q) !== -1; });
}

function modelRowsHTML(current) {
  const ids = filteredModelIds();
  if (!ids.length) return '<div class="model-empty">找不到符合的模型</div>';
  return ids.map(function (id) {
    return '<button class="model-row ' + (current === id ? 'on' : '') + '" data-act="api-model-pick" data-id="' + appContext.esc(id) + '">' +
        '<span class="model-row-name">' + appContext.esc(id) + '</span>' +
        (current === id ? appContext.icon('check') : '') +
      '</button>';
  }).join('');
}

function modelCountText() {
  const total = Array.isArray(appContext.state.modelList) ? appContext.state.modelList.length : 0;
  return '顯示 ' + filteredModelIds().length + ' / ' + total;
}

/* 打字時只換清單內容，不動搜尋框本身，游標才不會跳掉 */
function paintModelRows() {
  const box = document.getElementById('api-model-rows');
  if (!box) return;
  const profile = editProfile();
  if (!profile) return;
  box.innerHTML = modelRowsHTML(profile.model);
  const count = document.querySelector('[data-model-count]');
  if (count) count.textContent = modelCountText();
}

function focusModelSearch() {
  setTimeout(function () {
    const el = document.querySelector('[data-model-search]');
    if (el) el.focus();
  }, 0);
}

function closeModelPick() {
  if (!appContext.state.modelPickOpen && !appContext.state.modelQuery) return;
  appContext.state.modelPickOpen = false;
  appContext.state.modelQuery = '';
}

function renderLorebookPage() {
  if (appContext.state.wbPage === 2) return renderBookPage();
  if (appContext.state.wbPage === 3) return renderEntryPage();
  return renderBookListPage();
}

function isInGameWorldbookContext() {
  return Array.isArray(appContext.state.turns) && appContext.state.turns.length > 0;
}

function renderBookListPage() {
  const inGame = isInGameWorldbookContext();
  const activeTab = inGame ? (appContext.state.wbListTab === 'global' ? 'global' : 'run') : 'global';
  const books = availableBooks();

  const tabsHtml = inGame
    ? '<div class="wb-tabs" role="tablist">' +
        '<button type="button" class="wb-tab ' + (activeTab === 'run' ? 'active' : '') + '" data-act="wb-list-tab" data-tab="run" role="tab" aria-selected="' + (activeTab === 'run' ? 'true' : 'false') + '">本局生效中</button>' +
        '<button type="button" class="wb-tab ' + (activeTab === 'global' ? 'active' : '') + '" data-act="wb-list-tab" data-tab="global" role="tab" aria-selected="' + (activeTab === 'global' ? 'true' : 'false') + '">全域預設</button>' +
      '</div>' +
      '<div class="wb-tab-hint">' +
        (activeTab === 'run'
          ? '開關直接控制這一局（' + appContext.esc(appContext.state.simulatorTitle || '目前存檔') + '）實際生效的狀態，不會影響其他存檔。'
          : '管理書庫內容與新開局的預設開關；單一存檔若單獨調整過，會以該存檔為準。') +
      '</div>'
    : '';

  const newScope = appContext.state.wbNewScope === 'global' ? 'global' : 'run';
  const newGlobalOnly = !!appContext.state.wbNewGlobalOnly;
  const newFormHtml = (inGame && appContext.state.wbNewFormOpen)
    ? '<div class="card wb-new-card">' +
        '<div class="row between">' +
          '<strong style="font-size:14px">新建世界書</strong>' +
          '<button type="button" class="mini-btn" data-act="wb-new-cancel" aria-label="取消新建">' + appContext.icon('close') + '</button>' +
        '</div>' +
        '<input id="wb-new-title-input" class="input" placeholder="世界書名稱" value="' + appContext.esc(appContext.state.wbNewTitle || '') + '">' +
        '<div class="wb-global-toggle-row">' +
          '<div class="wb-global-toggle-text">' +
            '<div class="wb-scope-title" style="margin-bottom:1px">跨存檔固定</div>' +
            '<div class="wb-scope-desc">僅跟隨全域開關，略過開局適配。</div>' +
          '</div>' +
          '<button type="button" class="switch ' + (newGlobalOnly ? 'on' : '') + '" data-act="wb-new-global-only" aria-pressed="' + (newGlobalOnly ? 'true' : 'false') + '"></button>' +
        '</div>' +
        (newGlobalOnly
          ? '<div class="wb-tab-hint">建立後自動套用至所有存檔。</div>'
          : '<div class="wb-scope-grid">' +
              '<button type="button" class="wb-scope-opt ' + (newScope === 'run' ? 'active' : '') + '" data-act="wb-new-scope" data-scope="run">' +
                '<div class="wb-scope-title">僅在本局啟用</div>' +
              '</button>' +
              '<button type="button" class="wb-scope-opt ' + (newScope === 'global' ? 'active' : '') + '" data-act="wb-new-scope" data-scope="global">' +
                '<div class="wb-scope-title">全域預設啟用</div>' +
                '<div class="wb-scope-desc">套用至所有未停用的存檔。</div>' +
              '</button>' +
            '</div>') +
        '<div class="row" style="justify-content:flex-end;gap:8px">' +
          '<button type="button" class="btn" data-act="wb-new-cancel">取消</button>' +
          '<button type="button" class="btn btn-primary" data-act="wb-new-confirm">' + appContext.icon('plus') + '<span>建立並編輯條目</span></button>' +
        '</div>' +
      '</div>'
    : '';

  function renderWbRow(b, isRunTab) {
    const isGlobalOnly = !!b.globalOnly;
    const isOn = isRunTab ? isWorldbookEnabledForRun(b) : (b.enabled !== false);
    const isCustom = isRunTab && !isGlobalOnly && !!(appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides[b.id] === 'boolean');
    const toggleAct = (isRunTab && !isGlobalOnly) ? 'wb-toggle-run' : 'wb-toggle';
    const switchHtml = '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="' + toggleAct + '" data-id="' + appContext.esc(b.id) + '"></button>';
    const scopes = appContext.normalizeWorldbookScopes(b.scopes, appContext.getDefaultWorldbookScopes(b.id));
    const scopeTagsHtml = (scopes.indexOf('story') >= 0 ? '<span class="wb-mode-tag is-story">主線</span>' : '') +
      (scopes.indexOf('chat') >= 0 ? '<span class="wb-mode-tag is-chat">聊天</span>' : '') +
      (scopes.length === 0 ? '<span class="wb-mode-tag is-none">未指定模式</span>' : '');
    return '<div class="wb-item ' + (isOn ? '' : 'off') + '" data-act="wb-open" data-id="' + appContext.esc(b.id) + '">' +
      '<div class="wb-main">' +
        '<div class="wb-title">' +
          '<span>' + appContext.esc(b.title || '未命名世界書') + '</span>' +
          '<span class="count">' + (b.entries ? b.entries.length : 0) + ' 條目</span>' +
          scopeTagsHtml +
          (window.MaydayMemberProfile.isLockedBuiltinWorldbook(b) ? '<span class="wb-global-tag">預設唯讀</span>' : '') +
          (isGlobalOnly ? '<span class="wb-global-tag">全域固定</span>' : '') +
          (isCustom ? '<span class="wb-custom-tag">本局已自訂</span>' : '') +
        '</div>' +
        (b.description || b.requireScript ? '<div class="wb-desc">' + appContext.esc(b.description || '') + (b.requireScript ? '（只限：' + appContext.esc((appContext.state.scripts.find(function (x) { return x.id === b.requireScript; }) || {}).title || '指定劇本') + '）' : '') + '</div>' : '') +
      '</div>' +
      '<div class="row" style="gap:7px;align-items:center">' +
        '<button class="mini-btn" data-act="wb-export" data-id="' + appContext.esc(b.id) + '" aria-label="匯出這本世界書">' + appContext.icon('download') + '</button>' +
        switchHtml +
      '</div>' +
    '</div>';
  }

  const MAYDAY_BAND_WB_IDS = ['wb_mayday_bond', 'wb_mayday_world', 'wb_mayday_material'];
  const SYSTEM_RULE_WB_IDS = ['wb_narrative_craft', 'wb_chat_style', 'wb_language_standard', 'wb_custom_slot', 'wb_by77_zonghe'];
  const isRunTab = activeTab === 'run';

  function memberIdOfBook(b) {
    if (!b) return '';
    if (b.requireProtag && appContext.getMember(b.requireProtag)) return b.requireProtag;
    const m = /^wb_(ashin|monster|stone|masa|ming)_(char|romance|trivia)$/.exec(String(b.id || ''));
    return m ? ('char_' + m[1]) : '';
  }

  const memberGroups = {};
  const bandBooks = [];
  const systemBooks = [];
  const customBooks = [];

  books.forEach(function (b) {
    const mid = memberIdOfBook(b);
    if (mid) {
      if (!memberGroups[mid]) memberGroups[mid] = [];
      memberGroups[mid].push(b);
    } else if (MAYDAY_BAND_WB_IDS.indexOf(b.id) >= 0) {
      bandBooks.push(b);
    } else if (SYSTEM_RULE_WB_IDS.indexOf(b.id) >= 0) {
      systemBooks.push(b);
    } else {
      customBooks.push(b);
    }
  });

  const memberFoldersHtml = (appContext.MAYDAY_MEMBERS || []).map(function (m) {
    const list = memberGroups[m.id];
    if (!list || !list.length) return '';
    const isOpen = !!wbOpenFolders[m.id];
    const onCount = list.filter(function (b) { return isRunTab ? isWorldbookEnabledForRun(b) : (b.enabled !== false); }).length;
    return '<div class="wb-folder' + (isOpen ? ' is-open' : '') + '">' +
      '<button type="button" class="wb-item wb-folder-head" data-act="wb-folder-toggle" data-id="' + appContext.esc(m.id) + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
        '<div class="wb-main">' +
          '<div class="wb-title">' +
            '<span class="cast-dot" style="background:' + appContext.esc(m.color) + '"></span>' +
            '<span>' + appContext.esc(m.shortName) + '</span>' +
            '<span class="count">' + list.length + ' 本</span>' +
            '<span class="wb-folder-meta">' + (isRunTab ? '本局啟用 ' : '已啟用 ') + onCount + ' / ' + list.length + '</span>' +
          '</div>' +
        '</div>' +
        '<span class="wb-folder-arrow" aria-hidden="true">' + appContext.icon('chevronRight') + '</span>' +
      '</button>' +
      (isOpen
        ? '<div class="stack wb-folder-body">' + list.map(function (b) { return renderWbRow(b, isRunTab); }).join('') + '</div>'
        : '') +
    '</div>';
  }).filter(Boolean).join('');

  const sectionParts = [];
  if (memberFoldersHtml) {
    sectionParts.push('<div class="wb-group-head">成員設定 <span class="tiny muted">（點名字展開）</span></div><div class="stack">' + memberFoldersHtml + '</div>');
  }
  if (bandBooks.length) {
    sectionParts.push('<div class="wb-group-head">五月天樂團</div><div class="stack">' + bandBooks.map(function (b) { return renderWbRow(b, isRunTab); }).join('') + '</div>');
  }
  if (systemBooks.length) {
    sectionParts.push('<div class="wb-group-head">寫作與規範</div><div class="stack">' + systemBooks.map(function (b) { return renderWbRow(b, isRunTab); }).join('') + '</div>');
  }
  if (customBooks.length) {
    sectionParts.push('<div class="wb-group-head">劇本與自訂</div><div class="stack">' + customBooks.map(function (b) { return renderWbRow(b, isRunTab); }).join('') + '</div>');
  }
  const listHtml = sectionParts.join('');

  return '<div class="page-head">' +
      appContext.backButton('設定', 'settings-page', ' data-page="menu"') +
      appContext.renderBookletTitle('世界書', 'Lorebooks', false) +
      appContext.renderBookletStoryButton() +
    '</div>' +
    tabsHtml +
    '<div class="row-wrap" style="gap:8px">' +
      '<button class="btn btn-primary" data-act="wb-new">' + appContext.icon('plus') + '<span>New（新建世界書）</span></button>' +
      '<label class="btn" tabindex="0" role="button" style="cursor:pointer">' + appContext.icon('fileImport') + '<span>Import（匯入 JSON）</span>' +
        '<input type="file" accept=".json,application/json" data-wb-import style="display:none">' +
      '</label>' +
    '</div>' +
    newFormHtml +
    listHtml;
}

function autoEntriesOfBook(book) {
  if (!book || !Array.isArray(book.entries)) return [];
  return book.entries.filter(function (e) { return e && e.strategy === 'auto' && e.enabled !== false; });
}

function autoChosenOfBook(book) {
  const picked = (appContext.state.wbAuto && appContext.state.wbAuto[book.id]) || [];
  return autoEntriesOfBook(book)
    .filter(function (e) { return picked.indexOf(e.id) >= 0; })
    .map(function (e) { return e.title || e.id; });
}

function autoCountOfBook(book) {
  return autoEntriesOfBook(book).length;
}

function isWorldbookDefaultOnForRun(book) {
  if (!window.MaydayMemberProfile.isBookAvailable(book)) return false;
  const protagIds = Array.isArray(appContext.state.activeProtagonistIds) ? appContext.state.activeProtagonistIds : [];
  if (book.requireProtag && protagIds.indexOf(book.requireProtag) < 0) return false;
  if (book.requireScript) {
    return book.requireScript === appContext.state.activeScriptId;
  }
  return book.enabled !== false;
}

function isWorldbookEnabledForRun(book) {
  if (!window.MaydayMemberProfile.isBookAvailable(book)) return false;
  if (book.globalOnly) return isWorldbookDefaultOnForRun(book);
  if (appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides[book.id] === 'boolean') {
    return appContext.state.worldbookOverrides[book.id];
  }
  return isWorldbookDefaultOnForRun(book);
}

function collectAutoEntries() {
  const list = [];
  (appContext.state.worldbooks || []).forEach(function (b) {
    if (!b || !isWorldbookEnabledForRun(b) || !Array.isArray(b.entries)) return;
    autoEntriesOfBook(b).forEach(function (e) {
      if (typeof appContext.getEffectiveEntryScopes === 'function' &&
        appContext.getEffectiveEntryScopes(e, b).indexOf('story') < 0) return;
      list.push({
        id: e.id,
        title: e.title || e.id,
        keys: String(e.keys || ''),
        book: b.title || '',
        desc: String(e.description || '').trim() || String(e.content || '').trim().slice(0, 60)
      });
    });
  });
  return list;
}

async function resolveAutoEntries(summaryText, signal) {
  const list = collectAutoEntries();
  appContext.state.wbAuto = {};
  if (!list.length) return;
  const lines = list.map(function (x) {
    return '・' + x.id + '｜' + x.title + (x.book ? '（' + x.book + '）' : '') + (x.keys ? '｜參考關鍵字：' + x.keys : '') + (x.desc ? '｜' + x.desc : '');
  }).join('\n');
  const sys = '你是開場設定判定器。清單裡每一條都是「只有某種情境才適用」的分支條目，選中後會整局常駐注入。' +
    '請依玩家的開局設定，挑出這次真正適用的條目。' +
    '只輸出 JSON：{"ids":["條目id", ...]}。' +
    '規則：①只能從清單挑，不得自創 id。②不確定就不要挑（寧缺勿濫）。③可只挑一條，也可都不挑（{"ids":[]}）。' +
    '④判斷依據是玩家的角色設定、職業、身份、關係與故事設定，不是你的偏好。';
  const user = '劇本：' + ((appContext.getScript(appContext.state.activeScriptId) || {}).title || '') +
    '\n\n【玩家開局設定】\n' + String(summaryText || '（未提供，請只依劇本與既有設定判斷，不確定就不要挑）').slice(0, 4000) +
    '\n\n【可選條目】\n' + lines;
  try {
    const res = await appContext.callLLM([{ role: 'system', content: sys }, { role: 'user', content: user }], null, null, null, signal || null, {title:'開局世界書判定'});
    let raw = String(res.content || '').trim();
    const a = raw.indexOf('{');
    const b = raw.lastIndexOf('}');
    if (a >= 0 && b > a) raw = raw.slice(a, b + 1);
    const parsed = JSON.parse(raw);
    const ids = Array.isArray(parsed.ids) ? parsed.ids.map(String) : [];
    list.forEach(function (x) {
      if (ids.indexOf(x.id) < 0) return;
      const bk = (appContext.state.worldbooks || []).find(function (b2) {
        return b2 && Array.isArray(b2.entries) && b2.entries.some(function (e) { return e && e.id === x.id; });
      });
      if (!bk) return;
      if (!appContext.state.wbAuto[bk.id]) appContext.state.wbAuto[bk.id] = [];
      if (appContext.state.wbAuto[bk.id].indexOf(x.id) < 0) appContext.state.wbAuto[bk.id].push(x.id);
    });
  } catch (err) {
    if ((err && err.aborted) || (signal && signal.aborted)) throw err;
    // AI 判定失敗時退回「設定文字比對」：標題或參考關鍵字有出現在玩家設定裡就選中
    appContext.state.wbAuto = {};
    const hay = String(summaryText || '');
    list.forEach(function (x) {
      const keys = String(x.keys || '').replace(/[，、；]/g, ',').split(',').map(function (k) { return k.trim(); }).filter(Boolean);
      const hit = (x.title && hay.indexOf(x.title) >= 0) || keys.some(function (k) { return k && hay.indexOf(k) >= 0; });
      if (!hit) return;
      const bk = (appContext.state.worldbooks || []).find(function (b2) {
        return b2 && Array.isArray(b2.entries) && b2.entries.some(function (e) { return e && e.id === x.id; });
      });
      if (!bk) return;
      if (!appContext.state.wbAuto[bk.id]) appContext.state.wbAuto[bk.id] = [];
      if (appContext.state.wbAuto[bk.id].indexOf(x.id) < 0) appContext.state.wbAuto[bk.id].push(x.id);
    });
  }
}

function renderBookPage() {
  const book = currentBook();
  if (!book) { appContext.state.wbPage = 1; return renderBookListPage(); }
  const bi = appContext.state.worldbooks.indexOf(book);
  const bookScopes = appContext.normalizeWorldbookScopes(book.scopes, appContext.getDefaultWorldbookScopes(book.id));
  const bookHasStory = bookScopes.indexOf('story') >= 0;
  const bookHasChat = bookScopes.indexOf('chat') >= 0;
  const isLockedBook = window.MaydayMemberProfile.isLockedBuiltinWorldbook(book);
  return '<div class="page-head">' +
      appContext.backButton('世界書列表', 'wb-back') +
      appContext.renderBookletTitle(appContext.esc(book.title || '未命名世界書'), 'Lorebook', false) +
      '<div class="row" style="gap:6px;justify-content:flex-end">' +
        (isLockedBook
          ? '<span class="wb-global-tag">預設唯讀</span>'
          : (appContext.getBuiltinWorldbookSource(book.id) && book.userEdited
              ? '<button class="btn" data-act="wb-reset-default">' + appContext.icon('rotate') + '<span>還原預設</span></button>'
              : '')) +
        '<button class="btn" data-act="wb-export" data-id="' + appContext.esc(book.id) + '">' + appContext.icon('download') + '<span>匯出</span></button>' +
        (!isLockedBook && appContext.state.worldbooks.length > 1 ? '<button class="trash" data-act="wb-delete" data-id="' + appContext.esc(book.id) + '">' + appContext.icon('trash') + '</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="wb-edit-notice">' +
      (isLockedBook
        ? '這本為官方性格設定書，內建條目唯讀並會隨版本自動更新；你仍可調整開關、套用模式，或新增自己的補充條目。'
        : (book.globalOnly
            ? '這本書已設為跨存檔固定；下方修改內容或條目會直接套用到所有存檔。'
            : '下方修改書名或條目內容會直接改到全域書庫，同步影響所有使用這本書的存檔。')) +
    '</div>' +
    (isLockedBook
      ? '<div class="card">' +
          '<div class="field"><div class="label">世界書名稱</div><div class="style-readonly-box">' + appContext.esc(book.title || '未命名世界書') + '</div></div>' +
          (book.description ? '<div class="field"><div class="label">簡介</div><div class="style-readonly-box">' + appContext.esc(book.description) + '</div></div>' : '') +
        '</div>'
      : '<div class="card">' +
          '<div class="field"><label class="label">世界書名稱</label><input class="input" data-bind="worldbooks.' + bi + '.title" value="' + appContext.esc(book.title) + '"></div>' +
          '<div class="field"><label class="label">簡介</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="worldbooks.' + bi + '.description">' + appContext.esc(book.description) + '</textarea></div>' +
        '</div>') +

    '<div class="card" style="gap:8px">' +
      '<div class="row between"><span class="label">套用模式（可複選）</span></div>' +
      '<div class="wb-seg">' +
        '<button type="button" class="wb-pill ' + (bookHasStory ? 'on' : '') + '" data-act="wb-scope-toggle" data-id="' + appContext.esc(book.id) + '" data-val="story" aria-pressed="' + (bookHasStory ? 'true' : 'false') + '"><span>主線</span></button>' +
        '<button type="button" class="wb-pill ' + (bookHasChat ? 'on' : '') + '" data-act="wb-scope-toggle" data-id="' + appContext.esc(book.id) + '" data-val="chat" aria-pressed="' + (bookHasChat ? 'true' : 'false') + '"><span>聊天</span></button>' +
      '</div>' +
      '<div class="hint">套用至所有條目，可逐條修改。</div>' +
      '<div class="row between" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)"><span class="label">主線劇本範圍</span></div>' +
      '<select class="select" data-bind="worldbooks.' + bi + '.requireScript">' +
        '<option value=""' + (!book.requireScript ? ' selected' : '') + '>所有劇本</option>' +
        appContext.state.scripts.map(function (sc) {
          return '<option value="' + appContext.esc(sc.id) + '"' + (book.requireScript === sc.id ? ' selected' : '') + '>' + appContext.esc(sc.title) + '</option>';
        }).join('') +
      '</select>' +
      '<div class="wb-global-toggle-row" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
        '<div class="wb-global-toggle-text">' +
          '<div class="label" style="color:var(--text)">跨存檔固定</div>' +
          '<div class="hint">僅跟隨全域開關，略過開局適配。</div>' +
        '</div>' +
        '<button type="button" class="switch ' + (book.globalOnly ? 'on' : '') + '" data-act="wb-toggle-global-only" data-id="' + appContext.esc(book.id) + '" aria-pressed="' + (book.globalOnly ? 'true' : 'false') + '"></button>' +
      '</div>' +
      (autoCountOfBook(book)
        ? '<div class="row between" style="padding-top:6px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
            '<span class="tiny muted">本局開場判定：' + appContext.esc(autoChosenOfBook(book).join('、') || '尚未選中任何條目') + '</span>' +
            '<button class="mini-btn" data-act="wb-auto-redetect">' + appContext.icon('rotate') + '<span>重新判定</span></button>' +
          '</div>'
        : '') +
    '</div>' +
    '<div class="row between">' +
      '<div class="row" style="gap:6px"><span class="card-title">條目</span><span class="tiny muted">(' + book.entries.length + ' 則)</span></div>' +
      '<button class="btn btn-primary" data-act="entry-new">' + appContext.icon('plus') + '<span>新增條目</span></button>' +
    '</div>' +
    (book.entries.length === 0
      ? '<div class="empty">尚無條目</div>'
      : '<div class="stack">' + book.entries.map((en) => {
          const hasOverride = Array.isArray(en.scopes);
          const ovScopes = hasOverride ? appContext.normalizeWorldbookScopes(en.scopes, []) : null;
          const ovLabel = !hasOverride ? '' : (
            ovScopes.length === 2 ? '覆寫：主線＋聊天' :
            ovScopes[0] === 'story' ? '覆寫：僅主線' :
            ovScopes[0] === 'chat' ? '覆寫：僅聊天' : '覆寫：未套用'
          );
          return '<div class="entry-item ' + (en.enabled ? '' : 'off') + '" data-act="entry-open" data-id="' + appContext.esc(en.id) + '">' +
            '<span class="strategy-tag ' + (en.strategy === 'constant' ? 'constant' : 'keyword') + '">' + (en.strategy === 'constant' ? '常駐' : (en.strategy === 'auto' ? '開場判定' : '關鍵字')) + '</span>' +
            '<div class="entry-main">' +
              '<div class="entry-title">' +
                '<span>' + appContext.esc(en.title || '未命名條目') + '</span>' +
                (isLockedBook && !window.MaydayMemberProfile.isLockedBuiltinEntry(book, en) ? ' <span class="wb-custom-tag">自訂</span>' : '') +
                (ovLabel ? ' <span class="wb-mode-tag is-override">' + ovLabel + '</span>' : '') +
              '</div>' +
              '<div class="entry-desc">' + appContext.esc(en.description || en.content || '尚無內容') + '</div>' +
            '</div>' +
            '<div class="row" style="gap:7px">' +
              '<button class="switch ' + (en.enabled ? 'on' : '') + '" data-act="entry-toggle" data-id="' + appContext.esc(en.id) + '"></button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>');
}

function keywordSummary(entry, kind) {
  const count = v => String(v || '').split(/[,，、;；\n]+/).filter(k => k.trim()).length;
  if (kind === 'exclude') {
    const n = count(entry.excludeKeys);
    return n ? '已排除 ' + n + ' 個詞' : '選填';
  }
  const main = count(entry.conditionalKeys);
  const partner = count(entry.secondaryKeys);
  if (!main && !partner) return '選填';
  if (!main || !partner) return main ? '還缺搭配詞' : '還缺條件詞';
  const range = entry.matchDistance == null ? '不限距離' :
    entry.matchDistance === 0 ? '緊鄰' : '前後 ' + entry.matchDistance + ' 字';
  return main + ' 詞搭配 ' + partner + ' 詞 · ' + range;
}

// 收起後更新摘要，不重畫整頁，以免打斷輸入。展開後才量得到文字高度。
document.addEventListener('toggle', function (event) {
  const panel = event.target;
  const kind = panel.dataset?.wbOption;
  if (!kind || !panel.isConnected) return;
  if (panel.open) {
    appContext.autoGrowAllTextareas(panel);
    return;
  }
  const entry = currentEntry();
  if (entry) panel.querySelector('.wb-option-status').textContent = keywordSummary(entry, kind);
}, true);

function renderKeywordFields(entry, base) {
  function field(key, label, example) {
    return '<div class="field">' + (label ? '<label class="label" for="wb-' + key + '">' + label + '</label>' : '') +
      '<textarea id="wb-' + key + '" aria-label="' + (label || (key === 'keys' ? '直接觸發詞' : '排除詞')) + '" class="textarea wb-auto compact-auto" rows="1" data-min-height="42" data-max-height="168" data-bind="' +
      base + '.' + key + '" placeholder="' + example + '">' + appContext.esc(entry[key] || '') + '</textarea></div>';
  }
  function option(kind, title, body) {
    return '<details class="wb-option" data-wb-option="' + kind + '"><summary>' +
      '<span>' + title + '</span><span class="wb-option-status">' + keywordSummary(entry, kind) +
      '</span></summary><div class="wb-option-body">' + body + '</div></details>';
  }
  if (entry.strategy === 'auto') return field('keys', '開場參考詞', '一行一個，或用逗號分隔');
  return '<div class="wb-keywords">' +
    field('keys', '', '關鍵字，以逗號或換行分隔') +
    option('pair', '搭配觸發',
      '<div class="hint">條件詞與搭配詞需在指定距離內同時出現，才會觸發。</div>' +
      field('conditionalKeys', '條件詞', '例如：好好、轉眼') +
      field('secondaryKeys', '搭配詞', '例如：唱、歌詞、專輯') +
      '<div class="wb-distance"><label for="wb-match-distance">搭配距離</label><span class="wb-distance-value"><span>前後各</span>' +
      '<input id="wb-match-distance" class="input" type="number" inputmode="numeric" min="0" step="1" ' +
      'data-type="wb-distance" data-bind="' + base + '.matchDistance" placeholder="不限" value="' +
      appContext.esc(entry.matchDistance ?? '') + '"><span>字</span></span></div>' +
      '<div class="hint">同一行內計算。0 表示緊鄰，留空可跨回合。</div>') +
    option('exclude', '排除詞', field('excludeKeys', '', '例如：抱歉、抱怨')) +
    '</div>';
}

function renderEntryPage() {
  const book = currentBook();
  const entry = currentEntry();
  if (!book || !entry) { appContext.state.wbPage = 2; return renderBookPage(); }
  appContext.normalizeWorldbookEntry(entry);
  const bi = appContext.state.worldbooks.indexOf(book);
  const ei = book.entries.indexOf(entry);
  const base = 'worldbooks.' + bi + '.entries.' + ei;
  const entryIsOverride = Array.isArray(entry.scopes);
  const effScopes = appContext.getEffectiveEntryScopes(entry, book);
  const entryHasStory = effScopes.indexOf('story') >= 0;
  const entryHasChat = effScopes.indexOf('chat') >= 0;
  const posList = [
    { id: 'system_top', label: '系統提示詞最前面' },
    { id: 'before_char', label: '人物設定之前' },
    { id: 'after_char', label: '人物設定之後' },
    { id: 'at_depth', label: '聊天記錄裡（深度）' }
  ];

  const isLockedEntry = window.MaydayMemberProfile.isLockedBuiltinEntry(book, entry);
  if (isLockedEntry) {
    const strategyLabel = entry.strategy === 'constant' ? '常駐' : (entry.strategy === 'auto' ? '開場判定' : '關鍵字');
    const posObj = posList.find(function (p) { return p.id === entry.position; });
    const posLabel = posObj ? posObj.label : entry.position;
    return '<div class="page-head">' +
        appContext.backButton('返回條目列表', 'entry-back') +
        appContext.renderBookletTitle('檢視條目', 'Entry', false) +
        '<span class="wb-global-tag">預設唯讀</span>' +
      '</div>' +

      '<div class="card">' +
        '<div class="row between"><span class="label">啟用此條目</span><button class="switch ' + (entry.enabled ? 'on' : '') + '" data-act="entry-toggle" data-id="' + appContext.esc(entry.id) + '"></button></div>' +
        '<div class="field"><div class="label">條目標題</div><div class="style-readonly-box">' + appContext.esc(entry.title || '未命名條目') + '</div></div>' +
        (entry.description ? '<div class="field"><div class="label">簡短摘要</div><div class="style-readonly-box">' + appContext.esc(entry.description) + '</div></div>' : '') +
      '</div>' +

      '<div class="card">' +
        '<div class="row between">' +
          '<span class="label">套用模式（可複選）</span>' +
          (entryIsOverride
            ? '<button type="button" class="mini-btn" data-act="entry-scope-reset">跟隨世界書</button>'
            : '<span class="tiny muted">跟隨世界書</span>') +
        '</div>' +
        '<div class="wb-seg">' +
          '<button type="button" class="wb-pill ' + (entryHasStory ? 'on' : '') + '" data-act="entry-scope-toggle" data-val="story" aria-pressed="' + (entryHasStory ? 'true' : 'false') + '"><span>主線</span></button>' +
          '<button type="button" class="wb-pill ' + (entryHasChat ? 'on' : '') + '" data-act="entry-scope-toggle" data-val="chat" aria-pressed="' + (entryHasChat ? 'true' : 'false') + '"><span>聊天</span></button>' +
        '</div>' +
        '<div class="hint">' + (entryIsOverride
          ? '已單獨覆寫這則條目的套用模式，不受外層世界書設定影響。'
          : '目前跟隨這本世界書的設定；點上方按鈕即可只覆寫這則條目。') + '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="label">觸發設定（唯讀）</div>' +
        '<div class="wb-readonly-meta">' +
          '<span>激活方式：' + appContext.esc(strategyLabel) + '</span>' +
          '<span>注入位置：' + appContext.esc(posLabel) + (entry.position === 'at_depth' ? '（深度 ' + appContext.esc(entry.depth) + '）' : '') + '</span>' +
          '<span>優先級：' + appContext.esc(entry.order) + '</span>' +
          '<span>觸發機率：' + appContext.esc(entry.probability) + '%</span>' +
        '</div>' +
        (entry.strategy !== 'constant' && entry.keys
          ? '<div class="field"><div class="label">' + (entry.strategy === 'auto' ? '開場參考詞' : '關鍵字') + '</div><div class="style-readonly-box">' + appContext.esc(entry.keys) + '</div></div>'
          : '') +
      '</div>' +

      '<div class="card">' +
        '<div class="field"><div class="label">條目內容</div><div class="style-readonly-box">' + appContext.esc(entry.content || '') + '</div></div>' +
      '</div>' +
      '<button class="btn btn-primary btn-lg" data-act="entry-back">返回條目列表</button>';
  }

  return '<div class="page-head">' +
      appContext.backButton('返回條目列表', 'entry-back') +
      appContext.renderBookletTitle('編輯條目', 'Entry', false) +
      '<button class="btn" data-act="entry-delete" data-id="' + appContext.esc(entry.id) + '">' + appContext.icon('trash') + '<span>刪除</span></button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="row between"><span class="label">啟用此條目</span><button class="switch ' + (entry.enabled ? 'on' : '') + '" data-act="entry-toggle" data-id="' + appContext.esc(entry.id) + '"></button></div>' +
      '<div class="field"><label class="label">條目標題</label><input class="input" data-bind="' + base + '.title" value="' + appContext.esc(entry.title) + '"></div>' +
      '<div class="field"><label class="label">簡短摘要</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.description">' + appContext.esc(entry.description) + '</textarea></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="row between">' +
        '<span class="label">套用模式（可複選）</span>' +
        (entryIsOverride
          ? '<button type="button" class="mini-btn" data-act="entry-scope-reset">跟隨世界書</button>'
          : '<span class="tiny muted">跟隨世界書</span>') +
      '</div>' +
      '<div class="wb-seg">' +
        '<button type="button" class="wb-pill ' + (entryHasStory ? 'on' : '') + '" data-act="entry-scope-toggle" data-val="story" aria-pressed="' + (entryHasStory ? 'true' : 'false') + '"><span>主線</span></button>' +
        '<button type="button" class="wb-pill ' + (entryHasChat ? 'on' : '') + '" data-act="entry-scope-toggle" data-val="chat" aria-pressed="' + (entryHasChat ? 'true' : 'false') + '"><span>聊天</span></button>' +
      '</div>' +
      '<div class="hint">' + (entryIsOverride
        ? '已單獨覆寫這則條目的套用模式，不受外層世界書設定影響。'
        : '目前跟隨這本世界書的設定；點上方按鈕即可只覆寫這則條目。') + '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="label">激活方式</div>' +
      '<div class="wb-seg">' +
        '<button class="wb-pill ' + (entry.strategy === 'constant' ? 'on' : '') + '" data-act="entry-strategy-pick" data-val="constant"><span>常駐</span></button>' +
        '<button class="wb-pill ' + (entry.strategy === 'keyword' ? 'on' : '') + '" data-act="entry-strategy-pick" data-val="keyword"><span>關鍵字</span></button>' +
        '<button class="wb-pill ' + (entry.strategy === 'auto' ? 'on' : '') + '" data-act="entry-strategy-pick" data-val="auto"><span>開場判定</span></button>' +
      '</div>' +
      (entry.strategy !== 'constant' ? renderKeywordFields(entry, base) : '') +
      (entry.strategy === 'keyword'
        ? '<div class="wb-stepper-row" style="padding-top:4px">' +
            '<span class="label" style="color:var(--text)">搜尋最近幾回</span>' +
            '<div class="wb-stepper">' +
              '<button class="wb-step-btn" data-act="entry-step" data-field="scanDepth" data-delta="-1" data-min="1" data-max="20">−</button>' +
              '<span class="wb-step-val">' + appContext.esc(entry.scanDepth) + '</span>' +
              '<button class="wb-step-btn" data-act="entry-step" data-field="scanDepth" data-delta="1" data-min="1" data-max="20">+</button>' +
            '</div>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="card">' +
      '<div class="label">注入位置</div>' +
      '<div class="wb-pos-grid">' +
        posList.map(function (p) {
          return '<button class="wb-pos-btn ' + (entry.position === p.id ? 'on' : '') + '" data-act="entry-pos-pick" data-val="' + p.id + '">' + p.label + '</button>';
        }).join('') +
      '</div>' +
      (entry.position === 'at_depth'
        ? '<div class="wb-stepper-row" style="padding-top:10px">' +
            '<span class="label" style="color:var(--text)">插入深度（0＝最底端，數字越大越往前）</span>' +
            '<div class="wb-stepper">' +
              '<button class="wb-step-btn" data-act="entry-step" data-field="depth" data-delta="-1" data-min="0" data-max="20">−</button>' +
              '<span class="wb-step-val">' + appContext.esc(entry.depth) + '</span>' +
              '<button class="wb-step-btn" data-act="entry-step" data-field="depth" data-delta="1" data-min="0" data-max="20">+</button>' +
            '</div>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="card">' +
      '<div class="label">優先級與機率</div>' +
      '<div class="wb-stepper-row">' +
        '<span class="label" style="color:var(--text)">優先級（同一位置數字大的更靠近最新消息）</span>' +
        '<div class="wb-stepper">' +
          '<button class="wb-step-btn" data-act="entry-step" data-field="order" data-delta="-5" data-min="0" data-max="999">−</button>' +
          '<span class="wb-step-val">' + appContext.esc(entry.order) + '</span>' +
          '<button class="wb-step-btn" data-act="entry-step" data-field="order" data-delta="5" data-min="0" data-max="999">+</button>' +
        '</div>' +
      '</div>' +
      '<div class="wb-range-row" style="margin-top:10px">' +
        '<span class="label" style="color:var(--text);white-space:nowrap">觸發機率</span>' +
        '<input class="wb-range" type="range" min="0" max="100" step="5" data-wb-prob value="' + appContext.esc(entry.probability) + '">' +
        '<span class="wb-step-val" id="wb-prob-val">' + appContext.esc(entry.probability) + '%</span>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field"><label class="label">條目內容</label><textarea class="textarea wb-auto wb-auto-lg" rows="6" data-min-height="150" data-bind="' + base + '.content" placeholder="觸發後提供給 AI 的設定">' + appContext.esc(entry.content) + '</textarea></div>' +
    '</div>' +
    '<button class="btn btn-primary btn-lg" data-act="entry-done">完成並返回條目列表</button>';
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, el, e, d) {
  switch (act) {
    case 'api-hint-open':
      appContext.state.view = 'settings';
      appContext.state.settingsPage = 'api';
      appContext.state.apiEditOpen = false;
      appContext.state.apiEditId = '';
      appContext.state.showApiKey = false;
      closeModelPick();
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.render(true);
      break;

    case 'view-settings':
      appContext.state.view = 'settings';
      appContext.state.settingsFromGame = false;
      appContext.state.settingsPage = 'menu';
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.render(true);
      break;

    case 'inapp-copy-url':
      copyCurrentPageUrl();
      break;

    case 'settings-page':
      appContext.state.settingsPage = d.page;
      appContext.state.settingsReturnToChat = false;
      if (d.page === 'lorebook') {
        appContext.state.wbPage = 1;
        appContext.state.wbNewFormOpen = false;
        appContext.state.wbListTab = isInGameWorldbookContext() ? 'run' : 'global';
      }
      if (d.page === 'style') {
        appContext.state.stylePage = 1;
        appContext.state.styleNewOpen = false;
      }
      // 每次進入 API 頁面都先收起編輯面板（模型清單下拉也一起收）
      if (d.page === 'api') {
        appContext.state.apiEditOpen = false;
        appContext.state.apiEditId = '';
        appContext.state.showApiKey = false;
        closeModelPick();
      }
      appContext.render(true);
      break;

    case 'toggle-light-theme':
      appContext.state.lightTheme = !appContext.state.lightTheme;
      appContext.applyTheme();
      appContext.saveSoon();
      appContext.render();
      break;

    case 'toggle-bg-helper':
      appContext.state.bgHelperEnabled = !appContext.state.bgHelperEnabled;
      if (!appContext.state.bgHelperEnabled) {
        if (appContext.clearPendingBgJob) appContext.clearPendingBgJob();
        if (appContext.state.bgNotifyEnabled) {
          appContext.state.bgNotifyEnabled = false;
          if (appContext.disableTurnPushNotification) appContext.disableTurnPushNotification();
        }
      }
      appContext.saveSoon();
      appContext.render();
      appContext.showToast(appContext.state.bgHelperEnabled
        ? '已開啟背景生成'
        : '已關閉背景生成');
      break;

    case 'toggle-bg-notify':
      if (!appContext.state.bgHelperEnabled) break;
      if (appContext.state.bgNotifyEnabled) {
        appContext.state.bgNotifyEnabled = false;
        if (appContext.disableTurnPushNotification) appContext.disableTurnPushNotification();
        appContext.saveSoon();
        appContext.render();
        appContext.showToast('已關閉完成通知');
        break;
      }
      if (isIOSDevice() && !isStandaloneApp()) {
        appContext.showToast('iPhone 請先點下方「加入主螢幕」，從主畫面開啟即可使用通知');
        break;
      }
      if (!appContext.enableTurnPushNotification || !appContext.isPushSupported || !appContext.isPushSupported()) {
        appContext.showToast('這個瀏覽器目前不支援背景通知');
        break;
      }
      appContext.enableTurnPushNotification().then(function (res) {
        if (res && res.ok) {
          appContext.state.bgNotifyEnabled = true;
          appContext.saveSoon();
          appContext.render();
          appContext.showToast('已開啟完成通知，鎖屏寫完時會提醒你');
        } else if (res && res.reason === 'denied') {
          appContext.showToast('瀏覽器拒絕了通知權限，請到手機或瀏覽器設定開啟通知');
        } else {
          appContext.showToast('這個瀏覽器目前不支援背景通知');
        }
      }).catch(function () {
        appContext.showToast('開啟通知失敗，請確認已允許通知權限後再試');
      });
      break;

    case 'toggle-display-language': {
      if (appContext.displayLanguage?.available) {
        appContext.displayLanguage.toggle();
        const language = getDisplayLanguageLabels();
        el.querySelector('.settings-language-current').textContent = language.current;
        el.querySelector('.settings-language-action').textContent = language.action;
      }
      break;
    }

    case 'install-app':
      appContext.openConfirmModal('installApp');
      break;

    case 'install-app-prompt':
      triggerInstallAppPrompt();
      break;

    case 'api-tutorial-toggle':
      appContext.state.apiTutorialOpen = !isApiTutorialOpen();
      appContext.render();
      break;

    case 'api-tutorial-tab':
      appContext.state.apiTutorialTab = d.tab === 'relay' ? 'relay' : 'official';
      appContext.render();
      break;

    case 'api-select': {
      // 卡片裡的「使用」「刪除」有自己的動作，點它們不算點卡片（不會開關編輯面板）
      const inner = e && e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (inner && inner !== el) break;
      // 點一下卡片＝展開它的參數；再點同一張＝收起。這裡不改變「使用中」的來源。
      const sameOne = !!(appContext.state.apiEditOpen && appContext.state.apiEditId === d.id);
      appContext.state.apiEditOpen = !sameOne;
      appContext.state.apiEditId = sameOne ? '' : d.id;
      closeModelPick();
      appContext.state.showApiKey = false;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'api-assign-toggle': {
      const slot = String(d.slot || '');
      apiAssignOpenSlot = (apiAssignOpenSlot === slot) ? '' : slot;
      appContext.render();
      break;
    }

    case 'api-assign-pick': {
      const slot = String(d.slot || '');
      const id = String(d.id || '');
      if (slot === 'story') {
        const target = appContext.state.apiProfiles.find((p) => p.id === id);
        if (!target) break;
        appContext.state.activeApiId = target.id;
        apiAssignOpenSlot = '';
        appContext.saveSoon();
        appContext.render();
        appContext.showToast('已切換主線 API：' + (target.name || '未命名來源'));
      } else if (slot === 'chat') {
        saveChatApiOverrideId(id);
        apiAssignOpenSlot = '';
        appContext.render();
        const target = id ? appContext.state.apiProfiles.find((p) => p.id === id) : null;
        appContext.showToast(target ? ('已切換聊天室 API：' + (target.name || '未命名來源')) : '聊天室已改為沿用主線 AI');
      }
      break;
    }

    case 'api-use': {
      const target = appContext.state.apiProfiles.find((p) => p.id === d.id);
      if (!target) break;
      appContext.state.activeApiId = target.id;
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已切換使用中的 API 來源：' + (target.name || '未命名來源'));
      break;
    }

    case 'api-provider': {
      const p = editProfile();
      if (!p || !d.provider) break;
      const prev = apiProviderOf(p);
      const preset = API_PRESETS[d.provider];
      if (!preset) break;
      p.provider = d.provider;
      // 模型一律由使用者自己填或按「讀取模型」選，不猜任何 Model ID
      if (d.provider === 'custom') {
        if (API_PRESETS[prev] && p.baseUrl === API_PRESETS[prev].baseUrl) p.baseUrl = '';
        if (!p.name || p.name === '新 API 來源 #' || (API_PRESETS[prev] && p.name === API_PRESETS[prev].name)) p.name = '其他來源';
      } else {
        if (!p.baseUrl || (API_PRESETS[prev] && p.baseUrl === API_PRESETS[prev].baseUrl)) p.baseUrl = preset.baseUrl;
        if (!p.name || p.name === '新 API 來源 #' || (API_PRESETS[prev] && p.name === API_PRESETS[prev].name)) p.name = preset.name;
      }
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('API 來源類型：' + preset.label);
      break;
    }

    case 'api-add': {
      const p = {
        id: 'api_' + Date.now(),
        provider: 'custom',
        custom: true,
        name: '其他來源',
        baseUrl: '',
        apiKey: '',
        model: '',
        temperature: '0.85'
      };
      appContext.state.apiProfiles.push(p);
      // 第一次新增（原本沒有任何使用中的來源）才順便設成使用中；已經有在用的就維持不動
      if (!appContext.state.activeApiId || !appContext.state.apiProfiles.some((x) => x.id === appContext.state.activeApiId)) appContext.state.activeApiId = p.id;
      appContext.state.apiEditOpen = true;
      appContext.state.apiEditId = p.id;
      closeModelPick();
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已新增 API 來源設定');
      break;
    }

    case 'api-del': {
      if (!appContext.state.apiProfiles.length) return;
      const shownId = (editProfile() || {}).id || '';
      appContext.state.apiProfiles = appContext.state.apiProfiles.filter((p) => p.id !== d.id);
      if (appContext.state.activeApiId === d.id) appContext.state.activeApiId = appContext.state.apiProfiles[0] ? appContext.state.apiProfiles[0].id : '';
      // 刪掉的剛好是展開中的那一個（或已經沒有來源）就把編輯面板收起來
      if (!appContext.state.apiProfiles.length || d.id === shownId) {
        appContext.state.apiEditOpen = false;
        appContext.state.apiEditId = '';
        appContext.state.showApiKey = false;
      }
      if (appContext.state.modelListFor === d.id) closeModelPick();
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已移除該 API 來源');
      break;
    }

    case 'api-show-key':
      appContext.state.showApiKey = !appContext.state.showApiKey;
      appContext.render();
      break;

    case 'api-test':
      appContext.testApiConnection(editProfile());
      break;

    case 'api-models':
      appContext.fetchModelList();
      break;

    case 'api-models-open':
      // 已經讀過清單就直接打開，不重新讀取（要重新讀取請按「讀取模型」）
      if (appContext.state.modelListFor !== (editProfile() || {}).id || !appContext.state.modelList.length) break;
      appContext.state.modelPickOpen = true;
      appContext.state.modelQuery = '';
      appContext.render();
      focusModelSearch();
      break;

    case 'api-model-pick': {
      const p = editProfile();
      if (p && d.id) {
        p.model = d.id;
        closeModelPick();
        appContext.saveSoon();
        appContext.render();
        appContext.showToast('已套用模型：' + d.id);
      }
      break;
    }

    case 'api-apply': {
      // 在編輯面板按「確認選用」＝把正在編輯的那一張設為使用中，然後回主頁
      const p = editProfile() || activeProfile();
      if (p) {
        const formatted = appContext.formatApiBaseUrl(p.baseUrl);
        if (formatted && formatted !== p.baseUrl) p.baseUrl = formatted;
        appContext.state.activeApiId = p.id;
      }
      appContext.state.apiEditOpen = false;
      appContext.state.apiEditId = '';
      closeModelPick();
      appContext.state.view = 'home';
      appContext.saveSoon();
      appContext.render(true);
      appContext.showToast('已套用 API 來源：' + (p && p.name ? p.name : '未命名來源'));
      break;
    }

    case 'wb-list-tab': {
      appContext.state.wbListTab = d.tab === 'global' ? 'global' : 'run';
      appContext.state.wbNewFormOpen = false;
      appContext.render();
      break;
    }

    case 'wb-new': {
      if (isInGameWorldbookContext()) {
        appContext.state.wbNewFormOpen = true;
        appContext.state.wbNewTitle = '';
        appContext.state.wbNewGlobalOnly = false;
        appContext.state.wbNewScope = (appContext.state.wbListTab === 'global') ? 'global' : 'run';
        appContext.render();
        const inp = document.getElementById('wb-new-title-input');
        if (inp) inp.focus();
        break;
      }
      const b = { id: 'wb_' + Date.now(), title: '新世界書', description: '', enabled: true, globalOnly: false, entries: [] };
      appContext.state.worldbooks.push(b);
      appContext.state.activeWbId = b.id;
      appContext.state.wbPage = 2;
      appContext.saveSoon();
      appContext.render(true);
      appContext.showToast('已建立新世界書');
      break;
    }

    case 'wb-new-global-only': {
      const inp = document.getElementById('wb-new-title-input');
      if (inp) appContext.state.wbNewTitle = inp.value;
      appContext.state.wbNewGlobalOnly = !appContext.state.wbNewGlobalOnly;
      appContext.render();
      break;
    }

    case 'wb-new-scope': {
      const inp = document.getElementById('wb-new-title-input');
      if (inp) appContext.state.wbNewTitle = inp.value;
      appContext.state.wbNewScope = d.scope === 'global' ? 'global' : 'run';
      appContext.render();
      break;
    }

    case 'wb-new-cancel': {
      appContext.state.wbNewFormOpen = false;
      appContext.state.wbNewTitle = '';
      appContext.state.wbNewGlobalOnly = false;
      appContext.render();
      break;
    }

    case 'wb-new-confirm': {
      const inp = document.getElementById('wb-new-title-input');
      const rawTitle = inp ? inp.value.trim() : String(appContext.state.wbNewTitle || '').trim();
      const title = rawTitle || '新世界書';
      const isGlobalOnly = !!appContext.state.wbNewGlobalOnly;
      const scope = isGlobalOnly ? 'global' : (appContext.state.wbNewScope === 'global' ? 'global' : 'run');
      const b = {
        id: 'wb_' + Date.now(),
        title: title,
        description: '',
        enabled: scope === 'global',
        globalOnly: isGlobalOnly,
        scopes: ['story'],
        entries: []
      };
      appContext.state.worldbooks.push(b);
      if (!isGlobalOnly && scope === 'run') {
        if (!appContext.state.worldbookOverrides || typeof appContext.state.worldbookOverrides !== 'object') appContext.state.worldbookOverrides = {};
        appContext.state.worldbookOverrides[b.id] = true;
        appContext.upsertAutoSave();
      }
      appContext.state.wbNewFormOpen = false;
      appContext.state.wbNewTitle = '';
      appContext.state.wbNewGlobalOnly = false;
      appContext.state.activeWbId = b.id;
      appContext.state.wbPage = 2;
      appContext.saveSoon();
      appContext.render(true);
      appContext.showToast(isGlobalOnly ? '已建立新世界書（跨存檔固定）' : (scope === 'run' ? '已建立新世界書（僅在本局啟用）' : '已建立新世界書（全域預設啟用）'));
      break;
    }

    case 'wb-open':
      appContext.state.wbNewFormOpen = false;
      appContext.state.activeWbId = d.id;
      appContext.state.wbPage = 2;
      appContext.render(true);
      break;

    case 'style-mode': {
      appContext.state.styleInjectMode = d.mode === 'periodic' ? 'periodic' : 'anchor3';
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'style-new-open':
      appContext.state.styleNewOpen = !appContext.state.styleNewOpen;
      if (appContext.state.styleNewOpen) {
        appContext.state.styleNewDraft = { title: '', content: '', requireScript: '', note: '' };
      }
      appContext.render();
      if (appContext.state.styleNewOpen) {
        const inp = document.getElementById('style-new-title-input');
        if (inp) inp.focus();
      }
      break;

    case 'style-new-cancel':
      appContext.state.styleNewOpen = false;
      appContext.state.styleNewDraft = { title: '', content: '', requireScript: '', note: '' };
      appContext.render();
      break;

    case 'style-new-confirm': {
      const draft = appContext.state.styleNewDraft || {};
      const content = String(draft.content || '').replace(/\r\n?/g, '\n').trim();
      if (!content) {
        appContext.showToast('請先貼上範例文字內容');
        break;
      }
      const title = String(draft.title || '').trim() || ('自訂文風素材 #' + ((appContext.state.styleExcerpts || []).filter(function (x) { return x && !x.isDefault; }).length + 1));
      if (!Array.isArray(appContext.state.styleExcerpts)) appContext.state.styleExcerpts = [];
      const item = {
        id: 'style_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title: title,
        content: content,
        note: String(draft.note || '').trim(),
        enabled: true,
        isDefault: false,
        requireScript: String(draft.requireScript || '')
      };
      appContext.state.styleExcerpts.push(item);
      appContext.touchStyleAnchor(item.id, true);
      appContext.state.styleNewOpen = false;
      appContext.state.styleNewDraft = { title: '', content: '', requireScript: '', note: '' };
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已新增文風素材：' + title);
      break;
    }

    case 'style-open':
      appContext.state.styleNewOpen = false;
      appContext.state.activeStyleId = d.id;
      appContext.state.stylePage = 2;
      appContext.render(true);
      break;

    case 'style-back':
      appContext.state.stylePage = 1;
      appContext.render(true);
      break;

    case 'style-toggle': {
      if (e) e.stopPropagation();
      const item = (appContext.state.styleExcerpts || []).find(function (x) { return x && x.id === d.id; });
      if (!item) break;
      item.enabled = !(item.enabled !== false);
      appContext.touchStyleAnchor(item.id, item.enabled);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'style-delete': {
      const item = (appContext.state.styleExcerpts || []).find(function (x) { return x && x.id === d.id; });
      if (!item || item.isDefault) break;
      const styleId = d.id;
      appContext.openAppConfirm({
        title: '刪除文風素材',
        lead: '確定要刪除「' + (item.title || '未命名文風素材') + '」嗎？',
        iconName: 'trash',
        confirmLabel: '確定刪除',
        danger: true,
        onConfirm: function () {
          appContext.state.styleExcerpts = appContext.state.styleExcerpts.filter(function (x) { return x && x.id !== styleId; });
          appContext.touchStyleAnchor(styleId, false);
          appContext.state.stylePage = 1;
          appContext.state.activeStyleId = '';
          appContext.saveSoon();
          appContext.render(true);
          appContext.showToast('已刪除文風素材');
        }
      });
      break;
    }

    case 'wb-toggle-global-only': {
      const b = appContext.state.worldbooks.find((x) => x.id === d.id);
      if (!b) break;
      b.globalOnly = !b.globalOnly;
      appContext.saveSoon();
      appContext.render();
      appContext.showToast(b.globalOnly ? '已設為跨存檔固定（永遠跟隨全域開關）' : '已取消跨存檔固定（可於各存檔單獨開關）');
      break;
    }

    case 'wb-scope-toggle': {
      const b = appContext.state.worldbooks.find((x) => x.id === d.id) || currentBook();
      if (!b || (d.val !== 'story' && d.val !== 'chat')) break;
      const cur = appContext.normalizeWorldbookScopes(b.scopes, appContext.getDefaultWorldbookScopes(b.id));
      const idx = cur.indexOf(d.val);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(d.val);
      b.scopes = appContext.normalizeWorldbookScopes(cur, []);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'wb-toggle-run': {
      if (e) e.stopPropagation();
      const b = appContext.state.worldbooks.find((x) => x.id === d.id);
      if (!b || b.globalOnly) break;
      const defaultOn = isWorldbookDefaultOnForRun(b);
      const nextOn = !isWorldbookEnabledForRun(b);
      if (!appContext.state.worldbookOverrides || typeof appContext.state.worldbookOverrides !== 'object') appContext.state.worldbookOverrides = {};
      if (nextOn === defaultOn) delete appContext.state.worldbookOverrides[b.id];
      else appContext.state.worldbookOverrides[b.id] = nextOn;
      appContext.upsertAutoSave();
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'wb-toggle': {
      if (e) e.stopPropagation();
      const b = appContext.state.worldbooks.find((x) => x.id === d.id);
      if (b) b.enabled = !b.enabled;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'wb-export': {
      const b = appContext.state.worldbooks.find(function (x) { return x.id === d.id; });
      appContext.exportWorldbookJson(b);
      break;
    }

    case 'wb-delete': {
      if (window.MaydayMemberProfile.isLockedBuiltinWorldbook(d.id)) return;
      if (availableBooks().length <= 1) return;
      appContext.state.worldbooks = appContext.state.worldbooks.filter((x) => x.id !== d.id);
      if (appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') {
        delete appContext.state.worldbookOverrides[d.id];
      }
      appContext.state.activeWbId = availableBooks()[0]?.id || '';
      appContext.state.wbPage = 1;
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已刪除該世界書');
      break;
    }

    case 'wb-reset-default': {
      const b = currentBook();
      if (!b) return;
      const src = appContext.getBuiltinWorldbookSource(b.id);
      if (!src) return;
      const wbId = b.id;
      appContext.openAppConfirm({
        title: '還原預設世界書',
        lead: '確定要將「' + b.title + '」還原成最新預設內容嗎？',
        detail: '你對這本世界書的修改都會被還原（啟用／停用狀態會保留）。',
        iconName: 'rotate',
        confirmLabel: '確定還原',
        danger: true,
        onConfirm: function () {
          const cur = appContext.state.worldbooks.find(function (x) { return x.id === wbId; });
          if (!cur) return;
          const idx = appContext.state.worldbooks.indexOf(cur);
          const fresh = appContext.mergeBuiltinWorldbook(cur, src, false);
          delete fresh.userEdited;
          appContext.state.worldbooks[idx] = fresh;
          appContext.saveNow();
          appContext.render(true);
          appContext.showToast('已將「' + fresh.title + '」還原成最新預設內容');
        }
      });
      break;
    }

    case 'wb-back':
      appContext.state.wbPage = 1;
      appContext.render(true);
      break;

    case 'wb-folder-toggle':
      if (d.id) {
        wbOpenFolders[d.id] = !wbOpenFolders[d.id];
        appContext.render();
      }
      break;

    case 'entry-new': {
      const b = currentBook();
      if (!b) return;
      const e = {
        id: 'entry_' + Date.now(),
        title: '新條目',
        description: '',
        enabled: true,
        strategy: 'keyword',
        position: 'after_char',
        keys: '',
        conditionalKeys: '',
        secondaryKeys: '',
        excludeKeys: '',
        matchDistance: 50,
        scanDepth: 4,
        depth: 4,
        order: 100,
        probability: 100,
        content: ''
      };
      b.entries.push(e);
      appContext.state.activeEntryId = e.id;
      appContext.state.wbPage = 3;
      appContext.saveSoon();
      appContext.render(true);
      break;
    }

    case 'entry-open':
      appContext.state.activeEntryId = d.id;
      appContext.state.wbPage = 3;
      appContext.render(true);
      break;

    case 'entry-toggle': {
      const b = currentBook();
      if (!b) return;
      const e = b.entries.find((x) => x.id === d.id);
      if (e) e.enabled = !e.enabled;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'entry-delete': {
      const b = currentBook();
      if (!b) return;
      const target = (b.entries || []).find((x) => x.id === d.id);
      if (window.MaydayMemberProfile.isLockedBuiltinEntry(b, target)) return;
      b.entries = b.entries.filter((x) => x.id !== d.id);
      appContext.state.activeEntryId = '';
      appContext.state.wbPage = 2;
      appContext.saveSoon();
      appContext.render(true);
      appContext.showToast('已刪除條目');
      break;
    }

    case 'entry-back':
      appContext.state.wbPage = 2;
      appContext.render(true);
      break;

    case 'entry-done':
      appContext.state.wbPage = 2;
      appContext.storage.confirmSave('已儲存條目設定');
      appContext.render(true);
      break;

    case 'wb-auto-redetect':
      if (appContext.state.isRedetectingAutoWb) { appContext.showToast('正在重新判定固定條目，請稍候…'); return; }
      appContext.state.isRedetectingAutoWb = true;
      resolveAutoEntries(appContext.state.initSummary || '').then(function () {
        appContext.saveSoon();
        appContext.render();
        appContext.showToast('已重新判定本局固定條目');
      }).finally(function () {
        appContext.state.isRedetectingAutoWb = false;
      });
      break;

    case 'entry-strategy-pick': {
      const b = currentBook();
      const en = currentEntry();
      if (en && !window.MaydayMemberProfile.isLockedBuiltinEntry(b, en)) {
        en.strategy = (d.val === 'constant' || d.val === 'auto') ? d.val : 'keyword';
        appContext.saveSoon();
        appContext.render();
      }
      break;
    }

    case 'entry-scope-toggle': {
      const b = currentBook();
      const en = currentEntry();
      if (!b || !en || (d.val !== 'story' && d.val !== 'chat')) break;
      const cur = appContext.getEffectiveEntryScopes(en, b);
      const idx = cur.indexOf(d.val);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(d.val);
      en.scopes = appContext.normalizeWorldbookScopes(cur, []);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'entry-scope-reset': {
      const en = currentEntry();
      if (!en) break;
      delete en.scopes;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'entry-pos-pick': {
      const b = currentBook();
      const en = currentEntry();
      if (en && !window.MaydayMemberProfile.isLockedBuiltinEntry(b, en)) {
        en.position = appContext.normalizeWorldbookPosition(d.val);
        appContext.saveSoon();
        appContext.render();
      }
      break;
    }

    case 'entry-step': {
      const b = currentBook();
      const en = currentEntry();
      if (en && !window.MaydayMemberProfile.isLockedBuiltinEntry(b, en)) {
        const field = d.field;
        const delta = Number(d.delta) || 0;
        const min = d.min === undefined || d.min === '' ? NaN : Number(d.min);
        const max = d.max === undefined || d.max === '' ? NaN : Number(d.max);
        let next = (Number(en[field]) || 0) + delta;
        if (!isNaN(min)) next = Math.max(min, next);
        if (!isNaN(max)) next = Math.min(max, next);
        en[field] = next;
        appContext.normalizeWorldbookEntry(en);
        appContext.saveSoon();
        appContext.render();
      }
      break;
    }
    default:
      return false;
  }
  return true;
}

return {
  activeProfile,
  currentBook,
  currentEntry,
  detectInAppBrowser,
  editProfile,
  focusModelSearch,
  importStyleTxtFile,
  isApiBaseUrlInput,
  isIOSDevice,
  isStandaloneApp,
  isWorldbookDefaultOnForRun,
  isWorldbookEnabledForRun,
  mountVoiceSettings,
  paintModelRows,
  renderSettings,
  resolveAutoEntries,
  handleAction
};
};
