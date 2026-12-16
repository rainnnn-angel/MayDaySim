/* 全資料、單局與劇本匯入匯出、存檔格 */
(window.MaydayFeatures ||= {}).backups = function (appContext) {

/* ---------- 全部資料匯出／匯入（匯出時由玩家決定是否含 API 連線設定與金鑰） ---------- */
function exportAllData(includeApi) {
  try {
    const withApi = !!includeApi;
    const payload = {
      format: 'mayday_sim_backup_v1',
      schemaVersion: 1,
      appVersion: appContext.APP_VERSION || 'unknown',
      exportedAt: new Date().toISOString(),
      simulatorTitle: appContext.state.simulatorTitle,
      scripts: appContext.state.scripts,
      activeScriptId: appContext.state.activeScriptId,
      activeProtagonistIds: appContext.state.activeProtagonistIds,
      showPov: appContext.state.showPov,
      lightTheme: !!appContext.state.lightTheme,
      activeWbId: appContext.state.activeWbId,
      worldbooks: appContext.state.worldbooks,
      styleExcerpts: appContext.state.styleExcerpts,
      styleInjectMode: appContext.state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: (appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {},
      characters: appContext.state.characters,
      meta: appContext.state.meta,
      nowState: appContext.state.nowState,
      nowValues: appContext.state.nowValues,
      wbAuto: appContext.state.wbAuto,
      worldbookOverrides: (appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {},
      storyEngine: appContext.state.storyEngine,
      initSummary: appContext.state.initSummary,
      runInitAnswers: appContext.state.runInitAnswers || null,
      charNow: appContext.state.charNow,
      storySummary: appContext.state.storySummary,
      saves: appContext.state.saves,
      turns: (appContext.state.turns || []).map(function (t) {
        const copy = Object.assign({}, t);
        delete copy.isEditing;
        delete copy.editBuffer;
        return copy;
      }),
      choices: appContext.state.choices
    };
    if (withApi) {
      payload.apiProfiles = appContext.clone(appContext.state.apiProfiles || []);
      payload.activeApiId = appContext.state.activeApiId || '';
    }

    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mayday-sim-backup-' + stamp + (withApi ? '-with-api' : '') + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    appContext.showToast(withApi ? '已匯出全部資料（含 API 連線設定與金鑰，請妥善保管）' : '已匯出全部資料（不含 API 設定與金鑰）');
  } catch (err) {
    appContext.showToast('匯出失敗：' + (err.message || err));
  }
}

function copyTurnAiNotes(notes) {
  return Array.isArray(notes)
    ? notes.filter((note) => typeof note === 'string').map((note) => note.trim()).filter(Boolean)
    : [];
}

function normalizeImportedTurn(t) {
  const c = Object.assign({}, t || {});
  c.id = c.id || Date.now() + Math.floor(Math.random() * 1000);
  c.round = Number(c.round) || 1;
  c.time = typeof c.time === 'string' ? c.time : '';
  c.location = typeof c.location === 'string' ? c.location : '';
  c.timeNote = typeof c.timeNote === 'string' ? c.timeNote : '';
  c.blocks = Array.isArray(c.blocks) ? c.blocks : [];
  c.pov = Array.isArray(c.pov) ? c.pov : [];
  c.povTitle = typeof c.povTitle === 'string' ? c.povTitle : '';
  c.povs = Array.isArray(c.povs) ? c.povs.map(function (p) {
    if (!p) return null;
    if (typeof p === 'string') return { charId: '', title: '', paragraphs: [p] };
    return {
      charId: typeof p.charId === 'string' ? p.charId : '',
      title: typeof p.title === 'string' ? p.title : '',
      paragraphs: Array.isArray(p.paragraphs) ? p.paragraphs.filter(function (x) { return typeof x === 'string' && x.trim(); }) : []
    };
  }).filter(function (p) { return p && p.paragraphs.length; }) : [];
  c.activePovIdx = Number(c.activePovIdx) || 0;
  c.playerChoice = (c.playerChoice && typeof c.playerChoice === 'object') ? c.playerChoice : null;
  if (Array.isArray(c.aiNotes)) c.aiNotes = copyTurnAiNotes(c.aiNotes);
  c.reasoning = typeof c.reasoning === 'string' ? c.reasoning : '';
  c.model = typeof c.model === 'string' ? c.model : '';
  c.isEditing = false;
  c.editBuffer = null;
  if (c.reasoningCollapsed == null) c.reasoningCollapsed = true;
  return c;
}

function importAllData(file) {
  if (!file) return;
  if (appContext.guardNotGenerating('匯入備份')) return;
  if (file.size > 25 * 1024 * 1024) {
    appContext.showToast('備份檔超過 25MB，請先確認檔案內容');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { appContext.showToast('讀取備份檔案失敗'); };
  reader.onload = function (ev) {
    let data;
    try {
      // Windows 記事本存 UTF-8 可能帶 BOM，JSON.parse 會失敗
      const raw = String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, '');
      data = JSON.parse(raw);
    } catch (err) {
      appContext.showToast('匯入失敗：JSON 格式錯誤');
      return;
    }
    if (!data || typeof data !== 'object') {
      appContext.showToast('檔案格式不正確，請選擇本模擬器匯出的 JSON 備份檔');
      return;
    }
    if (data.format && data.format !== 'mayday_sim_backup_v1') {
      appContext.showToast('備份格式不相容：' + data.format);
      return;
    }
    if (!Array.isArray(data.scripts) || !data.scripts.length || !Array.isArray(data.characters) || !data.characters.length) {
      appContext.showToast('備份缺少劇本或角色資料，無法匯入');
      return;
    }
    appContext.openAppConfirm({
      title: '匯入全部資料',
      lead: '匯入將會覆蓋目前所有劇本、世界書、角色與遊玩進度，確定要繼續嗎？',
      iconName: 'upload',
      confirmLabel: '確定匯入並覆蓋',
      danger: true,
      onConfirm: async function () {
    const before = {
      simulatorTitle: appContext.state.simulatorTitle,
      scripts: appContext.state.scripts,
      activeScriptId: appContext.state.activeScriptId,
      activeProtagonistIds: appContext.state.activeProtagonistIds,
      showPov: appContext.state.showPov,
      apiProfiles: appContext.state.apiProfiles,
      activeApiId: appContext.state.activeApiId,
      activeWbId: appContext.state.activeWbId,
      worldbooks: appContext.state.worldbooks,
      styleExcerpts: appContext.state.styleExcerpts,
      styleInjectMode: appContext.state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: (appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {},
      characters: appContext.state.characters,
      meta: appContext.state.meta,
      nowState: appContext.state.nowState,
      nowValues: appContext.state.nowValues,
      wbAuto: appContext.state.wbAuto,
      worldbookOverrides: (appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {},
      storyEngine: appContext.state.storyEngine,
      initSummary: appContext.state.initSummary,
      runInitAnswers: appContext.state.runInitAnswers || null,
      charNow: appContext.state.charNow,
      storySummary: appContext.state.storySummary,
      saves: appContext.state.saves,
      turns: appContext.state.turns,
      choices: appContext.state.choices,
      init: appContext.state.init,
      view: appContext.state.view,
      settingsPage: appContext.state.settingsPage,
      searchOpen: appContext.state.searchOpen,
      sidebarOpen: appContext.state.sidebarOpen,
      nowModalOpen: appContext.state.nowModalOpen,
      charStatusModalOpen: appContext.state.charStatusModalOpen,
      isGenerating: appContext.state.isGenerating
    };

    try {
      // 若備份檔內含金鑰則還原；否則僅在本機同 id 且網址完全一致時才沿用本機金鑰，避免把金鑰配到陌生網址
      const normApiUrl = function (raw) {
        const formatted = appContext.formatApiBaseUrl(raw);
        if (formatted) return formatted.toLowerCase();
        return String(raw == null ? '' : raw).trim().replace(/\/+$/, '').toLowerCase();
      };
      const localKeyMap = {};
      (appContext.state.apiProfiles || []).forEach(function (p) {
        if (p && p.id && p.apiKey) {
          localKeyMap[p.id] = { apiKey: p.apiKey, baseUrl: normApiUrl(p.baseUrl) };
        }
      });
      let skippedKeyMismatch = 0;
      const incomingProfiles = Array.isArray(data.apiProfiles) && data.apiProfiles.length
        ? data.apiProfiles
        : (appContext.state.apiProfiles || []);
      appContext.state.apiProfiles = incomingProfiles.map(function (p, i) {
        const copy = Object.assign({}, p || {});
        copy.id = copy.id || ('api_imported_' + i);
        copy.name = copy.name || ('匯入來源 #' + (i + 1));
        if (typeof copy.apiKey === 'string' && copy.apiKey.trim()) {
          copy.apiKey = copy.apiKey.trim();
        } else if (localKeyMap[copy.id]) {
          const incomingUrl = normApiUrl(copy.baseUrl);
          if (incomingUrl && localKeyMap[copy.id].baseUrl && incomingUrl === localKeyMap[copy.id].baseUrl) {
            copy.apiKey = localKeyMap[copy.id].apiKey;
          } else {
            copy.apiKey = '';
            skippedKeyMismatch++;
          }
        } else {
          copy.apiKey = '';
        }
        return copy;
      });
      if (typeof data.activeApiId === 'string' && appContext.state.apiProfiles.some(function (p) { return p && p.id === data.activeApiId; })) {
        appContext.state.activeApiId = data.activeApiId;
      }

      if (!data.scripts.every(function (s) { return s && typeof s === 'object' && s.id && s.title; })) {
        throw new Error('劇本資料格式錯誤');
      }
      appContext.state.scripts = data.scripts.map(function (s) { return Object.assign({}, s); });
      appContext.state.scripts.forEach(appContext.ensureScriptSchema);

      if (Array.isArray(data.styleExcerpts)) {
        appContext.state.styleExcerpts = data.styleExcerpts.map(function (x, i) {
          const copy = Object.assign({}, x || {});
          copy.id = copy.id || ('style_imported_' + i);
          copy.title = copy.title || ('匯入文風素材 #' + (i + 1));
          copy.content = typeof copy.content === 'string' ? copy.content : '';
          copy.note = typeof copy.note === 'string' ? copy.note : '';
          copy.enabled = copy.enabled !== false;
          copy.isDefault = !!copy.isDefault;
          copy.requireProtag = typeof copy.requireProtag === 'string' ? copy.requireProtag : '';
          copy.requireScript = typeof copy.requireScript === 'string' ? copy.requireScript : '';
          return copy;
        });
      }
      appContext.state.styleInjectMode = data.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';
      appContext.state.styleEnabledAt = (data.styleEnabledAt && typeof data.styleEnabledAt === 'object') ? appContext.clone(data.styleEnabledAt) : {};

      appContext.state.worldbooks = (Array.isArray(data.worldbooks) ? data.worldbooks : []).map(function (b, i) {
        const copy = Object.assign({}, b || {});
        copy.id = copy.id || ('wb_imported_' + i);
        copy.title = copy.title || ('匯入世界書 #' + (i + 1));
        copy.description = copy.description || '';
        copy.enabled = copy.enabled !== false;
        copy.globalOnly = typeof copy.globalOnly === 'boolean'
          ? copy.globalOnly
          : (appContext.DEFAULT_GLOBAL_ONLY_WB_IDS.indexOf(copy.id) >= 0);
        copy.entries = (Array.isArray(copy.entries) ? copy.entries : []).map(function (e, j) {
          const entry = Object.assign({}, e || {});
          entry.id = entry.id || ('entry_imported_' + i + '_' + j);
          entry.title = entry.title || ('匯入條目 #' + (j + 1));
          entry.description = entry.description || '';
          entry.content = entry.content || '';
          entry.enabled = entry.enabled !== false;
          entry.strategy = entry.strategy || 'keyword';
          entry.position = entry.position || 'after_char';
          entry.keys = entry.keys || '';
          entry.secondaryKeys = entry.secondaryKeys || '';
          entry.scanDepth = Number(entry.scanDepth) || 4;
          entry.depth = Number(entry.depth);
          if (!Number.isFinite(entry.depth) || entry.depth < 0) entry.depth = 4;
          const ord = Number(entry.order);
          entry.order = (entry.order !== '' && entry.order != null && Number.isFinite(ord)) ? ord : 100;
          entry.probability = Number(entry.probability);
          if (!Number.isFinite(entry.probability)) entry.probability = 100;
          appContext.normalizeWorldbookEntry(entry);
          return entry;
        });
        window.MaydayMemberProfile.migrateAshinLoreIds(copy);
        return copy;
      });

      if (!data.characters.every(function (c) { return c && typeof c === 'object'; })) {
        throw new Error('角色資料格式錯誤');
      }
      appContext.state.characters = data.characters.map(function (c, i) {
        const copy = Object.assign({}, c);
        copy.id = copy.id || ('char_imported_' + i);
        copy.name = copy.name || '未命名角色';
        copy.avatar = typeof copy.avatar === 'string' ? copy.avatar : '';
        copy.isPlayer = !!copy.isPlayer;
        appContext.ensureCharProfile(copy);
        return copy;
      });
      if (!appContext.state.characters.some(function (c) { return c.isPlayer; })) {
        appContext.state.characters.unshift({ id: 'char_player', name: '你', role: '玩家本人', avatar: '', isPlayer: true });
        appContext.ensureCharProfile(appContext.state.characters[0]);
      }

      const scriptIds = appContext.state.scripts.map(function (s) { return s.id; });
      appContext.state.activeScriptId = (typeof data.activeScriptId === 'string' && scriptIds.indexOf(data.activeScriptId) >= 0)
        ? data.activeScriptId
        : appContext.state.scripts[0].id;
      appContext.state.activeProtagonistIds = Array.isArray(data.activeProtagonistIds)
        ? data.activeProtagonistIds.filter(function (id) { return !!appContext.getMember(id); })
        : [];

      appContext.migrateCharactersToScriptCast();

      appContext.state.meta = Object.assign(appContext.clone(appContext.DEFAULTS.meta), (data.meta && typeof data.meta === 'object') ? data.meta : {});
      appContext.state.nowState = Object.assign(appContext.clone(appContext.DEFAULTS.nowState), (data.nowState && typeof data.nowState === 'object') ? data.nowState : {});
      appContext.state.nowValues = (data.nowValues && typeof data.nowValues === 'object') ? data.nowValues : {};
      // 舊備份沒有 wbAuto 時降級成空物件（開場判定會自己再挑一次）
      appContext.state.wbAuto = (data.wbAuto && typeof data.wbAuto === 'object') ? data.wbAuto : {};
      appContext.state.worldbookOverrides = appContext.normalizeWorldbookOverrides(data.worldbookOverrides, data.enabledWorldbookIds);
      appContext.state.storyEngine = typeof data.storyEngine === 'string' ? data.storyEngine : '';
      appContext.state.initSummary = typeof data.initSummary === 'string' ? data.initSummary : '';
      appContext.state.runInitAnswers = (data.runInitAnswers && typeof data.runInitAnswers === 'object') ? appContext.clone(data.runInitAnswers) : null;
      appContext.state.charNow = (data.charNow && typeof data.charNow === 'object') ? data.charNow : {};
      appContext.state.storySummary = (data.storySummary && Array.isArray(data.storySummary.sections))
        ? data.storySummary
        : appContext.clone(appContext.DEFAULTS.storySummary);
      appContext.state.turns = Array.isArray(data.turns)
        ? data.turns.filter(function (t) { return t && typeof t === 'object'; }).map(normalizeImportedTurn)
        : [];
      appContext.state.choices = Array.isArray(data.choices)
        ? data.choices.filter(function (c) { return c && typeof c === 'object' && typeof c.text === 'string'; })
        : [];
      appContext.state.saves = Array.isArray(data.saves)
        ? data.saves.filter(function (s) { return s && typeof s === 'object' && s.id && s.snapshot && typeof s.snapshot === 'object'; })
        : [];
      appContext.state.showPov = (typeof data.showPov === 'boolean') ? data.showPov : true;
      if (typeof data.lightTheme === 'boolean') appContext.state.lightTheme = data.lightTheme;

      appContext.state.simulatorTitle = typeof data.simulatorTitle === 'string' && data.simulatorTitle.trim()
        ? data.simulatorTitle
        : appContext.buildSessionTitle(appContext.state.scripts[0].title, appContext.state.activeProtagonistIds);
      appContext.state.titleManual = !!data.titleManual;

      appContext.state.activeApiId = (typeof data.activeApiId === 'string' && appContext.state.apiProfiles.some(function (p) { return p.id === data.activeApiId; }))
        ? data.activeApiId
        : (before.activeApiId && appContext.state.apiProfiles.some(function (p) { return p.id === before.activeApiId; })
            ? before.activeApiId
            : (appContext.state.apiProfiles[0] ? appContext.state.apiProfiles[0].id : ''));
      appContext.state.activeWbId = (typeof data.activeWbId === 'string' && appContext.state.worldbooks.some(function (b) { return b.id === data.activeWbId; }))
        ? data.activeWbId
        : (appContext.state.worldbooks[0] ? appContext.state.worldbooks[0].id : '');

      // 重設初始化草稿與 UI 狀態，避免新舊局混在一起
      appContext.state.init = appContext.defaultInitDraft(appContext.state.activeScriptId, appContext.state.activeProtagonistIds);
      appContext.state.settingsPage = 'menu';
      appContext.state.searchOpen = false;
      appContext.state.sidebarOpen = false;
      appContext.state.nowModalOpen = false;
      appContext.state.charStatusModalOpen = false;
      appContext.state.isGenerating = false;
      appContext.state.view = appContext.state.turns.length ? 'game' : 'home';

      const ok = await appContext.saveNowAsync();
      if (!ok) throw new Error('SAVE_FAILED');
      appContext.clearInitDraft();
      appContext.render(true);
      appContext.showToast(skippedKeyMismatch > 0
        ? '已匯入全部資料（部分 API 網址與本機不同，為安全起見已清空金鑰，請確認後重填）'
        : '已成功匯入全部資料（如為新裝置，請記得補填 API Key）');
    } catch (err) {
      Object.assign(appContext.state, before);
      appContext.render(true);
      appContext.showToast(err && err.message === 'SAVE_FAILED'
        ? '匯入失敗：瀏覽器儲存空間不足，已還原原資料'
        : '匯入失敗：' + (err.message || '資料格式錯誤'));
    }
      }
    });
  };
  reader.readAsText(file, 'UTF-8');
}

/* ---------- 無限存檔、男主篩選與單局匯出／匯入 ---------- */
function formatSaveTime(ts) {
  const d = new Date(ts || Date.now());
  const pad = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' +
    pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

function getSaveProtagIds(rec) {
  if (!rec) return [];
  if (Array.isArray(rec.protagonistIds)) return rec.protagonistIds;
  if (rec.snapshot && Array.isArray(rec.snapshot.activeProtagonistIds)) return rec.snapshot.activeProtagonistIds;
  return [];
}

function matchesSaveFilter(rec, filter) {
  if (!filter || filter === 'all') return true;
  const ids = getSaveProtagIds(rec);
  if (filter === 'other') return ids.length === 0 || ids.length > 1;
  return ids.length === 1 && ids[0] === filter;
}

function captureRunSnapshot() {
  const sc = appContext.getActiveScriptObj();
  const cast = sc ? appContext.ensureScriptCast(sc) : null;
  const player = cast ? cast.player : null;
  return {
    scriptId: appContext.state.activeScriptId,
    simulatorTitle: appContext.state.simulatorTitle,
    titleManual: !!appContext.state.titleManual,
    activeProtagonistIds: appContext.clone(appContext.state.activeProtagonistIds || []),
    showPov: !!appContext.state.showPov,
    meta: appContext.clone(appContext.state.meta || { time: '', location: '' }),
    nowState: appContext.clone(appContext.state.nowState || {}),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    storyEngine: appContext.state.storyEngine || '',
    initSummary: appContext.state.initSummary || '',
    runInitAnswers: appContext.state.runInitAnswers ? appContext.clone(appContext.state.runInitAnswers) : null,
    charNow: appContext.clone(appContext.state.charNow || {}),
    storySummary: appContext.clone(appContext.state.storySummary || appContext.DEFAULTS.storySummary),
    wbAuto: appContext.clone(appContext.state.wbAuto || {}),
    worldbookOverrides: appContext.clone((appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {}),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    scriptCast: cast ? appContext.clone(cast) : null,
    turns: (appContext.state.turns || []).map((t) => {
      const c = Object.assign({}, t);
      delete c.isEditing; delete c.editBuffer;
      return c;
    }),
    choices: appContext.clone(appContext.state.choices || []),
    playerName: player ? player.name : '你',
    customChars: cast ? appContext.clone(cast.npcs || []) : []
  };
}

function applyRunSnapshot(snap, targetScriptId) {
  if (!snap) return;
  appContext.state.activeScriptId = targetScriptId || snap.scriptId || appContext.state.activeScriptId;
  appContext.state.simulatorTitle = snap.simulatorTitle || appContext.state.simulatorTitle;
  appContext.state.titleManual = !!snap.titleManual;
  appContext.state.activeProtagonistIds = appContext.clone(snap.activeProtagonistIds || []);
  appContext.state.showPov = typeof snap.showPov === 'boolean' ? snap.showPov : true;
  appContext.state.meta = appContext.clone(snap.meta || appContext.DEFAULTS.meta);
  appContext.state.nowState = appContext.clone(snap.nowState || appContext.DEFAULTS.nowState);
  appContext.state.nowValues = appContext.clone(snap.nowValues || {});
  appContext.state.storyEngine = snap.storyEngine || '';
  appContext.state.initSummary = snap.initSummary || '';
  appContext.state.runInitAnswers = (snap.runInitAnswers && typeof snap.runInitAnswers === 'object') ? appContext.clone(snap.runInitAnswers) : null;
  appContext.state.charNow = appContext.clone(snap.charNow || {});
  appContext.state.storySummary = appContext.clone(snap.storySummary || appContext.DEFAULTS.storySummary);
  appContext.state.wbAuto = appContext.clone(snap.wbAuto || {});
  appContext.state.worldbookOverrides = appContext.normalizeWorldbookOverrides(snap.worldbookOverrides, snap.enabledWorldbookIds);
  appContext.state.styleEnabledAt = (snap.styleEnabledAt && typeof snap.styleEnabledAt === 'object') ? appContext.clone(snap.styleEnabledAt) : {};
  appContext.state.turns = (snap.turns || []).map(normalizeImportedTurn);
  appContext.state.choices = appContext.clone(snap.choices || []);
  appContext.state.selectedChoiceKeys = [];

  const targetSc = (appContext.state.scripts || []).find(function (s) { return s && s.id === appContext.state.activeScriptId; }) || null;
  if (targetSc) {
    if (snap.scriptCast) {
      targetSc.cast = appContext.clone(snap.scriptCast);
      appContext.ensureScriptCast(targetSc);
      appContext.syncProtagIdsFromCast(targetSc);
    } else {
      const cast = appContext.ensureScriptCast(targetSc);
      if (snap.playerName) cast.player.name = snap.playerName;
      (snap.customChars || []).forEach((cc) => {
        if (!cast.npcs.some((x) => x.id === cc.id)) {
          cast.npcs.push(Object.assign({ avatar: '', isPlayer: false }, cc));
        }
      });
      if (!appContext.state.activeProtagonistIds.length) {
        appContext.syncProtagIdsFromCast(targetSc);
      }
    }
  }

  appContext.state.sidebarOpen = false;
  appContext.state.unreadTurnRound = 0;
  appContext.state.view = 'game';
  appContext.gameVisibleCount = appContext.GAME_TURN_INITIAL;
  appContext.gameScrollMemory = -1;
  appContext.pendingGameScrollRestore = true;
  appContext.saveSoon();
  appContext.render(true);
}

function syncScriptSaveBadge(scriptId) {
  const s = appContext.state.scripts.find((x) => x.id === scriptId);
  if (!s) return;
  const list = (appContext.state.saves || []).filter((x) => x.scriptId === scriptId);
  if (!list.length) { s.status = 'new'; s.savedNote = ''; return; }
  const latest = list.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
  s.status = 'saved';
  s.savedNote = '已存檔・第 ' + latest.round + ' 回・' + (latest.location || '未定地點');
}

/* 把「目前這一局」整理成一筆存檔紀錄該有的欄位
   自動存檔／手動存檔／覆蓋存檔三條路徑共用這一份（稽核 DUP-07） */
function saveRecordFromSnapshot(snap, extra) {
  return Object.assign({
    title: (snap && snap.simulatorTitle) || '',
    protagonistIds: appContext.clone(snap.activeProtagonistIds || []),
    playerName: snap.playerName || '你',
    round: appContext.currentRound(),
    location: (appContext.state.meta && appContext.state.meta.location) || '',
    gameTime: (appContext.state.meta && appContext.state.meta.time) || '',
    updatedAt: Date.now(),
    snapshot: snap
  }, extra || {});
}

function upsertAutoSave() {
  if (!appContext.state.activeScriptId || !appContext.state.turns.length) return;
  const snap = captureRunSnapshot();
  let rec = appContext.state.saves.find((s) => s.scriptId === appContext.state.activeScriptId && s.isAuto);
  if (!rec) {
    rec = { id: 'auto_' + appContext.state.activeScriptId, scriptId: appContext.state.activeScriptId, isAuto: true };
    appContext.state.saves.unshift(rec);
  }
  Object.assign(rec, saveRecordFromSnapshot(snap));
  syncScriptSaveBadge(appContext.state.activeScriptId);
}

function createNewSave() {
  if (appContext.guardNotGenerating('儲存進度')) return;
  if (!appContext.state.activeScriptId) return;
  const snap = captureRunSnapshot();
  appContext.state.saves.unshift(saveRecordFromSnapshot(snap, {
    id: 'save_' + Date.now(),
    scriptId: appContext.state.activeScriptId,
    isAuto: false
  }));
  syncScriptSaveBadge(appContext.state.activeScriptId);
  appContext.saveNow();
  appContext.render();
  appContext.showToast('已建立新存檔');
}

function overwriteSaveById(id) {
  if (appContext.guardNotGenerating('覆蓋存檔')) return;
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec) return;
  appContext.openAppConfirm({
    title: '覆蓋存檔',
    lead: '確定要用目前進度（第 ' + appContext.currentRound() + ' 回）覆蓋這個存檔嗎？',
    iconName: 'save',
    confirmLabel: '確定覆蓋',
    danger: true,
    onConfirm: function () {
      if (appContext.guardNotGenerating('覆蓋存檔')) return;
      const target = (appContext.state.saves || []).find((s) => s.id === id);
      if (!target) return;
      const snap = captureRunSnapshot();
      Object.assign(target, saveRecordFromSnapshot(snap));
      syncScriptSaveBadge(target.scriptId);
      appContext.saveNow();
      appContext.render();
      appContext.showToast('已覆蓋保存');
    }
  });
}

function loadSaveById(id) {
  if (appContext.guardNotGenerating('讀取其他存檔')) return;
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec || !rec.snapshot) return;
  if (!(rec.isAuto && rec.scriptId === appContext.state.activeScriptId)) {
    upsertAutoSave();
  }
  applyRunSnapshot(rec.snapshot, rec.scriptId);
  appContext.showToast('已讀取存檔（第 ' + rec.round + ' 回）');
}

function deleteSaveById(id) {
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec || rec.isAuto) return;
  appContext.openAppConfirm({
    title: '刪除存檔',
    lead: '確定要刪除這個存檔嗎？',
    detail: '刪除後將無法復原。',
    iconName: 'trash',
    confirmLabel: '確定刪除',
    danger: true,
    onConfirm: function () {
      const target = (appContext.state.saves || []).find((s) => s.id === id);
      if (!target || target.isAuto) return;
      appContext.state.saves = appContext.state.saves.filter((s) => s.id !== id);
      syncScriptSaveBadge(target.scriptId);
      appContext.saveNow();
      appContext.render();
      appContext.showToast('已刪除存檔');
    }
  });
}

function exportSaveById(id) {
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec || !rec.snapshot) return;
  const script = appContext.ensureScriptSchema(appContext.clone(appContext.getScript(rec.scriptId)));
  const payload = {
    format: 'mayday_sim_run_v1',
    exportedAt: new Date().toISOString(),
    script: script,
    snapshot: rec.snapshot
  };
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mayday-run-' + (script.title || 'save') + '-' + stamp + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  appContext.showToast('已匯出單局存檔（含劇本設定）');
}

function exportScriptJson(scriptId) {
  const sc = (appContext.state.scripts || []).find(function (s) { return s && s.id === scriptId; });
  if (!sc) { appContext.showToast('找不到這個劇本'); return; }
  const payload = {
    format: 'mayday_sim_script_v1',
    exportedAt: new Date().toISOString(),
    script: appContext.ensureScriptSchema(appContext.clone(sc))
  };
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
  const safe = String(sc.title || 'script').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mayday-script-' + safe + '-' + stamp + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  appContext.showToast('已匯出劇本「' + sc.title + '」');
}

function importScriptJsonFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = () => appContext.showToast('讀取劇本檔失敗');
  reader.onload = (ev) => {
    let data;
    try {
      data = JSON.parse(String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, ''));
    } catch (e) { appContext.showToast('匯入失敗：JSON 格式錯誤'); return; }
    if (data && data.format === 'mayday_sim_run_v1') {
      appContext.showToast('這是一份「單局存檔」檔，請到「存檔」頁點「匯入存檔」');
      return;
    }
    const rawScript = (data && data.format === 'mayday_sim_script_v1' && data.script && typeof data.script === 'object')
      ? data.script
      : ((data && typeof data === 'object' && !Array.isArray(data) && typeof data.title === 'string' && data.title.trim()) ? data : null);
    if (!rawScript) {
      appContext.showToast('這不是有效的劇本 JSON 檔');
      return;
    }
    try {
      const next = appContext.ensureScriptSchema(appContext.clone(rawScript));
      next.tag = '自訂劇本';
      next.status = 'new';
      next.savedNote = '';
      const dupId = !next.id || appContext.state.scripts.some((s) => s && s.id === next.id) || !!appContext.getBuiltinScriptSource(next.id);
      if (dupId) next.id = 'sim_' + Date.now();
      const dupTitle = appContext.state.scripts.some((s) => s && s.title === next.title);
      if (dupTitle) next.title = next.title + '（匯入）';
      appContext.state.scripts.push(next);
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已匯入劇本「' + next.title + '」');
    } catch (err) {
      appContext.showToast('匯入劇本失敗：格式不正確');
    }
  };
  reader.readAsText(file, 'UTF-8');
}

function scriptsDiffer(a, b) {
  const norm = (s) => JSON.stringify({
    systemPrompt: (s.systemPrompt || '').trim(),
    p3Fields: s.p3Fields || [],
    p4Fields: s.p4Fields || [],
    nowFields: s.nowFields || []
  });
  return norm(appContext.ensureScriptSchema(appContext.clone(a))) !== norm(appContext.ensureScriptSchema(appContext.clone(b)));
}

function finalizeRunImport(scriptId, snap, targetSaveId) {
  if (appContext.guardNotGenerating('匯入存檔')) return;
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    appContext.showToast('匯入失敗：存檔內容格式損壞');
    return;
  }
  try {
    const cleanSnap = appContext.clone(snap);
    cleanSnap.turns = Array.isArray(cleanSnap.turns)
      ? cleanSnap.turns.filter(function (t) { return t && typeof t === 'object'; }).map(normalizeImportedTurn)
      : [];
    cleanSnap.choices = Array.isArray(cleanSnap.choices)
      ? cleanSnap.choices.filter(function (c) { return c && typeof c === 'object' && typeof c.text === 'string'; })
      : [];
    const lastTurn = cleanSnap.turns.length ? cleanSnap.turns[cleanSnap.turns.length - 1] : null;
    const round = (lastTurn && Number(lastTurn.round)) ? Number(lastTurn.round) : (cleanSnap.turns.length || 1);
    const fields = {
      scriptId: scriptId,
      protagonistIds: appContext.clone(cleanSnap.activeProtagonistIds || []),
      playerName: cleanSnap.playerName || '你',
      round: round,
      location: (cleanSnap.meta && cleanSnap.meta.location) || '',
      gameTime: (cleanSnap.meta && cleanSnap.meta.time) || '',
      updatedAt: Date.now(),
      snapshot: cleanSnap
    };
    const existing = targetSaveId ? (appContext.state.saves || []).find((s) => s.id === targetSaveId && !s.isAuto) : null;
    if (existing) {
      Object.assign(existing, fields);
    } else {
      appContext.state.saves.unshift(Object.assign({ id: 'save_' + Date.now(), isAuto: false }, fields));
    }
    syncScriptSaveBadge(scriptId);
    applyRunSnapshot(cleanSnap, scriptId);
    upsertAutoSave();
    appContext.saveNow();
    appContext.showToast('已匯入並讀取單局存檔');
  } catch (err) {
    appContext.showToast('匯入失敗：' + ((err && err.message) || '存檔內容格式損壞'));
  }
}

function importRunFile(file, targetSaveId) {
  if (!file) return;
  if (appContext.guardNotGenerating('匯入存檔')) return;
  const reader = new FileReader();
  reader.onerror = () => appContext.showToast('讀取存檔失敗');
  reader.onload = (ev) => {
    let data;
    try {
      data = JSON.parse(String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, ''));
    } catch (e) { appContext.showToast('匯入失敗：JSON 格式錯誤'); return; }
    if (!data || data.format !== 'mayday_sim_run_v1' || !data.snapshot || typeof data.snapshot !== 'object' || Array.isArray(data.snapshot) || !data.script || typeof data.script !== 'object' || Array.isArray(data.script)) {
      appContext.showToast('這不是有效的單局存檔檔（若要匯入全部備份，請至設定中心）');
      return;
    }
    const incomingScript = appContext.ensureScriptSchema(appContext.clone(data.script));
    const match = appContext.state.scripts.find((s) => s.id === incomingScript.id)
      || appContext.state.scripts.find((s) => s.title === incomingScript.title);

    if (!match) {
      appContext.state.scripts.push(incomingScript);
      finalizeRunImport(incomingScript.id, data.snapshot, targetSaveId);
      return;
    }
    if (!scriptsDiffer(match, incomingScript)) {
      finalizeRunImport(match.id, data.snapshot, targetSaveId);
      return;
    }
    appContext.state.saveImportConflict = {
      existingId: match.id, existingTitle: match.title,
      incomingScript: incomingScript, snapshot: data.snapshot, targetSaveId: targetSaveId || ''
    };
    appContext.renderModalHost();
  };
  reader.readAsText(file, 'UTF-8');
}

function resolveSaveImportConflict(mode) {
  const c = appContext.state.saveImportConflict;
  if (!c) return;
  appContext.state.saveImportConflict = null;
  if (mode === 'keep') {
    finalizeRunImport(c.existingId, c.snapshot, c.targetSaveId);
  } else if (mode === 'update') {
    const idx = appContext.state.scripts.findIndex((s) => s.id === c.existingId);
    if (idx >= 0) { c.incomingScript.id = c.existingId; appContext.state.scripts[idx] = c.incomingScript; }
    finalizeRunImport(c.existingId, c.snapshot, c.targetSaveId);
  } else if (mode === 'copy') {
    const copy = appContext.clone(c.incomingScript);
    copy.id = 'sim_' + Date.now();
    copy.title = copy.title + '（匯入副本）';
    appContext.state.scripts.push(copy);
    finalizeRunImport(copy.id, c.snapshot, '');
  }
  appContext.renderModalHost();
}

/* 一張存檔卡片：劇本頁的存檔彈窗與側邊欄存檔頁共用這一份（稽核 DUP-03）
   opts: { slotLabel, variant: 'modal' | 'sidebar' }
   - modal  ：讀取／匯出／（手動存檔才有）刪除
   - sidebar：自動存檔＝讀取／匯出；手動存檔＝覆蓋保存／讀取／匯出／匯入／刪除 */
function saveSlotCard(rec, opts) {
  const o = opts || {};
  const isModal = o.variant === 'modal';
  const loadAct = isModal ? 'script-saves-load' : 'save-load';
  const exportAct = isModal ? 'script-saves-export' : 'save-export';
  const delAct = isModal ? 'script-saves-del' : 'save-del';
  const slotLabel = o.slotLabel || (rec.isAuto ? '自動存檔' : '存檔');
  const locLine = [rec.location, rec.gameTime].filter(Boolean).join(' · ') || '未記錄地點與時間';
  const protagLabel = appContext.formatProtagonistNames(getSaveProtagIds(rec));
  const delBtn = rec.isAuto
    ? ''
    : '<button class="save-slot-del" data-act="' + delAct + '" data-id="' + appContext.esc(rec.id) + '" aria-label="刪除這個存檔">' + appContext.icon('trash') + '</button>';

  let actionsHTML;
  if (!isModal && !rec.isAuto) {
    actionsHTML = '<div class="save-slot-btns">' +
        '<div class="save-slot-row2">' +
          '<button class="btn" data-act="save-overwrite" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('save') + '<span>覆蓋保存</span></button>' +
          '<button class="btn btn-primary" data-act="' + loadAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('rotate') + '<span>讀取</span></button>' +
        '</div>' +
        '<div class="save-slot-row2">' +
          '<button class="btn" data-act="' + exportAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('download') + '<span>匯出</span></button>' +
          '<label class="btn">' + appContext.icon('upload') + '<span>匯入</span>' +
            '<input type="file" accept=".json,application/json" data-run-import="' + appContext.esc(rec.id) + '" style="display:none">' +
          '</label>' +
          delBtn +
        '</div>' +
      '</div>';
  } else {
    actionsHTML = '<div class="save-slot-row2">' +
        '<button class="btn btn-primary" data-act="' + loadAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('rotate') + '<span>讀取</span></button>' +
        '<button class="btn" data-act="' + exportAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('download') + '<span>匯出</span></button>' +
        delBtn +
      '</div>';
  }

  const saveTitle = String(rec.title || (rec.snapshot && rec.snapshot.simulatorTitle) || '').trim();
  return '<div class="save-slot-card">' +
    '<div class="save-slot-head">' +
      '<span class="row" style="gap:6px">' +
        '<span class="save-slot-num">' + appContext.esc(slotLabel) + '</span>' +
        '<span class="mini-tag subtle">' + appContext.esc(protagLabel) + '</span>' +
      '</span>' +
      '<span class="save-slot-time">' + appContext.icon('clock') + '<span>' + appContext.esc(formatSaveTime(rec.updatedAt)) + '</span></span>' +
    '</div>' +
    '<div class="save-slot-info">' +
      (saveTitle ? '<div class="save-slot-title">' + appContext.esc(saveTitle) + '</div>' : '') +
      '<div class="' + (saveTitle ? 'save-slot-meta' : 'save-slot-title') + '">' + appContext.esc(rec.playerName || '你') + ' <span class="round-txt">· 第 ' + appContext.esc(rec.round) + ' 回合</span></div>' +
      '<div class="save-slot-loc">' + appContext.icon('pin') + '<span>' + appContext.esc(locLine) + '</span></div>' +
    '</div>' +
    actionsHTML +
  '</div>';
}

function saveSlotOrder(rec) {
  const m = rec && typeof rec.id === 'string' && rec.id.match(/^save_(\d+)/);
  return m ? Number(m[1]) : (rec && rec.updatedAt) || 0;
}

function renderScriptSavesModal() {
  const sid = appContext.state.saveBrowserScriptId;
  if (!sid) return '';
  const script = appContext.state.scripts.find(function (x) { return x.id === sid; });
  const allForScript = (appContext.state.saves || []).filter(function (s) { return s && s.scriptId === sid; });
  const autoRec = allForScript.find(function (s) { return s.isAuto; });
  const manualList = allForScript
    .filter(function (s) { return !s.isAuto; })
    .sort(function (a, b) { return saveSlotOrder(a) - saveSlotOrder(b); });
  const list = (autoRec ? [autoRec] : []).concat(manualList);

  const rows = (autoRec ? [saveSlotCard(autoRec, { variant: 'modal', slotLabel: '自動存檔' })] : [])
    .concat(manualList.map(function (rec, idx) {
      return saveSlotCard(rec, {
        variant: 'modal',
        slotLabel: '存檔位 ' + (idx + 1)
      });
    }))
    .join('');

  return '<div class="modal-backdrop center" data-act="script-saves-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="劇本存檔">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + appContext.icon('save') + '<span>存檔・' + appContext.esc(script ? script.title : '劇本') + '</span></div>' +
        '<button class="icon-btn" data-act="script-saves-close" aria-label="關閉">' + appContext.icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' +
        (list.length
          ? '<div class="hint">共 ' + list.length + ' 筆。讀取會直接切換到那個進度；自動存檔每次生成都會更新。</div>' +
            '<div class="stack">' + rows + '</div>'
          : '<div class="empty">這個劇本還沒有存檔。開一局、玩到第一回之後就會自動產生。</div>') +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderAllSavesView() {
  const allSaves = (appContext.state.saves || []).filter(function (s) { return s && s.snapshot; });
  const grouped = [];
  const knownIds = {};

  (appContext.state.scripts || []).forEach(function (sc) {
    if (!sc || !sc.id) return;
    knownIds[sc.id] = true;
    const list = allSaves.filter(function (s) { return s.scriptId === sc.id; });
    const autoRec = list.find(function (s) { return s.isAuto; });
    const manualList = list.filter(function (s) { return !s.isAuto; }).sort(function (a, b) { return saveSlotOrder(a) - saveSlotOrder(b); });
    grouped.push({
      id: sc.id,
      title: sc.title || '未命名劇本',
      list: (autoRec ? [autoRec] : []).concat(manualList)
    });
  });

  const orphanList = allSaves.filter(function (s) { return !knownIds[s.scriptId]; })
    .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  if (orphanList.length) {
    grouped.push({ id: '__orphan__', title: '其他／已移除劇本', list: orphanList });
  }

  let curFilter = appContext.state.allSavesScriptFilter || 'all';
  if (curFilter !== 'all' && !grouped.some(function (g) { return g.id === curFilter; })) {
    curFilter = 'all';
  }
  const visibleGroups = curFilter === 'all'
    ? grouped
    : grouped.filter(function (g) { return g.id === curFilter; });
  const filterOptions = [{ id: 'all', label: '全部劇本（' + allSaves.length + '）' }].concat(
    grouped.map(function (g) { return { id: g.id, label: g.title + '（' + g.list.length + '）' }; })
  );
  const currentFilterOpt = filterOptions.find(function (o) { return o.id === curFilter; }) || filterOptions[0];

  function renderCompactSaveRow(rec, slotLabel) {
    const protagLabel = appContext.formatProtagonistNames(getSaveProtagIds(rec));
    const saveTitle = String(rec.title || (rec.snapshot && rec.snapshot.simulatorTitle) || '').trim();
    const whoLine = [rec.playerName || '你', '第 ' + (rec.round || 1) + ' 回'].filter(Boolean).join(' · ');
    const timeText = formatSaveTime(rec.updatedAt);
    const locText = String(rec.location || '').replace(/\s*·\s*/g, '·').trim();
    return '<div class="save-compact-row">' +
      '<div class="save-compact-main">' +
        '<div class="save-compact-top">' +
          '<span class="save-compact-slot">' + appContext.esc(slotLabel) + '</span>' +
          '<span class="mini-tag subtle">' + appContext.esc(protagLabel) + '</span>' +
          (saveTitle ? '<span class="save-compact-title">' + appContext.esc(saveTitle) + '</span>' : '') +
        '</div>' +
        '<div class="save-compact-sub">' + appContext.esc(whoLine) + '</div>' +
        '<div class="save-compact-meta">' +
          '<span class="save-compact-time">' + appContext.esc(timeText) + '</span>' +
          (locText ? ' · ' + appContext.esc(locText) : '') +
        '</div>' +
      '</div>' +
      '<div class="save-compact-actions">' +
        '<button class="mini-btn on" data-act="script-saves-load" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('rotate') + '<span>讀取</span></button>' +
        '<button class="mini-btn" data-act="script-saves-export" data-id="' + appContext.esc(rec.id) + '" aria-label="匯出此存檔">' + appContext.icon('download') + '</button>' +
        (!rec.isAuto
          ? '<button class="mini-btn save-compact-del" data-act="script-saves-del" data-id="' + appContext.esc(rec.id) + '" aria-label="刪除此存檔">' + appContext.icon('trash') + '</button>'
          : '') +
      '</div>' +
    '</div>';
  }

  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      appContext.backButton('劇本列表', 'view-scripts') +
      appContext.renderBookletTitle('所有存檔', 'Archives', false) +
      appContext.renderBookletStoryButton() +
    '</div>' +

    '<div class="row between" style="gap:10px;align-items:flex-end;flex-wrap:wrap">' +
      '<div>' +
        '<div class="card-title">管理與篩選存檔</div>' +
        '<div class="hint">匯入單局存檔（.json）時，若本機尚未有該劇本會一併加入。</div>' +
      '</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' +
        (grouped.length > 0
          ? '<details class="save-filter-wrap">' +
              '<summary class="save-filter-btn" aria-label="篩選劇本">' +
                '<span class="save-filter-label">' + appContext.esc(currentFilterOpt.label) + '</span>' +
                '<span class="save-filter-chevron">' + appContext.icon('chevronDown') + '</span>' +
              '</summary>' +
              '<div class="save-filter-menu" role="listbox" aria-label="篩選劇本">' +
                filterOptions.map(function (o) {
                  const active = curFilter === o.id;
                  return '<button class="save-filter-option' + (active ? ' on' : '') + '" data-act="all-saves-filter-pick" data-value="' + appContext.esc(o.id) + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '">' +
                    '<span class="save-filter-option-main"><span>' + appContext.esc(o.label) + '</span></span>' +
                    '<span class="save-filter-check">' + (active ? appContext.icon('check') : '') + '</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</details>'
          : '') +
        '<label class="btn" style="cursor:pointer">' + appContext.icon('upload') + '<span>匯入存檔</span>' +
          '<input type="file" accept=".json,application/json" data-run-import="" style="display:none">' +
        '</label>' +
      '</div>' +
    '</div>' +

    (visibleGroups.length === 0
      ? '<div class="empty">目前沒有任何劇本。</div>'
      : visibleGroups.map(function (g) {
          let manualIdx = 0;
          return '<div class="save-group-block">' +
            '<div class="row between">' +
              '<span class="card-title">' + appContext.esc(g.title) + '</span>' +
              '<span class="tiny muted">' + (g.list.length ? g.list.length + ' 筆存檔' : '尚無存檔') + '</span>' +
            '</div>' +
            '<div class="save-compact-list">' +
              (g.list.length === 0
                ? '<div class="save-compact-empty">尚無存檔</div>'
                : g.list.map(function (rec) {
                    const slotLabel = rec.isAuto ? '自動存檔' : ('存檔位 ' + (++manualIdx));
                    return renderCompactSaveRow(rec, slotLabel);
                  }).join('')) +
            '</div>' +
          '</div>';
        }).join('')) +
  '</div></main>';
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, el, e, d) {
  switch (act) {
    case 'view-saves':
      appContext.ensureAutoSaveExists();
      appContext.state.view = 'saves';
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.state.exitModalOpen = false;
      appContext.render(true);
      break;

    case 'data-export':
      appContext.openConfirmModal('exportData');
      break;

    case 'data-export-no-api':
      appContext.state.confirmKind = '';
      appContext.renderModalHost();
      exportAllData(false);
      break;

    case 'data-export-with-api':
      appContext.state.confirmKind = '';
      appContext.renderModalHost();
      exportAllData(true);
      break;

    case 'data-clear-all': {
      appContext.openAppConfirm({
        title: '清空所有資料',
        lead: '確定要刪除瀏覽器中儲存的所有資料嗎？',
        detail: '這會清空所有劇本、存檔、角色頭像、世界書與 API Key，且無法復原。',
        iconName: 'trash',
        confirmLabel: '確定全部刪除',
        danger: true,
        onConfirm: async function () {
          appContext.isPurging = true;
          clearTimeout(appContext.saveTimer);
          appContext.saveTimer = null;
          appContext.savePending = null;
          try { await appContext.saveChain; } catch (e) { /* ignore */ }
          try { await appContext.purgeAllStorage(); } catch (e) { /* ignore */ }
          location.reload();
        }
      });
      break;
    }

    case 'script-saves-open':
      appContext.state.saveBrowserScriptId = d.id || '';
      appContext.renderModalHost();
      break;

    case 'script-saves-close':
      appContext.state.saveBrowserScriptId = '';
      appContext.renderModalHost();
      break;

    case 'script-saves-close-backdrop':
      if (e && e.target !== el) return;
      appContext.state.saveBrowserScriptId = '';
      appContext.renderModalHost();
      break;

    case 'script-saves-load':
      if (appContext.guardNotGenerating('讀取其他存檔')) break;
      appContext.state.saveBrowserScriptId = '';
      loadSaveById(d.id);
      break;

    case 'script-saves-export':
      exportSaveById(d.id);
      break;

    case 'script-saves-del':
      deleteSaveById(d.id);
      break;

    case 'script-load-saved': {
      const list = (appContext.state.saves || [])
        .filter((s) => s.scriptId === d.id)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!list.length) { appContext.showToast('這個劇本目前沒有存檔'); return; }
      loadSaveById(list[0].id);
      break;
    }

    case 'script-export':
      exportScriptJson(d.id);
      break;

    case 'save-create':
      createNewSave();
      break;

    case 'save-overwrite':
      overwriteSaveById(d.id);
      break;

    case 'save-load':
      loadSaveById(d.id);
      break;

    case 'save-del':
      deleteSaveById(d.id);
      break;

    case 'save-export':
      exportSaveById(d.id);
      break;

    case 'save-filter-pick':
      appContext.state.saveFilter = d.value || 'all';
      appContext.render();
      break;

    case 'all-saves-filter-pick':
      appContext.state.allSavesScriptFilter = d.value || 'all';
      appContext.render();
      break;

    case 'save-conflict-resolve':
      resolveSaveImportConflict(d.mode);
      break;

    case 'save-conflict-close':
      if (e && el.classList.contains('modal-backdrop') && e.target !== el) return;
      appContext.state.saveImportConflict = null;
      appContext.renderModalHost();
      break;
    default:
      return false;
  }
  return true;
}

return {
  copyTurnAiNotes,
  importAllData,
  importRunFile,
  importScriptJsonFile,
  matchesSaveFilter,
  renderAllSavesView,
  renderScriptSavesModal,
  saveSlotCard,
  saveSlotOrder,
  upsertAutoSave,
  handleAction
};
};
