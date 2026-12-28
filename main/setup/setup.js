/* 開局問答、世界觀適配與第一回 */
(window.MaydayFeatures ||= {}).setup = function (appContext) {

function defaultInitDraft(scriptId, protagIds) {
 return {
   scriptId: scriptId || appContext.DEFAULTS.activeScriptId,
   stage: 1,
   step: 1,
   protagonistIds: (function () {
     const safe = (Array.isArray(protagIds) ? appContext.clone(protagIds) : ['char_monster']).filter(function (id) { return !appContext.isLockedProtag(id); });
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

function cleanInitSnapshot(ini) {
  if (!ini || typeof ini !== 'object') return null;
  const copy = appContext.clone(ini);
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
  if (appContext.initDraftSuppressed) return;
  try {
    if (!window.localStorage || !appContext.state || !appContext.state.init) return;
    const copy = cleanInitSnapshot(appContext.state.init);
    if (!copy) return;
    if (appContext.state.init.adaptConfirmOpen && appContext.state.init.adaptDone) {
      copy.adaptConfirmOpen = true;
      copy.adaptWbCheck = appContext.clone(appContext.state.init.adaptWbCheck || {});
      copy.adaptWbEnabled = appContext.clone(appContext.state.init.adaptWbEnabled || {});
      copy.adaptWbCheckOk = appContext.state.init.adaptWbCheckOk !== false;
    }
    localStorage.setItem(INIT_DRAFT_STORAGE_KEY, JSON.stringify(copy));
  } catch (e) { /* 草稿寫不進去不影響正式存檔 */ }
}

function buildInitDraftFromSaved(saved, scriptId, protagIds) {
  const fresh = defaultInitDraft(scriptId, protagIds);
  if (!saved || typeof saved !== 'object') return fresh;
  if (saved.scriptId && saved.scriptId !== fresh.scriptId) return fresh;

  const merged = Object.assign({}, fresh, appContext.clone(saved));
  merged.scriptId = fresh.scriptId;
  merged.stage = Math.min(3, Math.max(1, Number(merged.stage) || 1));
  merged.step = Math.min(5, Math.max(1, Number(merged.step) || 1));
  merged.protagonistIds = (Array.isArray(merged.protagonistIds) ? merged.protagonistIds : fresh.protagonistIds)
    .filter(function (id) { return !!id && !appContext.isLockedProtag(id); });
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
    merged.adaptWbCheck = (saved.adaptWbCheck && typeof saved.adaptWbCheck === 'object') ? appContext.clone(saved.adaptWbCheck) : {};
    merged.adaptWbEnabled = (saved.adaptWbEnabled && typeof saved.adaptWbEnabled === 'object') ? appContext.clone(saved.adaptWbEnabled) : {};
    merged.adaptWbCheckOk = saved.adaptWbCheckOk !== false;
  }
  return merged;
}

function clearInitDraft() {
  try { if (window.localStorage) localStorage.removeItem(INIT_DRAFT_STORAGE_KEY); } catch (e) { /* ignore */ }
}

function invalidateInitDownstream(fromStage, reason) {
  const ini = appContext.state.init;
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
     sub: '請到「設定 → API 連線設定」確認金鑰、網址或模型名稱有沒有填錯，再回來重試。',
     isApiError: true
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
     '<div class="transit-orb">' + appContext.icon(ini.transitError ? 'alertTriangle' : 'wand') + '</div>' +
     '<div class="mono tiny" style="color:var(--bright);letter-spacing:.12em">' + appContext.esc(appContext.buildSessionTitle(script.title)) + '</div>' +
     '<div class="transit-title">' + appContext.esc(errInfo ? errInfo.title : copy.title) + '</div>' +
     (firstLine && !ini.transitError ? '<div class="init-quote" style="text-align:left;width:100%">' + appContext.esc(firstLine) + '</div>' : '') +
     (errInfo
       ? '<div class="transit-sub" style="width:100%;text-align:left">' + appContext.esc(errInfo.sub) + '</div>' +
         '<div class="warn-banner" style="width:100%;text-align:left">' + appContext.icon('alertTriangle') + '<div>' + appContext.esc(ini.transitError) + '</div></div>' +
         '<div class="grid2" style="width:100%;padding-top:6px">' +
           '<button class="btn" data-act="init-transit-back">' + appContext.icon('arrowLeft') + '<span>返回上一頁</span></button>' +
           (errInfo.isApiError
             ? '<button class="btn btn-primary" data-act="init-open-api-settings">' + appContext.icon('settings') + '<span>前往設定</span></button>'
             : '<button class="btn btn-primary" data-act="init-transit-retry">' + appContext.icon('rotate') + '<span>重新生成</span></button>') +
         '</div>' +
         (errInfo.isApiError
           ? '<button class="btn" style="width:100%" data-act="init-transit-retry">' + appContext.icon('rotate') + '<span>重新生成</span></button>'
           : '')
       : '<div class="transit-sub">' + appContext.esc(copy.sub) + '</div>' +
         '<div class="hint" id="gen-stream-hint" style="justify-content:center">' +
           '<span id="gen-stream-text">正在連線給 AI</span>' +
           '<span class="gen-dots" id="gen-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
         '</div>' +
         '<div style="width:100%;text-align:left">' + appContext.renderStreamThinking() + '</div>' +
         '<button class="gen-cancel-btn" style="margin-top:6px" data-act="gen-cancel">取消生成</button>') +
   '</div>' +
 '</div>';
}

function renderInitView() {
 const ini = appContext.state.init;
 const script = appContext.getScript(ini.scriptId);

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
     appContext.backButton('劇本列表', 'view-scripts') +
     '<h2 class="page-title">' + appContext.esc(script.title) + '・初始化</h2>' +
     '<div class="row" style="gap:6px;justify-content:flex-end;min-width:0">' +
       '<button class="mini-btn" data-act="init-clear-draft">' + appContext.icon('rotate') + '<span>重新開始</span></button>' +
     '</div>' +
   '</div>' +

   '<div class="stage-bar" role="navigation" aria-label="開局進度">' +
     '<button class="stage-pill ' + (activeStage === 1 ? 'on' : (activeStage > 1 ? 'done' : '')) + '" data-act="init-stage" data-stage="1"' + (busy ? ' disabled' : '') + '>' +
       '<span class="stage-num">1</span><span>基本設定</span>' +
     '</button>' +
     '<span class="stage-sep" aria-hidden="true">›</span>' +
     '<button class="stage-pill ' + (activeStage === 2 ? 'on' : (canStage2 ? 'done' : '')) + '" data-act="init-stage" data-stage="2"' + ((busy || (!canStage2 && activeStage !== 2)) ? ' disabled' : '') + '>' +
       '<span class="stage-num">2</span><span>你們之間</span>' +
     '</button>' +
     '<span class="stage-sep" aria-hidden="true">›</span>' +
     '<button class="stage-pill ' + (activeStage === 3 ? 'on' : (canStage3 ? 'done' : '')) + '" data-act="init-stage" data-stage="3"' + ((busy || (!canStage3 && activeStage !== 3)) ? ' disabled' : '') + '>' +
       '<span class="stage-num">3</span><span>這個世界</span>' +
     '</button>' +
     '<span class="stage-sep" aria-hidden="true">›</span>' +
     '<button class="stage-pill ' + (activeStage === 4 ? 'on' : (canStage4 ? 'done' : '')) + '" data-act="init-stage" data-stage="4"' + ((busy || (!canStage4 && activeStage !== 4)) ? ' disabled' : '') + '>' +
       '<span class="stage-num">4</span><span>開場確認</span>' +
     '</button>' +
   '</div>' +

   (ini.staleNotice ? '<div class="warn-banner">' + appContext.icon('alertTriangle') + '<div>' + appContext.esc(ini.staleNotice) + '</div></div>' : '') +
   body +
 '</div></main>';
}

let lastRenderedInitStep = 0;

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

  const stepChanged = ini.step !== lastRenderedInitStep;
  lastRenderedInitStep = ini.step;

  return '<div class="step-tabs">' +
      tabs.map((t) =>
        '<button class="step-tab ' + (ini.step === t.n ? 'on' : '') + '" data-act="init-step" data-step="' + t.n + '">' +
          '<span class="p-code">' + t.code + '</span><span>' + t.label + '</span>' +
        '</button>'
      ).join('') +
    '</div>' +
    '<div class="setup-step-stage' + (stepChanged ? ' is-step-in' : '') + '">' +
      stepHTML +
    '</div>' +
    '<div class="init-footer-nav">' +
      (ini.step > 1
        ? '<button class="btn" data-act="init-step" data-step="' + (ini.step - 1) + '">' + appContext.icon('arrowLeft') + '<span>上一步</span></button>'
        : '<button class="btn" data-act="view-scripts">' + appContext.icon('arrowLeft') + '<span>取消</span></button>') +
      (ini.step < 5
        ? '<button class="btn btn-primary grow" data-act="init-step" data-step="' + (ini.step + 1) + '"><span>下一步</span>' + appContext.icon('chevronRight') + '</button>'
        : '<button class="btn btn-primary grow" data-act="init-stage" data-stage="2"><span>下一階段</span>' + appContext.icon('chevronRight') + '</button>') +
    '</div>';
}

/* P1: 劇本簡介 */
function renderInitP1(script) {
  const paras = Array.isArray(script.longDesc) ? script.longDesc : [script.shortDesc];
  return '<div class="card" style="gap:14px">' +
    '<div>' +
      '<div class="mono tiny" style="color:var(--bright);letter-spacing:.12em">' + appContext.esc(script.subtitle || 'MAYDAY SIMULATOR') + '</div>' +
      '<h3 style="font-size:17px;margin-top:4px">♡ ' + appContext.esc(script.title) + '</h3>' +
      '<div class="hint" style="margin-top:4px">' + appContext.esc(script.shortDesc) + '</div>' +
    '</div>' +
    (script.quote ? '<div class="init-quote">' + appContext.nl2br(script.quote) + '</div>' : '') +
    '<div class="init-prose">' + paras.map((p) => '<p>' + appContext.nl2br(p) + '</p>').join('') + '</div>' +
    '<div class="hint" style="padding-top:10px;border-top:1px solid rgba(var(--border-rgb),.8)">可填「隨機」或跳過，稍後再調整。</div>' +
  '</div>';
}

/* P2: 選擇男主 */
function renderInitP2(ini) {
  return '<div class="card">' +
    '<div class="row between">' +
      '<div class="card-title">✦ 選擇男主</div>' +
      '<span class="tag">' + (Array.isArray(ini.protagonistIds) ? ini.protagonistIds.filter(function (id) { return !appContext.isLockedProtag(id); }).length : 0) + ' / ' + appContext.AVAILABLE_PROTAG_IDS.length + '</span>' +
    '</div>' +
    '<div class="member-rich-list">' +
      appContext.MAYDAY_MEMBERS.map((m) => {
        const locked = appContext.isLockedProtag(m.id);
        const currentIds = Array.isArray(ini.protagonistIds) ? ini.protagonistIds : [];
        const selected = !locked && currentIds.includes(m.id);
        const char = appContext.findChar(m.id);
        const avatar = char ? appContext.avatarImgFor(char, 'main', m.shortName, m.initial) : appContext.esc(m.initial);
        const wipTag = (m.id === 'char_stone' || m.id === 'char_masa' || m.id === 'char_ming')
          ? '<span class="mini-tag subtle">人設持續補充中</span>'
          : '';
        return '<button class="member-rich-card' + (selected ? ' selected' : '') + (locked ? ' locked' : '') + '"' +
          (locked
            ? ' disabled aria-disabled="true" aria-label="' + appContext.esc(appContext.LOCKED_PROTAG_NOTE) + '"'
            : ' data-act="init-toggle-protag" data-id="' + m.id + '" aria-pressed="' + selected + '"' +
              (selected && currentIds.length === 1 ? ' style="border-color:' + appContext.esc(m.color) + '"' : '')) + '>' +
          '<div class="member-rich-avatar">' + avatar + '</div>' +
          '<span class="member-rich-body">' +
            '<span class="row-wrap"><span class="member-color-dot" style="background:' + appContext.esc(m.color) + ';color:' + appContext.esc(m.color) + '"></span><span class="member-rich-name">' + appContext.esc(m.fullName) + '</span><span class="mini-tag subtle">' + appContext.esc(m.role) + '</span>' + wipTag + '</span>' +
            '<span class="member-rich-desc">' + appContext.esc(m.bio) + '</span>' +
            (locked ? '<span class="member-rich-lock">🔒 ' + appContext.esc(appContext.LOCKED_PROTAG_NOTE) + '</span>' : '') +
          '</span>' +
          (locked ? '<span class="member-rich-check" style="color:var(--muted)">—</span>' : '<span class="member-rich-check">' + appContext.icon('check') + '</span>') +
        '</button>';
      }).join('') +
    '</div>' +
    '<div class="row between tiny muted" style="padding-top:6px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
      '<span>已選：' + appContext.esc(appContext.formatProtagonistNames((Array.isArray(ini.protagonistIds) ? ini.protagonistIds : []).filter(function (id) { return !appContext.isLockedProtag(id); }))) + '</span>' +
      '<button class="mini-btn" data-act="init-select-all-protags">全選可用（' + appContext.AVAILABLE_PROTAG_IDS.length + ' 人）</button>' +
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
  const ini = appContext.state.init;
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
  const ini = appContext.state.init;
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
   const unifiedBind = (isCustomAnswer ? customBindPrefix : noteBindPrefix) + '.' + appContext.esc(f.id);
   const unifiedPlaceholder = isCustomAnswer ? '自訂答案' : '補充（選填）';
   const unifiedVal = isCustomAnswer ? customVal : noteVal;
   const showLegacyInput = !allowCustom && !allowNote && !!f.placeholder;
   return '<div class="field">' +
     '<label class="label">' + appContext.esc(f.label || '未命名欄位') + '</label>' +
     '<div class="opt-grid">' +
       opts.map((o) =>
         '<button class="opt-pill ' + (val === o ? 'on' : '') + '" data-act="' + actName + '" data-fid="' + appContext.esc(f.id) + '" data-val="' + appContext.esc(o) + '">' +
           '<span>' + appContext.esc(o) + '</span>' +
         '</button>'
       ).join('') +
       (allowRandom
         ? '<button class="opt-pill ' + (val === '隨機' ? 'on' : '') + '" data-act="' + actName + '" data-fid="' + appContext.esc(f.id) + '" data-val="隨機"><span>隨機</span></button>'
         : '') +
       (allowCustom
         ? '<button class="opt-pill ' + (val === '自定義' ? 'on' : '') + '" data-act="' + actName + '" data-fid="' + appContext.esc(f.id) + '" data-val="自定義"><span>自定義</span></button>'
         : '') +
     '</div>' +
     (showUnifiedInput
       ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + unifiedBind + '" placeholder="' + unifiedPlaceholder + '">' + appContext.esc(unifiedVal) + '</textarea>'
       : '') +
     (showLegacyInput
       ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + bindPrefix + '.' + appContext.esc(f.id) + '" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc(val) + '</textarea>'
       : '') +
   '</div>';
 }
 if (f.type === 'long') {
   return '<div class="field">' +
     '<label class="label">' + appContext.esc(f.label || '未命名欄位') + '</label>' +
     '<textarea class="textarea auto-grow" rows="2" data-min-height="70" aria-label="' + appContext.esc(f.label || '未命名欄位') + '" data-bind="' + bindPrefix + '.' + appContext.esc(f.id) + '" placeholder="' + appContext.esc(f.placeholder || '') + '">' + appContext.esc(val) + '</textarea>' +
   '</div>';
 }
 return '<div class="field">' +
   '<label class="label">' + appContext.esc(f.label || '未命名欄位') + '</label>' +
   '<textarea class="textarea auto-grow compact-auto" rows="1" aria-label="' + appContext.esc(f.label || '未命名欄位') + '" data-bind="' + bindPrefix + '.' + appContext.esc(f.id) + '" placeholder="' + appContext.esc(f.placeholder || '') + '">' + appContext.esc(val) + '</textarea>' +
 '</div>';
}

function getDefaultPlayerData() {
  const base = appContext.getBaseChar ? appContext.getBaseChar('char_player') : null;
  if (!base) return null;
  const name = base.name === '你' ? '' : String(base.name || '').trim();
  const age = String(base.age || '').trim();
  const role = base.role === '玩家本人' ? '' : String(base.role || '').trim();
  const bio = String((base.profile && base.profile.background) || '').trim();
  const appearance = String((base.profile && base.profile.appearance) || '').trim();
  const personality = String((base.profile && base.profile.personality) || '').trim();
  const speech = String((base.profile && base.profile.speech) || '').trim();
  const habits = String((base.profile && base.profile.habits) || '').trim();
  const avatarMain = String(base.avatarMain || '').trim();
  const handleX = String(base.handleX || '').trim();
  const handleIG = String(base.handleIG || '').trim();
  const handleThreads = String(base.handleThreads || '').trim();
  if (!name && !age && !role && !bio && !appearance && !personality && !speech && !habits && !avatarMain && !handleX && !handleIG && !handleThreads) return null;
  return { name: name, age: age, role: role, bio: bio, appearance: appearance, personality: personality, speech: speech, habits: habits, avatarMain: avatarMain, handleX: handleX, handleIG: handleIG, handleThreads: handleThreads };
}

/* P3: 玩家資料（依劇本欄位動態生成） */
function renderInitP3() {
 const ini = appContext.state.init;
 const script = appContext.ensureScriptSchema(appContext.getScript(ini.scriptId));
 const defPlayer = getDefaultPlayerData();
 return '<div class="card" style="gap:13px">' +
   '<div class="row between" style="align-items:flex-start;gap:10px">' +
     '<div><div class="card-title">✦ 01｜關於你</div><div class="hint">可留白或填「隨機」</div></div>' +
     (defPlayer
       ? '<button class="mini-btn" type="button" data-act="init-apply-default-player">' + appContext.icon('userPlus') + '<span>套用預設主角</span></button>'
       : '') +
   '</div>' +
   (script.p3Fields || []).map((f) => renderDynamicFieldCard(f, ini.p3Answers, 'init.p3Answers', 'init-p3-opt', ini.p3Custom, 'init.p3Custom', ini.p3Note, 'init.p3Note')).join('') +
 '</div>';
}

/* P4: 故事設定（依劇本欄位動態生成 + 視角與五月天頻率） */
function renderInitP4() {
 const ini = appContext.state.init;
 const script = appContext.ensureScriptSchema(appContext.getScript(ini.scriptId));
 return '<div class="card" style="gap:13px">' +
   '<div><div class="card-title">✦ 02｜故事設定</div></div>' +
   (script.p4Fields || []).map((f) => renderDynamicFieldCard(f, ini.p4Answers, 'init.p4Answers', 'init-p4-opt', ini.p4Custom, 'init.p4Custom', ini.p4Note, 'init.p4Note')).join('') +
 '</div>' +

 '<div class="card" style="gap:12px">' +
   '<div><div class="card-title">✦ 故事視角</div></div>' +
   '<div class="opt-stack">' +
     '<button class="opt-row ' + (ini.povEnabled ? 'on' : '') + '" data-act="init-pov" data-val="on"><span>開（每回多一段他的視角）</span></button>' +
     '<button class="opt-row ' + (!ini.povEnabled ? 'on' : '') + '" data-act="init-pov" data-val="off"><span>關（只看你的鏡頭）</span></button>' +
   '</div>' +
 '</div>' +

 '<div class="card" style="gap:12px">' +
   '<div><div class="card-title">✦ 其他團員出場頻率</div></div>' +
   '<div class="opt-stack">' +
     appContext.OPT_BAND_FREQ.map((o) =>
       '<button class="opt-row ' + (ini.bandFreq === o.v ? 'on' : '') + '" data-act="init-band-freq" data-val="' + appContext.esc(o.v) + '"><span>' + appContext.esc(o.v) + '</span></button>'
     ).join('') +
   '</div>' +
 '</div>';
}

/* P5: 自由補充 */
function renderInitP5() {
 const p5 = appContext.state.init.p5 || { avoid: '', expect: '', extra: '' };
 return '<div class="card" style="gap:12px">' +
   '<div><div class="card-title">✦ 自由補充（選填）</div></div>' +
   '<div class="field"><label class="label">雷區</label><textarea class="textarea auto-grow" rows="2" data-min-height="70" aria-label="雷區" data-bind="init.p5.avoid" placeholder="例：第三者、冷暴力">' + appContext.esc(p5.avoid) + '</textarea></div>' +
   '<div class="field"><label class="label">期待的情節</label><textarea class="textarea auto-grow" rows="2" data-min-height="70" aria-label="期待的情節" data-bind="init.p5.expect" placeholder="例：雨天接送、練團室探班">' + appContext.esc(p5.expect) + '</textarea></div>' +
   '<div class="field"><label class="label">其他補充</label><textarea class="textarea auto-grow" rows="3" data-min-height="84" aria-label="其他補充" data-bind="init.p5.extra" placeholder="例：世界觀、人物細節">' + appContext.esc(p5.extra) + '</textarea></div>' +
 '</div>';
}

/* Stage 2: 你們之間（AI 動態生成） */
function renderInitStage2(script, ini) {
 const primary = appContext.getMember(ini.protagonistIds[0]);
 const nicks = primary ? primary.nicknames : ['阿信', '怪獸', '瑪莎', '石頭', '冠佑'];
 const relVal = (script.p3Fields || []).map((f) => resolveInitFieldValueWithNote(f, ini.p3Answers, ini.p3Custom, ini.p3Note)).join(' ');
 const isStranger = /陌生人/.test(relVal);

 return '<div class="card" style="gap:10px">' +
   '<div class="row between">' +
     '<div><h3 style="font-size:16px">♡ 你們之間</h3><div class="hint">有些關係，不是一句話就能定義的。</div></div>' +
     '<button class="btn" data-act="init-s2-regen"' + (ini.stage2Loading ? ' disabled' : '') + '>' + appContext.icon('rotate') + '<span>重新生成</span></button>' +
   '</div>' +
   '<div class="init-quote">「你們之間的距離，或許只有彼此才真正明白。」</div>' +
 '</div>' +

 (ini.stage2Loading
   ? '<div class="card"><div class="hint">正在生成問題…</div></div>'
   : (ini.stage2Error
       ? '<div class="warn-banner">' + appContext.icon('alertTriangle') + '<div><strong>重新生成失敗：</strong>' + appContext.esc(ini.stage2Error) + '<br><span class="tiny">原本的題目與答案都還在，可以再按一次「重新生成」。</span></div></div>'
       : '') +
     (ini.stage2Contradiction
        ? '<div class="warn-banner">' + appContext.icon('alertTriangle') + '<div><strong>設定確認：</strong>' + appContext.esc(ini.stage2Contradiction) + '<br><span class="tiny">可選「自定義」補充說明。</span></div></div>'
        : '') +
     (ini.stage2Questions.length === 0
       ? '<div class="card"><div class="hint">尚未生成題目，請點擊上方「重新生成」。</div></div>'
       : ini.stage2Questions.map((q, idx) => {
           const picked = ini.stage2Answers[q.id] || '';
           const customVal = (ini.stage2Custom && ini.stage2Custom[q.id]) || '';
           const noteVal = (ini.stage2Note && ini.stage2Note[q.id]) || '';
           const isCustomAnswer = picked === '自定義';
           const showUnifiedInput = !!picked;
           const unifiedBind = (isCustomAnswer ? 'init.stage2Custom.' : 'init.stage2Note.') + appContext.esc(q.id);
           const unifiedPlaceholder = isCustomAnswer ? '自訂答案' : '補充（選填）';
           const unifiedVal = isCustomAnswer ? customVal : noteVal;
           return '<div class="q-card">' +
             '<div class="q-num">Q' + (idx + 1) + '</div>' +
             '<div class="q-title">' + appContext.esc(q.text) + '</div>' +
             (q.sub ? '<div class="q-sub">' + appContext.esc(q.sub) + '</div>' : '') +
             '<div class="opt-stack">' +
               (q.options || []).map((o) =>
                 '<button class="opt-row ' + (picked === o.text ? 'on' : '') + '" data-act="init-s2-opt" data-qid="' + appContext.esc(q.id) + '" data-val="' + appContext.esc(o.text) + '">' +
                   '<span>' + appContext.esc(o.text) + '</span>' +
                 '</button>'
               ).join('') +
               '<button class="opt-row ' + (picked === '隨機' ? 'on' : '') + '" data-act="init-s2-opt" data-qid="' + appContext.esc(q.id) + '" data-val="隨機">' +
                 '<span class="muted">隨機</span>' +
               '</button>' +
               '<button class="opt-row ' + (picked === '自定義' ? 'on' : '') + '" data-act="init-s2-opt" data-qid="' + appContext.esc(q.id) + '" data-val="自定義">' +
                 '<span class="muted">自定義</span>' +
               '</button>' +
             '</div>' +
             (showUnifiedInput
               ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + unifiedBind + '" placeholder="' + unifiedPlaceholder + '">' + appContext.esc(unifiedVal) + '</textarea>'
               : '') +
           '</div>';
         }).join('')) +
     (!isStranger && ini.protagonistIds.length > 0
       ? (function () {
           const nickPicked = ini.nickname || '';
           const isNickCustom = nickPicked === '自定義';
           const nickBind = isNickCustom ? 'init.nicknameCustom' : 'init.nicknameNote';
           const nickPlaceholder = isNickCustom ? '自訂答案' : '補充（選填）';
           const nickInputVal = isNickCustom ? (ini.nicknameCustom || '') : (ini.nicknameNote || '');
           return '<div class="card" style="gap:10px">' +
             '<div><div class="card-title">✦ 你怎麼稱呼他</div><div class="hint">有些稱呼，只適合某個特定的人。</div></div>' +
             '<div class="opt-grid">' +
               nicks.map((n) =>
                 '<button class="opt-pill ' + (nickPicked === n ? 'on' : '') + '" data-act="init-nick" data-val="' + appContext.esc(n) + '"><span>' + appContext.esc(n) + '</span></button>'
               ).join('') +
               '<button class="opt-pill ' + (nickPicked === '還沒決定' ? 'on' : '') + '" data-act="init-nick" data-val="還沒決定"><span>還沒決定</span></button>' +
               '<button class="opt-pill ' + (nickPicked === '隨機' ? 'on' : '') + '" data-act="init-nick" data-val="隨機"><span>隨機</span></button>' +
               '<button class="opt-pill ' + (nickPicked === '自定義' ? 'on' : '') + '" data-act="init-nick" data-val="自定義"><span>自定義</span></button>' +
             '</div>' +
             (nickPicked
               ? '<textarea class="textarea auto-grow compact-auto init-choice-input" rows="1" data-bind="' + nickBind + '" placeholder="' + nickPlaceholder + '">' + appContext.esc(nickInputVal) + '</textarea>'
               : '') +
           '</div>';
         })()
       : '')) +

 '<div class="init-footer-nav">' +
   '<button class="btn" data-act="init-stage" data-stage="1"' + (ini.stage2Loading ? ' disabled' : '') + '>' + appContext.icon('arrowLeft') + '<span>返回第一階段</span></button>' +
   '<button class="btn btn-primary grow" data-act="init-stage" data-stage="3"' + (ini.stage2Loading ? ' disabled' : '') + '><span>前往第三階段：這個世界（定調）</span>' + appContext.icon('chevronRight') + '</button>' +
 '</div>';
}

/* Stage 3: 這個世界（AI 生成定調 + 隱藏引擎） */
function renderInitStage3(script, ini) {
 const paras = String(ini.stage3World || '').split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);

 return '<div class="card" style="gap:10px">' +
   '<div class="row between">' +
     '<div><h3 style="font-size:16px">♡ 這個世界</h3><div class="hint">不是從哪裡開始，是你們站在哪裡。</div></div>' +
     '<button class="btn" data-act="init-s3-regen"' + (ini.stage3Loading ? ' disabled' : '') + '>' + appContext.icon('rotate') + '<span>重新生成</span></button>' +
   '</div>' +
 '</div>' +

 (ini.stage3Loading
   ? '<div class="tone-card"><div class="hint">正在生成世界觀…</div></div>'
   : (ini.stage3Error
       ? '<div class="warn-banner">' + appContext.icon('alertTriangle') + '<div><strong>重新生成失敗：</strong>' + appContext.esc(ini.stage3Error) + '<br><span class="tiny">原本的世界觀都還在，可以再按一次「重新生成」。</span></div></div>'
       : '') +
     '<div class="tone-card">' +
        '<div class="row between tiny mono" style="color:var(--bright)"><span>✦ 01｜這個世界</span><span>PROLOGUE</span></div>' +
        '<div class="tone-body">' +
          (paras.length ? paras.map((p) => '<p>' + appContext.nl2br(p) + '</p>').join('') : '<p class="muted">尚無世界觀</p>') +
        '</div>' +
      '</div>') +

 '<div class="card" style="gap:11px">' +
   '<div><div class="card-title">✦ 02｜故事的選擇</div><div class="hint">接下來，換你決定要不要走進去。你準備好了嗎？</div></div>' +
   '<div class="opt-stack">' +
     '<button class="btn btn-primary btn-lg" data-act="init-launch"' + (ini.stage3Loading || appContext.state.isGenerating ? ' disabled' : '') + '>' + appContext.icon('play') + '<span>開始第一回</span></button>' +
     '<button class="btn btn-lg" data-act="init-toggle-adjust"' + (ini.stage3Loading ? ' disabled' : '') + '>' + appContext.icon('pen') + '<span>調整設定</span></button>' +
   '</div>' +
   (ini.showAdjustBox
     ? '<div class="stack" style="padding-top:10px;border-top:1px solid rgba(var(--border-rgb),.8)">' +
         '<textarea class="textarea auto-grow" rows="3" data-min-height="84" data-bind="init.adjustText" placeholder="例：更甜一點、修改相識方式">' + appContext.esc(ini.adjustText) + '</textarea>' +
         '<button class="btn btn-primary" data-act="init-s3-adjust"' + (ini.stage3Loading ? ' disabled' : '') + '>套用調整並重新生成</button>' +
       '</div>'
     : '') +
 '</div>' +

 '<div class="init-footer-nav">' +
   '<button class="btn" data-act="init-stage" data-stage="2"' + (ini.stage3Loading ? ' disabled' : '') + '>' + appContext.icon('arrowLeft') + '<span>返回第二階段</span></button>' +
 '</div>';
}

/* 開局問答「重新開始」：清掉草稿與所有中途資料，回到第一頁 */
function restartInitFlow() {
  const ini = appContext.state.init || {};
  const sid = ini.scriptId || appContext.state.activeScriptId || appContext.DEFAULTS.activeScriptId;
  appContext.initDraftSuppressed = true;
  clearInitDraft();
  appContext.state.init = defaultInitDraft(sid, appContext.state.activeProtagonistIds);
  appContext.state.view = 'init';
  appContext.render(true);
  appContext.initDraftSuppressed = false;
  appContext.showToast('已清除開局進度，重新開始');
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
    const profileFields = window.MaydayMemberProfile.story;
    const limits = { appearance: 90, gestures: 60, messageStyle: 90, personality: 160, reactions: 90, speech: 90, habits: 90, background: 150 };
    const protagProfiles = (ini.protagonistIds || []).map((id) => {
      const c = appContext.getMergedChar(script, id) || appContext.getBaseChar(id);
      if (!c) return '';
      const details = profileFields.map((f) => {
        const raw = c.profile && c.profile[f.key] && String(c.profile[f.key]).trim();
        if (!raw) return '';
        const v = lite ? clipProfileText(raw, limits[f.key]) : raw;
        return v ? '  - ' + (f.storyLabel || f.label) + '：' + v : '';
      }).filter(Boolean);
      return '■ ' + c.name + (c.role ? '（' + c.role + '）' : '') + (details.length ? '\n' + details.join('\n') : '');
    }).filter(Boolean);
    if (protagProfiles.length) lines.push((lite ? '【本局主角摘要】' : '【本局主角檔案】') + '\n' + protagProfiles.join('\n'));
  }

  lines.push('・本局主角：' + appContext.formatProtagonistNames(ini.protagonistIds));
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
  const ini = appContext.state.init;
  const script = appContext.ensureScriptSchema(appContext.getScript(ini.scriptId));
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
  appContext.activeGenAbort = genCtrl;
  appContext.lastGenAborted = false;
  appContext.acquireScreenWakeLock();
  appContext.render(true);
  if (!regen) appContext.startStreamPreview('init');

  const stage2SimPrompt = (script.systemPrompt || '').trim() || '（本模擬器沒有額外 System Prompt；請依玩家第一頁設定判斷類型。）';
  const stage2PlayerSetup = formatInitContext(ini, script, true);

  const stage2System = appContext.stage2Template
    .split('{{SIMULATOR_SYSTEM_PROMPT}}').join(stage2SimPrompt)
    .split('{{PLAYER_SETUP}}').join(stage2PlayerSetup);

  const prompt = [
    { role: 'system', content: stage2System },
    { role: 'user', content: '請生成第二頁「你們之間」的 3–5 道動態補充題。' }
  ];

  try {
    const res = await appContext.callLLM(prompt, null, regen ? null : appContext.onStreamDelta, null, genCtrl ? genCtrl.signal : null, {title:'開局問答'});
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
        appContext.showToast('已取消生成');
      } else {
        const msg = err.message || String(err);
        if (regen) ini.stage2Error = msg;
        else ini.transitError = msg;
      }
    }
  } finally {
    appContext.stopStreamPreviewTimers();
    if (appContext.activeGenAbort === genCtrl) appContext.activeGenAbort = null;
    if (seq === (ini.stage2Seq || 0)) ini.stage2Loading = false;
    appContext.releaseScreenWakeLock();
    appContext.render(true);
  }
}

async function generateStage3(adjustNote) {
  const ini = appContext.state.init;
  const script = appContext.ensureScriptSchema(appContext.getScript(ini.scriptId));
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
  appContext.activeGenAbort = genCtrl;
  appContext.lastGenAborted = false;
  appContext.acquireScreenWakeLock();
  appContext.render(true);
  if (!regen) appContext.startStreamPreview('init');

  const stage3SimPrompt = (script.systemPrompt || '').trim() || '（本模擬器沒有額外 System Prompt；請依玩家前兩頁設定判斷類型。）';
  const stage3PlayerSetup = formatInitContext(ini, script, true, { lite: true });
  const stage3System = appContext.stage3Template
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
    const res = await appContext.callLLM(prompt, null, regen ? null : appContext.onStreamDelta, null, genCtrl ? genCtrl.signal : null, {title:'開局設定'});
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
        appContext.showToast('已取消生成');
      } else {
        const msg = err.message || String(err);
        if (regen) ini.stage3Error = msg;
        else ini.transitError = msg;
      }
    }
  } finally {
    appContext.stopStreamPreviewTimers();
    if (appContext.activeGenAbort === genCtrl) appContext.activeGenAbort = null;
    if (seq === (ini.stage3Seq || 0)) ini.stage3Loading = false;
    appContext.releaseScreenWakeLock();
    appContext.render(true);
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
  const scId = script && script.id ? script.id : appContext.state.activeScriptId;
  const pIds = Array.isArray(protagIds) ? protagIds : (appContext.state.activeProtagonistIds || []);
  return (appContext.state.worldbooks || []).filter(function (b) {
    if (!window.MaydayMemberProfile.isBookAvailable(b) || !Array.isArray(b.entries)) return false;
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
      const pm = appContext.getMember(b.requireProtag);
      defaultOffReason = '僅限攻略「' + (pm ? pm.shortName : b.requireProtag) + '」，本局預設關閉';
    } else if (b.requireScript && b.requireScript !== scId) {
      defaultOn = false;
      const reqSc = (appContext.state.scripts || []).find(function (s) { return s && s.id === b.requireScript; });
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

async function runCastAdapt(script, playerSetupText, opts) {
  const sc = script || appContext.getActiveScriptObj();
  if (!sc) return { ok: false, error: '找不到劇本' };
  const cast = appContext.ensureScriptCast(sc);
  const protagIds = (opts && Array.isArray(opts.protagIds)) ? opts.protagIds : (appContext.state.activeProtagonistIds || []);
  const candidateWbs = getAdaptCandidateWorldbooks(sc, protagIds);
  const activeCandidateWbs = candidateWbs.filter(function (w) { return w.defaultOn; });
  const candidateWbIds = activeCandidateWbs.map(function (w) { return w.id; });

  const baseInfo = appContext.MAYDAY_MEMBERS.map(function (m) {
    const b = appContext.getBaseChar(m.id);
    const def = appContext.ORIGINAL_MAYDAY_DEFAULTS[m.id] || {};
    return '■ id="' + m.id + '"｜名字：' + m.fullName +
      '\n  原版身分：' + (def.role || '') +
      '\n  外貌特徵（不可改）：' + clipProfileText(b && b.profile && b.profile.appearance, 80) +
      '\n  性格（不可改）：' + clipProfileText(b && b.profile && b.profile.personality, 80) +
      '\n  原版背景：' + clipProfileText(appContext.memberBackground(m.id), 90);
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
    const res = await appContext.callLLM([
      { role: 'system', content: sysPrompt },
      { role: 'user', content: userPrompt }
    ], null, (opts && opts.onDelta) || null, null, (opts && opts.signal) || null, {title:'角色適配'});
    const parsed = appContext.parseCastAdaptXml(res.content);
    if (!parsed) throw new Error('無法解析 <cast_adapt> 區塊');
    const wbParsed = appContext.parseWorldbookCheck(res.content, candidateWbIds);
    const playerParsed = appContext.parsePlayerProfileXml(res.content);

    let changedCount = 0;
    appContext.MAYDAY_MEMBERS.forEach(function (m) {
      const target = cast.members[m.id];
      const def = appContext.ORIGINAL_MAYDAY_DEFAULTS[m.id] || {};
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
    appContext.saveSoon();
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
    appContext.saveSoon();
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
  const cast = appContext.ensureScriptCast(script);
  const meta = cast.adaptMeta || { verdict: 'keep', reason: '' };
  const verdictLabel = meta.verdict === 'keep' ? '沿用原版（keep）' : (meta.verdict === 'translate' ? '深度轉譯（translate）' : '世界觀改寫（adapt）');
  const protagIds = appContext.clone(ini.protagonistIds || []).filter(function (id) { return !appContext.isLockedProtag(id); });
  const expandedMap = (ini.adaptExpandedChars && typeof ini.adaptExpandedChars === 'object') ? ini.adaptExpandedChars : {};
  const allExpanded = !!expandedMap.char_player && appContext.MAYDAY_MEMBERS.every(function (m) { return !!expandedMap[m.id]; });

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
                '<strong class="adapt-wb-name">' + appContext.esc(w.title) + '</strong>' +
                '<span class="adapt-wb-type' + (w.hasConstant ? ' is-const' : '') + '">' + appContext.esc(w.typeLabel) + '</span>' +
                (!w.defaultOn ? '<span class="adapt-wb-type">預設關閉</span>' : '') +
                (isRecOff ? '<span class="adapt-wb-warn">AI 建議關閉</span>' : '') +
              '</div>' +
              '<div class="adapt-wb-reason">' + appContext.esc(reasonText) + '</div>' +
            '</div>' +
            '<div class="adapt-wb-ctrl">' +
              '<span class="tiny muted">本劇本啟用</span>' +
              '<button type="button" class="switch ' + (isOn ? 'on' : '') + '" data-act="init-adapt-toggle-wb" data-id="' + appContext.esc(w.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '"></button>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>'
  ) : '';

  return '<div class="card" style="gap:10px">' +
    '<div class="row between">' +
      '<div><h3 style="font-size:15.5px">✦ 開場確認</h3><div class="hint">確認後立即生成第一回。</div></div>' +
      '<span class="adapt-badge">' + appContext.esc(verdictLabel) + '</span>' +
    '</div>' +
    '<div class="init-quote" style="font-size:12.5px">' + appContext.esc(meta.reason) + '</div>' +
    '<div class="grid2">' +
      '<button class="btn" data-act="init-adapt-rerun"' + (ini.adaptLoading ? ' disabled' : '') + '>' + appContext.icon('rotate') + '<span>重新適配</span></button>' +
      '<button class="btn" data-act="init-adapt-reset">' + appContext.icon('book') + '<span>一鍵帶入原版五月天</span></button>' +
    '</div>' +
  '</div>' +

  wbSectionHtml +

  '<div class="adapt-section-head adapt-cast-head">' +
    '<div><h3 style="font-size:14.5px">✦ 角色設定</h3></div>' +
    '<button type="button" class="btn adapt-expand-all-btn" data-act="init-adapt-toggle-all">' +
      appContext.icon(allExpanded ? 'chevronUp' : 'chevronDown') +
      '<span>' + (allExpanded ? '全部收合' : '全部展開') + '</span>' +
    '</button>' +
  '</div>' +

  '<div class="stack">' +
    (function () {
      const p = cast.player;
      const pOpen = !!expandedMap.char_player;
      const pRoleVal = p.role === '玩家本人' ? '' : (p.role || '');
      const pPreview = [pRoleVal, p.age].filter(Boolean).join('・') || '編輯女主檔案';
      return '<div class="card adapt-char-card' + (pOpen ? ' is-open' : '') + '">' +
        '<div class="adapt-char-head" data-act="init-adapt-toggle-char" data-id="char_player" role="button" tabindex="0" aria-expanded="' + (pOpen ? 'true' : 'false') + '">' +
          '<div class="adapt-char-id">' +
            '<span class="cast-dot" style="background:var(--bright)"></span>' +
            '<div class="adapt-char-meta">' +
              '<div class="row" style="gap:6px"><strong class="adapt-char-name">' + appContext.esc(p.name || '你') + '</strong><span class="player-tag">本劇本女主</span></div>' +
              '<div class="adapt-char-preview">' + appContext.esc(pPreview) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="adapt-char-right">' +
            '<span class="adapt-char-chevron">' + appContext.icon(pOpen ? 'chevronUp' : 'chevronDown') + '</span>' +
          '</div>' +
        '</div>' +
        (pOpen ? (
          '<div class="adapt-char-body">' +
            '<input class="input" data-cast-bind="player.name" placeholder="本劇本女主名字" value="' + appContext.esc(p.name || '你') + '">' +
            '<input class="input" data-cast-bind="player.role" placeholder="身分／職業（選填）" value="' + appContext.esc(pRoleVal) + '">' +
            '<input class="input" data-cast-bind="player.age" placeholder="年齡（選填，例：25歲）" value="' + appContext.esc(p.age || '') + '">' +
            appContext.CHAR_PROFILE_FIELDS.map(function (f) {
              return '<div class="field"><label class="label">' + appContext.esc(f.label) + '</label>' +
                '<textarea class="textarea" rows="2" data-cast-bind="player.profile.' + f.key + '" placeholder="' + appContext.esc(f.placeholder) + '">' + appContext.esc((p.profile && p.profile[f.key]) || '') + '</textarea></div>';
            }).join('') +
          '</div>'
        ) : '') +
      '</div>';
    })() +
    appContext.MAYDAY_MEMBERS.map(function (m) {
      const sub = cast.members[m.id];
      const isOpen = !!expandedMap[m.id];
      const previewText = (sub.role && String(sub.role).trim()) || '尚未填寫身分';
      return '<div class="card adapt-char-card' + (isOpen ? ' is-open' : '') + (sub.enabled === false ? ' is-disabled' : '') + '">' +
        '<div class="adapt-char-head" data-act="init-adapt-toggle-char" data-id="' + appContext.esc(m.id) + '" role="button" tabindex="0" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
          '<div class="adapt-char-id">' +
            '<span class="cast-dot" style="background:' + appContext.esc(m.color) + '"></span>' +
            '<div class="adapt-char-meta">' +
              '<strong class="adapt-char-name">' + appContext.esc(m.fullName) + '</strong>' +
              '<div class="adapt-char-preview">' + appContext.esc(previewText) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="adapt-char-right">' +
            '<span class="adapt-char-switch-wrap" data-act="cast-toggle-enabled" data-id="' + appContext.esc(m.id) + '">' +
              '<span class="tiny muted">本劇本登場</span>' +
              '<button type="button" class="switch ' + (sub.enabled ? 'on' : '') + '" data-act="cast-toggle-enabled" data-id="' + appContext.esc(m.id) + '" aria-pressed="' + (sub.enabled ? 'true' : 'false') + '"></button>' +
            '</span>' +
            '<span class="adapt-char-chevron">' + appContext.icon(isOpen ? 'chevronUp' : 'chevronDown') + '</span>' +
          '</div>' +
        '</div>' +
        (isOpen ? (
          '<div class="adapt-char-body">' +
            '<input class="input" data-cast-bind="members.' + appContext.esc(m.id) + '.role" placeholder="身分／職業" value="' + appContext.esc(sub.role || '') + '">' +
            '<input class="input" data-cast-bind="members.' + appContext.esc(m.id) + '.relation" placeholder="與你的關係" value="' + appContext.esc(sub.relation || '') + '">' +
            '<textarea class="textarea auto-grow compact-auto" rows="1" data-cast-bind="members.' + appContext.esc(m.id) + '.appearance_add" placeholder="外貌補充（選填，不覆蓋本體）">' + appContext.esc(sub.appearance_add || '') + '</textarea>' +
            '<textarea class="textarea" rows="2" data-cast-bind="members.' + appContext.esc(m.id) + '.background" placeholder="本劇本背景">' + appContext.esc(appContext.memberBackground(m.id, sub.background)) + '</textarea>' +
          '</div>'
        ) : '') +
      '</div>';
    }).join('') +
  '</div>' +

  '<div class="init-footer-nav">' +
    '<button class="btn" data-act="init-adapt-back">' + appContext.icon('arrowLeft') + '<span>返回</span></button>' +
    '<button class="btn btn-primary grow" data-act="init-adapt-confirm"' + (appContext.state.isGenerating ? ' disabled' : '') + '>' + appContext.icon('play') + '<span>確認設定，開始第一回</span></button>' +
  '</div>';
}

async function launchFirstTurn(opts) {
  if (appContext.state.isGenerating) return false;
  appContext.gameVisibleCount = appContext.GAME_TURN_INITIAL;
  appContext.gameScrollMemory = -1;
  appContext.pendingGameScrollRestore = true;
  const ini = appContext.state.init;
  const script = appContext.ensureScriptSchema(appContext.getScript(ini.scriptId));
  if (!script) {
    ini.transitError = '找不到劇本資料，請返回劇本列表重新開局。';
    appContext.render(true);
    return false;
  }

  // 開場前獨立小請求：先跑 AI 世界觀適配，給玩家確認後才生成第一回
  if (!(opts && opts.skipAdapt)) {
    const cast = appContext.ensureScriptCast(script);
    const protagIds = appContext.clone(ini.protagonistIds || []).filter(function (id) { return !appContext.isLockedProtag(id); });
    appContext.MAYDAY_MEMBERS.forEach(function (m) {
      if (!cast.members[m.id]) return;
      cast.members[m.id].romanceable = cast.members[m.id].enabled !== false && protagIds.indexOf(m.id) >= 0;
      if (cast.members[m.id].romanceable) cast.members[m.id].tier = 'important';
    });
    appContext.syncProtagIdsFromCast(script);
    ini.adaptLoading = true;
    ini.adaptConfirmOpen = false;
    ini.transitActive = true;
    ini.transitTarget = 'adapt';
    ini.transitError = '';
    const adaptCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
    appContext.activeGenAbort = adaptCtrl;
    appContext.lastGenAborted = false;
    appContext.acquireScreenWakeLock();
    appContext.render(true);
    appContext.startStreamPreview('init');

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
        onDelta: appContext.onStreamDelta,
        signal: adaptCtrl ? adaptCtrl.signal : null
      });
    } finally {
      appContext.stopStreamPreviewTimers();
      if (appContext.activeGenAbort === adaptCtrl) appContext.activeGenAbort = null;
      appContext.releaseScreenWakeLock();
    }
    if (adaptRes && adaptRes.aborted) {
      ini.adaptLoading = false;
      ini.transitActive = false;
      ini.transitError = '';
      appContext.showToast('已取消生成');
      appContext.render(true);
      return false;
    }
    applyAdaptWbCheckToInit(ini, script, protagIds, adaptRes);
    ini.adaptExpandedChars = {};

    ini.adaptLoading = false;
    ini.transitActive = false;
    ini.stage = 4;
    ini.adaptConfirmOpen = true;
    ini.adaptDone = true;
    if (appContext.state.init === ini) saveInitDraft();
    if (appContext.state.view === 'init' && appContext.state.init === ini) {
      appContext.render(true);
    } else {
      appContext.showToast('角色與世界書適配已完成，可從「重新開局」回到確認頁開始故事');
    }
    return true;
  }

  // 先完整快照，任何一步失敗都回到原本的局，不讓玩家平白失去進度
  const backup = {
    activeScriptId: appContext.state.activeScriptId,
    logRunId: appContext.state.logRunId,
    scripts: appContext.clone(appContext.state.scripts),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    charNow: appContext.clone(appContext.state.charNow || {}),
    meta: appContext.clone(appContext.state.meta || { time: '', location: '' }),
    nowState: appContext.clone(appContext.state.nowState || {}),
    wbAuto: appContext.clone(appContext.state.wbAuto || {}),
    worldbookOverrides: appContext.clone((appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {}),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    storySummary: appContext.clone(appContext.state.storySummary),
    choices: appContext.clone(appContext.state.choices || []),
    selectedChoiceKeys: appContext.clone(appContext.state.selectedChoiceKeys || []),
    activeProtagonistIds: appContext.clone(appContext.state.activeProtagonistIds || []),
    showPov: appContext.state.showPov,
    storyEngine: appContext.state.storyEngine,
    initSummary: appContext.state.initSummary,
    runInitAnswers: appContext.state.runInitAnswers ? appContext.clone(appContext.state.runInitAnswers) : null,
    characters: appContext.clone(appContext.state.characters),
    simulatorTitle: appContext.state.simulatorTitle,
    turns: appContext.clone(appContext.state.turns || []),
    view: appContext.state.view,
    freeText: appContext.state.freeText || ''
  };
  const wasGameView = appContext.state.view === 'game';

  const cast = appContext.ensureScriptCast(script);
  const backupCastNpcs = appContext.clone(cast.npcs || []);
  appContext.activeRunSaveOverride = appContext.captureActiveRunSaveOverride();
  // 開全新一局時，清掉上一局由 AI 自動加入的配角，保留玩家手動建立的劇本固定 NPC
  cast.npcs = (cast.npcs || []).filter(function (n) { return !n || !n.autoAdded; });
  const initProtagIds = appContext.clone(ini.protagonistIds || []).filter(function (id) { return !appContext.isLockedProtag(id); });
  appContext.MAYDAY_MEMBERS.forEach(function (m) {
    if (!cast.members[m.id]) return;
    cast.members[m.id].romanceable = cast.members[m.id].enabled !== false && initProtagIds.indexOf(m.id) >= 0;
    if (cast.members[m.id].romanceable) cast.members[m.id].tier = 'important';
  });
  appContext.syncProtagIdsFromCast(script);
  ini.protagonistIds = appContext.clone(appContext.state.activeProtagonistIds || []);

  ini.adaptConfirmOpen = false;
  ini.transitActive = true;
  ini.transitTarget = 'turn1';
  ini.transitError = '';
  const genCtrl = (typeof AbortController === 'function') ? new AbortController() : null;
  appContext.activeGenAbort = genCtrl;
  appContext.lastGenAborted = false;
  appContext.state.isGenerating = true;
  appContext.state.unreadTurnRound = 0;
  appContext.acquireScreenWakeLock();
  appContext.pendingTurnLyric = appContext.state.lightTheme ? appContext.pickRandomLyric() : '';
  appContext.render(true);
  appContext.startStreamPreview('init');

  // 暫存套用新局設定（buildSystemPrompt / buildDynamicContext 會讀 state）
  appContext.state.activeScriptId = script.id;
  appContext.state.logRunId = window.MaydayDiagnostics.uid();
  appContext.syncProtagIdsFromCast(script);
  appContext.state.nowValues = appContext.initNowValuesForScript(script);
  appContext.state.charNow = {};
  appContext.state.meta = { time: '', location: '' };
  appContext.state.nowState = { betweenUs: '', hisFocus: '', bandStatus: '', unresolved: '', worldStatus: '' };
  appContext.state.storySummary = appContext.clone(appContext.DEFAULTS.storySummary);
  appContext.state.choices = [];
  appContext.state.selectedChoiceKeys = [];
  appContext.syncProtagIdsFromCast(script);
  appContext.state.showPov = !!ini.povEnabled;
  appContext.state.storyEngine = ini.stage3Engine || '';
  appContext.state.initSummary = formatInitContext(ini, script) + (ini.stage3World ? '\n\n【世界觀定調】\n' + ini.stage3World : '');
  appContext.state.runInitAnswers = cleanInitSnapshot(ini);

  // 將本頁與全域不同的世界書開關寫入本局覆寫紀錄，不覆蓋全域世界書開關
  const nextOverrides = {};
  if (ini.adaptWbEnabled && typeof ini.adaptWbEnabled === 'object' && Object.keys(ini.adaptWbEnabled).length) {
    const wbCands = getAdaptCandidateWorldbooks(script, appContext.state.activeProtagonistIds);
    wbCands.forEach(function (w) {
      const bookObj = (appContext.state.worldbooks || []).find(function (b) { return b && b.id === w.id; });
      const defaultOn = bookObj ? appContext.isWorldbookDefaultOnForRun(bookObj) : true;
      const chosenOn = typeof ini.adaptWbEnabled[w.id] === 'boolean' ? ini.adaptWbEnabled[w.id] : defaultOn;
      if (chosenOn !== defaultOn) {
        nextOverrides[w.id] = chosenOn;
      }
    });
  }
  appContext.state.worldbookOverrides = nextOverrides;

  try { await appContext.resolveAutoEntries(appContext.state.initSummary, genCtrl ? genCtrl.signal : null); } catch (e) {}

  if (!(opts && opts.skipAdapt) || !String(cast.player.name || '').trim()) {
    cast.player.name = '你';
    const nameField = (script.p3Fields || []).find((f) => f.id === 'f_name' || (f.label && f.label.indexOf('姓名') >= 0));
    const rawName = nameField ? String(resolveInitFieldValue(nameField, ini.p3Answers, ini.p3Custom) || '').trim() : '';
    if (rawName && rawName !== '隨機' && rawName !== '自定義') cast.player.name = rawName;
  }
  if (ini.usedDefaultPlayer) {
    const defP = getDefaultPlayerData();
    if (defP) {
      if (!cast.player.avatarMain && defP.avatarMain) cast.player.avatarMain = defP.avatarMain;
      // 只有開局名字仍跟預設主角相同時才帶入預設社群帳號；若中途改了名字則直接留空
      if (defP.name && cast.player.name === defP.name) {
        if (defP.handleX) cast.player.handleX = defP.handleX;
        if (defP.handleIG) cast.player.handleIG = defP.handleIG;
        if (defP.handleThreads) cast.player.handleThreads = defP.handleThreads;
      } else {
        cast.player.handleX = '';
        cast.player.handleIG = '';
        cast.player.handleThreads = '';
      }
    }
  }

  appContext.state.simulatorTitle = appContext.buildSessionTitle(script.title, appContext.state.activeProtagonistIds);
  appContext.state.titleManual = false;
  appContext.state.turns = [];
  appContext.state.styleEnabledAt = {};

  const trace = window.MaydayDiagnostics.story(appContext, '開局', 1);
  try {
    const enabledNames = appContext.getScriptCharacters(script, false)
      .filter(function (c) { return !c.isPlayer; })
      .map(function (c) { return c.name + (c.role ? '（' + c.role + '）' : ''); })
      .join('、');
    const msgs = [
      { role: 'system', content: appContext.buildSystemPrompt() + '\n\n' + appContext.OPENING_GUIDE },
      {
        role: 'user',
        content: appContext.buildDynamicContext() +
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
    const result = await appContext.callLLM(msgs, null, appContext.onStreamDelta, null, genCtrl ? genCtrl.signal : null, trace);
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
    const addedNpcNames = appContext.applyParsedNewNpcs(script, parsed.newNpcs);
    appContext.state.choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    appContext.state.choicesExpanded = false;
    appContext.state.choicesAutoSuppressed = false;

    appContext.state.turns.push(appContext.buildTurnRecord({
      parsed: parsed,
      result: result,
      round: 1,
      playerChoice: null
    }));

    ini.transitActive = false;
    ini.transitError = '';
    appContext.justLaunchedFirstTurn = true;
    appContext.state.view = 'game';
    appContext.activeRunSaveOverride = null;
    clearInitDraft();
    appContext.upsertAutoSave();
    appContext.saveSoon();
    trace.finish('開局已加入');
    if (addedNpcNames.length) {
      setTimeout(function () {
        appContext.showToast('新角色已加入「其他角色」：' + addedNpcNames.join('、'));
      }, 300);
    }
    return true;
  } catch (err) {
    trace.fail(err);
    const msg = (err && err.message) ? err.message : String(err);
    cast.npcs = backupCastNpcs;
    Object.assign(appContext.state, backup);
    if (err && err.aborted) {
      ini.transitError = '';
      ini.transitActive = false;
      appContext.showToast(wasGameView ? '已取消開局，已保留原本進度' : '已取消生成');
    } else {
      ini.transitError = msg;
      ini.transitActive = !wasGameView;
      if (wasGameView) appContext.showToast('開局失敗，已保留原本進度：' + msg);
    }
    return false;
  } finally {
    appContext.activeRunSaveOverride = null;
    appContext.stopStreamPreviewTimers();
    if (appContext.activeGenAbort === genCtrl) appContext.activeGenAbort = null;
    appContext.state.isGenerating = false;
    appContext.releaseScreenWakeLock();
    appContext.render(true);
  }
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, d) {
  switch (act) {
    case 'init-adapt-toggle-char': {
      if (!appContext.state.init) return;
      if (!appContext.state.init.adaptExpandedChars || typeof appContext.state.init.adaptExpandedChars !== 'object') {
        appContext.state.init.adaptExpandedChars = {};
      }
      appContext.state.init.adaptExpandedChars[d.id] = !appContext.state.init.adaptExpandedChars[d.id];
      appContext.render();
      break;
    }

    case 'init-adapt-toggle-all': {
      if (!appContext.state.init) return;
      if (!appContext.state.init.adaptExpandedChars || typeof appContext.state.init.adaptExpandedChars !== 'object') {
        appContext.state.init.adaptExpandedChars = {};
      }
      const allOpen = !!appContext.state.init.adaptExpandedChars.char_player && appContext.MAYDAY_MEMBERS.every(function (m) { return !!appContext.state.init.adaptExpandedChars[m.id]; });
      appContext.state.init.adaptExpandedChars.char_player = !allOpen;
      appContext.MAYDAY_MEMBERS.forEach(function (m) {
        appContext.state.init.adaptExpandedChars[m.id] = !allOpen;
      });
      appContext.render();
      break;
    }

    case 'init-adapt-toggle-wb': {
      if (!appContext.state.init || !d.id) return;
      if (!appContext.state.init.adaptWbEnabled || typeof appContext.state.init.adaptWbEnabled !== 'object') {
        appContext.state.init.adaptWbEnabled = {};
      }
      let cur;
      if (typeof appContext.state.init.adaptWbEnabled[d.id] === 'boolean') {
        cur = appContext.state.init.adaptWbEnabled[d.id];
      } else {
        const sc = appContext.getScript(appContext.state.init.scriptId);
        const protagIds = appContext.clone(appContext.state.init.protagonistIds || []).filter(function (id) { return !appContext.isLockedProtag(id); });
        const cand = getAdaptCandidateWorldbooks(sc, protagIds).find(function (w) { return w.id === d.id; });
        cur = cand ? !!cand.defaultOn : true;
      }
      appContext.state.init.adaptWbEnabled[d.id] = !cur;
      appContext.render();
      break;
    }

    case 'init-adapt-rerun': {
      const sc = appContext.getScript(appContext.state.init.scriptId);
      if (!sc) return;
      const protagIds = appContext.clone(appContext.state.init.protagonistIds || []).filter(function (id) { return !appContext.isLockedProtag(id); });
      appContext.state.init.adaptLoading = true;
      appContext.render();
      const setupText = formatInitContext(appContext.state.init, sc, false) + (appContext.state.init.stage3World ? '\n\n【世界觀定調】\n' + appContext.state.init.stage3World : '');
      runCastAdapt(sc, setupText, { protagIds: protagIds }).then(function (r) {
        applyAdaptWbCheckToInit(appContext.state.init, sc, protagIds, r);
        appContext.state.init.adaptLoading = false;
        appContext.render(true);
      });
      break;
    }

    case 'init-adapt-reset': {
      const sc = appContext.getScript(appContext.state.init.scriptId);
      if (!sc) return;
      appContext.applyOriginalMaydayDefaults(sc);
      const protagIds = appContext.clone(appContext.state.init.protagonistIds || []).filter(function (id) { return !appContext.isLockedProtag(id); });
      const wbCands = getAdaptCandidateWorldbooks(sc, protagIds);
      const nextEnabled = {};
      wbCands.forEach(function (w) { nextEnabled[w.id] = !!w.defaultOn; });
      appContext.state.init.adaptWbCheck = {};
      appContext.state.init.adaptWbEnabled = nextEnabled;
      appContext.state.init.adaptWbCheckOk = true;
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已帶入原版五月天設定，並恢復本局世界書預設開關');
      break;
    }

    case 'init-adapt-back':
      appContext.state.init.adaptConfirmOpen = false;
      appContext.state.init.stage = 3;
      appContext.render(true);
      break;

    case 'init-adapt-confirm':
      appContext.state.init.adaptConfirmOpen = false;
      launchFirstTurn({ skipAdapt: true });
      break;

    case 'init-start': {
      if (appContext.guardNotGenerating('重新開局')) break;
      if (appContext.state.sidebarOpen) { appContext.openConfirmModal('reconfig'); break; }
      const sid = d.scriptId || appContext.state.activeScriptId;
      appContext.state.sidebarOpen = false;
      // 有同劇本的草稿就自動接續，沒有才從頭開始
      appContext.state.init = loadInitDraft(sid, appContext.state.activeProtagonistIds);
      appContext.state.view = 'init';
      appContext.render(true);
      break;
    }

    case 'init-stage': {
     const nextStage = Number(d.stage) || 1;
     const ini = appContext.state.init;
     if (nextStage === 2 && !(ini.stage2Questions && ini.stage2Questions.length)) {
       if (!ini.stage2Loading) generateStage2();
       break;
     }
     if (nextStage === 3 && !(ini.stage3World && String(ini.stage3World).trim())) {
       if (!ini.stage3Loading) generateStage3();
       break;
     }
     if (nextStage === 4 && !ini.adaptDone) {
       appContext.showToast('請先在第三階段點擊開始，完成角色與世界書適配');
       break;
     }
     ini.stage = nextStage;
     ini.adaptConfirmOpen = (nextStage === 4);
     ini.transitActive = false;
     ini.stage2Error = '';
     ini.stage3Error = '';
     appContext.render(true);
     break;
   }

    case 'init-transit-retry': {
     const t = appContext.state.init.transitTarget;
     if (t === 'stage2') generateStage2();
     else if (t === 'stage3') generateStage3(appContext.state.init.lastAdjustNote || '');
     else if (t === 'adapt') launchFirstTurn();
     else if (t === 'turn1') launchFirstTurn({ skipAdapt: true });
     break;
   }

    case 'init-open-api-settings':
     appContext.state.settingsFromInit = true;
     appContext.state.settingsFromChat = false;
     appContext.state.settingsReturnToChat = false;
     appContext.state.settingsPage = 'api';
     appContext.state.view = 'settings';
     appContext.render(true);
     break;

    case 'init-transit-back':
     appContext.state.init.transitActive = false;
     appContext.state.init.transitError = '';
     appContext.render(true);
     break;

    case 'init-step':
     appContext.state.init.stage = 1;
     appContext.state.init.step = Number(d.step) || 1;
     appContext.render(true);
     break;

    case 'init-clear-draft': {
     appContext.openConfirmModal('initRestart');
     break;
   }

    case 'init-toggle-protag': {
     const id = d.id;
     if (appContext.isLockedProtag(id)) { appContext.showToast(appContext.LOCKED_PROTAG_NOTE); return; }
     const list = appContext.state.init.protagonistIds;
     const idx = list.indexOf(id);
     if (idx >= 0) list.splice(idx, 1);
     else list.push(id);
     invalidateInitDownstream(1, '本局主角');
     appContext.render();
     break;
   }

    case 'init-select-all-protags':
     appContext.state.init.protagonistIds = appContext.MAYDAY_MEMBERS.filter(function (m) { return !appContext.isLockedProtag(m.id); }).map(function (m) { return m.id; });
     invalidateInitDownstream(1, '本局主角');
     appContext.render();
     break;

    case 'init-p3-opt':
     setInitChoiceAnswer('p3', d.fid, d.val);
     invalidateInitDownstream(1, '玩家資料');
     appContext.render();
     break;

    case 'init-p4-opt':
     setInitChoiceAnswer('p4', d.fid, d.val);
     invalidateInitDownstream(1, '故事設定');
     appContext.render();
     break;

    case 'init-apply-default-player': {
      const defP = getDefaultPlayerData();
      if (!defP) {
        appContext.showToast('尚未在「角色」設定預設主角資料');
        break;
      }
      const ini = appContext.state.init;
      const script = appContext.ensureScriptSchema(appContext.getScript(ini.scriptId));
      ini.p3Answers = ini.p3Answers || {};
      ini.p3Custom = ini.p3Custom || {};
      (script.p3Fields || []).forEach(function (f) {
        const label = String(f.label || '');
        const fid = String(f.id || '');
        if (defP.name && (fid === 'f_name' || /姓名|名字|暱稱/.test(label))) {
          ini.p3Answers[fid] = defP.name;
        } else if (defP.age && (fid === 'f_age' || /年齡/.test(label))) {
          ini.p3Answers[fid] = defP.age;
        } else if (defP.role && (fid === 'f_id' || /身份|身分|職業/.test(label))) {
          if (f.type === 'select') {
            const opts = Array.isArray(f.options) ? f.options : [];
            if (opts.indexOf(defP.role) >= 0) {
              ini.p3Answers[fid] = defP.role;
              ini.p3Custom[fid] = '';
            } else if (f.allowCustom) {
              ini.p3Answers[fid] = '自定義';
              ini.p3Custom[fid] = defP.role;
            } else {
              ini.p3Answers[fid] = defP.role;
            }
          } else {
            ini.p3Answers[fid] = defP.role;
          }
        } else if (defP.appearance && (fid === 'f_appearance' || /外貌|穿搭|長相/.test(label))) {
          ini.p3Answers[fid] = defP.appearance;
        } else if ((defP.personality || defP.speech || defP.bio) && (fid === 'f_personality' || /性格|個性|說話|自介|背景/.test(label))) {
          ini.p3Answers[fid] = [defP.personality, defP.speech, defP.bio].filter(Boolean).join('\n');
        }
      });
      ini.usedDefaultPlayer = true;
      invalidateInitDownstream(1, '套用預設主角');
      appContext.render();
      appContext.showToast('已套用預設主角（可自由修改，不影響預設角色）');
      break;
    }

    case 'init-pov':
     appContext.state.init.povEnabled = d.val === 'on';
     invalidateInitDownstream(1, '視角設定');
     appContext.render();
     break;

    case 'init-band-freq':
     appContext.state.init.bandFreq = d.val;
     invalidateInitDownstream(1, '團員出場頻率');
     appContext.render();
     break;

    case 'init-s2-opt':
     setInitChoiceAnswer('stage2', d.qid, d.val);
     appContext.state.init.stage2Error = '';
     invalidateInitDownstream(2, '第二階段回答');
     appContext.render();
     break;

    case 'init-nick':
     setInitNicknameAnswer(d.val);
     appContext.state.init.stage2Error = '';
     invalidateInitDownstream(2, '稱呼設定');
     appContext.render();
     break;

    case 'init-s2-regen':
     generateStage2();
     break;

    case 'init-s3-regen':
     generateStage3();
     break;

    case 'init-toggle-adjust':
     appContext.state.init.showAdjustBox = !appContext.state.init.showAdjustBox;
     appContext.state.init.stage3Error = '';
     appContext.render();
     break;

    case 'init-s3-adjust': {
     const note = String(appContext.state.init.adjustText || '').trim();
     if (!note) { appContext.showToast('請先輸入想調整的內容'); return; }
     generateStage3(note);
     break;
   }

    case 'init-launch':
     launchFirstTurn();
     break;
    default:
      return false;
  }
  return true;
}

return {
  buildInitDraftFromSaved,
  clearInitDraft,
  defaultInitDraft,
  getAdaptCandidateWorldbooks,
  invalidateInitDownstream,
  loadInitDraft,
  renderInitView,
  restartInitFlow,
  runCastAdapt,
  saveInitDraft,
  handleAction
};
};
