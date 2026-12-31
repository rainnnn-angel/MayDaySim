/* 瀏覽器讀寫、自動存檔與存檔提醒 */
(window.MaydayFeatures ||= {}).storage = function (appContext) {

/* ---------- persistence：IndexedDB（localStorage 只當舊資料來源與備援） ----------
   為什麼換：localStorage 只有約 5MB 且每次存檔都要整包字串化；IndexedDB 配額大得多，
   而且可以直接存物件（不用 JSON.stringify），寫入是交易式的。
   讀取出錯時先停下來。確認讀取正常、只有寫入失敗時，才改用備援空間。 */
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
    const timer = setTimeout(() => {
      req.onsuccess = () => req.result.close();
      reject(new Error('讀取逾時'));
    }, 5000);
    req.onupgradeneeded = function () {
      const d = req.result;
      if (!d.objectStoreNames.contains(DB_STORE)) d.createObjectStore(DB_STORE);
    };
    req.onsuccess = function () { clearTimeout(timer); resolve(req.result); };
    req.onerror = function () { clearTimeout(timer); reject(req.error || new Error('indexedDB open failed')); };
    req.onblocked = function () {
      clearTimeout(timer);
      req.onsuccess = () => req.result.close();
      reject(new Error('indexedDB blocked'));
    };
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

// 主線、聊天室主角卡、還原與清除共用同一把關。讀取與寫入在同一筆操作中完成。
const RECENT = 'recovery_recent';
const DAILY = 'recovery_daily';
const HISTORY = 'recovery_times';
let expected = null;
let paused = '';
let backupWarning = false;
let fallbackShown = false;

function transaction(connection, keys, change) {
  return new Promise((resolve, reject) => {
    const tx = connection.transaction(DB_STORE, change ? 'readwrite' : 'readonly');
    const store = tx.objectStore(DB_STORE);
    const values = {};
    let pending = keys.length, result, failure;
    const timer = setTimeout(() => {
      try { tx.abort(); } catch (e) { /* 已完成 */ }
    }, 15000);
    tx.oncomplete = () => { clearTimeout(timer); resolve(change ? result : values); };
    tx.onabort = () => { clearTimeout(timer); reject(failure || tx.error || new Error('儲存中斷')); };
    keys.forEach(key => {
      const request = store.get(key);
      request.onerror = () => { failure = request.error; };
      request.onsuccess = () => {
        values[key] = request.result;
        if (--pending || !change) return;
        try { result = change(values, store); }
        catch (err) { failure = err; tx.abort(); }
      };
    });
  });
}

function localRaw() {
  return window.localStorage.getItem(appContext.STORAGE_KEY);
}

function parseLocal(raw) {
  if (raw === null) return null;
  try { return JSON.parse(raw) || false; } catch (e) { return false; }
}

function hasStoryShape(record) {
  return record && Array.isArray(record.scripts) && Array.isArray(record.saves) &&
    Array.isArray(record.turns) && record.scripts.every(s => s && typeof s === 'object') &&
    record.saves.every(s => s && typeof s === 'object') &&
    record.turns.every(t => t && typeof t === 'object') &&
    ['apiProfiles', 'worldbooks', 'characters'].every(k => record[k] === undefined || Array.isArray(record[k]));
}

function usable(record) {
  // 玩家只清除主線後，原本就只留下 API 設定。
  return hasStoryShape(record) || (record && Array.isArray(record.apiProfiles) &&
    Object.keys(record).every(k => ['apiProfiles', 'activeApiId', '_savedAt'].includes(k)));
}

function stamp(record) {
  return Number(record?._savedAt) || 0;
}

function revision(record) {
  if (record === undefined) return 'empty';
  return usable(record) ? 'saved:' + stamp(record) : 'invalid:' + JSON.stringify(record);
}

function latest(record, raw) {
  const local = parseLocal(raw);
  if (!usable(record) && usable(local)) return local;
  if (!usable(local)) return record;
  return local && (!record || stamp(local) > stamp(record)) ? local : record;
}

function verify(record) {
  if (!expected || expected.db !== revision(record) || expected.raw !== localRaw()) {
    throw new Error('STALE_TAB');
  }
  return latest(record, expected.raw);
}

function accept(record, raw = null) {
  const player = latest(record, raw)?.characters;
  expected = { db: revision(record), raw,
    playerAt: Array.isArray(player) ? player.find(c => c?.id === 'char_player')?._updatedAt : undefined };
}

function finishPrimary(record) {
  // 只有主資料確實寫入且備援沒有被別頁改過，才移除舊備援。
  if (expected.raw !== null) {
    try {
      if (localRaw() === expected.raw) localStorage.removeItem(appContext.STORAGE_KEY);
    } catch (e) { accept(record, expected.raw); return; }
  }
  accept(record);
}

function readLegacyLocal() {
  try {
    if (!window.localStorage) return null;
    const raw = localStorage.getItem(appContext.STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

// 獨立頁面只讀主線存檔快照，不搬移舊資料，也不寫回主線。
let inflightSnapshot = null;
async function readMainStateSnapshot() {
  if (window.MaydayMainHost && typeof window.MaydayMainHost.getSharedSnapshot === 'function') {
    const shared = window.MaydayMainHost.getSharedSnapshot();
    if (shared) return shared;
  }
  if (inflightSnapshot) return inflightSnapshot;
  inflightSnapshot = (async function () {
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
  })();
  try { return await inflightSnapshot; }
  finally { inflightSnapshot = null; }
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
    return await transaction(connection, [DB_RECORD], (rows, store) => {
      const rec = rows[DB_RECORD];
      if (!hasStoryShape(rec) || !Array.isArray(rec.characters) || localRaw() !== null) return false;
      let player = rec.characters.find(function (c) { return c && c.id === 'char_player'; });
      if (player && Number(player._updatedAt) > Number(patch._updatedAt || 0)) return false;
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
      // 單獨同步主角卡不變更主線版本。主線下次寫入時保留更新的卡片。
      store.put(rec, DB_RECORD);
      return true;
    });
  } catch (e) {
    console.warn('同步預設主角卡到主線失敗：', e);
    return false;
  } finally {
    if (connection) connection.close();
  }
}

async function loadSaved() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      if (typeof indexedDB !== 'undefined') idbConn = await idbOpen();
      const rows = idbConn ? await transaction(idbConn, [DB_RECORD, HISTORY]) : {};
      const record = rows[DB_RECORD];
      const raw = localRaw();
      const legacy = parseLocal(raw);
      const current = latest(record, raw);
      accept(record, raw);
      const orphan = !current && idbConn && !rows[HISTORY] &&
        Object.values(await transaction(idbConn, [RECENT, DAILY])).some(Boolean);
      if (orphan || (record !== undefined && !usable(record)) || (raw !== null && !usable(legacy)) ||
          (!current && rows[HISTORY])) {
        paused = 'damaged';
        return null;
      }
      if (idbConn && raw !== null) {
        // 保留備援到真正搬移成功，搬移也要檢查有沒有其他分頁先更新。
        try {
          await transaction(idbConn, [DB_RECORD], (rows, store) => {
            verify(rows[DB_RECORD]);
            store.put(current, DB_RECORD);
          });
          finishPrimary(current);
        } catch (err) {
          if (err.message === 'STALE_TAB') throw err;
        }
      }
      return current || null;
    } catch (err) {
      if (idbConn) idbConn.close();
      idbConn = null;
      expected = null;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
  paused = 'read';
  return null;
}

function cleanCopy(record) {
  // 來源只留連線欄位。背景幫手的同意與網址一律沿用目前裝置設定。
  const { bgHelperUrl, bgHelperEnabled, bgNotifyEnabled, ...copy } = record;
  copy.apiProfiles = (record.apiProfiles || []).filter(Boolean).map(p => ({
    id: p.id, name: p.name, provider: p.provider, custom: true, baseUrl: p.baseUrl,
    model: p.model, temperature: p.temperature
  }));
  return copy;
}

function hasProgress(record) {
  return hasStoryShape(record) && (record.turns.length || record.saves.length);
}

function progressMark(record) {
  const last = record?.turns?.[record.turns.length - 1];
  return JSON.stringify([record?.turns?.length, last?.id, last?.round,
    (record?.saves || []).map(s => [s.id, s.updatedAt, s.round])]);
}

function dayOf(ts) {
  return new Date(ts).toDateString();
}

async function updateCopies(before, current, history = {}) {
  if (!hasProgress(current)) return;
  if (progressMark(before) === progressMark(current)) {
    if (!history.progressAt && stamp(before)) {
      await transaction(idbConn, [DB_RECORD], (rows, store) => {
        if (stamp(rows[DB_RECORD]) === stamp(current)) store.put({ progressAt: stamp(before) }, HISTORY);
      });
    }
    return;
  }
  const now = stamp(current);
  const previous = hasProgress(before);
  const daily = previous && dayOf(history.progressAt || stamp(before) || now) !== dayOf(now);
  const recent = !history.recentAt || now - history.recentAt >= 15 * 60 * 1000;
  // 主線已先儲存。空間不足時，這筆操作失敗也不會連帶取消主線。
  await transaction(idbConn, [DB_RECORD], (rows, store) => {
    if (stamp(rows[DB_RECORD]) !== now || localRaw() !== null) return;
    if (daily) store.put(cleanCopy(before), DAILY);
    if (recent) store.put(cleanCopy(rows[DB_RECORD]), RECENT);
    store.put({ progressAt: now, recentAt: recent ? now : history.recentAt }, HISTORY);
    return true;
  });
}

async function readCopies() {
  const connection = idbConn || await idbOpen();
  let rows;
  try { rows = await transaction(connection, [RECENT, DAILY]); }
  finally { if (connection !== idbConn) connection.close(); }
  const keys = [RECENT, DAILY];
  if (paused === 'damaged') {
    // 若只有其中一份受損，讓玩家自行確認並救出另一份可讀資料。
    const { state } = await transaction(idbConn, [DB_RECORD]);
    const surviving = verify(state);
    if (hasStoryShape(surviving)) {
      rows.surviving = surviving;
      keys.push('surviving');
    }
  }
  return keys.map(key => {
    const data = rows[key];
    return { key, savedAt: stamp(data), damaged: data !== undefined && !hasStoryShape(data),
      data: hasStoryShape(data) ? cleanCopy(data) : null };
  });
}

async function restoreCopy(key, savedAt) {
  if (!(key === 'surviving' && paused === 'damaged') && ![RECENT, DAILY].includes(key)) return false;
  if (!idbConn || !expected || (paused && paused !== 'damaged')) return false;
  const emergency = paused === 'damaged';
  if (!emergency) {
    flushSaveNow();
    await appContext.saveChain;
    if (paused) return false;
  }
  paused = 'restoring';
  try {
    const restored = await transaction(idbConn, [DB_RECORD, key, HISTORY], (rows, store) => {
      const current = verify(rows[DB_RECORD]);
      const source = key === 'surviving' ? current : rows[key];
      if (!hasStoryShape(source) || stamp(source) !== savedAt) throw new Error('STALE_TAB');
      const data = cleanCopy(source);
      const valid = usable(current);
      for (const p of data.apiProfiles) {
        const match = valid && current.apiProfiles?.find(a => a && a.id === p.id &&
          p.baseUrl && a.baseUrl === p.baseUrl);
        p.apiKey = match?.apiKey || '';
      }
      for (const field of ['bgHelperUrl', 'bgHelperEnabled', 'bgNotifyEnabled']) {
        if (valid && field in current) data[field] = current[field];
      }
      data._savedAt = Math.max(Date.now(), stamp(current) + 1);
      const protect = hasStoryShape(current) && key !== 'surviving';
      if (protect) store.put(cleanCopy(current), RECENT);
      store.put(data, DB_RECORD);
      store.put({ progressAt: data._savedAt, recentAt: data._savedAt }, HISTORY);
      return data;
    });
    finishPrimary(restored);
    location.reload();
    return true;
  } catch (err) {
    paused = emergency ? 'damaged' : '';
    if (err.message === 'STALE_TAB') {
      if (emergency) appContext.openRecovery('read');
      else pauseFor('stale');
    }
    return false;
  }
}

// 清除對應的備份與主資料一起完成，避免舊分頁或還原功能把已刪的資料帶回來。
async function purgeAllStorage(clearStory, clearApi) {
  if (paused) return false;
  try {
    const change = (rows, store) => {
      const current = verify(rows[DB_RECORD]);
      if (clearStory && store) {
        [RECENT, DAILY, HISTORY].forEach(key => store.delete(key));
      } else if (clearApi && store) {
        for (const key of [RECENT, DAILY]) {
          const data = rows[key];
          if (data) store.put({ ...data, apiProfiles: [], activeApiId: '' }, key);
        }
      }
      let next = null;
      if (!clearApi) next = { apiProfiles: appContext.state.apiProfiles, activeApiId: appContext.state.activeApiId };
      else if (!clearStory) next = { ...collectSaveData(), apiProfiles: [], activeApiId: '' };
      if (next) next._savedAt = Math.max(Date.now(), stamp(current) + 1);
      if (store) {
        if (next) store.put(next, DB_RECORD);
        else store.delete(DB_RECORD);
      }
      return next;
    };
    const next = idbConn ? await transaction(idbConn, [DB_RECORD, RECENT, DAILY], change) : change({});
    if (idbConn || !next) localStorage.removeItem(appContext.STORAGE_KEY);
    else localStorage.setItem(appContext.STORAGE_KEY, JSON.stringify(next));
    if (clearStory) {
      localStorage.removeItem(appContext.AI_NOTE_STORAGE_KEY);
      if (appContext.BG_JOB_STORAGE_KEY) localStorage.removeItem(appContext.BG_JOB_STORAGE_KEY);
      appContext.clearInitDraft();
    }
    return true;
  } catch (err) {
    if (err.message === 'STALE_TAB') pauseFor('stale');
    return false;
  }
}

function captureActiveRunSaveOverride() {
  const sc = appContext.getActiveScriptObj();
  const scNpcs = sc ? appContext.clone(appContext.ensureScriptCast(sc).npcs || []) : null;
  return {
    simulatorTitle: appContext.state.simulatorTitle,
    activeScriptId: appContext.state.activeScriptId,
    logRunId: appContext.state.logRunId,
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
  if (paused || appContext.isPurging) return;
  if (appContext.state.sidebarOpen) appContext.state.sidebarDirty = true;
  clearTimeout(appContext.saveTimer);
  appContext.saveTimer = setTimeout(saveNow, 220);
}

function isQuotaError(err) {
  if (!err) return false;
  return err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 || err.code === 1014;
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
      logRunId: ov ? ov.logRunId : appContext.state.logRunId,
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

function pauseFor(reason) {
  paused = reason;
  clearTimeout(appContext.saveTimer);
  appContext.saveTimer = null;
  appContext.savePending = null;
  appContext.openRecovery(reason);
}

function mergePlayer(before, next) {
  const player = before?.characters?.find(c => c?.id === 'char_player');
  if (!player?._updatedAt || player._updatedAt === expected.playerAt || !Array.isArray(next.characters)) return;
  const index = next.characters.findIndex(c => c?.id === 'char_player');
  if (index >= 0 && Number(next.characters[index]._updatedAt || 0) >= player._updatedAt) return;
  if (index < 0) next.characters.unshift(player);
  else next.characters[index] = player;
}

function writeFallback(data, before) {
  if (expected.raw !== localRaw()) throw new Error('STALE_TAB');
  data._savedAt = Math.max(Date.now(), stamp(before) + 1);
  mergePlayer(before, data);
  const raw = JSON.stringify(data);
  localStorage.setItem(appContext.STORAGE_KEY, raw);
  expected.raw = raw;
  expected.playerAt = data.characters?.find(c => c?.id === 'char_player')?._updatedAt;
  return 'fallback';
}

async function persist(data, allowFallback) {
  if (!idbConn) return writeFallback(data, verify(undefined));
  let writing = false;
  let previous, history;
  try {
    await transaction(idbConn, [DB_RECORD, HISTORY], (rows, store) => {
      previous = verify(rows[DB_RECORD]);
      history = rows[HISTORY];
      data._savedAt = Math.max(Date.now(), stamp(previous) + 1);
      mergePlayer(previous, data);
      writing = true;
      store.put(data, DB_RECORD);
    });
  } catch (err) {
    // 讀不到最新進度時不能改走備援，否則下次開啟可能把舊進度當成最新。
    if (!writing || !allowFallback) throw err;
    return transaction(idbConn, [DB_RECORD], rows => writeFallback(data, verify(rows[DB_RECORD])));
  }
  finishPrimary(data);
  fallbackShown = false;
  try { await updateCopies(previous, data, history); }
  catch (e) {
    if (!backupWarning) {
      backupWarning = true;
      appContext.showToast('主線已存好，本機備份更新失敗，請另外匯出');
    }
    return 'backup-failed';
  }
  return 'saved';
}

// 自動存檔可合併；玩家手動儲存必須等待自己的那筆完成。
function queueSave(manual, allowFallback) {
  if (appContext.isPurging || paused) return Promise.resolve(false);
  clearTimeout(appContext.saveTimer);
  appContext.saveTimer = null;
  let data;
  try { data = collectSaveData(); }
  catch (e) { pauseFor('failed'); return Promise.resolve(false); }
  appContext.savePending = manual ? null : data;
  const job = appContext.saveChain.then(async () => {
    if (appContext.isPurging || paused) return false;
    const payload = manual ? data : appContext.savePending;
    if (!manual) appContext.savePending = null;
    if (!payload) return false;
    try {
      const result = await persist(payload, allowFallback);
      if (result === 'fallback' && (manual || !fallbackShown)) {
        fallbackShown = true;
        appContext.showToast('已暫存至備援空間，建議立即匯出備份');
      }
      return result;
    } catch (err) {
      pauseFor(err.message === 'STALE_TAB' ? 'stale' : isQuotaError(err) ? 'quota' : 'failed');
      return false;
    }
  });
  appContext.saveChain = job.then(() => null);
  return job;
}

function saveNow() {
  return queueSave(false, true);
}

async function saveNowAsync() {
  return !!(await queueSave(true, false));
}

let saving = 0;
async function confirmSave(message) {
  if (paused) return false;
  saving++;
  const timer = setTimeout(() => appContext.showToast('儲存中…'), 500);
  try {
    const result = await queueSave(true, true);
    if (result === 'saved') appContext.showToast(message);
    return !!result;
  } finally {
    clearTimeout(timer);
    saving--;
  }
}

async function retrySave() {
  if (!['failed', 'quota'].includes(paused)) return false;
  if (idbConn) {
    try {
      const fresh = await idbOpen();
      idbConn.close();
      idbConn = fresh;
    } catch (e) { pauseFor('failed'); return false; }
  }
  paused = '';
  return confirmSave('已儲存進度');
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
  confirmSave,
  retrySave,
  readCopies,
  restoreCopy,
  get paused() { return paused; },
  get saving() { return saving; },
  saveNow,
  saveNowAsync,
  saveSoon
};
};
