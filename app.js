
(async function () {
/* ============================================================
   五月天模擬器｜沉浸文游
   ============================================================ */
/* 檔案：app.js（v2.52 起從 index.html 抽出的主程式）
   載入順序：data.js → 各功能檔案 → app.js。這裡負責開機、畫面切換與共用操作。 */
/* ============================================================
   靜態資料：全部來自 data.js（window.AIRP_DATA）
   ------------------------------------------------------------
   角色卡、世界書、劇本、預設值、提示詞都不在這個檔案裡。
   物件／陣列一律深拷貝，避免遷移或重置改到 data.js 的原始範本。
   ============================================================ */
/* 共用資料與跨頁操作。各功能檔案保有自己的畫面與按鈕處理。 */
const appContext = {
  get acquireScreenWakeLock() { return acquireScreenWakeLock; },
  get activeGenAbort() { return activeGenAbort; },
  set activeGenAbort(value) { activeGenAbort = value; },
  get activeProfile() { return activeProfile; },
  get activeRunSaveOverride() { return activeRunSaveOverride; },
  set activeRunSaveOverride(value) { activeRunSaveOverride = value; },
  get AG_LEAF_SVG() { return AG_LEAF_SVG; },
  get AI_NOTE_STORAGE_KEY() { return AI_NOTE_STORAGE_KEY; },
  get aiNoteState() { return aiNoteState; },
  get APP_VERSION() { return APP_VERSION; },
  get applyCompletedBgTurn() { return applyCompletedBgTurn; },
  get applyOriginalMaydayDefaults() { return applyOriginalMaydayDefaults; },
  get applyParsedNewNpcs() { return applyParsedNewNpcs; },
  get applyTheme() { return applyTheme; },
  get attachRunningBgTurn() { return attachRunningBgTurn; },
  get BG_JOB_STORAGE_KEY() { return BG_JOB_STORAGE_KEY; },
  get clearPendingBgJob() { return clearPendingBgJob; },
  get disableTurnPushNotification() { return disableTurnPushNotification; },
  get enableTurnPushNotification() { return enableTurnPushNotification; },
  get getBgHelperUrl() { return getBgHelperUrl; },
  get isBgHelperReady() { return isBgHelperReady; },
  get isPushSupported() { return isPushSupported; },
  get normalizeHelperUrl() { return normalizeHelperUrl; },
  get resumePendingBgJob() { return resumePendingBgJob; },
  get startAndStreamBgTurn() { return startAndStreamBgTurn; },
  get streamBgJob() { return streamBgJob; },
  get ASSETS() { return ASSETS; },
  get autoGrowAllTextareas() { return autoGrowAllTextareas; },
  get AVAILABLE_PROTAG_IDS() { return AVAILABLE_PROTAG_IDS; },
  get AVATAR_FIELDS() { return AVATAR_FIELDS; },
  get AVATAR_SLOT_DEFS() { return AVATAR_SLOT_DEFS; },
  get avatarHTML() { return avatarHTML; },
  get avatarImgFor() { return avatarImgFor; },
  get avatarImgHTML() { return avatarImgHTML; },
  get backButton() { return backButton; },
  get buildAiNoteInstruction() { return buildAiNoteInstruction; },
  get buildDynamicContext() { return buildDynamicContext; },
  get buildInitDraftFromSaved() { return buildInitDraftFromSaved; },
  get buildMessages() { return buildMessages; },
  get buildSessionTitle() { return buildSessionTitle; },
  get buildSystemPrompt() { return buildSystemPrompt; },
  get buildTurnRecord() { return buildTurnRecord; },
  get callLLM() { return callLLM; },
  get captureActiveRunSaveOverride() { return captureActiveRunSaveOverride; },
  get CHAR_PROFILE_FIELDS() { return CHAR_PROFILE_FIELDS; },
  get cleanupAutumnGameFrames() { return cleanupAutumnGameFrames; },
  set cleanupAutumnGameFrames(value) { cleanupAutumnGameFrames = value; },
  get cleanupAutumnHome() { return cleanupAutumnHome; },
  set cleanupAutumnHome(value) { cleanupAutumnHome = value; },
  get clearInitDraft() { return clearInitDraft; },
  get clone() { return clone; },
  get copyTurnAiNotes() { return copyTurnAiNotes; },
  get currentRound() { return currentRound; },
  get DEFAULT_GLOBAL_ONLY_WB_IDS() { return DEFAULT_GLOBAL_ONLY_WB_IDS; },
  get defaultInitDraft() { return defaultInitDraft; },
  get defaultPovTitle() { return defaultPovTitle; },
  get DEFAULTS() { return DEFAULTS; },
  get deferredInstallPrompt() { return deferredInstallPrompt; },
  set deferredInstallPrompt(value) { deferredInstallPrompt = value; },
  get displayLanguage() { return displayLanguage; },
  get editProfile() { return editProfile; },
  get ensureAutoSaveExists() { return ensureAutoSaveExists; },
  get ensureCharProfile() { return ensureCharProfile; },
  get ensureScriptCast() { return ensureScriptCast; },
  get ensureScriptSchema() { return ensureScriptSchema; },
  get esc() { return esc; },
  get exportWorldbookJson() { return exportWorldbookJson; },
  get extractStreamView() { return extractStreamView; },
  get fetchModelList() { return fetchModelList; },
  get findChar() { return findChar; },
  get focusModelSearch() { return focusModelSearch; },
  get formatApiBaseUrl() { return formatApiBaseUrl; },
  get formatProtagonistNames() { return formatProtagonistNames; },
  get GAME_TURN_INITIAL() { return GAME_TURN_INITIAL; },
  get gameScrollMemory() { return gameScrollMemory; },
  set gameScrollMemory(value) { gameScrollMemory = value; },
  get gameVisibleCount() { return gameVisibleCount; },
  set gameVisibleCount(value) { gameVisibleCount = value; },
  get getActiveScriptObj() { return getActiveScriptObj; },
  get getAdaptCandidateWorldbooks() { return getAdaptCandidateWorldbooks; },
  get getBaseChar() { return getBaseChar; },
  get getBuiltinCharacterSource() { return getBuiltinCharacterSource; },
  get getBuiltinScriptSource() { return getBuiltinScriptSource; },
  get getBuiltinWorldbookSource() { return getBuiltinWorldbookSource; },
  get getGameScroller() { return getGameScroller; },
  get getGlobalNowFields() { return getGlobalNowFields; },
  get getMember() { return getMember; },
  get memberBackground() { return memberBackground; },
  get getMergedChar() { return getMergedChar; },
  get getNpcCustomFields() { return getNpcCustomFields; },
  get getScript() { return getScript; },
  get getScriptCharacters() { return getScriptCharacters; },
  get getTurnPovs() { return getTurnPovs; },
  get guardNotGenerating() { return guardNotGenerating; },
  get icon() { return icon; },
  get IMPORT_NL2() { return IMPORT_NL2; },
  get inferMemberIdFromTitle() { return inferMemberIdFromTitle; },
  get initDraftSuppressed() { return initDraftSuppressed; },
  set initDraftSuppressed(value) { initDraftSuppressed = value; },
  get initNowValuesForScript() { return initNowValuesForScript; },
  get isLockedProtag() { return isLockedProtag; },
  get isPlayerMsg() { return isPlayerMsg; },
  get isPurging() { return isPurging; },
  set isPurging(value) { isPurging = value; },
  get isWorldbookDefaultOnForRun() { return isWorldbookDefaultOnForRun; },
  get isWorldbookEnabledForRun() { return isWorldbookEnabledForRun; },
  get justLaunchedFirstTurn() { return justLaunchedFirstTurn; },
  set justLaunchedFirstTurn(value) { justLaunchedFirstTurn = value; },
  get lastGenAborted() { return lastGenAborted; },
  set lastGenAborted(value) { lastGenAborted = value; },
  get lastMainScrollTop() { return lastMainScrollTop; },
  set lastMainScrollTop(value) { lastMainScrollTop = value; },
  get LOCKED_PROTAG_NOTE() { return LOCKED_PROTAG_NOTE; },
  get lyricWrapObserver() { return lyricWrapObserver; },
  get markBuiltinCharacterEdited() { return markBuiltinCharacterEdited; },
  get matchCharacterByName() { return matchCharacterByName; },
  get matchesSaveFilter() { return matchesSaveFilter; },
  get MAYDAY_MEMBERS() { return MAYDAY_MEMBERS; },
  get mergeBuiltinCharacter() { return mergeBuiltinCharacter; },
  get mergeBuiltinScript() { return mergeBuiltinScript; },
  get mergeBuiltinWorldbook() { return mergeBuiltinWorldbook; },
  get migrateCharactersToScriptCast() { return migrateCharactersToScriptCast; },
  get msgName() { return msgName; },
  get newAiNoteId() { return newAiNoteId; },
  get nl2br() { return nl2br; },
  get normalizeWorldbookEntry() { return normalizeWorldbookEntry; },
  get normalizeWorldbookOverrides() { return normalizeWorldbookOverrides; },
  get normalizeWorldbookPosition() { return normalizeWorldbookPosition; },
  get normalizeWorldbookScopes() { return normalizeWorldbookScopes; },
  get getDefaultWorldbookScopes() { return getDefaultWorldbookScopes; },
  get getEffectiveEntryScopes() { return getEffectiveEntryScopes; },
  get NPC_NOW_FIELDS() { return NPC_NOW_FIELDS; },
  get onStreamDelta() { return onStreamDelta; },
  get openAppConfirm() { return openAppConfirm; },
  get openConfirmModal() { return openConfirmModal; },
  get OPENING_GUIDE() { return OPENING_GUIDE; },
  get OPT_BAND_FREQ() { return OPT_BAND_FREQ; },
  get ORIGINAL_MAYDAY_DEFAULTS() { return ORIGINAL_MAYDAY_DEFAULTS; },
  get OTHER_NPC_NOW_FIELDS() { return OTHER_NPC_NOW_FIELDS; },
  get parseAIResponse() { return parseAIResponse; },
  get parseCastAdaptXml() { return parseCastAdaptXml; },
  get parseNarrativeBlocks() { return parseNarrativeBlocks; },
  get parsePlayerProfileXml() { return parsePlayerProfileXml; },
  get parsePostCommentsText() { return parsePostCommentsText; },
  get parseWorldbookCheck() { return parseWorldbookCheck; },
  get pendingGameScrollRestore() { return pendingGameScrollRestore; },
  set pendingGameScrollRestore(value) { pendingGameScrollRestore = value; },
  get pendingTurnLyric() { return pendingTurnLyric; },
  set pendingTurnLyric(value) { pendingTurnLyric = value; },
  get pickRandomLyric() { return pickRandomLyric; },
  get PLAYER_NOW_FIELDS() { return PLAYER_NOW_FIELDS; },
  get purgeAllStorage() { return purgeAllStorage; },
  get storage() { return actionHandlers.storage; },
  get openRecovery() { return actionHandlers.backups.openRecovery; },
  get RELATIONSHIP_GUIDE() { return RELATIONSHIP_GUIDE; },
  get releaseScreenWakeLock() { return releaseScreenWakeLock; },
  get render() { return render; },
  get renderBlock() { return renderBlock; },
  get renderBookletStoryButton() { return renderBookletStoryButton; },
  get renderBookletTitle() { return renderBookletTitle; },
  get renderLyricText() { return renderLyricText; },
  get renderModalHost() { return renderModalHost; },
  get renderStreamThinking() { return renderStreamThinking; },
  get resolveAutoEntries() { return resolveAutoEntries; },
  get resolveChar() { return resolveChar; },
  get runCastAdapt() { return runCastAdapt; },
  get sameSender() { return sameSender; },
  get saveAiNoteState() { return saveAiNoteState; },
  get saveChain() { return saveChain; },
  set saveChain(value) { saveChain = value; },
  get saveNow() { return saveNow; },
  get saveNowAsync() { return saveNowAsync; },
  get savePending() { return savePending; },
  set savePending(value) { savePending = value; },
  get saveSlotCard() { return saveSlotCard; },
  get saveSlotOrder() { return saveSlotOrder; },
  get saveSoon() { return saveSoon; },
  get saveTimer() { return saveTimer; },
  set saveTimer(value) { saveTimer = value; },
  get scrollGameToBottom() { return scrollGameToBottom; },
  get scrollGameToGenerating() { return scrollGameToGenerating; },
  get SF_TYPE_IDS() { return SF_TYPE_IDS; },
  get SF_TYPES() { return SF_TYPES; },
  get showToast() { return showToast; },
  get SIDEBAR_SESSION_FRAME() { return SIDEBAR_SESSION_FRAME; },
  get SOCIAL_POST_FORMAT() { return SOCIAL_POST_FORMAT; },
  get stage2Template() { return stage2Template; },
  get stage3Template() { return stage3Template; },
  get startStreamPreview() { return startStreamPreview; },
  get state() { return state; },
  get stopStreamPreviewTimers() { return stopStreamPreviewTimers; },
  get STORAGE_KEY() { return STORAGE_KEY; },
  get streamHadNarrative() { return streamHadNarrative; },
  set streamHadNarrative(value) { streamHadNarrative = value; },
  get syncFooterPadding() { return syncFooterPadding; },
  get syncLyricLines() { return syncLyricLines; },
  get syncProtagIdsFromCast() { return syncProtagIdsFromCast; },
  get syncTurnReadyIndicator() { return syncTurnReadyIndicator; },
  get testApiConnection() { return testApiConnection; },
  get touchStyleAnchor() { return touchStyleAnchor; },
  get upsertAutoSave() { return upsertAutoSave; },
};
const actionHandlers = {};
const {
  initAutumnHome,
  renderHome
} = actionHandlers.home = window.MaydayFeatures.home(appContext);
const {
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
  watchLyricWrap
} = actionHandlers.story = window.MaydayFeatures.story(appContext);
const {
  buildInitDraftFromSaved,
  clearInitDraft,
  defaultInitDraft,
  getAdaptCandidateWorldbooks,
  invalidateInitDownstream,
  loadInitDraft,
  renderInitView,
  restartInitFlow,
  runCastAdapt,
  saveInitDraft
} = actionHandlers.setup = window.MaydayFeatures.setup(appContext);
const {
  deleteScriptById,
  ensureScriptSchema,
  getGlobalNowFields,
  getNpcCustomFields,
  initNowValuesForScript,
  isLockedAffinityField,
  renderScriptEditView,
  renderScriptsView,
  renderTxtImportView,
  startTxtImport
} = actionHandlers.scripts = window.MaydayFeatures.scripts(appContext);
const {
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
  resolveAutoEntries
} = actionHandlers.settings = window.MaydayFeatures.settings(appContext);
const {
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
  startSidebarReconfigure
} = actionHandlers.sidebar = window.MaydayFeatures.sidebar(appContext);
const {
  callLLM,
  fetchModelList,
  formatApiBaseUrl,
  testApiConnection,
  warnIfInsecureApiUrl
} = actionHandlers.connection = window.MaydayFeatures.connection(appContext);
const {
  BG_JOB_STORAGE_KEY,
  clearPendingBgJob,
  disableTurnPushNotification,
  enableTurnPushNotification,
  getBgHelperUrl,
  isBgHelperReady,
  isPushSupported,
  normalizeHelperUrl,
  resumePendingBgJob,
  startAndStreamBgTurn,
  streamBgJob
} = actionHandlers.backgroundHelper = window.MaydayFeatures.backgroundHelper(appContext);
const {
  buildAiNoteInstruction,
  buildDynamicContext,
  buildMessages,
  buildSystemPrompt,
  touchStyleAnchor
} = actionHandlers.prompts = window.MaydayFeatures.prompts(appContext);
const {
  extractStreamView,
  matchCharacterByName,
  parseAIResponse,
  parseCastAdaptXml,
  parseNarrativeBlocks,
  parsePlayerProfileXml,
  parsePostCommentsText,
  parseWorldbookCheck
} = actionHandlers.replyFormat = window.MaydayFeatures.replyFormat(appContext);
const {
  isAnyGenerationActive,
  onStreamDelta,
  paintStreamPreview,
  renderStreamThinking,
  startStreamPreview,
  stopStreamPreviewTimers
} = actionHandlers.streamPreview = window.MaydayFeatures.streamPreview(appContext);
const {
  captureActiveRunSaveOverride,
  flushSaveNow,
  loadSaved,
  purgeAllStorage,
  saveNow,
  saveNowAsync,
  saveSoon
} = actionHandlers.storage = window.MaydayFeatures.storage(appContext);
const {
  copyTurnAiNotes,
  importAllData,
  importRunFile,
  importScriptJsonFile,
  matchesSaveFilter,
  renderAllSavesView,
  renderScriptSavesModal,
  saveSlotCard,
  saveSlotOrder,
  upsertAutoSave
} = actionHandlers.backups = window.MaydayFeatures.backups(appContext);

const AIRP = window.AIRP_DATA;
const __copyData = function (v) { return JSON.parse(JSON.stringify(v)); };
// 版本號唯一來源是 data.js 的 __version；畫面要顯示版本時一律讀這裡，不要再寫死
const APP_VERSION = (AIRP && AIRP.__version) || '';
const displayLanguage = window.MaydayLanguage;
// 分頁標題的版本號在這裡補上（index.html 的 <title> 不再寫死，避免兩份不同步）
try { if (APP_VERSION) document.title = '五月紀事｜沉浸文游 ' + APP_VERSION; } catch (e) {}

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
  const extra = el.id === 'free-input' ? 0 : 2;
  const raw = Math.max(min, (el.scrollHeight || 0) + extra);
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
  chatBubbles: '<path d="M5 4h8q4 0 4 4v2q0 4-4 4H8l-4 3 .4-3.4Q1 13 1 10V8q0-4 4-4ZM20 9q3 .5 3 4v2q0 2.5-2.5 3.5L21 21l-4-2h-4q-3 0-3.5-2"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5Z"/><path d="M8 3v18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6Z"/><path d="M12 17v4"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/>',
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
let initDraftSuppressed = false;

// 早期補字只用於舊版原卡。已編輯的卡與八欄以後的角色卡保留現有內容。
function needsLegacyProfilePatch(c) {
  return c && c.profile && !c.userEdited && c.profile.typing === undefined;
}

let toastTimer = null;
window.__MDS_READING = true;
const saved = await loadSaved();
window.__MDS_READING = false;
if (actionHandlers.storage.paused) {
  window.__MDS_BOOTED = true;
  actionHandlers.backups.openRecovery(actionHandlers.storage.paused);
  return;
}

const state = Object.assign({
  simulatorTitle: '五月天｜戀愛模擬器',
  titleManual: false,
  scripts: clone(DEFAULTS.scripts),
  activeScriptId: (saved && saved.activeScriptId) ? saved.activeScriptId : null,
  activeProtagonistIds: clone(DEFAULTS.activeProtagonistIds),
  showPov: true,
  lightTheme: false,
  bgHelperEnabled: false,
  bgHelperUrl: '',
  bgNotifyEnabled: false,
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
      wb_ashin_char: 1, wb_ashin_trivia: 1, wb_mayday_world: 1, wb_mayday_bond: 1, wb_ashin_romance: 1,
      wb_monster_char: 1, wb_monster_trivia: 1, wb_monster_romance: 1,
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
      if (book.id === 'wb_ashin_char' || book.id === 'wb_ashin_trivia') book.requireProtag = 'char_ashin';
      if (book.id === 'wb_monster_char' || book.id === 'wb_monster_trivia') book.requireProtag = 'char_monster';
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
      if (!needsLegacyProfilePatch(c)) return;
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
      if (!needsLegacyProfilePatch(c) || c.id !== "char_ashin") return;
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
      if (!needsLegacyProfilePatch(c)) return;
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
      if (!needsLegacyProfilePatch(c)) return;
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
      if (!needsLegacyProfilePatch(c)) return;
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
      if (!needsLegacyProfilePatch(c)) return;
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
      if (!needsLegacyProfilePatch(c)) return;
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
  { key: 'doing', label: '在做什麼／接下來要做什麼', placeholder: '' },
  { key: 'thought', label: '內心想法', placeholder: '當下的情緒與沒說出口的獨白…' },
  { key: 'knowledge', label: '知道／不知道', placeholder: '' },
  { key: 'secret', label: '藏著的事', placeholder: '還沒說開的心思或秘密…' }
];

/* 其他 NPC 採用精簡追蹤：只記關係與動向，升級為重要 NPC 後才會展開內心、認知與秘密 */
const OTHER_NPC_NOW_FIELDS = NPC_NOW_FIELDS.slice(0, 2);

const PLAYER_NOW_FIELDS = [
  { key: 'situation', label: '目前處境／在忙的事', placeholder: '' },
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
    background: leg?.profile?.typing === undefined && leg?.profile?.background ? String(leg.profile.background) : def.background,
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

  // 保留預設主角本體（char_player，供獨立聊天室個人檔案與開局「套用預設主角」使用）
  const existingPlayer = (state.characters || []).find(function (c) { return c && c.id === 'char_player'; });
  const playerBase = existingPlayer ? existingPlayer : {
    id: 'char_player',
    name: '你',
    role: '',
    age: '',
    avatar: '',
    avatarMain: '',
    isPlayer: true,
    profile: { background: '' }
  };
  playerBase.id = 'char_player';
  playerBase.isPlayer = true;
  if (typeof playerBase.name !== 'string') playerBase.name = '你';
  if (typeof playerBase.role !== 'string') playerBase.role = '';
  if (typeof playerBase.age !== 'string') playerBase.age = '';
  if (typeof playerBase.avatarMain !== 'string') playerBase.avatarMain = '';
  if (!playerBase.profile || typeof playerBase.profile !== 'object') playerBase.profile = {};
  if (typeof playerBase.profile.background !== 'string') playerBase.profile.background = '';

  // 五位五月天成員本體，並移除不該留在本體的劇本欄位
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
    const defaults = BUILTIN_CHARACTERS.find(c => c && c.id === m.id)?.profile;
    const cards = window.MaydayMemberProfile;
    Object.assign(existing.profile, cards.select(existing.profile, defaults, cards.fields));
    return existing;
  });
  state.characters = [playerBase].concat(nextBases);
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
  'socialThreadsCleared', 'socialAvatarCleared',
  'customPreset'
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
  if (existing && Array.isArray(existing.scopes)) fresh.scopes = normalizeWorldbookScopes(existing.scopes, []);
  else fresh.scopes = normalizeWorldbookScopes(fresh.scopes, getDefaultWorldbookScopes(fresh.id));
  if (existing && existing._defaultOffSynced) fresh._defaultOffSynced = true;
  if (existing && existing._chatScopeDefaultSynced) fresh._chatScopeDefaultSynced = true;
  const prevById = {};
  ((existing && existing.entries) || []).forEach(function (e) { if (e && e.id) prevById[e.id] = e; });
  const srcIds = {};
  fresh.entries = (fresh.entries || []).map(function (e) {
    if (!e || !e.id) return e;
    srcIds[e.id] = true;
    // 舊總表的開關和適用範圍由拆出的六條一起繼承。
    const prev = prevById[e.id] || (source.id === 'wb_mayday_world' && e.id.startsWith('bw_74_') &&
      prevById.bw_74?.title === '單曲｜非專輯曲目總表（EP／單曲／合作／附錄）' && prevById.bw_74);
    // 舊版內建稱呼表只在換成新版說明時關閉一次，之後保留玩家開關。
    const oldNames = source.id === 'wb_ashin_char' && e.id === 'be_x1' &&
      prev && prev.description === '依關係位置決定的稱呼與禁語' && !existing.userEdited;
    // 合併前的團員生活只關閉一次，之後保留玩家開關。
    const oldBandLife = source.id === 'wb_mayday_bond' && e.id === 'mm_02' &&
      prev && prev.description === '團員生活（非助攻）' && !existing.userEdited;
    if (!oldNames && !oldBandLife && prev && typeof prev.enabled === 'boolean') e.enabled = prev.enabled;
    if (prev && Array.isArray(prev.scopes)) e.scopes = normalizeWorldbookScopes(prev.scopes, []);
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
  if (!book || window.MaydayMemberProfile.isLockedBuiltinWorldbook(book)) return;
  if (getBuiltinWorldbookSource(book.id) && !book.userEdited) book.userEdited = true;
}
function markBuiltinCharacterEdited(character) {
  if (!character) return;
  if (!getMember(character.id) && getBuiltinCharacterSource(character.id) && !character.userEdited) character.userEdited = true;
  character._updatedAt = Date.now();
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
    'wb_stone_romance',
    'wb_masa_romance',
    'wb_ming_romance'
  ];
  for (const book of state.worldbooks) {
    if (window.MaydayMemberProfile.migrateAshinLoreIds(book)) changed = true;
  }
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
    const lockedBook = window.MaydayMemberProfile.isLockedBuiltinWorldbook(src);
    if (!cur || (!lockedBook && cur.userEdited)) return;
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
    if (!cur) return;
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

// 舊劇本把內建背景複製到每位成員。只有仍是原文的欄位跟著本體走。
// 舊劇本會把當時的預設背景抄進角色欄。只辨認完全相同的原文，劇本另寫的背景仍優先。
const previousAshinBackground = "身分與邊界：陳信宏，1975 年生，台北北投人；五月天主唱、詞曲核心、造夢者；STAYREAL 主理人，相信音樂。生活進度獨立於任何人，練團、錄音、巡演、團員、獨處皆為優先項；有權說不，拒絕不需理由。\n能力與短板：強項在詞、文字、概念、旋律、舞台掌控、美感（問創作、美感、人生方向能給好觀察與比喻）。短板在數學（5 分）、3C 不熟、生活雜務、打遊戲菜——可愛不是笨，遇數學／邏輯／技術直接投降（「這我真的不會。叫怪獸教你。」）。\n閱讀與日常：書讀得多（含漫畫與雜書），聊天會突然引用冷門意象或書中句子，但不掉書袋、不解釋典故。忙起來會消失幾天，忙完就回來；會忘記約定、遲到、累到回家直接睡。";
function memberBackground(id, scriptText) {
  const original = ORIGINAL_MAYDAY_DEFAULTS[id]?.background;
  if (id === 'char_ashin' && scriptText === previousAshinBackground) return original;
  if (typeof scriptText === 'string' && scriptText !== original) return scriptText;
  return getBaseChar(id)?.profile?.background ?? original ?? '';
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
      customPreset: String(base.customPreset || '').trim(),
      profile: {
        ...window.MaydayMemberProfile.select(base.profile, null, window.MaydayMemberProfile.story),
        appearance: mergedApp,
        background: memberBackground(id, sub.background)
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
const DEFAULT_GLOBAL_ONLY_WB_IDS = ['wb_narrative_craft', 'wb_chat_style', 'wb_language_standard', 'wb_custom_slot', 'wb_by77_zonghe'];
// 預設同時套用於「主線＋聊天」的內建世界書（角色書、戀愛書、五月天共用資料、語言規範）
const DEFAULT_BOTH_SCOPE_WB_IDS = [
  'wb_mayday_world', 'wb_mayday_bond', 'wb_mayday_material', 'wb_language_standard',
  'wb_ashin_char', 'wb_ashin_trivia', 'wb_ashin_romance',
  'wb_monster_char', 'wb_monster_trivia', 'wb_monster_romance',
  'wb_stone_char', 'wb_stone_trivia', 'wb_stone_romance',
  'wb_masa_char', 'wb_masa_trivia', 'wb_masa_romance',
  'wb_ming_char', 'wb_ming_trivia', 'wb_ming_romance'
];
function getDefaultWorldbookScopes(bookId) {
  if (bookId === 'wb_chat_style') return ['chat'];
  if (DEFAULT_BOTH_SCOPE_WB_IDS.indexOf(bookId) >= 0) return ['story', 'chat'];
  return ['story'];
}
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
  // 舊存檔一次性同步：將 Q1 決議的內建世界書預設補上「聊天」（只跑一次，不覆寫玩家後續手動調整）
  if (DEFAULT_BOTH_SCOPE_WB_IDS.indexOf(b.id) >= 0 && !b._chatScopeDefaultSynced) {
    const cur = Array.isArray(b.scopes) ? b.scopes.slice() : ['story'];
    if (cur.indexOf('chat') < 0) cur.push('chat');
    b.scopes = cur;
    b._chatScopeDefaultSynced = true;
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

function normalizeWorldbookScopes(raw, fallback) {
  const def = Array.isArray(fallback) ? fallback.slice() : ['story'];
  if (!Array.isArray(raw)) return def;
  const out = [];
  if (raw.indexOf('story') >= 0) out.push('story');
  if (raw.indexOf('chat') >= 0) out.push('chat');
  return out;
}

function getEffectiveEntryScopes(entry, book) {
  if (entry && Array.isArray(entry.scopes)) return normalizeWorldbookScopes(entry.scopes, []);
  return normalizeWorldbookScopes(book && book.scopes, getDefaultWorldbookScopes(book && book.id));
}

function normalizeWorldbookEntry(e) {
  if (!e || typeof e !== 'object') return;
  if (typeof e.enabled !== 'boolean') e.enabled = true;
  if (Array.isArray(e.scopes)) e.scopes = normalizeWorldbookScopes(e.scopes, []);
  else if ('scopes' in e) delete e.scopes;
  if (e.strategy !== 'constant' && e.strategy !== 'keyword' && e.strategy !== 'auto') e.strategy = 'keyword';
  e.position = normalizeWorldbookPosition(e.position);

  if (e.strategy === 'keyword') {
    // 舊版填了次要詞時，主要詞必須搭配它，且可跨回合。只轉換一次。
    const legacy = e.conditionalKeys == null && /[^,，、;；\s]/.test(e.secondaryKeys || '');
    if (legacy) {
      e.conditionalKeys = e.keys || '';
      e.keys = '';
      e.matchDistance = null;
    }
    e.conditionalKeys ??= '';
    e.excludeKeys ??= '';
    if (e.matchDistance !== null) {
      const distance = Number(e.matchDistance);
      e.matchDistance = Number.isSafeInteger(distance) && distance >= 0 ? distance : 50;
    }
  }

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
  b.scopes = normalizeWorldbookScopes(b.scopes, getDefaultWorldbookScopes(b.id));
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
      conditionalKeys: item.conditionalKeys == null ? undefined : toKeyStr(item.conditionalKeys),
      excludeKeys: toKeyStr(item.excludeKeys),
      matchDistance: item.matchDistance,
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
        conditionalKeys: e.conditionalKeys,
        excludeKeys: e.excludeKeys,
        matchDistance: e.matchDistance,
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
let isPurging = false;
let savePending = null;
let saveChain = Promise.resolve();
let activeRunSaveOverride = null;

document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') flushSaveNow();
});
window.addEventListener('pagehide', function () { flushSaveNow(); });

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
  if (document.visibilityState === 'visible') {
    if (isAnyGenerationActive()) acquireScreenWakeLock();
    resumePendingBgJob();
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
  if (window.MaydayChatApp && typeof window.MaydayChatApp.syncTheme === 'function') {
    window.MaydayChatApp.syncTheme(Boolean(state.lightTheme));
  }
}

let modalCloseTimer = null;

function renderModalHost() {
  const host = document.getElementById('modal-host');
  if (!host) return;

  const html = renderNowModal() + renderCharStatusModal() + renderScriptSavesModal() + renderSaveConflictModal() + renderConfirmModal();
  const currentBox = host.querySelector('.modal-box');

  if (!html) {
    const backdrops = host.querySelectorAll('.modal-backdrop');
    if (!backdrops.length) {
      host.innerHTML = '';
      return;
    }
    const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) {
      clearTimeout(modalCloseTimer);
      host.innerHTML = '';
      return;
    }
    backdrops.forEach(function (bd) { bd.classList.add('is-closing'); });
    clearTimeout(modalCloseTimer);
    modalCloseTimer = setTimeout(function () {
      if (host.querySelector('.modal-backdrop.is-closing')) {
        host.innerHTML = '';
      }
    }, 200);
    return;
  }

  clearTimeout(modalCloseTimer);

  // 若同一個彈窗已經開著（或正在關閉中被重新打開），只更新內容，不重建 backdrop，
  // 避免每次點擊彈窗內按鈕都重播 fade / modal-in 動畫而閃爍。
  if (currentBox && html) {
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    if (wrap.children.length === 1 && host.children.length === 1) {
      const nextBackdrop = wrap.firstElementChild;
      const nextBox = nextBackdrop ? nextBackdrop.querySelector('.modal-box') : null;
      const currentBackdrop = currentBox.parentElement;
      if (nextBox && currentBackdrop && nextBackdrop.getAttribute('data-act') === currentBackdrop.getAttribute('data-act')) {
        currentBackdrop.classList.remove('is-closing');
        currentBox.innerHTML = nextBox.innerHTML;
        autoGrowAllTextareas(currentBox);
        return;
      }
    }
  }

  host.innerHTML = html;
  autoGrowAllTextareas(host);
  const newBox = host.querySelector('.modal-box');
  if (newBox) {
    const firstFocusable = newBox.querySelector('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])');
    if (firstFocusable && typeof firstFocusable.focus === 'function') {
      firstFocusable.focus({ preventScroll: true });
    }
  }
  syncBackGuard();
}

/* ---------- 主線閱讀位置：離開再回來時，停在上次看到的地方 ---------- */
const GAME_TURN_INITIAL = 10;
let gameVisibleCount = GAME_TURN_INITIAL;
let isRestoringGameScroll = false;
let gameScrollMemory = -1;
let pendingGameScrollRestore = false;
let lastMainScrollTop = 0;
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
  if (!pendingGameScrollRestore && !isRestoringGameScroll) {
    syncScrollRevealChoices(sc);
    if (sc.scrollTop <= 360 && getVisibleTurnStartIndex() > 0) {
      loadOlderTurns();
    }
  }
}, true);
let cleanupAutumnHome = null;
let cleanupAutumnGameFrames = null;

const AG_LEAF_SVG = '<svg class="ag-leaf" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.5 4.5c-5.8.2-10.2 2.9-12.3 7.6-.6 1.4-.9 2.9-.9 4.4l-2.3 2.3a.75.75 0 1 0 1.06 1.06l2.3-2.3c1.5 0 3-.3 4.4-.9 4.7-2.1 7.4-6.5 7.6-12.3a.5.5 0 0 0-.5-.5zM8.6 15.4c.5-2.6 2.5-5.6 6.2-7.5-2.8 2.2-4.6 4.7-5.4 7.3-.3.1-.5.1-.8.2z"/></svg>';

const SIDEBAR_SESSION_FRAME =
  '<div class="preview-sidebar-frame" aria-hidden="true">' +
    buildSidebarCornerSvg('tl') +
    buildSidebarCornerSvg('tr') +
    buildSidebarCornerSvg('br') +
    buildSidebarCornerSvg('bl') +
  '</div>';

function renderBookletStoryButton() {
  const storyBtn = state.activeScriptId
    ? '<button type="button" class="btn settings-header-icon settings-header-story' + (state.unreadTurnRound ? ' is-turn-ready' : '') + '" data-act="view-game" aria-label="切換至主線">' +
        '<svg class="ic" viewBox="8 -4 56 56" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M36 12Q26 5 13 8Q11 8.5 11 11V35Q11 37 13 36.5Q26 34 36 41V12Q46 5 59 8Q61 8.5 61 11V35Q61 37 59 36.5Q46 34 36 41"/></svg>' +
      '</button>'
    : '';
  const toChatMenu = state.view === 'settings';
  const chatBtn = '<button type="button" class="btn settings-header-icon" data-act="' + (toChatMenu ? 'open-chat-settings' : 'view-chat') + '" aria-label="' + (toChatMenu ? '切換至聊天室設定' : '切換至聊天室') + '">' +
    icon('chatBubbles') +
  '</button>';
  return '<div class="row settings-header-actions">' + storyBtn + chatBtn + '</div>';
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

// 只在本分頁的瀏覽紀錄記住位置，不寫進玩家存檔，也不增加返回步數。
function rememberPage(page) {
  try {
    if (JSON.stringify(history.state?.maydayPage) === JSON.stringify(page)) return;
    history.replaceState({ ...history.state, maydayPage: page }, '');
  } catch (e) { /* 瀏覽器限制時仍可照常遊玩 */ }
}

function canGoBackInMain() {
  if (window.MaydayChatApp?.isOpen()) {
    return Boolean(window.MaydayChatApp.canGoBack && window.MaydayChatApp.canGoBack());
  }
  if (
    state.modelPickOpen || state.confirmKind || state.saveImportConflict ||
    state.saveBrowserScriptId || aiNoteState.open || state.charStatusModalOpen ||
    state.nowModalOpen || state.exitModalOpen || state.searchOpen || state.sidebarOpen
  ) return true;
  return state.view !== 'home';
}

function syncBackGuard() {
  try {
    if (!canGoBackInMain()) return;
    if (history.state && history.state.maydayBackGuard) return;
    history.pushState({ ...(history.state || {}), maydayBackGuard: true }, '');
  } catch (e) { /* 瀏覽器限制時不影響遊玩 */ }
}

function handleMainSystemBack() {
  if (window.MaydayChatApp?.isOpen()) {
    return Boolean(window.MaydayChatApp.handleSystemBack && window.MaydayChatApp.handleSystemBack());
  }
  const roundJump = document.getElementById('round-jump');
  if (roundJump && roundJump.open) { roundJump.open = false; return true; }
  if (state.modelPickOpen) {
    state.modelPickOpen = false;
    state.modelQuery = '';
    const menu = document.querySelector('.model-menu');
    if (menu) menu.remove();
    return true;
  }
  if (state.confirmKind) {
    state.confirmKind = ''; state.confirmScriptId = ''; state.confirmReroll = null; state.confirmPayload = null;
    renderModalHost();
    return true;
  }
  if (state.saveImportConflict) { state.saveImportConflict = null; renderModalHost(); return true; }
  if (state.saveBrowserScriptId) { state.saveBrowserScriptId = ''; renderModalHost(); return true; }
  if (aiNoteState.open && aiNoteState.editingId) { cancelAiNoteEdit(); return true; }
  if (aiNoteState.open) { setAiNoteOpen(false); return true; }
  if (state.charStatusModalOpen) { state.charStatusModalOpen = false; state.editingNowState = false; renderModalHost(); return true; }
  if (state.nowModalOpen) { state.nowModalOpen = false; state.editingNowState = false; renderModalHost(); return true; }
  if (state.exitModalOpen) { state.exitModalOpen = false; render(); return true; }
  if (state.searchOpen) { state.searchOpen = false; render(); return true; }
  if (state.sidebarOpen) {
    const dirty = !!state.sidebarDirty;
    state.sidebarOpen = false;
    state.sidebarDirty = false;
    if (dirty) render();
    else renderSidebarHost();
    return true;
  }
  if (state.view === 'settings') {
    if (state.settingsPage && state.settingsPage !== 'menu') {
      state.settingsPage = 'menu';
      render(true);
      return true;
    }
    if (state.settingsFromChat && window.MaydayChatApp?.openProfileMenu) {
      state.settingsFromChat = false;
      window.MaydayChatApp.openProfileMenu();
      return true;
    }
    state.view = 'home';
    render(true);
    return true;
  }
  if (state.view === 'char-detail') { state.view = 'characters'; render(true); return true; }
  if (state.view === 'script-edit' || state.view === 'txt-import') { state.view = 'scripts'; render(true); return true; }
  if (state.view !== 'home') { state.view = 'home'; render(true); return true; }
  return false;
}

window.addEventListener('popstate', function () {
  if (handleMainSystemBack()) {
    syncBackGuard();
  }
});

function getReloadPage() {
  try {
    if (!location.hash && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
      return history.state?.maydayPage;
    }
  } catch (e) { /* 無法讀取時沿用原本入口 */ }
  return null;
}

function render(resetScroll) {
  if (cleanupAutumnHome) cleanupAutumnHome();
  if (cleanupAutumnGameFrames) cleanupAutumnGameFrames();
  if (lyricWrapObserver) lyricWrapObserver.disconnect();
  // 刻意保留（稽核 MIX-02）：開局問答期間每次重畫都順手存一次草稿，確保中途離開不會丟。
  // 若要改成「畫歸畫、存歸存」，必須把各輸入事件都補上存檔，漏一個就會掉草稿。
  if (state.view === 'init') saveInitDraft();
  if (state.view !== 'home' && window.MaydayChatApp && !window.MaydayChatApp.isOpen()) {
    window.MaydayChatApp.dismissNotification();
  }
  applyTheme();
  if (!window.MaydayChatApp?.isOpen()) {
    syncBackGuard();
    rememberPage({
      view: state.view,
      scriptId: state.view === 'game' ? state.activeScriptId : undefined,
      fromChat: state.view === 'settings' && !!state.settingsFromChat
    });
  }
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
  mountVoiceSettings();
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
  const headerTitle = inGame ? state.simulatorTitle : '五月紀事';

  return '' +
    '<header class="header' + (inGame && state.lightTheme ? ' autumn-game-header' : '') + '">' +
      '<div class="topbar">' +
        '<button class="icon-btn" data-act="view-home" aria-label="回到五月紀事主頁">' + icon('crown') + '</button>' +
        '<div class="brand">' +
          (inGame && state.editingTitle
            ? '<input id="title-input" class="title-input" data-bind="simulatorTitle" data-live="brand" value="' + esc(state.simulatorTitle) + '">'
            : (inGame
                ? '<button class="title-btn" data-act="title-edit"><span id="brand-title">' + esc(headerTitle) + '</span>' + icon('pen', 'pen') + '</button>'
                : '<button class="title-btn" data-act="view-home"><span>' + esc(headerTitle) + '</span></button>')) +
        '</div>' +
        '<div class="top-actions">' +
          (inGame
            ? '<button class="icon-btn" data-act="view-chat" aria-label="切換至聊天室">' + icon('chatBubbles') + '</button>' +
              '<button class="icon-btn" data-act="search-open" aria-label="搜尋劇情紀錄">' + icon('search') + '</button>' +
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

/* ---------- 規則書分析：整份原文一次送出，不切段、不摘要 ---------- */
const IMPORT_NL = String.fromCharCode(10);
const IMPORT_NL2 = IMPORT_NL + IMPORT_NL;

/* ============================================================
   Script Editor (Accordion + Structured Field Builder)
   ============================================================ */

const SF_TYPES = [
  { id: 'short', label: '一句話' },
  { id: 'long', label: '一段話' },
  { id: 'select', label: '幾個選一個' }
];
const SF_TYPE_IDS = SF_TYPES.map(function (x) { return x.id; });

/* ============================================================
   Game (reading) view
   ============================================================ */

let justLaunchedFirstTurn = false;
let pendingTurnLyric = '';

const lyricWrapObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver((entries) => entries.forEach(({ target }) => syncLyricLines(target)))
  : null;

if (document.fonts) {
  document.fonts.addEventListener('loadingdone', function () {
    document.querySelectorAll('.save-lyric, .turn-lyric').forEach(syncLyricLines);
  });
}
function backButton(label, act, extra) {
  return '<button class="btn" data-act="' + act + '"' + (extra || '') + '>' + icon('arrowLeft') + '<span>' + label + '</span></button>';
}

/* ---------- 加入主螢幕（獨立 App 模式偵測與安裝觸發） ---------- */
let deferredInstallPrompt = null;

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
const AVATAR_SLOT_DEFS = [
  { kind: 'main', field: 'avatarMain', label: '主要', note: 'P2・角色卡' },
  { kind: 'chat', field: 'avatar', label: '聊天', note: '對話' },
  { kind: 'x', field: 'socialX', label: 'X', note: '社群' },
  { kind: 'ig', field: 'socialIG', label: 'IG', note: '社群' },
  { kind: 'threads', field: 'socialThreads', label: 'Threads', note: '社群' }
];
const AVATAR_FIELDS = AVATAR_SLOT_DEFS.map(function (s) { return s.field; }).concat(['socialAvatar']);
const AVATAR_FIELD_LABELS = { avatarMain: '主要頭像', avatar: '聊天頭像', socialX: 'X 頭像', socialIG: 'IG 頭像', socialThreads: 'Threads 頭像', socialAvatar: '社交頭像' };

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
        '<div class="install-card-desc">確認安裝後即可從主螢幕開啟。</div>' +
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
          '<div class="install-lead">手機瀏覽器（特別是 iPhone）若超過一週沒打開網頁，可能會自動清掉存檔。加到主螢幕後，手機會把它當成獨立 App，存檔比較不會不見、能全螢幕遊玩，iPhone 也能正常接收手機鎖屏通知。</div>' +
          guideHtml +
          migrateNote +
        '</div>' +
        '<div class="modal-foot" style="flex-direction:column;gap:8px">' + footHtml + '</div>' +
      '</div>' +
    '</div>';
  }

  if (kind === 'backupChoices') {
    const p = state.confirmPayload;
    const rows = p.choices.map(function (item) {
      return '<div class="backup-choice"><label class="export-opt-row">' +
        '<input type="checkbox" id="import-opt-' + item.key + '"' + (item.checked ? ' checked' : '') + '>' +
        '<span class="export-opt-text"><strong>' + esc(item.label) + '</strong><small>' + esc(item.hint) + '</small></span></label>' +
        (item.mode ? '<select id="import-mode-' + item.key + '" aria-label="' + esc(item.label) + '匯入方式">' +
          '<option value="append">' + esc(item.mode) + '</option>' +
          '<option value="replace">' + esc(item.replace) + '</option></select>' : '') + '</div>';
    }).join('');
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="匯入備份資料">' +
        '<div class="modal-head"><div class="drawer-title">' + icon('upload') + '<span>匯入備份資料</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button></div>' +
        '<div class="modal-body" style="gap:8px"><div>勾選要匯入的項目，未勾選的資料會保留。</div>' + rows + '</div>' +
        '<div class="modal-foot"><button class="btn btn-primary btn-lg" data-act="backup-review">下一步</button>' +
          '<button class="btn btn-lg" data-act="confirm-modal-close">取消</button></div>' +
      '</div></div>';
  }

  // 匯出全部資料：預設勾選主線、聊天室、世界書與偏好設定；API 金鑰預設不勾選，皆可由玩家自選
  if (kind === 'exportData') {
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="匯出全部資料">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('download') + '<span>匯出全部資料</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body" style="gap:8px">' +
          '<div style="font-size:13px;line-height:1.6;color:var(--text)">請勾選要一併打包的項目：</div>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="export-opt-story" checked>' +
            '<span class="export-opt-text"><strong>主線故事與存檔</strong><small>劇本、目前進度、主線存檔、角色頭像與摘要</small></span>' +
          '</label>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="export-opt-chat" checked>' +
            '<span class="export-opt-text"><strong>聊天室資料</strong><small>所有聊天紀錄、個人檔案、記憶、行事曆與多存檔</small></span>' +
          '</label>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="export-opt-settings" checked>' +
            '<span class="export-opt-text"><strong>世界書與偏好設定</strong><small>世界書、文風素材、深淺色主題</small></span>' +
          '</label>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="export-opt-api">' +
            '<span class="export-opt-text"><strong>API 連線設定與金鑰</strong><small>包含 AI 金鑰與語音合成金鑰（預設不匯出）</small></span>' +
          '</label>' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div>若勾選含金鑰，匯出檔案請妥善保管，切勿分享或公開上傳。</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot" style="flex-direction:column;gap:8px">' +
          '<button class="btn btn-primary btn-lg" style="width:100%" data-act="data-export-confirm">' + icon('download') + '<span>匯出備份檔</span></button>' +
          '<button class="btn btn-lg" style="width:100%" data-act="confirm-modal-close">取消</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // 清除資料：讓玩家自行勾選要清除的範圍（主線、聊天室、AI 與語音金鑰），預設不勾選以防誤刪
  if (kind === 'clearDataChoices') {
    return '<div class="modal-backdrop center" data-act="confirm-modal-close-backdrop">' +
      '<div class="modal-box compact" role="dialog" aria-label="清除資料">' +
        '<div class="modal-head">' +
          '<div class="drawer-title">' + icon('trash') + '<span>清除資料</span></div>' +
          '<button class="icon-btn" data-act="confirm-modal-close" aria-label="取消">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body" style="gap:8px">' +
          '<div style="font-size:13px;line-height:1.6;color:var(--text)">請勾選要刪除的項目，未勾選的資料會完整保留：</div>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="clear-opt-story">' +
            '<span class="export-opt-text"><strong>主線故事與設定</strong><small>劇本、目前進度、主線存檔、角色頭像、世界書與偏好設定</small></span>' +
          '</label>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="clear-opt-chat">' +
            '<span class="export-opt-text"><strong>獨立聊天室</strong><small>所有世界線、對話紀錄、個人檔案、記憶、行事曆、壁紙與主動設定</small></span>' +
          '</label>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="clear-opt-api">' +
            '<span class="export-opt-text"><strong>AI 與語音金鑰</strong><small>主線 API 連線設定與金鑰、Fish Audio 語音金鑰與語音快取</small></span>' +
          '</label>' +
          '<label class="export-opt-row">' +
            '<input type="checkbox" id="clear-opt-diagnostics">' +
            '<span class="export-opt-text"><strong>生成紀錄</strong><small>本機保留的輸入、回覆與標記，未包含在遊戲備份中</small></span>' +
          '</label>' +
          '<div class="warn-banner">' + icon('alertTriangle') +
            '<div>刪除後無法復原，建議先使用「匯出全部資料」留一份備份。</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot" style="flex-direction:column;gap:8px">' +
          '<button class="btn btn-danger btn-lg" style="width:100%" data-act="data-clear-review">' + icon('trash') + '<span>下一步</span></button>' +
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
let streamHadNarrative = false;
let activeGenAbort = null;
let lastGenAborted = false;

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

  if (actionHandlers.home.handleAction(act, d) !== false) return;
  if (actionHandlers.story.handleAction(act, d) !== false) return;
  if (actionHandlers.setup.handleAction(act, d) !== false) return;
  if (actionHandlers.scripts.handleAction(act, e, d) !== false) return;
  if (actionHandlers.settings.handleAction(act, el, e, d) !== false) return;
  if (actionHandlers.sidebar.handleAction(act, el, e, d) !== false) return;
  if (actionHandlers.streamPreview.handleAction(act, d) !== false) return;
  if (actionHandlers.backups.handleAction(act, el, e, d) !== false) return;

  switch (act) {

    case 'back-to-init':
      state.settingsFromInit = false;
      state.view = 'init';
      render(true);
      break;

    case 'back-to-chat':
    case 'open-chat-settings':
    case 'back-to-chat-settings':
      if (window.MaydayChatApp && typeof window.MaydayChatApp.openProfileMenu === 'function') {
        state.settingsFromChat = false;
        state.settingsReturnToChat = false;
        window.MaydayChatApp.openProfileMenu();
      } else if (window.MaydayChatApp && typeof window.MaydayChatApp.open === 'function') {
        state.settingsFromChat = false;
        state.settingsReturnToChat = false;
        window.MaydayChatApp.open('');
      } else {
        location.href = 'chat.html';
      }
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

    /* ---------- exit script reminder modal ---------- */
    case 'exit-modal-open':
      state.exitModalOpen = true;
      render();
      break;

    case 'exit-modal-close':
      state.exitModalOpen = false;
      render();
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

    case 'exit-save-and-leave': {
      if (guardNotGenerating('退出劇本') || actionHandlers.storage.saving) break;
      upsertAutoSave();
      const scriptId = state.activeScriptId;
      state.activeScriptId = '';
      actionHandlers.storage.confirmSave('已儲存進度並退出劇本').then(ok => {
        if (!ok) { state.activeScriptId = scriptId; return; }
        state.unreadTurnRound = 0;
        state.exitModalOpen = false;
        state.sidebarOpen = false;
        state.view = 'scripts';
        render(true);
      });
      break;
    }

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

    /* ---------- scripts ---------- */

    /* ---------- initialization ---------- */

    case 'ui-placeholder':
      showToast('目前為 UI 介面預覽，邏輯將於下一階段實作');
      break;

    /* ---------- API ---------- */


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

    /* ---------- worldbooks ---------- */

    /* ---------- 文風素材 ---------- */

    /* ---------- reading / editing ---------- */

    /* ---------- sidebar ---------- */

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
  if (e.target && e.target.closest && (e.target.closest('#chat-host') || e.target.closest('#chat-dm-notify-banner'))) return;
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
      const bindPath = castBindEl.getAttribute('data-cast-bind');
      const prevName = bindPath === 'player.name' ? String((cast.player && cast.player.name) || '') : '';
      setPath(cast, bindPath, castBindEl.value);
      if (bindPath === 'player.name' && prevName !== String(castBindEl.value || '') && cast.player) {
        cast.player.handleX = '';
        cast.player.handleIG = '';
        cast.player.handleThreads = '';
        ['player.handleX', 'player.handleIG', 'player.handleThreads'].forEach(function (k) {
          const hEl = document.querySelector('[data-cast-bind="' + k + '"]');
          if (hEl) hEl.value = '';
        });
      }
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
  if (el.dataset.type === 'wb-distance') {
    v = v === '' ? null : Math.max(0, Math.round(Number(v)));
    if (v !== null && !Number.isSafeInteger(v)) v = 50;
    if (v !== null && String(v) !== el.value) el.value = v;
  }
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
  if (window.MaydayChatApp && window.MaydayChatApp.isOpen()) return;
  if (e.key === 'Tab') {
    const host = document.getElementById('modal-host');
    const boxes = host ? host.querySelectorAll('.modal-backdrop:not(.is-closing) .modal-box') : null;
    const activeBox = boxes && boxes.length ? boxes[boxes.length - 1] : null;
    if (activeBox) {
      const focusables = Array.from(activeBox.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
      )).filter(function (el) {
        return el.offsetParent !== null && !el.closest('[hidden]');
      });
      if (focusables.length) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!activeBox.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
    }
  }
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
  if ((e.key === 'Enter' || e.key === ' ') && e.target.tagName === 'LABEL' && e.target.getAttribute('role') === 'button') {
    const fileInput = e.target.querySelector('input[type="file"]');
    if (fileInput) {
      e.preventDefault();
      fileInput.click();
      return;
    }
  }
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
  // 開啟另一個分頁只更新畫面中的內建素材，等玩家有操作再一起儲存。
  if (syncBuiltinItems() && !saved) saveSoon();
} catch (e) {
  try { console.warn('[builtin sync] 內建項目同步失敗，沿用目前存檔：', e && e.message); } catch (err) {}
}
const detectedInApp = detectInAppBrowser();
if (detectedInApp && !state.confirmKind) {
  state.confirmKind = 'inAppBrowser';
  state.confirmPayload = { appName: detectedInApp };
} else if (!detectedInApp && !state.confirmKind && location.protocol !== 'file:' && !isStandaloneApp()) {
  const isMobile = isIOSDevice() || /Android|webOS|Mobile|Tablet/i.test(navigator.userAgent || '');
  let seenInstallTip = false;
  try { seenInstallTip = localStorage.getItem('mayday_sim_install_tip_seen_v1') === '1'; } catch (e) {}
  if (isMobile && !seenInstallTip) {
    try { localStorage.setItem('mayday_sim_install_tip_seen_v1', '1'); } catch (e) {}
    state.confirmKind = 'installApp';
  }
}
const reloadPage = getReloadPage();
if (typeof location !== 'undefined' && (location.hash === '#settings' || location.hash === '#settings-from-chat')) {
  state.view = 'settings';
  state.settingsPage = 'menu';
  state.settingsFromChat = (location.hash === '#settings-from-chat');
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
} else if (reloadPage && !window.MaydayChatApp?.isOpen()) {
  if (reloadPage.view === 'game' && state.activeScriptId && state.activeScriptId === reloadPage.scriptId &&
      state.scripts.some(s => s.id === state.activeScriptId)) {
    state.view = 'game';
    state.unreadTurnRound = 0;
    pendingGameScrollRestore = true;
  } else if (['scripts', 'saves', 'characters', 'settings'].includes(reloadPage.view)) {
    state.view = reloadPage.view;
    state.settingsFromChat = state.view === 'settings' && !!reloadPage.fromChat;
  }
}
window.MaydayMainHost = {
  openChatBackups: () => actionHandlers.backups.openRecovery('', true),
  rememberPage,
  syncBackGuard,
  getView: function () { return state.view; },
  openHome: function () {
    state.view = 'home';
    state.settingsFromChat = false;
    render(true);
  },
  openStory: function (btn, event) {
    state.settingsFromChat = false;
    const hasActive = state.activeScriptId && state.scripts.some(s => s.id === state.activeScriptId);
    handleAction(hasActive ? 'view-game' : 'view-scripts', btn, event);
  },
  openSettingsFromChat: function (page) {
    const target = (page === 'api' || page === 'voice') ? page : 'menu';
    state.view = 'settings';
    state.settingsPage = target;
    state.settingsFromChat = true;
    state.settingsReturnToChat = target !== 'menu';
    if (target === 'api') {
      state.apiEditOpen = false;
      state.apiEditId = '';
      state.showApiKey = false;
    }
    render(true);
  },
  isLightTheme: function () { return Boolean(state.lightTheme); },
  toggleLightTheme: function () {
    state.lightTheme = !state.lightTheme;
    applyTheme();
    saveSoon();
    return Boolean(state.lightTheme);
  }
};
if (reloadPage?.view === 'chat' && window.MaydayChatApp && !window.MaydayChatApp.isOpen()) {
  window.MaydayChatApp.open('', reloadPage);
}
render();
window.__MDS_BOOTED = true;
resumePendingBgJob();
})();
