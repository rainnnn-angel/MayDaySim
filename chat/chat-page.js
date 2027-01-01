(function () {
  const CHAT_STORAGE_KEY = 'mayday_sim_chat_v1';
  const PROACTIVE_DM_KEY = 'mayday_sim_chat_proactive_dm_v1';
  const PROACTIVE_GROUP_KEY = 'mayday_sim_chat_proactive_group_v1';
  const ATTEMPTS_KEY = 'mayday_sim_chat_proactive_attempts_v1';
  const initiative = window.MaydayInitiative;
  const { formatISODate, parseISODate } = window.MaydayChatCalendar;
  const PROFILE_STORAGE_KEY = 'mayday_sim_chat_profile_v1';
  const MEMORY_STORAGE_KEY = 'mayday_sim_chat_memory_v1';
  const STATUS_STORAGE_KEY = 'mayday_sim_chat_status_v1';
  const CALENDAR_STORAGE_KEY = 'mayday_sim_chat_calendar_v1';
  const DRAFTS_STORAGE_KEY = 'mayday_sim_chat_drafts_v1';
  const CHAT_THEME_KEY = 'mayday_sim_chat_theme_v1';
  const CHAT_THEMES = [
    { id: 'mayday', label: '五月天藍' },
    { id: 'char_ashin', label: '阿信粉' },
    { id: 'char_monster', label: '怪獸紅' },
    { id: 'char_stone', label: '石頭綠' },
    { id: 'char_masa', label: '瑪莎金' },
    { id: 'char_ming', label: '冠佑藍' }
  ];

  function normalizeChatTheme(themeId) {
    const id = String(themeId || '').trim();
    return CHAT_THEMES.some(function (item) { return item.id === id; }) ? id : 'mayday';
  }

  function loadChatTheme() {
    try {
      return normalizeChatTheme(localStorage.getItem(CHAT_THEME_KEY));
    } catch (e) {
      return 'mayday';
    }
  }

  function saveChatTheme(themeId) {
    const next = normalizeChatTheme(themeId);
    try {
      if (next === 'mayday') localStorage.removeItem(CHAT_THEME_KEY);
      else localStorage.setItem(CHAT_THEME_KEY, next);
    } catch (e) { /* 儲存空間不足時不影響畫面切換 */ }
  }

  function applyChatTheme() {
    if (isEmbedded && !chatVisible) return;
    document.documentElement.setAttribute('data-theme', normalizeChatTheme(ui.darkTheme));
  }

  function currentDraftSaveKey() {
    try {
      return String(localStorage.getItem('mayday_sim_chat_saves_active_v1') || '').trim() || 'default';
    } catch (e) {
      return 'default';
    }
  }

  function loadPersistedDrafts() {
    try {
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      const bucket = parsed && typeof parsed === 'object' ? parsed[currentDraftSaveKey()] : null;
      if (!bucket || typeof bucket !== 'object') return {};
      const out = {};
      Object.keys(bucket).forEach(function (k) {
        if (typeof bucket[k] === 'string' && bucket[k]) out[k] = bucket[k];
      });
      return out;
    } catch (e) {
      return {};
    }
  }

  function savePersistedDrafts() {
    if (isPurgingChat) return;
    try {
      let all = {};
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') all = parsed;
      }
      const key = currentDraftSaveKey();
      const next = {};
      Object.keys(ui.drafts || {}).forEach(function (k) {
        if (typeof ui.drafts[k] === 'string' && ui.drafts[k]) next[k] = ui.drafts[k];
      });
      if (Object.keys(next).length) all[key] = next;
      else delete all[key];
      if (Object.keys(all).length) localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(all));
      else localStorage.removeItem(DRAFTS_STORAGE_KEY);
    } catch (e) { /* 儲存空間不足時不影響打字 */ }
  }
  const MAX_HISTORY_MESSAGES = 24;
  const MAX_DAILY_CONTEXT_MESSAGES = 60;
  const MIN_TAIL_CONTEXT_MESSAGES = 6;
  const CONTEXT_WINDOW_MS = 72 * 60 * 60000;
  const CONTEXT_CHAR_BUDGET = 3500;
  const CONTEXT_MIN_MESSAGES = 24;
  const CONTEXT_MAX_MESSAGES = 150;
  const MAX_CROSS_DM_MESSAGES = 8;
  const RECENT_ACTIVE_WINDOW_MS = 3 * 60000;
  const STATUS_DEFAULT_TTL_MS = 30 * 60000;
  const STATUS_SLEEP_TTL_MS = 6 * 60 * 60000;
  const DAY_RESET_HOUR = 5;
  const SESSION_GAP_MS = 5 * 60 * 60000;
  const MAX_REPLY_BUBBLES = 5;
  const MAX_GROUP_REPLY_BUBBLES = 10;
  const MAX_GROUP_START_BUBBLES = 25;
  const DEBOUNCE_MS = 2500;
  const ACTIVE_IDLE_TIMEOUT_MS = 60000;
  const MEMORY_MAX_LOGS = 30;
  const MEMORY_PROMPT_LOGS = 6;

  const MEMBERS = {
    char_ashin: {
      name: '阿信',
      fullName: '陳信宏（阿信）',
      birthday: '12-06',
      avatar: 'assets/chat/ashin.jpg',
      texting: {
        typingSpeedMsPerChar: 38,
        minTypingMs: 650,
        maxTypingMs: 4200,
        readDelayMultiplier: 1.15,
        thinkingDelayMultiplier: 1.15,
        interBubblePauseMs: [450, 950],
        burstStyle: 'short_fragmented',
        burstHint: '短句自然回，想到下一句再補，聊開才連發'
      },
      rhythm: [
        { start: 5, end: 12, state: 'sleeping', labels: ['休息中'], hint: '平常這段時間多半還在睡，如果現在回訊會偏迷糊、話短，帶一點剛醒或沒睡飽的倦意。' },
        { start: 12, end: 16, state: 'waking', labels: ['剛醒開機中', '賴床中', '發呆中'], hint: '剛起床不久或慢慢開機中，步調還偏慢、有點懶洋洋的。' },
        { start: 16, end: 22, state: 'active', labels: ['處理公事中', '在錄音室', '放空中'], hint: '清醒活動中，可能在處理公事、練團、錄音或自己待著。' },
        { start: 22, end: 5, state: 'active', labels: ['深夜寫詞中', '滑手機中', '在錄音室'], hint: '深夜是你最清醒活躍的時段，常在寫詞、錄音、滑手機或找人聊天。' }
      ]
    },
    char_monster: {
      name: '怪獸',
      fullName: '溫尚翊（怪獸）',
      birthday: '11-28',
      avatar: 'assets/chat/monster.jpg',
      texting: {
        typingSpeedMsPerChar: 28,
        minTypingMs: 500,
        maxTypingMs: 3600,
        readDelayMultiplier: 0.85,
        thinkingDelayMultiplier: 0.85,
        interBubblePauseMs: [320, 720],
        burstStyle: 'short_rapid',
        burstHint: '忙時簡短俐落，有興致或亢奮時順著連發'
      },
      rhythm: [
        { start: 3, end: 10, state: 'sleeping', labels: ['休息中'], hint: '平常這段時間多半在睡覺補眠，如果現在回訊會帶點剛醒、簡短的語氣。' },
        { start: 10, end: 13, state: 'waking', labels: ['找咖啡中', '剛醒開機中'], hint: '剛醒不久、喝黑咖啡開機中，步調比較隨興。' },
        { start: 13, end: 22, state: 'active', labels: ['調效果器中', '練吉他中', '處理團務'], hint: '白天到傍晚多半醒著，可能在練團、調器材、處理團務或出門辦事。' },
        { start: 22, end: 3, state: 'active', labels: ['練吉他中', '找宵夜中', '在錄音室'], hint: '晚上到深夜精神還不錯，常在練吉他、錄音、找宵夜或跟人閒聊。' }
      ]
    },
    char_stone: {
      name: '石頭',
      fullName: '石錦航（石頭）',
      birthday: '12-11',
      avatar: 'assets/chat/stone.jpg',
      texting: {
        typingSpeedMsPerChar: 45,
        minTypingMs: 800,
        maxTypingMs: 4500,
        readDelayMultiplier: 1.15,
        thinkingDelayMultiplier: 1.2,
        interBubblePauseMs: [550, 1100],
        burstStyle: 'composed',
        burstHint: '平常從容完整，興頭上或火大時也會連補短句'
      },
      rhythm: [
        { start: 1, end: 8, state: 'sleeping', labels: ['休息中'], hint: '平常這段時間多半在休息睡覺，如果現在回訊會安靜簡短、帶點睡意。' },
        { start: 8, end: 12, state: 'active', labels: ['手沖咖啡中', '晨間散步', '看書中'], hint: '早晨到中午多半已醒著，步調從容安靜。' },
        { start: 12, end: 24, state: 'active', labels: ['散步中', '練吉他中', '看書中'], hint: '白天到晚上正常活動中，可能在散步、看書、練吉他或忙自己的事。' },
        { start: 0, end: 0.5, state: 'winding_down', labels: ['準備休息', '睡前閱讀中'], hint: '深夜準備收心休息，語氣比平常更沉靜柔和。' }
      ]
    },
    char_masa: {
      name: '瑪莎',
      fullName: '蔡昇晏（瑪莎）',
      birthday: '04-25',
      avatar: 'assets/chat/masa.jpg',
      texting: {
        typingSpeedMsPerChar: 30,
        minTypingMs: 550,
        maxTypingMs: 3800,
        readDelayMultiplier: 0.9,
        thinkingDelayMultiplier: 0.9,
        interBubblePauseMs: [350, 780],
        burstStyle: 'short_rapid',
        burstHint: '反應快愛接梗，吐槽一句就收，講經過可連發'
      },
      rhythm: [
        { start: 2, end: 10, state: 'sleeping', labels: ['休息中'], hint: '平常這段時間多半還在睡，如果現在回訊會比較簡短、帶點沒睡飽的懶散。' },
        { start: 10, end: 13, state: 'waking', labels: ['等咖啡生效中', '尚未開機中'], hint: '剛醒不久、慢節奏開機中，還在醒腦。' },
        { start: 13, end: 20, state: 'active', labels: ['聽黑膠中', '泡咖啡店', '看書中'], hint: '下午到傍晚醒著，可能在聽音樂、看書、喝咖啡、忙製作或獨處。' },
        { start: 20, end: 2, state: 'active', labels: ['聽音樂中', '滑手機中', '編曲中'], hint: '晚上到深夜頭腦最清醒、反應最快，適合聊天或互虧。' }
      ]
    },
    char_ming: {
      name: '冠佑',
      fullName: '劉冠佑（冠佑）',
      birthday: '07-28',
      avatar: 'assets/chat/ming.jpg',
      texting: {
        typingSpeedMsPerChar: 42,
        minTypingMs: 750,
        maxTypingMs: 4400,
        readDelayMultiplier: 1.05,
        thinkingDelayMultiplier: 1.1,
        interBubblePauseMs: [500, 1000],
        burstStyle: 'steady',
        burstHint: '溫和家常、節奏平穩，意思講清楚就能俐落收尾'
      },
      rhythm: [
        { start: 0.5, end: 7.5, state: 'sleeping', labels: ['休息中'], hint: '平常這段時間已經睡了，如果現在回訊會帶點被吵醒或迷糊的語氣。' },
        { start: 7.5, end: 8.5, state: 'waking', labels: ['吃早餐中', '剛起床', '看早間新聞', '晨間散步中'], hint: '剛起床，可能在吃早餐、看早間新聞或出門散步。' },
        { start: 8.5, end: 23.5, state: 'active', labels: ['聽 demo 中', '練鼓中', '看電視中'], hint: '作息規律，白天到晚上可能在練鼓、聽 demo、看財經新聞或出門辦事。' },
        { start: 23.5, end: 0, state: 'winding_down', labels: ['準備休息', '準備睡了'], hint: '晚間準備收尾休息、快睡覺了，語氣溫和家常。' }
      ]
    }
  };

  const DEFAULT_TEXTING = {
    typingSpeedMsPerChar: 35,
    minTypingMs: 600,
    maxTypingMs: 4200,
    readDelayMultiplier: 1.0,
    thinkingDelayMultiplier: 1.0,
    interBubblePauseMs: [400, 900],
    burstStyle: 'steady',
    burstHint: '依對話自然分成 1～3 則短訊'
  };

  const DEFAULT_ROOMS = [
    {
      id: 'group_mayday',
      isGroup: true,
      title: '五月天（6）',
      memberIds: ['char_ashin', 'char_monster', 'char_stone', 'char_masa', 'char_ming'],
      time: '昨天',
      lastActivityAt: 6,
      unread: 0,
      preview: '怪獸：沒問題，先出發啦',
      messages: [
        { from: 'them', senderId: 'char_monster', text: '大家今天練完團要不要去吃東西', time: '20:24' },
        { from: 'them', senderId: 'char_stone', text: '都可以，不要太辣就好。', time: '20:25' },
        { from: 'them', senderId: 'char_masa', text: '先投票決定吃什麼，冠佑負責結帳', time: '20:27' },
        { from: 'them', senderId: 'char_ming', text: '喂怎麼每次都直接幫我決定', time: '20:29' },
        { from: 'them', senderId: 'char_ashin', text: '好喔，那我順便點一杯無糖的', time: '20:30' },
        { from: 'me', text: '吃飽記得報備一下哈哈', time: '20:31', readCount: 5, readText: '已讀 5' },
        { from: 'them', senderId: 'char_monster', text: '沒問題，先出發啦', time: '20:32' }
      ]
    },
    {
      id: 'char_ashin',
      time: '昨天',
      lastActivityAt: 5,
      unread: 0,
      preview: '你早點休息喔 晚安',
      messages: [
        { from: 'them', text: '剛剛才從錄音室出來餒', time: '21:21' },
        { from: 'them', text: '路邊那家便利商店的關東煮味道飄好遠', time: '21:21' },
        { from: 'me', text: '那快去買來吃啊', time: '21:23', read: true },
        { from: 'them', text: '買好了 提著回家邊吃邊看漫畫 😋', time: '21:24' },
        { from: 'them', text: '你早點休息喔 晚安', time: '21:25' }
      ]
    },
    {
      id: 'char_monster',
      time: '昨天',
      lastActivityAt: 4,
      unread: 0,
      preview: '一言為定，那我先收器材回家啦',
      messages: [
        { from: 'them', text: '剛調完一顆新效果器', time: '19:46' },
        { from: 'them', text: '聲音超猛，下次彈給你聽', time: '19:47' },
        { from: 'me', text: '好啊 等你彈', time: '19:50', read: true },
        { from: 'them', text: '一言為定，那我先收器材回家啦', time: '19:51' }
      ]
    },
    {
      id: 'char_stone',
      time: '昨天',
      lastActivityAt: 3,
      unread: 0,
      preview: '嗯，回家泡杯茶休息了，晚點聊。',
      messages: [
        { from: 'them', text: '剛剛在河堤邊散步，天空剛好變橘紅色。', time: '18:08' },
        { from: 'them', text: '風很涼，挺舒服的。', time: '18:09' },
        { from: 'me', text: '聽起來很放鬆欸', time: '18:14', read: true },
        { from: 'them', text: '嗯，回家泡杯茶休息了，晚點聊。', time: '18:16' }
      ]
    },
    {
      id: 'char_masa',
      time: '前天',
      lastActivityAt: 2,
      unread: 0,
      preview: '成交，下次碰面拿給你',
      messages: [
        { from: 'them', text: '你上次提過的那張黑膠我剛剛在二手店翻到了', time: '21:14' },
        { from: 'them', text: '先幫你留著，記得請我喝杯咖啡當跑腿費', time: '21:15' },
        { from: 'me', text: '太神了吧 咖啡沒問題', time: '21:18', read: true },
        { from: 'them', text: '成交，下次碰面拿給你', time: '21:19' }
      ]
    },
    {
      id: 'char_ming',
      time: '前天',
      lastActivityAt: 1,
      unread: 0,
      preview: '沒問題，回家洗個熱水澡就睡了⋯⋯晚安！',
      messages: [
        { from: 'them', text: '剛整理完東西準備收工，今天天氣變涼了', time: '21:05' },
        { from: 'them', text: '記得多加件衣服，別忙到太晚囉', time: '21:06' },
        { from: 'me', text: '好喔 冠佑哥也是早點休息', time: '21:10', read: true },
        { from: 'them', text: '沒問題，回家洗個熱水澡就睡了⋯⋯晚安！', time: '21:11' }
      ]
    },
    {
      id: 'room_test',
      isTest: true,
      title: 'Test',
      time: '測試',
      lastActivityAt: 0,
      unread: 0,
      preview: '獨立測試窗口（不影響五位團員與記憶）',
      messages: [
        { from: 'them', text: '嗨，這裡是 Test 測試窗口！可以隨便測表情反應、語音／照片卡片、收回、重骰跟編輯，完全不影響五位團員的紀錄和記憶。也可以直接叫我「傳語音」「傳照片」「按表情」「秒收回」來測試喔！', time: '00:00' }
      ]
    }
  ];

  const GROUP_ROOM_ID = 'group_mayday';
  const MEMBER_IDS = Object.keys(MEMBERS);
  let ROOMS;
  let storedRoomsText = null;
  let chatSaveFailed = false;
  let chatOutdated = false;
  let recoveringChat = false;
  let cloudPausedForStorage = false;
  let needsStarterSave = false;
  const chatSaves = window.MaydayChatSaves;
  let chatSaveSyncTimer = null;
  let isPurgingChat = false;
  // 先比較目前畫面與世界線，不讓讀取錯誤時的示範訊息寫回手機。
  const activeKey = 'mayday_sim_chat_saves_active_v1';
  const parts = [PROFILE_STORAGE_KEY, MEMORY_STORAGE_KEY, CALENDAR_STORAGE_KEY];
  const localKeys = [CHAT_STORAGE_KEY, ...parts, STATUS_STORAGE_KEY, PROACTIVE_DM_KEY,
    PROACTIVE_GROUP_KEY, 'mayday_sim_chat_reconnect_v1', activeKey];
  const seen = new Map();
  const unsaved = new Map();
  let checking = true;
  let readIssue = '';
  let interruptedId = '';
  let changingLine = false;
  let chatReady;

  function rememberParts() {
    for (const key of parts) seen.set(key, localStorage.getItem(key));
  }

  function savePart(key, data, sync = true) {
    if (!canWriteChat()) {
      if (chatSaveFailed && !chatOutdated) unsaved.set(key, data);
      return false;
    }
    try {
      const value = JSON.stringify(data);
      localStorage.setItem(key, value);
      if (parts.includes(key)) seen.set(key, value);
      if (key === PROFILE_STORAGE_KEY || key === CALENDAR_STORAGE_KEY) {
        if (newYearChat && Date.now() < window.MaydayNewYear.start) bgPush?.scheduleSync();
      }
      if (sync) scheduleChatSaveSync();
      return true;
    } catch (err) {
      unsaved.set(key, data);
      pauseChat(false);
      return false;
    }
  }

  function checkLocal() {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (raw !== null) {
      const rooms = JSON.parse(raw);
      if (!chatSaves.validData({ rooms }) || !DEFAULT_ROOMS.every(r => r.isTest || rooms.some(s => s.id === r.id))) {
        throw new Error('目前的聊天紀錄不完整');
      }
    }
    for (const key of [...parts, STATUS_STORAGE_KEY, 'mayday_sim_chat_reconnect_v1', PROACTIVE_GROUP_KEY]) {
      const text = localStorage.getItem(key);
      if (text === null) continue;
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) !== (key === CALENDAR_STORAGE_KEY)) {
        throw new Error('聊天室設定讀取失敗');
      }
    }
    return raw;
  }

  async function startChatStorage() {
    setRoomsChangedElsewhere(true);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const id = localStorage.getItem(activeKey);
        let raw;
        try { raw = checkLocal(); }
        catch (err) {
          await chatSaves.init(() => null, false);
          throw err;
        }
        const hasLocal = raw !== null;
        if (hasLocal) {
          const loaded = loadRooms();
          ROOMS.splice(0, ROOMS.length, ...loaded);
        }
        playerProfile = loadPlayerProfile();
        chatMemory = loadChatMemory();
        calendarEvents = loadCalendarEvents();
        reloadMemberStatusStore();
        rememberParts();
        const state = await chatSaves.init(() => captureCurrentSaveData(true), !id);
        const current = await chatSaves.getSaveRecord(state.activeId);
        if (!chatSaves.validData(current?.data) || chatSaves.activeChanged() ||
            (!hasLocal && !state.created) || localStorage.getItem(CHAT_STORAGE_KEY) !== raw ||
            current.savedParts?.some(key => !seen.get(key))) throw new Error('暫時無法核對目前的聊天紀錄');
        if (!hasLocal || needsStarterSave) storeRoomMessages();
        checking = false;
        setRoomsChangedElsewhere(false);
        if (chatVisible) render(false);
        if (!isEmbedded || window.MaydayMainHost) loadChatProfiles();
        syncAllBusyReleases(Date.now());
        const cloud = bgPush?.getState().pausedBySave ? bgPush.syncAfterSaveSwitch() : bgPush?.pullNow();
        Promise.resolve(cloud).catch(() => {}).then(() => setTimeout(checkReconnectCatchup, 1500));
        return;
      } catch (err) {
        if (!checking) { reportChatWriteError(err); return; }
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
    checking = false;
    readIssue = '未能確認目前的聊天紀錄。已暫停傳送與自動儲存，請先重新讀取或查看世界線備份。';
    try { interruptedId = localStorage.getItem(activeKey); } catch (e) {}
    if (bgPush?.getState().enabled) bgPush.disable(true, true);
    if (chatVisible) render(false);
  }

  function protectLocal() {
    const before = new Map(localKeys.map(key => [key, localStorage.getItem(key)]));
    return () => {
      const changed = [...before].filter(([key, value]) => localStorage.getItem(key) !== value);
      for (const [key] of changed) localStorage.removeItem(key);
      for (const [key, value] of changed) if (value !== null) localStorage.setItem(key, value);
      chatSaves.resetActiveCache(before.get(activeKey));
    };
  }

  async function changeWorld(action) {
    clearTimeout(chatSaveSyncTimer);
    let undo;
    try {
      const res = await action(data => {
        if (!canWriteChat()) throw new Error('請先處理聊天室的儲存提醒');
        changingLine = true;
        undo = protectLocal();
        storeLoadedSaveData(data, true);
      });
      if (undo) activateStoredChat();
      return res;
    } catch (err) {
      if (undo) undo();
      if (err.outdated) pauseChat(true);
      throw err;
    } finally { changingLine = false; newYearChat?.wake(); }
  }

  async function restoreWorld(id, item, asNew) {
    if (ui.savesBusy || callMod?.isActive() || !canWriteChat()) throw new Error('請先結束通話或處理聊天儲存提醒');
    ui.savesBusy = true;
    try {
      const active = id === chatSaves.getCachedState().activeId;
      if (active && !asNew) {
        await syncBgBeforeLeaveSave();
        await chatSaves.syncActive(captureCurrentSaveData);
      }
      const result = await changeWorld(prepare => chatSaves.restoreCopy(id, item, asNew, active ? prepare : null));
      if (!asNew && active) {
        clearSeamlessResume();
        syncBgAfterEnterSave();
      }
      return result;
    } finally {
      ui.savesBusy = false;
      if (chatVisible) render(false);
    }
  }

  async function rescueWorld(id, item, asNew) {
    if (!readIssue || localStorage.getItem(activeKey) !== interruptedId) throw new Error('資料已更新，請先重新讀取');
    let current = await chatSaves.getSaveRecord(id);
    if (asNew) {
      const source = (await chatSaves.readCopies(id)).find(s => s.kind === item.kind && s.updatedAt === item.updatedAt);
      if (!source?.data) throw new Error('請重新選擇備份');
      const res = await chatSaves.importSavePayload({ format: 'mayday_sim_chat_save_v1', name: item.name + '（還原）', data: source.data });
      if (!res.ok) throw new Error('無法建立還原的世界線');
      id = res.save.id;
      current = await chatSaves.getSaveRecord(id);
    }
    if (!current || (!asNew && current.updatedAt !== item.updatedAt) || !chatSaves.validData(current.data)) throw new Error('存檔已更新，請重新讀取');
    const undo = protectLocal();
    try {
      storeLoadedSaveData(current.data, true);
      localStorage.setItem(activeKey, id);
      location.reload();
    } catch (err) { undo(); throw err; }
  }


  const statusEngine = window.MaydayChatStatusEngine.create({
    savePart, chatPaused,
    statusStorageKey: STATUS_STORAGE_KEY,
    recentActiveWindowMs: RECENT_ACTIVE_WINDOW_MS,
    statusDefaultTtlMs: STATUS_DEFAULT_TTL_MS,
    statusSleepTtlMs: STATUS_SLEEP_TTL_MS,
    members: MEMBERS,
    memberIds: MEMBER_IDS,
    groupRoomId: GROUP_ROOM_ID,
    defaultRooms: DEFAULT_ROOMS,
    formatISODate: formatISODate,
    parseISODate: parseISODate,
    resolveMemberId: function (raw) { return typeof promptsMod !== "undefined" && promptsMod ? promptsMod.resolveMemberId(raw) : raw; },
    randomBetween: randomBetween,
    getRooms: function () { return ROOMS || []; }
  });
  const {
    SHORT_WEEKDAYS,
    isRealTs,
    formatTimeOf,
    formatTimeNow,
    getTaipeiParts,
    formatFullNow,
    startOfLocalDay,
    dayDiffBetween,
    formatDateDivider,
    formatListTime,
    formatMsgPromptStamp,
    formatElapsedGap,
    formatTurnTimeJump,
    formatRoomLastTurnGap,
    formatHourHM,
    getCurrentRhythm,
    getLastConversationTs,
    reloadMemberStatusStore,
    applyMemberStatusUpdate,
    getBandActivityForDate,
    getCurrentBandActivity,
    getMemberLiveStatus,
    simulateStatusSandbox
  } = statusEngine;

  // 首頁近況預覽（無論獨立頁或合併在 index.html 內都直接提供）
  window.maydayChatPreview = function () {
    const now = Date.now();
    const hadRooms = Array.isArray(ROOMS) && ROOMS.length > 0;
    if (!hadRooms) ROOMS = loadRooms();
    reloadMemberStatusStore();
    let savedRels = null;
    try {
      const rawProf = window.localStorage && localStorage.getItem('mayday_sim_chat_profile_v1');
      const parsedProf = rawProf ? JSON.parse(rawProf) : null;
      if (parsedProf && parsedProf.relations) savedRels = parsedProf.relations;
    } catch (e) {}
    const members = MEMBER_IDS.map(id => {
      const { name, avatar } = MEMBERS[id];
      const customAvatar = savedRels && savedRels[id] && typeof savedRels[id].avatar === 'string' && savedRels[id].avatar ? savedRels[id].avatar : avatar;
      const { state, label } = getMemberLiveStatus(id, now);
      return { id, name, avatar: customAvatar, state, label };
    });
    if (!hadRooms) ROOMS = [];
    return { time: getTaipeiParts(now), members };
  };

  if (document.currentScript?.hasAttribute('data-home-preview')) {
    return;
  }

  const chatHost = document.getElementById('chat-host');
  const isEmbedded = Boolean(chatHost);
  let chatVisible = !isEmbedded;

  function isChatEventTarget(target) {
    if (!isEmbedded) return true;
    if (!chatVisible || !target) return false;
    if (chatHost && chatHost.contains(target)) return true;
    return Boolean(callMod?.contains(target));
  }

  ROOMS = loadRooms();
  const storage = window.MaydayFeatures.storage({ STORAGE_KEY: 'mayday_sim_ui_v6' });
  const cards = window.MaydayMemberProfile;

  const apiState = {
    loaded: false,
    profiles: [],
    activeId: '',
    active: null
  };

  const ui = {
    lightTheme: false,
    darkTheme: loadChatTheme(),
    view: 'list', // 'list' | 'room' | 'room-memory' | 'all-memory' | 'profile-menu' | 'profile-detail' | 'proactive-dm' | 'calendar' | 'chat-saves'
    activeRoomId: '',
    drafts: loadPersistedDrafts(),
    errorText: '',
    roomErrors: {},
    roomRenderLimits: {},
    rerollCleanupNotice: {},
    menuOpen: false,
    menuPage: 'main', // 'main' | 'settings' | 'calendar'
    confirmClearMem: false,
    memTab: 'aboutYou', // 'aboutYou' | 'recentLife' | 'sharedMemories' | 'promises' | 'logs'
    memBackView: 'room', // 從總記憶庫返回哪裡（'room-memory' | 'list'）
    memAllFilter: 'all_items', // 'all_items' | 'group_mayday' | 'char_ashin' | ...
    memMenuKey: '', // 目前打開「⋮」選單的項目 key
    memEdit: null,  // { section, roomId, id, text, date, whoKnows, isNew }
    pendingAboutEdit: null, // { id, text, whoKnows }
    impressionOpen: false, // 單房「他眼裡的妳（私下印象）」是否展開
    impressionEdit: null, // { roomId, text, fromAi }
    profileBackView: 'profile-menu', // 'list' | 'profile-menu'
    profileRelTab: 'char_ashin', // 個人檔案「與五人的關係」五格切換目前選中的成員
    proactivePrefTab: 'char_ashin', // 設定「五人個別偏好」目前選中的成員
    groupSettingsOpen: false,
    proactiveSettingsOpen: false,
    incomingCallSettingsOpen: false,
    wallpaperSettingsOpen: false,
    themeSettingsOpen: false,
    proactiveToolsOpen: false, // 主動私訊頁「測試與模擬」折疊區是否展開
    relCustomOpen: {}, // 各成員是否展開「自定義」關係輸入框
    calBackView: 'list', // 'list' | 'room' | 'profile-menu'
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(), // 0-11
    calSelectedDate: '', // 'YYYY-MM-DD'
    calEdit: null,  // { id, date, time, title, note, whoKnows, isNew }
    calToast: '',   // 自動新增行事曆後的浮動彈出提示
    calToastClosing: false,
    relSuggest: null, // 偵測到關係／稱呼／公開度變化時的確認小條 { roomId, memberId, patch, summary }
    listSearch: '', // 聊天列表搜尋關鍵字
    roomSearchOpen: false, // 房內搜尋列是否展開
    roomSearchQuery: '', // 房內搜尋關鍵字
    roomSearchMatchIdx: 0, // 目前聚焦的第幾筆符合訊息（對應 matches 陣列索引）
    selectedMsg: null, // 點擊／長按選中的泡泡 { roomId, msgIdx }
    customReactOpen: false, // 泡泡浮窗是否展開更多／自訂 Emoji
    reactDetail: null, // 點擊表情膠囊查看誰按了什麼 { roomId, msgIdx }
    lastReactedKey: '', // 剛新增反應的泡泡 key，觸發彈跳動效
    replyTo: null, // 準備引用回覆的目標 { roomId, msgIdx, senderName, text }
    editMsg: null, // 正在編輯重發的訊息 { roomId, msgIdx, origText }
    msgEditor: null, // 原地編輯／刪除／插入訊息彈窗 { roomId, msgIdx, mode, text, editText, insertText, insertFrom, insertSenderId }
    voiceInspect: null, // 開發者模式語音原文／標籤編輯彈窗 { roomId, msgIdx, mode: 'view' | 'edit', rawText }
    statusSandbox: null, // 開發者模式隔離狀態模擬列表 { simMs, store, selectedId, collapsed, snapshot }
    directorModal: null, // 告訴 AI／插入過場彈窗 { roomId, mode: 'note' | 'scene', sceneText, noteText, noteScope }
    confirmAction: null, // 遊戲內確認彈窗 { roomId, type, msgIdx, title, message, confirmLabel }
    mediaCompose: null, // 傳送語音／照片卡片彈窗 { roomId, kind, text }
    openMediaCards: {}, // 已點開查看文字內容的語音／照片卡片 key 表
    playingVoice: null, // 目前正在準備或播放的語音卡片
    voiceJobs: new WeakMap(), // 跟著原訊息留在本頁，切換房間仍可查看，不寫入存檔。
    quickMem: null, // 從泡泡快速加入記憶庫的彈窗 { roomId, section, text, whoKnows }
    savesNotice: '', // 聊天存檔頁操作回饋提示
    savesBusy: false,
    savesMode: '', // '' | 'duplicate' | 'blank'
    savesDraftName: '',
    savesBlankCarry: false,
    savesRenameId: '',
    savesRenameText: '',
    savesDeleteId: '',
    savesMenuId: '',
    savesSwitchPrompt: null, // { id, days } 切回超過 1 天未玩存檔時的二選一
    carryBackView: 'chat-saves', // 'chat-saves' | 'profile-detail'
    carryNotice: '',
    carryState: null, // { loading, sourceId, sourceName, profile, includeProfile, aboutItems, selectedIds, whoMode }
    realWorldBusy: false,
    realWorldNote: ''
  };
  let calToastTimer = null;
  let calToastFadeTimer = null;
  let realWorldNoteTimer = null;

  window.addEventListener('storage', function (event) {
    if (checking || readIssue || changingLine) return;
    if (event.key === STATUS_STORAGE_KEY) reloadMemberStatusStore();
    if (!event.key || parts.includes(event.key) || event.key === CHAT_STORAGE_KEY || event.key === activeKey) {
      checkOtherChatPage();
    }
    if (event.key === PROACTIVE_GROUP_KEY) {
      if (!groupConfig().enabled) stopAutoGroup();
      if (ui.view === 'profile-menu') render(false);
    }
    if (getRoomsChangedElsewhere() || event.key === PROACTIVE_DM_KEY) {
      cancelProactiveDm();
      if (ui.view === 'profile-menu' || ui.view === 'proactive-dm') render(false);
    }
    if (event.key === CHAT_THEME_KEY) {
      ui.darkTheme = loadChatTheme();
      applyChatTheme();
      if (ui.view === 'profile-menu') render(false);
    }
  });

  function clearCalendarToast(immediate) {
    if (calToastTimer) { clearTimeout(calToastTimer); calToastTimer = null; }
    if (calToastFadeTimer) { clearTimeout(calToastFadeTimer); calToastFadeTimer = null; }
    if (immediate || !ui.calToast) {
      ui.calToast = '';
      ui.calToastClosing = false;
      const host = document.getElementById('chat-cal-toast-host');
      if (host) host.innerHTML = '';
      return;
    }
    ui.calToastClosing = true;
    const toastEl = document.querySelector('#chat-cal-toast-host .line-cal-toast');
    if (toastEl) toastEl.classList.add('is-leaving');
    calToastFadeTimer = setTimeout(function () {
      calToastFadeTimer = null;
      ui.calToast = '';
      ui.calToastClosing = false;
      const host = document.getElementById('chat-cal-toast-host');
      if (host) host.innerHTML = '';
    }, 260);
  }

  function showCalendarToast(text, action) {
    if (!text) return;
    if (calToastTimer) { clearTimeout(calToastTimer); calToastTimer = null; }
    if (calToastFadeTimer) { clearTimeout(calToastFadeTimer); calToastFadeTimer = null; }
    ui.calToast = text;
    ui.calToastAct = action || 'open-calendar';
    ui.calToastClosing = false;
    const host = document.getElementById('chat-cal-toast-host');
    if (host) {
      host.innerHTML = renderRoomCalToastHTML();
      const toastEl = host.querySelector('.line-cal-toast');
      if (toastEl) {
        toastEl.classList.add('is-arriving');
        toastEl.getBoundingClientRect();
        toastEl.classList.remove('is-arriving');
      }
    }
    calToastTimer = setTimeout(function () {
      calToastTimer = null;
      clearCalendarToast(false);
    }, 4500);
  }

  /* 個人檔案、關係與隱私設定（chat/chat-profile.js） */
  let promptsMod = null;
  let viewsRoom = null;
  let viewsSubpages = null;
  let engineMod = null;
  let callMod = null;

  const profileMod = window.MaydayChatProfile.create({
    savePart, chatPaused,
    profileStorageKey: PROFILE_STORAGE_KEY,
    members: MEMBERS,
    memberIds: MEMBER_IDS,
    groupRoomId: GROUP_ROOM_ID,
    initiative: initiative,
    storage: storage,
    getPlayerProfile: function () { return playerProfile; }
  });
  const {
    DEFAULT_RELATION_STATUS,
    RELATION_PRESETS,
    PROFILE_PRIVACY_FIELDS,
    BAND_QUICK_PRESETS,
    isPresetRelation,
    isAboveFriendsRelation,
    defaultMemberRelation,
    normalizePrivacyList,
    normalizeRelVisibility,
    normalizeRelKnownBy,
    getProfilePrivacyList,
    doesOtherMemberKnowRelation,
    formatRelationVisibilityForPrompt,
    defaultPlayerProfile,
    getProactiveConfig,
    getMemberProactivePrefs,
    proactivePrefsSummary,
    getGroupSettings,
    groupDisplayTitle,
    loadPlayerProfile,
    savePlayerProfile
  } = profileMod;
  let playerProfile = loadPlayerProfile();

  /* 長期記憶（個人＋共用）與記憶整理（chat/chat-memory.js） */
  const memoryMod = window.MaydayChatMemory.create({
    savePart, chatPaused,
    memoryStorageKey: MEMORY_STORAGE_KEY,
    maxHistoryMessages: MAX_HISTORY_MESSAGES,
    maxDailyContextMessages: MAX_DAILY_CONTEXT_MESSAGES,
    minTailContextMessages: MIN_TAIL_CONTEXT_MESSAGES,
    contextWindowMs: CONTEXT_WINDOW_MS,
    contextCharBudget: CONTEXT_CHAR_BUDGET,
    contextMinMessages: CONTEXT_MIN_MESSAGES,
    contextMaxMessages: CONTEXT_MAX_MESSAGES,
    dayResetHour: DAY_RESET_HOUR,
    sessionGapMs: SESSION_GAP_MS,
    memoryMaxLogs: MEMORY_MAX_LOGS,
    memoryPromptLogs: MEMORY_PROMPT_LOGS,
    members: MEMBERS,
    memberIds: MEMBER_IDS,
    groupRoomId: GROUP_ROOM_ID,
    apiState: apiState,
    ui: ui,
    groupDisplayTitle: groupDisplayTitle,
    isProfileReady: isProfileReady,
    loadApiSettings: loadApiSettings,
    isRealTs: isRealTs,
    formatTimeOf: formatTimeOf,
    formatFullNow: formatFullNow,
    getChatMemory: function () { return chatMemory; },
    getRooms: function () { return ROOMS; },
    getConnection: function () { return connection; },
    getPlayerProfile: function () { return playerProfile; },
    memberDisplayName: function (id) { return viewsRoom ? viewsRoom.memberDisplayName(id) : (MEMBERS[id]?.name || id); },
    render: function (shouldScroll) { return render(shouldScroll); }
  });
  const {
    ALL_MEM_ROOM_IDS,
    SHARED_MEM_KEYS,
    MEMORY_SECTIONS,
    isSharedMemorySection,
    defaultRoomMemory,
    makeMemoryId,
    normalizeWhoKnows,
    addScopeToWhoKnows,
    removeScopeFromWhoKnows,
    itemVisibleToRoom,
    loadChatMemory,
    getRoomMemory,
    getSharedMemoryList,
    getPendingAboutYouList,
    getPendingAboutYouForFilter,
    acceptPendingAboutYou,
    dismissPendingAboutYou,
    getItemsForRoomSection,
    getMemoryRuntime,
    invalidateMemoryWork,
    saveChatMemory,
    countRoomMemoryItems,
    hasRoomMemoryContent,
    roomShortLabel,
    formatShortDate,
    getChatDayKey,
    getPersonalContextMessages,
    formatMemoryUpdatedAt,
    getUnsummarizedMessages,
    formatMemoryForPrompt,
    formatGroupMemoryForPrompt,
    getMemoryTier,
    getTierReminderInfo,
    buildExemptMemorySlot,
    buildBlindBoxMemorySlot,
    recordSpokenMemoryHits,
    runMemoryTiering,
    draftMemberImpression,
    updateRoomMemory,
    maybeTriggerAutoMemory
  } = memoryMod;
  let chatMemory = loadChatMemory();

  // 壁紙單獨存原圖，不塞進聊天紀錄或主線備份。
  function wallpaperStore(action, file) {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open('mayday_sim_chat_wallpaper', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('images');
      request.onerror = () => reject(request.error);
      request.onsuccess = function () {
        const db = request.result;
        try {
          const tx = db.transaction('images', action === 'load' ? 'readonly' : 'readwrite');
          const store = tx.objectStore('images');
          const item = action === 'load' ? store.get('wallpaper') :
            action === 'reset' ? store.delete('wallpaper') : store.put(file, 'wallpaper');
          tx.oncomplete = () => resolve(item.result);
          tx.onabort = () => reject(tx.error);
        } catch (error) {
          reject(error);
        } finally {
          db.close();
        }
      };
    });
  }

  const glassKey = 'mayday_sim_chat_glass_v1';
  const glassDefaults = { white: 20, blur: 10 };
  function applyChatGlass(values) {
    const white = values?.white;
    const blur = values?.blur;
    ui.glass = {
      white: Number.isInteger(white) && white >= 0 && white <= 80 ? white : glassDefaults.white,
      blur: Number.isInteger(blur) && blur >= 0 && blur <= 30 ? blur : glassDefaults.blur
    };
    ui.glassChanged = ui.glass.white !== glassDefaults.white || ui.glass.blur !== glassDefaults.blur;
    chatHost?.style.setProperty('--chat-glass-white', ui.glass.white + '%');
    chatHost?.style.setProperty('--chat-glass-blur', ui.glass.blur + 'px');
    chatHost?.style.setProperty('--chat-blur-progress', (ui.glass.blur / 30 * 100) + '%');
  }

  function saveChatGlass() {
    try {
      if (ui.glassChanged) localStorage.setItem(glassKey, JSON.stringify(ui.glass));
      else localStorage.removeItem(glassKey);
    } catch (error) {
      ui.wallpaperNote = '未能儲存滑桿設定，請檢查瀏覽器空間。';
      const note = chatHost.querySelector('.line-wallpaper-row [role="status"]');
      if (note) note.textContent = ui.wallpaperNote;
    }
  }

  try { applyChatGlass(JSON.parse(localStorage.getItem(glassKey))); }
  catch (error) { applyChatGlass(glassDefaults); }

  let wallpaperUrl = '';
  async function updateWallpaper(action, file) {
    if (ui.wallpaperBusy) return;
    ui.wallpaperBusy = true;
    ui.wallpaperNote = action === 'load' ? '讀取中…' : '套用中…';
    const refreshMenu = () => {
      if (chatVisible && ui.view === 'profile-menu') render(false);
    };
    refreshMenu();
    let nextUrl = '';
    try {
      if (action === 'load') file = await wallpaperStore('load');
      if (file) {
        nextUrl = URL.createObjectURL(file);
        const image = new Image();
        image.src = nextUrl;
        await image.decode();
      }
      if (action !== 'load') await wallpaperStore(action, file);
      if (nextUrl) chatHost.style.setProperty('--chat-wallpaper', 'url("' + nextUrl + '") center');
      else chatHost.style.removeProperty('--chat-wallpaper');
      if (wallpaperUrl) URL.revokeObjectURL(wallpaperUrl);
      wallpaperUrl = nextUrl;
      ui.customWallpaper = Boolean(nextUrl);
      ui.wallpaperNote = '';
      if (action === 'reset') {
        applyChatGlass(glassDefaults);
        saveChatGlass();
      }
    } catch (error) {
      if (nextUrl) URL.revokeObjectURL(nextUrl);
      ui.wallpaperNote = error.name === 'EncodingError' ? '無法讀取圖片，請換一張。' :
        action === 'load' ? '無法讀取壁紙，暫用預設。' : '未能儲存，請檢查瀏覽器空間。';
    } finally {
      ui.wallpaperBusy = false;
      refreshMenu();
    }
  }

  function resizeImageFile(file, maxSize, callback) {
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        try {
          callback(canvas.toDataURL('image/jpeg', 0.82));
        } catch (e) { /* ignore */ }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }



  const connection = window.MaydayFeatures.connection({
    activeProfile: function () { return apiState.active; },
    saveSoon: function () { /* 獨立聊天不寫回主線設定 */ },
    showToast: function (msg) {
      if (msg) {
        ui.errorText = String(msg);
        updateRoomSurface(false);
      }
    }
  });

  function cloneData(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function stampStarterDate(room, def, anchorDayStart) {
    if (!room || isRealTs(room.starterDateTs)) return false;
    const offsetDays = ((def && def.time) || room.time) === '前天' ? 2 : 1;
    room.starterDateTs = anchorDayStart - offsetDays * 86400000;
    return true;
  }

  function findEarliestRealMessageTs(rooms) {
    let earliest = 0;
    (rooms || []).forEach(function (r) {
      ((r && r.messages) || []).forEach(function (m) {
        if (m && isRealTs(m.ts) && (!earliest || m.ts < earliest)) {
          earliest = m.ts;
        }
      });
    });
    return earliest;
  }

  function loadRooms() {
    const base = cloneData(DEFAULT_ROOMS);
    let result = base;
    let hadSaved = false;
    try {
      if (window.localStorage) {
        const raw = localStorage.getItem(CHAT_STORAGE_KEY);
        storedRoomsText = raw;
        if (raw) {
          const saved = JSON.parse(raw);
          if (Array.isArray(saved)) {
            hadSaved = true;
            const byId = {};
            saved.forEach(function (r) {
              if (r && r.id && Array.isArray(r.messages)) byId[r.id] = r;
            });
            result = base.map(function (def) {
              const match = byId[def.id];
              if (!match) return def;
              const merged = Object.assign({}, def, {
                receivedIds: Array.isArray(match.receivedIds) ? match.receivedIds.slice(-80) : [],
                newYear2027: match.newYear2027,
                time: typeof match.time === 'string' ? match.time : def.time,
                lastActivityAt: typeof match.lastActivityAt === 'number' ? match.lastActivityAt : def.lastActivityAt,
                unread: typeof match.unread === 'number' ? match.unread : def.unread,
                preview: typeof match.preview === 'string' ? match.preview : def.preview,
                messages: match.messages.length ? match.messages : def.messages
              });
              if (isRealTs(match.starterDateTs)) merged.starterDateTs = match.starterDateTs;
              if (match.aiNote && typeof match.aiNote === 'object' && String(match.aiNote.text || '').trim()) {
                merged.aiNote = {
                  text: String(match.aiNote.text).trim(),
                  scope: match.aiNote.scope === 'persist' ? 'persist' : 'next'
                };
              }
              return merged;
            });
          }
        }
      }
    } catch (e) {
      result = base;
    }

    const earliestRealTs = findEarliestRealMessageTs(result);
    const anchorDayStart = startOfLocalDay(earliestRealTs || Date.now());
    let stampedAny = false;
    result.forEach(function (r, idx) {
      if (stampStarterDate(r, DEFAULT_ROOMS[idx], anchorDayStart)) stampedAny = true;
    });
    needsStarterSave = stampedAny || !hadSaved;
    return result;
  }

  function chatPaused() {
    return checking || !!readIssue || changingLine || isPurgingChat || chatSaveFailed || chatOutdated || recoveringChat;
  }

  function updateChatControls() {
    const host = chatHost || document.getElementById('app');
    const main = host?.querySelector('.chat-page');
    if (!main) return;
    const input = main.querySelector('#chat-input');
    const send = main.querySelector('#chat-send-btn');
    const editing = !!flows[ui.activeRoomId]?.reroll?.edit;
    if (input) input.readOnly = editing;
    if (send) send.disabled = editing || chatPaused() || !input?.value.trim();
    const notice = main.querySelector('#chat-save-alert');
    if (checking || changingLine || !chatPaused()) {
      notice?.remove();
      return;
    }
    const box = notice || document.createElement('div');
    box.id = 'chat-save-alert';
    box.className = 'line-room-notice line-save-alert';
    box.setAttribute('role', 'alert');
    const title = chatSaveFailed ? '聊天紀錄尚未儲存' : '另一頁已更新聊天紀錄';
    const hint = chatSaveFailed
      ? (chatOutdated ? '另一頁也有更新。請先備份，載入後會換成另一頁的紀錄。' : '儲存空間可能不足。請先備份，離開或重新整理可能遺失新訊息。')
      : '已暫停傳送和修改。載入最新對話後，輸入框的文字會保留。';
    box.innerHTML = '<strong>' + title + '</strong><span>' + hint + '</span><div>' +
      (chatSaveFailed ? '<button class="line-api-refresh" type="button" data-act="emergency-chat-backup">立即備份</button>' : '') +
      '<button class="line-api-refresh" type="button" data-act="recover-chat"' + (recoveringChat ? ' disabled' : '') + '>' +
        (recoveringChat ? '處理中…' : chatOutdated && chatSaveFailed ? '放棄未儲存紀錄並載入' :
          chatOutdated ? '載入最新對話' : '重新嘗試儲存') + '</button></div>';
    if (readIssue) box.innerHTML = '<strong>聊天紀錄暫時無法讀取</strong><span>' + readIssue + '</span><div>' +
      '<button class="line-api-refresh" type="button" data-act="reload-chat-storage">重新讀取</button>' +
      '<button class="line-api-refresh" type="button" data-act="chat-backups">查看本機備份</button></div>';
    if (!notice) {
      const header = main.querySelector('header');
      if (header) header.after(box);
      else main.prepend(box);
    }
  }

  function pauseChat(outdated) {
    window.MaydayRecording.stop();
    if (outdated) chatOutdated = true;
    else chatSaveFailed = true;
    clearTimeout(chatSaveSyncTimer);
    invalidateMemoryWork();
    setRoomsChangedElsewhere(true);
    updateChatControls();
    // 等這一則訊息的畫面處理完再停掉計時器，避免清掉尚未顯示的內容。
    queueMicrotask(function () {
      if (!chatPaused()) return;
      stopAllActiveFlowsForSwitch();
      if (chatSaveFailed && !cloudPausedForStorage && bgPush?.getState().enabled) {
        cloudPausedForStorage = true;
        bgPush.disable(true, true);
      }
      if (ui.view === 'room' && chatVisible) updateRoomSurface(false);
      updateChatControls();
    });
  }

  function changedInOtherPage() {
    return localStorage.getItem(CHAT_STORAGE_KEY) !== storedRoomsText || !!chatSaves?.activeChanged() ||
      parts.some(key => localStorage.getItem(key) !== seen.get(key));
  }

  // 儲存事件可能還沒送到，動手前與實際寫入前都再比對一次。
  function canWriteChat() {
    if (chatPaused()) return false;
    try {
      if (!changedInOtherPage()) return true;
      pauseChat(true);
    } catch (err) { pauseChat(false); }
    return false;
  }

  function checkOtherChatPage() {
    if (checking || changingLine || readIssue || isPurgingChat) return;
    try {
      if (!changedInOtherPage()) return;
      const busy = Object.values(flows).some(f => f.debouncing || f.abortController || f.playingBubbles ||
        f.reroll || f.groupTest || f.readTimer || f.bgReplyId);
      if (chatPaused() || busy || ui.savesBusy || ui.editMsg || ui.confirmAction || ui.selectedMsg ||
          ui.msgEditor || ui.voiceInspect || ui.directorModal || ui.mediaCompose || ui.replyTo || ui.quickMem ||
          ui.menuOpen || chatSaves?.activeChanged() || !['list', 'room'].includes(ui.view)) {
        pauseChat(true);
        return;
      }
      loadLatestRooms(false);
    } catch (err) { pauseChat(true); }
  }

  function loadLatestRooms(manual) {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw || !checkLocal()) throw new Error('無法讀取最新對話');
    clearTimeout(chatSaveSyncTimer);
    stopAllActiveFlowsForSwitch();
    invalidateMemoryWork();
    rememberParts();
    unsaved.clear();
    const latest = loadRooms();
    ROOMS.splice(0, ROOMS.length, ...latest);
    playerProfile = loadPlayerProfile();
    chatMemory = loadChatMemory();
    calendarEvents = loadCalendarEvents();
    reloadMemberStatusStore();
    ui.confirmAction = ui.selectedMsg = ui.msgEditor = ui.voiceInspect = ui.quickMem = ui.replyTo = ui.editMsg = null;
    window.MaydayRecording.cancel(ui.mediaCompose);
    ui.directorModal = ui.mediaCompose = ui.reactDetail = null;
    ui.openMediaCards = {};
    ui.errorText = '';
    if (manual) {
      ui.menuOpen = false;
      if (ui.view !== 'room') { ui.view = 'list'; ui.activeRoomId = ''; }
    }
    chatOutdated = chatSaveFailed = false;
    setRoomsChangedElsewhere(false);
    if (!manual && ui.view === 'room' && chatVisible) updateRoomSurface(false);
    else render(false);
  }

  function storeRoomMessages() {
    const text = JSON.stringify(ROOMS);
    localStorage.setItem(CHAT_STORAGE_KEY, text);
    storedRoomsText = text;
  }

  function syncAppBadge() {
    if (typeof navigator === 'undefined') return;
    const total = Array.isArray(ROOMS)
      ? ROOMS.reduce(function (sum, r) {
          return sum + (r && !r.isTest ? (Number(r.unread) || 0) : 0);
        }, 0)
      : 0;
    try {
      if (total > 0) {
        if (typeof navigator.setAppBadge === 'function') navigator.setAppBadge(total).catch(function () {});
      } else if (typeof navigator.clearAppBadge === 'function') {
        navigator.clearAppBadge().catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }

  function saveRooms() {
    if (!canWriteChat()) return false;
    try { storeRoomMessages(); }
    catch (err) { pauseChat(false); return false; }
    syncAppBadge();
    if (bgPush) bgPush.scheduleSync();
    scheduleChatSaveSync();
    return true;
  }

  async function recoverChat() {
    if (recoveringChat) return;
    recoveringChat = true;
    updateChatControls();
    try {
      if (chatOutdated) {
        if (chatSaves) await chatSaves.reloadActive();
        loadLatestRooms(true);
      } else {
        if (changedInOtherPage()) { pauseChat(true); return; }
        for (const [key, data] of unsaved) {
          const text = JSON.stringify(data);
          localStorage.setItem(key, text);
          if (parts.includes(key)) seen.set(key, text);
        }
        unsaved.clear();
        storeRoomMessages();
        if (chatSaves) await chatSaves.syncActive(() => captureCurrentSaveData(true));
        if (changedInOtherPage()) { pauseChat(true); return; }
        chatSaveFailed = false;
        setRoomsChangedElsewhere(false);
      }
    } catch (err) {
      pauseChat(chatOutdated);
    } finally {
      recoveringChat = false;
      updateChatControls();
      if (!chatPaused() && cloudPausedForStorage && bgPush) {
        cloudPausedForStorage = false;
        bgPush.syncAfterSaveSwitch();
      }
    }
  }

  function downloadEmergencyChat() {
    // 直接讀畫面中尚未存下的對話，不經過可能已滿的儲存空間。
    const now = Date.now();
    const name = chatSaves?.getCachedState().activeName || '聊天室';
    const payload = {
      format: 'mayday_sim_chat_save_v1', exportedAt: now, createdAt: now, updatedAt: now,
      name: name + '（緊急備份）', data: captureCurrentSaveData(true)
    };
    const test = ROOMS.find(room => room.isTest);
    if (test) payload.testRoom = test;
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '五月天聊天緊急備份_' + now + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }


  function isProfileReady(p) {
    return !!(p && String(p.baseUrl || '').trim() && String(p.apiKey || '').trim() && String(p.model || '').trim());
  }

  function pickActiveProfile(profiles, activeId) {
    const list = Array.isArray(profiles) ? profiles.filter(Boolean) : [];
    const byId = list.find(function (p) { return p.id === activeId; });
    if (isProfileReady(byId)) return byId;
    const firstReady = list.find(isProfileReady);
    if (firstReady) return firstReady;
    return byId || list[0] || null;
  }

  function apiSignature() {
    const p = apiState.active;
    return [
      apiState.loaded ? '1' : '0',
      isProfileReady(p) ? '1' : '0',
      p ? (p.id || '') + '|' + (p.name || '') + '|' + (p.model || '') + '|' + (p.baseUrl || '') : ''
    ].join('::');
  }

  const CHAT_API_OVERRIDE_KEY = 'mayday_sim_chat_api_id_v1';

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

  async function loadApiSettings(forceRender) {
    const before = apiSignature();
    try {
      const res = await storage.readMainApiSettings();
      apiState.profiles = res.apiProfiles || [];
      apiState.activeId = res.activeApiId || '';
      const overrideId = readChatApiOverrideId();
      const overrideProf = overrideId ? apiState.profiles.find(function (p) { return p && p.id === overrideId && isProfileReady(p); }) : null;
      apiState.chatOverrideId = overrideProf ? overrideProf.id : '';
      apiState.active = overrideProf || pickActiveProfile(apiState.profiles, apiState.activeId);
    } catch (e) {
      apiState.profiles = [];
      apiState.activeId = '';
      apiState.chatOverrideId = '';
      apiState.active = null;
    }
    apiState.loaded = true;
    if (forceRender || apiSignature() !== before) {
      if (ui.view === 'room') updateRoomSurface(false);
      else if (ui.view === 'list' || ui.view === 'profile-menu') render(false);
    }
  }

  async function loadChatProfiles() {
    const saved = await storage.readMemberCards();
    for (const id of Object.keys(MEMBERS)) {
      const defaults = window.MAYDAY_CHAR_INFO[id.slice(5)].card.profile;
      const savedCard = saved.find(function (c) { return c && c.id === id; });
      MEMBERS[id].profile = cards.select(defaults, defaults, cards.chat);
      MEMBERS[id].customPreset = String((savedCard && savedCard.customPreset) || '').trim();
    }

    // 同步主線的預設主角卡（char_player）：以最後編輯時間較新的一邊為準
    if (chatPaused()) return;
    const mainPlayer = saved.find(function (c) { return c && c.id === 'char_player'; });
    const localTs = Number(playerProfile._updatedAt) || 0;
    const localHasData = !!(
      playerProfile.name.trim() ||
      playerProfile.age.trim() ||
      playerProfile.job.trim() ||
      playerProfile.bio.trim() ||
      playerProfile.avatar.trim()
    );
    if (mainPlayer) {
      const mainTs = Number(mainPlayer._updatedAt) || 0;
      const mainName = mainPlayer.name === '你' ? '' : String(mainPlayer.name || '');
      const mainRole = mainPlayer.role === '玩家本人' ? '' : String(mainPlayer.role || '');
      const mainAge = String(mainPlayer.age || '');
      const mainBio = String((mainPlayer.profile && mainPlayer.profile.background) || '');
      const mainAvatar = String(mainPlayer.avatar || mainPlayer.avatarMain || '');
      const mainHasData = !!(mainName.trim() || mainAge.trim() || mainRole.trim() || mainBio.trim() || mainAvatar.trim());

      if ((mainTs > localTs) || (localTs === 0 && !localHasData && mainHasData)) {
        const changed = playerProfile.name !== mainName ||
          playerProfile.age !== mainAge ||
          playerProfile.job !== mainRole ||
          playerProfile.bio !== mainBio ||
          playerProfile.avatar !== mainAvatar;
        playerProfile.name = mainName;
        playerProfile.age = mainAge;
        playerProfile.job = mainRole;
        playerProfile.bio = mainBio;
        playerProfile.avatar = mainAvatar;
        playerProfile._updatedAt = mainTs || Date.now();
        savePlayerProfile(false);
        if (changed && (ui.view === 'profile-menu' || ui.view === 'profile-detail')) {
          render(false);
        }
      } else if ((localTs > mainTs || (localHasData && !mainHasData)) && typeof storage.writeDefaultPlayerCard === 'function') {
        storage.writeDefaultPlayerCard({
          name: playerProfile.name,
          age: playerProfile.age,
          role: playerProfile.job,
          bio: playerProfile.bio,
          avatar: playerProfile.avatar,
          _updatedAt: localTs || Date.now()
        });
      }
    } else if (localHasData && typeof storage.writeDefaultPlayerCard === 'function') {
      storage.writeDefaultPlayerCard({
        name: playerProfile.name,
        age: playerProfile.age,
        role: playerProfile.job,
        bio: playerProfile.bio,
        avatar: playerProfile.avatar,
        _updatedAt: localTs || Date.now()
      });
    }
  }

  /* 時間計算、24 小時作息、團日班表與五人即時近況已拆至 chat/chat-status-engine.js */

  /* 取得指定聊天室「今天（清晨 5 點起算＋跨夜連聊）」的真實訊息，供跨房間即時同步 */
  function getTodayRealMessages(room, nowMs, maxCount) {
    const all = (room && Array.isArray(room.messages)) ? room.messages : [];
    if (!all.length) return [];
    const todayKey = getChatDayKey(nowMs);
    const out = [];
    for (let i = all.length - 1; i >= 0; i--) {
      const msg = all[i];
      if (!msg || !isRealTs(msg.ts)) break;
      const msgKey = getChatDayKey(msg.ts);
      if (msgKey === todayKey) {
        out.unshift(msg);
      } else {
        const nextMsg = out.length ? out[0] : null;
        if (nextMsg && isRealTs(nextMsg.ts) && (nextMsg.ts - msg.ts) < SESSION_GAP_MS) {
          out.unshift(msg);
        } else {
          break;
        }
      }
      if (out.length >= maxCount) break;
    }
    return out;
  }

  function formatCrossRoomStamp(msgTs, nowMs) {
    const tpMsg = getTaipeiParts(msgTs);
    const tpNow = getTaipeiParts(nowMs);
    const hm = String(tpMsg.hours).padStart(2, '0') + ':' + String(tpMsg.minutes).padStart(2, '0');
    const md = tpMsg.month + '/' + tpMsg.day;
    let dayLabel = '';
    if (tpMsg.iso === tpNow.iso) {
      dayLabel = '今天 ';
    } else {
      const tpYest = getTaipeiParts(nowMs - 86400000);
      if (tpMsg.iso === tpYest.iso) dayLabel = '昨天 ';
    }
    return dayLabel + md + ' ' + hm;
  }

  function formatTodayGroupContextForDM(nowMs) {
    const groupRoom = ROOMS.find(function (r) { return r && r.id === GROUP_ROOM_ID; });
    if (!groupRoom) return '';
    const msgs = getTodayRealMessages(groupRoom, nowMs, MAX_DAILY_CONTEXT_MESSAGES);
    if (!msgs.length) return '';
    const lines = msgs.map(function (msg) {
      const text = String(msg.text || '').trim();
      if (!text) return '';
      const stamp = formatCrossRoomStamp(msg.ts, nowMs);
      const who = msg.from === 'me'
        ? '你（玩家）'
        : ((MEMBERS[msg.senderId] && MEMBERS[msg.senderId].name) || '團員');
      return '[' + stamp + '] ' + who + '：' + text;
    }).filter(Boolean);
    if (!lines.length) return '';
    return '【今天群組裡聊過的內容（背景參考；玩家本身也在群組裡都看得到，只在話題真的連到時順口接上，不必重述前情或特地講「剛才在群組」）】\n' + lines.join('\n');
  }

  function formatTodayDMsContextForGroup(memberIds, nowMs) {
    const blocks = [];
    (memberIds || []).forEach(function (id) {
      const m = MEMBERS[id];
      if (!m) return;
      const dmRoom = ROOMS.find(function (r) { return r && !r.isGroup && r.id === id; });
      if (!dmRoom) return;
      const msgs = getTodayRealMessages(dmRoom, nowMs, MAX_CROSS_DM_MESSAGES);
      if (!msgs.length) return;
      const lines = msgs.map(function (msg) {
        const text = String(msg.text || '').trim();
        if (!text) return '';
        const stamp = formatCrossRoomStamp(msg.ts, nowMs);
        const who = msg.from === 'me' ? '玩家' : m.name;
        return '  [' + stamp + '] ' + who + '：' + text;
      }).filter(Boolean);
      if (!lines.length) return;
      blocks.push('▸ 僅' + m.name + '知道（今天你們的私訊）：\n' + lines.join('\n'));
    });
    if (!blocks.length) return '';
    return '【各成員今天私訊裡剛聊過的事（僅限標註的當事人心裡知道；其他四位團員完全沒看過這些對話，群組裡沒被說出口的私訊細節、比喻或前後句，其他團員一律無從得知，只能接玩家或當事人在群組裡親口說出來的話）】\n' + blocks.join('\n');
  }

  function randomBetween(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }


  /* 共用行事曆（日期、生日、存檔讀寫與 AI 近期行程由 chat/chat-calendar.js 提供） */
  const calendar = window.MaydayChatCalendar.create({
    savePart, chatPaused,
    storageKey: CALENDAR_STORAGE_KEY,
    memberIds: MEMBER_IDS,
    members: MEMBERS,
    shortWeekdays: SHORT_WEEKDAYS,
    resolveMemberId: function (raw) { return promptsMod ? promptsMod.resolveMemberId(raw) : raw; },
    memberDisplayName: function (id) { return viewsRoom ? viewsRoom.memberDisplayName(id) : (MEMBERS[id]?.name || id); },
    makeMemoryId: makeMemoryId,
    normalizeWhoKnows: normalizeWhoKnows,
    addScopeToWhoKnows: addScopeToWhoKnows,
    getPlayerProfile: function () { return playerProfile; },
    startOfLocalDay: startOfLocalDay,
    getEvents: function () { return calendarEvents; }
  });
  const {
    normalizeCalendarOwners,
    calendarOwnerPromptPrefix,
    getEventDateRange,
    formatEventDateSpan,
    loadCalendarEvents,
    saveCalendarEvents,
    isCalendarEventVisibleTo,
    normalizeCalendarDateStr,
    normalizeCalendarTimeStr,
    applyCalendarAddFromChat,
    parseBirthdayMD,
    formatBirthdayInputHint,
    getBirthdaysForDate,
    buildChatCalendarSlot
  } = calendar;
  let calendarEvents = loadCalendarEvents();

  /* AI 提示詞、世界書觸發與回覆解析（chat/chat-prompts.js） */
  promptsMod = window.MaydayChatPrompts.create({
    maxDailyContextMessages: MAX_DAILY_CONTEXT_MESSAGES,
    minTailContextMessages: MIN_TAIL_CONTEXT_MESSAGES,
    maxReplyBubbles: MAX_REPLY_BUBBLES,
    maxGroupReplyBubbles: MAX_GROUP_REPLY_BUBBLES,
    maxGroupStartBubbles: MAX_GROUP_START_BUBBLES,
    members: MEMBERS,
    memberIds: MEMBER_IDS,
    shortWeekdays: SHORT_WEEKDAYS,
    storage: storage,
    cards: cards,
    defaultRelationStatus: DEFAULT_RELATION_STATUS,
    isAboveFriendsRelation: isAboveFriendsRelation,
    defaultMemberRelation: defaultMemberRelation,
    doesOtherMemberKnowRelation: doesOtherMemberKnowRelation,
    formatRelationVisibilityForPrompt: formatRelationVisibilityForPrompt,
    getGroupSettings: getGroupSettings,
    groupDisplayTitle: groupDisplayTitle,
    getPersonalContextMessages: getPersonalContextMessages,
    formatMemoryForPrompt: formatMemoryForPrompt,
    formatGroupMemoryForPrompt: formatGroupMemoryForPrompt,
    buildExemptMemorySlot: buildExemptMemorySlot,
    buildBlindBoxMemorySlot: buildBlindBoxMemorySlot,
    getTextingProfile: function (id) { return engineMod.getTextingProfile(id); },
    formatTodayGroupContextForDM: formatTodayGroupContextForDM,
    formatTodayDMsContextForGroup: formatTodayDMsContextForGroup,
    isRealTs: isRealTs,
    getTaipeiParts: getTaipeiParts,
    formatFullNow: formatFullNow,
    formatMsgPromptStamp: formatMsgPromptStamp,
    formatElapsedGap: formatElapsedGap,
    formatRoomLastTurnGap: formatRoomLastTurnGap,
    getSeamlessResumeHint: function (roomId) { return consumeSeamlessResumeHint(roomId); },
    getCurrentBandActivity: getCurrentBandActivity,
    getMemberLiveStatus: getMemberLiveStatus,
    getPlayerProfile: function () { return playerProfile; },
    buildChatCalendarSlot: buildChatCalendarSlot,
    parseBirthdayMD: parseBirthdayMD,
    trimQuoteSnippet: function (text, maxLen) { return viewsRoom ? viewsRoom.trimQuoteSnippet(text, maxLen) : String(text || ''); }
  });
  const {
    isMemberRomanceActive,
    loadSharedWorldbooks,
    resolveMemberId,
    buildChatMessages,
    buildTestVoiceMessages,
    buildVoiceEditMessages,
    buildVoiceCallMessages,
    parseChatResponse,
    buildGroupMessages,
    parseGroupChatResponse
  } = promptsMod;

  /* 聊天列表與對話室畫面（chat/chat-views-room.js） */
  viewsRoom = window.MaydayChatViewsRoom.create({
    initiative: initiative,
    members: MEMBERS,
    defaultRooms: DEFAULT_ROOMS,
    memberIds: MEMBER_IDS,
    apiState: apiState,
    ui: ui,
    nextProactiveTime: function () { return engineMod.nextProactiveTime(); },
    getProactiveDmMode: function () { return engineMod ? engineMod.getProactiveDmMode() : 'off'; },
    getProactiveGroupMode: function () { return engineMod ? engineMod.getProactiveGroupMode() : 'off'; },
    renderIncomingCallSettingsHTML: function (chevronSvg) {
      return callMod && typeof callMod.renderIncomingSettingsHTML === 'function'
        ? callMod.renderIncomingSettingsHTML(ui.incomingCallSettingsOpen, chevronSvg)
        : '';
    },
    defaultRelationStatus: DEFAULT_RELATION_STATUS,
    relationPresets: RELATION_PRESETS,
    isPresetRelation: isPresetRelation,
    isAboveFriendsRelation: isAboveFriendsRelation,
    bandQuickPresets: BAND_QUICK_PRESETS,
    defaultMemberRelation: defaultMemberRelation,
    normalizeRelVisibility: normalizeRelVisibility,
    normalizeRelKnownBy: normalizeRelKnownBy,
    getMemberProactivePrefs: getMemberProactivePrefs,
    proactivePrefsSummary: proactivePrefsSummary,
    getGroupSettings: getGroupSettings,
    groupDisplayTitle: groupDisplayTitle,
    memorySections: MEMORY_SECTIONS,
    isSharedMemorySection: isSharedMemorySection,
    getRoomMemory: getRoomMemory,
    getMemoryRuntime: getMemoryRuntime,
    countRoomMemoryItems: countRoomMemoryItems,
    hasRoomMemoryContent: hasRoomMemoryContent,
    formatShortDate: formatShortDate,
    getUnsummarizedMessages: getUnsummarizedMessages,
    getFlow: function (id) { return engineMod.getFlow(id); },
    updateChatControls,
    isProfileReady: isProfileReady,
    isMemberRomanceActive: isMemberRomanceActive,
    resolveMemberId: resolveMemberId,
    isRealTs: isRealTs,
    formatDateDivider: formatDateDivider,
    formatListTime: formatListTime,
    formatHourHM: formatHourHM,
    shortWeekdays: SHORT_WEEKDAYS,
    getMemberLiveStatus: getMemberLiveStatus,
    getPlayerProfile: function () { return playerProfile; },
    getRooms: function () { return ROOMS; },
    getProactiveRequest: function () { return engineMod ? engineMod.getProactiveRequest() : null; },
    getTestBurstState: function () { return bgPush ? bgPush.getTestBurstState() : { supported: false, active: false, busy: false, status: '' }; },
    restoreVoiceStatus,
    whoTagClass: function (id) { return viewsSubpages.whoTagClass(id); },
    renderWhoKnowsPickerHTML: function (whoKnows) { return viewsSubpages.renderWhoKnowsPickerHTML(whoKnows); },
    render: function (shouldScroll) { return render(shouldScroll); }
  });
  const {
    stickers,
    scrollRoomToBottom,
    esc,
    memberDisplayName,
    avatarHTML,
    renderMemberStatusStrip,
    renderRoomStatusHTML,
    trimQuoteSnippet,
    getRoomSearchMatches,
    getMessageSenderLabel,
    scrollToMessageIndex,
    renderListResultsHTML,
    renderList,
    renderStatusSandbox,
    buildRelationSuggestion,
    showRelationSuggestion,
    renderRoomCalToastHTML,
    renderVoiceStatusHTML,
    updateRoomOverlays: rawUpdateRoomOverlays,
    updateRoomSearchView,
    renderRoom,
    renderRelationEditorFieldsHTML,
    renderMemberProactivePrefsHTML,
    updateRoomSurface
  } = viewsRoom;
  function updateRoomOverlays() {
    rawUpdateRoomOverlays();
    syncChatBackGuard();
  }

  /* 記憶頁、個人檔案頁、主動私訊頁與行事曆頁（chat/chat-views-subpages.js） */
  viewsSubpages = window.MaydayChatViewsSubpages.create({
    initiative: initiative,
    maxDailyContextMessages: MAX_DAILY_CONTEXT_MESSAGES,
    members: MEMBERS,
    groupRoomId: GROUP_ROOM_ID,
    memberIds: MEMBER_IDS,
    shortWeekdays: SHORT_WEEKDAYS,
    ui: ui,
    nextProactiveTime: function () { return engineMod.nextProactiveTime(); },
    getProactiveDmMode: function () { return engineMod ? engineMod.getProactiveDmMode() : 'off'; },
    getProactiveGroupMode: function () { return engineMod ? engineMod.getProactiveGroupMode() : 'off'; },
    renderIncomingCallSettingsHTML: function (chevronSvg) {
      return callMod && typeof callMod.renderIncomingSettingsHTML === 'function'
        ? callMod.renderIncomingSettingsHTML(ui.incomingCallSettingsOpen, chevronSvg)
        : '';
    },
    getTodayProactiveAttempts: function (now) { return engineMod.getTodayProactiveAttempts(now); },
    defaultRelationStatus: DEFAULT_RELATION_STATUS,
    defaultMemberRelation: defaultMemberRelation,
    getProactiveConfig: getProactiveConfig,
    getMemberProactivePrefs: getMemberProactivePrefs,
    groupDisplayTitle: groupDisplayTitle,
    allMemRoomIds: ALL_MEM_ROOM_IDS,
    memorySections: MEMORY_SECTIONS,
    normalizeWhoKnows: normalizeWhoKnows,
    itemVisibleToRoom: itemVisibleToRoom,
    getRoomMemory: getRoomMemory,
    getSharedMemoryList: getSharedMemoryList,
    getItemsForRoomSection: getItemsForRoomSection,
    getMemoryRuntime: getMemoryRuntime,
    getPendingAboutYouForFilter: getPendingAboutYouForFilter,
    getMemoryTier: getMemoryTier,
    getTierReminderInfo: getTierReminderInfo,
    roomShortLabel: roomShortLabel,
    formatMemoryUpdatedAt: formatMemoryUpdatedAt,
    getUnsummarizedMessages: getUnsummarizedMessages,
    esc: esc,
    memberDisplayName: memberDisplayName,
    renderList: renderList,
    renderRelationEditorFieldsHTML: renderRelationEditorFieldsHTML,
    renderMemberProactivePrefsHTML: renderMemberProactivePrefsHTML,
    groupUsage: function (cfg) { return engineMod.groupUsage(cfg); },
    groupConfig: function (now) { return engineMod.groupConfig(now); },
    getTaipeiParts: getTaipeiParts,
    startOfLocalDay: startOfLocalDay,
    formatHourHM: formatHourHM,
    getBandActivityForDate: getBandActivityForDate,
    normalizeCalendarOwners: normalizeCalendarOwners,
    getEventDateRange: getEventDateRange,
    formatEventDateSpan: formatEventDateSpan,
    formatBirthdayInputHint: formatBirthdayInputHint,
    getBirthdaysForDate: getBirthdaysForDate,
    formatISODate: formatISODate,
    parseISODate: parseISODate,
    getPlayerProfile: function () { return playerProfile; },
    getChatMemory: function () { return chatMemory; },
    getCalendarEvents: function () { return calendarEvents; },
    getRooms: function () { return ROOMS; },
    getProactiveRequest: function () { return engineMod ? engineMod.getProactiveRequest() : null; },
    getProactiveError: function () { return engineMod ? engineMod.getProactiveError() : ""; },
    getRoomsChangedElsewhere: function () { return chatOutdated; },
    getGroupError: function () { return engineMod ? engineMod.getGroupError() : ""; },
    getBgPushState: function () { return bgPush ? bgPush.getState() : { supported: false, enabled: false, hidePreview: false, groupDigest: true, lastSyncedAt: 0, busy: false, status: '' }; },
    getApiState: function () { return apiState; },
    getChatSavesState: function () { return chatSaves ? chatSaves.getCachedState() : { ready: false, activeId: '', activeName: '主世界線', count: 1, saves: [] }; },
    formatSaveTimestamp: function (ts) { return chatSaves ? chatSaves.formatTimestamp(ts) : ''; },
    chatThemes: CHAT_THEMES
  });
  const {
    whoTagClass,
    renderWhoKnowsPickerHTML,
    renderRoomMemoryPage,
    renderAllMemoryPage,
    renderProfileMenuPage,
    renderProactiveDmPage,
    renderProfileDetailPage,
    renderVoiceSettingsPage,
    renderCalendarPage,
    renderChatSavesPage,
    renderChatSaveCarryPage
  } = viewsSubpages;

  let lastRenderedViewKey = '';
  let voiceSettings = null;

  function closeVoiceSettings() {
    voiceSettings?.stopPreview();
    voiceSettings = null;
  }
  let lastRenderedPageKey = '';
  let lastRenderedDrawerOpen = false;
  let lastRenderedDrawerPage = '';
  let lastRenderedModalKey = '';
  let lastRenderedSearchOpen = false;
  let lastRenderedReplyActive = false;
  let lastRenderedInlineOpen = {};
  let drawerCloseTimer = null;
  const lastRoomMsgMaxIdx = {};

  function render(shouldScroll) {
    if (ui.mediaCompose && (ui.view !== 'room' || ui.mediaCompose.roomId !== ui.activeRoomId)) {
      window.MaydayRecording.cancel(ui.mediaCompose);
      ui.mediaCompose = null;
    }
    if (isEmbedded && !chatVisible) return;
    const playing = ui.playingVoice;
    if (playing && (ui.view !== 'room' || playing.roomId !== ui.activeRoomId ||
        playing.room.messages[playing.index] !== playing.message || playing.message.recalled ||
        playing.message.text !== playing.text)) stopVoicePlayback();
    if (typeof resumePausedDebounces === 'function') {
      resumePausedDebounces(ui.view === 'room' ? ui.activeRoomId : '');
    }
    if (drawerCloseTimer) {
      clearTimeout(drawerCloseTimer);
      drawerCloseTimer = null;
    }
    if (isEmbedded && window.MaydayMainHost?.isLightTheme) {
      ui.lightTheme = Boolean(window.MaydayMainHost.isLightTheme());
    }
    const activeProactiveReq = getProactiveRequest();
    if (activeProactiveReq && ui.activeRoomId === activeProactiveReq.room.id) cancelProactiveDm();
    if (!isEmbedded) {
      applyChatTheme();
      if (ui.lightTheme) {
        document.documentElement.setAttribute('data-appearance', 'light');
      } else {
        document.documentElement.removeAttribute('data-appearance');
      }
    }
    const viewKey = ui.view + ':' + (ui.activeRoomId || '') + ':' + (ui.menuOpen ? (ui.menuPage || 'main') : '');
    const sameView = viewKey === lastRenderedViewKey;
    const scrollSelectors = ['.line-profile-scroll', '.line-mem-page-scroll', '.line-drawer-body', '.line-list-scroll'];
    const savedScrolls = {};
    if (sameView) {
      scrollSelectors.forEach(function (sel) {
        const el = document.querySelector(sel);
        if (el) savedScrolls[sel] = el.scrollTop;
      });
    }

    let html = '';
    if (ui.view === 'room' && ui.activeRoomId) html = renderRoom(ui.activeRoomId);
    else if (ui.view === 'room-memory' && ui.activeRoomId) html = renderRoomMemoryPage(ui.activeRoomId);
    else if (ui.view === 'all-memory') html = renderAllMemoryPage();
    else if (ui.view === 'calendar') html = renderCalendarPage();
    else if (ui.view === 'profile-menu') html = renderProfileMenuPage();
    else if (ui.view === 'profile-detail') html = renderProfileDetailPage();
    else if (ui.view === 'voice-settings') html = renderVoiceSettingsPage();
    else if (ui.view === 'proactive-dm') html = renderProactiveDmPage();
    else if (ui.view === 'chat-saves') html = renderChatSavesPage();
    else if (ui.view === 'chat-save-carry') html = renderChatSaveCarryPage();
    else if (ui.view === 'status-sandbox') html = renderStatusSandbox();
    else html = renderList();
    const hostEl = chatHost || document.getElementById('app');
    if (hostEl) hostEl.innerHTML = html;
    if (ui.menuOpen && ui.activeRoomId === 'room_test' && bgPush) bgPush.requestTestLog('read');
    updateChatControls();
    if (ui.view === 'voice-settings') {
      if (!voiceSettings) voiceSettings = window.MaydayChatVoice.createSettings(MEMBERS, function () {
        ui.view = 'profile-menu';
        render(false);
        document.querySelector('[data-act="open-chat-voice"]')?.focus();
      });
      hostEl.querySelector('#chat-voice-settings').append(voiceSettings.guide, voiceSettings.panel);
    } else if (voiceSettings) closeVoiceSettings();
    const pageKey = ui.view + ':' + (ui.activeRoomId || '');
    const drawerOpen = Boolean(ui.view === 'room' && ui.menuOpen);
    const drawerPage = drawerOpen ? (ui.menuPage || 'main') : '';
    const modalKey = ui.confirmAction ? 'confirm' : (ui.callRecordModal ? 'callRecord' : (ui.voiceInspect ? 'voiceInspect' : (ui.msgEditor ? 'msgEditor' : (ui.directorModal ? 'director' : (ui.mediaCompose ? 'media' : (ui.quickMem ? 'quickMem' : ''))))));
    const searchOpen = Boolean(ui.view === 'room' && ui.roomSearchOpen);
    const replyActive = Boolean(ui.view === 'room' && (ui.replyTo || ui.editMsg));
    const inlineOpen = ui.view === 'profile-menu' ? {
      'wallpaper-settings': Boolean(ui.wallpaperSettingsOpen),
      'theme-settings': Boolean(ui.themeSettingsOpen),
      'chat-api-picker': Boolean(ui.chatApiPickerOpen),
      'dm-settings': Boolean(ui.proactiveSettingsOpen),
      'group-settings': Boolean(ui.groupSettingsOpen)
    } : {};

    if (hostEl) {
      const triggerOnceAnim = function (el, cls) {
        if (!el) return;
        el.classList.add(cls);
        el.addEventListener('animationend', function () {
          el.classList.remove(cls);
        }, { once: true });
      };
      if (lastRenderedPageKey && pageKey !== lastRenderedPageKey) {
        const pageBody = hostEl.querySelector('.line-list-scroll, .line-profile-scroll, .line-mem-page-scroll');
        triggerOnceAnim(pageBody, 'is-page-enter');
      }
      if (drawerOpen && !lastRenderedDrawerOpen) {
        triggerOnceAnim(hostEl.querySelector('.line-drawer'), 'is-drawer-enter');
        triggerOnceAnim(hostEl.querySelector('.line-drawer-backdrop'), 'is-drawer-enter');
      } else if (drawerOpen && lastRenderedDrawerOpen && drawerPage !== lastRenderedDrawerPage) {
        triggerOnceAnim(hostEl.querySelector('.line-drawer-body'), 'is-page-enter');
      }
      if (modalKey && modalKey !== lastRenderedModalKey) {
        triggerOnceAnim(hostEl.querySelector('.line-quick-mem-modal'), 'is-modal-enter');
        if (!drawerOpen) triggerOnceAnim(hostEl.querySelector('.line-drawer-backdrop'), 'is-modal-enter');
      }
      if (searchOpen && !lastRenderedSearchOpen) {
        triggerOnceAnim(hostEl.querySelector('.line-room-search-bar'), 'is-bar-enter');
      }
      if (replyActive && !lastRenderedReplyActive) {
        triggerOnceAnim(hostEl.querySelector('.line-reply-bar'), 'is-bar-enter');
      }
      if (ui.view === 'profile-menu' && pageKey === lastRenderedPageKey) {
        Object.keys(inlineOpen).forEach(function (id) {
          if (inlineOpen[id] && !lastRenderedInlineOpen[id]) {
            triggerOnceAnim(hostEl.querySelector('#' + id), 'is-inline-enter');
          }
        });
      }
    }

    lastRenderedViewKey = viewKey;
    lastRenderedPageKey = pageKey;
    lastRenderedDrawerOpen = drawerOpen;
    lastRenderedDrawerPage = drawerPage;
    lastRenderedModalKey = modalKey;
    lastRenderedSearchOpen = searchOpen;
    lastRenderedReplyActive = replyActive;
    lastRenderedInlineOpen = inlineOpen;
    syncChatBackGuard();
    if (isEmbedded) {
      window.MaydayMainHost?.rememberPage({
        view: 'chat', chatView: ui.view, roomId: ui.activeRoomId,
        drawer: ui.menuOpen ? ui.menuPage : '',
        memBackView: ui.memBackView, calBackView: ui.calBackView, profileBackView: ui.profileBackView
      });
    }

    if (hostEl && ui.view === 'room' && ui.activeRoomId) {
      const msgNodes = hostEl.querySelectorAll('#chat-msg-list .line-msg[data-msg-idx]');
      let maxIdx = -1;
      msgNodes.forEach(function (el) {
        const idx = Number(el.dataset.msgIdx);
        if (idx > maxIdx) maxIdx = idx;
      });
      const prevMax = lastRoomMsgMaxIdx[ui.activeRoomId];
      if (sameView && typeof prevMax === 'number' && maxIdx > prevMax) {
        msgNodes.forEach(function (el) {
          if (Number(el.dataset.msgIdx) > prevMax) el.classList.add('is-bubble-new');
        });
      }
      lastRoomMsgMaxIdx[ui.activeRoomId] = maxIdx;
    }

    if (sameView) {
      scrollSelectors.forEach(function (sel) {
        if (typeof savedScrolls[sel] === 'number') {
          const el = document.querySelector(sel);
          if (el) el.scrollTop = savedScrolls[sel];
        }
      });
    }
    if (ui.view === 'room' && ui.activeRoomId && shouldScroll !== false) {
      scrollRoomToBottom();
    }
    if (ui.view === 'room' && ui.activeRoomId) {
      bindRoomTopAutoLoad();
    }
  }

  let autoLoadOlderBusy = false;
  function loadOlderMessagesInRoom(roomId) {
    if (!roomId || autoLoadOlderBusy) return;
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const msgList = document.getElementById('chat-msg-list');
    const scroller = document.querySelector('.line-room-scroll');
    if (!room || !msgList || !scroller) return;
    const curLimit = Math.max(80, Number(ui.roomRenderLimits && ui.roomRenderLimits[roomId]) || 80);
    if (curLimit >= room.messages.length) return;
    autoLoadOlderBusy = true;
    const prevHeight = scroller.scrollHeight;
    const prevTop = scroller.scrollTop;
    if (!ui.roomRenderLimits) ui.roomRenderLimits = {};
    ui.roomRenderLimits[roomId] = Math.min(room.messages.length, curLimit + 80);
    msgList.innerHTML = viewsRoom.renderMessagesInnerHTML(room);
    const diff = scroller.scrollHeight - prevHeight;
    scroller.scrollTop = Math.max(0, prevTop + diff);
    setTimeout(function () { autoLoadOlderBusy = false; }, 120);
  }

  function bindRoomTopAutoLoad() {
    const scroller = document.querySelector('.line-room-scroll');
    if (!scroller || scroller.dataset.topAutoBound === '1') return;
    scroller.dataset.topAutoBound = '1';
    scroller.addEventListener('scroll', function () {
      if (autoLoadOlderBusy || ui.view !== 'room' || !ui.activeRoomId) return;
      if (scroller.scrollHeight <= scroller.clientHeight + 20) return;
      if (scroller.scrollTop <= 40) {
        loadOlderMessagesInRoom(ui.activeRoomId);
      }
    }, { passive: true });
  }


  /* 背景大腦：訊息收發、已讀與打字節奏、泡泡播放、群聊接話與主動排程（chat/chat-engine.js） */
  engineMod = window.MaydayChatEngine.create({
    saveDrafts: savePersistedDrafts,
    savePart, chatPaused,
    findAutoCalendarFrom: function (roomId, fromIdx) {
      return calendar && typeof calendar.findAutoEventsFrom === 'function'
        ? calendar.findAutoEventsFrom(roomId, fromIdx)
        : [];
    },
    findAutoMemoriesFrom: function (roomId, fromIdx) {
      return memoryMod && typeof memoryMod.findAutoMemoriesFrom === 'function'
        ? memoryMod.findAutoMemoriesFrom(roomId, fromIdx)
        : [];
    },
    proactiveDmKey: PROACTIVE_DM_KEY,
    proactiveGroupKey: PROACTIVE_GROUP_KEY,
    attemptsKey: ATTEMPTS_KEY,
    initiative: initiative,
    maxGroupStartBubbles: MAX_GROUP_START_BUBBLES,
    debounceMs: DEBOUNCE_MS,
    activeIdleTimeoutMs: ACTIVE_IDLE_TIMEOUT_MS,
    members: MEMBERS,
    defaultTexting: DEFAULT_TEXTING,
    defaultRooms: DEFAULT_ROOMS,
    groupRoomId: GROUP_ROOM_ID,
    memberIds: MEMBER_IDS,
    apiState: apiState,
    ui: ui,
    showCalendarToast: showCalendarToast,
    onChatCallTrigger: function (roomId, trigger) {
      callMod?.handleChatCallTrigger?.(roomId, trigger);
    },
    isCallBusy: function () {
      return Boolean(callMod && (callMod.isActive() || callMod.hasIncoming?.()));
    },
    cloneData: cloneData,
    saveRooms: saveRooms,
    canWriteChat,
    isProfileReady: isProfileReady,
    loadApiSettings: loadApiSettings,
    loadChatProfiles: loadChatProfiles,
    randomBetween: randomBetween,
    isRealTs: isRealTs,
    formatTimeOf: formatTimeOf,
    getTaipeiParts: getTaipeiParts,
    startOfLocalDay: startOfLocalDay,
    applyMemberStatusUpdate: applyMemberStatusUpdate,
    getCurrentBandActivity: getCurrentBandActivity,
    getMemberLiveStatus: getMemberLiveStatus,
    getProactiveConfig: getProactiveConfig,
    getMemberProactivePrefs: getMemberProactivePrefs,
    getRoomMemory: getRoomMemory,
    saveChatMemory: saveChatMemory,
    recordSpokenMemoryHits: recordSpokenMemoryHits,
    getChatDayKey: getChatDayKey,
    maybeTriggerAutoMemory: maybeTriggerAutoMemory,
    getEventDateRange: getEventDateRange,
    isCalendarEventVisibleTo: isCalendarEventVisibleTo,
    applyCalendarAddFromChat: applyCalendarAddFromChat,
    getBirthdaysForDate: getBirthdaysForDate,
    isMemberRomanceActive: isMemberRomanceActive,
    buildChatMessages: buildChatMessages,
    parseChatResponse: parseChatResponse,
    buildGroupMessages: buildGroupMessages,
    parseGroupChatResponse: parseGroupChatResponse,
    esc: esc,
    memberDisplayName: memberDisplayName,
    avatarHTML: avatarHTML,
    trimQuoteSnippet: trimQuoteSnippet,
    renderListResultsHTML: renderListResultsHTML,
    buildRelationSuggestion: buildRelationSuggestion,
    showRelationSuggestion: showRelationSuggestion,
    updateRoomSurface: updateRoomSurface,
    updateRoomOverlays: updateRoomOverlays,
    getPlayerProfile: function () { return playerProfile; },
    getCalendarEvents: function () { return calendarEvents; },
    getRooms: function () { return ROOMS; },
    getConnection: function () { return connection; },
    isChatOpen: function () { return chatVisible; },
    canShowDmNotification: function () {
      if (chatVisible) return true;
      return Boolean(window.MaydayMainHost?.getView && window.MaydayMainHost.getView() === 'home');
    },
    hasRecentCloudPull: function () { return bgPush ? bgPush.hadRecentPull(20000) : false; },
    getBgPush: function () { return bgPush; },
    groupDisplayTitle: groupDisplayTitle,
    render: function (shouldScroll) { return render(shouldScroll); }
  });
  const {
    flows,
    getProactiveRequest,
    getProactiveError,
    getRoomsChangedElsewhere,
    setRoomsChangedElsewhere,
    getGroupError,
    setGroupError,
    dismissDmNotification,
    refreshRoomBackUnreadBadge,
    getPendingCallbackForRoom,
    getBusyReleaseForMember,
    getCalendarBoostForMember,
    readProactiveAttempts,
    recordProactiveAttempt,
    nextProactiveTime,
    cancelProactiveDm,
    setProactiveDm,
    getProactiveDmMode,
    setProactiveDmMode,
    toggleProactiveDmSwitch,
    getProactiveGroupMode,
    setProactiveGroupMode,
    touchReconnectSeen,
    checkReconnectCatchup,
    syncAllBusyReleases,
    getTodayProactiveAttempts,
    simulateDm,
    checkProactiveDm,
    getTextingProfile,
    getFlow,
    cancelReplyTimers,
    groupUsage,
    groupLimit,
    groupConfig,
    saveGroupConfig,
    recordProactiveGroupAttempt,
    simulateGroup,
    checkProactiveGroup,
    stopAutoGroup,
    stopGroupTest,
    groupTestBlockReason,
    startGroupConversation,
    retryLastFailedSend,
    rerollFromMessage,
    scheduleDebouncedDispatch,
    pauseDebouncedDispatch,
    resumePausedDebounces,
    sendCurrentMessage,
    sendMediaMessage,
    handlePageHidden,
    applyCloudReplies,
    resetRoom
  } = engineMod;

  // 選用模組。公測未載入時，聊天室繼續使用原本的私訊與語音泡泡。
  callMod = window.MaydayChatCall?.attach({
    ui, formatTimeOf, saveRooms, updateRoomSurface, updateRoomOverlays, render,
    maybeTriggerAutoMemory, showCalendarToast,
    members: MEMBERS,
    esc: esc,
    memberDisplayName: memberDisplayName,
    avatarHTML: avatarHTML,
    getRooms: function () { return ROOMS; },
    getPlayerProfile: function () { return playerProfile; },
    isAboveFriendsRelation: isAboveFriendsRelation,
    getMemberLiveStatus: getMemberLiveStatus,
    isProfileReady: isProfileReady,
    getApiActive: function () { return apiState.active; },
    getConnection: function () { return connection; },
    buildVoiceCallMessages: buildVoiceCallMessages,
    buildChatCalendarSlot: buildChatCalendarSlot,
    formatMemoryForPrompt: formatMemoryForPrompt,
    formatFullNow: formatFullNow,
    isChatVisible: function () { return chatVisible; },
    stopVoiceCardPlayback: stopVoicePlayback,
    cancelRoomTextFlow: function (roomId) {
      const fl = flows[roomId];
      if (fl) {
        fl.turnSeq++;
        cancelReplyTimers(fl, true);
      }
    },
    onShowToast: function (msg) { showCalendarToast(msg, 'dismiss-cal-toast'); },
    onCallCompletedFollowup: function (roomId, meta) {
      engineMod?.triggerPostCallMessage?.(roomId, meta);
    },
    onSyncBackGuard: syncChatBackGuard,
    getHostContainer: function () { return document.body; }
  }) || null;

  var newYearChat = window.MaydayNYChat?.create({
    rooms: ROOMS, profile: () => playerProfile, events: () => calendarEvents,
    visible: isCalendarEventVisibleTo, time: formatTimeOf, save: saveRooms,
    state: () => chatSaves.getCachedState(), canWrite: canWriteChat,
    ready: () => !chatPaused() && chatSaves?.getCachedState().ready,
    viewing: id => !document.hidden && chatVisible && ui.view === 'room' && ui.activeRoomId === id,
    refresh(changed) {
      if (chatVisible && ui.view === 'room') {
        if (changed.some(x => x.room.id === ui.activeRoomId)) updateRoomSurface(true);
        refreshRoomBackUnreadBadge();
      } else if (chatVisible && ui.view === 'list') {
        const list = document.getElementById('chat-list-results');
        if (list) list.innerHTML = renderListResultsHTML();
      }
      for (const {room,preview} of changed) {
        if (preview && !document.hidden && !(chatVisible && ui.view === 'room' && ui.activeRoomId === room.id))
          engineMod.showDmNotification(room.id, preview, true);
      }
    }
  });
  var bgPush = window.MaydayChatBgPush ? window.MaydayChatBgPush.create({
    newYearChat,
    memberIds: MEMBER_IDS,
    members: MEMBERS,
    initiative: initiative,
    getRooms: function () { return ROOMS; },
    saveRooms: saveRooms,
    getPlayerProfile: function () { return playerProfile; },
    getProactiveConfig: getProactiveConfig,
    getMemberProactivePrefs: getMemberProactivePrefs,
    getProactiveDmMode: getProactiveDmMode,
    getProactiveGroupMode: getProactiveGroupMode,
    groupConfig: groupConfig,
    recordProactiveGroupAttempt: recordProactiveGroupAttempt,
    groupDisplayTitle: groupDisplayTitle,
    getApiProfile: function () { return apiState.active; },
    loadApiSettings: loadApiSettings,
    formatApiBaseUrl: function (raw) {
      return (connection && typeof connection.formatApiBaseUrl === 'function') ? connection.formatApiBaseUrl(raw) : raw;
    },
    buildChatMessages: buildChatMessages,
    buildGroupMessages: buildGroupMessages,
    getMemberLiveStatus: getMemberLiveStatus,
    getCalendarBoostForMember: getCalendarBoostForMember,
    getPendingCallbackForRoom: getPendingCallbackForRoom,
    getBusyReleaseForMember: getBusyReleaseForMember,
    readProactiveAttempts: readProactiveAttempts,
    recordProactiveAttempt: recordProactiveAttempt,
    formatTimeOf: formatTimeOf,
    isChatOpen: function () { return chatVisible; },
    getUi: function () { return ui; },
    updateRoomSurface: updateRoomSurface,
    renderListResultsHTML: renderListResultsHTML,
    refreshRoomBackUnreadBadge: refreshRoomBackUnreadBadge,
    onCloudReplies: applyCloudReplies,
    isChatPaused: chatPaused,
    canWriteChat,
    confirmDelivery: async () => {
      if (!canWriteChat()) return false;
      clearTimeout(chatSaveSyncTimer);
      try { await chatSaves.syncActive(captureCurrentSaveData); return canWriteChat(); }
      catch (err) { reportChatWriteError(err); return false; }
    },
    render: render
  }) : null;


  const SEAMLESS_RESUME_MS = 6 * 60 * 60 * 1000;
  const SWITCH_PROMPT_GAP_MS = 24 * 60 * 60 * 1000;
  let seamlessResumeState = null; // { saveId, expiresAt, consumedRooms: {} }

  function activateSeamlessResume(saveId) {
    seamlessResumeState = {
      saveId: String(saveId || ''),
      expiresAt: Date.now() + SEAMLESS_RESUME_MS,
      consumedRooms: {}
    };
    if (typeof touchReconnectSeen === 'function') touchReconnectSeen();
  }

  function clearSeamlessResume() {
    seamlessResumeState = null;
  }

  function consumeSeamlessResumeHint(roomId) {
    if (!seamlessResumeState) return '';
    if (Date.now() > seamlessResumeState.expiresAt) {
      seamlessResumeState = null;
      return '';
    }
    const key = String(roomId || 'default');
    if (seamlessResumeState.consumedRooms[key]) return '';
    seamlessResumeState.consumedRooms[key] = true;
    return '【自然接續提示】剛回到這段日常對話，當作這段時間一直有保持聯絡、之前那幾天的事都已經聊過了；直接順著對方此刻的話自然往下聊即可。';
  }

  async function syncBgBeforeLeaveSave() {
    if (!bgPush) return;
    const st = bgPush.getState();
    if (!st || (!st.enabled && !st.pausedBySave)) return;
    try {
      await bgPush.pullNow();
    } catch (e) { /* ignore offline pull error */ }
  }

  function syncBgAfterEnterSave() {
    if (!bgPush) return;
    bgPush.syncAfterSaveSwitch().catch(function () {});
  }

  async function openCarryFromOtherSave(fromView, preferredSourceId) {
    if (!chatSaves) return;
    const sv = chatSaves.getCachedState();
    const others = (sv.saves || []).filter(function (s) { return s && s.id !== sv.activeId; });
    if (!others.length) {
      ui.savesNotice = '目前還沒有其他存檔可供帶入';
      render(false);
      return;
    }
    const pick = (preferredSourceId && others.find(function (s) { return s.id === preferredSourceId; })) || others[0];
    ui.carryBackView = fromView || 'chat-saves';
    ui.carryNotice = '';
    ui.carryState = {
      loading: true,
      sourceId: pick.id,
      sourceName: pick.name,
      profile: null,
      includeProfile: false,
      aboutItems: [],
      selectedIds: {},
      whoMode: 'keep'
    };
    ui.view = 'chat-save-carry';
    render(false);
    await loadCarrySource(pick.id);
  }

  async function loadCarrySource(sourceId) {
    if (!chatSaves || !sourceId) return;
    if (!ui.carryState) ui.carryState = { loading: true, sourceId: sourceId, sourceName: '', profile: null, includeProfile: false, aboutItems: [], selectedIds: {}, whoMode: 'keep' };
    ui.carryState.loading = true;
    ui.carryState.sourceId = sourceId;
    render(false);
    try {
      const rec = await chatSaves.getSaveRecord(sourceId);
      const srcProf = (rec && rec.data && rec.data.profile) ? rec.data.profile : {};
      const srcAbout = (rec && rec.data && rec.data.memory && rec.data.memory.shared && Array.isArray(rec.data.memory.shared.aboutYou))
        ? rec.data.memory.shared.aboutYou.filter(function (it) { return it && String(it.text || '').trim(); })
        : [];
      const curHasProfile = Boolean(
        String(playerProfile.name || '').trim() ||
        String(playerProfile.birthday || '').trim() ||
        String(playerProfile.bio || '').trim() ||
        String(playerProfile.avatar || '').trim()
      );
      const curAboutSet = new Set(
        (getSharedMemoryList('aboutYou') || []).map(function (it) { return String((it && it.text) || '').trim(); }).filter(Boolean)
      );
      const selectedIds = {};
      srcAbout.forEach(function (it) {
        if (!curAboutSet.has(String(it.text || '').trim())) {
          selectedIds[it.id] = true;
        }
      });
      ui.carryState = {
        loading: false,
        sourceId: sourceId,
        sourceName: (rec && rec.name) ? rec.name : '',
        profile: {
          name: String(srcProf.name || ''),
          age: String(srcProf.age || ''),
          birthday: String(srcProf.birthday || ''),
          job: String(srcProf.job || ''),
          bio: String(srcProf.bio || ''),
          avatar: String(srcProf.avatar || '')
        },
        includeProfile: !curHasProfile && Boolean(
          String(srcProf.name || '').trim() ||
          String(srcProf.birthday || '').trim() ||
          String(srcProf.age || '').trim() ||
          String(srcProf.job || '').trim() ||
          String(srcProf.bio || '').trim() ||
          String(srcProf.avatar || '').trim()
        ),
        aboutItems: srcAbout,
        selectedIds: selectedIds,
        whoMode: 'keep'
      };
    } catch (e) {
      ui.carryState.loading = false;
    }
    if (ui.view === 'chat-save-carry') render(false);
  }

  async function executeSwitchChatSave(targetId, mode) {
    if (!chatSaves || !targetId || ui.savesBusy) return;
    ui.savesBusy = true;
    ui.savesNotice = '';
    ui.savesMode = '';
    ui.savesRenameId = '';
    ui.savesDeleteId = '';
    ui.savesMenuId = '';
    ui.savesSwitchPrompt = null;
    render(false);
    try {
      await syncBgBeforeLeaveSave();
      const res = await changeWorld(prepare => chatSaves.switchTo(targetId, captureCurrentSaveData, prepare));
      ui.savesBusy = false;
      if (res && res.ok) {
        if (!res.unchanged && res.data) {
          if (mode === 'seamless') activateSeamlessResume(targetId);
          else clearSeamlessResume();
          syncBgAfterEnterSave();
        }
        ui.view = 'list';
        render(false);
      } else {
        ui.savesNotice = (res && res.error) || '切換存檔失敗';
        render(false);
      }
    } catch (e) {
      ui.savesBusy = false;
      ui.savesNotice = '切換存檔失敗，請再試一次';
      render(false);
    }
  }

  function readLocalJsonSafe(key, fallback) {
    try {
      if (!window.localStorage) return fallback;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function captureCurrentSaveData(emergency) {
    if (emergency !== true && !canWriteChat()) throw new Error('請先處理聊天室的儲存提醒');
    const roomsToSave = (Array.isArray(ROOMS) ? ROOMS : [])
      .filter(function (r) { return r && !r.isTest && r.id !== 'room_test'; });
    return {
      rooms: cloneData(roomsToSave),
      profile: cloneData(playerProfile),
      memory: cloneData(chatMemory),
      calendar: cloneData(calendarEvents),
      status: readLocalJsonSafe(STATUS_STORAGE_KEY, null),
      // 全部存檔共用本機的私訊用量，不把其他世界線的發送紀錄帶進備份。
      attempts: [],
      proactiveDmNext: nextProactiveTime(),
      reconnect: engineMod.readReconnectState(),
      proactiveGroup: readLocalJsonSafe(PROACTIVE_GROUP_KEY, null)
    };
  }

  function buildBlankSaveData() {
    const todayStart = startOfLocalDay(Date.now());
    const freshRooms = cloneData(DEFAULT_ROOMS)
      .filter(function (r) { return r && !r.isTest && r.id !== 'room_test'; });
    freshRooms.forEach(function (r) {
      const def = DEFAULT_ROOMS.find(function (d) { return d && d.id === r.id; });
      if (def) stampStarterDate(r, def, todayStart);
    });
    const blankMem = {
      shared: { aboutYou: [], recentLife: [], promises: [] },
      pendingAboutYou: [],
      rooms: {},
      autoUpdate: true
    };
    return {
      rooms: freshRooms,
      profile: defaultPlayerProfile(),
      memory: blankMem,
      calendar: [],
      status: null,
      attempts: [],
      proactiveGroup: null
    };
  }

  function reportChatWriteError(err) {
    if (!chatPaused()) pauseChat(!!err?.outdated || !!chatSaves?.activeChanged());
  }

  function scheduleChatSaveSync() {
    if (!chatSaves || chatPaused()) return;
    if (chatSaveSyncTimer) clearTimeout(chatSaveSyncTimer);
    chatSaveSyncTimer = setTimeout(function () {
      chatSaveSyncTimer = null;
      if (!chatPaused()) chatSaves.syncActive(captureCurrentSaveData).then(state => {
        if (state.copyWarning && chatVisible) showCalendarToast('聊天已儲存，但本機備份未更新，建議先匯出。', 'dismiss-cal-toast');
      }).catch(reportChatWriteError);
    }, 1200);
  }

  function stopAllActiveFlowsForSwitch() {
    setGroupError('');
    if (typeof cancelProactiveDm === 'function') cancelProactiveDm();
    if (typeof stopAutoGroup === 'function') stopAutoGroup();
    Object.keys(flows).forEach(function (rid) {
      const flow = flows[rid];
      if (!flow) return;
      flow.turnSeq += 1;
      cancelReplyTimers(flow, true);
      if (flow.readTimer) { clearTimeout(flow.readTimer); flow.readTimer = null; }
      if (flow.idleTimer) { clearTimeout(flow.idleTimer); flow.idleTimer = null; }
      flow.presence = 'IDLE';
      flow.batchChars = 0;
      flow.readDone = true;
    });
  }

  function storeLoadedSaveData(data, strict) {
    const sharedDmLimit = getProactiveConfig().dailyLimit;
    const sharedGroup = groupConfig();
    const targetGroup = data.proactiveGroup || {};
    const profile = cloneData(data.profile || defaultPlayerProfile());
    profile.proactivePrefs = initiative.normalizeConfig(profile.proactivePrefs);
    profile.proactivePrefs.dailyLimit = sharedDmLimit;
    const existingTestRoom = (Array.isArray(ROOMS) ? ROOMS : []).find(function (r) {
      return r && (r.isTest || r.id === 'room_test');
    });
    const defaultTestRoom = DEFAULT_ROOMS.find(function (r) { return r && r.id === 'room_test'; });
    const preservedTestRoom = cloneData(existingTestRoom || defaultTestRoom);
    const loadedRooms = (data && Array.isArray(data.rooms) && data.rooms.length)
      ? cloneData(data.rooms).filter(function (r) { return r && !r.isTest && r.id !== 'room_test'; })
      : buildBlankSaveData().rooms;
    if (preservedTestRoom) loadedRooms.push(preservedTestRoom);

    try {
      if (window.localStorage) {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(loadedRooms));
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
        if (data && data.memory) localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(data.memory));
        else localStorage.removeItem(MEMORY_STORAGE_KEY);
        if (data && Array.isArray(data.calendar)) localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(data.calendar));
        else localStorage.removeItem(CALENDAR_STORAGE_KEY);
        if (data && data.status) localStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify(data.status));
        else localStorage.removeItem(STATUS_STORAGE_KEY);
        // 保留今天的上限與用量，只切換該存檔的模式、約定和等待時間。
        if (Number.isFinite(data.proactiveDmNext) && data.proactiveDmNext > 0) {
          localStorage.setItem(PROACTIVE_DM_KEY, String(data.proactiveDmNext));
        } else localStorage.removeItem(PROACTIVE_DM_KEY);
        if (strict) localStorage.setItem('mayday_sim_chat_reconnect_v1', JSON.stringify(data.reconnect || {}));
        else engineMod.saveReconnectState(data.reconnect || {});
        const saved = saveGroupConfig({
          ...sharedGroup, enabled: targetGroup.enabled === true,
          last: Number(targetGroup.last) || 0, next: Number(targetGroup.next) || 0
        });
        if (strict && !saved) throw new Error('無法寫入主動群聊設定');
      }
    } catch (e) { if (strict) throw e; }
  }

  function activateStoredChat() {
    rememberParts();
    unsaved.clear();
    stopAllActiveFlowsForSwitch();
    invalidateMemoryWork();
    const normalizedRooms = loadRooms();
    ROOMS.splice.apply(ROOMS, [0, ROOMS.length].concat(normalizedRooms));
    playerProfile = loadPlayerProfile();
    chatMemory = loadChatMemory();
    calendarEvents = loadCalendarEvents();
    reloadMemberStatusStore();
    Object.keys(lastRoomMsgMaxIdx).forEach(function (k) { delete lastRoomMsgMaxIdx[k]; });
    ui.confirmResetAll = false;
    ui.confirmClearMem = false;
    ui.menuOpen = false;
    ui.menuPage = 'main';
    ui.activeRoomId = '';
    ui.errorText = '';
    ui.roomErrors = {};
    ui.roomRenderLimits = {};
    ui.rerollCleanupNotice = {};
    ui.relSuggest = null;
    ui.relCustomOpen = {};
    ui.selectedMsg = null;
    ui.replyTo = null;
    ui.editMsg = null;
    ui.msgEditor = null;
    ui.voiceInspect = null;
    ui.directorModal = null;
    ui.quickMem = null;
    ui.memEdit = null;
    ui.calEdit = null;
    ui.drafts = loadPersistedDrafts();
    ui.openMediaCards = {};
    clearCalendarToast(true);
  }

  async function resetAllChatData() {
    invalidateMemoryWork();
    setGroupError('');
    setProactiveDm(false);
    if (bgPush) bgPush.disable(true);
    Object.keys(flows).forEach(function (rid) {
      const flow = flows[rid];
      if (!flow) return;
      flow.turnSeq += 1;
      cancelReplyTimers(flow, true);
      if (flow.readTimer) { clearTimeout(flow.readTimer); flow.readTimer = null; }
      if (flow.idleTimer) { clearTimeout(flow.idleTimer); flow.idleTimer = null; }
      flow.presence = 'IDLE';
      flow.batchChars = 0;
      flow.readDone = true;
    });
    try {
      if (window.localStorage) {
        localStorage.removeItem(CHAT_STORAGE_KEY);
        storedRoomsText = null;
        localStorage.removeItem(ATTEMPTS_KEY);
        localStorage.removeItem(PROACTIVE_GROUP_KEY);
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        localStorage.removeItem(MEMORY_STORAGE_KEY);
        localStorage.removeItem(STATUS_STORAGE_KEY);
        localStorage.removeItem(CALENDAR_STORAGE_KEY);
      }
    } catch (e) { /* ignore */ }
    rememberParts();
    const freshRooms = cloneData(DEFAULT_ROOMS);
    const todayStart = startOfLocalDay(Date.now());
    freshRooms.forEach(function (r, idx) { stampStarterDate(r, DEFAULT_ROOMS[idx], todayStart); });
    ROOMS.splice.apply(ROOMS, [0, ROOMS.length].concat(freshRooms));
    saveRooms();
    playerProfile = defaultPlayerProfile();
    chatMemory = loadChatMemory();
    reloadMemberStatusStore();
    calendarEvents = loadCalendarEvents();
    ui.confirmResetAll = false;
    ui.confirmClearMem = false;
    ui.menuOpen = false;
    ui.menuPage = 'main';
    ui.activeRoomId = '';
    ui.errorText = '';
    ui.roomErrors = {};
    ui.roomRenderLimits = {};
    ui.rerollCleanupNotice = {};
    ui.relSuggest = null;
    ui.relCustomOpen = {};
    clearCalendarToast(true);
    await loadChatProfiles();
    await loadApiSettings();
    await loadSharedWorldbooks();
    if (chatSaves) {
      await chatSaves.syncActive(captureCurrentSaveData, true).catch(reportChatWriteError);
    }
    ui.view = 'list';
    render(false);
  }

  window.addEventListener('focus', function () {
    loadApiSettings();
    loadChatProfiles();
  });

  document.addEventListener('input', function (e) {
    if (!isChatEventTarget(e.target)) return;
    if (!e.target || (chatPaused() && e.target.id !== 'chat-input')) return;
    const glass = e.target.dataset?.chatGlass;
    if (glass === 'white' || glass === 'blur') {
      applyChatGlass({ ...ui.glass, [glass]: e.target.valueAsNumber });
      e.target.nextElementSibling.textContent = ui.glass[glass] + (glass === 'white' ? '%' : 'px');
      chatHost.querySelector('[data-act="reset-glass"]').hidden = !ui.glassChanged;
      saveChatGlass();
      return;
    }
    if (e.target.dataset && e.target.dataset.chatSaveName) {
      ui.savesDraftName = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.chatSaveRename) {
      ui.savesRenameText = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.chatSaveBlankCarry) {
      ui.savesBlankCarry = Boolean(e.target.checked);
      return;
    }
    if (e.target.dataset && e.target.dataset.profileField) {
      const key = e.target.dataset.profileField;
      if (Object.prototype.hasOwnProperty.call(playerProfile, key)) {
        playerProfile[key] = e.target.value;
        savePlayerProfile(true);
        if (key === 'birthday') {
          const hintEl = document.querySelector('[data-birthday-hint]');
          if (hintEl) hintEl.textContent = formatBirthdayInputHint(e.target.value);
        }
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.profileRel) {
      const parts = e.target.dataset.profileRel.split('.');
      const cid = parts[0];
      const field = parts[1];
      if (cid && field && playerProfile.relations && playerProfile.relations[cid]) {
        playerProfile.relations[cid][field] = e.target.value;
        savePlayerProfile(false);
        if (field === 'relation') {
          const val = e.target.value.trim() || DEFAULT_RELATION_STATUS;
          document.querySelectorAll('.line-rel-pill[data-act="set-rel-preset"][data-id="' + cid + '"]').forEach(function (pill) {
            pill.classList.toggle('is-on', pill.dataset.val === val);
          });
          const tabStatus = document.querySelector('[data-rel-tab-status="' + cid + '"]');
          if (tabStatus) tabStatus.textContent = val;
        } else if (field === 'remark') {
          const display = memberDisplayName(cid);
          const roomTitle = document.querySelector('.line-room-title');
          if (roomTitle) roomTitle.textContent = display;
          const drawerName = document.querySelector('.line-drawer-name');
          if (drawerName) drawerName.textContent = display;
        }
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.proactiveSlider) {
      const parts = e.target.dataset.proactiveSlider.split('.');
      const cid = parts[0];
      const styleKey = parts[1];
      if (cid && styleKey && MEMBERS[cid]) {
        const prefs = getMemberProactivePrefs(cid);
        const val = Math.max(0, Math.min(5, Math.round(Number(e.target.value) || 0)));
        prefs.styles[styleKey] = val;
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
        const readout = document.querySelector('[data-proactive-slider-val="' + cid + '.' + styleKey + '"]');
        if (readout) readout.textContent = initiative.styleValueLabel(val);
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.proactiveNote) {
      const cid = e.target.dataset.proactiveNote;
      if (cid && MEMBERS[cid]) {
        const prefs = getMemberProactivePrefs(cid);
        prefs.note = String(e.target.value || '').slice(0, 200);
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.groupField) {
      const parts = e.target.dataset.groupField.split('.');
      const gid = parts[0];
      const field = parts[1];
      if (gid && (field === 'name' || field === 'note')) {
        const gs = getGroupSettings(gid);
        gs[field] = e.target.value;
        savePlayerProfile(false);
        if (field === 'name') {
          const room = ROOMS.find(function (r) { return r.id === gid; });
          const display = room ? groupDisplayTitle(room) : e.target.value;
          const roomTitle = document.querySelector('.line-room-title');
          if (roomTitle) roomTitle.textContent = display;
          const drawerName = document.querySelector('.line-drawer-name');
          if (drawerName) drawerName.textContent = display;
        }
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.memEditText) {
      if (ui.memEdit) ui.memEdit.text = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.pendingAboutText) {
      if (ui.pendingAboutEdit) ui.pendingAboutEdit.text = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.impressionEditText) {
      if (ui.impressionEdit) ui.impressionEdit.text = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.memEditDate) {
      if (ui.memEdit) ui.memEdit.date = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.calEdit) {
      if (ui.calEdit) ui.calEdit[e.target.dataset.calEdit] = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.quickMemText) {
      if (ui.quickMem) ui.quickMem.text = e.target.value;
      return;
    }
    if (callMod?.input(e.target)) return;
    if (e.target.dataset && e.target.dataset.mediaComposeText) {
      if (ui.mediaCompose) ui.mediaCompose.text = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.sandboxTimeSlider) {
      const sb = ui.statusSandbox;
      if (sb && ui.view === 'status-sandbox') {
        const mins = Math.max(0, Math.min(1435, Number(e.target.value) || 0));
        const tp = getTaipeiParts(sb.simMs);
        const nextMs = Date.UTC(tp.year, tp.month - 1, tp.day, Math.floor(mins / 60), mins % 60) - 8 * 3600000;
        const movingBack = nextMs < sb.simMs;
        sb.simMs = nextMs;
        sb.snapshot = simulateStatusSandbox(sb.simMs, sb.store, movingBack ? { rerollAll: true } : null);
        patchStatusSandboxLiveDOM();
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.voiceRawText) {
      if (ui.voiceInspect) ui.voiceInspect.rawText = e.target.value;
      return;
    }
    if (e.target.dataset && e.target.dataset.msgEditorText) {
      if (ui.msgEditor) {
        ui.msgEditor.text = e.target.value;
        if (ui.msgEditor.mode === 'insert') ui.msgEditor.insertText = e.target.value;
        else ui.msgEditor.editText = e.target.value;
      }
      return;
    }
    if (e.target.dataset && e.target.dataset.directorText) {
      if (ui.directorModal) {
        if (ui.directorModal.mode === 'note') ui.directorModal.noteText = e.target.value;
        else ui.directorModal.sceneText = e.target.value;
      }
      return;
    }
    if (e.target.id === 'chat-list-search') {
      ui.listSearch = e.target.value;
      const resultsEl = document.getElementById('chat-list-results');
      if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
      const clearBtn = document.getElementById('chat-list-search-clear');
      if (clearBtn) clearBtn.classList.toggle('is-hidden', !ui.listSearch);
      return;
    }
    if (e.target.id === 'chat-room-search-input') {
      ui.roomSearchQuery = e.target.value;
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      const matches = room ? getRoomSearchMatches(room, ui.roomSearchQuery) : [];
      ui.roomSearchMatchIdx = matches.length ? matches.length - 1 : 0;
      updateRoomSearchView(true);
      return;
    }
    if (e.target.id !== 'chat-input') return;
    const roomId = ui.activeRoomId;
    if (!roomId) return;
    ui.drafts[roomId] = e.target.value;
    savePersistedDrafts();
    const sendBtn = document.getElementById('chat-send-btn');
    if (sendBtn) {
      sendBtn.disabled = chatPaused() || !e.target.value.trim();
    }
    // 輸入框還有未送出的字時暫停倒數不搶話；刪光後恢復原本倒數
    const flow = getFlow(roomId);
    if (flow.debouncing) {
      if (e.target.value.trim()) {
        pauseDebouncedDispatch(roomId);
      } else if (!flow.debounceTimer) {
        scheduleDebouncedDispatch(roomId);
      }
    }
  });

  document.addEventListener('change', function (e) {
    if (!isChatEventTarget(e.target)) return;
    if (!e.target || !e.target.dataset) return;
    if (e.target.id === 'chat-wallpaper-file') {
      const file = e.target.files[0];
      e.target.value = '';
      if (file) updateWallpaper('save', file);
      return;
    }
    if (e.target.id === 'chat-save-import-file') {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file || !chatSaves || ui.savesBusy) return;
      ui.savesBusy = true;
      ui.savesNotice = '正在讀取並匯入存檔…';
      render(false);
      file.text().then(function (txt) {
        let parsed = null;
        try { parsed = JSON.parse(txt); } catch (err) { parsed = null; }
        return chatSaves.importSavePayload(parsed, captureCurrentSaveData);
      }).then(function (res) {
        ui.savesBusy = false;
        if (res && res.ok) {
          ui.savesNotice = '已匯入存檔「' + res.save.name + '」（未覆蓋目前進度，點「切換」即可進入）';
        } else {
          ui.savesNotice = (res && res.error) || '匯入失敗，請確認檔案格式';
        }
        render(false);
      }).catch(function () {
        ui.savesBusy = false;
        ui.savesNotice = '讀取檔案失敗，請再試一次';
        render(false);
      });
      return;
    }
    if (e.target.dataset.groupLimit) {
      const cfg = groupConfig();
      cfg.limit = groupLimit(e.target.value);
      if (!saveGroupConfig(cfg)) return render(false);
      e.target.value = String(cfg.limit);
      const usageEl = document.getElementById('group-usage');
      if (usageEl) usageEl.textContent = groupUsage(cfg);
      const simEl = document.getElementById('group-simulation');
      if (simEl) simEl.textContent = '';
      if (bgPush) bgPush.scheduleSync();
      return;
    }
    if (e.target.dataset.proactiveLimitInput) {
      const clamped = initiative.clampDailyLimit(e.target.value);
      getProactiveConfig().dailyLimit = clamped;
      e.target.value = String(clamped);
      savePlayerProfile(false);
      if (bgPush) bgPush.scheduleSync();
      render(false);
      return;
    }
    if (callMod?.handleIncomingSettingsInput?.(e.target)) {
      render(false);
      return;
    }
    if (e.target.dataset.memAllFilter) {
      ui.memAllFilter = e.target.value || 'all_items';
      ui.memMenuKey = '';
      ui.memEdit = null;
      render(false);
      return;
    }
    if (e.target.dataset.groupUpload) {
      const gid = e.target.dataset.groupUpload;
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      resizeImageFile(file, 320, function (dataUrl) {
        const gs = getGroupSettings(gid);
        gs.avatar = dataUrl;
        savePlayerProfile(false);
        render(false);
      });
      return;
    }
    if (e.target.dataset.memberUpload) {
      const mid = e.target.dataset.memberUpload;
      const file = e.target.files && e.target.files[0];
      if (!file || !MEMBERS[mid]) return;
      resizeImageFile(file, 320, function (dataUrl) {
        const rel = getMemberRelation(mid);
        rel.avatar = dataUrl;
        savePlayerProfile(false);
        render(false);
      });
      return;
    }
    if (!e.target.dataset.profileUpload) return;
    const kind = e.target.dataset.profileUpload;
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const maxSize = kind === 'cover' ? 720 : 320;
    resizeImageFile(file, maxSize, function (dataUrl) {
      if (kind === 'avatar') playerProfile.avatar = dataUrl;
      else if (kind === 'cover') playerProfile.cover = dataUrl;
      savePlayerProfile(kind === 'avatar');
      render(false);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (isEmbedded && !chatVisible) return;
    if (!e.target) return;
    if (e.target.id === 'chat-room-search-input') {
      if (e.key === 'Escape') {
        e.preventDefault();
        ui.roomSearchOpen = false;
        ui.roomSearchQuery = '';
        ui.roomSearchMatchIdx = 0;
        render(false);
      } else if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
        const matches = room ? getRoomSearchMatches(room, ui.roomSearchQuery) : [];
        if (matches.length > 1) {
          ui.roomSearchMatchIdx = e.shiftKey
            ? (ui.roomSearchMatchIdx + 1) % matches.length
            : (ui.roomSearchMatchIdx - 1 + matches.length) % matches.length;
          updateRoomSearchView(true);
        }
      }
      return;
    }
    if (e.target.id === 'chat-list-search' && e.key === 'Escape') {
      e.preventDefault();
      ui.listSearch = '';
      e.target.value = '';
      const resultsEl = document.getElementById('chat-list-results');
      if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
      const clearBtn = document.getElementById('chat-list-search-clear');
      if (clearBtn) clearBtn.classList.add('is-hidden');
      return;
    }
    if (e.target.id === 'chat-media-compose-input') {
      if (e.key === 'Escape') {
        e.preventDefault();
        window.MaydayRecording.cancel(ui.mediaCompose);
        ui.mediaCompose = null;
        updateRoomOverlays();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        const mc = ui.mediaCompose;
        if (mc && String(mc.text || '').trim()) {
          submitMedia(mc);
        }
      }
      return;
    }
    if (e.target.id === 'chat-voice-raw-input') {
      if (e.key === 'Escape') {
        e.preventDefault();
        ui.voiceInspect = null;
        updateRoomOverlays();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (ui.voiceInspect && ui.voiceInspect.mode === 'edit') {
          regenerateVoiceMessage(ui.voiceInspect.roomId, ui.voiceInspect.msgIdx, ui.voiceInspect.rawText);
        }
      }
      return;
    }
    if (e.target.id === 'chat-msg-editor-input') {
      if (e.key === 'Escape') {
        e.preventDefault();
        ui.msgEditor = null;
        updateRoomOverlays();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (ui.msgEditor) {
          if (ui.msgEditor.mode === 'insert') applyInsertMsgBelow();
          else applySaveMsgEditor();
        }
      }
      return;
    }
    if (e.target.id === 'chat-director-input') {
      if (e.key === 'Escape') {
        e.preventDefault();
        ui.directorModal = null;
        updateRoomOverlays();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (ui.directorModal) {
          if (ui.directorModal.mode === 'note') applySaveRoomAiNote();
          else applyInsertSceneCard(false);
        }
      }
      return;
    }
    if (e.target.id === 'chat-custom-react-input') {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        const val = String(e.target.value || '').trim();
        if (val && ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId) {
          togglePlayerReaction(ui.activeRoomId, ui.selectedMsg.msgIdx, val);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        ui.selectedMsg = null;
        ui.customReactOpen = false;
        updateRoomOverlays();
      }
      return;
    }
    if (e.target && e.target.classList && e.target.classList.contains('line-bubble') && (e.key === 'Enter' || e.key === ' ')) {
      const idx = Number(e.target.dataset.bubbleIdx);
      if (Number.isInteger(idx) && ui.activeRoomId) {
        e.preventDefault();
        if (ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId && ui.selectedMsg.msgIdx === idx) {
          ui.selectedMsg = null;
          ui.customReactOpen = false;
        } else {
          ui.selectedMsg = { roomId: ui.activeRoomId, msgIdx: idx };
          ui.customReactOpen = false;
        }
        updateRoomOverlays();
      }
      return;
    }
    if (callMod?.keydown(e)) return;
    if (e.target.id !== 'chat-input') return;
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      sendCurrentMessage();
    }
  });

  let voicePlayTimer = null;

  function syncVoiceCardDOM(key, isPlaying, sec, busyLabel = '') {
    const card = document.querySelector('.line-media-card--voice[data-voice-key="' + key + '"]');
    if (!card) return;
    card.classList.toggle('is-playing', isPlaying && sec != null);
    const playBtn = card.querySelector('.line-voice-play-btn');
    if (playBtn) {
      playBtn.disabled = !!busyLabel;
      playBtn.setAttribute('aria-label', busyLabel ? '語音' + busyLabel : isPlaying ? '暫停語音' : '播放語音');
      const iconHost = playBtn.querySelector('.line-voice-play');
      if (iconHost) {
        iconHost.innerHTML = isPlaying || busyLabel
          ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
      }
      const durEl = playBtn.querySelector('.line-voice-dur');
      if (durEl) durEl.textContent = busyLabel || (sec == null ? '…' : sec + '"');
      playBtn.querySelector('.line-voice-dots').hidden = !busyLabel;
    }
  }

  function voiceCardIndex(state) {
    const idx = state.room.messages.indexOf(state.message);
    if (idx < 0 || state.message.recalled || state.message.text !== state.text || !ROOMS.includes(state.room)) return -1;
    return idx;
  }

  function refreshVoiceCard(state) {
    const idx = voiceCardIndex(state);
    if (idx < 0 || ui.activeRoomId !== state.roomId) return;
    const key = state.roomId + ':' + idx;
    const status = ui.voiceJobs.get(state.message);
    const active = ui.playingVoice === state;
    syncVoiceCardDOM(key, active, active ? state.remainSec : state.durSec, status?.pending ? status.label : '');
    const host = document.querySelector('.line-media-card--voice[data-voice-key="' + key + '"] .line-voice-status');
    if (!host) return;
    const scroller = host.closest('.line-room-scroll');
    const atBottom = scroller && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 8;
    host.innerHTML = renderVoiceStatusHTML(state.message, idx);
    if (atBottom) scroller.scrollTop = scroller.scrollHeight;
  }

  function savedVoiceStatus(text, identity, result) {
    return { text, identity, readOnly: true, ready: true,
      notice: result.temporary ? '已生成，音檔只在本次開啟時保留。' : '已生成，可播放' };
  }

  // 只查目前畫面中各則語音的檔名。點播放才讀音檔，查詢本身不會觸發合成。
  function restoreVoiceStatus(room, message, durSec) {
    const previous = ui.voiceJobs.get(message);
    if (previous?.pending || message.voiceCuePending) return;
    const source = window.MaydayChatVoice.messageSource(room.id, message);
    if (!source) {
      if (previous?.identity) ui.voiceJobs.delete(message);
      return;
    }
    if (previous?.identity === source.identity && previous.text === message.text) return;
    const state = { room, roomId: room.id, message, text: message.text, durSec };
    const marker = { text: state.text, identity: source.identity, notice: '' };
    ui.voiceJobs.set(message, marker);
    window.MaydayChatVoice.checkClip(source).then(result => {
      if (!result || ui.voiceJobs.get(message) !== marker || voiceCardIndex(state) < 0) return;
      ui.voiceJobs.set(message, savedVoiceStatus(state.text, source.identity, result));
      refreshVoiceCard(state);
    }, err => {
      if (ui.voiceJobs.get(message) !== marker || voiceCardIndex(state) < 0) return;
      Object.assign(marker, { readOnly: true, retry: true, notice: err.message, detail: err.voiceDetail });
      refreshVoiceCard(state);
    });
  }

  function beginVoiceJob(state, regen = false) {
    const job = { pending: true, label: state.message.voiceCuePending ? '生成中' : '讀取中', text: state.text, regen };
    const previous = ui.voiceJobs.get(state.message);
    if (!regen && !state.edited && previous?.regen && previous.text === state.text) job.previous = previous;
    ui.voiceJobs.set(state.message, job);
    state.job = job;
    state.remainSec = null;
    refreshVoiceCard(state);
    return function () { markVoiceGenerating(state, job); };
  }

  function markVoiceGenerating(state, job) {
    if (ui.voiceJobs.get(state.message) !== job || job.started) return;
    job.label = '生成中';
    job.started = Date.now();
    refreshVoiceCard(state);
    if (!isChatDevModeOn()) return;
    job.timer = setInterval(function () {
      if (ui.activeRoomId !== state.roomId) return;
      const idx = voiceCardIndex(state);
      if (idx < 0) return;
      const el = document.querySelector('[data-voice-key="' + state.roomId + ':' + idx + '"] .line-voice-elapsed');
      if (el) el.textContent = Math.floor((Date.now() - job.started) / 1000);
    }, 1000);
  }

  function finishVoiceJob(state, result, err) {
    const job = state.job;
    clearInterval(job.timer);
    if (ui.voiceJobs.get(state.message) !== job) return;
    if (voiceCardIndex(state) < 0) {
      ui.voiceJobs.delete(state.message);
      if (ui.playingVoice === state) stopVoicePlayback();
      if (state.message.text !== state.text && state.roomId === ui.activeRoomId && ui.view === 'room') {
        updateRoomSurface(false);
      }
      return;
    }
    const identity = window.MaydayChatVoice.messageSource(state.roomId, state.message)?.identity;
    if (err) {
      const prefix = state.edited ? '新原文已儲存，語音未完成。' :
        err.readFailed || err.missingClip ? '' : job.regen ? '重新生成失敗，原語音已保留。' : '生成失敗。';
      ui.voiceJobs.set(state.message, {
        text: state.text, identity, retry: true, regen: job.regen, cueRetry: !!state.message.voiceCuePending,
        readOnly: err.readFailed || err.missingClip, missingClip: err.missingClip,
        notice: prefix + window.MaydayChatVoice.errorText(err), detail: err.voiceDetail || (err.name !== 'Error' ? err.name : '')
      });
      if (ui.playingVoice === state) stopVoicePlayback();
      else refreshVoiceCard(state);
      return;
    }
    ui.voiceJobs.set(state.message, job.previous || savedVoiceStatus(state.text, identity, result));
    refreshVoiceCard(state);
    if (ui.playingVoice === state) playFishVoice(state, result);
  }

  function stopVoicePlayback() {
    if (voicePlayTimer) {
      clearInterval(voicePlayTimer);
      voicePlayTimer = null;
    }
    if (ui.playingVoice) {
      const prev = ui.playingVoice;
      ui.playingVoice = null;
      if (prev.audio) {
        prev.audio.pause();
        if (prev.url) URL.revokeObjectURL(prev.url);
      }
      refreshVoiceCard(prev);
    }
  }

  async function playFishVoice(state, result) {
    const audio = state.audio = new Audio();
    const current = () => ui.playingVoice === state;
    function fail(err) {
      if (!current()) return;
      const blocked = err.name === 'NotAllowedError';
      const previous = ui.voiceJobs.get(state.message);
      ui.voiceJobs.set(state.message, {
        ...previous, readOnly: true, ready: false,
        text: state.text, detail: err.name === 'Error' ? err.message : err.name,
        notice: (blocked ? '瀏覽器暫停了播放。' : '播放失敗。') +
          '再點 ▶ 播放。' + (result.temporary ? '音檔只在本次開啟時保留。' : '')
      });
      stopVoicePlayback();
    }
    audio.onended = () => { if (current()) stopVoicePlayback(); };
    audio.onerror = () => fail(new Error('無法播放這段音檔，仍可查看文字。'));
    audio.onplaying = function () {
      if (!current()) return;
      state.remainSec = state.durSec;
      audio.ontimeupdate();
    };
    audio.ontimeupdate = function () {
      if (!current() || state.remainSec == null) return;
      const duration = Number.isFinite(audio.duration) ? audio.duration : state.durSec;
      state.durSec = Math.max(1, Math.ceil(duration));
      state.remainSec = Math.max(1, Math.ceil(duration - audio.currentTime));
      syncVoiceCardDOM(state.key, true, state.remainSec);
    };
    state.remainSec = null;
    syncVoiceCardDOM(state.key, true, null);
    try {
      audio.src = state.url = URL.createObjectURL(result.blob);
      await audio.play();
    } catch (err) { fail(err); }
  }

  async function submitMedia(mc) {
    if (!mc || mc.phase || ui.activeRoomId !== mc.roomId) return;
    if (!mc.text.trim()) {
      mc.notice = '請先填寫要讓對方讀到的文字。';
      updateRoomOverlays();
      document.getElementById('chat-media-compose-input')?.focus();
      return;
    }
    if (!mc.blob) return sendMediaMessage(mc.roomId, mc.kind, mc.text);
    mc.phase = 'saving';
    mc.notice = '正在儲存原聲…';
    updateRoomOverlays();
    let id;
    try { id = await window.MaydayRecording.save(mc.blob); }
    catch {
      mc.phase = '';
      mc.notice = '原聲儲存失敗，尚未送出。請確認瀏覽器儲存空間後再試。';
      if (ui.mediaCompose === mc) updateRoomOverlays();
      return;
    }
    if (ui.mediaCompose === mc && ui.activeRoomId === mc.roomId && ui.view === 'room') {
      sendMediaMessage(mc.roomId, mc.kind, mc.text, {id, duration:mc.duration});
      if (!ui.mediaCompose) {
        window.MaydayRecording.cancel(mc);
        return;
      }
      mc.phase = '';
      mc.notice = '目前無法送出，請稍後再試。';
      updateRoomOverlays();
    }
    window.MaydayRecording.remove(id);
  }

  async function toggleVoicePlayback(roomId, msgIdx, durSec, allowMissing = false) {
    const key = roomId + ':' + msgIdx;
    const sec = Math.min(59, Math.max(1, Math.round(Number(durSec) || 3)));
    const room = ROOMS.find(r => r.id === roomId);
    const message = room?.messages[msgIdx];
    if (!message || message.recalled || message.mediaType !== 'voice' || ui.voiceJobs.get(message)?.pending) return;
    if (ui.playingVoice && ui.playingVoice.key === key) {
      stopVoicePlayback();
      return;
    }
    stopVoicePlayback();
    ui.playingVoice = { key, room, roomId, message, text: message.text, index: msgIdx, durSec: sec, remainSec: sec };
    const state = ui.playingVoice;
    if (message.from === 'me' && message.recordingId) {
      const blob = await window.MaydayRecording.read(message.recordingId).catch(() => null);
      if (ui.playingVoice !== state) return;
      if (blob) return playFishVoice(state, {blob});
      stopVoicePlayback();
      showCalendarToast('這台裝置找不到原聲，仍可查看轉文字。', 'dismiss-cal-toast');
      return;
    }
    if (message.from === 'them' && message.text && window.MaydayChatVoice.enabled()) {
      const previous = ui.voiceJobs.get(message);
      const readOnly = previous?.readOnly && !(previous.missingClip && allowMissing);
      const onGenerating = beginVoiceJob(state);
      let result;
      try {
        if (message.voiceCuePending) {
          await arrangeVoiceCues(state, onGenerating);
          if (voiceCardIndex(state) < 0 || ui.voiceJobs.get(message) !== state.job) {
            finishVoiceJob(state);
            return;
          }
        }
        const clip = window.MaydayChatVoice.forMessage(roomId, message, onGenerating, readOnly);
        if (!clip) throw new Error('語音合成已關閉，未送出語音請求。');
        result = await clip;
      } catch (err) {
        finishVoiceJob(state, null, err);
        return;
      }
      finishVoiceJob(state, result);
      return;
    }
    syncVoiceCardDOM(key, true, sec);
    voicePlayTimer = setInterval(function () {
      if (!ui.playingVoice || ui.playingVoice.key !== key) {
        stopVoicePlayback();
        return;
      }
      ui.playingVoice.remainSec -= 1;
      if (ui.playingVoice.remainSec <= 0) {
        stopVoicePlayback();
      } else {
        syncVoiceCardDOM(key, true, ui.playingVoice.remainSec);
      }
    }, 1000);
  }

  function isChatDevModeOn() {
    try { return localStorage.getItem('mayday_sim_dev_mode_v1') === '1'; } catch (e) { return false; }
  }

  function openStatusSandboxView() {
    if (!isChatDevModeOn()) return;
    const simMs = Date.now();
    const store = {};
    ui.menuOpen = false;
    ui.menuPage = 'main';
    ui.selectedMsg = null;
    ui.msgEditor = null;
    ui.voiceInspect = null;
    ui.directorModal = null;
    ui.quickMem = null;
    ui.statusSandbox = {
      simMs: simMs,
      store: store,
      selectedId: '',
      collapsed: false,
      snapshot: simulateStatusSandbox(simMs, store, { resetAll: true })
    };
    ui.view = 'status-sandbox';
    render(false);
  }

  function refreshStatusSandbox(opts) {
    const sb = ui.statusSandbox;
    if (!sb) return;
    sb.snapshot = simulateStatusSandbox(sb.simMs, sb.store, opts || null);
    render(false);
  }

  function patchStatusSandboxLiveDOM() {
    const hostEl = document.getElementById('chat-main');
    if (!hostEl || !hostEl.classList.contains('line-chat-shell--sandbox')) {
      render(false);
      return;
    }
    const tmp = document.createElement('div');
    tmp.innerHTML = renderStatusSandbox();
    const nextMain = tmp.firstElementChild;
    if (!nextMain) return;
    ['.line-list-overview', '.line-chat-list.is-sandbox-fake', '.line-sandbox-meta'].forEach(function (sel) {
      const cur = hostEl.querySelector(sel);
      const nxt = nextMain.querySelector(sel);
      if (cur && nxt) cur.innerHTML = nxt.innerHTML;
    });
    const curReadout = hostEl.querySelector('#sandbox-time-readout');
    const nxtReadout = nextMain.querySelector('#sandbox-time-readout');
    if (curReadout && nxtReadout) curReadout.textContent = nxtReadout.textContent;
    const curDetail = hostEl.querySelector('.line-sandbox-detail');
    const nxtDetail = nextMain.querySelector('.line-sandbox-detail');
    if (curDetail && nxtDetail) curDetail.innerHTML = nxtDetail.innerHTML;
  }

  function getInspectableVoiceMsg(roomId, msgIdx) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const idx = Number(msgIdx);
    if (!room || !Array.isArray(room.messages) || !isFinite(idx) || idx < 0 || idx >= room.messages.length) return null;
    const msg = room.messages[idx];
    if (!msg || msg.from !== 'them' || msg.mediaType !== 'voice' || msg.recalled) return null;
    if (!MEMBERS[msg.senderId || room.id]) return null;
    return { room: room, msg: msg, idx: idx };
  }

  async function regenerateVoiceMessage(roomId, msgIdx, editedRawText) {
    if (!isChatDevModeOn()) return false;
    if (!canWriteChat() || flows[roomId]?.reroll?.edit) return false;
    const found = getInspectableVoiceMsg(roomId, msgIdx);
    if (!found) return false;
    const { room, msg } = found;
    let idx = found.idx;
    if (ui.voiceJobs.get(msg)?.pending) {
      showCalendarToast('這則語音還在生成中，請稍候。', 'dismiss-cal-toast');
      return false;
    }
    const isEdit = typeof editedRawText === 'string';
    if (!isEdit && msg.voiceCuePending) {
      updateRoomOverlays();
      return toggleVoicePlayback(roomId, idx, msg.duration);
    }
    let nextText = msg.text;
    let nextCues = Array.isArray(msg.voiceCues) ? msg.voiceCues : [];
    let nextSpoken = window.MaydayChatVoice.speechText(msg);
    if (isEdit) {
      const parsed = window.MaydayChatVoice.splitCues(editedRawText);
      if (!parsed.text) {
        showCalendarToast('語音內容不能為空', 'dismiss-cal-toast');
        return false;
      }
      nextText = parsed.text;
      nextCues = parsed.cues;
      nextSpoken = window.MaydayChatVoice.speechText({ text: nextText, voiceCues: nextCues });
    }
    const check = window.MaydayChatVoice.canSynthesize(roomId, msg);
    if (!isEdit && !check.ok) {
      showCalendarToast(check.reason, 'dismiss-cal-toast');
      return false;
    }
    const oldTake = msg.voiceTake || '';
    const oldSpoken = window.MaydayChatVoice.speechText(msg);
    ui.voiceInspect = null;
    updateRoomOverlays();
    stopVoicePlayback();
    if (isEdit) {
      // 先把新原文配到獨立的錄音版本。即使只改語氣或中途重開，也不會播到舊音檔。
      msg.voiceTake = window.MaydayChatVoice.makeVoiceTakeId();
      delete msg.voiceCuePending;
      msg.text = nextText;
      if (nextCues.length) msg.voiceCues = nextCues;
      else delete msg.voiceCues;
      msg.duration = Math.min(59, Math.max(2, Math.round(nextText.length / 3.8) + 1));
      const nextQuote = trimQuoteSnippet('［語音］' + nextText, 60);
      room.messages.forEach(function (m) {
        if (m && m.replyTo && m.replyTo.msgIdx === idx) m.replyTo.text = nextQuote;
      });
      if (ui.replyTo && ui.replyTo.roomId === room.id && ui.replyTo.msgIdx === idx) {
        ui.replyTo.text = nextQuote;
      }
      if (idx === room.messages.length - 1) refreshRoomPreview(room);
      if (!saveRooms()) {
        updateRoomSurface(false);
        return false;
      }
    }
    const key = roomId + ':' + idx;
    const durSec = Math.min(59, Math.max(1, Math.round(Number(msg.duration) || (Math.round(String(msg.text || '').length / 3.8) + 1))));
    const state = { key, room, roomId, message: msg, text: msg.text, index: idx, durSec, remainSec: null, edited: isEdit };
    ui.playingVoice = state;
    const onGenerating = beginVoiceJob(state, !isEdit);
    if (isEdit && ui.view === 'room' && ui.activeRoomId === roomId) updateRoomSurface(false);
    let result;
    try {
      result = await window.MaydayChatVoice.regenerateForMessage(roomId, msg, {
        spokenText: nextSpoken, onGenerating, take: isEdit ? msg.voiceTake : undefined
      });
    } catch (err) {
      finishVoiceJob(state, null, err);
      return false;
    }
    idx = voiceCardIndex(state);
    if (idx < 0) {
      window.MaydayChatVoice.deleteTakeClip(roomId, msg, result.take, nextSpoken);
      finishVoiceJob(state, result);
      return false;
    }
    state.index = idx;
    state.key = roomId + ':' + idx;
    if (!isEdit) msg.voiceTake = result.take;
    const saved = isEdit || saveRooms();
    if (saved && oldTake) window.MaydayChatVoice.deleteTakeClip(roomId, msg, oldTake, oldSpoken);
    finishVoiceJob(state, result);
    return true;
  }

  function extractSingleReactionEmoji(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const seg = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
      const iter = seg.segment(clean)[Symbol.iterator]();
      const first = iter.next();
      if (first && first.value && first.value.segment) {
        return first.value.segment.slice(0, 12);
      }
    }
    return Array.from(clean).slice(0, 4).join('').slice(0, 12);
  }

  function togglePlayerReaction(roomId, msgIdx, rawEmoji) {
    if (!canWriteChat() || getFlow(roomId).reroll?.edit) return;
    const emoji = extractSingleReactionEmoji(rawEmoji);
    if (!emoji || !roomId || !isFinite(msgIdx) || msgIdx < 0) return;
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    if (!room || !Array.isArray(room.messages) || !room.messages[msgIdx]) return;
    const msg = room.messages[msgIdx];
    if (!msg.reactions || typeof msg.reactions !== 'object') msg.reactions = {};
    if (msg.reactions.me === emoji) {
      delete msg.reactions.me;
      if (!Object.keys(msg.reactions).length) delete msg.reactions;
    } else {
      msg.reactions.me = emoji;
      ui.lastReactedKey = roomId + ':' + msgIdx;
    }
    ui.selectedMsg = null;
    ui.customReactOpen = false;
    ui.reactDetail = null;
    saveRooms();
    updateRoomOverlays();
  }

  function clearRoomOpenMediaCards(roomId) {
    const prefix = roomId + ':';
    Object.keys(ui.openMediaCards || {}).forEach(function (k) {
      if (k.indexOf(prefix) === 0) delete ui.openMediaCards[k];
    });
  }

  function refreshRoomPreview(room) {
    if (!room) return;
    const msgs = Array.isArray(room.messages) ? room.messages : [];
    const lastMsg = msgs[msgs.length - 1];
    if (!lastMsg) {
      room.preview = '尚無訊息';
      return;
    }
    if (lastMsg.recalled) {
      room.preview = (lastMsg.from === 'me' ? '你' : memberDisplayName(lastMsg.senderId || room.id)) + '收回了一則訊息';
    } else if (lastMsg.from === 'scene') {
      room.preview = '（過場）' + String(lastMsg.text || '');
    } else if (lastMsg.from === 'call') {
      room.preview = '［' + String(lastMsg.text || '語音通話') + '］';
    } else {
      const body = lastMsg.media
        ? (lastMsg.media.type === 'voice' ? '[語音訊息]' : '[照片]')
        : String(lastMsg.text || '');
      room.preview = (room.isGroup && lastMsg.from !== 'me')
        ? (memberDisplayName(lastMsg.senderId) + '：' + body)
        : body;
    }
    if (lastMsg.time) room.time = lastMsg.time;
  }

  // 只有按下生成才分析一般編輯過的台詞。先存好結果，音檔生成失敗時就能直接重試合成。
  async function arrangeVoiceCues(state, onGenerating) {
    const { room, message: msg, job } = state;
    const check = window.MaydayChatVoice.canSynthesize(room.id, msg);
    if (!check.ok) throw new Error(check.reason);
    if (!isProfileReady(apiState.active)) throw new Error('請先設定聊天室的文字 AI。');
    const storageError = '請先處理聊天室的儲存提醒。';
    if (!canWriteChat()) throw new Error(storageError);
    const messages = buildVoiceEditMessages(room, state.index, msg.voiceCuePending.tones);
    onGenerating();
    const controller = job.controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    let result;
    try {
      result = await connection.callLLM(messages, null, null, apiState.active, controller.signal, {kind:'voice',title:memberDisplayName(msg.senderId || room.id)+' · 語音語氣調整',parent:window.MaydayDiagnostics.links.get(msg)});
    } catch (err) {
      throw new Error(controller.signal.aborted ? '調整語氣逾時，已保留你的文字。' :
        '調整語氣失敗' + (err?.httpStatus ? '（' + err.httpStatus + '）' : '') + '，已保留你的文字。');
    } finally {
      clearTimeout(timer);
      delete job.controller;
    }
    if (ui.voiceJobs.get(msg) !== job || voiceCardIndex(state) < 0) return;
    const cues = window.MaydayChatVoice.editedVoiceCues(result.content, state.text);
    if (!cues) throw new Error('AI 回傳的台詞或標籤不符，已保留你的文字。');
    if (!canWriteChat()) throw new Error(storageError);
    if (cues.length) msg.voiceCues = cues;
    delete msg.voiceCuePending;
    if (!saveRooms()) throw new Error(storageError);
  }

  let testVoiceBusy = false;
  async function runTestVoiceCard() {
    if (testVoiceBusy) return;
    const memberEl = document.getElementById('voice-test-member');
    const relEl = document.getElementById('voice-test-rel');
    const hintEl = document.getElementById('voice-test-hint');
    const statusEl = document.getElementById('voice-test-status');
    const btnEl = document.querySelector('[data-act="test-voice-card"]');
    const charId = (memberEl && memberEl.value && MEMBERS[memberEl.value]) ? memberEl.value : 'char_ashin';
    const relStatus = (relEl && relEl.value) ? relEl.value : '交往中';
    const promptHint = hintEl ? String(hintEl.value || '').trim() : '';
    const testRoom = ROOMS.find(function (r) { return r && (r.isTest || r.id === 'room_test'); });
    if (!testRoom) return;
    if (!isProfileReady(apiState.active)) {
      if (statusEl) statusEl.textContent = '請先到「API 設定」完成文字 AI 設定。';
      return;
    }
    testVoiceBusy = true;
    if (btnEl) btnEl.disabled = true;
    if (statusEl) statusEl.textContent = '正在請 ' + MEMBERS[charId].name + '（' + relStatus + '）錄語音…';
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 45000);
    try {
      const messages = buildTestVoiceMessages(charId, relStatus, promptHint);
      const result = await connection.callLLM(
        messages, null, null, apiState.active, controller.signal,
        { kind: 'voice', title: MEMBERS[charId].name + ' · 語音測試（' + relStatus + '）' }
      );
      const parsed = parseChatResponse(result && result.content, charId, false);
      const list = (parsed && Array.isArray(parsed.bubbles)) ? parsed.bubbles : [];
      const picked = list.find(function (m) { return m && m.mediaType === 'voice' && String(m.text || '').trim(); })
        || list.find(function (m) { return m && String(m.text || '').trim(); });
      let text = picked ? String(picked.text || '').trim() : '';
      let cues = (picked && Array.isArray(picked.voiceCues) && picked.voiceCues.length) ? picked.voiceCues : null;
      if (text && !cues && window.MaydayChatVoice && typeof window.MaydayChatVoice.splitCues === 'function') {
        const split = window.MaydayChatVoice.splitCues(text);
        if (split && split.text) {
          text = split.text;
          if (split.cues && split.cues.length) cues = split.cues;
        }
      }
      if (!text) {
        if (statusEl) statusEl.textContent = '沒有收到語音內容，請再試一次。';
        return;
      }
      const nowTs = Date.now();
      const voiceMsg = {
        from: 'them',
        senderId: charId,
        mediaType: 'voice',
        text: text,
        time: formatTimeOf(new Date(nowTs)),
        ts: nowTs,
        testVoiceRel: relStatus
      };
      if (cues && cues.length) voiceMsg.voiceCues = cues;
      if (picked && picked.duration) voiceMsg.duration = picked.duration;
      if (!Array.isArray(testRoom.messages)) testRoom.messages = [];
      testRoom.messages.push(voiceMsg);
      testRoom.lastActivityAt = nowTs;
      updateRoomPreview(testRoom);
      saveRooms();
      ui.menuOpen = false;
      render(true);
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = controller.signal.aborted
          ? '生成語音逾時，請再試一次。'
          : ('生成失敗' + (err && err.httpStatus ? '（' + err.httpStatus + '）' : '') + '，請稍後再試。');
      }
    } finally {
      clearTimeout(timer);
      testVoiceBusy = false;
      if (btnEl) btnEl.disabled = false;
    }
  }

  function applySaveMsgEditor() {
    if (!canWriteChat() || flows[ui.activeRoomId]?.reroll?.edit) return;
    const me = ui.msgEditor;
    if (!me) return;
    const text = String(me.text || '').trim();
    if (!text) return;
    const room = ROOMS.find(function (r) { return r.id === me.roomId; });
    const mIdx = Number(me.msgIdx);
    if (!room || !Array.isArray(room.messages) || !isFinite(mIdx) || mIdx < 0 || mIdx >= room.messages.length) {
      ui.msgEditor = null;
      updateRoomOverlays();
      return;
    }
    const msg = room.messages[mIdx];
    if (!msg || msg.recalled) {
      ui.msgEditor = null;
      updateRoomOverlays();
      return;
    }
    const memberVoice = msg.from === 'them' && msg.mediaType === 'voice' && MEMBERS[msg.senderId || room.id];
    if (memberVoice) {
      if (text === msg.text) {
        ui.msgEditor = null;
        updateRoomOverlays();
        return;
      }
      const active = ui.voiceJobs.get(msg);
      if (active?.pending && !active.controller) {
        showCalendarToast('請等這則語音生成完再儲存。', 'dismiss-cal-toast');
        return;
      }
      active?.controller?.abort();
      if (ui.playingVoice?.message === msg) stopVoicePlayback();
      ui.voiceJobs.delete(msg);
      // 只留先前的語氣種類供參考，避免將被替換的台詞或舊停頓位置寫回存檔。
      if (!msg.voiceCuePending) {
        const cues = Array.isArray(msg.voiceCues) ? msg.voiceCues : [];
        const tones = cues.filter(c => c && !c.close).map(c => c.name || c.tag).filter(Boolean);
        msg.voiceCuePending = { tones: [...new Set(tones)] };
      }
      delete msg.voiceCues;
      msg.voiceTake = window.MaydayChatVoice.makeVoiceTakeId();
      msg.duration = Math.min(59, Math.max(2, Math.round(text.length / 3.8) + 1));
    }
    msg.text = text;
    const mediaTag = memberVoice ? '［語音］' : msg.media ? (msg.media.type === 'voice' ? '[語音] ' : '[照片] ') : '';
    const nextQuote = trimQuoteSnippet(mediaTag + text, 60);
    room.messages.forEach(function (m) {
      if (m && m.replyTo && m.replyTo.msgIdx === mIdx) {
        m.replyTo.text = nextQuote;
      }
    });
    if (ui.replyTo && ui.replyTo.roomId === room.id && ui.replyTo.msgIdx === mIdx) {
      ui.replyTo.text = nextQuote;
    }
    if (mIdx === room.messages.length - 1) refreshRoomPreview(room);
    ui.msgEditor = null;
    const saved = saveRooms();
    updateRoomSurface(false);
    if (!saved) return;
    showCalendarToast(msg.mediaType === 'voice' || msg.media?.type === 'voice' ? '已修改這則語音' : '已修改這則訊息', 'dismiss-cal-toast');
  }

  function applyInsertMsgBelow() {
    if (!canWriteChat() || flows[ui.activeRoomId]?.reroll?.edit) return;
    const me = ui.msgEditor;
    if (!me) return;
    const text = String(me.text || '').trim();
    if (!text) return;
    const room = ROOMS.find(function (r) { return r.id === me.roomId; });
    const mIdx = Number(me.msgIdx);
    if (!room || !Array.isArray(room.messages) || !isFinite(mIdx) || mIdx < 0 || mIdx >= room.messages.length) {
      ui.msgEditor = null;
      updateRoomOverlays();
      return;
    }
    const anchor = room.messages[mIdx];
    const insertIdx = mIdx + 1;
    const newMsg = {
      from: me.insertFrom === 'me' ? 'me' : 'them',
      text: text,
      time: (anchor && anchor.time) || formatTimeOf(new Date()),
      ts: (anchor && typeof anchor.ts === 'number') ? anchor.ts : Date.now()
    };
    if (newMsg.from === 'them' && room.isGroup) {
      newMsg.senderId = (me.insertSenderId && MEMBERS[me.insertSenderId]) ? me.insertSenderId : MEMBER_IDS[0];
    }
    if (newMsg.from === 'me') {
      if (room.isGroup) {
        newMsg.readCount = MEMBER_IDS.length;
        newMsg.readText = '已讀 ' + MEMBER_IDS.length;
      } else {
        newMsg.read = true;
      }
    }
    room.messages.splice(insertIdx, 0, newMsg);
    room.messages.forEach(function (m, idx) {
      if (idx === insertIdx || !m || !m.replyTo || typeof m.replyTo.msgIdx !== 'number') return;
      if (m.replyTo.msgIdx >= insertIdx) m.replyTo.msgIdx += 1;
    });
    if (ui.replyTo && ui.replyTo.roomId === room.id && ui.replyTo.msgIdx >= insertIdx) {
      ui.replyTo.msgIdx += 1;
    }
    if (!room.isTest) {
      const mem = getRoomMemory(room.id);
      if (mem && typeof mem.summarizedCount === 'number' && insertIdx <= mem.summarizedCount) {
        mem.summarizedCount += 1;
        saveChatMemory();
      }
    }
    clearRoomOpenMediaCards(room.id);
    if (insertIdx === room.messages.length - 1) refreshRoomPreview(room);
    ui.msgEditor = null;
    saveRooms();
    updateRoomSurface(false);
    showCalendarToast('已在下方插入一則訊息', 'dismiss-cal-toast');
  }

  function applyInsertSceneCard(triggerReply) {
    if (!canWriteChat() || flows[ui.activeRoomId]?.reroll?.edit) return;
    const dm = ui.directorModal;
    if (!dm) return;
    const text = String(dm.sceneText || '').trim();
    if (!text) return;
    const room = ROOMS.find(function (r) { return r.id === dm.roomId; });
    if (!room) {
      ui.directorModal = null;
      updateRoomOverlays();
      return;
    }
    const nowTs = Date.now();
    const nowText = formatTimeOf(new Date(nowTs));
    if (!Array.isArray(room.messages)) room.messages = [];
    room.messages.push({
      from: 'scene',
      text: text,
      time: nowText,
      ts: nowTs
    });
    room.preview = '（過場）' + text;
    room.time = nowText;
    room.lastActivityAt = nowTs;
    room.unread = 0;
    ui.directorModal = null;
    ui.selectedMsg = null;
    ui.errorText = '';
    saveRooms();
    updateRoomSurface(true);
    if (triggerReply) {
      const flow = getFlow(room.id);
      if (flow) {
        const mySeq = ++flow.turnSeq;
        flow.debouncing = false;
        dispatchRoomReply(room.id, mySeq);
      }
    } else {
      showCalendarToast('已插入場景過場', 'dismiss-cal-toast');
    }
  }

  function applySaveRoomAiNote() {
    if (!canWriteChat() || flows[ui.activeRoomId]?.reroll?.edit) return;
    const dm = ui.directorModal;
    if (!dm) return;
    const room = ROOMS.find(function (r) { return r.id === dm.roomId; });
    if (!room) {
      ui.directorModal = null;
      updateRoomOverlays();
      return;
    }
    const text = String(dm.noteText || '').trim();
    if (text) {
      room.aiNote = {
        text: text,
        scope: dm.noteScope === 'persist' ? 'persist' : 'next'
      };
    } else {
      delete room.aiNote;
    }
    ui.directorModal = null;
    if (saveRooms()) {
      showCalendarToast(!text ? '已清除「告訴 AI」' : room.aiNote.scope === 'persist' ?
        '已儲存「告訴 AI」（持續生效）' : '已儲存「告訴 AI」（僅下一輪）', 'dismiss-cal-toast');
    }
    updateRoomOverlays();
  }

  let singleTapTimer = null;
  let lastBubbleTap = { idx: -1, time: 0 };

  function selectRoomBubble(bubbleEl) {
    if (!bubbleEl || ui.view !== 'room' || !ui.activeRoomId) return;
    const idx = Number(bubbleEl.dataset.bubbleIdx);
    if (!isFinite(idx) || idx < 0) return;
    ui.reactDetail = null;
    if (ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId && ui.selectedMsg.msgIdx === idx) {
      ui.selectedMsg = null;
      ui.customReactOpen = false;
    } else {
      ui.selectedMsg = { roomId: ui.activeRoomId, msgIdx: idx };
      ui.customReactOpen = false;
    }
    updateRoomOverlays();
  }

  let longPressTimer = null;
  let longPressTriggered = false;
  document.addEventListener('touchstart', function (e) {
    if (!isChatEventTarget(e.target)) return;
    const bubble = e.target && e.target.closest ? e.target.closest('.line-bubble[data-bubble-idx]') : null;
    if (!bubble || e.target.closest('.line-bubble-quote')) return;
    longPressTriggered = false;
    if (longPressTimer) clearTimeout(longPressTimer);
    longPressTimer = setTimeout(function () {
      longPressTriggered = true;
      const idx = Number(bubble.dataset.bubbleIdx);
      if (ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId && ui.selectedMsg.msgIdx === idx) return;
      selectRoomBubble(bubble);
    }, 420);
  }, { passive: true });
  document.addEventListener('touchmove', function () {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
  }, { passive: true });
  document.addEventListener('touchend', function () {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
  }, { passive: true });

  document.addEventListener('contextmenu', function (e) {
    if (!isChatEventTarget(e.target)) return;
    const bubble = e.target && e.target.closest ? e.target.closest('.line-bubble[data-bubble-idx]') : null;
    if (!bubble || e.target.closest('.line-bubble-quote')) return;
    e.preventDefault();
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
    longPressTriggered = true;
    const idx = Number(bubble.dataset.bubbleIdx);
    if (ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId && ui.selectedMsg.msgIdx === idx) return;
    ui.reactDetail = null;
    ui.selectedMsg = { roomId: ui.activeRoomId, msgIdx: idx };
    ui.customReactOpen = false;
    updateRoomOverlays();
  });

  document.addEventListener('click', function (e) {
    const inNotifyBanner = Boolean(e.target && e.target.closest && e.target.closest('#chat-dm-notify-banner'));
    if (!inNotifyBanner && !isChatEventTarget(e.target)) return;
    if (e.target.closest('.line-voice-status details')) return;
    const btn = e.target.closest('[data-act]');
    if (!btn) {
      const bubble = e.target.closest('.line-bubble[data-bubble-idx]');
      if (bubble && ui.view === 'room') {
        if (longPressTriggered) {
          longPressTriggered = false;
          return;
        }
        const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
        if (sel) return;
        const bIdx = Number(bubble.dataset.bubbleIdx);
        const nowTap = Date.now();
        if (lastBubbleTap.idx === bIdx && (nowTap - lastBubbleTap.time) <= 280) {
          if (singleTapTimer) { clearTimeout(singleTapTimer); singleTapTimer = null; }
          lastBubbleTap = { idx: -1, time: 0 };
          togglePlayerReaction(ui.activeRoomId, bIdx, '❤️');
          return;
        }
        lastBubbleTap = { idx: bIdx, time: nowTap };
        if (singleTapTimer) clearTimeout(singleTapTimer);
        singleTapTimer = setTimeout(function () {
          singleTapTimer = null;
          selectRoomBubble(bubble);
        }, 230);
        return;
      }
      if ((ui.selectedMsg || ui.reactDetail) && !e.target.closest('.line-bubble-popover') && !e.target.closest('.line-bubble-reactions')) {
        ui.selectedMsg = null;
        ui.customReactOpen = false;
        ui.reactDetail = null;
        updateRoomOverlays();
      }
      if (ui.memMenuKey && !e.target.closest('.line-mem-more-wrap')) {
        ui.memMenuKey = '';
        render(false);
      }
      if (ui.savesMenuId && !e.target.closest('.line-mem-more-wrap')) {
        ui.savesMenuId = '';
        render(false);
      }
      return;
    }
    const act = btn.dataset.act;
    if (callMod && callMod.isActive() && callMod.handleAction(act)) return;
    if (act === 'reload-chat-storage') { location.reload(); return; }
    if (act === 'chat-backups') { window.MaydayMainHost?.openChatBackups(); return; }
    if (act === 'recover-chat') { recoverChat(); return; }
    if (act === 'emergency-chat-backup') {
      try { downloadEmergencyChat(); }
      catch (err) {
        const hint = document.querySelector('#chat-save-alert span');
        if (hint) hint.textContent = '備份下載失敗，請保留此頁並重試。';
      }
      return;
    }
    if (flows[ui.activeRoomId]?.reroll?.edit && act === 'cancel-edit-msg') {
      cancelPendingEdit();
      return;
    }
    const changesMessage = ['send-msg', 'retry-send', 'retry-reroll', 'reroll-msg', 'start-edit-msg', 'start-reply',
      'open-msg-editor', 'save-msg-editor', 'retry-voice-cues', 'insert-msg-below', 'request-delete-msg', 'recall-msg', 'apply-confirm-action',
      'reset-room', 'clear-room-ai-note', 'submit-media-compose', 'pick-sticker', 'open-director-modal', 'open-media-compose',
      'edit-voice-tags', 'switch-voice-edit', 'submit-voice-edit', 'regen-voice-audio', ...(callMod?.changesMessage || [])];
    if (changesMessage.includes(act) && (!canWriteChat() || flows[ui.activeRoomId]?.reroll?.edit)) return;
    if (chatPaused() && !['back-list', 'back-home', 'close-menu', 'cancel-confirm-action', 'cancel-msg-editor',
      'cancel-voice-inspect', 'cancel-director-modal', 'cancel-media-compose', ...(callMod?.allowedWhilePaused || []),
      'close-msg-actions', 'dismiss-dm-notify',
      'open-status-sandbox', 'close-status-sandbox', 'sandbox-select-member', 'sandbox-reroll-all', 'sandbox-reroll-one',
      'sandbox-shift-min', 'sandbox-set-hm', 'sandbox-next-day', 'sandbox-rand-day', 'sandbox-reset-now', 'sandbox-toggle-collapse'].includes(act)) return;
    if (callMod?.roomAction(act, btn)) return;
    if (act === 'choose-wallpaper') {
      document.getElementById('chat-wallpaper-file').click();
      return;
    }
    if (act === 'reset-glass') {
      applyChatGlass(glassDefaults);
      saveChatGlass();
      render(false);
      return;
    }
    if (act === 'reset-wallpaper') {
      updateWallpaper('reset');
      return;
    }
    if (act === 'open-main-story' && isEmbedded && window.MaydayMainHost?.openStory) {
      closeChat();
      window.MaydayMainHost.openStory(btn, e);
      return;
    }
    if (act === 'back-home' && isEmbedded && window.MaydayMainHost?.openHome) {
      e.preventDefault();
      closeChat();
      window.MaydayMainHost.openHome();
      return;
    }
    if (act === 'open-main-settings' && isEmbedded && window.MaydayMainHost?.openSettingsFromChat) {
      e.preventDefault();
      closeChat();
      window.MaydayMainHost.openSettingsFromChat('menu');
      return;
    }
    if (act === 'open-main-api') {
      e.preventDefault();
      if (isEmbedded && window.MaydayMainHost?.openSettingsFromChat) {
        closeChat();
        window.MaydayMainHost.openSettingsFromChat('api');
      } else {
        location.href = 'index.html#settings-from-chat';
      }
      return;
    }
    const groupTest = act === 'test-proactive-group';
    if (groupTest || act === 'open-room' || act === 'open-room-at') {
      const id = groupTest ? 'group_mayday' : btn.dataset.id || '';
      if (groupTest) {
        document.getElementById('group-simulation').textContent = '';
        const reason = groupTestBlockReason(id);
        if (reason) {
          document.getElementById('group-test-status').textContent = reason;
          return;
        }
      }
      if (MEMBERS[id]) stopGroupTest();
      const targetIdx = act === 'open-room-at' ? Number(btn.dataset.msgIdx) : -1;
      ui.view = 'room';
      ui.activeRoomId = id;
      ui.menuOpen = false;
      ui.menuPage = 'main';
      ui.confirmClearMem = false;
      ui.errorText = '';
      ui.roomSearchOpen = false;
      ui.roomSearchQuery = '';
      ui.roomSearchMatchIdx = 0;
      ui.selectedMsg = null;
      ui.callRecordModal = null;
      ui.msgEditor = null;
      ui.voiceInspect = null;
      ui.directorModal = null;
      ui.quickMem = null;
      const room = ROOMS.find(function (r) { return r.id === id; });
      if (room && room.unread) {
        room.unread = 0;
        saveRooms();
      }
      if (!groupTest) {
        loadChatProfiles();
        loadApiSettings();
      }
      if (act === 'open-room-at' && isFinite(targetIdx) && targetIdx >= 0) {
        render(false);
        setTimeout(function () { scrollToMessageIndex(targetIdx, true); }, 40);
      } else {
        render(true);
      }
      if (groupTest) startGroupConversation(room);
      else if (room) maybeTriggerAutoMemory(room.id);
    } else if (act === 'open-dm-notify') {
      const id = btn.dataset.id || '';
      dismissDmNotification(true);
      if (id && MEMBERS[id]) {
        if (isEmbedded && !chatVisible) {
          openChat(id);
          return;
        }
        stopGroupTest();
        ui.view = 'room';
        ui.activeRoomId = id;
        ui.menuOpen = false;
        ui.menuPage = 'main';
        ui.confirmClearMem = false;
        ui.errorText = '';
        ui.roomSearchOpen = false;
        ui.roomSearchQuery = '';
        ui.roomSearchMatchIdx = 0;
        ui.selectedMsg = null;
        ui.msgEditor = null;
        ui.voiceInspect = null;
        ui.directorModal = null;
        ui.quickMem = null;
        const room = ROOMS.find(function (r) { return r.id === id; });
        if (room && room.unread) {
          room.unread = 0;
          saveRooms();
        }
        loadChatProfiles();
        loadApiSettings();
        render(true);
        if (room) maybeTriggerAutoMemory(room.id);
      }
    } else if (act === 'dismiss-dm-notify') {
      dismissDmNotification(false);
    } else if (act === 'clear-list-search') {
      ui.listSearch = '';
      const input = document.getElementById('chat-list-search');
      if (input) { input.value = ''; input.focus(); }
      const resultsEl = document.getElementById('chat-list-results');
      if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
      const clearBtn = document.getElementById('chat-list-search-clear');
      if (clearBtn) clearBtn.classList.add('is-hidden');
    } else if (act === 'toggle-room-search') {
      ui.roomSearchOpen = !ui.roomSearchOpen;
      if (!ui.roomSearchOpen) {
        ui.roomSearchQuery = '';
        ui.roomSearchMatchIdx = 0;
      }
      ui.selectedMsg = null;
      render(false);
      if (ui.roomSearchOpen) {
        const sInput = document.getElementById('chat-room-search-input');
        if (sInput) sInput.focus();
      }
    } else if (act === 'close-room-search') {
      ui.roomSearchOpen = false;
      ui.roomSearchQuery = '';
      ui.roomSearchMatchIdx = 0;
      render(false);
    } else if (act === 'room-search-prev' || act === 'room-search-next') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      const matches = room ? getRoomSearchMatches(room, ui.roomSearchQuery) : [];
      if (matches.length > 1) {
        ui.roomSearchMatchIdx = act === 'room-search-prev'
          ? (ui.roomSearchMatchIdx - 1 + matches.length) % matches.length
          : (ui.roomSearchMatchIdx + 1) % matches.length;
        updateRoomSearchView(true);
      }
    } else if (act === 'jump-to-msg') {
      const idx = Number(btn.dataset.msgIdx);
      if (isFinite(idx) && idx >= 0) scrollToMessageIndex(idx, true);
    } else if (act === 'close-msg-actions') {
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;
      updateRoomOverlays();
    } else if (act === 'toggle-react') {
      togglePlayerReaction(ui.activeRoomId, Number(btn.dataset.msgIdx), btn.dataset.emoji || '');
    } else if (act === 'toggle-custom-react') {
      ui.customReactOpen = !ui.customReactOpen;
      updateRoomOverlays();
      if (ui.customReactOpen) {
        const cInput = document.getElementById('chat-custom-react-input');
        if (cInput) cInput.focus();
      }
    } else if (act === 'submit-custom-react') {
      const cInput = document.getElementById('chat-custom-react-input');
      const val = cInput ? String(cInput.value || '').trim() : '';
      if (val) {
        togglePlayerReaction(ui.activeRoomId, Number(btn.dataset.msgIdx), val);
      }
    } else if (act === 'toggle-react-detail') {
      const mIdx = Number(btn.dataset.msgIdx);
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      if (ui.reactDetail && ui.reactDetail.roomId === ui.activeRoomId && ui.reactDetail.msgIdx === mIdx) {
        ui.reactDetail = null;
      } else if (isFinite(mIdx) && mIdx >= 0) {
        ui.reactDetail = { roomId: ui.activeRoomId, msgIdx: mIdx };
      }
      updateRoomOverlays();
    } else if (act === 'open-bubble-menu') {
      const mIdx = Number(btn.dataset.msgIdx);
      if (ui.view === 'room' && ui.activeRoomId && isFinite(mIdx) && mIdx >= 0) {
        ui.reactDetail = null;
        if (ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId && ui.selectedMsg.msgIdx === mIdx) {
          ui.selectedMsg = null;
          ui.customReactOpen = false;
        } else {
          ui.selectedMsg = { roomId: ui.activeRoomId, msgIdx: mIdx };
          ui.customReactOpen = false;
        }
        updateRoomOverlays();
      }
    } else if (act === 'start-reply') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      if (room && ui.selectedMsg && ui.selectedMsg.roomId === room.id) {
        const msg = room.messages && room.messages[ui.selectedMsg.msgIdx];
        if (msg) {
          const mediaTag = msg.mediaType === 'voice'
            ? '［語音］'
            : (msg.mediaType === 'photo' ? '［照片］' : '');
          ui.replyTo = {
            roomId: room.id,
            msgIdx: ui.selectedMsg.msgIdx,
            senderName: getMessageSenderLabel(room, msg),
            text: trimQuoteSnippet(mediaTag + (msg.text || ''), 60)
          };
        }
      }
      ui.editMsg = null;
      ui.selectedMsg = null;
      updateRoomOverlays();
      const input = document.getElementById('chat-input');
      if (input) input.focus();
    } else if (act === 'cancel-reply') {
      ui.replyTo = null;
      updateRoomOverlays();
    } else if (act === 'reroll-msg') {
      const mIdx = Number(btn.dataset.msgIdx);
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;
      rerollFromMessage(ui.activeRoomId, mIdx);
    } else if (act === 'start-edit-msg') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      const mIdx = Number(btn.dataset.msgIdx);
      if (room && Array.isArray(room.messages) && isFinite(mIdx) && mIdx >= 0 && mIdx < room.messages.length) {
        const msg = room.messages[mIdx];
        if (msg && msg.from === 'me' && !msg.recalled) {
          ui.replyTo = null;
          ui.editMsg = { roomId: room.id, msgIdx: mIdx, origText: String(msg.text || '') };
          ui.drafts[room.id] = String(msg.text || '');
          const input = document.getElementById('chat-input');
          if (input) {
            input.value = ui.drafts[room.id];
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
          }
          const sendBtn = document.getElementById('chat-send-btn');
          if (sendBtn) sendBtn.disabled = !ui.drafts[room.id].trim();
        }
      }
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;
      updateRoomOverlays();
    } else if (act === 'retry-voice-cues') {
      const found = getInspectableVoiceMsg(ui.activeRoomId, btn.dataset.msgIdx);
      const status = found && ui.voiceJobs.get(found.msg);
      if (status?.cueRetry && status.text === found.msg.text) {
        toggleVoicePlayback(found.room.id, found.idx, found.msg.duration);
      }
    } else if (act === 'play-voice-card') {
      const mIdx = Number(btn.dataset.msgIdx);
      const durSec = Number(btn.dataset.dur);
      if (ui.activeRoomId && isFinite(mIdx) && mIdx >= 0) {
        toggleVoicePlayback(ui.activeRoomId, mIdx, durSec, btn.dataset.generateMissing === 'yes');
      }
    } else if (act === 'toggle-media-card') {
      const mIdx = Number(btn.dataset.msgIdx);
      if (ui.activeRoomId && isFinite(mIdx) && mIdx >= 0) {
        const key = ui.activeRoomId + ':' + mIdx;
        const isOpen = !ui.openMediaCards[key];
        if (isOpen) ui.openMediaCards[key] = true;
        else delete ui.openMediaCards[key];
        const card = btn.closest('.line-media-card');
        if (card) {
          card.classList.toggle('is-open', isOpen);
          btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          const hint = btn.querySelector('.line-media-hint');
          if (hint) {
            hint.textContent = card.classList.contains('line-media-card--voice')
              ? (isOpen ? '收起' : '轉文字')
              : (isOpen ? '點此收起' : '點開查看畫面');
          }
          const wrap = card.querySelector('.line-media-reveal-wrap');
          if (wrap) wrap.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
        } else {
          updateRoomSurface(false);
        }
      }
    } else if (act === 'open-director-modal') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      if (room) {
        const mode = btn.dataset.mode === 'scene' ? 'scene' : 'note';
        const existingNote = (room.aiNote && typeof room.aiNote === 'object') ? room.aiNote : null;
        ui.selectedMsg = null;
        ui.customReactOpen = false;
        ui.reactDetail = null;
        ui.directorModal = {
          roomId: room.id,
          mode: mode,
          sceneText: '',
          noteText: existingNote ? String(existingNote.text || '') : '',
          noteScope: (existingNote && existingNote.scope === 'persist') ? 'persist' : 'next'
        };
        updateRoomOverlays();
      }
    } else if (act === 'set-director-mode') {
      if (ui.directorModal) {
        ui.directorModal.mode = btn.dataset.mode === 'note' ? 'note' : 'scene';
        updateRoomOverlays();
      }
    } else if (act === 'set-director-scope') {
      if (ui.directorModal) {
        ui.directorModal.noteScope = btn.dataset.scope === 'persist' ? 'persist' : 'next';
        updateRoomOverlays();
      }
    } else if (act === 'cancel-director-modal') {
      ui.directorModal = null;
      updateRoomOverlays();
    } else if (act === 'submit-scene-only') {
      applyInsertSceneCard(false);
    } else if (act === 'submit-scene-reply') {
      applyInsertSceneCard(true);
    } else if (act === 'save-room-ai-note') {
      applySaveRoomAiNote();
    } else if (act === 'clear-room-ai-note') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      if (room && room.aiNote) {
        delete room.aiNote;
        saveRooms();
      }
      ui.directorModal = null;
      updateRoomOverlays();
      showCalendarToast('已清除「告訴 AI」', 'dismiss-cal-toast');
    } else if (act === 'open-media-compose') {
      const kind = btn.dataset.kind === 'photo' ? 'photo' : 'voice';
      if (ui.activeRoomId) {
        ui.selectedMsg = null;
        ui.customReactOpen = false;
        ui.reactDetail = null;
        ui.mediaCompose = { roomId: ui.activeRoomId, kind: kind, text: '' };
        updateRoomOverlays();
        const mInput = document.getElementById('chat-media-compose-input');
        if (mInput && (kind !== 'voice' || !window.MaydayRecording.supported())) mInput.focus();
      }
    } else if (act === 'record-player-voice') {
      const mc = ui.mediaCompose;
      if (mc?.kind !== 'voice') return;
      if (mc.phase === 'recording') window.MaydayRecording.stop();
      else if (!mc.phase) {
        stopVoicePlayback();
        window.MaydayRecording.record(mc, updateRoomOverlays);
      }
    } else if (act === 'cancel-media-compose') {
      window.MaydayRecording.cancel(ui.mediaCompose);
      ui.mediaCompose = null;
      updateRoomOverlays();
    } else if (act === 'submit-media-compose') {
      submitMedia(ui.mediaCompose);
    } else if (act === 'cancel-confirm-action') {
      ui.confirmAction = null;
      updateRoomOverlays();
    } else if (act === 'apply-confirm-action') {
      const ca = ui.confirmAction;
      ui.confirmAction = null;
      updateRoomOverlays();
      if (ca && ca.type === 'reset-test-room' && ca.roomId === ui.activeRoomId) {
        resetRoom(ca.roomId);
      } else if (ca && ca.type === 'reroll') {
        rerollFromMessage(ca.roomId, ca.msgIdx, true);
      } else if (ca && ca.type === 'edit') {
        sendCurrentMessage(true);
      } else if (ca && ca.type === 'delete-msg') {
        const room = ROOMS.find(function (r) { return r.id === ca.roomId; });
        const mIdx = Number(ca.msgIdx);
        if (room && Array.isArray(room.messages) && isFinite(mIdx) && mIdx >= 0 && mIdx < room.messages.length) {
          const [removed] = room.messages.splice(mIdx, 1);
          room.messages.forEach(function (m) {
            if (!m || !m.replyTo || typeof m.replyTo.msgIdx !== 'number') return;
            if (m.replyTo.msgIdx === mIdx) m.replyTo.msgIdx = -1;
            else if (m.replyTo.msgIdx > mIdx) m.replyTo.msgIdx -= 1;
          });
          if (ui.replyTo && ui.replyTo.roomId === room.id) {
            if (ui.replyTo.msgIdx === mIdx) ui.replyTo = null;
            else if (ui.replyTo.msgIdx > mIdx) ui.replyTo.msgIdx -= 1;
          }
          if (!room.isTest) {
            const mem = getRoomMemory(room.id);
            if (mem && typeof mem.summarizedCount === 'number') {
              if (mIdx < mem.summarizedCount) {
                mem.summarizedCount = Math.max(0, mem.summarizedCount - 1);
                saveChatMemory();
              } else if (mem.summarizedCount > room.messages.length) {
                mem.summarizedCount = room.messages.length;
                saveChatMemory();
              }
            }
          }
          clearRoomOpenMediaCards(room.id);
          refreshRoomPreview(room);
          if (saveRooms() && removed?.recordingId) window.MaydayRecording.remove(removed.recordingId);
          updateRoomSurface(false);
          showCalendarToast('已刪除這則訊息', 'dismiss-cal-toast');
        }
      } else if (ca && ca.type === 'regen-voice') {
        regenerateVoiceMessage(ca.roomId, ca.msgIdx);
      } else if (ca && ca.type === 'recall') {
        const room = ROOMS.find(function (r) { return r.id === ca.roomId; });
        const mIdx = Number(ca.msgIdx);
        if (room && Array.isArray(room.messages) && isFinite(mIdx) && mIdx >= 0 && mIdx < room.messages.length) {
          const msg = room.messages[mIdx];
          if (msg && msg.from === 'me' && !msg.recalled) {
            msg.recalledText = String(msg.text || '');
            msg.recalledWhileRead = !!(msg.read || (msg.readCount && msg.readCount > 0));
            msg.text = '';
            msg.recalled = true;
            const recordingId = msg.recordingId;
            delete msg.recordingId;
            delete msg.reactions;
            delete msg.failed;
            if (mIdx === room.messages.length - 1) {
              room.preview = '你收回了一則訊息';
            }
            if (ui.replyTo && ui.replyTo.roomId === room.id && ui.replyTo.msgIdx === mIdx) {
              ui.replyTo = null;
            }
            if (saveRooms() && recordingId) window.MaydayRecording.remove(recordingId);
            updateRoomSurface(false);
          }
        }
      }
    } else if (act === 'view-voice-raw' || act === 'edit-voice-tags') {
      if (isChatDevModeOn()) {
        const found = getInspectableVoiceMsg(ui.activeRoomId, btn.dataset.msgIdx);
        if (found) {
          const rawText = window.MaydayChatVoice.speechText(found.msg);
          ui.selectedMsg = null;
          ui.customReactOpen = false;
          ui.reactDetail = null;
          ui.msgEditor = null;
          ui.voiceInspect = {
            roomId: found.room.id,
            msgIdx: found.idx,
            mode: act === 'edit-voice-tags' ? 'edit' : 'view',
            rawText: rawText
          };
          updateRoomOverlays();
          if (act === 'edit-voice-tags') {
            const vInput = document.getElementById('chat-voice-raw-input');
            if (vInput) {
              vInput.focus();
              vInput.setSelectionRange(vInput.value.length, vInput.value.length);
            }
          }
        }
      }
    } else if (act === 'copy-voice-raw') {
      const raw = ui.voiceInspect ? String(ui.voiceInspect.rawText || '') : '';
      if (raw) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(raw).then(function () {
            showCalendarToast('已複製語音原文', 'dismiss-cal-toast');
          }).catch(function () {
            showCalendarToast('無法自動複製，請手動選取原文', 'dismiss-cal-toast');
          });
        } else {
          showCalendarToast('請長按選取上方原文複製', 'dismiss-cal-toast');
        }
      }
    } else if (act === 'switch-voice-edit') {
      if (ui.voiceInspect && isChatDevModeOn()) {
        ui.voiceInspect.mode = 'edit';
        updateRoomOverlays();
        const vInput = document.getElementById('chat-voice-raw-input');
        if (vInput) {
          vInput.focus();
          vInput.setSelectionRange(vInput.value.length, vInput.value.length);
        }
      }
    } else if (act === 'cancel-voice-inspect') {
      ui.voiceInspect = null;
      updateRoomOverlays();
    } else if (act === 'submit-voice-edit') {
      if (ui.voiceInspect) {
        regenerateVoiceMessage(ui.voiceInspect.roomId, ui.voiceInspect.msgIdx, ui.voiceInspect.rawText);
      }
    } else if (act === 'regen-voice-audio') {
      if (isChatDevModeOn()) {
        const found = getInspectableVoiceMsg(ui.activeRoomId, btn.dataset.msgIdx);
        ui.selectedMsg = null;
        ui.customReactOpen = false;
        ui.reactDetail = null;
        if (found) {
          const check = window.MaydayChatVoice.canSynthesize(found.room.id, found.msg);
          if (!check.ok) {
            updateRoomOverlays();
            showCalendarToast(check.reason, 'dismiss-cal-toast');
          } else {
            ui.confirmAction = {
              roomId: found.room.id,
              type: 'regen-voice',
              msgIdx: found.idx,
              title: '要重新生成這則語音嗎？',
              message: found.msg.voiceCuePending
                ? '會先用文字 AI 安排語氣，再由 Fish Audio 生成語音。兩步都可能使用額度。'
                : '會保留原本台詞與語氣標籤，只為這一則重新向 Fish Audio 生成聲音（可能再次產生費用）。若生成失敗，原本音檔會完整保留。',
              confirmLabel: '確定重新生成'
            };
            updateRoomOverlays();
          }
        } else {
          updateRoomOverlays();
        }
      }
    } else if (act === 'open-status-sandbox') {
      openStatusSandboxView();
    } else if (act === 'close-status-sandbox') {
      ui.statusSandbox = null;
      ui.view = 'room';
      ui.activeRoomId = 'room_test';
      ui.menuOpen = false;
      render(false);
    } else if (act === 'sandbox-select-member') {
      const sb = ui.statusSandbox;
      const cid = btn.dataset.id || '';
      if (sb && MEMBERS[cid]) {
        sb.selectedId = sb.selectedId === cid ? '' : cid;
        sb.collapsed = false;
        render(false);
      }
    } else if (act === 'sandbox-reroll-all') {
      refreshStatusSandbox({ rerollAll: true });
    } else if (act === 'sandbox-reroll-one') {
      const cid = btn.dataset.id || '';
      if (cid && MEMBERS[cid]) refreshStatusSandbox({ rerollMemberId: cid });
    } else if (act === 'sandbox-shift-min') {
      const sb = ui.statusSandbox;
      const delta = Number(btn.dataset.delta) || 0;
      if (sb && delta) {
        const prevIso = getTaipeiParts(sb.simMs).iso;
        sb.simMs += delta * 60000;
        const nextIso = getTaipeiParts(sb.simMs).iso;
        const crossedDay = prevIso !== nextIso;
        refreshStatusSandbox(crossedDay ? { resetAll: true } : (delta < 0 ? { rerollAll: true } : null));
      }
    } else if (act === 'sandbox-set-hm') {
      const sb = ui.statusSandbox;
      if (sb) {
        const h = Math.max(0, Math.min(23, Number(btn.dataset.h) || 0));
        const m = Math.max(0, Math.min(59, Number(btn.dataset.m) || 0));
        const tp = getTaipeiParts(sb.simMs);
        const nextMs = Date.UTC(tp.year, tp.month - 1, tp.day, h, m) - 8 * 3600000;
        const movingBack = nextMs < sb.simMs;
        sb.simMs = nextMs;
        refreshStatusSandbox(movingBack ? { rerollAll: true } : null);
      }
    } else if (act === 'sandbox-next-day') {
      const sb = ui.statusSandbox;
      const days = Number(btn.dataset.days) || 1;
      if (sb) {
        sb.simMs += days * 86400000;
        refreshStatusSandbox({ resetAll: true });
      }
    } else if (act === 'sandbox-rand-day') {
      const sb = ui.statusSandbox;
      if (sb) {
        let offsetDays = Math.floor(Math.random() * 360) - 180;
        if (offsetDays === 0) offsetDays = 1;
        const tp = getTaipeiParts(sb.simMs);
        sb.simMs = Date.UTC(tp.year, tp.month - 1, tp.day + offsetDays, tp.hours, tp.minutes) - 8 * 3600000;
        refreshStatusSandbox({ resetAll: true });
      }
    } else if (act === 'sandbox-reset-now') {
      const sb = ui.statusSandbox;
      if (sb) {
        sb.simMs = Date.now();
        refreshStatusSandbox({ resetAll: true });
      }
    } else if (act === 'sandbox-toggle-collapse') {
      const sb = ui.statusSandbox;
      if (sb) {
        sb.collapsed = !sb.collapsed;
        render(false);
      }
    } else if (act === 'open-msg-editor') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      const mIdx = Number(btn.dataset.msgIdx);
      if (room && Array.isArray(room.messages) && isFinite(mIdx) && mIdx >= 0 && mIdx < room.messages.length) {
        const msg = room.messages[mIdx];
        if (msg && !msg.recalled) {
          const origText = String(msg.text || '');
          const defaultFrom = msg.from === 'me' ? 'them' : 'me';
          const defaultSender = room.isGroup
            ? (msg.senderId && MEMBERS[msg.senderId] ? msg.senderId : MEMBER_IDS[0])
            : room.id;
          ui.selectedMsg = null;
          ui.customReactOpen = false;
          ui.reactDetail = null;
          ui.editMsg = null;
          ui.msgEditor = {
            roomId: room.id,
            msgIdx: mIdx,
            mode: 'edit',
            text: origText,
            editText: origText,
            insertText: '',
            insertFrom: defaultFrom,
            insertSenderId: defaultSender
          };
          updateRoomOverlays();
          const edInput = document.getElementById('chat-msg-editor-input');
          if (edInput) {
            edInput.focus();
            edInput.setSelectionRange(edInput.value.length, edInput.value.length);
          }
        }
      }
    } else if (act === 'set-msg-editor-mode') {
      const me = ui.msgEditor;
      const mode = btn.dataset.mode === 'insert' ? 'insert' : 'edit';
      if (me && me.mode !== mode) {
        me.mode = mode;
        me.text = mode === 'insert' ? (me.insertText || '') : (me.editText || '');
        updateRoomOverlays();
        const edInput = document.getElementById('chat-msg-editor-input');
        if (edInput) {
          edInput.focus();
          edInput.setSelectionRange(edInput.value.length, edInput.value.length);
        }
      }
    } else if (act === 'set-msg-editor-speaker') {
      const me = ui.msgEditor;
      if (me) {
        me.insertFrom = btn.dataset.from === 'me' ? 'me' : 'them';
        if (me.insertFrom === 'them') {
          me.insertSenderId = btn.dataset.sender || ui.activeRoomId;
        }
        updateRoomOverlays();
      }
    } else if (act === 'cancel-msg-editor') {
      ui.msgEditor = null;
      updateRoomOverlays();
    } else if (act === 'save-msg-editor') {
      applySaveMsgEditor();
    } else if (act === 'insert-msg-below') {
      applyInsertMsgBelow();
    } else if (act === 'request-delete-msg') {
      const me = ui.msgEditor;
      if (me) {
        const roomId = me.roomId;
        const mIdx = me.msgIdx;
        ui.msgEditor = null;
        ui.confirmAction = {
          roomId: roomId,
          type: 'delete-msg',
          msgIdx: mIdx,
          title: '要刪除這則訊息嗎？',
          message: '只會刪除這一則，後面的對話都會保留。',
          confirmLabel: '確定刪除'
        };
        updateRoomOverlays();
      }
    } else if (act === 'cancel-edit-msg') {
      if (ui.editMsg && ui.editMsg.roomId === ui.activeRoomId) {
        ui.drafts[ui.activeRoomId] = '';
        savePersistedDrafts();
        const input = document.getElementById('chat-input');
        if (input) input.value = '';
        const sendBtn = document.getElementById('chat-send-btn');
        if (sendBtn) sendBtn.disabled = true;
      }
      ui.editMsg = null;
      updateRoomOverlays();
    } else if (act === 'recall-msg') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      const mIdx = Number(btn.dataset.msgIdx);
      if (room && Array.isArray(room.messages) && isFinite(mIdx) && mIdx >= 0 && mIdx < room.messages.length) {
        const msg = room.messages[mIdx];
        if (msg && msg.from === 'me' && !msg.recalled) {
          ui.selectedMsg = null;
          ui.customReactOpen = false;
          ui.confirmAction = {
            roomId: room.id,
            type: 'recall',
            msgIdx: mIdx,
            title: '要收回這則訊息嗎？',
            message: '收回後會顯示「你收回了一則訊息」，無法復原。',
            confirmLabel: '確定收回'
          };
          updateRoomOverlays();
          return;
        }
      }
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;
      updateRoomSurface(false);
    } else if (act === 'start-quick-mem') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      if (room && ui.selectedMsg && ui.selectedMsg.roomId === room.id) {
        const msg = room.messages && room.messages[ui.selectedMsg.msgIdx];
        if (msg) {
          ui.quickMem = {
            roomId: room.id,
            section: 'aboutYou',
            text: String(msg.text || '').trim(),
            whoKnows: room.isGroup ? ['all'] : [room.id]
          };
        }
      }
      ui.selectedMsg = null;
      updateRoomOverlays();
    } else if (act === 'set-quick-mem-sec') {
      if (ui.quickMem && btn.dataset.sec) {
        ui.quickMem.section = btn.dataset.sec;
        updateRoomOverlays();
      }
    } else if (act === 'cancel-quick-mem') {
      ui.quickMem = null;
      updateRoomOverlays();
    } else if (act === 'save-quick-mem') {
      if (ui.quickMem) {
        const qm = ui.quickMem;
        const text = String(qm.text || '').trim();
        const rid = qm.roomId || ui.activeRoomId || GROUP_ROOM_ID;
        if (text) {
          const date = formatShortDate(new Date());
          if (isSharedMemorySection(qm.section)) {
            const list = getSharedMemoryList(qm.section);
            const who = normalizeWhoKnows(qm.whoKnows, rid === GROUP_ROOM_ID ? 'all' : rid);
            const newItem = { id: makeMemoryId('mi'), text: text, date: date, whoKnows: who };
            if (qm.section === 'recentLife') newItem.updatedAt = Date.now();
            list.unshift(newItem);
          } else {
            const rm = getRoomMemory(rid);
            if (Array.isArray(rm[qm.section])) {
              rm[qm.section].unshift({ id: makeMemoryId('mi'), text: text, date: date });
              rm.updatedAt = Date.now();
            }
          }
          saveChatMemory();
          showCalendarToast('已加入記憶庫', 'open-room-memory');
        }
      }
      ui.quickMem = null;
      updateRoomOverlays();
    } else if (act === 'open-profile') {
      ui.view = 'profile-menu';
      ui.activeRoomId = '';
      ui.menuOpen = false;
      ui.errorText = '';
      loadChatProfiles();
      render(false);
    } else if (act === 'open-profile-detail') {
      ui.profileBackView = btn.dataset.from || 'profile-menu';
      ui.view = 'profile-detail';
      loadChatProfiles();
      render(false);
    } else if (act === 'back-profile-menu') {
      ui.view = ui.profileBackView === 'list' ? 'list' : 'profile-menu';
      render(false);
    } else if (act === 'open-proactive-dm') {
      ui.view = 'proactive-dm';
      render(false);
    } else if (act === 'back-proactive-dm') {
      ui.view = 'profile-menu';
      render(false);
    } else if (act === 'toggle-group-settings') {
      ui.groupSettingsOpen = !ui.groupSettingsOpen;
      btn.setAttribute('aria-expanded', String(ui.groupSettingsOpen));
      document.getElementById('group-settings').hidden = !ui.groupSettingsOpen;
    } else if (act === 'toggle-proactive-group') {
      const cfg = groupConfig();
      setGroupError('');
      cfg.enabled = !cfg.enabled;
      cfg.next = cfg.enabled ? Date.now() + initiative.groupCheck : 0;
      if (!cfg.enabled) stopAutoGroup();
      saveGroupConfig(cfg);
      render(false);
      document.querySelector('[data-act="toggle-proactive-group"]').focus({ preventScroll: true });
    } else if (act === 'simulate-group') {
      document.getElementById('group-test-status').textContent = '';
      simulateGroup();
    } else if (act === 'toggle-wallpaper-settings') {
      ui.wallpaperSettingsOpen = !ui.wallpaperSettingsOpen;
      render(false);
    } else if (act === 'toggle-theme-settings') {
      ui.themeSettingsOpen = !ui.themeSettingsOpen;
      render(false);
    } else if (act === 'set-chat-theme') {
      const nextTheme = normalizeChatTheme(btn.dataset.theme);
      ui.darkTheme = nextTheme;
      saveChatTheme(nextTheme);
      applyChatTheme();
      render(false);
    } else if (act === 'toggle-proactive-settings') {
      ui.proactiveSettingsOpen = !ui.proactiveSettingsOpen;
      btn.setAttribute('aria-expanded', String(ui.proactiveSettingsOpen));
      document.getElementById('dm-settings').hidden = !ui.proactiveSettingsOpen;
    } else if (act === 'toggle-incoming-call-settings') {
      ui.incomingCallSettingsOpen = !ui.incomingCallSettingsOpen;
      btn.setAttribute('aria-expanded', String(ui.incomingCallSettingsOpen));
      const incEl = document.getElementById('incoming-call-settings');
      if (incEl) incEl.hidden = !ui.incomingCallSettingsOpen;
    } else if (callMod?.handleIncomingSettingsAction?.(act, btn)) {
      render(false);
    } else if (act === 'toggle-proactive-tools') {
      ui.proactiveToolsOpen = !ui.proactiveToolsOpen;
      render(false);
    } else if (act === 'open-calendar') {
      clearCalendarToast(true);
      const now = new Date();
      ui.calBackView = btn.dataset.from || (ui.activeRoomId ? 'room' : 'list');
      ui.menuOpen = false;
      ui.calYear = now.getFullYear();
      ui.calMonth = now.getMonth();
      ui.calSelectedDate = formatISODate(now);
      ui.calEdit = null;
      ui.view = 'calendar';
      render(false);
    } else if (act === 'back-from-calendar') {
      ui.calEdit = null;
      if (ui.calBackView === 'room' && ui.activeRoomId) {
        ui.view = 'room';
        render(true);
      } else if (ui.calBackView === 'profile-menu') {
        ui.view = 'profile-menu';
        render(false);
      } else {
        ui.view = 'list';
        render(false);
      }
    } else if (act === 'cal-prev-month') {
      ui.calMonth -= 1;
      if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear -= 1; }
      render(false);
    } else if (act === 'cal-next-month') {
      ui.calMonth += 1;
      if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear += 1; }
      render(false);
    } else if (act === 'cal-today') {
      const now = new Date();
      ui.calYear = now.getFullYear();
      ui.calMonth = now.getMonth();
      ui.calSelectedDate = formatISODate(now);
      render(false);
    } else if (act === 'cal-select-date') {
      const dStr = btn.dataset.date || '';
      if (dStr) {
        ui.calSelectedDate = dStr;
        if (ui.calEdit && ui.calEdit.isNew) ui.calEdit.date = dStr;
        render(false);
      }
    } else if (act === 'cal-add') {
      const defaultWho = (ui.calBackView === 'room' && ui.activeRoomId && ui.activeRoomId !== GROUP_ROOM_ID)
        ? [ui.activeRoomId]
        : ['all'];
      ui.calEdit = {
        id: '',
        date: ui.calSelectedDate || formatISODate(new Date()),
        endDate: '',
        time: '',
        owner: ['me'],
        title: '',
        note: '',
        whoKnows: defaultWho,
        isNew: true
      };
      render(false);
    } else if (act === 'cal-set-owner') {
      if (ui.calEdit) {
        const picked = btn.dataset.owner || 'me';
        if (picked === 'all') {
          ui.calEdit.owner = ['all'];
        } else {
          let cur = normalizeCalendarOwners(ui.calEdit.owner);
          if (cur.indexOf('all') >= 0) {
            cur = [picked];
          } else if (cur.indexOf(picked) >= 0) {
            if (cur.length > 1) cur = cur.filter(function (x) { return x !== picked; });
          } else {
            cur = cur.concat([picked]);
          }
          ui.calEdit.owner = normalizeCalendarOwners(cur);
        }
        render(false);
      }
    } else if (act === 'cal-edit') {
      const cid = btn.dataset.id || '';
      const found = calendarEvents.find(function (ev) { return ev.id === cid; });
      if (found) {
        ui.calEdit = {
          id: found.id,
          date: found.date,
          endDate: found.endDate || '',
          time: found.time || '',
          owner: normalizeCalendarOwners(found.owner),
          title: found.title,
          note: found.note || '',
          whoKnows: normalizeWhoKnows(found.whoKnows, 'all'),
          isNew: false
        };
        render(false);
      }
    } else if (act === 'cal-cancel') {
      ui.calEdit = null;
      render(false);
    } else if (act === 'cal-save') {
      if (ui.calEdit) {
        const title = String(ui.calEdit.title || '').trim();
        const date = normalizeCalendarDateStr(ui.calEdit.date) || ui.calSelectedDate || formatISODate(new Date());
        const rawEnd = normalizeCalendarDateStr(ui.calEdit.endDate);
        const endDate = (rawEnd && rawEnd > date) ? rawEnd : '';
        const time = String(ui.calEdit.time || '').trim();
        const owner = normalizeCalendarOwners(ui.calEdit.owner);
        const note = String(ui.calEdit.note || '').trim();
        const who = normalizeWhoKnows(ui.calEdit.whoKnows, 'all');
        if (title && date) {
          if (ui.calEdit.isNew) {
            calendarEvents.push({ id: makeMemoryId('cal'), date: date, endDate: endDate, time: time, owner: owner, title: title, note: note, whoKnows: who });
          } else {
            const target = calendarEvents.find(function (ev) { return ev.id === ui.calEdit.id; });
            if (target) {
              target.date = date;
              target.endDate = endDate;
              target.time = time;
              target.owner = owner;
              target.title = title;
              target.note = note;
              target.whoKnows = who;
            }
          }
          saveCalendarEvents();
          ui.calSelectedDate = date;
          const dObj = parseISODate(date);
          if (dObj) {
            ui.calYear = dObj.getFullYear();
            ui.calMonth = dObj.getMonth();
          }
        }
        ui.calEdit = null;
        render(false);
      }
    } else if (act === 'cal-del') {
      const cid = btn.dataset.id || '';
      calendarEvents = calendarEvents.filter(function (ev) { return ev.id !== cid; });
      saveCalendarEvents();
      if (ui.calEdit && ui.calEdit.id === cid) ui.calEdit = null;
      render(false);
    } else if (act === 'cal-clear-past') {
      const cutoff = startOfLocalDay(Date.now()) - 86400000;
      calendarEvents = calendarEvents.filter(function (ev) {
        const r = getEventDateRange(ev);
        return !r || r.endMs >= cutoff;
      });
      saveCalendarEvents();
      render(false);
    } else if (act === 'dismiss-cal-toast') {
      clearCalendarToast(false);
    } else if (act === 'reset-profile') {
      playerProfile = defaultPlayerProfile();
      savePlayerProfile(true);
      render(false);
    } else if (act === 'test-voice-card') {
      runTestVoiceCard();
    } else if (act === 'simulate-initiative') {
      simulateDm();
    } else if (act === 'test-proactive-dm') {
      const sel = document.getElementById('dm-test-member');
      const targetId = sel ? sel.value : '';
      if (bgPush) bgPush.scheduleCloudTestDm(targetId);
      else checkProactiveDm(targetId);
    } else if (act === 'test-proactive-group-cloud') {
      if (bgPush) bgPush.scheduleCloudTestGroup();
    } else if (act === 'toggle-proactive-dm') {
      toggleProactiveDmSwitch();
      render(false);
      document.querySelector('[data-act="toggle-proactive-dm"]').focus({ preventScroll: true });
    } else if (act === 'toggle-real-world-sync') {
      playerProfile.realWorldSync = playerProfile.realWorldSync === false;
      savePlayerProfile(false);
      scheduleChatSaveSync();
      if (realWorldNoteTimer) { clearTimeout(realWorldNoteTimer); realWorldNoteTimer = null; }
      ui.realWorldNote = '';
      if (playerProfile.realWorldSync && window.MaydayChatRealWorld) {
        window.MaydayChatRealWorld.refresh(true);
      }
      render(false);
      document.querySelector('[data-act="toggle-real-world-sync"][role="switch"]')?.focus({ preventScroll: true });
    } else if (act === 'refresh-real-world-sync') {
      if (!window.MaydayChatRealWorld || ui.realWorldBusy || playerProfile.realWorldSync === false) return;
      if (realWorldNoteTimer) { clearTimeout(realWorldNoteTimer); realWorldNoteTimer = null; }
      ui.realWorldBusy = true;
      ui.realWorldNote = '正在同步最新動態…';
      render(false);
      const run = typeof window.MaydayChatRealWorld.refreshNow === 'function'
        ? window.MaydayChatRealWorld.refreshNow()
        : window.MaydayChatRealWorld.refresh(true).then(function () {
            const s = window.MaydayChatRealWorld.getStatusSummary();
            return { ok: true, activeCount: s ? s.activeCount : 0 };
          });
      run.then(function (res) {
        ui.realWorldBusy = false;
        if (res && res.ok) {
          syncAllBusyReleases(Date.now());
          const cnt = typeof res.totalCount === 'number' ? res.totalCount : (Number(res.activeCount) || 0);
          ui.realWorldNote = cnt > 0
            ? ('剛同步完成 · 已同步 ' + cnt + ' 則')
            : '剛同步完成 · 工作台尚無已發布內容';
        } else {
          ui.realWorldNote = '同步失敗，請稍後再試';
        }
        render(false);
        realWorldNoteTimer = setTimeout(function () {
          realWorldNoteTimer = null;
          if (!ui.realWorldBusy && ui.realWorldNote) {
            ui.realWorldNote = '';
            if (ui.view === 'profile-menu') render(false);
          }
        }, 5000);
      }).catch(function () {
        ui.realWorldBusy = false;
        ui.realWorldNote = '同步失敗，請稍後再試';
        render(false);
      });
    } else if (act === 'toggle-chat-voice') {
      const next = !(window.MaydayChatVoice && window.MaydayChatVoice.enabled());
      const ok = window.MaydayChatVoice && typeof window.MaydayChatVoice.setEnabled === 'function'
        ? window.MaydayChatVoice.setEnabled(next)
        : false;
      if (ok) {
        render(false);
        document.querySelector('[data-act="toggle-chat-voice"]')?.focus({ preventScroll: true });
      } else if (isEmbedded && window.MaydayMainHost?.openSettingsFromChat) {
        closeChat();
        window.MaydayMainHost.openSettingsFromChat('voice');
      } else {
        ui.profileBackView = 'profile-menu';
        ui.view = 'voice-settings';
        render(false);
      }
    } else if (act === 'open-chat-voice') {
      if (isEmbedded && window.MaydayMainHost?.openSettingsFromChat) {
        closeChat();
        window.MaydayMainHost.openSettingsFromChat('voice');
        return;
      }
      ui.profileBackView = 'profile-menu';
      ui.view = 'voice-settings';
      render(false);
    } else if (act === 'toggle-chat-api-picker') {
      ui.chatApiPickerOpen = !ui.chatApiPickerOpen;
      if (ui.chatApiPickerOpen) loadApiSettings(true);
      else render(false);
    } else if (act === 'set-chat-api') {
      const val = btn.dataset.val || '';
      saveChatApiOverrideId(val);
      loadApiSettings(true).then(function () {
        if (bgPush) bgPush.scheduleSync();
      });
    } else if (act === 'set-proactive-dm-mode') {
      const val = btn.dataset.val || 'off';
      setProactiveDmMode(val);
      if (bgPush) {
        const anyFull = getProactiveDmMode() === 'full' || getProactiveGroupMode() === 'full';
        const bgSt = bgPush.getState();
        if (val === 'full') {
          if (!bgSt.enabled && bgSt.supported) bgPush.enable();
          else if (bgSt.enabled) bgPush.scheduleSync();
        } else if (!anyFull && (bgSt.enabled || bgSt.enabling || bgSt.pausedBySave)) {
          bgPush.disable(true);
        } else if (bgSt.enabled || bgSt.enabling) {
          bgPush.scheduleSync();
        }
      }
      render(false);
    } else if (act === 'toggle-chat-bg-push') {
      if (bgPush) bgPush.toggleEnabled();
    } else if (act === 'toggle-chat-bg-hide-preview') {
      if (bgPush) bgPush.toggleHidePreview();
    } else if (act === 'toggle-chat-bg-group-digest') {
      if (bgPush) bgPush.toggleGroupDigest();
    } else if (act === 'test-chat-bg-push') {
      if (bgPush) bgPush.testPush();
    } else if (act === 'refresh-test-log' || act === 'clear-test-log') {
      if (bgPush && ui.activeRoomId === 'room_test') bgPush.requestTestLog(act === 'clear-test-log' ? 'clear' : 'read');
    } else if (act === 'start-stability' || act === 'stop-stability' || act === 'refresh-stability') {
      if (bgPush && ui.activeRoomId === 'room_test') bgPush.stabilityAction(act.split('-')[0]);
    } else if (act === 'start-test-burst') {
      if (bgPush) bgPush.startTestBurst();
    } else if (act === 'stop-test-burst') {
      if (bgPush) bgPush.stopTestBurst();
    } else if (act === 'set-proactive-group-mode') {
      const val = btn.dataset.val || 'off';
      setProactiveGroupMode(val);
      if (bgPush) {
        const anyFull = getProactiveDmMode() === 'full' || getProactiveGroupMode() === 'full';
        const bgSt = bgPush.getState();
        if (val === 'full') {
          if (!bgSt.enabled && bgSt.supported) bgPush.enable();
          else if (bgSt.enabled) bgPush.scheduleSync();
        } else if (!anyFull && (bgSt.enabled || bgSt.enabling || bgSt.pausedBySave)) {
          bgPush.disable(true);
        } else if (bgSt.enabled || bgSt.enabling) {
          bgPush.scheduleSync();
        }
      }
      render(false);
    } else if (act === 'toggle-natural-pace') {
      playerProfile.naturalReplyPace = !playerProfile.naturalReplyPace;
      savePlayerProfile(false);
      render(false);
    } else if (act === 'set-proactive-freq') {
      const val = btn.dataset.val || 'natural';
      if (initiative.FREQUENCIES.some(f => f.key === val)) {
        getProactiveConfig().frequency = val;
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'set-proactive-limit') {
      const val = Number(btn.dataset.val);
      if (initiative.DAILY_LIMITS.some(d => d.value === val)) {
        getProactiveConfig().dailyLimit = val;
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
        render(false);
      }
    } else if (act === 'set-proactive-followup') {
      const val = btn.dataset.val || 'off';
      if (initiative.FOLLOW_UP_MODES.some(m => m.key === val)) {
        getProactiveConfig().followUpMode = val;
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
        render(false);
      }
    } else if (act === 'proactive-pref-tab') {
      const cid = btn.dataset.id || '';
      if (MEMBERS[cid]) {
        ui.proactivePrefTab = cid;
        render(false);
      }
    } else if (act === 'set-proactive-level') {
      const cid = btn.dataset.id || '';
      const val = btn.dataset.val || 'follow';
      if (MEMBERS[cid] && initiative.LEVELS.some(l => l.key === val)) {
        getMemberProactivePrefs(cid).level = val;
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
        render(false);
      }
    } else if (act === 'toggle-proactive-time') {
      const cid = btn.dataset.id || '';
      const tKey = btn.dataset.time || '';
      if (MEMBERS[cid] && initiative.TIME_WINDOWS.some(t => t.key === tKey)) {
        const prefs = getMemberProactivePrefs(cid);
        const list = Array.isArray(prefs.times) ? prefs.times.slice() : [];
        const idx = list.indexOf(tKey);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(tKey);
        prefs.times = list;
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
        render(false);
      }
    } else if (act === 'reset-proactive-member') {
      const cid = btn.dataset.id || '';
      if (MEMBERS[cid]) {
        getProactiveConfig().members[cid] = initiative.defaultMemberPrefs(cid);
        savePlayerProfile(false);
        if (bgPush) bgPush.scheduleSync();
        render(false);
      }
    } else if (act === 'open-chat-saves') {
      ui.confirmResetAll = false;
      ui.savesNotice = '';
      ui.savesMode = '';
      ui.savesDraftName = '';
      ui.savesBlankCarry = false;
      ui.savesRenameId = '';
      ui.savesRenameText = '';
      ui.savesDeleteId = '';
      ui.savesMenuId = '';
      ui.savesSwitchPrompt = null;
      ui.view = 'chat-saves';
      render(false);
      if (chatSaves) {
        chatSaves.syncActive(captureCurrentSaveData).then(function () {
          if (ui.view === 'chat-saves') render(false);
        }).catch(reportChatWriteError);
      }
    } else if (act === 'open-save-carry') {
      const fromView = btn.dataset.from || 'chat-saves';
      ui.savesMenuId = '';
      openCarryFromOtherSave(fromView, '');
    } else if (act === 'back-from-carry') {
      ui.view = ui.carryBackView === 'profile-detail' ? 'profile-detail' : 'chat-saves';
      render(false);
    } else if (act === 'select-carry-source') {
      const sid = btn.dataset.id || '';
      if (sid && (!ui.carryState || ui.carryState.sourceId !== sid)) {
        loadCarrySource(sid);
      }
    } else if (act === 'toggle-carry-profile') {
      if (ui.carryState) {
        ui.carryState.includeProfile = !ui.carryState.includeProfile;
        render(false);
      }
    } else if (act === 'toggle-carry-about') {
      const itemId = btn.dataset.id || '';
      if (ui.carryState && itemId) {
        if (!ui.carryState.selectedIds) ui.carryState.selectedIds = {};
        ui.carryState.selectedIds[itemId] = !ui.carryState.selectedIds[itemId];
        render(false);
      }
    } else if (act === 'carry-select-all') {
      if (ui.carryState && Array.isArray(ui.carryState.aboutItems)) {
        const map = {};
        ui.carryState.aboutItems.forEach(function (it) { if (it && it.id) map[it.id] = true; });
        ui.carryState.selectedIds = map;
        render(false);
      }
    } else if (act === 'carry-select-none') {
      if (ui.carryState) {
        ui.carryState.selectedIds = {};
        render(false);
      }
    } else if (act === 'set-carry-who-mode') {
      const val = btn.dataset.val === 'all' ? 'all' : 'keep';
      if (ui.carryState) {
        ui.carryState.whoMode = val;
        render(false);
      }
    } else if (act === 'confirm-carry-from-save') {
      if (!ui.carryState || ui.savesBusy) return;
      const carry = ui.carryState;
      let copiedProfile = false;
      let copiedAboutCount = 0;
      if (carry.includeProfile && carry.profile) {
        ['name', 'age', 'birthday', 'job', 'bio', 'avatar'].forEach(function (k) {
          if (typeof carry.profile[k] === 'string' && carry.profile[k].trim()) {
            playerProfile[k] = carry.profile[k];
            copiedProfile = true;
          }
        });
        if (copiedProfile) savePlayerProfile(false);
      }
      const list = getSharedMemoryList('aboutYou');
      const existingSet = new Set(list.map(function (it) { return String((it && it.text) || '').trim(); }).filter(Boolean));
      const pickedItems = (Array.isArray(carry.aboutItems) ? carry.aboutItems : []).filter(function (it) {
        return it && carry.selectedIds && carry.selectedIds[it.id];
      });
      pickedItems.forEach(function (it) {
        const txt = String(it.text || '').trim();
        if (!txt || existingSet.has(txt)) return;
        existingSet.add(txt);
        list.push({
          id: makeMemoryId('mi'),
          text: txt,
          date: formatShortDate(new Date()),
          whoKnows: carry.whoMode === 'all' ? ['all'] : normalizeWhoKnows(it.whoKnows, 'all')
        });
        copiedAboutCount += 1;
      });
      if (copiedAboutCount > 0) saveChatMemory();
      if (chatSaves) scheduleChatSaveSync();
      if (bgPush) bgPush.scheduleSync();
      const parts = [];
      if (copiedProfile) parts.push('個人檔案');
      if (copiedAboutCount > 0) parts.push(copiedAboutCount + ' 條「關於你」');
      const msg = parts.length
        ? ('已從「' + (carry.sourceName || '其他存檔') + '」帶入' + parts.join('與'))
        : '勾選的內容目前存檔皆已存在，未重複新增';
      if (ui.carryBackView === 'profile-detail') {
        ui.carryNotice = msg;
        ui.view = 'profile-detail';
      } else {
        ui.savesNotice = msg;
        ui.view = 'chat-saves';
      }
      render(false);
    } else if (act === 'open-save-duplicate') {
      const sv = chatSaves ? chatSaves.getCachedState() : null;
      ui.savesNotice = '';
      ui.savesRenameId = '';
      ui.savesDeleteId = '';
      ui.savesMenuId = '';
      ui.savesSwitchPrompt = null;
      ui.savesMode = 'duplicate';
      ui.savesDraftName = (sv && sv.activeName ? sv.activeName + ' 備份' : '聊天備份').slice(0, 32);
      render(false);
      const inp = document.querySelector('input[data-chat-save-name="1"]');
      if (inp) { inp.focus(); inp.select(); }
    } else if (act === 'open-save-blank') {
      const sv = chatSaves ? chatSaves.getCachedState() : null;
      const defaultBlankName = (chatSaves && typeof chatSaves.nextDefaultName === 'function')
        ? chatSaves.nextDefaultName('平行世界線')
        : ('平行世界線 ' + ((sv ? sv.count : 1) + 1));
      ui.savesNotice = '';
      ui.savesRenameId = '';
      ui.savesDeleteId = '';
      ui.savesMenuId = '';
      ui.savesSwitchPrompt = null;
      ui.savesMode = 'blank';
      ui.savesDraftName = defaultBlankName;
      ui.savesBlankCarry = false;
      render(false);
      const inp = document.querySelector('input[data-chat-save-name="1"]');
      if (inp) { inp.focus(); inp.select(); }
    } else if (act === 'cancel-save-form') {
      ui.savesMode = '';
      ui.savesDraftName = '';
      ui.savesBlankCarry = false;
      render(false);
    } else if (act === 'confirm-save-duplicate') {
      if (!chatSaves || ui.savesBusy) return;
      ui.savesBusy = true;
      ui.savesNotice = '';
      render(false);
      chatSaves.duplicateCurrent(ui.savesDraftName, captureCurrentSaveData).then(function (res) {
        ui.savesBusy = false;
        ui.savesMode = '';
        ui.savesDraftName = '';
        ui.savesNotice = res && res.ok ? ('已另存備份「' + res.save.name + '」') : ((res && res.error) || '另存失敗');
        render(false);
      }).catch(function () {
        ui.savesBusy = false;
        ui.savesNotice = '另存失敗，請再試一次';
        render(false);
      });
    } else if (act === 'confirm-save-blank') {
      if (!chatSaves || ui.savesBusy) return;
      const prevActiveId = chatSaves.getCachedState().activeId;
      const wantCarry = Boolean(ui.savesBlankCarry);
      ui.savesBusy = true;
      ui.savesNotice = '';
      render(false);
      syncBgBeforeLeaveSave().then(function () {
        return changeWorld(prepare => chatSaves.createBlank(ui.savesDraftName, captureCurrentSaveData, buildBlankSaveData, prepare));
      }).then(function (res) {
        ui.savesBusy = false;
        ui.savesMode = '';
        ui.savesDraftName = '';
        ui.savesBlankCarry = false;
        if (res && res.ok && res.data) {
          clearSeamlessResume();
          syncBgAfterEnterSave();
          if (wantCarry) {
            openCarryFromOtherSave('chat-saves', prevActiveId);
          } else {
            ui.view = 'list';
            render(false);
          }
        } else {
          ui.savesNotice = (res && res.error) || '建立新世界線失敗';
          render(false);
        }
      }).catch(function () {
        ui.savesBusy = false;
        ui.savesNotice = '建立新世界線失敗，請再試一次';
        render(false);
      });
    } else if (act === 'toggle-save-menu') {
      const targetId = btn.dataset.id || '';
      ui.savesMenuId = (ui.savesMenuId === targetId) ? '' : targetId;
      render(false);
    } else if (act === 'switch-chat-save') {
      const targetId = btn.dataset.id || '';
      if (!chatSaves || !targetId || ui.savesBusy) return;
      ui.savesMenuId = '';
      const sv = chatSaves.getCachedState();
      const targetMeta = (sv.saves || []).find(function (s) { return s.id === targetId; });
      const gapMs = targetMeta && targetMeta.updatedAt ? (Date.now() - Number(targetMeta.updatedAt)) : 0;
      if (gapMs >= SWITCH_PROMPT_GAP_MS) {
        ui.savesMode = '';
        ui.savesRenameId = '';
        ui.savesDeleteId = '';
        ui.savesNotice = '';
        ui.savesSwitchPrompt = {
          id: targetId,
          days: Math.max(1, Math.round(gapMs / (24 * 60 * 60 * 1000)))
        };
        render(false);
      } else {
        executeSwitchChatSave(targetId, 'realtime');
      }
    } else if (act === 'cancel-switch-chat-save') {
      ui.savesSwitchPrompt = null;
      render(false);
    } else if (act === 'confirm-switch-chat-save') {
      const targetId = btn.dataset.id || (ui.savesSwitchPrompt && ui.savesSwitchPrompt.id) || '';
      const mode = btn.dataset.mode === 'seamless' ? 'seamless' : 'realtime';
      executeSwitchChatSave(targetId, mode);
    } else if (act === 'start-rename-chat-save') {
      const targetId = btn.dataset.id || '';
      const sv = chatSaves ? chatSaves.getCachedState() : null;
      const found = sv && sv.saves ? sv.saves.find(function (s) { return s.id === targetId; }) : null;
      if (found) {
        ui.savesMode = '';
        ui.savesDeleteId = '';
        ui.savesMenuId = '';
        ui.savesSwitchPrompt = null;
        ui.savesNotice = '';
        ui.savesRenameId = found.id;
        ui.savesRenameText = found.name;
        render(false);
        const inp = document.querySelector('input[data-chat-save-rename="1"]');
        if (inp) { inp.focus(); inp.select(); }
      }
    } else if (act === 'cancel-rename-chat-save') {
      ui.savesRenameId = '';
      ui.savesRenameText = '';
      render(false);
    } else if (act === 'confirm-rename-chat-save') {
      const targetId = btn.dataset.id || ui.savesRenameId;
      if (!chatSaves || !targetId || ui.savesBusy) return;
      ui.savesBusy = true;
      render(false);
      chatSaves.renameSave(targetId, ui.savesRenameText).then(function (res) {
        ui.savesBusy = false;
        if (res && res.ok) {
          ui.savesRenameId = '';
          ui.savesRenameText = '';
          ui.savesNotice = '已改名為「' + res.save.name + '」';
        } else {
          ui.savesNotice = (res && res.error) || '改名失敗';
        }
        render(false);
      }).catch(function () {
        ui.savesBusy = false;
        ui.savesNotice = '改名失敗，請再試一次';
        render(false);
      });
    } else if (act === 'export-chat-save') {
      const targetId = btn.dataset.id || '';
      if (!chatSaves || !targetId || ui.savesBusy) return;
      ui.savesMenuId = '';
      ui.savesBusy = true;
      ui.savesNotice = '';
      render(false);
      chatSaves.exportSavePayload(targetId, captureCurrentSaveData).then(function (res) {
        ui.savesBusy = false;
        if (res && res.ok && res.payload) {
          const blob = new Blob([JSON.stringify(res.payload, null, 2)], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = res.filename || 'mayday_chat_save.json';
          document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            try { document.body.removeChild(a); } catch (e) {}
            try { URL.revokeObjectURL(url); } catch (e) {}
          }, 200);
          ui.savesNotice = '已匯出「' + res.name + '」的 JSON 備份檔（不含 API 金鑰）';
        } else {
          ui.savesNotice = (res && res.error) || '匯出失敗';
        }
        render(false);
      }).catch(function () {
        ui.savesBusy = false;
        ui.savesNotice = '匯出失敗，請再試一次';
        render(false);
      });
    } else if (act === 'import-chat-save') {
      const fileInput = document.getElementById('chat-save-import-file');
      if (fileInput) fileInput.click();
    } else if (act === 'ask-delete-chat-save') {
      const targetId = btn.dataset.id || '';
      ui.savesMode = '';
      ui.savesRenameId = '';
      ui.savesMenuId = '';
      ui.savesSwitchPrompt = null;
      ui.savesNotice = '';
      ui.savesDeleteId = ui.savesDeleteId === targetId ? '' : targetId;
      render(false);
    } else if (act === 'cancel-delete-chat-save') {
      ui.savesDeleteId = '';
      render(false);
    } else if (act === 'confirm-delete-chat-save') {
      const targetId = btn.dataset.id || ui.savesDeleteId;
      if (!chatSaves || !targetId || ui.savesBusy) return;
      ui.savesBusy = true;
      render(false);
      syncBgBeforeLeaveSave().then(() => changeWorld(prepare =>
        chatSaves.deleteSave(targetId, captureCurrentSaveData, prepare))).then(function (res) {
        ui.savesBusy = false;
        ui.savesDeleteId = '';
        if (res && res.ok) {
          if (res.deletedActive && res.data) {
              clearSeamlessResume();
            syncBgAfterEnterSave();
            ui.savesNotice = res.switchedSave ? ('已刪除原存檔，並切換至「' + res.switchedSave.name + '」') : '已刪除原存檔';
          } else {
            ui.savesNotice = '已刪除該份存檔';
          }
        } else {
          ui.savesNotice = (res && res.error) || '刪除失敗';
        }
        render(false);
      }).catch(function () {
        ui.savesBusy = false;
        ui.savesNotice = '刪除失敗，請再試一次';
        render(false);
      });
    } else if (act === 'ask-reset-all-chat') {
      ui.confirmResetAll = !ui.confirmResetAll;
      render(false);
    } else if (act === 'cancel-reset-all-chat') {
      ui.confirmResetAll = false;
      render(false);
    } else if (act === 'confirm-reset-all-chat') {
      resetAllChatData();
    } else if (act === 'back-list') {
      clearCalendarToast(true);
      ui.confirmResetAll = false;
      ui.view = 'list';
      ui.activeRoomId = '';
      ui.menuOpen = false;
      ui.errorText = '';
      ui.roomSearchOpen = false;
      ui.roomSearchQuery = '';
      ui.roomSearchMatchIdx = 0;
      ui.selectedMsg = null;
      ui.callRecordModal = null;
      ui.msgEditor = null;
      ui.voiceInspect = null;
      ui.directorModal = null;
      ui.quickMem = null;
      render(false);
    } else if (act === 'toggle-theme') {
      if (isEmbedded && window.MaydayMainHost?.toggleLightTheme) {
        ui.lightTheme = Boolean(window.MaydayMainHost.toggleLightTheme());
      } else {
        ui.lightTheme = !ui.lightTheme;
      }
      render(false);
    } else if (act === 'refresh-api') {
      ui.menuOpen = false;
      ui.errorText = '';
      loadApiSettings(true);
    } else if (act === 'pick-sticker') {
      const item = stickers[Number(btn.dataset.index)];
      const input = document.getElementById('chat-input');
      if (!item || !input) return;
      input.setRangeText('［貼圖：' + item.name + '］', input.selectionEnd, input.selectionEnd, 'end');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('chat-stickers').hidePopover();
    } else if (act === 'send-msg') {
      sendCurrentMessage();
    } else if (act === 'retry-send') {
      retryLastFailedSend(ui.activeRoomId);
    } else if (act === 'cancel-reroll') {
      const flow = getFlow(ui.activeRoomId);
      if (!flow.reroll) return;
      flow.turnSeq++;
      cancelReplyTimers(flow, true);
      updateRoomSurface(false);
    } else if (act === 'retry-reroll') {
      const flow = getFlow(ui.activeRoomId);
      const pending = flow.failedReroll;
      const room = ROOMS.find(r => r.id === ui.activeRoomId);
      if (!pending || !room) return;
      const idx = room.messages.indexOf(pending.original[pending.start]);
      flow.failedReroll = null;
      ui.errorText = '';
      updateRoomSurface(false);
      if (pending.edit) {
        const editIdx = pending.start - 1;
        if (ui.editMsg?.roomId === room.id && ui.editMsg.msgIdx === editIdx &&
            room.messages[editIdx] === pending.original[editIdx]) sendCurrentMessage();
      } else if (idx >= 0) rerollFromMessage(room.id, idx);
    } else if (act === 'load-older-msgs') {
      loadOlderMessagesInRoom(ui.activeRoomId);
    } else if (act === 'confirm-reroll-cleanup') {
      const rid = ui.activeRoomId;
      const cleanup = rid && ui.rerollCleanupNotice ? ui.rerollCleanupNotice[rid] : null;
      if (cleanup) {
        let count = 0;
        if (cleanup.calHits && cleanup.calHits.length && calendar && typeof calendar.removeAutoEventsByIds === 'function') {
          count += calendar.removeAutoEventsByIds(cleanup.calHits.map(function (c) { return c.id; }));
        }
        if (cleanup.memHits && cleanup.memHits.length && memoryMod && typeof memoryMod.removeAutoMemoriesByRefs === 'function') {
          count += memoryMod.removeAutoMemoriesByRefs(cleanup.memHits);
        }
        delete ui.rerollCleanupNotice[rid];
        updateRoomSurface(false);
        if (count > 0) showCalendarToast('已一併清除 ' + count + ' 筆舊對話自動記錄', 'dismiss-cal-toast');
      }
    } else if (act === 'dismiss-reroll-cleanup') {
      if (ui.activeRoomId && ui.rerollCleanupNotice) delete ui.rerollCleanupNotice[ui.activeRoomId];
      updateRoomSurface(false);
    } else if (act === 'dismiss-error') {
      getFlow(ui.activeRoomId).failedReroll = null;
      ui.errorText = '';
      if (ui.activeRoomId && ui.roomErrors) delete ui.roomErrors[ui.activeRoomId];
      updateRoomSurface(false);
    } else if (act === 'toggle-menu') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      if (room) {
        ui.menuOpen = !ui.menuOpen;
        if (ui.menuOpen) {
          ui.menuPage = 'main';
          ui.confirmClearMem = false;
        }
        render(false);
      }
    } else if (act === 'drawer-page') {
      const page = btn.dataset.page || 'main';
      ui.menuPage = page;
      ui.confirmClearMem = false;
      render(false);
    } else if (act === 'open-room-memory') {
      ui.menuOpen = false;
      ui.menuPage = 'main';
      ui.view = 'room-memory';
      ui.memTab = 'aboutYou';
      ui.memMenuKey = '';
      ui.memEdit = null;
      ui.confirmClearMem = false;
      render(false);
    } else if (act === 'open-all-memory') {
      ui.memBackView = btn.dataset.from || (ui.activeRoomId ? 'room-memory' : 'list');
      ui.menuOpen = false;
      ui.view = 'all-memory';
      ui.memAllFilter = 'all_items';
      ui.memMenuKey = '';
      ui.memEdit = null;
      ui.confirmClearMem = false;
      render(false);
    } else if (act === 'back-from-all-mem') {
      ui.memMenuKey = '';
      ui.memEdit = null;
      if (ui.memBackView === 'room-memory' && ui.activeRoomId) {
        ui.view = 'room-memory';
      } else if (ui.memBackView === 'profile-menu') {
        ui.view = 'profile-menu';
      } else {
        ui.view = 'list';
      }
      render(false);
    } else if (act === 'set-mem-tab') {
      const tab = btn.dataset.tab || 'aboutYou';
      ui.memTab = tab;
      ui.memMenuKey = '';
      ui.memEdit = null;
      render(false);
    } else if (act === 'back-room') {
      ui.view = 'room';
      ui.memMenuKey = '';
      ui.memEdit = null;
      ui.confirmClearMem = false;
      render(true);
    } else if (act === 'toggle-mem-menu') {
      const key = btn.dataset.key || '';
      ui.memMenuKey = (ui.memMenuKey === key) ? '' : key;
      render(false);
    } else if (act === 'toggle-mem-who') {
      const isQuickMem = ui.view === 'room' && ui.quickMem;
      const editTarget = ui.view === 'calendar' ? ui.calEdit : (isQuickMem ? ui.quickMem : (ui.pendingAboutEdit || ui.memEdit));
      if (editTarget) {
        const who = btn.dataset.who || 'all';
        if (who === 'all') {
          editTarget.whoKnows = ['all'];
        } else {
          let cur = normalizeWhoKnows(editTarget.whoKnows, 'all');
          if (cur.indexOf('all') >= 0) {
            cur = [who];
          } else if (cur.indexOf(who) >= 0) {
            if (cur.length > 1) cur = cur.filter(function (x) { return x !== who; });
          } else {
            cur = cur.concat([who]);
          }
          editTarget.whoKnows = normalizeWhoKnows(cur, who);
        }
        if (isQuickMem) updateRoomOverlays();
        else render(false);
      }
    } else if (act === 'add-mem-item') {
      const sec = btn.dataset.sec || '';
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      let defaultWho = (rid === GROUP_ROOM_ID) ? ['all'] : [rid];
      if (ui.view === 'all-memory') {
        const f = ui.memAllFilter || 'all_items';
        defaultWho = (f === 'all_items' || f === GROUP_ROOM_ID) ? ['all'] : [f];
      }
      if (sec) {
        ui.memMenuKey = '';
        ui.memEdit = {
          section: sec,
          roomId: rid,
          id: '',
          text: '',
          date: formatShortDate(new Date()),
          whoKnows: defaultWho,
          isNew: true
        };
        render(false);
      }
    } else if (act === 'edit-mem-item') {
      const sec = btn.dataset.sec || '';
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      const itemId = btn.dataset.itemId || '';
      const list = isSharedMemorySection(sec)
        ? getSharedMemoryList(sec)
        : (getRoomMemory(rid)[sec] || []);
      const found = list.find(function (x) { return x && x.id === itemId; });
      if (found) {
        ui.memMenuKey = '';
        ui.memEdit = {
          section: sec,
          roomId: rid,
          id: found.id,
          text: found.text || '',
          date: found.date || formatShortDate(new Date()),
          whoKnows: isSharedMemorySection(sec) ? normalizeWhoKnows(found.whoKnows, 'all') : null,
          isNew: false
        };
        render(false);
      }
    } else if (act === 'done-mem-promise') {
      const itemId = btn.dataset.itemId || '';
      const list = getSharedMemoryList('promises');
      const idx = list.findIndex(function (x) { return x && x.id === itemId; });
      if (idx >= 0) {
        list.splice(idx, 1);
        ui.memMenuKey = '';
        saveChatMemory();
        render(false);
      }
    } else if (act === 'set-mem-tier') {
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      const itemId = btn.dataset.itemId || '';
      const nextTier = btn.dataset.tier || 'always';
      if (nextTier === 'always' || nextTier === 'recall' || nextTier === 'archived') {
        const rm = getRoomMemory(rid);
        const found = (rm.sharedMemories || []).find(function (x) { return x && x.id === itemId; });
        if (found) {
          found.tier = nextTier;
          ui.memMenuKey = '';
          saveChatMemory();
          render(false);
        }
      }
    } else if (act === 'run-mem-tier') {
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      ui.memMenuKey = '';
      runMemoryTiering(rid);
    } else if (act === 'accept-pending-about') {
      const itemId = btn.dataset.itemId || '';
      if (acceptPendingAboutYou(itemId)) {
        if (ui.pendingAboutEdit && ui.pendingAboutEdit.id === itemId) ui.pendingAboutEdit = null;
        render(false);
      }
    } else if (act === 'edit-pending-about') {
      const itemId = btn.dataset.itemId || '';
      const found = getPendingAboutYouList().find(function (x) { return x && x.id === itemId; });
      if (found) {
        ui.pendingAboutEdit = {
          id: found.id,
          text: found.text || '',
          whoKnows: normalizeWhoKnows(found.whoKnows, 'all')
        };
        render(false);
      }
    } else if (act === 'cancel-pending-about') {
      ui.pendingAboutEdit = null;
      render(false);
    } else if (act === 'save-pending-about') {
      if (ui.pendingAboutEdit) {
        const ok = acceptPendingAboutYou(ui.pendingAboutEdit.id, ui.pendingAboutEdit.text, ui.pendingAboutEdit.whoKnows);
        if (ok) {
          ui.pendingAboutEdit = null;
          render(false);
        }
      }
    } else if (act === 'dismiss-pending-about') {
      const itemId = btn.dataset.itemId || '';
      if (dismissPendingAboutYou(itemId)) {
        if (ui.pendingAboutEdit && ui.pendingAboutEdit.id === itemId) ui.pendingAboutEdit = null;
        render(false);
      }
    } else if (act === 'toggle-mem-impression') {
      ui.impressionOpen = !ui.impressionOpen;
      if (!ui.impressionOpen) ui.impressionEdit = null;
      render(false);
    } else if (act === 'edit-mem-impression') {
      const rid = btn.dataset.roomId || ui.activeRoomId || '';
      if (rid && MEMBERS[rid]) {
        const rm = getRoomMemory(rid);
        ui.impressionOpen = true;
        ui.impressionEdit = { roomId: rid, text: rm.impression || '', fromAi: false };
        render(false);
      }
    } else if (act === 'cancel-mem-impression') {
      ui.impressionEdit = null;
      render(false);
    } else if (act === 'save-mem-impression') {
      const rid = btn.dataset.roomId || (ui.impressionEdit && ui.impressionEdit.roomId) || '';
      if (rid && MEMBERS[rid] && ui.impressionEdit) {
        const rm = getRoomMemory(rid);
        rm.impression = String(ui.impressionEdit.text || '').trim();
        rm.impressionUpdatedAt = Date.now();
        ui.impressionEdit = null;
        saveChatMemory();
        render(false);
      }
    } else if (act === 'draft-mem-impression') {
      const rid = btn.dataset.roomId || ui.activeRoomId || '';
      if (rid && MEMBERS[rid]) draftMemberImpression(rid);
    } else if (act === 'del-mem-item') {
      const sec = btn.dataset.sec || '';
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      const itemId = btn.dataset.itemId || '';
      if (isSharedMemorySection(sec)) {
        const list = getSharedMemoryList(sec);
        const idx = list.findIndex(function (x) { return x && x.id === itemId; });
        if (idx >= 0) {
          list.splice(idx, 1);
          ui.memMenuKey = '';
          saveChatMemory();
          render(false);
        }
      } else {
        const rm = getRoomMemory(rid);
        const list = Array.isArray(rm[sec]) ? rm[sec] : [];
        const idx = list.findIndex(function (x) { return x && x.id === itemId; });
        if (idx >= 0) {
          list.splice(idx, 1);
          rm.updatedAt = Date.now();
          ui.memMenuKey = '';
          saveChatMemory();
          render(false);
        }
      }
    } else if (act === 'add-mem-log') {
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      ui.memMenuKey = '';
      ui.memEdit = { section: 'logs', roomId: rid, id: '', text: '', date: formatShortDate(new Date()), isNew: true };
      render(false);
    } else if (act === 'edit-mem-log') {
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      const itemId = btn.dataset.itemId || '';
      const rm = getRoomMemory(rid);
      const found = (rm.logs || []).find(function (x) { return x && x.id === itemId; });
      if (found) {
        ui.memMenuKey = '';
        ui.memEdit = { section: 'logs', roomId: rid, id: found.id, text: found.summary || '', date: found.date || '', isNew: false };
        render(false);
      }
    } else if (act === 'del-mem-log') {
      const rid = btn.dataset.roomId || ui.activeRoomId || GROUP_ROOM_ID;
      const itemId = btn.dataset.itemId || '';
      const rm = getRoomMemory(rid);
      const idx = (rm.logs || []).findIndex(function (x) { return x && x.id === itemId; });
      if (idx >= 0) {
        rm.logs.splice(idx, 1);
        rm.updatedAt = Date.now();
        ui.memMenuKey = '';
        saveChatMemory();
        render(false);
      }
    } else if (act === 'cancel-mem-edit') {
      ui.memEdit = null;
      render(false);
    } else if (act === 'save-mem-edit') {
      if (ui.memEdit) {
        const sec = ui.memEdit.section;
        const rid = ui.memEdit.roomId || ui.activeRoomId || GROUP_ROOM_ID;
        const text = String(ui.memEdit.text || '').trim();
        const date = String(ui.memEdit.date || '').trim() || formatShortDate(new Date());
        if (text) {
          if (sec === 'logs') {
            const rm = getRoomMemory(rid);
            if (ui.memEdit.isNew) {
              rm.logs.unshift({ id: makeMemoryId('log'), date: date, summary: text });
              if (rm.logs.length > MEMORY_MAX_LOGS) rm.logs = rm.logs.slice(0, MEMORY_MAX_LOGS);
            } else {
              const target = (rm.logs || []).find(function (x) { return x && x.id === ui.memEdit.id; });
              if (target) {
                target.date = date;
                target.summary = text;
              }
            }
            rm.updatedAt = Date.now();
          } else if (isSharedMemorySection(sec)) {
            const list = getSharedMemoryList(sec);
            const who = normalizeWhoKnows(ui.memEdit.whoKnows, rid === GROUP_ROOM_ID ? 'all' : rid);
            if (ui.memEdit.isNew) {
              const newItem = { id: makeMemoryId('mi'), text: text, date: date, whoKnows: who };
              if (sec === 'recentLife') newItem.updatedAt = Date.now();
              list.unshift(newItem);
            } else {
              const target = list.find(function (x) { return x && x.id === ui.memEdit.id; });
              if (target) {
                target.text = text;
                target.date = formatShortDate(new Date());
                target.whoKnows = who;
                if (sec === 'recentLife') target.updatedAt = Date.now();
              }
            }
          } else {
            const rm = getRoomMemory(rid);
            if (Array.isArray(rm[sec])) {
              if (ui.memEdit.isNew) {
                rm[sec].unshift({ id: makeMemoryId('mi'), text: text, date: date });
              } else {
                const target = rm[sec].find(function (x) { return x && x.id === ui.memEdit.id; });
                if (target) {
                  target.text = text;
                  target.date = formatShortDate(new Date());
                }
              }
              rm.updatedAt = Date.now();
            }
          }
          saveChatMemory();
        }
      }
      ui.memEdit = null;
      render(false);
    } else if (act === 'toggle-auto-mem') {
      chatMemory.autoUpdate = !chatMemory.autoUpdate;
      saveChatMemory();
      render(false);
    } else if (act === 'run-mem-update') {
      const cid = btn.dataset.id || ui.activeRoomId;
      if (cid) updateRoomMemory(cid, false);
    } else if (act === 'clear-room-mem') {
      const cid = btn.dataset.id || ui.activeRoomId;
      if (cid) {
        if (!ui.confirmClearMem) {
          ui.confirmClearMem = true;
          render(false);
        } else {
          const room = ROOMS.find(function (r) { return r.id === cid; });
          const scopeTag = cid === GROUP_ROOM_ID ? 'all' : cid;
          SHARED_MEM_KEYS.forEach(function (secKey) {
            const nextList = [];
            getSharedMemoryList(secKey).forEach(function (it) {
              if (!it) return;
              if (itemVisibleToRoom(it, cid)) {
                const rem = removeScopeFromWhoKnows(it.whoKnows, scopeTag);
                if (rem.length) {
                  it.whoKnows = rem;
                  nextList.push(it);
                }
              } else {
                nextList.push(it);
              }
            });
            chatMemory.shared[secKey] = nextList;
          });
          const fresh = defaultRoomMemory();
          fresh.summarizedCount = room && Array.isArray(room.messages) ? room.messages.length : 0;
          chatMemory.rooms[cid] = fresh;
          invalidateMemoryWork(cid);
          const rt = getMemoryRuntime(cid);
          rt.statusText = cid === GROUP_ROOM_ID ? '已清空群組記憶。' : '已清空這位成員的記憶。';
          ui.confirmClearMem = false;
          saveChatMemory();
          render(false);
        }
      }
    } else if (act === 'reset-group-avatar') {
      const gid = btn.dataset.id || ui.activeRoomId;
      if (gid) {
        const gs = getGroupSettings(gid);
        gs.avatar = '';
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'reset-member-avatar') {
      const mid = btn.dataset.id || ui.activeRoomId;
      if (mid && MEMBERS[mid]) {
        const rel = getMemberRelation(mid);
        rel.avatar = '';
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'close-menu') {
      const hostEl = chatHost || document.getElementById('app');
      const drawerEl = hostEl && hostEl.querySelector('.line-drawer');
      const backdropEl = hostEl && hostEl.querySelector('.line-drawer-backdrop');
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (drawerEl && !reduced && !drawerEl.classList.contains('is-closing')) {
        drawerEl.classList.remove('is-drawer-enter');
        drawerEl.classList.add('is-closing');
        if (backdropEl) {
          backdropEl.classList.remove('is-drawer-enter');
          backdropEl.classList.add('is-closing');
        }
        if (drawerCloseTimer) clearTimeout(drawerCloseTimer);
        drawerCloseTimer = setTimeout(function () {
          drawerCloseTimer = null;
          ui.menuOpen = false;
          ui.menuPage = 'main';
          ui.confirmClearMem = false;
          render(false);
        }, 220);
      } else {
        ui.menuOpen = false;
        ui.menuPage = 'main';
        ui.confirmClearMem = false;
        render(false);
      }
    } else if (act === 'set-rel-preset') {
      const cid = btn.dataset.id || '';
      const val = btn.dataset.val || DEFAULT_RELATION_STATUS;
      if (cid && playerProfile.relations && playerProfile.relations[cid]) {
        playerProfile.relations[cid].relation = val;
        ui.relCustomOpen[cid] = false;
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'set-rel-custom') {
      const cid = btn.dataset.id || '';
      if (cid && playerProfile.relations && playerProfile.relations[cid]) {
        ui.relCustomOpen[cid] = true;
        render(false);
        const inp = document.querySelector('input[data-profile-rel="' + cid + '.relation"]');
        if (inp) inp.focus();
      }
    } else if (act === 'profile-rel-tab') {
      const cid = btn.dataset.id || '';
      if (MEMBERS[cid]) {
        ui.profileRelTab = cid;
        render(false);
      }
    } else if (act === 'set-rel-vis') {
      const cid = btn.dataset.id || '';
      const vis = normalizeRelVisibility(btn.dataset.vis);
      if (cid && playerProfile.relations && playerProfile.relations[cid]) {
        playerProfile.relations[cid].visibility = vis;
        if (vis !== 'custom') playerProfile.relations[cid].knownBy = [];
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'toggle-rel-known') {
      const cid = btn.dataset.id || '';
      const mid = btn.dataset.member || '';
      if (cid && mid && cid !== mid && MEMBERS[mid] && playerProfile.relations && playerProfile.relations[cid]) {
        const rel = playerProfile.relations[cid];
        rel.visibility = 'custom';
        const list = normalizeRelKnownBy(rel.knownBy, cid);
        const idx = list.indexOf(mid);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(mid);
        rel.knownBy = list;
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'apply-band-preset') {
      const key = btn.dataset.preset || '';
      const gs = getGroupSettings(GROUP_ROOM_ID);
      const presetNotes = {
        chase_public: '五人彼此都知道對方對你有意思，會暗自較勁、吃醋或搶著照顧你。',
        chase_secret: '五人都私下對你有好感，互相試探、不確定其他人的進度。'
      };
      if (key === 'friends') {
        MEMBER_IDS.forEach(function (id) {
          playerProfile.relations[id].relation = '好朋友';
          playerProfile.relations[id].visibility = 'public';
          playerProfile.relations[id].knownBy = [];
        });
        if (gs.note === presetNotes.chase_public || gs.note === presetNotes.chase_secret) gs.note = '';
      } else if (key === 'chase_public') {
        MEMBER_IDS.forEach(function (id) {
          playerProfile.relations[id].relation = '曖昧中';
          playerProfile.relations[id].visibility = 'public';
          playerProfile.relations[id].knownBy = [];
        });
        if (!gs.note || !gs.note.trim() || gs.note === presetNotes.chase_secret) {
          gs.note = presetNotes.chase_public;
        }
      } else if (key === 'chase_secret') {
        MEMBER_IDS.forEach(function (id) {
          playerProfile.relations[id].relation = '曖昧中';
          playerProfile.relations[id].visibility = 'secret';
          playerProfile.relations[id].knownBy = [];
        });
        if (!gs.note || !gs.note.trim() || gs.note === presetNotes.chase_public) {
          gs.note = presetNotes.chase_secret;
        }
      } else if (key === 'all_public') {
        MEMBER_IDS.forEach(function (id) {
          playerProfile.relations[id].visibility = 'public';
          playerProfile.relations[id].knownBy = [];
        });
      } else if (key === 'all_secret') {
        MEMBER_IDS.forEach(function (id) {
          playerProfile.relations[id].visibility = 'secret';
          playerProfile.relations[id].knownBy = [];
        });
      }
      savePlayerProfile(false);
      render(false);
    } else if (act === 'toggle-profile-priv-open') {
      const field = btn.dataset.field || '';
      ui.profilePrivacyOpenField = (ui.profilePrivacyOpenField === field) ? '' : field;
      render(false);
    } else if (act === 'profile-privacy-toggle') {
      const field = btn.dataset.field || '';
      const target = btn.dataset.target || '';
      if (field && playerProfile.privacy && Object.prototype.hasOwnProperty.call(playerProfile.privacy, field)) {
        if (target === 'all') {
          playerProfile.privacy[field] = ['all'];
        } else if (target === 'none') {
          playerProfile.privacy[field] = [];
        } else if (MEMBERS[target]) {
          let cur = getProfilePrivacyList(field);
          if (cur.indexOf('all') >= 0) cur = [target];
          else {
            const idx = cur.indexOf(target);
            if (idx >= 0) cur.splice(idx, 1);
            else cur.push(target);
          }
          playerProfile.privacy[field] = normalizePrivacyList(cur);
        }
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'profile-privacy-all') {
      PROFILE_PRIVACY_FIELDS.forEach(function (f) { playerProfile.privacy[f.key] = ['all']; });
      savePlayerProfile(false);
      render(false);
    } else if (act === 'profile-privacy-none') {
      PROFILE_PRIVACY_FIELDS.forEach(function (f) { playerProfile.privacy[f.key] = []; });
      savePlayerProfile(false);
      render(false);
    } else if (act === 'apply-rel-suggest') {
      const sug = ui.relSuggest;
      if (sug && sug.memberId && playerProfile.relations && playerProfile.relations[sug.memberId]) {
        const rel = playerProfile.relations[sug.memberId];
        if (sug.patch.relation) {
          rel.relation = sug.patch.relation;
          ui.relCustomOpen[sug.memberId] = !isPresetRelation(sug.patch.relation);
        }
        if (sug.patch.nickname) rel.nickname = sug.patch.nickname;
        if (sug.patch.visibility) rel.visibility = sug.patch.visibility;
        if (Array.isArray(sug.patch.knownBy)) rel.knownBy = sug.patch.knownBy;
        savePlayerProfile(false);
      }
      showRelationSuggestion(null);
      if (ui.menuOpen) render(false);
    } else if (act === 'dismiss-rel-suggest') {
      showRelationSuggestion(null);
    } else if (act === 'reset-room') {
      if (ui.activeRoomId !== 'room_test') return;
      ui.confirmAction = {
        roomId: ui.activeRoomId,
        type: 'reset-test-room',
        title: '確定要重設測試室紀錄嗎？',
        message: '重設後只會留下最初的歡迎訊息，其他測試訊息將無法復原。私訊和群組紀錄不受影響。',
        confirmLabel: '確定重設'
      };
      updateRoomOverlays();
    }
  });

  function openChat(roomId, reloadPage) {
    dismissDmNotification(true);
    if (isEmbedded && chatHost) {
      chatVisible = true;
      chatHost.classList.remove('is-hidden');
      document.documentElement.setAttribute('data-chat-active', '1');
      if (window.MaydayMainHost?.isLightTheme) {
        ui.lightTheme = Boolean(window.MaydayMainHost.isLightTheme());
      }
      applyChatTheme();
    }
    loadApiSettings(false);
    loadChatProfiles();
    loadSharedWorldbooks();
    if (typeof bgPush !== 'undefined' && bgPush) bgPush.pullNow();
    if (reloadPage) {
      // 只還原畫面，避免重新整理時把未讀數清掉或重寫對話。
      const { chatView, roomId: previousId, drawer } = reloadPage;
      const hasRoom = ROOMS.some(r => r.id === previousId);
      if (hasRoom && (chatView === 'room' || chatView === 'room-memory')) {
        ui.view = chatView;
        ui.activeRoomId = previousId;
        ui.menuOpen = chatView === 'room' && ['main', 'settings', 'proactive'].includes(drawer);
        if (ui.menuOpen) ui.menuPage = drawer;
      } else if (['all-memory', 'calendar', 'profile-menu', 'profile-detail', 'voice-settings', 'proactive-dm', 'chat-saves'].includes(chatView)) {
        ui.view = chatView;
        ui.activeRoomId = hasRoom ? previousId : '';
        ui.memBackView = reloadPage.memBackView;
        ui.calBackView = reloadPage.calBackView;
        ui.profileBackView = reloadPage.profileBackView;
        if (chatView === 'calendar') ui.calSelectedDate = formatISODate(new Date());
      }
      render(ui.view === 'room');
    } else if (roomId && (MEMBERS[roomId] || roomId === GROUP_ROOM_ID || roomId === 'room_test')) {
      stopGroupTest();
      ui.view = 'room';
      ui.activeRoomId = roomId;
      ui.menuOpen = false;
      ui.menuPage = 'main';
      ui.confirmClearMem = false;
      ui.errorText = '';
      ui.roomSearchOpen = false;
      ui.roomSearchQuery = '';
      ui.roomSearchMatchIdx = 0;
      ui.selectedMsg = null;
      ui.replyTo = null;
      ui.quickMem = null;
      const targetRoom = ROOMS.find(function (r) { return r.id === roomId; });
      if (targetRoom) {
        targetRoom.unread = 0;
        saveRooms();
      }
      render(true);
    } else {
      ui.view = 'list';
      ui.menuOpen = false;
      ui.errorText = '';
      render(false);
    }
  }

  function closeChat() {
    if (!isEmbedded || !chatHost) return;
    window.MaydayRecording.cancel(ui.mediaCompose);
    ui.mediaCompose = null;
    if (callMod && callMod.isActive()) callMod.hangup();
    stopVoicePlayback();
    closeVoiceSettings();
    resumePausedDebounces('');
    chatVisible = false;
    chatHost.classList.add('is-hidden');
    document.documentElement.removeAttribute('data-chat-active');
    if (window.MaydayMainHost?.applyTheme) window.MaydayMainHost.applyTheme();
    clearCalendarToast(true);
  }

  async function exportFullBackup(includeApi) {
    const withApi = !!includeApi;
    let savesBundle = null;
    if (chatSaves && typeof chatSaves.exportAllSaves === 'function') {
      savesBundle = await chatSaves.exportAllSaves(captureCurrentSaveData);
    }
    if (!savesBundle || !Array.isArray(savesBundle.saves) || !savesBundle.saves.length) {
      const now = Date.now();
      savesBundle = {
        activeId: 'csave_default',
        saves: [{
          id: 'csave_default',
          name: '主世界線',
          createdAt: now,
          updatedAt: now,
          data: captureCurrentSaveData()
        }]
      };
    }
    let voice = readLocalJsonSafe('mayday_sim_chat_fish_v1', null);
    if (voice && typeof voice === 'object') {
      voice = cloneData(voice);
      if (!withApi) {
        voice.key = '';
        voice.enabled = false;
      }
    }
    let chatApiOverrideId = '';
    try { chatApiOverrideId = String(localStorage.getItem(CHAT_API_OVERRIDE_KEY) || ''); } catch (e) {}
    return {
      format: 'mayday_sim_chat_bundle_v1',
      activeId: savesBundle.activeId || '',
      saves: savesBundle.saves,
      chatApiOverrideId: chatApiOverrideId,
      glass: readLocalJsonSafe(glassKey, null),
      darkTheme: normalizeChatTheme(ui.darkTheme),
      voice: voice
    };
  }

  async function validateFullBackup(bundle, options) {
    if (!bundle || typeof bundle !== 'object' || !Array.isArray(bundle.saves) || !bundle.saves.length) {
      throw new Error('備份檔裡沒有有效的聊天室資料');
    }
    if (!chatSaves || ui.savesBusy || !canWriteChat()) throw new Error('目前無法匯入聊天存檔，請先檢查聊天室');
    const append = options?.append !== false;
    await chatSaves.init(captureCurrentSaveData);
    chatSaves.validateSavesList(bundle.saves, bundle.activeId, append);
    return true;
  }

  async function purgeAllData() {
    isPurgingChat = true;
    clearTimeout(chatSaveSyncTimer);
    invalidateMemoryWork();
    try { cancelProactiveDm(); } catch (e) {}
    try { stopAutoGroup(); } catch (e) {}
    const keys = [
      CHAT_STORAGE_KEY, PROFILE_STORAGE_KEY, MEMORY_STORAGE_KEY, STATUS_STORAGE_KEY,
      'mayday_sim_chat_newyear_2027',
      CALENDAR_STORAGE_KEY, DRAFTS_STORAGE_KEY, PROACTIVE_DM_KEY, PROACTIVE_GROUP_KEY, ATTEMPTS_KEY,
      'mayday_sim_chat_reconnect_v1', glassKey, CHAT_THEME_KEY, 'mayday_sim_chat_bg_v1', 'mayday_sim_chat_real_world_v1'
    ];
    keys.forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    ui.darkTheme = 'mayday';
    applyChatTheme();
    if (chatSaves && typeof chatSaves.purgeAllSaves === 'function') {
      try { await chatSaves.purgeAllSaves(); } catch (e) {}
    }
    if (typeof indexedDB !== 'undefined') {
      await new Promise(function (resolve) {
        try {
          const req = indexedDB.deleteDatabase('mayday_sim_chat_wallpaper');
          req.onsuccess = function () { resolve(); };
          req.onerror = function () { resolve(); };
          req.onblocked = function () { resolve(); };
        } catch (e) {
          resolve();
        }
      });
    }
  }

  async function importFullBackup(bundle, options) {
    if (!bundle || typeof bundle !== 'object' || !Array.isArray(bundle.saves) || !bundle.saves.length) {
      return { ok: false, error: '備份檔裡沒有有效的聊天室資料' };
    }
    if (!chatSaves || ui.savesBusy || !canWriteChat()) throw new Error('目前無法匯入聊天存檔，請先檢查聊天室');
    const append = options?.append !== false;
    await chatSaves.init(captureCurrentSaveData);
    const previous = new Map();
    ui.savesBusy = true;
    try {
      if (!append) {
        await syncBgBeforeLeaveSave();
        await chatSaves.syncActive(captureCurrentSaveData);
        clearTimeout(chatSaveSyncTimer);
        changingLine = true;
      }
      await chatSaves.replaceAllSaves(bundle.saves, bundle.activeId, append, function (activeData) {
        // 聊天中的資料也有一份存在瀏覽器，整批寫入失敗時必須一起復原。
        [CHAT_STORAGE_KEY, PROFILE_STORAGE_KEY, MEMORY_STORAGE_KEY, CALENDAR_STORAGE_KEY, STATUS_STORAGE_KEY,
          PROACTIVE_DM_KEY, PROACTIVE_GROUP_KEY, 'mayday_sim_chat_reconnect_v1', CHAT_API_OVERRIDE_KEY, glassKey, CHAT_THEME_KEY]
          .forEach(key => previous.set(key, localStorage.getItem(key)));
        storeLoadedSaveData(activeData, true);
        if (options?.includeApi && typeof bundle.chatApiOverrideId === 'string') {
          if (bundle.chatApiOverrideId) localStorage.setItem(CHAT_API_OVERRIDE_KEY, bundle.chatApiOverrideId);
          else localStorage.removeItem(CHAT_API_OVERRIDE_KEY);
        }
        if (bundle.glass && typeof bundle.glass === 'object') localStorage.setItem(glassKey, JSON.stringify(bundle.glass));
        if (typeof bundle.darkTheme === 'string') {
          const restoredTheme = normalizeChatTheme(bundle.darkTheme);
          if (restoredTheme === 'mayday') localStorage.removeItem(CHAT_THEME_KEY);
          else localStorage.setItem(CHAT_THEME_KEY, restoredTheme);
        }
      });
    } catch (err) {
      const changed = Array.from(previous).filter(([key, value]) => localStorage.getItem(key) !== value);
      changed.forEach(([key]) => localStorage.removeItem(key));
      changed.forEach(([key, value]) => { if (value !== null) localStorage.setItem(key, value); });
      throw err;
    } finally {
      changingLine = false;
      ui.savesBusy = false;
    }
    if (!append) {
      activateStoredChat();
      syncBgAfterEnterSave();
      if (bundle.glass && typeof bundle.glass === 'object') applyChatGlass(bundle.glass);
      if (typeof bundle.darkTheme === 'string') {
        ui.darkTheme = normalizeChatTheme(bundle.darkTheme);
        applyChatTheme();
      }
    }
    loadApiSettings(false);
    loadChatProfiles();
    loadSharedWorldbooks();
    if (chatVisible) render(false);
    return { ok: true, count: bundle.saves.length };
  }

  function canGoBackInChat() {
    if (!chatVisible) return false;
    if (callMod && callMod.isActive()) return true;
    if (
      ui.confirmAction || ui.callRecordModal || ui.voiceInspect || ui.msgEditor || ui.directorModal || ui.mediaCompose || ui.quickMem ||
      ui.selectedMsg || ui.reactDetail || ui.replyTo || ui.editMsg ||
      ui.roomSearchOpen || ui.menuOpen || ui.calEdit || ui.memEdit || ui.pendingAboutEdit ||
      ui.savesSwitchPrompt || ui.savesMode || ui.savesRenameId || ui.savesDeleteId || ui.savesMenuId
    ) return true;
    if (ui.view !== 'list') return true;
    return Boolean(isEmbedded && window.MaydayMainHost && typeof window.MaydayMainHost.openHome === 'function');
  }

  function syncChatBackGuard() {
    if (isEmbedded) {
      if (window.MaydayMainHost && typeof window.MaydayMainHost.syncBackGuard === 'function') {
        window.MaydayMainHost.syncBackGuard();
      }
      return;
    }
    try {
      if (!canGoBackInChat()) return;
      if (history.state && history.state.maydayBackGuard) return;
      history.pushState(Object.assign({}, history.state || {}, { maydayBackGuard: true }), '');
    } catch (e) { /* 瀏覽器限制時不影響遊玩 */ }
  }

  function cancelPendingEdit() {
    const flow = flows[ui.activeRoomId];
    if (!flow?.reroll?.edit) return false;
    flow.turnSeq++;
    cancelReplyTimers(flow, true);
    updateRoomSurface(false);
    return true;
  }

  function handleChatSystemBack() {
    if (!chatVisible) return false;
    if (callMod && callMod.isActive()) {
      if (callMod.closeCallPanel?.()) return true;
      callMod.hangup();
      return true;
    }
    if (ui.confirmAction) { ui.confirmAction = null; updateRoomOverlays(); return true; }
    if (callMod?.backFromRecord()) return true;
    if (ui.voiceInspect) { ui.voiceInspect = null; updateRoomOverlays(); return true; }
    if (ui.msgEditor) { ui.msgEditor = null; updateRoomOverlays(); return true; }
    if (ui.directorModal) { ui.directorModal = null; updateRoomOverlays(); return true; }
    if (ui.mediaCompose) { window.MaydayRecording.cancel(ui.mediaCompose); ui.mediaCompose = null; updateRoomOverlays(); return true; }
    if (ui.quickMem) { ui.quickMem = null; updateRoomOverlays(); return true; }
    if (ui.selectedMsg || ui.reactDetail) {
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;
      updateRoomOverlays();
      return true;
    }
    if (ui.editMsg) {
      if (cancelPendingEdit()) return true;
      if (ui.editMsg.roomId === ui.activeRoomId) {
        ui.drafts[ui.activeRoomId] = '';
        savePersistedDrafts();
        const input = document.getElementById('chat-input');
        if (input) input.value = '';
        const sendBtn = document.getElementById('chat-send-btn');
        if (sendBtn) sendBtn.disabled = true;
      }
      ui.editMsg = null;
      updateRoomOverlays();
      return true;
    }
    if (ui.replyTo) { ui.replyTo = null; updateRoomOverlays(); return true; }
    if (ui.roomSearchOpen) {
      ui.roomSearchOpen = false;
      ui.roomSearchQuery = '';
      ui.roomSearchMatchIdx = 0;
      render(false);
      return true;
    }
    if (ui.menuOpen) {
      if (ui.menuPage && ui.menuPage !== 'main') {
        ui.menuPage = 'main';
      } else {
        ui.menuOpen = false;
      }
      ui.confirmClearMem = false;
      render(false);
      return true;
    }
    if (ui.calEdit) { ui.calEdit = null; render(false); return true; }
    if (ui.memEdit || ui.pendingAboutEdit) { ui.memEdit = null; ui.pendingAboutEdit = null; render(false); return true; }
    if (ui.savesSwitchPrompt || ui.savesMode || ui.savesRenameId || ui.savesDeleteId || ui.savesMenuId) {
      ui.savesSwitchPrompt = null;
      ui.savesMode = '';
      ui.savesRenameId = '';
      ui.savesDeleteId = '';
      ui.savesMenuId = '';
      render(false);
      return true;
    }
    if (ui.view === 'status-sandbox') {
      ui.statusSandbox = null;
      ui.view = 'room';
      ui.activeRoomId = 'room_test';
      ui.menuOpen = false;
      render(false);
      return true;
    }
    if (ui.view === 'room') {
      clearCalendarToast(true);
      ui.confirmResetAll = false;
      ui.view = 'list';
      ui.activeRoomId = '';
      ui.menuOpen = false;
      ui.errorText = '';
      ui.roomSearchOpen = false;
      ui.roomSearchQuery = '';
      ui.roomSearchMatchIdx = 0;
      ui.selectedMsg = null;
      ui.callRecordModal = null;
      ui.msgEditor = null;
      ui.voiceInspect = null;
      ui.directorModal = null;
      ui.quickMem = null;
      render(false);
      return true;
    }
    if (ui.view === 'room-memory') {
      ui.view = 'room';
      ui.memMenuKey = '';
      ui.memEdit = null;
      ui.confirmClearMem = false;
      render(true);
      return true;
    }
    if (ui.view === 'all-memory') {
      ui.memMenuKey = '';
      ui.memEdit = null;
      if (ui.memBackView === 'room-memory' && ui.activeRoomId) ui.view = 'room-memory';
      else if (ui.memBackView === 'profile-menu') ui.view = 'profile-menu';
      else ui.view = 'list';
      render(false);
      return true;
    }
    if (ui.view === 'calendar') {
      ui.calEdit = null;
      if (ui.calBackView === 'room' && ui.activeRoomId) { ui.view = 'room'; render(true); }
      else if (ui.calBackView === 'profile-menu') { ui.view = 'profile-menu'; render(false); }
      else { ui.view = 'list'; render(false); }
      return true;
    }
    if (ui.view === 'profile-detail') {
      ui.view = ui.profileBackView === 'list' ? 'list' : 'profile-menu';
      render(false);
      return true;
    }
    if (ui.view === 'voice-settings' || ui.view === 'proactive-dm' || ui.view === 'chat-saves') {
      ui.view = 'profile-menu';
      render(false);
      return true;
    }
    if (ui.view === 'chat-save-carry') {
      ui.carryState = null;
      ui.view = ui.carryBackView === 'profile-detail' ? 'profile-detail' : 'chat-saves';
      render(false);
      return true;
    }
    if (ui.view === 'profile-menu') {
      ui.view = 'list';
      render(false);
      return true;
    }
    if (ui.view === 'list' && isEmbedded && window.MaydayMainHost && typeof window.MaydayMainHost.openHome === 'function') {
      closeChat();
      window.MaydayMainHost.openHome();
      return true;
    }
    return false;
  }

  if (!isEmbedded) {
    window.addEventListener('popstate', function () {
      if (handleChatSystemBack()) {
        syncChatBackGuard();
      }
    });
  }

  window.MaydayChatApp = {
    open: openChat,
    openProfileMenu: function () {
      openChat('', { chatView: 'profile-menu' });
    },
    close: closeChat,
    isOpen: function () { return chatVisible; },
    chatStorageReady: () => chatReady,
    needsRescue: () => !!readIssue,
    restoreWorld, rescueWorld,
    canGoBack: canGoBackInChat,
    handleSystemBack: handleChatSystemBack,
    dismissNotification: function () { dismissDmNotification(true); },
    exportFullBackup: exportFullBackup,
    validateFullBackup: validateFullBackup,
    importFullBackup: importFullBackup,
    purgeAllData: purgeAllData,
    reloadApi: function () {
      loadApiSettings(false);
      loadChatProfiles();
      loadSharedWorldbooks();
    },
    getTheme: function () { return normalizeChatTheme(ui.darkTheme); },
    syncTheme: function (isLight) {
      ui.lightTheme = Boolean(isLight);
      if (chatVisible) render(false);
    }
  };

  // 每 30 秒靜默刷新一次狀態列與私訊標題狀態，讓「在線（3 分鐘）」到期後會自然切回日常活動
  setInterval(function () {
    if (chatPaused()) return;
    syncAllBusyReleases(Date.now());
    if (!chatVisible) return;
    if (ui.view === 'room' && ui.activeRoomId && !ui.activeRoomId.startsWith('group_')) {
      const statusHost = document.getElementById('chat-room-status');
      if (statusHost) statusHost.innerHTML = renderRoomStatusHTML(ui.activeRoomId);
    } else if (ui.view === 'list') {
      const strip = document.querySelector('.line-status-strip');
      if (strip && strip.outerHTML) {
        strip.outerHTML = renderMemberStatusStrip();
      }
    }
  }, 30000);

  if (!isEmbedded || window.MaydayMainHost) {
    loadApiSettings();
    loadSharedWorldbooks();
  }
  if (window.MaydayChatRealWorld) {
    window.MaydayChatRealWorld.configure({
      isEnabled: function () { return playerProfile.realWorldSync !== false; },
      onUpdated: function () { if (chatVisible) render(false); }
    });
    window.MaydayChatRealWorld.refresh(false);
  }
  chatReady = startChatStorage();
  chatReady.then(() => {
    newYearChat?.tick();
    if (newYearChat && !chatPaused() && Date.now() < window.MaydayNewYear.start) bgPush?.scheduleSync();
  });
  window.addEventListener('focus', function () {
    checkOtherChatPage();
    newYearChat?.wake();
    loadSharedWorldbooks();
    if (window.MaydayChatRealWorld) window.MaydayChatRealWorld.refresh(false);
    if (bgPush) bgPush.pullNow();
  });
  document.addEventListener('visibilitychange', function () {
    if (isPurgingChat) return;
    if (document.hidden) {
      cancelProactiveDm();
      stopAutoGroup();
    }
    if (!document.hidden) {
      newYearChat?.wake();
      if (callMod && callMod.isActive()) callMod.onVisibilityRestore();
      syncAppBadge();
      if (ui.menuOpen && ui.activeRoomId === 'room_test' && bgPush) bgPush.requestTestLog('read');
      loadSharedWorldbooks();
      if (window.MaydayChatRealWorld) window.MaydayChatRealWorld.refresh(false);
    }
  });
  syncAppBadge();
  setInterval(checkProactiveDm, 30000);
  setInterval(checkProactiveGroup, 30000);
  setInterval(function () { if (!document.hidden && !chatPaused()) touchReconnectSeen(); }, 60000);
  document.addEventListener('visibilitychange', function () {
    if (chatPaused()) return;
    if (document.hidden) {
      if (typeof handlePageHidden === 'function') handlePageHidden();
      touchReconnectSeen();
      if (chatSaves && !chatPaused()) chatSaves.syncActive(captureCurrentSaveData).catch(reportChatWriteError);
      if (bgPush) bgPush.syncNow({ silent: true, keepalive: true });
    } else {
      if (bgPush) {
        bgPush.pullNow().then(function () {
          setTimeout(checkReconnectCatchup, 1200);
        });
      } else {
        setTimeout(checkReconnectCatchup, 2000);
      }
    }
  });
  if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof navigator.serviceWorker.addEventListener === 'function') {
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (bgPush && ui.menuOpen && ui.activeRoomId === 'room_test') bgPush.requestTestLog('read');
    });
    navigator.serviceWorker.addEventListener('message', function (ev) {
      const msg = ev && ev.data;
      if (msg && msg.type === 'mayday-test-log-result') {
        if (bgPush) bgPush.showTestLog(msg.log);
      } else if (msg && msg.type === 'mayday-open-chat') {
        const targetRoom = (msg.roomId === 'room_test' || msg.roomId === GROUP_ROOM_ID || MEMBER_IDS.includes(msg.roomId)) ? msg.roomId : '';
        if (isEmbedded) {
          openChat(targetRoom);
        } else if (targetRoom) {
          const item = document.querySelector('[data-id="' + targetRoom + '"], [data-room-id="' + targetRoom + '"]');
          if (item) item.click();
        }
        if (bgPush) bgPush.pullNow();
      } else if (msg && msg.type === 'mayday-chat-push-received') {
        if (bgPush) bgPush.pullNow();
      } else if (msg && msg.type === 'mayday-push-sub-changed') {
        if (bgPush) bgPush.syncNow({ silent: true });
      }
    });
  }
  if (chatHost) updateWallpaper('load');
  if (!isEmbedded) {
    document.documentElement.setAttribute('data-chat-active', '1');
    render(false);
    const homeRoom = new URLSearchParams(location.search).get('room');
    if (homeRoom === GROUP_ROOM_ID || MEMBER_IDS.includes(homeRoom)) {
      document.querySelector('.line-status-item[data-id="' + homeRoom + '"], [data-room-id="' + homeRoom + '"]')?.click();
    }
  } else if (typeof location !== 'undefined' && location.hash === '#chat') {
    const homeRoom = new URLSearchParams(location.search).get('room');
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    openChat((homeRoom === 'room_test' || homeRoom === GROUP_ROOM_ID || MEMBER_IDS.includes(homeRoom)) ? homeRoom : '');
  }
})();
