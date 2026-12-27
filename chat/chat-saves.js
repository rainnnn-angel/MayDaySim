// 獨立聊天室多存檔（平行世界線）：使用獨立 IndexedDB 資料庫儲存多份聊天世界線，完全不影響主線存檔與既有 localStorage 鍵名。
window.MaydayChatSaves = (function () {
  const DB_NAME = 'mayday_sim_chat_saves_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'saves';
  const ACTIVE_ID_KEY = 'mayday_sim_chat_saves_active_v1';
  const FALLBACK_KEY = 'mayday_sim_chat_saves_fallback_v1';

  const MEMBER_LABELS = {
    char_ashin: '阿信',
    char_monster: '怪獸',
    char_stone: '石頭',
    char_masa: '瑪莎',
    char_ming: '冠佑'
  };
  const MEMBER_ORDER = ['char_ashin', 'char_monster', 'char_stone', 'char_masa', 'char_ming'];

  let dbConn = null;
  let useFallback = false;
  let fallbackMap = null;
  let cachedMetaList = [];
  let cachedActiveId = '';
  let initialized = false;
  let initPromise = null;

  function clone(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (e) {
      return obj;
    }
  }

  function makeSaveId() {
    return 'csave_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  function readActiveId() {
    try {
      return String(localStorage.getItem(ACTIVE_ID_KEY) || '').trim();
    } catch (e) {
      return cachedActiveId || '';
    }
  }

  function writeActiveId(id) {
    cachedActiveId = String(id || '').trim();
    try {
      if (cachedActiveId) localStorage.setItem(ACTIVE_ID_KEY, cachedActiveId);
      else localStorage.removeItem(ACTIVE_ID_KEY);
    } catch (e) { /* ignore */ }
  }

  function openDb() {
    if (dbConn) return Promise.resolve(dbConn);
    if (useFallback) return Promise.resolve(null);
    return new Promise(function (resolve) {
      if (typeof indexedDB === 'undefined') {
        useFallback = true;
        resolve(null);
        return;
      }
      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (e) {
        useFallback = true;
        resolve(null);
        return;
      }
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () {
        dbConn = req.result;
        dbConn.onclose = function () { dbConn = null; };
        resolve(dbConn);
      };
      req.onerror = function () {
        useFallback = true;
        resolve(null);
      };
      req.onblocked = function () {
        useFallback = true;
        resolve(null);
      };
    });
  }

  function readFallbackMap() {
    if (fallbackMap) return fallbackMap;
    fallbackMap = {};
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') fallbackMap = parsed;
      }
    } catch (e) { /* ignore */ }
    return fallbackMap;
  }

  function writeFallbackMap() {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(fallbackMap || {}));
    } catch (e) {
      fallbackMap = null;
      throw e;
    }
  }

  async function idbGetAll() {
    const db = await openDb();
    if (!db) {
      const map = readFallbackMap();
      return Object.keys(map).map(function (k) { return clone(map[k]); });
    }
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const rq = tx.objectStore(STORE_NAME).getAll();
        rq.onsuccess = function () {
          resolve(Array.isArray(rq.result) ? rq.result : []);
        };
        rq.onerror = function () { resolve([]); };
      } catch (e) {
        resolve([]);
      }
    });
  }

  async function idbGet(id) {
    if (!id) return null;
    const db = await openDb();
    if (!db) {
      const map = readFallbackMap();
      return map[id] ? clone(map[id]) : null;
    }
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const rq = tx.objectStore(STORE_NAME).get(id);
        rq.onsuccess = function () { resolve(rq.result || null); };
        rq.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function idbPut(record) {
    const db = await openDb();
    if (!db) {
      const map = readFallbackMap();
      map[record.id] = clone(record);
      writeFallbackMap();
      return true;
    }
    return new Promise(function (resolve, reject) {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = function () { resolve(true); };
        tx.onabort = function () { reject(tx.error || new Error('儲存失敗')); };
        tx.onerror = function () { reject(tx.error || new Error('儲存失敗')); };
      } catch (e) {
        reject(e);
      }
    });
  }

  async function idbDelete(id) {
    const db = await openDb();
    if (!db) {
      const map = readFallbackMap();
      delete map[id];
      writeFallbackMap();
      return true;
    }
    return new Promise(function (resolve, reject) {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = function () { resolve(true); };
        tx.onabort = function () { reject(tx.error || new Error('刪除失敗')); };
        tx.onerror = function () { reject(tx.error || new Error('刪除失敗')); };
      } catch (e) {
        reject(e);
      }
    });
  }

  function buildSummary(data) {
    const rooms = (data && Array.isArray(data.rooms)) ? data.rooms : [];
    let msgCount = 0;
    rooms.forEach(function (r) {
      if (!r || r.isTest || r.id === 'room_test') return;
      if (Array.isArray(r.messages)) msgCount += r.messages.length;
    });
    const rels = (data && data.profile && data.profile.relations) ? data.profile.relations : {};
    const highlights = [];
    MEMBER_ORDER.forEach(function (mid) {
      const rel = rels[mid];
      const status = rel && typeof rel.relation === 'string' ? rel.relation.trim() : '';
      if (status && status !== '好朋友') {
        highlights.push(MEMBER_LABELS[mid] + ' ' + status);
      }
    });
    const relPart = highlights.length
      ? highlights.slice(0, 2).join('、') + (highlights.length > 2 ? ' 等' : '')
      : '全員好朋友';
    const playerName = (data && data.profile && typeof data.profile.name === 'string') ? data.profile.name.trim() : '';
    const prefix = playerName ? (playerName + '・') : '';
    return {
      msgCount: msgCount,
      summaryText: prefix + relPart + '・共 ' + msgCount + ' 則訊息'
    };
  }

  function toMeta(record) {
    const sum = buildSummary(record.data);
    return {
      id: record.id,
      name: String(record.name || '未命名存檔').trim() || '未命名存檔',
      createdAt: Number(record.createdAt) || Date.now(),
      updatedAt: Number(record.updatedAt) || Number(record.createdAt) || Date.now(),
      msgCount: sum.msgCount,
      summaryText: sum.summaryText
    };
  }

  function sortMetaList(list) {
    return list.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  function formatTimestamp(ts) {
    const n = Number(ts);
    if (!n || !Number.isFinite(n)) return '';
    const d = new Date(n);
    const pad = function (v) { return String(v).padStart(2, '0'); };
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  async function refreshMetaCache() {
    const all = await idbGetAll();
    cachedMetaList = sortMetaList(all.map(toMeta));
    return cachedMetaList;
  }

  async function init(captureCurrentData) {
    if (initialized) {
      return { activeId: cachedActiveId, saves: cachedMetaList.slice() };
    }
    if (initPromise) return initPromise;
    initPromise = (async function () {
      let all = await idbGetAll();
      let activeId = readActiveId();
      if (!all.length) {
        const now = Date.now();
        const first = {
          id: makeSaveId(),
          name: '主世界線',
          createdAt: now,
          updatedAt: now,
          data: clone(captureCurrentData())
        };
        await idbPut(first);
        all = [first];
        activeId = first.id;
        writeActiveId(activeId);
      } else {
        const exists = all.some(function (r) { return r && r.id === activeId; });
        if (!exists) {
          const sorted = sortMetaList(all.map(toMeta));
          activeId = sorted[0].id;
          writeActiveId(activeId);
        } else {
          cachedActiveId = activeId;
        }
      }
      cachedMetaList = sortMetaList(all.map(toMeta));
      initialized = true;
      return { activeId: cachedActiveId, saves: cachedMetaList.slice() };
    })();
    try {
      return await initPromise;
    } finally {
      initPromise = null;
    }
  }

  function getCachedState() {
    const active = cachedMetaList.find(function (s) { return s.id === cachedActiveId; }) || cachedMetaList[0] || null;
    return {
      ready: initialized,
      activeId: cachedActiveId,
      activeName: active ? active.name : '主世界線',
      count: cachedMetaList.length,
      saves: cachedMetaList.slice()
    };
  }

  function activeChanged() {
    return initialized && readActiveId() !== cachedActiveId;
  }

  async function reloadActive() {
    if (useFallback) fallbackMap = null;
    await refreshMetaCache();
    const id = readActiveId();
    if (!cachedMetaList.some(rec => rec.id === id)) throw new Error('找不到使用中的聊天存檔');
    cachedActiveId = id;
  }

  async function syncActive(captureCurrentData) {
    if (!initialized) {
      await init(captureCurrentData);
      return getCachedState();
    }
    const expectedId = cachedActiveId;
    const current = await idbGet(expectedId);
    if (cachedActiveId !== expectedId || activeChanged()) throw new Error('另一頁已切換聊天存檔');
    const now = Date.now();
    const record = current
      ? {
          id: current.id,
          name: current.name,
          createdAt: current.createdAt || now,
          updatedAt: now,
          data: clone(captureCurrentData())
        }
      : {
          id: cachedActiveId || makeSaveId(),
          name: '主世界線',
          createdAt: now,
          updatedAt: now,
          data: clone(captureCurrentData())
        };
    if (!cachedActiveId) writeActiveId(record.id);
    await idbPut(record);
    await refreshMetaCache();
    return getCachedState();
  }

  function nextDefaultName(prefix) {
    const base = String(prefix || '世界線').trim();
    const used = new Set(cachedMetaList.map(function (s) { return String((s && s.name) || '').trim(); }));
    const escapedBase = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('^' + escapedBase + '\\s*(\\d+)$');
    let maxNum = 0;
    cachedMetaList.forEach(function (s) {
      const m = String((s && s.name) || '').trim().match(re);
      if (m) {
        const num = parseInt(m[1], 10);
        if (Number.isFinite(num) && num > maxNum) maxNum = num;
      }
    });
    let n = Math.max(cachedMetaList.length, maxNum, 1) + 1;
    while (used.has(base + ' ' + n)) n += 1;
    return base + ' ' + n;
  }

  async function duplicateCurrent(nameInput, captureCurrentData) {
    await syncActive(captureCurrentData);
    const now = Date.now();
    const active = cachedMetaList.find(function (s) { return s.id === cachedActiveId; });
    const defaultName = (active ? active.name + ' 備份' : nextDefaultName('備份'));
    const cleanName = String(nameInput || '').trim() || defaultName;
    const copy = {
      id: makeSaveId(),
      name: cleanName.slice(0, 32),
      createdAt: now,
      updatedAt: now,
      data: clone(captureCurrentData())
    };
    await idbPut(copy);
    await refreshMetaCache();
    return { ok: true, save: toMeta(copy), state: getCachedState() };
  }

  async function createBlank(nameInput, captureCurrentData, buildBlankData) {
    await syncActive(captureCurrentData);
    const now = Date.now();
    const cleanName = String(nameInput || '').trim() || nextDefaultName('平行世界線');
    const blankData = clone(buildBlankData());
    const record = {
      id: makeSaveId(),
      name: cleanName.slice(0, 32),
      createdAt: now,
      updatedAt: now,
      data: blankData
    };
    await idbPut(record);
    writeActiveId(record.id);
    await refreshMetaCache();
    return { ok: true, save: toMeta(record), data: clone(blankData), state: getCachedState() };
  }

  async function switchTo(targetId, captureCurrentData) {
    if (!targetId) return { ok: false, error: '找不到指定的存檔' };
    await init(captureCurrentData);
    if (targetId === cachedActiveId) {
      return { ok: true, unchanged: true, state: getCachedState() };
    }
    const target = await idbGet(targetId);
    if (!target || !target.data) {
      return { ok: false, error: '找不到這份存檔，可能已被刪除' };
    }
    await syncActive(captureCurrentData);
    writeActiveId(target.id);
    await refreshMetaCache();
    return { ok: true, save: toMeta(target), data: clone(target.data), state: getCachedState() };
  }

  async function renameSave(targetId, newName) {
    const clean = String(newName || '').trim().slice(0, 32);
    if (!clean) return { ok: false, error: '存檔名稱不能為空' };
    const target = await idbGet(targetId);
    if (!target) return { ok: false, error: '找不到這份存檔' };
    target.name = clean;
    await idbPut(target);
    await refreshMetaCache();
    return { ok: true, save: toMeta(target), state: getCachedState() };
  }

  async function deleteSave(targetId, captureCurrentData) {
    await init(captureCurrentData);
    if (cachedMetaList.length <= 1) {
      return { ok: false, error: '至少要保留一份聊天存檔' };
    }
    const target = await idbGet(targetId);
    if (!target) return { ok: false, error: '找不到這份存檔' };
    const deletingActive = targetId === cachedActiveId;
    await idbDelete(targetId);
    await refreshMetaCache();
    let switchedData = null;
    let switchedSave = null;
    if (deletingActive && cachedMetaList.length) {
      const next = await idbGet(cachedMetaList[0].id);
      if (next) {
        writeActiveId(next.id);
        switchedData = clone(next.data);
        switchedSave = toMeta(next);
      }
    }
    return {
      ok: true,
      deletedActive: deletingActive,
      switchedSave: switchedSave,
      data: switchedData,
      state: getCachedState()
    };
  }

  async function getSaveRecord(targetId) {
    const rec = await idbGet(targetId);
    return rec ? clone(rec) : null;
  }

  async function exportSavePayload(targetId, captureCurrentData) {
    await init(captureCurrentData);
    if (targetId === cachedActiveId) {
      await syncActive(captureCurrentData);
    }
    const rec = await idbGet(targetId);
    if (!rec || !rec.data) return { ok: false, error: '找不到要匯出的存檔' };
    const cleanData = clone(rec.data);
    if (Array.isArray(cleanData.rooms)) {
      cleanData.rooms = cleanData.rooms.filter(function (r) { return r && !r.isTest && r.id !== 'room_test'; });
    }
    return {
      ok: true,
      filename: '五月天聊天存檔_' + String(rec.name || '存檔').replace(/[\\/:*?"<>|\s]+/g, '_') + '_' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.json',
      name: rec.name,
      payload: {
        format: 'mayday_sim_chat_save_v1',
        exportedAt: Date.now(),
        name: rec.name,
        createdAt: rec.createdAt || Date.now(),
        updatedAt: rec.updatedAt || Date.now(),
        data: cleanData
      }
    };
  }

  async function importSavePayload(rawObj, captureCurrentData) {
    await init(captureCurrentData);
    if (!rawObj || typeof rawObj !== 'object' || rawObj.format !== 'mayday_sim_chat_save_v1' || !rawObj.data || !Array.isArray(rawObj.data.rooms)) {
      return { ok: false, error: '檔案格式不符，請選擇由聊天存檔匯出的 JSON 檔' };
    }
    const cleanData = clone(rawObj.data);
    cleanData.rooms = cleanData.rooms.filter(function (r) { return r && !r.isTest && r.id !== 'room_test'; });
    if (!cleanData.rooms.length) {
      return { ok: false, error: '這個備份檔裡沒有有效的聊天室資料' };
    }
    const usedNames = new Set(cachedMetaList.map(function (s) { return s.name; }));
    let baseName = String(rawObj.name || '匯入存檔').trim().slice(0, 26) || '匯入存檔';
    let finalName = baseName;
    if (usedNames.has(finalName)) {
      finalName = (baseName + '（匯入）').slice(0, 32);
      let n = 2;
      while (usedNames.has(finalName)) {
        finalName = (baseName + '（匯入' + n + '）').slice(0, 32);
        n += 1;
      }
    }
    const now = Date.now();
    const record = {
      id: makeSaveId(),
      name: finalName,
      createdAt: Number(rawObj.createdAt) || now,
      updatedAt: Number(rawObj.updatedAt) || now,
      data: cleanData
    };
    await idbPut(record);
    await refreshMetaCache();
    return { ok: true, save: toMeta(record), state: getCachedState() };
  }

  // 整批一起寫入。任何一份失敗，連同先前的清除一起撤回。
  async function writeSaveBatch(records, append, prepareActive) {
    const db = await openDb();
    if (!db) {
      const next = Object.assign(Object.create(null), append ? readFallbackMap() : {});
      for (const rec of records) {
        if (next[rec.id]) throw new Error('聊天存檔重複');
        next[rec.id] = rec;
      }
      if (prepareActive) prepareActive();
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(next));
      fallbackMap = next;
      return;
    }
    await new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      let failure;
      tx.oncomplete = function () { resolve(); };
      tx.onabort = function () { reject(failure || tx.error || new Error('聊天存檔寫入失敗')); };
      try {
        if (!append) store.clear();
        let last;
        for (const rec of records) last = store.add(rec);
        if (prepareActive) last.onsuccess = function () {
          try { prepareActive(); }
          catch (err) { failure = err; tx.abort(); }
        };
      } catch (err) {
        failure = err;
        tx.abort();
      }
    });
  }

  async function exportAllSaves(captureCurrentData) {
    await init(captureCurrentData);
    await syncActive(captureCurrentData);
    const all = await idbGetAll();
    const cleaned = all
      .filter(function (rec) { return rec && rec.id && rec.data && typeof rec.data === 'object'; })
      .map(function (rec) {
        const copy = clone(rec);
        if (Array.isArray(copy.data.rooms)) {
          copy.data.rooms = copy.data.rooms.filter(function (r) { return r && !r.isTest && r.id !== 'room_test'; });
        }
        return copy;
      });
    return {
      activeId: cachedActiveId || (cleaned[0] ? cleaned[0].id : ''),
      saves: cleaned
    };
  }

  function prepareSavesList(savesList, activeId, append) {
    if (!Array.isArray(savesList) || !savesList.length) throw new Error('備份檔裡沒有聊天存檔');
    const names = new Set(append ? cachedMetaList.map(s => s.name) : []);
    const ids = new Set();
    const now = Date.now();
    const written = savesList.map(function (src, i) {
      const rooms = src?.data?.rooms;
      if (!Array.isArray(rooms) || rooms.some(r => !r || !r.id || !Array.isArray(r.messages) ||
          r.messages.some(m => !m || typeof m !== 'object'))) throw new Error('第 ' + (i + 1) + ' 份聊天紀錄損壞');
      const cleanRooms = rooms.filter(r => !r.isTest && r.id !== 'room_test');
      const roomIds = new Set(cleanRooms.map(r => r.id));
      if (!cleanRooms.length || roomIds.size !== cleanRooms.length ||
          cleanRooms.some(r => !MEMBER_ORDER.includes(r.id) && r.id !== 'group_mayday')) {
        throw new Error('第 ' + (i + 1) + ' 份聊天室資料不完整');
      }
      const id = append ? makeSaveId() : String(src.id || makeSaveId());
      if (ids.has(id)) throw new Error('備份裡有重複編號的聊天存檔，無法覆蓋，請改選「新增」模式匯入');
      ids.add(id);
      const base = String(src.name || '').trim().slice(0, 32) || ('存檔 ' + (i + 1));
      let name = base;
      for (let n = 1; append && names.has(name); n++) {
        const suffix = '（匯入' + (n === 1 ? '' : n) + '）';
        name = base.slice(0, 32 - suffix.length) + suffix;
      }
      names.add(name);
      return { id, name, createdAt: Number(src.createdAt) || now, updatedAt: Number(src.updatedAt) || now,
        data: Object.assign({}, src.data, { rooms: cleanRooms }) };
    });
    const target = written.find(r => r.id === activeId) || written[0];
    return { written, target };
  }

  function validateSavesList(savesList, activeId, append) {
    prepareSavesList(savesList, activeId, append);
    return true;
  }

  async function replaceAllSaves(savesList, activeId, append, prepareActive) {
    const { written, target } = prepareSavesList(savesList, activeId, append);
    const meta = written.map(toMeta);
    const oldId = readActiveId();
    try {
      await writeSaveBatch(written, append, append ? null : function () {
        if (prepareActive) prepareActive(target.data);
        localStorage.setItem(ACTIVE_ID_KEY, target.id);
      });
    } catch (err) {
      if (!append && readActiveId() !== oldId) writeActiveId(oldId);
      throw err;
    }
    if (!append) cachedActiveId = target.id;
    initialized = true;
    cachedMetaList = sortMetaList(append ? cachedMetaList.concat(meta) : meta);
    return { ok: true, activeId: cachedActiveId, data: append ? null : target.data, state: getCachedState() };
  }

  async function purgeAllSaves() {
    try {
      if (dbConn) {
        dbConn.close();
        dbConn = null;
      }
    } catch (e) { /* ignore */ }
    try { localStorage.removeItem(ACTIVE_ID_KEY); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(FALLBACK_KEY); } catch (e) { /* ignore */ }
    fallbackMap = null;
    cachedMetaList = [];
    cachedActiveId = '';
    initialized = false;
    initPromise = null;
    if (typeof indexedDB !== 'undefined') {
      await new Promise(function (resolve) {
        try {
          const req = indexedDB.deleteDatabase(DB_NAME);
          req.onsuccess = function () { resolve(); };
          req.onerror = function () { resolve(); };
          req.onblocked = function () { resolve(); };
        } catch (e) {
          resolve();
        }
      });
    }
  }

  return {
    init: init,
    getCachedState: getCachedState,
    nextDefaultName: nextDefaultName,
    syncActive: syncActive,
    activeChanged,
    reloadActive,
    duplicateCurrent: duplicateCurrent,
    createBlank: createBlank,
    switchTo: switchTo,
    renameSave: renameSave,
    deleteSave: deleteSave,
    validateSavesList: validateSavesList,
    purgeAllSaves: purgeAllSaves,
    getSaveRecord: getSaveRecord,
    exportSavePayload: exportSavePayload,
    importSavePayload: importSavePayload,
    exportAllSaves: exportAllSaves,
    replaceAllSaves: replaceAllSaves,
    formatTimestamp: formatTimestamp
  };
})();
