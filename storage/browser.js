/* 瀏覽器讀寫、自動存檔與存檔提醒 */
(window.MaydayFeatures ||= {}).storage = function (appContext) {

/* ---------- persistence：IndexedDB（localStorage 只當舊資料來源與備援） ----------
   為什麼換：localStorage 只有約 5MB 且每次存檔都要整包字串化；IndexedDB 配額大得多，
   而且可以直接存物件（不用 JSON.stringify），寫入是交易式的。
   讀不到 IndexedDB 的環境（例如 Safari 直接開本機檔案、無痕模式）會自動退回 localStorage，
   舊資料第一次載入時會自動搬進 IndexedDB，localStorage 那筆保留當保險，不會被刪。 */
const DB_NAME = 'mayday_sim_db';

const DB_VERSION = 1;

const DB_STORE = 'kv';

const DB_RECORD = 'state';

let idbConn = null;

function idbOpen() {
  return new Promise(function (resolve, reject) {
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); }
    catch (e) { reject(e); return; }
    req.onupgradeneeded = function () {
      const d = req.result;
      if (!d.objectStoreNames.contains(DB_STORE)) d.createObjectStore(DB_STORE);
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error || new Error('indexedDB open failed')); };
    req.onblocked = function () { reject(new Error('indexedDB blocked')); };
  });
}

function idbRead(key, connection = idbConn) {
  return new Promise(function (resolve, reject) {
    if (!connection) { resolve(null); return; }
    let tx;
    try { tx = connection.transaction(DB_STORE, 'readonly'); } catch (e) { reject(e); return; }
    const rq = tx.objectStore(DB_STORE).get(key);
    rq.onsuccess = function () { resolve(rq.result === undefined ? null : rq.result); };
    rq.onerror = function () { reject(rq.error); };
  });
}

function idbWrite(key, value) {
  return new Promise(function (resolve, reject) {
    if (!idbConn) { reject(new Error('indexedDB 未開啟')); return; }
    let tx;
    try { tx = idbConn.transaction(DB_STORE, 'readwrite'); } catch (e) { reject(e); return; }
    tx.objectStore(DB_STORE).put(value, key);
    tx.oncomplete = function () { resolve(true); };
    tx.onabort = function () { reject(tx.error || new Error('寫入中斷')); };
  });
}

function idbDelete(key) {
  return new Promise(function (resolve) {
    if (!idbConn) { resolve(false); return; }
    try {
      const tx = idbConn.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(key);
      tx.oncomplete = function () { resolve(true); };
      tx.onabort = function () { resolve(false); };
    } catch (e) { resolve(false); }
  });
}

function readLegacyLocal() {
  try {
    if (!window.localStorage) return null;
    const raw = localStorage.getItem(appContext.STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function clearLegacyLocal() {
  try { if (window.localStorage) localStorage.removeItem(appContext.STORAGE_KEY); } catch (e) { /* ignore */ }
}

// 獨立頁面只讀主線存檔快照，不搬移舊資料，也不寫回主線。
async function readMainStateSnapshot() {
  let connection, rec;
  try {
    connection = await idbOpen();
    rec = await idbRead(DB_RECORD, connection);
  } catch (e) {
    console.warn('讀不到主線瀏覽器資料，改讀備援資料。', e);
  } finally {
    if (connection) connection.close();
  }
  const legacy = readLegacyLocal();
  return !rec || (Number(legacy?._savedAt) || 0) > (Number(rec._savedAt) || 0) ? legacy : rec;
}

// 獨立頁面只取角色卡，不搬移舊資料，也不寫回主線。
async function readMemberCards() {
  const saved = await readMainStateSnapshot();
  return Array.isArray(saved?.characters) ? saved.characters : [];
}

// 獨立頁面只取共用世界書，不搬移舊資料，也不寫回主線。
async function readWorldbooks() {
  const saved = await readMainStateSnapshot();
  return Array.isArray(saved?.worldbooks) ? saved.worldbooks : [];
}

// 獨立頁面只取主線已設定的 API 來源，不寫回主線。
async function readMainApiSettings() {
  const saved = await readMainStateSnapshot();
  return {
    apiProfiles: Array.isArray(saved?.apiProfiles) ? saved.apiProfiles : [],
    activeApiId: typeof saved?.activeApiId === 'string' ? saved.activeApiId : ''
  };
}

// 獨立聊天更新預設主角卡：只覆寫主線 characters 裡的 char_player，不碰其他存檔欄位。
async function writeDefaultPlayerCard(patch) {
  if (!patch || typeof patch !== 'object') return false;
  let connection;
  try {
    connection = await idbOpen();
    const rec = await idbRead(DB_RECORD, connection);
    if (!rec || !Array.isArray(rec.characters)) return false;
    let player = rec.characters.find(function (c) { return c && c.id === 'char_player'; });
    if (!player) {
      player = {
        id: 'char_player',
        name: '你',
        role: '',
        age: '',
        avatar: '',
        avatarMain: '',
        isPlayer: true,
        profile: { background: '' }
      };
      rec.characters.unshift(player);
    }
    if (typeof patch.name === 'string') player.name = patch.name.trim() || '你';
    if (typeof patch.age === 'string') player.age = patch.age;
    if (typeof patch.role === 'string') player.role = patch.role;
    if (typeof patch.avatar === 'string') player.avatar = patch.avatar;
    if (typeof patch.avatarMain === 'string') player.avatarMain = patch.avatarMain;
    if (!player.profile || typeof player.profile !== 'object') player.profile = {};
    if (typeof patch.bio === 'string') player.profile.background = patch.bio;
    player.userEdited = true;
    player._updatedAt = Number(patch._updatedAt) || Date.now();
    rec._savedAt = Date.now();
    await new Promise(function (resolve, reject) {
      const tx = connection.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(rec, DB_RECORD);
      tx.oncomplete = function () { resolve(true); };
      tx.onabort = function () { reject(tx.error || new Error('寫入中斷')); };
    });
    return true;
  } catch (e) {
    console.warn('同步預設主角卡到主線失敗：', e);
    return false;
  } finally {
    if (connection) connection.close();
  }
}

async function loadSaved() {
  try {
    idbConn = await idbOpen();
    const rec = await idbRead(DB_RECORD);
    const legacy = readLegacyLocal();
    const hasRec = !!(rec && typeof rec === 'object');
    const hasLegacy = !!(legacy && typeof legacy === 'object');
    if (hasRec && hasLegacy) {
      if ((Number(legacy._savedAt) || 0) > (Number(rec._savedAt) || 0)) {
        try { await idbWrite(DB_RECORD, legacy); clearLegacyLocal(); } catch (e) { /* 保留備援 */ }
        return legacy;
      }
      clearLegacyLocal();
      return rec;
    }
    if (hasRec) return rec;
    if (hasLegacy) {
      try { await idbWrite(DB_RECORD, legacy); clearLegacyLocal(); } catch (e) { /* 搬不進去就先不搬，之後照樣能存 */ }
      return legacy;
    }
    return null;
  } catch (err) {
    idbConn = null;
    try { console.warn('[storage] IndexedDB 不可用，改用 localStorage：', err && err.message); } catch (e) {}
    return readLegacyLocal();
  }
}

function purgeAllStorage() {
  try { if (window.localStorage) localStorage.removeItem(appContext.STORAGE_KEY); } catch (e) { /* ignore */ }
  try { if (window.localStorage) localStorage.removeItem(appContext.AI_NOTE_STORAGE_KEY); } catch (e) { /* ignore */ }
  try { if (window.localStorage && appContext.BG_JOB_STORAGE_KEY) localStorage.removeItem(appContext.BG_JOB_STORAGE_KEY); } catch (e) { /* ignore */ }
  appContext.clearInitDraft();
  return idbDelete(DB_RECORD);
}

async function writeMinimalMainRecord(record) {
  try {
    await idbWrite(DB_RECORD, record);
    clearLegacyLocal();
    return true;
  } catch (err) {
    try {
      if (window.localStorage) localStorage.setItem(appContext.STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch (e) {
      return false;
    }
  }
}

let saveErrorShown = false;

let saveErrorTimer = null;

function captureActiveRunSaveOverride() {
  const sc = appContext.getActiveScriptObj();
  const scNpcs = sc ? appContext.clone(appContext.ensureScriptCast(sc).npcs || []) : null;
  return {
    simulatorTitle: appContext.state.simulatorTitle,
    activeScriptId: appContext.state.activeScriptId,
    activeProtagonistIds: appContext.clone(appContext.state.activeProtagonistIds || []),
    showPov: appContext.state.showPov,
    meta: appContext.clone(appContext.state.meta || { time: '', location: '' }),
    nowState: appContext.clone(appContext.state.nowState || {}),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    storyEngine: appContext.state.storyEngine,
    initSummary: appContext.state.initSummary,
    runInitAnswers: appContext.state.runInitAnswers ? appContext.clone(appContext.state.runInitAnswers) : null,
    charNow: appContext.clone(appContext.state.charNow || {}),
    storySummary: appContext.clone(appContext.state.storySummary),
    wbAuto: appContext.clone(appContext.state.wbAuto || {}),
    worldbookOverrides: appContext.clone((appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {}),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    turns: (appContext.state.turns || []).map((t) => {
      const copy = Object.assign({}, t);
      delete copy.isEditing; delete copy.editBuffer;
      return appContext.clone(copy);
    }),
    choices: appContext.clone(appContext.state.choices || []),
    scriptId: sc ? sc.id : '',
    scriptNpcs: scNpcs
  };
}

function saveSoon() {
  if (appContext.isPurging) return;
  if (appContext.state.sidebarOpen) appContext.state.sidebarDirty = true;
  clearTimeout(appContext.saveTimer);
  appContext.saveTimer = setTimeout(saveNow, 220);
}

function isQuotaError(err) {
  if (!err) return false;
  return err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 || err.code === 1014;
}

function notifySaveFailure(err) {
  const quota = isQuotaError(err);
  if (saveErrorShown) return;
  saveErrorShown = true;
  clearTimeout(saveErrorTimer);
  saveErrorTimer = setTimeout(function () { saveErrorShown = false; }, 6000);
  appContext.showToast(quota
    ? '存檔失敗：瀏覽器空間已滿，請先縮小／移除部分頭像再試'
    : '存檔失敗：這個瀏覽器無法寫入本機儲存空間');
}

function collectSaveData() {
  const ov = appContext.activeRunSaveOverride;
  let scriptsToSave = appContext.state.scripts;
  if (ov && ov.scriptId && Array.isArray(ov.scriptNpcs) && Array.isArray(appContext.state.scripts)) {
    scriptsToSave = appContext.state.scripts.map((s) => {
      if (!s || s.id !== ov.scriptId) return s;
      const scCopy = appContext.clone(s);
      if (scCopy.cast && typeof scCopy.cast === 'object') {
        scCopy.cast.npcs = appContext.clone(ov.scriptNpcs);
      }
      return scCopy;
    });
  }
  return {
      _savedAt: Date.now(),
      simulatorTitle: ov ? ov.simulatorTitle : appContext.state.simulatorTitle,
      titleManual: !!appContext.state.titleManual,
      scripts: scriptsToSave,
      activeScriptId: ov ? ov.activeScriptId : appContext.state.activeScriptId,
      activeProtagonistIds: ov ? ov.activeProtagonistIds : appContext.state.activeProtagonistIds,
      showPov: ov ? ov.showPov : appContext.state.showPov,
      lightTheme: !!appContext.state.lightTheme,
      bgHelperEnabled: !!appContext.state.bgHelperEnabled,
      bgHelperUrl: String(appContext.state.bgHelperUrl || '').trim(),
      bgNotifyEnabled: !!appContext.state.bgNotifyEnabled,
      apiProfiles: appContext.state.apiProfiles,
      activeApiId: appContext.state.activeApiId,
      activeWbId: appContext.state.activeWbId,
      worldbooks: appContext.state.worldbooks,
      styleExcerpts: appContext.state.styleExcerpts,
      styleInjectMode: appContext.state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: ov ? ov.styleEnabledAt : ((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
      characters: appContext.state.characters,
      meta: ov ? ov.meta : appContext.state.meta,
      nowState: ov ? ov.nowState : appContext.state.nowState,
      nowValues: ov ? ov.nowValues : appContext.state.nowValues,
      storyEngine: ov ? ov.storyEngine : appContext.state.storyEngine,
      initSummary: ov ? ov.initSummary : appContext.state.initSummary,
      runInitAnswers: ov ? ov.runInitAnswers : (appContext.state.runInitAnswers || null),
      charNow: ov ? ov.charNow : appContext.state.charNow,
      storySummary: ov ? ov.storySummary : appContext.state.storySummary,
      wbAuto: ov ? ov.wbAuto : (appContext.state.wbAuto || {}),
      worldbookOverrides: ov ? ov.worldbookOverrides : ((appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {}),
      presetSeed: appContext.state.presetSeed || 0,
      turns: ov ? ov.turns : appContext.state.turns.map((t) => {
        const copy = Object.assign({}, t);
        delete copy.isEditing; delete copy.editBuffer;
        return copy;
      }),
      saves: appContext.state.saves,
      choices: ov ? ov.choices : appContext.state.choices
    };
}

function writeToLocalFallback(data) {
  try {
    if (!window.localStorage) return false;
    localStorage.setItem(appContext.STORAGE_KEY, JSON.stringify(data));
    saveErrorShown = false;
    return true;
  } catch (err) {
    notifySaveFailure(err);
    return false;
  }
}

/* 存檔：丟進 IndexedDB 的寫入佇列，同一時間只跑一筆，避免互相覆蓋 */
function saveNow() {
  if (appContext.isPurging) return true;
  if (appContext.saveTimer) {
    clearTimeout(appContext.saveTimer);
    appContext.saveTimer = null;
  }
  let data;
  try { data = collectSaveData(); } catch (e) { return false; }
  if (!idbConn) return writeToLocalFallback(data);
  appContext.savePending = data;
  appContext.saveChain = appContext.saveChain.then(function () {
    if (appContext.isPurging) return null;
    const payload = appContext.savePending;
    appContext.savePending = null;
    if (!payload) return null;
    return idbWrite(DB_RECORD, payload).then(function () {
      saveErrorShown = false;
      clearLegacyLocal();
      return null;
    }, function (err) {
      notifySaveFailure(err);
      // 倉庫真的寫不進去時，至少留一份在舊抽屜裡，別讓進度整個消失
      writeToLocalFallback(payload);
      return null;
    });
  }).catch(function () { return null; });
  return true;
}

/* 等待 IndexedDB 真正寫入完成並回傳成功與否（供匯入等關鍵操作驗證用） */
function saveNowAsync() {
  if (appContext.isPurging) return Promise.resolve(true);
  if (appContext.saveTimer) {
    clearTimeout(appContext.saveTimer);
    appContext.saveTimer = null;
  }
  let data;
  try { data = collectSaveData(); } catch (e) { return Promise.resolve(false); }
  if (!idbConn) return Promise.resolve(writeToLocalFallback(data));
  appContext.savePending = null;
  const p = appContext.saveChain.then(function () {
    if (appContext.isPurging) return false;
    return idbWrite(DB_RECORD, data).then(function () {
      saveErrorShown = false;
      clearLegacyLocal();
      return true;
    }, function (err) {
      notifySaveFailure(err);
      return false;
    });
  }).catch(function () { return false; });
  appContext.saveChain = p.then(function () { return null; });
  return p;
}

/* 分頁要被關掉／切走前，把還在 debounce 的存檔立刻送出去 */
function flushSaveNow() {
  if (!appContext.saveTimer) return;
  clearTimeout(appContext.saveTimer);
  appContext.saveTimer = null;
  saveNow();
}

return {
  captureActiveRunSaveOverride,
  flushSaveNow,
  loadSaved,
  readMainApiSettings,
  readMemberCards,
  readWorldbooks,
  writeDefaultPlayerCard,
  purgeAllStorage,
  writeMinimalMainRecord,
  saveNow,
  saveNowAsync,
  saveSoon
};
};
