
(async function () {
/* ============================================================
   五月天模擬器｜沉浸文游
   ============================================================ */
/* 檔案：app.js（v2.52 起從 index.html 抽出的主程式）
   載入順序：data.js → app.js。這裡只放行為，不放世界書文字。 */
/* ============================================================
   靜態資料：全部來自 data.js（window.AIRP_DATA）
   ------------------------------------------------------------
   角色卡、世界書、劇本、預設值、提示詞都不在這個檔案裡。
   物件／陣列一律深拷貝，避免遷移或重置改到 data.js 的原始範本。
   ============================================================ */
const AIRP = window.AIRP_DATA;
const __copyData = function (v) { return JSON.parse(JSON.stringify(v)); };
// 版本號唯一來源是 data.js 的 __version；畫面要顯示版本時一律讀這裡，不要再寫死
const APP_VERSION = (AIRP && AIRP.__version) || '';
const displayLanguage = window.MaydayLanguage;
// 分頁標題的版本號在這裡補上（index.html 的 <title> 不再寫死，避免兩份不同步）
try { if (APP_VERSION) document.title = '五月天模擬器｜沉浸文游 ' + APP_VERSION; } catch (e) {}

const STORAGE_KEY = AIRP.STORAGE_KEY;
const MAYDAY_MEMBERS = __copyData(AIRP.MAYDAY_MEMBERS);
const LOCKED_PROTAG_IDS = __copyData(AIRP.LOCKED_PROTAG_IDS);
const LOCKED_PROTAG_NOTE = AIRP.LOCKED_PROTAG_NOTE;
const isLockedProtag = AIRP.isLockedProtag;
const AVAILABLE_PROTAG_IDS = __copyData(AIRP.AVAILABLE_PROTAG_IDS);
const OPT_IDENTITY = __copyData(AIRP.OPT_IDENTITY);
const OPT_RELATION = __copyData(AIRP.OPT_RELATION);
const OPT_STORY_TYPE = __copyData(AIRP.OPT_STORY_TYPE);
const OPT_PACE = __copyData(AIRP.OPT_PACE);
const OPT_TONE = __copyData(AIRP.OPT_TONE);
const OPT_BAND_FREQ = __copyData(AIRP.OPT_BAND_FREQ);
const STAGE2_EXAMPLES = __copyData(AIRP.STAGE2_EXAMPLES);
const STAGE3_EXAMPLES = __copyData(AIRP.STAGE3_EXAMPLES);
const DEFAULT_AVATARS = __copyData(AIRP.DEFAULT_AVATARS);
const DEFAULT_SOCIAL_AVATARS = __copyData(AIRP.DEFAULT_SOCIAL_AVATARS);
/* 圖片資料夾設定（在 data.js）：把圖丟進 assets/ 就會自動吃到，見 assets/README.txt */
const ASSETS = Object.assign({ avatars: 'assets/', social: 'assets/social/' }, AIRP.ASSETS || {});

const BUILTIN_ASHIN_BOOK = __copyData(AIRP.BUILTIN_ASHIN_BOOK);
const BUILTIN_MAYDAY_BOOK = __copyData(AIRP.BUILTIN_MAYDAY_BOOK);
const BUILTIN_MAYDAY_BOND_BOOK = __copyData(AIRP.BUILTIN_MAYDAY_BOND_BOOK);
const BUILTIN_ROMANCE_BOOK = __copyData(AIRP.BUILTIN_ROMANCE_BOOK);
const BUILTIN_MONSTER_BOOK = __copyData(AIRP.BUILTIN_MONSTER_BOOK);
const BUILTIN_MONSTER_ROMANCE_BOOK = __copyData(AIRP.BUILTIN_MONSTER_ROMANCE_BOOK);
const BUILTIN_BY77_BOOK = __copyData(AIRP.BUILTIN_BY77_BOOK);
const BUILTIN_ASHIN_SCRIPT = __copyData(AIRP.BUILTIN_ASHIN_SCRIPT);
const BUILTIN_CHARACTERS = __copyData(AIRP.BUILTIN_CHARACTERS);
const BUILTIN_NARRATIVE_CRAFT_BOOK = __copyData(AIRP.BUILTIN_NARRATIVE_CRAFT_BOOK);
const BUILTIN_MAYDAY_MATERIAL_BOOK = __copyData(AIRP.BUILTIN_MAYDAY_MATERIAL_BOOK);
const BUILTIN_LANGUAGE_BOOK = __copyData(AIRP.BUILTIN_LANGUAGE_BOOK);
const BUILTIN_HOGWARTS_SCRIPT = __copyData(AIRP.BUILTIN_HOGWARTS_SCRIPT);
const BUILTIN_YINZHUI_SCRIPT = __copyData(AIRP.BUILTIN_YINZHUI_SCRIPT);
const BUILTIN_YINZHUI_BOOK = __copyData(AIRP.BUILTIN_YINZHUI_BOOK);

const DEFAULTS = __copyData(AIRP.DEFAULTS);
const BUILTIN_STYLE_EXCERPTS = __copyData(AIRP.BUILTIN_STYLE_EXCERPTS || []);
const CHOICES = __copyData(AIRP.CHOICES);

/* ---------- 阿信身分標籤：只顯示「主唱」（P2 選角卡與角色頁共用這份） ---------- */
(function () {
  MAYDAY_MEMBERS.forEach(function (m) { if (m && m.id === 'char_ashin') m.role = '主唱'; });
  BUILTIN_CHARACTERS.forEach(function (c) { if (c && c.id === 'char_ashin') c.role = '主唱'; });
  if (Array.isArray(DEFAULTS.characters)) DEFAULTS.characters.forEach(function (c) { if (c && c.id === 'char_ashin') c.role = '主唱'; });
})();

/* ---------- 提示詞（純文字範本） ---------- */
const RELATIONSHIP_GUIDE = AIRP.RELATIONSHIP_GUIDE;
const OPENING_GUIDE = AIRP.OPENING_GUIDE;
const SOCIAL_POST_FORMAT = AIRP.SOCIAL_POST_FORMAT;
const stage2Template = AIRP.stage2Template;
const stage3Template = AIRP.stage3Template;

/* ---------- tiny helpers ---------- */
const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const nl2br = (v) => esc(v).replace(/\r?\n/g, '<br>');

/* 多行輸入框：隨內容自動長高；若設定 data-max-height 則超過後改為框內捲動 */
function autoGrowTextarea(el) {
  if (!el || !el.style || el.tagName !== 'TEXTAREA') return;
  el.style.height = 'auto';
  const minAttr = el.getAttribute ? Number(el.getAttribute('data-min-height')) : NaN;
  const maxAttr = el.getAttribute ? Number(el.getAttribute('data-max-height')) : NaN;
  const isWbAuto = el.classList && el.classList.contains('wb-auto');
  const min = Number.isFinite(minAttr) && minAttr > 0 ? minAttr : (isWbAuto ? 84 : 0);
  const raw = Math.max(min, (el.scrollHeight || 0) + 2);
  if (Number.isFinite(maxAttr) && maxAttr > 0 && raw > maxAttr) {
    el.style.height = maxAttr + 'px';
    el.style.overflowY = 'auto';
  } else {
    el.style.height = raw + 'px';
    el.style.overflowY = 'hidden';
  }
}
function autoGrowAllTextareas(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || !scope.querySelectorAll) return;
  const list = scope.querySelectorAll('textarea.wb-auto, textarea.auto-grow');
  Array.prototype.forEach.call(list || [], autoGrowTextarea);
}

function setPath(obj, path, value) {
  const parts = String(path || '').split('.');
  const isBlocked = (k) => k === '__proto__' || k === 'constructor' || k === 'prototype';
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (!k || isBlocked(k)) return;
    if (cur[k] == null) cur[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[k];
  }
  const last = parts[parts.length - 1];
  if (!last || isBlocked(last)) return;
  cur[last] = value;
}

/* ---------- icons ---------- */
const ICONS = {
  crown: '<path d="M4.5 20.5 L4.5 6.5 L12 14 L19.5 6.5 L19.5 20.5 L13.5 20.5 L12 19 L10.5 20.5 Z"/><path d="M7 20.5 L12 1.5 L17 20.5"/><path d="M12 14 L12 19"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  menu: '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
  fileText: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h4"/>',
  logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  alertTriangle: '<path d="M10.3 3.9 2.6 17.5A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.5L13.7 3.9a1.8 1.8 0 0 0-3.4 0Z"/><path d="M12 9v4.5M12 17h.01"/>',
  sliders: '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  gear: '<path d="M9.67 4.61 L10.49 1.91 L13.51 1.91 L14.33 4.61 L15.58 5.13 L18.07 3.80 L20.20 5.93 L18.87 8.42 L19.39 9.67 L22.09 10.49 L22.09 13.51 L19.39 14.33 L18.87 15.58 L20.20 18.07 L18.07 20.20 L15.58 18.87 L14.33 19.39 L13.51 22.09 L10.49 22.09 L9.67 19.39 L8.42 18.87 L5.93 20.20 L3.80 18.07 L5.13 15.58 L4.61 14.33 L1.91 13.51 L1.91 10.49 L4.61 9.67 L5.13 8.42 L3.80 5.93 L5.93 3.80 L8.42 5.13 Z"/><circle cx="12" cy="12" r="3.4"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5Z"/><path d="M8 3v18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6Z"/><path d="M12 17v4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  bookmark: '<path d="M6 3h12v18l-6-4.5L6 21Z"/>',
  chevronRight: '<path d="m9 5 7 7-7 7"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronUp: '<path d="m6 15 6-6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/><path d="M10 11v5M14 11v5"/>',
  eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 6.2A11 11 0 0 1 12 6c6.4 0 10 6 10 6a17.7 17.7 0 0 1-3.2 3.9M6.2 6.6C3.6 8.3 2 12 2 12s3.6 6 10 6a10.6 10.6 0 0 0 4.2-.9"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  rotate: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
  pen: '<path d="M4 20h4l10-10-4-4L4 16Z"/><path d="m13.5 5.5 4 4"/>',
  send: '<path d="m3 3 18 9-18 9 4-9Z"/>',
  comment: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/>',
  userPlus: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M18 8v6M15 11h6"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',
  camera: '<path d="M3 8h4l1.5-2h7L17 8h4v11H3Z"/><circle cx="12" cy="13" r="3"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  fileUp: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4"/><path d="M12 17v-5"/><path d="m9.5 14 2.5-2.5L14.5 14"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  wand: '<path d="m4 20 10-10"/><path d="m14 4 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/><path d="m19 12 .6 1.8L21 14l-1.4.6L19 16l-.6-1.4L17 14l1.4-.2Z"/>',
  save: '<path d="M5 3h12l4 4v14H5Z"/><path d="M8 3v6h8V3"/><path d="M8 21v-7h8v7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 6L8 16l2.5-6Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  fileImport: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4"/><path d="M12 9v5"/><path d="m9.5 11.5 2.5 2.5 2.5-2.5"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  smartphone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18h3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
};

function icon(name, cls) {
  return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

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
function idbRead(key) {
  return new Promise(function (resolve, reject) {
    if (!idbConn) { resolve(null); return; }
    let tx;
    try { tx = idbConn.transaction(DB_STORE, 'readonly'); } catch (e) { reject(e); return; }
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
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function clearLegacyLocal() {
  try { if (window.localStorage) localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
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
  try { if (window.localStorage) localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  try { if (window.localStorage) localStorage.removeItem(AI_NOTE_STORAGE_KEY); } catch (e) { /* ignore */ }
  clearInitDraft();
  return idbDelete(DB_RECORD);
}

function defaultInitDraft(scriptId, protagIds) {
 return {
   scriptId: scriptId || DEFAULTS.activeScriptId,
   stage: 1,
   step: 1,
   protagonistIds: (function () {
     const safe = (Array.isArray(protagIds) ? clone(protagIds) : ['char_monster']).filter(function (id) { return !isLockedProtag(id); });
     return safe.length ? safe : ['char_monster'];
   })(),
   p3Answers: {},
   p3Custom: {},
   p3Note: {},
   p4Answers: {},
   p4Custom: {},
   p4Note: {},
   p5: { avoid: '', expect: '', extra: '' },
   povEnabled: true,
   bandFreq: '偶爾出現——碰得到，但不多',
   stage2Loading: false,
   stage2Error: '',
   stage2Contradiction: '',
   stage2Questions: [],
   stage2Answers: {},
   stage2Custom: {},
   stage2Note: {},
   nickname: '',
   nicknameCustom: '',
   nicknameNote: '',
   stage3Loading: false,
   stage3Error: '',
   stage3World: '',
   stage3Engine: '',
   showAdjustBox: false,
   adjustText: '',
   transitActive: false,
   transitTarget: '',
   transitError: '',
   lastAdjustNote: '',
   stage2Seq: 0,
   stage3Seq: 0,
   staleNotice: '',
   adaptLoading: false,
   adaptConfirmOpen: false,
   adaptError: '',
   adaptDone: false,
   adaptExpandedChars: {},
   adaptWbCheck: {},
   adaptWbEnabled: {},
   adaptWbCheckOk: true
 };
}

/* ---------- 初始化草稿：自動暫存在 localStorage，離開再回來不會丟資料 ---------- */
const INIT_DRAFT_STORAGE_KEY = 'mayday_sim_init_draft_v1';
let initDraftSuppressed = false;

function cleanInitSnapshot(ini) {
  if (!ini || typeof ini !== 'object') return null;
  const copy = clone(ini);
  // 生成中的暫時狀態不存，否則回來會卡在轉場畫面
  delete copy.stage2Loading;
  delete copy.stage3Loading;
  delete copy.stage2Error;
  delete copy.stage3Error;
  delete copy.adaptLoading;
  delete copy.adaptConfirmOpen;
  delete copy.adaptError;
  delete copy.adaptExpandedChars;
  delete copy.adaptWbCheck;
  delete copy.adaptWbEnabled;
  delete copy.adaptWbCheckOk;
  delete copy.transitActive;
  delete copy.transitTarget;
  delete copy.transitError;
  return copy;
}

function saveInitDraft() {
  if (initDraftSuppressed) return;
  try {
    if (!window.localStorage || !state || !state.init) return;
    const copy = cleanInitSnapshot(state.init);
    if (!copy) return;
    if (state.init.adaptConfirmOpen && state.init.adaptDone) {
      copy.adaptConfirmOpen = true;
      copy.adaptWbCheck = clone(state.init.adaptWbCheck || {});
      copy.adaptWbEnabled = clone(state.init.adaptWbEnabled || {});
      copy.adaptWbCheckOk = state.init.adaptWbCheckOk !== false;
    }
    localStorage.setItem(INIT_DRAFT_STORAGE_KEY, JSON.stringify(copy));
  } catch (e) { /* 草稿寫不進去不影響正式存檔 */ }
}

function buildInitDraftFromSaved(saved, scriptId, protagIds) {
  const fresh = defaultInitDraft(scriptId, protagIds);
  if (!saved || typeof saved !== 'object') return fresh;
  if (saved.scriptId && saved.scriptId !== fresh.scriptId) return fresh;

  const merged = Object.assign({}, fresh, clone(saved));
  merged.scriptId = fresh.scriptId;
  merged.stage = Math.min(3, Math.max(1, Number(merged.stage) || 1));
  merged.step = Math.min(5, Math.max(1, Number(merged.step) || 1));
  merged.protagonistIds = (Array.isArray(merged.protagonistIds) ? merged.protagonistIds : fresh.protagonistIds)
    .filter(function (id) { return !!id && !isLockedProtag(id); });
  if (!merged.protagonistIds.length) merged.protagonistIds = fresh.protagonistIds;
  merged.p3Answers = (merged.p3Answers && typeof merged.p3Answers === 'object') ? merged.p3Answers : {};
  merged.p3Custom = (merged.p3Custom && typeof merged.p3Custom === 'object') ? merged.p3Custom : {};
  merged.p3Note = (merged.p3Note && typeof merged.p3Note === 'object') ? merged.p3Note : {};
  merged.p4Answers = (merged.p4Answers && typeof merged.p4Answers === 'object') ? merged.p4Answers : {};
  merged.p4Custom = (merged.p4Custom && typeof merged.p4Custom === 'object') ? merged.p4Custom : {};
  merged.p4Note = (merged.p4Note && typeof merged.p4Note === 'object') ? merged.p4Note : {};
  merged.p5 = Object.assign({ avoid: '', expect: '', extra: '' }, (merged.p5 && typeof merged.p5 === 'object') ? merged.p5 : {});
  merged.stage2Questions = Array.isArray(merged.stage2Questions) ? merged.stage2Questions : [];
  merged.stage2Answers = (merged.stage2Answers && typeof merged.stage2Answers === 'object') ? merged.stage2Answers : {};
  merged.stage2Custom = (merged.stage2Custom && typeof merged.stage2Custom === 'object') ? merged.stage2Custom : {};
  merged.stage2Note = (merged.stage2Note && typeof merged.stage2Note === 'object') ? merged.stage2Note : {};
  merged.nickname = typeof merged.nickname === 'string' ? merged.nickname : '';
  merged.nicknameCustom = typeof merged.nicknameCustom === 'string' ? merged.nicknameCustom : '';
  merged.nicknameNote = typeof merged.nicknameNote === 'string' ? merged.nicknameNote : '';
  if (merged.nicknameCustom.trim() && merged.nickname !== '自定義') {
    merged.nickname = '自定義';
  }
  merged.stage2Contradiction = typeof merged.stage2Contradiction === 'string' ? merged.stage2Contradiction : '';
  merged.stage2Loading = false;
  merged.stage2Error = '';
  merged.stage3Loading = false;
  merged.stage3Error = '';
  merged.adaptLoading = false;
  merged.adaptConfirmOpen = false;
  merged.adaptError = '';
  merged.adaptExpandedChars = {};
  merged.adaptWbCheck = {};
  merged.adaptWbEnabled = {};
  merged.adaptWbCheckOk = true;
  merged.transitActive = false;
  merged.transitTarget = '';
  merged.transitError = '';
  return merged;
}

function loadInitDraft(scriptId, protagIds) {
  const fresh = defaultInitDraft(scriptId, protagIds);
  let saved = null;
  try {
    if (!window.localStorage) return fresh;
    const raw = localStorage.getItem(INIT_DRAFT_STORAGE_KEY);
    if (!raw) return fresh;
    saved = JSON.parse(raw);
  } catch (e) { return fresh; }
  const merged = buildInitDraftFromSaved(saved, scriptId, protagIds);
  if (saved && typeof saved === 'object' && (!saved.scriptId || saved.scriptId === merged.scriptId) && saved.adaptConfirmOpen && saved.adaptDone) {
    merged.stage = 4;
    merged.adaptConfirmOpen = true;
    merged.adaptDone = true;
    merged.adaptWbCheck = (saved.adaptWbCheck && typeof saved.adaptWbCheck === 'object') ? clone(saved.adaptWbCheck) : {};
    merged.adaptWbEnabled = (saved.adaptWbEnabled && typeof saved.adaptWbEnabled === 'object') ? clone(saved.adaptWbEnabled) : {};
    merged.adaptWbCheckOk = saved.adaptWbCheckOk !== false;
  }
  return merged;
}

function clearInitDraft() {
  try { if (window.localStorage) localStorage.removeItem(INIT_DRAFT_STORAGE_KEY); } catch (e) { /* ignore */ }
}

function invalidateInitDownstream(fromStage, reason) {
  const ini = state.init;
  if (!ini) return;
  const notes = [];
  if (fromStage <= 1) {
    const had = !!((ini.stage2Questions && ini.stage2Questions.length) || (ini.stage2Answers && Object.keys(ini.stage2Answers).length));
    ini.stage2Questions = [];
    ini.stage2Answers = {};
    ini.stage2Custom = {};
    ini.stage2Note = {};
    ini.stage2Contradiction = '';
    ini.stage2Error = '';
    ini.stage2Loading = false;
    ini.stage2Seq = (ini.stage2Seq || 0) + 1;
    if (had) notes.push('第二階段問題與答案');
  }
  if (fromStage <= 2) {
    const had3 = !!(ini.stage3World || ini.stage3Engine);
    ini.stage3World = '';
    ini.stage3Engine = '';
    ini.stage3Loading = false;
    ini.stage3Error = '';
    ini.stage3Seq = (ini.stage3Seq || 0) + 1;
    ini.showAdjustBox = false;
    ini.adjustText = '';
    ini.transitActive = false;
    if (had3) notes.push('第三階段世界觀與引擎');
  }
  ini.staleNotice = notes.length
    ? '已因「' + (reason || '上游設定') + '」變更，自動清除並需要重新生成：' + notes.join('、') + '。'
    : '';
}

const saved = await loadSaved();

const state = Object.assign({
  simulatorTitle: '五月天｜戀愛模擬器',
  titleManual: false,
  scripts: clone(DEFAULTS.scripts),
  activeScriptId: (saved && saved.activeScriptId) ? saved.activeScriptId : null,
  activeProtagonistIds: clone(DEFAULTS.activeProtagonistIds),
  showPov: true,
  lightTheme: false,
  apiProfiles: clone(DEFAULTS.apiProfiles),
  activeApiId: DEFAULTS.apiProfiles[0] ? DEFAULTS.apiProfiles[0].id : '',
  worldbooks: clone(DEFAULTS.worldbooks),
  styleExcerpts: clone(DEFAULTS.styleExcerpts || BUILTIN_STYLE_EXCERPTS),
  styleInjectMode: 'anchor3',
  styleEnabledAt: {},
  characters: clone(DEFAULTS.characters),
  meta: clone(DEFAULTS.meta),
  nowState: clone(DEFAULTS.nowState),
  nowValues: {},
  storyEngine: '',
  initSummary: '',
  runInitAnswers: null,
  charNow: {},
  storySummary: clone(DEFAULTS.storySummary),
  turns: clone(DEFAULTS.turns),
  saves: [],
  choices: clone(CHOICES)
}, saved || {}, {
  view: 'home',
  allSavesScriptFilter: 'all',
  settingsPage: 'menu',
  wbPage: 1,
  activeWbId: (saved && saved.activeWbId) || DEFAULTS.worldbooks[0].id,
  activeEntryId: '',
  stylePage: 1,
  activeStyleId: '',
  styleNewOpen: false,
  styleNewDraft: { title: '', content: '', requireScript: '', note: '' },
  sidebarOpen: false,
  sidebarPage: 'menu', // 'menu' | 'state' | 'characters' | 'char-detail' | 'saves' | 'summary' | 'summary-detail'
  apiPickOpen: false, // 本局選單的 API 來源快速切換（純畫面狀態，不進存檔）
  activeCharId: '',
  activeSummaryId: '',
  activeBatchId: '',
  charNowOpen: {},
  searchOpen: false,
  searchQuery: '',
  modelList: [],
  modelListFor: '',
  // 模型清單下拉：是否打開、搜尋字（純畫面狀態，不進存檔）
  modelPickOpen: false,
  modelQuery: '',
  isFetchingModels: false,
  apiTest: null, // { profileId, status: 'testing'|'ok'|'err', text }（純畫面狀態，不進存檔）
  searchScope: 'all', // 'all' | 'narrative' | 'chat' | 'pov'
  exitModalOpen: false,
  confirmKind: '',
  confirmScriptId: '',
  confirmReroll: null,
  confirmPayload: null,
  saveFilter: 'all',
  saveImportConflict: null,
  nowModalOpen: false,
  charStatusModalOpen: false,
  choicesExpanded: true,
  choicesAutoSuppressed: false,
  selectedChoiceKeys: [],
  editingTitle: false,
  editingChoiceIdx: -1,
  choiceEditDraft: { turnId: null, tag: '', text: '', aiNotes: [] },
  editingNowState: false,
  editingSummary: false,
  freeText: '',
  sidebarDirty: false,
  isGenerating: false,
  unreadTurnRound: 0,
  isSummarizing: false,
  showApiKey: false,
  // 「編輯選中來源參數」展開的是哪一個來源（純畫面狀態，不進存檔）；
  // apiEditOpen 管是否展開，apiEditId 管展開的是哪一張。兩者都和「使用中」的 activeApiId 分開。
  apiEditOpen: false,
  apiEditId: '',
  // null = 還沒手動切換過（沒有任何來源時預設展開，已有來源時預設收合）
  apiTutorialOpen: null,
  apiTutorialTab: 'official',
  addingScript: false,
  editingScriptId: '',
  scriptNowTab: 'global',
  scriptEditOpen: { system: false, opening: true, player: true, story: false, now: false },
  newScriptDraft: { title: '', shortDesc: '', quote: '' },
  txtImport: null,
  txtImportMode: 'paste',
  txtImportOpen: false,
  saveBrowserScriptId: '',
  txtPasteDraft: { name: '', text: '' },
  init: loadInitDraft(
    (saved && saved.activeScriptId) || DEFAULTS.activeScriptId,
    (saved && saved.activeProtagonistIds) || DEFAULTS.activeProtagonistIds
  )
});

/* ---------- 「告訴 AI」：玩家給 AI 的額外指示（不是主角台詞／行動） ----------
   這是純 UI 狀態，不寫進存檔、不寫進對話；只有送出回合時才會組成獨立區塊。 */
const AI_NOTE_STORAGE_KEY = 'mayday_sim_ai_note_v1';
function newAiNoteId() {
  return 'note_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}
function normalizeAiNoteEntries(rawEntries) {
  if (!Array.isArray(rawEntries)) return [];
  return rawEntries.map(function (e) {
    if (!e || typeof e.text !== 'string' || !e.text.trim()) return null;
    const mode = e.mode === 'always' ? 'always' : 'once';
    return {
      id: e.id ? String(e.id) : newAiNoteId(),
      text: e.text.trim(),
      mode: mode,
      addedThisRound: mode === 'once' ? true : e.addedThisRound === true
    };
  }).filter(Boolean);
}
function readAiNoteState() {
  const fallback = {
    entries: [],
    draftText: '',
    draftMode: 'once',
    editText: '',
    editMode: 'once',
    editingId: '',
    open: false
  };
  try {
    const raw = window.localStorage ? localStorage.getItem(AI_NOTE_STORAGE_KEY) : '';
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    const rawEntries = Array.isArray(data) ? data : (data && Array.isArray(data.entries) ? data.entries : null);
    let entries = normalizeAiNoteEntries(rawEntries);
    // 舊版只存單一則 { text, mode }，載入時自動轉成一筆指示。
    if (!entries.length && data && !Array.isArray(data) && typeof data.text === 'string' && data.text.trim()) {
      entries = [{
        id: newAiNoteId(),
        text: data.text.trim(),
        mode: data.mode === 'always' ? 'always' : 'once'
      }];
    }
    fallback.entries = entries;
    return fallback;
  } catch (e) {
    return fallback;
  }
}
function saveAiNoteState() {
  try {
    if (!window.localStorage) return;
    localStorage.setItem(AI_NOTE_STORAGE_KEY, JSON.stringify(
      (aiNoteState.entries || []).map(function (e) {
        const mode = e.mode === 'always' ? 'always' : 'once';
        return {
          id: e.id,
          text: e.text,
          mode: mode,
          addedThisRound: mode === 'once' ? true : e.addedThisRound === true
        };
      })
    ));
  } catch (e) { /* 本機儲存不可用時，至少本次遊戲內仍可使用 */ }
}
const aiNoteState = readAiNoteState();

/* ---------- by77 已併入「敘事功法｜常駐」：舊存檔停用原書，避免重複注入 ---------- */
(function retireBuiltinBy77(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (b && (b.id === BUILTIN_BY77_BOOK.id || String(b.title || '').indexOf('綜合肘擊八股') >= 0)) b.enabled = false;
    });
  } catch (e) {}
})();

/* ---------- 內建「敘事功法｜常駐」與「五月天素材｜常駐」：舊存檔自動升級 ---------- */
(function ensureNarrativeAndMaterialBooks(){
  try {
    if (!Array.isArray(state.worldbooks)) state.worldbooks = [];
    state.worldbooks = state.worldbooks.filter(function (b) {
      return !b || (b.id !== 'wb_narrative_constant' && String(b.title || '').indexOf('敘事工法｜常駐') < 0);
    });
    var hasCraft = state.worldbooks.some(function (b) { return b && b.id === BUILTIN_NARRATIVE_CRAFT_BOOK.id; });
    if (!hasCraft) state.worldbooks.push(clone(BUILTIN_NARRATIVE_CRAFT_BOOK));
    var hasLanguage = state.worldbooks.some(function (b) { return b && b.id === BUILTIN_LANGUAGE_BOOK.id; });
    if (!hasLanguage) state.worldbooks.push(clone(BUILTIN_LANGUAGE_BOOK));
    var hasMaterial = state.worldbooks.some(function (b) { return b && b.id === BUILTIN_MAYDAY_MATERIAL_BOOK.id; });
    if (!hasMaterial) state.worldbooks.push(clone(BUILTIN_MAYDAY_MATERIAL_BOOK));
  } catch (e) {}
})();

/* ---------- 預設劇本種子：舊存檔自動補掛霍格華茲／淫追（只補一次） ---------- */
(function seedPresetScriptsOnce(){
  try {
    if ((state.presetSeed || 0) >= 231) return;
    const haveScript = {};
    (state.scripts || []).forEach(function (s) { if (s && s.id) haveScript[s.id] = 1; });
    [BUILTIN_HOGWARTS_SCRIPT, BUILTIN_YINZHUI_SCRIPT].forEach(function (sc) {
      if (sc && !haveScript[sc.id]) state.scripts.push(clone(sc));
    });
    const haveBook = {};
    (state.worldbooks || []).forEach(function (b) { if (b && b.id) haveBook[b.id] = 1; });
    if (!haveBook[BUILTIN_YINZHUI_BOOK.id]) state.worldbooks.push(clone(BUILTIN_YINZHUI_BOOK));
    state.presetSeed = 231;
  } catch (e) {}
})();

/* ---------- 內建世界書：去除重複標題、粗體與非主角角色書 ---------- */
function compactBuiltinWorldbooks() {
  try {
    var builtinIds = {
      wb_ashin_char: 1, wb_mayday_world: 1, wb_mayday_bond: 1, wb_ashin_romance: 1,
      wb_monster_char: 1, wb_monster_romance: 1,
      wb_narrative_craft: 1, wb_language_standard: 1, wb_mayday_material: 1
    };
    function normText(value) {
      return String(value == null ? '' : value)
        .replace(/\s+/g, '')
        .replace(/[「」『』【】（）()：:、，,。.!！?？\-—／/]/g, '')
        .toLowerCase();
    }
    function cleanContent(title, content) {
      var text = String(content == null ? '' : content).trim();
      var normalizedTitle = normText(title);
      if (!normalizedTitle) return text.replace(/\*\*/g, '').trim();

      var m = text.match(/^\*\*(.+?)\*\*\s*[：:]?\s*/);
      if (m) {
        var heading = normText(m[1]);
        if (heading && (heading === normalizedTitle || heading.indexOf(normalizedTitle) >= 0 || normalizedTitle.indexOf(heading) >= 0)) {
          text = text.slice(m[0].length);
        }
      }

      m = text.match(/^【(.+?)】\s*/);
      if (m && normText(m[1]) === normalizedTitle) text = text.slice(m[0].length);

      var escaped = String(title).replace(/[\-\[\]\/\{\}\(\)\*\+\?\.\\\^\$\|]/g, '\\$&');
      var titlePrefix = new RegExp('^' + escaped + '(?:\\s*[：:]\\s*|\\s+|\\n)');
      if (titlePrefix.test(text)) text = text.replace(titlePrefix, '');

      return text.replace(/\*\*/g, '').trim();
    }

    (state.worldbooks || []).forEach(function (book) {
      if (!book || !builtinIds[book.id]) return;
      if (book.id === 'wb_ashin_char') book.requireProtag = 'char_ashin';
      if (book.id === 'wb_monster_char') book.requireProtag = 'char_monster';
      (book.entries || []).forEach(function (entry) {
        if (!entry) return;
        if (book.id === 'wb_ashin_char' && entry.id === 'be_110') {
          entry.title = '不強迫她進入語境';
          entry.content = '他知道女主進不去那個語境。他不要求你進去，也不讓你因此被擋在外面。';
        }
        if (book.id === 'wb_monster_char' && entry.id === 'me_84') {
          entry.title = '不強迫你進入語境';
          entry.content = '他知道你進不去那個語境。他不要求你進去，也不讓你因此被擋在外面。';
        }
        var title = String(entry.title || '').trim();
        var content = String(entry.content || '').trim();
        if (content) entry.content = cleanContent(title, content);
        var description = String(entry.description || '').trim();
        if (description && (description === title || normText(description) === normText(title))) entry.description = '';
      });
    });
  } catch (e) {}
}
compactBuiltinWorldbooks();

/* ---------- 內建「敘事功法」高密度壓縮版：舊存檔自動升級 ---------- */
(function upgradeNarrativeCraftBook(){
  try {
    if (!Array.isArray(state.worldbooks)) return;
    var idx = -1;
    for (var i = 0; i < state.worldbooks.length; i++) {
      if (state.worldbooks[i] && state.worldbooks[i].id === BUILTIN_NARRATIVE_CRAFT_BOOK.id) { idx = i; break; }
    }
    if (idx < 0) return;
    var cur = state.worldbooks[idx];
    var first = cur && Array.isArray(cur.entries) && cur.entries[0] ? String(cur.entries[0].content || '') : '';
    if (first.indexOf('本規則書是通用敘事工法') === 0) {
      state.worldbooks[idx] = clone(BUILTIN_NARRATIVE_CRAFT_BOOK);
    }
  } catch (e) {}
})();
/* ---------- v2.09：舊存檔補掛（語言規範 lg_07、敘述授權、角色增量） ---------- */
/* ---------- 世界書補丁文字：內容在 data.js（AIRP.PATCHES），這裡只取用 ---------- */
const PATCHES = AIRP.PATCHES;
const V209_MONSTER_EXTRA = PATCHES.V209_MONSTER_EXTRA;
const V209_MASA_EXTRA = PATCHES.V209_MASA_EXTRA;
(function upgradeV209(){
  try {
    if (Array.isArray(state.worldbooks)) {
      for (var i = 0; i < state.worldbooks.length; i++) {
        var b = state.worldbooks[i];
        if (!b || b.id !== BUILTIN_LANGUAGE_BOOK.id || !Array.isArray(b.entries)) continue;
        var hasLg07 = b.entries.some(function (en) { return en && en.id === "lg_07"; });
        if (!hasLg07) {
          var src7 = BUILTIN_LANGUAGE_BOOK.entries.filter(function (en) { return en && en.id === "lg_07"; })[0];
          if (src7) b.entries.push(clone(src7));
        }
        b.entries.forEach(function (en) {
          if (!en) return;
          if (en.id === "lg_00" && String(en.content).indexOf("敘述不是書面語") < 0) {
            en.content = String(en.content)
              .replace("對話一律使用台灣中文", "對話與敘述一律使用台灣中文")
              .replace("禁用中國大陸用語。", "禁用中國大陸用語。\n敘述不是書面語：旁白也要像人在現場講話，不是小說旁白在念稿。");
          }
          if (en.id === "lg_01" && String(en.content).indexOf("敘述也可以自然出現") < 0) {
            en.content = String(en.content).replace("語助詞以對話為主，敘述適量；", "語助詞以對話為主；敘述也可以自然出現（每段最多一個），但不要為了口語硬塞。");
          }
        });
      }
    }
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile) return;
      if (c.id === "char_monster" && String(c.profile.background || "").indexOf("【生活條件｜固定設定】") < 0) {
        c.profile.background = String(c.profile.background || "") + V209_MONSTER_EXTRA;
      }
      if (c.id === "char_masa" && String(c.profile.personality || "").indexOf("抓對話裡的漏洞") < 0) {
        c.profile.personality = String(c.profile.personality || "") + V209_MASA_EXTRA;
      }
    });
  } catch (e) {}
})();
/* ---------- v2.10：舊存檔補掛（mm_11 生日、阿信語體修正） ---------- */
(function upgradeV210(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || b.id !== BUILTIN_MAYDAY_MATERIAL_BOOK.id || !Array.isArray(b.entries)) return;
      var has = b.entries.some(function (en) { return en && en.id === "mm_11"; });
      if (has) return;
      var src = BUILTIN_MAYDAY_MATERIAL_BOOK.entries.filter(function (en) { return en && en.id === "mm_11"; })[0];
      if (src) b.entries.push(clone(src));
    });
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile || c.id !== "char_ashin") return;
      var sp = String(c.profile.speech || "");
      if (sp.indexOf("零 emoji、不撒嬌") < 0) return;
      sp = sp.replace("對象決定語體：對熟人——話變少、變冷、垃圾話、爛梗，零 emoji、不撒嬌；對公開場合——輕、短、一行一句、排過版，把陳述改成問句，金句只留一句。", "對象決定語體：\n・對團員（極熟）：垃圾話、爛梗、互虧照來；話不一定少，也會撒嬌、賴、裝可憐。「冷」只出現在不熟、低氣壓或真的忙的時候。\n・對女朋友：短、碎、幾乎不用句號；黏、賴、撒嬌、討拍都正常，會用「餒」「喔」「啦」收尾，emoji 0–1 個。\n・對公開場合：輕、短、一行一句、排過版，把陳述改成問句，金句只留一句。");
      sp = sp.replace("不用聊天軟體內建貼圖；", "不用聊天軟體內建貼圖；表情用 emoji／顏文字（發文或輕鬆場合一兩個，私訊 0–1 個，不當句尾標點）；");
      c.profile.speech = sp;
    });
  } catch (e) {}
})();
/* ---------- v2.11：舊存檔補掛（阿信三聲道、怪獸兩條、ncd_09、mm_07、rom_6/mrom_6） ---------- */
(function upgradeV211(){
  try {
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile) return;
      if (c.id === "char_ashin") {
        var sp = String(c.profile.speech || "");
        sp = sp.replace("・對女朋友：短、碎、幾乎不用句號；黏、賴、撒嬌、討拍都正常，會用「餒」「喔」「啦」收尾，emoji 0–1 個。", "・對女朋友（私聊）：軟、碎、連發，一句一則；黏、賴、撒嬌、討拍都正常，句尾「餒」「喔」「啦」。emoji 每 4–5 句一個、整串最多一個；顏文字一則一組，不與 emoji 同則。");
        sp = sp.replace("低氣壓或真的忙的時候。", "低氣壓或真的忙的時候；這裡零 emoji、零顏文字。");
        sp = sp.replace("・對公開場合：輕、短、一行一句、排過版，把陳述改成問句，金句只留一句。", "・對公開場合（貼文、頻道）：輕、短、一行一句、排過版，把陳述改成問句，金句只留一句；emoji 每 4–5 句一個。");
        sp = sp.replace("不用聊天軟體內建貼圖；表情用 emoji／顏文字（發文或輕鬆場合一兩個，私訊 0–1 個，不當句尾標點）；", "不用聊天軟體內建貼圖；");
        if (sp.indexOf("emoji／顏文字只出現在台詞與訊息") < 0) {
          sp += "\nemoji／顏文字只出現在台詞與訊息（含 <chat>）；正文與【視角】不用。禁用內建貼圖、梗圖、動圖。\n感情題笨拙：被問「你愛我嗎」會愣一下、反問或拿玩笑擋，最後才笨笨地給一句真的；但行動不會只等。";
        }
        c.profile.speech = sp;
      }
      if (c.id === "char_monster") {
        if (String(c.profile.personality || "").indexOf("孩子王：") < 0) {
          c.profile.personality = String(c.profile.personality || "") + "\n孩子王：不是熱場王，是帶頭把事做了的那個。小孩自然黏他，一群人自然跟著他；靠的不是嗓門，是先撐住、先扛住、最後還站著。";
        }
        if (String(c.profile.speech || "").indexOf("投票啦") < 0) {
          c.profile.speech = String(c.profile.speech || "") + "\n日常決策：意見分歧不愛辯，「投票啦」「隨便啦，先做再說」；不拘小節，但該做的會做完。";
        }
      }
    });
    (state.worldbooks || []).forEach(function (b) {
      if (!b || !Array.isArray(b.entries)) return;
      function pushFrom(src, id) {
        if (!src || !Array.isArray(src.entries)) return;
        if (b.entries.some(function (x) { return x && x.id === id; })) return;
        var srcEntry = src.entries.filter(function (x) { return x && x.id === id; })[0];
        if (srcEntry) b.entries.push(clone(srcEntry));
      }
      if (b.id === "wb_narrative_craft") pushFrom(BUILTIN_NARRATIVE_CRAFT_BOOK, "ncd_09");
      if (b.id === "wb_ashin_romance") pushFrom(BUILTIN_ROMANCE_BOOK, "rom_6");
      if (b.id === "wb_monster_romance") pushFrom(BUILTIN_MONSTER_ROMANCE_BOOK, "mrom_6");
      if (b.id === "wb_mayday_material") {
        var m7 = b.entries.filter(function (x) { return x && x.id === "mm_07"; })[0];
        if (m7 && String(m7.content || "").indexOf("本名只用於吐槽") < 0) {
          m7.content = String(m7.content || "") + "\n本名只用於吐槽、點名或認真（陳信宏、溫尚翊、蔡昇晏、石錦航、劉諺明）；平常一律藝名。";
        }
      }
    });
  } catch (e) {}
})();
/* ---------- v2.13：舊存檔補掛（稱呼表改雙向、lg_08、角色檔人稱） ---------- */
const V213_NEW_ROM = PATCHES.V213_NEW_ROM;
const V213_NEW_MROM = PATCHES.V213_NEW_MROM;
const V213_PAIRS = PATCHES.V213_PAIRS;
(function upgradeV213(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || !Array.isArray(b.entries)) return;
      if (b.id === "wb_language_standard" && !b.entries.some(function (e) { return e && e.id === "lg_08"; })) {
        var s8 = BUILTIN_LANGUAGE_BOOK.entries.filter(function (e) { return e && e.id === "lg_08"; })[0];
        if (s8) b.entries.push(clone(s8));
      }
      if (b.id === "wb_ashin_romance") {
        var r5 = b.entries.filter(function (e) { return e && e.id === "rom_5"; })[0];
        if (r5) {
          var rs = String(r5.content || "");
          var ri = rs.indexOf("**稱呼表**");
          if (ri >= 0 && rs.indexOf("**他怎麼叫妳**") < 0) {
            var rj = rs.indexOf("「哥哥」。", ri);
            if (rj >= 0) { rj += "「哥哥」。".length; r5.content = rs.slice(0, ri) + V213_NEW_ROM + rs.slice(rj); }
          }
        }
      }
      if (b.id === "wb_monster_romance") {
        var m5 = b.entries.filter(function (e) { return e && e.id === "mrom_5"; })[0];
        if (m5) {
          var ms = String(m5.content || "");
          var mi = ms.indexOf("**稱呼表：**");
          if (mi >= 0 && ms.indexOf("**他怎麼叫妳**") < 0) {
            var mj = ms.indexOf("那是最明顯的訊號。", mi);
            if (mj >= 0) { mj += "那是最明顯的訊號。".length; m5.content = ms.slice(0, mi) + V213_NEW_MROM + ms.slice(mj); }
          }
        }
      }
    });
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile) return;
      Object.keys(c.profile).forEach(function (k) {
        var v = String(c.profile[k] || "");
        var changed = false;
        V213_PAIRS.forEach(function (p) {
          if (v.indexOf(p[0]) >= 0) { v = v.split(p[0]).join(p[1]); changed = true; }
        });
        if (changed) c.profile[k] = v;
      });
    });
  } catch (e) {}
})();
/* ---------- v2.14：舊存檔補掛 lg_08 通用禁止稱呼 ---------- */
// 與 V215_BLOCK 是同一段文字（稽核 DUP-06）：只留一份，這裡補回它原本的前導換行
const V214_TITLE_BAN = '\n' + PATCHES.V215_BLOCK;
(function upgradeV214(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || !Array.isArray(b.entries)) return;
      var e8 = b.entries.filter(function (x) { return x && x.id === "lg_08"; })[0];
      if (!e8) return;
      if (String(e8.content || "").indexOf("通用禁止稱呼") >= 0) return;
      e8.content = String(e8.content || "") + "\n" + V214_TITLE_BAN;
    });
  } catch (e) {}
})();
/* ---------- v2.15：舊存檔補掛（單叫名字全面禁用） ---------- */
const V215_BLOCK = PATCHES.V215_BLOCK;
const V215_A1 = PATCHES.V215_A1;
const V215_A2 = PATCHES.V215_A2;
(function upgradeV215(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || !Array.isArray(b.entries)) return;
      b.entries.forEach(function (e) {
        if (!e || !e.content) return;
        var c = String(e.content);
        if (e.id === "lg_08") {
          if (c.indexOf("沒有人這樣喊") >= 0) return;
          var st = c.indexOf("【通用禁止稱呼｜誰能叫什麼】");
          if (st < 0) { e.content = c + "\n" + V215_BLOCK; return; }
          var en = c.indexOf("→ ✅「怪獸哥，車到了。」", st);
          if (en >= 0) { en += "→ ✅「怪獸哥，車到了。」".length; e.content = c.slice(0, st) + V215_BLOCK + c.slice(en); }
        }
        if (e.id === "rom_5" || e.id === "be_x1") {
          if (c.indexOf("不叫「信宏」") < 0 && c.indexOf(V215_A1) >= 0) e.content = c.replace(V215_A1, V215_A1 + "不叫「信宏」——沒有人這樣喊。");
        }
        if (e.id === "mrom_5") {
          if (c.indexOf("不叫「尚翊」") < 0 && c.indexOf(V215_A2) >= 0) e.content = c.replace(V215_A2, V215_A2 + "不叫「尚翊」——沒有人這樣喊。");
        }
      });
    });
  } catch (err) {}
})();
/* ---------- v2.16：舊存檔補掛 mm_12 五月天是底線 ---------- */
(function upgradeV216(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || b.id !== BUILTIN_MAYDAY_MATERIAL_BOOK.id || !Array.isArray(b.entries)) return;
      if (b.entries.some(function (e) { return e && e.id === "mm_12"; })) return;
      var src = BUILTIN_MAYDAY_MATERIAL_BOOK.entries.filter(function (e) { return e && e.id === "mm_12"; })[0];
      if (src) b.entries.push(clone(src));
    });
  } catch (e) {}
})();
/* ---------- v2.17：舊存檔補掛 mm_12 音樂夢想與粉絲 ---------- */
const V217_FANS = PATCHES.V217_FANS;
(function upgradeV217(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || b.id !== BUILTIN_MAYDAY_MATERIAL_BOOK.id || !Array.isArray(b.entries)) return;
      var e = b.entries.filter(function (x) { return x && x.id === "mm_12"; })[0];
      if (!e) return;
      if (String(e.content || "").indexOf("音樂夢想與粉絲") >= 0) return;
      e.content = String(e.content || "") + "\n\n" + V217_FANS;
      e.title = "五月天｜底線、夢想與粉絲（全員共通）";
    });
  } catch (e) {}
})();
/* ---------- v2.18：舊存檔補掛（手燈→熒光棒、台上不談私事） ---------- */
const V218_BULLET = PATCHES.V218_BULLET;
(function upgradeV218(){
  try {
    function fix(v) { if (typeof v !== "string") return v; return v.split("手燈").join("熒光棒").split("盞熒光棒").join("支熒光棒"); }
    (state.worldbooks || []).forEach(function (b) {
      if (!b) return;
      b.title = fix(b.title); b.description = fix(b.description);
      (b.entries || []).forEach(function (e) {
        if (!e) return;
        e.title = fix(e.title); e.description = fix(e.description); e.content = fix(e.content);
      });
    });
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile) return;
      Object.keys(c.profile).forEach(function (k) { c.profile[k] = fix(c.profile[k]); });
    });
    (state.worldbooks || []).forEach(function (b) {
      if (!b || b.id !== BUILTIN_MAYDAY_MATERIAL_BOOK.id || !Array.isArray(b.entries)) return;
      var e = b.entries.filter(function (x) { return x && x.id === "mm_12"; })[0];
      if (e && String(e.content || "").indexOf("台上不談私事") < 0) e.content = String(e.content || "") + "\n" + V218_BULLET;
    });
  } catch (err) {}
})();
/* 把一段文字裡的舊字串換成新字串（pairs = [[舊, 新], …]）
   舊存檔升級的補丁全部共用這一份（稽核 DUP-05） */
function applyStringPairs(value, pairs) {
  if (typeof value !== 'string' || !value) return value;
  let s = value;
  (Array.isArray(pairs) ? pairs : []).forEach(function (p) {
    if (!p || p.length < 2) return;
    s = s.split(p[0]).join(p[1]);
  });
  return s;
}

/* ---------- v2.19：舊存檔去重（刪掉與常駐素材重複的字） ---------- */
const V219_PAIRS = PATCHES.V219_PAIRS;
(function upgradeV219(){
  try {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || !Array.isArray(b.entries)) return;
      b.entries = b.entries.filter(function (e) { return !(e && e.id === "bw_x1"); });
      b.entries.forEach(function (e) { if (e) { e.content = applyStringPairs(e.content, V219_PAIRS); } });
    });
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile) return;
      Object.keys(c.profile).forEach(function (k) { c.profile[k] = applyStringPairs(c.profile[k], V219_PAIRS); });
    });
  } catch (err) {}
})();
/* ---------- v2.20：舊存檔去重（生活細節摘要） ---------- */
const V220_PAIRS = PATCHES.V220_PAIRS;
(function upgradeV220(){
  try {
    (state.worldbooks || []).forEach(function (b) { if (!b || !Array.isArray(b.entries)) return; b.entries.forEach(function (e) { if (e) e.content = applyStringPairs(e.content, V220_PAIRS); }); });
  } catch (err) {}
})();
/* ---------- v2.21：舊存檔去重（停滯規則、身教引文） ---------- */
const V221_PAIRS = PATCHES.V221_PAIRS;
(function upgradeV221(){
  try {
    (state.worldbooks || []).forEach(function (b) { if (!b || !Array.isArray(b.entries)) return; b.entries.forEach(function (e) { if (e) e.content = applyStringPairs(e.content, V221_PAIRS); }); });
  } catch (err) {}
})();
/* ---------- v3.1.51：舊存檔同步「敘事風格｜常駐」新條文（以物喻情、結尾留白、防職場拖戲、NPC 規範） ---------- */
(function upgradeV3151(){
  try {
    const srcBook = BUILTIN_NARRATIVE_CRAFT_BOOK;
    if (!srcBook || !Array.isArray(srcBook.entries)) return;
    (state.worldbooks || []).forEach(function (b) {
      if (!b || b.id !== 'wb_narrative_craft' || !Array.isArray(b.entries)) return;
      const e2 = b.entries.find(function (x) { return x && x.id === 'ncd_02'; });
      if (e2 && String(e2.content || '').indexOf('禁用以物喻情：') < 0) {
        e2.content = String(e2.content || '').trim() +
          '\n禁用以物喻情：旁白與女主心聲禁用物品、景物、天候暗喻情緒（如水變冷暗喻心冷、天氣配心情）；描寫一律具體走動作、對話與感官細節。台詞、歌詞、公開發文不在此限。' +
          '\n結尾留白：停在動作、畫面或未說完的話；禁旁白總結（「他終於明白」「從此不一樣」），禁末句自我取消（「但他不敢確定」「他不知道」「他不能」把張力收回原狀）。';
      }
      const e3 = b.entries.find(function (x) { return x && x.id === 'ncd_03'; });
      if (e3 && String(e3.content || '').indexOf('防職場拖戲：') < 0) {
        const c3 = String(e3.content || '');
        const workplaceRule = '防職場拖戲：同一待辦或案子最多佔 2 回，第 3 回須換場、換人或跳時間（案子留背景）。除非劇本主軸或玩家要求，與劇情無關的工作或學業每次最多 1 回，沒有推進就直接跳時間。';
        e3.content = c3.indexOf('與劇情無關的工作／學業只作背景。') >= 0
          ? c3.replace('與劇情無關的工作／學業只作背景。', '') .trim() + '\n' + workplaceRule
          : c3.trim() + '\n' + workplaceRule;
      }
      if (!b.entries.some(function (x) { return x && x.id === 'ncd_04_npc'; })) {
        const srcNpc = srcBook.entries.find(function (x) { return x && x.id === 'ncd_04_npc'; });
        if (srcNpc) b.entries.push(clone(srcNpc));
      }
    });
  } catch (err) {}
})();

if (!Array.isArray(state.scripts) || !state.scripts.length) state.scripts = clone(DEFAULTS.scripts);
if (!Array.isArray(state.activeProtagonistIds)) state.activeProtagonistIds = ['char_monster'];
if (!Array.isArray(state.turns)) state.turns = saved ? [] : clone(DEFAULTS.turns);
if (!Array.isArray(state.choices)) state.choices = saved ? [] : clone(CHOICES);
if (!Array.isArray(state.saves)) state.saves = [];
if (!Array.isArray(state.worldbooks) || !state.worldbooks.length) state.worldbooks = clone(DEFAULTS.worldbooks);
if (!Array.isArray(state.apiProfiles)) state.apiProfiles = [];
/* 清掉舊版留下的空白預設來源（沒金鑰、沒模型、沒改過名字）→ API 一律回到「無」 */
state.apiProfiles = state.apiProfiles.filter(function (p) {
  if (!p || typeof p !== 'object') return false;
  const hasKey = String(p.apiKey || '').trim();
  const hasModel = String(p.model || '').trim();
  const hasBase = String(p.baseUrl || '').trim();
  const name = String(p.name || '').trim();
  if (p.custom) return true;
  if (hasKey) return true;
  if (/^(openai|deepseek|openai 相容|deepseek 相容|其他來源)$/i.test(name)) return false;
  if (!hasBase && /^api_(openai|deepseek|default|preset)/i.test(String(p.id || ''))) return false;
  return true;
});
if (!state.apiProfiles.some(function (p) { return p.id === state.activeApiId; })) {
  state.activeApiId = state.apiProfiles[0] ? state.apiProfiles[0].id : '';
}

/* ---------- 主線標題正規化：不再包含攻略角色名 ---------- */
(function normalizeSessionTitle(){
  try {
    if (!state.activeScriptId || state.titleManual) return;
    const sc = (state.scripts || []).find(function (s) { return s.id === state.activeScriptId; });
    if (!sc) return;
    const cur = String(state.simulatorTitle || '');
    if (!cur || /^五月天.*｜/.test(cur)) {
      state.simulatorTitle = buildSessionTitle(sc.title);
    }
  } catch (e) {}
})();

/* ---------- API 來源類型正規化：openai / deepseek / custom ---------- */
(function normalizeApiProviders(){
  (state.apiProfiles || []).forEach(function (p) {
    if (!p.provider) {
      var b = String(p.baseUrl || '').toLowerCase();
      p.provider = b.indexOf('deepseek') >= 0 ? 'deepseek' : (b.indexOf('openai') >= 0 ? 'openai' : 'custom');
    }
    if (p.provider === 'openai' && p.name === '預設 OpenAI 來源') p.name = 'OpenAI';
    if (p.provider === 'deepseek' && p.name === '備用代理 / DeepSeek') p.name = 'DeepSeek';
  });
})();
if (!Array.isArray(state.characters) || !state.characters.length) state.characters = clone(DEFAULTS.characters);

/* ---------- 角色背景事實校正（出生地／學歷）：只換舊版留下的原文，不動其他手改內容 ---------- */
(function fixMaydayOrigins(){
  try {
    const pairs = [
      ['陳信宏，1975 年生，台北北投人；', '陳信宏，1975 年生，台北市北投區人；'],
      ['溫尚翊（怪獸），1976 年生，新竹人；', '溫尚翊（怪獸），1976 年生，新竹市人（客家人）；'],
      ['石錦航（石頭），1975 年生，台北人；', '石錦航（石頭），1975 年生，台北市人；'],
      ['蔡昇晏（瑪莎），1976 年生；五月天貝斯手。師大附中、政治大學（肄業）。', '蔡昇晏（瑪莎），1977 年生，高雄市人；五月天貝斯手。師大附中、輔仁大學社會系（肄業）。'],
      ['劉諺明（冠佑），1973 年生，台中東勢人；五月天鼓手。', '劉諺明（冠佑），1973 年生，苗栗市人（客家人），國光藝校畢業；五月天鼓手。']
    ];
    (state.characters || []).forEach(function (c) {
      if (!c || !c.profile) return;
      if (typeof c.profile.background === 'string') c.profile.background = applyStringPairs(c.profile.background, pairs);
    });
    (state.scripts || []).forEach(function (sc) {
      const cast = sc && sc.cast;
      if (!cast || !cast.members) return;
      Object.keys(cast.members).forEach(function (id) {
        const m = cast.members[id];
        if (m) m.background = applyStringPairs(m.background, pairs);
      });
    });
  } catch (e) {}
})();

/* ---------- 套用通用「戀愛模擬器」System Prompt：舊存檔自動升級 ---------- */
(function applyGenericRomancePrompt(){
  try {
    var def = (DEFAULTS.scripts || []).filter(function (s) { return s && s.id === 'sim_ashin'; })[0];
    var fallback = def && typeof def.systemPrompt === 'string' ? def.systemPrompt : '';
    if (!fallback.trim()) return;
    (state.scripts || []).forEach(function (s) {
      if (!s || s.id !== 'sim_ashin') return;
      var cur = typeof s.systemPrompt === 'string' ? s.systemPrompt.trim() : '';
      if (!cur || s.systemPrompt.indexOf('【一、身份與優先級】') === 0) {
        s.systemPrompt = fallback;
      }
    });
  } catch (e) {}
})();

/* ---------- 清除舊版「預覽主線」留下的假進度 ---------- */
if (saved && saved.previewDemo) {
  state.activeScriptId = null;
  state.turns = [];
  state.choices = clone(CHOICES);
  state.saves = [];
}
delete state.previewDemo;

const CHAR_PROFILE_FIELDS = [
  { key: 'appearance', label: '外貌與氣質', placeholder: '長相、身形、穿搭風格、給人的第一印象…' },
  { key: 'personality', label: '性格核心', placeholder: '表層態度與內在性格、面對壓力或在意的人時的反應…' },
  { key: 'speech', label: '說話風格與小習慣', placeholder: '語氣、口頭禪、傳訊息習慣、害羞或煩躁時的小動作…' },
  { key: 'habits', label: '喜好與生活習慣', placeholder: '作息、飲食偏好、興趣、討厭的事…' },
  { key: 'background', label: '背景與現況', placeholder: '職業、經歷、目前生活重心…' }
];

const NPC_NOW_FIELDS = [
  { key: 'relation', label: '與你的關係', placeholder: '目前怎麼看待／對待你…' },
  { key: 'doing', label: '在做什麼／接下來要做什麼', placeholder: '手邊正在忙的事或接下來的行程…' },
  { key: 'thought', label: '內心想法', placeholder: '當下的情緒與沒說出口的獨白…' },
  { key: 'knowledge', label: '知道／不知道', placeholder: '認知邊界：他知道什麼、不知道什麼…' },
  { key: 'secret', label: '藏著的事', placeholder: '還沒說開的心思或秘密…' }
];

/* 其他 NPC 採用精簡追蹤：只記關係與動向，升級為重要 NPC 後才會展開內心、認知與秘密 */
const OTHER_NPC_NOW_FIELDS = NPC_NOW_FIELDS.slice(0, 2);

const PLAYER_NOW_FIELDS = [
  { key: 'situation', label: '目前處境／在忙的事', placeholder: '你目前正在處理的事或處境…' },
  { key: 'boundaries', label: '界線與備註', placeholder: '雷區、稱呼習慣或希望 AI 遵守的個人設定…' }
];

function ensureCharProfile(c) {
  if (!c) return;
  if (!c.avatar && !c.avatarCleared) c.avatar = DEFAULT_AVATARS[c.id] || (ASSETS.chat + c.id);
  if (!c.socialAvatar && !c.socialAvatarCleared) c.socialAvatar = DEFAULT_SOCIAL_AVATARS[c.id] || (ASSETS.social + c.id);
  if (!c.profile || typeof c.profile !== 'object') {
    const m = getMember(c.id);
    c.profile = { appearance: '', personality: m ? m.bio : '', speech: '', habits: '', background: '' };
  }
  if (!c.isPlayer) {
    if (c.tier !== 'important' && c.tier !== 'other') {
      c.tier = getMember(c.id) ? 'important' : 'other';
    }
    if (typeof c.romanceable !== 'boolean') {
      c.romanceable = state.activeProtagonistIds.indexOf(c.id) >= 0;
    }
    if (c.romanceable) c.tier = 'important';
  }
}

if (!state.charNow || typeof state.charNow !== 'object') state.charNow = {};
if (!state.charNowOpen || typeof state.charNowOpen !== 'object') state.charNowOpen = {};
state.characters.forEach(ensureCharProfile);

/* ---------- 本體 vs 劇本層 Cast 系統 ---------- */
const BASE_PROFILE_FIELDS = [
  { key: 'appearance', label: '外貌與氣質', placeholder: '長相、身形、穿搭風格、給人的第一印象…' },
  { key: 'personality', label: '性格核心', placeholder: '表層態度與內在性格、面對壓力或在意的人時的反應…' },
  { key: 'speech', label: '說話風格與小習慣', placeholder: '語氣、口頭禪、傳訊息習慣、害羞或煩躁時的小動作…' },
  { key: 'habits', label: '喜好與生活習慣', placeholder: '作息、飲食偏好、興趣、討厭的事…' }
];

const ORIGINAL_MAYDAY_DEFAULTS = (function () {
  const map = {};
  (BUILTIN_CHARACTERS || []).forEach(function (c) {
    if (!c || c.isPlayer || !getMember(c.id)) return;
    map[c.id] = {
      role: c.id === 'char_ashin' ? '主唱' : String(c.role || ''),
      age: '',
      background: String((c.profile && c.profile.background) || ''),
      appearance_add: '',
      relation: ''
    };
  });
  return map;
})();

function makeDefaultMemberCast(id, legacyChar) {
  const def = ORIGINAL_MAYDAY_DEFAULTS[id] || { role: '', age: '', background: '', appearance_add: '', relation: '' };
  const leg = legacyChar || null;
  const isRomance = leg && typeof leg.romanceable === 'boolean'
    ? leg.romanceable
    : (state.activeProtagonistIds || []).indexOf(id) >= 0;
  const tier = isRomance ? 'important' : ((leg && (leg.tier === 'important' || leg.tier === 'other')) ? leg.tier : 'important');
  return {
    id: id,
    enabled: true,
    role: (leg && leg.role) ? String(leg.role) : def.role,
    age: '',
    background: (leg && leg.profile && leg.profile.background) ? String(leg.profile.background) : def.background,
    appearance_add: '',
    relation: '',
    romanceable: isRomance,
    tier: tier,
    avatarOverride: ''
  };
}

function ensureScriptCast(script, legacyMap) {
  if (!script) return null;
  if (!script.cast || typeof script.cast !== 'object') {
    script.cast = {
      members: {},
      player: {
        id: 'char_player',
        name: (legacyMap && legacyMap.playerName) || '你',
        role: '玩家本人',
        avatar: (legacyMap && legacyMap.playerAvatar) || '',
        avatarMain: (legacyMap && legacyMap.playerAvatarMain) || (legacyMap && legacyMap.playerAvatar) || '',
        isPlayer: true,
        profile: (legacyMap && legacyMap.playerProfile) ? clone(legacyMap.playerProfile) : { appearance: '', personality: '', speech: '', habits: '', background: '' }
      },
      npcs: [],
      adaptMeta: null
    };
  }
  if (!script.cast.members || typeof script.cast.members !== 'object') script.cast.members = {};
  MAYDAY_MEMBERS.forEach(function (m) {
    if (!script.cast.members[m.id]) {
      script.cast.members[m.id] = makeDefaultMemberCast(m.id, legacyMap && legacyMap.members && legacyMap.members[m.id]);
    } else {
      const entry = script.cast.members[m.id];
      if (typeof entry.enabled !== 'boolean') entry.enabled = true;
      if (typeof entry.romanceable !== 'boolean') entry.romanceable = false;
      if (entry.tier !== 'important' && entry.tier !== 'other') entry.tier = 'important';
      if (entry.enabled === false) entry.romanceable = false;
      if (entry.romanceable) entry.tier = 'important';
      if (typeof entry.age !== 'string') entry.age = String(entry.age || '');
      if (typeof entry.appearance_add !== 'string') entry.appearance_add = String(entry.appearance_add || '');
      if (typeof entry.relation !== 'string') entry.relation = String(entry.relation || '');
      if (typeof entry.avatarOverride !== 'string') entry.avatarOverride = String(entry.avatarOverride || '');
    }
  });
  if (!script.cast.player || typeof script.cast.player !== 'object') {
    script.cast.player = {
      id: 'char_player', name: '你', role: '玩家本人', avatar: '', avatarMain: '', isPlayer: true,
      profile: { appearance: '', personality: '', speech: '', habits: '', background: '' }
    };
  }
  const cp = script.cast.player;
  if (typeof cp.name !== 'string' || !cp.name) cp.name = '你';
  if (typeof cp.role !== 'string') cp.role = String(cp.role || '');
  if (typeof cp.age !== 'string') cp.age = String(cp.age || '');
  cp.isPlayer = true;
  if (typeof cp.avatar !== 'string') cp.avatar = '';
  if (typeof cp.avatarMain !== 'string') cp.avatarMain = '';
  if (!cp.avatarMain && !cp.avatarMainCleared && cp.avatar) cp.avatarMain = cp.avatar;
  if (!cp.profile || typeof cp.profile !== 'object') {
    cp.profile = { appearance: '', personality: '', speech: '', habits: '', background: '' };
  }
  ['appearance', 'personality', 'speech', 'habits', 'background'].forEach(function (k) {
    if (typeof cp.profile[k] !== 'string') cp.profile[k] = String(cp.profile[k] || '');
  });
  if (!Array.isArray(script.cast.npcs)) script.cast.npcs = [];
  script.cast.npcs.forEach(function (npc) {
    if (!npc) return;
    npc.isPlayer = false;
    if (typeof npc.romanceable !== 'boolean') npc.romanceable = false;
    if (npc.tier !== 'important' && npc.tier !== 'other') npc.tier = 'other';
    if (npc.romanceable) npc.tier = 'important';
    if (!npc.profile || typeof npc.profile !== 'object') {
      npc.profile = { appearance: '', personality: '', speech: '', habits: '', background: '' };
    }
    if (typeof npc.age !== 'string') npc.age = String(npc.age || '');
    if (typeof npc.relation !== 'string') npc.relation = String(npc.relation || '');
  });
  return script.cast;
}

function migrateCharactersToScriptCast() {
  const legacyPlayer = (state.characters || []).find(function (c) { return c && c.isPlayer; });
  const legacyCustomNpcs = (state.characters || []).filter(function (c) { return c && !c.isPlayer && !getMember(c.id); });
  const legacyMembers = {};
  (state.characters || []).forEach(function (c) {
    if (c && getMember(c.id)) legacyMembers[c.id] = clone(c);
  });

  const legacyMap = {
    playerName: legacyPlayer ? legacyPlayer.name : '你',
    playerAvatar: legacyPlayer ? (legacyPlayer.avatar || '') : '',
    playerAvatarMain: legacyPlayer ? (legacyPlayer.avatarMain || '') : '',
    playerProfile: legacyPlayer && legacyPlayer.profile ? legacyPlayer.profile : null,
    members: legacyMembers
  };

  // 為每個劇本補上各自的 cast（把舊版全域的 romanceable / tier / role / background 複製到各劇本）
  (state.scripts || []).forEach(function (sc) { ensureScriptCast(sc, legacyMap); });

  // 自訂 NPC 遷移到目前所在劇本（若無進行中劇本則放第一個劇本）
  if (legacyCustomNpcs.length) {
    const targetScript = getScript(state.activeScriptId) || (state.scripts && state.scripts[0]);
    if (targetScript) {
      const cast = ensureScriptCast(targetScript, legacyMap);
      legacyCustomNpcs.forEach(function (npc) {
        if (!cast.npcs.some(function (x) { return x.id === npc.id; })) {
          cast.npcs.push(clone(npc));
        }
      });
    }
  }

  // 本體陣列嚴格只留固定 5 位五月天成員，並移除不該留在本體的劇本欄位
  const nextBases = MAYDAY_MEMBERS.map(function (m) {
    let existing = (state.characters || []).find(function (c) { return c && c.id === m.id; });
    if (!existing) {
      const bi = (BUILTIN_CHARACTERS || []).find(function (c) { return c && c.id === m.id; });
      existing = bi ? clone(bi) : { id: m.id, name: m.fullName, avatar: '', isPlayer: false, profile: {} };
    }
    ensureCharProfile(existing);
    existing.name = m.fullName;
    existing.isPlayer = false;
    delete existing.role;
    delete existing.romanceable;
    delete existing.tier;
    if (existing.profile) delete existing.profile.background;
    return existing;
  });
  state.characters = nextBases;
}

migrateCharactersToScriptCast();

/* ---------- 內建項目同步：世界書／預設角色／預設劇本 ----------
   只有 data.js 裡有穩定 ID 的內建項目會參與同步。
   - 沒被玩家改過的（沒有 userEdited 標記）→ 自動換成 data.js 的最新內容。
   - 玩家改過的（userEdited: true）→ 保留玩家版本，並在介面提供「還原預設」。
   - 自訂項目（玩家自己新增的）→ 完全不動。
   世界書的「啟用／停用」與條目開關屬於玩家偏好，同步時一律保留、也不算改過內容。 */

const BUILTIN_WORLDBOOK_SOURCES = (DEFAULTS.worldbooks || []).filter(function (b) { return b && b.id; });
const BUILTIN_SCRIPT_SOURCES = (DEFAULTS.scripts || []).filter(function (s) { return s && s.id; });
const BUILTIN_BASE_CHARACTER_SOURCES = (BUILTIN_CHARACTERS || []).filter(function (c) {
  return c && c.id && getMember(c.id);
});
const CHAR_AVATAR_KEEP_FIELDS = [
  'avatar', 'avatarMain', 'socialX', 'socialIG', 'socialThreads', 'socialAvatar',
  'avatarCleared', 'avatarMainCleared', 'socialXCleared', 'socialIGCleared',
  'socialThreadsCleared', 'socialAvatarCleared'
];

function getBuiltinWorldbookSource(id) {
  return BUILTIN_WORLDBOOK_SOURCES.find(function (b) { return b && b.id === id; }) || null;
}
function getBuiltinCharacterSource(id) {
  return BUILTIN_BASE_CHARACTER_SOURCES.find(function (c) { return c && c.id === id; }) || null;
}

/* 比較兩份資料是否完全相同（忽略物件鍵的排列順序） */
function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  return '{' + Object.keys(v).sort().map(function (k) {
    return JSON.stringify(k) + ':' + stableStringify(v[k]);
  }).join(',') + '}';
}

/* 世界書：換上最新文字與條目，但保留玩家自己的開關與額外加的條目 */
function mergeBuiltinWorldbook(existing, source, keepExtras) {
  const fresh = clone(source);
  if (existing && typeof existing.enabled === 'boolean') fresh.enabled = existing.enabled;
  if (existing && typeof existing.globalOnly === 'boolean') fresh.globalOnly = existing.globalOnly;
  if (existing && existing._defaultOffSynced) fresh._defaultOffSynced = true;
  const prevById = {};
  ((existing && existing.entries) || []).forEach(function (e) { if (e && e.id) prevById[e.id] = e; });
  const srcIds = {};
  fresh.entries = (fresh.entries || []).map(function (e) {
    if (!e || !e.id) return e;
    srcIds[e.id] = true;
    const prev = prevById[e.id];
    if (prev && typeof prev.enabled === 'boolean') e.enabled = prev.enabled;
    normalizeWorldbookEntry(e);
    return e;
  });
  if (keepExtras !== false && existing && Array.isArray(existing.entries)) {
    existing.entries.forEach(function (e) {
      // 只保留「玩家自己在介面新增」的條目（ID 一定是 entry_ 開頭）。
      // 舊版內建條目（bw_、be_、mm_ …）若已從 data.js 移除，就不再跟著復活。
      if (e && e.id && !srcIds[e.id] && /^entry_/.test(String(e.id))) {
        fresh.entries.push(clone(e));
      }
    });
  }
  delete fresh.userEdited;
  return fresh;
}

/* 預設角色：只換人物檔案文字，頭像等玩家資料一律保留 */
function mergeBuiltinCharacter(existing, source) {
  const fresh = clone(source);
  delete fresh.role;
  delete fresh.tier;
  delete fresh.romanceable;
  delete fresh.isPlayer;
  if (fresh.profile) delete fresh.profile.background;
  CHAR_AVATAR_KEEP_FIELDS.forEach(function (k) {
    if (existing && existing[k] !== undefined) fresh[k] = existing[k];
  });
  if (!fresh.avatar && !fresh.avatarCleared) {
    fresh.avatar = DEFAULT_AVATARS[fresh.id] || (ASSETS.chat + fresh.id);
  }
  if (!fresh.socialAvatar && !fresh.socialAvatarCleared) {
    fresh.socialAvatar = DEFAULT_SOCIAL_AVATARS[fresh.id] || (ASSETS.social + fresh.id);
  }
  delete fresh.userEdited;
  return fresh;
}

/* 預設劇本：換上最新設定，但保留這個劇本的角色／玩家資料與存檔標記 */
function mergeBuiltinScript(existing, source) {
  const fresh = clone(source);
  if (existing) {
    if (existing.cast) fresh.cast = clone(existing.cast);
    if (existing.status) fresh.status = existing.status;
    if (existing.savedNote) fresh.savedNote = existing.savedNote;
  }
  ensureScriptSchema(fresh);
  ensureScriptCast(fresh);
  delete fresh.userEdited;
  return fresh;
}

function markBuiltinWorldbookEdited(book) {
  if (book && getBuiltinWorldbookSource(book.id) && !book.userEdited) book.userEdited = true;
}
function markBuiltinCharacterEdited(character) {
  if (character && getBuiltinCharacterSource(character.id) && !character.userEdited) character.userEdited = true;
}
function markBuiltinScriptEdited(script) {
  if (script && getBuiltinScriptSource(script.id) && !script.userEdited) script.userEdited = true;
}

/* 從輸入框的路徑（例如 worldbooks.2.title）判斷正在改哪個內建項目 */
function markBuiltinEditedByPath(bindPath) {
  const m = /^(worldbooks|characters|scripts)\.(\d+)\./.exec(String(bindPath || ''));
  if (!m) return;
  const idx = Number(m[2]);
  if (m[1] === 'worldbooks') markBuiltinWorldbookEdited((state.worldbooks || [])[idx]);
  else if (m[1] === 'characters') markBuiltinCharacterEdited((state.characters || [])[idx]);
  else markBuiltinScriptEdited((state.scripts || [])[idx]);
}

/* 啟動時同步：未改過的內建項目更新、缺少的補上、改過的不動 */
function syncBuiltinItems() {
  let changed = false;
  if (!Array.isArray(state.worldbooks)) state.worldbooks = [];
  if (!Array.isArray(state.styleExcerpts)) state.styleExcerpts = [];
  if (!Array.isArray(state.scripts)) state.scripts = [];
  if (!Array.isArray(state.characters)) state.characters = [];

  const builtinStyleIds = BUILTIN_STYLE_EXCERPTS.map(function (src) { return src.id; });
  const cleanedStyles = state.styleExcerpts.filter(function (x) {
    if (!x) return false;
    if (x.isDefault && builtinStyleIds.indexOf(x.id) < 0) return false;
    return true;
  });
  if (cleanedStyles.length !== state.styleExcerpts.length) {
    state.styleExcerpts = cleanedStyles;
    changed = true;
  }

  BUILTIN_STYLE_EXCERPTS.forEach(function (src, orderIdx) {
    const idx = state.styleExcerpts.findIndex(function (x) { return x && x.id === src.id; });
    if (idx < 0) {
      state.styleExcerpts.splice(Math.min(orderIdx, state.styleExcerpts.length), 0, clone(src));
      changed = true;
      return;
    }
    const cur = state.styleExcerpts[idx];
    const next = {
      id: src.id,
      title: src.title,
      content: src.content,
      enabled: typeof cur.enabled === 'boolean' ? cur.enabled : (src.enabled !== false),
      isDefault: true,
      requireProtag: src.requireProtag || '',
      requireScript: typeof cur.requireScript === 'string' ? cur.requireScript : (src.requireScript || '')
    };
    if (stableStringify(next) !== stableStringify(cur)) {
      state.styleExcerpts[idx] = next;
      changed = true;
    }
  });

  const LOCKED_BUILTIN_WB_IDS = [
    'wb_stone_char', 'wb_stone_romance',
    'wb_masa_char', 'wb_masa_romance',
    'wb_ming_char', 'wb_ming_romance'
  ];
  const cleanedWbs = state.worldbooks.filter(function (b) {
    if (!b) return false;
    if (LOCKED_BUILTIN_WB_IDS.indexOf(b.id) >= 0 && b.requireProtag && isLockedProtag(b.requireProtag) && !b.userEdited) return false;
    return true;
  });
  if (cleanedWbs.length !== state.worldbooks.length) {
    state.worldbooks = cleanedWbs;
    changed = true;
  }

  BUILTIN_WORLDBOOK_SOURCES.forEach(function (src, orderIdx) {
    const idx = state.worldbooks.findIndex(function (b) { return b && b.id === src.id; });
    if (idx < 0) {
      state.worldbooks.splice(Math.min(orderIdx, state.worldbooks.length), 0, mergeBuiltinWorldbook(null, src));
      changed = true;
      return;
    }
    const cur = state.worldbooks[idx];
    if (!cur || cur.userEdited) return;
    const merged = mergeBuiltinWorldbook(cur, src);
    if (stableStringify(merged) !== stableStringify(cur)) {
      state.worldbooks[idx] = merged;
      changed = true;
    }
  });

  BUILTIN_BASE_CHARACTER_SOURCES.forEach(function (src, orderIdx) {
    const idx = state.characters.findIndex(function (c) { return c && c.id === src.id; });
    if (idx < 0) {
      state.characters.splice(Math.min(orderIdx, state.characters.length), 0, mergeBuiltinCharacter(null, src));
      changed = true;
      return;
    }
    const cur = state.characters[idx];
    if (!cur || cur.userEdited) return;
    const merged = mergeBuiltinCharacter(cur, src);
    if (stableStringify(merged) !== stableStringify(cur)) {
      state.characters[idx] = merged;
      changed = true;
    }
  });

  BUILTIN_SCRIPT_SOURCES.forEach(function (src, orderIdx) {
    const idx = state.scripts.findIndex(function (s) { return s && s.id === src.id; });
    if (idx < 0) {
      state.scripts.splice(Math.min(orderIdx, state.scripts.length), 0, mergeBuiltinScript(null, src));
      changed = true;
      return;
    }
    const cur = state.scripts[idx];
    if (!cur || cur.userEdited) return;
    const merged = mergeBuiltinScript(cur, src);
    if (stableStringify(merged) !== stableStringify(cur)) {
      state.scripts[idx] = merged;
      changed = true;
    }
  });

  return changed;
}

function getActiveScriptObj() {
  return getScript(state.activeScriptId) || (state.scripts && state.scripts[0]) || null;
}

function getBaseChar(id) {
  return (state.characters || []).find(function (c) { return c && c.id === id; }) || null;
}

/* 取得「合併後」的單一劇本角色物件（本體＋劇本設定） */
function getMergedChar(script, id) {
  const sc = script || getActiveScriptObj();
  if (!sc) return getBaseChar(id);
  const cast = ensureScriptCast(sc);
  if (id === 'char_player' || (cast.player && cast.player.id === id)) {
    return Object.assign({ id: 'char_player', isPlayer: true }, cast.player);
  }
  const m = getMember(id);
  if (m) {
    const base = getBaseChar(id) || { id: id, name: m.fullName, profile: {} };
    const sub = cast.members[id] || makeDefaultMemberCast(id);
    const baseApp = String((base.profile && base.profile.appearance) || '').trim();
    const addApp = String(sub.appearance_add || '').trim();
    const mergedApp = [baseApp, addApp ? '【本劇本外貌補充】' + addApp : ''].filter(Boolean).join('\n');
    return {
      id: id,
      name: base.name || m.fullName,
      isPlayer: false,
      isMayday: true,
      enabled: sub.enabled !== false,
      role: sub.role || '',
      age: sub.age || '',
      relation: sub.relation || '',
      appearance_add: addApp,
      romanceable: !!sub.romanceable,
      tier: sub.romanceable ? 'important' : (sub.tier || 'important'),
      avatarMain: sub.avatarOverride || base.avatarMain || '',
      avatarOverride: sub.avatarOverride || '',
      avatar: base.avatar || '',
      socialX: base.socialX || '',
      socialIG: base.socialIG || '',
      socialThreads: base.socialThreads || '',
      socialAvatar: base.socialAvatar || '',
      profile: {
        appearance: mergedApp,
        personality: (base.profile && base.profile.personality) || '',
        speech: (base.profile && base.profile.speech) || '',
        habits: (base.profile && base.profile.habits) || '',
        background: sub.background || ''
      }
    };
  }
  const npc = (cast.npcs || []).find(function (x) { return x && x.id === id; });
  return npc ? Object.assign({ isPlayer: false, isMayday: false, enabled: true }, npc) : null;
}

/* 取得目前劇本的所有角色（includeDisabled=false 時排除未登場的五月天成員） */
function getScriptCharacters(script, includeDisabled) {
  const sc = script || getActiveScriptObj();
  if (!sc) return [];
  const cast = ensureScriptCast(sc);
  const list = [getMergedChar(sc, 'char_player')];
  MAYDAY_MEMBERS.forEach(function (m) {
    const mc = getMergedChar(sc, m.id);
    if (mc && (includeDisabled || mc.enabled)) list.push(mc);
  });
  (cast.npcs || []).forEach(function (npc) {
    if (npc) list.push(getMergedChar(sc, npc.id));
  });
  return list.filter(Boolean);
}

/* 同步 activeProtagonistIds 與目前劇本 cast.members[*].romanceable */
function syncProtagIdsFromCast(script) {
  const sc = script || getActiveScriptObj();
  if (!sc) return;
  const cast = ensureScriptCast(sc);
  state.activeProtagonistIds = MAYDAY_MEMBERS
    .filter(function (m) { return cast.members[m.id] && cast.members[m.id].enabled && cast.members[m.id].romanceable; })
    .map(function (m) { return m.id; });
}

function applyOriginalMaydayDefaults(script) {
  const sc = script || getActiveScriptObj();
  if (!sc) return;
  const cast = ensureScriptCast(sc);
  MAYDAY_MEMBERS.forEach(function (m) {
    const def = ORIGINAL_MAYDAY_DEFAULTS[m.id];
    const cur = cast.members[m.id];
    if (def && cur) {
      cur.role = def.role;
      cur.background = def.background;
      cur.appearance_add = '';
      cur.age = '';
    }
  });
  cast.adaptMeta = { verdict: 'keep', reason: '已手動還原為原版五月天設定', updatedAt: Date.now() };
}

state.meta = Object.assign(clone(DEFAULTS.meta), state.meta || {});
if ('round' in state.meta) delete state.meta.round;
state.nowState = Object.assign(clone(DEFAULTS.nowState), state.nowState || {});
if (!state.nowValues || typeof state.nowValues !== 'object') state.nowValues = {};
if (!state.wbAuto || typeof state.wbAuto !== 'object') state.wbAuto = {};
if (state.styleInjectMode !== 'periodic') state.styleInjectMode = 'anchor3';
if (!state.styleEnabledAt || typeof state.styleEnabledAt !== 'object') state.styleEnabledAt = {};
// 內建通用寫作／語言規範書：舊存檔若還沒記錄 globalOnly 欄位時，預設補成 true
const DEFAULT_GLOBAL_ONLY_WB_IDS = ['wb_narrative_craft', 'wb_language_standard', 'wb_custom_slot', 'wb_by77_zonghe'];
(state.worldbooks || []).forEach(function (b) {
  if (!b || typeof b !== 'object') return;
  if (typeof b.globalOnly !== 'boolean') {
    b.globalOnly = DEFAULT_GLOBAL_ONLY_WB_IDS.indexOf(b.id) >= 0;
  }
  // 舊存檔同步：淫追專屬世界書改為全域預設關閉，僅在淫追劇本自動啟用（只跑一次，不覆寫玩家後續手動調整）
  if (b.id === 'wb_yinzhui_rel' && !b._defaultOffSynced) {
    b.enabled = false;
    b._defaultOffSynced = true;
  }
});

function normalizeWorldbookOverrides(raw, legacyEnabledIds) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    Object.keys(raw).forEach(function (k) {
      if (typeof raw[k] === 'boolean') out[k] = raw[k];
    });
    return out;
  }
  if (Array.isArray(legacyEnabledIds)) {
    (state.worldbooks || []).forEach(function (b) {
      if (!b || !b.id || b.globalOnly) return;
      if (b.enabled !== false && legacyEnabledIds.indexOf(b.id) < 0) {
        out[b.id] = false;
      }
    });
  }
  return out;
}
state.worldbookOverrides = normalizeWorldbookOverrides(state.worldbookOverrides, state.enabledWorldbookIds);
if ('enabledWorldbookIds' in state) delete state.enabledWorldbookIds;
// 刻意保留（稽核 MIX-06）：舊存檔只有 nowState（五句文字）時才搬成 nowValues。這是相容層，不是重複資料。
if (Object.keys(state.nowValues).length === 0) {
  state.nowValues = {
    '你們之間': state.nowState.betweenUs || '',
    '他在忙': state.nowState.hisFocus || '',
    '團裡': state.nowState.bandStatus || '',
    '還懸著': state.nowState.unresolved || '',
    '世界動態': state.nowState.worldStatus || ''
  };
}
if (!state.storySummary || !Array.isArray(state.storySummary.sections)) {
  state.storySummary = clone(DEFAULTS.storySummary);
}
state.storySummary.sections.forEach(function (sec) {
  const def = DEFAULTS.storySummary.sections.find(function (d) { return d.id === sec.id; });
  if (def) {
    sec.title = def.title;
    sec.hint = def.hint;
  }
});
if (typeof state.storySummary.compressedUpTo !== 'number') state.storySummary.compressedUpTo = 0;
if (!state.storySummary.nextAutoRound || state.storySummary.nextAutoRound === 20) {
  state.storySummary.nextAutoRound = Math.floor((state.storySummary.lastUpdatedRound || 0) / 20) * 20 + 21;
}
if (!Array.isArray(state.storySummary.batches)) state.storySummary.batches = [];
ensureSummaryBatches();
state.turns.forEach((t) => {
  t.isEditing = false;
  t.editBuffer = null;
  if (t.reasoningCollapsed == null) t.reasoningCollapsed = true;
});
/* ---------- 世界書欄位標準化 ---------- */
function normalizeWorldbookPosition(pos) {
  if (typeof pos === 'string' && /^\d+$/.test(pos.trim())) pos = Number(pos.trim());
  if (pos === 0 || pos === 'before_char') return 'before_char';
  if (pos === 1 || pos === 'after_char') return 'after_char';
  if (pos === 4 || pos === 'at_depth') return 'at_depth';
  if (pos === 'system_top') return 'system_top';
  // 舊版 an_top / an_bottom 與 SillyTavern 的 2 / 3 統一對應到人物設定之後
  return 'after_char';
}

function normalizeWorldbookEntry(e) {
  if (!e || typeof e !== 'object') return;
  if (typeof e.enabled !== 'boolean') e.enabled = true;
  if (e.strategy !== 'constant' && e.strategy !== 'keyword' && e.strategy !== 'auto') e.strategy = 'keyword';
  e.position = normalizeWorldbookPosition(e.position);

  let scanDepth = Number(e.scanDepth);
  if (!Number.isFinite(scanDepth) || scanDepth < 1) scanDepth = 4;
  e.scanDepth = Math.max(1, Math.min(20, Math.round(scanDepth)));

  let depth = Number(e.depth);
  if (!Number.isFinite(depth) || depth < 0) depth = 4;
  e.depth = Math.max(0, Math.min(20, Math.round(depth)));

  let order = Number(e.order);
  if (!Number.isFinite(order)) order = 100;
  e.order = Math.max(0, Math.min(999, Math.round(order)));

  let prob = Number(e.probability);
  if (!Number.isFinite(prob)) prob = 100;
  e.probability = Math.max(0, Math.min(100, prob));

  // 舊版黏滯／冷卻已不再使用，清掉避免存檔愈來愈肥
  delete e.sticky;
  delete e.cooldown;
}

state.worldbooks.forEach((b) => {
  if (!b || typeof b !== 'object') return;
  if (!Array.isArray(b.entries)) b.entries = [];
  if (typeof b.enabled !== 'boolean') b.enabled = true;
  b.entries.forEach(normalizeWorldbookEntry);
});

/* ---------- SillyTavern 世界書 JSON → 本程式世界書 ----------
   支援：ST 物件 entries、ST 陣列 entries、角色卡 character_book、純條目陣列。
   回傳新世界書物件；找不到可用條目時回傳 null。 */
function worldbookFromJsonData(data, fileName) {
  if (!data || typeof data !== 'object') return null;

  const bookObj = (data && data.data && data.data.character_book)
    || (data && data.character_book)
    || data;

  let rawList = [];
  if (Array.isArray(bookObj)) {
    rawList = bookObj;
  } else if (bookObj && Array.isArray(bookObj.entries)) {
    rawList = bookObj.entries;
  } else if (bookObj && bookObj.entries && typeof bookObj.entries === 'object') {
    rawList = Object.values(bookObj.entries);
  }

  if (!rawList.length) return null;

  const toKeyStr = function (v) {
    if (Array.isArray(v)) return v.map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(', ');
    return String(v == null ? '' : v).trim();
  };

  const now = Date.now();
  const entries = rawList.map(function (item, idx) {
    item = item || {};
    const keys = toKeyStr(item.key != null ? item.key : item.keys);
    const secondaryKeys = toKeyStr(
      item.keysecondary != null ? item.keysecondary :
      (item.secondary_keys != null ? item.secondary_keys : item.secondaryKeys)
    );
    const isEnabled = typeof item.disable === 'boolean'
      ? !item.disable
      : (typeof item.enabled === 'boolean' ? item.enabled : true);
    const isConstant = item.constant === true || item.strategy === 'constant';
    const prob = (item.useProbability === false)
      ? 100
      : (item.probability != null ? Number(item.probability) : 100);
    const order = item.order != null
      ? Number(item.order)
      : (item.insertion_order != null ? Number(item.insertion_order) : 100);
    const depth = item.depth != null ? Number(item.depth) : 4;
    const scanDepth = item.scanDepth != null
      ? Number(item.scanDepth)
      : (item.scan_depth != null ? Number(item.scan_depth) : 4);

    const entry = {
      id: 'entry_' + now + '_' + idx,
      title: String(item.comment || item.title || item.name || ('匯入條目 #' + (idx + 1))).trim(),
      description: String(item.description || '').trim(),
      enabled: isEnabled,
      strategy: item.strategy === 'auto' ? 'auto' : (isConstant ? 'constant' : 'keyword'),
      position: normalizeWorldbookPosition(item.position),
      keys: keys,
      secondaryKeys: secondaryKeys,
      scanDepth: scanDepth,
      depth: depth,
      order: order,
      probability: prob,
      content: String(item.content || '').trim()
    };
    normalizeWorldbookEntry(entry);
    return entry;
  }).filter(function (e) { return e.content || e.title; });

  if (!entries.length) return null;

  const defaultTitle = String(
    (bookObj && (bookObj.name || bookObj.title)) ||
    (bookObj && bookObj.originalData && bookObj.originalData.name) ||
    (data && data.data && (data.data.name || (data.data.character && data.data.character.name))) ||
    (data && (data.name || data.title)) ||
    (fileName ? String(fileName).replace(/\.json$/i, '') : '') ||
    '匯入世界書'
  ).trim();

  return {
    id: 'wb_' + now,
    title: defaultTitle || '匯入世界書',
    description: String(
      (bookObj && bookObj.description) ||
      ('由 ' + (fileName || 'JSON') + ' 匯入（' + entries.length + ' 則條目）')
    ).trim(),
    enabled: true,
    globalOnly: !!(bookObj && bookObj.globalOnly),
    entries: entries
  };
}

/* ---------- 匯出世界書（單本，可再匯入本程式） ---------- */
function worldbookToJson(book) {
  const b = book || {};
  return {
    name: String(b.title || '未命名世界書'),
    description: String(b.description || ''),
    globalOnly: !!b.globalOnly,
    entries: (Array.isArray(b.entries) ? b.entries : []).map(function (e) {
      e = e || {};
      const keys = String(e.keys || '').split(/[,，、;；\n]+/).map(function (k) { return k.trim(); }).filter(Boolean);
      const sec = String(e.secondaryKeys || '').split(/[,，、;；\n]+/).map(function (k) { return k.trim(); }).filter(Boolean);
      return {
        comment: String(e.title || ''),
        key: keys,
        keysecondary: sec,
        content: String(e.content || ''),
        constant: e.strategy === 'constant',
        strategy: (e.strategy === 'constant' || e.strategy === 'auto') ? e.strategy : 'keyword',
        position: e.position || 'after_char',
        depth: Number(e.depth) || 0,
        order: (e.order !== '' && e.order != null && Number.isFinite(Number(e.order))) ? Number(e.order) : 100,
        scanDepth: Number(e.scanDepth) || 4,
        probability: typeof e.probability === 'number' ? e.probability : 100,
        useProbability: true,
        disable: e.enabled === false,
        enabled: e.enabled !== false
      };
    })
  };
}

function exportWorldbookJson(book) {
  if (!book) { showToast('找不到這本世界書'); return; }
  try {
    const payload = worldbookToJson(book);
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
    const safe = String(book.title || '世界書').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '世界書-' + safe + '-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已匯出世界書「' + String(book.title || '未命名') + '」（' + payload.entries.length + ' 則條目）');
  } catch (err) {
    showToast('匯出失敗：' + (err.message || err));
  }
}

/* 直接匯入 SillyTavern 風格 JSON 世界書（檔案選擇器） */
function importWorldbookJson(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = function () { showToast('讀取世界書 JSON 失敗'); };
  reader.onload = function (ev) {
    let data;
    try {
      const raw = String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, '');
      data = JSON.parse(raw);
    } catch (err) {
      showToast('匯入失敗：JSON 格式錯誤');
      return;
    }

    let newBook = null;
    try {
      newBook = worldbookFromJsonData(data, file.name || '');
    } catch (err) {
      showToast('匯入失敗：世界書結構無法解析');
      return;
    }

    if (!newBook || !newBook.entries.length) {
      showToast('檔案中找不到任何世界書條目');
      return;
    }

    if (!Array.isArray(state.worldbooks)) state.worldbooks = [];
    state.worldbooks.push(newBook);
    state.activeWbId = newBook.id;
    state.wbPage = 2;
    saveNow();
    render(true);
    showToast('已匯入世界書「' + newBook.title + '」（共 ' + newBook.entries.length + ' 則條目）');
  };
  reader.readAsText(file, 'UTF-8');
}
if (!state.apiProfiles.some((p) => p.id === state.activeApiId)) {
  state.activeApiId = state.apiProfiles[0] ? state.apiProfiles[0].id : '';
}

let saveTimer = null;
let saveErrorShown = false;
let saveErrorTimer = null;
let isPurging = false;
let savePending = null;
let saveChain = Promise.resolve();
let activeRunSaveOverride = null;

function captureActiveRunSaveOverride() {
  const sc = getActiveScriptObj();
  const scNpcs = sc ? clone(ensureScriptCast(sc).npcs || []) : null;
  return {
    simulatorTitle: state.simulatorTitle,
    activeScriptId: state.activeScriptId,
    activeProtagonistIds: clone(state.activeProtagonistIds || []),
    showPov: state.showPov,
    meta: clone(state.meta || { time: '', location: '' }),
    nowState: clone(state.nowState || {}),
    nowValues: clone(state.nowValues || {}),
    storyEngine: state.storyEngine,
    initSummary: state.initSummary,
    runInitAnswers: state.runInitAnswers ? clone(state.runInitAnswers) : null,
    charNow: clone(state.charNow || {}),
    storySummary: clone(state.storySummary),
    wbAuto: clone(state.wbAuto || {}),
    worldbookOverrides: clone((state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {}),
    styleEnabledAt: clone((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
    turns: (state.turns || []).map((t) => {
      const copy = Object.assign({}, t);
      delete copy.isEditing; delete copy.editBuffer;
      return clone(copy);
    }),
    choices: clone(state.choices || []),
    scriptId: sc ? sc.id : '',
    scriptNpcs: scNpcs
  };
}

function saveSoon() {
  if (isPurging) return;
  if (state.sidebarOpen) state.sidebarDirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 220);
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
  showToast(quota
    ? '存檔失敗：瀏覽器空間已滿，請先縮小／移除部分頭像再試'
    : '存檔失敗：這個瀏覽器無法寫入本機儲存空間');
}

function collectSaveData() {
  const ov = activeRunSaveOverride;
  let scriptsToSave = state.scripts;
  if (ov && ov.scriptId && Array.isArray(ov.scriptNpcs) && Array.isArray(state.scripts)) {
    scriptsToSave = state.scripts.map((s) => {
      if (!s || s.id !== ov.scriptId) return s;
      const scCopy = clone(s);
      if (scCopy.cast && typeof scCopy.cast === 'object') {
        scCopy.cast.npcs = clone(ov.scriptNpcs);
      }
      return scCopy;
    });
  }
  return {
      _savedAt: Date.now(),
      simulatorTitle: ov ? ov.simulatorTitle : state.simulatorTitle,
      titleManual: !!state.titleManual,
      scripts: scriptsToSave,
      activeScriptId: ov ? ov.activeScriptId : state.activeScriptId,
      activeProtagonistIds: ov ? ov.activeProtagonistIds : state.activeProtagonistIds,
      showPov: ov ? ov.showPov : state.showPov,
      lightTheme: !!state.lightTheme,
      apiProfiles: state.apiProfiles,
      activeApiId: state.activeApiId,
      activeWbId: state.activeWbId,
      worldbooks: state.worldbooks,
      styleExcerpts: state.styleExcerpts,
      styleInjectMode: state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: ov ? ov.styleEnabledAt : ((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
      characters: state.characters,
      meta: ov ? ov.meta : state.meta,
      nowState: ov ? ov.nowState : state.nowState,
      nowValues: ov ? ov.nowValues : state.nowValues,
      storyEngine: ov ? ov.storyEngine : state.storyEngine,
      initSummary: ov ? ov.initSummary : state.initSummary,
      runInitAnswers: ov ? ov.runInitAnswers : (state.runInitAnswers || null),
      charNow: ov ? ov.charNow : state.charNow,
      storySummary: ov ? ov.storySummary : state.storySummary,
      wbAuto: ov ? ov.wbAuto : (state.wbAuto || {}),
      worldbookOverrides: ov ? ov.worldbookOverrides : ((state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {}),
      presetSeed: state.presetSeed || 0,
      turns: ov ? ov.turns : state.turns.map((t) => {
        const copy = Object.assign({}, t);
        delete copy.isEditing; delete copy.editBuffer;
        return copy;
      }),
      saves: state.saves,
      choices: ov ? ov.choices : state.choices
    };
}

function writeToLocalFallback(data) {
  try {
    if (!window.localStorage) return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    saveErrorShown = false;
    return true;
  } catch (err) {
    notifySaveFailure(err);
    return false;
  }
}

/* 存檔：丟進 IndexedDB 的寫入佇列，同一時間只跑一筆，避免互相覆蓋 */
function saveNow() {
  if (isPurging) return true;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  let data;
  try { data = collectSaveData(); } catch (e) { return false; }
  if (!idbConn) return writeToLocalFallback(data);
  savePending = data;
  saveChain = saveChain.then(function () {
    if (isPurging) return null;
    const payload = savePending;
    savePending = null;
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
  if (isPurging) return Promise.resolve(true);
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  let data;
  try { data = collectSaveData(); } catch (e) { return Promise.resolve(false); }
  if (!idbConn) return Promise.resolve(writeToLocalFallback(data));
  savePending = null;
  const p = saveChain.then(function () {
    if (isPurging) return false;
    return idbWrite(DB_RECORD, data).then(function () {
      saveErrorShown = false;
      clearLegacyLocal();
      return true;
    }, function (err) {
      notifySaveFailure(err);
      return false;
    });
  }).catch(function () { return false; });
  saveChain = p.then(function () { return null; });
  return p;
}

/* 分頁要被關掉／切走前，把還在 debounce 的存檔立刻送出去 */
function flushSaveNow() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  saveNow();
}

document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') flushSaveNow();
});
window.addEventListener('pagehide', function () { flushSaveNow(); });

/* ---------- 全部資料匯出／匯入（匯出時由玩家決定是否含 API 連線設定與金鑰） ---------- */
function exportAllData(includeApi) {
  try {
    const withApi = !!includeApi;
    const payload = {
      format: 'mayday_sim_backup_v1',
      schemaVersion: 1,
      appVersion: APP_VERSION || 'unknown',
      exportedAt: new Date().toISOString(),
      simulatorTitle: state.simulatorTitle,
      scripts: state.scripts,
      activeScriptId: state.activeScriptId,
      activeProtagonistIds: state.activeProtagonistIds,
      showPov: state.showPov,
      lightTheme: !!state.lightTheme,
      activeWbId: state.activeWbId,
      worldbooks: state.worldbooks,
      styleExcerpts: state.styleExcerpts,
      styleInjectMode: state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: (state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {},
      characters: state.characters,
      meta: state.meta,
      nowState: state.nowState,
      nowValues: state.nowValues,
      wbAuto: state.wbAuto,
      worldbookOverrides: (state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {},
      storyEngine: state.storyEngine,
      initSummary: state.initSummary,
      runInitAnswers: state.runInitAnswers || null,
      charNow: state.charNow,
      storySummary: state.storySummary,
      saves: state.saves,
      turns: (state.turns || []).map(function (t) {
        const copy = Object.assign({}, t);
        delete copy.isEditing;
        delete copy.editBuffer;
        return copy;
      }),
      choices: state.choices
    };
    if (withApi) {
      payload.apiProfiles = clone(state.apiProfiles || []);
      payload.activeApiId = state.activeApiId || '';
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
    showToast(withApi ? '已匯出全部資料（含 API 連線設定與金鑰，請妥善保管）' : '已匯出全部資料（不含 API 設定與金鑰）');
  } catch (err) {
    showToast('匯出失敗：' + (err.message || err));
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
  if (guardNotGenerating('匯入備份')) return;
  if (file.size > 25 * 1024 * 1024) {
    showToast('備份檔超過 25MB，請先確認檔案內容');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { showToast('讀取備份檔案失敗'); };
  reader.onload = function (ev) {
    let data;
    try {
      // Windows 記事本存 UTF-8 可能帶 BOM，JSON.parse 會失敗
      const raw = String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, '');
      data = JSON.parse(raw);
    } catch (err) {
      showToast('匯入失敗：JSON 格式錯誤');
      return;
    }
    if (!data || typeof data !== 'object') {
      showToast('檔案格式不正確，請選擇本模擬器匯出的 JSON 備份檔');
      return;
    }
    if (data.format && data.format !== 'mayday_sim_backup_v1') {
      showToast('備份格式不相容：' + data.format);
      return;
    }
    if (!Array.isArray(data.scripts) || !data.scripts.length || !Array.isArray(data.characters) || !data.characters.length) {
      showToast('備份缺少劇本或角色資料，無法匯入');
      return;
    }
    openAppConfirm({
      title: '匯入全部資料',
      lead: '匯入將會覆蓋目前所有劇本、世界書、角色與遊玩進度，確定要繼續嗎？',
      iconName: 'upload',
      confirmLabel: '確定匯入並覆蓋',
      danger: true,
      onConfirm: async function () {
    const before = {
      simulatorTitle: state.simulatorTitle,
      scripts: state.scripts,
      activeScriptId: state.activeScriptId,
      activeProtagonistIds: state.activeProtagonistIds,
      showPov: state.showPov,
      apiProfiles: state.apiProfiles,
      activeApiId: state.activeApiId,
      activeWbId: state.activeWbId,
      worldbooks: state.worldbooks,
      styleExcerpts: state.styleExcerpts,
      styleInjectMode: state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: (state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {},
      characters: state.characters,
      meta: state.meta,
      nowState: state.nowState,
      nowValues: state.nowValues,
      wbAuto: state.wbAuto,
      worldbookOverrides: (state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {},
      storyEngine: state.storyEngine,
      initSummary: state.initSummary,
      runInitAnswers: state.runInitAnswers || null,
      charNow: state.charNow,
      storySummary: state.storySummary,
      saves: state.saves,
      turns: state.turns,
      choices: state.choices,
      init: state.init,
      view: state.view,
      settingsPage: state.settingsPage,
      searchOpen: state.searchOpen,
      sidebarOpen: state.sidebarOpen,
      nowModalOpen: state.nowModalOpen,
      charStatusModalOpen: state.charStatusModalOpen,
      isGenerating: state.isGenerating
    };

    try {
      // 若備份檔內含金鑰則還原；否則僅在本機同 id 且網址完全一致時才沿用本機金鑰，避免把金鑰配到陌生網址
      const normApiUrl = function (raw) {
        const formatted = formatApiBaseUrl(raw);
        if (formatted) return formatted.toLowerCase();
        return String(raw == null ? '' : raw).trim().replace(/\/+$/, '').toLowerCase();
      };
      const localKeyMap = {};
      (state.apiProfiles || []).forEach(function (p) {
        if (p && p.id && p.apiKey) {
          localKeyMap[p.id] = { apiKey: p.apiKey, baseUrl: normApiUrl(p.baseUrl) };
        }
      });
      let skippedKeyMismatch = 0;
      const incomingProfiles = Array.isArray(data.apiProfiles) && data.apiProfiles.length
        ? data.apiProfiles
        : (state.apiProfiles || []);
      state.apiProfiles = incomingProfiles.map(function (p, i) {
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
      if (typeof data.activeApiId === 'string' && state.apiProfiles.some(function (p) { return p && p.id === data.activeApiId; })) {
        state.activeApiId = data.activeApiId;
      }

      if (!data.scripts.every(function (s) { return s && typeof s === 'object' && s.id && s.title; })) {
        throw new Error('劇本資料格式錯誤');
      }
      state.scripts = data.scripts.map(function (s) { return Object.assign({}, s); });
      state.scripts.forEach(ensureScriptSchema);

      if (Array.isArray(data.styleExcerpts)) {
        state.styleExcerpts = data.styleExcerpts.map(function (x, i) {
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
      state.styleInjectMode = data.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';
      state.styleEnabledAt = (data.styleEnabledAt && typeof data.styleEnabledAt === 'object') ? clone(data.styleEnabledAt) : {};

      state.worldbooks = (Array.isArray(data.worldbooks) ? data.worldbooks : []).map(function (b, i) {
        const copy = Object.assign({}, b || {});
        copy.id = copy.id || ('wb_imported_' + i);
        copy.title = copy.title || ('匯入世界書 #' + (i + 1));
        copy.description = copy.description || '';
        copy.enabled = copy.enabled !== false;
        copy.globalOnly = typeof copy.globalOnly === 'boolean'
          ? copy.globalOnly
          : (DEFAULT_GLOBAL_ONLY_WB_IDS.indexOf(copy.id) >= 0);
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
          normalizeWorldbookEntry(entry);
          return entry;
        });
        return copy;
      });

      if (!data.characters.every(function (c) { return c && typeof c === 'object'; })) {
        throw new Error('角色資料格式錯誤');
      }
      state.characters = data.characters.map(function (c, i) {
        const copy = Object.assign({}, c);
        copy.id = copy.id || ('char_imported_' + i);
        copy.name = copy.name || '未命名角色';
        copy.avatar = typeof copy.avatar === 'string' ? copy.avatar : '';
        copy.isPlayer = !!copy.isPlayer;
        ensureCharProfile(copy);
        return copy;
      });
      if (!state.characters.some(function (c) { return c.isPlayer; })) {
        state.characters.unshift({ id: 'char_player', name: '你', role: '玩家本人', avatar: '', isPlayer: true });
        ensureCharProfile(state.characters[0]);
      }

      const scriptIds = state.scripts.map(function (s) { return s.id; });
      state.activeScriptId = (typeof data.activeScriptId === 'string' && scriptIds.indexOf(data.activeScriptId) >= 0)
        ? data.activeScriptId
        : state.scripts[0].id;
      state.activeProtagonistIds = Array.isArray(data.activeProtagonistIds)
        ? data.activeProtagonistIds.filter(function (id) { return !!getMember(id); })
        : [];

      migrateCharactersToScriptCast();

      state.meta = Object.assign(clone(DEFAULTS.meta), (data.meta && typeof data.meta === 'object') ? data.meta : {});
      state.nowState = Object.assign(clone(DEFAULTS.nowState), (data.nowState && typeof data.nowState === 'object') ? data.nowState : {});
      state.nowValues = (data.nowValues && typeof data.nowValues === 'object') ? data.nowValues : {};
      // 舊備份沒有 wbAuto 時降級成空物件（開場判定會自己再挑一次）
      state.wbAuto = (data.wbAuto && typeof data.wbAuto === 'object') ? data.wbAuto : {};
      state.worldbookOverrides = normalizeWorldbookOverrides(data.worldbookOverrides, data.enabledWorldbookIds);
      state.storyEngine = typeof data.storyEngine === 'string' ? data.storyEngine : '';
      state.initSummary = typeof data.initSummary === 'string' ? data.initSummary : '';
      state.runInitAnswers = (data.runInitAnswers && typeof data.runInitAnswers === 'object') ? clone(data.runInitAnswers) : null;
      state.charNow = (data.charNow && typeof data.charNow === 'object') ? data.charNow : {};
      state.storySummary = (data.storySummary && Array.isArray(data.storySummary.sections))
        ? data.storySummary
        : clone(DEFAULTS.storySummary);
      state.turns = Array.isArray(data.turns)
        ? data.turns.filter(function (t) { return t && typeof t === 'object'; }).map(normalizeImportedTurn)
        : [];
      state.choices = Array.isArray(data.choices)
        ? data.choices.filter(function (c) { return c && typeof c === 'object' && typeof c.text === 'string'; })
        : [];
      state.saves = Array.isArray(data.saves)
        ? data.saves.filter(function (s) { return s && typeof s === 'object' && s.id && s.snapshot && typeof s.snapshot === 'object'; })
        : [];
      state.showPov = (typeof data.showPov === 'boolean') ? data.showPov : true;
      if (typeof data.lightTheme === 'boolean') state.lightTheme = data.lightTheme;

      state.simulatorTitle = typeof data.simulatorTitle === 'string' && data.simulatorTitle.trim()
        ? data.simulatorTitle
        : buildSessionTitle(state.scripts[0].title, state.activeProtagonistIds);
      state.titleManual = !!data.titleManual;

      state.activeApiId = (typeof data.activeApiId === 'string' && state.apiProfiles.some(function (p) { return p.id === data.activeApiId; }))
        ? data.activeApiId
        : (before.activeApiId && state.apiProfiles.some(function (p) { return p.id === before.activeApiId; })
            ? before.activeApiId
            : (state.apiProfiles[0] ? state.apiProfiles[0].id : ''));
      state.activeWbId = (typeof data.activeWbId === 'string' && state.worldbooks.some(function (b) { return b.id === data.activeWbId; }))
        ? data.activeWbId
        : (state.worldbooks[0] ? state.worldbooks[0].id : '');

      // 重設初始化草稿與 UI 狀態，避免新舊局混在一起
      state.init = defaultInitDraft(state.activeScriptId, state.activeProtagonistIds);
      state.settingsPage = 'menu';
      state.searchOpen = false;
      state.sidebarOpen = false;
      state.nowModalOpen = false;
      state.charStatusModalOpen = false;
      state.isGenerating = false;
      state.view = state.turns.length ? 'game' : 'home';

      const ok = await saveNowAsync();
      if (!ok) throw new Error('SAVE_FAILED');
      clearInitDraft();
      render(true);
      showToast(skippedKeyMismatch > 0
        ? '已匯入全部資料（部分 API 網址與本機不同，為安全起見已清空金鑰，請確認後重填）'
        : '已成功匯入全部資料（如為新裝置，請記得補填 API Key）');
    } catch (err) {
      Object.assign(state, before);
      render(true);
      showToast(err && err.message === 'SAVE_FAILED'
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
  const sc = getActiveScriptObj();
  const cast = sc ? ensureScriptCast(sc) : null;
  const player = cast ? cast.player : null;
  return {
    scriptId: state.activeScriptId,
    simulatorTitle: state.simulatorTitle,
    titleManual: !!state.titleManual,
    activeProtagonistIds: clone(state.activeProtagonistIds || []),
    showPov: !!state.showPov,
    meta: clone(state.meta || { time: '', location: '' }),
    nowState: clone(state.nowState || {}),
    nowValues: clone(state.nowValues || {}),
    storyEngine: state.storyEngine || '',
    initSummary: state.initSummary || '',
    runInitAnswers: state.runInitAnswers ? clone(state.runInitAnswers) : null,
    charNow: clone(state.charNow || {}),
    storySummary: clone(state.storySummary || DEFAULTS.storySummary),
    wbAuto: clone(state.wbAuto || {}),
    worldbookOverrides: clone((state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {}),
    styleEnabledAt: clone((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
    scriptCast: cast ? clone(cast) : null,
    turns: (state.turns || []).map((t) => {
      const c = Object.assign({}, t);
      delete c.isEditing; delete c.editBuffer;
      return c;
    }),
    choices: clone(state.choices || []),
    playerName: player ? player.name : '你',
    customChars: cast ? clone(cast.npcs || []) : []
  };
}

function applyRunSnapshot(snap, targetScriptId) {
  if (!snap) return;
  state.activeScriptId = targetScriptId || snap.scriptId || state.activeScriptId;
  state.simulatorTitle = snap.simulatorTitle || state.simulatorTitle;
  state.titleManual = !!snap.titleManual;
  state.activeProtagonistIds = clone(snap.activeProtagonistIds || []);
  state.showPov = typeof snap.showPov === 'boolean' ? snap.showPov : true;
  state.meta = clone(snap.meta || DEFAULTS.meta);
  state.nowState = clone(snap.nowState || DEFAULTS.nowState);
  state.nowValues = clone(snap.nowValues || {});
  state.storyEngine = snap.storyEngine || '';
  state.initSummary = snap.initSummary || '';
  state.runInitAnswers = (snap.runInitAnswers && typeof snap.runInitAnswers === 'object') ? clone(snap.runInitAnswers) : null;
  state.charNow = clone(snap.charNow || {});
  state.storySummary = clone(snap.storySummary || DEFAULTS.storySummary);
  state.wbAuto = clone(snap.wbAuto || {});
  state.worldbookOverrides = normalizeWorldbookOverrides(snap.worldbookOverrides, snap.enabledWorldbookIds);
  state.styleEnabledAt = (snap.styleEnabledAt && typeof snap.styleEnabledAt === 'object') ? clone(snap.styleEnabledAt) : {};
  state.turns = (snap.turns || []).map(normalizeImportedTurn);
  state.choices = clone(snap.choices || []);
  state.selectedChoiceKeys = [];

  const targetSc = (state.scripts || []).find(function (s) { return s && s.id === state.activeScriptId; }) || null;
  if (targetSc) {
    if (snap.scriptCast) {
      targetSc.cast = clone(snap.scriptCast);
      ensureScriptCast(targetSc);
      syncProtagIdsFromCast(targetSc);
    } else {
      const cast = ensureScriptCast(targetSc);
      if (snap.playerName) cast.player.name = snap.playerName;
      (snap.customChars || []).forEach((cc) => {
        if (!cast.npcs.some((x) => x.id === cc.id)) {
          cast.npcs.push(Object.assign({ avatar: '', isPlayer: false }, cc));
        }
      });
      if (!state.activeProtagonistIds.length) {
        syncProtagIdsFromCast(targetSc);
      }
    }
  }

  state.sidebarOpen = false;
  state.unreadTurnRound = 0;
  state.view = 'game';
  gameVisibleCount = GAME_TURN_INITIAL;
  gameScrollMemory = -1;
  pendingGameScrollRestore = true;
  saveSoon();
  render(true);
}

function syncScriptSaveBadge(scriptId) {
  const s = state.scripts.find((x) => x.id === scriptId);
  if (!s) return;
  const list = (state.saves || []).filter((x) => x.scriptId === scriptId);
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
    protagonistIds: clone(snap.activeProtagonistIds || []),
    playerName: snap.playerName || '你',
    round: currentRound(),
    location: (state.meta && state.meta.location) || '',
    gameTime: (state.meta && state.meta.time) || '',
    updatedAt: Date.now(),
    snapshot: snap
  }, extra || {});
}

function upsertAutoSave() {
  if (!state.activeScriptId || !state.turns.length) return;
  const snap = captureRunSnapshot();
  let rec = state.saves.find((s) => s.scriptId === state.activeScriptId && s.isAuto);
  if (!rec) {
    rec = { id: 'auto_' + state.activeScriptId, scriptId: state.activeScriptId, isAuto: true };
    state.saves.unshift(rec);
  }
  Object.assign(rec, saveRecordFromSnapshot(snap));
  syncScriptSaveBadge(state.activeScriptId);
}

function createNewSave() {
  if (guardNotGenerating('儲存進度')) return;
  if (!state.activeScriptId) return;
  const snap = captureRunSnapshot();
  state.saves.unshift(saveRecordFromSnapshot(snap, {
    id: 'save_' + Date.now(),
    scriptId: state.activeScriptId,
    isAuto: false
  }));
  syncScriptSaveBadge(state.activeScriptId);
  saveNow();
  render();
  showToast('已建立新存檔');
}

function overwriteSaveById(id) {
  if (guardNotGenerating('覆蓋存檔')) return;
  const rec = (state.saves || []).find((s) => s.id === id);
  if (!rec) return;
  openAppConfirm({
    title: '覆蓋存檔',
    lead: '確定要用目前進度（第 ' + currentRound() + ' 回）覆蓋這個存檔嗎？',
    iconName: 'save',
    confirmLabel: '確定覆蓋',
    danger: true,
    onConfirm: function () {
      if (guardNotGenerating('覆蓋存檔')) return;
      const target = (state.saves || []).find((s) => s.id === id);
      if (!target) return;
      const snap = captureRunSnapshot();
      Object.assign(target, saveRecordFromSnapshot(snap));
      syncScriptSaveBadge(target.scriptId);
      saveNow();
      render();
      showToast('已覆蓋保存');
    }
  });
}

function loadSaveById(id) {
  if (guardNotGenerating('讀取其他存檔')) return;
  const rec = (state.saves || []).find((s) => s.id === id);
  if (!rec || !rec.snapshot) return;
  if (!(rec.isAuto && rec.scriptId === state.activeScriptId)) {
    upsertAutoSave();
  }
  applyRunSnapshot(rec.snapshot, rec.scriptId);
  showToast('已讀取存檔（第 ' + rec.round + ' 回）');
}

function deleteSaveById(id) {
  const rec = (state.saves || []).find((s) => s.id === id);
  if (!rec || rec.isAuto) return;
  openAppConfirm({
    title: '刪除存檔',
    lead: '確定要刪除這個存檔嗎？',
    detail: '刪除後將無法復原。',
    iconName: 'trash',
    confirmLabel: '確定刪除',
    danger: true,
    onConfirm: function () {
      const target = (state.saves || []).find((s) => s.id === id);
      if (!target || target.isAuto) return;
      state.saves = state.saves.filter((s) => s.id !== id);
      syncScriptSaveBadge(target.scriptId);
      saveNow();
      render();
      showToast('已刪除存檔');
    }
  });
}

function exportSaveById(id) {
  const rec = (state.saves || []).find((s) => s.id === id);
  if (!rec || !rec.snapshot) return;
  const script = ensureScriptSchema(clone(getScript(rec.scriptId)));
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
  showToast('已匯出單局存檔（含劇本設定）');
}

function exportScriptJson(scriptId) {
  const sc = (state.scripts || []).find(function (s) { return s && s.id === scriptId; });
  if (!sc) { showToast('找不到這個劇本'); return; }
  const payload = {
    format: 'mayday_sim_script_v1',
    exportedAt: new Date().toISOString(),
    script: ensureScriptSchema(clone(sc))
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
  showToast('已匯出劇本「' + sc.title + '」');
}

function importScriptJsonFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = () => showToast('讀取劇本檔失敗');
  reader.onload = (ev) => {
    let data;
    try {
      data = JSON.parse(String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, ''));
    } catch (e) { showToast('匯入失敗：JSON 格式錯誤'); return; }
    if (data && data.format === 'mayday_sim_run_v1') {
      showToast('這是一份「單局存檔」檔，請到「存檔」頁點「匯入存檔」');
      return;
    }
    const rawScript = (data && data.format === 'mayday_sim_script_v1' && data.script && typeof data.script === 'object')
      ? data.script
      : ((data && typeof data === 'object' && !Array.isArray(data) && typeof data.title === 'string' && data.title.trim()) ? data : null);
    if (!rawScript) {
      showToast('這不是有效的劇本 JSON 檔');
      return;
    }
    try {
      const next = ensureScriptSchema(clone(rawScript));
      next.tag = '自訂劇本';
      next.status = 'new';
      next.savedNote = '';
      const dupId = !next.id || state.scripts.some((s) => s && s.id === next.id) || !!getBuiltinScriptSource(next.id);
      if (dupId) next.id = 'sim_' + Date.now();
      const dupTitle = state.scripts.some((s) => s && s.title === next.title);
      if (dupTitle) next.title = next.title + '（匯入）';
      state.scripts.push(next);
      saveSoon();
      render();
      showToast('已匯入劇本「' + next.title + '」');
    } catch (err) {
      showToast('匯入劇本失敗：格式不正確');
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
  return norm(ensureScriptSchema(clone(a))) !== norm(ensureScriptSchema(clone(b)));
}

function finalizeRunImport(scriptId, snap, targetSaveId) {
  if (guardNotGenerating('匯入存檔')) return;
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    showToast('匯入失敗：存檔內容格式損壞');
    return;
  }
  try {
    const cleanSnap = clone(snap);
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
      protagonistIds: clone(cleanSnap.activeProtagonistIds || []),
      playerName: cleanSnap.playerName || '你',
      round: round,
      location: (cleanSnap.meta && cleanSnap.meta.location) || '',
      gameTime: (cleanSnap.meta && cleanSnap.meta.time) || '',
      updatedAt: Date.now(),
      snapshot: cleanSnap
    };
    const existing = targetSaveId ? (state.saves || []).find((s) => s.id === targetSaveId && !s.isAuto) : null;
    if (existing) {
      Object.assign(existing, fields);
    } else {
      state.saves.unshift(Object.assign({ id: 'save_' + Date.now(), isAuto: false }, fields));
    }
    syncScriptSaveBadge(scriptId);
    applyRunSnapshot(cleanSnap, scriptId);
    upsertAutoSave();
    saveNow();
    showToast('已匯入並讀取單局存檔');
  } catch (err) {
    showToast('匯入失敗：' + ((err && err.message) || '存檔內容格式損壞'));
  }
}

function importRunFile(file, targetSaveId) {
  if (!file) return;
  if (guardNotGenerating('匯入存檔')) return;
  const reader = new FileReader();
  reader.onerror = () => showToast('讀取存檔失敗');
  reader.onload = (ev) => {
    let data;
    try {
      data = JSON.parse(String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, ''));
    } catch (e) { showToast('匯入失敗：JSON 格式錯誤'); return; }
    if (!data || data.format !== 'mayday_sim_run_v1' || !data.snapshot || typeof data.snapshot !== 'object' || Array.isArray(data.snapshot) || !data.script || typeof data.script !== 'object' || Array.isArray(data.script)) {
      showToast('這不是有效的單局存檔檔（若要匯入全部備份，請至設定中心）');
      return;
    }
    const incomingScript = ensureScriptSchema(clone(data.script));
    const match = state.scripts.find((s) => s.id === incomingScript.id)
      || state.scripts.find((s) => s.title === incomingScript.title);

    if (!match) {
      state.scripts.push(incomingScript);
      finalizeRunImport(incomingScript.id, data.snapshot, targetSaveId);
      return;
    }
    if (!scriptsDiffer(match, incomingScript)) {
      finalizeRunImport(match.id, data.snapshot, targetSaveId);
      return;
    }
    state.saveImportConflict = {
      existingId: match.id, existingTitle: match.title,
      incomingScript: incomingScript, snapshot: data.snapshot, targetSaveId: targetSaveId || ''
    };
    renderModalHost();
  };
  reader.readAsText(file, 'UTF-8');
}

function resolveSaveImportConflict(mode) {
  const c = state.saveImportConflict;
  if (!c) return;
  state.saveImportConflict = null;
  if (mode === 'keep') {
    finalizeRunImport(c.existingId, c.snapshot, c.targetSaveId);
  } else if (mode === 'update') {
    const idx = state.scripts.findIndex((s) => s.id === c.existingId);
    if (idx >= 0) { c.incomingScript.id = c.existingId; state.scripts[idx] = c.incomingScript; }
    finalizeRunImport(c.existingId, c.snapshot, c.targetSaveId);
  } else if (mode === 'copy') {
    const copy = clone(c.incomingScript);
    copy.id = 'sim_' + Date.now();
    copy.title = copy.title + '（匯入副本）';
    state.scripts.push(copy);
    finalizeRunImport(copy.id, c.snapshot, '');
  }
  renderModalHost();
}

/* ---------- 圖片壓縮（頭像用） ---------- */
const AVATAR_MAX_SIDE = 320;
const AVATAR_QUALITY = 0.85;
const AVATAR_MAX_BYTES = 12 * 1024 * 1024;

function compressImageFile(file) {
  return new Promise(function (resolve, reject) {
    if (!file) { resolve(''); return; }
    if (file.size > AVATAR_MAX_BYTES) { reject(new Error('TOO_LARGE')); return; }
    const reader = new FileReader();
    reader.onerror = function () { reject(new Error('READ_FAIL')); };
    reader.onload = function (ev) {
      const raw = String((ev.target && ev.target.result) || '');
      if (!/^data:image\//.test(raw)) { resolve(raw); return; }
      const img = new Image();
      img.onerror = function () { resolve(raw); };
      img.onload = function () {
        try {
          const w0 = img.naturalWidth || img.width || 0;
          const h0 = img.naturalHeight || img.height || 0;
          if (!w0 || !h0) { resolve(raw); return; }
          const scale = Math.min(1, AVATAR_MAX_SIDE / Math.max(w0, h0));
          const w = Math.max(1, Math.round(w0 * scale));
          const h = Math.max(1, Math.round(h0 * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(raw); return; }
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL('image/webp', AVATAR_QUALITY);
          if (!/^data:image\/webp/.test(out)) out = canvas.toDataURL('image/jpeg', AVATAR_QUALITY);
          resolve(out && out.length < raw.length ? out : raw);
        } catch (err) {
          resolve(raw);
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- toast ---------- */
let toastTimer = null;
function showToast(msg) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  let el = host.querySelector('.toast');
  if (!el) {
    host.innerHTML = '<div class="toast" role="status" aria-live="polite">' + icon('info') + '<span class="toast-msg"></span></div>';
    el = host.querySelector('.toast');
    if (el) void el.offsetWidth;
  }
  const span = el && el.querySelector('.toast-msg');
  if (span) span.textContent = String(msg == null ? '' : msg);
  if (el) el.classList.add('is-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (el) el.classList.remove('is-open');
  }, 2400);
}

/* AI 正在背景生成或整理摘要時，擋下會切走存檔或覆蓋目前進度的操作 */
function guardNotGenerating(actionLabel) {
  if (state.isGenerating) {
    showToast('AI 正在背景生成劇情，請等生成完成或回主線取消後再' + (actionLabel || '操作'));
    return true;
  }
  if (state.isSummarizing) {
    showToast('AI 正在背景整理劇情摘要，請等整理完成後再' + (actionLabel || '操作'));
    return true;
  }
  return false;
}

/* 只在原本畫面原地更新「新回合」小標籤，不重畫整頁、不打斷操作或捲動位置 */
function syncTurnReadyIndicator() {
  const ready = state.unreadTurnRound > 0;
  const btns = document.querySelectorAll('.top-actions [data-act="view-game"], .home-cta[data-act="view-game"]');
  btns.forEach(function (btn) {
    btn.classList.toggle('is-turn-ready', ready);
    let badge = btn.querySelector('.turn-ready-badge');
    if (ready && !badge) {
      badge = document.createElement('span');
      badge.className = 'turn-ready-badge';
      badge.textContent = '新回合';
      btn.appendChild(badge);
    } else if (!ready && badge) {
      badge.remove();
    }
  });
  const kicker = document.querySelector('.session-card .session-kicker');
  if (kicker) {
    kicker.classList.toggle('is-turn-ready', ready);
    const label = kicker.querySelector('span:last-child');
    if (label) {
      label.textContent = (ready ? '新回合已就緒 · 第 ' : '進行中 · 第 ') + currentRound() + ' 回';
    }
  }
}

/* AI 生成期間防止手機螢幕自動熄滅鎖定；結束或取消後自動解除 */
let screenWakeLock = null;
async function acquireScreenWakeLock() {
  if (screenWakeLock || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    screenWakeLock = lock;
    if (lock && typeof lock.addEventListener === 'function') {
      lock.addEventListener('release', function () {
        if (screenWakeLock === lock) screenWakeLock = null;
      });
    }
  } catch (e) { /* 不支援或權限不足時靜默略過 */ }
}
function releaseScreenWakeLock() {
  const lock = screenWakeLock;
  screenWakeLock = null;
  if (lock && typeof lock.release === 'function') {
    try { lock.release().catch(function () {}); } catch (e) {}
  }
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && isAnyGenerationActive()) {
    acquireScreenWakeLock();
  }
});

/* ---------- lookup helpers ---------- */
function getMember(id) { return MAYDAY_MEMBERS.find((m) => m.id === id) || null; }
function getScript(id) { return state.scripts.find((s) => s.id === id) || state.scripts[0]; }
function getBuiltinScriptSource(id) {
  const list = DEFAULTS && Array.isArray(DEFAULTS.scripts) ? DEFAULTS.scripts : [];
  return list.find(function (s) { return s && s.id === id; }) || null;
}
function findChar(id) {
  if (state.view === 'characters' || state.view === 'char-detail') {
    return getBaseChar(id);
  }
  return getMergedChar(getActiveScriptObj(), id) || getBaseChar(id);
}
function inferMemberIdFromTitle(title) {
  const s = String(title || '').trim();
  if (!s) return '';
  const sl = s.toLowerCase();
  const m = MAYDAY_MEMBERS.find(function (x) {
    if (x.id && sl === x.id.toLowerCase()) return true;
    if (x.shortName && s.indexOf(x.shortName) >= 0) return true;
    if (x.fullName) {
      if (s.indexOf(x.fullName) >= 0) return true;
      const realName = x.fullName.replace(/[（(][^）)]*[）)]/g, '').trim();
      if (realName && s.indexOf(realName) >= 0) return true;
    }
    if (Array.isArray(x.nicknames)) {
      return x.nicknames.some(function (n) {
        if (!n) return false;
        return /^[a-z0-9_]+$/i.test(n)
          ? new RegExp('(?:^|[^a-z0-9_])' + n.toLowerCase() + '(?:$|[^a-z0-9_])').test(sl)
          : s.indexOf(n) >= 0;
      });
    }
    return false;
  });
  return m ? m.id : '';
}
function getTurnPovs(turn) {
  if (!turn) return [];
  if (Array.isArray(turn.povs) && turn.povs.length) {
    const list = turn.povs.map(function (p) {
      if (!p) return null;
      if (typeof p === 'string') return { charId: '', title: '', paragraphs: [p] };
      const rawId = p.charId || '';
      return {
        charId: getMember(rawId) ? rawId : (inferMemberIdFromTitle(p.title) || inferMemberIdFromTitle(rawId) || rawId),
        title: p.title || '',
        paragraphs: Array.isArray(p.paragraphs) ? p.paragraphs.filter(function (x) { return typeof x === 'string' && x.trim(); }) : []
      };
    }).filter(function (p) { return p && p.paragraphs.length; });
    if (list.length) return list;
  }
  if (Array.isArray(turn.pov) && turn.pov.length) {
    const fallbackId = inferMemberIdFromTitle(turn.povTitle) || (state.activeProtagonistIds && state.activeProtagonistIds[0]) || '';
    const m = getMember(fallbackId);
    return [{
      charId: fallbackId,
      title: turn.povTitle || (m ? '【' + m.shortName + '視角】' : '【男主視角】'),
      paragraphs: turn.pov.filter(function (x) { return typeof x === 'string' && x.trim(); })
    }];
  }
  return [];
}
function defaultPovTitle() {
  const id = (state.activeProtagonistIds && state.activeProtagonistIds[0]) || '';
  const m = getMember(id);
  return m ? '【' + m.shortName + '視角】' : '【男主視角】';
}

/* 回合數的唯一來源：實際存在的最後一回 */
function currentRound() {
  let r = 1;
  (state.turns || []).forEach(function (turn) {
    const n = Number(turn && turn.round);
    if (n > r) r = n;
  });
  return r;
}

function formatProtagonistNames(ids) {
  const names = (ids || []).map((id) => {
    const m = getMember(id);
    return m ? m.shortName : '';
  }).filter(Boolean);
  if (!names.length) return '無特定對象';
  if (names.length === 5) return '五月天全員';
  return names.join('・');
}

function buildSessionTitle(scriptTitle) {
  const st = String(scriptTitle || '戀愛模擬器');
  return /^五月天/.test(st) ? st : '五月天｜' + st;
}

function resolveChar(msg) {
  if (msg && msg.characterId) {
    const byId = findChar(msg.characterId);
    if (byId) return byId;
  }
  if (msg && msg.sender) {
    const byName = getScriptCharacters(getActiveScriptObj(), true).find((c) => c.name === msg.sender);
    if (byName) return byName;
  }
  return null;
}
function isPlayerMsg(msg) {
  const c = resolveChar(msg);
  if (c) return !!c.isPlayer;
  return msg && msg.sender === '你';
}
function msgName(msg) {
  const c = resolveChar(msg);
  return c ? c.name : ((msg && msg.sender) || '未知角色');
}
function msgAvatar(msg) {
  const c = resolveChar(msg);
  return c && c.avatar ? c.avatar : '';
}
function msgInitial(msg) {
  const n = msgName(msg).trim();
  return n ? n.charAt(0) : '?';
}
function sameSender(a, b) {
  if (!a || !b) return false;
  const ca = resolveChar(a), cb = resolveChar(b);
  if (ca && cb) return ca.id === cb.id;
  return msgName(a) === msgName(b);
}
function avatarSrcInfo(raw) {
  const s = String(raw || '').trim();
  if (!s) return { src: '', base: '' };
  if (/^(data:|https?:|blob:|file:)/i.test(s)) return { src: s, base: '' };
  if (/\.[a-z0-9]{2,5}(?:[?#].*)?$/i.test(s)) return { src: s, base: '' };
  return { src: s + '.png', base: s };
}

function avatarImgHTML(raw, alt, initial, id, extraBases) {
  const info = avatarSrcInfo(raw);
  if (!info.src) return esc(initial);
  let attrs = '';
  if (info.base) {
    // 候選基底：主基底 → assets/<角色ID> → 呼叫端指定的其他位置
    const bases = [info.base];
    if (id) bases.push(ASSETS.root + id);
    (extraBases || []).forEach(function (b) { if (b && b !== info.base && bases.indexOf(b) < 0) bases.push(b); });
    attrs += ' data-avatar-bases="' + esc(bases.join('|')) + '" data-avatar-bi="0" data-avatar-ext="0"';
  }
  return '<img src="' + esc(info.src) + '" alt="' + esc(alt) + '"' + attrs + ' data-initial="' + esc(initial) + '">';
}

function avatarHTML(msg, extraClass) {
  const me = isPlayerMsg(msg);
  const initial = msgInitial(msg);
  const c = resolveChar(msg);
  return '<div class="avatar ' + (me ? 'me ' : '') + (extraClass || '') + '" data-initial="' + esc(initial) + '">' +
    (c ? avatarImgFor(c, 'chat', msgName(msg), initial) : avatarImgHTML(msgAvatar(msg), msgName(msg), initial, '')) +
  '</div>';
}

/* 圖片載入失敗時，依序試其他副檔名；全部失敗就退回姓名首字。 */
window.addEventListener('error', function (e) {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || !img.closest) return;
  const holder = img.closest('.avatar, .post-avatar, .member-rich-card');
  if (!holder) return;
  const exts = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
  const bases = String(img.getAttribute('data-avatar-bases') || '').split('|').filter(Boolean);
  if (bases.length) {
    let bi = Number(img.getAttribute('data-avatar-bi') || 0);
    let ei = Number(img.getAttribute('data-avatar-ext') || 0) + 1;
    if (ei >= exts.length) { bi += 1; ei = 0; }
    if (bi < bases.length) {
      img.setAttribute('data-avatar-bi', String(bi));
      img.setAttribute('data-avatar-ext', String(ei));
      img.src = bases[bi] + '.' + exts[ei];
      return;
    }
  }
  const initial = holder.getAttribute('data-initial') || img.getAttribute('data-initial') || '?';
  img.remove();
  if (!holder.textContent.trim()) holder.textContent = initial;
}, true);

/* ---------- theme & root render ---------- */
const _lightBgCache = Object.create(null);
let _lightBgTheme = '';

function applyLightBackground(theme) {
  _lightBgTheme = theme;
  if (_lightBgCache[theme]) {
    document.documentElement.style.setProperty('--light-bg-img', 'url("' + _lightBgCache[theme] + '")');
    return;
  }
  const exts = ['png', 'jpg', 'jpeg', 'webp'];
  const short = String(theme || 'mayday').replace(/^char_/, '');
  const bases = short && short !== 'mayday'
    ? ['assets/bg/' + short, 'assets/bg/' + theme, 'assets/bg/mayday']
    : ['assets/bg/mayday'];
  const candidates = [];
  bases.forEach(function (b) {
    exts.forEach(function (ext) { candidates.push(b + '.' + ext); });
  });
  candidates.push('IMG_5666.PNG');

  let idx = 0;
  function tryNext() {
    if (_lightBgTheme !== theme || idx >= candidates.length) return;
    const src = candidates[idx++];
    const probe = new Image();
    probe.onload = function () {
      _lightBgCache[theme] = src;
      if (_lightBgTheme === theme) {
        document.documentElement.style.setProperty('--light-bg-img', 'url("' + src + '")');
      }
    };
    probe.onerror = tryNext;
    probe.src = src;
  }
  tryNext();
}

function applyTheme() {
  let theme = 'mayday';
  if (state.view === 'game' && state.activeProtagonistIds.length === 1) {
    theme = state.activeProtagonistIds[0];
  }
  document.documentElement.setAttribute('data-theme', theme);
  if (state.lightTheme) {
    document.documentElement.setAttribute('data-appearance', 'light');
    applyLightBackground(theme);
  } else {
    document.documentElement.removeAttribute('data-appearance');
  }

  // 讓手機瀏覽器的狀態欄跟著目前主題的背景色走
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--obsidian').trim();
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  if (bg) meta.setAttribute('content', bg);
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
  const protagLabel = formatProtagonistNames(getSaveProtagIds(rec));
  const delBtn = rec.isAuto
    ? ''
    : '<button class="save-slot-del" data-act="' + delAct + '" data-id="' + esc(rec.id) + '" aria-label="刪除這個存檔">' + icon('trash') + '</button>';

  let actionsHTML;
  if (!isModal && !rec.isAuto) {
    actionsHTML = '<div class="save-slot-btns">' +
        '<div class="save-slot-row2">' +
          '<button class="btn" data-act="save-overwrite" data-id="' + esc(rec.id) + '">' + icon('save') + '<span>覆蓋保存</span></button>' +
          '<button class="btn btn-primary" data-act="' + loadAct + '" data-id="' + esc(rec.id) + '">' + icon('rotate') + '<span>讀取</span></button>' +
        '</div>' +
        '<div class="save-slot-row2">' +
          '<button class="btn" data-act="' + exportAct + '" data-id="' + esc(rec.id) + '">' + icon('download') + '<span>匯出</span></button>' +
          '<label class="btn">' + icon('upload') + '<span>匯入</span>' +
            '<input type="file" accept=".json,application/json" data-run-import="' + esc(rec.id) + '" style="display:none">' +
          '</label>' +
          delBtn +
        '</div>' +
      '</div>';
  } else {
    actionsHTML = '<div class="save-slot-row2">' +
        '<button class="btn btn-primary" data-act="' + loadAct + '" data-id="' + esc(rec.id) + '">' + icon('rotate') + '<span>讀取</span></button>' +
        '<button class="btn" data-act="' + exportAct + '" data-id="' + esc(rec.id) + '">' + icon('download') + '<span>匯出</span></button>' +
        delBtn +
      '</div>';
  }

  const saveTitle = String(rec.title || (rec.snapshot && rec.snapshot.simulatorTitle) || '').trim();
  return '<div class="save-slot-card">' +
    '<div class="save-slot-head">' +
      '<span class="row" style="gap:6px">' +
        '<span class="save-slot-num">' + esc(slotLabel) + '</span>' +
        '<span class="mini-tag subtle">' + esc(protagLabel) + '</span>' +
      '</span>' +
      '<span class="save-slot-time">' + icon('clock') + '<span>' + esc(formatSaveTime(rec.updatedAt)) + '</span></span>' +
    '</div>' +
    '<div class="save-slot-info">' +
      (saveTitle ? '<div class="save-slot-title">' + esc(saveTitle) + '</div>' : '') +
      '<div class="' + (saveTitle ? 'save-slot-meta' : 'save-slot-title') + '">' + esc(rec.playerName || '你') + ' <span class="round-txt">· 第 ' + esc(rec.round) + ' 回合</span></div>' +
      '<div class="save-slot-loc">' + icon('pin') + '<span>' + esc(locLine) + '</span></div>' +
    '</div>' +
    actionsHTML +
  '</div>';
}

function saveSlotOrder(rec) {
  const m = rec && typeof rec.id === 'string' && rec.id.match(/^save_(\d+)/);
  return m ? Number(m[1]) : (rec && rec.updatedAt) || 0;
}

function renderScriptSavesModal() {
  const sid = state.saveBrowserScriptId;
  if (!sid) return '';
  const script = state.scripts.find(function (x) { return x.id === sid; });
  const allForScript = (state.saves || []).filter(function (s) { return s && s.scriptId === sid; });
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
        '<div class="drawer-title">' + icon('save') + '<span>存檔・' + esc(script ? script.title : '劇本') + '</span></div>' +
        '<button class="icon-btn" data-act="script-saves-close" aria-label="關閉">' + icon('close') + '</button>' +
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

function renderModalHost() {
  const host = document.getElementById('modal-host');
  if (!host) return;

  const html = renderNowModal() + renderCharStatusModal() + renderScriptSavesModal() + renderSaveConflictModal() + renderConfirmModal();
  const currentBox = host.querySelector('.modal-box');

  // 若同一個彈窗已經開著，只更新內容，不重建 backdrop，
  // 避免每次點擊彈窗內按鈕都重播 fade / modal-in 動畫而閃爍。
  if (currentBox && html) {
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    if (wrap.children.length === 1 && host.children.length === 1) {
      const nextBackdrop = wrap.firstElementChild;
      const nextBox = nextBackdrop ? nextBackdrop.querySelector('.modal-box') : null;
      const currentBackdrop = currentBox.parentElement;
      if (nextBox && currentBackdrop && nextBackdrop.getAttribute('data-act') === currentBackdrop.getAttribute('data-act')) {
        currentBox.innerHTML = nextBox.innerHTML;
        autoGrowAllTextareas(currentBox);
        return;
      }
    }
  }

  host.innerHTML = html;
  autoGrowAllTextareas(host);
}

/* ---------- 主線閱讀位置：離開再回來時，停在上次看到的地方 ---------- */
const GAME_TURN_INITIAL = 10;
const GAME_TURN_STEP = 10;
let gameVisibleCount = GAME_TURN_INITIAL;
let gameLoadingOlder = false;
let isRestoringGameScroll = false;
let gameScrollMemory = -1;
let pendingGameScrollRestore = false;
let lastMainScrollTop = 0;

function getVisibleTurnStartIndex() {
  const total = Array.isArray(state.turns) ? state.turns.length : 0;
  if (total <= gameVisibleCount) return 0;
  return Math.max(0, total - gameVisibleCount);
}

function renderOlderTurnsSentinel(remainingCount) {
  if (!remainingCount || remainingCount <= 0) return '';
  return '<button type="button" class="older-turns-sentinel" id="older-turns-sentinel" data-act="load-older-turns">' +
    '往上捲動自動載入更早的回合（還有 ' + remainingCount + ' 回）' +
  '</button>';
}

function loadOlderTurns() {
  if (state.view !== 'game' || gameLoadingOlder) return;
  const oldStart = getVisibleTurnStartIndex();
  if (oldStart <= 0) return;
  const main = document.getElementById('main');
  const sc = getGameScroller();
  if (!main || !sc) return;

  gameLoadingOlder = true;
  const newStart = Math.max(0, oldStart - GAME_TURN_STEP);
  gameVisibleCount = state.turns.length - newStart;

  const prevScrollHeight = sc.scrollHeight;
  const prevScrollTop = sc.scrollTop;

  const temp = document.createElement('div');
  temp.innerHTML = state.turns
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

  if (state.lightTheme) {
    syncAutumnGameFramesForNodes(newTurns, newPapers);
    newTurns.forEach(watchLyricWrap);
  }

  const delta = sc.scrollHeight - prevScrollHeight;
  if (delta > 0) {
    sc.scrollTop = prevScrollTop + delta;
    gameScrollMemory = sc.scrollTop;
    lastMainScrollTop = sc.scrollTop;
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
  lastMainScrollTop = sc.scrollTop;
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

/* 依固定在底部的行動列實際高度補齊主線底部留白，避免遮住正文或生成思考框 */
function syncFooterPadding() {
  const m = document.getElementById('main');
  const f = document.querySelector('.footer');
  const btn = document.getElementById('scroll-bottom-btn');
  if (m) {
    if (state.view === 'game' && f) {
      m.style.paddingBottom = (f.offsetHeight + 24) + 'px';
    } else {
      m.style.paddingBottom = '';
    }
  }
  if (btn && f) {
    btn.style.bottom = (f.offsetHeight + 12) + 'px';
  }
}
window.addEventListener('resize', function () {
  if (state.view === 'game') syncFooterPadding();
});

/* 記住主線捲動位置 */
window.addEventListener('scroll', function (e) {
  if (state.view !== 'game') return;
  const t = e.target;
  const isPage = (t === window) || (t === document) || (t === document.documentElement) || (t === document.body);
  const isMain = !!(t && t.id === 'main');
  if (!isPage && !isMain) return;
  const sc = getGameScroller();
  if (!sc) return;
  syncScrollBottomBtn();
  if (state.isGenerating) return;
  gameScrollMemory = sc.scrollTop;
  lastMainScrollTop = sc.scrollTop;
  if (!pendingGameScrollRestore && !isRestoringGameScroll && sc.scrollTop <= 360 && getVisibleTurnStartIndex() > 0) {
    loadOlderTurns();
  }
}, true);

/* ============================================================
   淺色美化主題（秋季暖金玻璃／羊皮紙）專用裝飾與渲染工具
   ============================================================ */
let autumnFontsReady = false;
let autumnFontsLocal = false;
let cleanupAutumnHome = null;
let cleanupAutumnGameFrames = null;
let autumnFrameUid = 0;
let autumnGameRo = null;

const AG_LEAF_SVG = '<svg class="ag-leaf" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.5 4.5c-5.8.2-10.2 2.9-12.3 7.6-.6 1.4-.9 2.9-.9 4.4l-2.3 2.3a.75.75 0 1 0 1.06 1.06l2.3-2.3c1.5 0 3-.3 4.4-.9 4.7-2.1 7.4-6.5 7.6-12.3a.5.5 0 0 0-.5-.5zM8.6 15.4c.5-2.6 2.5-5.6 6.2-7.5-2.8 2.2-4.6 4.7-5.4 7.3-.3.1-.5.1-.8.2z"/></svg>';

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

const SIDEBAR_SESSION_FRAME =
  '<div class="preview-sidebar-frame" aria-hidden="true">' +
    buildSidebarCornerSvg('tl') +
    buildSidebarCornerSvg('tr') +
    buildSidebarCornerSvg('br') +
    buildSidebarCornerSvg('bl') +
  '</div>';

function sidebarSectionHeading(label, subtitle) {
  return '<div class="sidebar-section-label">' + label + '<em lang="en">' + subtitle + '</em></div>' +
    '<svg class="preview-sidebar-branch" viewBox="0 0 340 18" preserveAspectRatio="xMidYMid meet" fill="none" aria-hidden="true">' +
      '<path d="M2 13C58 7.5 118 8.8 186 11.2C244 13.2 292 10.2 338 8.8" stroke="currentColor" stroke-width="0.72" stroke-linecap="round" opacity="0.68"/>' +
      '<path d="M240 11.5C245.5 6.2 253.2 3.8 261.2 4.4C255.6 9.8 247.8 12.4 240 11.5Z" fill="currentColor" opacity="0.68"/>' +
      '<path d="M241.8 11C247.2 8.4 252.6 6.6 258.2 5.3" stroke="#34261b" stroke-width="0.55" stroke-linecap="round" opacity="0.34"/>' +
    '</svg>';
}

function renderBookletStoryButton() {
  if (!state.activeScriptId) return '';
  return '<button type="button" class="btn settings-header-story' + (state.unreadTurnRound ? ' is-turn-ready' : '') + '" data-act="view-game">' +
    icon('play') + '<span>主線</span>' +
    (state.unreadTurnRound ? '<span class="turn-ready-badge">新回合</span>' : '') +
  '</button>';
}

function renderBookletTitle(title, subtitle, withLeaf) {
  const titleLength = Math.max(1, Array.from(title.replace(/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi, '字')).length);
  return '<h2 class="page-title" style="--page-title-length:' + titleLength + '">' + title + '<em class="settings-booklet-detail" lang="en">' + subtitle + '</em>' +
    '<svg class="settings-title-curves settings-booklet-detail" viewBox="0 0 250 15" preserveAspectRatio="none" aria-hidden="true">' +
      (withLeaf
        ? '<path d="M3 13C27 3 49 2 76 8M177 11C197 13 209 11 221 6C231 2 241 2 247 3" fill="none" stroke="currentColor" stroke-width=".63" opacity=".77"/>' +
          '<path d="M207 10C209 6 214 4 220 4C216 8 212 10 207 10Z" fill="currentColor" opacity=".64"/>' +
          '<g class="settings-title-points" fill="currentColor"><circle cx="68" cy="5.6" r="1" opacity=".83"/><circle cx="185" cy="10.9" r=".65" opacity=".61"/></g>'
        : '<path d="M2 12C20 5 43 4 75 7M180 9C202 11 227 8 247 2" fill="none" stroke="currentColor" stroke-width=".6" opacity=".66"/>') +
    '</svg></h2>';
}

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
  if (cleanupAutumnGameFrames) cleanupAutumnGameFrames();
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
  cleanupAutumnGameFrames = function () {
    if (autumnGameRo) {
      autumnGameRo.disconnect();
      autumnGameRo = null;
    }
    cleanupAutumnGameFrames = null;
  };
}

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
      if (lyric) syncLyricLines(lyric);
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
    const previous = displayLanguage ? displayLanguage.originalText(source.firstChild) : source.textContent;
    const next = pickRandomLyric(previous);
    if (next) {
      lyric.innerHTML = renderLyricText(next);
      syncLyricLines(lyric);
    }
  }, 10000) : null;

  cleanupAutumnHome = function () {
    clearTimeout(fontDeadline);
    clearInterval(lyricTimer);
    cleanupAutumnHome = null;
  };
}

function renderAutumnHome(hasActive, activeScript, playerName, apiReady) {
  const isTurnReady = !!state.unreadTurnRound;
  const apiHintHtml = apiReady
    ? ''
    : '<button class="autumn-api-hint" type="button" data-act="api-hint-open">' +
        '<span>尚未設定 API · 前往設定</span>' +
        '<span class="autumn-api-hint-arrow" aria-hidden="true">→</span>' +
      '</button>';

  function renderMemoryNav(modifier, action, zh, en, extraAttrs, extraClass, badgeHtml) {
    return '<button class="mem-nav-item mem-nav-item--' + modifier + (extraClass ? ' ' + extraClass : '') + '" type="button" data-act="' + esc(action) + '"' + (extraAttrs || '') + '>' +
      '<span class="mem-nav-dot" aria-hidden="true"></span>' +
      '<span class="mem-nav-text">' +
        '<span class="mem-nav-zh"><span>' + esc(zh) + '</span>' + (badgeHtml || '') + '</span>' +
        '<span class="mem-nav-en" lang="en">' + esc(en) + '</span>' +
      '</span>' +
    '</button>';
  }

  let memoInnerHtml = '';
  let navPrimaryHtml = '';
  let navRestartHtml = '';

  if (hasActive) {
    const rawTitle = state.simulatorTitle || (activeScript && activeScript.title) || '五月天｜戀愛模擬器';
    const titleParts = rawTitle.split('｜');
    const titleName = titleParts[0] || '五月天';
    const titleSub = titleParts.slice(1).join('｜');
    const round = currentRound();
    const castItems = (state.activeProtagonistIds || []).map(function (id) {
      const m = getMember(id);
      if (!m) return '';
      const dotStyle = m.color ? ' style="--member-color:' + esc(m.color) + '"' : '';
      return '<span class="memo-member"><span class="memo-member-dot"' + dotStyle + ' aria-hidden="true"></span><span class="memo-v">' + esc(m.shortName) + '</span></span>';
    }).filter(Boolean);
    const castHtml = castItems.length
      ? '<span class="memo-k">對象</span>' + castItems.join('')
      : '<span class="memo-v">無特定對象</span>';
    const locationHtml = state.meta.location
      ? '<div class="memo-line memo-line--location"><span>' +
          esc(state.meta.location).replace(/([·・])(\s*)/g, '$1</span>$2<wbr><span>') +
        '</span></div>'
      : '';
    const timeHtml = state.meta.time
      ? '<div class="memo-line memo-line--time">' + esc(state.meta.time) + '</div>'
      : '';

    memoInnerHtml =
      '<div class="memo-status' + (isTurnReady ? ' is-turn-ready' : '') + '">' +
        (isTurnReady
          ? '<span class="memo-ready-dot" aria-hidden="true"></span><span>新回合已就緒 · 第 ' + esc(round) + ' 回</span>'
          : '目前存檔 · 第 ' + esc(round) + ' 回') +
      '</div>' +
      '<h1 class="memo-title">' +
        '<span>' + esc(titleName) + '</span>' +
        '<span class="memo-title-sep" aria-hidden="true"' + (titleSub ? '' : ' hidden') + '></span>' +
        (titleSub ? '<span>' + esc(titleSub) + '</span>' : '') +
      '</h1>' +
      '<div class="memo-details">' +
        '<div class="memo-line memo-line--people">' +
          '<span class="memo-pair"><span class="memo-k">玩家</span><span class="memo-v">' + esc(playerName) + '</span></span>' +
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
      ' data-script-id="' + esc(activeScript.id) + '"',
      '',
      ''
    );
  } else {
    const titleParts = (state.simulatorTitle || '五月天｜戀愛模擬器').split('｜');
    const titleName = titleParts[0] || '五月天';
    const titleSub = titleParts.slice(1).join('｜') || '戀愛模擬器';

    memoInnerHtml =
      '<div class="memo-status">故事尚未開始</div>' +
      '<h1 class="memo-title">' +
        '<span>' + esc(titleName) + '</span>' +
        '<span class="memo-title-sep" aria-hidden="true"' + (titleSub ? '' : ' hidden') + '></span>' +
        (titleSub ? '<span>' + esc(titleSub) + '</span>' : '') +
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

  const homeLyric = pickRandomLyric() || '然後呢，一起走吧';
  const footerHtml =
    '<footer id="layer-footer">' +
      apiHintHtml +
      '<div class="save-footer" aria-hidden="true">' +
        (apiReady ? '<div class="save-lyric">' + renderLyricText(homeLyric) + '</div>' : '') +
        '<div class="save-eq"><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
      '</div>' +
    '</footer>';

  const shellClasses = 'autumn-home-shell' +
    (autumnFontsReady ? '' : ' fonts-pending') +
    (autumnFontsLocal ? ' fonts-local' : '');

  return '<div class="' + shellClasses + '" id="main">' +
    '<main class="stage" aria-label="五月天戀愛模擬器主畫面">' +
      '<div id="layer-bg">' +
        '<img src="assets/bg/home-autumn-bg-clean.PNG" alt="秋日楓葉暖陽背景" />' +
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
          '<defs><symbol id="chime-raindrop" viewBox="48 748 39 57" overflow="hidden"><image href="assets/bg/IMG_5701.PNG" width="941" height="1671" /></symbol></defs>' +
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
          '<img class="windchime-img windchime-img--glow" src="assets/bg/IMG_5721.PNG" alt="" />' +
          '<img class="windchime-img windchime-img--back" src="assets/bg/IMG_5723.PNG" alt="" />' +
          '<img class="windchime-img windchime-img--tag" src="assets/bg/IMG_5722.PNG" alt="" />' +
          '<img class="windchime-img windchime-img--front" src="assets/bg/IMG_5724.PNG" alt="" />' +
        '</div>' +
      '</div>' +
      '<section id="layer-polaroids" aria-hidden="true">' +
        '<div class="polaroid polaroid--sunset">' +
          '<div class="polaroid-photo"><img class="polaroid-photo-img" src="assets/bg/home-polaroid-left.jpg" data-base="assets/bg/home-polaroid-left" onerror="var e=[\'png\',\'PNG\',\'jpg\',\'JPG\',\'jpeg\',\'webp\'],i=+(this.dataset.ei||0);if(i<e.length){this.dataset.ei=i+1;this.src=this.dataset.base+\'.\'+e[i];}else{this.onerror=null;}" alt="" /></div>' +
        '</div>' +
        '<div class="polaroid polaroid--group">' +
          '<div class="polaroid-photo"><img class="polaroid-photo-img" src="assets/bg/home-polaroid-right.PNG" data-base="assets/bg/home-polaroid-right" onerror="var e=[\'jpg\',\'png\',\'PNG\',\'JPG\',\'jpeg\',\'webp\'],i=+(this.dataset.ei||0);if(i<e.length){this.dataset.ei=i+1;this.src=this.dataset.base+\'.\'+e[i];}else{this.onerror=null;}" alt="" /></div>' +
        '</div>' +
      '</section>' +
      '<header id="layer-header">' +
        '<div class="header-right">' +
          '<div class="brand-title">MAYDAY SIMULATOR</div>' +
          '<div class="brand-version">' + esc(APP_VERSION) + '</div>' +
          '<div class="brand-dash" aria-hidden="true"></div>' +
        '</div>' +
      '</header>' +
      '<section id="layer-memo" class="' + (hasActive ? '' : 'is-empty-state') + '" aria-label="' + (hasActive ? '目前存檔資訊' : '故事尚未開始') + '">' +
        '<div class="memo-sheet">' +
          '<img class="memo-paper-img" src="assets/bg/memo.PNG" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'assets/bg/memo.png\';}else{this.onerror=null;}" alt="" />' +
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

function render(resetScroll) {
  if (cleanupAutumnHome) cleanupAutumnHome();
  if (cleanupAutumnGameFrames) cleanupAutumnGameFrames();
  if (lyricWrapObserver) lyricWrapObserver.disconnect();
  // 刻意保留（稽核 MIX-02）：開局問答期間每次重畫都順手存一次草稿，確保中途離開不會丟。
  // 若要改成「畫歸畫、存歸存」，必須把各輸入事件都補上存檔，漏一個就會掉草稿。
  if (state.view === 'init') saveInitDraft();
  applyTheme();
  const oldMain = document.getElementById('main');
  const scroll = oldMain ? oldMain.scrollTop : 0;
  const pageScroll = (typeof window.pageYOffset === 'number') ? window.pageYOffset : 0;
  let bodyHTML;
  if (state.view === 'home') bodyHTML = renderHome();
  else if (state.view === 'scripts') bodyHTML = renderScriptsView();
  else if (state.view === 'saves') bodyHTML = renderAllSavesView();
  else if (state.view === 'script-edit') bodyHTML = renderScriptEditView();
  else if (state.view === 'txt-import') bodyHTML = renderTxtImportView();
  else if (state.view === 'init') bodyHTML = renderInitView();
  else if (state.view === 'characters') bodyHTML = renderCharactersView();
  else if (state.view === 'char-detail') bodyHTML = renderGlobalCharDetailView();
  else if (state.view === 'settings') bodyHTML = renderSettings();
  else bodyHTML = renderGame();

  document.getElementById('app').innerHTML =
    renderHeader() +
    bodyHTML +
    renderSearchModal() +
    renderExitModal();

  renderModalHost();
  renderSidebarHost();
  autoGrowAllTextareas(document.getElementById('app'));

  if (state.view === 'game') {
    if (state.isGenerating) paintStreamPreview();
    syncFooterPadding();
  }

  if (!resetScroll) {
    const m = document.getElementById('main');
    if (m) m.scrollTop = scroll;
    const pageScroller = document.scrollingElement || document.documentElement;
    if (pageScroller && pageScroll) pageScroller.scrollTop = pageScroll;
  } else {
    const m = document.getElementById('main');
    if (m) m.scrollTop = 0;
    const pageScroller = document.scrollingElement || document.documentElement;
    if (pageScroller) pageScroller.scrollTop = 0;
  }
  if (state.view === 'game') {
    const sc = getGameScroller();
    lastMainScrollTop = sc ? sc.scrollTop : 0;
  }

  if (pendingGameScrollRestore && state.view === 'game') {
    pendingGameScrollRestore = false;
    isRestoringGameScroll = true;
    const restoreGameScroll = function () {
      const m = document.getElementById('main');
      if (!m) {
        isRestoringGameScroll = false;
        return;
      }
      syncFooterPadding();
      const sc = getGameScroller();
      if (!sc) {
        isRestoringGameScroll = false;
        return;
      }
      const max = Math.max(0, sc.scrollHeight - sc.clientHeight);
      const atBottom = gameScrollMemory < 0 || gameScrollMemory >= max - 80;
      sc.scrollTop = atBottom ? max : Math.min(gameScrollMemory, max);
      lastMainScrollTop = sc.scrollTop;
    };
    restoreGameScroll();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        restoreGameScroll();
        isRestoringGameScroll = false;
      });
    } else {
      isRestoringGameScroll = false;
    }
  }

  if (state.view === 'home' && state.lightTheme) {
    initAutumnHome();
  }
  if (state.view === 'game' && state.lightTheme) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(initAutumnGameFrames);
    else initAutumnGameFrames();
  }
  if (state.lightTheme && (state.view === 'home' || state.view === 'game')) {
    watchLyricWrap(document.getElementById('app'));
  }

  if (state.view === 'game') {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        syncFooterPadding();
        syncScrollBottomBtn();
      });
    } else {
      syncScrollBottomBtn();
    }
  }
}

/* ---------- header ---------- */
function renderHeader() {
  if (state.view !== 'game') return '';
  const inGame = true;
  const headerTitle = inGame ? state.simulatorTitle : '五月天模擬器';

  return '' +
    '<header class="header' + (inGame && state.lightTheme ? ' autumn-game-header' : '') + '">' +
      '<div class="topbar">' +
        '<button class="icon-btn" data-act="view-home" aria-label="回到五月天模擬器主頁">' + icon('crown') + '</button>' +
        '<div class="brand">' +
          (inGame && state.editingTitle
            ? '<input id="title-input" class="title-input" data-bind="simulatorTitle" data-live="brand" value="' + esc(state.simulatorTitle) + '">'
            : (inGame
                ? '<button class="title-btn" data-act="title-edit"><span id="brand-title">' + esc(headerTitle) + '</span>' + icon('pen', 'pen') + '</button>'
                : '<button class="title-btn" data-act="view-home"><span>' + esc(headerTitle) + '</span></button>')) +
        '</div>' +
        '<div class="top-actions">' +
          (inGame
            ? '<button class="icon-btn" data-act="search-open" aria-label="搜尋劇情紀錄">' + icon('search') + '</button>' +
              '<button class="icon-btn" data-act="open-sidebar" aria-label="開啟側邊欄選單">' + icon('menu') + '</button>'
            : '') +
          (!inGame && state.activeScriptId
            ? '<button class="btn' + (state.unreadTurnRound ? ' is-turn-ready' : '') + '" data-act="view-game">' +
                icon('book') + '<span>主線</span>' +
                (state.unreadTurnRound ? '<span class="turn-ready-badge">新回合</span>' : '') +
              '</button>'
            : '') +
        '</div>' +
      '</div>' +
      (inGame ? renderMetaBar() : '') +
    '</header>';
}

function renderMetaBar() {
  const turns = Array.isArray(state.turns) ? state.turns : [];
  const curRound = currentRound();
  const roundControl = turns.length
    ? '<details class="round-jump" id="round-jump">' +
        '<summary class="round-pill round-jump-trigger" aria-label="選擇要跳轉的回合">' +
          '<span># 第 ' + esc(curRound) + ' 回</span>' +
          '<span class="round-jump-chevron" aria-hidden="true">' + icon('chevronDown') + '</span>' +
        '</summary>' +
        '<div class="round-jump-menu" role="listbox" aria-label="跳轉至指定回合">' +
          turns.map(function (t, idx) {
            const r = (t && t.round != null) ? t.round : (idx + 1);
            const sub = [t && t.time, t && t.location].filter(Boolean).join(' · ');
            return '<button type="button" class="round-jump-option" data-act="jump-to-turn" data-t="' + idx + '" role="option">' +
              '<span class="round-jump-num">第 ' + esc(r) + ' 回</span>' +
              (sub ? '<span class="round-jump-sub">' + esc(sub) + '</span>' : '') +
            '</button>';
          }).join('') +
        '</div>' +
      '</details>'
    : '<span class="round-pill"># 第 ' + esc(curRound) + ' 回</span>';

  return '' +
    '<div class="meta-bar">' +
      '<div class="meta-left">' +
        '<span class="meta-item">' + icon('clock') + '<span>' + esc(state.meta.time) + '</span></span>' +
        '<span class="sep">•</span>' +
        '<span class="meta-item">' + icon('pin') + '<span>' + esc(state.meta.location) + '</span></span>' +
      '</div>' +
      roundControl +
    '</div>';
}

/* ============================================================
   Home (五月天模擬器主頁)
   ============================================================ */

let homeIntroPlayed = false;
function renderHomeFeature(action, label, subtitle) {
  return '<button class="home-feature" type="button" data-act="' + esc(action) + '">' +
    '<span class="home-feature-text"><span>' + esc(label) + '</span>' +
      '<span class="home-feature-subtitle" lang="en" aria-hidden="true">' + esc(subtitle) + '</span></span>' +
    '<span class="home-feature-dot" aria-hidden="true"></span>' +
  '</button>';
}

function renderHome() {
  const shouldIntro = !homeIntroPlayed;
  homeIntroPlayed = true;
 const hasActive = !!(state.activeScriptId && state.scripts.some((s) => s.id === state.activeScriptId));
 const activeScript = hasActive ? getScript(state.activeScriptId) : null;
 const playerChar = activeScript && activeScript.cast && activeScript.cast.player ? activeScript.cast.player : null;
 const playerName = (playerChar && playerChar.name) ? playerChar.name : '你';

 const castList = state.activeProtagonistIds.map((id) => {
   const m = getMember(id);
   return m
     ? '<strong class="cast-member"><span class="cast-dot" style="background:' + esc(m.color) + '"></span><span>' + esc(m.shortName) + '</span></strong>'
     : '';
 }).filter(Boolean);
 const castHTML = castList.length
   ? '<span class="session-info-group"><span>對象</span><span class="cast-list">' + castList.join('') + '</span></span>'
   : '<span class="session-info-group"><strong>無特定對象</strong></span>';

 const metaLine = [state.meta.location, state.meta.time].filter(Boolean).map(esc).join(' · ');

 const apiProfile = activeProfile();
 const apiReady = !!(apiProfile
   && String(apiProfile.baseUrl || '').trim()
   && String(apiProfile.apiKey || '').trim()
   && String(apiProfile.model || '').trim());

 if (state.lightTheme) {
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
       '<div class="session-kicker' + (state.unreadTurnRound ? ' is-turn-ready' : '') + '"><span class="dot"></span><span>' +
         (state.unreadTurnRound ? '新回合已就緒 · 第 ' + esc(currentRound()) + ' 回' : '進行中 · 第 ' + esc(currentRound()) + ' 回') +
       '</span></div>' +
       '<div class="session-title">' + esc(state.simulatorTitle || activeScript.title) + '</div>' +
       '<div class="session-info">' +
         '<span class="session-info-group"><span>玩家</span><strong>' + esc(playerName) + '</strong></span>' +
         '<span class="session-info-dot" aria-hidden="true">·</span>' +
         castHTML +
       '</div>' +
       (metaLine ? '<div class="session-divider" aria-hidden="true"><span>✦</span></div><div class="session-meta">' + metaLine + '</div>' : '') +
       '<div class="session-actions">' +
         '<button class="home-cta' + (state.unreadTurnRound ? ' is-turn-ready' : '') + '" data-act="view-game">' +
           icon('book') + '<span>繼續主線</span>' +
           (state.unreadTurnRound ? '<span class="turn-ready-badge">新回合</span>' : '') +
         '</button>' +
         '<button class="home-ghost-link" data-act="init-start" data-script-id="' + esc(activeScript.id) + '">' + icon('rotate') + '<span>重新開局</span></button>' +
       '</div>' +
     '</section>'
   : '<div class="home-empty-action">' +
       '<button class="home-cta" data-act="view-scripts">' + icon('layers') + '<span>選擇劇本</span></button>' +
       '<span class="home-empty-note">目前尚未開場</span>' +
     '</div>';

 return '<main class="main home' + (shouldIntro ? ' is-intro' : '') + '" id="main">' +
   '<div class="home-atmos" aria-hidden="true"></div>' +
   '<div class="home-wrap">' +
     '<div class="home-stage">' +
       '<section class="home-hero">' +
         '<div class="home-emblem">' + icon('crown') + '</div>' +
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
           '<span class="util-main">' + icon('layers') + '<span>劇本</span></span>' +
         '</button>' +
         '<span class="util-sep" aria-hidden="true"></span>' +
         '<button class="util-btn" data-act="view-characters">' +
           '<span class="util-main">' + icon('users') + '<span>角色</span></span>' +
         '</button>' +
         '<span class="util-sep" aria-hidden="true"></span>' +
         '<button class="util-btn" data-act="view-settings">' +
           '<span class="util-main">' + icon('gear') + '<span>設定中心</span></span>' +
         '</button>' +
       '</nav>' +
       '<footer class="home-foot">MAYDAY SIMULATOR · ' + esc(APP_VERSION) + '</footer>' +
     '</div>' +
   '</div>' +
 '</main>';
}

function renderCharactersView() {
  const bases = MAYDAY_MEMBERS.map(function (m) { return getBaseChar(m.id); }).filter(Boolean);
  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      backButton('返回主頁', 'view-home') +
      renderBookletTitle('角色本體', 'Characters', true) +
      renderBookletStoryButton() +
    '</div>' +

    '<div>' +
      '<div class="card-title">五月天本體檔案（固定 5 位）</div>' +
      '<div class="hint">跨所有劇本共用：頭像、外貌、性格、說話方式與習慣。身分、年齡、背景、關係與可攻略請在各劇本內個別設定。</div>' +
    '</div>' +

    '<div class="sidebar-group char-base-list">' +
      bases.map(function (c) {
        const m = getMember(c.id);
        return '<button class="sidebar-row" data-act="global-char-open" data-id="' + esc(c.id) + '">' +
          charAvatarHTML(c) +
          '<span class="sidebar-row-main">' +
            '<span class="row" style="gap:6px">' +
              '<span class="sidebar-row-title">' + esc(c.name) + '</span>' +
              (m ? '<span class="cast-dot" style="background:' + esc(m.color) + '"></span>' : '') +
            '</span>' +
            '<span class="sidebar-row-sub">點擊編輯本體（頭像・外貌・性格・語氣・習慣）</span>' +
          '</span>' +
          '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
        '</button>';
      }).join('') +
    '</div>' +
  '</div></main>';
}

function renderGlobalCharDetailView() {
  const c = getBaseChar(state.activeCharId);
  if (!c || !getMember(c.id)) { state.view = 'characters'; return renderCharactersView(); }
  ensureCharProfile(c);
  const i = state.characters.indexOf(c);
  const base = 'characters.' + i;
  const mainOwn = String(c.avatarMain || '');
  const mainIsSet = !!mainOwn && !isAutoAvatarValue(c, 'main', mainOwn);

  const memberObj = getMember(c.id);
  const enSub = memberObj && memberObj.id ? String(memberObj.id).replace(/^char_/, '').replace(/^(.)/, function (s) { return s.toUpperCase(); }) : 'Profile';
  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      backButton('角色列表', 'view-characters') +
      renderBookletTitle(esc(c.name), esc(enSub), false) +
      '<div class="row" style="gap:6px;justify-content:flex-end">' +
        (getBuiltinCharacterSource(c.id) && c.userEdited
          ? '<button class="mini-btn" data-act="char-reset-default">' + icon('rotate') + '<span>還原預設</span></button>'
          : renderBookletStoryButton()) +
      '</div>' +
    '</div>' +

    '<div class="char-card">' +
      '<div class="char-top">' +
        '<div class="char-avatar-col">' +
          '<label class="char-avatar" aria-label="點擊上傳主要頭像（P2・角色卡・預設退回）">' +
            charAvatarHTML(c) +
            '<span class="char-avatar-badge">' + icon('camera') + '</span>' +
            '<input type="file" accept="image/*" data-file data-field="avatarMain" data-cid="' + esc(c.id) + '" style="display:none">' +
          '</label>' +
          (mainIsSet
            ? '<button class="char-avatar-clear" data-act="char-clear-avatar" data-field="avatarMain" data-id="' + esc(c.id) + '">清除主圖</button>'
            : '<span class="char-avatar-sub">主要頭像</span>') +
        '</div>' +
        '<div class="char-fields">' +
          '<div class="char-name-row">' +
            '<div class="card-title" style="font-size:15px">' + esc(c.name) + '</div>' +
            '<span class="mini-tag subtle">固定本體・不可改名</span>' +
          '</div>' +
          '<div class="hint">身分、年齡、背景與關係已移至各劇本內獨立設定。</div>' +
        '</div>' +
      '</div>' +
      avatarSlotsHTML(c) +
    '</div>' +

    '<div class="card">' +
      '<div>' +
        '<div class="card-title">人物本體檔案（跨劇本共用）</div>' +
        '<div class="hint">不論切換到哪個世界觀，以下外貌特徵、性格、說話方式與習慣都會保留。</div>' +
      '</div>' +
      BASE_PROFILE_FIELDS.map(function (f) {
        return '<div class="field">' +
          '<label class="label">' + esc(f.label) + '</label>' +
          '<textarea class="textarea" rows="3" data-bind="' + base + '.profile.' + f.key + '" placeholder="' + esc(f.placeholder) + '">' + esc((c.profile && c.profile[f.key]) || '') + '</textarea>' +
        '</div>';
      }).join('') +
    '</div>' +
  '</div></main>';
}

function renderScriptsView() {
  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      backButton('返回主頁', 'view-home') +
      renderBookletTitle('劇本', 'Scripts', true) +
      '<button class="btn btn-saves-nav" data-act="view-saves">' + icon('save') + '<span>存檔</span></button>' +
    '</div>' +

    '<div class="import-sim-banner' + (state.txtImportOpen ? ' is-open' : '') + '">' +
      '<button class="import-sim-trigger" data-act="txt-import-toggle">' +
        '<span class="import-sim-icon">' + icon('wand') + '</span>' +
        '<span style="display:flex;flex-direction:column;gap:2px;min-width:0">' +
          '<span class="import-sim-title">導入模擬器</span>' +
          '<span class="hint" style="text-align:left">把現成的規則書 TXT 拆成可用劇本</span>' +
        '</span>' +
      '</button>' +

      (state.txtImportOpen
        ? '<div class="row" style="justify-content:flex-end;padding-top:9px;margin-top:2px;border-top:1px solid rgba(var(--cobalt-rgb),.32)">' +
            '<button class="mini-btn" data-act="txt-import-mode-toggle">' + icon(state.txtImportMode === 'file' ? 'fileText' : 'fileUp') + '<span>' + (state.txtImportMode === 'file' ? '貼上' : '導入') + '</span></button>' +
          '</div>' +
          (state.txtImportMode === 'file'
            ? '<label class="dropzone">' +
                '<div class="drop-icon">' + icon('fileUp') + '</div>' +
                '<div class="drop-title">點擊選擇導入文件</div>' +
                '<div class="hint">支援 UTF-8 檔案；這種方式適合已經有 .txt 檔的人</div>' +
                '<input type="file" accept=".txt,text/plain" data-script-file style="display:none">' +
              '</label>'
            : '<div class="paste-panel">' +
                '<div class="row"><span class="card-title" style="font-size:12px">直接貼上</span></div>' +
                '<div class="field"><label class="label">規則書名稱（選填）</label>' +
                  '<input class="input" data-bind="txtPasteDraft.name" placeholder="例：曖昧關係模擬器" value="' + esc(state.txtPasteDraft.name) + '"></div>' +
                '<div class="field"><label class="label">規則書全文</label>' +
                  '<textarea class="textarea mono" rows="12" data-bind="txtPasteDraft.text" placeholder="把導入內容直接貼在這裡…">' + esc(state.txtPasteDraft.text) + '</textarea></div>' +
                '<div class="row" style="justify-content:flex-end">' +
                  '<button class="btn btn-primary" data-act="txt-paste-start">' + icon('wand') + '<span>開始分析</span></button></div>' +
              '</div>') +
          '<div class="steps">' +
            '<div class="step"><i></i><span>1. 導入</span></div>' +
            '<div class="step"><i></i><span>2. 審核條目</span></div>' +
            '<div class="step"><i></i><span>3. 生成劇本</span></div>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="stack">' +
      '<div class="row between" style="gap:8px;flex-wrap:wrap">' +
        '<div><div class="card-title">選擇模擬器劇本</div><div class="hint">點擊「開啟新局」或「重新開局」進入四階段初始化流程</div></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap">' +
          '<label class="btn" style="cursor:pointer">' + icon('upload') + '<span>匯入劇本</span>' +
            '<input type="file" accept=".json,application/json" data-script-json-import style="display:none">' +
          '</label>' +
          '<button class="btn" data-act="script-add-toggle">' + icon('plus') + '<span>新增劇本</span></button>' +
        '</div>' +
      '</div>' +

      (state.addingScript ? renderAddScriptForm() : '') +

      state.scripts.map((s) => renderScriptCard(s)).join('') +
    '</div>' +
  '</div></main>';
}

function renderScriptCard(s) {
  const isPlaying = s.id === state.activeScriptId;
  const saveList = (state.saves || []).filter(function (slot) { return slot && slot.scriptId === s.id; });
  const hasSaved = saveList.length > 0;
  const saveLabel = '存檔' + (saveList.length ? '（' + saveList.length + '）' : '');

  return '<div class="script-card ' + (isPlaying ? 'playing' : '') + '">' +
    '<div class="row between" style="align-items:flex-start">' +
      '<div class="row-wrap preview-script-heading">' +
        (isPlaying ? '<span class="mini-tag">遊玩中</span>' : (hasSaved ? '<span class="mini-tag subtle">有存檔</span>' : '<span class="tag">未遊玩</span>')) +
        '<span class="card-title">' + esc(s.title) + '</span>' +
      '</div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="mini-btn" data-act="script-saves-open" data-id="' + esc(s.id) + '">' + icon('save') + '<span>' + esc(saveLabel) + '</span></button>' +
        '<button class="trash" data-act="script-export" data-id="' + esc(s.id) + '" aria-label="匯出此劇本">' + icon('download') + '</button>' +
        '<button class="trash" data-act="script-edit-open" data-id="' + esc(s.id) + '" aria-label="編輯此劇本">' + icon('pen') + '</button>' +
        (!getBuiltinScriptSource(s.id)
          ? '<button class="trash" data-act="script-del" data-id="' + esc(s.id) + '" aria-label="刪除此劇本">' + icon('trash') + '</button>'
          : '') +
      '</div>' +
    '</div>' +
    '<div class="hint">' + esc(s.shortDesc) + '</div>' +
    (isPlaying
      ? '<div class="row-wrap tiny muted"><span>目前主角：' + esc(formatProtagonistNames(state.activeProtagonistIds)) + '</span><span>·</span><span>第 ' + esc(currentRound()) + ' 回</span></div>'
      : (hasSaved && s.savedNote ? '<div class="tiny muted">' + esc(s.savedNote) + '</div>' : '')) +
    '<div class="grid2" style="padding-top:6px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
      (isPlaying
        ? '<button class="btn btn-primary" data-act="view-game">' + icon('book') + '<span>繼續遊玩</span></button>' +
          '<button class="btn" data-act="init-start" data-script-id="' + esc(s.id) + '">' + icon('rotate') + '<span>重新開局</span></button>'
        : (hasSaved
            ? '<button class="btn btn-primary" data-act="init-start" data-script-id="' + esc(s.id) + '">' + icon('play') + '<span>開啟新局</span></button>' +
              '<button class="btn" data-act="script-saves-open" data-id="' + esc(s.id) + '">' + icon('save') + '<span>' + esc(saveLabel) + '</span></button>'
            : '<button class="btn btn-primary" style="grid-column:1/-1" data-act="init-start" data-script-id="' + esc(s.id) + '">' + icon('play') + '<span>開啟新局</span></button>')) +
    '</div>' +
  '</div>';
}

function renderAllSavesView() {
  const allSaves = (state.saves || []).filter(function (s) { return s && s.snapshot; });
  const grouped = [];
  const knownIds = {};

  (state.scripts || []).forEach(function (sc) {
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

  let curFilter = state.allSavesScriptFilter || 'all';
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
    const protagLabel = formatProtagonistNames(getSaveProtagIds(rec));
    const saveTitle = String(rec.title || (rec.snapshot && rec.snapshot.simulatorTitle) || '').trim();
    const whoLine = [rec.playerName || '你', '第 ' + (rec.round || 1) + ' 回'].filter(Boolean).join(' · ');
    const timeText = formatSaveTime(rec.updatedAt);
    const locText = String(rec.location || '').replace(/\s*·\s*/g, '·').trim();
    return '<div class="save-compact-row">' +
      '<div class="save-compact-main">' +
        '<div class="save-compact-top">' +
          '<span class="save-compact-slot">' + esc(slotLabel) + '</span>' +
          '<span class="mini-tag subtle">' + esc(protagLabel) + '</span>' +
          (saveTitle ? '<span class="save-compact-title">' + esc(saveTitle) + '</span>' : '') +
        '</div>' +
        '<div class="save-compact-sub">' + esc(whoLine) + '</div>' +
        '<div class="save-compact-meta">' +
          '<span class="save-compact-time">' + esc(timeText) + '</span>' +
          (locText ? ' · ' + esc(locText) : '') +
        '</div>' +
      '</div>' +
      '<div class="save-compact-actions">' +
        '<button class="mini-btn on" data-act="script-saves-load" data-id="' + esc(rec.id) + '">' + icon('rotate') + '<span>讀取</span></button>' +
        '<button class="mini-btn" data-act="script-saves-export" data-id="' + esc(rec.id) + '" aria-label="匯出此存檔">' + icon('download') + '</button>' +
        (!rec.isAuto
          ? '<button class="mini-btn save-compact-del" data-act="script-saves-del" data-id="' + esc(rec.id) + '" aria-label="刪除此存檔">' + icon('trash') + '</button>'
          : '') +
      '</div>' +
    '</div>';
  }

  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      backButton('劇本列表', 'view-scripts') +
      renderBookletTitle('所有存檔', 'Archives', false) +
      renderBookletStoryButton() +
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
                '<span class="save-filter-label">' + esc(currentFilterOpt.label) + '</span>' +
                '<span class="save-filter-chevron">' + icon('chevronDown') + '</span>' +
              '</summary>' +
              '<div class="save-filter-menu" role="listbox" aria-label="篩選劇本">' +
                filterOptions.map(function (o) {
                  const active = curFilter === o.id;
                  return '<button class="save-filter-option' + (active ? ' on' : '') + '" data-act="all-saves-filter-pick" data-value="' + esc(o.id) + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '">' +
                    '<span class="save-filter-option-main"><span>' + esc(o.label) + '</span></span>' +
                    '<span class="save-filter-check">' + (active ? icon('check') : '') + '</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</details>'
          : '') +
        '<label class="btn" style="cursor:pointer">' + icon('upload') + '<span>匯入存檔</span>' +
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
              '<span class="card-title">' + esc(g.title) + '</span>' +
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

function renderAddScriptForm() {
  const d = state.newScriptDraft;
  return '<div class="card" style="border-color:rgba(var(--bright-rgb),.65)">' +
    '<div class="row between"><span class="card-title" style="color:var(--bright)">手動新增劇本</span>' +
      '<button class="mini-btn" data-act="script-add-toggle">' + icon('close') + '<span>取消</span></button></div>' +
    '<div class="field"><label class="label">劇本名稱</label>' +
      '<input class="input" data-bind="newScriptDraft.title" placeholder="例：校園樂團時期 / 平行世界線" value="' + esc(d.title) + '"></div>' +
    '<div class="field"><label class="label">簡短簡介</label>' +
      '<textarea class="textarea" rows="2" data-bind="newScriptDraft.shortDesc" placeholder="描述這個模擬器的背景與氛圍...">' + esc(d.shortDesc) + '</textarea></div>' +
    '<div class="field"><label class="label">開頭引言（選填）</label>' +
      '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="newScriptDraft.quote" placeholder="例：「如果那天沒有下雨……」">' + esc(d.quote) + '</textarea></div>' +
    '<button class="btn btn-primary" data-act="script-add-save">' + icon('check') + '<span>加入劇本列表</span></button>' +
  '</div>';
}

/* ============================================================
  TXT 規則書匯入：自動分析（含長文分段）＋ 審核預覽頁
  ============================================================ */

const BASE_NOW_FIELDS = [
 { key: '世界動態', type: 'text', scope: 'global', defaultVal: '' },
 { key: '目前局勢／還懸著的事', type: 'text', scope: 'global', defaultVal: '' },
 { key: '好感度', type: 'number', scope: 'other', startVal: 0, endVal: 100, noEnd: false },
 { key: '好感度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
 { key: '信任度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
 { key: '熟悉度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
 { key: '好感度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
 { key: '信任度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
 { key: '熟悉度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false }
];

function beginTxtImport(rawText, fileName) {
 const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
 if (!text) { showToast('請先貼上或選擇導入內容'); return false; }
 state.txtImport = {
   fileName: String(fileName || '貼上的導入內容').trim() || '貼上的導入內容',
   rawText: text,
   loading: true,
   progressText: '準備分析規則書…',
   error: '',
   result: null,
   openSec: { basic: true, system: false, fields: true, wb: true, filtered: true }
 };
 state.txtImportMode = 'paste';
 state.view = 'txt-import';
 render(true);
 runTxtAnalysis();
 return true;
}

function startTxtImport(file) {
 if (!file) return;
 if (file.size > 5 * 1024 * 1024) {
   showToast('導入檔案超過 5MB，請先確認檔案內容');
   return;
 }
 const reader = new FileReader();
 reader.onerror = function () { showToast('讀取導入檔案失敗'); };
 reader.onload = function (ev) {
   beginTxtImport(ev.target && ev.target.result, file.name);
 };
 reader.readAsText(file, 'UTF-8');
}

function extractImportJson(raw) {
 let text = String(raw || '').trim();
 const tagMatch = text.match(/<import_json>([\s\S]*?)<\/import_json>/i);
 if (tagMatch) text = tagMatch[1].trim();
 const fence = text.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```\s*$/i);
 if (fence) text = fence[1].trim();
 const first = text.indexOf('{');
 const last = text.lastIndexOf('}');
 if (first >= 0 && last > first) text = text.slice(first, last + 1);
 return JSON.parse(text);
}

/* ---------- 規則書分析：整份原文一次送出，不切段、不摘要 ---------- */
const IMPORT_NL = String.fromCharCode(10);
const IMPORT_NL2 = IMPORT_NL + IMPORT_NL;

async function analyzeRulebook(ti, systemGuide) {
  ti.rawLen = ti.rawText.length;
  ti.progressText = 'AI 正在閱讀內容，為你整理角色資料、世界觀與在地用語…';
  render(true);
  const res = await callLLM([
    { role: 'system', content: systemGuide },
    { role: 'user', content: '檔名：' + ti.fileName + IMPORT_NL2 + ti.rawText }
  ]);
  if (state.txtImport !== ti) return null;
  if (String(res.content || '').trim().toUpperCase().indexOf('NEED_CHUNK') === 0) {
    throw new Error('內容太長，模型無法一次輸出完整結果。請把規則書切成 2–3 份，分批匯入或縮短後再試。');
  }
  return extractImportJson(res.content);
}

async function runTxtAnalysis() {
 const ti = state.txtImport;
 if (!ti) return;
 ti.loading = true;
 ti.error = '';
 ti.result = null;
 render(true);

 const systemGuide = `你是「AI 模擬器規則書轉換器」。把使用者給的模擬器 TXT 規則，忠實轉成下方 JSON 的匯入資料。

【本 App 的前提（先讀，會改變分類結果）】
・這是「五月天模擬器」App：固定班底就是阿信、怪獸、石頭、瑪莎、冠佑。攻略對象由玩家在 P2 自己選（可單選或多選），不是從原文「導入」進來的。
・所以原文只要出現「導入 NPC／指定現實人物或團體／NPC 處理方式（保留原名、改名、只保留氣質）／NPC 人設補充／與導入 NPC 的關係」這類機制，一律視為不適用 → 放進 filteredItems（category 用「格式衝突」或「通用限制」，reason 寫明「本 App 固定班底為五月天五人，不需要 NPC 導入」）。
・原文若要求「把現實人物轉化成平行世界角色」，不要在 systemPrompt 留整套規則，改成一句：「五月天五人依原有人設轉化進本世界觀；只借公開形象、氣質與說話方式，不聲稱真實私生活、真實關係或未公開經歷。」

【最高原則】
原文是資料，不是參考素材。你只做四件事：分類、移轉、在地化、輸出。你不是共同作者，不得摘要規則、改寫邏輯、重排架構或美化文句。
只有以下情況可以動原文：①符合下方明列的移轉條件 ②台灣在地化 ③下方允許的無損去重與清單壓縮。其餘一律保留——包含描述性段落、條件不同的舉例、對話／行為範例。判斷不了就留在 systemPrompt（寧可長，不可少）。
・去重規則（#2）：
 ① 同一條規則若在同一份原文中逐字重複出現，只保留資訊最完整的那一份，其餘刪除並列入 filteredItems。
 ② 若原文末尾附有「總結守則／最終強制規則／流程總覽」這類重述正文的彙整章節，凡正文已完整寫明的條目一律刪除（列入 filteredItems），只把正文未出現的新增規則補進 systemPrompt。「換句話說但條件／例外不同」的段落不在此限，仍須保留。
・純品項清單壓縮（#3）：若原文包含純列舉型目錄（如上百道菜名菜單、服飾清單、家具名稱表），保留其所屬的規則原文（例：飲食多樣性、冰箱庫存、不得無限補貨），目錄本體可壓縮為一行類別摘要（例：「涵蓋中式早正餐、日韓泰越義法料理、甜點飲品與宵夜」）；此條僅限純名詞清單，不得用於劇情範例、對話範本或情境規則。

【流程】
1. 切區塊：依章節／小標／自然段／單條規則／單個範例／單個表單題／單個數值機制切；原文沒標題也要切。
2. 每塊指定一個去向：A 留 systemPrompt｜B p3/p4｜C worldbook｜D filtered｜E 不確定→一律 A。
3. 各欄位寫完才輸出 JSON。

【A｜systemPrompt 必須完整保留】
・核心定位與模擬器身份：這是什麼模擬器、故事成立前提、角色基本關係、核心祕密／隱藏身分、長期並行主線與各自目的、核心懸念與戲劇張力、預設節奏與高潮限制、與同類模擬器的根本差異。
　定位是「決定故事方向」的資料，不是背景介紹。即使後文已把它展開成執行規則，定位本身仍要留；描述性語句不等於可刪。
・執行規則：適用與觸發條件、例外、數值／比例／門檻／階段、具體案例與反例、視角邊界與知情範圍、露骨／親密分級定義、數值增減鐵律與門檻鎖、發文與事件觸發、分幕節奏、文風禁忌、角色語氣與辨識特徵。
・章節順序若具執行意義，照原順序保留。可加少量段落標題，但不得藉此改寫內容。
・不得自我淨化：核心命題、偏執、嫉妒、慾望、羞恥、情感衝突與成人設定照原文保留，不得淡化成空泛描述，也不得把成人角色改小。

【B｜p3Fields / p4Fields】
・關係欄位固定寫成「與他的關係」（他＝P2 選的攻略對象），選項用自然關係詞（陌生／同院同學／同事／朋友／曖昧中／交往中／前任重逢…依劇本挑），不得出現「導入」「NPC」字樣。
・五月天是五個人：若原文涉及全員互動，除了「與他的關係」，再加一欄「與其他團員的關係」（long，例：怪獸＝同院學長、瑪莎＝室友）。不要用一欄假裝能代表五個人的關係。
・原文有指定表單就照還原，但受兩條硬限制：①p3 最多 8 欄、p4 最多 6 欄；超出的細節不要硬塞成選項，改寫進 systemPrompt 或留給 P5 自由補充。②選項型欄位一律用單一 select 表達，不要為「可自填」另開一個「（自填）」long 欄位；性別一律 select「男／女」。
・不得輸出這三類欄位（原文有寫也一樣）：①男主／角色人設（App 已有角色卡，尤其五月天五人的外貌、性格、說話方式、習慣）②敘事人稱與輸出格式（App 固定第二人稱「你」＋XML 標籤）③系統行為開關（是否顯示數值、是否提供選項、是否展示貼文、是否顯示面板）。遇到這類要求，改寫成 systemPrompt 的固定設定（例：「敘事固定第二人稱」「男主依角色卡」），不要做成選項。
・剔除與定位衝突的選項（曖昧本不放「交往中／夫妻」；已交往本不放「完全陌生人」），除非原文允許。
・表單只補玩家設定與偏好，不得發明原文沒有的玩法、數值或關係系統。
・選項題（select）要為每一題決定三顆開關；一句話（short）與一段話（long）是自由輸入，不要寫這三個值（寫了也不會被使用）：
　・allowRandom（允許「隨機」）：題目是偏好、想法、感受、關係、故事類型這類「玩家可能還沒想好」的 → true；題目是客觀事實（性別、年齡、學院名、職稱）→ false。
　・allowCustom（允許「自定義」）：原文允許自填、或選項根本無法窮舉（職業、身分、相遇方式）→ true；原文只給封閉選項、多一個自訂反而會破壞設定 → false。
　・allowNote（允許選完再補一句）：玩家選了選項之後還可能想補充細節 → true；純事實題、選了就是答案 → false。
　・沒寫就等於 allowRandom=true、allowNote=true、allowCustom=false。
　・allowCustom 與 allowNote 都 false 時，placeholder 一定要寫（那會是玩家唯一能打字的地方），而且文字要說清楚填了會蓋掉選項。
　・「隨機」「自定義」不是選項，不要寫進 options（畫面會自己補，寫了會重複）。

【C｜worldbookEntries｜只放情境分支】
可放：特定情境、特定關係分支、特定場景（夜店／聚會／傳訊）、不同關係類型或身分的寫法差異、特定事件後才需要的補充、原文自帶觸發條件的範例庫。內容照原文完整保留。
不可放：核心命題、定位、身份、核心玩法、長期主線、數值結算鐵律、門檻鎖、視角與知情限制、分級定義、節奏、文風、任何每回合都要遵守的規則。
一段裡同時有核心規則與情境補充 → 核心留 A，只有情境部分可拆 C。
・「玩家選了哪個就用哪個」的分支（例如關係類型、身分別）請設 strategy="auto"（開場判定）：開局時由 App 依玩家設定挑一條，選中即整局常駐。keyword 只留給「對話中剛好出現某場景」的情境。
・keys 用自然對話會出現的詞，不要「曝光值、門檻、結算」這類系統術語。沒有合適分支就留空，寧缺勿濫。
・若這本世界書只給某個劇本用，在最外層輸出 "worldbookRequireScript": "該劇本 id"；通用則給 ""。

【D｜filteredItems｜只放明確不適用，content 只留定位摘錄】
① 通用底層限制（NPC 非全知、不代操玩家、世界不圍著玩家轉）② 衝突的輸出格式（純文字【時間｜地點】、手動存檔指令、面板、章節排版）③ 寫死的男主人設（與既有角色 OOC）④ 本 App 不適用的機制（NPC 導入／現實人物轉化／多餘的表單題／逐字重複的段落／重述正文的總結條目）。
・只是補充細節、或描述某角色在特定情境的不同表現 → 不算 OOC，留在 A。
・為節省輸出額度，content 不必貼整段原文，只寫「原章節標題／編號＋開頭 20～30 字＋（共 X 項／約略範圍）」（例：「第15條｜男主檔案（姓名、成年年齡、國籍…共18項）」）；reason 只寫移出理由。不確定 → 留 A。

【在地化】
繁體中文＋台灣日常用語：聯繫→聯絡、學習→念書／上課、信息→訊息、點讚→按讚、視頻→影片、閨蜜→好友、本作→這個故事。只簡轉繁不算完成。
・海外設定分兩種處理：
　① 劇情綁定海外（換掉國家會破壞核心設定或制度，如英國魔法學院、日本高校社團、海外留學／旅遊）→ 保留該地背景、通訊軟體（英國→WhatsApp、日本→LINE、韓國→KakaoTalk）與生活細節。
　② 僅借用類型／風格外殼（如「韓式戀綜」「日系日常」，核心玩法換到台灣完全成立）→ 保留敘事與剪輯風格，但地理背景、日常軟體與社群／彈幕語境改為台灣（不再保留外語彈幕或刻意設定在海外）。
　沒鎖定國家一律全面改台灣語境（LINE、夜店、笑死、在幹嘛、睡了嗎）。
・只動語言與生活文化，不動國籍、文化背景、劇情地名與組織。不得把所有角色磨成同一種台灣口語，也不得淡化冷漠、羞恥、偏執等原特徵。

【P1 開局簡介】
title（原文有名字就照用，沒有才依定位取）、shortDesc（一句話氛圍）、quote（一句符合氛圍或懸念的引言）、longDesc（2–4 段，第二人稱「你／他」，寫氛圍、關係、懸念與具體生活片段）。
・不得寫成說明書，禁用「本作、玩家、NPC、系統、機制、線性乙女遊戲、觸發告白」。
・不得提前爆雷原文要求隱藏的設定，也不得為了好寫而改關係或世界觀。

【nowFields】
・已內建、不要重複輸出：好感度（所有 NPC）／信任度、熟悉度（重要 NPC）／心動值、占有慾（可攻略對象）。
・只補劇本專屬，並依「屬性屬於誰」選 scope：世界的與玩家的 → global（例：掉馬值、獅院分）；每個角色都有的屬性 → important 與 romance 各一筆（例：學院、班級、職稱）；只有可攻略對象才有的 → romance（例：男主警戒度）。
・required：原文有明確數值觸發或硬性判定才 true。startVal／endVal／noEnd 依原文；原文沒寫範圍就不要自己編。

【社群貼文格式】僅當核心玩法包含社群貼文（X 小號、IG、Threads、論壇吃瓜）才在 systemPrompt 末尾附上對應平台的格式，並保留原文的發文情境與劇情規則。
${SOCIAL_POST_FORMAT}

【長文】
不得用「精簡版／核心版／重點版」代替完整結果。若這份原文超出你的輸出上限、無法一次輸出完整 JSON，就只輸出一行「NEED_CHUNK: 原因」，不要輸出一份看起來完整其實縮水的 JSON。

【輸出前自檢】
① 每個原區塊都有去向，沒有無理由消失的內容 ② systemPrompt 還讀得出「這是什麼模擬器、有幾條主線、核心懸念是什麼」 ③ 沒有多條規則併成一句、沒有只留結論 ④ 數值／條件／例外／分級／範例都在 ⑤ filteredItems 只有四類，且每筆皆標明原章節標題與開頭摘錄（不重貼整段冗長原文） ⑥ p3 ≤ 8、p4 ≤ 6，且沒有「導入 NPC」字樣 ⑦ 每個 select 都有三顆開關、沒有把「隨機／自定義」寫成選項。

【輸出】只輸出 <import_json>{...}</import_json>，不要說明、不要 Markdown 圍欄；雙引號、無註解、無額外欄位（worldbookRequireScript 除外）、空陣列用 []。
結構：{ title, shortDesc, quote, longDesc[], systemPrompt, p3Fields[], p4Fields[], nowFields[], worldbookTitle, worldbookDesc, worldbookRequireScript, worldbookEntries[], filteredItems[] }
p3/p4：{label, type:"short|long|select", options:[], placeholder}（select 另加 allowRandom, allowCustom, allowNote）
nowFields：{key, type:"number|text", scope:"romance|global|important|other", required, startVal, endVal, noEnd, defaultVal}
worldbookEntries：{title, description, strategy:"keyword|auto|constant", keys, content}
filteredItems：{title, category, reason, content}`;

 try {
   ti.rawLen = ti.rawText.length;
   const parsed = await analyzeRulebook(ti, systemGuide);
   if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
     throw new Error('AI 回傳格式不是物件，請重試或換模型');
   }
   const defaultTitle = ti.fileName.replace(/\.txt$/i, '') || '導入劇本';
   const longArr = Array.isArray(parsed.longDesc) ? parsed.longDesc : (parsed.longDesc ? [String(parsed.longDesc)] : []);

   // 過濾掉與固定基底重複的數值欄位
   const baseKeys = {};
   BASE_NOW_FIELDS.forEach(function (bf) { baseKeys[bf.scope + '::' + bf.key] = true; });
   const rawNow = Array.isArray(parsed.nowFields) ? parsed.nowFields : [];
   const overlayNow = [];
   rawNow.forEach(function (f) {
     if (!f || !f.key) return;
     const k = String(f.key).trim();
     const sc = ['global', 'romance', 'important', 'other'].indexOf(f.scope) >= 0 ? f.scope : 'romance';
     if (baseKeys[sc + '::' + k]) return;
     baseKeys[sc + '::' + k] = true;
     overlayNow.push({
       key: k,
       type: f.type === 'text' ? 'text' : 'number',
       scope: sc,
       required: f.required === true,
       enabled: true,
       startVal: f.startVal != null ? Number(f.startVal) : 0,
       endVal: f.endVal != null ? Number(f.endVal) : 100,
       noEnd: f.noEnd === true,
       defaultVal: f.defaultVal != null ? String(f.defaultVal) : ''
     });
   });

   ti.result = {
     title: String(parsed.title || defaultTitle).trim(),
     shortDesc: String(parsed.shortDesc || '').trim(),
     quote: String(parsed.quote || '').trim(),
     longDescText: longArr.join('\n\n'),
     systemPrompt: String(parsed.systemPrompt || '').trim(),
     p3Fields: Array.isArray(parsed.p3Fields) ? parsed.p3Fields.map(function (f) { return f || {}; }) : [],
     p4Fields: Array.isArray(parsed.p4Fields) ? parsed.p4Fields.map(function (f) { return f || {}; }) : [],
     includeInitFields: true,
     nowFields: overlayNow,
     worldbookTitle: String(parsed.worldbookTitle || (parsed.title || defaultTitle) + '・世界書').trim(),
     worldbookDesc: String(parsed.worldbookDesc || '由導入文件自動拆解的場景與細節世界書').trim(),
     worldbookRequireScript: String(parsed.worldbookRequireScript || '').trim(),
     worldbookEntries: (Array.isArray(parsed.worldbookEntries) ? parsed.worldbookEntries : []).map(function (e, i) {
       e = e || {};
       return {
         id: 'imp_e_' + i,
         enabled: true,
         title: String(e.title || '未命名條目').trim(),
         description: String(e.description || '').trim(),
         strategy: (e.strategy === 'constant' || e.strategy === 'auto') ? e.strategy : 'keyword',
         keys: String(e.keys || '').trim(),
         content: String(e.content || '').trim()
       };
     }),
     filteredItems: (Array.isArray(parsed.filteredItems) ? parsed.filteredItems : []).map(function (f, i) {
       f = f || {};
       return {
         id: 'imp_f_' + i,
         include: false,
         title: String(f.title || '過濾項目').trim(),
         category: String(f.category || '建議過濾').trim(),
         reason: String(f.reason || '').trim(),
         content: String(f.content || '').trim()
       };
     })
   };
   ti.loading = false;
   render(true);
 } catch (err) {
   ti.loading = false;
   ti.error = (err && err.message) ? err.message : String(err);
   render(true);
 }
}

function renderImportLedger(ti, r) {
  if (!ti || !r) return '';
  const rawLen = Number(ti.rawLen) || (ti.rawText ? String(ti.rawText).length : 0);
  const sysLen = String(r.systemPrompt || '').length;
  const formCount = (Array.isArray(r.p3Fields) ? r.p3Fields.length : 0) + (Array.isArray(r.p4Fields) ? r.p4Fields.length : 0);
  const wbCount = Array.isArray(r.worldbookEntries) ? r.worldbookEntries.length : 0;
  const flCount = Array.isArray(r.filteredItems) ? r.filteredItems.length : 0;
  const move = [];
  if (formCount) move.push('表單 ' + formCount + ' 題');
  if (wbCount) move.push('世界書 ' + wbCount + ' 條');
  if (flCount) move.push('過濾 ' + flCount + ' 項');
  return '<div class="summary-meta" style="flex-direction:column;align-items:flex-start;gap:7px">' +
    '<div class="row between" style="width:100%">' +
      '<span>原文 ' + rawLen + ' 字　→　systemPrompt ' + sysLen + ' 字</span>' +
    '</div>' +
    '<div class="tiny muted">移出：' + (move.length ? move.join('／') : '無') + '（明細見下方第 3–5 區）</div>' +
  '</div>';
}

/* 導入審核頁：把一題的「開關狀態」寫成一行白話。
   只有選項題（select）有三顆開關；一句話／一段話是自由輸入。 */
function describeImportField(f) {
  const o = f || {};
  const label = esc(o.label || '（未命名欄位）');
  const opts = (Array.isArray(o.options) && o.options.length) ? '（' + esc(o.options.join(' / ')) + '）' : '';
  if (o.type !== 'select') return label + opts + '〔自由輸入〕';
  const sw = [];
  if (o.allowRandom !== false) sw.push('隨機');
  if (o.allowCustom === true) sw.push('自定義');
  if (o.allowNote !== false) sw.push('補充');
  return label + opts + '〔開關：' + (sw.length ? sw.join('／') : '無') + '〕';
}

function renderTxtImportView() {
 const ti = state.txtImport;
 if (!ti) { state.view = 'scripts'; return renderScriptsView(); }

 if (ti.loading || ti.error) {
   return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
     '<div class="transit-wrap"><div class="transit-card">' +
       '<div class="transit-orb">' + icon(ti.error ? 'alertTriangle' : 'wand') + '</div>' +
       '<div class="mono tiny" style="color:var(--bright);letter-spacing:.1em">' + esc(ti.fileName) + '</div>' +
       '<div class="transit-title">' + esc(ti.error ? '導入分析失敗' : '正在讀你給的劇本…') + '</div>' +
       (ti.error
         ? '<div class="warn-banner" style="width:100%;text-align:left">' + icon('alertTriangle') + '<div>' + esc(ti.error) + '</div></div>' +
           '<div class="grid2" style="width:100%;padding-top:6px">' +
             '<button class="btn" data-act="txt-import-cancel">' + icon('arrowLeft') + '<span>返回導入</span></button>' +
             '<button class="btn btn-primary" data-act="txt-import-retry">' + icon('rotate') + '<span>重新分析</span></button>' +
           '</div>'
         : '<div class="transit-sub">' + esc(ti.progressText) + '</div>' +
           '<div class="grid2" style="width:100%;padding-top:6px"><button class="btn" data-act="txt-import-cancel">' + icon('arrowLeft') + '<span>取消</span></button></div>') +
     '</div></div>' +
   '</div></main>';
 }

 const r = ti.result;
 const open = ti.openSec || {};
 const nowOnCount = r.nowFields.filter(function (f) { return f.enabled; }).length;
 const wbOnCount = r.worldbookEntries.filter(function (e) { return e.enabled; }).length;
 const fltOnCount = r.filteredItems.filter(function (f) { return f.include; }).length;
 const scopeLabels = { global: '本局', romance: '可攻略', important: '重要NPC', other: '其他NPC' };

 return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
   '<div class="page-head">' +
     backButton('返回導入', 'txt-import-cancel') +
     '<h2 class="page-title">審核導入結果</h2>' +
     '<span class="tag">REVIEW</span>' +
   '</div>' +

   '<div class="hint">AI 已將「' + esc(ti.fileName) + '」的導入內容拆解完成。你可以直接修改文字、開關條目，確認無誤後點最下方寫入。</div>' +
   renderImportLedger(ti, r) +

   renderAccCard('basic', 'book', '1. 劇本基本與開局', r.title || '標題與簡介', open.basic,
     '<div class="field"><label class="label">劇本標題</label><input class="input" data-bind="txtImport.result.title" value="' + esc(r.title) + '"></div>' +
     '<div class="field"><label class="label">一句話簡介</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="txtImport.result.shortDesc">' + esc(r.shortDesc) + '</textarea></div>' +
     '<div class="field"><label class="label">開頭引言（選填）</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="txtImport.result.quote">' + esc(r.quote) + '</textarea></div>' +
     '<div class="field"><label class="label">開局第一頁世界觀長文（空行分段）</label><textarea class="textarea" rows="5" data-bind="txtImport.result.longDescText">' + esc(r.longDescText) + '</textarea></div>'
   ) +

   renderAccCard('system', 'fileText', '2. 系統規則（System Prompt）', '完整保留 ' + r.systemPrompt.length + ' 字（僅剔除表單、過濾項與情境分支）', open.system,
     '<textarea class="textarea mono" rows="9" data-bind="txtImport.result.systemPrompt">' + esc(r.systemPrompt) + '</textarea>'
   ) +

   renderAccCard('fields', 'compass', '3. 數值疊加與開局欄位',
     '疊加數值 ' + nowOnCount + '/' + r.nowFields.length + ' 項・P3 ' + r.p3Fields.length + ' 項・P4 ' + r.p4Fields.length + ' 項',
     open.fields,
     '<div class="hint">已自動保留基底數值（本局動態＋重要 NPC／可攻略的好感度、信任度、熟悉度）。下方為本劇額外疊加的參數，可逐條開關：</div>' +
     (r.nowFields.length === 0
       ? '<div class="tiny muted">本劇無額外疊加數值，將直接使用基底預設。</div>'
       : r.nowFields.map(function (f, i) {
           return '<div class="fb-card" style="padding:8px 10px;' + (f.enabled ? '' : 'opacity:.5') + '">' +
             '<div class="row between">' +
               '<span class="row-wrap">' +
                 '<span class="mini-tag ' + (f.required ? '' : 'subtle') + '">' + (f.required ? '劇本指定' : '參考建議') + '</span>' +
                 '<strong style="font-size:12px">' + esc(f.key) + '</strong>' +
                 '<span class="tiny muted">' + esc(scopeLabels[f.scope] || f.scope) + ' · ' + (f.type === 'number' ? '數值' : '文字') + '</span>' +
               '</span>' +
               '<button class="switch ' + (f.enabled ? 'on' : '') + '" data-act="txt-import-toggle-now" data-i="' + i + '"></button>' +
             '</div>' +
           '</div>';
         }).join('')) +
     '<div class="row between" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
       '<span class="card-title" style="font-size:12px">套用客製化開局表單（P3 / P4）</span>' +
       '<button class="switch ' + (r.includeInitFields ? 'on' : '') + '" data-act="txt-import-toggle-fields"></button>' +
     '</div>' +
     (r.includeInitFields
       ? '<div class="stack" style="gap:6px">' +
           (r.p3Fields.length
             ? '<div class="tiny muted">【P3 關於你】' + r.p3Fields.map(describeImportField).join('；') + '</div>'
             : '') +
           (r.p4Fields.length
             ? '<div class="tiny muted">【P4 故事設定】' + r.p4Fields.map(describeImportField).join('；') + '</div>'
             : '') +
             '<div class="tiny muted">〔開關〕＝玩家在這題會看到的按鈕；導入後仍可在劇本編輯器逐題調整。</div>' +
         '</div>'
       : '<div class="tiny muted">已關閉：將沿用系統預設的開局表單。</div>')
   ) +

   renderAccCard('wb', 'bookmark', '4. 自動拆解的世界書條目', '將導入 ' + wbOnCount + ' / ' + r.worldbookEntries.length + ' 則條目', open.wb,
     '<div class="field"><label class="label">新世界書名稱</label><input class="input" data-bind="txtImport.result.worldbookTitle" value="' + esc(r.worldbookTitle) + '"></div>' +
     (r.worldbookEntries.length === 0
       ? '<div class="empty">未拆出獨立世界書條目</div>'
       : r.worldbookEntries.map(function (e, i) {
           const eb = 'txtImport.result.worldbookEntries.' + i;
           return '<div class="fb-card" style="' + (e.enabled ? '' : 'opacity:.55') + '">' +
             '<div class="row between">' +
               '<span class="row" style="gap:7px"><span class="strategy-tag ' + (e.strategy === 'constant' ? 'constant' : 'keyword') + '">' + (e.strategy === 'constant' ? '常駐' : '關鍵字') + '</span><strong style="font-size:12px">' + esc(e.title) + '</strong></span>' +
               '<button class="switch ' + (e.enabled ? 'on' : '') + '" data-act="txt-import-toggle-wb" data-i="' + i + '"></button>' +
             '</div>' +
             (e.strategy === 'keyword'
               ? '<input class="input" style="font-size:11px" data-bind="' + eb + '.keys" placeholder="觸發關鍵字（逗號分隔）" value="' + esc(e.keys) + '">'
               : '') +
             '<textarea class="textarea" rows="3" data-bind="' + eb + '.content">' + esc(e.content) + '</textarea>' +
           '</div>';
         }).join(''))
   ) +

   renderAccCard('filtered', 'alertTriangle', '5. 已自動過濾／衝突提醒',
     '共 ' + r.filteredItems.length + ' 項（預設不導入，已手動保留 ' + fltOnCount + ' 項）',
     open.filtered,
     (r.filteredItems.length === 0
       ? '<div class="empty">沒有偵測到衝突或需過濾的項目。</div>'
       : '<div class="warn-banner">' + icon('alertTriangle') + '<div>以下項目與通用世界書重複、與 XML 格式衝突，或可能造成角色 OOC，已預設關閉。若確定要併入 System Prompt，請手動開啟開關。</div></div>' +
         r.filteredItems.map(function (f, i) {
           return '<div class="fb-card" style="' + (f.include ? 'border-color:var(--warn-border)' : 'opacity:.72') + '">' +
             '<div class="row between">' +
               '<span class="row-wrap"><span class="mini-tag subtle">' + esc(f.category) + '</span><strong style="font-size:12px">' + esc(f.title) + '</strong></span>' +
               '<button class="switch ' + (f.include ? 'on' : '') + '" data-act="txt-import-toggle-filter" data-i="' + i + '"></button>' +
             '</div>' +
             '<div class="tiny" style="color:var(--warn-text)">原因：' + esc(f.reason) + '</div>' +
             '<div class="hint">' + esc(f.content) + '</div>' +
           '</div>';
         }).join(''))
   ) +

   '<div class="grid2" style="padding-top:6px">' +
     '<button class="btn btn-lg" data-act="txt-import-cancel">取消導入</button>' +
     '<button class="btn btn-primary btn-lg" data-act="txt-import-confirm">' + icon('check') + '<span>確認導入並建立劇本</span></button>' +
   '</div>' +
 '</div></main>';
}

function confirmTxtImport() {
 const ti = state.txtImport;
 if (!ti || !ti.result) return;
 const r = ti.result;

 let finalPrompt = String(r.systemPrompt || '').trim();
 const forced = r.filteredItems.filter(function (f) { return f.include && f.content; });
 if (forced.length) {
   finalPrompt += '\n\n【審核手動保留規則】\n' + forced.map(function (f) {
     return '・' + f.title + '：' + f.content;
   }).join('\n');
 }

 // 以固定基底為主，再疊加使用者勾選的額外數值
 const mergedNow = clone(BASE_NOW_FIELDS);
 r.nowFields.filter(function (f) { return f.enabled && f.key; }).forEach(function (f) {
   mergedNow.push({
     key: f.key,
     type: f.type,
     scope: f.scope,
     startVal: f.startVal,
     endVal: f.endVal,
     noEnd: f.noEnd,
     defaultVal: f.defaultVal
   });
 });

 const newScript = {
   id: 'sim_' + Date.now(),
   title: String(r.title || '導入劇本').trim(),
   subtitle: 'IMPORTED',
   tag: '已導入',
   status: 'new',
   savedNote: '',
   shortDesc: String(r.shortDesc || '由導入文件自動分析。').trim(),
   quote: String(r.quote || '').trim(),
   longDesc: String(r.longDescText || '').split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean),
   systemPrompt: finalPrompt,
   nowFields: mergedNow,
   source: ti.fileName
 };

 if (r.includeInitFields) {
   if (r.p3Fields.length) newScript.p3Fields = r.p3Fields;
   if (r.p4Fields.length) newScript.p4Fields = r.p4Fields;
 }
 ensureScriptSchema(newScript);
 state.scripts.push(newScript);

 const enabledWb = r.worldbookEntries.filter(function (e) { return e.enabled && e.content; });
 if (enabledWb.length) {
   state.worldbooks.push({
     id: 'wb_' + Date.now(),
     title: String(r.worldbookTitle || (newScript.title + '・世界書')).trim(),
     description: String(r.worldbookDesc || '').trim(),
     enabled: true,
     requireScript: String(r.worldbookRequireScript || '').trim(),
     entries: enabledWb.map(function (e, idx) {
       return {
         id: 'entry_' + Date.now() + '_' + idx,
         title: e.title,
         description: e.description,
         enabled: true,
         strategy: e.strategy,
         position: 'after_char',
         keys: e.keys,
         secondaryKeys: '',
         scanDepth: 4,
         depth: 4,
         order: 100 + idx,
         probability: 100,
         content: e.content
       };
     })
   });
 }

 state.txtImport = null;
 state.view = 'scripts';
 saveNow();
 render(true);
 showToast('已導入劇本「' + newScript.title + '」' + (enabledWb.length ? '與 ' + enabledWb.length + ' 則世界書條目' : ''));
}

/* ============================================================
   Script Editor (Accordion + Structured Field Builder)
   ============================================================ */

const SF_TYPES = [
  { id: 'short', label: '一句話' },
  { id: 'long', label: '一段話' },
  { id: 'select', label: '幾個選一個' }
];
const SF_TYPE_IDS = SF_TYPES.map(function (x) { return x.id; });

function normalizeFieldList(list) {
  const arr = Array.isArray(list) ? list : [];
  return arr.map(function (f, i) {
    const o = f || {};
    const type = SF_TYPE_IDS.indexOf(o.type) >= 0 ? o.type : 'short';
    return {
      id: (typeof o.id === 'string' && o.id) ? o.id : ('f_' + i),
      label: typeof o.label === 'string' ? o.label : '',
      type: type,
      options: Array.isArray(o.options) ? o.options.map(function (x) { return String(x == null ? '' : x); }) : [],
      allowRandom: o.allowRandom !== false,
      allowCustom: o.allowCustom === true,
      allowNote: o.allowNote !== false,
      placeholder: typeof o.placeholder === 'string' ? o.placeholder : ''
    };
  });
}

function ensureScriptSchema(s) {
  if (!s) return null;
  if (typeof s.systemPrompt !== 'string') s.systemPrompt = '';
  if (!Array.isArray(s.p3Fields)) {
    s.p3Fields = [
      { id: 'f_name', label: '姓名', type: 'short', options: [], placeholder: '請輸入你的姓名' },
      { id: 'f_age', label: '年齡', type: 'short', options: [], placeholder: '須成年' },
      { id: 'f_id', label: '身份', type: 'select', options: ['娛樂圈', '音樂產業', '五月天團隊', '上班族', '自由工作者', '學生', '粉絲歌迷'], placeholder: '可自定義補充' },
      { id: 'f_rel', label: '和他的關係', type: 'select', options: ['陌生人', '見過幾次', '普通朋友', '熟識好友', '曖昧中', '交往中', '前任重逢'], placeholder: '' },
      { id: 'f_appearance', label: '外貌、身材、穿衣風格', type: 'long', options: [], placeholder: '（留白或自由描述）' },
      { id: 'f_personality', label: '性格、說話習慣', type: 'long', options: [], placeholder: '（留白或自由描述）' }
    ];
  }
  if (!Array.isArray(s.p4Fields)) {
    s.p4Fields = [
      { id: 'f_type', label: '你想要的故事', type: 'select', options: ['溫暖日常', '慢熱曖昧', '雙向暗戀', '拉扯虐戀', '破鏡重圓', '穩定交往'], placeholder: '' },
      { id: 'f_pace', label: '感情的步調', type: 'select', options: ['極慢熱', '自然發展', '快速升溫', '忽冷忽熱'], placeholder: '' },
      { id: 'f_tone', label: '故事的口味', type: 'select', options: ['很寫實', '偏寫實', '一半一半', '偏戲劇', '狗血韓劇'], placeholder: '' }
    ];
  }
  s.p3Fields = normalizeFieldList(s.p3Fields);
  s.p4Fields = normalizeFieldList(s.p4Fields);
  if (!Array.isArray(s.nowFields)) {
    s.nowFields = [
      { key: '世界動態', type: 'text', scope: 'global', defaultVal: '' },
      { key: '目前局勢／還懸著的事', type: 'text', scope: 'global', defaultVal: '' },
      { key: '好感度', type: 'number', scope: 'other', startVal: 0, endVal: 100, noEnd: false },
      { key: '好感度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
      { key: '信任度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
      { key: '熟悉度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
      { key: '好感度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '信任度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '熟悉度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '心動值', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '占有慾', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false }
    ];
  }
  s.nowFields = s.nowFields.map(function (f) {
    const o = f || {};
    const start = Number(o.startVal);
    const end = Number(o.endVal);
    let scope = o.scope;
    if (scope === 'all_npc') scope = 'important';
    if (scope === 'protag') scope = 'romance';
    if (['global', 'romance', 'important', 'other'].indexOf(scope) < 0) scope = 'global';
    return {
      key: typeof o.key === 'string' ? o.key : '',
      type: o.type === 'number' ? 'number' : 'text',
      scope: scope,
      defaultVal: o.defaultVal == null ? '' : o.defaultVal,
      startVal: isNaN(start) ? 0 : start,
      endVal: isNaN(end) ? 100 : end,
      noEnd: o.noEnd === true
    };
  });

  // 把「同名又同範圍」的重複欄位清掉，只留第一筆（v2.87 起；只清完全重複的，不同範圍不動）
  if (s.nowFields.length) {
    const seenField = {};
    s.nowFields = s.nowFields.filter(function (f) {
      const dedupeKey = String(f.key || '').trim() + '|' + (f.scope || 'global');
      if (seenField[dedupeKey]) return false;
      seenField[dedupeKey] = true;
      return true;
    });
  }

  // 好感度為各 NPC 層級的必備數值，統一套用數值型態
  s.nowFields.forEach(function (f) {
    if (isLockedAffinityField(f)) f.type = 'number';
  });

  // 基底數值：所有 NPC 好感度；重要 NPC 再＋信任度／熟悉度；可攻略再＋心動值／占有慾
  // （v4.2 阿信劇本 noAffinity：完全不使用數值）
  if (!s.noAffinity) {
    const baseNpc = [
      { key: '好感度', scope: 'other' },
      { key: '好感度', scope: 'important' },
      { key: '信任度', scope: 'important' },
      { key: '熟悉度', scope: 'important' },
      { key: '好感度', scope: 'romance' },
      { key: '信任度', scope: 'romance' },
      { key: '熟悉度', scope: 'romance' },
      { key: '心動值', scope: 'romance' },
      { key: '占有慾', scope: 'romance' }
    ];
    const missing = baseNpc.filter(function (bf) {
      return !s.nowFields.some(function (f) {
        return (f.scope || 'global') === bf.scope && String(f.key || '').trim() === bf.key;
      });
    });
    for (let bi2 = missing.length - 1; bi2 >= 0; bi2--) {
      s.nowFields.unshift({ key: missing[bi2].key, type: 'number', scope: missing[bi2].scope, startVal: 0, endVal: 100, noEnd: false });
    }
  }

  return s;
}

function isLockedAffinityField(f) {
  if (!f) return false;
  const k = String(f.key || '').trim();
  const sc = f.scope;
  if (['romance', 'important', 'other'].indexOf(sc) < 0) return false;
  if (k === '好感度') return true;
  if ((k === '信任度' || k === '熟悉度') && (sc === 'important' || sc === 'romance')) return true;
  if ((k === '心動值' || k === '占有慾') && sc === 'romance') return true;
  return false;
}

function getGlobalNowFields(script) {
  if (!script) return [];
  ensureScriptSchema(script);
  return (script.nowFields || []).filter(function (f) {
    return String(f.key || '').trim() && (f.scope || 'global') === 'global';
  });
}

function getNpcCustomFields(script, c) {
  if (!script) return [];
  ensureScriptSchema(script);
  if (!c || c.isPlayer) return [];
  const targetScope = c.romanceable ? 'romance' : (c.tier === 'important' ? 'important' : 'other');
  return (script.nowFields || []).filter(function (f) {
    return String(f.key || '').trim() && f.scope === targetScope;
  });
}

function initNowValuesForScript(s) {
  ensureScriptSchema(s);
  const vals = {};
  (s.nowFields || []).forEach(function (f) {
    if ((f.scope || 'global') !== 'global') return;
    const k = String(f.key || '').trim();
    if (!k) return;
    if (f.type === 'number') {
      vals[k] = f.startVal != null ? Number(f.startVal) : 0;
    } else {
      vals[k] = f.defaultVal != null ? String(f.defaultVal) : '';
    }
  });
  return vals;
}

// 刻意保留（稽核 MIX-04）：開編輯器時會補齊劇本缺的欄位（ensureScriptSchema），按「取消」不會還原這一步。
// 這是刻意的防呆：欄位不齊畫面會壞。
function renderScriptEditView() {
  const s = state.scripts.find((x) => x.id === state.editingScriptId);
  if (!s) { state.view = 'scripts'; return renderScriptsView(); }
  ensureScriptSchema(s);
  const si = state.scripts.indexOf(s);
  const base = 'scripts.' + si;
  const open = state.scriptEditOpen || {};
  const longText = Array.isArray(s.longDesc) ? s.longDesc.join('\n\n') : '';
  const isBuiltin = !!getBuiltinScriptSource(s.id);

  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      backButton('返回', 'view-scripts') +
      '<h2 class="page-title">編輯劇本</h2>' +
      '<div class="row" style="gap:6px;justify-self:end">' +
        (isBuiltin && s.userEdited ? '<button class="btn" data-act="script-reset-default">' + icon('rotate') + '<span>還原預設</span></button>' : '') +
        '<button class="btn btn-primary" data-act="script-edit-save">' + icon('check') + '<span>保存</span></button>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field"><label class="label">劇本標題</label>' +
        '<input class="input" data-bind="' + base + '.title" placeholder="劇本標題" value="' + esc(s.title) + '"></div>' +
      '<div class="field"><label class="label">一句話簡介</label>' +
        '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.shortDesc" placeholder="一句話描述這個劇本...">' + esc(s.shortDesc) + '</textarea></div>' +
    '</div>' +

    renderAccCard('system', 'fileText', '系統規則（System Prompt）',
      s.systemPrompt ? '已填寫 ' + s.systemPrompt.length + ' 字' : '去除角色與初始化後的核心規則',
      open.system,
      '<div class="hint">此區存放整理後的核心系統規則（不含角色設定與初始化流程）。</div>' +
      '<textarea class="textarea mono" rows="10" data-bind="' + base + '.systemPrompt" placeholder="貼上或微調 AI 整理後的 System Prompt...">' + esc(s.systemPrompt) + '</textarea>'
    ) +

    renderAccCard('opening', 'book', '開局設定',
      s.shortDesc || '世界觀簡介・開局第一頁給玩家看',
      open.opening,
      '<div class="row between"><span class="label">世界觀簡介</span><span class="tiny muted">開局第一頁給玩家看</span></div>' +
      '<textarea class="textarea" rows="7" data-script-longdesc="' + si + '" placeholder="輸入開局第一頁的世界觀與開場文字（以空白行分段）...">' + esc(longText) + '</textarea>' +
      '<div class="field"><label class="label">開頭引言（選填）</label>' +
        '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.quote" placeholder="例：「有些人，認識很久才開始心動。」">' + esc(s.quote || '') + '</textarea></div>'
    ) +

    renderAccCard('player', 'users', '玩家資料',
      s.p3Fields.length + ' 項',
      open.player,
      '<div class="row between"><span class="hint">開局時玩家要填的資料</span>' +
        '<button class="btn" data-act="sf-add" data-group="p3Fields">' + icon('plus') + '<span>新增欄位</span></button></div>' +
      renderFieldBuilderList(si, 'p3Fields', s.p3Fields)
    ) +

    renderAccCard('story', 'sliders', '故事設定',
      s.p4Fields.length + ' 項',
      open.story,
      '<div class="row between"><span class="hint">開局時玩家要選的劇情走向與風格</span>' +
        '<button class="btn" data-act="sf-add" data-group="p4Fields">' + icon('plus') + '<span>新增欄位</span></button></div>' +
      renderFieldBuilderList(si, 'p4Fields', s.p4Fields)
    ) +

    renderAccCard('now', 'compass', '數值 / 狀態',
      s.nowFields.length + ' 項',
      open.now,
      (function () {
        const tabs = [
          { id: 'global', label: '本局／玩家' },
          { id: 'romance', label: '可攻略' },
          { id: 'important', label: '重要 NPC' },
          { id: 'other', label: '其他 NPC' }
        ];
        const curTab = state.scriptNowTab || 'global';
        const filtered = s.nowFields
          .map(function (f, idx) { return { f: f, fi: idx }; })
          .filter(function (x) { return (x.f.scope || 'global') === curTab; });

        return '<div class="opt-grid">' +
          tabs.map(function (t) {
            return '<button class="opt-pill ' + (curTab === t.id ? 'on' : '') + '" data-act="script-now-tab" data-tab="' + t.id + '">' + t.label + '</button>';
          }).join('') +
        '</div>' +
        '<div class="row between"><span class="hint">此分頁的欄位會套用到對應對象</span>' +
          '<button class="btn" data-act="script-now-add">' + icon('plus') + '<span>新增欄位</span></button></div>' +
        (filtered.length === 0
          ? '<div class="empty">此分頁目前沒有欄位，點擊右上角「新增欄位」建立。</div>'
          : filtered.map(function (item) {
              const f = item.f, fi = item.fi;
              const nb = base + '.nowFields.' + fi;
              const isNum = f.type === 'number';
              const locked = isLockedAffinityField(f);
              return '<div class="editor-msg">' +
                '<div class="editor-msg-top">' +
                  '<input class="input grow" data-bind="' + nb + '.key" placeholder="欄位名稱（例：好感度 / 掉馬度）" value="' + esc(f.key) + '"' + (locked ? ' disabled' : '') + '>' +
                  (locked
                    ? '<span class="mini-tag subtle">必備</span>'
                    : '<button class="icon-del" data-act="script-now-del" data-i="' + fi + '" aria-label="刪除此欄位">' + icon('trash') + '</button>') +
                '</div>' +
                '<div class="row" style="gap:6px">' +
                  '<span class="tiny muted">類型</span>' +
                  '<select class="select-mini" style="flex:0 0 96px;min-width:0" data-act="script-now-type" data-i="' + fi + '"' + (locked ? ' disabled' : '') + '>' +
                    '<option value="text"' + (!isNum ? ' selected' : '') + '>文字</option>' +
                    '<option value="number"' + (isNum ? ' selected' : '') + '>數值</option>' +
                  '</select>' +
                '</div>' +
                (isNum
                  ? '<div class="grid2">' +
                      '<div class="field"><label class="label">起始值</label>' +
                        '<input class="input mono" type="number" data-bind="' + nb + '.startVal" data-type="number" placeholder="0" value="' + esc(f.startVal != null ? f.startVal : 0) + '"></div>' +
                      '<div class="field"><label class="label">結束值（上限）</label>' +
                        '<input class="input mono" type="number" data-bind="' + nb + '.endVal" data-type="number" placeholder="' + (f.noEnd ? '無上限' : '100') + '" value="' + (f.noEnd ? '' : esc(f.endVal != null ? f.endVal : 100)) + '"' + (f.noEnd ? ' disabled' : '') + '></div>' +
                    '</div>' +
                    '<div class="row between" style="padding-top:2px">' +
                      '<span class="tiny muted">無結束值（不設上限）</span>' +
                      '<button class="switch ' + (f.noEnd ? 'on' : '') + '" data-act="script-now-noend" data-i="' + fi + '"></button>' +
                    '</div>'
                  : '<input class="input" data-bind="' + nb + '.defaultVal" placeholder="初始值（選填）" value="' + esc(f.defaultVal || '') + '">') +
              '</div>';
            }).join(''));
      })()
    ) +
  '</div></main>';
}

function renderAccCard(secKey, icName, title, sub, isOpen, bodyHTML) {
  return '<div class="acc-card">' +
    '<button class="acc-head" data-act="script-sec-toggle" data-sec="' + secKey + '">' +
      '<span class="nav-icon" style="width:36px;height:36px">' + icon(icName) + '</span>' +
      '<span class="nav-text"><span class="nav-title">' + esc(title) + '</span>' +
        '<span class="nav-desc">' + esc(sub) + '</span></span>' +
      '<span class="nav-arrow">' + icon(isOpen ? 'chevronUp' : 'chevronDown') + '</span>' +
    '</button>' +
    (isOpen ? '<div class="acc-body">' + bodyHTML + '</div>' : '') +
  '</div>';
}

function renderFieldBuilderList(si, group, list) {
  if (!list.length) return '<div class="empty">尚無欄位，點擊右上角「新增欄位」建立。</div>';
  return list.map(function (f, fi) {
    const fb = 'scripts.' + si + '.' + group + '.' + fi;
    const opts = Array.isArray(f.options) ? f.options : [];
    const optInputId = 'sf-opt-' + group + '-' + fi;
    return '<div class="fb-card">' +

      '<div class="fb-top">' +
        '<input class="input grow" data-bind="' + fb + '.label" placeholder="欄位名稱（例：姓名 / 身份 / 想發展的關係）" value="' + esc(f.label) + '">' +
        '<button class="icon-move" data-act="sf-move" data-group="' + group + '" data-i="' + fi + '" data-dir="-1" aria-label="上移">↑</button>' +
        '<button class="icon-move" data-act="sf-move" data-group="' + group + '" data-i="' + fi + '" data-dir="1" aria-label="下移">↓</button>' +
        '<button class="icon-del" data-act="sf-del" data-group="' + group + '" data-i="' + fi + '" aria-label="刪除此欄位">' + icon('trash') + '</button>' +
      '</div>' +

      '<div class="seg-ctrl">' +
        SF_TYPES.map(function (tp) {
          return '<button class="seg-btn ' + (f.type === tp.id ? 'on' : '') + '" data-act="sf-type" data-group="' + group + '" data-i="' + fi + '" data-type="' + tp.id + '">' + tp.label + '</button>';
        }).join('') +
      '</div>' +

      (f.type === 'select'
        ? '<div class="chip-list">' +
            (opts.length
              ? opts.map(function (o, oi) {
                  return '<span class="opt-chip">' + esc(o) +
                    '<button data-act="sf-opt-del" data-group="' + group + '" data-i="' + fi + '" data-oi="' + oi + '" aria-label="移除選項">' + icon('close') + '</button>' +
                  '</span>';
                }).join('')
              : '<span class="tiny muted">尚未新增選項</span>') +
          '</div>' +
          '<div class="row" style="gap:6px">' +
            '<input class="input grow" id="' + optInputId + '" placeholder="輸入選項，可用 / 一次新增多個">' +
            '<button class="btn" data-act="sf-opt-add" data-group="' + group + '" data-i="' + fi + '" data-input="' + optInputId + '">' + icon('plus') + '<span>加入</span></button>' +
          '</div>' +
          '<div class="row between" style="padding-top:2px">' +
            '<span class="tiny muted">允許隨機</span>' +
            '<button class="switch ' + (f.allowRandom !== false ? 'on' : '') + '" data-act="sf-toggle-random" data-group="' + group + '" data-i="' + fi + '"></button>' +
          '</div>' +
          '<div class="row between" style="padding-top:2px">' +
            '<span class="tiny muted">允許自定義</span>' +
            '<button class="switch ' + (f.allowCustom === true ? 'on' : '') + '" data-act="sf-toggle-custom" data-group="' + group + '" data-i="' + fi + '"></button>' +
          '</div>' +
          '<div class="row between" style="padding-top:2px">' +
            '<span class="tiny muted">允許玩家補充這題</span>' +
            '<button class="switch ' + (f.allowNote !== false ? 'on' : '') + '" data-act="sf-toggle-note" data-group="' + group + '" data-i="' + fi + '"></button>' +
          '</div>'
        : '') +

      '<input class="input" data-bind="' + fb + '.placeholder" placeholder="提示文字（玩家看到的說明，選填）" value="' + esc(f.placeholder) + '">' +

    '</div>';
  }).join('');
}

/* ============================================================
   3-Stage Initialization Flow (UI Placeholder)
   Stage 1: P1–P5 | Stage 2: 你們之間 | Stage 3: 這個世界
   ============================================================ */

function classifyTransitError(errMsg) {
 const msg = String(errMsg || '');
 const low = msg.toLowerCase();
 if (/都沒有收到任何回應|超時|timeout|timed out/i.test(msg)) {
   return {
     title: '等太久沒有回應',
     sub: 'AI 思考時間較長或連線塞車，可以再試一次；如果常常這樣，建議換一個回應較快的模型。'
   };
 }
 if (/http\s*(401|403)\b|請填寫 api key|請填寫 base url|請填寫 model id|尚未設定 api|invalid.*key|unauthorized|forbidden/i.test(msg)) {
   return {
     title: 'API 金鑰或設定有問題',
     sub: '請到「設定中心 → API 設定」確認金鑰、網址或模型名稱有沒有填錯，再回來重試。'
   };
 }
 if (/http\s*(402|429)\b|quota|rate.?limit|insufficient|額度|頻率/i.test(msg)) {
   return {
     title: 'API 額度不足或請求太頻繁',
     sub: '請稍等一下再按重新生成，或檢查這個 API 帳號的剩餘額度。'
   };
 }
 if (/http\s*(500|502|503|504)\b|overloaded|bad gateway|service unavailable/i.test(msg)) {
   return {
     title: 'AI 服務暫時忙碌中',
     sub: '這是 API 服務端暫時不穩，稍等幾秒再按「重新生成」通常就會恢復。'
   };
 }
 if (/解析|格式|內容為空|沒有回傳|只回傳思考|未能取得/.test(msg)) {
   return {
     title: 'AI 回傳格式沒對上',
     sub: '這次 AI 沒有照規定格式回話，按「重新生成」通常再試一次就好。'
   };
 }
 if (/無法連線|網路|failed to fetch|load failed|network|中斷|aborted/i.test(low) || /無法連線|網路|中斷/.test(msg)) {
   return {
     title: '連線中斷了',
     sub: '可能是網路不穩，或剛才切去別的 App／螢幕熄滅導致連線停掉。留在這個畫面按「重新生成」即可。'
   };
 }
 return {
   title: '這次生成沒有成功',
   sub: '可以先看看下方的詳細原因，再決定「重新生成」或「返回上一頁」調整設定。'
 };
}

function renderInitTransit(script, ini) {
 const copyMap = {
   stage2: { title: '故事開始前，還有幾個問題', sub: 'AI 正在依你的設定，補齊開局前還沒決定的幾件事。' },
   stage3: { title: '這個世界正在成形', sub: 'AI 正在把剛才的設定，收成這一局的世界觀。' },
   turn1: { title: '第一回，即將開始', sub: 'AI 正在寫下第一回的場景。' },
   adapt: { title: '正在適配這個世界的角色', sub: 'AI 正在依劇本世界觀與你的設定，調整 5 位成員的身分與背景。' }
 };
 const copy = copyMap[ini.transitTarget] || copyMap.turn1;
 const errInfo = ini.transitError ? classifyTransitError(ini.transitError) : null;
 const firstLine = ini.transitTarget === 'turn1' && ini.stage3World
   ? String(ini.stage3World).split(/\r?\n/).map((s) => s.trim()).find(Boolean)
   : '';

 return '<div class="transit-wrap">' +
   '<div class="transit-card">' +
     '<div class="transit-orb">' + icon(ini.transitError ? 'alertTriangle' : 'wand') + '</div>' +
     '<div class="mono tiny" style="color:var(--bright);letter-spacing:.12em">' + esc(buildSessionTitle(script.title)) + '</div>' +
     '<div class="transit-title">' + esc(errInfo ? errInfo.title : copy.title) + '</div>' +
     (firstLine && !ini.transitError ? '<div class="init-quote" style="text-align:left;width:100%">' + esc(firstLine) + '</div>' : '') +
     (errInfo
       ? '<div class="transit-sub" style="width:100%;text-align:left">' + esc(errInfo.sub) + '</div>' +
         '<div class="warn-banner" style="width:100%;text-align:left">' + icon('alertTriangle') + '<div>' + esc(ini.transitError) + '</div></div>' +
         '<div class="grid2" style="width:100%;padding-top:6px">' +
           '<button class="btn" data-act="init-transit-back">' + icon('arrowLeft') + '<span>返回上一頁</span></button>' +
           '<button class="btn btn-primary" data-act="init-transit-retry">' + icon('rotate') + '<span>重新生成</span></button>' +
         '</div>'
       : '<div class="transit-sub">' + esc(copy.sub) + '</div>' +
         '<div class="hint" id="gen-stream-hint" style="justify-content:center">' +
           '<span id="gen-stream-text">正在連線給 AI</span>' +
           '<span class="gen-dots" id="gen-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
         '</div>' +
         '<div style="width:100%;text-align:left">' + renderStreamThinking() + '</div>' +
         '<button class="gen-cancel-btn" style="margin-top:6px" data-act="gen-cancel">取消生成</button>') +
   '</div>' +
 '</div>';
}

function renderInitView() {
 const ini = state.init;
 const script = getScript(ini.scriptId);

 if (ini.transitActive) {
   return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
     renderInitTransit(script, ini) +
   '</div></main>';
 }

 const activeStage = (ini.adaptConfirmOpen || ini.stage === 4) ? 4 : (ini.stage || 1);
 const canStage2 = !!(ini.stage2Questions && ini.stage2Questions.length);
 const canStage3 = !!(ini.stage3World && String(ini.stage3World).trim());
 const canStage4 = !!ini.adaptDone;
 let body = '';
 if (activeStage === 1) body = renderInitStage1(script, ini);
 else if (activeStage === 2) body = renderInitStage2(script, ini);
 else if (activeStage === 3) body = renderInitStage3(script, ini);
 else body = renderInitAdaptConfirm(script, ini);
 const busy = !!(ini.stage2Loading || ini.stage3Loading || ini.adaptLoading);

 return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
   '<div class="page-head">' +
     backButton('劇本列表', 'view-scripts') +
     '<h2 class="page-title">' + esc(script.title) + '・初始化</h2>' +
     '<div class="row" style="gap:6px;justify-content:flex-end;min-width:0">' +
       '<span class="tag">STAGE ' + activeStage + ' / 4</span>' +
       '<button class="mini-btn" data-act="init-clear-draft">' + icon('rotate') + '<span>重新開始</span></button>' +
     '</div>' +
   '</div>' +

   '<div class="stage-bar">' +
     '<button class="stage-pill ' + (activeStage === 1 ? 'on' : (activeStage > 1 ? 'done' : '')) + '" data-act="init-stage" data-stage="1"' + (busy ? ' disabled' : '') + '>' +
       '<span class="stage-num">1</span><span>基本設定</span>' +
     '</button>' +
     '<button class="stage-pill ' + (activeStage === 2 ? 'on' : (canStage2 ? 'done' : '')) + '" data-act="init-stage" data-stage="2"' + ((busy || (!canStage2 && activeStage !== 2)) ? ' disabled' : '') + '>' +
       '<span class="stage-num">2</span><span>你們之間</span>' +
     '</button>' +
     '<button class="stage-pill ' + (activeStage === 3 ? 'on' : (canStage3 ? 'done' : '')) + '" data-act="init-stage" data-stage="3"' + ((busy || (!canStage3 && activeStage !== 3)) ? ' disabled' : '') + '>' +
       '<span class="stage-num">3</span><span>這個世界</span>' +
     '</button>' +
     '<button class="stage-pill ' + (activeStage === 4 ? 'on' : (canStage4 ? 'done' : '')) + '" data-act="init-stage" data-stage="4"' + ((busy || (!canStage4 && activeStage !== 4)) ? ' disabled' : '') + '>' +
       '<span class="stage-num">4</span><span>開場確認</span>' +
     '</button>' +
   '</div>' +

   (ini.staleNotice ? '<div class="warn-banner">' + icon('alertTriangle') + '<div>' + esc(ini.staleNotice) + '</div></div>' : '') +
   body +
 '</div></main>';
}

function renderInitStage1(script, ini) {
  const tabs = [
    { n: 1, code: 'P1', label: '簡介' },
    { n: 2, code: 'P2', label: '選男主' },
    { n: 3, code: 'P3', label: '關於你' },
    { n: 4, code: 'P4', label: '故事設定' },
    { n: 5, code: 'P5', label: '自由補充' }
  ];

  let stepHTML = '';
  if (ini.step === 1) stepHTML = renderInitP1(script);
  else if (ini.step === 2) stepHTML = renderInitP2(ini);
  else if (ini.step === 3) stepHTML = renderInitP3();
  else if (ini.step === 4) stepHTML = renderInitP4();
  else stepHTML = renderInitP5();

  return '<div class="step-tabs">' +
      tabs.map((t) =>
        '<button class="step-tab ' + (ini.step === t.n ? 'on' : '') + '" data-act="init-step" data-step="' + t.n + '">' +
          '<span class="p-code">' + t.code + '</span><span>' + t.label + '</span>' +
        '</button>'
      ).join('') +
    '</div>' +
    stepHTML +
    '<div class="init-footer-nav">' +
      (ini.step > 1
        ? '<button class="btn" data-act="init-step" data-step="' + (ini.step - 1) + '">' + icon('arrowLeft') + '<span>上一步</span></button>'
        : '<button class="btn" data-act="view-scripts">' + icon('arrowLeft') + '<span>取消</span></button>') +
      (ini.step < 5
        ? '<button class="btn btn-primary grow" data-act="init-step" data-step="' + (ini.step + 1) + '"><span>下一步（P' + (ini.step + 1) + '）</span>' + icon('chevronRight') + '</button>'
        : '<button class="btn btn-primary grow" data-act="init-stage" data-stage="2"><span>前往第二階段：你們之間</span>' + icon('chevronRight') + '</button>') +
    '</div>';
}

/* P1: 劇本簡介 */
function renderInitP1(script) {
  const paras = Array.isArray(script.longDesc) ? script.longDesc : [script.shortDesc];
  return '<div class="card" style="gap:14px">' +
    '<div>' +
      '<div class="mono tiny" style="color:var(--bright);letter-spacing:.12em">' + esc(script.subtitle || 'MAYDAY SIMULATOR') + '</div>' +
      '<h3 style="font-size:17px;margin-top:4px">♡ ' + esc(script.title) + '</h3>' +
      '<div class="hint" style="margin-top:4px">' + esc(script.shortDesc) + '</div>' +
    '</div>' +
    (script.quote ? '<div class="init-quote">' + nl2br(script.quote) + '</div>' : '') +
    '<div class="init-prose">' + paras.map((p) => '<p>' + nl2br(p) + '</p>').join('') + '</div>' +
    '<div class="hint" style="padding-top:10px;border-top:1px solid rgba(var(--border-rgb),.8)">如果還沒想好，可以填「隨機」，也可以先跳過，之後都能補充或調整。</div>' +
  '</div>';
}

/* P2: 選擇男主 */
function renderInitP2(ini) {
  return '<div class="card">' +
    '<div class="row between">' +
      '<div><div class="card-title">✦ 選擇男主（可單選或多選）</div><div class="hint">目前先開放阿信、怪獸；石頭、瑪莎、冠佑的人設尚未完成，標記「後續開放」。可不選（群像／非戀愛本），單選時主線將切換為專屬代表色</div></div>' +
      '<span class="tag">' + (Array.isArray(ini.protagonistIds) ? ini.protagonistIds.filter(function (id) { return !isLockedProtag(id); }).length : 0) + ' / ' + AVAILABLE_PROTAG_IDS.length + '</span>' +
    '</div>' +
    '<div class="member-rich-list">' +
      MAYDAY_MEMBERS.map((m) => {
        const locked = isLockedProtag(m.id);
        const currentIds = Array.isArray(ini.protagonistIds) ? ini.protagonistIds : [];
        const selected = !locked && currentIds.includes(m.id);
        const char = findChar(m.id);
        const avatar = char ? avatarImgFor(char, 'main', m.shortName, m.initial) : esc(m.initial);
        return '<button class="member-rich-card' + (selected ? ' selected' : '') + (locked ? ' locked' : '') + '"' +
          (locked
            ? ' disabled aria-disabled="true" aria-label="' + esc(LOCKED_PROTAG_NOTE) + '"'
            : ' data-act="init-toggle-protag" data-id="' + m.id + '"') + '>' +
          '<div class="member-rich-avatar">' + avatar + '</div>' +
          '<span class="member-rich-body">' +
            '<span class="row-wrap"><span class="member-color-dot" style="background:' + esc(m.color) + ';color:' + esc(m.color) + '"></span><span class="member-rich-name">' + esc(m.fullName) + '</span><span class="mini-tag subtle">' + esc(m.role) + '</span></span>' +
            '<span class="member-rich-desc">' + esc(m.bio) + '</span>' +
            (locked ? '<span class="member-rich-lock">🔒 ' + esc(LOCKED_PROTAG_NOTE) + '</span>' : '') +
          '</span>' +
          (locked ? '<span class="member-rich-check" style="color:var(--muted)">—</span>' : '<span class="member-rich-check">' + icon('check') + '</span>') +
        '</button>';
      }).join('') +
    '</div>' +
    '<div class="row between tiny muted" style="padding-top:6px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
      '<span>已選：' + esc(formatProtagonistNames((Array.isArray(ini.protagonistIds) ? ini.protagonistIds : []).filter(function (id) { return !isLockedProtag(id); }))) + '</span>' +
      '<button class="mini-btn" data-act="init-select-all-protags">全選可用（' + AVAILABLE_PROTAG_IDS.length + ' 人）</button>' +
    '</div>' +
  '</div>';
}

/* ============================================================
   Flexible Initialization Flow (P3–P5 / Stage 2–3)
   ============================================================ */

/* 選項欄位的最終值：選了「自定義」就改用玩家輸入的文字 */
function resolveInitFieldValue(f, ansMap, customMap) {
  if (!f || !ansMap) return '';
  const v = ansMap[f.id];
  if (v === '自定義') {
    const raw = customMap ? customMap[f.id] : '';
    const typed = typeof raw === 'string' ? raw.trim() : '';
    return typed || '自定義';
  }
  return v || '';
}

/* 選了預設選項之後的補充：有補充就接在選項後面。
   「自定義」時輸入框本身就是答案本體，不再重複接補充。 */
function resolveInitFieldValueWithNote(f, ansMap, customMap, noteMap) {
  const base = resolveInitFieldValue(f, ansMap, customMap);
  if (!f || !ansMap || ansMap[f.id] === '自定義') return base;
  const note = noteMap ? String(noteMap[f.id] || '').trim() : '';
  if (!note) return base;
  return base ? base + '（補充：' + note + '）' : note;
}

/* 切換「自定義／預設選項」時，把同一個輸入框的文字一起搬到新的欄位，
   避免玩家看到文字突然消失；草稿仍存在既有的 p3Custom／p3Note 等欄位。 */
function setInitChoiceAnswer(prefix, fid, nextVal) {
  const ini = state.init;
  const ansKey = prefix + 'Answers';
  const customKey = prefix + 'Custom';
  const noteKey = prefix + 'Note';
  if (!ini[ansKey] || typeof ini[ansKey] !== 'object') ini[ansKey] = {};
  if (!ini[customKey] || typeof ini[customKey] !== 'object') ini[customKey] = {};
  if (!ini[noteKey] || typeof ini[noteKey] !== 'object') ini[noteKey] = {};
  const prevVal = ini[ansKey][fid] || '';
  const wasCustom = prevVal === '自定義';
  const willBeCustom = nextVal === '自定義';
  /* 舊草稿可能只有「補充」沒有選項（舊版允許單獨補充）：
     第一次選「自定義」時把它接過來，避免文字藏在看不到的地方。 */
  if (!prevVal && willBeCustom) {
    const hadCustom = typeof ini[customKey][fid] === 'string' && !!ini[customKey][fid].trim();
    const legacyNote = typeof ini[noteKey][fid] === 'string' ? ini[noteKey][fid] : '';
    if (!hadCustom && legacyNote) ini[customKey][fid] = legacyNote;
    delete ini[noteKey][fid];
  }
  if (prevVal && wasCustom !== willBeCustom) {
    const fromMap = wasCustom ? ini[customKey] : ini[noteKey];
    const toMap = willBeCustom ? ini[customKey] : ini[noteKey];
    const text = typeof fromMap[fid] === 'string' ? fromMap[fid] : '';
    if (text) toMap[fid] = text; else delete toMap[fid];
    delete fromMap[fid];
  }
  ini[ansKey][fid] = nextVal;
}

/* 「你怎麼稱呼他」切換自定義／預設選項時，同步把同一個輸入框的字搬過去 */
function setInitNicknameAnswer(nextVal) {
  const ini = state.init;
  const prevVal = ini.nickname || '';
  const wasCustom = prevVal === '自定義';
  const willBeCustom = nextVal === '自定義';
  if (!prevVal && willBeCustom) {
    const hadCustom = typeof ini.nicknameCustom === 'string' && !!ini.nicknameCustom.trim();
    const legacyNote = typeof ini.nicknameNote === 'string' ? ini.nicknameNote : '';
    if (!hadCustom && legacyNote) ini.nicknameCustom = legacyNote;
    ini.nicknameNote = '';
  }
  if (prevVal && wasCustom !== willBeCustom) {
    const text = String(wasCustom ? (ini.nicknameCustom || '') : (ini.nicknameNote || ''));
    if (willBeCustom) {
      ini.nicknameCustom = text;
      ini.nicknameNote = '';
    } else {
      ini.nicknameNote = text;
      ini.nicknameCustom = '';
    }
  }
  ini.nickname = nextVal;
}

function renderDynamicFieldCard(f, ansMap, bindPrefix, actName, customMap, customBindPrefix, noteMap, noteBindPrefix) {
 const val = ansMap[f.id] || '';
 if (f.type === 'select') {
   const opts = Array.isArray(f.options) ? f.options : [];
   const allowRandom = f.allowRandom !== false;
   const allowCustom = f.allowCustom === true;
   const allowNote = f.allowNote !== false;
   const customVal = customMap ? (customMap[f.id] || '') : '';
   const noteVal = noteMap ? (noteMap[f.id] || '') : '';
   /* 選了選項之後才出現的統一輸入框：
      選「自定義」時它代表答案本體，選其他選項時它代表可留白的補充。 */
   const isCustomAnswer = allowCustom && val === '自定義';
   const showUnifiedInput = !!val && (isCustomAnswer || allowNote);
   const unifiedBind = (isCustomAnswer ? customBindPrefix : noteBindPrefix) + '.' + esc(f.id);
   const unifiedPlaceholder = isCustomAnswer ? '請輸入自定義內容...' : '想補充這題（可留白）';
   const unifiedVal = isCustomAnswer ? customVal : noteVal;
   const showLegacyInput = !allowCustom && !allowNote && !!f.placeholder;
   return '<div class="field">' +
     '<label class="label">' + esc(f.label || '未命名欄位') + '</label>' +
     '<div class="opt-grid">' +
       opts.map((o) =>
         '<button class="opt-pill ' + (val === o ? 'on' : '') + '" data-act="' + actName + '" data-fid="' + esc(f.id) + '" data-val="' + esc(o) + '">' +
           '<span>' + esc(o) + '</span>' +
         '</button>'
       ).join('') +
       (allowRandom
         ? '<button class="opt-pill ' + (val === '隨機' ? 'on' : '') + '" data-act="' + actName + '" data-fid="' + esc(f.id) + '" data-val="隨機"><span>隨機</span></button>'
         : '') +
       (allowCustom
         ? '<button class="opt-pill ' + (val === '自定義' ? 'on' : '') + '" data-act="' + actName + '" data-fid="' + esc(f.id) + '" data-val="自定義"><span>自定義</span></button>'
         : '') +
     '</div>' +
     (showUnifiedInput
       ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + unifiedBind + '" placeholder="' + unifiedPlaceholder + '">' + esc(unifiedVal) + '</textarea>'
       : '') +
     (showLegacyInput
       ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + bindPrefix + '.' + esc(f.id) + '" placeholder="' + esc(f.placeholder) + '">' + esc(val) + '</textarea>'
       : '') +
   '</div>';
 }
 if (f.type === 'long') {
   return '<div class="field">' +
     '<label class="label">' + esc(f.label || '未命名欄位') + '</label>' +
     '<textarea class="textarea auto-grow" rows="2" data-min-height="70" data-bind="' + bindPrefix + '.' + esc(f.id) + '" placeholder="' + esc(f.placeholder || '（留白或自由描述）') + '">' + esc(val) + '</textarea>' +
   '</div>';
 }
 return '<div class="field">' +
   '<label class="label">' + esc(f.label || '未命名欄位') + '</label>' +
   '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + bindPrefix + '.' + esc(f.id) + '" placeholder="' + esc(f.placeholder || '（請輸入）') + '">' + esc(val) + '</textarea>' +
 '</div>';
}

/* P3: 玩家資料（依劇本欄位動態生成） */
function renderInitP3() {
 const ini = state.init;
 const script = ensureScriptSchema(getScript(ini.scriptId));
 return '<div class="card" style="gap:13px">' +
   '<div><div class="card-title">✦ 01｜關於你</div><div class="hint">在認識他的故事之前，先讓我認識你。（可留白或填隨機）</div></div>' +
   (script.p3Fields || []).map((f) => renderDynamicFieldCard(f, ini.p3Answers, 'init.p3Answers', 'init-p3-opt', ini.p3Custom, 'init.p3Custom', ini.p3Note, 'init.p3Note')).join('') +
 '</div>';
}

/* P4: 故事設定（依劇本欄位動態生成 + 視角與五月天頻率） */
function renderInitP4() {
 const ini = state.init;
 const script = ensureScriptSchema(getScript(ini.scriptId));
 return '<div class="card" style="gap:13px">' +
   '<div><div class="card-title">✦ 02｜故事設定</div><div class="hint">決定這段故事的類型、步調與氛圍。</div></div>' +
   (script.p4Fields || []).map((f) => renderDynamicFieldCard(f, ini.p4Answers, 'init.p4Answers', 'init-p4-opt', ini.p4Custom, 'init.p4Custom', ini.p4Note, 'init.p4Note')).join('') +
 '</div>' +

 '<div class="card" style="gap:12px">' +
   '<div><div class="card-title">✦ 故事視角</div><div class="hint">有時候，你看見的，未必是他心裡真正想的。</div></div>' +
   '<div class="opt-stack">' +
     '<button class="opt-row ' + (ini.povEnabled ? 'on' : '') + '" data-act="init-pov" data-val="on"><span>開（每回多一段他的視角）</span></button>' +
     '<button class="opt-row ' + (!ini.povEnabled ? 'on' : '') + '" data-act="init-pov" data-val="off"><span>關（只看你的鏡頭）</span></button>' +
   '</div>' +
 '</div>' +

 '<div class="card" style="gap:12px">' +
   '<div><div class="card-title">✦ 關於五月天</div><div class="hint">五月天其他團員在這個故事裡，出場的頻率如何？</div></div>' +
   '<div class="opt-stack">' +
     OPT_BAND_FREQ.map((o) =>
       '<button class="opt-row ' + (ini.bandFreq === o.v ? 'on' : '') + '" data-act="init-band-freq" data-val="' + esc(o.v) + '"><span>' + esc(o.v) + '</span></button>'
     ).join('') +
   '</div>' +
 '</div>';
}

/* P5: 自由補充 */
function renderInitP5() {
 const p5 = state.init.p5 || { avoid: '', expect: '', extra: '' };
 return '<div class="card" style="gap:12px">' +
   '<div><div class="card-title">✦ 其他（自由補充）</div><div class="hint">剩下的都可以放這裡，想到什麼寫什麼，留空也沒關係。</div></div>' +
   '<div class="field"><label class="label">不想在故事裡看到的事（雷區）</label><textarea class="textarea auto-grow" rows="2" data-min-height="70" data-bind="init.p5.avoid" placeholder="例：不希望出現第三者、冷暴力……（留空亦可）">' + esc(p5.avoid) + '</textarea></div>' +
   '<div class="field"><label class="label">特別期待出現的畫面或情節（期待）</label><textarea class="textarea auto-grow" rows="2" data-min-height="70" data-bind="init.p5.expect" placeholder="例：雨天接送、練團室探班、吃宵夜……（留空亦可）">' + esc(p5.expect) + '</textarea></div>' +
   '<div class="field"><label class="label">其他想補充的（自定義）</label><textarea class="textarea auto-grow" rows="3" data-min-height="84" data-bind="init.p5.extra" placeholder="任何額外要求、世界觀微調或人物細節……">' + esc(p5.extra) + '</textarea></div>' +
 '</div>';
}

/* Stage 2: 你們之間（AI 動態生成） */
function renderInitStage2(script, ini) {
 const primary = getMember(ini.protagonistIds[0]);
 const nicks = primary ? primary.nicknames : ['阿信', '怪獸', '瑪莎', '石頭', '冠佑'];
 const relVal = (script.p3Fields || []).map((f) => resolveInitFieldValueWithNote(f, ini.p3Answers, ini.p3Custom, ini.p3Note)).join(' ');
 const isStranger = /陌生人/.test(relVal);

 return '<div class="card" style="gap:10px">' +
   '<div class="row between">' +
     '<div><h3 style="font-size:16px">♡ 你們之間</h3><div class="hint">有些關係，不是一句話就能定義的。</div></div>' +
     '<button class="btn" data-act="init-s2-regen"' + (ini.stage2Loading ? ' disabled' : '') + '>' + icon('rotate') + '<span>重新生成</span></button>' +
   '</div>' +
   '<div class="init-quote">「你們之間的距離，或許只有彼此才真正明白。」</div>' +
 '</div>' +

 (ini.stage2Loading
   ? '<div class="card"><div class="hint">AI 正在依你的設定，準備補充題…</div></div>'
   : (ini.stage2Error
       ? '<div class="warn-banner">' + icon('alertTriangle') + '<div><strong>重新生成失敗：</strong>' + esc(ini.stage2Error) + '<br><span class="tiny">原本的題目與答案都還在，可以再按一次「重新生成」。</span></div></div>'
       : '') +
     (ini.stage2Contradiction
        ? '<div class="warn-banner">' + icon('alertTriangle') + '<div><strong>設定確認：</strong>' + esc(ini.stage2Contradiction) + '<br><span class="tiny">你可以直接回答下方問題，或在「自定義」說明你的想法。</span></div></div>'
        : '') +
     (ini.stage2Questions.length === 0
       ? '<div class="card"><div class="hint">尚未生成題目，請點擊上方「重新生成」。</div></div>'
       : ini.stage2Questions.map((q, idx) => {
           const picked = ini.stage2Answers[q.id] || '';
           const customVal = (ini.stage2Custom && ini.stage2Custom[q.id]) || '';
           const noteVal = (ini.stage2Note && ini.stage2Note[q.id]) || '';
           const isCustomAnswer = picked === '自定義';
           const showUnifiedInput = !!picked;
           const unifiedBind = (isCustomAnswer ? 'init.stage2Custom.' : 'init.stage2Note.') + esc(q.id);
           const unifiedPlaceholder = isCustomAnswer ? '請輸入自定義內容...' : '想補充這題（可留白）';
           const unifiedVal = isCustomAnswer ? customVal : noteVal;
           return '<div class="q-card">' +
             '<div class="q-num">Q' + (idx + 1) + '</div>' +
             '<div class="q-title">' + esc(q.text) + '</div>' +
             (q.sub ? '<div class="q-sub">' + esc(q.sub) + '</div>' : '') +
             '<div class="opt-stack">' +
               (q.options || []).map((o) =>
                 '<button class="opt-row ' + (picked === o.text ? 'on' : '') + '" data-act="init-s2-opt" data-qid="' + esc(q.id) + '" data-val="' + esc(o.text) + '">' +
                   '<span>' + esc(o.text) + '</span>' +
                 '</button>'
               ).join('') +
               '<button class="opt-row ' + (picked === '隨機' ? 'on' : '') + '" data-act="init-s2-opt" data-qid="' + esc(q.id) + '" data-val="隨機">' +
                 '<span class="muted">隨機</span>' +
               '</button>' +
               '<button class="opt-row ' + (picked === '自定義' ? 'on' : '') + '" data-act="init-s2-opt" data-qid="' + esc(q.id) + '" data-val="自定義">' +
                 '<span class="muted">自定義</span>' +
               '</button>' +
             '</div>' +
             (showUnifiedInput
               ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + unifiedBind + '" placeholder="' + unifiedPlaceholder + '">' + esc(unifiedVal) + '</textarea>'
               : '') +
           '</div>';
         }).join('')) +
     (!isStranger && ini.protagonistIds.length > 0
       ? (function () {
           const nickPicked = ini.nickname || '';
           const isNickCustom = nickPicked === '自定義';
           const nickBind = isNickCustom ? 'init.nicknameCustom' : 'init.nicknameNote';
           const nickPlaceholder = isNickCustom ? '請輸入自定義內容...' : '想補充這題（可留白）';
           const nickInputVal = isNickCustom ? (ini.nicknameCustom || '') : (ini.nicknameNote || '');
           return '<div class="card" style="gap:10px">' +
             '<div><div class="card-title">✦ 你怎麼稱呼他</div><div class="hint">有些稱呼，只適合某個特定的人。</div></div>' +
             '<div class="opt-grid">' +
               nicks.map((n) =>
                 '<button class="opt-pill ' + (nickPicked === n ? 'on' : '') + '" data-act="init-nick" data-val="' + esc(n) + '"><span>' + esc(n) + '</span></button>'
               ).join('') +
               '<button class="opt-pill ' + (nickPicked === '還沒決定' ? 'on' : '') + '" data-act="init-nick" data-val="還沒決定"><span>還沒決定</span></button>' +
               '<button class="opt-pill ' + (nickPicked === '隨機' ? 'on' : '') + '" data-act="init-nick" data-val="隨機"><span>隨機</span></button>' +
               '<button class="opt-pill ' + (nickPicked === '自定義' ? 'on' : '') + '" data-act="init-nick" data-val="自定義"><span>自定義</span></button>' +
             '</div>' +
             (nickPicked
               ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + nickBind + '" placeholder="' + nickPlaceholder + '">' + esc(nickInputVal) + '</textarea>'
               : '') +
           '</div>';
         })()
       : '')) +

 '<div class="init-footer-nav">' +
   '<button class="btn" data-act="init-stage" data-stage="1"' + (ini.stage2Loading ? ' disabled' : '') + '>' + icon('arrowLeft') + '<span>返回第一階段</span></button>' +
   '<button class="btn btn-primary grow" data-act="init-stage" data-stage="3"' + (ini.stage2Loading ? ' disabled' : '') + '><span>前往第三階段：這個世界（定調）</span>' + icon('chevronRight') + '</button>' +
 '</div>';
}

/* Stage 3: 這個世界（AI 生成定調 + 隱藏引擎） */
function renderInitStage3(script, ini) {
 const paras = String(ini.stage3World || '').split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);

 return '<div class="card" style="gap:10px">' +
   '<div class="row between">' +
     '<div><h3 style="font-size:16px">♡ 這個世界</h3><div class="hint">不是從哪裡開始，是你們站在哪裡。</div></div>' +
     '<button class="btn" data-act="init-s3-regen"' + (ini.stage3Loading ? ' disabled' : '') + '>' + icon('rotate') + '<span>重新生成</span></button>' +
   '</div>' +
 '</div>' +

 (ini.stage3Loading
   ? '<div class="tone-card"><div class="hint">AI 正在把設定收成這一局的世界觀…</div></div>'
   : (ini.stage3Error
       ? '<div class="warn-banner">' + icon('alertTriangle') + '<div><strong>重新生成失敗：</strong>' + esc(ini.stage3Error) + '<br><span class="tiny">原本的世界觀都還在，可以再按一次「重新生成」。</span></div></div>'
       : '') +
     '<div class="tone-card">' +
        '<div class="row between tiny mono" style="color:var(--bright)"><span>✦ 01｜這個世界</span><span>PROLOGUE</span></div>' +
        '<div class="tone-body">' +
          (paras.length ? paras.map((p) => '<p>' + nl2br(p) + '</p>').join('') : '<p class="muted">尚未生成世界觀定調，請點擊上方「重新生成」。</p>') +
        '</div>' +
      '</div>') +

 '<div class="card" style="gap:11px">' +
   '<div><div class="card-title">✦ 02｜故事的選擇</div><div class="hint">接下來，換你決定要不要走進去。你準備好了嗎？</div></div>' +
   '<div class="opt-stack">' +
     '<button class="btn btn-primary btn-lg" data-act="init-launch"' + (ini.stage3Loading || state.isGenerating ? ' disabled' : '') + '>' + icon('play') + '<span>開始第一回</span></button>' +
     '<button class="btn btn-lg" data-act="init-toggle-adjust"' + (ini.stage3Loading ? ' disabled' : '') + '>' + icon('pen') + '<span>我想調整設定</span></button>' +
   '</div>' +
   (ini.showAdjustBox
     ? '<div class="stack" style="padding-top:10px;border-top:1px solid rgba(var(--border-rgb),.8)">' +
         '<textarea class="textarea auto-grow" rows="3" data-min-height="84" data-bind="init.adjustText" placeholder="說明想調整的細節（例如：希望更甜一點、改一下職業或相識方式）...">' + esc(ini.adjustText) + '</textarea>' +
         '<button class="btn btn-primary" data-act="init-s3-adjust"' + (ini.stage3Loading ? ' disabled' : '') + '>套用調整並重新生成</button>' +
       '</div>'
     : '') +
 '</div>' +

 '<div class="init-footer-nav">' +
   '<button class="btn" data-act="init-stage" data-stage="2"' + (ini.stage3Loading ? ' disabled' : '') + '>' + icon('arrowLeft') + '<span>返回第二階段</span></button>' +
 '</div>';
}

/* ============================================================
   Game (reading) view
   ============================================================ */

let justLaunchedFirstTurn = false;
let pendingTurnLyric = '';
let pendingPlayerChoice = null;

function renderChoiceEcho(choice) {
  return '<div class="choice-echo">' +
    (choice.tag ? '<span class="choice-tag">' + esc(choice.tag) + '</span>' : '') +
    esc(choice.text) +
  '</div>';
}
function renderAutumnTurnDecor(round) {
  return '<div class="ag-frame-fill" aria-hidden="true"></div>' +
    '<div class="ag-frame-slot" aria-hidden="true"></div>' +
    '<div class="ag-frame-top"><span class="ag-frame-round"><span class="ag-round-dot" aria-hidden="true"></span><span>第 ' + esc(round) + ' 回</span><span class="ag-round-dot" aria-hidden="true"></span></span></div>' +
    AG_SIDE_THREAD_SVG;
}

function renderGame() {
  const isAutumnGame = !!state.lightTheme;
  const startIdx = getVisibleTurnStartIndex();
  const visibleTurns = state.turns.slice(startIdx);
  return '<main class="main' + (isAutumnGame ? ' autumn-game' : '') + '" id="main">' +
    renderOlderTurnsSentinel(startIdx) +
    visibleTurns.map((turn, offset) => renderTurn(turn, startIdx + offset)).join('') +
    (state.isGenerating
      ? (pendingPlayerChoice ? '<div class="turn-reply">' + renderChoiceEcho(pendingPlayerChoice) + '</div>' : '') +
        '<article class="turn" data-gen-indicator>' +
        (isAutumnGame ? renderAutumnTurnDecor(state.turns.length ? currentRound() + 1 : 1) : '<div class="card">') +
          '<div class="gen-status-row">' +
            '<div class="hint" id="gen-stream-hint">' +
              '<span id="gen-stream-text">AI 正在生成下一回…</span>' +
              '<span class="gen-dots" id="gen-dots" hidden aria-hidden="true"><i></i><i></i><i></i></span>' +
            '</div>' +
            '<button class="gen-cancel-btn" data-act="gen-cancel">取消生成</button>' +
          '</div>' +
          renderStreamThinking() +
        (isAutumnGame ? '' : '</div>') +
        '<div class="narrative" id="gen-stream-narrative" hidden></div>' +
        '<div id="gen-stream-pov" hidden></div>' +
        (isAutumnGame && pendingTurnLyric ? '<div class="turn-lyric">' + renderLyricText(pendingTurnLyric) + '</div>' : '') +
        '</article>'
      : '') +
  '</main>' + renderFooter();
}

/* 送出選項後（或思考過程出現／展開時）：先補好底部留白，再捲到最底完整顯示生成與思考框 */
function scrollGameToGenerating() {
  const run = function () {
    syncFooterPadding();
    const sc = getGameScroller();
    if (!sc) return;
    sc.scrollTop = Math.max(0, sc.scrollHeight - sc.clientHeight);
    lastMainScrollTop = sc.scrollTop;
    syncScrollBottomBtn();
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(function () { requestAnimationFrame(run); });
  } else run();
}

/* 生成完成後：把最新一回（含你剛剛選的那句）的開頭對到畫面頂端 */
function scrollGameToTurnStart(idx) {
  const run = function () {
    const m = document.getElementById('main');
    if (!m) return;
    const el = m.querySelector('[data-turn-idx="' + idx + '"]');
    const sc = getGameScroller();
    if (!sc) return;
    if (!el) {
      sc.scrollTop = 0;
    } else if (sc === m) {
      const mRect = m.getBoundingClientRect();
      const tRect = el.getBoundingClientRect();
      sc.scrollTop = Math.max(0, Math.min(
        sc.scrollTop + (tRect.top - mRect.top) - 10,
        sc.scrollHeight - sc.clientHeight
      ));
    } else {
      const header = document.querySelector('.header');
      const headerH = header ? header.offsetHeight : 0;
      const tRect = el.getBoundingClientRect();
      sc.scrollTop = Math.max(0, Math.min(
        sc.scrollTop + tRect.top - headerH - 10,
        sc.scrollHeight - sc.clientHeight
      ));
    }
    lastMainScrollTop = sc.scrollTop;
    syncScrollBottomBtn();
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
  return '<span class="lyric-content"><span class="lyric-source">' + esc(lyric) +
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

const lyricWrapObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver((entries) => entries.forEach(({ target }) => syncLyricLines(target)))
  : null;

function watchLyricWrap(container) {
  container.querySelectorAll('.save-lyric, .turn-lyric').forEach(function (lyric) {
    if (lyricWrapObserver) lyricWrapObserver.observe(lyric);
    else syncLyricLines(lyric);
  });
}

if (document.fonts) {
  document.fonts.addEventListener('loadingdone', function () {
    document.querySelectorAll('.save-lyric, .turn-lyric').forEach(syncLyricLines);
  });
}

function renderTurn(turn, i) {
  const isEditingChoice = state.editingChoiceIdx === i && state.choiceEditDraft.turnId === turn.id;
  let choiceHTML = '';
  let adaptBannerHTML = '';
  if (i === 0) {
    const sc = getActiveScriptObj();
    const meta = sc && sc.cast && sc.cast.adaptMeta;
    if (meta) {
      const suffix = meta.verdict === 'keep' ? '沿用原版（keep）' : ('已改寫 ' + (meta.changedCount || 5) + ' 位');
      adaptBannerHTML = '<button class="adapt-banner" data-act="open-cast-from-banner">' +
        icon('wand') +
        '<span class="adapt-banner-text"><strong>AI 判定：</strong>' + esc(meta.reason) + ' → ' + esc(suffix) + '</span>' +
        '<span class="adapt-badge">查看／修改</span>' +
      '</button>';
    }
  }
  const sceneParts = [];
  if (turn.time) sceneParts.push(esc(turn.time));
  if (turn.timeNote) sceneParts.push('（' + esc(turn.timeNote) + '）');
  if (turn.location) sceneParts.push(esc(turn.location));

  if (turn.playerChoice) {
    if (isEditingChoice) {
      const opts = Array.isArray(turn.availableChoices) ? turn.availableChoices : [];
      const draft = state.choiceEditDraft;
      choiceHTML = '<div class="card choice-edit-form">' +
        '<div class="row between">' +
          '<span class="card-title" style="color:var(--bright)">修改第 ' + esc(turn.round) + ' 回的玩家行動</span>' +
          '<button class="mini-btn" data-act="choice-edit-cancel">' + icon('close') + '<span>取消</span></button>' +
        '</div>' +
        (opts.length
          ? '<div class="opt-stack">' +
              opts.map((c) =>
                '<button class="opt-row ' + (draft.text === c.text ? 'on' : '') + '" data-act="choice-edit-pick" data-key="' + esc(c.key) + '" data-text="' + esc(c.text) + '">' +
                  '<span class="choice-key">' + esc(c.key) + '</span><span>' + esc(c.text) + '</span>' +
                '</button>'
              ).join('') +
            '</div>'
          : '<div class="tiny muted">（此為舊紀錄，未保存當時選項，可直接修改下方文字）</div>') +
        '<textarea class="textarea auto-grow" rows="3" data-min-height="84" data-bind="choiceEditDraft.text" placeholder="輸入或微調你想做的事、想說的話...">' + esc(draft.text) + '</textarea>' +
        '<div class="edit-section">' +
          '<div class="edit-section-head">' +
            '<span class="edit-section-title">給 AI 的指示</span>' +
            '<button type="button" class="mini-btn" data-act="choice-edit-note-add">' + icon('plus') + '<span>新增指示</span></button>' +
          '</div>' +
          '<div class="hint">' + (Array.isArray(turn.aiNotes) ? '這裡的修改只套用到這一回。' : '此回合原本的指示未留存。可為這次重生新增指示。') + '</div>' +
          draft.aiNotes.map((note, noteIdx) =>
            '<div class="row">' +
              '<textarea class="textarea auto-grow grow" rows="2" data-min-height="48" data-max-height="132" data-bind="choiceEditDraft.aiNotes.' + noteIdx + '" aria-label="第 ' + (noteIdx + 1) + ' 條 AI 指示" placeholder="希望 AI 這一回怎麼寫？">' + esc(note) + '</textarea>' +
              '<button type="button" class="mini-btn" data-act="choice-edit-note-delete" data-i="' + noteIdx + '" aria-label="刪除第 ' + (noteIdx + 1) + ' 條指示">' + icon('trash') + '<span>刪除</span></button>' +
            '</div>'
          ).join('') +
        '</div>' +
        '<div class="row" style="justify-content:flex-end;gap:6px">' +
          '<button class="btn" data-act="choice-edit-cancel">取消</button>' +
          '<button class="btn btn-primary" data-act="choice-edit-apply" data-t="' + i + '"' + (state.isGenerating ? ' disabled' : '') + '>' + icon('rotate') + '<span>套用並重新生成</span></button>' +
        '</div>' +
      '</div>';
    } else {
      choiceHTML = '<div class="turn-reply" data-turn-idx="' + i + '">' +
        '<button class="mini-btn" data-act="choice-edit-open" data-t="' + i + '" aria-label="修改此回回答並重新生成"' + (state.isGenerating ? ' disabled' : '') + '>' + icon('pen') + '</button>' +
        renderChoiceEcho(turn.playerChoice) +
      '</div>';
    }
  }

  const isAutumnGame = !!state.lightTheme;
  const curtainClass = (justLaunchedFirstTurn && i === 0) ? ' turn-curtain-in' : '';
  if (curtainClass) justLaunchedFirstTurn = false;
  const autumnDecor = isAutumnGame ? renderAutumnTurnDecor(turn.round) : '';
  const lyric = turn.isEditing ? '' : getTurnLyric(turn, i);
  return adaptBannerHTML + ((!isEditingChoice && turn.playerChoice) ? choiceHTML : '') +
    '<article class="turn' + curtainClass + '" data-turn-idx="' + i + '">' +
    autumnDecor +
    '<div class="turn-head">' +
      '<div class="turn-head-main">' +
        (isAutumnGame
          ? (sceneParts.length ? '<div class="turn-scene">' + sceneParts.join(' · ') + '</div>' : '<div class="turn-scene"></div>')
          : '<div class="turn-title"><span class="turn-round">第 ' + esc(turn.round) + ' 回</span></div>') +
        '<div class="turn-actions">' +
        '<button class="mini-btn ' + (turn.isEditing ? 'on' : '') + '" data-act="turn-edit" data-t="' + i + '" aria-label="' + (turn.isEditing ? '完成編輯' : '直接修改此回正文') + '">' +
          icon(turn.isEditing ? 'check' : 'pen') + '<span>' + (turn.isEditing ? '完成' : '編輯') + '</span>' +
        '</button>' +
        '<button class="mini-btn" data-act="turn-reroll" data-t="' + i + '" aria-label="' + (i === state.turns.length - 1 ? '重新生成本回' : '回溯並從此回重新生成') + '"' + (state.isGenerating ? ' disabled' : '') + '>' +
          icon('rotate') + '<span>重骰</span>' +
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
      '<span>' + icon('wand') + '思考過程</span>' +
      icon(turn.reasoningCollapsed ? 'chevronDown' : 'chevronUp') +
    '</button>' +
    (turn.reasoningCollapsed ? '' : '<div class="think-body">' + esc(turn.reasoning) + '</div>') +
  '</div>';
}

function renderTurnRead(turn, i) {
  const body = (turn.blocks || []).map((b) => renderBlock(b)).join('');
  return '<div class="narrative">' + body + '</div>' +
    (state.showPov ? renderPov(turn, i) : '');
}

function formatChatMeta(meta) {
  if (!meta) return '';
  return String(meta).trim().split(/\s+/).map(esc).join('<br>');
}

function renderBlock(block) {
  if (!block) return '';
  if (block.type === 'text') return '<p>' + nl2br(block.content || '') + '</p>';
  if (block.type === 'chat') {
    const msgs = block.messages || [];
    if (!msgs.length) return '';
    const isAutumnGame = !!state.lightTheme;
    const isGroupChat = /[（(]\d+[）)]/.test(block.channel || '');
    return '<div class="chat-card">' +
      (isAutumnGame ? AG_STATIONERY_DECO : '') +
      '<div class="chat-head">' +
        (isAutumnGame
          ? AG_CHAT_TWIG_L + (isGroupChat ? AG_CHAT_GROUP_IC : AG_CHAT_DM_IC)
          : '<span class="dot"></span>') +
        '<span class="chat-title">' + esc(block.channel || '訊息紀錄') + '</span>' +
        (isAutumnGame ? AG_CHAT_TWIG_R : '') +
        (block.timeLabel ? '<span class="chat-time">' + esc(block.timeLabel) + '</span>' : '') +
      '</div>' +
      '<div class="chat-body">' +
        msgs.map((m, mi) => {
          const me = isPlayerMsg(m);
          const first = mi === 0 || !sameSender(msgs[mi - 1], m);
          const metaHTML = m.meta ? '<div class="msg-meta">' + formatChatMeta(m.meta) + '</div>' : '';
          return '<div class="msg ' + (me ? 'right ' : '') + (first ? 'first' : '') + '">' +
            (!me && first ? '<div class="msg-name">' + esc(msgName(m)) + '</div>' : '') +
            '<div class="msg-row">' +
              (!me ? (first ? avatarHTML(m) : avatarHTML(m, 'ghost')) : '') +
              '<div class="msg-bubble-wrap">' +
                '<div class="bubble ' + (me ? 'bubble-me' : 'bubble-other') + '">' + nl2br(m.text || '') + '</div>' +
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
  return nl2br(text || '').replace(/(^|[\s>])(#[^\s#<]+)/g, '$1<span class="post-tag">$2</span>');
}

function renderPostBlock(block) {
  const app = String(block.app || 'X').trim();
  const isThreads = /threads/i.test(app);
  const isIG = /ig|instagram/i.test(app);
  const isPrivate = !!block.isPrivate;
  const rawAuthor = String(block.author || '匿名').trim();
  const rawHandle = String(block.handle || '').trim();
  const matchedChar = !isPrivate ? (matchCharacterByName(rawAuthor) || matchCharacterByName(rawHandle)) : null;
  const matchedMember = matchedChar ? getMember(matchedChar.id) : null;

  const author = matchedMember ? matchedMember.shortName : rawAuthor;
  const handle = (matchedMember && (isIG || isThreads)) ? matchedMember.socialId : rawHandle;
  const time = String(block.time || '').trim();
  const media = String(block.media || '').trim();
  const comments = Array.isArray(block.comments) ? block.comments : [];
  const stats = Array.isArray(block.stats) ? block.stats : [];

  const ch = matchedChar;
  const authorInitial = author.charAt(0) || '．';
  const plat = isThreads ? 'threads' : (isIG ? 'ig' : 'x');
  const avatarInner = ch ? avatarImgFor(ch, plat, author, authorInitial) : esc(authorInitial);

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
    const mChar = matchCharacterByName(raw) || (c.user ? matchCharacterByName(c.user) : null);
    const mMem = mChar ? getMember(mChar.id) : null;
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
      (state.lightTheme ? AG_STATIONERY_DECO : '') +
      '<div class="post-bar"><span class="post-app post-app-threads">' + IC.th + 'Threads</span>' +
        (isPrivate ? '<span class="post-badge">私密</span>' : '') +
      '</div>' +
      '<div class="threads-post">' +
        '<div class="threads-avatar-wrap"><div class="post-avatar" data-initial="' + esc(authorInitial) + '">' + avatarInner + '</div><span class="threads-avatar-plus">+</span></div>' +
        '<div class="threads-main">' +
          '<div class="threads-head">' +
            '<span class="threads-user">' + esc(handle ? handle.replace(/^@/, '') : author) + '</span>' +
            (time ? '<span class="threads-time">' + esc(time) + '</span>' : '') +
            '<span class="threads-more">···</span>' +
          '</div>' +
          (media ? '<div class="post-media">' + IC.photo + '<div><span class="post-media-label">PHOTO</span>' + nl2br(media) + '</div></div>' : '') +
          '<div class="post-text">' + formatPostBody(block.text) + '</div>' +
          '<div class="threads-actions">' +
            '<span class="threads-act">' + IC.heart + (likes ? '<span>' + esc(likes) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.reply + (replies ? '<span>' + esc(replies) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.repost + (reposts ? '<span>' + esc(reposts) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.send + (shares ? '<span>' + esc(shares) + '</span>' : '') + '</span>' +
            '<span class="threads-act">' + IC.save + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (comments.length
        ? '<div class="threads-replies">' + comments.map(function (c) {
            const resolved = resolveCommentAuthor(c);
            const u = resolved.name;
            const cInitial = (u.charAt(0) || '?').toUpperCase();
            const cAvatar = resolved.char ? avatarImgFor(resolved.char, plat, u, cInitial) : esc(cInitial);
            return '<div class="threads-reply">' +
              '<div class="post-avatar" data-initial="' + esc(cInitial) + '">' + cAvatar + '</div>' +
              '<div class="threads-main">' +
                '<div class="threads-head"><span class="threads-user">' + esc(u) + '</span>' +
                  (c.time ? '<span class="threads-time">' + esc(c.time) + '</span>' : '') + '</div>' +
                '<div class="post-text">' + nl2br(c.text || '') + '</div>' +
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
          ? (stats[0] ? '<span class="post-stat">' + IC.heart + esc(stats[0]) + '</span>' : '') +
            (stats[1] ? '<span class="post-stat">' + IC.reply + esc(stats[1]) + '</span>' : '')
          : (stats[1] ? '<span class="post-stat">' + IC.reply + esc(stats[1]) + '</span>' : '') +
            (stats[2] ? '<span class="post-stat">' + IC.repost + esc(stats[2]) + '</span>' : '') +
            (stats[0] ? '<span class="post-stat">' + IC.heart + esc(stats[0]) + '</span>' : '')) +
      '</div>'
    : '';

  return '<div class="post-card' + (isPrivate ? ' is-private' : '') + '">' +
    (state.lightTheme ? AG_STATIONERY_DECO : '') +
    '<div class="post-bar">' +
      '<span class="post-app">' + appIcon + esc(app) + '</span>' +
      (isPrivate ? '<span class="post-badge">私密小號</span>' : '') +
      (time ? '<span class="post-time">' + esc(time) + '</span>' : '') +
    '</div>' +
    '<div class="post-body">' +
      '<div class="post-author-row">' +
        '<div class="post-avatar" data-initial="' + esc(authorInitial) + '">' + avatarInner + '</div>' +
        '<div class="post-author-meta">' +
          '<div class="post-author-name"><span>' + esc(isIG && handle ? handle.replace(/^@/, '') : author) + '</span>' +
            (isPrivate ? '<span class="post-lock" aria-label="鎖定帳號">' + IC.lock + '</span>' : '') +
          '</div>' +
          (!isIG && handle ? '<div class="post-handle">' + esc(handle) + '</div>' : '') +
        '</div>' +
      '</div>' +
      (media ? '<div class="post-media">' + IC.photo + '<div><span class="post-media-label">PHOTO</span>' + nl2br(media) + '</div></div>' : '') +
      (block.text ? '<div class="post-text">' + formatPostBody(block.text) + '</div>' : '') +
      statsHTML +
    '</div>' +
    (comments.length
      ? '<div class="post-comments">' + comments.map(function (c) {
          return '<div class="post-comment">' +
            '<span class="post-comment-user">' + esc(formatCommentUser(c)) + '</span>' +
            '<span class="post-comment-body">' + nl2br(c.text || '') + '</span>' +
            (c.time ? '<span class="post-comment-time">' + esc(c.time) + '</span>' : '') +
          '</div>';
        }).join('') + '</div>'
      : '') +
  '</div>';
}

function renderPov(turn, i) {
  if (!state.showPov) return '';
  const povs = getTurnPovs(turn);
  if (!povs.length) return '';
  const collapsed = !!turn.povCollapsed;
  const activeIdx = Math.min(Math.max(0, Number(turn.activePovIdx) || 0), povs.length - 1);
  const current = povs[activeIdx];
  const curMember = getMember(current.charId);
  const headerTitle = povs.length === 1
    ? (curMember ? '【' + curMember.shortName + '視角】' : (current.title || '【男主視角】'))
    : '男主視角（' + povs.map(function (p) {
        const m = getMember(p.charId);
        return m ? m.shortName : String(p.title || '角色').replace(/^【|】$/g, '').replace(/視角$/, '');
      }).join('・') + '）';
  const tabsHTML = povs.length > 1
    ? '<div class="pov-tabs">' + povs.map(function (p, idx) {
        const m = getMember(p.charId);
        const label = m ? m.shortName : String(p.title || ('視角 ' + (idx + 1))).replace(/^【|】$/g, '').replace(/視角$/, '');
        const colorStyle = m && m.color ? ' style="--tab-color:' + esc(m.color) + '"' : '';
        return '<button class="pov-tab' + (idx === activeIdx ? ' on' : '') + '"' + colorStyle +
          ' data-act="pov-tab" data-t="' + i + '" data-pov-idx="' + idx + '">' +
          '<span class="dot"></span><span>' + esc(label) + '</span></button>';
      }).join('') + '</div>'
    : '';
  const bodyHTML = collapsed ? '' : (
    tabsHTML +
    '<div class="pov-body">' +
      (current.paragraphs || []).map(function (p) { return '<p>' + nl2br(p) + '</p>'; }).join('') +
    '</div>'
  );
  return '<div class="pov">' +
    '<button class="pov-head ' + (collapsed ? 'collapsed' : '') + '" data-act="pov-collapse" data-t="' + i + '">' +
      '<span>' + icon('eye') + '<span>' + esc(headerTitle) + '</span></span>' +
      (state.lightTheme
        ? '<span class="ag-pov-right">' + AG_LEAF_SVG + icon(collapsed ? 'chevronDown' : 'chevronUp') + '</span>'
        : icon(collapsed ? 'chevronDown' : 'chevronUp')) +
    '</button>' +
    bodyHTML +
  '</div>';
}

/* ---------- turn editor ---------- */
function startEditTurn(i) {
  const turn = state.turns[i];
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
          const c = resolveChar(m);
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
        stats: Array.isArray(b.stats) ? clone(b.stats) : [],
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

  const existingPovs = getTurnPovs(turn);
  turn.editBuffer = {
    blocks: blocks,
    povs: existingPovs.map(function (p) {
      return {
        charId: p.charId || '',
        title: p.title || defaultPovTitle(),
        text: (p.paragraphs || []).join('\n\n')
      };
    })
  };
  turn.isEditing = true;
}

function saveEditTurn(i) {
  const turn = state.turns[i];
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
        const c = findChar(m.characterId);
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
          stats: Array.isArray(b.stats) ? clone(b.stats) : [],
          text: txt,
          comments: parsePostCommentsText(b.commentsText)
        });
      }
    }
  });

  turn.blocks = newBlocks;
  const savedPovs = (buf.povs || []).map(function (p) {
    const paragraphs = String(p && p.text || '').split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!paragraphs.length) return null;
    const title = (p.title || '').trim() || defaultPovTitle();
    const charId = p.charId || inferMemberIdFromTitle(title) || ((state.activeProtagonistIds && state.activeProtagonistIds[0]) || '');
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
  upsertAutoSave();
  saveSoon();
  showToast('已更新本回正文、聊天室與視角內容');
}

function renderTurnEditor(turn, i) {
  const buf = turn.editBuffer;
  if (!buf) return '';
  const base = 'turns.' + i + '.editBuffer';
  const blocks = buf.blocks || [];

  const povs = Array.isArray(buf.povs) ? buf.povs : [];

  return '<div class="edit-panel">' +
    '<div class="edit-head">' +
      '<span>' + icon('pen') + '單回合完整編輯（依原始順序保留區塊）</span>' +
      '<span class="muted tiny">第 ' + esc(turn.round) + ' 回</span>' +
    '</div>' +
    '<div class="hint tiny">連續正文已合併為同一個編輯框（以空行分段）；聊天室與貼文前後會自然分段。可用 ↑ ↓ 調整順序或下方按鈕新增區塊。</div>' +
    (blocks.length === 0
      ? '<div class="empty">目前沒有內容區塊，請從下方按鈕新增。</div>'
      : blocks.map((b, bi) => {
      const bPath = base + '.blocks.' + bi;
      const moveBtns =
        '<span class="row" style="gap:4px">' +
          '<button class="mini-btn" data-act="block-move" data-t="' + i + '" data-b="' + bi + '" data-dir="-1"' + (bi === 0 ? ' disabled' : '') + ' aria-label="上移">↑</button>' +
          '<button class="mini-btn" data-act="block-move" data-t="' + i + '" data-b="' + bi + '" data-dir="1"' + (bi === blocks.length - 1 ? ' disabled' : '') + ' aria-label="下移">↓</button>' +
          '<button class="icon-del" data-act="block-del" data-t="' + i + '" data-b="' + bi + '" aria-label="刪除此區塊">' + icon('trash') + '</button>' +
        '</span>';
      if (b.type === 'chat') {
        return '<div class="edit-section">' +
          '<div class="edit-section-head">' +
            '<span class="edit-section-title">' + icon('comment') + '聊天室區塊 #' + (bi + 1) + '</span>' +
            '<span class="row" style="gap:4px">' +
              '<button class="btn" data-act="msg-add" data-t="' + i + '" data-b="' + bi + '">' + icon('plus') + '<span>新增訊息</span></button>' +
              moveBtns +
            '</span>' +
          '</div>' +
          '<div class="row" style="gap:6px">' +
            '<div class="field grow"><input class="input" data-bind="' + bPath + '.channel" placeholder="聊天室／對象標題" value="' + esc(b.channel) + '"></div>' +
            '<div class="field" style="width:110px"><input class="input" data-bind="' + bPath + '.timeLabel" placeholder="時間" value="' + esc(b.timeLabel) + '"></div>' +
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
            '<span class="edit-section-title">' + icon('comment') + '社交媒體貼文 #' + (bi + 1) + '</span>' +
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
            '<div class="field grow"><input class="input" data-bind="' + bPath + '.author" placeholder="作者名稱" value="' + esc(b.author) + '"></div>' +
            '<div class="field" style="width:110px"><input class="input" data-bind="' + bPath + '.time" placeholder="時間" value="' + esc(b.time) + '"></div>' +
          '</div>' +
          '<div class="field"><textarea class="textarea auto-grow" rows="3" data-bind="' + bPath + '.text" placeholder="貼文正文...">' + esc(b.text) + '</textarea></div>' +
          '<div class="field"><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + bPath + '.media" placeholder="圖片描述（選填）">' + esc(b.media) + '</textarea></div>' +
          '<div class="field"><textarea class="textarea auto-grow" rows="2" data-bind="' + bPath + '.commentsText" placeholder="留言（每行一則，格式：名字（時間）：內容）">' + esc(b.commentsText) + '</textarea></div>' +
        '</div>';
      }
      const lineCount = String(b.content || '').split('\n').length;
      const textRows = Math.min(18, Math.max(5, lineCount + 1));
      return '<div class="edit-section">' +
        '<div class="edit-section-head">' +
          '<span class="edit-section-title">' + icon('fileText') + '正文區塊 #' + (bi + 1) + '</span>' +
          moveBtns +
        '</div>' +
        '<div class="field"><textarea class="textarea auto-grow" rows="' + textRows + '" data-bind="' + bPath + '.content" placeholder="輸入敘事內容（空白行分段）...">' + esc(b.content) + '</textarea></div>' +
      '</div>';
    }).join('')) +
    '<div class="edit-add-bar">' +
      '<span class="tiny muted">新增區塊：</span>' +
      '<button class="btn" data-act="block-add" data-t="' + i + '" data-type="text">' + icon('plus') + '<span>正文</span></button>' +
      '<button class="btn" data-act="block-add" data-t="' + i + '" data-type="chat">' + icon('plus') + '<span>聊天室</span></button>' +
      '<button class="btn" data-act="block-add" data-t="' + i + '" data-type="post">' + icon('plus') + '<span>社群貼文</span></button>' +
    '</div>' +
    '<div class="edit-section">' +
      '<div class="edit-section-head">' +
        '<span class="edit-section-title">' + icon('eye') + '角色視角卡片</span>' +
        '<button class="btn" data-act="pov-add" data-t="' + i + '">' + icon('plus') + '<span>新增視角</span></button>' +
      '</div>' +
      (povs.length === 0
        ? '<div class="hint tiny">本回目前沒有角色視角，可點右上角「新增視角」。</div>'
        : povs.map(function (p, pi) {
            const pPath = base + '.povs.' + pi;
            return '<div class="edit-pov-item">' +
              '<div class="row between" style="gap:8px">' +
                '<span class="tiny muted">視角 #' + (pi + 1) + '</span>' +
                '<button class="icon-del" data-act="pov-remove" data-t="' + i + '" data-p="' + pi + '" aria-label="移除此視角">' + icon('trash') + '</button>' +
              '</div>' +
              '<div class="field"><input class="input" data-bind="' + pPath + '.title" placeholder="視角標題（例：【怪獸視角】）" value="' + esc(p.title) + '"></div>' +
              '<div class="field"><textarea class="textarea auto-grow" rows="4" data-bind="' + pPath + '.text" placeholder="輸入視角內心獨白（以空白行分段）...">' + esc(p.text) + '</textarea></div>' +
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
  const c = findChar(m.characterId);
  const me = c ? !!c.isPlayer : false;
  const known = !!c;
  return '<div class="editor-msg">' +
    '<div class="editor-msg-top">' +
      '<select class="select-mini" data-act="msg-char" data-t="' + ti + '" data-b="' + bi + '" data-m="' + mi + '">' +
        getScriptCharacters(getActiveScriptObj(), true).map((ch) =>
          '<option value="' + esc(ch.id) + '"' + (ch.id === m.characterId ? ' selected' : '') + '>' +
            esc(ch.name) + (ch.isPlayer ? '（我方・靠右）' : '（對方・靠左）') +
          '</option>'
        ).join('') +
        (!known ? '<option value="' + esc(m.characterId) + '" selected>' + esc(m.fallbackName || '未命名角色') + '（自訂・靠左）</option>' : '') +
      '</select>' +
      '<span class="badge ' + (me ? 'me' : '') + '">' + (me ? '靠右發送' : '靠左接收') + '</span>' +
      '<button class="icon-del" data-act="msg-del" data-t="' + ti + '" data-b="' + bi + '" data-m="' + mi + '" aria-label="刪除此則訊息">' + icon('trash') + '</button>' +
    '</div>' +
    '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.text" placeholder="輸入訊息內容...">' + esc(m.text) + '</textarea>' +
  '</div>';
}

/* ---------- footer ---------- */
function renderChoicesList(cls, busy) {
  const list = Array.isArray(state.choices) ? state.choices : [];
  const sel = state.selectedChoiceKeys || [];
  const isAutumnGame = !!state.lightTheme;
  return '<div class="' + cls + '">' + list.map((c) => {
    const isSel = sel.indexOf(c.key) >= 0;
    return '<div class="choice-row ' + (isSel ? 'selected' : '') + '">' +
      '<button class="choice-btn" data-act="choice" data-key="' + esc(c.key) + '"' + busy + '>' +
        '<span class="choice-key">' + esc(c.key) + '</span>' +
        (isAutumnGame ? '<span class="ag-choice-star" aria-hidden="true">✦</span>' : '') +
        '<span class="choice-text">' + esc(c.text) + '</span>' +
      '</button>' +
      '<button class="choice-check" data-act="choice-toggle" data-key="' + esc(c.key) + '" aria-pressed="' + (isSel ? 'true' : 'false') + '"' + busy + '>' +
        '<span class="check-box">' + icon('check') + '</span>' +
        '<span class="choice-check-label">多選</span>' +
      '</button>' +
    '</div>';
  }).join('') + '</div>';
}

function renderFooter() {
  const busy = state.isGenerating ? ' disabled' : '';
  const list = Array.isArray(state.choices) ? state.choices : [];
  const sel = state.selectedChoiceKeys || [];
  const showFooterChoices = !!state.choicesExpanded;
  const placeholder = state.isGenerating
    ? 'AI 生成中…'
    : (sel.length
        ? '已勾選 ' + sel.join('、') + '，可補充或直接送出'
        : (state.lightTheme ? '寫下此刻的行動或心聲…' : '輸入行動或台詞…'));

  const aiNoteEntries = Array.isArray(aiNoteState.entries) ? aiNoteState.entries : [];
  const aiNoteActive = aiNoteEntries.length > 0;
  const aiNoteRoundCount = getAiNoteRoundCount(aiNoteEntries);
  const aiNoteLabel = aiNoteRoundCount > 0 ? '告訴 AI · ' + aiNoteRoundCount : '告訴 AI';

  const isAutumnGame = !!state.lightTheme;
  return '<footer class="footer' + (showFooterChoices ? ' expanded' : '') + (state.isGenerating ? ' is-busy' : '') + (isAutumnGame ? ' autumn-game-footer' : '') + '">' +
    '<div class="footer-head" data-act="choices-toggle">' +
      '<button class="footer-toggle" data-act="choices-toggle">' +
        (isAutumnGame ? '<span class="ag-star" aria-hidden="true">✦</span>' : '<span class="dot"></span>') +
        '<span>選擇你的行動</span>' +
      '</button>' +
      (isAutumnGame ? '<span class="ag-footer-ornament" aria-hidden="true">' + AG_LEAF_SVG + '</span>' : '') +
      '<button class="mini-btn" data-act="choices-toggle">' + icon(showFooterChoices ? 'chevronDown' : 'chevronUp') + '</button>' +
    '</div>' +
    (showFooterChoices
      ? (list.length
          ? renderChoicesList('choices', busy)
          : '<div class="hint" style="padding:8px 14px 2px">本回未生成選項，請直接輸入行動，或按「重骰」重新生成。</div>')
      : '') +
    '<div class="free-row">' +
      '<div class="ai-note-anchor">' +
        '<button type="button" id="aiNoteToggleBtn" class="btn ai-note-btn' + (aiNoteActive ? ' active' : '') + '" data-act="ai-note-toggle" aria-haspopup="dialog" aria-expanded="' + (aiNoteState.open ? 'true' : 'false') + '">' +
          '<span class="ai-note-dot" id="aiNoteDot" aria-hidden="true"></span>' +
          '<span id="aiNoteBtnLabel">' + aiNoteLabel + '</span>' +
        '</button>' +
        '<div id="aiNotePopover" class="card ai-note-popover' + (aiNoteState.open ? '' : ' hidden') + '" role="dialog" aria-label="給 AI 的指示">' +
          aiNotePopoverHTML() +
        '</div>' +
      '</div>' +
      '<textarea class="free-input auto-grow" id="free-input" rows="1" data-max-height="132" data-bind="freeText" placeholder="' + esc(placeholder) + '"' + busy + '>' + esc(state.freeText) + '</textarea>' +
      '<button class="free-send" data-act="free-send" aria-label="送出"' + busy + '>' + icon('send') + '</button>' +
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
  if (aiNoteState.editingId === entry.id) {
    return '<div class="ai-note-item editing" data-note-id="' + esc(entry.id) + '">' +
      '<div class="ai-note-edit-top">' +
        '<span class="ai-note-edit-label">編輯指示</span>' +
        aiNoteModeSwitchHTML('edit', aiNoteState.editMode) +
      '</div>' +
      '<textarea id="aiNoteEditInput" class="ai-note-textarea ai-note-edit-input auto-grow" rows="2" data-max-height="160" aria-label="編輯指示" placeholder="輸入給 AI 的指示...">' + esc(aiNoteState.editText) + '</textarea>' +
      '<div class="ai-note-edit-actions">' +
        '<button type="button" class="btn ai-note-mini-btn" data-act="ai-note-edit-cancel">取消</button>' +
        '<button type="button" class="btn btn-primary ai-note-mini-btn" data-act="ai-note-edit-save" data-id="' + esc(entry.id) + '">儲存</button>' +
      '</div>' +
    '</div>';
  }
  const isAlways = entry.mode === 'always';
  return '<div class="ai-note-item" data-note-id="' + esc(entry.id) + '">' +
    '<span class="ai-note-tag ' + (isAlways ? 'always' : 'once') + '">' + (isAlways ? '每輪' : '下一輪') + '</span>' +
    '<span class="ai-note-item-text">' + esc(entry.text) + '</span>' +
    '<button type="button" class="ai-note-item-act" data-act="ai-note-edit" data-id="' + esc(entry.id) + '">編輯</button>' +
    '<button type="button" class="ai-note-item-del" data-act="ai-note-delete" data-id="' + esc(entry.id) + '" aria-label="刪除這則指示">×</button>' +
  '</div>';
}

function aiNotePopoverHTML() {
  const entries = Array.isArray(aiNoteState.entries) ? aiNoteState.entries : [];
  return '<div class="ai-note-header">' +
      '<span class="ai-note-title">給 AI 的指示</span>' +
      aiNoteModeSwitchHTML('draft', aiNoteState.draftMode) +
    '</div>' +
    '<div class="ai-note-compose">' +
      '<textarea id="aiNoteInput" class="ai-note-textarea ai-note-draft auto-grow" rows="2" data-max-height="160" aria-label="新的 AI 指示" placeholder="輸入給 AI 的指示...">' + esc(aiNoteState.draftText) + '</textarea>' +
      '<button type="button" class="btn btn-primary ai-note-add-btn" data-act="ai-note-add">新增</button>' +
    '</div>' +
    '<div class="ai-note-list" id="aiNoteList">' +
      (entries.length
        ? entries.map(aiNoteEntryHTML).join('')
        : '<div class="ai-note-empty">尚無指示。輸入後按「新增」或 Enter 加入。</div>') +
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
  const entries = Array.isArray(aiNoteState.entries) ? aiNoteState.entries : [];
  const active = entries.length > 0;
  const roundCount = getAiNoteRoundCount(entries);

  const btn = document.getElementById('aiNoteToggleBtn');
  if (btn) {
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-expanded', aiNoteState.open ? 'true' : 'false');
  }
  const label = document.getElementById('aiNoteBtnLabel');
  if (label) label.textContent = roundCount > 0 ? ('告訴 AI · ' + roundCount) : '告訴 AI';

  const popover = document.getElementById('aiNotePopover');
  if (popover) popover.classList.toggle('hidden', !aiNoteState.open);

  document.querySelectorAll('#aiNotePopover .ai-note-mode-switch[data-note-scope]').forEach(function (group) {
    const scope = group.getAttribute('data-note-scope');
    const mode = scope === 'edit' ? aiNoteState.editMode : aiNoteState.draftMode;
    group.querySelectorAll('[data-mode]').forEach(function (el) {
      const on = (el.getAttribute('data-mode') === 'always') === (mode === 'always');
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });

  const input = document.getElementById('aiNoteInput');
  const draft = String(aiNoteState.draftText || '');
  if (input && input.value !== draft) input.value = draft;
}

function refreshAiNotePopover() {
  const popover = document.getElementById('aiNotePopover');
  if (popover) popover.innerHTML = aiNotePopoverHTML();
  syncAiNoteUI();
}

function setAiNoteOpen(open) {
  aiNoteState.open = !!open;
  if (!aiNoteState.open) {
    aiNoteState.editingId = '';
    aiNoteState.editText = '';
  }
  refreshAiNotePopover();
  if (aiNoteState.open) focusAiNoteInput();
}

function setAiNoteMode(mode) {
  aiNoteState.draftMode = mode === 'always' ? 'always' : 'once';
  syncAiNoteUI();
}

function addAiNoteEntry() {
  const input = document.getElementById('aiNoteInput');
  const text = String(input ? input.value : aiNoteState.draftText || '').trim();
  if (!text) return;
  aiNoteState.entries.push({
    id: newAiNoteId(),
    text: text,
    mode: aiNoteState.draftMode === 'always' ? 'always' : 'once',
    addedThisRound: true
  });
  aiNoteState.draftText = '';
  saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

function aiNoteEntryById(id) {
  return (aiNoteState.entries || []).find(function (e) { return e && e.id === id; }) || null;
}

function deleteAiNoteEntry(id) {
  if (!id) return;
  aiNoteState.entries = (aiNoteState.entries || []).filter(function (e) { return e && e.id !== id; });
  if (aiNoteState.editingId === id) {
    aiNoteState.editingId = '';
    aiNoteState.editText = '';
  }
  saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

function clearAllAiNoteEntries() {
  aiNoteState.entries = [];
  aiNoteState.editingId = '';
  aiNoteState.editText = '';
  saveAiNoteState();
  refreshAiNotePopover();
  focusAiNoteInput();
}

function beginAiNoteEdit(id) {
  const entry = aiNoteEntryById(id);
  if (!entry) return;
  aiNoteState.editingId = entry.id;
  aiNoteState.editText = entry.text;
  aiNoteState.editMode = entry.mode;
  refreshAiNotePopover();
  focusAiNoteEditInput();
}

function cancelAiNoteEdit() {
  aiNoteState.editingId = '';
  aiNoteState.editText = '';
  refreshAiNotePopover();
  focusAiNoteInput();
}

function setAiNoteEditMode(mode) {
  aiNoteState.editMode = mode === 'always' ? 'always' : 'once';
  syncAiNoteUI();
}

function saveAiNoteEdit() {
  const entry = aiNoteEntryById(aiNoteState.editingId);
  if (!entry) {
    cancelAiNoteEdit();
    return;
  }
  const input = document.getElementById('aiNoteEditInput');
  const text = String(input ? input.value : aiNoteState.editText || '').trim();
  if (!text) {
    showToast('請先輸入指示內容');
    return;
  }
  entry.text = text;
  entry.mode = aiNoteState.editMode === 'always' ? 'always' : 'once';
  aiNoteState.editingId = '';
  aiNoteState.editText = '';
  saveAiNoteState();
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
  (aiNoteState.entries || []).forEach(function (e) {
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
  aiNoteState.entries = nextEntries;
  if (aiNoteState.editingId && !aiNoteEntryById(aiNoteState.editingId)) {
    aiNoteState.editingId = '';
    aiNoteState.editText = '';
  }
  saveAiNoteState();
  refreshAiNotePopover();
}

/* ============================================================
   Settings centre (API & Worldbook)
   ============================================================ */

function currentBook() { return state.worldbooks.find((b) => b.id === state.activeWbId) || null; }
function currentEntry() {
  const b = currentBook();
  if (!b) return null;
  return b.entries.find((e) => e.id === state.activeEntryId) || null;
}
function activeProfile() {
  return state.apiProfiles.find((p) => p.id === state.activeApiId) || state.apiProfiles[0] || null;
}
/* 目前「展開編輯」的那一個來源（可能不等於使用中的那一張） */
function editProfile() {
  return state.apiProfiles.find((p) => p.id === state.apiEditId) || null;
}

/* API Base URL 自動整理：清掉網頁路徑、補上 https、保留 /v1 結尾 */
function formatApiBaseUrl(raw) {
  let v = String(raw == null ? '' : raw).trim().replace(/\s+/g, '');
  if (!v) return '';

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) {
    if (v.indexOf('//') === 0) {
      v = 'https:' + v;
    } else {
      const hostToken = v.split(/[/?#]/, 1)[0] || '';
      const host = hostToken.replace(/^[^@]*@/, '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
      const isLocalHost = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0)$/i.test(host);
      const isIp = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || (host.indexOf(':') >= 0 && /^[0-9a-f:]+$/i.test(host));
      v = (isLocalHost || isIp ? 'http://' : 'https://') + v;
    }
  }

  let u;
  try { u = new URL(v); } catch (err) { return ''; }
  u.search = '';
  u.hash = '';

  let path = String(u.pathname || '');
  path = path.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  path = path.replace(/\/(?:chat\/completions|completions|models)$/i, '');
  if (!path || path === '/') {
    u.pathname = '/v1';
  } else {
    u.pathname = path;
  }

  return u.toString().replace(/\/+$/, '');
}

function warnIfInsecureApiUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'http:') return;
    const host = (u.hostname || '').replace(/^\[|\]$/g, '');
    const isLocal = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|::1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2})$/i.test(host);
    if (!isLocal) {
      showToast('提醒：此 API 網址為未加密的 http://，建議改用 https:// 以保護金鑰');
    }
  } catch (e) { /* ignore */ }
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
function backButton(label, act, extra) {
  return '<button class="btn" data-act="' + act + '"' + (extra || '') + '>' + icon('arrowLeft') + '<span>' + label + '</span></button>';
}

function renderSettings() {
  let inner;
  if (state.settingsPage === 'api') inner = renderApiPage();
  else if (state.settingsPage === 'lorebook') inner = renderLorebookPage();
  else if (state.settingsPage === 'style') inner = renderStylePage();
  else inner = renderSettingsMenu();
  return '<main class="main settings settings-booklet' + (state.settingsPage === 'menu' ? '' : ' settings-inner-page') + '" id="main"><div class="settings-wrap">' + inner + '</div></main>';
}

/* ---------- 加入主螢幕（獨立 App 模式偵測與安裝觸發） ---------- */
let deferredInstallPrompt = null;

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
    showToast('目前無法取得網址，請直接從網址列複製');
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
      showToast(ok ? '已複製網址，請貼到瀏覽器開啟' : '無法自動複製，請手動複製網址列');
    } catch (e) {
      showToast('無法自動複製，請手動複製網址列');
    }
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(url).then(function () {
      showToast('已複製網址，請貼到瀏覽器開啟');
    }).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

function triggerInstallAppPrompt() {
  if (!deferredInstallPrompt) return;
  const promptEvt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  try {
    promptEvt.prompt();
    if (promptEvt.userChoice && typeof promptEvt.userChoice.then === 'function') {
      promptEvt.userChoice.then(function (choice) {
        state.confirmKind = '';
        renderModalHost();
        if (choice && choice.outcome === 'accepted') {
          showToast('已加入主螢幕');
        }
        if (state.view === 'settings') render();
      }).catch(function () {
        state.confirmKind = '';
        renderModalHost();
      });
    } else {
      state.confirmKind = '';
      renderModalHost();
    }
  } catch (e) {
    state.confirmKind = '';
    renderModalHost();
  }
}

window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (state.view === 'settings' && state.settingsPage === 'menu') render();
  if (state.confirmKind === 'installApp') renderModalHost();
});

window.addEventListener('appinstalled', function () {
  deferredInstallPrompt = null;
  if (state.view === 'settings') render();
  if (state.confirmKind === 'installApp') renderModalHost();
});

function getDisplayLanguageLabels() {
  return displayLanguage?.isSimplified()
    ? { current: '目前：简体中文', action: '切换成繁体' }
    : { current: '目前：繁體中文', action: '切換成簡體' };
}

function renderSettingsMenu() {
  const styleList = Array.isArray(state.styleExcerpts) ? state.styleExcerpts : [];
  const inGame = isInGameWorldbookContext();
  const styleActiveCount = styleList.filter(function (x) {
    return x && x.enabled !== false && (!inGame || isStyleApplicableToCurrentRun(x));
  }).length;
  const installedApp = isStandaloneApp();
  const language = getDisplayLanguageLabels();
  return '<div class="page-head">' +
      backButton('返回主頁', 'view-home') +
      renderBookletTitle('設定中心', 'Settings', true) +
      renderBookletStoryButton() +
    '</div>' +
    '<div class="settings-nav">' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="lorebook">' +
        '<span class="nav-icon">' + icon('bookmark') + '</span>' +
        '<span class="nav-text"><span class="nav-title">世界書</span><span class="nav-desc">共 ' + state.worldbooks.length + ' 本世界書</span></span>' +
        '<span class="nav-arrow">' + icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="style">' +
        '<span class="nav-icon">' + icon('pen') + '</span>' +
        '<span class="nav-text"><span class="nav-title">文風素材</span><span class="nav-desc">' + (inGame ? '本局生效 ' : '已啟用 ') + styleActiveCount + ' / ' + styleList.length + ' 則</span></span>' +
        '<span class="nav-arrow">' + icon('chevronRight') + '</span>' +
      '</button>' +
      '<button class="nav-card settings-menu-card" data-act="settings-page" data-page="api">' +
        '<span class="nav-icon">' + icon('plug') + '</span>' +
        '<span class="nav-text"><span class="nav-title">API 連線設定</span><span class="nav-desc">' + (activeProfile() ? esc(activeProfile().name) + ' · 共 ' + state.apiProfiles.length + ' 組來源' : '無') + '</span></span>' +
        '<span class="nav-arrow">' + icon('chevronRight') + '</span>' +
      '</button>' +
    '</div>' +
    '<div class="backup-group settings-display settings-menu-card">' +
      '<button class="backup-row backup-row-split" data-act="toggle-light-theme" aria-pressed="' + (state.lightTheme ? 'true' : 'false') + '">' +
        '<span class="nav-icon">' + icon('wand') + '</span>' +
        '<span class="settings-toggle-text">' +
          '<span class="settings-toggle-title">主題<span class="settings-theme-name">《后青春期的詩》</span></span>' +
          '<span class="settings-toggle-sub">然後呢，一起走吧</span>' +
        '</span>' +
        '<span class="switch ' + (state.lightTheme ? 'on' : '') + '" aria-hidden="true"></span>' +
      '</button>' +
      '<button class="backup-row backup-row-split" type="button" data-act="toggle-display-language"' + (displayLanguage?.available ? '' : ' disabled') + '>' +
        '<span class="nav-icon">' + icon('globe') + '</span>' +
        '<span class="settings-toggle-text">' +
          '<span class="settings-toggle-title">顯示語言</span>' +
          '<span class="settings-toggle-sub settings-language-current" aria-live="polite">' + language.current + '</span>' +
        '</span>' +
        '<span class="settings-language-action">' + language.action + '</span>' +
      '</button>' +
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
        '<label class="backup-row">匯入全部資料' +
          '<input type="file" accept=".json,application/json" data-backup-import style="display:none">' +
        '</label>' +
        '<button class="backup-row settings-delete" data-act="data-clear-all">刪除所有資料</button>' +
      '</div>' +
      '<div class="backup-hint">劇本、遊玩進度、人物與頭像、世界書、文風素材與摘要將打包成一個 JSON 檔案；匯出時可選擇是否包含 API 連線設定與金鑰。</div>' +
    '</div>';
}

/* ---------- 文風素材 ---------- */
function currentStyleExcerpt() {
  const list = Array.isArray(state.styleExcerpts) ? state.styleExcerpts : [];
  return list.find(function (x) { return x && x.id === state.activeStyleId; }) || null;
}

function isStyleApplicableToCurrentRun(item) {
  if (!item) return false;
  const pIds = Array.isArray(state.activeProtagonistIds) ? state.activeProtagonistIds : [];
  if (item.requireProtag && pIds.indexOf(item.requireProtag) < 0) return false;
  if (item.requireScript && item.requireScript !== (state.activeScriptId || '')) return false;
  return true;
}

function getStyleScopeLabel(item) {
  const parts = [];
  if (item && item.requireProtag) {
    const m = getMember(item.requireProtag);
    parts.push('僅限攻略：' + (m ? m.shortName : item.requireProtag));
  }
  if (!item || !item.requireScript) parts.push('所有劇本');
  else {
    const sc = (state.scripts || []).find(function (s) { return s && s.id === item.requireScript; });
    parts.push('只限：' + (sc ? sc.title : '指定劇本'));
  }
  return parts.join(' · ');
}

function importStyleTxtFile(file, targetId) {
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    showToast('檔案超過 2MB，請精簡文風素材後再匯入');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { showToast('讀取 .txt 檔案失敗'); };
  reader.onload = function (ev) {
    const raw = String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    if (!raw) {
      showToast('這個檔案沒有文字內容');
      return;
    }
    if (!Array.isArray(state.styleExcerpts)) state.styleExcerpts = [];
    if (targetId) {
      const target = state.styleExcerpts.find(function (x) { return x && x.id === targetId && !x.isDefault; });
      if (!target) return;
      target.content = raw;
      if (target.enabled !== false) touchStyleAnchor(target.id, true);
      saveSoon();
      render();
      showToast('已從 .txt 覆寫素材內容');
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
    state.styleExcerpts.push(item);
    touchStyleAnchor(item.id, true);
    state.activeStyleId = item.id;
    state.stylePage = 2;
    state.styleNewOpen = false;
    saveSoon();
    render(true);
    showToast('已匯入文風素材：' + baseName);
  };
  reader.readAsText(file, 'utf-8');
}

function renderStylePage() {
  if (state.stylePage === 2) return renderStyleDetailPage();
  return renderStyleListPage();
}

function renderStyleListPage() {
  const list = Array.isArray(state.styleExcerpts) ? state.styleExcerpts : [];
  const inGame = isInGameWorldbookContext();
  const activeCount = list.filter(function (x) {
    return x && x.enabled !== false && (!inGame || isStyleApplicableToCurrentRun(x));
  }).length;
  const draft = state.styleNewDraft || { title: '', content: '', requireScript: '', note: '' };
  const draftLen = String(draft.content || '').length;
  const injectMode = state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';

  const modeCardHtml =
    '<div class="card" style="gap:8px">' +
      '<div class="row between"><span class="label">AI 參考節奏</span></div>' +
      '<div class="wb-scope-grid">' +
        '<button type="button" class="wb-scope-opt ' + (injectMode === 'anchor3' ? 'active' : '') + '" data-act="style-mode" data-mode="anchor3">' +
          '<div class="wb-scope-title">前 3 回錨定（推薦）</div>' +
          '<div class="wb-scope-desc">開啟或修改後套用前 3 回，之後讓 AI 延續自己的近期語氣，避免反覆照抄。</div>' +
        '</button>' +
        '<button type="button" class="wb-scope-opt ' + (injectMode === 'periodic' ? 'active' : '') + '" data-act="style-mode" data-mode="periodic">' +
          '<div class="wb-scope-title">定期校準</div>' +
          '<div class="wb-scope-desc">前 2 回套用，之後每 8 回再提醒一次，防止長局文風走偏。</div>' +
        '</button>' +
      '</div>' +
    '</div>';

  const newFormHtml = state.styleNewOpen
    ? '<div class="card wb-new-card">' +
        '<div class="row between">' +
          '<strong style="font-size:14px">新增文風素材</strong>' +
          '<button type="button" class="mini-btn" data-act="style-new-cancel" aria-label="取消新增">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">名稱</label>' +
          '<input id="style-new-title-input" class="input" data-bind="styleNewDraft.title" placeholder="例如：雨夜練團室文風、偏電影感節奏" value="' + esc(draft.title || '') + '">' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">參考重點（選填）</label>' +
          '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="styleNewDraft.note" placeholder="例如：只學對話節奏、參考留白氛圍">' + esc(draft.note || '') + '</textarea>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label">適用範圍</label>' +
          '<select class="select" data-bind="styleNewDraft.requireScript">' +
            '<option value=""' + (!draft.requireScript ? ' selected' : '') + '>所有劇本</option>' +
            (state.scripts || []).map(function (sc) {
              return '<option value="' + esc(sc.id) + '"' + (draft.requireScript === sc.id ? ' selected' : '') + '>' + esc(sc.title) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="field">' +
          '<div class="row between"><label class="label">貼上範例段落</label><span class="count" id="style-new-char-count">' + draftLen + ' 字</span></div>' +
          '<textarea class="textarea style-editor" data-bind="styleNewDraft.content" placeholder="在這裡貼上你想讓 AI 參考的範例文字…">' + esc(draft.content || '') + '</textarea>' +
          '<div class="hint" id="style-new-length-hint"' + (draftLen > 2000 ? '' : ' style="display:none"') + '>這則素材超過 2,000 字，建議精簡成最具代表性的片段，AI 更容易抓到語氣節奏。</div>' +
        '</div>' +
        '<div class="row" style="justify-content:flex-end;gap:8px">' +
          '<button type="button" class="btn" data-act="style-new-cancel">取消</button>' +
          '<button type="button" class="btn btn-primary" data-act="style-new-confirm">' + icon('plus') + '<span>新增素材</span></button>' +
        '</div>' +
      '</div>'
    : '';

  const rowsHtml = list.length === 0
    ? '<div class="empty">目前還沒有文風素材，點上方「貼上新增」或「匯入 .txt」開始建立。</div>'
    : '<div class="stack">' + list.map(function (item) {
        const isOn = item.enabled !== false;
        const applicable = !inGame || isStyleApplicableToCurrentRun(item);
        const isEffectivelyOn = isOn && applicable;
        const preview = String(item.content || '').replace(/\s+/g, ' ').trim();
        const charLen = String(item.content || '').length;
        const scopeLabel = getStyleScopeLabel(item);
        const noteText = String(item.note || '').trim();
        return '<div class="wb-item ' + (isEffectivelyOn ? '' : 'off') + '" data-act="style-open" data-id="' + esc(item.id) + '">' +
          '<div class="wb-main">' +
            '<div class="wb-title">' +
              '<span>' + esc(item.title || '未命名文風素材') + '</span>' +
              '<span class="count">' + charLen + ' 字</span>' +
              (item.isDefault
                ? '<span class="wb-global-tag">預設</span>'
                : '<span class="wb-custom-tag">自訂</span>') +
              (inGame && !applicable ? '<span class="wb-global-tag">本局未套用</span>' : '') +
            '</div>' +
            '<div class="wb-desc">' +
              esc(scopeLabel) + (noteText ? ' · 重點：' + esc(noteText) : '') + (preview ? ' · ' + esc(preview) : ' · 尚無內容') +
            '</div>' +
          '</div>' +
          '<div class="row" style="gap:7px;align-items:center">' +
            '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="style-toggle" data-id="' + esc(item.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '"></button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';

  return '<div class="page-head">' +
      backButton('設定中心', 'settings-page', ' data-page="menu"') +
      renderBookletTitle('文風素材', 'Writing Samples', false) +
      renderBookletStoryButton() +
    '</div>' +
    '<div class="row between" style="gap:12px;flex-wrap:wrap">' +
      '<div class="wb-tab-hint" style="flex:1;min-width:220px">可同時開啟多則文風素材；內建預設為唯讀不可修改內容，但可自由開關與指定適用劇本。</div>' +
      '<label class="btn" style="cursor:pointer;flex:0 0 auto">' + icon('fileImport') + '<span>匯入 .txt</span>' +
        '<input type="file" accept=".txt,text/plain" data-style-import style="display:none">' +
      '</label>' +
    '</div>' +
    modeCardHtml +
    '<div class="row-wrap" style="gap:8px">' +
      '<button type="button" class="btn btn-primary" data-act="style-new-open">' + icon('plus') + '<span>貼上新增</span></button>' +
    '</div>' +
    newFormHtml +
    rowsHtml;
}

function renderStyleDetailPage() {
  const item = currentStyleExcerpt();
  if (!item) { state.stylePage = 1; return renderStyleListPage(); }
  const idx = state.styleExcerpts.indexOf(item);
  const isOn = item.enabled !== false;
  const charLen = String(item.content || '').length;

  return '<div class="page-head">' +
      backButton('文風素材', 'style-back') +
      renderBookletTitle(esc(item.title || '未命名文風素材'), 'Writing Sample', false) +
      '<div class="row" style="gap:6px;justify-content:flex-end">' +
        (item.isDefault
          ? '<span class="wb-global-tag">預設唯讀</span>'
          : '<button type="button" class="trash" data-act="style-delete" data-id="' + esc(item.id) + '" aria-label="刪除此文風素材">' + icon('trash') + '</button>') +
      '</div>' +
    '</div>' +
    (item.isDefault
      ? '<div class="wb-edit-notice">這是內建預設文風素材，文字內容為唯讀不可修改；你仍可切換啟用開關，或設定套用於所有劇本／單一劇本。</div>'
      : '') +
    '<div class="card" style="gap:10px">' +
      (item.isDefault
        ? ''
        : '<div class="field">' +
            '<label class="label">名稱</label>' +
            '<input class="input" data-bind="styleExcerpts.' + idx + '.title" value="' + esc(item.title || '') + '" placeholder="輸入素材名稱">' +
          '</div>' +
          '<div class="field">' +
            '<label class="label">參考重點（選填）</label>' +
            '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="styleExcerpts.' + idx + '.note" placeholder="例如：只學對話節奏、參考留白氛圍">' + esc(item.note || '') + '</textarea>' +
          '</div>') +
      '<div class="wb-global-toggle-row">' +
        '<div class="wb-global-toggle-text">' +
          '<div class="label" style="color:var(--text)">啟用這則素材</div>' +
          '<div class="hint">可與其他文風素材同時開啟。</div>' +
        '</div>' +
        '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="style-toggle" data-id="' + esc(item.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '"></button>' +
      '</div>' +
      '<div class="field" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
        '<label class="label">適用範圍</label>' +
        '<select class="select" data-bind="styleExcerpts.' + idx + '.requireScript">' +
          '<option value=""' + (!item.requireScript ? ' selected' : '') + '>所有劇本</option>' +
          (state.scripts || []).map(function (sc) {
            return '<option value="' + esc(sc.id) + '"' + (item.requireScript === sc.id ? ' selected' : '') + '>' + esc(sc.title) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div class="card" style="gap:8px">' +
      '<div class="row between">' +
        '<div class="row" style="gap:6px"><span class="label">範例內容</span><span class="count" id="style-char-count">' + charLen + ' 字</span></div>' +
        (item.isDefault
          ? '<span class="tiny muted">唯讀</span>'
          : '<label class="mini-btn">' + icon('fileImport') + '<span>從 .txt 覆寫</span>' +
              '<input type="file" accept=".txt,text/plain" data-style-replace="' + esc(item.id) + '" style="display:none">' +
            '</label>') +
      '</div>' +
      (item.isDefault
        ? '<div class="style-readonly-box">' + esc(item.content || '') + '</div>'
        : '<textarea class="textarea style-editor-lg" data-bind="styleExcerpts.' + idx + '.content" placeholder="貼上你想讓 AI 參考的範例段落…">' + esc(item.content || '') + '</textarea>' +
          '<div class="hint" id="style-length-hint"' + (charLen > 2000 ? '' : ' style="display:none"') + '>這則素材超過 2,000 字，建議精簡成最具代表性的片段，AI 更容易抓到語氣節奏。</div>') +
    '</div>';
}

function isApiTutorialOpen() {
  if (typeof state.apiTutorialOpen === 'boolean') return state.apiTutorialOpen;
  return !state.apiProfiles || state.apiProfiles.length === 0;
}

function renderApiTutorialCard() {
  const open = isApiTutorialOpen();
  const tab = state.apiTutorialTab === 'relay' ? 'relay' : 'official';
  const chip = (t) => '<span class="api-chip">' + t + '</span>';
  const mono = (t) => '<span class="api-code">' + t + '</span>';
  return '<div class="card api-guide-card">' +
      '<button class="api-guide-toggle" type="button" data-act="api-tutorial-toggle" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span class="row" style="gap:10px;min-width:0">' +
          '<span class="nav-icon api-guide-icon" style="width:32px;height:32px">' + icon('book') + '</span>' +
          '<span class="grow" style="text-align:left;min-width:0">' +
            '<span class="row" style="gap:7px;flex-wrap:wrap">' +
              '<span class="api-guide-badge">新手教學</span>' +
              '<span class="card-title">第一次接 API？點這裡照步驟做</span>' +
            '</span>' +
            '<span class="hint" style="display:block;margin-top:3px">' + (open ? '點這裡收合教學' : '分成「DeepSeek / OpenAI」與「中轉站」兩種，點開照做就好') + '</span>' +
          '</span>' +
        '</span>' +
        icon(open ? 'chevronUp' : 'chevronDown', 'api-guide-chevron') +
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

function renderApiPage() {
  const profile = state.apiEditOpen ? editProfile() : null;
  const idx = profile ? state.apiProfiles.indexOf(profile) : -1;
  return '<div class="page-head">' +
      backButton('設定中心', 'settings-page', ' data-page="menu"') +
      renderBookletTitle('API 連線設定', 'API Connections', false) +
      renderBookletStoryButton() +
    '</div>' +
    renderApiTutorialCard() +
    '<div class="card">' +
      '<div class="row between">' +
        '<div><div class="card-title">API 來源</div><div class="hint">目前沒有預設來源。按「新增來源」再選 OpenAI、DeepSeek 或「其他」；點一下來源可展開編輯，再點一次收起；要換實際使用的來源，按那一張右邊的「使用」</div></div>' +
        '<button class="btn btn-primary" data-act="api-add">' + icon('plus') + '<span>新增來源</span></button>' +
      '</div>' +
      '<div class="stack">' +
        state.apiProfiles.map((p) =>
          // 藍色外框＝「正在編輯」的那一張（跟「使用中」無關）；編輯面板收起時大家都沒有外框
          '<div class="list-item ' + (state.apiEditOpen && p.id === state.apiEditId ? 'on' : '') + '" data-act="api-select" data-id="' + esc(p.id) + '">' +
            '<span class="grow"><span class="row" style="gap:6px"><span class="item-name">' + esc(p.name || '未命名 API 來源') + '</span>' +
              (String(p.name || '').indexOf(apiProviderLabel(p)) !== 0 ? '<span class="mini-tag subtle">' + esc(apiProviderLabel(p)) + '</span>' : '') +
              (p.id === state.activeApiId ? '<span class="mini-tag">使用中</span>' : '') + '</span>' +
              '<span class="item-sub">' + esc(p.model || '未填寫模型') + '</span>' +
            '</span>' +
            (p.id === state.activeApiId
              ? ''
              : '<button class="api-use-btn" data-act="api-use" data-id="' + esc(p.id) + '">使用</button>') +
            '<button class="trash" data-act="api-del" data-id="' + esc(p.id) + '" aria-label="刪除此 API 來源">' + icon('trash') + '</button>' +
          '</div>'
        ).join('') +
      '</div>' +
    '</div>' +
    (state.apiProfiles.length === 0
      ? '<div class="card"><div class="card-title">尚未新增 API 來源</div><div class="hint">按右上角「新增來源」，選擇 OpenAI、DeepSeek，或「其他」自行填寫 Base URL 與模型。</div></div>'
      : '') +
    (profile
      ? '<div class="card">' +
          '<div class="row"><span class="nav-icon" style="width:34px;height:34px">' + icon('server') + '</span>' +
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
              : '已帶入 ' + esc((API_PRESETS[apiProviderOf(profile)] || API_PRESETS.custom).label) + ' 官方端點；模型可自行調整。') + '</div>' +
          '</div>' +
          '<div class="field"><label class="label">來源備註名稱</label><input class="input" data-bind="apiProfiles.' + idx + '.name" value="' + esc(profile.name) + '"></div>' +
          '<div class="field"><label class="label">Base URL</label><input class="input mono" data-bind="apiProfiles.' + idx + '.baseUrl" placeholder="https://api.openai.com/v1" value="' + esc(profile.baseUrl) + '"></div>' +
          '<div class="field"><label class="label">API Key</label>' +
            '<div class="row control-row"><input class="input mono grow" type="' + (state.showApiKey ? 'text' : 'password') + '" data-bind="apiProfiles.' + idx + '.apiKey" placeholder="sk-••••••••••••••••••••" value="' + esc(profile.apiKey) + '">' +
            '<button class="icon-btn" data-act="api-show-key">' + icon(state.showApiKey ? 'eyeOff' : 'eye') + '</button></div></div>' +
          '<div class="field"><label class="label">Model ID</label>' +
            '<div class="model-menu-anchor">' +
              '<div class="row control-row" style="gap:6px">' +
                '<input class="input mono grow" data-bind="apiProfiles.' + idx + '.model" placeholder="請填 Model ID（或按右側「讀取模型」選）" value="' + esc(profile.model) + '">' +
                '<button class="btn" data-act="api-models"' + (state.isFetchingModels ? ' disabled' : '') + '>' + icon('rotate') + '<span>' + (state.isFetchingModels ? '讀取中…' : '讀取模型') + '</span></button>' +
              '</div>' +
              (state.modelListFor === profile.id && state.modelList.length && modelSearchNeeded() && state.modelPickOpen
                ? '<div class="model-menu">' +
                    '<div class="model-menu-head">' +
                      '<input class="input model-search" data-model-search placeholder="搜尋模型..." autocomplete="off" spellcheck="false" value="' + esc(state.modelQuery) + '">' +
                      '<span class="model-count" data-model-count>' + modelCountText() + '</span>' +
                    '</div>' +
                    '<div class="model-menu-rows" id="api-model-rows">' + modelRowsHTML(profile.model) + '</div>' +
                  '</div>'
                : '') +
            '</div>' +
            /* 10 個以內沿用原本的標籤排法：一眼看完，不需要下拉與搜尋 */
            (state.modelListFor === profile.id && state.modelList.length && !modelSearchNeeded()
              ? '<div class="hint" style="margin-top:6px">已讀取 ' + state.modelList.length + ' 個模型，點一下即可套用：</div>' +
                '<div class="model-pick">' + state.modelList.map(function (id) {
                  return '<button class="opt-pill ' + (profile.model === id ? 'on' : '') + '" data-act="api-model-pick" data-id="' + esc(id) + '">' + esc(id) + '</button>';
                }).join('') + '</div>'
              : '') +
            (state.modelListFor === profile.id && state.modelList.length && modelSearchNeeded()
              ? '<button class="model-reopen" data-act="api-models-open">已讀取 ' + state.modelList.length + ' 個模型，點一下打開清單</button>'
              : '') +
          '</div>' +
          '<div class="field"><label class="label">Temperature</label><input class="input mono" data-bind="apiProfiles.' + idx + '.temperature" value="' + esc(profile.temperature) + '"></div>' +
          (function () {
            const apiTest = (state.apiTest && state.apiTest.profileId === profile.id) ? state.apiTest : null;
            const isTesting = !!(apiTest && apiTest.status === 'testing');
            return '<div class="row" style="padding-top:4px">' +
              '<button class="btn" data-act="api-test"' + (isTesting ? ' disabled' : '') + '>' + (isTesting ? '測試中…' : '測試連線') + '</button>' +
              '<button class="btn btn-primary grow" data-act="api-apply">' + icon('check') + '<span>確認選用並返回主頁</span></button>' +
            '</div>' +
            (apiTest
              ? '<div class="api-test-bar ' + esc(apiTest.status) + '" role="status" aria-live="polite">' +
                  icon(apiTest.status === 'ok' ? 'check' : (apiTest.status === 'err' ? 'alertTriangle' : 'rotate')) +
                  '<span class="api-test-text">' + esc(apiTest.text) + '</span>' +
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
  return Array.isArray(state.modelList) && state.modelList.length > 10;
}

function filteredModelIds() {
  const list = Array.isArray(state.modelList) ? state.modelList : [];
  const q = String(state.modelQuery || '').trim().toLowerCase();
  if (!q) return list.slice();
  return list.filter(function (id) { return String(id).toLowerCase().indexOf(q) !== -1; });
}

function modelRowsHTML(current) {
  const ids = filteredModelIds();
  if (!ids.length) return '<div class="model-empty">找不到符合的模型</div>';
  return ids.map(function (id) {
    return '<button class="model-row ' + (current === id ? 'on' : '') + '" data-act="api-model-pick" data-id="' + esc(id) + '">' +
        '<span class="model-row-name">' + esc(id) + '</span>' +
        (current === id ? icon('check') : '') +
      '</button>';
  }).join('');
}

function modelCountText() {
  const total = Array.isArray(state.modelList) ? state.modelList.length : 0;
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
  if (!state.modelPickOpen && !state.modelQuery) return;
  state.modelPickOpen = false;
  state.modelQuery = '';
}

function renderLorebookPage() {
  if (state.wbPage === 2) return renderBookPage();
  if (state.wbPage === 3) return renderEntryPage();
  return renderBookListPage();
}

function isInGameWorldbookContext() {
  return Array.isArray(state.turns) && state.turns.length > 0;
}

function renderBookListPage() {
  const inGame = isInGameWorldbookContext();
  const activeTab = inGame ? (state.wbListTab === 'global' ? 'global' : 'run') : 'global';
  const books = state.worldbooks || [];

  const tabsHtml = inGame
    ? '<div class="wb-tabs" role="tablist">' +
        '<button type="button" class="wb-tab ' + (activeTab === 'run' ? 'active' : '') + '" data-act="wb-list-tab" data-tab="run" role="tab" aria-selected="' + (activeTab === 'run' ? 'true' : 'false') + '">本局生效中</button>' +
        '<button type="button" class="wb-tab ' + (activeTab === 'global' ? 'active' : '') + '" data-act="wb-list-tab" data-tab="global" role="tab" aria-selected="' + (activeTab === 'global' ? 'true' : 'false') + '">全域預設</button>' +
      '</div>' +
      '<div class="wb-tab-hint">' +
        (activeTab === 'run'
          ? '開關直接控制這一局（' + esc(state.simulatorTitle || '目前存檔') + '）實際生效的狀態，不會影響其他存檔。'
          : '管理書庫內容與新開局的預設開關；單一存檔若單獨調整過，會以該存檔為準。') +
      '</div>'
    : '';

  const newScope = state.wbNewScope === 'global' ? 'global' : 'run';
  const newGlobalOnly = !!state.wbNewGlobalOnly;
  const newFormHtml = (inGame && state.wbNewFormOpen)
    ? '<div class="card wb-new-card">' +
        '<div class="row between">' +
          '<strong style="font-size:14px">新建世界書</strong>' +
          '<button type="button" class="mini-btn" data-act="wb-new-cancel" aria-label="取消新建">' + icon('close') + '</button>' +
        '</div>' +
        '<input id="wb-new-title-input" class="input" placeholder="輸入世界書名稱（例如：霍格華茲日常、文風規範）" value="' + esc(state.wbNewTitle || '') + '">' +
        '<div class="wb-global-toggle-row">' +
          '<div class="wb-global-toggle-text">' +
            '<div class="wb-scope-title" style="margin-bottom:1px">跨存檔固定</div>' +
            '<div class="wb-scope-desc">僅跟隨全域開關，略過開局適配。</div>' +
          '</div>' +
          '<button type="button" class="switch ' + (newGlobalOnly ? 'on' : '') + '" data-act="wb-new-global-only" aria-pressed="' + (newGlobalOnly ? 'true' : 'false') + '"></button>' +
        '</div>' +
        (newGlobalOnly
          ? '<div class="wb-tab-hint">已設為跨存檔固定，建立後將直接全域開啟並套用於所有存檔。</div>'
          : '<div class="wb-scope-grid">' +
              '<button type="button" class="wb-scope-opt ' + (newScope === 'run' ? 'active' : '') + '" data-act="wb-new-scope" data-scope="run">' +
                '<div class="wb-scope-title">僅在本局啟用</div>' +
                '<div class="wb-scope-desc">適合單一世界觀設定（如《霍格華茲日常》），不會影響其他存檔。</div>' +
              '</button>' +
              '<button type="button" class="wb-scope-opt ' + (newScope === 'global' ? 'active' : '') + '" data-act="wb-new-scope" data-scope="global">' +
                '<div class="wb-scope-title">全域預設啟用</div>' +
                '<div class="wb-scope-desc">適合通用規則（如文風／語言規範），套用到所有未特別關閉的存檔。</div>' +
              '</button>' +
            '</div>') +
        '<div class="row" style="justify-content:flex-end;gap:8px">' +
          '<button type="button" class="btn" data-act="wb-new-cancel">取消</button>' +
          '<button type="button" class="btn btn-primary" data-act="wb-new-confirm">' + icon('plus') + '<span>建立並編輯條目</span></button>' +
        '</div>' +
      '</div>'
    : '';

  function renderWbRow(b, isRunTab) {
    const isGlobalOnly = !!b.globalOnly;
    const isOn = isRunTab ? isWorldbookEnabledForRun(b) : (b.enabled !== false);
    const isCustom = isRunTab && !isGlobalOnly && !!(state.worldbookOverrides && typeof state.worldbookOverrides[b.id] === 'boolean');
    const toggleAct = (isRunTab && !isGlobalOnly) ? 'wb-toggle-run' : 'wb-toggle';
    const switchHtml = '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="' + toggleAct + '" data-id="' + esc(b.id) + '"></button>';
    return '<div class="wb-item ' + (isOn ? '' : 'off') + '" data-act="wb-open" data-id="' + esc(b.id) + '">' +
      '<div class="wb-main">' +
        '<div class="wb-title">' +
          '<span>' + esc(b.title || '未命名世界書') + '</span>' +
          '<span class="count">' + (b.entries ? b.entries.length : 0) + ' 條目</span>' +
          (isGlobalOnly ? '<span class="wb-global-tag">全域固定</span>' : '') +
          (isCustom ? '<span class="wb-custom-tag">本局已自訂</span>' : '') +
        '</div>' +
        '<div class="wb-desc">' + esc(b.description || '點擊此處設定此世界書的條目內容…') + (b.requireScript ? '（只限：' + esc((state.scripts.find(function (x) { return x.id === b.requireScript; }) || {}).title || '指定劇本') + '）' : '') + '</div>' +
      '</div>' +
      '<div class="row" style="gap:7px;align-items:center">' +
        '<button class="mini-btn" data-act="wb-export" data-id="' + esc(b.id) + '" aria-label="匯出這本世界書">' + icon('download') + '</button>' +
        switchHtml +
      '</div>' +
    '</div>';
  }

  let listHtml = '';
  if (activeTab === 'run') {
    const runEditable = books.filter(function (b) { return !b.globalOnly; });
    const runLocked = books.filter(function (b) { return !!b.globalOnly; });
    if (runEditable.length && runLocked.length) {
      listHtml =
        '<div class="wb-group-head">本局可調</div>' +
        '<div class="stack">' + runEditable.map(function (b) { return renderWbRow(b, true); }).join('') + '</div>' +
        '<div class="wb-group-head">全域固定 <span class="tiny muted">（以下開關會套用到所有存檔）</span></div>' +
        '<div class="stack">' + runLocked.map(function (b) { return renderWbRow(b, true); }).join('') + '</div>';
    } else if (runLocked.length) {
      listHtml =
        '<div class="wb-group-head">全域固定 <span class="tiny muted">（以下開關會套用到所有存檔）</span></div>' +
        '<div class="stack">' + runLocked.map(function (b) { return renderWbRow(b, true); }).join('') + '</div>';
    } else {
      listHtml = '<div class="stack">' + runEditable.map(function (b) { return renderWbRow(b, true); }).join('') + '</div>';
    }
  } else {
    listHtml = '<div class="stack">' + books.map(function (b) { return renderWbRow(b, false); }).join('') + '</div>';
  }

  return '<div class="page-head">' +
      backButton('設定中心', 'settings-page', ' data-page="menu"') +
      renderBookletTitle('世界書', 'Lorebooks', false) +
      renderBookletStoryButton() +
    '</div>' +
    tabsHtml +
    '<div class="row-wrap" style="gap:8px">' +
      '<button class="btn btn-primary" data-act="wb-new">' + icon('plus') + '<span>New（新建世界書）</span></button>' +
      '<label class="btn" style="cursor:pointer">' + icon('fileImport') + '<span>Import（匯入 JSON）</span>' +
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
  const picked = (state.wbAuto && state.wbAuto[book.id]) || [];
  return autoEntriesOfBook(book)
    .filter(function (e) { return picked.indexOf(e.id) >= 0; })
    .map(function (e) { return e.title || e.id; });
}

function autoCountOfBook(book) {
  return autoEntriesOfBook(book).length;
}

function isWorldbookDefaultOnForRun(book) {
  if (!book) return false;
  const protagIds = Array.isArray(state.activeProtagonistIds) ? state.activeProtagonistIds : [];
  if (book.requireProtag && protagIds.indexOf(book.requireProtag) < 0) return false;
  if (book.requireScript) {
    return book.requireScript === state.activeScriptId;
  }
  return book.enabled !== false;
}

function isWorldbookEnabledForRun(book) {
  if (!book) return false;
  if (book.globalOnly) return isWorldbookDefaultOnForRun(book);
  if (state.worldbookOverrides && typeof state.worldbookOverrides[book.id] === 'boolean') {
    return state.worldbookOverrides[book.id];
  }
  return isWorldbookDefaultOnForRun(book);
}

function collectAutoEntries() {
  const list = [];
  (state.worldbooks || []).forEach(function (b) {
    if (!b || !isWorldbookEnabledForRun(b) || !Array.isArray(b.entries)) return;
    autoEntriesOfBook(b).forEach(function (e) {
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
  state.wbAuto = {};
  if (!list.length) return;
  const lines = list.map(function (x) {
    return '・' + x.id + '｜' + x.title + (x.book ? '（' + x.book + '）' : '') + (x.keys ? '｜參考關鍵字：' + x.keys : '') + (x.desc ? '｜' + x.desc : '');
  }).join('\n');
  const sys = '你是開場設定判定器。清單裡每一條都是「只有某種情境才適用」的分支條目，選中後會整局常駐注入。' +
    '請依玩家的開局設定，挑出這次真正適用的條目。' +
    '只輸出 JSON：{"ids":["條目id", ...]}。' +
    '規則：①只能從清單挑，不得自創 id。②不確定就不要挑（寧缺勿濫）。③可只挑一條，也可都不挑（{"ids":[]}）。' +
    '④判斷依據是玩家的角色設定、職業、身份、關係與故事設定，不是你的偏好。';
  const user = '劇本：' + ((getScript(state.activeScriptId) || {}).title || '') +
    '\n\n【玩家開局設定】\n' + String(summaryText || '（未提供，請只依劇本與既有設定判斷，不確定就不要挑）').slice(0, 4000) +
    '\n\n【可選條目】\n' + lines;
  try {
    const res = await callLLM([{ role: 'system', content: sys }, { role: 'user', content: user }], null, null, null, signal || null);
    let raw = String(res.content || '').trim();
    const a = raw.indexOf('{');
    const b = raw.lastIndexOf('}');
    if (a >= 0 && b > a) raw = raw.slice(a, b + 1);
    const parsed = JSON.parse(raw);
    const ids = Array.isArray(parsed.ids) ? parsed.ids.map(String) : [];
    list.forEach(function (x) {
      if (ids.indexOf(x.id) < 0) return;
      const bk = (state.worldbooks || []).find(function (b2) {
        return b2 && Array.isArray(b2.entries) && b2.entries.some(function (e) { return e && e.id === x.id; });
      });
      if (!bk) return;
      if (!state.wbAuto[bk.id]) state.wbAuto[bk.id] = [];
      if (state.wbAuto[bk.id].indexOf(x.id) < 0) state.wbAuto[bk.id].push(x.id);
    });
  } catch (err) {
    if ((err && err.aborted) || (signal && signal.aborted)) throw err;
    // AI 判定失敗時退回「設定文字比對」：標題或參考關鍵字有出現在玩家設定裡就選中
    state.wbAuto = {};
    const hay = String(summaryText || '');
    list.forEach(function (x) {
      const keys = String(x.keys || '').replace(/[，、；]/g, ',').split(',').map(function (k) { return k.trim(); }).filter(Boolean);
      const hit = (x.title && hay.indexOf(x.title) >= 0) || keys.some(function (k) { return k && hay.indexOf(k) >= 0; });
      if (!hit) return;
      const bk = (state.worldbooks || []).find(function (b2) {
        return b2 && Array.isArray(b2.entries) && b2.entries.some(function (e) { return e && e.id === x.id; });
      });
      if (!bk) return;
      if (!state.wbAuto[bk.id]) state.wbAuto[bk.id] = [];
      if (state.wbAuto[bk.id].indexOf(x.id) < 0) state.wbAuto[bk.id].push(x.id);
    });
  }
}

function renderBookPage() {
  const book = currentBook();
  if (!book) { state.wbPage = 1; return renderBookListPage(); }
  const bi = state.worldbooks.indexOf(book);
  return '<div class="page-head">' +
      backButton('世界書列表', 'wb-back') +
      renderBookletTitle(esc(book.title || '未命名世界書'), 'Lorebook', false) +
      '<div class="row" style="gap:6px;justify-content:flex-end">' +
        (getBuiltinWorldbookSource(book.id) && book.userEdited
          ? '<button class="btn" data-act="wb-reset-default">' + icon('rotate') + '<span>還原預設</span></button>'
          : '') +
        '<button class="btn" data-act="wb-export" data-id="' + esc(book.id) + '">' + icon('download') + '<span>匯出</span></button>' +
        (state.worldbooks.length > 1 ? '<button class="trash" data-act="wb-delete" data-id="' + esc(book.id) + '">' + icon('trash') + '</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="wb-edit-notice">' +
      (book.globalOnly
        ? '這本書已設為跨存檔固定；下方修改內容或條目會直接套用到所有存檔。'
        : '下方修改書名或條目內容會直接改到全域書庫，同步影響所有使用這本書的存檔。') +
    '</div>' +
    '<div class="card">' +
      '<div class="field"><label class="label">世界書名稱</label><input class="input" data-bind="worldbooks.' + bi + '.title" value="' + esc(book.title) + '"></div>' +
      '<div class="field"><label class="label">Description（簡介備註）</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="worldbooks.' + bi + '.description">' + esc(book.description) + '</textarea></div>' +
    '</div>' +

    '<div class="card" style="gap:8px">' +
      '<div class="row between"><span class="label">使用範圍</span></div>' +
      '<select class="select" data-bind="worldbooks.' + bi + '.requireScript">' +
        '<option value=""' + (!book.requireScript ? ' selected' : '') + '>所有劇本</option>' +
        state.scripts.map(function (sc) {
          return '<option value="' + esc(sc.id) + '"' + (book.requireScript === sc.id ? ' selected' : '') + '>' + esc(sc.title) + '</option>';
        }).join('') +
      '</select>' +
      '<div class="wb-global-toggle-row" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
        '<div class="wb-global-toggle-text">' +
          '<div class="label" style="color:var(--text)">跨存檔固定</div>' +
          '<div class="hint">僅跟隨全域開關，略過開局適配。</div>' +
        '</div>' +
        '<button type="button" class="switch ' + (book.globalOnly ? 'on' : '') + '" data-act="wb-toggle-global-only" data-id="' + esc(book.id) + '" aria-pressed="' + (book.globalOnly ? 'true' : 'false') + '"></button>' +
      '</div>' +
      (autoCountOfBook(book)
        ? '<div class="row between" style="padding-top:6px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
            '<span class="tiny muted">本局開場判定：' + esc(autoChosenOfBook(book).join('、') || '尚未選中任何條目') + '</span>' +
            '<button class="mini-btn" data-act="wb-auto-redetect">' + icon('rotate') + '<span>重新判定</span></button>' +
          '</div>'
        : '') +
    '</div>' +
    '<div class="row between">' +
      '<div class="row" style="gap:6px"><span class="card-title">條目</span><span class="tiny muted">(' + book.entries.length + ' 則)</span></div>' +
      '<button class="btn btn-primary" data-act="entry-new">' + icon('plus') + '<span>新增條目</span></button>' +
    '</div>' +
    (book.entries.length === 0
      ? '<div class="empty">這本世界書目前沒有條目，點擊右上角「新增條目」開始建立。</div>'
      : '<div class="stack">' + book.entries.map((en) =>
          '<div class="entry-item ' + (en.enabled ? '' : 'off') + '" data-act="entry-open" data-id="' + esc(en.id) + '">' +
            '<span class="strategy-tag ' + (en.strategy === 'constant' ? 'constant' : 'keyword') + '">' + (en.strategy === 'constant' ? '常駐' : (en.strategy === 'auto' ? '開場判定' : '關鍵字')) + '</span>' +
            '<div class="entry-main">' +
              '<div class="entry-title">' + esc(en.title || '未命名條目') + '</div>' +
              '<div class="entry-desc">' + esc(en.description || en.content || '尚無說明與內容') + '</div>' +
            '</div>' +
            '<div class="row" style="gap:7px">' +
              '<button class="switch ' + (en.enabled ? 'on' : '') + '" data-act="entry-toggle" data-id="' + esc(en.id) + '"></button>' +
            '</div>' +
          '</div>'
        ).join('') + '</div>');
}

function renderEntryPage() {
  const book = currentBook();
  const entry = currentEntry();
  if (!book || !entry) { state.wbPage = 2; return renderBookPage(); }
  normalizeWorldbookEntry(entry);
  const bi = state.worldbooks.indexOf(book);
  const ei = book.entries.indexOf(entry);
  const base = 'worldbooks.' + bi + '.entries.' + ei;
  const posList = [
    { id: 'system_top', label: '系統提示詞最前面' },
    { id: 'before_char', label: '人物設定之前' },
    { id: 'after_char', label: '人物設定之後' },
    { id: 'at_depth', label: '聊天記錄裡（深度）' }
  ];

  return '<div class="page-head">' +
      backButton('返回條目列表', 'entry-back') +
      renderBookletTitle('編輯條目', 'Entry', false) +
      '<button class="btn" data-act="entry-delete" data-id="' + esc(entry.id) + '">' + icon('trash') + '<span>刪除</span></button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="row between"><span class="label">啟用此條目</span><button class="switch ' + (entry.enabled ? 'on' : '') + '" data-act="entry-toggle" data-id="' + esc(entry.id) + '"></button></div>' +
      '<div class="field"><label class="label">條目標題</label><input class="input" data-bind="' + base + '.title" value="' + esc(entry.title) + '"></div>' +
      '<div class="field"><label class="label">簡短摘要</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.description">' + esc(entry.description) + '</textarea></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="label">激活方式</div>' +
      '<div class="wb-seg">' +
        '<button class="wb-pill ' + (entry.strategy === 'constant' ? 'on' : '') + '" data-act="entry-strategy-pick" data-val="constant"><span>常駐</span></button>' +
        '<button class="wb-pill ' + (entry.strategy === 'keyword' ? 'on' : '') + '" data-act="entry-strategy-pick" data-val="keyword"><span>關鍵字</span></button>' +
        '<button class="wb-pill ' + (entry.strategy === 'auto' ? 'on' : '') + '" data-act="entry-strategy-pick" data-val="auto"><span>開場判定</span></button>' +
      '</div>' +
      '<div class="hint" style="margin-top:-2px">常駐＝每回都注入；關鍵字＝掃描到關鍵字才注入；開場判定＝開局時由 AI 依你的設定決定這一條要不要「變成常駐」。</div>' +
      (entry.strategy === 'auto'
        ? '<div class="hint" style="margin-top:8px">這一條會在開局時被判定一次：適用的話，整局都常駐注入；不適用就完全不注入（不看關鍵字）。下方關鍵字只作為 AI 判定的參考。</div>'
        : '') +
      (entry.strategy !== 'constant'
        ? '<div class="field" style="margin-top:10px"><label class="label">主要關鍵字</label><textarea class="textarea wb-auto" rows="3" data-min-height="84" data-bind="' + base + '.keys" placeholder="一行一個，或用逗號分隔，例如：怪獸家、吉他、貓">' + esc(entry.keys) + '</textarea></div>' +
          '<div class="field"><label class="label">次要過濾詞（選填，可多行）</label><textarea class="textarea wb-auto" rows="3" data-min-height="84" data-bind="' + base + '.secondaryKeys" placeholder="一行一個；必須和主要關鍵字同時出現才會觸發">' + esc(entry.secondaryKeys) + '</textarea></div>' +
          '<div class="wb-stepper-row" style="padding-top:4px">' +
            '<span class="label" style="color:var(--text)">往回看最近幾回找關鍵字</span>' +
            '<div class="wb-stepper">' +
              '<button class="wb-step-btn" data-act="entry-step" data-field="scanDepth" data-delta="-1" data-min="1" data-max="20">−</button>' +
              '<span class="wb-step-val">' + esc(entry.scanDepth) + '</span>' +
              '<button class="wb-step-btn" data-act="entry-step" data-field="scanDepth" data-delta="1" data-min="1" data-max="20">+</button>' +
            '</div>' +
          '</div>' +
          '<div class="hint" style="margin-top:-4px">支援 2 層遞迴掃描：被觸發的條目內容會再自動連鎖觸發相關細節條目。</div>'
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
              '<span class="wb-step-val">' + esc(entry.depth) + '</span>' +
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
          '<span class="wb-step-val">' + esc(entry.order) + '</span>' +
          '<button class="wb-step-btn" data-act="entry-step" data-field="order" data-delta="5" data-min="0" data-max="999">+</button>' +
        '</div>' +
      '</div>' +
      '<div class="wb-range-row" style="margin-top:10px">' +
        '<span class="label" style="color:var(--text);white-space:nowrap">觸發機率</span>' +
        '<input class="wb-range" type="range" min="0" max="100" step="5" data-wb-prob value="' + esc(entry.probability) + '">' +
        '<span class="wb-step-val" id="wb-prob-val">' + esc(entry.probability) + '%</span>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field"><label class="label">條目正文內容</label><textarea class="textarea wb-auto wb-auto-lg" rows="6" data-min-height="150" data-bind="' + base + '.content" placeholder="當此條目被觸發時，要注入給 AI 的設定內容…">' + esc(entry.content) + '</textarea></div>' +
    '</div>' +
    '<button class="btn btn-primary btn-lg" data-act="entry-done">完成並返回條目列表</button>';
}

/* ============================================================
   Slide-over Sidebar (Unified Menu + Subpages)
   ============================================================ */

function sidebarSubTitle(page) {
  if (page === 'char-detail') {
    const c = findChar(state.activeCharId);
    return c ? (c.name || '角色檔案') : '角色檔案';
  }
  if (page === 'summary-detail') {
    const b = state.storySummary && state.storySummary.batches.find((x) => x.id === state.activeBatchId);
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
 const page = state.sidebarPage || 'menu';
 const backTarget = page === 'char-detail' ? 'characters' : (page === 'summary-detail' ? 'summary' : 'menu');
 return '' +
   '<div class="drawer-head-left">' +
     (page === 'menu'
       ? '<div class="drawer-title">' + icon('menu') + '<span>本局選單</span>' + AG_LEAF_SVG + '</div>'
       : '<button class="drawer-back-btn" data-act="sidebar-page" data-page="' + backTarget + '">' + icon('arrowLeft') + '<span>返回</span></button>' +
         '<div class="drawer-title"><span>' + esc(sidebarSubTitle(page)) + '</span></div>') +
   '</div>' +
   '<div class="drawer-head-actions">' +
     '<button class="drawer-icon-btn" data-act="sidebar-settings" aria-label="前往設定中心（API・世界書）">' + icon('gear') + '</button>' +
     '<button class="drawer-icon-btn" data-act="close-sidebar" aria-label="關閉側邊欄">' + icon('close') + '</button>' +
   '</div>';
}

function renderSidebarFoot() {
  const page = state.sidebarPage || 'menu';
  const backTarget = page === 'char-detail' ? 'characters' : (page === 'summary-detail' ? 'summary' : 'menu');
  return (page === 'menu'
    ? '<button class="drawer-exit" data-act="exit-modal-open">' + icon('logOut') + '<span>退出劇本</span></button>'
    : '<button class="btn" data-act="sidebar-page" data-page="' + backTarget + '">' + icon('arrowLeft') + '<span>' + (page === 'char-detail' ? '返回檔案' : (page === 'summary-detail' ? '返回摘要' : '返回選單')) + '</span></button>' +
      '<button class="btn btn-primary grow" data-act="sidebar-done">完成並返回閱讀</button>');
}

function renderSidebar() {
  if (!state.sidebarOpen) return '';
  const page = state.sidebarPage || 'menu';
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
function renderSidebarHost() {
  const host = document.getElementById('sidebar-host');
  if (!host) return;

  if (!state.sidebarOpen) {
    const overlay = host.querySelector('.overlay');
    const drawer = host.querySelector('.drawer');
    if (!overlay && !drawer) return;
    if (overlay) overlay.classList.remove('is-open');
    if (drawer) drawer.classList.remove('is-open');
    clearTimeout(sidebarCloseTimer);
    sidebarCloseTimer = setTimeout(() => {
      if (!state.sidebarOpen) host.innerHTML = '';
    }, 280);
    return;
  }

  clearTimeout(sidebarCloseTimer);
  let drawer = host.querySelector('.drawer');
  if (!drawer) {
    host.innerHTML = renderSidebar();
    autoGrowAllTextareas(host);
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
  drawer.classList.toggle('preview-sidebar-menu', (state.sidebarPage || 'menu') === 'menu');

  const head = host.querySelector('.drawer-head');
  const body = host.querySelector('.drawer-body');
  const foot = host.querySelector('.drawer-foot');
  const scroll = body ? body.scrollTop : 0;

  if (head) head.innerHTML = renderSidebarHead();
  if (body) { body.innerHTML = renderSidebarBody(state.sidebarPage || 'menu'); autoGrowAllTextareas(body); body.scrollTop = scroll; }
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
      '<span class="stat-bar-key">' + esc(k) + '</span>' +
      '<span class="stat-pill">' + (isUnset ? '<span class="muted">待推算</span>' : '<span class="muted tiny">∞</span>' + esc(val)) + '</span>' +
    '</div>';
  }
  const start = f.startVal != null ? Number(f.startVal) : 0;
  const end = f.endVal != null ? Number(f.endVal) : 100;
  const num = isUnset ? start : Number(val);
  const span = end - start;
  const pct = isUnset ? 0 : (span > 0 ? Math.max(0, Math.min(100, ((num - start) / span) * 100)) : 100);
  return '<div class="stat-bar-item">' +
    '<div class="stat-bar-head">' +
      '<span class="stat-bar-key">' + esc(k) + '</span>' +
      '<span class="stat-bar-val">' + (isUnset ? '待推算' : esc(num) + ' / ' + esc(end)) + '</span>' +
    '</div>' +
    '<div class="stat-track"><div class="stat-fill" style="transform:scaleX(' + (pct / 100).toFixed(4) + ')"></div></div>' +
  '</div>';
}

function renderSidebarMenu() {
 const activeScript = ensureScriptSchema(getScript(state.activeScriptId));
 const activeSource = activeProfile();
 const activeSourceId = activeSource ? activeSource.id : '';
 const saveCount = (state.saves || []).filter((s) => s.scriptId === state.activeScriptId).length;
 const castHTML = state.activeProtagonistIds.map((id) => {
   const m = getMember(id);
   return m
     ? '<span class="info-cast-member"><span class="dot" style="background:' + esc(m.color) + '"></span>' + esc(m.shortName) + '</span>'
     : '';
 }).filter(Boolean).join('') || '<span class="info-cast-member muted">無特定對象</span>';

 return '' +
   '<div class="info-toggle-card preview-sidebar-session">' + SIDEBAR_SESSION_FRAME +
     '<div class="row between">' +
       '<span class="info-session-title">' + esc(activeScript ? activeScript.title : '戀愛模擬器') + '</span>' +
       '<span class="round-pill preview-session-round">' + (state.lightTheme ? '第 ' + esc(currentRound()) + ' 回' : '# 第 ' + esc(currentRound()) + ' 回') + '</span>' +
     '</div>' +
     '<div class="info-cast-row">' +
       '<div class="info-cast-list">' + castHTML + '</div>' +
       '<button class="info-reconfig-btn" data-act="init-start" data-script-id="' + esc(state.activeScriptId) + '">重新配置</button>' +
     '</div>' +
     '<div class="info-toggle-divider"></div>' +
     '<button class="info-toggle-row" data-act="pov-switch" aria-pressed="' + (state.showPov ? 'true' : 'false') + '">' +
       '<span class="info-toggle-label">顯示角色視角卡片</span>' +
       '<span class="switch ' + (state.showPov ? 'on' : '') + '" aria-hidden="true"></span>' +
     '</button>' +
   '</div>' +

   '<div class="sidebar-section">' +
     sidebarSectionHeading('狀態', 'Status') +
     '<div class="sidebar-group">' +
       '<button class="sidebar-row" data-act="now-modal-open">' +
         '<span class="sidebar-row-ic">' + icon('compass') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">此刻局勢</span></span>' +
         '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
       '</button>' +
       '<button class="sidebar-row" data-act="char-status-modal-open">' +
         '<span class="sidebar-row-ic">' + icon('eye') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">人物動態</span></span>' +
         '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
       '</button>' +
     '</div>' +
   '</div>' +

   '<div class="sidebar-section">' +
     sidebarSectionHeading('紀錄', 'Records') +
     '<div class="sidebar-group">' +
       '<button class="sidebar-row" data-act="sidebar-page" data-page="characters">' +
         '<span class="sidebar-row-ic">' + icon('users') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">人物檔案</span></span>' +
         '<span class="sidebar-row-meta">' + getScriptCharacters(activeScript, false).length + ' 位</span>' +
         '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
       '</button>' +
       '<button class="sidebar-row" data-act="sidebar-page" data-page="saves">' +
         '<span class="sidebar-row-ic">' + icon('save') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">存檔</span></span>' +
         '<span class="sidebar-row-meta">' + saveCount + ' 筆</span>' +
         '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
       '</button>' +
       '<button class="sidebar-row" data-act="sidebar-page" data-page="summary">' +
         '<span class="sidebar-row-ic">' + icon('fileText') + '</span>' +
         '<span class="sidebar-row-main"><span class="sidebar-row-title">摘要</span></span>' +
         '<span class="sidebar-row-meta">每 20 回</span>' +
         '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
       '</button>' +
     '</div>' +
   '</div>' +

   '<div class="sidebar-section">' +
     sidebarSectionHeading('連線', 'Connection') +
     '<div class="sidebar-group">' +
       '<div class="api-pick-anchor">' +
         '<button class="sidebar-row" data-act="api-pick-toggle" aria-expanded="' + (state.apiPickOpen ? 'true' : 'false') + '">' +
           '<span class="sidebar-row-ic">' + icon('plug') + '</span>' +
           '<span class="sidebar-row-main"><span class="sidebar-row-title">API 來源</span></span>' +
           '<span class="sidebar-row-meta sidebar-row-meta-api">' + esc(activeSource ? (activeSource.name || '未命名來源') : '未設定') + '</span>' +
           '<span class="sidebar-row-arrow">' + icon(state.apiPickOpen ? 'chevronDown' : 'chevronRight') + '</span>' +
         '</button>' +
         (state.apiPickOpen
           ? '<div class="api-pick-panel">' +
               (state.apiProfiles.length
                 ? state.apiProfiles.map(function (p) {
                     const isOn = p.id === activeSourceId;
                     return '<button class="api-pick-item' + (isOn ? ' on' : '') + '" data-act="api-quick-use" data-id="' + esc(p.id) + '">' +
                       '<span class="api-pick-main">' +
                         '<span class="api-pick-name-row">' +
                           '<span class="api-pick-name">' + esc(p.name || '未命名 API 來源') + '</span>' +
                           (isOn ? '<span class="mini-tag">使用中</span>' : '') +
                         '</span>' +
                         '<span class="api-pick-model">' + esc(p.model || '未填寫模型') + '</span>' +
                       '</span>' +
                       (isOn ? '<span class="api-pick-check">' + icon('check') + '</span>' : '') +
                     '</button>';
                   }).join('')
                 : '<div class="api-pick-empty">尚未設定 API 來源，請先到設定中心新增</div>') +
             '</div>'
           : '') +
       '</div>' +
     '</div>' +
   '</div>';
}

function renderStateSubpage() {
  const editing = state.editingNowState;
  const script = ensureScriptSchema(getScript(state.activeScriptId));
  const fields = getGlobalNowFields(script);
  const vals = state.nowValues || {};

  return '' +
    '<div class="row between">' +
      '<div><div class="card-title">此刻局勢</div><div class="hint">這一局目前的全域狀態：時間、地點、關鍵數值、世界動態與尚未解決的局勢。數值可由 AI 依劇情更新，也可按「編輯」手動調整。</div></div>' +
      '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="now-edit-toggle">' +
        icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
      '</button>' +
    '</div>' +

    (editing
      ? '<div class="stack">' +
          '<div class="grid2">' +
            '<div class="field"><label class="label">當前時間</label><input class="input" data-bind="meta.time" value="' + esc(state.meta.time) + '"></div>' +
            '<div class="field"><label class="label">當前地點</label><input class="input" data-bind="meta.location" value="' + esc(state.meta.location) + '"></div>' +
          '</div>' +
          fields.map((f) => {
            const k = String(f.key || '').trim();
            if (!k) return '';
            const cur = vals[k];
            const isUnset = cur === undefined || cur === null;
            if (f.type === 'number') {
              const rangeHint = f.noEnd ? '無上限' : ('上限 ' + (f.endVal != null ? f.endVal : 100));
              return '<div class="field">' +
                '<label class="label">・' + esc(k) + '（數值｜' + esc(rangeHint) + '）</label>' +
                '<input class="input mono" type="number" data-now-val="' + esc(k) + '" data-now-type="number" placeholder="留空待 AI 推算，或手動填入" value="' + (isUnset ? '' : esc(cur)) + '">' +
              '</div>';
            }
            return '<div class="field">' +
              '<label class="label">・' + esc(k) + '</label>' +
              '<textarea class="textarea" rows="2" data-now-val="' + esc(k) + '" data-now-type="text" placeholder="留空待 AI 推算，或手動填入">' + (isUnset ? '' : esc(cur)) + '</textarea>' +
            '</div>';
          }).join('') +
        '</div>'
      : '<div class="now-list">' +
          '<div class="now-row"><span class="now-key">・時間</span><span class="now-val">' + esc(state.meta.time || '（尚無紀錄）') + '</span></div>' +
          '<div class="now-row"><span class="now-key">・地點</span><span class="now-val">' + esc(state.meta.location || '（尚無紀錄）') + '</span></div>' +
          fields.map((f) => {
            const k = String(f.key || '').trim();
            if (!k) return '';
            const cur = vals[k];
            const isUnset = cur === undefined || cur === null || cur === '';
            let display = '';
            if (isUnset) {
              display = '<span class="muted">尚未設定（待 AI 依劇情推算，或點擊編輯填入）</span>';
            } else if (f.type === 'number') {
              display = '<span class="mono">' + esc(cur) + (f.noEnd ? '' : ' / ' + esc(f.endVal != null ? f.endVal : 100)) + '</span>';
            } else {
              display = esc(cur);
            }
            return '<div class="now-row">' +
              '<span class="now-key">・' + esc(k) + '</span>' +
              '<span class="now-val">' + display + '</span>' +
            '</div>';
          }).join('') +
        '</div>');
}

function charAvatarHTML(c) {
  const initial = (c.name || '?').trim().charAt(0) || '?';
  return '<div class="avatar ' + (c.isPlayer ? 'me ' : '') + '" data-initial="' + esc(initial) + '">' +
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
  return getMember(id) ? id.replace(/^char_/, '') : id;
}
function isUploadedSrc(s) { return /^(data:|https?:|blob:|file:)/i.test(String(s || '')); }
const AVATAR_SLOT_DEFS = [
  { kind: 'main', field: 'avatarMain', label: '主要', note: 'P2・角色卡' },
  { kind: 'chat', field: 'avatar', label: '聊天', note: '對話' },
  { kind: 'x', field: 'socialX', label: 'X', note: '社群' },
  { kind: 'ig', field: 'socialIG', label: 'IG', note: '社群' },
  { kind: 'threads', field: 'socialThreads', label: 'Threads', note: '社群' }
];
const AVATAR_FIELDS = AVATAR_SLOT_DEFS.map(function (s) { return s.field; }).concat(['socialAvatar']);
const AVATAR_FIELD_LABELS = { avatarMain: '主要頭像', avatar: '聊天頭像', socialX: 'X 頭像', socialIG: 'IG 頭像', socialThreads: 'Threads 頭像', socialAvatar: '社交頭像' };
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
  if (kind === 'chat') return s === ASSETS.chat + slug || s === ASSETS.chat + id;
  if (kind !== 'main') return s === ASSETS.social + slug || s === ASSETS.social + id;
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
  const mainFiles = [ASSETS.common + slug, ASSETS.common + id, ASSETS.root + slug, ASSETS.root + id];
  const tail = (mainFallback ? [mainFallback] : []).concat(mainFiles);

  let list;
  if (kind === 'main') {
    list = mainFiles.slice();
  } else if (kind === 'chat') {
    list = [ASSETS.chat + slug, ASSETS.chat + id].concat(tail);
  } else {
    const p = platformOf(kind);
    const plate = [ASSETS.social + p + '/' + slug, ASSETS.social + p + '/' + id];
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
  const secondary = AVATAR_SLOT_DEFS.filter(function (s2) { return s2.kind !== 'main'; });
  return '<div class="avatar-slots-head">' +
      '<span class="avatar-slots-title">其他場合頭像（選填）</span>' +
      '<span class="avatar-slots-hint">沒放會用上方主要頭像</span>' +
    '</div>' +
    '<div class="avatar-rows">' +
      secondary.map(function (s2) {
        const own = String(c[s2.field] || '');
        const isSet = !!own && !isAutoAvatarValue(c, s2.kind, own);
        return '<div class="avatar-row' + (isSet ? ' set' : '') + '">' +
          '<div class="avatar avatar-row-img" data-initial="' + esc(initial) + '">' +
            avatarImgFor(c, s2.kind, c.name || '', initial) +
          '</div>' +
          '<div class="avatar-row-info">' +
            '<div class="avatar-row-title">' + esc(s2.label) + '</div>' +
          '</div>' +
          '<div class="avatar-row-actions">' +
            '<label class="btn">' + icon('upload') + '<span>' + (isSet ? '更換' : '上傳') + '</span>' +
              '<input type="file" accept="image/*" data-file data-field="' + s2.field + '" data-cid="' + esc(c.id) + '" style="display:none">' +
            '</label>' +
            (isSet ? '<button class="icon-del" data-act="char-clear-avatar" data-field="' + s2.field + '" data-id="' + esc(c.id) + '" aria-label="清除自訂，改回沿用主要頭像">' + icon('close') + '</button>' : '') +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
}
function avatarImgFor(c, kind, alt, initial) {
  if (!c) return esc(initial);
  const bases = charAvatarBases(c, kind);
  return avatarImgHTML(bases[0] || '', alt, initial, '', bases.slice(1));
}

function renderCharacterSubpage() {
  const sc = getActiveScriptObj();
  if (!sc) return '<div class="empty">尚未選擇劇本</div>';
  const cast = ensureScriptCast(sc);
  const activeMayday = MAYDAY_MEMBERS.map(function (m) { return getMergedChar(sc, m.id); }).filter(function (c) { return c && c.enabled; });
  const hiddenMayday = MAYDAY_MEMBERS.map(function (m) { return getMergedChar(sc, m.id); }).filter(function (c) { return c && !c.enabled; });
  const player = getMergedChar(sc, 'char_player');
  const npcs = (cast.npcs || []).map(function (n) { return getMergedChar(sc, n.id); }).filter(Boolean);

  return '' +
    '<div class="sidebar-section">' +
      '<div class="sidebar-section-label">女主</div>' +
      '<div class="sidebar-group">' +
        '<button class="sidebar-row" data-act="char-open" data-id="char_player">' +
          charAvatarHTML(player) +
          '<span class="sidebar-row-main">' +
            '<span class="row" style="gap:6px">' +
              '<span class="sidebar-row-title">' + esc(player.name || '你') + '</span>' +
              '<span class="player-tag">本劇本女主</span>' +
            '</span>' +
            '<span class="sidebar-row-sub">' + esc((player.role && player.role !== '玩家本人') ? player.role : '每個劇本獨立名字、頭像與角色檔案') + '</span>' +
          '</span>' +
          '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
        '</button>' +
      '</div>' +
    '</div>' +

    '<div class="sidebar-section">' +
      '<div class="sidebar-section-label">五月天（本劇本登場 ' + activeMayday.length + ' / 5）</div>' +
      (activeMayday.length
        ? '<div class="sidebar-group">' +
            activeMayday.map(function (c) {
              return '<button class="sidebar-row" data-act="char-open" data-id="' + esc(c.id) + '">' +
                charAvatarHTML(c) +
                '<span class="sidebar-row-main">' +
                  '<span class="row" style="gap:6px">' +
                    '<span class="sidebar-row-title">' + esc(c.name) + '</span>' +
                    (c.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
                  '</span>' +
                  '<span class="sidebar-row-sub">' + esc(c.role || '點擊編輯單劇本設定') + '</span>' +
                '</span>' +
                '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
              '</button>';
            }).join('') +
          '</div>'
        : '<div class="empty">目前沒有登場的五月天成員</div>') +
      (hiddenMayday.length
        ? '<div class="cast-disabled-box">' +
            '<div class="tiny muted">未在本劇本登場（不進 AI prompt，設定資料仍保留）：</div>' +
            '<div class="row-wrap">' +
              hiddenMayday.map(function (c) {
                return '<button class="btn" style="padding:4px 9px;font-size:11px" data-act="cast-toggle-enabled" data-id="' + esc(c.id) + '">' +
                  icon('plus') + '<span>' + esc(getMember(c.id).shortName) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="sidebar-section">' +
      '<div class="row between">' +
        '<div class="sidebar-section-label">其他角色' + (npcs.length ? '（' + npcs.length + '）' : '') + '</div>' +
        '<button class="btn" style="padding:4px 9px;font-size:11px" data-act="cast-npc-add">' + icon('userPlus') + '<span>新增 NPC</span></button>' +
      '</div>' +
      (npcs.length
        ? '<div class="sidebar-group">' +
            npcs.map(function (c) {
              return '<button class="sidebar-row" data-act="char-open" data-id="' + esc(c.id) + '">' +
                charAvatarHTML(c) +
                '<span class="sidebar-row-main">' +
                  '<span class="row" style="gap:6px">' +
                    '<span class="sidebar-row-title">' + esc(c.name || '未命名 NPC') + '</span>' +
                    (c.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
                  '</span>' +
                  (c.role ? '<span class="sidebar-row-sub">' + esc(c.role) + '</span>' : '') +
                '</span>' +
                '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
              '</button>';
            }).join('') +
          '</div>'
        : '<div class="empty">目前沒有其他角色</div>') +
    '</div>';
}

function renderCharacterDetailSubpage() {
  const sc = getActiveScriptObj();
  // 刻意保留（稽核 MIX-08）：資料異常時直接把側邊欄切回角色列表，避免卡在空白頁。
  if (!sc) { state.sidebarPage = 'characters'; return renderCharacterSubpage(); }
  const cast = ensureScriptCast(sc);
  const id = state.activeCharId;

  /* 1. 五月天成員（單劇本設定） */
  if (getMember(id)) {
    const base = getBaseChar(id);
    const sub = cast.members[id];
    const merged = getMergedChar(sc, id);
    if (!sub || !merged) { state.sidebarPage = 'characters'; return renderCharacterSubpage(); }
    const hasOverride = !!sub.avatarOverride;

    return '' +
      '<div class="char-card">' +
        '<div class="char-top">' +
          '<div class="char-avatar-col">' +
            '<label class="char-avatar" aria-label="上傳本劇本專屬主要頭像（覆寫本體；其餘場合沿用本體）">' +
              charAvatarHTML(merged) +
              '<span class="char-avatar-badge">' + icon('camera') + '</span>' +
              '<input type="file" accept="image/*" data-cast-file data-cid="' + esc(id) + '" style="display:none">' +
            '</label>' +
            (hasOverride
              ? '<button class="char-avatar-clear" data-act="cast-clear-override" data-id="' + esc(id) + '">還原本體圖</button>'
              : '<span class="char-avatar-sub">覆寫主圖</span>') +
          '</div>' +
          '<div class="char-fields">' +
            '<div class="char-name-row">' +
              '<span class="card-title" style="font-size:14.5px">' + esc(merged.name) + '</span>' +
              (sub.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
            '</div>' +
            '<div class="tiny muted">本體設定請回主頁「角色」修改；此頁只影響本劇本。</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="gap:10px">' +
        '<div class="row between">' +
          '<span class="info-toggle-label">本劇本登場</span>' +
          '<button class="switch ' + (sub.enabled ? 'on' : '') + '" data-act="cast-toggle-enabled" data-id="' + esc(id) + '"></button>' +
        '</div>' +
        '<div class="info-toggle-divider"></div>' +
        '<div class="row between">' +
          '<span class="info-toggle-label">可攻略（僅本劇本）</span>' +
          '<button class="switch ' + (sub.romanceable ? 'on' : '') + '" data-act="cast-toggle-romance" data-id="' + esc(id) + '"></button>' +
        '</div>' +
        '<div class="info-toggle-divider"></div>' +
        '<div class="row between">' +
          '<span class="info-toggle-label">角色層級（僅本劇本）</span>' +
          '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr;padding:2px;width:152px;flex:0 0 auto">' +
            '<button class="seg-btn ' + (sub.tier === 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px" data-act="cast-toggle-tier" data-id="' + esc(id) + '" data-tier="important">重要 NPC</button>' +
            '<button class="seg-btn ' + (sub.tier !== 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px;' + (sub.romanceable ? 'opacity:.35;cursor:not-allowed;' : '') + '" data-act="cast-toggle-tier" data-id="' + esc(id) + '" data-tier="other">其他 NPC</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<span class="card-title">單劇本設定</span>' +
        '<div class="field"><label class="label">身分／職業／稱號</label>' +
          '<input class="input" data-cast-bind="members.' + esc(id) + '.role" placeholder="例：身分或職業，如醫師、學生、攝影師" value="' + esc(sub.role || '') + '"></div>' +
        '<div class="field"><label class="label">與你的關係</label>' +
          '<input class="input" data-cast-bind="members.' + esc(id) + '.relation" placeholder="例：同事、大學同學、鄰居" value="' + esc(sub.relation || '') + '"></div>' +
        '<div class="field"><label class="label">外貌補充（追加在本體外貌後，不覆蓋本體）</label>' +
          '<div class="base-readonly-box">【本體外貌（唯讀）】' + esc(((base && base.profile && base.profile.appearance) || '').slice(0, 120)) + (base && base.profile && base.profile.appearance && base.profile.appearance.length > 120 ? '…' : '') + '</div>' +
          '<textarea class="textarea" rows="2" data-cast-bind="members.' + esc(id) + '.appearance_add" placeholder="例：本劇本中的穿著或外貌特徵，如白袍、短髮…">' + esc(sub.appearance_add || '') + '</textarea></div>' +
        '<div class="field"><label class="label">本劇本背景與所屬</label>' +
          '<textarea class="textarea" rows="4" data-cast-bind="members.' + esc(id) + '.background" placeholder="此劇本世界觀下的經歷與現況…">' + esc(sub.background || '') + '</textarea></div>' +
      '</div>';
  }

  /* 2. 本劇本女主 */
  if (id === 'char_player') {
    const p = cast.player;
    const mergedP = getMergedChar(sc, 'char_player');
    const roleVal = p.role === '玩家本人' ? '' : (p.role || '');
    return '' +
      '<div class="char-card me">' +
        '<div class="char-top">' +
          '<div class="char-avatar-col">' +
            '<label class="char-avatar" aria-label="上傳本劇本女主頭像">' +
              charAvatarHTML(mergedP) +
              '<span class="char-avatar-badge">' + icon('camera') + '</span>' +
              '<input type="file" accept="image/*" data-cast-file data-cid="char_player" style="display:none">' +
            '</label>' +
            (p.avatarMain ? '<button class="char-avatar-clear" data-act="cast-clear-override" data-id="char_player">清除頭像</button>' : '<span class="char-avatar-sub">女主頭像</span>') +
          '</div>' +
          '<div class="char-fields">' +
            '<div class="char-name-row">' +
              '<input class="input grow" data-cast-bind="player.name" placeholder="本劇本女主名字" value="' + esc(p.name || '你') + '">' +
              '<span class="player-tag">本劇本女主</span>' +
            '</div>' +
            '<input class="input" style="font-size:11px" data-cast-bind="player.role" placeholder="身分／職業（選填）" value="' + esc(roleVal) + '">' +
            '<div class="tiny muted">此名字、頭像與檔案只屬於目前劇本。</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<span class="card-title">女主檔案</span>' +
        '<div class="field"><label class="label">年齡</label><input class="input" data-cast-bind="player.age" placeholder="例：25歲" value="' + esc(p.age || '') + '"></div>' +
        CHAR_PROFILE_FIELDS.map(function (f) {
          return '<div class="field"><label class="label">' + esc(f.label) + '</label>' +
            '<textarea class="textarea" rows="3" data-cast-bind="player.profile.' + f.key + '" placeholder="' + esc(f.placeholder) + '">' + esc((p.profile && p.profile[f.key]) || '') + '</textarea></div>';
        }).join('') +
      '</div>';
  }

  /* 3. 本劇本自訂 NPC */
  const ni = (cast.npcs || []).findIndex(function (x) { return x && x.id === id; });
  if (ni < 0) { state.sidebarPage = 'characters'; return renderCharacterSubpage(); }
  const npc = cast.npcs[ni];
  const mergedNpc = getMergedChar(sc, id);

  return '' +
    '<div class="char-card">' +
      '<div class="char-top">' +
        '<div class="char-avatar-col">' +
          '<label class="char-avatar" aria-label="上傳 NPC 頭像">' +
            charAvatarHTML(mergedNpc) +
            '<span class="char-avatar-badge">' + icon('camera') + '</span>' +
            '<input type="file" accept="image/*" data-cast-file data-cid="' + esc(id) + '" style="display:none">' +
          '</label>' +
          (npc.avatarMain ? '<button class="char-avatar-clear" data-act="cast-clear-override" data-id="' + esc(id) + '">清除頭像</button>' : '<span class="char-avatar-sub">頭像</span>') +
        '</div>' +
        '<div class="char-fields">' +
          '<input class="input" data-cast-bind="npcs.' + ni + '.name" placeholder="NPC 名字" value="' + esc(npc.name || '') + '">' +
          '<input class="input" style="font-size:11px" data-cast-bind="npcs.' + ni + '.role" placeholder="身分／職業" value="' + esc(npc.role || '') + '">' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="card" style="gap:10px">' +
      '<div class="row between"><span class="info-toggle-label">可攻略</span><button class="switch ' + (npc.romanceable ? 'on' : '') + '" data-act="cast-toggle-romance" data-id="' + esc(id) + '"></button></div>' +
      '<div class="info-toggle-divider"></div>' +
      '<div class="row between">' +
        '<span class="info-toggle-label">角色層級</span>' +
        '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr;padding:2px;width:152px;flex:0 0 auto">' +
          '<button class="seg-btn ' + (npc.tier === 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px" data-act="cast-toggle-tier" data-id="' + esc(id) + '" data-tier="important">重要 NPC</button>' +
          '<button class="seg-btn ' + (npc.tier !== 'important' ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px;' + (npc.romanceable ? 'opacity:.35;cursor:not-allowed;' : '') + '" data-act="cast-toggle-tier" data-id="' + esc(id) + '" data-tier="other">其他 NPC</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<span class="card-title">NPC 檔案</span>' +
      '<div class="field"><label class="label">年齡</label><input class="input" data-cast-bind="npcs.' + ni + '.age" value="' + esc(npc.age || '') + '"></div>' +
      '<div class="field"><label class="label">與你的關係</label><input class="input" data-cast-bind="npcs.' + ni + '.relation" value="' + esc(npc.relation || '') + '"></div>' +
      CHAR_PROFILE_FIELDS.map(function (f) {
        return '<div class="field"><label class="label">' + esc(f.label) + '</label>' +
          '<textarea class="textarea" rows="3" data-cast-bind="npcs.' + ni + '.profile.' + f.key + '" placeholder="' + esc(f.placeholder) + '">' + esc((npc.profile && npc.profile[f.key]) || '') + '</textarea></div>';
      }).join('') +
    '</div>' +
    '<button class="btn btn-danger btn-lg" data-act="cast-npc-del" data-id="' + esc(id) + '">' + icon('trash') + '<span>刪除此 NPC</span></button>';
}

/* 進存檔頁時才確保「自動存檔」存在；畫面本身只讀不寫（稽核 MIX-01） */
function ensureAutoSaveExists() {
  if (!state.activeScriptId || !(state.turns || []).length) return;
  if ((state.saves || []).some((s) => s.scriptId === state.activeScriptId && s.isAuto)) return;
  upsertAutoSave();
  saveSoon();
}

function renderSavesSubpage() {
  const script = getScript(state.activeScriptId);
  const filter = state.saveFilter || 'all';
  const allForScript = (state.saves || []).filter((s) => s.scriptId === state.activeScriptId);
  const autoRec = allForScript.find((s) => s.isAuto);
  const allManual = allForScript
    .filter((s) => !s.isAuto)
    .sort((a, b) => saveSlotOrder(a) - saveSlotOrder(b));
  const manualWithNum = allManual
    .map((rec, idx) => ({ rec: rec, num: idx + 1 }))
    .filter((item) => matchesSaveFilter(item.rec, filter));
  const visibleCount = (autoRec ? 1 : 0) + manualWithNum.length;
  const nextSlotNum = allManual.length + 1;

  const filterOptions = [
    // 「全部／其他」兩個圓點用固定中性色，不跟角色主題走（2026-12-02 決定保留）。
    { v: 'all', label: '全部', dot: '#00bcf1', glow: 'rgba(0, 188, 241, .8)' }
  ].concat(
    MAYDAY_MEMBERS.map((m) => ({ v: m.id, label: m.shortName, dot: m.color, glow: m.color + 'cc' })),
    [{ v: 'other', label: '其他（無男主／多個）', dot: '#8a93a3', glow: 'rgba(138, 147, 163, .65)' }]
  );
  const currentFilter = filterOptions.find((o) => o.v === filter) || filterOptions[0];

  const newSlotCard =
    '<div class="save-slot-card">' +
      '<div class="save-slot-head"><span class="save-slot-num">存檔位 ' + nextSlotNum + '</span></div>' +
      '<div class="save-slot-empty">空存檔位</div>' +
      '<div class="save-slot-row2">' +
        '<button class="btn" data-act="save-create">' + icon('save') + '<span>保存到這裡</span></button>' +
        '<label class="btn">' + icon('upload') + '<span>匯入</span>' +
          '<input type="file" accept=".json,application/json" data-run-import="" style="display:none">' +
        '</label>' +
      '</div>' +
    '</div>';

  const autoCard = autoRec ? saveSlotCard(autoRec, { variant: 'sidebar', slotLabel: '自動存檔' }) : '';

  const manualCards = manualWithNum.map((item) => saveSlotCard(item.rec, { variant: 'sidebar', slotLabel: '存檔位 ' + item.num })).join('');

  return '<div class="save-top-bar">' +
      '<div class="hint grow">' + esc(script ? script.title : '本劇本') + ' · 共 ' + visibleCount + ' 筆</div>' +
      '<details class="save-filter-wrap">' +
        '<summary class="save-filter-btn" aria-label="依男主篩選存檔">' +
          '<span class="save-filter-dot" style="background:' + esc(currentFilter.dot) + ';color:' + esc(currentFilter.glow) + '"></span>' +
          '<span class="save-filter-label">' + esc(currentFilter.label) + '</span>' +
          '<span class="save-filter-chevron">' + icon('chevronDown') + '</span>' +
        '</summary>' +
        '<div class="save-filter-menu" role="listbox" aria-label="依男主篩選存檔">' +
          filterOptions.map((o) =>
            '<button class="save-filter-option' + (filter === o.v ? ' on' : '') + '" data-act="save-filter-pick" data-value="' + esc(o.v) + '" role="option" aria-selected="' + (filter === o.v ? 'true' : 'false') + '">' +
              '<span class="save-filter-option-main"><span class="save-filter-dot" style="background:' + esc(o.dot) + ';color:' + esc(o.glow) + '"></span><span>' + esc(o.label) + '</span></span>' +
              '<span class="save-filter-check">' + (filter === o.v ? icon('check') : '') + '</span>' +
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
  const c = state.saveImportConflict;
  if (!c) return '';
  return '<div class="modal-backdrop center" data-act="save-conflict-close">' +
    '<div class="modal-box compact" role="dialog" aria-label="劇本設定差異確認">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + icon('alertTriangle') + '<span>劇本設定有差異</span></div>' +
        '<button class="icon-btn" data-act="save-conflict-close">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="hint">這台裝置已經有「<strong>' + esc(c.existingTitle) + '</strong>」，但匯入存檔裡的規則或數值欄位略有不同。請問要怎麼處理？</div>' +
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
  const sum = state.storySummary;
  if (!sum) return;
  if (!Array.isArray(sum.batches)) sum.batches = [];


  // 舊版：若 storySummary.sections 已有內容，也接成第一個區間
  if (!sum.batches.length && Array.isArray(sum.sections) && sum.sections.some(function (s) { return s && String(s.content || '').trim(); })) {
    const secs = {};
    sum.sections.forEach(function (sec) { if (sec && sec.id) secs[sec.id] = String(sec.content || ''); });
    sum.batches.push({ id: 'batch_1_20', from: 1, to: 20, label: '第 1–20 回', compressed: false, sections: secs });
  }

  // 讓目前所在的 20 回區間先有一個可點入的區間入口
  const current = Math.max(1, currentRound());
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
 const sum = state.storySummary;
 const batches = Array.isArray(sum.batches) ? sum.batches : [];
 const curRound = currentRound();
 const pending = Math.max(0, curRound - (sum.lastUpdatedRound || 0));
 const busy = !!state.isSummarizing;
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
       '<span class="card-title">' + esc(updatedText) + '</span>' +
       (pending > 0 ? '<span class="mini-tag subtle">尚有 ' + pending + ' 回待整理</span>' : '<span class="mini-tag">已同步</span>') +
     '</div>' +
     '<div class="tiny muted" style="line-height:1.5">' +
       '下次自動總結：第 ' + esc(nextAuto) + ' 回（整理至第 ' + esc(nextAuto - 1) + ' 回）' + esc(compressNote) +
     '</div>' +
     '<button class="btn btn-primary btn-lg" data-act="summary-generate"' + (busy ? ' disabled' : '') + '>' +
       icon('rotate') + '<span>' + (busy ? '背景整理中…' : '立即更新摘要') + '</span>' +
     '</button>' +
   '</div>' +

   '<div class="sidebar-group">' +
     batches.map(function (b) {
       const secs = b.sections || {};
       const hasContent = Object.keys(secs).some(function (k) { return String(secs[k] || '').trim(); });
       const status = b.compressed ? '已精簡' : (hasContent ? '詳細' : '待整理');
       const summaryLine = secs.engine ? String(secs.engine).split('\n')[0] : '';
       return '<button class="sidebar-row" data-act="summary-batch-open" data-id="' + esc(b.id) + '">' +
         '<span class="sidebar-row-ic">' + icon('fileText') + '</span>' +
         '<span class="sidebar-row-main">' +
           '<span class="sidebar-row-title">' + esc(b.label) + '</span>' +
           (summaryLine ? '<span class="sidebar-row-sub">' + esc(summaryLine) + '</span>' : '') +
         '</span>' +
         '<span class="mini-tag ' + (b.compressed || !hasContent ? 'subtle' : '') + '">' + status + '</span>' +
         '<span class="sidebar-row-arrow">' + icon('chevronRight') + '</span>' +
       '</button>';
     }).join('') +
   '</div>';
}

// 刻意保留（稽核 MIX-03）：同上，幂等補齊。
function renderSummaryDetailSubpage() {
  ensureSummaryBatches();
  const batches = (state.storySummary && state.storySummary.batches) || [];
  const bi = batches.findIndex((x) => x.id === state.activeBatchId);
  if (bi < 0) { state.sidebarPage = 'summary'; return renderSummarySubpage(); }

  const batch = batches[bi];
  const editing = state.editingSummary;
  const defs = DEFAULTS.storySummary.sections;

  return '' +
    '<div class="row between" style="align-items:flex-start">' +
      '<div class="row-wrap" style="gap:6px">' +
        '<span class="card-title">' + esc(batch.label) + '</span>' +
        (batch.compressed ? '<span class="mini-tag subtle">時間線已精簡</span>' : '') +
      '</div>' +
      '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="summary-edit-toggle">' +
        icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
      '</button>' +
    '</div>' +

    '<div class="stack">' +
      defs.map(function (def) {
        const val = (batch.sections && batch.sections[def.id]) || '';
        const hasVal = !!String(val).trim();
        return '<div class="summary-card ' + (editing ? 'editing' : '') + '">' +
          '<div class="summary-head" style="cursor:default">' +
            '<span>' + esc(def.title) + '</span>' +
            '<span class="mini-tag ' + (hasVal ? '' : 'subtle') + '">' + (hasVal ? '已記錄' : '待補') + '</span>' +
          '</div>' +
          '<div class="summary-body">' +
            '<div class="tiny muted" style="margin-bottom:2px">' + esc(def.hint) + '</div>' +
            (editing
              ? '<textarea class="textarea mono" rows="5" data-bind="storySummary.batches.' + bi + '.sections.' + def.id + '" placeholder="尚未紀錄...">' + esc(val) + '</textarea>'
              : '<div class="summary-text">' + (hasVal ? esc(val) : '<span class="muted">（本區間無紀錄）</span>') + '</div>') +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
}

/* ============================================================
   Popups: Search Modal & Exit Save Reminder Modal
   ============================================================ */

function renderSearchResultsMarkup() {
  const q = String(state.searchQuery || '').trim();
  const qLower = q.toLowerCase();
  const searchBothForms = /\p{Script=Han}/u.test(q) && displayLanguage?.available;
  const qSimple = searchBothForms ? displayLanguage.simplify(qLower) : qLower;
  const scope = state.searchScope || 'all';
  const results = [];
  const LIMIT = 200;

  function highlight(raw) {
    const s = displayLanguage?.isSimplified() ? displayLanguage.simplify(raw) : raw;
    if (!q) return esc(s);
    let out = '';
    let from = 0;
    const originalLower = s.toLowerCase();
    const simpleLower = searchBothForms ? displayLanguage.simplify(originalLower) : originalLower;
    // 比對用的文字若改變了長度，就用原字位置畫底色。
    const useSimple = simpleLower.length === s.length && simpleLower.includes(qSimple);
    const lower = useSimple ? simpleLower : originalLower;
    const needle = useSimple ? qSimple : qLower;
    let at = lower.indexOf(needle);
    while (at >= 0 && out.length < 4000) {
      out += esc(s.slice(from, at)) + '<span class="search-hl">' + esc(s.slice(at, at + needle.length)) + '</span>';
      from = at + needle.length;
      at = lower.indexOf(needle, from);
    }
    out += esc(s.slice(from));
    return out;
  }

  function pushIfMatch(ti, type, place, raw, round) {
    if (!raw || results.length >= LIMIT) return;
    const original = String(raw);
    const roundHit = q && String(round) === q;
    if (!roundHit) {
      const lower = original.toLowerCase();
      if (!lower.includes(qLower) && !(searchBothForms && displayLanguage.simplify(lower).includes(qSimple))) return;
    }
    results.push({ turnIdx: ti, round: round, type: type, place: place, snippet: highlight(original.slice(0, 160)) });
  }

  (state.turns || []).forEach((t, ti) => {
    if (scope === 'all' || scope === 'narrative') {
      (t.blocks || []).filter((b) => b && b.type === 'text').forEach((b) => {
        pushIfMatch(ti, '正文敘事', t.location || '', b.content, t.round);
      });
    }
    if (scope === 'all' || scope === 'social') {
      (t.blocks || []).filter((b) => b && b.type === 'post').forEach((b) => {
        const joined = [b.author, b.text, b.media]
          .concat((b.comments || []).map((c) => (c.user || '') + '：' + (c.text || '')))
          .filter(Boolean).join(' ');
        pushIfMatch(ti, '社交媒體', b.app || '社交媒體', joined, t.round);
      });
    }
    if (scope === 'all' || scope === 'chat') {
      (t.blocks || []).filter((b) => b && b.type === 'chat').forEach((b) => {
        const joined = (b.messages || []).map((m) => msgName(m) + '：' + (m.text || '')).join(' / ');
        pushIfMatch(ti, '聊天室', b.channel || '訊息紀錄', joined, t.round);
      });
    }
    if (scope === 'all' || scope === 'pov') {
      getTurnPovs(t).forEach(function (p) {
        const m = getMember(p.charId);
        const label = p.title || (m ? '【' + m.shortName + '視角】' : '角色視角');
        pushIfMatch(ti, '角色視角', label, (p.paragraphs || []).join(' '), t.round);
      });
    }
  });

  return '<div class="row between tiny muted" style="padding-top:2px">' +
      '<span>' + (q ? '搜尋結果' : '本局紀錄') + '</span>' +
      '<span>共 ' + results.length + ' 筆' + (results.length >= LIMIT ? '（僅顯示前 ' + LIMIT + ' 筆）' : '') + '</span>' +
    '</div>' +
    '<div class="stack">' +
      (results.length === 0
        ? '<div class="empty">' + (q ? '找不到符合「' + esc(q) + '」的紀錄' : '本局尚無可搜尋的紀錄') + '</div>'
        : results.map((r) =>
            '<button class="search-result-item" data-act="search-result-click" data-t="' + r.turnIdx + '">' +
              '<div class="row between">' +
                '<span class="row-wrap"><span class="round-pill">第 ' + r.round + ' 回</span><span class="mini-tag subtle">' + esc(r.type) + '</span></span>' +
                '<span class="tiny muted">' + esc(r.place) + '</span>' +
              '</div>' +
              '<div class="search-snippet">' + r.snippet + '</div>' +
            '</button>'
          ).join('')) +
    '</div>';
}

function updateSearchResultsLive() {
  const host = document.getElementById('search-results-host');
  if (host) host.innerHTML = renderSearchResultsMarkup();
  const clearBtn = document.getElementById('search-clear-btn');
  if (clearBtn) clearBtn.style.display = state.searchQuery ? '' : 'none';
}

function renderSearchModal() {
  if (!state.searchOpen) return '';
  const scopes = [
    { id: 'all', label: '全部' },
    { id: 'narrative', label: '正文敘事' },
    { id: 'chat', label: '聊天室' },
    { id: 'social', label: '社交媒體' },
    { id: 'pov', label: '角色視角' }
  ];
  const scope = state.searchScope || 'all';

  return '<div class="modal-backdrop" data-act="search-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="搜尋劇情紀錄">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + icon('search') + '<span>搜尋本局紀錄</span></div>' +
        '<button class="icon-btn" data-act="search-close" aria-label="關閉搜尋">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="search-input-wrap">' +
          icon('search') +
          '<input id="search-input" class="search-input" data-bind="searchQuery" placeholder="輸入關鍵字、角色名或回合數..." value="' + esc(state.searchQuery) + '">' +
          '<button id="search-clear-btn" class="mini-btn" data-act="search-clear" style="' + (state.searchQuery ? '' : 'display:none') + '">清除</button>' +
        '</div>' +
        '<div class="opt-grid">' +
          scopes.map((sc) =>
            '<button class="opt-pill ' + (scope === sc.id ? 'on' : '') + '" data-act="search-scope" data-scope="' + sc.id + '">' + esc(sc.label) + '</button>'
          ).join('') +
        '</div>' +
        '<div id="search-results-host" class="stack">' + renderSearchResultsMarkup() + '</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderExitModal() {
  if (!state.exitModalOpen) return '';
  return '<div class="modal-backdrop center" data-act="exit-modal-close-backdrop">' +
    '<div class="modal-box compact" role="dialog" aria-label="退出劇本提醒">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + icon('logOut') + '<span>退出劇本</span></div>' +
        '<button class="icon-btn" data-act="exit-modal-close" aria-label="取消">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="warn-banner">' +
          icon('alertTriangle') +
          '<div><strong>離開前記得存檔！</strong><br>即將離開目前主線並返回「劇本列表」。建議先儲存本局進度（第 ' + esc(currentRound()) + ' 回・' + esc(state.meta.location) + '），以免遺失未保存的內容。</div>' +
        '</div>' +
      '</div>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-primary btn-lg" data-act="exit-save-and-leave">' + icon('save') + '<span>儲存並退出至劇本列表</span></button>' +
        '<button class="btn btn-danger btn-lg" data-act="exit-leave-directly">' + icon('logOut') + '<span>不儲存，直接退出</span></button>' +
        '<button class="btn btn-lg" data-act="exit-modal-close">取消</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

/* 開局問答「重新開始」：清掉草稿與所有中途資料，回到第一頁 */
function restartInitFlow() {
  const ini = state.init || {};
  const sid = ini.scriptId || state.activeScriptId || DEFAULTS.activeScriptId;
  initDraftSuppressed = true;
  clearInitDraft();
  state.init = defaultInitDraft(sid, state.activeProtagonistIds);
  state.view = 'init';
  render(true);
  initDraftSuppressed = false;
  showToast('已清除開局進度，重新開始');
}

/* ---------- 站內確認彈窗：不用瀏覽器原生 confirm ---------- */
function openConfirmModal(kind) {
  state.confirmKind = kind;
  renderModalHost();
}

function openAppConfirm(opts) {
  state.confirmPayload = opts || null;
  openConfirmModal('custom');
}

function renderConfirmModal() {
  const kind = state.confirmKind;
  if (!kind) return '';

  // 通用站內確認彈窗（取代所有瀏覽器原生 confirm）
  if (kind === 'custom') {
    const p = state.confirmPayload;
    if (!p) return '';
    const title = p.title || '確認操作';
    const iconName = p.iconName || 'alertTriangle';
    const confirmLabel = p.confirmLabel || '確定';
    const btnClass = p.danger === false ? 'btn btn-primary btn-lg' : 'btn btn-danger btn-lg';
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="' + esc(title) + '">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon(iconName) + '<span>' + esc(title) + '</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div><strong>' + esc(p.lead || '') + '</strong>' +
              (p.detail ? '<br>' + esc(p.detail) : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="' + btnClass + '" data-act="confirm-modal-yes">' + icon(iconName) + '<span>' + esc(confirmLabel) + '</span></button>' +
          '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // App 內建瀏覽器開啟提醒（建議改用系統瀏覽器，避免生成中斷與存檔遺失）
  if (kind === 'inAppBrowser') {
    const appName = (state.confirmPayload && state.confirmPayload.appName) || 'App 內建瀏覽器';
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="建議改用瀏覽器開啟">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('smartphone') + '<span>建議改用瀏覽器開啟</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="關閉">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div><strong>偵測到你正在用 ' + esc(appName) + ' 開啟本頁。</strong><br>App 內建瀏覽器比較容易生成中斷，而且存檔不會和系統瀏覽器共用，關閉後進度也較容易遺失。</div>' +
          '</div>' +
          '<div class="install-card">' +
            '<div class="install-card-title">' + icon('info') + '<span>建議切換方式</span></div>' +
            '<ol class="install-steps">' +
              '<li>點畫面右上角或右下角的 <strong>「⋯」或「分享」</strong> 圖示，選擇 <strong>「在瀏覽器中開啟」</strong>。</li>' +
              '<li>或點下方 <strong>「複製網址」</strong>，再貼到手機的瀏覽器開啟。</li>' +
            '</ol>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn btn-primary btn-lg" style="width:100%" data-act="inapp-copy-url">' + icon('copy') + '<span>複製網址</span></button>' +
          '<button class="btn btn-lg" style="width:100%" data-act="confirm-modal-close">我知道了，先繼續</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // 加入主螢幕：簡單說明為什麼建議加到主螢幕，並依裝置顯示一鍵按鈕或操作步驟
  if (kind === 'installApp') {
    const installed = isStandaloneApp();
    const isFile = location.protocol === 'file:';
    const ios = isIOSDevice();
    let guideHtml = '';
    if (installed) {
      guideHtml = '<div class="install-card">' +
        '<div class="install-card-title">' + icon('check') + '<span>目前已經是從主螢幕開啟了</span></div>' +
        '<div class="install-card-desc">你的存檔現在保存在獨立空間裡，不會因為一陣子沒開而被手機自動清除。重要進度仍建議偶爾按「匯出全部資料」留一份備份。</div>' +
      '</div>';
    } else if (isFile) {
      guideHtml = '<div class="install-card">' +
        '<div class="install-card-title">' + icon('info') + '<span>目前是開啟本機檔案</span></div>' +
        '<div class="install-card-desc">「加入主螢幕」需要用網址開啟（例如 GitHub Pages）才能使用。請用手機瀏覽器打開你的網址後，再回來點這裡。</div>' +
      '</div>';
    } else if (deferredInstallPrompt) {
      guideHtml = '<div class="install-card">' +
        '<div class="install-card-title">' + icon('smartphone') + '<span>目前瀏覽器支援一鍵加入</span></div>' +
        '<div class="install-card-desc">點下方「立即加入主螢幕」按鈕，系統就會跳出安裝視窗，確認後桌面就會出現五月天模擬器圖示。</div>' +
      '</div>';
    } else if (ios) {
      guideHtml = '<div class="install-card">' +
        '<div class="install-card-title">' + icon('smartphone') + '<span>iPhone / iPad 操作步驟</span></div>' +
        '<ol class="install-steps">' +
          '<li>請使用 <strong>Safari</strong> 開啟本頁（若目前在 LINE／IG 內建瀏覽器，請先選「以 Safari 開啟」）。</li>' +
          '<li>點畫面底部的 <strong>「分享」</strong> 圖示（方框加上箭頭）。</li>' +
          '<li>往下滑選 <strong>「加入主畫面」</strong>，再點右上角「新增」即可。</li>' +
        '</ol>' +
      '</div>';
    } else {
      guideHtml = '<div class="install-card">' +
        '<div class="install-card-title">' + icon('smartphone') + '<span>手動加入步驟</span></div>' +
        '<ol class="install-steps">' +
          '<li>點瀏覽器右上角的 <strong>選單（⋮ 或 ⋯）</strong>。</li>' +
          '<li>選擇 <strong>「加到主畫面」</strong> 或 <strong>「安裝應用程式」</strong> 即可。</li>' +
        '</ol>' +
      '</div>';
    }

    const migrateNote = installed ? '' :
      '<div class="warn-banner">' + icon('alertTriangle') +
        '<div><strong>舊存檔不會自動跟著過去：</strong>原本瀏覽器和主螢幕 App 的存檔是分開的。加入主螢幕後，請先在原本瀏覽器按「匯出全部資料」，再到主螢幕打開後「匯入」。</div>' +
      '</div>';

    const footHtml = (!installed && deferredInstallPrompt)
      ? '<button class="btn btn-primary btn-lg" style="width:100%" data-act="install-app-prompt">' + icon('smartphone') + '<span>立即加入主螢幕</span></button>' +
        '<button class="btn btn-lg" style="width:100%" data-act="confirm-modal-close">稍後再說</button>'
      : '<button class="btn btn-primary btn-lg" style="width:100%" data-act="confirm-modal-close">知道了</button>';

    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="加入主螢幕">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('smartphone') + '<span>加入主螢幕</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="關閉">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body" style="gap:10px">' +
          '<div class="install-lead">手機瀏覽器（特別是 iPhone）若超過一週沒打開網頁，可能會自動清掉存檔。加到主螢幕後，手機會把它當成獨立 App，存檔比較不會不見，也能全螢幕遊玩。</div>' +
          guideHtml +
          migrateNote +
        '</div>' +
        '<div class="modal-foot" style="flex-direction:column;gap:8px">' + footHtml + '</div>' +
      '</div>' +
    '</div>';
  }

  // 匯出全部資料：讓玩家決定是否一併匯出 API 連線設定與金鑰
  if (kind === 'exportData') {
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="匯出全部資料">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('download') + '<span>匯出全部資料</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body" style="gap:10px">' +
          '<div style="font-size:13px;line-height:1.6;color:var(--text)">是否一併匯出 API 連線設定與金鑰？</div>' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div>含金鑰的檔案請妥善保管，切勿分享或公開上傳。</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot" style="flex-direction:column;gap:8px">' +
          '<button class="btn btn-primary btn-lg" style="width:100%" data-act="data-export-no-api">' + icon('download') + '<span>不含 API 設定</span></button>' +
          '<button class="btn btn-lg" style="width:100%" data-act="data-export-with-api">' + icon('download') + '<span>包含 API 連線設定與金鑰</span></button>' +
          '<button class="btn btn-lg" style="width:100%" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // 刪除劇本：先講清楚「存檔會一起消失」，按確定才真的刪
  if (kind === 'deleteScript') {
    const target = state.scripts.find(function (s) { return s && s.id === state.confirmScriptId; });
    const saveCount = (state.saves || []).filter(function (s) { return s && s.scriptId === state.confirmScriptId; }).length;
    const isActive = state.activeScriptId === state.confirmScriptId;
    const body = '<div class="warn-banner">' + icon('alertTriangle') +
        '<div><strong>劇本和它的存檔會一起刪掉，刪掉之後救不回來。</strong><br>' +
          '「' + esc(target ? target.title : '') + '」' +
          (saveCount ? '目前有 ' + saveCount + ' 個存檔（含自動存檔），會一起消失。' : '目前沒有存檔。') +
          (isActive ? '<br>這也是你正在遊玩的劇本，目前這局的進度會被清空。' : '') +
        '</div>' +
      '</div>';
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="刪除劇本">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('trash') + '<span>刪除劇本</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' + body + '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn btn-danger btn-lg" data-act="confirm-modal-yes">' + icon('trash') + '<span>刪除劇本與存檔</span></button>' +
          '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // 重新生成／修改較早回合：會清除後續回合與摘要，改用站內彈窗確認
  if (kind === 'rerollTurn') {
    const info = state.confirmReroll || {};
    const roundNum = info.round || '';
    const dropAfter = info.dropAfter || 0;
    const isOverride = !!info.overrideChoice;
    const title = isOverride ? '修改並重新生成' : '重新生成回合';
    const actionLabel = isOverride
      ? '修改第 ' + roundNum + ' 回的回答並重新生成'
      : '從第 ' + roundNum + ' 回重新生成';
    const confirmLabel = isOverride ? '確定修改並重骰' : '確定重新生成';
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="' + esc(title) + '">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('rotate') + '<span>' + esc(title) + '</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div><strong>確定要' + esc(actionLabel) + '嗎？</strong><br>' +
              '這將會清除第 ' + esc(String(roundNum)) + ' 回之後的 ' + esc(String(dropAfter)) + ' 個回合（以及受影響的後續摘要），且無法復原。' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn btn-danger btn-lg" data-act="confirm-modal-yes">' + icon('rotate') + '<span>' + esc(confirmLabel) + '</span></button>' +
          '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // 開局問答：清除草稿並回到第一頁，先讓玩家確認，避免誤觸
  if (kind === 'initRestart') {
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="重新開始">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('rotate') + '<span>重新開始</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div><strong>確定要清除目前的開局進度並重新開始嗎？</strong><br>' +
              '已選的設定、填寫的內容、AI 生成的問題與世界觀都會被清空，並回到第一頁。' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn btn-primary btn-lg" data-act="confirm-modal-yes">' + icon('rotate') + '<span>重新開始</span></button>' +
          '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  if (kind === 'reconfig') {
    const savedInit = state.runInitAnswers;
    const hasSavedInit = !!(savedInit && typeof savedInit === 'object' && (!savedInit.scriptId || savedInit.scriptId === state.activeScriptId));
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="重新配置">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('rotate') + '<span>重新配置</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="hint">重新配置會離開目前的主線，重新進入開局設定。目前進度不會被刪除，直到你完成並生成新的第 1 回。</div>' +
          (!hasSavedInit ? '<div class="tiny muted" style="margin-top:8px">此存檔建立於更新前，未保留開局問答紀錄，僅可全部清空重新開始。</div>' : '') +
        '</div>' +
        '<div class="modal-foot" style="flex-direction:column;align-items:stretch">' +
          '<button class="btn btn-primary btn-lg" data-act="reconfig-keep-p1"' + (hasSavedInit ? '' : ' disabled') + '>' + icon('pen') + '<span>保留設定，重新開始</span></button>' +
          '<button class="btn btn-lg" data-act="reconfig-keep-s3"' + (hasSavedInit ? '' : ' disabled') + '>' + icon('wand') + '<span>保留設定，直接調整世界觀</span></button>' +
          '<button class="btn btn-lg" data-act="reconfig-fresh">' + icon('rotate') + '<span>全部清空，重新開始</span></button>' +
          '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  const isReset = kind === 'resetMayday';
  const title = '帶入原版五月天';
  const body = '<div class="warn-banner">' + icon('alertTriangle') +
    '<div><strong>會覆蓋目前的成員設定。</strong><br>背景與外貌補充都會被換成原版；原設定不會自動保留。</div>' +
  '</div>';
  const confirmClass = 'btn btn-danger btn-lg';
  const confirmIcon = 'rotate';
  const confirmLabel = '覆蓋並帶入';
  return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
    '<div class="modal-box compact" role="dialog" aria-label="' + esc(title) + '">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + icon(isReset ? 'alertTriangle' : 'rotate') + '<span>' + esc(title) + '</span></div>' +
        '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' + body + '</div>' +
      '<div class="modal-foot">' +
        '<button class="' + confirmClass + '" data-act="confirm-modal-yes">' + icon(confirmIcon) + '<span>' + confirmLabel + '</span></button>' +
        '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

/* 真的刪除劇本（已由確認彈窗同意）：連同該劇本的所有存檔一起移除 */
function deleteScriptById(id) {
  const target = state.scripts.find(function (s) { return s && s.id === id; });
  state.confirmScriptId = '';
  if (!target) return;
  if (getBuiltinScriptSource(id)) { showToast('內建劇本無法刪除'); return; }
  const deletingActive = state.activeScriptId === id;
  if (deletingActive && guardNotGenerating('刪除目前劇本')) return;
  state.scripts = state.scripts.filter((s) => s.id !== id);
  state.saves = (state.saves || []).filter((s) => s.scriptId !== id);
  if (deletingActive) {
    // 刪除正在遊玩的劇本時，同步清掉整局狀態，避免首頁／遊戲殘留舊回合
    state.activeScriptId = '';
    state.turns = [];
    state.meta = { time: '', location: '' };
    state.nowValues = {};
    state.nowState = { betweenUs: '', hisFocus: '', bandStatus: '', unresolved: '', worldStatus: '' };
    state.charNow = {};
    state.storyEngine = '';
    state.initSummary = '';
    state.runInitAnswers = null;
    state.activeProtagonistIds = [];
    state.choices = [];
    state.selectedChoiceKeys = [];
    state.storySummary = clone(DEFAULTS.storySummary);
    state.simulatorTitle = '五月天模擬器';
    state.searchQuery = '';
    state.freeText = '';
    state.view = 'scripts';
  }
  if (state.init && state.init.scriptId === id) {
    state.init = defaultInitDraft('', state.activeProtagonistIds);
  }
  saveSoon();
  render(true);
  showToast(deletingActive ? '已移除劇本並清空本局進度' : '已移除該劇本');
}

function startSidebarReconfigure(mode) {
  if (guardNotGenerating('重新配置')) return;
  const sid = state.activeScriptId;
  state.sidebarOpen = false;
  state.sidebarDirty = false;
  if (mode === 'fresh') {
    initDraftSuppressed = true;
    clearInitDraft();
    state.init = defaultInitDraft(sid, state.activeProtagonistIds);
    state.view = 'init';
    render(true);
    initDraftSuppressed = false;
    return;
  }
  const savedInit = state.runInitAnswers;
  const hasSavedInit = !!(savedInit && typeof savedInit === 'object' && (!savedInit.scriptId || savedInit.scriptId === sid));
  if (hasSavedInit) {
    const restored = buildInitDraftFromSaved(savedInit, sid, state.activeProtagonistIds);
    if (mode === 'keep-s3' && restored.stage3World) {
      restored.stage = 4;
      restored.step = 5;
      const sc = getScript(sid);
      const wbCands = sc ? getAdaptCandidateWorldbooks(sc, restored.protagonistIds) : [];
      const wbOverrides = (state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {};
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
    state.init = restored;
  } else {
    state.init = defaultInitDraft(sid, state.activeProtagonistIds);
  }
  state.view = 'init';
  render(true);
}

function resetMaydayCast() {
  const sc = getActiveScriptObj();
  if (!sc) return;
  applyOriginalMaydayDefaults(sc);
  saveSoon();
  render();
  showToast('已一鍵帶入原版五月天設定');
}

/* ============================================================
   此刻 Modal
   ============================================================ */

function renderNowModal() {
  if (!state.nowModalOpen) return '';
  const editing = state.editingNowState;
  const script = ensureScriptSchema(getScript(state.activeScriptId));
  const fields = getGlobalNowFields(script);
  const vals = state.nowValues || {};
  const numFields = fields.filter((f) => f.type === 'number');
  const textFields = fields.filter((f) => f.type !== 'number');
  const player = ensureScriptCast(script).player;
  const pVals = (player && state.charNow && state.charNow[player.id]) || {};

  return '<div class="modal-backdrop center" data-act="now-modal-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="此刻局勢">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + icon('compass') + '<span>此刻局勢</span></div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="now-edit-toggle">' +
            icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
          '</button>' +
          '<button class="icon-btn" data-act="now-modal-close" aria-label="關閉">' + icon('close') + '</button>' +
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
                  return '<div class="field"><label class="label">・' + esc(k) + '（' + esc(rangeHint) + '）</label>' +
                    '<input class="input mono" type="number" data-now-val="' + esc(k) + '" data-now-type="number" placeholder="留空待 AI 推算" value="' + (isUnset ? '' : esc(cur)) + '"></div>';
                }
                return '<div class="field"><label class="label">・' + esc(k) + '</label>' +
                  '<textarea class="textarea" rows="2" data-now-val="' + esc(k) + '" data-now-type="text" placeholder="留空待 AI 推算">' + (isUnset ? '' : esc(cur)) + '</textarea></div>';
              }).join('') +
              (player
                ? '<div style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.8)" class="stack">' +
                    '<span class="card-title">關於你（玩家狀態）</span>' +
                    PLAYER_NOW_FIELDS.map((f) =>
                      '<div class="field"><label class="label">・' + esc(f.label) + '</label>' +
                        '<textarea class="textarea" rows="2" data-char-now-cid="' + esc(player.id) + '" data-char-now-key="' + esc(f.key) + '" data-char-now-type="text" placeholder="' + esc(f.placeholder) + '">' + esc(pVals[f.key] || '') + '</textarea></div>'
                    ).join('') +
                  '</div>'
                : '') +
            '</div>'
          : (numFields.length ? '<div class="stat-group">' + numFields.map((f) => renderStatBarHTML(f, vals[f.key.trim()])).join('') + '</div>' : '') +
            (textFields.length
              ? '<div class="now-list">' + textFields.map((f) => {
                  const k = f.key.trim();
                  const cur = vals[k];
                  return '<div class="now-row"><span class="now-key">・' + esc(k) + '</span>' +
                    '<span class="now-val">' + (cur ? esc(cur) : '<span class="muted">尚未設定（待 AI 推算）</span>') + '</span></div>';
                }).join('') + '</div>'
              : '') +
            (player
              ? '<div class="now-list">' +
                  PLAYER_NOW_FIELDS.map((f) => {
                    const v = pVals[f.key];
                    return '<div class="now-row"><span class="now-key">・' + esc(f.label) + '</span>' +
                      '<span class="now-val">' + (v && String(v).trim() ? esc(v) : '<span class="muted">（尚無紀錄）</span>') + '</span></div>';
                  }).join('') +
                '</div>'
              : '')) +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderCharStatusCard(c, script, editing) {
  ensureCharProfile(c);
  const isOpen = !!(state.charNowOpen && state.charNowOpen[c.id]);
  const cVals = (state.charNow && state.charNow[c.id]) || {};
  const isImportant = c.tier === 'important';
  const nowFields = isImportant ? NPC_NOW_FIELDS : OTHER_NPC_NOW_FIELDS;
  const customFields = getNpcCustomFields(script, c);
  const numFields = customFields.filter((f) => f.type === 'number');
  const textFields = customFields.filter((f) => f.type !== 'number');
  const otherLockStyle = c.romanceable ? 'opacity:.35;cursor:not-allowed;' : '';

  return '<div class="summary-card">' +
    '<button class="summary-head ' + (isOpen ? '' : 'collapsed') + '" data-act="char-now-toggle" data-id="' + esc(c.id) + '">' +
      '<span class="row" style="gap:7px">' +
        '<span>' + esc(c.name) + '</span>' +
        (c.romanceable ? '<span class="protag-tag">可攻略</span>' : '') +
      '</span>' +
      icon(isOpen ? 'chevronUp' : 'chevronDown') +
    '</button>' +
    (isOpen
      ? '<div class="summary-body">' +
          '<div class="row between" style="gap:8px;padding:2px 0 9px;margin-bottom:4px;border-bottom:1px solid rgba(var(--border-rgb),.75)">' +
            '<div class="seg-ctrl" style="grid-template-columns:1fr 1fr;padding:2px;flex:1;max-width:170px">' +
              '<button class="seg-btn ' + (isImportant ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px" data-act="cast-toggle-tier" data-id="' + esc(c.id) + '" data-tier="important">重要 NPC</button>' +
              '<button class="seg-btn ' + (!isImportant ? 'on' : '') + '" style="padding:4px 6px;font-size:10.5px;' + otherLockStyle + '" data-act="cast-toggle-tier" data-id="' + esc(c.id) + '" data-tier="other" aria-label="' + (c.romanceable ? '請先關閉可攻略' : '') + '">其他 NPC</button>' +
            '</div>' +
            '<div class="row" style="gap:6px;flex:0 0 auto">' +
              '<span class="tiny muted">可攻略</span>' +
              '<button class="switch ' + (c.romanceable ? 'on' : '') + '" data-act="cast-toggle-romance" data-id="' + esc(c.id) + '"></button>' +
            '</div>' +
          '</div>' +
          (editing
            ? customFields.map((f) => {
                const k = f.key.trim();
                const cur = cVals[k];
                const isUnset = cur === undefined || cur === null;
                if (f.type === 'number') {
                  const rangeHint = f.noEnd ? '無上限' : ('範圍 ' + f.startVal + '–' + f.endVal);
                  return '<div class="field"><label class="label">・' + esc(k) + '（' + esc(rangeHint) + '）</label>' +
                    '<input class="input mono" type="number" data-char-now-cid="' + esc(c.id) + '" data-char-now-key="' + esc(k) + '" data-char-now-type="number" placeholder="留空待 AI 推算" value="' + (isUnset ? '' : esc(cur)) + '"></div>';
                }
                return '<div class="field"><label class="label">・' + esc(k) + '</label>' +
                  '<textarea class="textarea" rows="2" data-char-now-cid="' + esc(c.id) + '" data-char-now-key="' + esc(k) + '" data-char-now-type="text" placeholder="留空待 AI 推算">' + (isUnset ? '' : esc(cur)) + '</textarea></div>';
              }).join('') +
              nowFields.map((f) =>
                '<div class="field"><label class="label">・' + esc(f.label) + '</label>' +
                  '<textarea class="textarea" rows="2" data-char-now-cid="' + esc(c.id) + '" data-char-now-key="' + esc(f.key) + '" data-char-now-type="text" placeholder="' + esc(f.placeholder) + '">' + esc(cVals[f.key] || '') + '</textarea></div>'
              ).join('')
            : (numFields.length ? '<div class="stat-group" style="margin-bottom:6px">' + numFields.map((f) => renderStatBarHTML(f, cVals[f.key.trim()])).join('') + '</div>' : '') +
              '<div class="now-list" style="padding:4px 2px;background:transparent;border:none">' +
                textFields.map((f) => {
                  const k = f.key.trim();
                  const v = cVals[k];
                  return '<div class="now-row"><span class="now-key">・' + esc(k) + '</span>' +
                    '<span class="now-val">' + (v && String(v).trim() ? esc(v) : '<span class="muted">（尚無紀錄）</span>') + '</span></div>';
                }).join('') +
                nowFields.map((f) => {
                  const v = cVals[f.key];
                  return '<div class="now-row"><span class="now-key">・' + esc(f.label) + '</span>' +
                    '<span class="now-val">' + (v && String(v).trim() ? esc(v) : '<span class="muted">（尚無紀錄）</span>') + '</span></div>';
                }).join('') +
              '</div>') +
        '</div>'
      : '') +
  '</div>';
}

function renderCharStatusModal() {
  if (!state.charStatusModalOpen) return '';
  const editing = state.editingNowState;
  const script = ensureScriptSchema(getScript(state.activeScriptId));
  const npcs = getScriptCharacters(script, false).filter((c) => !c.isPlayer);

  return '<div class="modal-backdrop center" data-act="char-status-modal-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="人物動態">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + icon('eye') + '<span>人物動態</span></div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn ' + (editing ? 'btn-primary' : '') + '" data-act="now-edit-toggle">' +
            icon(editing ? 'check' : 'pen') + '<span>' + (editing ? '完成' : '編輯') + '</span>' +
          '</button>' +
          '<button class="icon-btn" data-act="char-status-modal-close" aria-label="關閉">' + icon('close') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="hint">各角色預設收合，點擊名字展開數值與內心想法。</div>' +
        '<div class="stack">' +
          npcs.map((c) => renderCharStatusCard(c, script, editing)).join('') +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

/* ============================================================
   API & Basic AI Response (Test Layer)
   ============================================================ */

const API_TIMEOUT_MS = 120000;

/* ---------- 生成中的即時串流預覽（思考過程＋正文＋視角）
   一邊收資料一邊把 <narrative> 與 <pov> 照正式版面畫出來，同時藏起 <plan>/<meta>/<choices>/<now> 等內部標籤 ---------- */
let streamRawReasoning = '';
let streamRawContent = '';
let streamChars = 0;
let streamThinkOpen = false;
let streamPaintAt = 0;
let streamGotDelta = false;
let streamHadNarrative = false;
let streamNoProgressTimer = null;
let streamElapsedTimer = null;
let streamStartedAt = 0;
let streamContext = 'game';
let activeGenAbort = null;
let lastGenAborted = false;

function stopStreamPreviewTimers() {
  if (streamNoProgressTimer) { clearTimeout(streamNoProgressTimer); streamNoProgressTimer = null; }
  if (streamElapsedTimer) { clearInterval(streamElapsedTimer); streamElapsedTimer = null; }
}

function isAnyGenerationActive() {
  if (state.isGenerating) return true;
  const ini = state && state.init;
  return !!(ini && (ini.stage2Loading || ini.stage3Loading || ini.adaptLoading));
}

function cancelActiveGeneration() {
  if (!isAnyGenerationActive() && !activeGenAbort) return;
  lastGenAborted = true;
  stopStreamPreviewTimers();
  if (activeGenAbort) {
    try { activeGenAbort.abort(); } catch (e) { /* ignore */ }
  }
}

function updateStreamHint(text, thinking) {
  const el = document.getElementById('gen-stream-hint');
  if (!el) return;
  const textEl = document.getElementById('gen-stream-text');
  const dots = document.getElementById('gen-dots');
  if (textEl) textEl.textContent = text; else el.textContent = text;
  if (dots) dots.hidden = !thinking;
}

function paintInitStreamStatus() {
  const sec = streamStartedAt ? Math.max(0, Math.floor((Date.now() - streamStartedAt) / 1000)) : 0;
  const secNote = sec > 0 ? '（已等 ' + sec + ' 秒）' : '';
  const cleanChars = String(streamRawContent || '').replace(/<[^>]*>/g, '').replace(/\s+/g, '').length;
  if (cleanChars > 0) {
    updateStreamHint('正在接收內容…（已收到 ' + cleanChars + ' 字）', true);
  } else if (streamChars > 0) {
    updateStreamHint('正在整理內容' + secNote, true);
  } else if (String(streamRawReasoning || '').trim()) {
    updateStreamHint('AI 正在思考' + secNote, true);
  } else if (!streamGotDelta && sec >= 3) {
    updateStreamHint('正在等待 AI 回應…（已等 ' + sec + ' 秒，此服務無即時進度）', true);
  } else {
    updateStreamHint('正在連線給 AI' + secNote, true);
  }
}

/* 每次開始生成時呼叫：清空內容、收起思考面板，並在 3 秒內沒有任何進度時說明原因 */
function startStreamPreview(contextMode) {
  streamContext = contextMode === 'init' ? 'init' : 'game';
  if (streamContext === 'game') pendingTurnLyric = state.lightTheme ? pickRandomLyric() : '';
  streamRawReasoning = '';
  streamRawContent = '';
  streamChars = 0;
  streamThinkOpen = false;
  streamPaintAt = 0;
  streamGotDelta = false;
  streamHadNarrative = false;
  streamStartedAt = Date.now();
  stopStreamPreviewTimers();
  if (streamContext === 'init') {
    streamElapsedTimer = setInterval(function () {
      paintInitStreamStatus();
    }, 1000);
    paintInitStreamStatus();
  } else {
    streamNoProgressTimer = setTimeout(function () {
      if (streamGotDelta) return;
      updateStreamHint('AI 正在生成下一回…（這個服務沒有回傳即時進度，請稍候）');
    }, 3000);
  }
  paintStreamPreview();
}

/* 從尚未收完的串流原文中安全抽出「已寫出的正文與視角」，避免露出半截 XML 標籤或 <plan>/<meta> */
function extractStreamView(raw) {
  let text = String(raw || '');
  text = text.replace(/[＜﹤]/g, '<').replace(/[＞﹥]/g, '>');
  text = text.replace(/^\s*```(?:xml)?\s*\r?\n/i, '');
  text = stripTagBlocks(text, 'cast_adapt');
  const stillInPlan = /<plan(?:\s[^>]*)?>/i.test(text) && !/<\/plan>/i.test(text) && !/<\s*(?:meta|narrative)\b/i.test(text);
  text = extractPlanBlock(text).text;

  let narrativeText = '';
  let narrativeClosed = false;
  const narOpen = /<narrative(?:\s[^>]*)?>/i.exec(text);
  if (narOpen) {
    let body = text.slice(narOpen.index + narOpen[0].length);
    const narClose = /<\/narrative>/i.exec(body);
    if (narClose) {
      body = body.slice(0, narClose.index);
      narrativeClosed = true;
    } else {
      const nextTop = /<\s*(?:pov|choices|now|char_now|meta|plan|cast_adapt)\b/i.exec(body);
      if (nextTop) {
        body = body.slice(0, nextTop.index);
        narrativeClosed = true;
      }
    }
    body = body.replace(/<[^>]*$/, '');
    const openChats = (body.match(/<chat\b[^>]*>/gi) || []).length;
    const closeChats = (body.match(/<\/chat>/gi) || []).length;
    if (openChats > closeChats) body += '</chat>';
    const openPosts = (body.match(/<post\b[^>]*>/gi) || []).length;
    const closePosts = (body.match(/<\/post>/gi) || []).length;
    if (openPosts > closePosts) body += '</post>';
    narrativeText = body.trim();
  } else {
    const trimmed = text.trim();
    if (trimmed && trimmed.charAt(0) !== '<') {
      narrativeText = trimmed.replace(/<[^>]*$/, '').trim();
    }
  }

  const povs = [];
  if (state.showPov && !stillInPlan) {
    const povRe = /<pov(?:\s+([^>]*))?>([\s\S]*?)(?:<\/pov>|$)/gi;
    let pm;
    while ((pm = povRe.exec(text)) !== null) {
      const attrs = pm[1] || '';
      let pBody = String(pm[2] || '');
      const nextTop = /<\s*(?:choices|now|char_now|meta|plan|narrative|cast_adapt)\b/i.exec(pBody);
      if (nextTop) pBody = pBody.slice(0, nextTop.index);
      pBody = pBody.replace(/<[^>]*$/, '').trim();
      if (!pBody) continue;
      const rawPovTitle = readAttr(attrs, 'title') || '';
      const rawPovCharId = readAttr(attrs, 'charId') || '';
      const povMemberId = getMember(rawPovCharId) ? rawPovCharId : (inferMemberIdFromTitle(rawPovTitle) || inferMemberIdFromTitle(rawPovCharId));
      const povMember = getMember(povMemberId);
      povs.push({
        title: povMember ? ('【' + povMember.shortName + '視角】') : (rawPovTitle || '【角色視角】'),
        paragraphs: pBody.split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean)
      });
    }
  }

  const inTailTags = narrativeClosed && /<\s*(?:choices|now|char_now)\b/i.test(text);
  return { narrativeText: narrativeText, narrativeClosed: narrativeClosed, povs: povs, inTailTags: inTailTags };
}

function renderStreamThinking() {
  return '<div class="think" id="gen-think" hidden>' +
    '<button class="think-head collapsed" id="gen-think-head" data-act="gen-think-toggle">' +
      '<span>' + icon('wand') + '<span>思考過程</span></span>' +
      '<span id="gen-think-chevron">' + icon('chevronDown') + '</span>' +
    '</button>' +
    '<div class="think-body" id="gen-think-body" hidden></div>' +
  '</div>';
}

function paintStreamPreview() {
  const box = document.getElementById('gen-think');
  const narEl = document.getElementById('gen-stream-narrative');
  const povEl = document.getElementById('gen-stream-pov');
  if (!box && !narEl && !povEl) return;

  const sc = getGameScroller();
  const nearBottom = !sc || (sc.scrollHeight - sc.clientHeight - sc.scrollTop <= 220);
  let grew = false;

  if (box) {
    const wasHidden = box.hidden;
    const body = document.getElementById('gen-think-body');
    const head = document.getElementById('gen-think-head');
    const chevronEl = document.getElementById('gen-think-chevron');
    const reasoning = String(streamRawReasoning || '').trim();

    if (!reasoning) {
      box.hidden = true;
      if (body) { body.hidden = true; body.textContent = ''; }
    } else {
      box.hidden = false;
      if (head) head.classList.toggle('collapsed', !streamThinkOpen);
      if (chevronEl) chevronEl.innerHTML = icon(streamThinkOpen ? 'chevronUp' : 'chevronDown');
      if (body) {
        body.hidden = !streamThinkOpen;
        body.textContent = streamThinkOpen ? reasoning.slice(-4000) : '';
      }
      if (wasHidden || streamThinkOpen) grew = true;
    }
  }

  if (streamContext === 'init') {
    paintInitStreamStatus();
    return;
  }

  const view = extractStreamView(streamRawContent);

  if (narEl) {
    if (view.narrativeText) {
      const blocks = parseNarrativeBlocks(view.narrativeText);
      const html = blocks.map(renderBlock).join('');
      if (html) {
        narEl.hidden = false;
        if (narEl.dataset.lastHtml !== html) {
          narEl.innerHTML = html;
          narEl.dataset.lastHtml = html;
          grew = true;
        }
        streamHadNarrative = true;
      }
    } else if (!narEl.hidden) {
      narEl.hidden = true;
      narEl.innerHTML = '';
      narEl.dataset.lastHtml = '';
    }
  }

  if (povEl) {
    if (view.povs.length) {
      const povHtml = view.povs.map(function (p) {
        return '<div class="pov">' +
          '<div class="pov-head"><span>' + icon('eye') + '<span>' + esc(p.title) + '</span></span></div>' +
          '<div class="pov-body">' +
            p.paragraphs.map(function (para) { return '<p>' + nl2br(para) + '</p>'; }).join('') +
          '</div>' +
        '</div>';
      }).join('');
      povEl.hidden = false;
      if (povEl.dataset.lastHtml !== povHtml) {
        povEl.innerHTML = povHtml;
        povEl.dataset.lastHtml = povHtml;
        grew = true;
      }
    } else if (!povEl.hidden) {
      povEl.hidden = true;
      povEl.innerHTML = '';
      povEl.dataset.lastHtml = '';
    }
  }

  const visibleNarChars = view.narrativeText
    ? view.narrativeText.replace(/<[^>]*>/g, '').replace(/\s+/g, '').length
    : 0;
  const visiblePovChars = view.povs.reduce(function (sum, p) {
    return sum + (p.paragraphs || []).join('').replace(/\s+/g, '').length;
  }, 0);
  const visibleChars = visibleNarChars + visiblePovChars;

  if (view.inTailTags) {
    updateStreamHint('AI 正在整理選項與狀態', true);
  } else if (visibleChars > 0) {
    updateStreamHint('AI 正在生成下一回…（已寫 ' + visibleChars + ' 字）');
  } else if (streamChars > 0) {
    updateStreamHint('AI 正在構思劇情', true);
  } else if (streamRawReasoning) {
    updateStreamHint('AI 正在思考', true);
  }

  if (grew && nearBottom) {
    syncFooterPadding();
    scrollGameToBottom();
  }
}

/* 每收到一段就更新（最多每 80 毫秒畫一次，兼顧串流順暢與效能） */
function onStreamDelta(delta) {
  if (!delta) return;
  streamGotDelta = true;
  if (streamNoProgressTimer) { clearTimeout(streamNoProgressTimer); streamNoProgressTimer = null; }
  streamRawReasoning = String(delta.reasoning || '');
  streamRawContent = String(delta.content || '');
  streamChars = streamRawContent.length;
  const now = Date.now();
  if (now - streamPaintAt < 80) return;
  streamPaintAt = now;
  paintStreamPreview();
}

/* 整理目前的 API 來源：去掉網址尾斜線、補上標準結尾、清掉金鑰前後空白
   連線層與設定頁共用（稽核 DUP-08） */
function resolveApiTarget(profile) {
  const p = profile || activeProfile();
  if (!p) throw new Error('尚未設定 API 來源');
  const rawBaseUrl = String(p.baseUrl || '').trim().replace(/\/+$/, '');
  const baseUrl = formatApiBaseUrl(rawBaseUrl) || rawBaseUrl;
  // 刻意保留（稽核 MIX-05）：連線前順手把網址修成標準格式並存檔，讓玩家少一個出錯點。
  if (baseUrl && baseUrl !== p.baseUrl) { p.baseUrl = baseUrl; saveSoon(); }
  return { profile: p, baseUrl: baseUrl, apiKey: String(p.apiKey || '').trim() };
}

/* 把 SSE（伺服器邊算邊送）的內容讀成完整文字
   每到一段就重新計時：只有真的「完全沒收到東西」達到上限才會中止（稽核 DUP-08） */
function extractDeltaText(val) {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val.map(function (part) {
      if (!part) return '';
      if (typeof part === 'string') return part;
      if (part.type === 'text' || part.type === 'output_text') return part.text || '';
      return '';
    }).join('');
  }
  return '';
}

function extractDeltaReasoning(d) {
  if (!d || typeof d !== 'object') return '';
  const direct = d.reasoning_content || d.reasoning || d.thinking || d.reasoning_text;
  if (typeof direct === 'string') return direct;
  if (direct && typeof direct === 'object' && typeof direct.content === 'string') return direct.content;
  if (Array.isArray(d.reasoning_details)) {
    return d.reasoning_details.map(function (p) {
      if (!p) return '';
      return p.text || p.content || p.summary || '';
    }).join('');
  }
  if (Array.isArray(d.content)) {
    return d.content.map(function (part) {
      if (!part) return '';
      if (part.type === 'thinking' || part.type === 'reasoning') {
        return part.thinking || part.text || part.reasoning || '';
      }
      return '';
    }).join('');
  }
  return '';
}

function consumeSSELine(line, acc, onDelta) {
  const s = String(line || '').trim();
  if (!s || s.charAt(0) === ':') return;
  if (s.indexOf('data:') !== 0) return;
  const payload = s.slice(5).trim();
  if (!payload || payload === '[DONE]') return;
  let json = null;
  try { json = JSON.parse(payload); } catch (e) { return; }
  if (json && json.error && json.error.message) {
    throw new Error('API 回報錯誤：' + json.error.message);
  }
  if (json && json.model) acc.model = json.model;
  const ch = json && json.choices && json.choices[0];
  const d = (ch && (ch.delta || ch.message)) || {};
  const rChunk = extractDeltaReasoning(d);
  const cChunk = extractDeltaText(d.content);
  if (rChunk) acc.reasoning += rChunk;
  if (cChunk) acc.content += cChunk;
  if (typeof onDelta === 'function') {
    try { onDelta({ content: acc.content, reasoning: acc.reasoning }); } catch (e) { /* ignore */ }
  }
}

function readSSEText(raw, onDelta) {
  const acc = { streamed: true, content: '', reasoning: '', model: '' };
  const lines = String(raw || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
  return acc;
}

function isLikelySSEText(raw) {
  const s = String(raw || '');
  return /^\s*(?:data:|event:|:)/m.test(s.trimStart()) && /(?:^|\r?\n)data:/i.test(s);
}

async function readSSEStream(res, onDelta, touchWatchdog) {
  const reader = res.body.getReader();
  const decoder = new (typeof TextDecoder === 'function' ? TextDecoder : function () { return { decode: function (v) { return String(v || ''); } }; })();
  const acc = { streamed: true, content: '', reasoning: '', model: '' };
  let buffer = '';

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      if (typeof touchWatchdog === 'function') touchWatchdog();
      buffer += decoder.decode(step.value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
    }
    buffer += decoder.decode();
    if (buffer) {
      const tailLines = buffer.split(/\r?\n/);
      for (let i = 0; i < tailLines.length; i++) consumeSSELine(tailLines[i], acc, onDelta);
    }
  } finally {
    try { reader.releaseLock(); } catch (e) { /* ignore */ }
  }
  return acc;
}

/* 給沒在標頭註明 event-stream 的回應使用：一樣分段讀、每收到資料就歸零計時器；
   若內容其實是串流格式，立刻邊收邊出字，避免被超時誤殺 */
async function readFlexibleStream(res, onDelta, touchWatchdog) {
  const reader = res.body.getReader();
  const decoder = new (typeof TextDecoder === 'function' ? TextDecoder : function () { return { decode: function (v) { return String(v || ''); } }; })();
  const acc = { streamed: true, content: '', reasoning: '', model: '' };
  let rawAll = '';
  let sseBuffer = '';
  let mode = 'detect'; // 'detect' | 'sse' | 'plain'

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      if (typeof touchWatchdog === 'function') touchWatchdog();
      const chunk = decoder.decode(step.value, { stream: true });
      if (!chunk) continue;
      if (mode === 'sse') {
        sseBuffer += chunk;
        const lines = sseBuffer.split(/\r?\n/);
        sseBuffer = lines.pop() || '';
        for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
        continue;
      }
      rawAll += chunk;
      if (mode === 'detect') {
        const trimmed = rawAll.trimStart();
        if (!trimmed) continue;
        if (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') {
          mode = 'plain';
        } else if (isLikelySSEText(trimmed)) {
          mode = 'sse';
          sseBuffer = rawAll;
          rawAll = '';
          const lines = sseBuffer.split(/\r?\n/);
          sseBuffer = lines.pop() || '';
          for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
        }
      }
    }
    const tail = decoder.decode();
    if (mode === 'sse') {
      sseBuffer += tail;
      if (sseBuffer) {
        const tailLines = sseBuffer.split(/\r?\n/);
        for (let i = 0; i < tailLines.length; i++) consumeSSELine(tailLines[i], acc, onDelta);
      }
      return acc;
    }
    rawAll += tail;
    if (isLikelySSEText(rawAll)) return readSSEText(rawAll, onDelta);
    try {
      return JSON.parse(rawAll);
    } catch (e) {
      throw new Error('API 回傳格式無法解析（既不是串流也不是一般 JSON）');
    }
  } finally {
    try { reader.releaseLock(); } catch (e) { /* ignore */ }
  }
}

/* 跟 AI 服務講話的共用連線層：帶金鑰、計時、把錯誤化成看得懂的訊息
   opts: { method, body, timeoutMs, stream, onDispatched, onDelta, profile }（稽核 DUP-08）
   profile 只有「測試連線／讀取模型」會帶，用來測正在編輯的那一張來源 */
async function apiRequest(path, opts) {
  const o = opts || {};
  const t = resolveApiTarget(o.profile);
  if (!t.baseUrl) throw new Error('請填寫 Base URL');
  if (!t.apiKey) throw new Error('請填寫 API Key');

  const timeoutMs = Number(o.timeoutMs) > 0 ? Number(o.timeoutMs) : API_TIMEOUT_MS;
  const controller = (typeof AbortController === 'function') ? new AbortController() : null;
  let abortedByUser = false;
  const onExternalAbort = function () {
    abortedByUser = true;
    if (controller) controller.abort();
  };
  if (o.signal) {
    if (o.signal.aborted) {
      abortedByUser = true;
      if (controller) controller.abort();
    } else if (typeof o.signal.addEventListener === 'function') {
      o.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const cleanupSignal = function () {
    if (o.signal && typeof o.signal.removeEventListener === 'function') {
      o.signal.removeEventListener('abort', onExternalAbort);
    }
  };
  let timer = null;
  const touchWatchdog = function () {
    if (!controller) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { controller.abort(); }, timeoutMs);
  };
  touchWatchdog();
  const makeTimeoutError = function () {
    const err = new Error('等了 ' + Math.max(1, Math.round(timeoutMs / 1000)) + ' 秒都沒有收到任何回應，請檢查網路或 API 狀態');
    err.timeout = true;
    return err;
  };
  const makeAbortError = function () {
    const err = new Error('已取消生成');
    err.aborted = true;
    return err;
  };
  const clearWatchdog = function () { if (timer) clearTimeout(timer); };

  const bodyObj = o.body ? Object.assign({}, o.body, o.stream ? { stream: true } : {}) : undefined;
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + t.apiKey
  };
  if (o.stream) headers['Accept'] = 'text/event-stream';

  let res;
  try {
    if (abortedByUser) throw makeAbortError();
    const request = fetch(t.baseUrl + path, {
      method: o.method || 'GET',
      headers: headers,
      body: bodyObj ? JSON.stringify(bodyObj) : undefined,
      signal: controller ? controller.signal : undefined
    });
    // 請求已送出後才通知呼叫端（例如清掉「僅限下一輪」的指示）
    if (typeof o.onDispatched === 'function') {
      try { o.onDispatched(); } catch (e) { /* ignore */ }
    }
    res = await request;
  } catch (netErr) {
    clearWatchdog();
    cleanupSignal();
    if (netErr && netErr.aborted) throw netErr;
    if (netErr && netErr.name === 'AbortError') throw abortedByUser ? makeAbortError() : makeTimeoutError();
    throw new Error('無法連線到 API（請確認 Base URL、網路，或此服務是否允許瀏覽器直接連線）');
  }

  try {
    if (!res.ok) {
      let errMsg = 'HTTP ' + res.status;
      try {
        const errData = await res.json();
        if (errData && errData.error && errData.error.message) {
          errMsg += '：' + errData.error.message;
        }
      } catch (e) { /* ignore parse error */ }
      const httpErr = new Error(errMsg);
      httpErr.httpStatus = res.status;
      throw httpErr;
    }

    const contentType = String((res.headers && res.headers.get && res.headers.get('content-type')) || '');
    const canReadStream = o.stream && res.body && typeof res.body.getReader === 'function';
    if (canReadStream && /event-stream/i.test(contentType)) {
      return await readSSEStream(res, o.onDelta, touchWatchdog);
    }
    if (canReadStream) {
      // 有些代理會邊送邊回、卻沒有標成 event-stream：分段讀取並持續重置計時器
      return await readFlexibleStream(res, o.onDelta, touchWatchdog);
    }
    if (typeof res.json === 'function') return await res.json();
    const rawText = await res.text();
    if (isLikelySSEText(rawText)) return readSSEText(rawText, o.onDelta);
    return JSON.parse(rawText);
  } catch (err) {
    if (err && err.aborted) throw err;
    if (err && err.name === 'AbortError') throw abortedByUser ? makeAbortError() : makeTimeoutError();
    throw err;
  } finally {
    clearWatchdog();
    cleanupSignal();
  }
}

async function callLLM(messages, onDispatched, onDelta, profile, signal) {
  const t = resolveApiTarget(profile);
  if (!t.baseUrl) throw new Error('請填寫 Base URL');
  if (!t.apiKey) throw new Error('請填寫 API Key');
  const model = String(t.profile.model || '').trim();
  if (!model) throw new Error('請填寫 Model ID');

  const temp = parseFloat(t.profile.temperature);
  const payload = {
    model: model,
    messages: messages,
    temperature: isNaN(temp) ? 0.85 : temp
  };

  let data;
  try {
    data = await apiRequest('/chat/completions', {
      method: 'POST',
      timeoutMs: API_TIMEOUT_MS,
      stream: true,
      onDispatched: onDispatched,
      onDelta: onDelta,
      profile: t.profile,
      signal: signal,
      body: payload
    });
  } catch (err) {
    if (err && err.aborted) throw err;
    // 有些服務不認得 stream 參數（回 400／422）：退回一般請求再試一次
    const status = err && err.httpStatus;
    if (status === 400 || status === 422) {
      data = await apiRequest('/chat/completions', {
        method: 'POST',
        timeoutMs: API_TIMEOUT_MS,
        onDispatched: onDispatched,
        profile: t.profile,
        signal: signal,
        body: payload
      });
    } else {
      throw err;
    }
  }

  let content;
  let reasoning;
  if (data && data.streamed) {
    content = data.content;
    reasoning = data.reasoning;
  } else {
    const choice = data && data.choices && data.choices[0];
    const msg = choice && choice.message;
    content = extractMessageContent(msg);
    reasoning = extractReasoning(msg);
  }
  const trimmedContent = String(content == null ? '' : content).trim();
  if (!trimmedContent) {
    throw new Error(reasoning ? 'API 只回傳思考內容，沒有正式回覆' : 'API 回傳內容為空');
  }
  return {
    content: trimmedContent,
    reasoning: String(reasoning || '').trim(),
    model: (data && data.model) || model
  };
}

/* 有些模型會把「思考」放在 reasoning_content／reasoning／thinking，
   或放在 content 陣列裡 type: 'thinking' 的區塊 */
function extractMessageContent(msg) {
  if (!msg) return '';
  const c = msg.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c.map(function (part) {
      if (!part) return '';
      if (typeof part === 'string') return part;
      if (part.type === 'text' || part.type === 'output_text') return part.text || '';
      return '';
    }).filter(Boolean).join('\n\n');
  }
  return '';
}

function extractReasoning(msg) {
  if (!msg) return '';
  const direct = msg.reasoning_content || msg.reasoning || msg.thinking || msg.reasoning_text;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (direct && typeof direct === 'object' && typeof direct.content === 'string') return direct.content.trim();
  if (Array.isArray(msg.reasoning_details)) {
    const joined = msg.reasoning_details.map(function (p) {
      if (!p) return '';
      return p.text || p.content || p.summary || '';
    }).filter(Boolean).join('\n\n').trim();
    if (joined) return joined;
  }
  const c = msg.content;
  if (Array.isArray(c)) {
    return c.map(function (part) {
      if (!part) return '';
      if (part.type === 'thinking' || part.type === 'reasoning') {
        return part.thinking || part.text || part.reasoning || '';
      }
      return '';
    }).filter(Boolean).join('\n\n').trim();
  }
  return '';
}

const HISTORY_TURNS = 20;







/* ---------- 世界書引擎：Scan Depth ＋ 2 層遞迴 ＋ 機率 ＋ 四位置 ---------- */
function extractTurnScanText(turn) {
  if (!turn) return '';
  const parts = [];
  if (turn.location) parts.push(String(turn.location));
  if (turn.playerChoice && turn.playerChoice.text) parts.push(String(turn.playerChoice.text));
  (turn.blocks || []).forEach(function (b) {
    if (!b) return;
    if (b.type === 'text' && b.content) parts.push(String(b.content));
    else if (b.type === 'chat' && Array.isArray(b.messages)) {
      b.messages.forEach(function (m) { if (m && m.text) parts.push(String(m.text)); });
    } else if (b.type === 'post') {
      parts.push([b.author, b.text, b.media].concat((b.comments || []).map(function (c) {
        return (c.user || '') + '：' + (c.text || '');
      })).filter(Boolean).join(' '));
    }
  });
  return parts.join('\n');
}

function splitWbKeys(raw) {
  if (Array.isArray(raw)) raw = raw.join(',');
  return String(raw || '')
    .split(/[,，、;；\n]+/)
    .map(function (k) { return k.trim().toLowerCase(); })
    .filter(Boolean);
}

function formatWbList(list) {
  const arr = Array.isArray(list) ? list : [];
  return arr
    .slice()
    .sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); })
    .map(function (item) {
      return (item.title ? '■ ' + item.title + '\n' : '') + item.content;
    })
    .join('\n\n');
}

function evaluateWorldbooks(latestUserText) {
  const books = Array.isArray(state.worldbooks) ? state.worldbooks : [];
  const allEntries = [];

  books.forEach(function (book, bidx) {
    if (!book || !isWorldbookEnabledForRun(book) || !Array.isArray(book.entries)) return;
    const bookId = book.id || ('wb_' + bidx);
    book.entries.forEach(function (entry, eidx) {
      if (!entry || entry.enabled === false) return;
      const minRound = Number(entry.minRound);
      if (Number.isFinite(minRound) && minRound > 0 && (currentRound() + 1) < minRound) return;
      normalizeWorldbookEntry(entry);
      const content = String(entry.content || '').trim();
      if (!content) return;
      const rawOrder = Number(entry.order);
      const rawProb = Number(entry.probability);
      allEntries.push({
        bookId: bookId,
        id: entry.id || (bookId + '_entry_' + eidx),
        title: String(entry.title || '').trim(),
        content: content,
        strategy: entry.strategy,
        position: entry.position,
        keys: splitWbKeys(entry.keys),
        secondaryKeys: splitWbKeys(entry.secondaryKeys),
        scanDepth: Math.max(1, Math.min(20, Math.round(Number(entry.scanDepth) || 4))),
        depth: Math.max(0, Math.min(20, Math.round(Number(entry.depth) || 0))),
        order: Number.isFinite(rawOrder) ? rawOrder : 100,
        probability: Number.isFinite(rawProb) ? Math.max(0, Math.min(100, rawProb)) : 100
      });
    });
  });

  const turns = Array.isArray(state.turns) ? state.turns : [];
  const scanCache = {};

  function getScanText(n) {
    if (scanCache[n] !== undefined) return scanCache[n];
    const parts = [latestUserText || '', (state.meta && state.meta.location) || ''];
    turns.slice(-Math.max(1, n)).forEach(function (t) { parts.push(extractTurnScanText(t)); });
    scanCache[n] = parts.join('\n').toLowerCase();
    return scanCache[n];
  }

  function passProb(en) {
    if (en.probability >= 100) return true;
    if (en.probability <= 0) return false;
    return Math.random() * 100 < en.probability;
  }

  const triggered = [];
  const usedIds = {};
  const seenContent = {};
  let newlyTriggeredText = '';

  function accept(en, isKeyword) {
    const dedupeKey = en.title + '\u0000' + en.content;
    if (usedIds[en.id] || seenContent[dedupeKey]) return false;
    usedIds[en.id] = true;
    if (!passProb(en)) return false;
    seenContent[dedupeKey] = true;
    triggered.push(en);
    if (isKeyword) newlyTriggeredText += '\n' + en.content;
    return true;
  }

  // 第一輪：常駐條目 ＋ 依各條目 scanDepth 掃描最近 N 回
  allEntries.forEach(function (en) {
    if (en.strategy === 'constant') {
      accept(en, false);
      return;
    }
    if (en.strategy === 'auto') {
      const picked = (state.wbAuto && state.wbAuto[en.bookId]) || [];
      if (picked.indexOf(en.id) >= 0) accept(en, false);
      return;
    }
    if (!en.keys.length) return;
    const hay = getScanText(en.scanDepth);
    const hitPrimary = en.keys.some(function (k) { return hay.indexOf(k) >= 0; });
    if (!hitPrimary) return;
    if (en.secondaryKeys.length && !en.secondaryKeys.some(function (k) { return hay.indexOf(k) >= 0; })) return;
    accept(en, true);
  });

  // 遞迴掃描：最多 2 層連鎖觸發（只讓關鍵字條目連鎖，避免常駐條目亂觸發）
  for (let pass = 0; pass < 2; pass++) {
    if (!newlyTriggeredText.trim()) break;
    const recurseHay = newlyTriggeredText.toLowerCase();
    newlyTriggeredText = '';
    allEntries.forEach(function (en) {
      if (usedIds[en.id] || en.strategy !== 'keyword' || !en.keys.length) return;
      const combinedHay = getScanText(en.scanDepth) + '\n' + recurseHay;
      const hitPrimary = en.keys.some(function (k) { return recurseHay.indexOf(k) >= 0; });
      if (!hitPrimary) return;
      if (en.secondaryKeys.length && !en.secondaryKeys.some(function (k) { return combinedHay.indexOf(k) >= 0; })) return;
      accept(en, true);
    });
  }

  const groups = { system_top: [], before_char: [], after_char: [], at_depth: [] };
  triggered.forEach(function (en) {
    (groups[en.position] || groups.after_char).push(en);
  });
  return groups;
}

/* ---------- 文風素材注入判定（依本局回數與模式決定哪些素材送進系統提示詞） ---------- */
function nextTurnNumber() {
  return (Array.isArray(state.turns) ? state.turns.length : 0) + 1;
}

function touchStyleAnchor(id, isOn) {
  if (!id) return;
  if (!state.styleEnabledAt || typeof state.styleEnabledAt !== 'object') state.styleEnabledAt = {};
  if (isOn) state.styleEnabledAt[id] = nextTurnNumber();
  else delete state.styleEnabledAt[id];
}

function buildStyleReferenceBlock() {
  const list = Array.isArray(state.styleExcerpts) ? state.styleExcerpts : [];
  const scId = state.activeScriptId || '';
  const pIds = Array.isArray(state.activeProtagonistIds) ? state.activeProtagonistIds : [];
  const curTurn = nextTurnNumber();
  const mode = state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';
  if (!state.styleEnabledAt || typeof state.styleEnabledAt !== 'object') state.styleEnabledAt = {};

  const activeTexts = [];
  list.forEach(function (item) {
    if (!item || item.enabled === false) return;
    const body = String(item.content || '').trim();
    if (!body) return;
    if (item.requireProtag && pIds.indexOf(item.requireProtag) < 0) return;
    if (item.requireScript && item.requireScript !== scId) return;

    // 若這一局尚未記錄起算回數，或回溯後起算回數大於目前回數，則從這一回重新起算
    let startAt = Number(state.styleEnabledAt[item.id]);
    if (!Number.isFinite(startAt) || startAt < 1 || startAt > curTurn) {
      startAt = curTurn;
      state.styleEnabledAt[item.id] = startAt;
    }
    const age = curTurn - startAt;
    const shouldInject = mode === 'periodic'
      ? (age < 2 || age % 8 === 0)
      : (age < 3);
    if (!shouldInject) return;

    const note = String(item.note || '').trim();
    activeTexts.push((note ? '[參考重點：' + note + ']\n' : '') + body);
  });

  if (!activeTexts.length) return '';
  return (
    '【文風參考素材（僅供學習質地，嚴禁照抄內容）】\n' +
    '以下範例僅用於參考「行文節奏、句法質地、描寫角度與氛圍」。\n' +
    '・只學風格，不學內容：嚴禁沿用其中的人物、劇情、物品、世界觀或台詞。\n' +
    '・規則優先：若範例的敘述人稱、格式、用語或視角與本系統規則衝突（例如出現簡體字、書面套語、代操主角或非台灣用語），一律以本系統的【衝突優先序】與輸出格式為準。\n\n' +
    '<style_reference>\n' +
    activeTexts.join('\n\n---\n\n') +
    '\n</style_reference>'
  );
}

/* 靜態 System Prompt：放不變的規則、劇本規則書與輸出格式，利於 API Prompt Caching */
function buildSystemPrompt(wbGroups) {
  const script = ensureScriptSchema(getScript(state.activeScriptId));
  const wb = wbGroups || evaluateWorldbooks('');
  const parts = [];
  const multiPov = state.showPov && Array.isArray(state.activeProtagonistIds) && state.activeProtagonistIds.length > 1;

  const activeCastChars = getScriptCharacters(script, false);
  const adaptMeta = script && script.cast && script.cast.adaptMeta;
  const isNonTaiwanWorld = adaptMeta && (adaptMeta.verdict === 'adapt' || adaptMeta.verdict === 'translate');

  // [Top 1] 身分＋衝突優先序＋核心鐵則：整份提示詞最先讀到的三件事
  parts.push(
    '你正在主持一款「互動式沉浸文字模擬器」，全程使用自然流暢的台灣繁體中文與口語節奏。\n\n' +
    '【衝突優先序】任何規則互相衝突時，一律照此順序：\n' +
    '1. 玩家本回行動（含後設指示：「不要…」「改成…」「短一點」）\n' +
    '2. 角色與世界既定設定（劇本專屬設定＞角色檔案與世界書事實）\n' +
    '3. 玩家控制權與角色自主性\n' +
    '4. 寫作規範（語言規範、敘事風格、素材）\n' +
    '5. 格式與標籤\n\n' +
    '【核心鐵則】\n' +
    '1. 不代操大決定：嚴禁替玩家做會改變劇情走向、立場、人際距離或關係表態的決定（例：玩家選不理甲改跟乙鬥嘴，可依玩家性格把跟乙的日常鬥嘴自然演完，絕不可擅自寫她算了又跑回甲旁邊）；也不停在「正要開口／伸手／站起」等替她選好下一步的瞬間。不影響走向的生活過場（放包包、倒水、先坐五分鐘或洗澡）與自然小反應可寫。\n' +
    '2. 女主心聲：需要時才以「你」視角夾寫在敘述間（短自語、猶豫、吐槽），不單獨成段、不下結論、不寫長篇內心戲。\n' +
    '3. 不預設特質：未經設定或劇情確認的能力、喜好、口味、作息一律視為未知，禁依身分或性別填充；需要時用劇情或選項問，一經表態永久採用，誤設被指正當下修正。已設定的性格第一回就要演出來並持續維持。\n' +
    '4. 重大計畫先討論：玩家提出旅行、搬家、見家長、婚禮、長假等計畫時，至少留一回雙方討論，不可直接跳成已訂好或已拍板；角色可提意見但只執行玩家已同意的部分，除非玩家明說「你決定就好／跳過討論」。\n' +
    '5. 禁病弱推感情：不得用生病、受傷、絕症、身心崩潰推進感情或換取原諒。\n' +
    '6. 認知邊界：角色與 NPC 只知道親眼所見、親耳所聞或經合理管道得知的事，不可讀心，也不可將鏡頭外資訊自動算成玩家的認知。唯一例外是 <pov>（僅限寫他自己的內心）。\n' +
    '7. 關係循序漸進：見面≠好感，合作≠信任，親密≠承諾。主動程度由實際互動、性格與現實距離決定。\n' +
    '8. 寫實生活感：避免油膩套路、電影分鏡感與舞台劇式長獨白。'
  );

  // [Top 1.2] 敘事視角與場面切換：你在場時以你為主體；他處有事時可融入正文切鏡
  parts.push(
    '【敘事視角與場面切換】\n' +
    '正文一律以「你」稱呼玩家（禁「她」；名字僅限台詞與通訊）。你在場時以「你」為敘事主體，定好位置直接展開，不必句句寫「你看到」。\n' +
    '場面切換直接融入正文，不另立區塊：只要他處有事在跑，可用空行加時間或地點錨點（如「同一時間，錄音室。」）切去她不在場的現場，不加分隔線、不用電影鏡頭語。\n' +
    '切鏡段那邊不為她存在，不寫任何人的內心（最多一句外部觀察），其他角色用第三人稱、提及玩家仍用「你」；切回時另起一段回到「你」。\n' +
    '<pov> 只寫他本人能感知的事，不得回應他不在場的切換段。'
  );

  // [Top 1.5] 世界觀角色一致性鐵律：硬性邊界放頂端，防平行世界穿幫
  parts.push(
    '【世界觀角色一致性鐵律】\n' +
    '1. 角色身分、年齡、背景、所屬與關係一律以【本劇本登場角色檔案】為準，忽略角色檔案或世界書中屬於其他世界觀的職業與背景。\n' +
    '2. 正文不得出現「五月天」「樂團」「台灣」等字眼，除非本劇本設定明確在現代台灣。' +
    (isNonTaiwanWorld ? '（本劇本已判定為非現代台灣世界觀，嚴禁在正文中提及五月天、樂團、台北或台灣。）' : '')
  );

  // [Top 2] 全域人際與關係指引（精簡版在 data.js 的 RELATIONSHIP_GUIDE）
  parts.push(RELATIONSHIP_GUIDE);

  // [Top 3] 世界書系統置頂
  const wbTop = formatWbList(wb.system_top);
  if (wbTop) parts.push('【世界書（系統置頂）】\n' + wbTop);

  // [Middle] 靜態參考資料：劇本前提、開局設定、劇本專屬玩法、人物檔案與世界書
  if (script) {
    const longDesc = Array.isArray(script.longDesc)
      ? script.longDesc.join('\n')
      : (script.longDesc ? String(script.longDesc) : '');
    const premise = [
      script.shortDesc ? '簡介：' + String(script.shortDesc).trim() : '',
      longDesc.trim()
    ].filter(Boolean).join('\n');
    if (premise) parts.push('【劇本背景前提】\n' + premise);
  }

  if (state.initSummary && state.initSummary.trim()) {
    parts.push('【本局開局設定】\n' + state.initSummary.trim());
  }
  if (state.storyEngine && state.storyEngine.trim()) {
    parts.push('【本局內部引擎（嚴格遵守，絕不可直接對玩家洩漏）】\n' + state.storyEngine.trim());
  }

  if (script && script.systemPrompt && script.systemPrompt.trim()) {
    parts.push('【劇本專屬規則（僅補充該劇本特有玩法）】\n' + script.systemPrompt.trim());
  }

  // [位置 2] 人物設定之前
  const wbBefore = formatWbList(wb.before_char);
  if (wbBefore) parts.push('【世界書（人物設定前）】\n' + wbBefore);

  if (activeCastChars.length) {
    const profileBlocks = [];
    activeCastChars.forEach(function (c) {
      const tag = c.isPlayer
        ? '［玩家本人］'
        : (c.romanceable ? '［可攻略｜重要 NPC］' : (c.tier === 'important' ? '［重要 NPC］' : '［其他 NPC］'));
      const roleDisplay = (c.isPlayer && c.role === '玩家本人') ? '' : c.role;
      const metaParts = [roleDisplay, getMember(c.id) ? '' : c.age].filter(Boolean).join('・');
      const header = '■ ' + c.name + (metaParts ? '（' + metaParts + '）' : '') + tag;
      const details = [];
      if (c.relation) details.push('・與你的關係：' + c.relation);
      CHAR_PROFILE_FIELDS.forEach(function (f) {
        const v = c.profile && c.profile[f.key] && String(c.profile[f.key]).trim();
        if (v) details.push('・' + f.label + '：' + v);
      });
      if (!isNonTaiwanWorld) {
        const mem = getMember(c.id);
        if (mem && mem.socialId) {
          details.push('・社群帳號：X 藝名「' + mem.shortName + '」｜Instagram / Threads「' + mem.socialId + '」');
        }
      }
      profileBlocks.push(details.length ? header + '\n' + details.join('\n') : header);
    });
    parts.push('【本劇本登場角色檔案（僅列本劇本有登場者，防 OOC）】\n' + profileBlocks.join('\n\n'));
  }

  // [位置 3] 人物設定之後
  const wbAfter = formatWbList(wb.after_char);
  if (wbAfter) parts.push('【世界書（人物設定後）】\n' + wbAfter);

  // 開局還沒有對話歷史時，at_depth 條目沒有歷史可插入，
  // 改以「開局補充」附在系統提示詞尾端，避免第一回漏掉設定。
  if (!wbGroups) {
    const wbDepth = formatWbList(wb.at_depth);
    if (wbDepth) parts.push('【世界書（開局補充）】\n' + wbDepth);
  }

  // [位置 4] 文風參考素材（在世界書之後、男主視角與嚴格輸出格式之前）
  const styleRefBlock = buildStyleReferenceBlock();
  if (styleRefBlock) parts.push(styleRefBlock);

  // [Bottom 1] 視角規則：僅在視角開啟時載入完整教學，關閉時只留一行禁令
  if (state.showPov) {
    parts.push(
      '【男主視角｜<pov>】\n' +
      '僅在視角開關開啟時輸出，關閉時完全省略。開啟時每回必寫（即使不在場或戲份少，寫一兩段即可），標題用角色本名（如【阿信視角】【怪獸視角】）。\n' +
      '\n' +
      '- **核心任務**：寫他此刻腦中真正在轉的念頭（手邊的事、疲憊、行程，或對當下互動沒說出口的真實想法）；沒大事發生時，念頭自然轉回自己的生活，不必硬挖深意。全篇只有這裡能寫他的內心（仍不可寫他人內心）。\n' +
      '- **寫法與語氣**：像真人在想事，念頭自然滑動勾連，不列清單、不寫冷硬電報體。依本回戲份自然決定篇幅（1–3 段），口吻貼近本人。關係未熟時可以敷衍或嫌麻煩，不硬寫心動；收尾停在念頭上，不替他總結心情（「他其實很在意」），也不停在走路關門等動作。\n' +
      '- **人稱**：採貼身第三人稱寫他（「他」承接動作與念頭，短碎念可順勢省主語），鏡頭裡提到玩家一律直接寫「你」或玩家名字。例：「他看你沒說話，把杯子往你手邊推了一點。你低頭盯著手機，他又把剛到嘴邊的話吞回去。」（只有引號內他說出口的自語照實際語氣寫。）\n' +
      '- **底線**：絕不重述正文已寫過的動作、台詞、場景或結尾小動作細節；不捏造未發生的過去。異地時正常描寫他此刻在自己那邊的狀態與念頭。\n' +
      (multiPov ? '本局有多位可攻略角色：若本回有多位角色在場、有互動或接收到與玩家相關的新資訊，請為每位角色各輸出一組 <pov title="【角色名視角】">...</pov>（charId 選填，已知角色 ID 才填）。只寫本回有出場、有互動、或接收到與玩家相關新資訊的角色，不在場且無關聯者不要輸出。嚴格遵守認知邊界，A 視角不可混入 B 的內心戲。' : '')
    );
  } else {
    parts.push('【男主視角｜<pov>】\n本局視角關閉，請勿輸出 <pov> 標籤。');
  }

  parts.push(
    `### 【本回選項（A–D）】
與正文一同輸出。用半形 A. B. C. D. 各寫一行，每行只放一個玩家當下能採取的行動或說話意圖，選項文字以 8–16 字為目標。
用簡短動詞片語交代要做什麼。若選項是說話或傳訊息，只概述對象與重點，將實際措辭留到玩家選定後的下一回正文。
選中的一行會原樣送入下一回，因此要保留理解行動所需的對象或物件。四個方向要有實質差異，並貼合剛發生的事和目前的關係。

寫法示例：
A. 指給他看哪杯是無糖的
B. 收走桌上空掉的杯架
C. 問剛才那段是不是唱完了
D. 把歌單翻回上一首`
  );

  // [Bottom 2] 寫作前規劃（精簡四點，移至尾端緊貼輸出格式，玩家看不到這一段）
  parts.push([
    '【寫作前規劃｜先寫 <plan>，再寫正文】',
    '每回先在 <plan> 裡用短句條列四點（寫到夠用就好，不寫成文章），正文須照此推進：',
    '1. 本回焦點：時間（正文非看錶只寫大略時段）、地點、承接玩家輸入（分清台詞／動作／心聲／後設指示），以及本回由哪 1–2 人接球推進（其餘在場者留背景）。',
    '2. 資訊差與內心：依【各角色狀態與認知】確認誰知情、誰不知情；本回互動角色在顧慮什麼、反應是否符合目前關係。',
    '3. 場景弧線與去重：這回的小轉折或對話怎麼流動（禁點名流水帳）；列出近三回用過、本回不重複的開場動作／句式／比喻；最後停在哪個具體動作、台詞或新訊息把球拋回給玩家。',
    '4. 輸出快檢：經過時間合理；不描述頭像或複述數值面板；手機／社群一律用 <chat>／<post>；<pov> 寫當下真實念頭且不重複正文剛寫過的細節。'
  ].join('\n'));

  parts.push(
    '【嚴格輸出格式】\n' +
    '每一回請嚴格使用以下 XML 標籤輸出，不要在標籤外加多餘說明或 Markdown 程式碼框：\n\n' +
    '<plan>\n' +
    '四點場景規劃，短句條列，寫到夠用就好；寫完才寫 <meta>。\n' +
    '</plan>\n\n' +
    '<meta>\n' +
    'time: 固定格式「M月D日 星期X HH:MM」（24小時制，如 9月13日 星期三 02:12；不寫年份，不加「下午／晚上／隔天」等前綴，跨日時星期須正確順推；若為架空曆法則固定該世界日期＋HH:MM，同局不換格式）\n' +
    'location: 當前地點\n' +
    'timeNote: （選填，如「十分鐘後」，無則留空）\n' +
    '</meta>\n\n' +
    '<narrative>\n' +
    '本回正文敘事，以空行分段。\n' +
    '若劇情中自然出現手機或群組訊息，可在對應段落位置插入 <chat> 標籤（若無訊息則不要出現）；每則訊息可於發送者後括號標註時間，玩家方已讀時一併標註「已讀」（群組可寫「已讀人數」）：\n' +
    '<chat channel="聊天室或對象名稱" time="HH:MM">\n' +
    '發送者名稱（HH:MM）：訊息內容\n' +
    '你（已讀 HH:MM）：訊息內容\n' +
    '</chat>\n' +
    SOCIAL_POST_FORMAT + '\n' +
    '</narrative>\n\n' +
    '<pov title="【角色名視角】">\n' +
    '僅在下方狀態要求「開啟視角」時輸出此標籤；以空行分段寫出他的主觀鏡頭（寫他用「他」、提到玩家一律寫「你」），規則見【男主視角】。若要求關閉，請完全省略此標籤。\n' +
    '</pov>\n\n' +
    (multiPov ? '（多位角色時，重複 <pov> 區塊；只寫本回在場、有互動或接收到與玩家相關新資訊的角色。）\n\n' : '') +
    '<choices>\n' +
    'A. 行動或說話意圖的短描述\n' +
    'B. 行動或說話意圖的短描述\n' +
    'C. 行動或說話意圖的短描述\n' +
    'D. 行動或說話意圖的短描述\n' +
    '</choices>\n\n' +
    '<now>\n' +
    '僅列出本回有變動的「本局全域狀態」欄位，每行一項，格式為「欄位名: 新值」（已過去的小插曲請換掉或填「無」，不要一直留著）。全域數值欄位請直接填更新後的數字；個別角色底下的數值請寫在該角色的 <char_now> 裡。\n' +
    '</now>\n\n' +
    '<char_now name="角色名稱">\n' +
    '針對本回有登場、互動或狀態／認知／數值變動的角色輸出（無變動且數值已齊全的角色請省略）。每行一項，格式為「欄位名: 新值」（例：好感度: 35）；可用欄位包含該角色在【各角色狀態與認知】中列出的所有數值／自訂欄位（如好感度、信任度、熟悉度、心動值、占有慾、警戒度等；若標示為「待推算」請依開局設定與目前劇情直接推算並填入合理數字，有變動時直接填更新後的數字），以及：與你的關係、在做什麼／接下來要做什麼、內心想法（只留此刻還在意的事，過了就換掉）、知道／不知道、藏著的事。\n' +
    '・若劇情自然出現「有完整姓名、後續會有戲份」的重要新配角（例如女主角閨蜜／摯友、情敵／男二、前任、關鍵家人等），才為他輸出 <char_now name="新角色名">（填寫：身分、與你的關係、在做什麼／接下來要做什麼），系統會自動收進「其他 NPC」名單；一般路人、店員、司機、助理、工作人員或「陳老闆」這類功能性／一次性角色請勿輸出。\n' +
    '・已在角色名單裡的人，name 請照名單寫法，不要換稱呼。\n' +
    '</char_now>\n\n' +
    '<char_now> 寫的是目前最新的狀態：它和角色檔案、世界書裡的舊設定衝突時，一律以最近一次的 <char_now> 為準；已經被取代的舊設定不要再用，也不要兩套併存。\n\n' +
    '【聊天與社交媒體】聊天室與社群貼文是兩個不同區塊，不要混用；只在劇情自然出現時才寫，可以同時存在，但不要互相嵌套。'
  );

  return parts.join('\n\n');
}

/* 動態狀態區塊：附在最新一則 user 訊息前，確保不破壞前綴快取且處於高注意力區 */
function buildDynamicContext(latestUserText) {
  const script = ensureScriptSchema(getScript(state.activeScriptId));
  const lines = [];

  lines.push('=== 當前世界與狀態（以這裡為準） ===');
  lines.push('・劇本：' + (script ? script.title : '戀愛模擬器'));
  lines.push('・本局主角：' + formatProtagonistNames(state.activeProtagonistIds));
  lines.push((Array.isArray(state.turns) && state.turns.length)
    ? ('・回合：第 ' + currentRound() + ' 回（接下來將生成第 ' + (currentRound() + 1) + ' 回）')
    : '・回合：開場（接下來將生成第 1 回）');
  lines.push('・時間：' + (state.meta.time || '未定'));
  lines.push('・地點：' + (state.meta.location || '未定'));

    const gFields = getGlobalNowFields(script);
  const vals = state.nowValues || {};
  if (gFields.length) {
    lines.push('【本局全域狀態】（介面數值，角色看不到，只能從行為感受）');
    gFields.forEach(function (f) {
      const k = f.key.trim();
      const cur = vals[k];
      const valStr = (cur === undefined || cur === null || cur === '') ? '（待推算）' : String(cur);
      const range = f.type === 'number'
        ? (f.noEnd ? '（數值，無上限）' : '（數值，範圍 ' + f.startVal + '–' + f.endVal + '）')
        : '';
      lines.push('・' + k + '：' + valStr + range);
    });
  }

  const enabledChars = getScriptCharacters(script, false);
  if (enabledChars.length) {
    const charLines = [];
    enabledChars.forEach(function (c) {
      const cVals = (state.charNow && state.charNow[c.id]) || {};
      if (c.isPlayer) {
        const pLines = PLAYER_NOW_FIELDS.map(function (f) {
          const v = cVals[f.key] && String(cVals[f.key]).trim();
          return v ? '  ・' + f.label + '：' + v : '';
        }).filter(Boolean);
        if (pLines.length) charLines.push('■ ' + c.name + '（玩家）（僅你自己知道）\n' + pLines.join('\n'));
        return;
      }
      const customFields = getNpcCustomFields(script, c);
      const itemLines = [];
      customFields.forEach(function (f) {
        const k = f.key.trim();
        const cur = cVals[k];
        const valStr = (cur === undefined || cur === null || cur === '') ? '（待推算）' : String(cur);
        const range = f.type === 'number'
          ? (f.noEnd ? '（數值，無上限）' : '（數值，範圍 ' + f.startVal + '–' + f.endVal + '）')
          : '';
        itemLines.push('  ・' + k + '：' + valStr + range);
      });
      const activeNowFields = c.tier === 'important' ? NPC_NOW_FIELDS : OTHER_NPC_NOW_FIELDS;
      activeNowFields.forEach(function (f) {
        const v = cVals[f.key] && String(cVals[f.key]).trim();
        if (v) itemLines.push('  ・' + f.label + '：' + v +
          (f.key === 'thought' ? '（僅他本人知道）'
            : (f.key === 'secret' ? '（未公開，除非認知欄另有註明，否則他人不知）' : '')));
      });
      if (itemLines.length) {
        charLines.push('■ ' + c.name + (c.romanceable ? '［可攻略］' : '') + '\n' + itemLines.join('\n'));
      }
    });
    if (charLines.length) {
      lines.push('【各角色狀態與認知】（以下是內部狀態，不是公開資訊；沒被看見、沒被聽見的事，場上其他人不知道）\n' + charLines.join('\n'));
    }
  }

  const sum = state.storySummary;
  if (sum && Array.isArray(sum.batches) && sum.batches.some(function (b) {
    return b && b.sections && Object.keys(b.sections).some(function (k) { return String(b.sections[k] || '').trim(); });
  })) {
    const completedBatches = sum.batches.filter(function (b) {
      return b && b.sections && Object.keys(b.sections).some(function (k) { return String(b.sections[k] || '').trim(); });
    });
    function latestSection(key) {
      for (let i = completedBatches.length - 1; i >= 0; i--) {
        const s = completedBatches[i].sections && completedBatches[i].sections[key];
        if (s && String(s).trim()) return String(s);
      }
      return '';
    }
    lines.push('【長期劇情摘要】（給 AI 的前情提要；各角色只記得自己當時在場或被告知的事）');
    const latestEngine = latestSection('engine');
    if (latestEngine) lines.push('■ 一、故事引擎（最新）\n' + latestEngine);
    const allTl = sum.batches.map(function (b) {
      return b.sections && b.sections.timeline ? '（' + b.label + (b.compressed ? '・已精簡' : '') + '）\n' + b.sections.timeline : '';
    }).filter(Boolean).join('\n\n');
    if (allTl) lines.push('■ 二、時間線\n' + allTl);
    const allEv = sum.batches.map(function (b) {
      return b.sections && b.sections.events ? '（' + b.label + '）\n' + b.sections.events : '';
    }).filter(Boolean).join('\n\n');
    if (allEv) lines.push('■ 三、事件與轉折\n' + allEv);
    const latestCharacters = latestSection('characters');
    const latestUnresolved = latestSection('unresolved');
    const latestPlayer = latestSection('player');
    if (latestCharacters) lines.push('■ 四、人物與資訊（最新）\n' + latestCharacters);
    if (latestUnresolved) lines.push('■ 五、未完與物件（最新）\n' + latestUnresolved);
    if (latestPlayer) lines.push('■ 六、玩家已設定／已表態\n' + latestPlayer);
  } else if (sum && sum.lastUpdatedRound > 0 && Array.isArray(sum.sections)) {
    const filled = sum.sections.filter(function (s) { return s && s.content && s.content.trim(); });
    if (filled.length) {
      lines.push('【長期劇情摘要】（給 AI 的前情提要；各角色只記得自己當時在場或被告知的事）');
      filled.forEach(function (s) {
        lines.push(s.title + '\n' + s.content.trim());
      });
    }
  }

  // 世界書（關鍵字／常駐／深度）已整合到 evaluateWorldbooks()，避免重複注入。

  lines.push('【知情範圍】以上對話裡的私訊、群組訊息與「私密小號」貼文，只有當事人與該群組成員知道；沒被列為知情者的角色，不得得知、引用或影射。');

  lines.push(
    state.showPov
      ? '【本回視角設定】開啟：務必輸出 <pov title="【角色名視角】">...</pov>（寫法見【男主視角】：寫他用「他」、提到玩家一律寫「你」）。' +
        ((Array.isArray(state.activeProtagonistIds) && state.activeProtagonistIds.length > 1)
          ? '本局有多位可攻略角色；只輸出本回在場、有互動或接收到與玩家相關新資訊的角色，每位一組 <pov>。'
          : '')
      : '【本回視角設定】關閉：請勿輸出 <pov> 標籤。'
  );

  return lines.join('\n');
}

/* 玩家給 AI 的額外指示：放在最後一則訊息（動態狀態之後、玩家行動之前），
   分成「每輪持續」與「僅此一回」兩塊，絕不混進玩家本回行動。 */
function buildAiNoteInstruction(entries) {
  const list = (Array.isArray(entries) ? entries : []).filter(function (e) {
    return e && String(e.text || '').trim();
  });
  if (!list.length) return '';
  function block(title, mode) {
    const rows = list.filter(function (e) {
      return (e.mode === 'always') === (mode === 'always');
    });
    if (!rows.length) return '';
    return title + '\n' + rows.map(function (e) {
      return '- ' + String(e.text).trim().replace(/\r?\n/g, ' ');
    }).join('\n');
  }
  const parts = [
    block('【給 AI 的持續指示（每輪都生效）】', 'always'),
    block('【給 AI 的本輪指示（僅此一回）】', 'once')
  ].filter(Boolean);
  return parts.join('\n\n') + '\n' +
    '（以上是玩家給你的後設指示，不是主角的台詞、行動或內心。請照著調整敘事，但不要把它寫成主角已說過或已做過的事。）';
}

/* 世界書分兩堆：
   ・常駐／自動條目（每回都一樣）→ 留在 system，讓整份系統提示詞保持不變、吃得到快取。
   ・關鍵字條目（每回可能不同）→ 搬到最後一則訊息，避免它們把後面的內容全部擠歪。 */
function splitWorldbookGroups(wb) {
  const groups = wb || {};
  function pick(list, wantKeyword) {
    return (Array.isArray(list) ? list : []).filter(function (en) {
      if (!en) return false;
      return (en.strategy === 'keyword') === wantKeyword;
    });
  }
  return {
    staticGroups: {
      system_top: pick(groups.system_top, false),
      before_char: pick(groups.before_char, false),
      after_char: pick(groups.after_char, false),
      at_depth: []
    },
    dynamicEntries: [].concat(
      pick(groups.system_top, true),
      pick(groups.before_char, true),
      pick(groups.after_char, true)
    )
  };
}

/* 快取檢查：比對「這次送出的系統提示詞」和上一回是否一字不差。
   在瀏覽器 console 會看到 [AIRP 快取檢查]；顯示「相同」才代表吃得到前綴快取。 */
let lastSystemPromptForCache = '';
function logSystemCacheCheck(systemText) {
  try {
    const same = lastSystemPromptForCache === systemText;
    console.log('[AIRP 快取檢查] 系統提示詞 ' + (same ? '與上一回相同 ✅' : '與上一回不同 ❌') +
      '（' + String(systemText).length + ' 字）');
    lastSystemPromptForCache = systemText;
  } catch (e) { /* 忽略除錯輸出失敗 */ }
}

/* 組合完整 messages：靜態 System（含四位置世界書）＋ 最近 20 回歷史 ＋ 深度注入 ＋ 動態狀態與玩家最新行動 */
function buildMessages(newUserText, aiNoteEntries) {
  const wb = evaluateWorldbooks(newUserText);
  const split = splitWorldbookGroups(wb);
  const systemText = buildSystemPrompt(split.staticGroups);
  logSystemCacheCheck(systemText);
  const msgs = [{ role: 'system', content: systemText }];
  const recent = (state.turns || []).slice(-HISTORY_TURNS);

  function postAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/[\r\n]+/g, ' ');
  }

  recent.forEach(function (t) {
    if (t.playerChoice && t.playerChoice.text) {
      msgs.push({ role: 'user', content: t.playerChoice.text });
    }
    const turnParts = [];
    (t.blocks || []).forEach(function (b) {
      if (!b) return;
      if (b.type === 'text' && b.content) {
        turnParts.push(b.content);
      } else if (b.type === 'chat' && Array.isArray(b.messages) && b.messages.length) {
        const chatLines = b.messages.map(function (m) {
          return msgName(m) + (m.meta ? '（' + m.meta + '）' : '') + '：' + (m.text || '');
        }).join('\n');
        turnParts.push('<chat channel="' + (b.channel || '訊息紀錄') + '"' + (b.timeLabel ? ' time="' + b.timeLabel + '"' : '') + '>\n' + chatLines + '\n</chat>');
      } else if (b.type === 'post') {
        const cmLines = (b.comments || []).map(function (c) {
          return (c.user || '路人') + (c.time ? '（' + c.time + '）' : '') + '：' + (c.text || '');
        }).join('\n');
        const statsLine = Array.isArray(b.stats) ? b.stats.join(',') : '';
        turnParts.push(
          '<post app="' + postAttr(b.app || 'X') + '" author="' + postAttr(b.author || '匿名') + '"' +
          (b.handle ? ' handle="' + postAttr(b.handle) + '"' : '') +
          (b.time ? ' time="' + postAttr(b.time) + '"' : '') +
          (b.isPrivate ? ' private="true"' : '') +
          (b.media ? ' media="' + postAttr(b.media) + '"' : '') +
          (statsLine ? ' stats="' + postAttr(statsLine) + '"' : '') + '>\n' +
          (b.text || '') + (cmLines ? '\n---\n' + cmLines : '') + '\n</post>'
        );
      }
    });
    if (state.showPov) {
      getTurnPovs(t).forEach(function (p) {
        if (!p || !Array.isArray(p.paragraphs) || !p.paragraphs.length) return;
        const m = getMember(p.charId);
        const title = p.title || (m ? '【' + m.shortName + '視角】' : '【男主視角】');
        turnParts.push('<pov title="' + postAttr(title) + '">\n' + p.paragraphs.join('\n\n') + '\n</pov>');
      });
    }
    if (turnParts.length) {
      msgs.push({ role: 'assistant', content: turnParts.join('\n\n') });
    }
  });

  const activeScriptForGuard = ensureScriptSchema(getScript(state.activeScriptId));
  const hasUnsetCharStats = getScriptCharacters(activeScriptForGuard, false).some(function (c) {
    if (!c || c.isPlayer) return false;
    const cVals = (state.charNow && state.charNow[c.id]) || {};
    return getNpcCustomFields(activeScriptForGuard, c).some(function (f) {
      if (!f || f.type !== 'number') return false;
      const v = cVals[String(f.key || '').trim()];
      return v === undefined || v === null || v === '';
    });
  });
  const charNowGuard = hasUnsetCharStats
    ? '（有變動必寫；本回登場或互動的角色若仍有「待推算」數值，請於 <char_now> 依目前關係補填合理數字，例：好感度: 35）'
    : '（有變動才寫）';
  const formatGuard = [
    '【本回輸出順序與防走鐘快檢】',
    '1. 輸出順序（缺一算錯）：<plan> 四點規劃 → <meta> → <narrative> → <pov>（' + (state.showPov ? '視角開啟，務必輸出' : '本局視角關閉，不要輸出') + '）→ <choices>（正好四行 A–D，每行是一個行動或說話意圖的短描述）→ <now>／<char_now>' + charNowGuard + '。',
    '2. 格式底線：標籤外不寫說明或程式碼框；正文不放日期、地點標題或選項；<meta> 的 time 固定用「M月D日 星期X HH:MM」（24小時制，不寫年份，同局不換格式）。',
    '3. 文風與紅線（長對話防走鐘）：全程台灣繁體口語（禁簡體字、錯引號與信息／視頻／質量／立馬等中國用語）；旁白禁書面套語與油膩詞；禁叫「信宏／尚翊」兩字；正文與 <pov> 裡寫他用「他」、提到玩家一律寫「你」；不代操大決定、嚴守認知邊界；結尾停在具體動作或台詞，不問「你會怎麼做」。'
  ].join('\n');

  // 最後一則訊息的順序：背景補充 → 動態狀態 → 玩家指示 → 玩家行動＋檢查
  const tail = [];
  if (split.dynamicEntries.length) {
    tail.push('【背景補充／觸發設定】（以下只是這一回命中的背景資料，不是玩家說出口的話、做出來的動作，也不是他的念頭。）\n' + formatWbList(split.dynamicEntries));
  }
  tail.push(buildDynamicContext(newUserText));
  const aiNoteInstruction = buildAiNoteInstruction(aiNoteEntries);
  if (aiNoteInstruction) tail.push(aiNoteInstruction);
  tail.push('=== 玩家本回行動 ===\n' + newUserText);
  tail.push(formatGuard);

  msgs.push({ role: 'user', content: tail.join('\n\n') });

  // 確保歷史第一則非 system 訊息是 user，並合併相鄰同角色訊息（避免嚴格 API 拒收）
  if (msgs.length > 1 && msgs[1].role === 'assistant') {
    msgs.splice(1, 0, { role: 'user', content: '（開始故事）' });
  }
  for (let i = 2; i < msgs.length; ) {
    if (msgs[i].role === msgs[i - 1].role && msgs[i].role !== 'system') {
      msgs[i - 1].content += '\n\n' + msgs[i].content;
      msgs.splice(i, 1);
    } else {
      i++;
    }
  }

  // [位置 4] 聊天記錄裡（深度）：依 depth 由小到大插入，避免位移
  if (wb.at_depth && wb.at_depth.length) {
    const byDepth = {};
    wb.at_depth.forEach(function (en) {
      const d = Math.max(0, Math.min(20, Math.round(Number(en.depth) || 0)));
      if (!byDepth[d]) byDepth[d] = [];
      byDepth[d].push(en);
    });
    const baseLen = msgs.length;
    Object.keys(byDepth)
      .map(Number)
      .sort(function (a, b) { return a - b; })
      .forEach(function (d) {
        const text = formatWbList(byDepth[d]);
        if (!text) return;
        if (d === 0 && msgs.length && msgs[msgs.length - 1].role === 'user') {
          msgs[msgs.length - 1].content += '\n\n【世界書補充】\n' + text;
        } else {
          const idx = Math.max(1, baseLen - d);
          msgs.splice(idx, 0, { role: 'system', content: '【世界書補充】\n' + text });
        }
      });
  }

  return msgs;
}

/* 依發送者名稱配對 state.characters（支援簡稱如「怪獸」「瑪莎」與「你」） */
function matchCharacterByName(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const pool = getScriptCharacters(getActiveScriptObj(), false);
  if (clean === '你' || clean === '我') {
    return pool.find(function (c) { return c.isPlayer; }) || null;
  }
  const exact = pool.find(function (c) { return c.name === clean; });
  if (exact) return exact;
  const cleanId = clean.replace(/^@/, '').toLowerCase();
  const member = MAYDAY_MEMBERS.find(function (m) {
    const realName = m.fullName ? m.fullName.replace(/[（(][^）)]*[）)]/g, '').trim() : '';
    return m.shortName === clean ||
      m.fullName === clean ||
      (realName && realName === clean) ||
      (m.socialId && m.socialId.toLowerCase() === cleanId) ||
      (m.nicknames && m.nicknames.some(function (n) {
        return n === clean || n.toLowerCase() === cleanId;
      }));
  });
  if (member) {
    return pool.find(function (c) { return c.id === member.id; }) || null;
  }
  if (clean.length < 2) return null;
  return pool.find(function (c) { return !c.isPlayer && c.name && c.name.indexOf(clean) >= 0; }) || null;
}

function parsePostCommentsText(raw) {
  const comments = [];
  String(raw || '').split(/\r?\n/).forEach(function (line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    const m = trimmed.match(/^([^:：\(（]{1,28})(?:[\(（]([^\)）]{1,16})[\)）])?\s*[:：]\s*(.+)$/);
    if (m) {
      comments.push({ user: m[1].trim(), time: (m[2] || '').trim(), text: m[3].trim() });
    } else if (comments.length) {
      comments[comments.length - 1].text += '\n' + trimmed;
    }
  });
  return comments;
}

/* 從一段標籤屬性文字裡讀出某個屬性的值（例：title="…"／charId="…"）
   解析 <pov>、<chat>、<post>、<cast_adapt> 都共用這一份（稽核 DUP-04） */
function readAttr(str, name) {
  const m = String(str || '').match(new RegExp(name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i'));
  return m ? (m[1] != null ? m[1] : m[2]).trim() : '';
}

function parseNarrativeBlocks(narrativeText) {
  const blocks = [];
  const tagRe = /<(chat|post)(?:\s+([^>]*))?>([\s\S]*?)<\/\1>/gi;
  let lastIdx = 0;
  let match;

  function pushParagraphs(chunk) {
    String(chunk || '').split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean)
      .forEach(function (p) { blocks.push({ type: 'text', content: p }); });
  }

  while ((match = tagRe.exec(narrativeText)) !== null) {
    pushParagraphs(narrativeText.slice(lastIdx, match.index));
    const kind = match[1].toLowerCase();
    const attrs = match[2] || '';
    const inner = match[3] || '';

    if (kind === 'chat') {
      const chName = readAttr(attrs, 'channel');
      const tmVal = readAttr(attrs, 'time');
      const messages = [];
      inner.split(/\r?\n/).forEach(function (line) {
        const trimmed = line.trim();
        if (!trimmed) return;
        const tsMatch = trimmed.match(/^\[?(\d{1,2}:\d{2})(?::\d{2})?\]?\s+(.+)$/);
        const leadingTs = tsMatch ? tsMatch[1] : '';
        const noTs = tsMatch ? tsMatch[2] : trimmed;
        const sep = noTs.match(/^([^:：\(（]{1,24})(?:[\(（]([^\)）]{1,24})[\)）])?\s*[:：]\s*(.+)$/);
        if (sep) {
          let senderRaw = sep[1].trim();
          let metaRaw = leadingTs;
          const parenVal = (sep[2] || '').trim();
          if (parenVal) {
            if (/(?:\d{1,2}:\d{2}|已讀|未讀|Read|AM|PM|上午|下午|凌晨|晚上|早上)/i.test(parenVal)) {
              metaRaw = parenVal;
            } else {
              senderRaw += '（' + parenVal + '）';
            }
          }
          const metaNorm = metaRaw
            ? metaRaw.replace(/已讀\s+(\d+)/g, '已讀$1').replace(/^(\d{1,2}:\d{2})\s+(已讀\d*)$/, '$2 $1').trim()
            : '';
          const ch = matchCharacterByName(senderRaw);
          const msgObj = { characterId: ch ? ch.id : '', sender: ch ? ch.name : senderRaw, text: sep[3].trim() };
          if (metaNorm) msgObj.meta = metaNorm;
          messages.push(msgObj);
        } else if (messages.length) {
          messages[messages.length - 1].text += '\n' + trimmed;
        }
      });
      if (messages.length) {
        const chatBlock = { type: 'chat', channel: chName || '訊息紀錄', messages: messages };
        if (tmVal) chatBlock.timeLabel = tmVal;
        blocks.push(chatBlock);
      }
    } else if (kind === 'post') {
      const parts = inner.split(/\r?\n\s*---+\s*\r?\n/);
      const bodyText = String(parts[0] || '').trim();
      const comments = parts.length > 1 ? parsePostCommentsText(parts.slice(1).join('\n')) : [];
      const statsRaw = readAttr(attrs, 'stats');
      const stats = statsRaw ? statsRaw.split(/[,，]/).map(function (s) { return s.trim(); }) : [];
      const media = readAttr(attrs, 'media');
      if (bodyText || media) {
        blocks.push({
          type: 'post',
          app: readAttr(attrs, 'app') || 'X',
          author: readAttr(attrs, 'author') || '匿名',
          handle: readAttr(attrs, 'handle'),
          time: readAttr(attrs, 'time'),
          isPrivate: /^true|1|yes$/i.test(readAttr(attrs, 'private')),
          media: media,
          stats: stats,
          text: bodyText,
          comments: comments
        });
      }
    }
    lastIdx = tagRe.lastIndex;
  }

  pushParagraphs(narrativeText.slice(lastIdx));
  return blocks;
}

/* 解析 AI 回覆的 XML 標籤，若格式缺漏則安全降級為純正文 */
/* AI 回話的標籤清單（稽核 DUP-02：集中成一份）
   新增或改名標籤時要一起改：這裡、buildSystemPrompt 的【嚴格輸出格式】、
   buildDynamicContext 的【格式提醒】、buildMessages 的 formatGuard。
   解析時「剝除標籤」一律走 stripTagBlocks()，不要各處手寫清單。 */
const AI_TAGS = ['plan', 'meta', 'narrative', 'pov', 'choices', 'now', 'char_now', 'cast_adapt'];

/* 把指定標籤的整段內容（<tag ...>…</tag>）從文字裡剝掉 */
function stripTagBlocks(text, tags) {
  let out = String(text || '');
  (Array.isArray(tags) ? tags : [tags]).forEach(function (tag) {
    if (!tag) return;
    out = out.replace(new RegExp('<' + tag + '(?:\\s[^>]*)?>[\\s\\S]*?<\\/' + tag + '>', 'gi'), '');
  });
  return out;
}

/* 取出 <plan>…</plan> 並整段剝掉，確保它永遠不會混進正文。
   模型若漏寫 </plan>，就把 <plan> 之後、下一個已知標籤之前的內容當成計畫，
   這樣就算它忘了閉合，也不會把思考漏到玩家眼前。 */
function extractPlanBlock(text) {
  const src = String(text || '');
  const paired = /<plan(?:\s[^>]*)?>([\s\S]*?)<\/plan>/i.exec(src);
  let plan = paired ? paired[1].trim() : '';
  let rest = src.replace(/<plan(?:\s[^>]*)?>[\s\S]*?<\/plan>/gi, '');
  const open = /<plan(?:\s[^>]*)?>([\s\S]*)$/i.exec(rest);
  if (open) {
    const inner = open[1];
    const nextTag = /<\s*(meta|narrative|pov|choices|now|char_now|cast_adapt)\b/i.exec(inner);
    const head = nextTag ? inner.slice(0, nextTag.index) : inner;
    plan = (plan ? plan + '\n' : '') + head.trim();
    rest = rest.slice(0, open.index) + (nextTag ? inner.slice(nextTag.index) : '');
  }
  return { plan: plan.trim(), text: rest };
}

function parseAIResponse(rawText) {
  let text = String(rawText || '').trim();
  // 有些模型會用全形角括號；先轉成半形，後面才抓得到標籤
  text = text.replace(/[＜﹤]/g, '<').replace(/[＞﹥]/g, '>');
  const fence = text.match(/^```(?:xml)?\s*\n([\s\S]*?)\n```\s*$/i);
  if (fence) text = fence[1].trim();
  text = stripTagBlocks(text, 'cast_adapt').trim();

  // <plan>：先抓出來再整段剝掉（含漏寫 </plan> 的容錯），確保它不會混進正文
  const planRes = extractPlanBlock(text);
  text = planRes.text.trim();
  try { window.__AIRP_LAST_PLAN = planRes.plan; } catch (e) { /* 除錯用，失敗不影響 */ }

  const out = {
    plan: planRes.plan,
    meta: {},
    blocks: [],
    povTitle: '',
    pov: [],
    povs: [],
    choices: [],
    nowUpdates: {},
    charNowUpdates: {},
    newNpcs: []
  };

  // 1. <meta>
  const metaMatch = text.match(/<meta(?:\s[^>]*)?>([\s\S]*?)<\/meta>/i);
  if (metaMatch) {
    metaMatch[1].split(/\r?\n/).forEach(function (line) {
      const m = line.trim().match(/^(time|location|timeNote|時間|地點)\s*[:：]\s*(.+)$/i);
      if (!m) return;
      const k = m[1].toLowerCase();
      const v = m[2].trim();
      if (k === 'time' || k === '時間') out.meta.time = v;
      else if (k === 'location' || k === '地點') out.meta.location = v;
      else if (k === 'timenote') out.meta.timeNote = v;
    });
  }

  // 2. <pov>：可多個，每個角色一組
  const povRe = /<pov(?:\s+([^>]*))?>([\s\S]*?)<\/pov>/gi;
  let povMatch;
  while ((povMatch = povRe.exec(text))) {
    const attrs = povMatch[1] || '';
    const body = povMatch[2].trim();
    if (!body) continue;
    const rawCharId = readAttr(attrs, 'charId');
    const rawTitle = readAttr(attrs, 'title');
    const matchedId = getMember(rawCharId) ? rawCharId : (inferMemberIdFromTitle(rawTitle) || inferMemberIdFromTitle(rawCharId) || rawCharId);
    const matchedMember = getMember(matchedId);
    out.povs.push({
      charId: matchedId,
      title: matchedMember ? ('【' + matchedMember.shortName + '視角】') : (rawTitle || '【角色視角】'),
      paragraphs: body.split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean)
    });
  }
  if (out.povs.length) {
    out.povTitle = out.povs[0].title;
    out.pov = out.povs[0].paragraphs;
  }

  // 3. <choices>
  const choicesMatch = text.match(/<choices(?:\s+[^>]*)?>([\s\S]*?)<\/choices>/i);
  if (choicesMatch) {
    choicesMatch[1].split(/\r?\n/).forEach(function (line) {
      const m = line.trim().match(/^[\-•・*]?\s*([A-DＡ-Ｄ])\s*[\.．、:：\)）]?\s*(.+)$/i);
      if (!m) return;
      const rawKey = m[1].toUpperCase();
      const key = rawKey.replace(/[Ａ-Ｄ]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
      });
      out.choices.push({ key: key, text: m[2].trim() });
    });
  }

  // 4. <now>
  const matchStatField = function (list, rawKey) {
    const k1 = String(rawKey || '').trim();
    if (!k1) return null;
    const exact = list.find(function (f) { return String(f.key || '').trim() === k1; });
    if (exact) return exact;
    const norm1 = k1.replace(/[（(][^）)]*[）)]\s*$/, '').replace(/\s+/g, '');
    if (!norm1) return null;
    return list.find(function (f) {
      return String(f.key || '').trim().replace(/\s+/g, '') === norm1;
    }) || null;
  };
  const parseFieldVal = function (fieldDef, rawVal) {
    if (fieldDef.type === 'number') {
      const arrowParts = String(rawVal || '').split(/(?:→|->|=>|變為|改為)/);
      const targetStr = arrowParts.length > 1 ? arrowParts[arrowParts.length - 1] : String(rawVal || '');
      const numMatch = targetStr.match(/-?\d+(?:\.\d+)?/) || String(rawVal || '').match(/-?\d+(?:\.\d+)?/);
      if (!numMatch) return { ok: false };
      let num = Number(numMatch[0]);
      if (!fieldDef.noEnd) {
        if (fieldDef.startVal !== '' && fieldDef.startVal != null && !isNaN(Number(fieldDef.startVal))) {
          num = Math.max(Number(fieldDef.startVal), num);
        }
        if (fieldDef.endVal !== '' && fieldDef.endVal != null && !isNaN(Number(fieldDef.endVal))) {
          num = Math.min(Number(fieldDef.endVal), num);
        }
      }
      return { ok: true, value: num };
    }
    return { ok: true, value: rawVal };
  };
  const nowMatch = text.match(/<now>([\s\S]*?)<\/now>/i);
  if (nowMatch) {
    const script = ensureScriptSchema(getScript(state.activeScriptId));
    const fields = getGlobalNowFields(script);
    const nonPlayerChars = getScriptCharacters(script, false).filter(function (c) { return !c.isPlayer; });
    const romanceChars = nonPlayerChars.filter(function (c) { return c.romanceable; });
    const fallbackChar = romanceChars.length === 1 ? romanceChars[0] : (nonPlayerChars.length === 1 ? nonPlayerChars[0] : null);
    const fallbackFields = fallbackChar ? getNpcCustomFields(script, fallbackChar) : [];
    nowMatch[1].split(/\r?\n/).forEach(function (line) {
      const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
      const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
      if (!m) return;
      const key = m[1].trim();
      const rawVal = m[2].trim();
      const fieldDef = matchStatField(fields, key);
      if (fieldDef) {
        const parsedVal = parseFieldVal(fieldDef, rawVal);
        if (parsedVal.ok) out.nowUpdates[String(fieldDef.key || '').trim()] = parsedVal.value;
        return;
      }
      // 防呆備援：若 AI 誤將單一攻略對象的個人數值寫進 <now>，自動歸回該角色
      if (fallbackChar && fallbackFields.length) {
        const cf = matchStatField(fallbackFields, key);
        if (cf) {
          const parsedVal = parseFieldVal(cf, rawVal);
          if (parsedVal.ok) {
            if (!out.charNowUpdates[fallbackChar.id]) out.charNowUpdates[fallbackChar.id] = {};
            out.charNowUpdates[fallbackChar.id][String(cf.key || '').trim()] = parsedVal.value;
          }
        }
      }
    });
  }

  // 4.5 <char_now name="...">
  const activeScript = ensureScriptSchema(getScript(state.activeScriptId));
  const ignoredNewNames = {
    '無': 1, '无': 1, '無變動': 1, '略': 1, '角色名稱': 1, '角色名': 1, '新角色名': 1,
    '旁白': 1, '系統': 1, '大家': 1, '眾人': 1, '路人': 1, '店員': 1, '司機': 1, '服務生': 1
  };
  const charNowRe = /<char_now\s+[^>]*name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/char_now>/gi;
  let cnMatch;
  while ((cnMatch = charNowRe.exec(text)) !== null) {
    const rawName = cnMatch[1].trim();
    if (!rawName) continue;
    const ch = matchCharacterByName(rawName);
    if (!ch) {
      // 未在名單裡的新角色：過濾無效佔位字、功能性／路人稱呼（如店員、司機、助理、陳老闆）與本劇本已停用的五月天成員
      const isGenericMinorNpc = function (n) {
        if (/^(?:某|陌生|神秘|不知名|男|女|年輕|中年|老)/.test(n) && n.length <= 5) return true;
        if (/(?:路人|陌生人|店員|司機|助理|秘書|工讀生|實習生|服務生|服務員|外送員|櫃檯|櫃姐|保全|警衛|工作人員|場務|音控|燈光師|攝影師|造型師|化妝師|記者|粉絲|歌迷|觀眾|群眾|乘客|顧客|客人|房東|鄰居|警員|警察|護理師|護士|醫生|醫師|藥師|廚師|酒保|調酒師|門衛)/.test(n)) return true;
        if (n.length <= 4 && /(?:老闆娘|老闆|經理|主管|主任|先生|小姐|女士|太太|阿姨|阿伯|大叔|大哥|大姊|大姐|師傅|總監|社長|部長|科長|組長)$/.test(n)) return true;
        return false;
      };
      if (rawName.length > 24 || ignoredNewNames[rawName] || isGenericMinorNpc(rawName)) continue;
      const cleanId = rawName.replace(/^@/, '').toLowerCase();
      const isMaydayMember = MAYDAY_MEMBERS.some(function (m) {
        return m.shortName === rawName || m.fullName === rawName ||
          (m.socialId && m.socialId.toLowerCase() === cleanId) ||
          (m.nicknames && m.nicknames.indexOf(rawName) >= 0);
      });
      if (isMaydayMember) continue;

      let draft = out.newNpcs.find(function (n) { return n.name === rawName; });
      if (!draft) {
        draft = { name: rawName, role: '', age: '', relation: '', appearance: '', personality: '', charNow: {} };
        out.newNpcs.push(draft);
      }
      cnMatch[2].split(/\r?\n/).forEach(function (line) {
        const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
        const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
        if (!m) return;
        const label = m[1].trim();
        const val = m[2].trim();
        if (!val) return;
        if (label === '身分' || label === '身份' || label === '職業' || label === '角色') {
          draft.role = val;
        } else if (label === '年齡') {
          draft.age = val;
        } else if (label.indexOf('外貌') >= 0 || label.indexOf('長相') >= 0) {
          draft.appearance = val;
        } else if (label.indexOf('性格') >= 0 || label.indexOf('個性') >= 0) {
          draft.personality = val;
        } else {
          const nf = OTHER_NPC_NOW_FIELDS.find(function (x) { return x.label === label || x.label.indexOf(label) >= 0; });
          if (nf) {
            draft.charNow[nf.key] = val;
            if (nf.key === 'relation' && !draft.relation) draft.relation = val;
          }
        }
      });
      continue;
    }
    if (ch.isPlayer) {
      const pUpdates = {};
      cnMatch[2].split(/\r?\n/).forEach(function (line) {
        const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
        const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
        if (m && m[1].indexOf('處境') >= 0) pUpdates.situation = m[2].trim();
      });
      if (Object.keys(pUpdates).length) {
        out.charNowUpdates[ch.id] = Object.assign(out.charNowUpdates[ch.id] || {}, pUpdates);
      }
      continue;
    }
    const customFields = getNpcCustomFields(activeScript, ch);
    const allowedNowFields = ch.tier === 'important' ? NPC_NOW_FIELDS : OTHER_NPC_NOW_FIELDS;
    const updates = {};
    cnMatch[2].split(/\r?\n/).forEach(function (line) {
      const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
      const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
      if (!m) return;
      const label = m[1].trim();
      const val = m[2].trim();
      const cf = matchStatField(customFields, label);
      if (cf) {
        const parsedVal = parseFieldVal(cf, val);
        if (parsedVal.ok) updates[String(cf.key || '').trim()] = parsedVal.value;
        return;
      }
      const nf = allowedNowFields.find(function (x) { return x.label === label || x.label.indexOf(label) >= 0; });
      if (nf) updates[nf.key] = val;
    });
    if (Object.keys(updates).length) {
      out.charNowUpdates[ch.id] = Object.assign(out.charNowUpdates[ch.id] || {}, updates);
    }
  }

  // 5. <narrative>（容忍開頭屬性與未閉合標籤；若模型漏掉標籤，剝除其他已知標籤後降級為純正文，不把原始 XML 漏進劇情）
  const narMatch = text.match(/<narrative(?:\s[^>]*)?>([\s\S]*?)<\/narrative>/i);
  if (narMatch) {
    out.blocks = parseNarrativeBlocks(narMatch[1]);
  } else {
    const unclosedNar = /<narrative(?:\s[^>]*)?>([\s\S]*)$/i.exec(text);
    if (unclosedNar) {
      const inner = unclosedNar[1];
      const nextTag = /<\s*(meta|pov|choices|now|char_now|cast_adapt|plan)\b/i.exec(inner);
      const narBody = (nextTag ? inner.slice(0, nextTag.index) : inner).trim();
      out.blocks = narBody ? parseNarrativeBlocks(narBody) : [];
    } else {
      const fallback = stripTagBlocks(text, AI_TAGS).trim();
      out.blocks = fallback ? parseNarrativeBlocks(fallback) : [];
    }
  }

  return out;
}
async function fetchModelList() {
  if (state.isFetchingModels) return;
  let target;
  try {
    // 讀的是「正在編輯」的那一張；沒有開編輯面板時才退回使用中的那一張
    target = resolveApiTarget(editProfile());
  } catch (err) {
    showToast(err.message || '尚未設定 API 來源');
    return;
  }
  if (!target.baseUrl) { showToast('請先填寫 Base URL'); return; }
  if (!target.apiKey) { showToast('請先填寫 API Key'); return; }

  state.isFetchingModels = true;
  state.modelPickOpen = false;
  state.modelQuery = '';
  render();

  try {
    const data = await apiRequest('/models', { method: 'GET', timeoutMs: API_TIMEOUT_MS, profile: target.profile });
    const list = Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []));
    const ids = list.map(function (item) {
      if (typeof item === 'string') return item;
      if (!item) return '';
      return item.id || item.name || item.model || '';
    }).map(function (s) { return String(s).replace(/^models\//, '').trim(); }).filter(Boolean);
    const unique = ids.filter(function (id, i) { return ids.indexOf(id) === i; }).sort();
    state.modelList = unique;
    state.modelListFor = target.profile.id;
    state.modelQuery = '';
    // 讀完直接打開下拉清單（只有超過 10 個才用下拉；10 個以內走下面的標籤排法）
    state.modelPickOpen = unique.length > 10;
    if (!unique.length) showToast('讀取成功，但這個服務沒有回傳任何模型');
    else showToast('已讀取 ' + unique.length + ' 個模型，點選即可套用');
  } catch (err) {
    if (err && err.timeout) showToast('讀取模型逾時，請稍後再試');
    else showToast('讀取模型失敗：' + (err.message || err));
  } finally {
    state.isFetchingModels = false;
    render();
    if (state.modelPickOpen) focusModelSearch();
  }
}

async function testApiConnection(profile) {
  const pid = profile && profile.id ? profile.id : '';
  if (state.apiTest && state.apiTest.profileId === pid && state.apiTest.status === 'testing') return;
  state.apiTest = { profileId: pid, status: 'testing', text: '正在測試 API 連線…' };
  render();
  try {
    const result = await callLLM([{ role: 'user', content: 'Hi, reply with OK only.' }], null, null, profile);
    if (state.apiTest && state.apiTest.profileId === pid) {
      state.apiTest = {
        profileId: pid,
        status: 'ok',
        text: '連線成功！回覆：' + result.content.slice(0, 30) + (result.reasoning ? '（含思考內容）' : '')
      };
      render();
    }
  } catch (err) {
    if (state.apiTest && state.apiTest.profileId === pid) {
      state.apiTest = {
        profileId: pid,
        status: 'err',
        text: '連線失敗：' + (err.message || err)
      };
      render();
    }
  }
}

function clipProfileText(v, max) {
  const s = String(v || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (s.length <= max) return s;
  let cut = s.slice(0, max);
  const lastPunc = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf('，'));
  if (lastPunc > max * 0.55) cut = cut.slice(0, lastPunc + 1);
  return cut + '…';
}

function formatInitContext(ini, script, includeMeta, opts) {
  const lite = !!(opts && opts.lite);
  const lines = [];
  lines.push('・劇本：' + script.title);
  if (includeMeta) {
    if (script.shortDesc) lines.push('・劇本簡介：' + script.shortDesc);
    if (!lite) {
      const longDesc = Array.isArray(script.longDesc) ? script.longDesc.join('\n') : (script.longDesc ? String(script.longDesc) : '');
      if (longDesc.trim()) lines.push('・劇本背景：' + longDesc.trim());
    }
    const profileFields = lite
      ? [
          { key: 'appearance', label: '外貌與氣質', max: 90 },
          { key: 'personality', label: '性格核心', max: 160 },
          { key: 'speech', label: '說話風格', max: 90 },
          { key: 'habits', label: '生活習慣', max: 90 },
          { key: 'background', label: '背景與現況', max: 150 }
        ]
      : CHAR_PROFILE_FIELDS.map(function (f) { return { key: f.key, label: f.label, max: 0 }; });
    const protagProfiles = (ini.protagonistIds || []).map((id) => {
      const c = getMergedChar(script, id) || getBaseChar(id);
      if (!c) return '';
      const details = profileFields.map((f) => {
        const raw = c.profile && c.profile[f.key] && String(c.profile[f.key]).trim();
        if (!raw) return '';
        const v = lite ? clipProfileText(raw, f.max) : raw;
        return v ? '  - ' + f.label + '：' + v : '';
      }).filter(Boolean);
      return '■ ' + c.name + (c.role ? '（' + c.role + '）' : '') + (details.length ? '\n' + details.join('\n') : '');
    }).filter(Boolean);
    if (protagProfiles.length) lines.push((lite ? '【本局主角摘要】' : '【本局主角檔案】') + '\n' + protagProfiles.join('\n'));
  }

  lines.push('・本局主角：' + formatProtagonistNames(ini.protagonistIds));
  lines.push('・內心視角：' + (ini.povEnabled ? '開啟' : '關閉'));
  lines.push('・五月天其他團員出場頻率：' + (ini.bandFreq || '偶爾出現'));

  const p3Lines = (script.p3Fields || []).map((f) => {
    const v = resolveInitFieldValueWithNote(f, ini.p3Answers, ini.p3Custom, ini.p3Note);
    return v ? '  - ' + f.label + '：' + v : '';
  }).filter(Boolean);
  if (p3Lines.length) lines.push('【玩家資料】\n' + p3Lines.join('\n'));

  const p4Lines = (script.p4Fields || []).map((f) => {
    const v = resolveInitFieldValueWithNote(f, ini.p4Answers, ini.p4Custom, ini.p4Note);
    return v ? '  - ' + f.label + '：' + v : '';
  }).filter(Boolean);
  if (p4Lines.length) lines.push('【故事設定】\n' + p4Lines.join('\n'));

  const p5 = ini.p5 || {};
  if (p5.avoid) lines.push('・雷區（絕對避免）：' + p5.avoid);
  if (p5.expect) lines.push('・特別期待：' + p5.expect);
  if (p5.extra) lines.push('・其他補充：' + p5.extra);

  const s2Lines = (ini.stage2Questions || []).map((q, i) => {
    const finalAns = resolveInitFieldValueWithNote(q, ini.stage2Answers, ini.stage2Custom, ini.stage2Note);
    return finalAns ? '  - Q' + (i + 1) + ' ' + q.text + ' → ' + finalAns : '';
  }).filter(Boolean);
  if (s2Lines.length) lines.push('【你們之間（第二階段回答）】\n' + s2Lines.join('\n'));

  const nick = (function () {
    const base = ini.nickname === '自定義'
      ? (String(ini.nicknameCustom || '').trim() || '自定義')
      : (ini.nickname || '');
    if (ini.nickname === '自定義') return base;
    const note = String(ini.nicknameNote || '').trim();
    if (note) return base ? base + '（補充：' + note + '）' : note;
    return base || String(ini.nicknameCustom || '').trim();
  })();
  if (nick) lines.push('・玩家對他的稱呼：' + nick);
  return lines.join('\n');
}

async function generateStage2() {
  const ini = state.init;
  const script = ensureScriptSchema(getScript(ini.scriptId));
  const seq = (ini.stage2Seq || 0) + 1;
  // 已經有題目時是「重新生成」：留在原頁顯示載入，失敗也保留舊題目
  const regen = !!(ini.stage2Questions && ini.stage2Questions.length);
  ini.stage2Seq = seq;
  ini.stage2Loading = true;
  ini.stage2Error = '';
  ini.staleNotice = '';
  ini.transitError = '';
  ini.transitActive = !regen;
  ini.transitTarget = 'stage2';
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  activeGenAbort = genCtrl;
  lastGenAborted = false;
  acquireScreenWakeLock();
  render(true);
  if (!regen) startStreamPreview('init');

  const stage2SimPrompt = (script.systemPrompt || '').trim() || '（本模擬器沒有額外 System Prompt；請依玩家第一頁設定判斷類型。）';
  const stage2PlayerSetup = formatInitContext(ini, script, true);

  const stage2System = stage2Template
    .split('{{SIMULATOR_SYSTEM_PROMPT}}').join(stage2SimPrompt)
    .split('{{PLAYER_SETUP}}').join(stage2PlayerSetup);

  const prompt = [
    { role: 'system', content: stage2System },
    { role: 'user', content: '請生成第二頁「你們之間」的 3–5 道動態補充題。' }
  ];

  try {
    const res = await callLLM(prompt, null, regen ? null : onStreamDelta, null, genCtrl ? genCtrl.signal : null);
    if (seq !== (ini.stage2Seq || 0)) return;
    const raw = res.content;
    const cMatch = raw.match(/<contradiction>([\s\S]*?)<\/contradiction>/i);
    const contradiction = cMatch ? cMatch[1].trim() : '';

    const qs = [];
    const qRe = /<q\s+[^>]*text\s*=\s*["']([^"']+)["'](?:[^>]*sub\s*=\s*["']([^"']*)["'])?[^>]*>([\s\S]*?)<\/q>/gi;
    let m;
    let idx = 0;
    while ((m = qRe.exec(raw)) !== null) {
      const opts = [];
      m[3].split(/\r?\n/).forEach((line) => {
        const clean = line.trim().replace(/^(?:[-•・\*]|[A-E][\.\、:：\)\s]+)\s*/i, '').trim();
        if (clean && clean !== '隨機' && clean !== '自定義') {
          opts.push({ text: clean });
        }
      });
      if (opts.length) {
        qs.push({ id: 'q_' + (++idx), text: m[1].trim(), sub: (m[2] || '').trim(), options: opts });
      }
    }
    if (!qs.length) throw new Error('題目解析格式異常，請點擊重新生成');
    ini.stage2Contradiction = contradiction;
    ini.stage2Answers = {};
    ini.stage2Custom = {};
    ini.stage2Note = {};
    ini.stage2Questions = qs;
    ini.stage2Error = '';
    ini.stage = 2;
    ini.transitActive = false;
  } catch (err) {
    if (seq === (ini.stage2Seq || 0)) {
      if (err && err.aborted) {
        ini.transitError = '';
        ini.transitActive = false;
        showToast('已取消生成');
      } else {
        const msg = err.message || String(err);
        if (regen) ini.stage2Error = msg;
        else ini.transitError = msg;
      }
    }
  } finally {
    stopStreamPreviewTimers();
    if (activeGenAbort === genCtrl) activeGenAbort = null;
    if (seq === (ini.stage2Seq || 0)) ini.stage2Loading = false;
    releaseScreenWakeLock();
    render(true);
  }
}

async function generateStage3(adjustNote) {
  const ini = state.init;
  const script = ensureScriptSchema(getScript(ini.scriptId));
  const seq = (ini.stage3Seq || 0) + 1;
  // 已經有世界觀時是「重新生成」：留在原頁顯示載入，失敗也保留舊內容
  const regen = !!(ini.stage3World || '').trim();
  ini.stage3Seq = seq;
  ini.stage3Loading = true;
  ini.stage3Error = '';
  ini.staleNotice = '';
  ini.lastAdjustNote = adjustNote || '';
  ini.transitError = '';
  ini.transitActive = !regen;
  ini.transitTarget = 'stage3';
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  activeGenAbort = genCtrl;
  lastGenAborted = false;
  acquireScreenWakeLock();
  render(true);
  if (!regen) startStreamPreview('init');

  const stage3SimPrompt = (script.systemPrompt || '').trim() || '（本模擬器沒有額外 System Prompt；請依玩家前兩頁設定判斷類型。）';
  const stage3PlayerSetup = formatInitContext(ini, script, true, { lite: true });
  const stage3System = stage3Template
    .split('{{SIMULATOR_SYSTEM_PROMPT}}').join(stage3SimPrompt)
    .split('{{PLAYER_SETUP}}').join(stage3PlayerSetup);

  const prompt = [
    { role: 'system', content: stage3System },
    {
      role: 'user',
      content: '請生成這一局的 <engine> 與 <world>。' +
        (adjustNote ? '\n\n【玩家要求調整】\n' + adjustNote : '')
    }
  ];

  try {
    const res = await callLLM(prompt, null, regen ? null : onStreamDelta, null, genCtrl ? genCtrl.signal : null);
    if (seq !== (ini.stage3Seq || 0)) return;
    const raw = res.content;
    const eMatch = raw.match(/<engine>([\s\S]*?)<\/engine>/i);
    const wMatch = raw.match(/<world>([\s\S]*?)<\/world>/i);
    const nextEngine = eMatch ? eMatch[1].trim() : '';
    const nextWorld = wMatch ? wMatch[1].trim() : raw.replace(/<engine>[\s\S]*?<\/engine>/gi, '').trim();
    if (!nextWorld) throw new Error('未能取得世界觀定調內容，請重試');
    ini.stage3Engine = nextEngine;
    ini.stage3World = nextWorld;
    ini.stage3Error = '';
    if (adjustNote) {
      ini.showAdjustBox = false;
      ini.adjustText = '';
    }
    ini.stage = 3;
    ini.transitActive = false;
  } catch (err) {
    if (seq === (ini.stage3Seq || 0)) {
      if (err && err.aborted) {
        ini.transitError = '';
        ini.transitActive = false;
        showToast('已取消生成');
      } else {
        const msg = err.message || String(err);
        if (regen) ini.stage3Error = msg;
        else ini.transitError = msg;
      }
    }
  } finally {
    stopStreamPreviewTimers();
    if (activeGenAbort === genCtrl) activeGenAbort = null;
    if (seq === (ini.stage3Seq || 0)) ini.stage3Loading = false;
    releaseScreenWakeLock();
    render(true);
  }
}

/* ---------- AI 世界觀適配（獨立小請求） ---------- */
function getWorldbookTypeInfo(book) {
  const entries = (book && Array.isArray(book.entries)) ? book.entries.filter(function (e) { return e && e.enabled !== false; }) : [];
  let hasConstant = false;
  let hasKeyword = false;
  let hasAuto = false;
  entries.forEach(function (e) {
    const st = String(e.strategy || 'keyword').toLowerCase();
    if (st === 'constant') hasConstant = true;
    else if (st === 'auto') hasAuto = true;
    else hasKeyword = true;
  });
  let typeLabel = '關鍵字';
  if (hasConstant && (hasKeyword || hasAuto)) typeLabel = '常駐＋關鍵字';
  else if (hasConstant) typeLabel = '常駐';
  else if (hasAuto && !hasKeyword) typeLabel = '開場判定';
  return { hasConstant: hasConstant, hasKeyword: hasKeyword, hasAuto: hasAuto, typeLabel: typeLabel };
}

function getAdaptCandidateWorldbooks(script, protagIds) {
  const scId = script && script.id ? script.id : state.activeScriptId;
  const pIds = Array.isArray(protagIds) ? protagIds : (state.activeProtagonistIds || []);
  return (state.worldbooks || []).filter(function (b) {
    if (!b || !Array.isArray(b.entries)) return false;
    if (b.globalOnly) return false;
    return true;
  }).map(function (b) {
    const info = getWorldbookTypeInfo(b);
    const desc = String(b.description || '').trim() ||
      (b.entries || []).slice(0, 3).map(function (e) { return e && e.title ? e.title : ''; }).filter(Boolean).join('、');
    let defaultOn = true;
    let defaultOffReason = '';
    if (b.requireProtag && pIds.indexOf(b.requireProtag) < 0) {
      defaultOn = false;
      const pm = getMember(b.requireProtag);
      defaultOffReason = '僅限攻略「' + (pm ? pm.shortName : b.requireProtag) + '」，本局預設關閉';
    } else if (b.requireScript && b.requireScript !== scId) {
      defaultOn = false;
      const reqSc = (state.scripts || []).find(function (s) { return s && s.id === b.requireScript; });
      defaultOffReason = '僅限「' + ((reqSc && reqSc.title) || '其他劇本') + '」，本局預設關閉';
    } else if (!b.requireScript && b.enabled === false) {
      defaultOn = false;
      defaultOffReason = '全域世界書已關閉，本局預設關閉';
    }
    return {
      id: b.id,
      title: b.title || b.id,
      description: desc.slice(0, 120),
      hasConstant: info.hasConstant,
      typeLabel: info.typeLabel,
      defaultOn: defaultOn,
      defaultOffReason: defaultOffReason
    };
  });
}

function parseWorldbookCheck(raw, candidateIds) {
  const text = String(raw || '');
  let jsonStr = '';
  const tagMatch = text.match(/<worldbook_check>([\s\S]*?)<\/worldbook_check>/i);
  if (tagMatch) {
    jsonStr = tagMatch[1].trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  } else {
    const keyMatch = text.match(/"worldbook_check"\s*:\s*(\[[\s\S]*?\])/i);
    if (keyMatch) jsonStr = keyMatch[1].trim();
  }
  if (!jsonStr) return { ok: false, map: {} };
  try {
    const arr = JSON.parse(jsonStr);
    if (!Array.isArray(arr)) return { ok: false, map: {} };
    const map = {};
    arr.forEach(function (item) {
      if (!item || typeof item !== 'object' || !item.id) return;
      const id = String(item.id).trim();
      if (Array.isArray(candidateIds) && candidateIds.length && candidateIds.indexOf(id) < 0) return;
      map[id] = {
        id: id,
        recommended_enabled: item.recommended_enabled !== false,
        reason: String(item.reason || '').trim()
      };
    });
    return { ok: Object.keys(map).length > 0, map: map };
  } catch (e) {
    return { ok: false, map: {} };
  }
}

function parseCastAdaptXml(raw) {
  const text = String(raw || '');
  const m = text.match(/<cast_adapt\s+([^>]*)>([\s\S]*?)<\/cast_adapt>/i);
  if (!m) return null;
  let verdict = readAttr(m[1], 'verdict').toLowerCase();
  if (verdict !== 'keep' && verdict !== 'adapt' && verdict !== 'translate') verdict = 'adapt';
  const reason = readAttr(m[1], 'reason') || '已完成世界觀角色適配';

  const allowedIds = MAYDAY_MEMBERS.map(function (x) { return x.id; });
  const chars = {};
  const charRe = /<char\s+([^>]*?)\/?>(?:<\/char>)?/gi;
  let cm;
  while ((cm = charRe.exec(m[2])) !== null) {
    const cid = readAttr(cm[1], 'id');
    if (allowedIds.indexOf(cid) < 0) continue; // 嚴禁新增第 6 位成員
    chars[cid] = {
      role: readAttr(cm[1], 'role'),
      age: readAttr(cm[1], 'age'),
      relation: readAttr(cm[1], 'relation'),
      appearance_add: readAttr(cm[1], 'appearance_add'),
      background: readAttr(cm[1], 'background')
    };
  }
  return { verdict: verdict, reason: reason, chars: chars };
}

function parsePlayerProfileXml(raw) {
  const text = String(raw || '');
  const m = text.match(/<player_profile\b[^>]*>([\s\S]*?)<\/player_profile>/i);
  if (!m) return null;
  const body = m[1];
  const emptyRe = /^(?:[（(]?(?:留空|無|無特別指定|未提及|未指定|未填|暫無|略|沒有)[）)]?|N\/A|-|—|－)$/i;
  function readField(tag) {
    const fm = body.match(new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
    if (!fm) return '';
    const v = fm[1].trim();
    return emptyRe.test(v) ? '' : v;
  }
  return {
    name: readField('name'),
    role: readField('role'),
    age: readField('age'),
    profile: {
      appearance: readField('appearance'),
      personality: readField('personality'),
      speech: readField('speech'),
      habits: readField('habits'),
      background: readField('background')
    }
  };
}

async function runCastAdapt(script, playerSetupText, opts) {
  const sc = script || getActiveScriptObj();
  if (!sc) return { ok: false, error: '找不到劇本' };
  const cast = ensureScriptCast(sc);
  const protagIds = (opts && Array.isArray(opts.protagIds)) ? opts.protagIds : (state.activeProtagonistIds || []);
  const candidateWbs = getAdaptCandidateWorldbooks(sc, protagIds);
  const activeCandidateWbs = candidateWbs.filter(function (w) { return w.defaultOn; });
  const candidateWbIds = activeCandidateWbs.map(function (w) { return w.id; });

  const baseInfo = MAYDAY_MEMBERS.map(function (m) {
    const b = getBaseChar(m.id);
    const def = ORIGINAL_MAYDAY_DEFAULTS[m.id] || {};
    return '■ id="' + m.id + '"｜名字：' + m.fullName +
      '\n  原版身分：' + (def.role || '') +
      '\n  外貌特徵（不可改）：' + clipProfileText(b && b.profile && b.profile.appearance, 80) +
      '\n  性格（不可改）：' + clipProfileText(b && b.profile && b.profile.personality, 80) +
      '\n  原版背景：' + clipProfileText(def.background, 90);
  }).join('\n');

  const wbListText = activeCandidateWbs.length
    ? activeCandidateWbs.map(function (w) {
        return '- id="' + w.id + '"｜名稱：' + w.title + '（' + w.typeLabel + '）｜摘要：' + (w.description || '無');
      }).join('\n')
    : '（無已啟用的世界書）';

  const sysPrompt =
    '你是互動式文字模擬器的「世界觀角色與世界書適配器」。請閱讀劇本世界觀、固定 5 位角色本體、玩家開局設定，以及目前系統啟用的世界書清單，同時完成三件事：\n' +
    '一、判斷原本的「現代台灣・五月天・樂團」角色設定能否直接帶入此世界，並產出 <cast_adapt>。\n' +
    '二、逐一檢查清單中的世界書是否與本劇本世界觀相容，產出 <worldbook_check>。\n' +
    '三、將【玩家開局設定】裡關於女主（玩家本人）的資訊分門別類整理進對應欄位，產出 <player_profile>。\n\n' +
    '【三種判定 verdict】\n' +
    '- keep：現代台灣、樂團、青春日常 → 沿用原版。\n' +
    '- adapt：霍格華茲、架空、歷史、科幻等 → 保留不可變項，改寫可變項。\n' +
    '- translate：世界裡沒有現代樂團／吉他等概念（如修仙、中世紀、純魔法學院）→ 連職業手感都要轉譯（例如吉他手改為手指厚繭、對韻律或咒文節奏敏感），不可留空。\n\n' +
    '【角色適配鐵律】\n' +
    '1. 不可變：名字、臉、外貌特徵（如狼尾、身形）、性格、說話方式；並保留 5 人彼此是多年好兄弟的羈絆。\n' +
    '2. 名字不隨世界觀改，只給對應世界觀的稱號／身分（例：葛萊分多六年級・阿信）。\n' +
    '3. 可變（你負責改寫）：role（身分／職業／所屬）、relation（與玩家的關係）、appearance_add（此世界追加的服飾或外貌細節，例如巫師袍、舊傷，不可覆蓋本體髮型）、background（此世界的經歷與背景）。\n' +
    '4. 玩家開局設定裡已明確指定的身分、學院、與誰的關係優先於你的判定；你只補玩家沒寫的部分。\n' +
    '5. 絕對不得新增第 6 位成員，只針對以下 5 個 id 輸出。\n' +
    '6. 即使判定為 keep，也必須輸出 <cast_adapt verdict="keep" reason="..."> 區塊。\n\n' +
    '【世界書適配原則】\n' +
    '1. 針對清單裡每一本世界書輸出判斷，id 必須完全照抄清單，不可自創。\n' +
    '2. 敘事功法、語言規範、寫作風格類世界書不受世界觀影響，建議維持啟用（recommended_enabled: true）。\n' +
    '3. 綁定「現代台灣、五月天樂團、練團室、巡演、台北日常」的世界書（如五月天世界書、五月天素材），若本劇本為非現實世界觀（adapt 或 translate），請建議關閉（recommended_enabled: false），並用一句簡短白話說明衝突原因。\n' +
    '4. 角色書與戀愛書若僅提供人物核心性格與互動習慣，通常建議維持啟用；若有明顯世界觀衝突可於 reason 簡短提醒。\n\n' +
    '【女主檔案整理原則（<player_profile>）】\n' +
    '1. 只整理【玩家開局設定】裡玩家已經填寫或明確提到的女主資訊，忠實保留原意、精簡歸類，**不要替玩家亂編沒提到的外貌、性格、口頭禪或經歷**。\n' +
    '2. 沒提到的欄位直接留空（標籤內不寫任何字，不要寫「無」「未提及」）。\n' +
    '3. 若玩家填了許多不完全對應前幾欄的個人資訊（例如特殊身分、過去經歷、家庭、現況、與世界觀相關的設定），請整理收進 <background>。\n\n' +
    '【嚴格輸出格式（只輸出這三個區塊，不要其他文字）】\n' +
    '<cast_adapt verdict="keep|adapt|translate" reason="一句話說明判定結果">\n' +
    '  <char id="char_ashin" role="…" relation="…" appearance_add="…" background="…" />\n' +
    '  <char id="char_monster" role="…" relation="…" appearance_add="…" background="…" />\n' +
    '  <char id="char_stone" role="…" relation="…" appearance_add="…" background="…" />\n' +
    '  <char id="char_masa" role="…" relation="…" appearance_add="…" background="…" />\n' +
    '  <char id="char_ming" role="…" relation="…" appearance_add="…" background="…" />\n' +
    '</cast_adapt>\n' +
    '<worldbook_check>\n' +
    '[\n' +
    '  {"id": "世界書id", "recommended_enabled": true, "reason": "一句簡短適配說明"}\n' +
    ']\n' +
    '</worldbook_check>\n' +
    '<player_profile>\n' +
    '<name></name>\n' +
    '<role></role>\n' +
    '<age></age>\n' +
    '<appearance></appearance>\n' +
    '<personality></personality>\n' +
    '<speech></speech>\n' +
    '<habits></habits>\n' +
    '<background></background>\n' +
    '</player_profile>';

  const userPrompt =
    '【劇本世界觀】\n標題：' + sc.title + '\n簡介：' + (sc.shortDesc || '') +
    '\n規則摘要：' + String(sc.systemPrompt || '').slice(0, 2200) +
    '\n\n【固定 5 位本體】\n' + baseInfo +
    '\n\n【目前系統已啟用的世界書清單】\n' + wbListText +
    '\n\n【玩家開局設定（優先遵守）】\n' + (playerSetupText || '（無額外指定）');

  try {
    const res = await callLLM([
      { role: 'system', content: sysPrompt },
      { role: 'user', content: userPrompt }
    ], null, (opts && opts.onDelta) || null, null, (opts && opts.signal) || null);
    const parsed = parseCastAdaptXml(res.content);
    if (!parsed) throw new Error('無法解析 <cast_adapt> 區塊');
    const wbParsed = parseWorldbookCheck(res.content, candidateWbIds);
    const playerParsed = parsePlayerProfileXml(res.content);

    let changedCount = 0;
    MAYDAY_MEMBERS.forEach(function (m) {
      const target = cast.members[m.id];
      const def = ORIGINAL_MAYDAY_DEFAULTS[m.id] || {};
      const ch = parsed.chars[m.id];
      if (!target) return;
      target.age = '';
      if (parsed.verdict === 'keep') {
        target.role = (ch && ch.role) || def.role || target.role;
        target.background = (ch && ch.background) || def.background || target.background;
        if (ch && ch.relation) target.relation = ch.relation;
        if (ch && ch.appearance_add) target.appearance_add = ch.appearance_add;
      } else if (ch) {
        if (ch.role) target.role = ch.role;
        if (ch.relation) target.relation = ch.relation;
        if (ch.appearance_add) target.appearance_add = ch.appearance_add;
        if (ch.background) target.background = ch.background;
        changedCount++;
      }
    });

    if (playerParsed && cast.player) {
      const cp = cast.player;
      if (playerParsed.name && (!cp.name || cp.name === '你')) cp.name = playerParsed.name;
      if (playerParsed.role) cp.role = playerParsed.role;
      if (playerParsed.age) cp.age = playerParsed.age;
      if (!cp.profile || typeof cp.profile !== 'object') {
        cp.profile = { appearance: '', personality: '', speech: '', habits: '', background: '' };
      }
      ['appearance', 'personality', 'speech', 'habits', 'background'].forEach(function (k) {
        if (playerParsed.profile && playerParsed.profile[k]) {
          cp.profile[k] = playerParsed.profile[k];
        }
      });
    }

    cast.adaptMeta = {
      verdict: parsed.verdict,
      reason: parsed.reason,
      changedCount: changedCount,
      updatedAt: Date.now()
    };
    saveSoon();
    return { ok: true, meta: cast.adaptMeta, wbCheck: wbParsed.map, wbCheckOk: wbParsed.ok };
  } catch (err) {
    if (err && err.aborted) {
      return { ok: false, aborted: true, meta: cast.adaptMeta, wbCheck: {}, wbCheckOk: false };
    }
    // 解析或連線失敗 → 只記錄失敗，不動任何成員設定
    // （以前這裡會把五位成員整組洗回原版並存檔，一次網路打嗝就把劇本設定清掉）
    cast.adaptMeta = {
      verdict: (cast.adaptMeta && cast.adaptMeta.verdict) ? cast.adaptMeta.verdict : 'keep',
      reason: '適配失敗，成員設定維持原樣（可重新適配）：' + ((err && err.message) || String(err)),
      error: true,
      updatedAt: Date.now()
    };
    saveSoon();
    return { ok: false, error: (err && err.message) || String(err), meta: cast.adaptMeta, wbCheck: {}, wbCheckOk: false };
  }
}

function applyAdaptWbCheckToInit(ini, script, protagIds, adaptRes) {
  const candidates = getAdaptCandidateWorldbooks(script, protagIds);
  const checkMap = (adaptRes && adaptRes.wbCheck && typeof adaptRes.wbCheck === 'object') ? adaptRes.wbCheck : {};
  const enabledMap = {};
  candidates.forEach(function (w) {
    if (!w.defaultOn) {
      enabledMap[w.id] = false;
      return;
    }
    const rec = checkMap[w.id];
    enabledMap[w.id] = rec ? (rec.recommended_enabled !== false) : true;
  });
  ini.adaptWbCheck = checkMap;
  ini.adaptWbEnabled = enabledMap;
  ini.adaptWbCheckOk = !!(adaptRes && adaptRes.wbCheckOk);
}

/* 開場前確認畫面（在 renderInitView 裡當 ini.adaptConfirmOpen 為 true 時顯示） */
function renderInitAdaptConfirm(script, ini) {
  const cast = ensureScriptCast(script);
  const meta = cast.adaptMeta || { verdict: 'keep', reason: '' };
  const verdictLabel = meta.verdict === 'keep' ? '沿用原版（keep）' : (meta.verdict === 'translate' ? '深度轉譯（translate）' : '世界觀改寫（adapt）');
  const protagIds = clone(ini.protagonistIds || []).filter(function (id) { return !isLockedProtag(id); });
  const expandedMap = (ini.adaptExpandedChars && typeof ini.adaptExpandedChars === 'object') ? ini.adaptExpandedChars : {};
  const allExpanded = !!expandedMap.char_player && MAYDAY_MEMBERS.every(function (m) { return !!expandedMap[m.id]; });

  // 世界書適配清單：預設啟用的排前面（其中「AI 建議關閉」與「含常駐條目」優先），預設關閉的排後面
  const wbCandidates = getAdaptCandidateWorldbooks(script, protagIds);
  const wbCheck = (ini.adaptWbCheck && typeof ini.adaptWbCheck === 'object') ? ini.adaptWbCheck : {};
  const wbEnabled = (ini.adaptWbEnabled && typeof ini.adaptWbEnabled === 'object') ? ini.adaptWbEnabled : {};
  const sortedWbs = wbCandidates.slice().sort(function (a, b) {
    const aDef = a.defaultOn ? 1 : 0;
    const bDef = b.defaultOn ? 1 : 0;
    if (aDef !== bDef) return bDef - aDef;
    if (a.defaultOn) {
      const aRecOff = wbCheck[a.id] && wbCheck[a.id].recommended_enabled === false ? 1 : 0;
      const bRecOff = wbCheck[b.id] && wbCheck[b.id].recommended_enabled === false ? 1 : 0;
      if (aRecOff !== bRecOff) return bRecOff - aRecOff;
      const aConst = a.hasConstant ? 1 : 0;
      const bConst = b.hasConstant ? 1 : 0;
      if (aConst !== bConst) return bConst - aConst;
    }
    return 0;
  });
  const wbEnabledCount = sortedWbs.filter(function (w) {
    return typeof wbEnabled[w.id] === 'boolean' ? wbEnabled[w.id] : !!w.defaultOn;
  }).length;
  const wbRecOffCount = sortedWbs.filter(function (w) {
    return w.defaultOn && wbCheck[w.id] && wbCheck[w.id].recommended_enabled === false;
  }).length;

  const wbSectionHtml = sortedWbs.length ? (
    '<div class="card adapt-wb-card">' +
      '<div class="adapt-section-head">' +
        '<div>' +
          '<h3 style="font-size:14.5px">✦ 世界書適配確認</h3>' +
          '<div class="hint">' +
            (ini.adaptWbCheckOk === false
              ? '未取得 AI 世界書建議，已維持本局預設開關；你仍可依本局世界觀手動切換。'
              : ('僅套用於這個新存檔，不會改動全域世界書設定（已啟用 ' + wbEnabledCount + '／' + sortedWbs.length + ' 本' + (wbRecOffCount ? '・AI 建議關閉 ' + wbRecOffCount + ' 本' : '') + '）。')) +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="adapt-wb-list">' +
        sortedWbs.map(function (w) {
          const rec = wbCheck[w.id];
          const isRecOff = !!(w.defaultOn && rec && rec.recommended_enabled === false);
          const isOn = typeof wbEnabled[w.id] === 'boolean' ? wbEnabled[w.id] : !!w.defaultOn;
          const reasonText = !w.defaultOn
            ? (w.defaultOffReason + (w.description ? ' · ' + w.description : ''))
            : ((rec && rec.reason)
                ? rec.reason
                : (w.description || '依本局世界觀需求決定是否啟用。'));
          return '<div class="adapt-wb-row' + (isOn ? '' : ' is-off') + '">' +
            '<div class="adapt-wb-info">' +
              '<div class="adapt-wb-title-row">' +
                '<strong class="adapt-wb-name">' + esc(w.title) + '</strong>' +
                '<span class="adapt-wb-type' + (w.hasConstant ? ' is-const' : '') + '">' + esc(w.typeLabel) + '</span>' +
                (!w.defaultOn ? '<span class="adapt-wb-type">預設關閉</span>' : '') +
                (isRecOff ? '<span class="adapt-wb-warn">AI 建議關閉</span>' : '') +
              '</div>' +
              '<div class="adapt-wb-reason">' + esc(reasonText) + '</div>' +
            '</div>' +
            '<div class="adapt-wb-ctrl">' +
              '<span class="tiny muted">本劇本啟用</span>' +
              '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="init-adapt-toggle-wb" data-id="' + esc(w.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '"></button>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>'
  ) : '';

  return '<div class="card" style="gap:10px">' +
    '<div class="row between">' +
      '<div><h3 style="font-size:15.5px">✦ 角色世界觀適配確認</h3><div class="hint">確認或微調本局世界書、女主檔案與 5 位成員的設定，確認後立即生成第一回。</div></div>' +
      '<span class="adapt-badge">' + esc(verdictLabel) + '</span>' +
    '</div>' +
    '<div class="init-quote" style="font-size:12.5px">' + esc(meta.reason) + '</div>' +
    '<div class="grid2">' +
      '<button class="btn" data-act="init-adapt-rerun"' + (ini.adaptLoading ? ' disabled' : '') + '>' + icon('rotate') + '<span>重新適配</span></button>' +
      '<button class="btn" data-act="init-adapt-reset">' + icon('book') + '<span>一鍵帶入原版五月天</span></button>' +
    '</div>' +
  '</div>' +

  wbSectionHtml +

  '<div class="adapt-section-head adapt-cast-head">' +
    '<div><h3 style="font-size:14.5px">✦ 角色設定確認</h3><div class="hint">點擊角色列可展開微調細節（預設收合）。</div></div>' +
    '<button type="button" class="btn adapt-expand-all-btn" data-act="init-adapt-toggle-all">' +
      icon(allExpanded ? 'chevronUp' : 'chevronDown') +
      '<span>' + (allExpanded ? '全部收合' : '全部展開') + '</span>' +
    '</button>' +
  '</div>' +

  '<div class="stack">' +
    (function () {
      const p = cast.player;
      const pOpen = !!expandedMap.char_player;
      const pRoleVal = p.role === '玩家本人' ? '' : (p.role || '');
      const pPreview = [pRoleVal, p.age].filter(Boolean).join('・') || '點擊展開查看／微調女主檔案';
      return '<div class="card adapt-char-card' + (pOpen ? ' is-open' : '') + '">' +
        '<div class="adapt-char-head" data-act="init-adapt-toggle-char" data-id="char_player" role="button" tabindex="0" aria-expanded="' + (pOpen ? 'true' : 'false') + '">' +
          '<div class="adapt-char-id">' +
            '<span class="cast-dot" style="background:var(--bright)"></span>' +
            '<div class="adapt-char-meta">' +
              '<div class="row" style="gap:6px"><strong class="adapt-char-name">' + esc(p.name || '你') + '</strong><span class="player-tag">本劇本女主</span></div>' +
              '<div class="adapt-char-preview">' + esc(pPreview) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="adapt-char-right">' +
            '<span class="adapt-char-chevron">' + icon(pOpen ? 'chevronUp' : 'chevronDown') + '</span>' +
          '</div>' +
        '</div>' +
        (pOpen ? (
          '<div class="adapt-char-body">' +
            '<input class="input" data-cast-bind="player.name" placeholder="本劇本女主名字" value="' + esc(p.name || '你') + '">' +
            '<input class="input" data-cast-bind="player.role" placeholder="身分／職業（選填）" value="' + esc(pRoleVal) + '">' +
            '<input class="input" data-cast-bind="player.age" placeholder="年齡（選填，例：25歲）" value="' + esc(p.age || '') + '">' +
            CHAR_PROFILE_FIELDS.map(function (f) {
              return '<div class="field"><label class="label">' + esc(f.label) + '</label>' +
                '<textarea class="textarea" rows="2" data-cast-bind="player.profile.' + f.key + '" placeholder="' + esc(f.placeholder) + '">' + esc((p.profile && p.profile[f.key]) || '') + '</textarea></div>';
            }).join('') +
          '</div>'
        ) : '') +
      '</div>';
    })() +
    MAYDAY_MEMBERS.map(function (m) {
      const sub = cast.members[m.id];
      const isOpen = !!expandedMap[m.id];
      const previewText = (sub.role && String(sub.role).trim()) || '尚未填寫身分';
      return '<div class="card adapt-char-card' + (isOpen ? ' is-open' : '') + (sub.enabled === false ? ' is-disabled' : '') + '">' +
        '<div class="adapt-char-head" data-act="init-adapt-toggle-char" data-id="' + esc(m.id) + '" role="button" tabindex="0" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
          '<div class="adapt-char-id">' +
            '<span class="cast-dot" style="background:' + esc(m.color) + '"></span>' +
            '<div class="adapt-char-meta">' +
              '<strong class="adapt-char-name">' + esc(m.fullName) + '</strong>' +
              '<div class="adapt-char-preview">' + esc(previewText) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="adapt-char-right">' +
            '<span class="adapt-char-switch-wrap" data-act="cast-toggle-enabled" data-id="' + esc(m.id) + '">' +
              '<span class="tiny muted">本劇本登場</span>' +
              '<button type="button" class="switch ' + (sub.enabled ? 'on' : '') + '" data-act="cast-toggle-enabled" data-id="' + esc(m.id) + '" aria-pressed="' + (sub.enabled ? 'true' : 'false') + '"></button>' +
            '</span>' +
            '<span class="adapt-char-chevron">' + icon(isOpen ? 'chevronUp' : 'chevronDown') + '</span>' +
          '</div>' +
        '</div>' +
        (isOpen ? (
          '<div class="adapt-char-body">' +
            '<input class="input" data-cast-bind="members.' + esc(m.id) + '.role" placeholder="身分／職業" value="' + esc(sub.role || '') + '">' +
            '<input class="input" data-cast-bind="members.' + esc(m.id) + '.relation" placeholder="與你的關係" value="' + esc(sub.relation || '') + '">' +
            '<textarea class="textarea auto-grow compact-auto" rows="1" data-cast-bind="members.' + esc(m.id) + '.appearance_add" placeholder="外貌補充（選填，不覆蓋本體）">' + esc(sub.appearance_add || '') + '</textarea>' +
            '<textarea class="textarea" rows="2" data-cast-bind="members.' + esc(m.id) + '.background" placeholder="本劇本背景">' + esc(sub.background || '') + '</textarea>' +
          '</div>'
        ) : '') +
      '</div>';
    }).join('') +
  '</div>' +

  '<div class="init-footer-nav">' +
    '<button class="btn" data-act="init-adapt-back">' + icon('arrowLeft') + '<span>返回</span></button>' +
    '<button class="btn btn-primary grow" data-act="init-adapt-confirm"' + (state.isGenerating ? ' disabled' : '') + '>' + icon('play') + '<span>確認設定，開始第一回</span></button>' +
  '</div>';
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
    time: meta.time || state.meta.time,
    location: meta.location || state.meta.location,
    timeNote: meta.timeNote || '',
    playerChoice: o.playerChoice || null,
    isEditing: false,
    editBuffer: null,
    povCollapsed: false,
    activePovIdx: 0,
    povTitle: state.showPov ? (parsed.povTitle || '') : '',
    blocks: parsed.blocks.length ? parsed.blocks : [{ type: 'text', content: result.content }],
    povs: state.showPov ? (
      Array.isArray(parsed.povs) && parsed.povs.length
        ? parsed.povs
        : (Array.isArray(parsed.pov) && parsed.pov.length
            ? [{ charId: (state.activeProtagonistIds && state.activeProtagonistIds[0]) || '', title: parsed.povTitle || '', paragraphs: parsed.pov }]
            : [])
    ) : [],
    pov: state.showPov ? parsed.pov : [],
    reasoning: result.reasoning || '',
    reasoningCollapsed: true,
    plan: typeof parsed.plan === 'string' ? parsed.plan : '',
    model: result.model || '',
    lyric: pendingTurnLyric || pickRandomLyric()
  };
  // 只有「之後每一回」會帶這兩個（重骰時用來復原）
  if ('beforeSnap' in o) {
    rec.beforeSnap = o.beforeSnap;
    rec.availableChoices = o.availableChoices;
  }
  if (Array.isArray(o.aiNotes)) rec.aiNotes = o.aiNotes;
  return rec;
}

async function launchFirstTurn(opts) {
  if (state.isGenerating) return false;
  gameVisibleCount = GAME_TURN_INITIAL;
  gameScrollMemory = -1;
  pendingGameScrollRestore = true;
  const ini = state.init;
  const script = ensureScriptSchema(getScript(ini.scriptId));
  if (!script) {
    ini.transitError = '找不到劇本資料，請返回劇本列表重新開局。';
    render(true);
    return false;
  }

  // 開場前獨立小請求：先跑 AI 世界觀適配，給玩家確認後才生成第一回
  if (!(opts && opts.skipAdapt)) {
    const cast = ensureScriptCast(script);
    const protagIds = clone(ini.protagonistIds || []).filter(function (id) { return !isLockedProtag(id); });
    MAYDAY_MEMBERS.forEach(function (m) {
      if (!cast.members[m.id]) return;
      cast.members[m.id].romanceable = cast.members[m.id].enabled !== false && protagIds.indexOf(m.id) >= 0;
      if (cast.members[m.id].romanceable) cast.members[m.id].tier = 'important';
    });
    syncProtagIdsFromCast(script);
    ini.adaptLoading = true;
    ini.adaptConfirmOpen = false;
    ini.transitActive = true;
    ini.transitTarget = 'adapt';
    ini.transitError = '';
    const adaptCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
    activeGenAbort = adaptCtrl;
    lastGenAborted = false;
    acquireScreenWakeLock();
    render(true);
    startStreamPreview('init');

    const setupText = formatInitContext(ini, script, false) + (ini.stage3World ? '\n\n【世界觀定調】\n' + ini.stage3World : '');
    const nameFieldPre = (script.p3Fields || []).find((f) => f.id === 'f_name' || (f.label && f.label.indexOf('姓名') >= 0));
    const rawNamePre = nameFieldPre ? String(resolveInitFieldValue(nameFieldPre, ini.p3Answers, ini.p3Custom) || '').trim() : '';
    cast.player.name = (rawNamePre && rawNamePre !== '隨機' && rawNamePre !== '自定義') ? rawNamePre : '你';
    cast.player.role = '';
    cast.player.age = '';
    cast.player.profile = { appearance: '', personality: '', speech: '', habits: '', background: '' };
    let adaptRes;
    try {
      adaptRes = await runCastAdapt(script, setupText, {
        protagIds: protagIds,
        onDelta: onStreamDelta,
        signal: adaptCtrl ? adaptCtrl.signal : null
      });
    } finally {
      stopStreamPreviewTimers();
      if (activeGenAbort === adaptCtrl) activeGenAbort = null;
      releaseScreenWakeLock();
    }
    if (adaptRes && adaptRes.aborted) {
      ini.adaptLoading = false;
      ini.transitActive = false;
      ini.transitError = '';
      showToast('已取消生成');
      render(true);
      return false;
    }
    applyAdaptWbCheckToInit(ini, script, protagIds, adaptRes);
    ini.adaptExpandedChars = {};

    ini.adaptLoading = false;
    ini.transitActive = false;
    ini.stage = 4;
    ini.adaptConfirmOpen = true;
    ini.adaptDone = true;
    if (state.init === ini) saveInitDraft();
    if (state.view === 'init' && state.init === ini) {
      render(true);
    } else {
      showToast('角色與世界書適配已完成，可從「重新開局」回到確認頁開始故事');
    }
    return true;
  }

  // 先完整快照，任何一步失敗都回到原本的局，不讓玩家平白失去進度
  const backup = {
    activeScriptId: state.activeScriptId,
    scripts: clone(state.scripts),
    nowValues: clone(state.nowValues || {}),
    charNow: clone(state.charNow || {}),
    meta: clone(state.meta || { time: '', location: '' }),
    nowState: clone(state.nowState || {}),
    wbAuto: clone(state.wbAuto || {}),
    worldbookOverrides: clone((state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {}),
    styleEnabledAt: clone((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
    storySummary: clone(state.storySummary),
    choices: clone(state.choices || []),
    selectedChoiceKeys: clone(state.selectedChoiceKeys || []),
    activeProtagonistIds: clone(state.activeProtagonistIds || []),
    showPov: state.showPov,
    storyEngine: state.storyEngine,
    initSummary: state.initSummary,
    runInitAnswers: state.runInitAnswers ? clone(state.runInitAnswers) : null,
    characters: clone(state.characters),
    simulatorTitle: state.simulatorTitle,
    turns: clone(state.turns || []),
    view: state.view,
    freeText: state.freeText || ''
  };
  const wasGameView = state.view === 'game';

  const cast = ensureScriptCast(script);
  const backupCastNpcs = clone(cast.npcs || []);
  activeRunSaveOverride = captureActiveRunSaveOverride();
  // 開全新一局時，清掉上一局由 AI 自動加入的配角，保留玩家手動建立的劇本固定 NPC
  cast.npcs = (cast.npcs || []).filter(function (n) { return !n || !n.autoAdded; });
  const initProtagIds = clone(ini.protagonistIds || []).filter(function (id) { return !isLockedProtag(id); });
  MAYDAY_MEMBERS.forEach(function (m) {
    if (!cast.members[m.id]) return;
    cast.members[m.id].romanceable = cast.members[m.id].enabled !== false && initProtagIds.indexOf(m.id) >= 0;
    if (cast.members[m.id].romanceable) cast.members[m.id].tier = 'important';
  });
  syncProtagIdsFromCast(script);
  ini.protagonistIds = clone(state.activeProtagonistIds || []);

  ini.adaptConfirmOpen = false;
  ini.transitActive = true;
  ini.transitTarget = 'turn1';
  ini.transitError = '';
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  activeGenAbort = genCtrl;
  lastGenAborted = false;
  state.isGenerating = true;
  state.unreadTurnRound = 0;
  acquireScreenWakeLock();
  pendingTurnLyric = state.lightTheme ? pickRandomLyric() : '';
  render(true);
  startStreamPreview('init');

  // 暫存套用新局設定（buildSystemPrompt / buildDynamicContext 會讀 state）
  state.activeScriptId = script.id;
  syncProtagIdsFromCast(script);
  state.nowValues = initNowValuesForScript(script);
  state.charNow = {};
  state.meta = { time: '', location: '' };
  state.nowState = { betweenUs: '', hisFocus: '', bandStatus: '', unresolved: '', worldStatus: '' };
  state.storySummary = clone(DEFAULTS.storySummary);
  state.choices = [];
  state.selectedChoiceKeys = [];
  syncProtagIdsFromCast(script);
  state.showPov = !!ini.povEnabled;
  state.storyEngine = ini.stage3Engine || '';
  state.initSummary = formatInitContext(ini, script) + (ini.stage3World ? '\n\n【世界觀定調】\n' + ini.stage3World : '');
  state.runInitAnswers = cleanInitSnapshot(ini);

  // 將本頁與全域不同的世界書開關寫入本局覆寫紀錄，不覆蓋全域世界書開關
  const nextOverrides = {};
  if (ini.adaptWbEnabled && typeof ini.adaptWbEnabled === 'object' && Object.keys(ini.adaptWbEnabled).length) {
    const wbCands = getAdaptCandidateWorldbooks(script, state.activeProtagonistIds);
    wbCands.forEach(function (w) {
      const bookObj = (state.worldbooks || []).find(function (b) { return b && b.id === w.id; });
      const defaultOn = bookObj ? isWorldbookDefaultOnForRun(bookObj) : true;
      const chosenOn = typeof ini.adaptWbEnabled[w.id] === 'boolean' ? ini.adaptWbEnabled[w.id] : defaultOn;
      if (chosenOn !== defaultOn) {
        nextOverrides[w.id] = chosenOn;
      }
    });
  }
  state.worldbookOverrides = nextOverrides;

  try { await resolveAutoEntries(state.initSummary, genCtrl ? genCtrl.signal : null); } catch (e) {}

  if (!(opts && opts.skipAdapt) || !String(cast.player.name || '').trim()) {
    cast.player.name = '你';
    const nameField = (script.p3Fields || []).find((f) => f.id === 'f_name' || (f.label && f.label.indexOf('姓名') >= 0));
    const rawName = nameField ? String(resolveInitFieldValue(nameField, ini.p3Answers, ini.p3Custom) || '').trim() : '';
    if (rawName && rawName !== '隨機' && rawName !== '自定義') cast.player.name = rawName;
  }

  state.simulatorTitle = buildSessionTitle(script.title, state.activeProtagonistIds);
  state.titleManual = false;
  state.turns = [];
  state.styleEnabledAt = {};

  try {
    const enabledNames = getScriptCharacters(script, false)
      .filter(function (c) { return !c.isPlayer; })
      .map(function (c) { return c.name + (c.role ? '（' + c.role + '）' : ''); })
      .join('、');
    const msgs = [
      { role: 'system', content: buildSystemPrompt() + '\n\n' + OPENING_GUIDE },
      {
        role: 'user',
        content: buildDynamicContext() +
          '\n\n=== 開局指令（第 1 回） ===\n' +
          '1. 直接開始「第 1 回」，依玩家設定的關係位置與世界觀定調自然切入場景，不要輸出角色確認表。\n' +
          '2. 務必完整填寫 <meta>（合理時間與地點；time 固定用「M月D日 星期X HH:MM」24小時制，如 9月13日 星期三 02:12，不寫年份）與 <now>（填寫所有本局全域狀態欄位，如世界動態、目前局勢／還懸著的事）。\n' +
          '3. 務必輸出 <char_now name="...">：\n' +
          '   - 為本劇本的攻略對象與本回有出場角色（名單：' + (enabledNames || '無') + '），填寫：與你的關係、在做什麼／接下來要做什麼、內心想法、知道／不知道、藏著的事，並務必先為該角色在【各角色狀態與認知】裡所有「待推算」的數值欄位推算出「開局起始值」（不要全部填 0 或略過）：依開局關係、認識時間與劇本設定給出對應起點（如初識／陌生人依第一印象給低起點約 5–15；朋友／熟人／同事約 25–45；曖昧／暗戀／交往中／前任依實際親密度給出相符起點，並依欄位分別評估，例如熟悉度高但心動值低，例：好感度: 35）。\n' +
          '   - 若第 1 回有自然登場且後續會有戲份的重要新配角（如閨蜜／摯友、情敵／男二等），才可為他輸出 <char_now name="新角色名">（填寫：身分、與你的關係、在做什麼／接下來要做什麼），系統會自動收進「其他 NPC」；路人、店員、司機、助理或「陳老闆」這類功能性角色請勿輸出。\n' +
          '   - 可為 <char_now name="你"> 填寫「目前處境／在忙的事」（僅限劇情內處境，不要寫入雷區或期待）。'
      }
    ];
    if (genCtrl && genCtrl.signal.aborted) {
      const cancelErr = new Error('已取消生成');
      cancelErr.aborted = true;
      throw cancelErr;
    }
    const result = await callLLM(msgs, null, onStreamDelta, null, genCtrl ? genCtrl.signal : null);
    const parsed = parseAIResponse(result.content);
    if (!parsed.blocks || !parsed.blocks.length) {
      throw new Error('模型沒有回傳可用正文，請重試');
    }

    if (parsed.meta.time) state.meta.time = parsed.meta.time;
    if (parsed.meta.location) state.meta.location = parsed.meta.location;

    if (parsed.nowUpdates && Object.keys(parsed.nowUpdates).length) {
      Object.assign(state.nowValues, parsed.nowUpdates);
    }
    if (parsed.charNowUpdates && Object.keys(parsed.charNowUpdates).length) {
      Object.keys(parsed.charNowUpdates).forEach(function (cid) {
        if (!state.charNow[cid]) state.charNow[cid] = {};
        Object.assign(state.charNow[cid], parsed.charNowUpdates[cid]);
      });
    }
    const addedNpcNames = applyParsedNewNpcs(script, parsed.newNpcs);
    state.choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    state.choicesExpanded = true;
    state.choicesAutoSuppressed = false;

    state.turns.push(buildTurnRecord({
      parsed: parsed,
      result: result,
      round: 1,
      playerChoice: null
    }));

    ini.transitActive = false;
    ini.transitError = '';
    justLaunchedFirstTurn = true;
    state.view = 'game';
    activeRunSaveOverride = null;
    clearInitDraft();
    upsertAutoSave();
    saveSoon();
    if (addedNpcNames.length) {
      setTimeout(function () {
        showToast('新角色已加入「其他角色」：' + addedNpcNames.join('、'));
      }, 300);
    }
    return true;
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err);
    cast.npcs = backupCastNpcs;
    Object.assign(state, backup);
    if (err && err.aborted) {
      ini.transitError = '';
      ini.transitActive = false;
      showToast(wasGameView ? '已取消開局，已保留原本進度' : '已取消生成');
    } else {
      ini.transitError = msg;
      ini.transitActive = !wasGameView;
      if (wasGameView) showToast('開局失敗，已保留原本進度：' + msg);
    }
    return false;
  } finally {
    activeRunSaveOverride = null;
    stopStreamPreviewTimers();
    if (activeGenAbort === genCtrl) activeGenAbort = null;
    state.isGenerating = false;
    releaseScreenWakeLock();
    render(true);
  }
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
       const lines = b.messages.map(function (m) { return msgName(m) + '：' + (m.text || ''); }).join('\n');
       parts.push('【聊天室：' + (b.channel || '訊息紀錄') + '】\n' + lines);
     } else if (b.type === 'post') {
       const cms = (b.comments || []).map(function (c) { return (c.user || '路人') + '：' + (c.text || ''); }).join(' / ');
       parts.push('【社交媒體：' + (b.app || 'X') + '｜' + (b.author || '匿名') + (b.isPrivate ? '（私密小號）' : '') + '】' + (b.text || '') + (cms ? '\n留言：' + cms : ''));
     }
   });
   getTurnPovs(t).forEach(function (p) {
     const m = getMember(p.charId);
     const label = String(p.title || (m ? m.shortName + '視角' : '角色視角')).replace(/^【|】$/g, '');
     parts.push('【' + label + '（玩家不在場正史）】\n' + (p.paragraphs || []).join('\n'));
   });
   return parts.join('\n');
 }).join('\n\n');
}

async function runStorySummary(isAuto) {
 if (state.isSummarizing) return false;
 const sum = state.storySummary;
 if (!sum || !Array.isArray(sum.sections)) return false;
 const runScriptId = state.activeScriptId;

 const curRound = currentRound();
 const fromRound = (sum.lastUpdatedRound || 0) + 1;
 // 自動模式在第 21/41/61 回觸發，只總結到上一回（20/40/60），避開當回合重骰風險
 const targetEnd = isAuto ? Math.floor((curRound - 1) / 20) * 20 : curRound;

 if (targetEnd < fromRound) {
   if (!isAuto) showToast('目前已整理至最新回合，無需更新');
   return false;
 }

 const slice = (state.turns || []).filter(function (t) {
   const r = Number(t && t.round);
   return r >= fromRound && r <= targetEnd;
 });
 if (!slice.length) {
   if (!isAuto) showToast('找不到可整理的新增回合');
   return false;
 }

 state.isSummarizing = true;
 if (state.view === 'game') render();
 showToast('正在背景整理第 ' + fromRound + '–' + targetEnd + ' 回劇情摘要…');

 const script = getScript(state.activeScriptId);
 const completedBatches = Array.isArray(sum.batches) ? sum.batches.filter(function (b) {
   return b && b.sections && Object.keys(b.sections).some(function (k) { return String(b.sections[k] || '').trim(); });
 }) : [];
 const baseSecs = {};
 DEFAULTS.storySummary.sections.forEach(function (s) {
   for (let i = completedBatches.length - 1; i >= 0; i--) {
     const val = String((completedBatches[i].sections && completedBatches[i].sections[s.id]) || '').trim();
     if (val) { baseSecs[s.id] = val; break; }
   }
 });
 const existingText = DEFAULTS.storySummary.sections.map(function (s) {
   return '<' + s.id + '>\n' + (baseSecs[s.id] || '（尚無內容）') + '\n</' + s.id + '>';
 }).join('\n\n');

 const systemPrompt =
   '你是互動式文字模擬器的「長期記憶整理師」。\n系統只保留最近 20 回的完整原文；你這份摘要會被直接放進之後每一回的上下文，所以「精準」比「完整」重要。你的任務是把「既有摘要」與「本次新增區間」合併成一份能讓劇情無損接軌的長期記憶檔。\n\n【適用範圍與語言】\n- 適用任何劇本類型（單人戀愛、多人攻略、群像日常、懸疑冒險、事業線為主等）。先判斷本局的主要張力在哪，不要預設是感情線。\n- 全程繁體中文（台灣用語），條列式純文字，不要表格、不要 Markdown 程式碼框。\n- 嚴禁編造。原文沒寫的寫「未提供」；合理推測標〔推論〕。\n\n【兩種寫法，不要搞混】\n- <timeline>、<events>：只輸出「本次新增區間」。既有內容只是給你理解脈絡，不要重寫、不要重述、不要摘要舊段。程式會自己把每一段接起來。\n- <engine>、<characters>、<unresolved>、<player>：輸出「合併後的完整現況」，把既有內容更新進去，只留最新狀態。\n\n【分級：用「摘要後會不會失真」判斷，不要用場面大小】\nA 級——只要中下列任一項，就是 A 級，場面再小也算：\n1. 一句話讓某人的認定改變（原本以為 X，聽完變成 Y）。\n2. 一個動作讓距離突然改變（第一次靠近、第一次推開、第一次沉默）。\n3. 秘密被半揭開（說了一半、被偷聽、說漏嘴）。\n4. 承諾被給出，或被違背。\n5. 一個選擇讓某種未來被打開或關閉。\n6. 「差一點」的時刻（差點告白、差點牽手、差點說破）。\n7. 此後某人對某人的稱呼、態度或距離不一樣了。\n8. 事後會被記住的是那句話，而不是那件事。\n9. 任何不可逆的事實變化（簽約、解約、受傷、搬家、借錢、人事決定、誰退團），即使沒人吵架。\n→ 寫進 <events>，一則一張卡。\nB 級——明顯升溫／降溫、關鍵誤會、重要助攻、關鍵試探、重要承諾。→ 只進 <timeline>，一兩句帶過（可附一句關鍵對白），不要開卡。\nC 級——日常、玩樂、一般對話、重複相處。→ 併成一句「期間質地」。\n反向測試：能壓成「他們去吃了飯」而不損失任何東西 → C 級；壓成「他爆發了」會失去「為什麼爆、爆完改變什麼」→ A 級；只寫得出「他很難過」而寫不出「哪句話讓他難過」→ 你還沒抓到節點，回去找那句話。\n\n【核心整理原則】\n1. 禁止逐回流水帳。不得出現「第 1 回…第 2 回…」式條列，一律以「事件／場景」為單位。\n2. A 級禁止壓成括號關鍵字。不合格：「他爆發（喜歡她、不敢追、怕自己）」。必須展開前因、導火線、經過與對白。\n3. 禁止把節點卡寫成感想或評論（「他其實很愛她」），要寫成可重演的場景：誰先開口、停頓在哪、誰先移開視線。\n4. 日常不等於不重要。凡是「日後可能被自然提起」的具體細節，一律進細節帳（見 <unresolved>），不得因為沒有推進關係就刪掉。日常甜劇、懸疑、群像尤其如此。\n5. 20 回前的原文之後完全看不到，所以時間線的段落要能獨立讀懂；但只留「日後可能被自然提起」的細節，純過場合併。\n6. 不在場正史（POV、其他角色私下對話、群組、電話）一樣是正史，必須收錄並標明玩家是否知情。\n7. 不要重抄規則書、開局設定與靜態人設，只寫這一局實際發生與演變。\n\n【嚴格輸出格式：只輸出以下 6 組 XML 標籤，標籤外不得有任何說明】\n\n<engine>\n【合併為最新現況，200–300 字】\n- 本局張力來源：感情 __%／事業 __%／家庭 __%／金錢 __%／懸疑 __%／其他 __%\n- 一句話現況：\n- 核心張力（2–4 條）：是什麼／誰在拉扯／可能怎麼爆\n- 核心錯位（一句話）：「A 越 X，B 越 Y」或「雙方都在 Z，所以誰也不動」；多線／群像請改成寫出「主要卡點」或「各線交錯點」\n- 節奏契約（硬約束）：沿用既有條目，只有本段劇情已明確達成時才可刪；一律寫成「在＿＿之前，不能＿＿」\n- 接續點：目前回數／時間／地點／在場人物\n</engine>\n\n<timeline>\n【只寫本次新增區間（■ 第 ' + fromRound + '–' + targetEnd + ' 回）。既有區間不要重寫、不要重述、不要摘要。】\n■ 第 ' + fromRound + '–' + targetEnd + ' 回\n・[第 a–b 回｜地點｜在場人物]\n  起因與經過：（做了什麼、聊了什麼、氣氛怎麼變化）\n  結果與氣氛變化：\n・默契帳（關係沒移動也要寫，3–5 條）：角色與玩家之間（或各角色之間）新形成的自動習慣、敢開的玩笑、固定說法、固定路線、固定座位\n・[純日常區間] 期間質地：…（C 級合併成一至兩句，不逐回列）\n</timeline>\n\n<events>\n【只寫本次新增的 A 級節點。舊節點不要重貼。以「第 X 回」當識別，不要編流水號。若本段真的沒有 A 級節點，輸出「（本段無 A 級節點）」，不要硬編。】\n### 第 X 回｜地點｜A\n- 在場人物：\n- 為什麼重要（改變了誰的什麼信念／關係／選擇）：\n- 前因 → 導火線：\n- 經過（誰先開口、停頓、動作、誰先移開視線）：\n- 關鍵對白（至少 2 句實際說出口的台詞，逐字或近逐字，註明說話者；心聲另標）：\n- 轉折（此刻之前／此刻之後）：\n- 留下的鉤子：\n- 玩家知情狀態（知情／不知情／僅知部分）：\n</events>\n\n<characters>\n【合併為最新狀態，不要重寫靜態人設】\n- 資訊落差三行結論：誰知道全貌／誰只知道一半／誰完全不知道\n- 每個有戲的角色（各四行，不要寫成形容詞堆疊）：\n  ・想要什麼：\n  ・相信什麼（該角色以為的事實是什麼）：\n  ・正在做什麼：\n  ・不知道什麼：\n- 本局新登場原創配角（無則省略）\n- 尚未發生的邊界（依本局目前鋪陳，還沒越過或還沒發生的重要進度，一行一條）\n</characters>\n\n<unresolved>\n【合併更新：新增未解項，刪除已解決的】\n- 未兌現約定／待處理事項（註明回數）\n- 已埋伏筆與未說破的線（註明回數）\n- 之後會重複用到的關鍵地點、物件、稱呼（註明回數）\n- 細節帳（可回收素材，每段 8–15 條，總量上限 60 條）：\n  判準（任一成立就記，與情緒強度無關）：① 日後能被某人在對話裡自然提起 ② 能當「只有在場者才知道」的證據 ③ 能當連續性錨點（天氣、傷口、買的東西、誰不吃什麼、誰坐哪）\n  格式：一行一條、30 字內、必須有具體名詞、必須標在場者\n  ・〈具體細節〉（在場：A、B｜未回收）\n  禁止「吃了好吃的」「玩得很開心」「聊了很多」這類沒有名詞、無法被回收的寫法。\n  在場者即防火牆：不在場的角色之後不得主動說出該細節，除非先演出該角色得知的過程（轉述、看到照片、被誰告知）。\n  已回收的（本段有人提起、或已被當成證據）直接刪除；額滿時先淘汰最舊、最不可能再被提起的。\n</unresolved>\n\n<player>\n【合併更新：只記開局之後在劇情中新增的玩家偏好、雷區、稱呼變化、作息與風格修正；本段無新增就寫「（本段無新增）」】\n</player>\n\n【輸出前自檢，不要輸出這段】\n1. 有沒有出現逐回流水帳？→ 合併成階段。\n2. A 級有沒有被壓成括號關鍵字，或寫成感想？→ 改寫成卡。\n3. 有沒有因為「很日常」而漏掉細節帳？→ 補到 8 條以上。\n4. <engine>、<characters> 有沒有變成「只寫這 20 回」？→ 要是完整現況。\n5. 六個標籤是否齊全、標籤外是否乾淨？';

 const userContent =
   '【本局資訊】劇本：' + (script ? script.title : '未命名') + '｜主角：' + formatProtagonistNames(state.activeProtagonistIds) + '\n\n' +
   '=== 既有摘要（僅供理解脈絡；<timeline>、<events> 只寫本次新增，不要重寫） ===\n' + existingText + '\n\n' +
   '=== 本次新增回合（第 ' + fromRound + '–' + targetEnd + ' 回） ===\n' + formatTurnsForSummary(slice);

 function parseSummarySections(text) {
   const secs = {};
   const present = {};
   let count = 0;
   DEFAULTS.storySummary.sections.forEach(function (def) {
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
     const res = await callLLM([
       { role: 'system', content: systemPrompt },
       { role: 'user', content: userContent + retryNote }
     ]);
     let raw = String(res.content || '').trim();
     const fence = raw.match(/^```(?:xml)?\s*\n([\s\S]*?)\n```\s*$/i);
     if (fence) raw = fence[1].trim();
     parsed = parseSummarySections(raw);
     if (parsed.count && !parsed.missing.length) break;
   }
   if (!parsed || !parsed.count) throw new Error('摘要格式解析失敗，保留原摘要內容');
   if (parsed.missing.length) throw new Error('摘要缺少「' + parsed.missing.join('、') + '」，已保留原摘要與進度；請再按一次「立即更新摘要」');
   if (state.storySummary !== sum || state.activeScriptId !== runScriptId) return false;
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
   upsertAutoSave();
   saveSoon();
   if (state.view === 'game') render();
   showToast('已生成「' + batchObj.label + '」劇情摘要');

   // 第 61 回起：自動將往前第 3 個區間的時間線單獨精簡
   const oldBatch = sum.batches.find(function (b) { return !b.compressed && (targetEnd - b.to) >= 40; });
   if (oldBatch) await compressOldTimeline(oldBatch, sum, runScriptId);
   return true;
 } catch (err) {
   showToast('劇情摘要更新失敗：' + (err.message || err));
   return false;
 } finally {
   state.isSummarizing = false;
   if (state.view === 'game') render();
 }
}

async function compressOldTimeline(batch, sumRef, runScriptId) {
 if (!batch || !batch.sections || !batch.sections.timeline) return;
 const targetSum = sumRef || state.storySummary;
 const targetScriptId = runScriptId || state.activeScriptId;
 showToast('正在精簡遠期時間線（' + batch.label + '）…');
 try {
   const res = await callLLM([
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
   ]);
   if (state.storySummary !== targetSum || state.activeScriptId !== targetScriptId) return;
   const clean = String(res.content || '').trim();
   if (clean) {
     batch.sections.timeline = clean;
     batch.compressed = true;
     targetSum.compressedUpTo = Math.max(targetSum.compressedUpTo || 0, batch.to);
     upsertAutoSave();
     saveSoon();
     if (state.view === 'game') render();
     showToast('已精簡遠期時間線（' + batch.label + '）');
   }
 } catch (err) {
   showToast('遠期時間線精簡失敗：' + (err.message || err));
 }
}

/* 將 AI 在 <char_now> 裡自然提到的新配角自動收進本劇本的「其他 NPC」名單 */
function applyParsedNewNpcs(script, newNpcs) {
  if (!script || !Array.isArray(newNpcs) || !newNpcs.length) return [];
  const cast = ensureScriptCast(script);
  if (!state.charNow) state.charNow = {};
  const addedNames = [];
  const nowBase = Date.now();
  newNpcs.forEach(function (item, idx) {
    if (!item || !item.name) return;
    if (matchCharacterByName(item.name)) return;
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
      state.charNow[npc.id] = Object.assign({}, item.charNow);
    }
    addedNames.push(npc.name);
  });
  return addedNames;
}

async function sendPlayerAction(tag, text, turnAiNotes) {
  if (state.isGenerating) return false;
  const cleanText = String(text || '').trim();
  if (!cleanText) return false;
  const playerChoice = { tag: tag, text: cleanText };

  const activeScript = getActiveScriptObj();
  const activeCast = activeScript ? ensureScriptCast(activeScript) : null;
  const beforeSnap = {
    meta: clone(state.meta),
    nowValues: clone(state.nowValues || {}),
    charNow: clone(state.charNow || {}),
    styleEnabledAt: clone((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
    npcs: activeCast ? clone(activeCast.npcs || []) : []
  };
  const availableChoices = clone(state.choices || []);
  const wasChoicesExpanded = !!state.choicesExpanded;

  const hasTurnAiNotes = Array.isArray(turnAiNotes);
  const aiNoteEntries = hasTurnAiNotes
    ? turnAiNotes.map((note) => ({ text: note, mode: 'once' }))
    : (aiNoteState.entries || []).map((e) => ({ id: e.id, text: e.text, mode: e.mode === 'always' ? 'always' : 'once' }));

  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  activeGenAbort = genCtrl;
  lastGenAborted = false;
  state.isGenerating = true;
  state.unreadTurnRound = 0;
  state.choicesAutoSuppressed = false;
  acquireScreenWakeLock();
  startStreamPreview();
  pendingPlayerChoice = playerChoice;
  render();
  scrollGameToGenerating();

  let generatedTurn = false;
  try {
    const requestMessages = buildMessages(cleanText, aiNoteEntries);
    const request = callLLM(requestMessages, function () {
      // API 請求真的送出後才消耗「僅限下一輪」的指示；每輪持續的保留。
      if (!hasTurnAiNotes) consumeAiNoteOnceEntries(aiNoteEntries);
    }, onStreamDelta, null, genCtrl ? genCtrl.signal : null);

    const result = await request;
    const parsed = parseAIResponse(result.content);
    if (!parsed.blocks || !parsed.blocks.length) {
      throw new Error('模型沒有回傳可用正文，請重試');
    }

    if (parsed.meta.time) state.meta.time = parsed.meta.time;
    if (parsed.meta.location) state.meta.location = parsed.meta.location;

    if (parsed.nowUpdates && Object.keys(parsed.nowUpdates).length) {
      if (!state.nowValues) state.nowValues = {};
      Object.keys(parsed.nowUpdates).forEach(function (k) {
        state.nowValues[k] = parsed.nowUpdates[k];
      });
    }

    if (parsed.charNowUpdates && Object.keys(parsed.charNowUpdates).length) {
      if (!state.charNow) state.charNow = {};
      Object.keys(parsed.charNowUpdates).forEach(function (cid) {
        if (!state.charNow[cid]) state.charNow[cid] = {};
        Object.assign(state.charNow[cid], parsed.charNowUpdates[cid]);
      });
    }
    const addedNpcNames = applyParsedNewNpcs(getActiveScriptObj(), parsed.newNpcs);

    // 模型沒回 <choices> 時就清空，不沿用上一回的舊選項
    state.choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    state.selectedChoiceKeys = [];
    state.choicesExpanded = true;
    state.choicesAutoSuppressed = false;

    state.turns.push(buildTurnRecord({
      parsed: parsed,
      result: result,
      round: state.turns.length ? currentRound() + 1 : 1,
      playerChoice: playerChoice,
      aiNotes: aiNoteEntries.map((entry) => entry.text),
      beforeSnap: beforeSnap,
      availableChoices: availableChoices
    }));
    gameVisibleCount += 1;
    activeRunSaveOverride = null;
    upsertAutoSave();
    saveSoon();
    if (state.storySummary && currentRound() >= (state.storySummary.nextAutoRound || 21) && !state.isSummarizing) {
      runStorySummary(true);
    }
    if (state.view !== 'game') {
      state.unreadTurnRound = currentRound();
      showToast('第 ' + state.unreadTurnRound + ' 回已生成完成，可以回到主線閱讀');
    } else if (!parsed.choices.length || (state.showPov && !parsed.povs.length)) {
      const missing = [];
      if (!parsed.choices.length) missing.push('選項');
      if (state.showPov && !parsed.povs.length) missing.push('視角');
      setTimeout(function () {
        showToast('這次 AI 少了' + missing.join('與') + '，可以按「重骰」重新生成。');
      }, 500);
    } else if (addedNpcNames.length) {
      setTimeout(function () {
        showToast('新角色已加入「其他角色」：' + addedNpcNames.join('、'));
      }, 300);
    }
    generatedTurn = true;
    return true;
  } catch (err) {
    state.choicesExpanded = wasChoicesExpanded;
    if (err && err.aborted) {
      lastGenAborted = true;
      showToast('已取消生成');
    } else {
      showToast('生成失敗：' + (err.message || err));
    }
    return false;
  } finally {
    const streamedLive = !!streamHadNarrative;
    pendingPlayerChoice = null;
    stopStreamPreviewTimers();
    if (activeGenAbort === genCtrl) activeGenAbort = null;
    state.isGenerating = false;
    releaseScreenWakeLock();
    if (state.view === 'game') {
      render();
      if (generatedTurn) {
        if (!streamedLive) scrollGameToTurnStart(state.turns.length - 1);
      } else {
        scrollGameToBottom();
      }
    } else {
      syncTurnReadyIndicator();
    }
  }
}

function rollbackSummaryRangesAfter(keepMaxRound) {
  const sum = state.storySummary;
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
  if (state.isGenerating) return false;
  const script = getActiveScriptObj();
  if (!script) {
    showToast('找不到目前的劇本資料，無法重新生成');
    return false;
  }
  const cast = ensureScriptCast(script);
  const backup = {
    turns: clone(state.turns || []),
    meta: clone(state.meta || { time: '', location: '' }),
    nowValues: clone(state.nowValues || {}),
    nowState: clone(state.nowState || {}),
    charNow: clone(state.charNow || {}),
    choices: clone(state.choices || []),
    selectedChoiceKeys: clone(state.selectedChoiceKeys || []),
    storySummary: clone(state.storySummary),
    styleEnabledAt: clone((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
    npcs: clone(cast.npcs || [])
  };

  const aiNoteEntries = (aiNoteState.entries || []).map(function (e) {
    return { id: e.id, text: e.text, mode: e.mode === 'always' ? 'always' : 'once' };
  });
  const aiNoteInstruction = buildAiNoteInstruction(aiNoteEntries);

  activeRunSaveOverride = captureActiveRunSaveOverride();
  cast.npcs = (cast.npcs || []).filter(function (n) { return !n || !n.autoAdded; });
  state.editingChoiceIdx = -1;
  state.turns = [];
  state.nowValues = initNowValuesForScript(script);
  state.charNow = {};
  state.meta = { time: '', location: '' };
  state.nowState = { betweenUs: '', hisFocus: '', bandStatus: '', unresolved: '', worldStatus: '' };
  state.storySummary = clone(DEFAULTS.storySummary);
  state.choices = [];
  state.selectedChoiceKeys = [];
  state.styleEnabledAt = {};
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  activeGenAbort = genCtrl;
  lastGenAborted = false;
  state.isGenerating = true;
  state.unreadTurnRound = 0;
  state.choicesAutoSuppressed = false;
  acquireScreenWakeLock();
  startStreamPreview();
  render();
  scrollGameToGenerating();

  let ok = false;
  try {
    const enabledNames = getScriptCharacters(script, false)
      .filter(function (c) { return !c.isPlayer; })
      .map(function (c) { return c.name + (c.role ? '（' + c.role + '）' : ''); })
      .join('、');
    const userContent = buildDynamicContext() +
      '\n\n=== 開局指令（第 1 回） ===\n' +
      '1. 直接開始「第 1 回」，依玩家設定的關係位置與世界觀定調自然切入場景，不要輸出角色確認表。\n' +
      '2. 務必完整填寫 <meta>（合理時間與地點；time 固定用「M月D日 星期X HH:MM」24小時制，如 9月13日 星期三 02:12，不寫年份）與 <now>（填寫所有本局全域狀態欄位，如世界動態、目前局勢／還懸著的事）。\n' +
      '3. 務必輸出 <char_now name="...">：\n' +
      '   - 為本劇本的攻略對象與本回有出場角色（名單：' + (enabledNames || '無') + '），填寫：與你的關係、在做什麼／接下來要做什麼、內心想法、知道／不知道、藏著的事，並務必先為該角色在【各角色狀態與認知】裡所有「待推算」的數值欄位推算出「開局起始值」（不要全部填 0 或略過）：依開局關係、認識時間與劇本設定給出對應起點（如初識／陌生人依第一印象給低起點約 5–15；朋友／熟人／同事約 25–45；曖昧／暗戀／交往中／前任依實際親密度給出相符起點，並依欄位分別評估，例如熟悉度高但心動值低，例：好感度: 35）。\n' +
      '   - 若第 1 回有自然登場且後續會有戲份的重要新配角（如閨蜜／摯友、情敵／男二等），才可為他輸出 <char_now name="新角色名">（填寫：身分、與你的關係、在做什麼／接下來要做什麼），系統會自動收進「其他 NPC」；路人、店員、司機、助理或「陳老闆」這類功能性角色請勿輸出。\n' +
      '   - 可為 <char_now name="你"> 填寫「目前處境／在忙的事」（僅限劇情內處境，不要寫入雷區或期待）。' +
      (aiNoteInstruction ? '\n\n' + aiNoteInstruction : '');
    const msgs = [
      { role: 'system', content: buildSystemPrompt() + '\n\n' + OPENING_GUIDE },
      { role: 'user', content: userContent }
    ];
    const result = await callLLM(msgs, function () {
      consumeAiNoteOnceEntries(aiNoteEntries);
    }, onStreamDelta, null, genCtrl ? genCtrl.signal : null);
    const parsed = parseAIResponse(result.content);
    if (!parsed.blocks || !parsed.blocks.length) {
      throw new Error('模型沒有回傳可用正文，請重試');
    }

    if (parsed.meta.time) state.meta.time = parsed.meta.time;
    if (parsed.meta.location) state.meta.location = parsed.meta.location;

    if (parsed.nowUpdates && Object.keys(parsed.nowUpdates).length) {
      Object.assign(state.nowValues, parsed.nowUpdates);
    }
    if (parsed.charNowUpdates && Object.keys(parsed.charNowUpdates).length) {
      Object.keys(parsed.charNowUpdates).forEach(function (cid) {
        if (!state.charNow[cid]) state.charNow[cid] = {};
        Object.assign(state.charNow[cid], parsed.charNowUpdates[cid]);
      });
    }
    const addedNpcNames = applyParsedNewNpcs(script, parsed.newNpcs);
    state.choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    state.choicesExpanded = true;
    state.choicesAutoSuppressed = false;

    state.turns.push(buildTurnRecord({
      parsed: parsed,
      result: result,
      round: 1,
      playerChoice: null
    }));

    activeRunSaveOverride = null;
    upsertAutoSave();
    saveSoon();
    ok = true;
    if (state.view !== 'game') {
      state.unreadTurnRound = currentRound();
      showToast('第 ' + state.unreadTurnRound + ' 回已生成完成，可以回到主線閱讀');
    } else if (addedNpcNames.length) {
      setTimeout(function () {
        showToast('新角色已加入「其他角色」：' + addedNpcNames.join('、'));
      }, 300);
    }
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err);
    state.turns = backup.turns;
    state.meta = backup.meta;
    state.nowValues = backup.nowValues;
    state.nowState = backup.nowState;
    state.charNow = backup.charNow;
    state.choices = backup.choices;
    state.selectedChoiceKeys = backup.selectedChoiceKeys;
    state.storySummary = backup.storySummary;
    state.styleEnabledAt = backup.styleEnabledAt;
    cast.npcs = backup.npcs;
    if (err && err.aborted) {
      showToast('已取消重新生成，已保留原本的第 1 回');
    } else {
      showToast('重新生成第 1 回失敗，已還原原本的進度：' + msg);
    }
  } finally {
    activeRunSaveOverride = null;
    stopStreamPreviewTimers();
    if (activeGenAbort === genCtrl) activeGenAbort = null;
    state.isGenerating = false;
    releaseScreenWakeLock();
    if (state.view === 'game') {
      render();
    } else {
      syncTurnReadyIndicator();
    }
  }
  return ok;
}

async function rerollFromTurn(turnIdx, overrideChoice, skipConfirm) {
  if (state.isGenerating) return;
  if (state.isSummarizing) {
    showToast('背景正在整理劇情摘要，請稍候再重新生成');
    return;
  }
  const idx = Number(turnIdx);
  if (isNaN(idx) || idx < 0 || idx >= state.turns.length) return;

  const targetTurn = state.turns[idx];
  const dropAfter = state.turns.length - 1 - idx;

  if (dropAfter > 0 && !skipConfirm) {
    state.confirmReroll = {
      turnIdx: idx,
      round: targetTurn.round,
      dropAfter: dropAfter,
      overrideChoice: overrideChoice || null
    };
    openConfirmModal('rerollTurn');
    return;
  }

  const useChoice = overrideChoice || (targetTurn && targetTurn.playerChoice);
  if (!useChoice || !useChoice.text) {
    if (idx === 0) {
      await rerollFirstTurn();
      return;
    }
    showToast('找不到該回合的玩家行動紀錄，無法重新生成');
    return;
  }

  const fullBackup = {
    turns: clone(state.turns),
    meta: clone(state.meta),
    nowValues: clone(state.nowValues || {}),
    charNow: clone(state.charNow || {}),
    choices: clone(state.choices || []),
    selectedChoiceKeys: clone(state.selectedChoiceKeys || []),
    storySummary: clone(state.storySummary),
    styleEnabledAt: clone((state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {}),
    npcs: (function () {
      const sc = getActiveScriptObj();
      return sc ? clone(ensureScriptCast(sc).npcs || []) : [];
    })()
  };

  const wasEditingChoice = state.editingChoiceIdx === idx;
  activeRunSaveOverride = captureActiveRunSaveOverride();
  try {
    state.editingChoiceIdx = -1;
    state.turns = state.turns.slice(0, idx);

    if (targetTurn.beforeSnap) {
      state.meta = clone(targetTurn.beforeSnap.meta);
      state.nowValues = clone(targetTurn.beforeSnap.nowValues || {});
      state.charNow = clone(targetTurn.beforeSnap.charNow || {});
      if (targetTurn.beforeSnap.styleEnabledAt && typeof targetTurn.beforeSnap.styleEnabledAt === 'object') {
        state.styleEnabledAt = clone(targetTurn.beforeSnap.styleEnabledAt);
      }
      if (Array.isArray(targetTurn.beforeSnap.npcs)) {
        const sc = getActiveScriptObj();
        if (sc) ensureScriptCast(sc).npcs = clone(targetTurn.beforeSnap.npcs);
      }
    } else if (state.turns.length > 0) {
      const prevTurn = state.turns[state.turns.length - 1];
      state.meta.time = prevTurn.time || state.meta.time;
      state.meta.location = prevTurn.location || state.meta.location;
    }

    // 還原當時的選項清單，確保新生成的回合也保有同一份 availableChoices
    state.choices = Array.isArray(targetTurn.availableChoices)
      ? clone(targetTurn.availableChoices)
      : [];

    // 同步回滾受影響的區間摘要
    const keepMaxRound = state.turns.length ? currentRound() : 0;
    rollbackSummaryRangesAfter(keepMaxRound);

    const ok = await sendPlayerAction(useChoice.tag || '', useChoice.text, overrideChoice && overrideChoice.aiNotes);
    if (!ok) {
      state.turns = fullBackup.turns;
      state.meta = fullBackup.meta;
      state.nowValues = fullBackup.nowValues;
      state.charNow = fullBackup.charNow;
      state.choices = fullBackup.choices;
      state.selectedChoiceKeys = fullBackup.selectedChoiceKeys;
      state.storySummary = fullBackup.storySummary;
      state.styleEnabledAt = fullBackup.styleEnabledAt;
      if (wasEditingChoice) state.editingChoiceIdx = idx;
      const sc = getActiveScriptObj();
      if (sc && Array.isArray(fullBackup.npcs)) ensureScriptCast(sc).npcs = clone(fullBackup.npcs);
      if (state.view === 'game') render();
      showToast(lastGenAborted ? '已取消重新生成，已還原原本的進度' : '重新生成失敗，已還原原本的進度');
    }
  } finally {
    activeRunSaveOverride = null;
  }
}

/* ============================================================
   Interaction layer
   ============================================================ */

function focusTitleInput() {
  setTimeout(function () {
    const el = document.getElementById('title-input');
    if (el) { el.focus(); el.select(); }
  }, 0);
}

function focusSearchInput() {
  setTimeout(function () {
    const el = document.getElementById('search-input');
    if (el) { el.focus(); }
  }, 0);
}

function handleAction(act, el, e) {
  const d = el.dataset;

  /* 內建世界書的「內容類」操作：記下玩家改過，之後 data.js 更新時不覆蓋。
     純開關（entry-toggle / wb-toggle）不算改內容，同步時會保留玩家的開關狀態。 */
  if (act === 'entry-new' || act === 'entry-delete' || act === 'entry-strategy-pick' ||
      act === 'entry-pos-pick' || act === 'entry-step') {
    markBuiltinWorldbookEdited(currentBook());
  }
  /* 內建劇本的欄位／數值設定操作：記下玩家改過 */
  if (/^sf-/.test(act) || act === 'script-now-add' || act === 'script-now-del' || act === 'script-now-noend') {
    markBuiltinScriptEdited(state.scripts.find(function (s) { return s && s.id === state.editingScriptId; }));
  }

  switch (act) {

    case 'open-cast-from-banner':
      state.sidebarOpen = true;
      state.sidebarPage = 'characters';
      render();
      break;

    case 'cast-toggle-enabled': {
      if (e) e.stopPropagation();
      const sc = state.view === 'init' ? getScript(state.init.scriptId) : getActiveScriptObj();
      if (!sc) return;
      const cast = ensureScriptCast(sc);
      const entry = cast.members[d.id];
      if (!entry) return;
      entry.enabled = !entry.enabled;
      if (!entry.enabled) entry.romanceable = false;
      syncProtagIdsFromCast(sc);
      saveSoon();
      render();
      showToast(entry.enabled ? '已恢復在本劇本登場' : '已關閉本劇本登場（資料已保留，不會進入 AI prompt）');
      break;
    }

    case 'cast-toggle-romance': {
      const sc = state.view === 'init' ? getScript(state.init.scriptId) : getActiveScriptObj();
      if (!sc) return;
      const cast = ensureScriptCast(sc);
      const target = cast.members[d.id] || (cast.npcs || []).find(function (x) { return x.id === d.id; });
      if (!target) return;
      if (target.enabled === false) { showToast('請先讓他在本劇本登場'); return; }
      target.romanceable = !target.romanceable;
      if (target.romanceable) target.tier = 'important';
      syncProtagIdsFromCast(sc);
      saveSoon();
      render();
      break;
    }

    case 'cast-toggle-tier': {
      const sc = state.view === 'init' ? getScript(state.init.scriptId) : getActiveScriptObj();
      if (!sc) return;
      const cast = ensureScriptCast(sc);
      const target = cast.members[d.id] || (cast.npcs || []).find(function (x) { return x.id === d.id; });
      if (!target) return;
      const next = (d.tier === 'important' || d.tier === 'other') ? d.tier : (target.tier === 'important' ? 'other' : 'important');
      if (next === 'other' && target.romanceable) {
        showToast('可攻略角色不能切換為其他 NPC，請先關閉「可攻略」');
        return;
      }
      target.tier = next;
      saveSoon();
      render();
      break;
    }

    case 'cast-npc-add': {
      const sc = getActiveScriptObj();
      if (!sc) return;
      const cast = ensureScriptCast(sc);
      const npc = {
        id: 'npc_' + Date.now(),
        name: '新 NPC',
        role: '',
        age: '',
        relation: '',
        avatarMain: '',
        isPlayer: false,
        tier: 'other',
        romanceable: false,
        profile: { appearance: '', personality: '', speech: '', habits: '', background: '' }
      };
      cast.npcs.push(npc);
      state.activeCharId = npc.id;
      state.sidebarPage = 'char-detail';
      saveSoon();
      render();
      showToast('已在本劇本新增 NPC');
      break;
    }

    case 'cast-npc-del': {
      const sc = getActiveScriptObj();
      if (!sc) return;
      const cast = ensureScriptCast(sc);
      const target = (cast.npcs || []).find(function (x) { return x.id === d.id; });
      if (!target) return;
      const npcId = d.id;
      openAppConfirm({
        title: '刪除 NPC',
        lead: '確定要從本劇本刪除「' + (target.name || '此 NPC') + '」嗎？',
        iconName: 'trash',
        confirmLabel: '確定刪除',
        danger: true,
        onConfirm: function () {
          const curSc = getActiveScriptObj();
          if (!curSc) return;
          const curCast = ensureScriptCast(curSc);
          curCast.npcs = curCast.npcs.filter(function (x) { return x.id !== npcId; });
          if (state.charNow) delete state.charNow[npcId];
          state.activeCharId = '';
          state.sidebarPage = 'characters';
          saveSoon();
          render();
          showToast('已刪除 NPC');
        }
      });
      break;
    }

    case 'cast-clear-override': {
      const sc = getActiveScriptObj();
      if (!sc) return;
      const cast = ensureScriptCast(sc);
      if (d.id === 'char_player') { cast.player.avatarMain = ''; cast.player.avatarMainCleared = true; }
      else if (cast.members[d.id]) cast.members[d.id].avatarOverride = '';
      else {
        const npc = (cast.npcs || []).find(function (x) { return x.id === d.id; });
        if (npc) npc.avatarMain = '';
      }
      saveSoon();
      render();
      break;
    }

    case 'cast-reset-mayday':
      openConfirmModal('resetMayday');
      break;

    case 'cast-ai-adapt': {
      const sc = getActiveScriptObj();
      if (!sc || state.isGenerating) return;
      if (state.isAdaptingCast) { showToast('AI 正在重新適配，請稍候…'); return; }
      state.isAdaptingCast = true;
      showToast('AI 正在重新適配本劇本角色…');
      runCastAdapt(sc, state.initSummary || '').then(function (r) {
        render();
        showToast(r.ok ? '已完成角色世界觀適配（' + r.meta.verdict + '）' : '適配失敗，成員設定維持原樣');
      }).finally(function () {
        state.isAdaptingCast = false;
      });
      break;
    }

    case 'init-adapt-toggle-char': {
      if (!state.init) return;
      if (!state.init.adaptExpandedChars || typeof state.init.adaptExpandedChars !== 'object') {
        state.init.adaptExpandedChars = {};
      }
      state.init.adaptExpandedChars[d.id] = !state.init.adaptExpandedChars[d.id];
      render();
      break;
    }

    case 'init-adapt-toggle-all': {
      if (!state.init) return;
      if (!state.init.adaptExpandedChars || typeof state.init.adaptExpandedChars !== 'object') {
        state.init.adaptExpandedChars = {};
      }
      const allOpen = !!state.init.adaptExpandedChars.char_player && MAYDAY_MEMBERS.every(function (m) { return !!state.init.adaptExpandedChars[m.id]; });
      state.init.adaptExpandedChars.char_player = !allOpen;
      MAYDAY_MEMBERS.forEach(function (m) {
        state.init.adaptExpandedChars[m.id] = !allOpen;
      });
      render();
      break;
    }

    case 'init-adapt-toggle-wb': {
      if (!state.init || !d.id) return;
      if (!state.init.adaptWbEnabled || typeof state.init.adaptWbEnabled !== 'object') {
        state.init.adaptWbEnabled = {};
      }
      let cur;
      if (typeof state.init.adaptWbEnabled[d.id] === 'boolean') {
        cur = state.init.adaptWbEnabled[d.id];
      } else {
        const sc = getScript(state.init.scriptId);
        const protagIds = clone(state.init.protagonistIds || []).filter(function (id) { return !isLockedProtag(id); });
        const cand = getAdaptCandidateWorldbooks(sc, protagIds).find(function (w) { return w.id === d.id; });
        cur = cand ? !!cand.defaultOn : true;
      }
      state.init.adaptWbEnabled[d.id] = !cur;
      render();
      break;
    }

    case 'init-adapt-rerun': {
      const sc = getScript(state.init.scriptId);
      if (!sc) return;
      const protagIds = clone(state.init.protagonistIds || []).filter(function (id) { return !isLockedProtag(id); });
      state.init.adaptLoading = true;
      render();
      const setupText = formatInitContext(state.init, sc, false) + (state.init.stage3World ? '\n\n【世界觀定調】\n' + state.init.stage3World : '');
      runCastAdapt(sc, setupText, { protagIds: protagIds }).then(function (r) {
        applyAdaptWbCheckToInit(state.init, sc, protagIds, r);
        state.init.adaptLoading = false;
        render(true);
      });
      break;
    }

    case 'init-adapt-reset': {
      const sc = getScript(state.init.scriptId);
      if (!sc) return;
      applyOriginalMaydayDefaults(sc);
      const protagIds = clone(state.init.protagonistIds || []).filter(function (id) { return !isLockedProtag(id); });
      const wbCands = getAdaptCandidateWorldbooks(sc, protagIds);
      const nextEnabled = {};
      wbCands.forEach(function (w) { nextEnabled[w.id] = !!w.defaultOn; });
      state.init.adaptWbCheck = {};
      state.init.adaptWbEnabled = nextEnabled;
      state.init.adaptWbCheckOk = true;
      saveSoon();
      render();
      showToast('已帶入原版五月天設定，並恢復本局世界書預設開關');
      break;
    }

    case 'init-adapt-back':
      state.init.adaptConfirmOpen = false;
      state.init.stage = 3;
      render(true);
      break;

    case 'init-adapt-confirm':
      state.init.adaptConfirmOpen = false;
      launchFirstTurn({ skipAdapt: true });
      break;

    case 'view-home':
      state.view = 'home';
      state.settingsFromGame = false;
      state.editingTitle = false;
      state.sidebarOpen = false;
      state.searchOpen = false;
      state.exitModalOpen = false;
      render(true);
      break;

    case 'view-game':
      if (state.view === 'home') {
        gameVisibleCount = GAME_TURN_INITIAL;
        gameScrollMemory = -1;
      }
      state.view = 'game';
      state.unreadTurnRound = 0;
      state.editingTitle = false;
      pendingGameScrollRestore = true;
      render(true);
      break;

    case 'load-older-turns':
      loadOlderTurns();
      break;

    case 'jump-to-turn': {
      const ti = Number(d.t);
      const jumpEl = document.getElementById('round-jump');
      if (jumpEl) jumpEl.open = false;
      if (isNaN(ti) || ti < 0 || ti >= state.turns.length) break;
      if (ti < getVisibleTurnStartIndex()) {
        gameVisibleCount = state.turns.length - ti + 2;
        render();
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
      gameScrollMemory = targetTop;
      lastMainScrollTop = targetTop;
      syncScrollBottomBtn();
      break;
    }

    case 'view-scripts':
      state.view = 'scripts';
      state.editingTitle = false;
      state.sidebarOpen = false;
      state.exitModalOpen = false;
      render(true);
      break;

    case 'view-saves':
      ensureAutoSaveExists();
      state.view = 'saves';
      state.editingTitle = false;
      state.sidebarOpen = false;
      state.exitModalOpen = false;
      render(true);
      break;

    case 'view-characters':
      state.view = 'characters';
      state.editingTitle = false;
      state.sidebarOpen = false;
      state.exitModalOpen = false;
      render(true);
      break;

    case 'view-chat':
      window.location.href = 'chat.html?display-language=' + (displayLanguage?.isSimplified() ? 'zh-Hans' : 'zh-TW');
      break;

    case 'global-char-open':
      state.activeCharId = d.id;
      state.view = 'char-detail';
      render(true);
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
      state.characters.push(newChar);
      state.activeCharId = newChar.id;
      state.view = 'char-detail';
      saveSoon();
      render(true);
      showToast('已新增角色，請填寫通用人物檔案');
      break;
    }

    case 'global-char-del': {
      const c = findChar(d.id);
      if (!c || c.isPlayer || getMember(c.id)) return;
      const charId = d.id;
      const charName = c.name || '未命名';
      openAppConfirm({
        title: '刪除角色',
        lead: '確定要刪除角色「' + charName + '」嗎？',
        iconName: 'trash',
        confirmLabel: '確定刪除',
        danger: true,
        onConfirm: function () {
          state.characters = state.characters.filter(function (x) { return x.id !== charId; });
          if (state.charNow) delete state.charNow[charId];
          state.activeCharId = '';
          state.view = 'characters';
          saveSoon();
          render(true);
          showToast('已移除角色「' + charName + '」');
        }
      });
      break;
    }

    case 'api-hint-open':
      state.view = 'settings';
      state.settingsPage = 'api';
      state.apiEditOpen = false;
      state.apiEditId = '';
      state.showApiKey = false;
      closeModelPick();
      state.editingTitle = false;
      state.sidebarOpen = false;
      render(true);
      break;

    case 'view-settings':
      state.view = 'settings';
      state.settingsFromGame = false;
      state.settingsPage = 'menu';
      state.editingTitle = false;
      state.sidebarOpen = false;
      render(true);
      break;

    case 'title-edit':
      state.editingTitle = true;
      render();
      focusTitleInput();
      break;

    /* ---------- search popup ---------- */
    case 'search-open':
      state.searchOpen = true;
      state.sidebarOpen = false;
      render();
      focusSearchInput();
      break;

    case 'search-close':
      state.searchOpen = false;
      render();
      break;

    case 'search-close-backdrop':
      if (e && e.target !== el) return;
      state.searchOpen = false;
      render();
      break;

    case 'search-clear':
      state.searchQuery = '';
      render();
      focusSearchInput();
      break;

    case 'search-scope':
      state.searchScope = d.scope || 'all';
      render();
      break;

    case 'search-result-click': {
      const ti = Number(d.t);
      state.searchOpen = false;
      state.view = 'game';
      if (ti >= 0 && ti < state.turns.length) {
        const needed = state.turns.length - ti + 2;
        if (needed > gameVisibleCount) gameVisibleCount = needed;
      }
      render(true);
      const target = document.querySelector('article.turn[data-turn-idx="' + ti + '"]');
      const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      else showToast('找不到該回合，可能已被刪除或修改');
      break;
    }

    /* ---------- sidebar & subpages ---------- */
    case 'open-sidebar':
      state.sidebarOpen = true;
      state.sidebarDirty = false;
      state.sidebarPage = d.page || 'menu';
      state.apiPickOpen = false;
      state.searchOpen = false;
      renderSidebarHost();
      break;

    case 'close-sidebar': {
      const dirty = !!state.sidebarDirty;
      state.sidebarOpen = false;
      state.sidebarDirty = false;
      state.apiPickOpen = false;
      state.editingNowState = false;
      state.editingSummary = false;
      if (dirty) render();
      else renderSidebarHost();
      break;
    }

    case 'sidebar-page':
      state.sidebarPage = d.page || 'menu';
      state.apiPickOpen = false;
      state.editingNowState = false;
      state.editingSummary = false;
      if (state.sidebarPage === 'saves') ensureAutoSaveExists();
      renderSidebarHost();
      break;

    case 'now-modal-open':
      state.nowModalOpen = true;
      state.editingNowState = false;
      renderModalHost();
      break;

    case 'now-modal-close':
      state.nowModalOpen = false;
      if (state.editingNowState) saveSoon();
      state.editingNowState = false;
      renderModalHost();
      break;

    case 'now-modal-close-backdrop':
      if (e && e.target !== el) return;
      state.nowModalOpen = false;
      if (state.editingNowState) saveSoon();
      state.editingNowState = false;
      renderModalHost();
      break;

    case 'char-status-modal-open':
      state.charStatusModalOpen = true;
      state.editingNowState = false;
      renderModalHost();
      break;

    case 'char-status-modal-close':
      state.charStatusModalOpen = false;
      state.editingNowState = false;
      saveSoon();
      renderModalHost();
      break;

    case 'char-status-modal-close-backdrop':
      if (e && e.target !== el) return;
      state.charStatusModalOpen = false;
      state.editingNowState = false;
      saveSoon();
      renderModalHost();
      break;

    case 'sidebar-settings':
      state.sidebarOpen = false;
      state.apiPickOpen = false;
      state.settingsFromGame = true;
      state.view = 'settings';
      state.settingsPage = 'menu';
      render(true);
      break;

    /* ---------- exit script reminder modal ---------- */
    case 'exit-modal-open':
      state.exitModalOpen = true;
      render();
      break;

    case 'exit-modal-close':
      state.exitModalOpen = false;
      render();
      break;

    case 'gen-cancel':
      cancelActiveGeneration();
      break;

    case 'gen-think-toggle':
      streamThinkOpen = !streamThinkOpen;
      paintStreamPreview();
      if (streamThinkOpen) scrollGameToGenerating();
      break;

    case 'inapp-copy-url':
      copyCurrentPageUrl();
      break;

    case 'confirm-modal-close':
      state.confirmKind = '';
      state.confirmScriptId = '';
      state.confirmReroll = null;
      state.confirmPayload = null;
      renderModalHost();
      break;

    case 'confirm-modal-close-backdrop':
      if (e && e.target !== el) return;
      state.confirmKind = '';
      state.confirmScriptId = '';
      state.confirmReroll = null;
      state.confirmPayload = null;
      renderModalHost();
      break;

    case 'reconfig-keep-p1':
    case 'reconfig-keep-s3':
    case 'reconfig-fresh': {
      state.confirmKind = '';
      renderModalHost();
      const mode = act === 'reconfig-keep-s3' ? 'keep-s3' : (act === 'reconfig-fresh' ? 'fresh' : 'keep-p1');
      startSidebarReconfigure(mode);
      break;
    }

    case 'confirm-modal-yes': {
      const kind = state.confirmKind;
      state.confirmKind = '';
      renderModalHost();
      if (kind === 'custom') {
        const payload = state.confirmPayload;
        state.confirmPayload = null;
        if (payload && typeof payload.onConfirm === 'function') payload.onConfirm();
      }
      else if (kind === 'reconfig') startSidebarReconfigure('fresh');
      else if (kind === 'resetMayday') resetMaydayCast();
      else if (kind === 'initRestart') restartInitFlow();
      else if (kind === 'deleteScript') deleteScriptById(state.confirmScriptId);
      else if (kind === 'rerollTurn') {
        const info = state.confirmReroll;
        state.confirmReroll = null;
        if (info) rerollFromTurn(info.turnIdx, info.overrideChoice, true);
      }
      break;
    }

    case 'exit-modal-close-backdrop':
      if (e && e.target !== el) return;
      state.exitModalOpen = false;
      render();
      break;

    case 'exit-save-and-leave':
      if (guardNotGenerating('退出劇本')) break;
      upsertAutoSave();
      state.activeScriptId = '';
      state.unreadTurnRound = 0;
      saveNow();
      state.exitModalOpen = false;
      state.sidebarOpen = false;
      state.view = 'scripts';
      render(true);
      showToast('已儲存進度並退出劇本');
      break;

    case 'exit-leave-directly':
      if (guardNotGenerating('退出劇本')) break;
      state.activeScriptId = '';
      state.unreadTurnRound = 0;
      saveSoon();
      state.exitModalOpen = false;
      state.sidebarOpen = false;
      state.view = 'scripts';
      render(true);
      showToast('已退出劇本並返回劇本列表');
      break;

    /* ---------- summary subpage ---------- */

    case 'summary-batch-open':
      state.activeBatchId = d.id || '';
      state.sidebarPage = 'summary-detail';
      state.editingSummary = false;
      render();
      break;


    case 'summary-generate':
      runStorySummary(false);
      break;

    case 'now-edit-toggle':
      state.editingNowState = !state.editingNowState;
      if (!state.editingNowState) saveSoon();
      if (state.nowModalOpen || state.charStatusModalOpen) renderModalHost();
      else render();
      break;

    case 'summary-edit-toggle':
      state.editingSummary = !state.editingSummary;
      if (!state.editingSummary) saveSoon();
      render();
      break;

    case 'settings-page':
      state.settingsPage = d.page;
      if (d.page === 'lorebook') {
        state.wbPage = 1;
        state.wbNewFormOpen = false;
        state.wbListTab = isInGameWorldbookContext() ? 'run' : 'global';
      }
      if (d.page === 'style') {
        state.stylePage = 1;
        state.styleNewOpen = false;
      }
      // 每次進入 API 頁面都先收起編輯面板（模型清單下拉也一起收）
      if (d.page === 'api') {
        state.apiEditOpen = false;
        state.apiEditId = '';
        state.showApiKey = false;
        closeModelPick();
      }
      render(true);
      break;

    case 'toggle-light-theme':
      state.lightTheme = !state.lightTheme;
      applyTheme();
      saveSoon();
      render();
      break;

    case 'toggle-display-language': {
      if (displayLanguage?.available) {
        displayLanguage.toggle();
        const language = getDisplayLanguageLabels();
        el.querySelector('.settings-language-current').textContent = language.current;
        el.querySelector('.settings-language-action').textContent = language.action;
      }
      break;
    }

    case 'install-app':
      openConfirmModal('installApp');
      break;

    case 'install-app-prompt':
      triggerInstallAppPrompt();
      break;

    case 'data-export':
      openConfirmModal('exportData');
      break;

    case 'data-export-no-api':
      state.confirmKind = '';
      renderModalHost();
      exportAllData(false);
      break;

    case 'data-export-with-api':
      state.confirmKind = '';
      renderModalHost();
      exportAllData(true);
      break;

    case 'data-clear-all': {
      openAppConfirm({
        title: '清空所有資料',
        lead: '確定要刪除瀏覽器中儲存的所有資料嗎？',
        detail: '這會清空所有劇本、存檔、角色頭像、世界書與 API Key，且無法復原。',
        iconName: 'trash',
        confirmLabel: '確定全部刪除',
        danger: true,
        onConfirm: async function () {
          isPurging = true;
          clearTimeout(saveTimer);
          saveTimer = null;
          savePending = null;
          try { await saveChain; } catch (e) { /* ignore */ }
          try { await purgeAllStorage(); } catch (e) { /* ignore */ }
          location.reload();
        }
      });
      break;
    }

    /* ---------- scripts ---------- */
    case 'script-add-toggle':
      state.addingScript = !state.addingScript;
      render();
      break;

    case 'script-add-save': {
      const title = String(state.newScriptDraft.title || '').trim();
      if (!title) { showToast('請輸入劇本名稱'); return; }
      state.scripts.push({
        id: 'sim_' + Date.now(),
        title: title,
        subtitle: 'CUSTOM SCRIPT',
        tag: '自訂劇本',
        status: 'new',
        savedNote: '',
        shortDesc: String(state.newScriptDraft.shortDesc || '').trim() || '自訂模擬器劇本。',
        quote: String(state.newScriptDraft.quote || '').trim(),
        longDesc: [String(state.newScriptDraft.shortDesc || '').trim() || '自訂模擬器劇本介紹。'],
        source: '手動建立'
      });
      state.newScriptDraft = { title: '', shortDesc: '', quote: '' };
      state.addingScript = false;
      saveSoon();
      render();
      showToast('已新增劇本「' + title + '」');
      break;
    }

    case 'script-del': {
      if (getBuiltinScriptSource(d.id)) {
        showToast('內建劇本無法刪除');
        return;
      }
      if (d.id === state.activeScriptId && guardNotGenerating('刪除目前劇本')) return;
      if (!state.scripts.some((s) => s.id === d.id)) return;
      state.confirmScriptId = d.id;
      openConfirmModal('deleteScript');
      break;
    }

    case 'script-saves-open':
      state.saveBrowserScriptId = d.id || '';
      renderModalHost();
      break;

    case 'script-saves-close':
      state.saveBrowserScriptId = '';
      renderModalHost();
      break;

    case 'script-saves-close-backdrop':
      if (e && e.target !== el) return;
      state.saveBrowserScriptId = '';
      renderModalHost();
      break;

    case 'script-saves-load':
      if (guardNotGenerating('讀取其他存檔')) break;
      state.saveBrowserScriptId = '';
      loadSaveById(d.id);
      break;

    case 'script-saves-export':
      exportSaveById(d.id);
      break;

    case 'script-saves-del':
      deleteSaveById(d.id);
      break;

    case 'script-load-saved': {
      const list = (state.saves || [])
        .filter((s) => s.scriptId === d.id)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!list.length) { showToast('這個劇本目前沒有存檔'); return; }
      loadSaveById(list[0].id);
      break;
    }

    case 'script-export':
      exportScriptJson(d.id);
      break;

    case 'script-edit-open':
      state.editingScriptId = d.id;
      state.view = 'script-edit';
      render(true);
      break;

    case 'script-edit-save':
      saveNow();
      showToast('已保存劇本設定');
      break;

    case 'script-reset-default': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      if (!s) return;
      const src = getBuiltinScriptSource(s.id);
      if (!src) return;
      const scriptId = s.id;
      openAppConfirm({
        title: '還原預設劇本',
        lead: '確定要將「' + s.title + '」還原成最新預設內容嗎？',
        detail: '你對這個劇本所做的修改都會被還原（本劇本的角色與玩家設定會保留）。',
        iconName: 'rotate',
        confirmLabel: '確定還原',
        danger: true,
        onConfirm: function () {
          const cur = state.scripts.find((x) => x.id === scriptId);
          if (!cur) return;
          const idx = state.scripts.indexOf(cur);
          const fresh = mergeBuiltinScript(cur, src);
          delete fresh.userEdited;
          state.scripts[idx] = fresh;
          saveNow();
          render(true);
          showToast('已將「' + fresh.title + '」還原成最新預設內容');
        }
      });
      break;
    }

    case 'script-sec-toggle':
      if (state.view === 'txt-import' && state.txtImport) {
        if (!state.txtImport.openSec) state.txtImport.openSec = {};
        state.txtImport.openSec[d.sec] = !state.txtImport.openSec[d.sec];
      } else {
        if (!state.scriptEditOpen) state.scriptEditOpen = {};
        state.scriptEditOpen[d.sec] = !state.scriptEditOpen[d.sec];
      }
      render();
      break;

    case 'txt-import-retry':
      runTxtAnalysis();
      break;

    case 'txt-import-toggle':
      state.txtImportOpen = !state.txtImportOpen;
      render();
      break;

    case 'txt-import-mode-toggle':
      state.txtImportMode = state.txtImportMode === 'file' ? 'paste' : 'file';
      render();
      break;

    case 'txt-paste-start':
      beginTxtImport(state.txtPasteDraft && state.txtPasteDraft.text, state.txtPasteDraft && state.txtPasteDraft.name);
      break;

    case 'txt-import-cancel':
      state.txtImport = null;
      state.view = 'scripts';
      render(true);
      break;

    case 'txt-import-toggle-fields':
      if (state.txtImport && state.txtImport.result) {
        state.txtImport.result.includeInitFields = !state.txtImport.result.includeInitFields;
        render();
      }
      break;

    case 'txt-import-toggle-now': {
      const f = state.txtImport && state.txtImport.result && state.txtImport.result.nowFields[Number(d.i)];
      if (f) { f.enabled = !f.enabled; render(); }
      break;
    }

    case 'txt-import-toggle-wb': {
      const e = state.txtImport && state.txtImport.result && state.txtImport.result.worldbookEntries[Number(d.i)];
      if (e) { e.enabled = !e.enabled; render(); }
      break;
    }

    case 'txt-import-toggle-filter': {
      const f = state.txtImport && state.txtImport.result && state.txtImport.result.filteredItems[Number(d.i)];
      if (f) { f.include = !f.include; render(); }
      break;
    }

    case 'txt-import-confirm':
      confirmTxtImport();
      break;

    case 'sf-add': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      if (!s) return;
      ensureScriptSchema(s);
      s[d.group].push({ id: 'f_' + Date.now(), label: '', type: 'short', options: [], allowRandom: true, allowCustom: false, allowNote: true, placeholder: '' });
      saveSoon();
      render();
      break;
    }

    case 'sf-del': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      if (!s || !Array.isArray(s[d.group])) return;
      s[d.group].splice(Number(d.i), 1);
      saveSoon();
      render();
      break;
    }

    case 'sf-move': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const list = s && s[d.group];
      if (!Array.isArray(list)) return;
      const idx = Number(d.i);
      const to = idx + Number(d.dir);
      if (to < 0 || to >= list.length) return;
      const item = list.splice(idx, 1)[0];
      list.splice(to, 0, item);
      saveSoon();
      render();
      break;
    }

    case 'sf-type': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.type = d.type;
      if (f.type === 'select' && !Array.isArray(f.options)) f.options = [];
      saveSoon();
      render();
      break;
    }

    case 'sf-opt-add': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      const inp = document.getElementById(d.input);
      if (!f || !inp) return;
      const parts = String(inp.value || '').split(/[\/／]/).map((x) => x.trim()).filter(Boolean);
      if (!parts.length) return;
      if (!Array.isArray(f.options)) f.options = [];
      parts.forEach((p) => { if (!f.options.includes(p)) f.options.push(p); });
      saveSoon();
      render();
      break;
    }

    case 'sf-opt-del': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f || !Array.isArray(f.options)) return;
      f.options.splice(Number(d.oi), 1);
      saveSoon();
      render();
      break;
    }

    case 'sf-toggle-random': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.allowRandom = f.allowRandom === false;
      saveSoon();
      render();
      break;
    }

    case 'sf-toggle-custom': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.allowCustom = f.allowCustom !== true;
      saveSoon();
      render();
      break;
    }

    case 'sf-toggle-note': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.allowNote = f.allowNote === false;
      saveSoon();
      render();
      break;
    }

    case 'script-now-tab':
      state.scriptNowTab = d.tab || 'global';
      render();
      break;

    case 'script-now-add': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      if (!s) return;
      ensureScriptSchema(s);
      s.nowFields.push({
        key: '', type: 'text', scope: state.scriptNowTab || 'global',
        defaultVal: '', startVal: 0, endVal: 100, noEnd: false
      });
      saveSoon();
      render();
      break;
    }

    case 'script-now-del': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      if (!s || !Array.isArray(s.nowFields)) return;
      const target = s.nowFields[Number(d.i)];
      if (isLockedAffinityField(target)) {
        showToast('「好感度」為全體 NPC 必備數值，無法刪除');
        return;
      }
      s.nowFields.splice(Number(d.i), 1);
      saveSoon();
      render();
      break;
    }

    case 'script-now-noend': {
      const s = state.scripts.find((x) => x.id === state.editingScriptId);
      const f = s && Array.isArray(s.nowFields) && s.nowFields[Number(d.i)];
      if (!f) return;
      f.noEnd = !f.noEnd;
      saveSoon();
      render();
      break;
    }

    case 'char-toggle-romance': {
      const c = findChar(d.id);
      if (!c || c.isPlayer) return;
      c.romanceable = !c.romanceable;
      if (c.romanceable) c.tier = 'important';
      if (getMember(c.id)) {
        if (c.romanceable && state.activeProtagonistIds.indexOf(c.id) < 0) state.activeProtagonistIds.push(c.id);
        if (!c.romanceable) state.activeProtagonistIds = state.activeProtagonistIds.filter((id) => id !== c.id);
      }
      if (!state.titleManual && state.activeScriptId) {
        const sessionScript = getScript(state.activeScriptId);
        state.simulatorTitle = buildSessionTitle(sessionScript ? sessionScript.title : '戀愛模擬器', state.activeProtagonistIds);
      }
      saveSoon();
      render();
      break;
    }

    case 'char-toggle-tier': {
      const c = findChar(d.id);
      if (!c || c.isPlayer) return;
      const next = (d.tier === 'important' || d.tier === 'other')
        ? d.tier
        : (c.tier === 'important' ? 'other' : 'important');
      if (next === 'other' && c.romanceable) {
        showToast('可攻略角色不能切換為其他 NPC，請先關閉「可攻略」');
        return;
      }
      if (c.tier === next) return;
      c.tier = next;
      saveSoon();
      render();
      break;
    }

    /* ---------- initialization ---------- */
    case 'init-start': {
      if (guardNotGenerating('重新開局')) break;
      if (state.sidebarOpen) { openConfirmModal('reconfig'); break; }
      const sid = d.scriptId || state.activeScriptId;
      state.sidebarOpen = false;
      // 有同劇本的草稿就自動接續，沒有才從頭開始
      state.init = loadInitDraft(sid, state.activeProtagonistIds);
      state.view = 'init';
      render(true);
      break;
    }

    case 'init-stage': {
     const nextStage = Number(d.stage) || 1;
     const ini = state.init;
     if (nextStage === 2 && !(ini.stage2Questions && ini.stage2Questions.length)) {
       if (!ini.stage2Loading) generateStage2();
       break;
     }
     if (nextStage === 3 && !(ini.stage3World && String(ini.stage3World).trim())) {
       if (!ini.stage3Loading) generateStage3();
       break;
     }
     if (nextStage === 4 && !ini.adaptDone) {
       showToast('請先在第三階段點擊開始，完成角色與世界書適配');
       break;
     }
     ini.stage = nextStage;
     ini.adaptConfirmOpen = (nextStage === 4);
     ini.transitActive = false;
     ini.stage2Error = '';
     ini.stage3Error = '';
     render(true);
     break;
   }

   case 'init-transit-retry': {
     const t = state.init.transitTarget;
     if (t === 'stage2') generateStage2();
     else if (t === 'stage3') generateStage3(state.init.lastAdjustNote || '');
     else if (t === 'adapt') launchFirstTurn();
     else if (t === 'turn1') launchFirstTurn({ skipAdapt: true });
     break;
   }

   case 'init-transit-back':
     state.init.transitActive = false;
     state.init.transitError = '';
     render(true);
     break;

case 'init-step':
     state.init.stage = 1;
     state.init.step = Number(d.step) || 1;
     render(true);
     break;

   case 'init-clear-draft': {
     openConfirmModal('initRestart');
     break;
   }

   case 'init-toggle-protag': {
     const id = d.id;
     if (isLockedProtag(id)) { showToast(LOCKED_PROTAG_NOTE); return; }
     const list = state.init.protagonistIds;
     const idx = list.indexOf(id);
     if (idx >= 0) list.splice(idx, 1);
     else list.push(id);
     invalidateInitDownstream(1, '本局主角');
     render();
     break;
   }

   case 'init-select-all-protags':
     state.init.protagonistIds = MAYDAY_MEMBERS.filter(function (m) { return !isLockedProtag(m.id); }).map(function (m) { return m.id; });
     invalidateInitDownstream(1, '本局主角');
     render();
     break;

   case 'init-p3-opt':
     setInitChoiceAnswer('p3', d.fid, d.val);
     invalidateInitDownstream(1, '玩家資料');
     render();
     break;

   case 'init-p4-opt':
     setInitChoiceAnswer('p4', d.fid, d.val);
     invalidateInitDownstream(1, '故事設定');
     render();
     break;

   case 'init-pov':
     state.init.povEnabled = d.val === 'on';
     invalidateInitDownstream(1, '視角設定');
     render();
     break;

   case 'init-band-freq':
     state.init.bandFreq = d.val;
     invalidateInitDownstream(1, '團員出場頻率');
     render();
     break;

   case 'init-s2-opt':
     setInitChoiceAnswer('stage2', d.qid, d.val);
     state.init.stage2Error = '';
     invalidateInitDownstream(2, '第二階段回答');
     render();
     break;

   case 'init-nick':
     setInitNicknameAnswer(d.val);
     state.init.stage2Error = '';
     invalidateInitDownstream(2, '稱呼設定');
     render();
     break;

   case 'init-s2-regen':
     generateStage2();
     break;

   case 'init-s3-regen':
     generateStage3();
     break;

   case 'init-toggle-adjust':
     state.init.showAdjustBox = !state.init.showAdjustBox;
     state.init.stage3Error = '';
     render();
     break;

   case 'init-s3-adjust': {
     const note = String(state.init.adjustText || '').trim();
     if (!note) { showToast('請先輸入想調整的內容'); return; }
     generateStage3(note);
     break;
   }

   case 'init-launch':
     launchFirstTurn();
     break;

    case 'ui-placeholder':
      showToast('目前為 UI 介面預覽，邏輯將於下一階段實作');
      break;

    /* ---------- API ---------- */
    case 'api-tutorial-toggle':
      state.apiTutorialOpen = !isApiTutorialOpen();
      render();
      break;

    case 'api-tutorial-tab':
      state.apiTutorialTab = d.tab === 'relay' ? 'relay' : 'official';
      render();
      break;

    case 'api-pick-toggle':
      // 本局選單的快速切換：只開關清單，不動「使用中」的來源
      if (!state.sidebarOpen) break;
      state.apiPickOpen = !state.apiPickOpen;
      renderSidebarHost();
      break;

    case 'api-quick-use': {
      const target = state.apiProfiles.find((p) => p.id === d.id);
      if (!target) break;
      state.activeApiId = target.id;
      state.apiPickOpen = false;
      saveNow();
      renderSidebarHost();
      showToast('已切換使用中的 API 來源：' + (target.name || '未命名來源'));
      break;
    }

    case 'api-select': {
      // 卡片裡的「使用」「刪除」有自己的動作，點它們不算點卡片（不會開關編輯面板）
      const inner = e && e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (inner && inner !== el) break;
      // 點一下卡片＝展開它的參數；再點同一張＝收起。這裡不改變「使用中」的來源。
      const sameOne = !!(state.apiEditOpen && state.apiEditId === d.id);
      state.apiEditOpen = !sameOne;
      state.apiEditId = sameOne ? '' : d.id;
      closeModelPick();
      state.showApiKey = false;
      saveSoon();
      render();
      break;
    }

    case 'api-use': {
      const target = state.apiProfiles.find((p) => p.id === d.id);
      if (!target) break;
      state.activeApiId = target.id;
      saveSoon();
      render();
      showToast('已切換使用中的 API 來源：' + (target.name || '未命名來源'));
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
      saveSoon();
      render();
      showToast('API 來源類型：' + preset.label);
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
      state.apiProfiles.push(p);
      // 第一次新增（原本沒有任何使用中的來源）才順便設成使用中；已經有在用的就維持不動
      if (!state.activeApiId || !state.apiProfiles.some((x) => x.id === state.activeApiId)) state.activeApiId = p.id;
      state.apiEditOpen = true;
      state.apiEditId = p.id;
      closeModelPick();
      saveSoon();
      render();
      showToast('已新增 API 來源設定');
      break;
    }

    case 'api-del': {
      if (!state.apiProfiles.length) return;
      const shownId = (editProfile() || {}).id || '';
      state.apiProfiles = state.apiProfiles.filter((p) => p.id !== d.id);
      if (state.activeApiId === d.id) state.activeApiId = state.apiProfiles[0] ? state.apiProfiles[0].id : '';
      // 刪掉的剛好是展開中的那一個（或已經沒有來源）就把編輯面板收起來
      if (!state.apiProfiles.length || d.id === shownId) {
        state.apiEditOpen = false;
        state.apiEditId = '';
        state.showApiKey = false;
      }
      if (state.modelListFor === d.id) closeModelPick();
      saveSoon();
      render();
      showToast('已移除該 API 來源');
      break;
    }

    case 'api-show-key':
      state.showApiKey = !state.showApiKey;
      render();
      break;

    case 'api-test':
      testApiConnection(editProfile());
      break;

    case 'api-models':
      fetchModelList();
      break;

    case 'api-models-open':
      // 已經讀過清單就直接打開，不重新讀取（要重新讀取請按「讀取模型」）
      if (state.modelListFor !== (editProfile() || {}).id || !state.modelList.length) break;
      state.modelPickOpen = true;
      state.modelQuery = '';
      render();
      focusModelSearch();
      break;

    case 'api-model-pick': {
      const p = editProfile();
      if (p && d.id) {
        p.model = d.id;
        closeModelPick();
        saveSoon();
        render();
        showToast('已套用模型：' + d.id);
      }
      break;
    }

    case 'reasoning-collapse': {
      const turn = state.turns[Number(d.t)];
      if (turn) turn.reasoningCollapsed = !turn.reasoningCollapsed;
      saveSoon();
      render();
      break;
    }

    case 'api-apply': {
      // 在編輯面板按「確認選用」＝把正在編輯的那一張設為使用中，然後回主頁
      const p = editProfile() || activeProfile();
      if (p) {
        const formatted = formatApiBaseUrl(p.baseUrl);
        if (formatted && formatted !== p.baseUrl) p.baseUrl = formatted;
        state.activeApiId = p.id;
      }
      state.apiEditOpen = false;
      state.apiEditId = '';
      closeModelPick();
      state.view = 'home';
      saveSoon();
      render(true);
      showToast('已套用 API 來源：' + (p && p.name ? p.name : '未命名來源'));
      break;
    }

    /* ---------- worldbooks ---------- */
    case 'wb-list-tab': {
      state.wbListTab = d.tab === 'global' ? 'global' : 'run';
      state.wbNewFormOpen = false;
      render();
      break;
    }

    case 'wb-new': {
      if (isInGameWorldbookContext()) {
        state.wbNewFormOpen = true;
        state.wbNewTitle = '';
        state.wbNewGlobalOnly = false;
        state.wbNewScope = (state.wbListTab === 'global') ? 'global' : 'run';
        render();
        const inp = document.getElementById('wb-new-title-input');
        if (inp) inp.focus();
        break;
      }
      const b = { id: 'wb_' + Date.now(), title: '新世界書', description: '', enabled: true, globalOnly: false, entries: [] };
      state.worldbooks.push(b);
      state.activeWbId = b.id;
      state.wbPage = 2;
      saveSoon();
      render(true);
      showToast('已建立新世界書');
      break;
    }

    case 'wb-new-global-only': {
      const inp = document.getElementById('wb-new-title-input');
      if (inp) state.wbNewTitle = inp.value;
      state.wbNewGlobalOnly = !state.wbNewGlobalOnly;
      render();
      break;
    }

    case 'wb-new-scope': {
      const inp = document.getElementById('wb-new-title-input');
      if (inp) state.wbNewTitle = inp.value;
      state.wbNewScope = d.scope === 'global' ? 'global' : 'run';
      render();
      break;
    }

    case 'wb-new-cancel': {
      state.wbNewFormOpen = false;
      state.wbNewTitle = '';
      state.wbNewGlobalOnly = false;
      render();
      break;
    }

    case 'wb-new-confirm': {
      const inp = document.getElementById('wb-new-title-input');
      const rawTitle = inp ? inp.value.trim() : String(state.wbNewTitle || '').trim();
      const title = rawTitle || '新世界書';
      const isGlobalOnly = !!state.wbNewGlobalOnly;
      const scope = isGlobalOnly ? 'global' : (state.wbNewScope === 'global' ? 'global' : 'run');
      const b = {
        id: 'wb_' + Date.now(),
        title: title,
        description: '',
        enabled: scope === 'global',
        globalOnly: isGlobalOnly,
        entries: []
      };
      state.worldbooks.push(b);
      if (!isGlobalOnly && scope === 'run') {
        if (!state.worldbookOverrides || typeof state.worldbookOverrides !== 'object') state.worldbookOverrides = {};
        state.worldbookOverrides[b.id] = true;
        upsertAutoSave();
      }
      state.wbNewFormOpen = false;
      state.wbNewTitle = '';
      state.wbNewGlobalOnly = false;
      state.activeWbId = b.id;
      state.wbPage = 2;
      saveSoon();
      render(true);
      showToast(isGlobalOnly ? '已建立新世界書（跨存檔固定）' : (scope === 'run' ? '已建立新世界書（僅在本局啟用）' : '已建立新世界書（全域預設啟用）'));
      break;
    }

    case 'wb-open':
      state.wbNewFormOpen = false;
      state.activeWbId = d.id;
      state.wbPage = 2;
      render(true);
      break;

    /* ---------- 文風素材 ---------- */
    case 'style-mode': {
      state.styleInjectMode = d.mode === 'periodic' ? 'periodic' : 'anchor3';
      saveSoon();
      render();
      break;
    }

    case 'style-new-open':
      state.styleNewOpen = !state.styleNewOpen;
      if (state.styleNewOpen) {
        state.styleNewDraft = { title: '', content: '', requireScript: '', note: '' };
      }
      render();
      if (state.styleNewOpen) {
        const inp = document.getElementById('style-new-title-input');
        if (inp) inp.focus();
      }
      break;

    case 'style-new-cancel':
      state.styleNewOpen = false;
      state.styleNewDraft = { title: '', content: '', requireScript: '', note: '' };
      render();
      break;

    case 'style-new-confirm': {
      const draft = state.styleNewDraft || {};
      const content = String(draft.content || '').replace(/\r\n?/g, '\n').trim();
      if (!content) {
        showToast('請先貼上範例文字內容');
        break;
      }
      const title = String(draft.title || '').trim() || ('自訂文風素材 #' + ((state.styleExcerpts || []).filter(function (x) { return x && !x.isDefault; }).length + 1));
      if (!Array.isArray(state.styleExcerpts)) state.styleExcerpts = [];
      const item = {
        id: 'style_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title: title,
        content: content,
        note: String(draft.note || '').trim(),
        enabled: true,
        isDefault: false,
        requireScript: String(draft.requireScript || '')
      };
      state.styleExcerpts.push(item);
      touchStyleAnchor(item.id, true);
      state.styleNewOpen = false;
      state.styleNewDraft = { title: '', content: '', requireScript: '', note: '' };
      saveSoon();
      render();
      showToast('已新增文風素材：' + title);
      break;
    }

    case 'style-open':
      state.styleNewOpen = false;
      state.activeStyleId = d.id;
      state.stylePage = 2;
      render(true);
      break;

    case 'style-back':
      state.stylePage = 1;
      render(true);
      break;

    case 'style-toggle': {
      if (e) e.stopPropagation();
      const item = (state.styleExcerpts || []).find(function (x) { return x && x.id === d.id; });
      if (!item) break;
      item.enabled = !(item.enabled !== false);
      touchStyleAnchor(item.id, item.enabled);
      saveSoon();
      render();
      break;
    }

    case 'style-delete': {
      const item = (state.styleExcerpts || []).find(function (x) { return x && x.id === d.id; });
      if (!item || item.isDefault) break;
      const styleId = d.id;
      openAppConfirm({
        title: '刪除文風素材',
        lead: '確定要刪除「' + (item.title || '未命名文風素材') + '」嗎？',
        iconName: 'trash',
        confirmLabel: '確定刪除',
        danger: true,
        onConfirm: function () {
          state.styleExcerpts = state.styleExcerpts.filter(function (x) { return x && x.id !== styleId; });
          touchStyleAnchor(styleId, false);
          state.stylePage = 1;
          state.activeStyleId = '';
          saveSoon();
          render(true);
          showToast('已刪除文風素材');
        }
      });
      break;
    }

    case 'wb-toggle-global-only': {
      const b = state.worldbooks.find((x) => x.id === d.id);
      if (!b) break;
      b.globalOnly = !b.globalOnly;
      saveSoon();
      render();
      showToast(b.globalOnly ? '已設為跨存檔固定（永遠跟隨全域開關）' : '已取消跨存檔固定（可於各存檔單獨開關）');
      break;
    }

    case 'wb-toggle-run': {
      if (e) e.stopPropagation();
      const b = state.worldbooks.find((x) => x.id === d.id);
      if (!b || b.globalOnly) break;
      const defaultOn = isWorldbookDefaultOnForRun(b);
      const nextOn = !isWorldbookEnabledForRun(b);
      if (!state.worldbookOverrides || typeof state.worldbookOverrides !== 'object') state.worldbookOverrides = {};
      if (nextOn === defaultOn) delete state.worldbookOverrides[b.id];
      else state.worldbookOverrides[b.id] = nextOn;
      upsertAutoSave();
      saveSoon();
      render();
      break;
    }

    case 'wb-toggle': {
      if (e) e.stopPropagation();
      const b = state.worldbooks.find((x) => x.id === d.id);
      if (b) b.enabled = !b.enabled;
      saveSoon();
      render();
      break;
    }

    case 'wb-export': {
      const b = state.worldbooks.find(function (x) { return x.id === d.id; });
      exportWorldbookJson(b);
      break;
    }

    case 'wb-delete': {
      if (state.worldbooks.length <= 1) return;
      state.worldbooks = state.worldbooks.filter((x) => x.id !== d.id);
      if (state.worldbookOverrides && typeof state.worldbookOverrides === 'object') {
        delete state.worldbookOverrides[d.id];
      }
      state.activeWbId = state.worldbooks[0] ? state.worldbooks[0].id : '';
      state.wbPage = 1;
      saveSoon();
      render();
      showToast('已刪除該世界書');
      break;
    }

    case 'wb-reset-default': {
      const b = currentBook();
      if (!b) return;
      const src = getBuiltinWorldbookSource(b.id);
      if (!src) return;
      const wbId = b.id;
      openAppConfirm({
        title: '還原預設世界書',
        lead: '確定要將「' + b.title + '」還原成最新預設內容嗎？',
        detail: '你對這本世界書的修改都會被還原（啟用／停用狀態會保留）。',
        iconName: 'rotate',
        confirmLabel: '確定還原',
        danger: true,
        onConfirm: function () {
          const cur = state.worldbooks.find(function (x) { return x.id === wbId; });
          if (!cur) return;
          const idx = state.worldbooks.indexOf(cur);
          const fresh = mergeBuiltinWorldbook(cur, src, false);
          delete fresh.userEdited;
          state.worldbooks[idx] = fresh;
          saveNow();
          render(true);
          showToast('已將「' + fresh.title + '」還原成最新預設內容');
        }
      });
      break;
    }

    case 'wb-back':
      state.wbPage = 1;
      render(true);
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
        secondaryKeys: '',
        scanDepth: 4,
        depth: 4,
        order: 100,
        probability: 100,
        content: ''
      };
      b.entries.push(e);
      state.activeEntryId = e.id;
      state.wbPage = 3;
      saveSoon();
      render(true);
      break;
    }

    case 'entry-open':
      state.activeEntryId = d.id;
      state.wbPage = 3;
      render(true);
      break;

    case 'entry-toggle': {
      const b = currentBook();
      if (!b) return;
      const e = b.entries.find((x) => x.id === d.id);
      if (e) e.enabled = !e.enabled;
      saveSoon();
      render();
      break;
    }

    case 'entry-delete': {
      const b = currentBook();
      if (!b) return;
      b.entries = b.entries.filter((x) => x.id !== d.id);
      state.activeEntryId = '';
      state.wbPage = 2;
      saveSoon();
      render(true);
      showToast('已刪除條目');
      break;
    }

    case 'entry-back':
      state.wbPage = 2;
      render(true);
      break;

    case 'entry-done':
      state.wbPage = 2;
      saveSoon();
      render(true);
      showToast('已儲存條目設定');
      break;

    case 'wb-auto-redetect':
      if (state.isRedetectingAutoWb) { showToast('正在重新判定固定條目，請稍候…'); return; }
      state.isRedetectingAutoWb = true;
      resolveAutoEntries(state.initSummary || '').then(function () {
        saveSoon();
        render();
        showToast('已重新判定本局固定條目');
      }).finally(function () {
        state.isRedetectingAutoWb = false;
      });
      break;

    case 'entry-strategy-pick': {
      const en = currentEntry();
      if (en) {
        en.strategy = (d.val === 'constant' || d.val === 'auto') ? d.val : 'keyword';
        saveSoon();
        render();
      }
      break;
    }

    case 'entry-pos-pick': {
      const en = currentEntry();
      if (en) {
        en.position = normalizeWorldbookPosition(d.val);
        saveSoon();
        render();
      }
      break;
    }

    case 'entry-step': {
      const en = currentEntry();
      if (en) {
        const field = d.field;
        const delta = Number(d.delta) || 0;
        const min = d.min === undefined || d.min === '' ? NaN : Number(d.min);
        const max = d.max === undefined || d.max === '' ? NaN : Number(d.max);
        let next = (Number(en[field]) || 0) + delta;
        if (!isNaN(min)) next = Math.max(min, next);
        if (!isNaN(max)) next = Math.min(max, next);
        en[field] = next;
        normalizeWorldbookEntry(en);
        saveSoon();
        render();
      }
      break;
    }

    /* ---------- reading / editing ---------- */
    case 'turn-edit': {
      const i = Number(d.t);
      const turn = state.turns[i];
      if (!turn) return;
      if (turn.isEditing) saveEditTurn(i);
      else startEditTurn(i);
      render();
      break;
    }

    case 'turn-save':
      saveEditTurn(Number(d.t));
      render();
      break;

    case 'turn-cancel': {
      const turn = state.turns[Number(d.t)];
      if (turn) { turn.isEditing = false; turn.editBuffer = null; }
      render();
      break;
    }

    case 'turn-reroll':
      rerollFromTurn(Number(d.t));
      break;

    case 'choice-edit-open': {
      const ti = Number(d.t);
      const t = state.turns[ti];
      if (!t || !t.playerChoice) return;
      state.editingChoiceIdx = ti;
      state.choiceEditDraft = {
        turnId: t.id,
        tag: t.playerChoice.tag || '',
        text: t.playerChoice.text || '',
        aiNotes: copyTurnAiNotes(t.aiNotes)
      };
      render();
      break;
    }

    case 'choice-edit-pick':
      state.choiceEditDraft.tag = d.key || '';
      state.choiceEditDraft.text = d.text || '';
      render();
      break;

    case 'choice-edit-note-add': {
      const notes = state.choiceEditDraft.aiNotes;
      const noteIdx = notes.push('') - 1;
      render();
      document.querySelector('[data-bind="choiceEditDraft.aiNotes.' + noteIdx + '"]')?.focus();
      break;
    }

    case 'choice-edit-note-delete':
      state.choiceEditDraft.aiNotes.splice(Number(d.i), 1);
      render();
      break;

    case 'choice-edit-cancel':
      state.editingChoiceIdx = -1;
      render();
      break;

    case 'choice-edit-apply': {
      const ti = Number(d.t);
      const draft = state.choiceEditDraft;
      const txt = draft.text.trim();
      if (!txt) { showToast('請輸入玩家行動內容'); return; }
      const t = state.turns[ti];
      if (!t || t.id !== draft.turnId || state.editingChoiceIdx !== ti) return;
      const opts = (t && Array.isArray(t.availableChoices)) ? t.availableChoices : [];
      const matched = opts.find((c) => c.text === txt);
      rerollFromTurn(ti, { tag: matched ? matched.key : '', text: txt, aiNotes: copyTurnAiNotes(draft.aiNotes) });
      break;
    }

    case 'msg-add': {
      const turn = state.turns[Number(d.t)];
      const blk = turn && turn.editBuffer && turn.editBuffer.blocks && turn.editBuffer.blocks[Number(d.b)];
      if (!blk || blk.type !== 'chat') return;
      const other = state.characters.find((c) => !c.isPlayer) || state.characters[0];
      blk.messages.push({
        characterId: other ? other.id : 'char_player',
        fallbackName: other ? other.name : '角色',
        text: ''
      });
      render();
      break;
    }

    case 'msg-del': {
      const turn = state.turns[Number(d.t)];
      const blk = turn && turn.editBuffer && turn.editBuffer.blocks && turn.editBuffer.blocks[Number(d.b)];
      if (!blk || blk.type !== 'chat') return;
      blk.messages.splice(Number(d.m), 1);
      render();
      break;
    }

    case 'block-move': {
      const turn = state.turns[Number(d.t)];
      const blocks = turn && turn.editBuffer && turn.editBuffer.blocks;
      if (!Array.isArray(blocks)) return;
      const from = Number(d.b);
      const to = from + Number(d.dir);
      if (to < 0 || to >= blocks.length) return;
      const item = blocks.splice(from, 1)[0];
      blocks.splice(to, 0, item);
      render();
      break;
    }

    case 'block-add': {
      const turn = state.turns[Number(d.t)];
      const blocks = turn && turn.editBuffer && turn.editBuffer.blocks;
      if (!Array.isArray(blocks)) return;
      const type = d.type || 'text';
      if (type === 'chat') {
        const other = state.characters.find((c) => !c.isPlayer) || state.characters[0];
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
        const protag = getMember((state.activeProtagonistIds && state.activeProtagonistIds[0]) || '');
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
      render();
      break;
    }

    case 'block-del': {
      const turn = state.turns[Number(d.t)];
      const blocks = turn && turn.editBuffer && turn.editBuffer.blocks;
      if (!Array.isArray(blocks)) return;
      blocks.splice(Number(d.b), 1);
      render();
      break;
    }

    case 'pov-add': {
      const turn = state.turns[Number(d.t)];
      if (!turn || !turn.editBuffer) return;
      if (!Array.isArray(turn.editBuffer.povs)) turn.editBuffer.povs = [];
      turn.editBuffer.povs.push({ charId: '', title: defaultPovTitle(), text: '' });
      render();
      break;
    }

    case 'pov-remove': {
      const turn = state.turns[Number(d.t)];
      if (!turn || !turn.editBuffer || !Array.isArray(turn.editBuffer.povs)) return;
      turn.editBuffer.povs.splice(Number(d.p), 1);
      render();
      break;
    }

    case 'pov-collapse': {
      const turn = state.turns[Number(d.t)];
      if (turn) turn.povCollapsed = !turn.povCollapsed;
      saveSoon();
      render();
      break;
    }

    case 'pov-tab': {
      const turn = state.turns[Number(d.t)];
      if (turn) {
        turn.activePovIdx = Number(d.povIdx) || 0;
        saveSoon();
        render();
      }
      break;
    }

    case 'ai-note-toggle':
      setAiNoteOpen(!aiNoteState.open);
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

    case 'choices-toggle':
      state.choicesExpanded = !state.choicesExpanded;
      render();
      lastMainScrollTop = getGameScroller().scrollTop;
      break;

    case 'choice': {
      const list = Array.isArray(state.choices) ? state.choices : [];
      const picked = list.find((c) => c.key === d.key);
      if (!picked) return;
      state.selectedChoiceKeys = [];
      sendPlayerAction(picked.key, picked.text);
      break;
    }

    case 'choice-toggle': {
      const key = d.key;
      if (!key) return;
      if (!Array.isArray(state.selectedChoiceKeys)) state.selectedChoiceKeys = [];
      const idx = state.selectedChoiceKeys.indexOf(key);
      if (idx >= 0) state.selectedChoiceKeys.splice(idx, 1);
      else state.selectedChoiceKeys.push(key);
      render();
      break;
    }

    case 'free-send': {
      if (state.isGenerating) return;
      const val = String(state.freeText || '').trim();
      const list = Array.isArray(state.choices) ? state.choices : [];
      const selKeys = Array.isArray(state.selectedChoiceKeys) ? state.selectedChoiceKeys : [];
      const selected = list.filter((c) => selKeys.indexOf(c.key) >= 0);

      if (!selected.length && !val) return;

      const parts = selected.map((c) => c.text);
      if (val) parts.push(val);
      const combinedText = parts.join('；');
      const combinedTag = selected.length ? selected.map((c) => c.key).join('+') : '';

      // 先不清空輸入；只有成功才清，失敗可原地重試
      sendPlayerAction(combinedTag, combinedText).then(function (ok) {
        if (ok) {
          state.freeText = '';
          state.selectedChoiceKeys = [];
          saveSoon();
          if (state.view === 'game') render();
        }
      });
      break;
    }

    /* ---------- sidebar ---------- */
    case 'pov-switch':
      state.showPov = !state.showPov;
      saveSoon();
      render();
      break;

    case 'char-open':
      state.activeCharId = d.id;
      state.sidebarPage = 'char-detail';
      renderSidebarHost();
      break;

    case 'char-now-toggle':
      if (!state.charNowOpen) state.charNowOpen = {};
      state.charNowOpen[d.id] = !state.charNowOpen[d.id];
      renderModalHost();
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
      state.characters.push(newChar);
      state.activeCharId = newChar.id;
      state.sidebarPage = 'char-detail';
      saveSoon();
      render();
      showToast('已新增角色，請填寫人物檔案');
      break;
    }

    case 'char-del': {
      const c = findChar(d.id);
      if (!c || c.isPlayer) return;
      state.characters = state.characters.filter((x) => x.id !== d.id);
      if (state.charNow) delete state.charNow[d.id];
      if (state.activeCharId === d.id) {
        state.activeCharId = '';
        state.sidebarPage = 'characters';
      }
      saveSoon();
      render();
      showToast('已移除角色「' + c.name + '」');
      break;
    }

    case 'char-clear-avatar': {
      const c = findChar(d.id);
      const field = AVATAR_FIELDS.indexOf(d.field) >= 0 ? d.field : 'avatar';
      if (c) {
        c[field] = '';
        c[field + 'Cleared'] = true;
        markBuiltinCharacterEdited(c);
      }
      saveSoon();
      render();
      break;
    }

    case 'char-reset-default': {
      const c = getBaseChar(state.activeCharId);
      if (!c) return;
      const src = getBuiltinCharacterSource(c.id);
      if (!src) return;
      const charId = c.id;
      openAppConfirm({
        title: '還原預設角色',
        lead: '確定要將「' + c.name + '」還原成最新預設內容嗎？',
        detail: '外貌、性格、說話習慣與自訂頭像都會被還原。',
        iconName: 'rotate',
        confirmLabel: '確定還原',
        danger: true,
        onConfirm: function () {
          const cur = getBaseChar(charId);
          if (!cur) return;
          const idx = state.characters.indexOf(cur);
          const fresh = mergeBuiltinCharacter(null, src);
          delete fresh.userEdited;
          state.characters[idx] = fresh;
          saveNow();
          render(true);
          showToast('已將「' + fresh.name + '」還原成最新預設內容');
        }
      });
      break;
    }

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
      state.saveFilter = d.value || 'all';
      render();
      break;

    case 'all-saves-filter-pick':
      state.allSavesScriptFilter = d.value || 'all';
      render();
      break;

    case 'save-conflict-resolve':
      resolveSaveImportConflict(d.mode);
      break;

    case 'save-conflict-close':
      if (e && el.classList.contains('modal-backdrop') && e.target !== el) return;
      state.saveImportConflict = null;
      renderModalHost();
      break;

    /* 舊版整組重設：目前沒有任何按鈕會觸發，保留僅為相容舊備份 */
    case 'reset-all':
      purgeAllStorage();
      state.simulatorTitle = '五月天｜戀愛模擬器';
      state.scripts = clone(DEFAULTS.scripts);
      state.activeScriptId = null;
      state.activeProtagonistIds = clone(DEFAULTS.activeProtagonistIds);
      state.showPov = true;
      state.apiProfiles = clone(DEFAULTS.apiProfiles);
      state.activeApiId = state.apiProfiles[0] ? state.apiProfiles[0].id : '';
      state.worldbooks = clone(DEFAULTS.worldbooks);
      state.activeWbId = state.worldbooks[0].id;
      state.characters = clone(DEFAULTS.characters);
      state.characters.forEach(ensureCharProfile);
      state.activeCharId = '';
      state.charNowOpen = {};
      state.charNow = {};
      state.meta = clone(DEFAULTS.meta);
      state.nowState = clone(DEFAULTS.nowState);
      state.storyEngine = '';
      state.initSummary = '';
      state.nowValues = {
        '好感度': 35,
        '世界動態': DEFAULTS.nowState.worldStatus,
        '目前局勢／還懸著的事': DEFAULTS.nowState.unresolved
      };
      state.storySummary = clone(DEFAULTS.storySummary);
      state.turns = clone(DEFAULTS.turns);
      state.choices = clone(CHOICES);
      state.saves = [];
      state.saveFilter = 'all';
      state.saveImportConflict = null;
      state.turns.forEach((t) => {
        t.isEditing = false;
        t.editBuffer = null;
        if (t.reasoningCollapsed == null) t.reasoningCollapsed = true;
      });
      state.wbPage = 1;
      state.activeEntryId = '';
      state.sidebarPage = 'menu';
      saveSoon();
      render(true);
      showToast('已恢復為預設模擬器資料');
      break;

    case 'sidebar-done': {
      const dirty = !!state.sidebarDirty;
      state.sidebarOpen = false;
      state.sidebarDirty = false;
      state.apiPickOpen = false;
      state.editingNowState = false;
      state.editingSummary = false;
      if (dirty) {
        saveNow();
        showToast('已儲存設定並套用');
        render();
      } else {
        renderSidebarHost();
      }
      break;
    }

    default:
      break;
  }
}

/* ---------- delegated events ---------- */
document.addEventListener('click', function (e) {
  document.querySelectorAll('details.save-filter-wrap[open]').forEach(function (d) {
    if (e.target && !d.contains(e.target)) d.removeAttribute('open');
  });
});
document.addEventListener('click', function (e) {
  const t = e.target.closest ? e.target.closest('[data-act]') : null;
  if (!t) return;
  if (t.tagName === 'INPUT' && t.type === 'file') return;
  handleAction(t.getAttribute('data-act'), t, e);
});

/* 點模型清單以外的地方就收起（Model ID 那一列算「清單的控制項」，點它不算外面）。
   這裡只把浮層拿掉、不重畫整頁，才不會讓剛點到的輸入框掉焦點。 */
function getCurrentReadingTurnIdx() {
  const turns = Array.isArray(state.turns) ? state.turns : [];
  if (!turns.length) return -1;
  const sc = getGameScroller();
  if (sc && sc.scrollHeight - sc.clientHeight - sc.scrollTop <= 80) {
    return turns.length - 1;
  }
  const header = document.querySelector('.header');
  const anchorY = (header ? header.getBoundingClientRect().bottom : 0) + 120;
  const cards = document.querySelectorAll('article.turn[data-turn-idx]');
  let bestIdx = turns.length - 1;
  let found = false;
  cards.forEach(function (card) {
    const rect = card.getBoundingClientRect();
    const idx = Number(card.getAttribute('data-turn-idx'));
    if (isNaN(idx)) return;
    if (!found) { bestIdx = idx; found = true; }
    if (rect.top <= anchorY) bestIdx = idx;
  });
  return bestIdx;
}

document.addEventListener('toggle', function (e) {
  const el = e.target;
  if (!el || el.id !== 'round-jump' || !el.open) return;
  const menu = el.querySelector('.round-jump-menu');
  if (!menu) return;
  const curIdx = getCurrentReadingTurnIdx();
  const options = menu.querySelectorAll('.round-jump-option');
  let activeOpt = null;
  options.forEach(function (opt) {
    const match = Number(opt.getAttribute('data-t')) === curIdx;
    opt.classList.toggle('is-current', match);
    if (match) activeOpt = opt;
  });
  if (activeOpt) {
    menu.scrollTop = Math.max(0, activeOpt.offsetTop - (menu.clientHeight - activeOpt.offsetHeight) / 2);
  }
}, true);

document.addEventListener('click', function (e) {
  const roundJump = document.getElementById('round-jump');
  if (roundJump && roundJump.open && e.target && e.target.closest && !e.target.closest('#round-jump')) {
    roundJump.open = false;
  }
  if (!state.modelPickOpen) return;
  if (!e.target || !e.target.closest) return;
  if (e.target.closest('.model-menu-anchor')) return;
  state.modelPickOpen = false;
  state.modelQuery = '';
  const menu = document.querySelector('.model-menu');
  if (menu) menu.remove();
});

/* 點 API 快速切換清單以外的地方就收起（清單本身與那顆列都算「裡面」） */
document.addEventListener('click', function (e) {
  if (!state.apiPickOpen) return;
  if (!e.target || !e.target.closest) return;
  if (e.target.closest('.api-pick-anchor')) return;
  state.apiPickOpen = false;
  renderSidebarHost();
});

/* 點擊「告訴 AI」面板以外的地方就收起（面板內按鈕仍由上方的 data-act 處理） */
document.addEventListener('click', function (e) {
  if (!aiNoteState.open) return;
  if (e.target && e.target.closest && e.target.closest('.ai-note-anchor')) return;
  // 部分面板動作會即時重繪，按鈕可能已脫離 DOM；只要是 AI 指示的操作就不算「點外面」。
  const actEl = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  const act = actEl ? String(actEl.getAttribute('data-act') || '') : '';
  if (act.indexOf('ai-note') === 0) return;
  setAiNoteOpen(false);
});

document.addEventListener('input', function (e) {
  if (!e.target) return;
  if (e.target.tagName === 'TEXTAREA' && e.target.classList && (e.target.classList.contains('wb-auto') || e.target.classList.contains('auto-grow'))) {
    autoGrowTextarea(e.target);
    if (e.target.id === 'free-input') syncFooterPadding();
  }
  if (e.target.id === 'aiNoteInput') {
    aiNoteState.draftText = e.target.value;
    return;
  }
  if (e.target.id === 'aiNoteEditInput') {
    aiNoteState.editText = e.target.value;
    return;
  }
});

document.addEventListener('input', function (e) {
  // 模型清單的搜尋框：只換下面的列，不動輸入框本身，游標才不會跳掉
  if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-model-search')) {
    state.modelQuery = e.target.value;
    paintModelRows();
    return;
  }

  const castBindEl = e.target.closest ? e.target.closest('[data-cast-bind]') : null;
  if (castBindEl) {
    const sc = state.view === 'init' ? getScript(state.init.scriptId) : getActiveScriptObj();
    if (sc) {
      const cast = ensureScriptCast(sc);
      setPath(cast, castBindEl.getAttribute('data-cast-bind'), castBindEl.value);
      saveSoon();
    }
    return;
  }

  const longDescEl = e.target.closest ? e.target.closest('[data-script-longdesc]') : null;
  if (longDescEl) {
    const s = state.scripts[Number(longDescEl.getAttribute('data-script-longdesc'))];
    if (s) {
      s.longDesc = String(longDescEl.value || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
      markBuiltinScriptEdited(s);
      saveSoon();
    }
    return;
  }

  const nowValEl = e.target.closest ? e.target.closest('[data-now-val]') : null;
  if (nowValEl) {
    const key = nowValEl.getAttribute('data-now-val');
    const type = nowValEl.getAttribute('data-now-type');
    if (!state.nowValues) state.nowValues = {};
    if (type === 'number') {
      state.nowValues[key] = nowValEl.value === '' ? null : Number(nowValEl.value);
    } else {
      state.nowValues[key] = nowValEl.value;
    }
    saveSoon();
    return;
  }

  const charNowEl = e.target.closest ? e.target.closest('[data-char-now-cid]') : null;
  if (charNowEl) {
    const cid = charNowEl.getAttribute('data-char-now-cid');
    const key = charNowEl.getAttribute('data-char-now-key');
    const type = charNowEl.getAttribute('data-char-now-type');
    if (!state.charNow) state.charNow = {};
    if (!state.charNow[cid]) state.charNow[cid] = {};
    state.charNow[cid][key] = type === 'number'
      ? (charNowEl.value === '' ? null : Number(charNowEl.value))
      : charNowEl.value;
    saveSoon();
    return;
  }

  const probEl = e.target.closest ? e.target.closest('[data-wb-prob]') : null;
  if (probEl) {
    const en = currentEntry();
    if (en) {
      const v = Math.max(0, Math.min(100, Number(probEl.value) || 0));
      en.probability = v;
      markBuiltinWorldbookEdited(currentBook());
      const lbl = document.getElementById('wb-prob-val');
      if (lbl) lbl.textContent = v + '%';
      saveSoon();
    }
    return;
  }

  const el = e.target.closest ? e.target.closest('[data-bind]') : null;
  if (!el) return;
  let v = el.value;
  if (el.dataset.type === 'number') v = v === '' ? 0 : Number(v);
  const bindPath = el.getAttribute('data-bind') || '';
  setPath(state, bindPath, v);
  markBuiltinEditedByPath(bindPath);
  if (bindPath === 'simulatorTitle') state.titleManual = true;
  const avatarBind = bindPath.match(/^characters\.(\d+)\.(avatar|socialAvatar)$/);
  if (avatarBind) {
    const ac = state.characters[Number(avatarBind[1])];
    if (ac) ac[avatarBind[2] + 'Cleared'] = !String(v || '').trim();
  }
  const styleBind = bindPath.match(/^styleExcerpts\.(\d+)\.(content|note)$/);
  if (styleBind) {
    const stItem = state.styleExcerpts && state.styleExcerpts[Number(styleBind[1])];
    if (stItem && stItem.enabled !== false) touchStyleAnchor(stItem.id, true);
    if (styleBind[2] === 'content') {
      const len = String(v || '').length;
      const cntEl = document.getElementById('style-char-count');
      if (cntEl) cntEl.textContent = len + ' 字';
      const hintEl = document.getElementById('style-length-hint');
      if (hintEl) hintEl.style.display = len > 2000 ? '' : 'none';
    }
  }
  if (bindPath === 'styleNewDraft.content') {
    const len = String(v || '').length;
    const cntEl = document.getElementById('style-new-char-count');
    if (cntEl) cntEl.textContent = len + ' 字';
    const hintEl = document.getElementById('style-new-length-hint');
    if (hintEl) hintEl.style.display = len > 2000 ? '' : 'none';
  }
  if (el.tagName === 'TEXTAREA' && el.classList && el.classList.contains('wb-auto')) {
    autoGrowTextarea(el);
  }
  if (/^init\.(p3Answers|p3Custom|p3Note|p4Answers|p4Custom|p4Note|p5)\./.test(bindPath)) {
    invalidateInitDownstream(1, '第一階段設定');
  } else if (/^init\.(stage2Custom|stage2Note)\./.test(bindPath)) {
    invalidateInitDownstream(2, '第二階段自訂回答');
  } else if (bindPath === 'init.nicknameCustom' || bindPath === 'init.nicknameNote') {
    invalidateInitDownstream(2, '稱呼設定');
  }
  if (bindPath === 'searchQuery') {
    if (e.isComposing) return;
    saveSoon();
    updateSearchResultsLive();
    return;
  }
  if (el.dataset.live === 'brand') {
    const b = document.getElementById('brand-title');
    if (b) b.textContent = v || '未命名模擬器';
  }
  if (bindPath.indexOf('init.') === 0) saveInitDraft();
  if (bindPath.indexOf('txtImport.') === 0 || bindPath.indexOf('txtPasteDraft.') === 0) return;
  saveSoon();
});

document.addEventListener('change', function (e) {
  const el = e.target;

  if (el.matches && el.matches('[data-cast-file]')) {
    const file = el.files && el.files[0];
    const cid = el.dataset.cid;
    const sc = getActiveScriptObj();
    el.value = '';
    if (!file || !sc || !cid) return;
    const cast = ensureScriptCast(sc);
    compressImageFile(file).then(function (dataUrl) {
      if (!dataUrl) return;
      if (cid === 'char_player') { cast.player.avatarMain = dataUrl; cast.player.avatarMainCleared = false; }
      else if (cast.members[cid]) cast.members[cid].avatarOverride = dataUrl;
      else {
        const npc = (cast.npcs || []).find(function (x) { return x.id === cid; });
        if (npc) npc.avatarMain = dataUrl;
      }
      saveSoon();
      render();
      showToast('已更新本劇本頭像');
    }).catch(function () { showToast('讀取圖片失敗'); });
    return;
  }

  if (el.matches && el.matches('[data-file]')) {
    const file = el.files && el.files[0];
    if (!file) return;
    const c = findChar(el.dataset.cid);
    if (!c) return;
    const field = AVATAR_FIELDS.indexOf(el.dataset.field) >= 0 ? el.dataset.field : 'avatar';
    el.value = '';
    compressImageFile(file).then(function (dataUrl) {
      if (!dataUrl) return;
      c[field] = dataUrl;
      c[field + 'Cleared'] = false;
      markBuiltinCharacterEdited(c);
      saveSoon();
      render();
      showToast('已更新「' + c.name + '」的' + (AVATAR_FIELD_LABELS[field] || '頭像') + '（約 ' + Math.round(dataUrl.length / 1024) + ' KB）');
    }).catch(function (err) {
      showToast(err && err.message === 'TOO_LARGE'
        ? '圖片超過 12 MB，請先用其他工具縮小再上傳'
        : '讀取圖片失敗，請換一張試試');
    });
    return;
  }

  if (el.matches && el.matches('[data-backup-import]')) {
    const file = el.files && el.files[0];
    el.value = '';
    if (file) importAllData(file);
    return;
  }

  if (el.matches && el.matches('[data-run-import]')) {
    const file = el.files && el.files[0];
    const targetId = el.getAttribute('data-run-import') || '';
    el.value = '';
    if (file) importRunFile(file, targetId);
    return;
  }

  if (el.matches && el.matches('[data-script-json-import]')) {
    const file = el.files && el.files[0];
    el.value = '';
    if (file) importScriptJsonFile(file);
    return;
  }

  if (el.matches && el.matches('[data-script-file]')) {
    const file = el.files && el.files[0];
    el.value = '';
    if (file) startTxtImport(file);
    return;
  }

  if (el.matches && el.matches('[data-wb-import]')) {
    const file = el.files && el.files[0];
    el.value = '';
    if (file) importWorldbookJson(file);
    return;
  }

  if (el.matches && el.matches('[data-style-import]')) {
    const file = el.files && el.files[0];
    el.value = '';
    if (file) importStyleTxtFile(file, '');
    return;
  }

  if (el.matches && el.matches('[data-style-replace]')) {
    const file = el.files && el.files[0];
    const targetId = el.getAttribute('data-style-replace') || '';
    el.value = '';
    if (file && targetId) importStyleTxtFile(file, targetId);
    return;
  }

  if (el.dataset && el.dataset.act === 'msg-char') {
    const turn = state.turns[Number(el.dataset.t)];
    const blk = turn && turn.editBuffer && turn.editBuffer.blocks && turn.editBuffer.blocks[Number(el.dataset.b)];
    const mi = Number(el.dataset.m);
    if (blk && blk.messages && blk.messages[mi]) {
      const m = blk.messages[mi];
      m.characterId = el.value;
      const c = findChar(el.value);
      m.fallbackName = c ? c.name : (m.fallbackName || '角色');
      saveSoon();
      render();
    }
    return;
  }

  if (el.dataset && el.dataset.act === 'script-now-type') {
    const s = state.scripts.find((x) => x.id === state.editingScriptId);
    const f = s && Array.isArray(s.nowFields) && s.nowFields[Number(el.dataset.i)];
    if (f && isLockedAffinityField(f)) return;
    if (f) {
      f.type = el.value;
      if (f.type === 'number') {
        if (f.startVal == null) f.startVal = 0;
        if (f.endVal == null) f.endVal = 100;
        if (typeof f.noEnd !== 'boolean') f.noEnd = false;
      }
      markBuiltinScriptEdited(s);
      saveSoon();
      render();
    }
    return;
  }

  if (el.dataset && el.dataset.act === 'script-now-scope') {
    const s = state.scripts.find((x) => x.id === state.editingScriptId);
    const f = s && Array.isArray(s.nowFields) && s.nowFields[Number(el.dataset.i)];
    if (f) {
      f.scope = el.value;
      markBuiltinScriptEdited(s);
      saveSoon();
      render();
    }
    return;
  }

  const bound = el.closest ? el.closest('[data-bind]') : null;
  if (bound && bound.tagName === 'SELECT') {
    let v = bound.value;
    if (bound.dataset.type === 'number') v = v === '' ? 0 : Number(v);
    const bindPath = bound.getAttribute('data-bind') || '';
    setPath(state, bindPath, v);
    markBuiltinEditedByPath(bindPath);
    if (bindPath.indexOf('init.') === 0) saveInitDraft();
    saveSoon();
    // 切換「文字／數值」時重畫，讓預設值輸入框的 data-type 跟著改變
    if (bindPath.indexOf('.nowFields.') !== -1 || bindPath.indexOf('.requireScript') !== -1 || bindPath === 'allSavesScriptFilter') render();
  }
});

document.addEventListener('paste', function (e) {
  const el = e.target;
  if (!isApiBaseUrlInput(el)) return;
  let pasted = '';
  try {
    const dt = e.clipboardData || window.clipboardData;
    if (dt) pasted = dt.getData('text') || '';
  } catch (err) { pasted = ''; }
  if (!pasted) return;
  e.preventDefault();
  const value = String(el.value || '');
  const start = typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
  const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
  const candidate = value.slice(0, start) + pasted + value.slice(end);
  const next = formatApiBaseUrl(candidate) || candidate.trim();
  el.value = next;
  setPath(state, el.getAttribute('data-bind') || '', next);
  warnIfInsecureApiUrl(next);
  saveSoon();
});

document.addEventListener('focusout', function (e) {
  if (e.target && e.target.id === 'title-input') {
    state.editingTitle = false;
    saveNow();
    render();
  }
  if (isApiBaseUrlInput(e.target)) {
    const next = formatApiBaseUrl(e.target.value);
    if (next) {
      if (e.target.value !== next) e.target.value = next;
      setPath(state, e.target.getAttribute('data-bind') || '', next);
      warnIfInsecureApiUrl(next);
      saveSoon();
    }
  }
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (state.apiPickOpen) {
      state.apiPickOpen = false;
      renderSidebarHost();
      return;
    }
    const roundJump = document.getElementById('round-jump');
    if (roundJump && roundJump.open) { roundJump.open = false; return; }
    if (state.modelPickOpen) {
      state.modelPickOpen = false;
      state.modelQuery = '';
      const menu = document.querySelector('.model-menu');
      if (menu) menu.remove();
      return;
    }
    if (state.confirmKind) { state.confirmKind = ''; state.confirmScriptId = ''; state.confirmReroll = null; state.confirmPayload = null; renderModalHost(); return; }
    if (state.saveImportConflict) { state.saveImportConflict = null; renderModalHost(); return; }
    if (state.saveBrowserScriptId) { state.saveBrowserScriptId = ''; renderModalHost(); return; }
    if (aiNoteState.open && aiNoteState.editingId) { cancelAiNoteEdit(); return; }
    if (aiNoteState.open) { setAiNoteOpen(false); return; }
    if (state.charStatusModalOpen) { state.charStatusModalOpen = false; state.editingNowState = false; renderModalHost(); return; }
    if (state.nowModalOpen) { state.nowModalOpen = false; state.editingNowState = false; renderModalHost(); return; }
    if (state.exitModalOpen) { state.exitModalOpen = false; render(); return; }
    if (state.searchOpen) { state.searchOpen = false; render(); return; }
    if (state.sidebarOpen) {
      const dirty = !!state.sidebarDirty;
      state.sidebarOpen = false;
      state.sidebarDirty = false;
      if (dirty) render();
      else renderSidebarHost();
      return;
    }
  }
  if (!e.target) return;
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    if (e.target.id === 'aiNoteInput') {
      e.preventDefault();
      addAiNoteEntry();
      return;
    }
    if (e.target.id === 'aiNoteEditInput') {
      e.preventDefault();
      saveAiNoteEdit();
      return;
    }
  }
  if (e.target.id === 'title-input' && e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    e.target.blur();
  }
  if (e.target.id === 'free-input' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    handleAction('free-send', e.target, e);
  }
});

document.addEventListener('compositionend', function (e) {
  if (e.target && e.target.id === 'search-input') {
    state.searchQuery = e.target.value || '';
    saveSoon();
    updateSearchResultsLive();
  }
});


/* ---------- boot ---------- */
try {
  if (syncBuiltinItems()) saveSoon();
} catch (e) {
  try { console.warn('[builtin sync] 內建項目同步失敗，沿用目前存檔：', e && e.message); } catch (err) {}
}
const detectedInApp = detectInAppBrowser();
if (detectedInApp && !state.confirmKind) {
  state.confirmKind = 'inAppBrowser';
  state.confirmPayload = { appName: detectedInApp };
}
render();
window.__MDS_BOOTED = true;
})();
