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
    return String(localStorage.getItem(ACTIVE_ID_KEY) || '').trim();
  }

  function writeActiveId(id) {
    if (id) localStorage.setItem(ACTIVE_ID_KEY, id);
    else localStorage.removeItem(ACTIVE_ID_KEY);
    cachedActiveId = id;
  }

  function openDb() {
    if (dbConn) return Promise.resolve(dbConn);
    if (typeof indexedDB === 'undefined') {
      useFallback = true;
      return Promise.resolve(null);
    }
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      const fail = () => {
        clearTimeout(timer);
        req.onsuccess = () => req.result.close();
        reject(new Error('無法開啟聊天存檔'));
      };
      const timer = setTimeout(fail, 5000);
      req.onblocked = req.onerror = fail;
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = dbConn = req.result;
        db.onversionchange = () => { db.close(); dbConn = null; };
        db.onclose = () => { if (dbConn === db) dbConn = null; };
        resolve(db);
      };
    });
  }

  function readFallbackMap() {
    const parsed = JSON.parse(localStorage.getItem(FALLBACK_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('無法讀取聊天備援');
    return Object.assign(Object.create(null), parsed);
  }

  // 世界線沿用字串編號。自動備份用陣列作為索引，不混入存檔列表或全站匯出。
  const copies = ['recent', 'daily'];
  const backupKey = (id, kind) => ['backup', id, kind];
  let pending = Promise.resolve();
  let copyWarning = false;

  function run(db, mode, work) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      let result, error;
      const timer = setTimeout(() => { try { tx.abort(); } catch (e) {} }, 15000);
      tx.oncomplete = () => { clearTimeout(timer); resolve(result); };
      tx.onabort = () => { clearTimeout(timer); reject(error || tx.error || new Error('聊天存檔操作失敗')); };
      function step(fn) {
        try { result = fn(); }
        catch (e) { error = e; tx.abort(); }
      }
      step(() => work(store, step));
    });
  }

  async function idbGetAll() {
    const db = await openDb();
    if (!db) return Object.values(readFallbackMap());
    return run(db, 'readonly', (store, step) => {
      const req = store.getAll(IDBKeyRange.upperBound([], true));
      req.onsuccess = () => step(() => req.result);
    });
  }

  async function idbGet(id) {
    const db = await openDb();
    if (!db) return readFallbackMap()[id] || null;
    return run(db, 'readonly', (store, step) => {
      const req = store.get(id);
      req.onsuccess = () => step(() => req.result);
    });
  }

  function conflict() {
    const err = new Error('另一頁已更新聊天存檔');
    err.outdated = true;
    throw err;
  }

  function validData(data) {
    return Array.isArray(data?.rooms) && data.rooms.length > 0 &&
      data.rooms.every(r => r && r.id && Array.isArray(r.messages) && r.messages.every(m => m && typeof m === 'object')) &&
      (data.calendar == null || Array.isArray(data.calendar)) &&
      ['profile','memory','status'].every(k => data[k] == null || (typeof data[k] === 'object' && !Array.isArray(data[k])));
  }

  function checkRecord(current, expected) {
    if (activeChanged() || (expected ? !current || current.updatedAt !== expected.updatedAt : current)) conflict();
  }

  // 檢查與更新同時進行，避免慢一步的分頁蓋掉剛存好的訊息。
  async function changeRecord(id, expected, change) {
    const db = await openDb();
    function apply(current, store) {
      checkRecord(current, expected);
      const next = change(current, store);
      if (next && !validData(next.data)) throw new Error('聊天資料不完整');
      if (store && next !== current) {
        if (next) store.put(next);
        else {
          store.delete(id);
          for (const kind of copies) store.delete(backupKey(id, kind));
        }
      }
      return { current, next };
    }
    if (!db) {
      const map = readFallbackMap();
      const result = apply(map[id], null);
      if (result.next) map[id] = result.next;
      else delete map[id];
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(map));
      return result;
    }
    return run(db, 'readwrite', (store, step) => {
      const req = store.get(id);
      req.onsuccess = () => step(() => apply(req.result, store));
    });
  }

  async function idbPut(record) {
    await changeRecord(record.id, null, () => record);
  }

  function snapshot(record, kind) {
    const { rooms, profile, memory, calendar, status, proactiveDmNext, reconnect, proactiveGroup } = record.data;
    const data = clone({ rooms: rooms.filter(r => !r.isTest && r.id !== 'room_test'),
      profile, memory, calendar, status, proactiveDmNext, reconnect,
      proactiveGroup: proactiveGroup && { enabled: proactiveGroup.enabled, next: proactiveGroup.next, last: proactiveGroup.last } });
    data.rooms.forEach(room => { delete room.receivedIds; });
    if (data.memory?.rooms) delete data.memory.rooms.room_test;
    if (data.status) delete data.status.room_test;
    if (data.reconnect?.callbacks) delete data.reconnect.callbacks.room_test;
    if (data.profile?.proactivePrefs) delete data.profile.proactivePrefs.dailyLimit;
    return { id: backupKey(record.id, kind), name: record.name, createdAt: record.createdAt,
      updatedAt: record.updatedAt, data };
  }

  function progress(data) {
    return JSON.stringify([data.rooms.filter(r => !r.isTest && r.id !== 'room_test').map(r => [r.id, r.messages, r.aiNote]),
      data.memory, data.calendar, data.profile, data.proactiveGroup?.enabled, !!data.proactiveDmNext,
      data.reconnect?.enabled, data.reconnect?.groupEnabled, data.reconnect?.callbacks]);
  }

  async function rotate(current, next) {
    if (useFallback || current === next || next.progressAt !== next.updatedAt) return;
    const now = next.progressAt;
    const daily = new Date(current.progressAt || current.updatedAt).toDateString() !== new Date(now).toDateString();
    const db = await openDb();
    // 另存失敗時主存檔已經寫好。再次檢查編號，避免補回剛被刪除的世界線。
    await run(db, 'readwrite', (store, step) => {
      const check = store.get(next.id);
      const recent = store.get(backupKey(next.id, 'recent'));
      recent.onsuccess = () => step(() => {
        if (check.result?.updatedAt !== next.updatedAt) return;
        if (daily) store.put(snapshot(current, 'daily'));
        if (!recent.result || now - recent.result.updatedAt >= 900000) store.put(snapshot(next, 'recent'));
      });
    });
    copyWarning = false;
  }

  async function readCopies(id) {
    const db = await openDb();
    if (!db) throw new Error('瀏覽器目前無法使用本機備份');
    const results = [];
    await run(db, 'readonly', (store, step) => {
      for (const kind of copies) {
        const req = store.get(backupKey(id, kind));
        req.onsuccess = () => step(() => {
          const rec = req.result;
          if (!validData(rec?.data)) { results.push({ kind, damaged: !!rec }); return; }
          const memory = rec.data.memory;
          const count = list => Array.isArray(list) ? list.length : 0;
          const memories = ['aboutYou', 'recentLife', 'promises'].reduce((n, key) => n + count(memory?.shared?.[key]), 0)
            + Object.values(memory?.rooms || {}).reduce((n, room) => n + count(room?.sharedMemories), 0);
          results.push({ kind, ...toMeta(rec), memories, data: rec.data });
        });
      }
    });
    return results;
  }

  async function restoreCopy(id, item, asNew, prepare) {
    await pending;
    const source = (await readCopies(id)).find(s => s.kind === item.kind && s.updatedAt === item.updatedAt);
    if (!source?.data) throw new Error('備份已更新，請重新選擇');
    const expected = cachedMetaList.find(s => s.id === id);
    if (!expected) conflict();
    if (asNew) {
      return importSavePayload({ format: 'mayday_sim_chat_save_v1', name: expected.name.slice(0, 24) + '（還原）',
        updatedAt: Date.now(), data: source.data });
    }
    const { next } = await changeRecord(id, expected, (old, store) => {
      if (!store || !validData(old.data)) throw new Error('無法保護原存檔，請改為新增世界線');
      const now = Math.max(Date.now(), old.updatedAt + 1);
      const rollback = snapshot(old, 'recent');
      rollback.updatedAt = now;
      store.put(rollback);
      // 已領取的通知仍屬於此世界線，不隨進度倒退。
      for (const room of source.data.rooms) {
        const receipts = old.data.rooms.find(r => r.id === room.id)?.receivedIds;
        if (receipts) room.receivedIds = receipts;
      }
      const changed = { ...old, updatedAt: now, progressAt: now, savedParts: [], data: source.data };
      if (prepare) prepare(changed.data);
      return changed;
    });
    cachedMetaList = sortMetaList(cachedMetaList.map(s => s.id === id ? toMeta(next) : s));
    return { ok: true, save: toMeta(next) };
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

  async function init(captureCurrentData, allowCreate = true) {
    if (initialized) {
      return { activeId: cachedActiveId, saves: cachedMetaList.slice() };
    }
    if (initPromise) return initPromise;
    initPromise = (async function () {
      let all = await idbGetAll();
      let activeId = readActiveId();
      const created = !all.length;
      if (!all.length && !allowCreate) throw new Error('找不到原本的世界線');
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
        if (!all.some(r => r && r.id === activeId)) activeId = sortMetaList(all.map(toMeta))[0].id;
        cachedActiveId = activeId;
      }
      cachedMetaList = sortMetaList(all.map(toMeta));
      initialized = true;
      return { created, activeId: cachedActiveId, saves: cachedMetaList.slice() };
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
      ready: initialized, copyWarning,
      activeId: cachedActiveId,
      activeName: active ? active.name : '主世界線',
      count: cachedMetaList.length,
      saves: cachedMetaList.slice()
    };
  }

  function activeChanged() {
    try { return initialized && readActiveId() !== cachedActiveId; }
    catch (err) { return true; }
  }

  async function reloadActive() {
    await refreshMetaCache();
    const id = readActiveId();
    if (!cachedMetaList.some(rec => rec.id === id)) throw new Error('找不到使用中的聊天存檔');
    cachedActiveId = id;
  }

  function syncActive(captureCurrentData, reset = false) {
    const id = cachedActiveId;
    const job = pending.then(async () => {
      if (!initialized) await init(captureCurrentData);
      if ((id && cachedActiveId !== id) || activeChanged()) conflict();
      const expected = cachedMetaList.find(s => s.id === cachedActiveId);
      if (!expected) conflict();
      const { current, next } = await changeRecord(expected.id, expected, (old, store) => {
        if (!old || !validData(old.data)) throw new Error('使用中的聊天存檔損壞');
        const data = captureCurrentData();
        if (reset && store) for (const kind of copies) store.delete(backupKey(old.id, kind));
        if (!reset && JSON.stringify(data) === JSON.stringify(old.data)) return old;
        const updatedAt = Math.max(Date.now(), old.updatedAt + 1);
        const changed = reset || progress(data) !== progress(old.data);
        const savedParts = ['mayday_sim_chat_profile_v1', 'mayday_sim_chat_memory_v1', 'mayday_sim_chat_calendar_v1']
          .filter(key => localStorage.getItem(key) !== null);
        return { ...old, savedParts, updatedAt, progressAt: changed ? updatedAt : old.progressAt || old.updatedAt, data };
      });
      cachedMetaList = sortMetaList(cachedMetaList.map(s => s.id === next.id ? toMeta(next) : s));
      if (!reset) {
        try { await rotate(current, next); }
        catch (e) { copyWarning = true; }
      }
      return getCachedState();
    });
    pending = job.catch(() => {});
    return job;
  }

  function enter(id, data, prepare) {
    if (activeChanged()) conflict();
    if (!validData(data)) throw new Error('這份聊天存檔不完整');
    if (prepare) prepare(data);
    writeActiveId(id);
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

  async function createBlank(nameInput, captureCurrentData, buildBlankData, prepare) {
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
    await refreshMetaCache();
    enter(record.id, blankData, prepare);
    return { ok: true, save: toMeta(record), data: clone(blankData), state: getCachedState() };
  }

  async function switchTo(targetId, captureCurrentData, prepare) {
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
    const latest = await idbGet(target.id);
    if (!latest || latest.updatedAt !== target.updatedAt) conflict();
    cachedMetaList = sortMetaList(cachedMetaList.map(s => s.id === latest.id ? toMeta(latest) : s));
    enter(target.id, latest.data, prepare);
    return { ok: true, save: toMeta(target), data: clone(target.data), state: getCachedState() };
  }

  async function renameSave(targetId, newName) {
    const clean = String(newName || '').trim().slice(0, 32);
    if (!clean) return { ok: false, error: '存檔名稱不能為空' };
    const target = await idbGet(targetId);
    if (!target) return { ok: false, error: '找不到這份存檔' };
    const expected = cachedMetaList.find(s => s.id === targetId);
    await changeRecord(targetId, expected, (old) => ({ ...old, name: clean, updatedAt: Math.max(Date.now(), old.updatedAt + 1) }));
    target.name = clean;
    await refreshMetaCache();
    return { ok: true, save: toMeta(target), state: getCachedState() };
  }

  async function deleteSave(targetId, captureCurrentData, prepare) {
    await init(captureCurrentData);
    if (cachedMetaList.length <= 1) {
      return { ok: false, error: '至少要保留一份聊天存檔' };
    }
    const target = await idbGet(targetId);
    if (!target) return { ok: false, error: '找不到這份存檔' };
    const deletingActive = targetId === cachedActiveId;
    await pending;
    const expected = cachedMetaList.find(s => s.id === targetId);
    const remaining = cachedMetaList.filter(s => s.id !== targetId);
    const switched = deletingActive && await idbGet(remaining[0].id);
    if (deletingActive && switched?.updatedAt !== remaining[0].updatedAt) conflict();
    if (deletingActive && !validData(switched?.data)) throw new Error('無法切換到下一份存檔');
    await changeRecord(targetId, expected, () => {
      if (deletingActive) enter(switched.id, switched.data, prepare);
      return null;
    });
    cachedMetaList = remaining;
    const switchedData = switched ? clone(switched.data) : null;
    const switchedSave = switched ? toMeta(switched) : null;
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
    if (!validData(cleanData)) {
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
        delete copy.savedParts;
        delete copy.progressAt;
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
      if (!validData(src?.data) || rooms.some(r => !r || !r.id || !Array.isArray(r.messages) ||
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
    await pending;
    if (activeChanged()) conflict();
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
    await pending;
    if (dbConn) await run(dbConn, 'readwrite', store => { store.clear(); });
    try {
      if (dbConn) {
        dbConn.close();
        dbConn = null;
      }
    } catch (e) { /* ignore */ }
    try { localStorage.removeItem(ACTIVE_ID_KEY); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(FALLBACK_KEY); } catch (e) { /* ignore */ }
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
    readCopies, restoreCopy, validData,
    resetActiveCache(id) { cachedActiveId = id || ''; },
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
