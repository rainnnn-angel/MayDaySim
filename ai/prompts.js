/* 整理送給 AI 的劇本、角色、世界書和玩家行動 */
(window.MaydayFeatures ||= {}).prompts = function (appContext) {

const HISTORY_TURNS = 20;
const CHOICE_FORMAT = [
  '<choices>',
  'A. 行動或說話意圖的短描述',
  'B. 行動或說話意圖的短描述',
  'C. 行動或說話意圖的短描述',
  'D. 行動或說話意圖的短描述',
  '</choices>'
].join('\n');

/* ---------- 世界書引擎：直接比對近期劇情 ＋ 機率 ＋ 四位置 ---------- */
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
      // 只讓平台和發文者在同一行配對，避免把留言者或內文提到的人當成作者。
      const authorLine = b.author && b.app ? b.author + ' ' + b.app + ' 平台' : b.author;
      parts.push([authorLine, b.text, b.media].concat((b.comments || []).map(function (c) {
        return (c.user || '') + '：' + (c.text || '');
      })).filter(Boolean).join('\n'));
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

// 只遮住排除詞出現的位置。重疊詞也從原文找，保留間距及同句其他有效用法。
function maskExcludedText(text, words) {
  let masked;
  for (const word of words) {
    for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
      if (!masked) masked = text.split('');
      masked.fill('\0', at, at + word.length);
      // 遮掉的表情符號仍保留原本的字數。
      for (let i = 0; i < word.length; i++) {
        if (word.codePointAt(i) > 0xffff) masked[at + i + 1] = '';
      }
    }
  }
  return masked ? masked.join('') : text;
}

function matchesWorldbookKeys(en, text) {
  if (!en.keys.length && !en.conditionalKeys.length) return false;
  const hay = maskExcludedText(text, en.excludeKeys);
  if (en.keys.some(k => hay.includes(k))) return true;
  if (!en.conditionalKeys.length || !en.secondaryKeys.length) return false;
  if (en.matchDistance === null) {
    return en.conditionalKeys.some(k => hay.includes(k)) && en.secondaryKeys.some(k => hay.includes(k));
  }

  // 不跨行配對。只計兩詞之間的字，表情符號的代理對算一字。
  function closeEnough(line, start, end) {
    const gap = end - start;
    return gap <= en.matchDistance ||
      (gap <= 2 * en.matchDistance && Array.from(line.slice(start, end)).length <= en.matchDistance);
  }
  for (const line of hay.split('\n')) {
    for (const word of en.conditionalKeys) {
      for (let at = line.indexOf(word); at >= 0; at = line.indexOf(word, at + 1)) {
        const end = at + word.length;
        for (const partner of en.secondaryKeys) {
          const left = at < partner.length ? -1 : line.lastIndexOf(partner, at - partner.length);
          if (left >= 0 && closeEnough(line, left + partner.length, at)) return true;
          const right = line.indexOf(partner, end);
          if (right >= 0 && closeEnough(line, end, right)) return true;
        }
      }
    }
  }
  return false;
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
  const books = Array.isArray(appContext.state.worldbooks) ? appContext.state.worldbooks : [];
  const allEntries = [];
  const leads = appContext.state.activeProtagonistIds;
  const multipleLeads = Array.isArray(leads) && leads.length > 1;

  books.forEach(function (book, bidx) {
    if (!book || !appContext.isWorldbookEnabledForRun(book) || !Array.isArray(book.entries)) return;
    const bookId = book.id || ('wb_' + bidx);
    // 多人攻略只標記送給 AI 的個人條目，保留世界書原標題。
    const personalBook = multipleLeads && /^wb_.+_(char|romance)$/.test(bookId);
    const member = personalBook && book.requireProtag && appContext.getMember(book.requireProtag);
    const name = member && member.shortName;
    book.entries.forEach(function (entry, eidx) {
      if (!entry || entry.enabled === false) return;
      if (typeof appContext.getEffectiveEntryScopes === 'function' &&
        appContext.getEffectiveEntryScopes(entry, book).indexOf('story') < 0) return;
      const minRound = Number(entry.minRound);
      if (Number.isFinite(minRound) && minRound > 0 && (appContext.currentRound() + 1) < minRound) return;
      appContext.normalizeWorldbookEntry(entry);
      const content = String(entry.content || '').trim();
      if (!content) return;
      const rawOrder = Number(entry.order);
      const rawProb = Number(entry.probability);
      let title = String(entry.title || '').trim();
      if (name && !title.startsWith(name + '｜') && title !== '語感範例（' + name + '）') {
        title = title.replace(/^示範｜/, '');
        title = title ? name + '｜' + title : name;
      }
      allEntries.push({
        bookId: bookId,
        id: entry.id || (bookId + '_entry_' + eidx),
        title: title,
        content: content,
        strategy: entry.strategy,
        position: entry.position,
        keys: splitWbKeys(entry.keys),
        conditionalKeys: splitWbKeys(entry.conditionalKeys),
        secondaryKeys: splitWbKeys(entry.secondaryKeys),
        excludeKeys: splitWbKeys(entry.excludeKeys),
        matchDistance: entry.matchDistance,
        scanDepth: Math.max(1, Math.min(20, Math.round(Number(entry.scanDepth) || 4))),
        depth: Math.max(0, Math.min(20, Math.round(Number(entry.depth) || 0))),
        order: Number.isFinite(rawOrder) ? rawOrder : 100,
        probability: Number.isFinite(rawProb) ? Math.max(0, Math.min(100, rawProb)) : 100
      });
    });
  });

  const turns = Array.isArray(appContext.state.turns) ? appContext.state.turns : [];
  const scanCache = {};

  function getScanText(n) {
    if (scanCache[n] !== undefined) return scanCache[n];
    const parts = [latestUserText || '', (appContext.state.meta && appContext.state.meta.location) || ''];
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

  function accept(en) {
    const dedupeKey = en.title + '\u0000' + en.content;
    if (usedIds[en.id] || seenContent[dedupeKey]) return false;
    usedIds[en.id] = true;
    if (!passProb(en)) return false;
    seenContent[dedupeKey] = true;
    triggered.push(en);
    return true;
  }

  // 關鍵字只比對玩家輸入、目前地點與近期劇情，條目內文不參與搜尋。
  allEntries.forEach(function (en) {
    if (en.strategy === 'constant') {
      accept(en);
      return;
    }
    if (en.strategy === 'auto') {
      const picked = (appContext.state.wbAuto && appContext.state.wbAuto[en.bookId]) || [];
      if (picked.indexOf(en.id) >= 0) accept(en);
      return;
    }
    if (matchesWorldbookKeys(en, getScanText(en.scanDepth))) accept(en);
  });

  const groups = { system_top: [], before_char: [], after_char: [], at_depth: [] };
  triggered.forEach(function (en) {
    (groups[en.position] || groups.after_char).push(en);
  });
  return groups;
}

/* ---------- 文風素材注入判定（依本局回數與模式決定哪些素材送進系統提示詞） ---------- */
function nextTurnNumber() {
  return (Array.isArray(appContext.state.turns) ? appContext.state.turns.length : 0) + 1;
}

function touchStyleAnchor(id, isOn) {
  if (!id) return;
  if (!appContext.state.styleEnabledAt || typeof appContext.state.styleEnabledAt !== 'object') appContext.state.styleEnabledAt = {};
  if (isOn) appContext.state.styleEnabledAt[id] = nextTurnNumber();
  else delete appContext.state.styleEnabledAt[id];
}

function buildStyleReferenceBlock() {
  const list = Array.isArray(appContext.state.styleExcerpts) ? appContext.state.styleExcerpts : [];
  const scId = appContext.state.activeScriptId || '';
  const pIds = Array.isArray(appContext.state.activeProtagonistIds) ? appContext.state.activeProtagonistIds : [];
  const curTurn = nextTurnNumber();
  const mode = appContext.state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';
  if (!appContext.state.styleEnabledAt || typeof appContext.state.styleEnabledAt !== 'object') appContext.state.styleEnabledAt = {};

  const activeTexts = [];
  list.forEach(function (item) {
    if (!item || item.enabled === false) return;
    const body = String(item.content || '').trim();
    if (!body) return;
    if (item.requireProtag && pIds.indexOf(item.requireProtag) < 0) return;
    if (item.requireScript && item.requireScript !== scId) return;

    // 若這一局尚未記錄起算回數，或回溯後起算回數大於目前回數，則從這一回重新起算
    let startAt = Number(appContext.state.styleEnabledAt[item.id]);
    if (!Number.isFinite(startAt) || startAt < 1 || startAt > curTurn) {
      startAt = curTurn;
      appContext.state.styleEnabledAt[item.id] = startAt;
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
  const script = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const wb = wbGroups || evaluateWorldbooks('');
  const parts = [];
  const multipleLeads = Array.isArray(appContext.state.activeProtagonistIds) && appContext.state.activeProtagonistIds.length > 1;
  const multiPov = appContext.state.showPov && multipleLeads;

  const activeCastChars = appContext.getScriptCharacters(script, false);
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
    '2. 女主心聲：旁白可帶出「你」的觀察、猶豫或吐槽，一句也可獨立成段。依玩家設定與已表達的心意來寫，感情定論留給玩家。\n' +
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
  parts.push(appContext.RELATIONSHIP_GUIDE);
  if (multipleLeads) parts.push('勿因多人攻略就預設彼此是情敵。多人同時喜歡你時，好感可以長期並存，不必分勝負或選邊。各人依性格、感情深度、既有關係與實際經歷行動，不得為簡化感情線而安排誰突然放棄、退讓、成全或移情別戀。');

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

  if (appContext.state.initSummary && appContext.state.initSummary.trim()) {
    parts.push('【本局開局設定】\n' + appContext.state.initSummary.trim());
  }
  if (appContext.state.storyEngine && appContext.state.storyEngine.trim()) {
    parts.push('【本局內部引擎（嚴格遵守，絕不可直接對玩家洩漏）】\n' + appContext.state.storyEngine.trim());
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
      const metaParts = [roleDisplay, appContext.getMember(c.id) ? '' : c.age].filter(Boolean).join('・');
      const header = '■ ' + c.name + (metaParts ? '（' + metaParts + '）' : '') + tag;
      const details = [];
      if (c.relation) details.push('・與你的關係：' + c.relation);
      const fields = c.isMayday ? window.MaydayMemberProfile.story : appContext.CHAR_PROFILE_FIELDS;
      fields.forEach(function (f) {
        const v = c.profile && c.profile[f.key] && String(c.profile[f.key]).trim();
        if (v) details.push('・' + (f.storyLabel || f.label) + '：' + v);
      });
      if (c.isMayday) {
        const dmTyping = window.MaydayMemberProfile && typeof window.MaydayMemberProfile.getMemberDm === 'function'
          ? String((window.MaydayMemberProfile.getMemberDm(c.id) || {}).typingStyle || '').trim()
          : '';
        if (dmTyping) details.push('・打字習慣（僅限手機私訊與群聊）：' + dmTyping);
      }
      if (c.isMayday && c.customPreset && String(c.customPreset).trim()) {
        details.push('・玩家自訂補充設定：' + String(c.customPreset).trim());
      }
      if (!isNonTaiwanWorld) {
        const mem = appContext.getMember(c.id);
        if (mem && mem.socialId) {
          details.push('・社群帳號：X 藝名「' + mem.shortName + '」｜Instagram / Threads「' + mem.socialId + '」');
        } else if (c.isPlayer) {
          const pHandles = [];
          if (String(c.handleX || '').trim()) pHandles.push('X「' + String(c.handleX).trim() + '」');
          if (String(c.handleIG || '').trim()) pHandles.push('IG「' + String(c.handleIG).trim() + '」');
          if (String(c.handleThreads || '').trim()) pHandles.push('Threads「' + String(c.handleThreads).trim() + '」');
          if (pHandles.length) details.push('・社群帳號：' + pHandles.join('｜'));
        }
      }
      profileBlocks.push(details.length ? header + '\n' + details.join('\n') : header);
    });
    parts.push('【本劇本登場角色檔案】性格影響在意的事與選擇，心思可以留在心裡。當面用彼此熟悉程度相符的口吻，<chat> 依打字習慣，<post>、舞台與受訪依當下場合表達。\n' + profileBlocks.join('\n\n'));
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
  if (appContext.state.showPov) {
    parts.push(
      '【男主視角｜<pov>】\n' +
      '僅在視角開關開啟時輸出，關閉時完全省略。開啟時每回必寫（即使不在場或戲份少，寫一兩段即可），標題用角色本名（如【阿信視角】【怪獸視角】）。\n' +
      '\n' +
      '- **核心任務**：只有這裡寫他本人的心聲。從手邊的事、疲憊、行程或沒說出口的念頭，露出正文看不到的一面。他有自己的猜測，也會猜錯。日常小事可以只是小事。\n' +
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
    '1. 本回焦點：時間（正文非看錶只寫大略時段）、地點、承接玩家輸入（分清台詞／動作／心聲／後設指示），以及在場的人如何自然互動、推進這一回。',
    '2. 資訊差與內心：依【各角色狀態與認知】確認誰知情、誰不知情；本回互動角色在顧慮什麼、反應是否符合目前關係。',
    '3. 敘事取捨：這回有什麼值得寫？哪些過程用旁白帶過，哪一刻值得展開？避開近三回重複的開場、句式與比喻，讓場景自然收尾。',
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
    appContext.SOCIAL_POST_FORMAT + '\n' +
    '</narrative>\n\n' +
    '<pov title="【角色名視角】">\n' +
    '僅在下方狀態要求「開啟視角」時輸出此標籤；以空行分段寫出他的主觀鏡頭（寫他用「他」、提到玩家一律寫「你」），規則見【男主視角】。若要求關閉，請完全省略此標籤。\n' +
    '</pov>\n\n' +
    (multiPov ? '（多位角色時，重複 <pov> 區塊；只寫本回在場、有互動或接收到與玩家相關新資訊的角色。）\n\n' : '') +
    CHOICE_FORMAT + '\n\n' +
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
  const script = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const lines = [];

  lines.push('=== 當前世界與狀態（以這裡為準） ===');
  lines.push('・劇本：' + (script ? script.title : '戀愛模擬器'));
  lines.push('・本局主角：' + appContext.formatProtagonistNames(appContext.state.activeProtagonistIds));
  lines.push((Array.isArray(appContext.state.turns) && appContext.state.turns.length)
    ? ('・回合：第 ' + appContext.currentRound() + ' 回（接下來將生成第 ' + (appContext.currentRound() + 1) + ' 回）')
    : '・回合：開場（接下來將生成第 1 回）');
  lines.push('・時間：' + (appContext.state.meta.time || '未定'));
  lines.push('・地點：' + (appContext.state.meta.location || '未定'));

    const gFields = appContext.getGlobalNowFields(script);
  const vals = appContext.state.nowValues || {};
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

  const enabledChars = appContext.getScriptCharacters(script, false);
  if (enabledChars.length) {
    const charLines = [];
    enabledChars.forEach(function (c) {
      const cVals = (appContext.state.charNow && appContext.state.charNow[c.id]) || {};
      if (c.isPlayer) {
        const pLines = appContext.PLAYER_NOW_FIELDS.map(function (f) {
          const v = cVals[f.key] && String(cVals[f.key]).trim();
          return v ? '  ・' + f.label + '：' + v : '';
        }).filter(Boolean);
        if (pLines.length) charLines.push('■ ' + c.name + '（玩家）（僅你自己知道）\n' + pLines.join('\n'));
        return;
      }
      const customFields = appContext.getNpcCustomFields(script, c);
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
      const activeNowFields = c.tier === 'important' ? appContext.NPC_NOW_FIELDS : appContext.OTHER_NPC_NOW_FIELDS;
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

  const sum = appContext.state.storySummary;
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
    appContext.state.showPov
      ? '【本回視角設定】開啟：務必輸出 <pov title="【角色名視角】">...</pov>（寫法見【男主視角】：寫他用「他」、提到玩家一律寫「你」）。' +
        ((Array.isArray(appContext.state.activeProtagonistIds) && appContext.state.activeProtagonistIds.length > 1)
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
      return '- ' + String(e.text).trim().replace(/\r\n?/g, '\n');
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
function buildMessages(newUserText, aiNoteEntries, trace) {
  const wb = evaluateWorldbooks(newUserText);
  const split = splitWorldbookGroups(wb);
  const systemText = buildSystemPrompt(split.staticGroups);
  logSystemCacheCheck(systemText);
  const msgs = [{ role: 'system', content: systemText }];
  const recent = (appContext.state.turns || []).slice(-HISTORY_TURNS);

  if (trace) {
    const entries = Object.values(wb).flat();
    trace.step('已組好劇情背景', {
      歷史範圍: recent.length ? '第 ' + recent[0].round + '–' + recent[recent.length-1].round + ' 回' : '無',
      摘要整理至: appContext.state.storySummary?.lastUpdatedRound || 0,
      世界書詞條數: entries.length,
      注入詞條: entries.map(e => e.title || '未命名').join('\n')
    });
  }

  function postAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/[\r\n]+/g, ' ');
  }

  // 歷史只帶玩家送出的行動。備選清單留在存檔供編輯或重骰，避免 AI 誤認為已發生。
  recent.forEach(function (t) {
    if (t.playerChoice && t.playerChoice.text) {
      msgs.push({ role: 'user', content: t.playerChoice.text });
    }
    const narrative = [];
    (t.blocks || []).forEach(function (b) {
      if (!b) return;
      if (b.type === 'text' && b.content) {
        narrative.push(b.content);
      } else if (b.type === 'chat' && Array.isArray(b.messages) && b.messages.length) {
        const chatLines = b.messages.map(function (m) {
          return appContext.msgName(m) + (m.meta ? '（' + m.meta + '）' : '') + '：' + (m.text || '');
        }).join('\n');
        narrative.push('<chat channel="' + (b.channel || '訊息紀錄') + '"' + (b.timeLabel ? ' time="' + b.timeLabel + '"' : '') + '>\n' + chatLines + '\n</chat>');
      } else if (b.type === 'post') {
        const cmLines = (b.comments || []).map(function (c) {
          return (c.user || '路人') + (c.time ? '（' + c.time + '）' : '') + '：' + (c.text || '');
        }).join('\n');
        const statsLine = Array.isArray(b.stats) ? b.stats.join(',') : '';
        narrative.push(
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
    const turnParts = narrative.length ? ['<narrative>\n' + narrative.join('\n\n') + '\n</narrative>'] : [];
    if (appContext.state.showPov) {
      appContext.getTurnPovs(t).forEach(function (p) {
        if (!p || !Array.isArray(p.paragraphs) || !p.paragraphs.length) return;
        const m = appContext.getMember(p.charId);
        const title = p.title || (m ? '【' + m.shortName + '視角】' : '【男主視角】');
        turnParts.push('<pov title="' + postAttr(title) + '">\n' + p.paragraphs.join('\n\n') + '\n</pov>');
      });
    }
    if (turnParts.length) {
      msgs.push({ role: 'assistant', content: turnParts.join('\n\n') });
    }
  });

  const activeScriptForGuard = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const hasUnsetCharStats = appContext.getScriptCharacters(activeScriptForGuard, false).some(function (c) {
    if (!c || c.isPlayer) return false;
    const cVals = (appContext.state.charNow && appContext.state.charNow[c.id]) || {};
    return appContext.getNpcCustomFields(activeScriptForGuard, c).some(function (f) {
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
    '1. 歷史紀錄省略了選項。本回正式回覆依序寫 <plan> → <meta> → <narrative>' +
      (appContext.state.showPov ? ' → <pov>' : '') + '，接著依本回情境填入四個不同的選項。',
    CHOICE_FORMAT,
    '選項後再寫 <now>／<char_now>' + charNowGuard + '。',
    '2. 格式底線：標籤外不寫說明或程式碼框；正文不放日期、地點標題或選項；<meta> 的 time 固定用「M月D日 星期X HH:MM」（24小時制，不寫年份，同局不換格式）。',
    '3. 文風與紅線（長對話防走鐘）：全程台灣繁體口語（禁簡體字、錯引號與信息／視頻／質量／立馬等中國用語）；旁白禁書面套語與油膩詞；禁叫「信宏／尚翊」兩字；正文與 <pov> 裡寫他用「他」、提到玩家一律寫「你」；不代操大決定、嚴守認知邊界；正文讓旁白也能講故事，結尾自然留白，不問「你會怎麼做」。'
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

return {
  buildAiNoteInstruction,
  buildDynamicContext,
  buildMessages,
  buildSystemPrompt,
  touchStyleAnchor
};
};
