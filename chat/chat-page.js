(function () {
  const CHAT_STORAGE_KEY = 'mayday_sim_chat_v1';
  const PROACTIVE_DM_KEY = 'mayday_sim_chat_proactive_dm_v1';
  const ATTEMPTS_KEY = 'mayday_sim_chat_proactive_attempts_v1';
  const initiative = window.MaydayInitiative;
  const PROFILE_STORAGE_KEY = 'mayday_sim_chat_profile_v1';
  const MEMORY_STORAGE_KEY = 'mayday_sim_chat_memory_v1';
  const STATUS_STORAGE_KEY = 'mayday_sim_chat_status_v1';
  const CALENDAR_STORAGE_KEY = 'mayday_sim_chat_calendar_v1';
  const MAX_HISTORY_MESSAGES = 24;
  const MAX_DAILY_CONTEXT_MESSAGES = 60;
  const MIN_TAIL_CONTEXT_MESSAGES = 6;
  const MAX_CROSS_DM_MESSAGES = 8;
  const RECENT_ACTIVE_WINDOW_MS = 3 * 60000;
  const STATUS_DEFAULT_TTL_MS = 3 * 60 * 60000;
  const STATUS_SLEEP_TTL_MS = 6 * 60 * 60000;
  const DAY_RESET_HOUR = 5;
  const SESSION_GAP_MS = 5 * 60 * 60000;
  const MAX_REPLY_BUBBLES = 5;
  const MAX_GROUP_REPLY_BUBBLES = 6;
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
        burstHint: '短句分段、想到下一句就另傳一則（通常 1～3 則短訊，偶爾只丟一句就停）'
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
        burstHint: '忙時簡短俐落，講到興頭上就順著說下去，純文字'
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
        burstHint: '沉穩完整、不疾不徐（通常 1～2 則較完整的句子）'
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
        burstHint: '短句連發、一條一則、反應快愛接梗（通常 2～4 則短訊）'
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
        burstHint: '溫和家常、節奏平穩（通常 1～2 則，偶爾帶省略號）'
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
      unread: 3,
      preview: '阿信：好喔，那我順便點一杯無糖的',
      messages: [
        { from: 'them', senderId: 'char_monster', text: '大家今天練完團要不要去吃東西', time: '20:24' },
        { from: 'them', senderId: 'char_stone', text: '都可以，不要太辣就好。', time: '20:25' },
        { from: 'them', senderId: 'char_masa', text: '先投票決定吃什麼，冠佑負責結帳', time: '20:27' },
        { from: 'them', senderId: 'char_ming', text: '喂怎麼每次都直接幫我決定', time: '20:29' },
        { from: 'them', senderId: 'char_ashin', text: '好喔，那我順便點一杯無糖的', time: '20:30' }
      ]
    },
    {
      id: 'char_ashin',
      time: '昨天',
      lastActivityAt: 5,
      unread: 2,
      preview: '突然有點餓，你今天吃過了嗎',
      messages: [
        { from: 'them', text: '剛剛才從錄音室出來', time: '21:21' },
        { from: 'them', text: '路邊那家便利商店的關東煮味道飄好遠', time: '21:21' },
        { from: 'them', text: '突然有點餓，你今天吃過了嗎', time: '21:22' }
      ]
    },
    {
      id: 'char_monster',
      time: '昨天',
      lastActivityAt: 4,
      unread: 1,
      preview: '聲音超猛，下次彈給你聽',
      messages: [
        { from: 'them', text: '剛調完一顆新效果器', time: '19:46' },
        { from: 'them', text: '聲音超猛，下次彈給你聽', time: '19:47' }
      ]
    },
    {
      id: 'char_stone',
      time: '昨天',
      lastActivityAt: 3,
      unread: 0,
      preview: '風很涼，你今天過得還好嗎？',
      messages: [
        { from: 'them', text: '剛剛在河堤邊散步，天空剛好變橘紅色。', time: '18:08' },
        { from: 'them', text: '風很涼，你今天過得還好嗎？', time: '18:09' }
      ]
    },
    {
      id: 'char_masa',
      time: '前天',
      lastActivityAt: 2,
      unread: 0,
      preview: '先幫你留著，記得請我喝杯咖啡當跑腿費',
      messages: [
        { from: 'them', text: '你上次提過的那張黑膠我剛剛在二手店翻到了', time: '21:14' },
        { from: 'them', text: '先幫你留著，記得請我喝杯咖啡當跑腿費', time: '21:15' }
      ]
    },
    {
      id: 'char_ming',
      time: '前天',
      lastActivityAt: 1,
      unread: 0,
      preview: '記得多加件衣服，別忙到太晚囉',
      messages: [
        { from: 'them', text: '剛整理完東西準備收工，今天天氣變涼了', time: '21:05' },
        { from: 'them', text: '記得多加件衣服，別忙到太晚囉', time: '21:06' }
      ]
    }
  ];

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
    view: 'list', // 'list' | 'room' | 'room-memory' | 'all-memory' | 'profile-menu' | 'profile-detail' | 'calendar'
    activeRoomId: '',
    drafts: {},
    errorText: '',
    menuOpen: false,
    menuPage: 'main', // 'main' | 'settings' | 'calendar'
    confirmClearMem: false,
    memTab: 'aboutYou', // 'aboutYou' | 'recentLife' | 'sharedMemories' | 'promises' | 'logs'
    memBackView: 'room', // 從總記憶庫返回哪裡（'room-memory' | 'list'）
    memAllFilter: 'all_items', // 'all_items' | 'group_mayday' | 'char_ashin' | ...
    memMenuKey: '', // 目前打開「⋮」選單的項目 key
    memEdit: null,  // { section, roomId, id, text, date, whoKnows, isNew }
    profileBackView: 'profile-menu', // 'list' | 'profile-menu'
    profileRelTab: 'char_ashin', // 個人檔案「與五人的關係」五格切換目前選中的成員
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
    replyTo: null, // 準備引用回覆的目標 { roomId, msgIdx, senderName, text }
    quickMem: null // 從泡泡快速加入記憶庫的彈窗 { roomId, section, text, whoKnows }
  };
  let calToastTimer = null;
  let calToastFadeTimer = null;
  const GROUP_PRIVATE_DM_COOLDOWN_MS = 10 * 60 * 1000;
  let lastGroupPrivateDmAt = 0;
  let dmNotifyTimer = null;
  let dmNotifyFadeTimer = null;
  let groupPrivateDmTimer = null;
  let groupPrivateDmSecondTimer = null;

  function dismissDmNotification(immediate) {
    if (dmNotifyTimer) { clearTimeout(dmNotifyTimer); dmNotifyTimer = null; }
    if (dmNotifyFadeTimer) { clearTimeout(dmNotifyFadeTimer); dmNotifyFadeTimer = null; }
    const existing = document.getElementById('chat-dm-notify-banner');
    if (!existing) return;
    if (immediate) {
      existing.remove();
      return;
    }
    existing.classList.add('is-leaving');
    dmNotifyFadeTimer = setTimeout(function () {
      dmNotifyFadeTimer = null;
      existing.remove();
    }, 260);
  }

  function enableDmSwipe(banner) {
    let start = null;
    let dragged = false;
    banner.addEventListener('pointerdown', function (e) {
      if (!e.isPrimary || e.button !== 0 || banner.classList.contains('is-leaving')) return;
      const target = e.target.closest('button') || banner;
      target.setPointerCapture(e.pointerId);
      start = { id: e.pointerId, y: e.clientY, time: e.timeStamp };
      dragged = false;
    });
    banner.addEventListener('pointermove', function (e) {
      if (!start || e.pointerId !== start.id) return;
      const dy = e.clientY - start.y;
      if (!dragged && Math.abs(dy) < 6) return;
      dragged = true;
      banner.classList.add('is-dragging');
      banner.style.transform = 'translateY(' + Math.min(0, dy) + 'px)';
    });
    function finish(e) {
      if (!start || e.pointerId !== start.id) return;
      const distance = start.y - e.clientY;
      const flick = distance > 12 && distance / Math.max(1, e.timeStamp - start.time) > 0.45;
      start = null;
      banner.classList.remove('is-dragging');
      banner.style.transform = '';
      if (banner.isConnected && e.type === 'pointerup' && (distance >= 30 || flick)) {
        dragged = true;
        dismissDmNotification(false);
      }
    }
    banner.addEventListener('pointerup', finish);
    banner.addEventListener('pointercancel', finish);
    banner.addEventListener('lostpointercapture', finish);
    banner.addEventListener('click', function (e) {
      // 上滑後瀏覽器可能補送一次點擊，避免誤開聊天室。
      if ((dragged && e.detail) || banner.classList.contains('is-leaving')) e.stopPropagation();
    });
  }

  function showDmNotification(senderId, previewText) {
    if (!senderId || !MEMBERS[senderId]) return;
    dismissDmNotification(true);
    const appEl = document.getElementById('app');
    if (!appEl) return;
    const name = memberDisplayName(senderId);
    const banner = document.createElement('div');
    banner.id = 'chat-dm-notify-banner';
    banner.className = 'line-dm-notify is-arriving';
    banner.setAttribute('role', 'status');
    banner.innerHTML =
      '<button class="line-dm-notify-main" type="button" data-act="open-dm-notify" data-id="' + esc(senderId) + '">' +
        avatarHTML(senderId, 'line-dm-notify-avatar') +
        '<div class="line-dm-notify-body">' +
          '<div class="line-dm-notify-head">' +
            '<span class="line-dm-notify-name">' + esc(name) + '</span>' +
            '<span class="line-dm-notify-tag">現在</span>' +
          '</div>' +
          '<div class="line-dm-notify-preview">' + esc(trimQuoteSnippet(previewText, 44)) + '</div>' +
        '</div>' +
      '</button>' +
      '<button class="line-dm-notify-close" type="button" data-act="dismiss-dm-notify" aria-label="關閉通知">✕</button>';
    appEl.appendChild(banner);
    enableDmSwipe(banner);
    // 先確定橫幅在畫面外的位置，滑入途中也能直接接手拖動。
    banner.getBoundingClientRect();
    banner.classList.remove('is-arriving');
    dmNotifyTimer = setTimeout(function () {
      dmNotifyTimer = null;
      if (banner.isConnected) dismissDmNotification(false);
    }, 500 + 6500);
  }

  function refreshRoomBackUnreadBadge() {
    if (ui.view !== 'room' || !ui.activeRoomId) return;
    const backBtn = document.querySelector('.line-room-back');
    if (!backBtn) return;
    const totalUnread = ROOMS.reduce(function (sum, r) {
      return sum + (r.id === ui.activeRoomId ? 0 : (r.unread || 0));
    }, 0);
    let badge = backBtn.querySelector('.line-room-unread');
    if (totalUnread > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'line-room-unread';
        backBtn.appendChild(badge);
      }
      badge.textContent = String(totalUnread);
    } else if (badge) {
      badge.remove();
    }
  }

  function pushIncomingDmBubble(senderId, text, showBanner, proactive) {
    const dmRoom = ROOMS.find(function (r) { return !r.isGroup && r.id === senderId; });
    if (!dmRoom || !text) return;
    const nowTs = Date.now();
    const nowText = formatTimeOf(new Date(nowTs));
    const bubble = { from: 'them', text: text, time: nowText, ts: nowTs };
    if (proactive) bubble.proactive = true;
    dmRoom.messages.push(bubble);
    dmRoom.preview = text;
    dmRoom.time = nowText;
    dmRoom.lastActivityAt = nowTs;
    const viewingThisDm = (ui.view === 'room' && ui.activeRoomId === senderId);
    if (viewingThisDm) {
      dmRoom.unread = 0;
    } else {
      dmRoom.unread = (dmRoom.unread || 0) + 1;
    }
    saveRooms();
    if (viewingThisDm) {
      updateRoomSurface(true);
    } else {
      if (ui.view === 'list') {
        const resultsEl = document.getElementById('chat-list-results');
        if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
      } else if (ui.view === 'room') {
        refreshRoomBackUnreadBadge();
      }
      if (showBanner) showDmNotification(senderId, text);
    }
  }

  function scheduleGroupPrivateDm(payload) {
    if (!payload || !payload.senderId || !Array.isArray(payload.messages) || !payload.messages.length) return;
    if (Date.now() - lastGroupPrivateDmAt < GROUP_PRIVATE_DM_COOLDOWN_MS) return;
    if (groupPrivateDmTimer) { clearTimeout(groupPrivateDmTimer); groupPrivateDmTimer = null; }
    if (groupPrivateDmSecondTimer) { clearTimeout(groupPrivateDmSecondTimer); groupPrivateDmSecondTimer = null; }
    const senderId = payload.senderId;
    const msgs = payload.messages.slice(0, 2);
    const delayMs = randomBetween(4000, 7500);
    groupPrivateDmTimer = setTimeout(function () {
      groupPrivateDmTimer = null;
      lastGroupPrivateDmAt = Date.now();
      pushIncomingDmBubble(senderId, msgs[0], true);
      if (msgs[1]) {
        groupPrivateDmSecondTimer = setTimeout(function () {
          groupPrivateDmSecondTimer = null;
          pushIncomingDmBubble(senderId, msgs[1], false);
        }, randomBetween(1800, 3200));
      }
    }, delayMs);
  }

  // 主動私訊只在聊天室可見時運作。未啟用時沒有時間戳，重整也沿用原本的等待時間。
  let proactiveRequest = null;
  let proactiveError = '';
  let roomsChangedElsewhere = false;

  function showDmTestStatus(message) {
    const status = document.getElementById('dm-test-status');
    if (!status) return;
    status.textContent = message;
    document.getElementById('dm-test-member').disabled = !!proactiveRequest;
    document.querySelector('[data-act="test-proactive-dm"]').disabled = !!proactiveRequest;
  }

  function nextProactiveTime() {
    try { return Number(localStorage.getItem(PROACTIVE_DM_KEY)) || 0; }
    catch (e) { return 0; }
  }

  function cancelProactiveDm() {
    if (proactiveRequest) proactiveRequest.controller.abort();
    proactiveRequest = null;
    Object.keys(flows).forEach(function (id) {
      const flow = flows[id];
      if (!flow.apiResult?.proactive) return;
      cancelReplyTimers(flow, false);
      if (ui.view === 'room' && ui.activeRoomId === id) updateRoomSurface(false);
    });
    showDmTestStatus('已取消。');
  }

  function setProactiveDm(enabled) {
    cancelProactiveDm();
    proactiveError = '';
    try {
      if (enabled) localStorage.setItem(PROACTIVE_DM_KEY, String(Date.now() + randomBetween(120000, 240000)));
      else localStorage.removeItem(PROACTIVE_DM_KEY);
    } catch (e) {
      proactiveError = '無法儲存設定，這頁已暫停主動私訊。';
    }
  }

  function dmBlockReason(room) {
    if (room.id === ui.activeRoomId) return '正在此房';
    if (!MEMBERS[room.id].profile) return '載入中';
    const flow = getFlow(room.id);
    return flow.debouncing || flow.abortController || flow.playingBubbles || flow.isTyping || flow.apiResult
      ? '正在回覆' : '';
  }

  function evaluateDm(room, now) {
    const live = getMemberLiveStatus(room.id, now);
    const last = room.messages[room.messages.length - 1];
    const lastTs = isRealTs(last?.ts) ? last.ts : 0;
    let blocked = dmBlockReason(room);
    if (!blocked && ui.drafts[room.id]) blocked = '有草稿';
    if (!blocked && lastTs && room.unread) blocked = '尚有未讀';
    if (!blocked && last?.failed) blocked = '傳送失敗';
    let unansweredAt = 0;
    for (let i = room.messages.length - 1; i >= 0; i--) {
      const msg = room.messages[i];
      if (msg.from === 'me') break;
      if (msg.proactive) { unansweredAt = msg.ts; break; }
    }
    return initiative.evaluate({
      id: room.id, relation: playerProfile.relations[room.id].relation, live,
      lastContact: Math.max(lastTs, live.lastActiveTs || 0), unansweredAt, blocked, now
    });
  }

  function initiativeRows(now) {
    return ROOMS.filter(room => !room.isGroup).map(room => evaluateDm(room, now));
  }

  function recentAttempts(now) {
    const saved = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '[]');
    return saved.filter(t => Number.isFinite(t) && t > now - 3600000).slice(-2);
  }

  function simulateDm() {
    const rows = initiativeRows(Date.now());
    const { hits, winner } = initiative.draw(rows);
    const result = winner
      ? hits.map(row => MEMBERS[row.id].name).join('、') + '想開口，這輪由' + MEMBERS[winner.id].name + '傳訊。'
      : '這輪沒有人想開口。';
    document.getElementById('dm-simulation').innerHTML = rows.map(row => {
      const factors = Object.entries(row.points).map(([key, n]) => key + (n >= 0 ? ' +' : ' ') + n);
      if (row.factor < 1) factors.push('未回覆 × 0.25');
      return '<details><summary>' + esc(MEMBERS[row.id].name) + ' · ' +
        (row.blocked || row.score + ' 分 · ' + Number((row.chance * 100).toFixed(2)) + '%') +
        '</summary>' + esc(row.label + '｜' + factors.join('、')) + '</details>';
    }).join('') + '<div role="status">' + esc(result) + '</div>';
  }

  function canReceiveProactiveDm(manual) {
    if (manual) return !document.hidden && !roomsChangedElsewhere && isProfileReady(apiState.active);
    return !document.hidden && !roomsChangedElsewhere && !proactiveError &&
      (ui.view === 'list' || (ui.view === 'room' && !ui.menuOpen)) &&
      !groupPrivateDmTimer && !groupPrivateDmSecondTimer && isProfileReady(apiState.active);
  }

  async function checkProactiveDm(testMember) {
    const manual = typeof testMember === 'string';
    const due = nextProactiveTime();
    const now = Date.now();
    if (!due || proactiveRequest || (!manual && now < due)) return;
    if (!canReceiveProactiveDm(manual)) {
      if (manual) showDmTestStatus(roomsChangedElsewhere ? '請先重新整理聊天室。' : '請先在主線設定 AI 連線。');
      return;
    }
    let room;
    let next = due;
    if (manual) {
      const eligible = ROOMS.filter(r => !r.isGroup && (!testMember || r.id === testMember) && !dmBlockReason(r));
      if (!eligible.length) {
        showDmTestStatus('成員正在回覆或尚未載入，請稍後再試。');
        return;
      }
      room = eligible[randomBetween(0, eligible.length - 1)];
    } else {
      try {
        const attempts = recentAttempts(now);
        next = initiative.nextAllowed(attempts, now);
        if (next > now) {
          localStorage.setItem(PROACTIVE_DM_KEY, String(next));
          return;
        }
        // 沒人想傳也要等下一輪。重開頁面時不補抽離開期間的輪次。
        next = now + initiative.interval;
        localStorage.setItem(PROACTIVE_DM_KEY, String(next));
        const { winner } = initiative.draw(initiativeRows(now));
        if (!winner) return;
        room = ROOMS.find(r => r.id === winner.id);
        localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts.concat(now)));
      } catch (e) {
        proactiveError = '無法安排下一次主動私訊，這頁已暫停。';
        return;
      }
    }
    const request = { room, controller: new AbortController() };
    proactiveRequest = request;
    let feedback = '這次測試已取消。';
    if (manual) showDmTestStatus(memberDisplayName(room.id) + '正在準備私訊…');
    try {
      const result = await connection.callLLM(buildChatMessages(room, true), null, null, apiState.active, request.controller.signal);
      if (proactiveRequest !== request || nextProactiveTime() !== next || !canReceiveProactiveDm(manual) ||
          !ROOMS.includes(room) || (manual ? dmBlockReason(room) : evaluateDm(room, Date.now()).blocked)) return;
      const opening = parseChatResponse(result.content, room.id, true);
      if (opening.noReply || !opening.bubbles.length) {
        if (manual) feedback = '這次沒有想傳的話。';
        return;
      }
      // 第一則顯示通知，其餘沿用一般私訊的打字節奏，玩家插話就停。
      pushIncomingDmBubble(room.id, opening.bubbles.shift().text, true, true);
      if (opening.bubbles.length) {
        const flow = getFlow(room.id);
        flow.apiResult = { proactive: true, bubbles: opening.bubbles };
        flow.playingBubbles = true;
        playBubbleStep(room.id, ++flow.turnSeq, false);
      }
      if (manual) feedback = memberDisplayName(room.id) + '已傳來私訊，可到聊天室查看。';
    } catch (e) {
      if (manual) feedback = '測試失敗，請檢查 AI 連線或回覆格式。';
      else if (!request.controller.signal.aborted) proactiveError = '產生訊息失敗，已暫停。檢查 AI 設定後可關閉再開啟。';
    } finally {
      if (proactiveRequest === request) {
        proactiveRequest = null;
        showDmTestStatus(manual ? feedback : '');
      }
    }
  }

  window.addEventListener('storage', function (event) {
    // 另一頁已改過聊天記錄時，這頁不能用舊內容自動覆寫。
    if (!event.key || event.key === CHAT_STORAGE_KEY) roomsChangedElsewhere = true;
    if (roomsChangedElsewhere || event.key === PROACTIVE_DM_KEY) {
      cancelProactiveDm();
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
    if (host) host.innerHTML = renderRoomCalToastHTML();
    calToastTimer = setTimeout(function () {
      calToastTimer = null;
      clearCalendarToast(false);
    }, 4500);
  }

  const DEFAULT_RELATION_STATUS = '好朋友';
  const RELATION_PRESETS = ['好朋友', '損友', '曖昧中', '交往中'];

  function isPresetRelation(val) {
    return RELATION_PRESETS.indexOf(String(val || '').trim()) >= 0;
  }

  function isAboveFriendsRelation(val, isCustomOpen) {
    if (isCustomOpen) return true;
    const s = String(val || '').trim() || DEFAULT_RELATION_STATUS;
    return s !== '好朋友' && s !== '損友';
  }
  const PROFILE_PRIVACY_FIELDS = [
    { key: 'age', label: '年齡' },
    { key: 'birthday', label: '生日' },
    { key: 'job', label: '職業' },
    { key: 'bio', label: '簡短自介' }
  ];
  const BAND_QUICK_PRESETS = [
    { key: 'friends', label: '各自好朋友' },
    { key: 'chase_public', label: '五人公開追你' },
    { key: 'chase_secret', label: '五人各自偷追' },
    { key: 'all_public', label: '全員關係公開' },
    { key: 'all_secret', label: '全員關係保密' }
  ];

  function defaultMemberRelation() {
    return { remark: '', nickname: '', relation: DEFAULT_RELATION_STATUS, note: '', visibility: 'secret', knownBy: [] };
  }

  function defaultProfilePrivacy() {
    return { age: ['all'], birthday: ['all'], job: ['all'], bio: ['all'] };
  }

  function normalizePrivacyList(raw) {
    if (!Array.isArray(raw)) return ['all'];
    if (raw.length === 0) return [];
    if (raw.indexOf('all') >= 0) return ['all'];
    const valid = raw.filter(function (id) { return Boolean(MEMBERS[id]); });
    const unique = [];
    valid.forEach(function (id) { if (unique.indexOf(id) < 0) unique.push(id); });
    if (unique.length >= Object.keys(MEMBERS).length) return ['all'];
    return unique;
  }

  function normalizeRelVisibility(rawVis) {
    if (rawVis === 'public' || rawVis === 'custom' || rawVis === 'secret') return rawVis;
    return 'secret';
  }

  function normalizeRelKnownBy(rawList, ownerId) {
    if (!Array.isArray(rawList)) return [];
    const out = [];
    rawList.forEach(function (id) {
      if (id && id !== ownerId && MEMBERS[id] && out.indexOf(id) < 0) out.push(id);
    });
    return out;
  }

  function getProfilePrivacyList(fieldKey) {
    const p = playerProfile && playerProfile.privacy;
    if (!p || !Object.prototype.hasOwnProperty.call(p, fieldKey)) return ['all'];
    return normalizePrivacyList(p[fieldKey]);
  }

  function canMemberSeeProfileField(fieldKey, charId) {
    const list = getProfilePrivacyList(fieldKey);
    if (list.indexOf('all') >= 0) return true;
    return list.indexOf(charId) >= 0;
  }

  function canGroupSeeProfileField(fieldKey) {
    const list = getProfilePrivacyList(fieldKey);
    return list.indexOf('all') >= 0;
  }

  function doesOtherMemberKnowRelation(ownerId, viewerId) {
    if (!ownerId || !viewerId) return false;
    if (ownerId === viewerId) return true;
    const rel = playerProfile && playerProfile.relations && playerProfile.relations[ownerId];
    if (!rel) return false;
    const status = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
    if (!isAboveFriendsRelation(status, false)) return true;
    const vis = normalizeRelVisibility(rel.visibility);
    if (vis === 'public') return true;
    if (vis === 'custom') return normalizeRelKnownBy(rel.knownBy, ownerId).indexOf(viewerId) >= 0;
    return false;
  }

  function formatRelationVisibilityForPrompt(ownerId, rel) {
    const status = String((rel && rel.relation) || '').trim() || DEFAULT_RELATION_STATUS;
    if (!isAboveFriendsRelation(status, false)) return '';
    const vis = normalizeRelVisibility(rel && rel.visibility);
    if (vis === 'public') return '全員知情';
    if (vis === 'custom') {
      const known = normalizeRelKnownBy(rel && rel.knownBy, ownerId);
      if (!known.length) return '僅當事人知情，其他團員不知情';
      const names = known.map(function (id) { return (MEMBERS[id] && MEMBERS[id].name) || id; });
      return '僅' + names.join('、') + '知情，其餘團員不知情';
    }
    return '僅當事人知情，其他團員不知情';
  }

  function defaultGroupSetting() {
    return { name: '', avatar: '', note: '' };
  }

  function defaultPlayerProfile() {
    return {
      name: '',
      age: '',
      birthday: '',
      job: '',
      bio: '',
      avatar: '',
      cover: '',
      privacy: defaultProfilePrivacy(),
      _updatedAt: 0,
      relations: {
        char_ashin: defaultMemberRelation(),
        char_monster: defaultMemberRelation(),
        char_stone: defaultMemberRelation(),
        char_masa: defaultMemberRelation(),
        char_ming: defaultMemberRelation()
      },
      groups: {
        group_mayday: defaultGroupSetting()
      }
    };
  }

  function getGroupSettings(roomId) {
    if (!playerProfile.groups || typeof playerProfile.groups !== 'object') {
      playerProfile.groups = {};
    }
    if (!playerProfile.groups[roomId]) {
      playerProfile.groups[roomId] = defaultGroupSetting();
    }
    return playerProfile.groups[roomId];
  }

  function groupDisplayTitle(room) {
    const gs = getGroupSettings(room.id);
    if (gs && gs.name && gs.name.trim()) return gs.name.trim();
    return room.title || room.id;
  }

  function loadPlayerProfile() {
    const base = defaultPlayerProfile();
    try {
      if (!window.localStorage) return base;
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      base.name = typeof saved.name === 'string' ? saved.name : '';
      base.age = typeof saved.age === 'string' ? saved.age : '';
      base.birthday = typeof saved.birthday === 'string' ? saved.birthday : '';
      base.job = typeof saved.job === 'string' ? saved.job : '';
      base.bio = typeof saved.bio === 'string' ? saved.bio : '';
      base.avatar = typeof saved.avatar === 'string' ? saved.avatar : '';
      base.cover = typeof saved.cover === 'string' ? saved.cover : '';
      if (saved.privacy && typeof saved.privacy === 'object') {
        PROFILE_PRIVACY_FIELDS.forEach(function (f) {
          if (Object.prototype.hasOwnProperty.call(saved.privacy, f.key)) {
            base.privacy[f.key] = normalizePrivacyList(saved.privacy[f.key]);
          }
        });
      }
      base._updatedAt = Number(saved._updatedAt) || 0;
      if (saved.relations && typeof saved.relations === 'object') {
        Object.keys(base.relations).forEach(function (id) {
          const r = saved.relations[id];
          if (r && typeof r === 'object') {
            base.relations[id] = {
              remark: typeof r.remark === 'string' ? r.remark : '',
              nickname: typeof r.nickname === 'string' ? r.nickname : '',
              relation: typeof r.relation === 'string' && r.relation.trim() ? r.relation : DEFAULT_RELATION_STATUS,
              note: typeof r.note === 'string' ? r.note : '',
              visibility: normalizeRelVisibility(r.visibility),
              knownBy: normalizeRelKnownBy(r.knownBy, id)
            };
          }
        });
      }
      if (saved.groups && typeof saved.groups === 'object') {
        Object.keys(saved.groups).forEach(function (gid) {
          const g = saved.groups[gid];
          if (g && typeof g === 'object') {
            base.groups[gid] = {
              name: typeof g.name === 'string' ? g.name : '',
              avatar: typeof g.avatar === 'string' ? g.avatar : '',
              note: typeof g.note === 'string' ? g.note : ''
            };
          }
        });
      }
      return base;
    } catch (e) {
      return base;
    }
  }

  let profileSyncTimer = null;

  function savePlayerProfile(syncToMain) {
    if (syncToMain) playerProfile._updatedAt = Date.now();
    try {
      if (window.localStorage) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(playerProfile));
      }
    } catch (e) { /* ignore */ }
    if (syncToMain && typeof storage.writeDefaultPlayerCard === 'function') {
      clearTimeout(profileSyncTimer);
      profileSyncTimer = setTimeout(function () {
        storage.writeDefaultPlayerCard({
          name: playerProfile.name,
          age: playerProfile.age,
          role: playerProfile.job,
          bio: playerProfile.bio,
          avatar: playerProfile.avatar,
          _updatedAt: playerProfile._updatedAt
        });
      }, 280);
    }
  }

  const GROUP_ROOM_ID = 'group_mayday';
  const MEMBER_IDS = Object.keys(MEMBERS);
  const ALL_MEM_ROOM_IDS = MEMBER_IDS.concat([GROUP_ROOM_ID]);
  const SHARED_MEM_KEYS = ['aboutYou', 'recentLife', 'promises'];

  const MEMORY_SECTIONS = [
    { key: 'aboutYou', shared: true, tabLabel: '關於你', title: '關於你', sub: '共用資料庫｜記住你的喜好、習慣與資料（依「誰知道」分給對應成員）', placeholder: '例：家裡養了一隻橘貓叫布丁' },
    { key: 'recentLife', shared: true, tabLabel: '近期近況', title: '近期近況與心情', sub: '共用資料庫｜非永久，AI 會隨時間汰換過時的近況', placeholder: '例：這週加班特別累' },
    { key: 'sharedMemories', shared: false, tabLabel: '共同回憶', title: '共同回憶與默契', sub: '這間聊天室專屬｜你們聊過的梗、默契與難忘小事', placeholder: '例：聊過新效果器，他說聽不出來沒關係會講到你懂' },
    { key: 'promises', shared: true, tabLabel: '未完約定', title: '未完成的約定', sub: '共用資料庫｜AI 每次整理會核對是否已完成或取消', placeholder: '例：下次見面要彈新效果器給你聽' }
  ];

  function isSharedMemorySection(key) {
    return SHARED_MEM_KEYS.indexOf(key) >= 0;
  }

  function defaultRoomMemory() {
    return {
      sharedMemories: [],
      logs: [],
      summarizedCount: 0,
      lastSummarizedTs: 0,
      updatedAt: 0
    };
  }

  function defaultSharedMemory() {
    return {
      aboutYou: [],
      recentLife: [],
      promises: []
    };
  }

  function makeMemoryId(prefix) {
    return (prefix || 'mi') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  }

  function normalizeWhoKnows(rawWho, fallbackScope) {
    const list = Array.isArray(rawWho) ? rawWho : (fallbackScope ? [fallbackScope] : ['all']);
    const clean = [];
    let hasAll = false;
    list.forEach(function (tag) {
      if (tag === 'all' || tag === GROUP_ROOM_ID) {
        hasAll = true;
      } else if (MEMBERS[tag] && clean.indexOf(tag) < 0) {
        clean.push(tag);
      }
    });
    if (hasAll || clean.length >= MEMBER_IDS.length) return ['all'];
    if (!clean.length) return [fallbackScope === GROUP_ROOM_ID ? 'all' : (fallbackScope || 'all')];
    return clean;
  }

  function normalizeMemoryItems(rawVal, fallbackDate, fallbackScope) {
    const dt = fallbackDate || formatShortDate(new Date());
    const includeWho = Boolean(fallbackScope);
    if (Array.isArray(rawVal)) {
      return rawVal.map(function (item, idx) {
        if (typeof item === 'string') {
          const t = item.replace(/^[・•\-*·\s]+/, '').trim();
          if (!t) return null;
          const obj = { id: 'mi_' + idx + '_' + Date.now(), text: t, date: dt };
          if (includeWho) obj.whoKnows = normalizeWhoKnows(null, fallbackScope);
          return obj;
        }
        if (item && typeof item === 'object') {
          const t = String(item.text || '').replace(/^[・•\-*·\s]+/, '').trim();
          if (!t) return null;
          const obj = {
            id: typeof item.id === 'string' && item.id ? item.id : ('mi_' + idx + '_' + Date.now()),
            text: t,
            date: typeof item.date === 'string' && item.date.trim() ? item.date.trim() : dt
          };
          if (includeWho) obj.whoKnows = normalizeWhoKnows(item.whoKnows, fallbackScope);
          return obj;
        }
        return null;
      }).filter(Boolean);
    }
    if (typeof rawVal === 'string' && rawVal.trim()) {
      return rawVal.split(/\n+/).map(function (line, idx) {
        const t = line.replace(/^[・•\-*·\s]+/, '').trim();
        if (!t) return null;
        const obj = { id: 'mi_mig_' + idx + '_' + Date.now(), text: t, date: dt };
        if (includeWho) obj.whoKnows = normalizeWhoKnows(null, fallbackScope);
        return obj;
      }).filter(Boolean);
    }
    return [];
  }

  function addScopeToWhoKnows(whoKnows, scopeTag) {
    const merged = (Array.isArray(whoKnows) ? whoKnows.slice() : []).concat([scopeTag]);
    return normalizeWhoKnows(merged, scopeTag);
  }

  function removeScopeFromWhoKnows(whoKnows, scopeTag) {
    if (scopeTag === 'all' || scopeTag === GROUP_ROOM_ID) return [];
    const cur = normalizeWhoKnows(whoKnows, scopeTag);
    if (cur.indexOf('all') >= 0) {
      return MEMBER_IDS.filter(function (id) { return id !== scopeTag; });
    }
    return cur.filter(function (id) { return id !== scopeTag; });
  }

  function itemVisibleToRoom(item, roomId) {
    if (!item) return false;
    const who = normalizeWhoKnows(item.whoKnows, 'all');
    if (roomId === GROUP_ROOM_ID) return who.indexOf('all') >= 0;
    return who.indexOf('all') >= 0 || who.indexOf(roomId) >= 0;
  }

  function mergeSharedPoolItem(targetList, item) {
    const cleanText = String(item && item.text || '').trim();
    if (!cleanText) return;
    const existing = targetList.find(function (x) { return x && x.text === cleanText; });
    if (existing) {
      const combined = (existing.whoKnows || []).concat(item.whoKnows || []);
      existing.whoKnows = normalizeWhoKnows(combined, 'all');
    } else {
      targetList.push({
        id: item.id || makeMemoryId('mi'),
        text: cleanText,
        date: item.date || formatShortDate(new Date()),
        whoKnows: normalizeWhoKnows(item.whoKnows, 'all')
      });
    }
  }

  function loadChatMemory() {
    const base = { autoUpdate: true, shared: defaultSharedMemory(), rooms: {} };
    ALL_MEM_ROOM_IDS.forEach(function (id) {
      base.rooms[id] = defaultRoomMemory();
    });
    try {
      if (!window.localStorage) return base;
      const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      if (typeof saved.autoUpdate === 'boolean') base.autoUpdate = saved.autoUpdate;

      if (saved.shared && typeof saved.shared === 'object') {
        SHARED_MEM_KEYS.forEach(function (secKey) {
          normalizeMemoryItems(saved.shared[secKey], formatShortDate(new Date()), 'all').forEach(function (it) {
            mergeSharedPoolItem(base.shared[secKey], it);
          });
        });
      }

      if (saved.rooms && typeof saved.rooms === 'object') {
        ALL_MEM_ROOM_IDS.forEach(function (id) {
          const rm = saved.rooms[id];
          if (!rm || typeof rm !== 'object') return;
          const fallbackDate = rm.updatedAt ? formatShortDate(rm.updatedAt) : formatShortDate(new Date());
          const scopeTag = id === GROUP_ROOM_ID ? 'all' : id;

          // 自動把舊版存在各成員底下的 aboutYou / recentLife / promises 搬進共用池並標上誰知道
          SHARED_MEM_KEYS.forEach(function (secKey) {
            if (rm[secKey]) {
              normalizeMemoryItems(rm[secKey], fallbackDate, scopeTag).forEach(function (it) {
                mergeSharedPoolItem(base.shared[secKey], it);
              });
            }
          });

          const logs = Array.isArray(rm.logs) ? rm.logs.filter(function (l) {
            return l && typeof l === 'object';
          }).slice(0, MEMORY_MAX_LOGS).map(function (l, idx) {
            return {
              id: typeof l.id === 'string' && l.id ? l.id : ('log_' + idx + '_' + Date.now()),
              date: typeof l.date === 'string' ? l.date : '',
              summary: typeof l.summary === 'string' ? l.summary : ''
            };
          }) : [];
          base.rooms[id] = {
            sharedMemories: normalizeMemoryItems(rm.sharedMemories, fallbackDate, null),
            logs: logs,
            summarizedCount: Math.max(0, Number(rm.summarizedCount) || 0),
            lastSummarizedTs: Number(rm.lastSummarizedTs) || 0,
            updatedAt: Number(rm.updatedAt) || 0
          };
        });
      }
      return base;
    } catch (e) {
      return base;
    }
  }

  let chatMemory = loadChatMemory();
  const memoryRuntime = {};

  function getRoomMemory(roomId) {
    if (!chatMemory.rooms[roomId]) {
      chatMemory.rooms[roomId] = defaultRoomMemory();
    }
    return chatMemory.rooms[roomId];
  }

  function getSharedMemoryList(secKey) {
    if (!chatMemory.shared) chatMemory.shared = defaultSharedMemory();
    if (!Array.isArray(chatMemory.shared[secKey])) chatMemory.shared[secKey] = [];
    return chatMemory.shared[secKey];
  }

  function getItemsForRoomSection(secKey, roomId) {
    if (isSharedMemorySection(secKey)) {
      return getSharedMemoryList(secKey).filter(function (it) {
        return itemVisibleToRoom(it, roomId);
      });
    }
    const rm = getRoomMemory(roomId);
    return Array.isArray(rm[secKey]) ? rm[secKey] : [];
  }

  function getMemoryRuntime(roomId) {
    if (!memoryRuntime[roomId]) {
      memoryRuntime[roomId] = { isUpdating: false, statusText: '' };
    }
    return memoryRuntime[roomId];
  }

  function saveChatMemory() {
    try {
      if (window.localStorage) {
        localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(chatMemory));
      }
    } catch (e) { /* ignore */ }
  }

  function countRoomMemoryItems(roomId) {
    return MEMORY_SECTIONS.reduce(function (sum, sec) {
      return sum + getItemsForRoomSection(sec.key, roomId).length;
    }, 0);
  }

  function hasRoomMemoryContent(roomId) {
    const rm = getRoomMemory(roomId);
    return countRoomMemoryItems(roomId) > 0 ||
      (Array.isArray(rm.logs) && rm.logs.some(function (l) { return String(l && l.summary || '').trim(); }));
  }

  function roomShortLabel(roomId) {
    if (roomId === GROUP_ROOM_ID || roomId === 'all') return '全員';
    return memberDisplayName(roomId);
  }

  function formatShortDate(d) {
    const dt = d instanceof Date ? d : new Date(d);
    return (dt.getMonth() + 1) + '/' + dt.getDate();
  }

  /* 以清晨 5:00 為一天分界，讓深夜 23:00～03:00 的跨午夜對話留在同一天 */
  function getChatDayDate(ts) {
    return new Date(Number(ts) - DAY_RESET_HOUR * 3600000);
  }

  function getChatDayKey(ts) {
    const d = getChatDayDate(ts);
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function formatChatDayLabel(ts) {
    const d = getChatDayDate(ts);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  /* 一對一私訊改為「讀取今天一整天（清晨 5 點起算＋跨夜不斷線延伸）」，上限 60 則；若今天剛開頭則補上睡前最後幾則 */
  function getPersonalContextMessages(room, nowMs) {
    const all = (room && Array.isArray(room.messages)) ? room.messages : [];
    if (!all.length) return [];

    const hasAnyRealTs = all.some(function (m) { return m && isRealTs(m.ts); });
    if (!hasAnyRealTs) {
      return all.slice(-MAX_HISTORY_MESSAGES);
    }

    const todayKey = getChatDayKey(nowMs);
    let startIdx = all.length;

    for (let i = all.length - 1; i >= 0; i--) {
      const msg = all[i];
      if (!msg || !isRealTs(msg.ts)) break;
      const msgKey = getChatDayKey(msg.ts);
      if (msgKey === todayKey) {
        startIdx = i;
      } else {
        // 若這則訊息和後面已納入的訊息間隔小於 5 小時（例如跨過清晨 5 點仍在連聊），就一併延續
        const nextMsg = all[i + 1];
        if (startIdx < all.length && nextMsg && isRealTs(nextMsg.ts) && (nextMsg.ts - msg.ts) < SESSION_GAP_MS) {
          startIdx = i;
        } else {
          break;
        }
      }
      if ((all.length - startIdx) >= MAX_DAILY_CONTEXT_MESSAGES) break;
    }

    // 若今天才剛開頭（或還沒超過 6 則），補入睡前最後幾則，避免說「早安」時完全接不上
    if ((all.length - startIdx) < MIN_TAIL_CONTEXT_MESSAGES) {
      startIdx = Math.max(0, all.length - MIN_TAIL_CONTEXT_MESSAGES);
    }

    return all.slice(Math.max(startIdx, all.length - MAX_DAILY_CONTEXT_MESSAGES));
  }

  /* 找出「已結束的前一天」待整理範圍（避免把 23:00～01:00 正在進行中的跨夜聊天切斷） */
  function findFinishedDayBatch(room, mem, nowMs) {
    const all = (room && Array.isArray(room.messages)) ? room.messages : [];
    const startIdx = getUnsummarizedStartIndex(room, mem);
    if (startIdx >= all.length) return null;

    const todayKey = getChatDayKey(nowMs);
    let endIdx = -1;
    let firstRealTs = 0;
    let realCount = 0;

    for (let i = startIdx; i < all.length; i++) {
      const msg = all[i];
      if (!msg || !isRealTs(msg.ts)) continue;
      const msgKey = getChatDayKey(msg.ts);
      if (msgKey >= todayKey) break;

      const nextReal = (function () {
        for (let j = i + 1; j < all.length; j++) {
          if (all[j] && isRealTs(all[j].ts)) return all[j];
        }
        return null;
      })();

      const gapAfter = nextReal ? (nextReal.ts - msg.ts) : (nowMs - msg.ts);
      if (!firstRealTs) firstRealTs = msg.ts;
      realCount += 1;

      // 只有在這則之後確實隔了 >= 5 小時（代表那晚聊完去睡了），或下一則已經是隔天且隔了 >= 5 小時，才視為已收尾
      if (gapAfter >= SESSION_GAP_MS) {
        endIdx = i + 1;
        // 如果下一則也是更早之前的日子，可以繼續吃到最近一個已收尾的日子
        if (nextReal && getChatDayKey(nextReal.ts) >= todayKey) break;
      }
    }

    if (endIdx > startIdx && realCount >= 2) {
      return {
        messages: all.slice(startIdx, endIdx),
        targetCount: endIdx,
        logDate: firstRealTs ? formatChatDayLabel(firstRealTs) : formatChatDayLabel(nowMs)
      };
    }

    // 安全閥：如果同一天內聊超過 60 則未整理，先把較早的 40 則整理起來，避免滑出 60 則視窗前被忘記
    const unsummarizedReal = getUnsummarizedRealMessages(room, mem);
    if (unsummarizedReal.length >= MAX_DAILY_CONTEXT_MESSAGES) {
      const targetCount = Math.min(all.length, startIdx + 40);
      const slice = all.slice(startIdx, targetCount);
      const firstReal = slice.find(function (m) { return m && isRealTs(m.ts); });
      return {
        messages: slice,
        targetCount: targetCount,
        logDate: firstReal ? formatChatDayLabel(firstReal.ts) : formatChatDayLabel(nowMs)
      };
    }

    return null;
  }

  function formatMemoryUpdatedAt(ts) {
    if (!ts) return '尚未整理';
    const d = new Date(ts);
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function getUnsummarizedStartIndex(room, mem) {
    const total = (room && Array.isArray(room.messages)) ? room.messages.length : 0;
    const cursor = Math.max(0, Number(mem && mem.summarizedCount) || 0);
    return cursor > total ? 0 : cursor;
  }

  function getUnsummarizedMessages(room, mem) {
    if (!room || !Array.isArray(room.messages)) return [];
    const start = getUnsummarizedStartIndex(room, mem);
    return room.messages.slice(start);
  }

  function getUnsummarizedRealMessages(room, mem) {
    return getUnsummarizedMessages(room, mem).filter(function (msg) {
      return msg && isRealTs(msg.ts) && String(msg.text || '').trim();
    });
  }

  function formatMemoryForPrompt(charId) {
    const rm = getRoomMemory(charId);
    const parts = [];
    const labels = {
      aboutYou: '關於你（玩家）',
      recentLife: '近期近況與心情',
      sharedMemories: '你們的共同回憶與默契',
      promises: '未完成的約定'
    };
    MEMORY_SECTIONS.forEach(function (sec) {
      const list = getItemsForRoomSection(sec.key, charId);
      if (!list.length) return;
      parts.push('【' + labels[sec.key] + '】\n' + list.map(function (item) {
        return '- ' + item.text;
      }).join('\n'));
    });
    const validLogs = (rm.logs || []).filter(function (l) {
      return l && String(l.summary || '').trim();
    }).slice(0, MEMORY_PROMPT_LOGS).reverse();
    if (validLogs.length) {
      parts.push('【這間私訊的近期對話日誌】\n' + validLogs.map(function (l) {
        const dt = String(l.date || '').trim();
        return (dt ? dt + '｜' : '') + l.summary.trim();
      }).join('\n'));
    }

    // 群組發生的事全員都知道：精簡帶入最近群組回憶與日誌，讓成員私訊也能自然接續群聊話題
    const groupRm = getRoomMemory(GROUP_ROOM_ID);
    const groupNotes = (groupRm.sharedMemories || []).slice(0, 4).map(function (it) { return '- ' + it.text; });
    const groupLogs = (groupRm.logs || []).filter(function (l) {
      return l && String(l.summary || '').trim();
    }).slice(0, 3).reverse().map(function (l) {
      return (l.date ? l.date + '｜' : '') + l.summary.trim();
    });
    if (groupNotes.length || groupLogs.length) {
      parts.push('【最近群組裡大家都知道的事】\n' + groupNotes.concat(groupLogs).join('\n'));
    }
    return parts.join('\n\n');
  }

  function formatGroupMemoryForPrompt(roomId) {
    const gid = roomId || GROUP_ROOM_ID;
    const rm = getRoomMemory(gid);
    const parts = [];
    const labels = {
      aboutYou: '大家知道的關於你（玩家）',
      recentLife: '大家知道的近期近況',
      sharedMemories: '群組回憶與梗',
      promises: '群組未完成的約定'
    };
    MEMORY_SECTIONS.forEach(function (sec) {
      const list = getItemsForRoomSection(sec.key, gid);
      if (!list.length) return;
      parts.push('【' + labels[sec.key] + '】\n' + list.map(function (item) {
        return '- ' + item.text;
      }).join('\n'));
    });
    const validLogs = (rm.logs || []).filter(function (l) {
      return l && String(l.summary || '').trim();
    }).slice(0, MEMORY_PROMPT_LOGS).reverse();
    if (validLogs.length) {
      parts.push('【群組近期對話日誌】\n' + validLogs.map(function (l) {
        const dt = String(l.date || '').trim();
        return (dt ? dt + '｜' : '') + l.summary.trim();
      }).join('\n'));
    }
    return parts.join('\n\n');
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

  let playerProfile = loadPlayerProfile();

  const flows = {};

  function getTextingProfile(charId) {
    return (MEMBERS[charId] && MEMBERS[charId].texting) || DEFAULT_TEXTING;
  }

  function getFlow(roomId) {
    if (!flows[roomId]) {
      flows[roomId] = {
        presence: 'IDLE', // 'IDLE' | 'ACTIVE'
        idleTimer: null,
        debounceTimer: null,
        readTimer: null,
        readTimers: [],
        postReadTimer: null,
        bubbleTimer: null,
        abortController: null,
        turnSeq: 0,
        batchChars: 0,
        readDone: true,
        postReadDone: false,
        apiResult: null,
        playingBubbles: false,
        isTyping: false,
        typingCharId: '',
        debouncing: false
      };
    }
    return flows[roomId];
  }

  function clearGroupReadTimers(flow) {
    if (Array.isArray(flow.readTimers) && flow.readTimers.length) {
      flow.readTimers.forEach(function (t) { clearTimeout(t); });
      flow.readTimers = [];
    }
  }

  function resetIdleTimer(roomId) {
    const flow = getFlow(roomId);
    if (flow.idleTimer) {
      clearTimeout(flow.idleTimer);
      flow.idleTimer = null;
    }
    if (flow.presence !== 'ACTIVE') return;
    flow.idleTimer = setTimeout(function () {
      flow.idleTimer = null;
      flow.presence = 'IDLE';
    }, ACTIVE_IDLE_TIMEOUT_MS);
  }

  function cancelReplyTimers(flow, abortRequest) {
    if (flow.debounceTimer) {
      clearTimeout(flow.debounceTimer);
      flow.debounceTimer = null;
    }
    if (flow.postReadTimer) {
      clearTimeout(flow.postReadTimer);
      flow.postReadTimer = null;
    }
    if (flow.bubbleTimer) {
      clearTimeout(flow.bubbleTimer);
      flow.bubbleTimer = null;
    }
    clearGroupReadTimers(flow);
    flow.debouncing = false;
    flow.postReadDone = false;
    flow.apiResult = null;
    flow.playingBubbles = false;
    flow.isTyping = false;
    flow.typingCharId = '';
    if (abortRequest && flow.abortController) {
      try { flow.abortController.abort(); } catch (e) { /* ignore */ }
      flow.abortController = null;
    }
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

  function loadRooms() {
    const base = cloneData(DEFAULT_ROOMS);
    try {
      if (!window.localStorage) return base;
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      if (!Array.isArray(saved)) return base;
      const byId = {};
      saved.forEach(function (r) {
        if (r && r.id && Array.isArray(r.messages)) byId[r.id] = r;
      });
      return base.map(function (def) {
        const match = byId[def.id];
        if (!match) return def;
        return Object.assign({}, def, {
          time: typeof match.time === 'string' ? match.time : def.time,
          lastActivityAt: typeof match.lastActivityAt === 'number' ? match.lastActivityAt : def.lastActivityAt,
          unread: typeof match.unread === 'number' ? match.unread : def.unread,
          preview: typeof match.preview === 'string' ? match.preview : def.preview,
          messages: match.messages.length ? match.messages : def.messages
        });
      });
    } catch (e) {
      return base;
    }
  }

  function saveRooms() {
    try {
      if (!window.localStorage) return;
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(ROOMS));
    } catch (e) { /* ignore */ }
  }

  const ROOMS = loadRooms();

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

  async function loadApiSettings(forceRender) {
    const before = apiSignature();
    try {
      const res = await storage.readMainApiSettings();
      apiState.profiles = res.apiProfiles || [];
      apiState.activeId = res.activeApiId || '';
      apiState.active = pickActiveProfile(apiState.profiles, apiState.activeId);
    } catch (e) {
      apiState.profiles = [];
      apiState.activeId = '';
      apiState.active = null;
    }
    apiState.loaded = true;
    if (forceRender || apiSignature() !== before) {
      if (ui.view === 'room') updateRoomSurface(false);
      else if (ui.view === 'list') render(false);
    }
  }

  async function loadChatProfiles() {
    const saved = await storage.readMemberCards();
    for (const id of Object.keys(MEMBERS)) {
      const defaults = window.MAYDAY_CHAR_INFO[id.slice(5)].card.profile;
      const playerCard = saved.find(function (c) { return c && c.id === id && c.userEdited; });
      MEMBERS[id].profile = cards.select(playerCard?.profile || defaults, defaults, cards.chat);
    }

    // 同步主線的預設主角卡（char_player）：以最後編輯時間較新的一邊為準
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

  const SHORT_WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  function isRealTs(val) {
    return typeof val === 'number' && isFinite(val) && val > 1e11;
  }

  function formatTimeOf(dateObj) {
    const hh = String(dateObj.getHours()).padStart(2, '0');
    const mm = String(dateObj.getMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }

  function formatTimeNow() {
    return formatTimeOf(new Date());
  }

  /* 統一以台北時間（UTC+8）計算五月天作息、狀態與對話現在時間 */
  const TAIPEI_OFFSET_MS = 8 * 60 * 60000;

  function getTaipeiParts(tsOrDate) {
    const ms = tsOrDate instanceof Date
      ? tsOrDate.getTime()
      : (typeof tsOrDate === 'number' && isFinite(tsOrDate) ? tsOrDate : Date.now());
    const shifted = new Date(ms + TAIPEI_OFFSET_MS);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    const dow = shifted.getUTCDay();
    const hours = shifted.getUTCHours();
    const minutes = shifted.getUTCMinutes();
    const iso = year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    return {
      timestamp: ms,
      year: year,
      month: month,
      day: day,
      dow: dow,
      hours: hours,
      minutes: minutes,
      hourFloat: hours + minutes / 60,
      isWeekend: dow === 0 || dow === 6,
      iso: iso
    };
  }

  function formatFullNow(nowMs) {
    const tp = getTaipeiParts(nowMs || Date.now());
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const hm = String(tp.hours).padStart(2, '0') + ':' + String(tp.minutes).padStart(2, '0');
    return tp.year + '年' + tp.month + '月' + tp.day + '日 ' +
      weekdays[tp.dow] + ' ' + hm + '（台北時間）';
  }

  function startOfLocalDay(ts) {
    const d = new Date(ts);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  function dayDiffBetween(earlierTs, laterTs) {
    return Math.round((startOfLocalDay(laterTs) - startOfLocalDay(earlierTs)) / 86400000);
  }

  function formatDateDivider(ts, nowMs) {
    const diff = dayDiffBetween(ts, nowMs);
    if (diff === 0) return '今天';
    if (diff === 1) return '昨天';
    const d = new Date(ts);
    const nowD = new Date(nowMs);
    const wd = '（' + SHORT_WEEKDAYS[d.getDay()] + '）';
    if (d.getFullYear() === nowD.getFullYear()) {
      return (d.getMonth() + 1) + '月' + d.getDate() + '日' + wd;
    }
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' + wd;
  }

  function formatListTime(room) {
    if (!isRealTs(room.lastActivityAt)) return room.time || '';
    const nowMs = Date.now();
    const diff = dayDiffBetween(room.lastActivityAt, nowMs);
    const d = new Date(room.lastActivityAt);
    if (diff === 0) return formatTimeOf(d);
    if (diff === 1) return '昨天';
    if (d.getFullYear() === new Date(nowMs).getFullYear()) {
      return (d.getMonth() + 1) + '/' + d.getDate();
    }
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }

  /* 固定日曆格式（M/D HH:MM），避免跨午夜後「昨天」文字變動而破壞 Prompt Cache */
  function formatMsgPromptStamp(msg) {
    if (isRealTs(msg && msg.ts)) {
      const d = new Date(msg.ts);
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + formatTimeOf(d);
    }
    return (msg && msg.time) ? String(msg.time) : '';
  }

  function formatElapsedGap(prevTs, nowMs) {
    if (!isRealTs(prevTs)) return '';
    const diffMs = Math.max(0, nowMs - prevTs);
    const mins = Math.floor(diffMs / 60000);
    if (mins < 3) return '剛才（正在連續聊天）';
    if (mins < 60) return '約 ' + mins + ' 分鐘前';
    const wholeHours = Math.floor(mins / 60);
    const remMins = mins % 60;
    const days = dayDiffBetween(prevTs, nowMs);
    if (days === 0) {
      if (wholeHours < 6 && remMins >= 5) return wholeHours + ' 小時 ' + remMins + ' 分鐘前';
      return '約 ' + Math.round(diffMs / 3600000) + ' 小時前';
    }
    const roundHours = Math.round(diffMs / 3600000);
    if (days === 1) return '昨天（約 ' + roundHours + ' 小時前）';
    return '相隔 ' + days + ' 天';
  }

  function formatTurnTimeJump(prevTs, nowMs) {
    const gapText = formatElapsedGap(prevTs, nowMs);
    if (!gapText) return '';
    if (isRealTs(prevTs) && (nowMs - prevTs) >= 15 * 60000) {
      const prevHm = formatTimeOf(new Date(prevTs));
      const nowHm = formatTimeOf(new Date(nowMs));
      const cleanGap = gapText.replace(/前$/, '');
      return '已過 ' + cleanGap + '（上次 ' + prevHm + ' → 現在 ' + nowHm + '）';
    }
    return gapText;
  }

  function getStatusConfig() {
    return (typeof window !== 'undefined' && window.MAYDAY_CHAT_STATUSES) ? window.MAYDAY_CHAT_STATUSES : null;
  }

  function hashSeedString(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededUnit(seedStr) {
    return (hashSeedString(seedStr) % 100000) / 100000;
  }

  function wrapHour24(h) {
    return ((h % 24) + 24) % 24;
  }

  function inHourRange24(hour, start, end) {
    const s = wrapHour24(start);
    const e = wrapHour24(end);
    const h = wrapHour24(hour);
    return s < e ? (h >= s && h < e) : (h >= s || h < e);
  }

  function formatHourHM(h) {
    const clamped = Math.max(0, Math.min(24, Number(h) || 0));
    const hh = Math.floor(clamped);
    const mm = Math.round((clamped - hh) * 60);
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function pickWeightedKey(weightsObj, randUnit) {
    const keys = Object.keys(weightsObj || {}).filter(function (k) { return (Number(weightsObj[k]) || 0) > 0; });
    if (!keys.length) return '';
    let total = 0;
    keys.forEach(function (k) { total += Number(weightsObj[k]) || 0; });
    let r = (typeof randUnit === 'number' ? randUnit : Math.random()) * total;
    for (let i = 0; i < keys.length; i++) {
      r -= Number(weightsObj[keys[i]]) || 0;
      if (r <= 0) return keys[i];
    }
    return keys[keys.length - 1];
  }

  function getMemberDailyProfile(charId, dateObj) {
    const cfg = getStatusConfig();
    const tp = getTaipeiParts(dateObj);
    const iso = tp.iso;
    const dm = cfg && cfg.dailyMoods;
    if (!dm) return { driftHours: 0, moodKey: 'normal', label: '一般日', hint: '', sleepDelayHours: 0, sleepEarlyHours: 0, wakeDelayHours: 0 };
    const mCfg = cfg && cfg.members && cfg.members[charId];
    const sched = mCfg && mCfg.schedule;
    const memberDriftCap = (sched && typeof sched.driftMaxMin === 'number') ? sched.driftMaxMin : null;
    const driftMin = memberDriftCap != null ? -memberDriftCap : Number(dm.driftMin != null ? dm.driftMin : -60);
    const driftMax = memberDriftCap != null ? memberDriftCap : Number(dm.driftMax != null ? dm.driftMax : 60);
    const steps = Math.max(1, Math.round((driftMax - driftMin) / 5));
    const driftMins = driftMin + Math.floor(seededUnit(iso + ':' + charId + ':drift') * (steps + 1)) * 5;
    const moodKey = pickWeightedKey(dm.weights || { normal: 100 }, seededUnit(iso + ':' + charId + ':mood')) || 'normal';
    const meta = (dm.meta && dm.meta[moodKey]) || { label: '一般日', hint: '' };
    const rawDriftHours = driftMins / 60;
    let sleepDelayHours = Number(meta.sleepDelayHours) || 0;
    const sleepEarlyHours = Number(meta.sleepEarlyHours) || 0;
    let wakeDelayHours = Number(meta.wakeDelayHours) || 0;
    if (sched && typeof sched.maxLateHours === 'number') {
      const maxLate = Math.max(0, sched.maxLateHours);
      if (rawDriftHours + sleepDelayHours > maxLate) {
        sleepDelayHours = Math.max(0, maxLate - rawDriftHours);
      }
      if (rawDriftHours + wakeDelayHours > maxLate + 0.5) {
        wakeDelayHours = Math.max(0, maxLate + 0.5 - rawDriftHours);
      }
    }
    return {
      driftHours: rawDriftHours,
      moodKey: moodKey,
      label: meta.label || '一般日',
      hint: meta.hint || '',
      sleepDelayHours: sleepDelayHours,
      sleepEarlyHours: sleepEarlyHours,
      wakeDelayHours: wakeDelayHours
    };
  }

  function getCurrentRhythm(charId, dateObj) {
    const tp = getTaipeiParts(dateObj);
    const hour = tp.hourFloat;
    const cfg = getStatusConfig();
    const mCfg = cfg && cfg.members && cfg.members[charId];
    if (mCfg && mCfg.schedule) {
      const base = mCfg.schedule;
      const daily = getMemberDailyProfile(charId, dateObj);
      const sleepStart = wrapHour24(base.sleepStart + daily.driftHours + daily.sleepDelayHours - daily.sleepEarlyHours);
      const sleepEnd = wrapHour24(base.sleepEnd + daily.driftHours + daily.wakeDelayHours);
      const wakeEnd = wrapHour24(sleepEnd + 1);
      const windDownStart = wrapHour24(base.windDownStart + daily.driftHours + daily.sleepDelayHours - daily.sleepEarlyHours);
      const hints = mCfg.hints || {};

      if (inHourRange24(hour, sleepStart, sleepEnd)) {
        return { start: sleepStart, end: sleepEnd, state: 'sleeping', labels: ['休息中'], hint: hints.sleeping || '', daily: daily };
      }
      if (inHourRange24(hour, sleepEnd, wakeEnd)) {
        return { start: sleepEnd, end: wakeEnd, state: 'waking', labels: [], hint: hints.waking || '', daily: daily };
      }
      if (inHourRange24(hour, windDownStart, sleepStart)) {
        return { start: windDownStart, end: sleepStart, state: 'winding_down', labels: [], hint: hints.winddown || '', daily: daily };
      }
      return { start: wakeEnd, end: windDownStart, state: 'active', labels: [], hint: hints.active || '', daily: daily };
    }

    const slots = MEMBERS[charId] && MEMBERS[charId].rhythm;
    if (!Array.isArray(slots) || !slots.length) return null;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const hit = s.start < s.end
        ? (hour >= s.start && hour < s.end)
        : (hour >= s.start || hour < s.end);
      if (hit) return s;
    }
    return null;
  }

  function getLastConversationTs(room) {
    const list = (room && room.messages) || [];
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] && list[i].from === 'them' && isRealTs(list[i].ts)) {
        return list[i].ts;
      }
    }
    return 0;
  }

  /* 成員即時共用狀態（跨私訊與群組同步：結合最近發言、AI 動態更新與 24 小時作息） */
  function loadMemberStatusStore() {
    try {
      const raw = localStorage.getItem(STATUS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) { /* ignore */ }
    return {};
  }

  let memberStatusStore = loadMemberStatusStore();

  function saveMemberStatusStore() {
    try {
      localStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify(memberStatusStore));
    } catch (e) { /* ignore */ }
  }

  function normalizeStatusState(rawState) {
    const s = String(rawState || '').trim().toLowerCase();
    if (s === 'online' || s === 'awake' || s === 'active') return 'online';
    if (s === 'busy' || s === 'working') return 'busy';
    if (s === 'winding_down' || s === 'resting' || s === 'tired') return 'winding_down';
    if (s === 'sleeping' || s === 'sleep' || s === 'asleep') return 'sleeping';
    return '';
  }

  function applyMemberStatusUpdate(charId, rawStatus, nowMs) {
    const id = resolveMemberId(charId);
    if (!id || !MEMBERS[id] || !rawStatus) return false;
    let text = '';
    let state = '';
    if (typeof rawStatus === 'string') {
      text = rawStatus;
    } else if (typeof rawStatus === 'object') {
      text = rawStatus.text != null ? String(rawStatus.text) : (rawStatus.label != null ? String(rawStatus.label) : '');
      state = normalizeStatusState(rawStatus.state);
    }
    text = String(text || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return false;
    if (text.length > 14) text = text.slice(0, 14).trim();
    const ts = nowMs || Date.now();
    const ttl = (state === 'sleeping' || state === 'winding_down') ? STATUS_SLEEP_TTL_MS : STATUS_DEFAULT_TTL_MS;
    memberStatusStore[id] = {
      text: text,
      state: state || 'online',
      updatedAt: ts,
      expiresAt: ts + ttl
    };
    saveMemberStatusStore();
    return true;
  }

  function getMemberLastActivity(charId) {
    let bestTs = 0;
    let bestSource = '';
    const dmRoom = ROOMS.find(function (r) { return r && !r.isGroup && r.id === charId; });
    if (dmRoom) {
      const dmTs = getLastConversationTs(dmRoom);
      if (dmTs > bestTs) {
        bestTs = dmTs;
        bestSource = 'dm';
      }
    }
    const groupRoom = ROOMS.find(function (r) { return r && r.id === GROUP_ROOM_ID; });
    if (groupRoom && Array.isArray(groupRoom.messages)) {
      for (let i = groupRoom.messages.length - 1; i >= 0; i--) {
        const msg = groupRoom.messages[i];
        if (msg && msg.from === 'them' && msg.senderId === charId && isRealTs(msg.ts)) {
          if (msg.ts > bestTs) {
            bestTs = msg.ts;
            bestSource = 'group';
          }
          break;
        }
      }
    }
    return { ts: bestTs, source: bestSource };
  }

  /* 五人共同行程（彈性團日班表：各自生活日／一般聚會練團日／全員大忙日，當天固定並同步行事曆） */
  const BAND_SHARED_ACTIVITIES = [
    { label: '練團中', state: 'busy', start: 16, end: 18, hint: '五個人現在正在大雞腿練團室一起練團，空檔滑一下手機。' },
    { label: '錄音中', state: 'busy', start: 16, end: 18, hint: '五個人現在正在錄音室一起錄音，趁換檔空檔看手機。' },
    { label: '開會討論中', state: 'busy', start: 16, end: 18, hint: '五個人現在正聚在一起開會，討論巡演或新歌的事。' },
    { label: '練團中', state: 'busy', start: 19, end: 21, hint: '五個人現在正在大雞腿練團室一起練團，休息空檔看手機。' },
    { label: '聚餐吃飯中', state: 'awake', start: 18, end: 20, hint: '五個人現在正聚在一起吃飯聊天，氣氛輕鬆。' }
  ];

  function bandDayType(bd, date) {
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    return pickWeightedKey(weekend ? bd.weights.weekend : bd.weights.weekday, seededUnit(formatISODate(date) + ':bandDay'));
  }

  // 只在已排定團體工作的日子接續錄音。沿日期往前找，讓月曆和聊天不受查看順序影響。
  function continuesRecording(bd, date) {
    const cursor = new Date(date);
    while (seededUnit(formatISODate(cursor) + ':recordingFollow') < bd.recordingFollowChance) {
      cursor.setDate(cursor.getDate() - 1);
      if (bandDayType(bd, cursor) !== 'busy') break;
      const idx = Math.floor(seededUnit(formatISODate(cursor) + ':busyTpl') * bd.busyTemplates.length);
      if (bd.busyTemplates[idx].title === '錄音衝刺日') return true;
    }
    return false;
  }

  function getBandActivityForDate(dateObj) {
    const d = dateObj instanceof Date ? dateObj : parseISODate(dateObj);
    if (!d) return null;
    const cfg = getStatusConfig();
    const bd = cfg && cfg.bandDays;
    if (bd && bd.weights) {
      const iso = formatISODate(d);
      const dow = d.getDay();
      const isWeekend = (dow === 0 || dow === 6);
      const dayType = bandDayType(bd, d);
      if (dayType === 'solo') return null;

      if (dayType === 'busy' && Array.isArray(bd.busyTemplates) && bd.busyTemplates.length) {
        const idx = Math.floor(seededUnit(iso + ':busyTpl') * bd.busyTemplates.length);
        const continued = continuesRecording(bd, d) && bd.busyTemplates.find(function (t) { return t.title === '錄音衝刺日'; });
        const tpl = continued || bd.busyTemplates[idx] || bd.busyTemplates[0];
        const stages = Array.isArray(tpl.stages) ? tpl.stages : [];
        if (!stages.length) return null;
        return {
          dayType: 'busy',
          label: tpl.title || '全員大忙日',
          state: 'busy',
          start: stages[0].start,
          end: stages[stages.length - 1].end,
          hint: '今天是五人共同大忙日（' + (tpl.title || '團體行程') + '）。',
          stages: stages
        };
      }

      const slots = Array.isArray(bd.normalSlots) && bd.normalSlots.length ? bd.normalSlots : [{ start: 16, end: 18 }];
      const slot = slots[Math.floor(seededUnit(iso + ':bandSlot') * slots.length)] || slots[0];
      const useHangout = slot.start >= 21 || (isWeekend ? seededUnit(iso + ':bandKind') < 0.72 : seededUnit(iso + ':bandKind') < 0.25);
      const pool = useHangout ? (bd.normalHangout || []) : (bd.normalWork || []);
      const continued = !useHangout && continuesRecording(bd, d) && pool.find(function (item) { return item.label === '錄音中'; });
      const picked = continued || pool[Math.floor(seededUnit(iso + ':bandAct') * pool.length)] || BAND_SHARED_ACTIVITIES[0];
      const middle = (slot.start + slot.end) / 2;
      const stages = picked.phases ? [
        { ...picked.phases[0], state: picked.state, start: slot.start, end: middle },
        { ...picked.phases[1], state: picked.state, start: middle, end: slot.end }
      ] : [{ start: slot.start, end: slot.end, label: picked.label, state: picked.state || 'busy', hint: picked.hint || '' }];
      return {
        dayType: 'normal',
        label: picked.label,
        state: picked.state || 'busy',
        start: slot.start,
        end: slot.end,
        hint: picked.hint || '',
        stages: stages
      };
    }

    const daySeed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    if ((daySeed % 7) > 3) return null;
    return BAND_SHARED_ACTIVITIES[daySeed % BAND_SHARED_ACTIVITIES.length] || null;
  }

  function getCurrentBandActivity(tsNow) {
    const tp = getTaipeiParts(tsNow || Date.now());
    const act = getBandActivityForDate(tp.iso);
    if (!act) return null;
    const hour = tp.hourFloat;
    if (Array.isArray(act.stages) && act.stages.length) {
      for (let i = 0; i < act.stages.length; i++) {
        const st = act.stages[i];
        if (hour >= st.start && hour < st.end) {
          return Object.assign({ dayType: act.dayType }, st);
        }
      }
      return null;
    }
    if (hour >= act.start && hour < act.end) return act;
    return null;
  }

  function normalizeStatusPoolItem(item) {
    if (!item) return null;
    if (typeof item === 'string') return { text: item, ai: '', time: '' };
    if (typeof item === 'object' && item.text) {
      return { text: String(item.text), ai: item.ai ? String(item.ai) : '', time: item.time ? String(item.time) : '', chance: item.chance };
    }
    return null;
  }

  function getTaipeiTimeBucket(tp) {
    const h = tp.hourFloat;
    if (h >= 6 && h < 11) return 'morning';
    if (h >= 11 && h < 18) return 'day';
    if (h >= 18 && h < 23.5) return 'evening';
    return 'lateNight';
  }

  // 台積電（2330）含盤後零股與定價交易。TSM 依紐約當地日曆，跨夜與夏令時間由瀏覽器換算。
  let nyMarketClock;
  function isStockMarketOpen(tp, nyOnly) {
    const calendar = getStatusConfig()?.marketCalendar;
    if (!calendar) return false;
    const hhmm = tp.hours * 100 + tp.minutes;
    if ((hhmm >= 900 && hhmm < 1330) || (hhmm >= 1340 && hhmm < 1430)) {
      return !nyOnly && !tp.isWeekend && !calendar.twClosed.includes(tp.iso);
    }
    if (hhmm >= 500 && hhmm < 2130) return false;
    if (!nyMarketClock) {
      nyMarketClock = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
        weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      });
    }
    const ny = {};
    nyMarketClock.formatToParts(tp.timestamp).forEach(function (part) { ny[part.type] = part.value; });
    const iso = ny.year + '-' + ny.month + '-' + ny.day;
    if (ny.weekday === 'Sat' || ny.weekday === 'Sun' || calendar.nyClosed.includes(iso)) return false;
    const nyTime = Number(ny.hour + ny.minute);
    return nyTime >= 930 && nyTime < (calendar.nyEarlyClose.includes(iso) ? 1300 : 1600);
  }

  // 看盤和看美股在收盤後第一次刷新就換掉。
  function marketStatusExpired(charId, label, now) {
    if (charId !== 'char_ming' || (label !== '看盤中' && label !== '看美股中')) return false;
    if (label === '看美股中' && getCurrentRhythm(charId, now)?.state !== 'winding_down') return true;
    return !isStockMarketOpen(getTaipeiParts(now), label === '看美股中');
  }

  function matchesStatusTimeTag(tag, tp, rhythmState, bandAct) {
    if (!tag) return true;
    const h = tp.hourFloat;
    const isWeekend = tp.isWeekend;
    if (tag === 'market') return isStockMarketOpen(tp);
    if (tag === 'nyMarket') return rhythmState === 'winding_down' && isStockMarketOpen(tp, true);
    if (tag === 'morning') return h >= 6 && h < 11;
    if (tag === 'noon') return h >= 11 && h < 14;
    if (tag === 'day') return h >= 8 && h < 18;
    if (tag === 'dayEvening') return h >= 9 && h < 22;
    if (tag === 'meal') return (h >= 11 && h < 14.5) || (h >= 17.5 && h < 21);
    if (tag === 'evening') return h >= 18 && h < 23;
    if (tag === 'supper') return h >= 21 && h < 23.5;
    if (tag === 'night') return h >= 21 || h < 5;
    if (tag === 'dawn') return h >= 5 && h < 8;
    if (tag === 'weekday') return !isWeekend;
    if (tag === 'weekdayDay') return !isWeekend && h >= 9 && h < 18;
    if (tag === 'weekdayEvening') return !isWeekend && h >= 17 && h < 20;
    if (tag === 'weekendBias') return isWeekend ? true : (Math.random() < 0.3);
    if (tag === 'winddown') return rhythmState === 'winding_down';
    if (tag === 'bandGap') return !!bandAct && ['練團中', '大雞腿練團中', '錄音中', '演唱會彩排中'].includes(bandAct.label);
    return true;
  }

  function pickCategoryDurationMs(cat) {
    const cfg = getStatusConfig();
    const range = (cfg && cfg.durations && cfg.durations[cat]) || [25, 60];
    return randomBetween(range[0], range[1]) * 60000;
  }

  // 先檢查時段，再決定稀有詞是否能和普通詞一起抽。
  function eligibleStatus(item, tp, state, bandAct, mood) {
    if (!item || !matchesStatusTimeTag(item.time, tp, state, bandAct)) return false;
    return item.chance == null || (item.text === '度假中' && mood === 'lazy') || Math.random() < item.chance;
  }

  function pickStatusFollowUp(cfg, charId, entry, tp, state, pools, mood) {
    const rules = cfg.followUps?.[charId];
    if (!rules || (state !== 'active' && state !== 'waking')) return null;
    // 瑪莎可以先忙別的事，到了傍晚才有一次接續的機會。
    const evening = entry.countdownDate === tp.iso && matchesStatusTimeTag('weekdayEvening', tp, state);
    if (entry.countdownDate && (evening || entry.countdownDate !== tp.iso || tp.hourFloat >= 20)) delete entry.countdownDate;
    // 離開頁面超過一段短暫片刻後，重新抽取近況。
    const fresh = entry.autoDate === tp.iso && tp.timestamp >= entry.autoExpiresAt &&
      tp.timestamp - entry.autoExpiresAt < cfg.durations.moment[1] * 60000;
    const source = evening ? '上班嘆氣中' : fresh ? entry.autoLabel : '';
    const next = rules[source];
    if (!next) return null;
    const options = [];
    const categories = state === 'waking' ? ['waking'] : ['daily', 'work', 'moment', 'fun'];
    for (const category of categories) {
      for (const raw of pools[category] || []) {
        const item = normalizeStatusPoolItem(raw);
        if (item && next.includes(item.text) && eligibleStatus(item, tp, state, null, mood)) {
          options.push({ item, category });
        }
      }
    }
    if (!options.length || Math.random() >= cfg.followChance) return null;
    return options[Math.floor(Math.random() * options.length)];
  }

  // 換詞時才套用新比例，讓原本的活動自然結束。
  function getStatusPeriod(tp) {
    const h = tp.hourFloat;
    if (h < 8 || h >= 23) return 'lateNight';
    if (h < 12) return 'morning';
    if (!tp.isWeekend && h < 14) return 'lunch';
    if (h < 18) return 'afternoon';
    if (!tp.isWeekend && h < 20) return 'dinner';
    return 'evening';
  }

  function pickMemberAutoStatus(charId, rhythm, tsNow, bandAct) {
    const now = tsNow || Date.now();
    const tp = getTaipeiParts(now);
    const cfg = getStatusConfig();
    const mCfg = cfg && cfg.members && cfg.members[charId];
    if (!mCfg || !mCfg.pools) {
      return { label: pickRhythmLabelFallback(charId, rhythm, now), aiText: '', category: '' };
    }

    const rState = rhythm ? rhythm.state : 'active';
    if (rState === 'sleeping') {
      return { label: '休息中', aiText: '', category: 'sleeping' };
    }

    const isWeekend = tp.isWeekend;
    const slotKey = rState + ':' + (isWeekend ? 'we' : 'wd') + ':' + getTaipeiTimeBucket(tp);
    const entry = (memberStatusStore[charId] && typeof memberStatusStore[charId] === 'object')
      ? memberStatusStore[charId]
      : {};

    if (entry.autoLabel && entry.autoDate === tp.iso && entry.autoSlotKey === slotKey && now < (Number(entry.autoExpiresAt) || 0) &&
        !marketStatusExpired(charId, entry.autoLabel, now)) {
      return { label: entry.autoLabel, aiText: entry.autoAiText || '', category: entry.autoCategory || '' };
    }

    const pools = mCfg.pools;
    const shared = cfg.shared || {};
    const moodKey = rhythm && rhythm.daily ? rhythm.daily.moodKey : 'normal';
    const period = getStatusPeriod(tp);
    const pref = cfg.preferences?.[charId];
    const follow = pickStatusFollowUp(cfg, charId, entry, tp, rState, pools, moodKey);
    let chosenCat = 'daily';
    let rawPool = [];

    if (follow) {
      chosenCat = follow.category;
    } else if (rState === 'waking') {
      chosenCat = 'waking';
      rawPool = pools.waking || [];
    } else if (rState === 'winding_down') {
      chosenCat = 'winddown';
      const windFun = (pools.fun || []).filter(function (x) { return x && typeof x === 'object' && x.time === 'winddown'; });
      rawPool = (pools.winddown || []).concat(windFun);
    } else {
      const baseW = cfg.weights?.[isWeekend ? 'weekend' : 'weekday']?.[period] || { work: 35, daily: 35, moment: 12, fun: 18 };
      const w = {
        work: baseW.work * (pref?.workFactor?.[period] || 1),
        daily: Number(baseW.daily) || 0,
        moment: Number(baseW.moment) || 0,
        fun: Number(baseW.fun) || 0
      };
      if (moodKey === 'inspired') {
        w.work *= 2.0; w.daily *= 0.6; w.fun *= 0.7;
      } else if (moodKey === 'low_battery') {
        w.work *= 0.4; w.daily *= 1.3; w.moment *= 1.2;
      } else if (moodKey === 'lazy') {
        w.work *= 0.15; w.daily *= 1.5; w.fun *= 1.3;
      }
      chosenCat = pickWeightedKey(w) || 'daily';
      if (chosenCat === 'moment') {
        rawPool = (pools.moment || []).concat(shared.moment || []);
      } else if (chosenCat === 'fun') {
        rawPool = (pools.fun || []).concat(shared.fun || []);
      } else {
        rawPool = pools[chosenCat] || [];
      }
      // 石頭在放空／偷懶日有較高機會出現「度假中」
      if (charId === 'char_stone' && moodKey === 'lazy' && chosenCat === 'daily' && Math.random() < 0.45) {
        rawPool = ['度假中'];
      }
    }

    const eligible = function (it) { return eligibleStatus(it, tp, rState, bandAct, moodKey); };
    let items = follow ? [follow.item] : rawPool.map(normalizeStatusPoolItem).filter(eligible);
    if (!items.length && chosenCat !== 'daily') {
      chosenCat = 'daily';
      items = (pools.daily || []).map(normalizeStatusPoolItem).filter(eligible);
    }
    if (!items.length) {
      return { label: '清醒中', aiText: '', category: chosenCat };
    }
    const nonRepeat = items.length > 1 ? items.filter(function (it) { return it.text !== entry.autoLabel; }) : items;
    const finalList = nonRepeat.length ? nonRepeat : items;
    let choices = finalList;
    if (!follow && pref && (chosenCat === 'daily' || chosenCat === 'work')) {
      const span = tp.hourFloat >= 8 && tp.hourFloat < 18 ? 'day' : 'night';
      const preferred = finalList.filter(it => pref[span]?.includes(it.text) || pref[period]?.includes(it.text));
      choices = finalList.concat(preferred, preferred);
    }
    const picked = choices[Math.floor(Math.random() * choices.length)] || items[0];
    const durMs = pickCategoryDurationMs(chosenCat);

    entry.autoDate = tp.iso;
    if (picked.text === '上班嘆氣中') entry.countdownDate = tp.iso;
    if (picked.text === '倒數下班中') delete entry.countdownDate;
    entry.autoLabel = picked.text;
    entry.autoAiText = picked.ai || '';
    entry.autoCategory = chosenCat;
    entry.autoSlotKey = slotKey;
    entry.autoExpiresAt = now + durMs;
    memberStatusStore[charId] = entry;
    saveMemberStatusStore();
    return { label: picked.text, aiText: picked.ai || '', category: chosenCat };
  }

  function pickRhythmLabelFallback(charId, rhythm, tsNow) {
    const list = rhythm && Array.isArray(rhythm.labels) ? rhythm.labels : [];
    if (!list.length) return '';
    if (list.length === 1) return list[0];
    const now = tsNow || Date.now();
    const slotKey = String(rhythm.start) + '-' + String(rhythm.end);
    const entry = (memberStatusStore[charId] && typeof memberStatusStore[charId] === 'object')
      ? memberStatusStore[charId]
      : {};
    if (entry.autoLabel && entry.autoSlotKey === slotKey && list.indexOf(entry.autoLabel) >= 0 && now < (Number(entry.autoExpiresAt) || 0)) {
      return entry.autoLabel;
    }
    const pool = list.length > 1 ? list.filter(function (x) { return x !== entry.autoLabel; }) : list;
    const picked = pool[Math.floor(Math.random() * pool.length)] || list[0];
    const durMs = randomBetween(25, 65) * 60000;
    entry.autoLabel = picked;
    entry.autoSlotKey = slotKey;
    entry.autoExpiresAt = now + durMs;
    memberStatusStore[charId] = entry;
    saveMemberStatusStore();
    return picked;
  }

  function getActiveBandSides(tsNow, bandAct) {
    if (!bandAct) return null;
    const cfg = getStatusConfig();
    if (!cfg || !cfg.members) return null;
    const now = tsNow || Date.now();
    const bandKey = getTaipeiParts(now).iso + ':' + String(bandAct.label || '') + ':' + String(bandAct.start || '') + '-' + String(bandAct.end || '');
    const saved = memberStatusStore.__bandSides;
    if (saved && saved.bandKey === bandKey && now < (Number(saved.expiresAt) || 0)) {
      return saved;
    }
    if (saved && saved.bandKey === bandKey && now < (Number(saved.cooldownUntil) || 0)) {
      return null;
    }

    // 共同行程期間約 65% 機率有 1～2 位成員短暫穿插「短暫片刻」或個人「音樂與工作」，其餘 3～4 人維持五月天藍
    if (Math.random() > 0.65) {
      memberStatusStore.__bandSides = { bandKey: bandKey, members: {}, expiresAt: 0, cooldownUntil: now + randomBetween(6, 12) * 60000 };
      saveMemberStatusStore();
      return null;
    }

    const tp = getTaipeiParts(now);
    const sharedMoment = (cfg.shared && cfg.shared.moment) || [];
    const skipInBand = { '在路上': 1, '進公司開會中': 1, '在家工作／滑電腦': 1 };
    const shuffled = MEMBER_IDS.slice().sort(function () { return Math.random() - 0.5; });
    const count = Math.random() < 0.55 ? 2 : 1;
    const pickedMembers = {};

    for (let i = 0; i < count; i++) {
      const id = shuffled[i];
      const mCfg = cfg.members[id];
      if (!mCfg || !mCfg.pools) continue;
      const useWork = Math.random() < 0.5;
      const rawPool = useWork
        ? (mCfg.pools.work || [])
        : (mCfg.pools.moment || []).concat(sharedMoment);
      const valid = rawPool.map(normalizeStatusPoolItem).filter(function (it) {
        if (!it || !it.text) return false;
        if (it.text === bandAct.label || skipInBand[it.text]) return false;
        return eligibleStatus(it, tp, 'active', bandAct);
      });
      if (!valid.length) continue;
      const chosen = valid[Math.floor(Math.random() * valid.length)];
      pickedMembers[id] = {
        label: chosen.text,
        ai: chosen.ai || (useWork ? ('在「' + bandAct.label + '」現場專注處理自己的部分：' + chosen.text) : ('在「' + bandAct.label + '」空檔稍微喘口氣：' + chosen.text))
      };
    }

    if (!Object.keys(pickedMembers).length) return null;
    const durMs = randomBetween(10, 20) * 60000;
    const sideObj = {
      bandKey: bandKey,
      members: pickedMembers,
      expiresAt: now + durMs,
      cooldownUntil: now + durMs + randomBetween(5, 12) * 60000
    };
    memberStatusStore.__bandSides = sideObj;
    saveMemberStatusStore();
    return sideObj;
  }

  function getActiveGroupEvent(tsNow, bandAct) {
    const cfg = getStatusConfig();
    const ge = cfg && cfg.groupEvents;
    if (!ge) return null;
    const now = tsNow || Date.now();
    const tp = getTaipeiParts(now);
    const inBand = Boolean(bandAct);

    // 深夜／清晨靜音時段（台北時間 23:30～10:00，非共同行程期間）不觸發吵鬧的群組玩梗
    const isQuietHours = !inBand && (tp.hourFloat >= 23.5 || tp.hourFloat < 10);
    if (isQuietHours) return null;

    const saved = memberStatusStore.__groupEvent;
    const context = bandAct ? bandAct.label : '';
    if (saved && saved.active && saved.context === context && now < (Number(saved.expiresAt) || 0)) {
      return saved;
    }
    if (saved && now < (Number(saved.cooldownUntil) || 0)) {
      return null;
    }

    const rhythmMap = {};
    MEMBER_IDS.forEach(function (id) {
      rhythmMap[id] = getCurrentRhythm(id, now);
    });
    // 僅讓完全清醒活動中的成員參與群組玩梗（剛醒與睡前收尾的人不拉進來鬧）
    const activeIds = inBand
      ? MEMBER_IDS.slice()
      : MEMBER_IDS.filter(function (id) {
          const r = rhythmMap[id];
          return !r || r.state === 'active';
        });
    if (activeIds.length < 2) return null;
    const allFiveActive = inBand || activeIds.length === MEMBER_IDS.length;

    // 每次冷卻結束後約 28% 機率觸發彩蛋，沒中就等 15～25 分鐘再試
    if (Math.random() > 0.28) {
      memberStatusStore.__groupEvent = { active: false, cooldownUntil: now + randomBetween(15, 25) * 60000 };
      saveMemberStatusStore();
      return null;
    }

    const candidates = [];

    // 1) 雙人短暫彩蛋（需兩人皆完全清醒活動中）
    (ge.duo || []).forEach(function (duo) {
      if (activeIds.indexOf(duo.aId) >= 0 && activeIds.indexOf(duo.bId) >= 0) {
        candidates.push({
          weight: inBand ? 28 : 24,
          build: function () {
            const members = {};
            members[duo.aId] = { label: duo.aText, ai: duo.ai || '' };
            members[duo.bId] = { label: duo.bText, ai: duo.ai || '' };
            return { kind: 'duo', members: members };
          }
        });
      }
    });

    // 2) 專屬點名彩蛋
    (ge.memberCallout || []).forEach(function (mc) {
      if (mc.bandOnly && !inBand) return;
      if (mc.allAwake && !allFiveActive) return;
      if (inBand && mc.time === 'noon') return; // 已在共同行程時不觸發「等阿信起床中」
      if (mc.time && !matchesStatusTimeTag(mc.time, tp, 'active', bandAct)) return;
      const targetRhythm = rhythmMap[mc.targetId];
      const targetOk = activeIds.indexOf(mc.targetId) >= 0 ||
        (mc.allowTargetWaking && targetRhythm && targetRhythm.state === 'waking');
      if (!targetOk) return;
      const othersIds = activeIds.filter(function (id) { return id !== mc.targetId; });
      if (mc.allowTargetWaking && othersIds.length < MEMBER_IDS.length - 1) return;
      if (!othersIds.length) return;
      const isStudioPair = mc.others && mc.others.indexOf('錄音室打電動') >= 0;
      candidates.push({
        weight: (inBand && isStudioPair) ? 32 : 18,
        build: function () {
          const members = {};
          const tText = mc.target[Math.floor(Math.random() * mc.target.length)];
          members[mc.targetId] = { label: tText, ai: mc.aiTarget || '' };
          othersIds.forEach(function (oid) {
            const oText = mc.others[Math.floor(Math.random() * mc.others.length)];
            members[oid] = { label: oText, ai: mc.aiOthers || '' };
          });
          return { kind: 'memberCallout', members: members };
        }
      });
    });

    // 3) 通用隨機點名
    const rcPool = (ge.randomCallout || []).filter(function (tpl) {
      if (tpl.allAwake && !allFiveActive) return false;
      if (inBand && tpl.others && tpl.others.indexOf('正在找') >= 0) return false;
      return true;
    });
    if (rcPool.length) {
      candidates.push({
        weight: inBand ? 16 : 22,
        build: function () {
          const tpl = rcPool[Math.floor(Math.random() * rcPool.length)];
          const targetId = activeIds[Math.floor(Math.random() * activeIds.length)];
          const targetName = (MEMBERS[targetId] && MEMBERS[targetId].name) || '';
          const members = {};
          const tText = tpl.target[Math.floor(Math.random() * tpl.target.length)];
          members[targetId] = { label: tText, ai: tpl.ai || '' };
          activeIds.forEach(function (oid) {
            if (oid === targetId) return;
            members[oid] = { label: tpl.others.replace(/\{name\}/g, targetName), ai: tpl.ai || '' };
          });
          return { kind: 'randomCallout', members: members };
        }
      });
    }

    // 4) 全員／多人同步掛一樣
    const syncPool = (ge.sync || []).filter(function (s) {
      if (!s) return false;
      if (s.bandOnly && !inBand) return false;
      if (s.allAwake && !allFiveActive) return false;
      if (inBand && s.text === '群組洗版中') return false;
      return matchesStatusTimeTag(s.time, tp, 'active', bandAct);
    });
    if (syncPool.length) {
      candidates.push({
        weight: 26,
        build: function () {
          const item = syncPool[Math.floor(Math.random() * syncPool.length)];
          const members = {};
          activeIds.forEach(function (id) {
            members[id] = { label: item.text, ai: item.ai || '' };
          });
          return { kind: 'sync', members: members };
        }
      });
    }

    if (!candidates.length) return null;
    let totalW = 0;
    candidates.forEach(function (c) { totalW += c.weight; });
    let r = Math.random() * totalW;
    let chosen = candidates[0];
    for (let i = 0; i < candidates.length; i++) {
      r -= candidates[i].weight;
      if (r <= 0) { chosen = candidates[i]; break; }
    }

    const built = chosen.build();
    const durMs = pickCategoryDurationMs('groupEvent');
    const eventObj = {
      active: true,
      kind: built.kind,
      context: context,
      members: built.members,
      expiresAt: now + durMs,
      cooldownUntil: now + durMs + randomBetween(25, 45) * 60000
    };
    memberStatusStore.__groupEvent = eventObj;
    saveMemberStatusStore();
    return eventObj;
  }

  function getMemberLiveStatus(charId, nowMs) {
    const tsNow = nowMs || Date.now();
    const rhythm = getCurrentRhythm(charId, new Date(tsNow));
    const bandAct = getCurrentBandActivity(tsNow);
    const activity = getMemberLastActivity(charId);
    const isRecent = activity.ts > 0 && (tsNow - activity.ts) <= RECENT_ACTIVE_WINDOW_MS;
    const dailyMood = rhythm && rhythm.daily ? rhythm.daily : null;

    const stored = memberStatusStore[charId];
    let hasValidCustom = !!(stored && stored.text && tsNow < (Number(stored.expiresAt) || 0));
    if (hasValidCustom && stored.state === 'sleeping' && activity.ts > (Number(stored.updatedAt) || 0)) {
      hasValidCustom = false;
    }

    if (hasValidCustom && !marketStatusExpired(charId, stored.text, tsNow)) {
      let state = normalizeStatusState(stored.state) || 'online';
      if (state === 'online' && !isRecent) state = 'awake';
      return {
        state: state,
        label: stored.text,
        customText: stored.text,
        aiText: '',
        bandActivity: bandAct,
        isRecent: isRecent,
        recentSource: activity.source,
        lastActiveTs: activity.ts,
        rhythm: rhythm,
        dailyMood: dailyMood
      };
    }

    if (isRecent) {
      return {
        state: 'online',
        label: '在線',
        customText: '',
        aiText: '',
        bandActivity: bandAct,
        isRecent: true,
        recentSource: activity.source,
        lastActiveTs: activity.ts,
        rhythm: rhythm,
        dailyMood: dailyMood
      };
    }

    const rState = rhythm ? rhythm.state : 'active';
    const groupEv = getActiveGroupEvent(tsNow, bandAct);

    if (bandAct) {
      if (groupEv && groupEv.members && groupEv.members[charId]) {
        const gItem = groupEv.members[charId];
        const isAllFive = Object.keys(groupEv.members).length === MEMBER_IDS.length;
        return {
          state: isAllFive ? 'band' : 'awake',
          label: gItem.label,
          customText: '',
          aiText: gItem.ai || '',
          bandActivity: bandAct,
          isRecent: false,
          recentSource: '',
          lastActiveTs: activity.ts,
          rhythm: rhythm,
          dailyMood: dailyMood
        };
      }
      if (!groupEv) {
        const bandSides = getActiveBandSides(tsNow, bandAct);
        const sItem = bandSides && bandSides.members && bandSides.members[charId];
        if (sItem && !marketStatusExpired(charId, sItem.label, tsNow)) {
          return {
            state: 'awake',
            label: sItem.label,
            customText: '',
            aiText: sItem.ai || '',
            bandActivity: bandAct,
            isRecent: false,
            recentSource: '',
            lastActiveTs: activity.ts,
            rhythm: rhythm,
            dailyMood: dailyMood
          };
        }
      }
      return {
        state: 'band',
        label: bandAct.label,
        customText: '',
        aiText: '',
        bandActivity: bandAct,
        isRecent: false,
        recentSource: '',
        lastActiveTs: activity.ts,
        rhythm: rhythm,
        dailyMood: dailyMood
      };
    }

    if (rState !== 'sleeping' && groupEv && groupEv.members && groupEv.members[charId]) {
      const gItem = groupEv.members[charId];
      const isAllFive = Object.keys(groupEv.members).length === MEMBER_IDS.length;
      return {
        state: isAllFive ? 'band' : 'awake',
        label: gItem.label,
        customText: '',
        aiText: gItem.ai || '',
        bandActivity: null,
        isRecent: false,
        recentSource: '',
        lastActiveTs: activity.ts,
        rhythm: rhythm,
        dailyMood: dailyMood
      };
    }

    const picked = pickMemberAutoStatus(charId, rhythm, tsNow, bandAct);
    if (rState === 'sleeping') {
      return { state: 'sleeping', label: picked.label || '休息中', customText: '', aiText: '', bandActivity: null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood };
    }
    if (rState === 'winding_down') {
      return { state: 'winding_down', label: picked.label || '準備休息', customText: '', aiText: picked.aiText || '', bandActivity: null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood };
    }
    if (rState === 'waking') {
      return { state: 'awake', label: picked.label || '剛醒', customText: '', aiText: picked.aiText || '', bandActivity: null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood };
    }
    const autoState = picked.category === 'fun' ? 'fun' : 'awake';
    return { state: autoState, category: picked.category, label: picked.label || '清醒中', customText: '', aiText: picked.aiText || '', bandActivity: null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood };
  }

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

  function formatTodayGroupContextForDM(nowMs) {
    const groupRoom = ROOMS.find(function (r) { return r && r.id === GROUP_ROOM_ID; });
    if (!groupRoom) return '';
    const msgs = getTodayRealMessages(groupRoom, nowMs, MAX_DAILY_CONTEXT_MESSAGES);
    if (!msgs.length) return '';
    const lines = msgs.map(function (msg) {
      const text = String(msg.text || '').trim();
      if (!text) return '';
      const hm = formatTimeOf(new Date(msg.ts));
      const who = msg.from === 'me'
        ? '你（玩家）'
        : ((MEMBERS[msg.senderId] && MEMBERS[msg.senderId].name) || '團員');
      return '[' + hm + '] ' + who + '：' + text;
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
        const hm = formatTimeOf(new Date(msg.ts));
        const who = msg.from === 'me' ? '玩家' : m.name;
        return '  [' + hm + '] ' + who + '：' + text;
      }).filter(Boolean);
      if (!lines.length) return;
      blocks.push('▸ 僅' + m.name + '知道（今天你們的私訊）：\n' + lines.join('\n'));
    });
    if (!blocks.length) return '';
    return '【各成員今天私訊裡剛聊過的事（嚴格限當事人知道；其他團員完全不知情，當事人也不要在群組裡主動說破私密內容）】\n' + blocks.join('\n');
  }

  function randomBetween(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function calcTypingDuration(charId, text) {
    const tp = getTextingProfile(charId);
    const raw = String(text || '').length * tp.typingSpeedMsPerChar;
    return Math.min(tp.maxTypingMs, Math.max(tp.minTypingMs, raw));
  }

  function calcPostReadGap(charId, totalChars) {
    // 規則 2：10 字以內的短訊直接用 400～800ms 短停頓；較長訊息依閱讀時間＋思考時間計算
    if (totalChars < 10) {
      return randomBetween(400, 800);
    }
    const tp = getTextingProfile(charId);
    const readMs = Math.min(4500, 400 + totalChars * 20);
    const thinkMs = Math.round(randomBetween(800, 2500) * tp.thinkingDelayMultiplier);
    return readMs + thinkMs;
  }

  /* =====================================================================
   * 提示詞三區架構（Prompt Caching 友善）：
   *   Zone 1（置頂 system，幾乎不變）→ 規則、角色卡、靜態設定、玩家資料、長期記憶
   *   Zone 2（中段歷史訊息，只往後新增）→ 今日對話紀錄（固定日期格式）
   *   Zone 3（附在最後一則 user 裡，每輪更新）→ 現在時間、即時狀態、跨房今日訊息、觸發世界書、行事曆
   * ===================================================================== */

  const DEFAULT_CHAT_BOTH_WB_IDS = [
    'wb_mayday_world', 'wb_mayday_bond', 'wb_mayday_material', 'wb_language_standard',
    'wb_ashin_char', 'wb_ashin_romance',
    'wb_monster_char', 'wb_monster_romance',
    'wb_stone_char', 'wb_stone_romance',
    'wb_masa_char', 'wb_masa_romance',
    'wb_ming_char', 'wb_ming_romance'
  ];
  const CHAT_TRIGGER_SCAN_DEPTH = 4;
  const CHAT_TRIGGER_CAP_DM = 3;
  const CHAT_TRIGGER_CAP_GROUP = 4;
  const MEMBER_MENTION_ALIASES = {
    char_ashin: ['阿信', '陳信宏', '主唱', '信宏'],
    char_monster: ['怪獸', '溫尚翊', '團長', '阿翊', '尚翊'],
    char_stone: ['石頭', '石錦航', '石拔', '錦航'],
    char_masa: ['瑪莎', '蔡昇晏', '莎莎', '昇晏'],
    char_ming: ['冠佑', '劉諺明', '佑拔', '諺明']
  };

  function getDefaultChatWbScopes(bookId) {
    if (bookId === 'wb_chat_style') return ['chat'];
    if (DEFAULT_CHAT_BOTH_WB_IDS.indexOf(bookId) >= 0) return ['story', 'chat'];
    return ['story'];
  }

  function getBuiltinChatWorldbooks() {
    const out = [];
    if (window.MAYDAY_CHAT_WORLDBOOK) out.push(window.MAYDAY_CHAT_WORLDBOOK);
    const shared = window.MAYDAY_SHARED_INFO || {};
    if (shared.bond) out.push(shared.bond);
    if (shared.world) out.push(shared.world);
    if (shared.lore) out.push(shared.lore);
    const ci = window.MAYDAY_CHAR_INFO || {};
    ['ashin', 'monster', 'stone', 'masa', 'ming'].forEach(function (k) {
      if (ci[k] && ci[k].lorebook) out.push(ci[k].lorebook);
      if (ci[k] && ci[k].romance) out.push(ci[k].romance);
    });
    return out.filter(window.MaydayMemberProfile.isBookAvailable);
  }

  let sharedWorldbooks = getBuiltinChatWorldbooks();

  function normalizeChatWbScopes(raw, fallback) {
    const def = Array.isArray(fallback) ? fallback.slice() : ['story'];
    if (!Array.isArray(raw)) return def;
    const out = [];
    if (raw.indexOf('story') >= 0) out.push('story');
    if (raw.indexOf('chat') >= 0) out.push('chat');
    return out;
  }

  function getChatEntryScopes(entry, book) {
    if (entry && Array.isArray(entry.scopes)) return normalizeChatWbScopes(entry.scopes, []);
    return normalizeChatWbScopes(book && book.scopes, getDefaultChatWbScopes(book && book.id));
  }

  function isRomanceWorldbook(book) {
    return !!(book && /_romance$/.test(String(book.id || '')));
  }

  function isMemberRomanceActive(charId) {
    if (!charId) return false;
    const rel = (playerProfile.relations && playerProfile.relations[charId]) || defaultMemberRelation();
    const status = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
    return isAboveFriendsRelation(status, false);
  }

  function splitChatWbKeys(raw) {
    if (Array.isArray(raw)) raw = raw.join(',');
    return String(raw || '')
      .split(/[,，、;；\n]+/)
      .map(function (k) { return k.trim().toLowerCase(); })
      .filter(Boolean);
  }

  function maskChatExcludedText(text, words) {
    let masked;
    for (let wi = 0; wi < words.length; wi++) {
      const word = words[wi];
      for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
        if (!masked) masked = text.split('');
        masked.fill('\0', at, at + word.length);
        for (let i = 0; i < word.length; i++) {
          if (word.codePointAt(i) > 0xffff) masked[at + i + 1] = '';
        }
      }
    }
    return masked ? masked.join('') : text;
  }

  function matchesChatWbKeys(entry, text) {
    const keys = splitChatWbKeys(entry.keys);
    const conditionalKeys = splitChatWbKeys(entry.conditionalKeys);
    const secondaryKeys = splitChatWbKeys(entry.secondaryKeys);
    const excludeKeys = splitChatWbKeys(entry.excludeKeys);
    const matchDistance = entry.matchDistance === null ? null : (Number.isSafeInteger(Number(entry.matchDistance)) && Number(entry.matchDistance) >= 0 ? Number(entry.matchDistance) : 50);

    if (!keys.length && !conditionalKeys.length) return false;
    const hay = maskChatExcludedText(text, excludeKeys);
    if (keys.some(function (k) { return hay.indexOf(k) >= 0; })) return true;
    if (!conditionalKeys.length || !secondaryKeys.length) return false;
    if (matchDistance === null) {
      return conditionalKeys.some(function (k) { return hay.indexOf(k) >= 0; }) &&
        secondaryKeys.some(function (k) { return hay.indexOf(k) >= 0; });
    }
    function closeEnough(line, start, end) {
      const gap = end - start;
      return gap <= matchDistance ||
        (gap <= 2 * matchDistance && Array.from(line.slice(start, end)).length <= matchDistance);
    }
    const lines = hay.split('\n');
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      for (let ci = 0; ci < conditionalKeys.length; ci++) {
        const word = conditionalKeys[ci];
        for (let at = line.indexOf(word); at >= 0; at = line.indexOf(word, at + 1)) {
          const end = at + word.length;
          for (let si = 0; si < secondaryKeys.length; si++) {
            const partner = secondaryKeys[si];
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

  async function loadSharedWorldbooks() {
    const builtins = getBuiltinChatWorldbooks();
    try {
      const saved = typeof storage.readWorldbooks === 'function' ? await storage.readWorldbooks() : [];
      const list = Array.isArray(saved) ? saved.filter(window.MaydayMemberProfile.isBookAvailable) : [];
      const byId = {};
      list.forEach(function (b) { if (b && b.id) byId[b.id] = b; });
      builtins.forEach(function (b) {
        if (!b || !b.id) return;
        if (!byId[b.id]) {
          list.push(b);
          byId[b.id] = b;
          return;
        }
        // 已存在的內建世界書，補上新增的內建條目（不覆蓋玩家原本的編輯或開關）
        const target = byId[b.id];
        window.MaydayMemberProfile.migrateAshinLoreIds(target);
        if (!Array.isArray(target.entries)) target.entries = [];
        // 直接開舊聊天室也能讀到新版戀愛書，保留開關、適用範圍與玩家自訂內容。
        if (isRomanceWorldbook(b) && !target.userEdited) {
          for (const entry of target.entries) {
            if (!entry || entry.userEdited) continue;
            const fresh = b.entries.find(item => item.id === entry.id);
            if (fresh) {
              entry.title = fresh.title;
              entry.description = fresh.description;
              entry.content = fresh.content;
            }
          }
        }
        // 尚未開啟主線的舊存檔也要沿用單曲總表的開關與範圍。自訂總表保持原樣。
        const oldSongs = b.id === 'wb_mayday_world' && target.entries.find(function (e) {
          return e && e.id === 'bw_74' && (target.userEdited || e.title === '單曲｜非專輯曲目總表（EP／單曲／合作／附錄）');
        });
        if (oldSongs && !target.userEdited) {
          target.entries.splice(target.entries.indexOf(oldSongs), 1);
        }
        const existingEntryIds = {};
        target.entries.forEach(function (e) { if (e && e.id) existingEntryIds[e.id] = true; });
        (b.entries || []).forEach(function (e) {
          if (e && e.id && !existingEntryIds[e.id]) {
            if (oldSongs && (e.id === 'bw_74' || e.id.startsWith('bw_74_'))) {
              if (target.userEdited) return;
              const song = Object.assign({}, e);
              if (typeof oldSongs.enabled === 'boolean') song.enabled = oldSongs.enabled;
              if (Array.isArray(oldSongs.scopes)) song.scopes = oldSongs.scopes.slice();
              target.entries.push(song);
            } else {
              target.entries.push(e);
            }
            existingEntryIds[e.id] = true;
          }
        });
      });
      sharedWorldbooks = list;
    } catch (e) {
      if (!sharedWorldbooks.length) sharedWorldbooks = builtins;
    }
  }

  // [Zone 1] 聊天全域常駐規則（聊天風格、語言規範等 globalOnly 世界書的常駐條目）
  function buildChatStaticRulesSlot(mode, charId) {
    const picked = [];
    const seen = {};
    (sharedWorldbooks || []).forEach(function (book) {
      if (!book || book.enabled === false || !book.globalOnly || !Array.isArray(book.entries)) return;
      if (mode === 'dm' && book.requireProtag && charId && book.requireProtag !== charId) return;
      if (mode === 'group' && book.requireProtag) return;
      book.entries.forEach(function (entry) {
        if (!entry || entry.enabled === false || entry.strategy !== 'constant') return;
        if (getChatEntryScopes(entry, book).indexOf('chat') < 0) return;
        if (entry.chatMode && entry.chatMode !== mode) return;
        const content = String(entry.content || '').trim();
        if (!content) return;
        const title = String(entry.title || '').trim();
        const key = title + '\u0000' + content;
        if (seen[key]) return;
        seen[key] = true;
        const rawOrder = Number(entry.order);
        picked.push({
          order: Number.isFinite(rawOrder) ? rawOrder : 100,
          title: title,
          content: content
        });
      });
    });
    if (!picked.length) return '';
    picked.sort(function (a, b) { return a.order - b.order; });
    return picked.map(function (item) {
      return (item.title ? '【' + item.title + '】\n' : '') + item.content;
    }).join('\n\n');
  }

  // [Zone 1] 常駐背景資料與關係戀愛書（五人之間、五月天世界、角色／戀愛書常駐條目）
  function buildChatStaticLoreSlot(mode, charId) {
    const picked = [];
    const seen = {};
    const allowRomance = mode === 'dm' && isMemberRomanceActive(charId);
    (sharedWorldbooks || []).forEach(function (book) {
      if (!book || book.enabled === false || book.globalOnly || !Array.isArray(book.entries)) return;
      if (isRomanceWorldbook(book) && !allowRomance) return;
      if (mode === 'dm' && book.requireProtag && charId && book.requireProtag !== charId) return;
      if (mode === 'group' && book.requireProtag) return;
      const treatAutoAsConstant = book.id === 'wb_mayday_material';
      book.entries.forEach(function (entry) {
        if (!entry || entry.enabled === false) return;
        const isStatic = entry.strategy === 'constant' || (treatAutoAsConstant && entry.strategy === 'auto');
        if (!isStatic) return;
        if (getChatEntryScopes(entry, book).indexOf('chat') < 0) return;
        if (entry.chatMode && entry.chatMode !== mode) return;
        const content = String(entry.content || '').trim();
        if (!content) return;
        const title = String(entry.title || '').trim();
        const key = title + '\u0000' + content;
        if (seen[key]) return;
        seen[key] = true;
        const rawOrder = Number(entry.order);
        picked.push({
          order: Number.isFinite(rawOrder) ? rawOrder : 100,
          title: title,
          content: content
        });
      });
    });
    if (!picked.length) return '';
    picked.sort(function (a, b) { return a.order - b.order; });
    return '【常駐背景與設定】\n' + picked.map(function (item) {
      return (item.title ? '■ ' + item.title + '\n' : '') + item.content;
    }).join('\n\n');
  }

  // [Zone 3] 依最近 4 則訊息與目前即時狀態關鍵字觸發的世界書條目（私訊上限 3 則、群組上限 4 則）
  // 優先序：最新一則訊息命中 > 近 4 則訊息命中 > 僅由目前狀態命中
  function buildChatTriggeredLoreSlot(mode, charId, recentMsgs, statusText) {
    const msgs = Array.isArray(recentMsgs) ? recentMsgs.slice(-CHAT_TRIGGER_SCAN_DEPTH) : [];
    const msgScanText = msgs.map(function (m) { return String((m && m.text) || ''); }).join('\n').toLowerCase();
    const statusScanText = String(statusText || '').trim().toLowerCase();
    if (!msgScanText.trim() && !statusScanText) return '';
    const latestText = msgs.length
      ? String((msgs[msgs.length - 1] && msgs[msgs.length - 1].text) || '').toLowerCase()
      : '';

    // 群組模式：只有最近 4 則發過言或被提到名字的成員，才搜尋他的個人角色書
    const activeGroupMembers = {};
    if (mode === 'group') {
      msgs.forEach(function (m) {
        if (m && m.from && m.from !== 'me') activeGroupMembers[m.from] = true;
      });
      Object.keys(MEMBER_MENTION_ALIASES).forEach(function (mid) {
        if (activeGroupMembers[mid]) return;
        const aliases = MEMBER_MENTION_ALIASES[mid];
        if (aliases.some(function (a) { return msgScanText.indexOf(a.toLowerCase()) >= 0; })) {
          activeGroupMembers[mid] = true;
        }
      });
    }

    const allowRomance = mode === 'dm' && isMemberRomanceActive(charId);
    const cap = mode === 'group' ? CHAT_TRIGGER_CAP_GROUP : CHAT_TRIGGER_CAP_DM;
    const matched = [];
    const seen = {};

    (sharedWorldbooks || []).forEach(function (book) {
      if (!book || book.enabled === false || !Array.isArray(book.entries)) return;
      if (isRomanceWorldbook(book) && !allowRomance) return;
      if (mode === 'dm' && book.requireProtag && charId && book.requireProtag !== charId) return;
      if (mode === 'group' && book.requireProtag && !activeGroupMembers[book.requireProtag]) return;

      const memberName = (mode === 'group' && book.requireProtag && MEMBERS[book.requireProtag])
        ? MEMBERS[book.requireProtag].name : '';

      book.entries.forEach(function (entry) {
        if (!entry || entry.enabled === false || entry.strategy !== 'keyword') return;
        if (getChatEntryScopes(entry, book).indexOf('chat') < 0) return;
        if (entry.chatMode && entry.chatMode !== mode) return;
        const content = String(entry.content || '').trim();
        if (!content) return;
        const prob = Number(entry.probability);
        if (Number.isFinite(prob) && prob < 100) {
          if (prob <= 0 || Math.random() * 100 >= prob) return;
        }

        let tier = -1;
        if (latestText && matchesChatWbKeys(entry, latestText)) tier = 0;
        else if (msgScanText.trim() && matchesChatWbKeys(entry, msgScanText)) tier = 1;
        else if (statusScanText && matchesChatWbKeys(entry, statusScanText)) tier = 2;
        if (tier < 0) return;

        let title = String(entry.title || '').trim();
        if (memberName && title && title.indexOf(memberName) < 0) {
          title = memberName + '｜' + title;
        }
        const key = title + '\u0000' + content;
        if (seen[key]) return;
        seen[key] = true;
        const rawOrder = Number(entry.order);
        matched.push({
          tier: tier,
          order: Number.isFinite(rawOrder) ? rawOrder : 100,
          title: title,
          content: content
        });
      });
    });

    if (!matched.length) return '';
    matched.sort(function (a, b) {
      if (a.tier !== b.tier) return a.tier - b.tier;
      return a.order - b.order;
    });
    const picked = matched.slice(0, cap);
    return '【這段對話提到的相關背景（自然參考，不必刻意背誦）】\n' + picked.map(function (item) {
      return (item.title ? '■ ' + item.title + '\n' : '') + item.content;
    }).join('\n\n');
  }

  /* 共用行事曆儲存（獨立存於 mayday_sim_chat_calendar_v1，每筆含日期、時間、標題、備註與「誰知道」） */
  function formatISODate(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj || Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function parseISODate(str) {
    const m = String(str || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function normalizeCalendarOwners(raw) {
    const arr = Array.isArray(raw) ? raw : (raw != null && String(raw).trim() ? String(raw).split(/[,、，\s]+/) : []);
    const set = {};
    let hasAll = false;
    arr.forEach(function (item) {
      const s = String(item || '').trim();
      if (!s) return;
      const low = s.toLowerCase();
      if (low === 'all' || low === 'together' || s === '全員' || s === '一起' || s === '共同' || s === '我們') {
        hasAll = true;
        return;
      }
      if (low === 'me' || low === 'player' || s === '你' || s === '玩家' || s === '我') {
        set.me = true;
        return;
      }
      const mid = resolveMemberId(s);
      if (mid) set[mid] = true;
    });
    if (hasAll) return ['all'];
    const ordered = [];
    if (set.me) ordered.push('me');
    MEMBER_IDS.forEach(function (id) {
      if (set[id]) ordered.push(id);
    });
    if (!ordered.length) return ['me'];
    if (ordered.length === MEMBER_IDS.length + 1) return ['all'];
    return ordered;
  }

  function calendarOwnerPromptPrefix(rawOwner, charId) {
    const list = normalizeCalendarOwners(rawOwner);
    if (list.indexOf('all') >= 0) return '大家一起的行程：';
    if (list.length === 1 && list[0] === 'me') return '玩家（你）的行程：';
    if (list.length === 1 && charId && list[0] === charId) return '你自己的行程：';
    const names = list.map(function (key) {
      if (key === 'me') return '玩家';
      if (charId && key === charId) return '你';
      return MEMBERS[key] ? memberDisplayName(key) : key;
    });
    return names.join('、') + '的行程：';
  }

  function getEventDateRange(ev) {
    const startObj = parseISODate(ev && ev.date);
    if (!startObj) return null;
    const startStr = formatISODate(startObj);
    const rawEndObj = ev && ev.endDate ? parseISODate(ev.endDate) : null;
    const endObj = (rawEndObj && rawEndObj.getTime() >= startObj.getTime()) ? rawEndObj : startObj;
    const endStr = formatISODate(endObj);
    const totalDays = Math.min(60, Math.round((endObj.getTime() - startObj.getTime()) / 86400000) + 1);
    return {
      startMs: startObj.getTime(),
      endMs: endObj.getTime(),
      startStr: startStr,
      endStr: endStr,
      totalDays: totalDays
    };
  }

  function formatEventDateSpan(ev) {
    const r = getEventDateRange(ev);
    if (!r) return ev && ev.date ? String(ev.date) : '';
    const sObj = parseISODate(r.startStr);
    const sLabel = sObj ? ((sObj.getMonth() + 1) + '/' + sObj.getDate()) : r.startStr;
    if (r.totalDays <= 1) return sLabel;
    const eObj = parseISODate(r.endStr);
    const eLabel = eObj ? ((eObj.getMonth() + 1) + '/' + eObj.getDate()) : r.endStr;
    return sLabel + '–' + eLabel;
  }

  function loadCalendarEvents() {
    try {
      const raw = localStorage.getItem(CALENDAR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter(function (ev) {
            return ev && typeof ev === 'object' && ev.date && String(ev.title || '').trim();
          }).map(function (ev) {
            const start = normalizeCalendarDateStr(ev.date) || String(ev.date).trim();
            const endNorm = ev.endDate ? normalizeCalendarDateStr(ev.endDate) : '';
            const end = (endNorm && endNorm > start) ? endNorm : '';
            return {
              id: String(ev.id || makeMemoryId('cal')),
              date: start,
              endDate: end,
              time: String(ev.time || '').trim(),
              owner: normalizeCalendarOwners(ev.owner),
              title: String(ev.title || '').trim(),
              note: String(ev.note || '').trim(),
              whoKnows: normalizeWhoKnows(ev.whoKnows, 'all')
            };
          });
        }
      }
    } catch (e) { /* ignore */ }
    return [];
  }

  let calendarEvents = loadCalendarEvents();

  function saveCalendarEvents() {
    calendarEvents.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const ta = a.time || '99:99';
      const tb = b.time || '99:99';
      return ta < tb ? -1 : (ta > tb ? 1 : 0);
    });
    try {
      localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(calendarEvents));
    } catch (e) { /* ignore */ }
  }

  function isCalendarEventVisibleTo(ev, mode, charId) {
    const who = normalizeWhoKnows(ev && ev.whoKnows, 'all');
    if (who.indexOf('all') >= 0) return true;
    if (mode === 'dm' && charId && who.indexOf(charId) >= 0) return true;
    return false;
  }

  function normalizeCalendarDateStr(raw) {
    const d = parseISODate(raw);
    return d ? formatISODate(d) : '';
  }

  function normalizeCalendarTimeStr(raw) {
    const m = String(raw || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return '';
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function applyCalendarAddFromChat(rawAdd, scopeTag) {
    if (!rawAdd) return '';
    const items = Array.isArray(rawAdd) ? rawAdd : [rawAdd];
    const scope = scopeTag || 'all';
    const touched = [];

    items.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      const date = normalizeCalendarDateStr(raw.date);
      const title = String(raw.title || '').replace(/[\r\n]+/g, ' ').replace(/^(?:玩家的|玩家)/, '').trim().slice(0, 32);
      if (!date || !title) return;
      const rawEnd = normalizeCalendarDateStr(raw.end_date || raw.endDate);
      const endDate = (rawEnd && rawEnd > date) ? rawEnd : '';
      const time = normalizeCalendarTimeStr(raw.time);
      const owner = normalizeCalendarOwners(raw.owner);
      const note = String(raw.note || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 60);

      const normTitle = title.replace(/\s+/g, '').toLowerCase();
      const existing = calendarEvents.find(function (ev) {
        if (ev.date !== date) return false;
        const exNorm = String(ev.title || '').replace(/\s+/g, '').toLowerCase();
        return exNorm === normTitle || (normTitle.length >= 2 && (exNorm.indexOf(normTitle) >= 0 || normTitle.indexOf(exNorm) >= 0));
      });

      if (existing) {
        existing.whoKnows = addScopeToWhoKnows(existing.whoKnows, scope);
        if (endDate && (!existing.endDate || endDate > existing.endDate)) existing.endDate = endDate;
        if (!existing.time && time) existing.time = time;
        if (!existing.note && note) existing.note = note;
      } else {
        calendarEvents.push({
          id: makeMemoryId('cal'),
          date: date,
          endDate: endDate,
          time: time,
          owner: owner,
          title: title,
          note: note,
          whoKnows: normalizeWhoKnows([scope], scope)
        });
      }
      const span = formatEventDateSpan({ date: date, endDate: endDate });
      touched.push(span + ' ' + title);
    });

    if (!touched.length) return '';
    saveCalendarEvents();
    return touched.slice(0, 2).join('、');
  }

  function parseBirthdayMD(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    // 全形數字與常見標點轉半形
    s = s.replace(/[０-９]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
         .replace(/[／]/g, '/')
         .replace(/[－—–]/g, '-')
         .replace(/[．。]/g, '.')
         .replace(/[，]/g, ',')
         .trim();

    let m = 0;
    let d = 0;
    let match = null;

    const engMonths = {
      jan: 1, january: 1,
      feb: 2, february: 2,
      mar: 3, march: 3,
      apr: 4, april: 4,
      may: 5,
      jun: 6, june: 6,
      jul: 7, july: 7,
      aug: 8, august: 8,
      sep: 9, sept: 9, september: 9,
      oct: 10, october: 10,
      nov: 11, november: 11,
      dec: 12, december: 12
    };

    // 1) 中文格式（含或不含年份）：1998年5月20日、5月20號、5月20
    if ((match = s.match(/^(?:\d{2,4}\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]?$/))) {
      m = Number(match[1]);
      d = Number(match[2]);
    }
    // 2) 英文月日：May 20、May 20th, 1998、Dec. 6
    else if ((match = s.match(/^([a-zA-Z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*\d{2,4})?$/i)) && engMonths[match[1].toLowerCase()]) {
      m = engMonths[match[1].toLowerCase()];
      d = Number(match[2]);
    }
    // 3) 英文日月：20 May、20th May 1998、6 Dec
    else if ((match = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]+)\.?(?:\s*,?\s*\d{2,4})?$/i)) && engMonths[match[2].toLowerCase()]) {
      d = Number(match[1]);
      m = engMonths[match[2].toLowerCase()];
    }
    // 4) 8 碼純數字 YYYYMMDD：19980520
    else if ((match = s.match(/^\d{4}(\d{2})(\d{2})$/))) {
      m = Number(match[1]);
      d = Number(match[2]);
    }
    // 5) 4 碼純數字 MMDD：0520、1206
    else if ((match = s.match(/^(\d{2})(\d{2})$/))) {
      m = Number(match[1]);
      d = Number(match[2]);
    }
    // 6) 年在前：YYYY-M-D、YYYY/M/D、YYYY.M.D、YYYY M D
    else if ((match = s.match(/^\d{4}\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{1,2})$/))) {
      m = Number(match[1]);
      d = Number(match[2]);
    }
    // 7) 年在後：M/D/YYYY 或 D/M/YYYY（若第一碼 > 12 自動判為日/月/年）
    else if ((match = s.match(/^(\d{1,2})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*\d{4}$/))) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (a > 12 && b <= 12) { d = a; m = b; }
      else { m = a; d = b; }
    }
    // 8) 僅月日：M/D、M-D、M.D、M D（若第一碼 > 12 自動判為 D/M）
    else if ((match = s.match(/^(\d{1,2})\s*[-/.\s]\s*(\d{1,2})$/))) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (a > 12 && b <= 12) { d = a; m = b; }
      else { m = a; d = b; }
    } else {
      return null;
    }

    if (!m || !d || m < 1 || m > 12 || d < 1) return null;
    const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    if (d > maxDays) return null;
    return {
      month: m,
      day: d,
      md: String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
      display: m + '月' + d + '日'
    };
  }

  function formatBirthdayInputHint(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const parsed = parseBirthdayMD(s);
    if (parsed) return '已辨識：每年 ' + parsed.display + '（同步至行事曆）';
    return '無法辨識日期，試試 05/20、5月20日、May 20 或 0520';
  }

  function getBirthdaysForDate(dateObj) {
    const d = dateObj instanceof Date ? dateObj : parseISODate(dateObj);
    if (!d) return [];
    const md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const out = [];
    MEMBER_IDS.forEach(function (id) {
      const m = MEMBERS[id];
      if (m && m.birthday === md) {
        const labelName = memberDisplayName(id);
        out.push({
          id: 'bday_' + id,
          ownerKey: id,
          name: labelName,
          title: labelName + '的生日',
          md: md,
          isPlayer: false
        });
      }
    });
    const playerBday = parseBirthdayMD(playerProfile && playerProfile.birthday);
    if (playerBday && playerBday.md === md) {
      out.push({
        id: 'bday_me',
        ownerKey: 'me',
        name: '你',
        title: '你的生日',
        md: md,
        isPlayer: true
      });
    }
    return out;
  }

  // [Zone 3] 共用行事曆（昨天～未來 7 天內、該對象知情的行程與六人生日；支援多日區間與進行中天數）
  function buildChatCalendarSlot(mode, charId, nowMs) {
    const todayStart = startOfLocalDay(nowMs || Date.now());
    const minDay = todayStart - 86400000;
    const maxDay = todayStart + 7 * 86400000;
    const relevant = calendarEvents.filter(function (ev) {
      if (!isCalendarEventVisibleTo(ev, mode, charId)) return false;
      const r = getEventDateRange(ev);
      if (!r) return false;
      return r.endMs >= minDay && r.startMs <= maxDay;
    });

    const bdayLines = [];
    for (let offset = -1; offset <= 7; offset++) {
      const d = new Date(todayStart + offset * 86400000);
      const bdays = getBirthdaysForDate(d);
      if (!bdays.length) continue;
      const span = (d.getMonth() + 1) + '/' + d.getDate() + '(' + SHORT_WEEKDAYS[d.getDay()] + ')';
      const relTag = offset === -1 ? '昨天' : (offset === 0 ? '今天' : (offset === 1 ? '明天' : offset + ' 天後'));
      bdays.forEach(function (b) {
        bdayLines.push('- ' + span + '（' + relTag + '）' + b.title);
      });
    }

    if (!relevant.length && !bdayLines.length) return '';
    const lines = bdayLines.concat(relevant.map(function (ev) {
      const r = getEventDateRange(ev);
      const span = formatEventDateSpan(ev);
      let relTag = '';
      if (r.totalDays > 1) {
        if (todayStart >= r.startMs && todayStart <= r.endMs) {
          const dayNum = Math.round((todayStart - r.startMs) / 86400000) + 1;
          if (dayNum === 1) relTag = '今天開始，第 1/' + r.totalDays + ' 天';
          else if (dayNum === r.totalDays) relTag = '今天最後一天，第 ' + dayNum + '/' + r.totalDays + ' 天';
          else relTag = '今天進行中，第 ' + dayNum + '/' + r.totalDays + ' 天';
        } else if (r.endMs === todayStart - 86400000) {
          relTag = '昨天剛結束';
        } else {
          const diff = Math.round((r.startMs - todayStart) / 86400000);
          relTag = (diff === 1 ? '明天開始' : diff + ' 天後開始') + '，共 ' + r.totalDays + ' 天';
        }
      } else {
        const diff = Math.round((r.startMs - todayStart) / 86400000);
        if (diff === -1) relTag = '昨天';
        else if (diff === 0) relTag = '今天';
        else if (diff === 1) relTag = '明天';
        else if (diff > 1) relTag = diff + ' 天後';
      }
      const timeStr = ev.time ? ' ' + ev.time : '';
      const ownerPrefix = calendarOwnerPromptPrefix(ev.owner, mode === 'dm' ? charId : '');
      const noteStr = ev.note ? '（' + ev.note + '）' : '';
      return '- ' + span + (relTag ? '（' + relTag + '）' : '') + timeStr + ' ' + ownerPrefix + ev.title + noteStr;
    }));
    return '【近期行事曆（你知道的行程與生日，請清楚區分是誰的行程與多日行程目前進行到第幾天，可自然關心或提醒）】\n' + lines.join('\n');
  }

  function attachLiveContextToMessages(msgs, liveContext, proactive = false) {
    // 部分 API 中轉或模型（如 Claude / Gemini）會丟棄在第一則 user 之前的 assistant 訊息，
    // 若對話開頭是角色先發的訊息（例如預設開場或跨日銜接），補一則輕量 user 佔位確保不會被吞掉
    if (msgs.length > 1 && msgs[0] && msgs[0].role === 'system' && msgs[1] && msgs[1].role === 'assistant') {
      msgs.splice(1, 0, { role: 'user', content: '（開啟聊天室）' });
    }
    const ctx = String(liveContext || '').trim();
    if (!ctx) return msgs;
    const header = '【本輪即時脈絡（系統參考資訊，不是玩家說的話）】\n' + ctx;
    const last = msgs.length ? msgs[msgs.length - 1] : null;
    if (last && last.role === 'user') {
      last.content = proactive
        ? '【玩家先前的訊息】\n' + last.content + '\n\n' + header
        : header + '\n\n【玩家剛傳來的訊息】\n' + last.content;
    } else {
      msgs.push({ role: 'user', content: header });
    }
    return msgs;
  }

  /* Zone 1（一對一私訊）：高穩定內容，依「永不變 → 少變動 → 每日變動」排列以最大化快取命中 */
  function dmTextingRules(charId) {
    const m = MEMBERS[charId];
    const tp = getTextingProfile(charId);
    return [
      '你是五月天的' + (m ? m.fullName : charId) + '，現在正在用手機通訊軟體（像 LINE）跟玩家一對一私訊。',
      '- 你的傳訊節奏風格（' + tp.burstStyle + '）：' + tp.burstHint + '。',
      buildChatStaticRulesSlot('dm', charId)
    ].filter(Boolean).join('\n');
  }

  // 有明確分段才拆開，保留沒有標題的聊天習慣原文。
  function chatTypingHabits(value, group) {
    const text = String(value || '').trim();
    const start = text.search(/^團員群組：/m);
    if (start < 0) return text;
    return group ? text.slice(start + '團員群組：'.length).trim() : text.slice(0, start).trim();
  }

  function buildChatSystemPrompt(charId, proactive = false) {
    const m = MEMBERS[charId];
    const profile = (m && m.profile) || {};
    function profileSection(title, keys) {
      const lines = cards.chat.filter(field => keys.includes(field.key)).map(function (field) {
        const val = field.key === 'typing' ? chatTypingHabits(profile.typing, false) : String(profile[field.key] || '').trim();
        return val ? field.label + '：' + val : '';
      }).filter(Boolean);
      return lines.length ? '【' + title + '】\n' + lines.join('\n') : '';
    }

    const playerLines = [];
    if (playerProfile.name.trim()) playerLines.push('名字／暱稱：' + playerProfile.name.trim());
    if (playerProfile.age.trim()) playerLines.push('年齡：' + playerProfile.age.trim());
    const dmBdayInfo = parseBirthdayMD(playerProfile.birthday);
    if (dmBdayInfo) playerLines.push('生日：' + dmBdayInfo.display);
    if (playerProfile.job.trim()) playerLines.push('職業：' + playerProfile.job.trim());
    if (playerProfile.bio.trim()) playerLines.push('簡介：' + playerProfile.bio.trim());
    const rel = (playerProfile.relations && playerProfile.relations[charId]) || defaultMemberRelation();
    const relStatus = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
    if (rel.nickname && rel.nickname.trim()) playerLines.push('你私下對對方的稱呼：' + rel.nickname.trim());
    const relVisNote = formatRelationVisibilityForPrompt(charId, rel);
    playerLines.push('你們目前的關係：' + relStatus + (relVisNote ? '（' + relVisNote + '）' : ''));
    if (relStatus === '交往中') {
      playerLines.push('日常親密感：你們已經在一起，知道彼此喜歡。照平常相處的默契，想黏對方時也可以自己開口。');
    } else if (isAboveFriendsRelation(relStatus, false)) {
      playerLines.push('日常互動距離：你們目前的關係已超出普通朋友，回覆裡自然帶著比一般朋友多一點的在意、試探或親近感。');
    }
    if (rel.note && rel.note.trim()) playerLines.push('這間聊天室的補充設定：' + rel.note.trim());

    const knownOtherRels = MEMBER_IDS.filter(function (oid) {
      if (oid === charId) return false;
      const oRel = playerProfile.relations && playerProfile.relations[oid];
      const oStatus = String((oRel && oRel.relation) || '').trim() || DEFAULT_RELATION_STATUS;
      if (!isAboveFriendsRelation(oStatus, false)) return false;
      return doesOtherMemberKnowRelation(oid, charId);
    }).map(function (oid) {
      const oName = (MEMBERS[oid] && MEMBERS[oid].name) || oid;
      const oRel = playerProfile.relations[oid];
      return oName + '與對方是「' + String(oRel.relation).trim() + '」';
    });
    if (knownOtherRels.length) {
      playerLines.push('你已知情的其他團員與對方關係：' + knownOtherRels.join('、') + '（其餘未列出的團員私下關係你並不知情）');
    }

    const staticLoreExtra = buildChatStaticLoreSlot('dm', charId);
    const memText = formatMemoryForPrompt(charId);

    return [
      // 1. 身份、聊天風格世界書與格式（最穩定）
      dmTextingRules(charId),
      '',
      '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
      ...(proactive ? [
        '只輸出自己傳出的私訊 {"messages":[{"text":"開場短訊"}]}，分開傳的短句各放一個項目。'
      ] : [
        '{"no_reply":false,"messages":[{"text":"第一則訊息","hesitate":false},{"text":"第二則訊息","hesitate":false}],"status":null,"calendar_add":null,"relation_suggest":null}',
        '- 若對話已自然結束（例如互道晚安、單純「好喔／嗯嗯」不需要再接話），可回傳 {"no_reply":true,"messages":[]}，代表只已讀不回。',
        '- 只有在情緒較重、尷尬、認真或猶豫該怎麼說的時刻，才把其中一則（每次回覆最多一則）的 "hesitate" 設為 true；平常一律 false。',
        '- "status" 為選填（平時填 null 或省略）；只有當你在這輪對話裡明確提到自己現在正在做什麼、剛換地點或要去睡覺時（例如「在練團室」「剛到家」「吃宵夜中」「準備去睡了」），才回傳 {"text":"2～8字狀態","state":"online|busy|winding_down|sleeping"}。',
        '- "calendar_add"：只要這輪對話裡提到有明確日子或星期的行程、出遊、約定或重要事件（例如「週六去上海週一回」「明天看牙醫」「下週二兩點面試」），就對照本輪「近期日期對照」填入陣列 [{"date":"YYYY-MM-DD","end_date":"YYYY-MM-DD或空字串","time":"HH:MM或空字串","owner":["me"],"title":"簡短標題（直接寫事由如「去上海玩」，不要寫「玩家」）","note":""}]。多天行程請合併為一筆並填 date 與 end_date（如 2026-12-19 到 2026-12-21），不要拆成兩筆；owner 陣列標示誰的行程（如 ["me"]、["me","char_ashin"] 或 ["all"]）；若這輪沒提到任何有日期的行程再填 null。',
        '- "relation_suggest" 為選填（平時填 null 或省略）；只在明確且認真的里程碑事件時才填：正式表白在一起（交往中）、分手退回朋友、雙方明確講好新稱呼，或明確把關係告訴其他團員（不要針對主觀氛圍建議「曖昧中」或「損友」，開玩笑與互虧也不要填）：{"member":"成員id（預設自己）","relation":"新關係或空字串","nickname":"新稱呼或空字串","visibility":"public|secret|custom或空字串","known_by":["新知情的團員id"]}。',
      ]),
      // 2. 角色本體與常駐設定（極穩定）
      profileSection('你的底色｜影響你在意什麼', ['personality', 'habits', 'background']),
      staticLoreExtra,
      '【此刻的反應】從你們的關係、眼前的事和自己的心情，想想你現在想做什麼。有些心思只影響你怎麼接話。',
      profileSection('你和人相處的方式', ['reactions']),
      profileSection('私下口吻｜挑你跟這個人平常最順口的說法', ['speech']),
      profileSection('手機私訊｜只傳你此刻想讓對方知道的話', ['messageStyle', 'typing']),
      '',
      // 3. 玩家資料與關係（偶爾編輯才變）
      playerLines.length ? '【對方（玩家）資料與你們的關係】\n' + playerLines.join('\n') : '',
      '',
      // 4. 長期記憶（一天整理一次或手動編輯才變）
      memText
        ? '【你知道的長期記憶（依各段區分私訊與群組，話題相關時自然帶出）】\n' + memText
        : ''
    ].filter(Boolean).join('\n');
  }

  function formatUpcomingDateCheatSheet(nowMs) {
    const tp = getTaipeiParts(nowMs || Date.now());
    const baseUtc = Date.UTC(tp.year, tp.month - 1, tp.day);
    const parts = [];
    for (let i = 0; i <= 7; i++) {
      const d = new Date(baseUtc + i * 86400000);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const day = d.getUTCDate();
      const wd = SHORT_WEEKDAYS[d.getUTCDay()];
      if (i === 0) {
        const iso = y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        parts.push('今天 ' + iso + '(' + wd + ')');
      } else {
        parts.push(m + '/' + day + '(' + wd + ')');
      }
    }
    return '近期日期對照：' + parts.join('、');
  }

  /* Zone 3（一對一私訊）：每輪變動的即時脈絡（時間、狀態、今日群組、觸發世界書、行事曆） */
  function buildChatLiveContext(charId, room, nowMs, recentMsgs) {
    const lastTs = getLastConversationTs(room);
    const gapText = formatTurnTimeJump(lastTs, nowMs);
    const liveStatus = getMemberLiveStatus(charId, nowMs);
    const rhythm = liveStatus.rhythm;

    const timeLines = [
      '現在時間：' + formatFullNow(),
      formatUpcomingDateCheatSheet(nowMs)
    ];
    if (gapText) {
      timeLines.push('距離這間私訊上一輪：' + gapText);
    }
    if (liveStatus.isRecent && liveStatus.recentSource === 'group') {
      const gGap = formatElapsedGap(liveStatus.lastActiveTs, nowMs);
      timeLines.push('跨房間近況：你' + (gGap ? '在 ' + gGap : '剛才') + '才在六人群組裡聊過天，目前是醒著拿著手機的狀態。');
    }
    if (liveStatus.bandActivity) {
      timeLines.push('五人共同行程：你們五個人現在正一起「' + liveStatus.bandActivity.label + '」（' + liveStatus.bandActivity.hint + '若對話裡已說好在做別的事，以對話為準）');
    }
    if (liveStatus.customText) {
      timeLines.push('你目前對外顯示的狀態：' + liveStatus.customText + '（若這段對話裡狀況改變了，可以透過 status 更新）');
    } else if (liveStatus.label && liveStatus.label !== '在線' && liveStatus.label !== '休息中' && !liveStatus.bandActivity) {
      const aiMeaning = liveStatus.aiText ? ('（背後實際近況：' + liveStatus.aiText + '）') : '';
      timeLines.push('你目前對外顯示的近況標籤：' + liveStatus.label + aiMeaning + '（軟參考；若對話裡狀況不同，直接以對話為準並可透過 status 更新）');
    }
    if (liveStatus.dailyMood && liveStatus.dailyMood.hint) {
      timeLines.push('今日狀態氛圍（' + liveStatus.dailyMood.label + '，軟參考）：' + liveStatus.dailyMood.hint);
    }
    if (rhythm && rhythm.hint) {
      timeLines.push('此刻常見作息（軟參考）：' + rhythm.hint);
    }

    const dmStatusForWb = [
      liveStatus.customText || '',
      (liveStatus.label && liveStatus.label !== '在線' && liveStatus.label !== '休息中') ? liveStatus.label : '',
      liveStatus.aiText || '',
      (liveStatus.bandActivity && liveStatus.bandActivity.label) ? liveStatus.bandActivity.label : ''
    ].filter(Boolean).join('\n');
    const todayGroupCtx = formatTodayGroupContextForDM(nowMs);
    const triggeredLore = buildChatTriggeredLoreSlot('dm', charId, recentMsgs, dmStatusForWb);
    const calendarCtx = buildChatCalendarSlot('dm', charId, nowMs);

    return [
      '【此刻時間與狀態】\n' + timeLines.join('\n'),
      todayGroupCtx,
      triggeredLore,
      calendarCtx
    ].filter(Boolean).join('\n\n');
  }

  function formatSectionListForReview(list) {
    if (!Array.isArray(list) || !list.length) return '（無）';
    return list.map(function (item, i) {
      const dt = item.date ? '[' + item.date + '] ' : '';
      return (i + 1) + '. ' + dt + item.text;
    }).join('\n');
  }

  function buildMemoryUpdateMessages(room, mem, unsummarized, targetLogDate) {
    const isGroup = Boolean(room && room.isGroup);
    const m = !isGroup ? MEMBERS[room.id] : null;
    const memberName = isGroup ? ('六人群組「' + groupDisplayTitle(room) + '」') : (m ? m.fullName : room.id);
    const memberShort = isGroup ? '群組大家' : (m ? m.name : room.id);
    const existingLogs = (mem.logs || []).slice(0, 5).map(function (l) {
      return (l.date ? l.date + '｜' : '') + l.summary;
    }).join('\n');

    const transcript = unsummarized.slice(-MAX_DAILY_CONTEXT_MESSAGES).map(function (msg) {
      let who = '你';
      if (msg.from !== 'me') {
        if (isGroup && msg.senderId && MEMBERS[msg.senderId]) who = MEMBERS[msg.senderId].name;
        else who = memberShort;
      }
      const stamp = isRealTs(msg.ts)
        ? (formatShortDate(msg.ts) + ' ' + formatTimeOf(new Date(msg.ts)))
        : (msg.time || '');
      return (stamp ? '[' + stamp + '] ' : '') + who + '：' + String(msg.text || '').trim();
    }).join('\n');

    const logDateStr = targetLogDate || formatChatDayLabel(Date.now());
    const sameDayExistingLog = (mem.logs || []).find(function (l) { return l && l.date === logDateStr; });

    // 整理其他成員已知、但這間聊天室還不知道的共用條目，讓 AI 遇到相同事實時直接標記共用而非重複新增
    const otherSharedRef = [];
    const otherIdMap = {};
    SHARED_MEM_KEYS.forEach(function (secKey) {
      getSharedMemoryList(secKey).forEach(function (it) {
        if (!itemVisibleToRoom(it, room.id)) {
          const code = 'O' + (otherSharedRef.length + 1);
          otherIdMap[code] = { section: secKey, id: it.id };
          otherSharedRef.push('[' + code + '] (' + secKey + ') ' + it.text);
        }
      });
    });

    const systemPrompt = [
      '你是聊天室長期記憶整理助手，要幫' + (isGroup ? memberName : ('五月天的' + memberName + '整理與檢視他跟「你」這間一對一私訊')) + '的記憶卡片。',
      '現在時間：' + formatFullNow(),
      '',
      '【整理與汰換原則（非常重要）】',
      '- 使用自然的台灣繁體中文，每一條都寫成獨立、完整、簡短的一句話（不要加項目符號「・」或編號）。',
      '- 稱呼玩家時一律使用「你」，不要使用玩家的名字，也不要寫「對方」或「玩家」（例如寫「怪獸要彈新效果器給你聽」「你對吉他效果器好奇」）。',
      '- 不要捏造對話裡沒提過的事；重複意思請合併成一條。',
      '- 若新對話裡提到某件「共用池裡其他成員早已知情的事（標記為 [O1]、[O2]…）」，請把該編號放進 alsoKnowIds，不要再重複新增一樣的句子；若這次對話還多了只有這間聊天室才知道的新細節（例如原本只寫「你有一隻叫布丁的貓」，這次多提到「布丁是橘貓」），請只把多出來的那個新細節另外寫成一條精簡卡片（如「布丁是橘貓」）。',
      '- 四個分類的處理方式不同，請逐條檢視既有內容：',
      '  1. aboutYou（長期｜關於你）：記住你長期成立的個人資訊、喜好、習慣、工作、寵物、個性等。原則上保留並補充；只有你明確更正或推翻舊資訊時才修改或刪除。',
      '  2. recentLife（非永久｜近期近況與心情）：只保留「目前依然相關」的近況或心情（建議最多 3～5 條）。請主動對照今天日期與新對話，把已經過去、過時、或只是前幾天一時的情緒／小事直接移除或替換成最新近況。',
      '  3. sharedMemories（這間聊天室專屬｜共同回憶與默契）：記住' + (isGroup ? '群組裡大家一起聊過的梗、團員互動與難忘片段' : ('你跟' + memberShort + '之間有溫度的回憶、聊過的梗、默契與值得留下的對話片段')) + '。',
      '  4. promises（待核對清單｜未完成的約定）：請逐條核對既有約定！如果新對話顯示某個約定「已經完成、已經發生、或已取消」，務必從 promises 移除（若成為不錯的回憶，可順手寫成一條放進 sharedMemories）；若有新約定就加入 promises。',
      '- newLog：把這段對話濃縮成 1～2 句簡短日誌（同樣用「你」稱呼玩家，date 請用 "' + logDateStr + '"）；' +
        (sameDayExistingLog ? '注意 ' + logDateStr + ' 已有日誌「' + sameDayExistingLog.summary + '」，請把新內容合併改寫成完整的當日總結。' : '若只是極簡寒暄沒有實質內容，summary 回傳空字串 ""。'),
      '',
      '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
      '{"aboutYou":["條目1"],"recentLife":["條目1"],"sharedMemories":["條目1"],"promises":["條目1"],"alsoKnowIds":[],"newLog":{"date":"' + logDateStr + '","summary":""}}'
    ].join('\n');

    const userContent = [
      '【目前這間聊天室已知的記憶（請逐條檢視、保留、更新或移除）】',
      '1. aboutYou（關於你）：\n' + formatSectionListForReview(getItemsForRoomSection('aboutYou', room.id)),
      '',
      '2. recentLife（近期近況與心情，過時請移除）：\n' + formatSectionListForReview(getItemsForRoomSection('recentLife', room.id)),
      '',
      '3. sharedMemories（這間聊天室的共同回憶與默契）：\n' + formatSectionListForReview(mem.sharedMemories),
      '',
      '4. promises（未完成的約定，已完成或取消請移除）：\n' + formatSectionListForReview(getItemsForRoomSection('promises', room.id)),
      '',
      otherSharedRef.length
        ? ('【其他成員已知的既有卡片（僅供比對去重！只有當下方「新對話」真的也提到這件事時，才把編號放進 alsoKnowIds，沒提到就完全不要動）】\n' + otherSharedRef.join('\n') + '\n')
        : '',
      '近期日誌：\n' + (existingLogs || '（無）'),
      '',
      '【需要整理的新對話（共 ' + unsummarized.length + ' 則）】',
      transcript
    ].filter(Boolean).join('\n');

    return {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      otherIdMap: otherIdMap
    };
  }

  function parseMemoryUpdateResponse(rawText) {
    let raw = String(rawText || '').trim();
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    let parsed = null;
    if (raw.charAt(0) === '{') {
      try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    }
    if (!parsed) {
      const firstBrace = raw.indexOf('{');
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try { parsed = JSON.parse(raw.slice(firstBrace, lastBrace + 1)); } catch (e) { parsed = null; }
      }
    }
    if (!parsed || typeof parsed !== 'object') return null;
    const toList = function (v) {
      if (Array.isArray(v)) {
        return v.map(function (x) {
          return String(x || '').replace(/^[・•\-*·\d.、\s]+/, '').trim();
        }).filter(Boolean);
      }
      if (typeof v === 'string' && v.trim()) {
        return v.split(/\n+/).map(function (x) {
          return x.replace(/^[・•\-*·\d.、\s]+/, '').trim();
        }).filter(Boolean);
      }
      return [];
    };
    const newLogRaw = parsed.newLog && typeof parsed.newLog === 'object' ? parsed.newLog : null;
    const alsoKnowIds = Array.isArray(parsed.alsoKnowIds)
      ? parsed.alsoKnowIds.map(function (x) { return String(x || '').trim(); }).filter(Boolean)
      : [];
    return {
      aboutYou: toList(parsed.aboutYou),
      recentLife: toList(parsed.recentLife),
      sharedMemories: toList(parsed.sharedMemories),
      promises: toList(parsed.promises),
      alsoKnowIds: alsoKnowIds,
      newLog: newLogRaw ? {
        date: String(newLogRaw.date || '').trim() || formatShortDate(new Date()),
        summary: String(newLogRaw.summary || '').trim()
      } : null
    };
  }

  function mergeReviewedMemoryList(existingList, newTexts, todayStr) {
    const existingByText = {};
    (existingList || []).forEach(function (item) {
      if (item && item.text) existingByText[item.text] = item;
    });
    const seen = {};
    const merged = [];
    (newTexts || []).forEach(function (text) {
      const clean = String(text || '').trim();
      if (!clean || seen[clean]) return;
      seen[clean] = true;
      if (existingByText[clean]) {
        merged.push(existingByText[clean]);
      } else {
        merged.push({ id: makeMemoryId('mi'), text: clean, date: todayStr });
      }
    });
    return merged;
  }

  function applyReviewedSharedSection(secKey, roomId, newTexts, linkedIds, todayStr) {
    const scopeTag = roomId === GROUP_ROOM_ID ? 'all' : roomId;
    const pool = getSharedMemoryList(secKey);
    const keepTextSet = {};
    (newTexts || []).forEach(function (t) {
      const clean = String(t || '').trim();
      if (clean) keepTextSet[clean] = true;
    });
    const linkedSet = {};
    (linkedIds || []).forEach(function (id) { linkedSet[id] = true; });

    // 1. 對原本這間聊天室看得見的卡片：若 AI 決定移除（未出現在回傳列表），把這個成員從 whoKnows 移除；沒人知道就刪卡
    const nextPool = [];
    pool.forEach(function (item) {
      if (!item || !item.text) return;
      if (linkedSet[item.id]) {
        item.whoKnows = addScopeToWhoKnows(item.whoKnows, scopeTag);
        nextPool.push(item);
        return;
      }
      if (itemVisibleToRoom(item, roomId)) {
        if (keepTextSet[item.text]) {
          delete keepTextSet[item.text];
          nextPool.push(item);
        } else {
          const remaining = removeScopeFromWhoKnows(item.whoKnows, scopeTag);
          if (remaining.length) {
            item.whoKnows = remaining;
            nextPool.push(item);
          }
        }
      } else {
        // 這張卡原本這間聊天室不知道：若新回傳剛好一模一樣的文字，就自動合併 whoKnows 去重
        if (keepTextSet[item.text]) {
          item.whoKnows = addScopeToWhoKnows(item.whoKnows, scopeTag);
          delete keepTextSet[item.text];
        }
        nextPool.push(item);
      }
    });

    // 2. 剩下的全新文字新增為卡片，標上 scopeTag
    Object.keys(keepTextSet).forEach(function (text) {
      nextPool.unshift({
        id: makeMemoryId('mi'),
        text: text,
        date: todayStr,
        whoKnows: [scopeTag]
      });
    });

    chatMemory.shared[secKey] = nextPool;
  }

  function isViewingRoomMemory(roomId) {
    return (ui.view === 'all-memory') ||
      (ui.view === 'room-memory' && ui.activeRoomId === roomId) ||
      (ui.view === 'room' && ui.activeRoomId === roomId && ui.menuOpen);
  }

  async function updateRoomMemory(roomId, isAuto, customBatch) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    if (!room) return;
    const rt = getMemoryRuntime(roomId);
    if (rt.isUpdating) return;

    const mem = getRoomMemory(roomId);
    const unsummarized = customBatch ? customBatch.messages : getUnsummarizedMessages(room, mem);
    if (!unsummarized.length) {
      if (!isAuto) {
        rt.statusText = '目前沒有尚未整理的新對話。';
        if (isViewingRoomMemory(roomId) && !ui.memEdit) render(false);
      }
      return;
    }

    if (!isProfileReady(apiState.active)) {
      await loadApiSettings();
    }
    if (!isProfileReady(apiState.active)) {
      if (!isAuto) {
        rt.statusText = '尚未讀到可用的主線 AI 設定，無法整理記憶。';
        if (isViewingRoomMemory(roomId) && !ui.memEdit) render(false);
      }
      return;
    }

    const targetCount = customBatch ? customBatch.targetCount : room.messages.length;
    const firstRealMsg = unsummarized.find(function (m) { return m && isRealTs(m.ts); });
    const targetLogDate = (customBatch && customBatch.logDate)
      ? customBatch.logDate
      : (firstRealMsg ? formatChatDayLabel(firstRealMsg.ts) : formatChatDayLabel(Date.now()));

    rt.isUpdating = true;
    rt.statusText = isAuto ? '背景自動整理前一天記憶中…' : '正在整理並檢視記憶…';
    if (isViewingRoomMemory(roomId) && !ui.memEdit) {
      render(false);
    }

    try {
      const built = buildMemoryUpdateMessages(room, mem, unsummarized, targetLogDate);
      const result = await connection.callLLM(built.messages, null, null, apiState.active);
      const parsed = parseMemoryUpdateResponse(result && result.content);
      if (!parsed) {
        throw new Error('AI 回傳格式無法解析');
      }

      const linkedBySec = { aboutYou: [], recentLife: [], promises: [] };
      (parsed.alsoKnowIds || []).forEach(function (code) {
        const hit = built.otherIdMap[code];
        if (hit && linkedBySec[hit.section]) {
          linkedBySec[hit.section].push(hit.id);
        }
      });

      const todayStr = targetLogDate || formatChatDayLabel(Date.now());
      applyReviewedSharedSection('aboutYou', roomId, parsed.aboutYou, linkedBySec.aboutYou, todayStr);
      applyReviewedSharedSection('recentLife', roomId, parsed.recentLife, linkedBySec.recentLife, todayStr);
      applyReviewedSharedSection('promises', roomId, parsed.promises, linkedBySec.promises, todayStr);
      mem.sharedMemories = mergeReviewedMemoryList(mem.sharedMemories, parsed.sharedMemories, todayStr);

      if (parsed.newLog && parsed.newLog.summary) {
        const logDate = parsed.newLog.date || todayStr;
        const existingLog = (mem.logs || []).find(function (l) { return l && l.date === logDate; });
        if (existingLog) {
          existingLog.summary = parsed.newLog.summary;
        } else {
          mem.logs.unshift({
            id: makeMemoryId('log'),
            date: logDate,
            summary: parsed.newLog.summary
          });
          if (mem.logs.length > MEMORY_MAX_LOGS) {
            mem.logs = mem.logs.slice(0, MEMORY_MAX_LOGS);
          }
        }
      }
      mem.summarizedCount = Math.max(mem.summarizedCount, targetCount);
      mem.lastSummarizedTs = Date.now();
      mem.updatedAt = Date.now();
      saveChatMemory();

      rt.isUpdating = false;
      rt.statusText = isAuto ? '' : '記憶已整理完成！';
      if (isViewingRoomMemory(roomId) && !ui.memEdit) {
        render(false);
      }
    } catch (err) {
      rt.isUpdating = false;
      rt.statusText = isAuto ? '' : ('整理失敗：' + (err && err.message ? err.message : String(err)));
      if (isViewingRoomMemory(roomId) && !ui.memEdit) {
        render(false);
      }
    }
  }

  function maybeTriggerAutoMemory(roomId) {
    if (!chatMemory.autoUpdate) return;
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    if (!room) return;
    const rt = getMemoryRuntime(roomId);
    if (rt.isUpdating) return;

    const mem = getRoomMemory(roomId);
    const batch = findFinishedDayBatch(room, mem, Date.now());
    if (batch) {
      updateRoomMemory(roomId, true, batch);
    }
  }

  function buildChatMessages(room, proactive = false) {
    const nowMs = Date.now();
    const recent = getPersonalContextMessages(room, nowMs);
    const msgs = [{ role: 'system', content: buildChatSystemPrompt(room.id, proactive) }];
    let lastTsInTurn = 0;

    recent.forEach(function (item) {
      const rawText = String(item && item.text || '').trim();
      if (!rawText) return;
      const quotePrefix = (item.replyTo && item.replyTo.text)
        ? '(回覆 ' + (item.replyTo.senderName || '對方') + '：「' + trimQuoteSnippet(item.replyTo.text, 48) + '」) '
        : '';
      const text = quotePrefix + rawText;
      const role = item.from === 'me' ? 'user' : 'assistant';
      const stamp = formatMsgPromptStamp(item);
      const prev = msgs[msgs.length - 1];
      const sameRole = !!(prev && prev.role === role);
      const bigGap = sameRole && isRealTs(item.ts) && isRealTs(lastTsInTurn) && (item.ts - lastTsInTurn) >= 5 * 60000;
      const line = (!sameRole || bigGap) && stamp ? '[' + stamp + '] ' + text : text;

      if (sameRole) {
        prev.content += '\n' + line;
      } else {
        msgs.push({ role: role, content: line });
      }
      lastTsInTurn = isRealTs(item.ts) ? item.ts : 0;
    });

    let liveContext = buildChatLiveContext(room.id, room, nowMs, recent);
    if (proactive) {
      liveContext += '\n\n【你主動開口，對方此刻沒有傳訊息】\n' +
        '從眼前的生活小事出發，可以想像自己遇到的趣事。對方的喜好、心願和你們的共同經歷，以對方說過的話、個人設定與你知道的記憶或行程為準。' +
        '提起「你說過」時，要記得具體內容；只是猜對方可能有興趣，就分享自己的發現。' +
        '用平常的口氣傳出第一個念頭，說到對方能接話就停，經過留到對方問起再聊。';
    }
    return attachLiveContextToMessages(msgs, liveContext, proactive);
  }

  function isFakeReadStatusText(text) {
    const s = String(text || '').trim();
    if (!s) return true;
    return /^[(\[（【\s]*(?:已讀|已讀不回|未讀|不回|沉默|沒回|略過)[)\]）】\s]*$/.test(s);
  }

  function stripSpeakerPrefix(text, charId) {
    const m = MEMBERS[charId];
    const namePrefix = m ? new RegExp('^(?:' + m.name + '|' + m.fullName.replace(/[()（）]/g, '.') + ')\\s*[：:]\\s*') : null;
    let s = String(text || '').trim();
    s = s.replace(/^\[(?:\d{4}\/)?(?:\d{1,2}\/\d{1,2}\s+|昨天\s+)?\d{1,2}:\d{2}\]\s*/, '').trim();
    if (namePrefix) s = s.replace(namePrefix, '').trim();
    return s;
  }

  function capBubbles(list) {
    if (list.length <= MAX_REPLY_BUBBLES) return list;
    const head = list.slice(0, MAX_REPLY_BUBBLES - 1);
    const tailText = list.slice(MAX_REPLY_BUBBLES - 1).map(function (b) { return b.text; }).join('\n');
    const tailHesitate = list.slice(MAX_REPLY_BUBBLES - 1).some(function (b) { return b.hesitate; });
    return head.concat([{ text: tailText, hesitate: tailHesitate }]);
  }

  /* 解析 AI 回覆：優先讀結構化 JSON（支援 hesitate 與 no_reply），若模型沒照格式則自動退回純文字分段 */
  function parseChatResponse(rawText, charId, proactive) {
    let raw = String(rawText || '').trim();
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    let parsed = null;
    if (raw.charAt(0) === '{' || raw.charAt(0) === '[') {
      try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    }
    if (!parsed) {
      const firstBrace = raw.indexOf('{');
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try { parsed = JSON.parse(raw.slice(firstBrace, lastBrace + 1)); } catch (e) { parsed = null; }
      }
    }

    if (proactive) {
      // 相容原本的單則格式，格式錯誤時避免把整段 JSON 當訊息送出。
      if (typeof parsed?.text === 'string' && !parsed.messages) parsed.messages = [parsed.text];
      if (!Array.isArray(parsed?.messages) && !parsed?.no_reply) throw new Error('主動私訊格式錯誤');
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const statusUpdate = parsed.status && (typeof parsed.status === 'string' || typeof parsed.status === 'object')
        ? parsed.status
        : null;
      const calendarAdd = parsed.calendar_add && typeof parsed.calendar_add === 'object'
        ? parsed.calendar_add
        : null;
      const relationSuggest = parsed.relation_suggest && typeof parsed.relation_suggest === 'object' && !Array.isArray(parsed.relation_suggest)
        ? parsed.relation_suggest
        : null;
      if (parsed.no_reply === true) {
        return { noReply: true, bubbles: [], statusUpdate: statusUpdate, calendarAdd: calendarAdd, relationSuggest: relationSuggest };
      }
      if (Array.isArray(parsed.messages)) {
        if (parsed.messages.length === 0) {
          return { noReply: true, bubbles: [], statusUpdate: statusUpdate, calendarAdd: calendarAdd, relationSuggest: relationSuggest };
        }
        let usedHesitate = false;
        const bubbles = [];
        parsed.messages.forEach(function (item) {
          if (typeof item === 'string') {
            const text = stripSpeakerPrefix(item, charId);
            if (text && !isFakeReadStatusText(text)) bubbles.push({ text: text, hesitate: false });
          } else if (item && typeof item === 'object') {
            const text = stripSpeakerPrefix(item.text != null ? item.text : item.content, charId);
            if (!text || isFakeReadStatusText(text)) return;
            let hesitate = Boolean(item.hesitate);
            if (hesitate && usedHesitate) hesitate = false;
            if (hesitate) usedHesitate = true;
            bubbles.push({ text: text, hesitate: hesitate });
          }
        });
        if (bubbles.length) {
          return { noReply: false, bubbles: capBubbles(bubbles), statusUpdate: statusUpdate, calendarAdd: calendarAdd, relationSuggest: relationSuggest };
        }
      }
    }

    if (Array.isArray(parsed) && parsed.every(function (x) { return typeof x === 'string'; })) {
      const arrBubbles = parsed
        .map(function (s) { return stripSpeakerPrefix(s, charId); })
        .filter(Boolean)
        .map(function (t) { return { text: t, hesitate: false }; });
      if (!arrBubbles.length) return { noReply: true, bubbles: [] };
      return { noReply: false, bubbles: capBubbles(arrBubbles) };
    }

    if (proactive) return { noReply: true, bubbles: [] };
    // 純文字安全退回：以 ||| 或換行拆分泡泡
    const fallback = raw
      .split(/\s*\|\|\|\s*|\r?\n+/)
      .map(function (line) { return stripSpeakerPrefix(line, charId); })
      .filter(Boolean)
      .map(function (t) { return { text: t, hesitate: false }; });

    return { noReply: false, bubbles: capBubbles(fallback) };
  }

  function trimSnippet(text, maxLen) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s || s.length <= maxLen) return s;
    return s.slice(0, maxLen).trim() + '…';
  }

  function resolveMemberId(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (MEMBERS[s]) return s;
    const low = s.toLowerCase();
    if (MEMBERS['char_' + low]) return 'char_' + low;
    const keys = Object.keys(MEMBERS);
    for (let i = 0; i < keys.length; i++) {
      const id = keys[i];
      const m = MEMBERS[id];
      if (s === m.name || s === m.fullName || s.indexOf(m.name) >= 0) return id;
    }
    if (s.indexOf('信宏') >= 0) return 'char_ashin';
    if (s.indexOf('尚翊') >= 0) return 'char_monster';
    if (s.indexOf('錦航') >= 0) return 'char_stone';
    if (s.indexOf('昇晏') >= 0) return 'char_masa';
    if (s.indexOf('諺明') >= 0 || s.indexOf('冠佑') >= 0) return 'char_ming';
    return '';
  }

  function rhythmStateLabel(state) {
    if (state === 'sleeping') return '睡覺中';
    if (state === 'waking') return '剛醒開機中';
    if (state === 'winding_down') return '準備休息';
    return '清醒';
  }

  function getRecentGroupSpeakers(room, nowMs, windowMs) {
    const list = (room && room.messages) || [];
    const cutoff = nowMs - (windowMs || 15 * 60000);
    const seen = {};
    const result = [];
    for (let i = list.length - 1; i >= 0; i--) {
      const msg = list[i];
      if (!msg || msg.from !== 'them' || !msg.senderId) continue;
      if (isRealTs(msg.ts) && msg.ts < cutoff) break;
      if (!isRealTs(msg.ts)) break;
      if (!seen[msg.senderId] && MEMBERS[msg.senderId]) {
        seen[msg.senderId] = true;
        result.unshift(msg.senderId);
      }
    }
    return result;
  }

  /* Zone 1（六人群組）：高穩定內容，依「永不變 → 少變動 → 每日變動」排列以最大化快取命中 */
  function buildGroupSystemPrompt(room) {
    const memberIds = (room && Array.isArray(room.memberIds) && room.memberIds.length)
      ? room.memberIds
      : Object.keys(MEMBERS);
    const gs = getGroupSettings(room.id);

    const relSummary = memberIds.map(function (id) {
      const m = MEMBERS[id];
      const rel = (playerProfile.relations && playerProfile.relations[id]) || defaultMemberRelation();
      const status = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
      const visNote = formatRelationVisibilityForPrompt(id, rel);
      return m ? (m.name + '：' + status + (visNote ? '（' + visNote + '）' : '')) : '';
    }).filter(Boolean).join('｜');

    const playerLines = [];
    if (playerProfile.name.trim()) playerLines.push('玩家名字／暱稱：' + playerProfile.name.trim());
    if (playerProfile.age.trim()) playerLines.push('年齡：' + playerProfile.age.trim());
    const groupBdayInfo = parseBirthdayMD(playerProfile.birthday);
    if (groupBdayInfo) playerLines.push('生日：' + groupBdayInfo.display);
    if (playerProfile.job.trim()) playerLines.push('職業：' + playerProfile.job.trim());
    if (playerProfile.bio.trim()) playerLines.push('簡介：' + playerProfile.bio.trim());
    if (gs.note && gs.note.trim()) playerLines.push('群組補充設定：' + gs.note.trim());
    if (relSummary) {
      playerLines.push('各成員與玩家的關係與公開度：' + relSummary);
      playerLines.push('- 關注度規則：與玩家有特別或親密關係（例如交往中、曖昧中）的成員，即使平常在群組裡不算多話，也會更常留意玩家、較頻繁地回覆或順手照顧玩家。');
      playerLines.push('- 公開與保密規則：嚴格遵守每位成員標註的知情範圍——標註「全員知情」或特定團員知情的，知情團員可自然調侃、吃醋、較勁或幫腔；標註「僅當事人知情」的，其他團員完全不知情，當事人在團員面前也維持自然不主動說破。');
    }

    const memberBriefs = memberIds.map(function (id) {
      const m = MEMBERS[id];
      if (!m) return '';
      const p = m.profile || {};
      const parts = [];
      if (p.personality) parts.push('底色：' + String(p.personality).trim());
      const habits = chatTypingHabits(p.typing, true);
      if (habits) parts.push('群裡怎麼接話：' + habits);
      if (p.speech) parts.push('口吻：' + String(p.speech).trim());
      if (p.messageStyle) parts.push('打字：' + String(p.messageStyle).trim());
      if (!p.messageStyle && !p.typing && m.texting && m.texting.burstHint) {
        parts.push('打字節奏：' + m.texting.burstHint);
      }
      return '【' + m.fullName + '（id: ' + id + '）】\n' + parts.join('\n');
    }).filter(Boolean).join('\n\n');

    const staticRulesExtra = buildChatStaticRulesSlot('group', null);
    const staticLoreExtra = buildChatStaticLoreSlot('group', null);
    const gMem = formatGroupMemoryForPrompt(room.id);

    return [
      // 1. 身份、聊天風格世界書與格式（最穩定）
      '你要同時扮演五月天五位成員（阿信 char_ashin、怪獸 char_monster、石頭 char_stone、瑪莎 char_masa、冠佑 char_ming），與玩家在六人群組「' + groupDisplayTitle(room) + '」用手機通訊軟體聊天。',
      staticRulesExtra ? '\n' + staticRulesExtra : '',
      '',
      '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
      '{"no_reply":false,"read_by":["char_monster","char_masa","char_ashin"],"messages":[{"sender":"char_monster","text":"第一則訊息","hesitate":false},{"sender":"char_masa","text":"第二則訊息","hesitate":false}],"status_updates":{},"calendar_add":null,"relation_suggest":null,"private_dm":null}',
      '- sender 與 read_by 必須使用成員 id：char_ashin / char_monster / char_stone / char_masa / char_ming；每則 text 不帶名字前綴、引號或時間戳，講者寫在 sender 欄位即可。',
      '- 若對話已自然結束（例如互道晚安、大家各自去忙），可回傳 no_reply: true（read_by 仍填入有看到的人，messages 留空陣列）。若此刻幾乎沒人醒著且不是急事，read_by 甚至可以是空的 []。',
      '- 只有在情緒較重或猶豫時才把單一則訊息的 hesitate 設為 true，平常一律 false。',
      '- "status_updates" 為選填（平時填 {} 或省略）；只有當某位成員在這輪明確提到自己現在在做什麼、剛出門或要去睡覺時，才以成員 id 記錄 {"text":"2～8字狀態","state":"online|busy|winding_down|sleeping"}。',
      '- "calendar_add"：只要這輪群組對話裡提到有明確日子或星期的行程、出遊或約定（例如「週六去上海週一回」「明天練團」），就對照本輪「近期日期對照」填入陣列 [{"date":"YYYY-MM-DD","end_date":"YYYY-MM-DD或空字串","time":"HH:MM或空字串","owner":["me"],"title":"簡短標題（直接寫事由，不要寫「玩家」）","note":""}]。多天行程請合併為一筆並填 date 與 end_date；owner 陣列標示誰的行程（如 ["me"]、["me","char_monster"] 或 ["all"]）；若這輪沒提到任何有日期的行程再填 null。',
      '- "relation_suggest" 為選填（平時填 null 或省略）；只在群組裡明確且認真地官宣交往、分手、講好新稱呼或向團員公開某段關係時才填（不要針對主觀氛圍建議「曖昧中」或「損友」，開玩笑也不要填）：{"member":"成員id（如 char_ashin）","relation":"新關係或空字串","nickname":"新稱呼或空字串","visibility":"public|secret|custom或空字串","known_by":["新知情的團員id"]}。',
      '- "private_dm" 為選填（平時填 null 或省略）；只有當某位醒著的成員看完剛才的群組對話後，真心有話想私下單獨傳給玩家、不適合在大家面前說時（例如交往中／曖昧中的對象趁大家起鬨完私下哄玩家或單獨找玩家、發現玩家累了或難過私下關心、或偷偷吐槽某位團員），才填 {"sender":"成員id","messages":["第一句","第二句（選填，最多2句）"]}。大部分回合填 null 即可。',
      '',
      // 2. 五位成員群聊設定與常駐背景（極穩定）
      staticLoreExtra,
      '【五位成員群聊】各自的性格和經歷影響他注意到哪句、想不想接。有些心思留在心裡，想插話的人用平常跟團員聊天的口吻和打字習慣，傳出願意讓全群看到的話。',
      memberBriefs,
      '',
      // 3. 玩家與群組設定（偶爾編輯才變）
      playerLines.length ? '【玩家與群組設定】\n' + playerLines.join('\n') : '',
      '',
      // 4. 群組長期記憶（一天整理一次或手動編輯才變）
      gMem
        ? '【群組長期記憶（全員都知道的事，請自然記住；切勿提及未在此出現的私訊秘密）】\n' + gMem
        : ''
    ].filter(Boolean).join('\n');
  }

  /* Zone 3（六人群組）：每輪變動的即時脈絡（時間、五人即時狀態、各成員今日私訊、觸發世界書、行事曆） */
  function buildGroupLiveContext(room, nowMs, recentMsgs) {
    const memberIds = (room && Array.isArray(room.memberIds) && room.memberIds.length)
      ? room.memberIds
      : Object.keys(MEMBERS);
    const lastTs = getLastConversationTs(room);
    const gapText = formatTurnTimeJump(lastTs, nowMs);
    const activeIds = getRecentGroupSpeakers(room, nowMs, 15 * 60000);
    const activeNames = activeIds.map(function (id) { return MEMBERS[id].name + '（' + id + '）'; });

    const timeLines = [
      '現在時間：' + formatFullNow(),
      formatUpcomingDateCheatSheet(nowMs)
    ];
    if (gapText) timeLines.push('距離群組上一輪：' + gapText);
    const bandAct = getCurrentBandActivity(nowMs);
    if (bandAct) {
      timeLines.push('五人共同行程：五個人現在正一起「' + bandAct.label + '」（' + bandAct.hint + '）');
    }

    const rhythmLines = memberIds.map(function (id) {
      const m = MEMBERS[id];
      const live = getMemberLiveStatus(id, nowMs);
      const r = live.rhythm;
      if (!m) return '';
      const inGroup = activeIds.indexOf(id) >= 0;
      const tags = [];
      if (live.isRecent) {
        tags.push(inGroup ? '在線・剛才在群組裡' : (live.recentSource === 'dm' ? '在線・剛才在私訊聊過' : '在線'));
      } else {
        tags.push(r ? rhythmStateLabel(r.state) : '清醒');
        if (inGroup) tags.push('剛才在群組裡');
      }
      if (live.customText) {
        tags.push('目前狀態：' + live.customText);
      } else if (live.label && live.label !== '在線' && live.label !== '休息中' && !live.bandActivity) {
        tags.push('近況：' + live.label + (live.aiText ? '（' + live.aiText + '）' : ''));
      }
      if (live.dailyMood && live.dailyMood.moodKey !== 'normal') {
        tags.push(live.dailyMood.label);
      }
      return '- ' + m.name + '（' + id + '）：【' + tags.join('｜') + '】' + (r && r.hint ? r.hint : '');
    }).filter(Boolean);
    if (activeNames.length) {
      rhythmLines.push('- 目前正在這段群組對話裡的成員：' + activeNames.join('、') + '。');
    }

    const groupStatusForWb = bandAct ? [bandAct.label || '', bandAct.hint || ''].filter(Boolean).join('\n') : '';
    const todayDMsCtx = formatTodayDMsContextForGroup(memberIds, nowMs);
    const triggeredLore = buildChatTriggeredLoreSlot('group', null, recentMsgs, groupStatusForWb);
    const calendarCtx = buildChatCalendarSlot('group', null, nowMs);

    return [
      '【此刻時間】\n' + timeLines.join('\n'),
      '【此刻五人狀態與在線名單】\n' + rhythmLines.join('\n'),
      todayDMsCtx,
      triggeredLore,
      calendarCtx
    ].filter(Boolean).join('\n\n');
  }

  function buildGroupMessages(room) {
    const nowMs = Date.now();
    const recent = getPersonalContextMessages(room, nowMs);
    const msgs = [{ role: 'system', content: buildGroupSystemPrompt(room) }];
    let lastTsInTurn = 0;

    recent.forEach(function (item) {
      const rawText = String(item && item.text || '').trim();
      if (!rawText) return;
      const quotePrefix = (item.replyTo && item.replyTo.text)
        ? '(回覆 ' + (item.replyTo.senderName || '對方') + '：「' + trimQuoteSnippet(item.replyTo.text, 48) + '」) '
        : '';
      const text = quotePrefix + rawText;
      const role = item.from === 'me' ? 'user' : 'assistant';
      const stamp = formatMsgPromptStamp(item);
      const prev = msgs[msgs.length - 1];
      const sameRole = !!(prev && prev.role === role);
      const bigGap = sameRole && isRealTs(item.ts) && isRealTs(lastTsInTurn) && (item.ts - lastTsInTurn) >= 5 * 60000;
      const speakerName = role === 'assistant'
        ? ((MEMBERS[item.senderId] && MEMBERS[item.senderId].name) || '團員') + '：'
        : '';
      const body = speakerName + text;
      const line = (!sameRole || bigGap) && stamp ? '[' + stamp + '] ' + body : body;

      if (sameRole) {
        prev.content += '\n' + line;
      } else {
        msgs.push({ role: role, content: line });
      }
      lastTsInTurn = isRealTs(item.ts) ? item.ts : 0;
    });

    const liveContext = buildGroupLiveContext(room, nowMs, recent);
    return attachLiveContextToMessages(msgs, liveContext);
  }

  function parseGroupChatResponse(rawText, room) {
    let raw = String(rawText || '').trim();
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    let parsed = null;
    if (raw.charAt(0) === '{') {
      try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    }
    if (!parsed) {
      const firstBrace = raw.indexOf('{');
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try { parsed = JSON.parse(raw.slice(firstBrace, lastBrace + 1)); } catch (e) { parsed = null; }
      }
    }

    const readBySet = {};
    function addReader(rawId) {
      const id = resolveMemberId(rawId);
      if (id) readBySet[id] = true;
    }

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const statusUpdates = (parsed.status_updates && typeof parsed.status_updates === 'object' && !Array.isArray(parsed.status_updates))
        ? parsed.status_updates
        : null;
      const calendarAdd = parsed.calendar_add && typeof parsed.calendar_add === 'object'
        ? parsed.calendar_add
        : null;
      const relationSuggest = parsed.relation_suggest && typeof parsed.relation_suggest === 'object' && !Array.isArray(parsed.relation_suggest)
        ? parsed.relation_suggest
        : null;
      let privateDm = null;
      if (parsed.private_dm && typeof parsed.private_dm === 'object' && !Array.isArray(parsed.private_dm)) {
        const dmSid = resolveMemberId(parsed.private_dm.sender || parsed.private_dm.senderId || parsed.private_dm.member);
        if (dmSid && MEMBERS[dmSid]) {
          const rawList = Array.isArray(parsed.private_dm.messages)
            ? parsed.private_dm.messages
            : (parsed.private_dm.text ? [parsed.private_dm.text] : []);
          const cleanMsgs = rawList.map(function (t) {
            return stripSpeakerPrefix(typeof t === 'object' && t ? (t.text || t.content) : t, dmSid);
          }).filter(function (t) {
            return t && !isFakeReadStatusText(t);
          }).slice(0, 2);
          if (cleanMsgs.length) {
            privateDm = { senderId: dmSid, messages: cleanMsgs };
          }
        }
      }
      if (Array.isArray(parsed.read_by)) {
        parsed.read_by.forEach(addReader);
      }
      if (parsed.no_reply === true) {
        return { noReply: true, readBy: Object.keys(readBySet), bubbles: [], statusUpdates: statusUpdates, calendarAdd: calendarAdd, relationSuggest: relationSuggest, privateDm: privateDm };
      }
      if (Array.isArray(parsed.messages)) {
        if (parsed.messages.length === 0) {
          return { noReply: true, readBy: Object.keys(readBySet), bubbles: [], statusUpdates: statusUpdates, calendarAdd: calendarAdd, relationSuggest: relationSuggest, privateDm: privateDm };
        }
        let usedHesitate = false;
        const bubbles = [];
        parsed.messages.forEach(function (item) {
          if (!item || typeof item !== 'object') return;
          const sid = resolveMemberId(item.sender || item.senderId || item.from || item.name);
          if (!sid) return;
          const text = stripSpeakerPrefix(item.text != null ? item.text : item.content, sid);
          if (!text) return;
          addReader(sid);
          if (isFakeReadStatusText(text)) return;
          let hesitate = Boolean(item.hesitate);
          if (hesitate && usedHesitate) hesitate = false;
          if (hesitate) usedHesitate = true;
          bubbles.push({ senderId: sid, text: text, hesitate: hesitate });
        });
        if (bubbles.length) {
          return {
            noReply: false,
            readBy: Object.keys(readBySet),
            bubbles: bubbles.slice(0, MAX_GROUP_REPLY_BUBBLES),
            statusUpdates: statusUpdates,
            calendarAdd: calendarAdd,
            relationSuggest: relationSuggest,
            privateDm: privateDm
          };
        }
        return { noReply: true, readBy: Object.keys(readBySet), bubbles: [], statusUpdates: statusUpdates, calendarAdd: calendarAdd, relationSuggest: relationSuggest, privateDm: privateDm };
      }
    }

    // 純文字安全退回：嘗試從「名字：內容」拆出各成員發言
    const fallbackBubbles = [];
    raw.split(/\r?\n+/).forEach(function (line) {
      const m = String(line || '').trim().match(/^([^：:]{1,12})[：:]\s*(.+)$/);
      if (!m) return;
      const sid = resolveMemberId(m[1]);
      if (!sid) return;
      const text = stripSpeakerPrefix(m[2], sid);
      if (!text) return;
      addReader(sid);
      fallbackBubbles.push({ senderId: sid, text: text, hesitate: false });
    });

    if (fallbackBubbles.length) {
      return {
        noReply: false,
        readBy: Object.keys(readBySet),
        bubbles: fallbackBubbles.slice(0, MAX_GROUP_REPLY_BUBBLES)
      };
    }

    return { noReply: true, readBy: Object.keys(readBySet), bubbles: [] };
  }

  function scrollRoomToBottom() {
    const scroller = document.querySelector('.line-room-scroll');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function memberDisplayName(charId) {
    const rel = playerProfile.relations && playerProfile.relations[charId];
    if (rel && rel.remark && rel.remark.trim()) return rel.remark.trim();
    const m = MEMBERS[charId];
    return (m && m.name) || charId;
  }

  function avatarHTML(charId, cls) {
    const m = MEMBERS[charId] || { name: '?', avatar: '' };
    const initial = m.name.charAt(0) || '?';
    return '<div class="' + esc(cls || 'line-avatar') + '">' +
      (m.avatar ? '<img src="' + esc(m.avatar) + '" alt="' + esc(m.name) + '">' : '<span>' + esc(initial) + '</span>') +
    '</div>';
  }

  function groupAvatarHTML(room, cls) {
    const gs = room && room.id ? getGroupSettings(room.id) : null;
    const baseCls = cls || 'line-avatar';
    if (gs && gs.avatar) {
      return '<div class="' + esc(baseCls) + '">' +
        '<img src="' + esc(gs.avatar) + '" alt="' + esc(groupDisplayTitle(room)) + '">' +
      '</div>';
    }
    const memberIds = (room && room.memberIds) || [];
    return '<div class="' + esc(baseCls) + ' line-avatar--group" aria-hidden="true">' +
      memberIds.slice(0, 4).map(function (id) {
        return avatarHTML(id, 'line-group-cell');
      }).join('') +
    '</div>';
  }

  function renderApiStatusBar() {
    if (!apiState.loaded) {
      return '<div class="line-api-bar">' +
        '<span class="line-api-dot"></span>' +
        '<span class="line-api-text">正在讀取主線 AI 設定…</span>' +
      '</div>';
    }
    if (isProfileReady(apiState.active)) {
      const p = apiState.active;
      const label = (p.name ? p.name + ' · ' : '') + p.model;
      return '<div class="line-api-bar is-ready">' +
        '<span class="line-api-dot"></span>' +
        '<span class="line-api-text">已沿用主線 AI：' + esc(label) + '</span>' +
        '<button class="line-api-refresh" type="button" data-act="refresh-api">重新讀取</button>' +
      '</div>';
    }
    return '<div class="line-api-bar is-missing">' +
      '<span class="line-api-dot"></span>' +
      '<span class="line-api-text">尚未讀到主線 API，請先在主線（index.html）設定並儲存</span>' +
      '<button class="line-api-refresh" type="button" data-act="refresh-api">重新讀取</button>' +
    '</div>';
  }

  function renderMemberStatusStrip() {
    const nowMs = Date.now();
    const itemsHTML = Object.keys(MEMBERS).map(function (id) {
      const live = getMemberLiveStatus(id, nowMs);
      const name = memberDisplayName(id);
      const stateCls = 'is-' + live.state;
      return '<button class="line-status-item ' + stateCls + '" type="button" data-act="open-room" data-id="' + esc(id) + '">' +
        '<span class="line-status-avatar-wrap">' +
          avatarHTML(id, 'line-status-avatar') +
          '<span class="line-status-dot ' + stateCls + '" aria-hidden="true"></span>' +
        '</span>' +
        '<span class="line-status-name">' + esc(name) + '</span>' +
        '<span class="line-status-label">' + esc(live.label) + '</span>' +
      '</button>';
    }).join('');
    return '<section class="line-status-strip" aria-label="成員目前狀態">' + itemsHTML + '</section>';
  }

  function renderRoomStatusHTML(charId) {
    if (!charId || !MEMBERS[charId]) return '';
    const live = getMemberLiveStatus(charId, Date.now());
    const stateCls = 'is-' + live.state;
    return '<span class="line-room-status ' + stateCls + '">' +
      '<span class="line-status-dot ' + stateCls + '" aria-hidden="true"></span>' +
      '<span class="line-room-status-text">' + esc(live.label) + '</span>' +
    '</span>';
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function trimQuoteSnippet(text, maxLen) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    const limit = maxLen || 60;
    if (clean.length <= limit) return clean;
    return clean.slice(0, limit) + '…';
  }

  function highlightMatchHTML(text, query) {
    const raw = String(text || '');
    const q = String(query || '').trim();
    if (!q) return esc(raw);
    const re = new RegExp(escapeRegExp(q), 'gi');
    let out = '';
    let lastIdx = 0;
    let match;
    while ((match = re.exec(raw)) !== null) {
      if (match.index > lastIdx) out += esc(raw.slice(lastIdx, match.index));
      out += '<mark class="line-search-hit">' + esc(match[0]) + '</mark>';
      lastIdx = match.index + match[0].length;
      if (match[0].length === 0) break;
    }
    if (lastIdx < raw.length) out += esc(raw.slice(lastIdx));
    return out;
  }

  function getRoomSearchMatches(room, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!room || !Array.isArray(room.messages) || !q) return [];
    const hits = [];
    room.messages.forEach(function (msg, idx) {
      if (msg && String(msg.text || '').toLowerCase().indexOf(q) >= 0) {
        hits.push(idx);
      }
    });
    return hits;
  }

  function getMessageSenderLabel(room, msg) {
    if (!msg) return '';
    if (msg.from === 'me') return '你';
    const sid = msg.senderId || (room ? room.id : '');
    return MEMBERS[sid] ? memberDisplayName(sid) : (room && !room.isGroup ? memberDisplayName(room.id) : '團員');
  }

  function scrollToMessageIndex(msgIdx, flash) {
    const el = document.querySelector('#chat-msg-list .line-msg[data-msg-idx="' + msgIdx + '"]');
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (flash) {
      el.classList.remove('is-jump-flash');
      void el.offsetWidth;
      el.classList.add('is-jump-flash');
      setTimeout(function () { el.classList.remove('is-jump-flash'); }, 1600);
    }
  }

  function renderListResultsHTML() {
    const q = String(ui.listSearch || '').trim();
    const qLower = q.toLowerCase();
    const sortedRooms = ROOMS.slice().sort(function (a, b) {
      return (Number(b.lastActivityAt) || 0) - (Number(a.lastActivityAt) || 0);
    });

    if (!qLower) {
      return sortedRooms.map(function (room) {
        const name = room.isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id);
        const av = room.isGroup ? groupAvatarHTML(room, 'line-avatar') : avatarHTML(room.id, 'line-avatar');
        return '<button class="line-chat-row" type="button" data-act="open-room" data-id="' + esc(room.id) + '">' +
          av +
          '<div class="line-chat-body">' +
            '<span class="line-chat-name">' + esc(name) + '</span>' +
            '<span class="line-chat-preview">' + esc(room.preview) + '</span>' +
          '</div>' +
          '<div class="line-chat-side">' +
            '<span class="line-chat-time">' + esc(formatListTime(room)) + '</span>' +
            (room.unread > 0 ? '<span class="line-unread-badge">' + esc(room.unread) + '</span>' : '<span class="line-unread-spacer" aria-hidden="true"></span>') +
          '</div>' +
        '</button>';
      }).join('');
    }

    const matchedMsgs = [];
    sortedRooms.forEach(function (room) {
      const msgs = Array.isArray(room.messages) ? room.messages : [];
      for (let i = msgs.length - 1; i >= 0; i--) {
        const msg = msgs[i];
        if (msg && String(msg.text || '').toLowerCase().indexOf(qLower) >= 0) {
          matchedMsgs.push({ room: room, msg: msg, idx: i });
          if (matchedMsgs.length >= 40) break;
        }
      }
    });

    if (!matchedMsgs.length) {
      return '<div class="line-search-empty">找不到包含「' + esc(q) + '」的訊息</div>';
    }

    let html = '<div class="line-search-section-label">訊息紀錄（' + matchedMsgs.length + '）</div>';
    html += matchedMsgs.map(function (hit) {
      const room = hit.room;
      const msg = hit.msg;
      const roomName = room.isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id);
      const av = room.isGroup ? groupAvatarHTML(room, 'line-avatar') : avatarHTML(room.id, 'line-avatar');
      const senderTag = room.isGroup ? (getMessageSenderLabel(room, msg) + '：') : (msg.from === 'me' ? '你：' : '');
      const dateStr = isRealTs(msg.ts) ? formatShortDate(new Date(msg.ts)) : (msg.time || '');
      return '<button class="line-chat-row line-chat-row--search" type="button" data-act="open-room-at" data-id="' + esc(room.id) + '" data-msg-idx="' + hit.idx + '">' +
        av +
        '<div class="line-chat-body">' +
          '<span class="line-chat-name">' + esc(roomName) + '</span>' +
          '<span class="line-chat-preview">' + esc(senderTag) + highlightMatchHTML(trimQuoteSnippet(msg.text, 70), q) + '</span>' +
        '</div>' +
        '<div class="line-chat-side">' +
          '<span class="line-chat-time">' + esc(dateStr) + '</span>' +
          '<span class="line-unread-spacer" aria-hidden="true"></span>' +
        '</div>' +
      '</button>';
    }).join('');
    return html;
  }

  function renderList() {
    const q = String(ui.listSearch || '');
    const rowsHTML = renderListResultsHTML();

    return '<main class="main chat-page line-chat-shell line-chat-shell--list" id="main">' +
      '<header class="line-topbar line-topbar--list">' +
        '<div class="line-topbar-left">' +
          '<h1 class="line-list-title">聊天</h1>' +
        '</div>' +
        '<div class="line-topbar-right line-topbar-nav">' +
          '<button class="line-theme-pill" type="button" data-act="toggle-theme">' +
            (ui.lightTheme ? '深色模式' : '秋日淺色') +
          '</button>' +
          '<button class="line-icon-btn" type="button" data-act="open-all-memory" data-from="list" aria-label="總記憶庫">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7.5" x2="16" y2="7.5"/><line x1="9" y1="11.5" x2="14" y2="11.5"/></svg>' +
          '</button>' +
          '<button class="line-icon-btn" type="button" data-act="open-calendar" data-from="list" aria-label="行事曆">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.2"/><line x1="16" y1="2.5" x2="16" y2="6.5"/><line x1="8" y1="2.5" x2="8" y2="6.5"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
          '</button>' +
          '<button class="line-icon-btn" type="button" data-act="open-profile-detail" data-from="list" aria-label="個人檔案">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.4"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg>' +
          '</button>' +
          '<button class="line-icon-btn" type="button" data-act="open-profile" aria-label="設定">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.67 4.61 L10.49 1.91 L13.51 1.91 L14.33 4.61 L15.58 5.13 L18.07 3.80 L20.20 5.93 L18.87 8.42 L19.39 9.67 L22.09 10.49 L22.09 13.51 L19.39 14.33 L18.87 15.58 L20.20 18.07 L18.07 20.20 L15.58 18.87 L14.33 19.39 L13.51 22.09 L10.49 22.09 L9.67 19.39 L8.42 18.87 L5.93 20.20 L3.80 18.07 L5.13 15.58 L4.61 14.33 L1.91 13.51 L1.91 10.49 L4.61 9.67 L5.13 8.42 L3.80 5.93 L5.93 3.80 L8.42 5.13 Z"/><circle cx="12" cy="12" r="3.4"/></svg>' +
          '</button>' +
        '</div>' +
      '</header>' +
      '<div class="line-search-wrap">' +
        '<div class="line-search-pill">' +
          '<svg class="line-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
          '<input class="line-search-input" id="chat-list-search" type="text" value="' + esc(q) + '" placeholder="搜尋訊息…" autocomplete="off" aria-label="搜尋訊息">' +
          '<button class="line-search-clear' + (q ? '' : ' is-hidden') + '" id="chat-list-search-clear" type="button" data-act="clear-list-search" aria-label="清除搜尋">✕</button>' +
        '</div>' +
      '</div>' +
      renderMemberStatusStrip() +
      renderApiStatusBar() +
      '<div class="line-chat-list" id="chat-list-results" role="list">' + rowsHTML + '</div>' +
    '</main>';
  }

  function renderBubblePopoverHTML(idx) {
    const posCls = idx === 0 ? ' is-below' : '';
    return '<div class="line-bubble-popover' + posCls + '" role="toolbar" aria-label="訊息操作">' +
      '<button class="line-bubble-pop-btn" type="button" data-act="start-reply">回覆</button>' +
      '<span class="line-bubble-pop-sep" aria-hidden="true"></span>' +
      '<button class="line-bubble-pop-btn" type="button" data-act="start-quick-mem">記憶</button>' +
    '</div>';
  }

  function renderBubbleQuoteHTML(msg) {
    if (!msg || !msg.replyTo || !msg.replyTo.text) return '';
    const idxAttr = (typeof msg.replyTo.msgIdx === 'number' && msg.replyTo.msgIdx >= 0) ? String(msg.replyTo.msgIdx) : '';
    return '<button class="line-bubble-quote" type="button" data-act="jump-to-msg" data-msg-idx="' + esc(idxAttr) + '">' +
      '<span class="line-bubble-quote-sender">' + esc(msg.replyTo.senderName || '訊息') + '</span>' +
      '<span class="line-bubble-quote-text">' + esc(msg.replyTo.text) + '</span>' +
    '</button>';
  }

  const stickers = (window.CHAT_STICKERS || []).filter(function (item) {
    return item && item.name && item.src;
  });

  function renderStickerTray() {
    const choices = stickers.map(function (item, index) {
      return '<button class="line-sticker-choice" type="button" data-act="pick-sticker" data-index="' + index + '">' +
        '<img src="' + esc(item.src) + '" alt="' + esc(item.name) + '"></button>';
    }).join('');
    return '<section id="chat-stickers" popover="auto" aria-label="自訂貼圖">' +
      '<header>自訂貼圖<button type="button" popovertarget="chat-stickers" popovertargetaction="hide" aria-label="關閉貼圖">×</button></header>' +
      (choices ? '<div class="line-sticker-grid">' + choices + '</div>' : '<p>還沒有貼圖</p>') +
    '</section>';
  }

  function renderMessagesInnerHTML(room) {
    const flow = getFlow(room.id);
    const isTyping = room.isGroup ? !!(flow.isTyping && flow.typingCharId) : flow.isTyping;
    const nowMs = Date.now();
    const defRoom = DEFAULT_ROOMS.find(function (r) { return r.id === room.id; });
    const legacySrc = (defRoom && defRoom.time) || room.time;
    const legacyLabel = legacySrc === '前天' ? '前天' : (legacySrc === '昨天' ? '昨天' : '較早之前');
    let lastDateLabel = '';
    const activeSearchQuery = (ui.roomSearchOpen && ui.activeRoomId === room.id) ? String(ui.roomSearchQuery || '').trim() : '';
    const searchMatches = activeSearchQuery ? getRoomSearchMatches(room, activeSearchQuery) : [];
    const focusedMatchMsgIdx = (searchMatches.length && ui.roomSearchMatchIdx >= 0 && ui.roomSearchMatchIdx < searchMatches.length)
      ? searchMatches[ui.roomSearchMatchIdx]
      : -1;

    const messagesHTML = room.messages.map(function (msg, idx) {
      const dateLabel = isRealTs(msg.ts) ? formatDateDivider(msg.ts, nowMs) : legacyLabel;
      const showDivider = dateLabel !== lastDateLabel;
      lastDateLabel = dateLabel;
      const dividerHTML = showDivider
        ? '<div class="line-date-divider"><span>' + esc(dateLabel) + '</span></div>'
        : '';

      const prev = idx > 0 ? room.messages[idx - 1] : null;
      const senderId = msg.senderId || room.id;
      const prevSenderId = prev ? (prev.senderId || room.id) : '';
      const isContinuation = !showDivider && !!(prev && prev.from === msg.from && (msg.from === 'me' || prevSenderId === senderId));
      const isSelected = !!(ui.selectedMsg && ui.selectedMsg.roomId === room.id && ui.selectedMsg.msgIdx === idx);
      const isSearchFocus = focusedMatchMsgIdx === idx;
      const quoteHTML = renderBubbleQuoteHTML(msg);
      let bodyHTML = activeSearchQuery ? highlightMatchHTML(msg.text, activeSearchQuery) : esc(msg.text);
      if (stickers.length && msg.from === 'me' && !activeSearchQuery) {
        bodyHTML = bodyHTML.replace(/［貼圖：([^］]+)］/g, function (label, name) {
          const item = stickers.find(function (s) { return esc(s.name) === name; });
          return item ? '<img class="line-sticker-image" src="' + esc(item.src) + '" alt="' + label + '">' : label;
        });
      }

      if (msg.from === 'me') {
        const readLabel = msg.readText || (msg.read ? '已讀' : '');
        const metaHTML = msg.failed
          ? '<button class="line-msg-retry" type="button" data-act="retry-send" aria-label="重新傳送">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>' +
            '</button>'
          : (readLabel ? '<span class="line-msg-read">' + esc(readLabel) + '</span>' : '') +
            '<span class="line-msg-time">' + esc(msg.time) + '</span>';
        return dividerHTML +
          '<div class="line-msg line-msg--me' + (isContinuation ? ' is-cont' : '') + (msg.failed ? ' is-failed' : '') + (isSelected ? ' is-selected' : '') + (isSearchFocus ? ' is-search-focus' : '') + '" data-msg-idx="' + idx + '">' +
            '<div class="line-msg-meta line-msg-meta--me">' + metaHTML + '</div>' +
            '<div class="line-bubble line-bubble--me' + (isContinuation ? ' is-cont' : '') + (quoteHTML ? ' has-quote' : '') + '" data-bubble-idx="' + idx + '">' +
              (isSelected ? renderBubblePopoverHTML(idx) : '') +
              quoteHTML +
              '<span class="line-bubble-text">' + bodyHTML + '</span>' +
            '</div>' +
          '</div>';
      }
      const senderName = MEMBERS[senderId] ? memberDisplayName(senderId) : '';
      const showSenderName = !!(room.isGroup && !isContinuation && senderName);
      return dividerHTML +
        '<div class="line-msg line-msg--them' + (isContinuation ? ' is-cont' : '') + (showSenderName ? ' has-sender' : '') + (isSelected ? ' is-selected' : '') + (isSearchFocus ? ' is-search-focus' : '') + '" data-msg-idx="' + idx + '">' +
          '<div class="line-msg-avatar-col">' +
            (isContinuation ? '' : avatarHTML(senderId, 'line-room-avatar')) +
          '</div>' +
          '<div class="line-msg-them-col">' +
            (showSenderName ? '<div class="line-msg-sender">' + esc(senderName) + '</div>' : '') +
            '<div class="line-msg-bubble-row">' +
              '<div class="line-bubble line-bubble--them' + (isContinuation ? ' is-cont' : '') + (quoteHTML ? ' has-quote' : '') + '" data-bubble-idx="' + idx + '">' +
                (isSelected ? renderBubblePopoverHTML(idx) : '') +
                quoteHTML +
                '<span class="line-bubble-text">' + bodyHTML + '</span>' +
              '</div>' +
              '<div class="line-msg-meta line-msg-meta--them">' +
                '<span class="line-msg-time">' + esc(msg.time) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
    }).join('');

    const typingId = room.isGroup ? flow.typingCharId : room.id;
    const typingSenderName = room.isGroup && MEMBERS[typingId] ? memberDisplayName(typingId) : '';
    const typingHTML = isTyping
      ? '<div class="line-msg line-msg--them line-msg--typing' + (typingSenderName ? ' has-sender' : '') + '">' +
          '<div class="line-msg-avatar-col">' + avatarHTML(typingId, 'line-room-avatar') + '</div>' +
          '<div class="line-msg-them-col">' +
            (typingSenderName ? '<div class="line-msg-sender">' + esc(typingSenderName) + '</div>' : '') +
            '<div class="line-msg-bubble-row">' +
              '<div class="line-bubble line-bubble--them line-bubble--typing" aria-live="polite">' +
                '<span class="line-typing-dots"><span></span><span></span><span></span></span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    return messagesHTML + typingHTML;
  }

  function buildRelationSuggestion(raw, room) {
    if (!raw || typeof raw !== 'object') return null;
    const defaultId = room && !room.isGroup ? room.id : '';
    const memberId = resolveMemberId(raw.member || raw.memberId || defaultId) || defaultId;
    if (!memberId || !MEMBERS[memberId] || !playerProfile.relations || !playerProfile.relations[memberId]) return null;
    const cur = playerProfile.relations[memberId];
    const patch = {};
    const parts = [];

    const newRel = String(raw.relation || '').trim();
    const curRel = String(cur.relation || '').trim() || DEFAULT_RELATION_STATUS;
    const isSubjectiveRel = (newRel === '曖昧中' || newRel === '曖昧' || newRel === '損友');
    if (newRel && !isSubjectiveRel && newRel.length <= 16 && newRel !== curRel) {
      patch.relation = newRel;
      parts.push('關係改為「' + newRel + '」');
    }

    const newNick = String(raw.nickname || '').trim();
    const curNick = String(cur.nickname || '').trim();
    if (newNick && newNick.length <= 14 && newNick !== curNick) {
      patch.nickname = newNick;
      parts.push('稱呼改為「' + newNick + '」');
    }

    const curVis = normalizeRelVisibility(cur.visibility);
    const rawVis = String(raw.visibility || '').trim().toLowerCase();
    const rawKnown = Array.isArray(raw.known_by) ? raw.known_by : (Array.isArray(raw.knownBy) ? raw.knownBy : []);
    const addedKnown = [];
    rawKnown.forEach(function (k) {
      const kid = resolveMemberId(k);
      if (kid && kid !== memberId && MEMBERS[kid] && addedKnown.indexOf(kid) < 0) addedKnown.push(kid);
    });

    if (rawVis === 'public' && curVis !== 'public') {
      patch.visibility = 'public';
      patch.knownBy = [];
      parts.push('公開度改為「全員公開」');
    } else if (rawVis === 'secret' && curVis !== 'secret') {
      patch.visibility = 'secret';
      patch.knownBy = [];
      parts.push('公開度改為「保密」');
    } else if (addedKnown.length && curVis !== 'public') {
      const merged = normalizeRelKnownBy((cur.knownBy || []).concat(addedKnown), memberId);
      const curKnown = normalizeRelKnownBy(cur.knownBy || [], memberId);
      const trulyNew = merged.filter(function (id) { return curKnown.indexOf(id) < 0; });
      if (trulyNew.length) {
        patch.visibility = 'custom';
        patch.knownBy = merged;
        parts.push('新增知情「' + trulyNew.map(function (id) { return memberDisplayName(id); }).join('、') + '」');
      }
    }

    if (!parts.length) return null;
    return {
      roomId: room ? room.id : '',
      memberId: memberId,
      patch: patch,
      summary: '要更新 ' + memberDisplayName(memberId) + ' 的設定嗎？' + parts.join('、')
    };
  }

  function renderRoomRelSuggestHTML(roomId) {
    const sug = ui.relSuggest;
    if (!sug || (sug.roomId && sug.roomId !== roomId)) return '';
    return '<div class="line-cal-toast" role="status">' +
      '<span class="line-cal-toast-text">' + esc(sug.summary) + '</span>' +
      '<div class="line-room-notice-btns">' +
        '<button class="line-api-refresh" type="button" data-act="apply-rel-suggest">更新</button>' +
        '<button class="line-room-notice-close" type="button" data-act="dismiss-rel-suggest" aria-label="忽略">忽略</button>' +
      '</div>' +
    '</div>';
  }

  function showRelationSuggestion(sug) {
    ui.relSuggest = sug || null;
    const host = document.getElementById('chat-rel-suggest-host');
    if (host) host.innerHTML = renderRoomRelSuggestHTML(ui.activeRoomId);
  }

  function renderRoomCalToastHTML() {
    if (!ui.calToast) return '';
    const viewAct = ui.calToastAct || 'open-calendar';
    return '<div class="line-cal-toast' + (ui.calToastClosing ? ' is-leaving' : '') + '" role="status">' +
      '<span class="line-cal-toast-text">' + esc(ui.calToast) + '</span>' +
      '<div class="line-room-notice-btns">' +
        '<button class="line-api-refresh" type="button" data-act="' + esc(viewAct) + '" data-from="room">查看</button>' +
        '<button class="line-room-notice-close" type="button" data-act="dismiss-cal-toast" aria-label="關閉提醒">✕</button>' +
      '</div>' +
    '</div>';
  }

  function renderRoomNoticeHTML(room) {
    if (ui.errorText) {
      return '<div class="line-room-notice" role="alert">' +
        '<span>' + esc(ui.errorText) + '</span>' +
        '<button class="line-room-notice-close" type="button" data-act="dismiss-error" aria-label="關閉提醒">✕</button>' +
      '</div>';
    }
    if (apiState.loaded && !isProfileReady(apiState.active)) {
      return '<div class="line-room-notice is-warn">' +
        '<span>尚未讀到主線 API，請先在主線（index.html）設定並儲存</span>' +
        '<button class="line-api-refresh" type="button" data-act="refresh-api">重新讀取</button>' +
      '</div>';
    }
    return '';
  }

  function renderRoomSearchBarHTML(room) {
    if (!ui.roomSearchOpen || !room || ui.activeRoomId !== room.id) return '';
    const q = String(ui.roomSearchQuery || '');
    const matches = q.trim() ? getRoomSearchMatches(room, q) : [];
    const total = matches.length;
    const countText = !q.trim()
      ? ''
      : (total > 0 ? (ui.roomSearchMatchIdx + 1) + ' / ' + total : '無符合');
    return '<div class="line-room-search-bar" id="chat-room-search-bar">' +
      '<svg class="line-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
      '<input class="line-room-search-input" id="chat-room-search-input" type="text" value="' + esc(q) + '" placeholder="搜尋這間聊天室的訊息…" autocomplete="off" aria-label="搜尋這間聊天室的訊息">' +
      '<span class="line-room-search-count" id="chat-room-search-count">' + esc(countText) + '</span>' +
      '<button class="line-room-search-nav" id="chat-room-search-prev" type="button" data-act="room-search-prev" aria-label="上一筆"' + (total > 1 ? '' : ' disabled') + '>▲</button>' +
      '<button class="line-room-search-nav" id="chat-room-search-next" type="button" data-act="room-search-next" aria-label="下一筆"' + (total > 1 ? '' : ' disabled') + '>▼</button>' +
      '<button class="line-room-search-close" type="button" data-act="close-room-search" aria-label="關閉搜尋">✕</button>' +
    '</div>';
  }

  function renderReplyBarHTML(room) {
    if (!ui.replyTo || !room || ui.replyTo.roomId !== room.id) return '';
    return '<div class="line-reply-bar" role="status">' +
      '<div class="line-reply-bar-body">' +
        '<span class="line-reply-bar-label">回覆 ' + esc(ui.replyTo.senderName || '訊息') + '</span>' +
        '<span class="line-reply-bar-text">' + esc(ui.replyTo.text) + '</span>' +
      '</div>' +
      '<button class="line-reply-bar-close" type="button" data-act="cancel-reply" aria-label="取消回覆">✕</button>' +
    '</div>';
  }

  function renderQuickMemModalHTML(room) {
    const qm = ui.quickMem;
    if (!qm || !room || qm.roomId !== room.id) return '';
    const isGroup = Boolean(room.isGroup);
    const secOpts = MEMORY_SECTIONS.filter(function (s) { return s.key !== 'logs'; });
    const showWho = isSharedMemorySection(qm.section);
    return '<div class="line-quick-mem-backdrop" data-act="cancel-quick-mem"></div>' +
      '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="加入記憶庫">' +
        '<div class="line-quick-mem-head">' +
          '<div class="line-quick-mem-title">加入記憶庫</div>' +
          '<button class="line-quick-mem-close" type="button" data-act="cancel-quick-mem" aria-label="關閉">✕</button>' +
        '</div>' +
        '<div class="line-quick-mem-sub">直接存入瀏覽器記憶庫，不會消耗 AI 額度，可先精簡或改寫內容。</div>' +
        '<div class="line-rel-pills line-quick-mem-secs">' +
          secOpts.map(function (sec) {
            const label = (isGroup && sec.key === 'sharedMemories') ? '群組回憶' : sec.tabLabel;
            const on = qm.section === sec.key;
            return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="set-quick-mem-sec" data-sec="' + esc(sec.key) + '">' + esc(label) + '</button>';
          }).join('') +
        '</div>' +
        '<textarea class="line-drawer-textarea" rows="3" data-quick-mem-text="1" placeholder="想記住的內容…">' + esc(qm.text) + '</textarea>' +
        (showWho ? renderWhoKnowsPickerHTML(qm.whoKnows) : '') +
        '<div class="line-quick-mem-actions">' +
          '<button class="line-mem-edit-btn" type="button" data-act="cancel-quick-mem">取消</button>' +
          '<button class="line-mem-edit-btn is-save" type="button" data-act="save-quick-mem">儲存</button>' +
        '</div>' +
      '</div>';
  }

  function updateRoomOverlays() {
    const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
    if (!room) return;
    const replyHost = document.getElementById('chat-reply-bar-host');
    if (replyHost) replyHost.innerHTML = renderReplyBarHTML(room);
    const quickMemHost = document.getElementById('chat-quick-mem-host');
    if (quickMemHost) quickMemHost.innerHTML = renderQuickMemModalHTML(room);
    const msgList = document.getElementById('chat-msg-list');
    if (msgList) {
      msgList.querySelectorAll('.line-bubble-popover').forEach(function (el) { el.remove(); });
      const selIdx = (ui.selectedMsg && ui.selectedMsg.roomId === room.id) ? ui.selectedMsg.msgIdx : -1;
      msgList.querySelectorAll('.line-msg[data-msg-idx]').forEach(function (el) {
        el.classList.toggle('is-selected', Number(el.dataset.msgIdx) === selIdx);
      });
      if (selIdx >= 0) {
        const bubble = msgList.querySelector('.line-bubble[data-bubble-idx="' + selIdx + '"]');
        if (bubble) bubble.insertAdjacentHTML('afterbegin', renderBubblePopoverHTML(selIdx));
      }
    }
  }

  function updateRoomSearchView(shouldScrollToMatch) {
    const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
    if (!room) return;
    const q = String(ui.roomSearchQuery || '').trim();
    const matches = q ? getRoomSearchMatches(room, q) : [];
    const total = matches.length;
    if (total === 0) {
      ui.roomSearchMatchIdx = 0;
    } else if (ui.roomSearchMatchIdx >= total) {
      ui.roomSearchMatchIdx = total - 1;
    } else if (ui.roomSearchMatchIdx < 0) {
      ui.roomSearchMatchIdx = 0;
    }
    const countEl = document.getElementById('chat-room-search-count');
    if (countEl) {
      countEl.textContent = !q ? '' : (total > 0 ? (ui.roomSearchMatchIdx + 1) + ' / ' + total : '無符合');
    }
    const prevBtn = document.getElementById('chat-room-search-prev');
    const nextBtn = document.getElementById('chat-room-search-next');
    if (prevBtn) prevBtn.disabled = total <= 1;
    if (nextBtn) nextBtn.disabled = total <= 1;

    const msgList = document.getElementById('chat-msg-list');
    if (msgList) {
      msgList.innerHTML = renderMessagesInnerHTML(room);
      if (shouldScrollToMatch && total > 0) {
        scrollToMessageIndex(matches[ui.roomSearchMatchIdx], false);
      }
    }
  }

  function renderRoom(roomId) {
    const room = ROOMS.find(function (r) { return r.id === roomId; }) || ROOMS[0];
    const m = room.isGroup ? null : MEMBERS[room.id];
    const name = room.isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id);
    const totalUnread = ROOMS.reduce(function (sum, r) {
      return sum + (r.id === room.id ? 0 : (r.unread || 0));
    }, 0);
    const draft = ui.drafts[room.id] || '';
    const canSend = draft.trim().length > 0;

    let sidebarHTML = '';
    if (ui.menuOpen && room.isGroup) {
      sidebarHTML = renderGroupDrawerHTML(room, name);
    } else if (ui.menuOpen && !room.isGroup) {
      sidebarHTML = renderPersonalDrawerHTML(room, name, m);
    }

    const inputPlaceholder = '輸入訊息…';

    return '<main class="main chat-page line-chat-shell line-chat-shell--room" id="main" data-room-id="' + esc(room.id) + '">' +
      '<header class="line-topbar line-topbar--room">' +
        '<div class="line-topbar-left">' +
          '<button class="line-room-back" type="button" data-act="back-list" aria-label="返回聊天列表">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            (totalUnread > 0 ? '<span class="line-room-unread">' + esc(totalUnread) + '</span>' : '') +
          '</button>' +
          (room.isGroup
            ? '<h1 class="line-room-title">' + esc(name) + '</h1>'
            : '<div class="line-room-heading">' +
                '<h1 class="line-room-title line-room-title--with-status">' + esc(name) + '</h1>' +
                '<div class="line-room-status-host" id="chat-room-status">' + renderRoomStatusHTML(room.id) + '</div>' +
              '</div>') +
        '</div>' +
        '<div class="line-topbar-right">' +
          '<button class="line-icon-btn' + (ui.roomSearchOpen ? ' is-active' : '') + '" type="button" data-act="toggle-room-search" aria-label="搜尋訊息">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
          '</button>' +
          '<button class="line-icon-btn" type="button" aria-label="通話（預覽）" tabindex="-1">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/></svg>' +
          '</button>' +
          '<button class="line-icon-btn" type="button" data-act="toggle-menu" aria-label="聊天室選單">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>' +
          '</button>' +
        '</div>' +
      '</header>' +
      '<div id="chat-room-search-host">' + renderRoomSearchBarHTML(room) + '</div>' +
      '<div id="chat-cal-toast-host">' + renderRoomCalToastHTML() + '</div>' +
      '<div id="chat-rel-suggest-host">' + renderRoomRelSuggestHTML(roomId) + '</div>' +
      '<div class="line-room-scroll">' +
        '<div class="line-msg-list" id="chat-msg-list">' + renderMessagesInnerHTML(room) + '</div>' +
      '</div>' +
      '<div id="chat-notice-host">' + renderRoomNoticeHTML(room) + '</div>' +
      '<div id="chat-reply-bar-host">' + renderReplyBarHTML(room) + '</div>' +
      '<footer class="line-composer" aria-label="訊息輸入區">' +
        '<div class="line-composer-tools">' +
          '<button class="line-composer-btn" type="button" aria-label="更多（預覽）" tabindex="-1">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
          '</button>' +
          '<button class="line-composer-btn" type="button" aria-label="相機（預覽）" tabindex="-1">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
          '</button>' +
          '<button class="line-composer-btn" type="button" aria-label="相簿（預覽）" tabindex="-1">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="line-composer-input-wrap">' +
          '<input class="line-composer-input" id="chat-input" type="text" value="' + esc(draft) + '" placeholder="' + esc(inputPlaceholder) + '"' +
            ' autocomplete="off" aria-label="訊息輸入框">' +
          '<button class="line-composer-emoji" type="button" aria-label="自訂貼圖" popovertarget="chat-stickers">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8"/><line x1="9" y1="10" x2="9.01" y2="10"/><line x1="15" y1="10" x2="15.01" y2="10"/></svg>' +
          '</button>' +
        '</div>' +
        '<button class="line-composer-btn line-composer-send" id="chat-send-btn" type="button" data-act="send-msg" aria-label="傳送訊息"' + (canSend ? '' : ' disabled') + '>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>' +
        '</button>' +
      '</footer>' +
      renderStickerTray() +
      '<div id="chat-quick-mem-host">' + renderQuickMemModalHTML(room) + '</div>' +
      sidebarHTML +
    '</main>';
  }

  function renderBandQuickPresetsHTML() {
    return '<div class="line-rel-pills">' +
      BAND_QUICK_PRESETS.map(function (p) {
        return '<button class="line-rel-pill" type="button" data-act="apply-band-preset" data-preset="' + esc(p.key) + '">' + esc(p.label) + '</button>';
      }).join('') +
    '</div>';
  }

  function renderRelationEditorFieldsHTML(charId, rel, headingText) {
    const rawRel = String((rel && rel.relation) || '').trim();
    const currentRel = rawRel || DEFAULT_RELATION_STATUS;
    const isCustom = Boolean(ui.relCustomOpen[charId]) || (rawRel && !isPresetRelation(rawRel));
    const showVis = isAboveFriendsRelation(currentRel, isCustom);
    return '<div class="line-drawer-section">' +
      '<div class="line-pd-label">' + esc(headingText || '你們的關係') + '</div>' +
      '<div class="line-rel-pills">' +
        RELATION_PRESETS.map(function (opt) {
          const on = !isCustom && currentRel === opt;
          return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="set-rel-preset" data-id="' + esc(charId) + '" data-val="' + esc(opt) + '">' + esc(opt) + '</button>';
        }).join('') +
        '<button class="line-rel-pill' + (isCustom ? ' is-on' : '') + '" type="button" data-act="set-rel-custom" data-id="' + esc(charId) + '">自定義</button>' +
      '</div>' +
      (isCustom
        ? '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(charId) + '.relation" value="' + esc(isPresetRelation(rawRel) ? '' : rawRel) + '" placeholder="輸入自訂關係（例：秘密交往、前任…）">'
        : '') +
    '</div>' +
    (showVis
      ? '<div class="line-drawer-section">' +
          '<div class="line-pd-label">團員知道這段關係嗎？</div>' +
          renderRelationVisibilityPickerHTML(charId, rel) +
        '</div>'
      : '');
  }

  function renderRelationVisibilityPickerHTML(charId, rel) {
    const vis = normalizeRelVisibility(rel && rel.visibility);
    const known = normalizeRelKnownBy(rel && rel.knownBy, charId);
    const opts = [
      { key: 'secret', label: '保密（只有兩人知道）' },
      { key: 'public', label: '全員公開' },
      { key: 'custom', label: '指定團員' }
    ];
    const customHTML = vis === 'custom'
      ? '<div class="line-mem-who-picker line-rel-known-picker">' +
          '<span class="line-mem-who-label">誰知道：</span>' +
          MEMBER_IDS.filter(function (id) { return id !== charId; }).map(function (oid) {
            const on = known.indexOf(oid) >= 0;
            return '<button class="line-mem-who-opt ' + esc(whoTagClass(oid)) + (on ? ' is-on' : '') + '" type="button" data-act="toggle-rel-known" data-id="' + esc(charId) + '" data-member="' + esc(oid) + '">' + esc(memberDisplayName(oid)) + '</button>';
          }).join('') +
        '</div>'
      : '';
    return '<div class="line-rel-pills">' +
      opts.map(function (o) {
        return '<button class="line-rel-pill' + (vis === o.key ? ' is-on' : '') + '" type="button" data-act="set-rel-vis" data-id="' + esc(charId) + '" data-vis="' + esc(o.key) + '">' + esc(o.label) + '</button>';
      }).join('') +
    '</div>' + customHTML;
  }

  function renderGroupDrawerHTML(room, name) {
    const gs = getGroupSettings(room.id);
    const mem = getRoomMemory(room.id);
    const rt = getMemoryRuntime(room.id);
    const page = ui.menuPage || 'main';
    const closeBtn = '<button class="line-icon-btn" type="button" data-act="close-menu" aria-label="關閉側邊欄">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
    '</button>';
    const backBtn = '<button class="line-drawer-back" type="button" data-act="drawer-page" data-page="main" aria-label="返回側邊欄">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
    '</button>';
    const chevronSvg = '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

    if (page === 'settings') {
      return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
        '<aside class="line-drawer" aria-label="群組設定">' +
          '<div class="line-drawer-head">' +
            '<div class="line-drawer-head-left">' +
              backBtn +
              '<div class="line-drawer-name">設定</div>' +
            '</div>' +
            closeBtn +
          '</div>' +
          '<div class="line-drawer-body">' +
            '<div class="line-drawer-section">' +
              '<label class="line-pd-label">群組頭像</label>' +
              '<div class="line-drawer-actions">' +
                '<label class="line-drawer-action-btn" style="text-align:center;cursor:pointer;">更換群組照片<input type="file" accept="image/*" data-group-upload="' + esc(room.id) + '" hidden></label>' +
                (gs.avatar ? '<button class="line-drawer-action-btn" type="button" data-act="reset-group-avatar" data-id="' + esc(room.id) + '">恢復預設頭像</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="line-drawer-section">' +
              '<label class="line-pd-label">群組補充設定（選填）</label>' +
              '<textarea class="line-drawer-textarea" rows="4" data-group-field="' + esc(room.id) + '.note" placeholder="例：大家平常都在台北練團、你是認識很久的好朋友…">' + esc(gs.note || '') + '</textarea>' +
            '</div>' +
          '</div>' +
        '</aside>';
    }

    if (page === 'calendar') {
      return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
        '<aside class="line-drawer" aria-label="行事曆">' +
          '<div class="line-drawer-head">' +
            '<div class="line-drawer-head-left">' +
              backBtn +
              '<div class="line-drawer-name">行事曆</div>' +
            '</div>' +
            closeBtn +
          '</div>' +
          '<div class="line-drawer-body">' +
            '<div class="line-drawer-placeholder">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
              '<div class="line-drawer-placeholder-title">行事曆（即將推出）</div>' +
              '<div class="line-drawer-placeholder-sub">之後會在這裡整理大家的約定、練團與重要日期。</div>' +
            '</div>' +
          '</div>' +
        '</aside>';
    }

    const itemCount = countRoomMemoryItems(room.id);
    const logCount = (mem.logs || []).length;
    const unsummarizedCount = getUnsummarizedMessages(room, mem).length;
    let memSub = '尚無記憶';
    if (rt.isUpdating) {
      memSub = '正在整理記憶…';
    } else if (hasRoomMemoryContent(room.id)) {
      memSub = '共 ' + itemCount + ' 條記憶' + (logCount ? ' · ' + logCount + ' 則日誌' : '') + (unsummarizedCount ? ' · 待整理 ' + unsummarizedCount + ' 則' : '');
    } else if (unsummarizedCount > 0) {
      memSub = '待整理 ' + unsummarizedCount + ' 則訊息';
    }

    return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
      '<aside class="line-drawer" aria-label="群組選單">' +
        '<div class="line-drawer-head">' +
          '<div class="line-drawer-member">' +
            groupAvatarHTML(room, 'line-room-avatar') +
            '<div>' +
              '<div class="line-drawer-name">' + esc(name) + '</div>' +
              '<div class="line-drawer-sub">五位成員共同群組</div>' +
            '</div>' +
          '</div>' +
          closeBtn +
        '</div>' +
        '<div class="line-drawer-body">' +
          '<div class="line-drawer-section">' +
            '<label class="line-pd-label">群組名稱</label>' +
            '<input class="line-drawer-input" type="text" data-group-field="' + esc(room.id) + '.name" value="' + esc(gs.name || '') + '" placeholder="' + esc(room.title || '五月天（6）') + '">' +
          '</div>' +
          '<div class="line-drawer-menu">' +
            '<button class="line-drawer-menu-row" type="button" data-act="drawer-page" data-page="settings">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">設定</div>' +
                '<div class="line-drawer-menu-sub">群組頭像與補充設定</div>' +
              '</div>' +
              chevronSvg +
            '</button>' +
            '<button class="line-drawer-menu-row" type="button" data-act="open-room-memory">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">記憶</div>' +
                '<div class="line-drawer-menu-sub">' + esc(memSub) + '</div>' +
              '</div>' +
              chevronSvg +
            '</button>' +
            '<button class="line-drawer-menu-row" type="button" data-act="open-calendar" data-from="room">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">行事曆</div>' +
                '<div class="line-drawer-menu-sub">查看與新增共同約定與行程</div>' +
              '</div>' +
              chevronSvg +
            '</button>' +
          '</div>' +
          '<div class="line-pd-divider"></div>' +
          '<div class="line-drawer-actions">' +
            '<button class="line-drawer-action-btn" type="button" data-act="refresh-api">重新讀取主線 AI 設定</button>' +
            '<button class="line-drawer-action-btn is-danger" type="button" data-act="reset-room">重設群組對話為示範內容</button>' +
          '</div>' +
        '</div>' +
      '</aside>';
  }

  function renderPersonalDrawerHTML(room, name, m) {
    const rel = (playerProfile.relations && playerProfile.relations[room.id]) || defaultMemberRelation();
    const currentRel = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
    const mem = getRoomMemory(room.id);
    const rt = getMemoryRuntime(room.id);
    const page = ui.menuPage || 'main';
    const closeBtn = '<button class="line-icon-btn" type="button" data-act="close-menu" aria-label="關閉側邊欄">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
    '</button>';
    const backBtn = '<button class="line-drawer-back" type="button" data-act="drawer-page" data-page="main" aria-label="返回側邊欄">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
    '</button>';
    const chevronSvg = '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

    if (page === 'settings') {
      return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
        '<aside class="line-drawer" aria-label="聊天室設定">' +
          '<div class="line-drawer-head">' +
            '<div class="line-drawer-head-left">' +
              backBtn +
              '<div class="line-drawer-name">設定</div>' +
            '</div>' +
            closeBtn +
          '</div>' +
          '<div class="line-drawer-body">' +
            renderRelationEditorFieldsHTML(room.id, rel, '你們的關係') +
            '<div class="line-drawer-section">' +
              '<label class="line-pd-label">他對你的稱呼（選填）</label>' +
              '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(room.id) + '.nickname" value="' + esc(rel.nickname || '') + '" placeholder="留空依個人檔案名字稱呼">' +
            '</div>' +
            '<div class="line-drawer-section">' +
              '<label class="line-pd-label">聊天室補充設定（選填）</label>' +
              '<textarea class="line-drawer-textarea" rows="3" data-profile-rel="' + esc(room.id) + '.note" placeholder="例：目前秘密交往中、最近剛一起去吃宵夜…">' + esc(rel.note || '') + '</textarea>' +
            '</div>' +
          '</div>' +
        '</aside>';
    }

    if (page === 'calendar') {
      return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
        '<aside class="line-drawer" aria-label="行事曆">' +
          '<div class="line-drawer-head">' +
            '<div class="line-drawer-head-left">' +
              backBtn +
              '<div class="line-drawer-name">行事曆</div>' +
            '</div>' +
            closeBtn +
          '</div>' +
          '<div class="line-drawer-body">' +
            '<div class="line-drawer-placeholder">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
              '<div class="line-drawer-placeholder-title">行事曆（即將推出）</div>' +
              '<div class="line-drawer-placeholder-sub">之後會在這裡整理你跟對方的約定、重要日期與共同行程。</div>' +
            '</div>' +
          '</div>' +
        '</aside>';
    }

    const settingsSub = currentRel + (rel.nickname && rel.nickname.trim() ? ' · 稱呼：' + rel.nickname.trim() : '');
    const itemCount = countRoomMemoryItems(room.id);
    const logCount = (mem.logs || []).length;
    const unsummarizedCount = getUnsummarizedMessages(room, mem).length;
    let memSub = '尚無記憶';
    if (rt.isUpdating) {
      memSub = '正在整理記憶…';
    } else if (hasRoomMemoryContent(room.id)) {
      memSub = '共 ' + itemCount + ' 條記憶' + (logCount ? ' · ' + logCount + ' 則日誌' : '') + (unsummarizedCount ? ' · 待整理 ' + unsummarizedCount + ' 則' : '');
    } else if (unsummarizedCount > 0) {
      memSub = '待整理 ' + unsummarizedCount + ' 則訊息';
    }

    return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
      '<aside class="line-drawer" aria-label="聊天室選單">' +
        '<div class="line-drawer-head">' +
          '<div class="line-drawer-member">' +
            avatarHTML(room.id, 'line-room-avatar') +
            '<div>' +
              '<div class="line-drawer-name">' + esc(name) + '</div>' +
              '<div class="line-drawer-sub">個性與打字習慣沿用主線角色卡</div>' +
            '</div>' +
          '</div>' +
          closeBtn +
        '</div>' +
        '<div class="line-drawer-body">' +
          '<div class="line-drawer-section">' +
            '<label class="line-pd-label">備註名稱</label>' +
            '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(room.id) + '.remark" value="' + esc(rel.remark || '') + '" placeholder="' + esc((m && m.name) || '') + '">' +
          '</div>' +
          '<div class="line-drawer-menu">' +
            '<button class="line-drawer-menu-row" type="button" data-act="drawer-page" data-page="settings">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">設定</div>' +
                '<div class="line-drawer-menu-sub">' + esc(settingsSub) + '</div>' +
              '</div>' +
              chevronSvg +
            '</button>' +
            '<button class="line-drawer-menu-row" type="button" data-act="open-room-memory">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">記憶</div>' +
                '<div class="line-drawer-menu-sub">' + esc(memSub) + '</div>' +
              '</div>' +
              chevronSvg +
            '</button>' +
            '<button class="line-drawer-menu-row" type="button" data-act="open-calendar" data-from="room">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">行事曆</div>' +
                '<div class="line-drawer-menu-sub">查看與新增約定與重要日期</div>' +
              '</div>' +
              chevronSvg +
            '</button>' +
          '</div>' +
          '<div class="line-pd-divider"></div>' +
          '<div class="line-drawer-actions">' +
            '<button class="line-drawer-action-btn" type="button" data-act="refresh-api">重新讀取主線 AI 設定</button>' +
            '<button class="line-drawer-action-btn is-danger" type="button" data-act="reset-room">重設這間對話為示範內容</button>' +
          '</div>' +
        '</div>' +
      '</aside>';
  }

  function whoTagClass(id) {
    if (id === 'all' || id === GROUP_ROOM_ID) return 'is-all';
    if (MEMBERS[id]) return 'is-' + id;
    return '';
  }

  function renderWhoKnowsTagsHTML(whoKnows) {
    const list = normalizeWhoKnows(whoKnows, 'all');
    if (list.indexOf('all') >= 0) {
      return '<div class="line-mem-who-tags"><span class="line-mem-who-tag is-all">全員</span></div>';
    }
    return '<div class="line-mem-who-tags">' + list.map(function (id) {
      return '<span class="line-mem-who-tag ' + esc(whoTagClass(id)) + '">' + esc(roomShortLabel(id)) + '</span>';
    }).join('') + '</div>';
  }

  function renderWhoKnowsPickerHTML(whoKnows) {
    const list = normalizeWhoKnows(whoKnows, 'all');
    const isAll = list.indexOf('all') >= 0;
    return '<div class="line-mem-who-picker">' +
      '<span class="line-mem-who-label">誰知道：</span>' +
      '<button class="line-mem-who-opt is-all' + (isAll ? ' is-on' : '') + '" type="button" data-act="toggle-mem-who" data-who="all">全員</button>' +
      MEMBER_IDS.map(function (id) {
        const on = !isAll && list.indexOf(id) >= 0;
        return '<button class="line-mem-who-opt ' + esc(whoTagClass(id)) + (on ? ' is-on' : '') + '" type="button" data-act="toggle-mem-who" data-who="' + esc(id) + '">' + esc(memberDisplayName(id)) + '</button>';
      }).join('') +
    '</div>';
  }

  function renderRoomMemoryPage(roomId) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    if (!room) return renderList();
    const isGroup = Boolean(room.isGroup);
    const name = isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id);
    const mem = getRoomMemory(room.id);
    const rt = getMemoryRuntime(room.id);
    const unsummarizedCount = getUnsummarizedMessages(room, mem).length;
    const moreSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
    const activeTab = ui.memTab || 'aboutYou';

    const tabsHTML = '<div class="line-mem-tabs" role="tablist" aria-label="記憶分類">' +
      MEMORY_SECTIONS.map(function (sec) {
        const count = getItemsForRoomSection(sec.key, room.id).length;
        const isOn = activeTab === sec.key;
        const label = (isGroup && sec.key === 'sharedMemories') ? '群組回憶' : sec.tabLabel;
        return '<button class="line-mem-tab' + (isOn ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (isOn ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="' + esc(sec.key) + '">' +
          '<span class="line-mem-tab-count">' + count + '</span>' +
          '<span class="line-mem-tab-label">' + esc(label) + '</span>' +
        '</button>';
      }).join('') +
      (function () {
        const logCount = Array.isArray(mem.logs) ? mem.logs.length : 0;
        const isOn = activeTab === 'logs';
        return '<button class="line-mem-tab' + (isOn ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (isOn ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="logs">' +
          '<span class="line-mem-tab-count">' + logCount + '</span>' +
          '<span class="line-mem-tab-label">對話日誌</span>' +
        '</button>';
      })() +
    '</div>';

    let activePanelHTML = '';
    if (activeTab === 'logs') {
      const logs = Array.isArray(mem.logs) ? mem.logs : [];
      const isAddingLog = ui.memEdit && ui.memEdit.isNew && ui.memEdit.section === 'logs';
      const addLogHTML = isAddingLog
        ? '<div class="line-mem-edit-card">' +
            '<input class="line-mem-log-date" type="text" data-mem-edit-date="1" value="' + esc(ui.memEdit.date || '') + '" placeholder="MM/DD">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="這段對話的簡短摘要…">' + esc(ui.memEdit.text || '') + '</textarea>' +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">新增</button>' +
            '</div>' +
          '</div>'
        : '';

      const logsHTML = logs.map(function (log) {
        const isEditingLog = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === 'logs' && ui.memEdit.id === log.id;
        if (isEditingLog) {
          return '<div class="line-mem-edit-card">' +
            '<input class="line-mem-log-date" type="text" data-mem-edit-date="1" value="' + esc(ui.memEdit.date || '') + '" placeholder="MM/DD">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="這段對話的簡短摘要…">' + esc(ui.memEdit.text || '') + '</textarea>' +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
            '</div>' +
          '</div>';
        }
        const menuKey = 'logs:' + log.id;
        const menuOpen = ui.memMenuKey === menuKey;
        return '<div class="line-mem-item-card">' +
          '<div class="line-mem-item-body">' +
            (log.date ? '<div class="line-mem-item-date">' + esc(log.date) + '</div>' : '') +
            '<div class="line-mem-item-text">' + esc(log.summary || '') + '</div>' +
          '</div>' +
          '<div class="line-mem-more-wrap">' +
            '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
            (menuOpen
              ? '<div class="line-mem-popover">' +
                  '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-log" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(log.id) + '">編輯</button>' +
                  '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-log" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(log.id) + '">刪除</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');

      const logsEmptyHTML = (!logs.length && !isAddingLog)
        ? '<div class="line-mem-empty">還沒有對話日誌，聊一段後按上方按鈕整理，或手動新增。</div>'
        : '';

      activePanelHTML = '<section class="line-mem-group">' +
        '<div class="line-mem-group-head">' +
          '<div>' +
            '<div class="line-mem-group-title">' + (isGroup ? '群組對話日誌' : '對話日誌') + '</div>' +
            '<div class="line-mem-group-sub">按日期濃縮的對話摘要</div>' +
          '</div>' +
          '<button class="line-mem-mini-btn" type="button" data-act="add-mem-log" data-room-id="' + esc(room.id) + '">＋ 新增</button>' +
        '</div>' +
        '<div class="line-mem-item-list">' + addLogHTML + logsHTML + logsEmptyHTML + '</div>' +
      '</section>';
    } else {
      const sec = MEMORY_SECTIONS.find(function (s) { return s.key === activeTab; }) || MEMORY_SECTIONS[0];
      const list = getItemsForRoomSection(sec.key, room.id);
      const isAddingHere = ui.memEdit && ui.memEdit.isNew && ui.memEdit.section === sec.key;

      const itemsHTML = list.map(function (item) {
        const isEditingThis = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === sec.key && ui.memEdit.id === item.id;
        if (isEditingThis) {
          return '<div class="line-mem-edit-card">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
            (sec.shared ? renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) : '') +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
            '</div>' +
          '</div>';
        }
        const menuKey = sec.key + ':' + item.id;
        const menuOpen = ui.memMenuKey === menuKey;
        return '<div class="line-mem-item-card">' +
          '<div class="line-mem-item-body">' +
            '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
            (sec.shared ? renderWhoKnowsTagsHTML(item.whoKnows) : '') +
          '</div>' +
          '<div class="line-mem-more-wrap">' +
            '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
            (menuOpen
              ? '<div class="line-mem-popover">' +
                  '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-item" data-sec="' + esc(sec.key) + '" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '">編輯</button>' +
                  (sec.key === 'promises'
                    ? '<button class="line-mem-pop-btn" type="button" data-act="done-mem-promise" data-item-id="' + esc(item.id) + '">標記已完成</button>'
                    : '') +
                  '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-item" data-sec="' + esc(sec.key) + '" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '">刪除</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');

      const addBoxHTML = isAddingHere
        ? '<div class="line-mem-edit-card">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
            (sec.shared ? renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) : '') +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">新增</button>' +
            '</div>' +
          '</div>'
        : '';

      const emptyHTML = (!list.length && !isAddingHere)
        ? '<div class="line-mem-empty">目前還沒有記錄。</div>'
        : '';

      const secTitle = (isGroup && sec.key === 'sharedMemories') ? '群組回憶與梗' : sec.title;
      const secSub = (isGroup && sec.key === 'sharedMemories') ? '這間群組專屬｜大家聊過的梗與團員互動' : sec.sub;

      activePanelHTML = '<section class="line-mem-group">' +
        '<div class="line-mem-group-head">' +
          '<div>' +
            '<div class="line-mem-group-title">' + esc(secTitle) + '</div>' +
            '<div class="line-mem-group-sub">' + esc(secSub) + '</div>' +
          '</div>' +
          '<button class="line-mem-mini-btn" type="button" data-act="add-mem-item" data-sec="' + esc(sec.key) + '" data-room-id="' + esc(room.id) + '">＋ 新增</button>' +
        '</div>' +
        '<div class="line-mem-item-list">' + addBoxHTML + itemsHTML + emptyHTML + '</div>' +
      '</section>';
    }

    return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="main">' +
      '<header class="line-topbar line-topbar--room">' +
        '<div class="line-topbar-left">' +
          '<button class="line-room-back" type="button" data-act="back-room" aria-label="返回聊天室">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
          '</button>' +
          '<h1 class="line-room-title">' + esc(name) + '的記憶</h1>' +
        '</div>' +
        '<div class="line-topbar-right">' +
          '<button class="line-mem-top-btn" type="button" data-act="open-all-memory" data-from="room-memory">總記憶庫</button>' +
        '</div>' +
      '</header>' +
      '<div class="line-mem-page-scroll">' +
        '<div class="line-mem-card">' +
          '<div class="line-mem-toggle-row">' +
            '<div>' +
              '<div class="line-mem-toggle-title">自動整理記憶</div>' +
              '<div class="line-mem-toggle-sub">跨日且隔 5 小時以上再聊時自動整理前一天的對話（單日達 ' + MAX_DAILY_CONTEXT_MESSAGES + ' 則也會提前整理）</div>' +
            '</div>' +
            '<button class="line-mem-switch' + (chatMemory.autoUpdate ? ' is-on' : '') + '" type="button" data-act="toggle-auto-mem">' + (chatMemory.autoUpdate ? '開啟' : '關閉') + '</button>' +
          '</div>' +
          '<div class="line-mem-meta">待整理訊息：' + unsummarizedCount + ' 則 · 上次更新：' + esc(formatMemoryUpdatedAt(mem.updatedAt)) + '</div>' +
          (rt.statusText ? '<div class="line-mem-status">' + esc(rt.statusText) + '</div>' : '') +
          '<button class="line-drawer-action-btn is-primary" type="button" data-act="run-mem-update" data-id="' + esc(room.id) + '"' + (rt.isUpdating ? ' disabled' : '') + '>' +
            (rt.isUpdating ? '正在整理記憶…' : '立即整理記憶') +
          '</button>' +
        '</div>' +
        tabsHTML +
        activePanelHTML +
        '<div class="line-pd-divider"></div>' +
        '<div class="line-drawer-actions">' +
          '<button class="line-drawer-action-btn is-danger" type="button" data-act="clear-room-mem" data-id="' + esc(room.id) + '">' +
            (ui.confirmClearMem ? '再點一次確認清空這間記憶' : (isGroup ? '清空群組記憶' : '清空這位成員的記憶')) +
          '</button>' +
        '</div>' +
      '</div>' +
    '</main>';
  }

  function renderAllMemoryPage() {
    const moreSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
    const activeTab = ui.memTab || 'aboutYou';
    const filter = ui.memAllFilter || 'all_items';
    const filterRoomIds = filter === 'all_items' ? ALL_MEM_ROOM_IDS : [filter];

    const filterSelectHTML = '<select class="line-mem-filter-select" data-mem-all-filter="1" aria-label="篩選成員">' +
      '<option value="all_items"' + (filter === 'all_items' ? ' selected' : '') + '>全部記憶</option>' +
      '<option value="' + esc(GROUP_ROOM_ID) + '"' + (filter === GROUP_ROOM_ID ? ' selected' : '') + '>全員（群組）</option>' +
      MEMBER_IDS.map(function (id) {
        return '<option value="' + esc(id) + '"' + (filter === id ? ' selected' : '') + '>' + esc(memberDisplayName(id)) + '</option>';
      }).join('') +
    '</select>';

    const getFilteredShared = function (secKey) {
      const list = getSharedMemoryList(secKey);
      if (filter === 'all_items') return list;
      return list.filter(function (it) { return itemVisibleToRoom(it, filter); });
    };

    const totalSharedMemories = filterRoomIds.reduce(function (sum, rid) {
      return sum + (getRoomMemory(rid).sharedMemories || []).length;
    }, 0);
    const totalLogs = filterRoomIds.reduce(function (sum, rid) {
      return sum + (getRoomMemory(rid).logs || []).length;
    }, 0);

    const tabsHTML = '<div class="line-mem-tabs" role="tablist" aria-label="總記憶庫分類">' +
      MEMORY_SECTIONS.map(function (sec) {
        const count = sec.shared ? getFilteredShared(sec.key).length : totalSharedMemories;
        const isOn = activeTab === sec.key;
        return '<button class="line-mem-tab' + (isOn ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (isOn ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="' + esc(sec.key) + '">' +
          '<span class="line-mem-tab-count">' + count + '</span>' +
          '<span class="line-mem-tab-label">' + esc(sec.tabLabel) + '</span>' +
        '</button>';
      }).join('') +
      '<button class="line-mem-tab' + (activeTab === 'logs' ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (activeTab === 'logs' ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="logs">' +
        '<span class="line-mem-tab-count">' + totalLogs + '</span>' +
        '<span class="line-mem-tab-label">對話日誌</span>' +
      '</button>' +
    '</div>';

    let activePanelHTML = '';
    if (activeTab === 'logs') {
      const allLogs = [];
      filterRoomIds.forEach(function (rid) {
        (getRoomMemory(rid).logs || []).forEach(function (log) {
          allLogs.push({ roomId: rid, log: log });
        });
      });

      const logsHTML = allLogs.map(function (entry) {
        const rid = entry.roomId;
        const log = entry.log;
        const isEditing = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === 'logs' && ui.memEdit.roomId === rid && ui.memEdit.id === log.id;
        if (isEditing) {
          return '<div class="line-mem-edit-card">' +
            '<input class="line-mem-log-date" type="text" data-mem-edit-date="1" value="' + esc(ui.memEdit.date || '') + '" placeholder="MM/DD">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="這段對話的簡短摘要…">' + esc(ui.memEdit.text || '') + '</textarea>' +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
            '</div>' +
          '</div>';
        }
        const menuKey = 'all-logs:' + rid + ':' + log.id;
        const menuOpen = ui.memMenuKey === menuKey;
        return '<div class="line-mem-item-card">' +
          '<div class="line-mem-item-body">' +
            (log.date ? '<div class="line-mem-item-date">' + esc(log.date) + '</div>' : '') +
            '<div class="line-mem-item-text">' + esc(log.summary || '') + '</div>' +
            '<div class="line-mem-who-tags"><span class="line-mem-who-tag ' + esc(whoTagClass(rid)) + '">' + esc(rid === GROUP_ROOM_ID ? '群組' : roomShortLabel(rid)) + '</span></div>' +
          '</div>' +
          '<div class="line-mem-more-wrap">' +
            '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
            (menuOpen
              ? '<div class="line-mem-popover">' +
                  '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-log" data-room-id="' + esc(rid) + '" data-item-id="' + esc(log.id) + '">編輯</button>' +
                  '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-log" data-room-id="' + esc(rid) + '" data-item-id="' + esc(log.id) + '">刪除</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');

      activePanelHTML = '<section class="line-mem-group">' +
        '<div class="line-mem-group-head">' +
          '<div>' +
            '<div class="line-mem-group-title">全部對話日誌</div>' +
            '<div class="line-mem-group-sub">依聊天室彙整所有私訊與群組的日誌</div>' +
          '</div>' +
        '</div>' +
        '<div class="line-mem-item-list">' + (logsHTML || '<div class="line-mem-empty">目前還沒有符合條件的對話日誌。</div>') + '</div>' +
      '</section>';
    } else if (activeTab === 'sharedMemories') {
      const allSharedMems = [];
      filterRoomIds.forEach(function (rid) {
        (getRoomMemory(rid).sharedMemories || []).forEach(function (item) {
          allSharedMems.push({ roomId: rid, item: item });
        });
      });

      const itemsHTML = allSharedMems.map(function (entry) {
        const rid = entry.roomId;
        const item = entry.item;
        const isEditing = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === 'sharedMemories' && ui.memEdit.roomId === rid && ui.memEdit.id === item.id;
        if (isEditing) {
          return '<div class="line-mem-edit-card">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1">' + esc(ui.memEdit.text || '') + '</textarea>' +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
            '</div>' +
          '</div>';
        }
        const menuKey = 'all-sm:' + rid + ':' + item.id;
        const menuOpen = ui.memMenuKey === menuKey;
        return '<div class="line-mem-item-card">' +
          '<div class="line-mem-item-body">' +
            '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
            '<div class="line-mem-who-tags"><span class="line-mem-who-tag ' + esc(whoTagClass(rid)) + '">' + esc(rid === GROUP_ROOM_ID ? '群組' : roomShortLabel(rid)) + '</span></div>' +
          '</div>' +
          '<div class="line-mem-more-wrap">' +
            '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
            (menuOpen
              ? '<div class="line-mem-popover">' +
                  '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-item" data-sec="sharedMemories" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '">編輯</button>' +
                  '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-item" data-sec="sharedMemories" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '">刪除</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');

      activePanelHTML = '<section class="line-mem-group">' +
        '<div class="line-mem-group-head">' +
          '<div>' +
            '<div class="line-mem-group-title">全部共同回憶與默契</div>' +
            '<div class="line-mem-group-sub">各間私訊與群組各自保留的回憶</div>' +
          '</div>' +
        '</div>' +
        '<div class="line-mem-item-list">' + (itemsHTML || '<div class="line-mem-empty">目前還沒有符合條件的共同回憶。</div>') + '</div>' +
      '</section>';
    } else {
      const sec = MEMORY_SECTIONS.find(function (s) { return s.key === activeTab; }) || MEMORY_SECTIONS[0];
      const list = getFilteredShared(sec.key);
      const isAddingHere = ui.memEdit && ui.memEdit.isNew && ui.memEdit.section === sec.key;

      const itemsHTML = list.map(function (item) {
        const isEditingThis = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === sec.key && ui.memEdit.id === item.id;
        if (isEditingThis) {
          return '<div class="line-mem-edit-card">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
            renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
            '</div>' +
          '</div>';
        }
        const menuKey = 'all:' + sec.key + ':' + item.id;
        const menuOpen = ui.memMenuKey === menuKey;
        return '<div class="line-mem-item-card">' +
          '<div class="line-mem-item-body">' +
            '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
            renderWhoKnowsTagsHTML(item.whoKnows) +
          '</div>' +
          '<div class="line-mem-more-wrap">' +
            '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
            (menuOpen
              ? '<div class="line-mem-popover">' +
                  '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-item" data-sec="' + esc(sec.key) + '" data-item-id="' + esc(item.id) + '">編輯與調整誰知道</button>' +
                  (sec.key === 'promises'
                    ? '<button class="line-mem-pop-btn" type="button" data-act="done-mem-promise" data-item-id="' + esc(item.id) + '">標記已完成</button>'
                    : '') +
                  '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-item" data-sec="' + esc(sec.key) + '" data-item-id="' + esc(item.id) + '">刪除</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');

      const addBoxHTML = isAddingHere
        ? '<div class="line-mem-edit-card">' +
            '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
            renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">新增</button>' +
            '</div>' +
          '</div>'
        : '';

      activePanelHTML = '<section class="line-mem-group">' +
        '<div class="line-mem-group-head">' +
          '<div>' +
            '<div class="line-mem-group-title">' + esc(sec.title) + '</div>' +
            '<div class="line-mem-group-sub">點每張卡右側「⋮」可隨時修改內容或勾選誰知道</div>' +
          '</div>' +
          '<button class="line-mem-mini-btn" type="button" data-act="add-mem-item" data-sec="' + esc(sec.key) + '">＋ 新增</button>' +
        '</div>' +
        '<div class="line-mem-item-list">' + addBoxHTML + (itemsHTML || (!isAddingHere ? '<div class="line-mem-empty">目前還沒有符合條件的記錄。</div>' : '')) + '</div>' +
      '</section>';
    }

    return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="main">' +
      '<header class="line-topbar line-topbar--room">' +
        '<div class="line-topbar-left">' +
          '<button class="line-room-back" type="button" data-act="back-from-all-mem" aria-label="返回">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
          '</button>' +
          '<h1 class="line-room-title">總記憶庫</h1>' +
        '</div>' +
        '<div class="line-topbar-right">' +
          filterSelectHTML +
        '</div>' +
      '</header>' +
      '<div class="line-mem-page-scroll">' +
        tabsHTML +
        activePanelHTML +
      '</div>' +
    '</main>';
  }

  /* 只更新訊息列表與提醒條，不重建輸入框，連傳訊息或打字時不會掉焦點 */
  function updateRoomSurface(shouldScroll) {
    if (!ui.activeRoomId) {
      render(false);
      return;
    }
    const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
    const msgList = document.getElementById('chat-msg-list');
    const mainEl = document.getElementById('main');
    if (!room || !msgList || !mainEl || mainEl.dataset.roomId !== room.id) {
      render(shouldScroll);
      return;
    }
    msgList.innerHTML = renderMessagesInnerHTML(room);
    const noticeHost = document.getElementById('chat-notice-host');
    if (noticeHost) noticeHost.innerHTML = renderRoomNoticeHTML(room);
    updateRoomOverlays();
    if (!room.isGroup) {
      const statusHost = document.getElementById('chat-room-status');
      if (statusHost) statusHost.innerHTML = renderRoomStatusHTML(room.id);
    }
    if (!ui.menuOpen) {
      const openDrawer = document.querySelector('.line-drawer');
      if (openDrawer) openDrawer.remove();
      const openBackdrop = document.querySelector('.line-drawer-backdrop');
      if (openBackdrop) openBackdrop.remove();
    }
    if (shouldScroll !== false) scrollRoomToBottom();
  }

  function isUsableAvatarSrc(src) {
    const s = String(src || '').trim();
    if (!s) return false;
    if (/^data:image\//i.test(s)) return true;
    if (/^https?:\/\//i.test(s)) return true;
    if (/\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(s)) return true;
    return false;
  }

  function playerAvatarHTML(cls) {
    const initial = (playerProfile.name || '你').trim().charAt(0) || '你';
    const src = isUsableAvatarSrc(playerProfile.avatar) ? playerProfile.avatar.trim() : '';
    return '<div class="' + esc(cls || 'line-avatar') + '">' +
      (src
        ? '<img src="' + esc(src) + '" alt="" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'\';">' +
          '<span style="display:none">' + esc(initial) + '</span>'
        : '<span>' + esc(initial) + '</span>') +
    '</div>';
  }

  function renderProfileMenuPage() {
    const enabled = nextProactiveTime() > 0;
    const busy = proactiveRequest ? ' disabled' : '';
    const notice = proactiveError || (roomsChangedElsewhere ? '另一頁已更新聊天，請重新整理後再使用。' :
      '五人各自決定是否開口，每小時合計最多自動嘗試兩次。');
    return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="main">' +
      '<header class="line-topbar line-topbar--room">' +
        '<div class="line-topbar-left">' +
          '<button class="line-room-back" type="button" data-act="back-list" aria-label="返回聊天列表">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
          '</button>' +
          '<h1 class="line-room-title">設定</h1>' +
        '</div>' +
      '</header>' +
      '<div class="line-profile-scroll line-profile-scroll--menu">' +
        '<button class="line-settings-profile-row" type="button" data-act="open-profile-detail">' +
          playerAvatarHTML('line-avatar') +
          '<div class="line-settings-profile-body">' +
            '<span class="line-settings-profile-title">個人檔案</span>' +
            (playerProfile.name.trim() ? '<span class="line-settings-profile-sub">' + esc(playerProfile.name.trim()) + '</span>' : '') +
          '</div>' +
          '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>' +
        '</button>' +
        '<button class="line-settings-profile-row" type="button" data-act="open-all-memory" data-from="profile-menu">' +
          '<div class="line-avatar" aria-hidden="true"><span>記</span></div>' +
          '<div class="line-settings-profile-body">' +
            '<span class="line-settings-profile-title">總記憶庫</span>' +
            '<span class="line-settings-profile-sub">查看與管理所有成員與群組的記憶</span>' +
          '</div>' +
          '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>' +
        '</button>' +
        '<button class="line-settings-profile-row" type="button" data-act="open-calendar" data-from="profile-menu">' +
          '<div class="line-avatar" aria-hidden="true"><span>曆</span></div>' +
          '<div class="line-settings-profile-body">' +
            '<span class="line-settings-profile-title">行事曆</span>' +
            '<span class="line-settings-profile-sub">記錄重要日期與成員知情的行程</span>' +
          '</div>' +
          '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>' +
        '</button>' +
        '<button class="line-settings-profile-row line-proactive-dm" type="button" role="switch" aria-checked="' + enabled + '" data-act="toggle-proactive-dm">' +
          '<span class="line-avatar" aria-hidden="true">訊</span>' +
          '<span class="line-settings-profile-body">' +
            '<span class="line-settings-profile-title">主動私訊</span>' +
            '<span class="line-settings-profile-sub">' + esc(notice) + '每次產生私訊都會使用你的 AI 額度。</span>' +
          '</span>' +
          '<span class="line-rel-pill' + (enabled ? ' is-on' : '') + '">' + (enabled ? '已開啟' : '關閉') + '</span>' +
        '</button>' +
        (enabled ? '<div class="line-dm-test">' +
          '<select class="line-mem-filter-select" id="dm-test-member" aria-label="測試私訊成員"' + busy + '>' +
            '<option value="">隨機成員</option>' +
            MEMBER_IDS.map(id => '<option value="' + esc(id) + '">' + esc(MEMBERS[id].name) + '</option>').join('') +
          '</select>' +
          '<button class="line-mem-edit-btn is-save" type="button" data-act="test-proactive-dm"' + busy + '>立即測試</button>' +
          '<span>每按一次使用 AI 額度，訊息會存入聊天紀錄。</span>' +
          '<span id="dm-test-status" role="status">' + (busy ? '正在準備私訊…' : '') + '</span>' +
        '</div>' : '') +
        '<div class="line-dm-test line-dm-simulation">' +
          '<button class="line-mem-edit-btn" type="button" data-act="simulate-initiative">免費模擬一次</button>' +
          '<span>只看五人的開口機率，略過等待時間。點名字看分數，不傳訊、不用 AI 額度。</span>' +
          '<div id="dm-simulation"></div>' +
        '</div>' +
        '<div class="line-settings-divider"></div>' +
        '<button class="line-settings-profile-row line-settings-profile-row--danger" type="button" data-act="ask-reset-all-chat">' +
          '<div class="line-avatar" aria-hidden="true"><span>重</span></div>' +
          '<div class="line-settings-profile-body">' +
            '<span class="line-settings-profile-title">重置所有聊天資料</span>' +
            '<span class="line-settings-profile-sub">清空對話、記憶、行事曆與關係設定；保留 API 與主線資料</span>' +
          '</div>' +
        '</button>' +
        (ui.confirmResetAll
          ? '<div class="line-settings-reset-confirm">' +
              '<div class="line-settings-reset-text">確定要清空這頁所有聊天紀錄、長期記憶、行事曆、成員狀態與聊天關係設定嗎？<br>已連結的 API、世界書與主線裡設定的主角資料都會完整保留。</div>' +
              '<div class="line-settings-reset-actions">' +
                '<button class="line-settings-reset-btn" type="button" data-act="cancel-reset-all-chat">取消</button>' +
                '<button class="line-settings-reset-btn line-settings-reset-btn--danger" type="button" data-act="confirm-reset-all-chat">確定重置</button>' +
              '</div>' +
            '</div>'
          : '') +
      '</div>' +
    '</main>';
  }

  function renderProfileDetailPage() {
    const cameraSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="3.6"/></svg>';

    return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="main">' +
      '<header class="line-topbar line-topbar--room">' +
        '<div class="line-topbar-left">' +
          '<button class="line-room-back" type="button" data-act="back-profile-menu" aria-label="返回設定">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
          '</button>' +
          '<h1 class="line-room-title">個人檔案</h1>' +
        '</div>' +
        '<div class="line-topbar-right">' +
          '<button class="line-theme-pill" type="button" data-act="reset-profile">清空</button>' +
        '</div>' +
      '</header>' +
      '<div class="line-profile-scroll">' +
        '<section class="line-pd-section">' +
          '<div class="line-pd-name-row">' +
            '<label class="line-pd-row">' +
              '<span class="line-pd-label">姓名</span>' +
              '<input class="line-pd-input" type="text" data-profile-field="name" value="' + esc(playerProfile.name) + '" placeholder="尚未設定">' +
            '</label>' +
            '<label class="line-pd-avatar-wrap line-pd-avatar-wrap--inline" aria-label="更換個人頭像">' +
              playerAvatarHTML('line-pd-avatar') +
              '<span class="line-pd-cam line-pd-cam--avatar">' + cameraSvg + '</span>' +
              '<input type="file" accept="image/*" data-profile-upload="avatar" hidden>' +
            '</label>' +
          '</div>' +
          '<label class="line-pd-row">' +
            '<span class="line-pd-label">年齡</span>' +
            '<input class="line-pd-input" type="text" data-profile-field="age" value="' + esc(playerProfile.age) + '" placeholder="尚未設定">' +
          '</label>' +
          '<label class="line-pd-row">' +
            '<span class="line-pd-label">生日</span>' +
            '<input class="line-pd-input" type="text" data-profile-field="birthday" value="' + esc(playerProfile.birthday) + '" placeholder="支援 05/20、5月20日、May 20、1998-05-20 等">' +
            '<span class="line-pd-hint" data-birthday-hint>' + esc(formatBirthdayInputHint(playerProfile.birthday)) + '</span>' +
          '</label>' +
          '<label class="line-pd-row">' +
            '<span class="line-pd-label">職業</span>' +
            '<input class="line-pd-input" type="text" data-profile-field="job" value="' + esc(playerProfile.job) + '" placeholder="尚未設定">' +
          '</label>' +
          '<label class="line-pd-row">' +
            '<span class="line-pd-label">簡短自介</span>' +
            '<textarea class="line-pd-textarea" rows="3" data-profile-field="bio" placeholder="尚未設定">' + esc(playerProfile.bio) + '</textarea>' +
          '</label>' +
        '</section>' +
        (function () {
          const activeId = MEMBERS[ui.profileRelTab] ? ui.profileRelTab : MEMBER_IDS[0];
          const activeRel = (playerProfile.relations && playerProfile.relations[activeId]) || defaultMemberRelation();
          const activeStatus = String(activeRel.relation || '').trim() || DEFAULT_RELATION_STATUS;
          const activeMember = MEMBERS[activeId];
          return '<section class="line-pd-section line-pd-block">' +
            '<div class="line-pd-block-head">' +
              '<span class="line-pd-block-title">與五人的關係</span>' +
              '<span class="line-pd-hint">與各成員私訊及群組即時同步</span>' +
            '</div>' +
            '<div class="line-mem-tabs line-pd-rel-tabs" role="tablist">' +
              MEMBER_IDS.map(function (mid) {
                const r = (playerProfile.relations && playerProfile.relations[mid]) || defaultMemberRelation();
                const st = String(r.relation || '').trim() || DEFAULT_RELATION_STATUS;
                const on = mid === activeId;
                return '<button class="line-mem-tab' + (on ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-act="profile-rel-tab" data-id="' + esc(mid) + '">' +
                  '<span class="line-mem-tab-count line-pd-rel-tab-status" data-rel-tab-status="' + esc(mid) + '">' + esc(st) + '</span>' +
                  '<span class="line-mem-tab-label">' + esc(memberDisplayName(mid)) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
            '<div class="line-pd-rel-panel">' +
              renderRelationEditorFieldsHTML(activeId, activeRel, '你與' + memberDisplayName(activeId) + '的關係') +
              '<div class="line-drawer-section">' +
                '<label class="line-pd-label">他對你的稱呼（選填）</label>' +
                '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(activeId) + '.nickname" value="' + esc(activeRel.nickname || '') + '" placeholder="留空依個人檔案名字稱呼">' +
              '</div>' +
              '<div class="line-drawer-section">' +
                '<label class="line-pd-label">備註名稱（選填）</label>' +
                '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(activeId) + '.remark" value="' + esc(activeRel.remark || '') + '" placeholder="' + esc((activeMember && activeMember.name) || '') + '">' +
              '</div>' +
              '<div class="line-drawer-section">' +
                '<label class="line-pd-label">聊天室補充設定（選填）</label>' +
                '<textarea class="line-drawer-textarea" rows="3" data-profile-rel="' + esc(activeId) + '.note" placeholder="例：目前秘密交往中、最近剛一起去吃宵夜…">' + esc(activeRel.note || '') + '</textarea>' +
              '</div>' +
            '</div>' +
          '</section>';
        })() +
      '</div>' +
    '</main>';
  }

  function renderCalendarPage() {
    const todayStr = formatISODate(new Date());
    const selDate = ui.calSelectedDate || todayStr;
    const year = typeof ui.calYear === 'number' ? ui.calYear : new Date().getFullYear();
    const month = typeof ui.calMonth === 'number' ? ui.calMonth : new Date().getMonth();

    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay(); // 0=日
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const eventCountByDate = {};
    calendarEvents.forEach(function (ev) {
      const r = getEventDateRange(ev);
      if (!r) return;
      for (let i = 0; i < r.totalDays; i++) {
        const key = formatISODate(new Date(r.startMs + i * 86400000));
        eventCountByDate[key] = (eventCountByDate[key] || 0) + 1;
      }
    });

    const cellsHTML = [];
    for (let i = 0; i < startWeekday; i++) {
      cellsHTML.push('<div class="line-cal-cell is-empty" aria-hidden="true"></div>');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const isToday = iso === todayStr;
      const isSel = iso === selDate;
      const count = eventCountByDate[iso] || 0;
      const hasBand = Boolean(getBandActivityForDate(iso));
      const hasBday = getBirthdaysForDate(iso).length > 0;
      const dotsHTML = (count > 0 || hasBand || hasBday)
        ? '<span class="line-cal-dots" aria-hidden="true">' +
            (hasBday ? '<span class="line-cal-dot line-cal-dot--bday"></span>' : '') +
            (count > 0 ? '<span class="line-cal-dot"></span>' : '') +
            (hasBand ? '<span class="line-cal-dot line-cal-dot--band"></span>' : '') +
          '</span>'
        : '<span class="line-cal-dot-spacer" aria-hidden="true"></span>';
      cellsHTML.push(
        '<button class="line-cal-cell' + (isToday ? ' is-today' : '') + (isSel ? ' is-selected' : '') + '" type="button" data-act="cal-select-date" data-date="' + esc(iso) + '">' +
          '<span class="line-cal-day-num">' + d + '</span>' +
          dotsHTML +
        '</button>'
      );
    }

    const selDateObj = parseISODate(selDate);
    const selDateLabel = selDateObj
      ? ((selDateObj.getMonth() + 1) + '月' + selDateObj.getDate() + '日（' + SHORT_WEEKDAYS[selDateObj.getDay()] + '）')
      : selDate;

    const dayEvents = calendarEvents.filter(function (ev) {
      const r = getEventDateRange(ev);
      if (!r) return ev.date === selDate;
      return selDate >= r.startStr && selDate <= r.endStr;
    });
    const selBandAct = getBandActivityForDate(selDate);
    const selBirthdays = getBirthdaysForDate(selDate);
    function renderBirthdayCardHTML(bday, dateSpan) {
      const badgeCls = bday.isPlayer ? 'is-me' : whoTagClass(bday.ownerKey);
      return '<div class="line-cal-event-card is-bday">' +
        '<div class="line-cal-event-main">' +
          '<div class="line-cal-event-head">' +
            (dateSpan ? '<span class="line-cal-event-date">' + esc(dateSpan) + '</span>' : '') +
            '<span class="line-cal-owner-badge ' + esc(badgeCls) + '">' + esc(bday.name) + '</span>' +
            '<span class="line-cal-event-title">🎂 ' + esc(bday.title) + '</span>' +
          '</div>' +
          '<div class="line-cal-event-tags"><span class="line-cal-meta-label">每年固定・生日</span></div>' +
        '</div>' +
      '</div>';
    }
    const birthdayCardsHTML = selBirthdays.map(function (b) { return renderBirthdayCardHTML(b, ''); }).join('');
    const bandCardHTML = selBandAct
      ? '<div class="line-cal-event-card is-band">' +
          '<div class="line-cal-event-main">' +
            '<div class="line-cal-event-head">' +
              '<span class="line-cal-event-time">' + formatHourHM(selBandAct.start) + '–' + formatHourHM(selBandAct.end) + '</span>' +
              '<span class="line-cal-owner-badge is-band">五月天</span>' +
              '<span class="line-cal-event-title">' + esc(selBandAct.label) + '</span>' +
            '</div>' +
            '<div class="line-cal-event-tags"><span class="line-cal-meta-label">共同行程</span></div>' +
          '</div>' +
        '</div>'
      : '';

    function renderOwnerPickerHTML(selectedOwners) {
      const list = normalizeCalendarOwners(selectedOwners);
      const isAll = list.indexOf('all') >= 0;
      const opts = [
        { key: 'all', label: '全員', cls: 'is-all' },
        { key: 'me', label: '你', cls: 'is-me' }
      ].concat(MEMBER_IDS.map(function (id) {
        return { key: id, label: memberDisplayName(id), cls: whoTagClass(id) };
      }));
      return '<div class="line-mem-who-picker">' +
        '<span class="line-mem-who-label">誰的行程：</span>' +
        opts.map(function (opt) {
          const on = opt.key === 'all' ? isAll : (!isAll && list.indexOf(opt.key) >= 0);
          return '<button class="line-mem-who-opt ' + esc(opt.cls) + (on ? ' is-on' : '') + '" type="button" data-act="cal-set-owner" data-owner="' + esc(opt.key) + '">' + esc(opt.label) + '</button>';
        }).join('') +
      '</div>';
    }

    function renderOwnerBadgesHTML(rawOwners) {
      const list = normalizeCalendarOwners(rawOwners);
      return list.map(function (key) {
        if (key === 'all') return '<span class="line-cal-owner-badge is-all">全員</span>';
        if (key === 'me') return '<span class="line-cal-owner-badge is-me">你</span>';
        return '<span class="line-cal-owner-badge ' + esc(whoTagClass(key)) + '">' + esc(memberDisplayName(key)) + '</span>';
      }).join('');
    }

    function renderEventCardHTML(ev, showDateBadge, activeDateStr) {
      const r = getEventDateRange(ev);
      const span = formatEventDateSpan(ev);
      let dayProgress = '';
      if (r && r.totalDays > 1) {
        if (activeDateStr && activeDateStr >= r.startStr && activeDateStr <= r.endStr) {
          const curObj = parseISODate(activeDateStr);
          if (curObj) {
            const dayIdx = Math.round((curObj.getTime() - r.startMs) / 86400000) + 1;
            dayProgress = '第 ' + dayIdx + '/' + r.totalDays + ' 天';
          }
        } else {
          dayProgress = '共 ' + r.totalDays + ' 天';
        }
      }
      const showSpan = showDateBadge || (r && r.totalDays > 1);
      return '<div class="line-cal-event-card">' +
        '<div class="line-cal-event-main">' +
          '<div class="line-cal-event-head">' +
            (showSpan ? '<span class="line-cal-event-date">' + esc(span) + '</span>' : '') +
            (ev.time ? '<span class="line-cal-event-time">' + esc(ev.time) + '</span>' : '') +
            renderOwnerBadgesHTML(ev.owner) +
            '<span class="line-cal-event-title">' + esc(ev.title) + '</span>' +
            (dayProgress ? '<span class="line-cal-day-pill">' + esc(dayProgress) + '</span>' : '') +
          '</div>' +
          (ev.note ? '<div class="line-cal-event-note">' + esc(ev.note) + '</div>' : '') +
          '<div class="line-cal-event-tags">' +
            '<span class="line-cal-meta-label">知情：</span>' +
            renderWhoKnowsTagsHTML(ev.whoKnows) +
          '</div>' +
        '</div>' +
        '<div class="line-cal-event-actions">' +
          '<button class="line-cal-mini-btn" type="button" data-act="cal-edit" data-id="' + esc(ev.id) + '">編輯</button>' +
          '<button class="line-cal-mini-btn is-danger" type="button" data-act="cal-del" data-id="' + esc(ev.id) + '">刪除</button>' +
        '</div>' +
      '</div>';
    }

    const editCardHTML = ui.calEdit
      ? '<div class="line-mem-edit-card line-cal-edit-card">' +
          '<div class="line-cal-form-row">' +
            '<label class="line-cal-field"><span>開始日期</span><input class="line-cal-input" type="date" data-cal-edit="date" value="' + esc(ui.calEdit.date || selDate) + '"></label>' +
            '<label class="line-cal-field"><span>結束日期（多日才填）</span><input class="line-cal-input" type="date" data-cal-edit="endDate" value="' + esc(ui.calEdit.endDate || '') + '"></label>' +
          '</div>' +
          '<div class="line-cal-form-row">' +
            '<input class="line-cal-input line-cal-input--time" type="time" data-cal-edit="time" value="' + esc(ui.calEdit.time || '') + '" aria-label="時間（選填）">' +
            '<input class="line-cal-input" type="text" data-cal-edit="title" value="' + esc(ui.calEdit.title || '') + '" placeholder="行程名稱（例如：去上海玩、面試、聚餐）">' +
          '</div>' +
          '<input class="line-cal-input" type="text" data-cal-edit="note" value="' + esc(ui.calEdit.note || '') + '" placeholder="補充備註（選填）">' +
          renderOwnerPickerHTML(ui.calEdit.owner) +
          renderWhoKnowsPickerHTML(ui.calEdit.whoKnows) +
          '<div class="line-mem-edit-actions">' +
            '<button class="line-mem-edit-btn" type="button" data-act="cal-cancel">取消</button>' +
            '<button class="line-mem-edit-btn is-save" type="button" data-act="cal-save">儲存</button>' +
          '</div>' +
        '</div>'
      : '';

    const todayStart = startOfLocalDay(Date.now());
    const upcomingLimit = todayStart + 14 * 86400000;
    const pastCutoff = todayStart - 86400000;
    const upcomingEvents = calendarEvents.filter(function (ev) {
      const r = getEventDateRange(ev);
      if (!r) return false;
      return r.endMs >= todayStart && r.startMs <= upcomingLimit;
    });
    const upcomingBirthdays = [];
    for (let offset = 0; offset <= 14; offset++) {
      const d = new Date(todayStart + offset * 86400000);
      const bdays = getBirthdaysForDate(d);
      if (!bdays.length) continue;
      const span = (d.getMonth() + 1) + '/' + d.getDate() + '(' + SHORT_WEEKDAYS[d.getDay()] + ')';
      bdays.forEach(function (b) {
        upcomingBirthdays.push({ ts: d.getTime(), span: span, bday: b });
      });
    }
    const upcomingTotalCount = upcomingEvents.length + upcomingBirthdays.length;
    const pastCount = calendarEvents.filter(function (ev) {
      const r = getEventDateRange(ev);
      return r && r.endMs < pastCutoff;
    }).length;

    return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="main">' +
      '<header class="line-topbar line-topbar--room">' +
        '<div class="line-topbar-left">' +
          '<button class="line-room-back" type="button" data-act="back-from-calendar" aria-label="返回">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
          '</button>' +
          '<h1 class="line-room-title">行事曆</h1>' +
        '</div>' +
        '<div class="line-topbar-right">' +
          '<button class="line-theme-pill" type="button" data-act="cal-add">＋ 新增</button>' +
        '</div>' +
      '</header>' +
      '<div class="line-profile-scroll line-cal-scroll">' +
        '<section class="line-cal-card">' +
          '<div class="line-cal-month-bar">' +
            '<button class="line-cal-nav-btn" type="button" data-act="cal-prev-month" aria-label="上個月">‹</button>' +
            '<div class="line-cal-month-title">' + year + ' 年 ' + (month + 1) + ' 月</div>' +
            '<div class="line-cal-month-right">' +
              '<button class="line-cal-today-btn" type="button" data-act="cal-today">今天</button>' +
              '<button class="line-cal-nav-btn" type="button" data-act="cal-next-month" aria-label="下個月">›</button>' +
            '</div>' +
          '</div>' +
          '<div class="line-cal-weekdays">' +
            '<span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>' +
          '</div>' +
          '<div class="line-cal-grid">' + cellsHTML.join('') + '</div>' +
        '</section>' +
        editCardHTML +
        '<section class="line-cal-section">' +
          '<div class="line-cal-sec-head">' +
            '<span class="line-cal-sec-title">' + esc(selDateLabel) + '</span>' +
            '<span class="line-cal-sec-count">' + (dayEvents.length + selBirthdays.length + (selBandAct ? 1 : 0)) + ' 筆行程</span>' +
          '</div>' +
          ((dayEvents.length || selBirthdays.length || selBandAct)
            ? '<div class="line-cal-event-list">' +
                birthdayCardsHTML +
                dayEvents.map(function (ev) { return renderEventCardHTML(ev, false, selDate); }).join('') +
                bandCardHTML +
              '</div>'
            : '<div class="line-cal-empty">這天還沒有行程，點右上角「＋ 新增」就能記下來。</div>') +
        '</section>' +
        '<section class="line-cal-section">' +
          '<div class="line-cal-sec-head">' +
            '<span class="line-cal-sec-title">接下來 14 天</span>' +
            '<span class="line-cal-sec-count">' + upcomingTotalCount + ' 筆</span>' +
          '</div>' +
          (upcomingTotalCount
            ? '<div class="line-cal-event-list">' +
                upcomingBirthdays.map(function (item) { return renderBirthdayCardHTML(item.bday, item.span); }).join('') +
                upcomingEvents.map(function (ev) { return renderEventCardHTML(ev, true); }).join('') +
              '</div>'
            : '<div class="line-cal-empty">近期還沒有排定行程。</div>') +
        '</section>' +
        (pastCount > 0
          ? '<div class="line-cal-footer">' +
              '<button class="line-cal-clear-btn" type="button" data-act="cal-clear-past">清除過期行程（' + pastCount + '）</button>' +
            '</div>'
          : '') +
      '</div>' +
    '</main>';
  }

  let lastRenderedViewKey = '';

  function render(shouldScroll) {
    if (proactiveRequest && ui.activeRoomId === proactiveRequest.room.id) cancelProactiveDm();
    if (ui.lightTheme) {
      document.documentElement.setAttribute('data-appearance', 'light');
    } else {
      document.documentElement.removeAttribute('data-appearance');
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
    else html = renderList();
    document.getElementById('app').innerHTML = html;
    lastRenderedViewKey = viewKey;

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
  }

  function markPlayerMessagesRead(room) {
    let changed = false;
    room.messages.forEach(function (msg) {
      if (msg.from === 'me' && !msg.read) {
        msg.read = true;
        changed = true;
      }
    });
    if (changed) saveRooms();
  }

  function getMsgReadCount(msg) {
    if (!msg) return 0;
    if (typeof msg.readCount === 'number' && isFinite(msg.readCount)) return msg.readCount;
    const m = String(msg.readText || '').match(/(\d+)/);
    return m ? Number(m[1]) : 0;
  }

  function applyGroupReadFloor(room, count, maxIdx) {
    if (!room || !Array.isArray(room.messages)) return false;
    const floor = Math.max(0, Math.min(5, Number(count) || 0));
    if (floor === 0) return false;
    const limit = typeof maxIdx === 'number' ? Math.min(maxIdx, room.messages.length - 1) : room.messages.length - 1;
    let changed = false;
    for (let i = 0; i <= limit; i++) {
      const msg = room.messages[i];
      if (!msg || msg.from !== 'me') continue;
      const cur = getMsgReadCount(msg);
      if (floor > cur) {
        msg.readCount = floor;
        msg.readText = '已讀 ' + floor;
        changed = true;
      }
    }
    if (changed) saveRooms();
    return changed;
  }

  function ensureGroupBurstReadAtLeast(roomId, minCount) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const flow = getFlow(roomId);
    if (!room || !room.isGroup) return;
    applyGroupReadFloor(room, minCount, flow.groupReadMaxIdx);
  }

  function scheduleGroupReadTicks(roomId, mySeq, targetCount) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const flow = getFlow(roomId);
    if (!room || !room.isGroup || flow.turnSeq !== mySeq) return;
    clearGroupReadTimers(flow);

    const total = Math.max(0, Math.min(5, Number(targetCount) || 0));

    // 鎖定玩家剛送出這一批訊息的最後位置，所有在這之前的玩家訊息已讀數都會一起累加（只升不降）
    let lastPlayerIdx = -1;
    for (let i = room.messages.length - 1; i >= 0; i--) {
      if (room.messages[i] && room.messages[i].from === 'me') {
        lastPlayerIdx = i;
        break;
      }
    }
    flow.groupReadMaxIdx = lastPlayerIdx;
    flow.groupSpokenSet = {};
    if (lastPlayerIdx < 0 || total === 0) return;

    const current = getMsgReadCount(room.messages[lastPlayerIdx]);
    if (current >= total) {
      if (applyGroupReadFloor(room, current, lastPlayerIdx) && ui.activeRoomId === roomId) {
        updateRoomSurface(false);
      }
      return;
    }

    let elapsed = 0;
    for (let nextCount = current + 1; nextCount <= total; nextCount++) {
      elapsed += (nextCount === current + 1) ? randomBetween(180, 480) : randomBetween(550, 1250);
      (function (k, delayMs) {
        const t = setTimeout(function () {
          if (flow.turnSeq !== mySeq) return;
          if (applyGroupReadFloor(room, k, lastPlayerIdx) && ui.activeRoomId === roomId) {
            updateRoomSurface(false);
          }
        }, delayMs);
        flow.readTimers.push(t);
      })(nextCount, elapsed);
    }
  }

  /* 規則 1：依 ACTIVE / IDLE 狀態決定已讀速度 */
  function scheduleReadReceipt(roomId) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const flow = getFlow(roomId);
    if (!room) return;
    if (room.isGroup) {
      // 群組已讀人數由實際醒著／看群組的成員決定，等 AI 判定 read_by 後再逐一跳動
      flow.readDone = true;
      return;
    }

    flow.readDone = false;

    // 在 IDLE 狀態連傳多則時，保留第一則的已讀計時器，到點一次全部翻成已讀
    if (flow.presence === 'IDLE' && flow.readTimer) {
      return;
    }

    if (flow.readTimer) {
      clearTimeout(flow.readTimer);
      flow.readTimer = null;
    }

    const tp = getTextingProfile(roomId);
    const delay = flow.presence === 'ACTIVE'
      ? randomBetween(80, 220)
      : Math.round(randomBetween(1000, 2600) * tp.readDelayMultiplier);

    flow.readTimer = setTimeout(function () {
      flow.readTimer = null;
      markPlayerMessagesRead(room);
      flow.presence = 'ACTIVE';
      flow.readDone = true;
      resetIdleTimer(roomId);
      if (ui.activeRoomId === roomId) updateRoomSurface(false);
      advanceTurn(roomId, flow.turnSeq);
    }, delay);
  }

  function playBubbleStep(roomId, mySeq, isFirst) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const flow = getFlow(roomId);
    if (!room || flow.turnSeq !== mySeq) return;

    if (!flow.apiResult || !flow.apiResult.bubbles.length) {
      flow.isTyping = false;
      flow.typingCharId = '';
      flow.playingBubbles = false;
      flow.apiResult = null;
      if (ui.view === 'room' && ui.activeRoomId === roomId) updateRoomSurface(true);
      else if (ui.view === 'list') render(false);
      return;
    }

    const next = flow.apiResult.bubbles[0];
    const speakerId = room.isGroup ? (next.senderId || 'char_ashin') : room.id;
    const tp = getTextingProfile(speakerId);

    function runNormalTyping() {
      if (flow.turnSeq !== mySeq) return;
      flow.isTyping = true;
      flow.typingCharId = room.isGroup ? speakerId : '';
      if (room.isGroup) {
        if (!flow.groupSpokenSet) flow.groupSpokenSet = {};
        flow.groupSpokenSet[speakerId] = true;
        ensureGroupBurstReadAtLeast(roomId, Object.keys(flow.groupSpokenSet).length);
      }
      if (ui.activeRoomId === roomId) updateRoomSurface(true);

      const typingMs = calcTypingDuration(speakerId, next.text);
      flow.bubbleTimer = setTimeout(function () {
        flow.bubbleTimer = null;
        if (flow.turnSeq !== mySeq) return;

        const item = flow.apiResult.bubbles.shift();
        if (flow.apiResult.proactive) {
          flow.isTyping = false;
          pushIncomingDmBubble(roomId, item.text, false, true);
          if (flow.apiResult.bubbles.length) playBubbleStep(roomId, mySeq, false);
          else {
            flow.playingBubbles = false;
            flow.apiResult = null;
          }
          return;
        }
        const itemSpeakerId = room.isGroup ? (item.senderId || speakerId) : room.id;
        const replyTs = Date.now();
        const replyTime = formatTimeOf(new Date(replyTs));
        if (room.isGroup) {
          room.messages.push({ from: 'them', senderId: itemSpeakerId, text: item.text, time: replyTime, ts: replyTs });
          room.preview = memberDisplayName(itemSpeakerId) + '：' + item.text;
        } else {
          room.messages.push({ from: 'them', text: item.text, time: replyTime, ts: replyTs });
          room.preview = item.text;
        }
        room.time = replyTime;
        room.lastActivityAt = replyTs;
        if (ui.activeRoomId !== roomId) {
          room.unread = (room.unread || 0) + 1;
        } else {
          room.unread = 0;
        }
        flow.presence = 'ACTIVE';
        resetIdleTimer(roomId);
        saveRooms();

        if (flow.apiResult.bubbles.length > 0) {
          playBubbleStep(roomId, mySeq, false);
        } else {
          flow.isTyping = false;
          flow.typingCharId = '';
          flow.playingBubbles = false;
          flow.apiResult = null;
          if (ui.activeRoomId === roomId) updateRoomSurface(true);
          else if (!ui.activeRoomId) render(false);
          if (flow.pendingCalToast) {
            const toastText = flow.pendingCalToast;
            flow.pendingCalToast = '';
            if (ui.activeRoomId === roomId) showCalendarToast(toastText);
          }
          if (flow.pendingRelSuggest) {
            const sug = flow.pendingRelSuggest;
            flow.pendingRelSuggest = null;
            if (ui.activeRoomId === roomId) showRelationSuggestion(sug);
          }
          if (flow.pendingPrivateDm) {
            const dmPayload = flow.pendingPrivateDm;
            flow.pendingPrivateDm = null;
            scheduleGroupPrivateDm(dmPayload);
          }
          maybeTriggerAutoMemory(roomId);
        }
      }, typingMs);
    }

    function runWithOptionalHesitation() {
      if (flow.turnSeq !== mySeq) return;
      // 規則 3：猶豫停頓（先輸入 1.5～3 秒 → 停下刪掉 1～2 秒 → 再重新輸入送出）
      if (next.hesitate) {
        flow.isTyping = true;
        flow.typingCharId = room.isGroup ? speakerId : '';
        if (ui.activeRoomId === roomId) updateRoomSurface(true);
        const firstTypeMs = randomBetween(1500, 3000);
        flow.bubbleTimer = setTimeout(function () {
          flow.bubbleTimer = null;
          if (flow.turnSeq !== mySeq) return;
          flow.isTyping = false;
          flow.typingCharId = '';
          if (ui.activeRoomId === roomId) updateRoomSurface(false);
          const pauseMs = randomBetween(1000, 2000);
          flow.bubbleTimer = setTimeout(function () {
            flow.bubbleTimer = null;
            runNormalTyping();
          }, pauseMs);
        }, firstTypeMs);
      } else {
        runNormalTyping();
      }
    }

    if (!isFirst) {
      flow.isTyping = false;
      flow.typingCharId = '';
      if (ui.activeRoomId === roomId) updateRoomSurface(true);
      const gap = randomBetween(tp.interBubblePauseMs[0], tp.interBubblePauseMs[1]);
      flow.bubbleTimer = setTimeout(function () {
        flow.bubbleTimer = null;
        runWithOptionalHesitation();
      }, gap);
    } else {
      runWithOptionalHesitation();
    }
  }

  /* 統一協調規則 1（已讀）、規則 2（閱讀與思考停頓）、規則 5（已讀不回）與泡泡播放 */
  function advanceTurn(roomId, mySeq) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const flow = getFlow(roomId);
    if (!room || flow.turnSeq !== mySeq) return;
    if (flow.debouncing) return;
    if (!flow.readDone) return;

    // 規則 5：AI 決定自然結束（已讀不回）
    if (flow.apiResult && flow.apiResult.noReply) {
      if (flow.postReadTimer) {
        clearTimeout(flow.postReadTimer);
        flow.postReadTimer = null;
      }
      flow.isTyping = false;
      flow.typingCharId = '';
      flow.playingBubbles = false;
      flow.batchChars = 0;
      flow.apiResult = null;
      if (ui.activeRoomId === roomId) updateRoomSurface(false);
      if (flow.pendingCalToast) {
        const toastText = flow.pendingCalToast;
        flow.pendingCalToast = '';
        if (ui.activeRoomId === roomId) showCalendarToast(toastText);
      }
      if (flow.pendingRelSuggest) {
        const sug = flow.pendingRelSuggest;
        flow.pendingRelSuggest = null;
        if (ui.activeRoomId === roomId) showRelationSuggestion(sug);
      }
      if (flow.pendingPrivateDm) {
        const dmPayload = flow.pendingPrivateDm;
        flow.pendingPrivateDm = null;
        scheduleGroupPrivateDm(dmPayload);
      }
      maybeTriggerAutoMemory(roomId);
      return;
    }

    // 規則 2：已讀之後先留「閱讀＋思考」空檔，還不顯示正在輸入
    if (!flow.postReadDone) {
      if (!flow.postReadTimer) {
        const gapMs = calcPostReadGap(roomId, flow.batchChars);
        flow.postReadTimer = setTimeout(function () {
          flow.postReadTimer = null;
          if (flow.turnSeq !== mySeq) return;
          flow.postReadDone = true;
          advanceTurn(roomId, mySeq);
        }, gapMs);
      }
      return;
    }

    // 閱讀與思考結束後，若 AI 還在算，私訊先顯示「正在輸入」；群組等知道誰發言再顯示
    if (!flow.apiResult) {
      if (!room.isGroup && !flow.isTyping) {
        flow.isTyping = true;
        if (ui.activeRoomId === roomId) updateRoomSurface(true);
      }
      return;
    }

    if (!flow.playingBubbles) {
      flow.playingBubbles = true;
      flow.batchChars = 0;
      playBubbleStep(roomId, mySeq, true);
    }
  }

  async function dispatchRoomReply(roomId, mySeq) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    const flow = getFlow(roomId);
    if (!room || flow.turnSeq !== mySeq) return;

    flow.debouncing = false;

    if (!isProfileReady(apiState.active)) {
      await loadApiSettings();
      if (flow.turnSeq !== mySeq) return;
    }
    if (!isProfileReady(apiState.active)) {
      flow.isTyping = false;
      flow.typingCharId = '';
      markTrailingPlayerFailed(room);
      ui.errorText = '尚未讀到可用的主線 API 設定，請先在主線（index.html）設定並儲存 API。';
      updateRoomSurface(false);
      return;
    }

    const needProfiles = room.isGroup
      ? Object.keys(MEMBERS).some(function (id) { return !MEMBERS[id].profile; })
      : !MEMBERS[room.id].profile;
    if (needProfiles) {
      await loadChatProfiles();
      if (flow.turnSeq !== mySeq) return;
    }

    // 若已讀已完成，現在就可啟動規則 2 的閱讀與思考空檔
    advanceTurn(roomId, mySeq);

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    flow.abortController = controller;

    try {
      const promptMessages = room.isGroup ? buildGroupMessages(room) : buildChatMessages(room);
      const result = await connection.callLLM(
        promptMessages,
        null,
        null,
        apiState.active,
        controller ? controller.signal : undefined
      );
      if (flow.turnSeq !== mySeq) return;
      flow.abortController = null;

      const parsed = room.isGroup
        ? parseGroupChatResponse(result.content, room)
        : parseChatResponse(result.content, room.id);
      if (!parsed.noReply && !parsed.bubbles.length) {
        throw new Error('AI 沒有回傳可用文字');
      }

      if (room.isGroup) {
        if (parsed.statusUpdates) {
          const nowTs = Date.now();
          Object.keys(parsed.statusUpdates).forEach(function (k) {
            applyMemberStatusUpdate(k, parsed.statusUpdates[k], nowTs);
          });
        }
        scheduleGroupReadTicks(roomId, mySeq, (parsed.readBy || []).length);
      } else if (parsed.statusUpdate) {
        applyMemberStatusUpdate(room.id, parsed.statusUpdate, Date.now());
      }
      if (parsed.calendarAdd) {
        const addedLabel = applyCalendarAddFromChat(parsed.calendarAdd, room.isGroup ? 'all' : room.id);
        if (addedLabel) {
          flow.pendingCalToast = '已記進行事曆：' + addedLabel;
        }
      }
      if (parsed.relationSuggest) {
        const sug = buildRelationSuggestion(parsed.relationSuggest, room);
        if (sug) {
          flow.pendingRelSuggest = sug;
        }
      }
      if (room.isGroup && parsed.privateDm) {
        flow.pendingPrivateDm = parsed.privateDm;
      }

      flow.apiResult = parsed;
      advanceTurn(roomId, mySeq);
    } catch (err) {
      if (flow.turnSeq !== mySeq || (err && err.aborted)) return;
      cancelReplyTimers(flow, false);
      markTrailingPlayerFailed(room);
      ui.errorText = '傳送失敗：' + (err && err.message ? err.message : String(err));
      updateRoomSurface(false);
    }
  }

  function clearFailedFlags(room) {
    if (!room || !Array.isArray(room.messages)) return false;
    let changed = false;
    room.messages.forEach(function (m) {
      if (m && m.failed) {
        delete m.failed;
        changed = true;
      }
    });
    return changed;
  }

  function markTrailingPlayerFailed(room) {
    if (!room || !Array.isArray(room.messages) || !room.messages.length) return;
    let lastMeIdx = -1;
    for (let i = room.messages.length - 1; i >= 0; i--) {
      const m = room.messages[i];
      if (!m || m.from !== 'me') break;
      if (lastMeIdx < 0) lastMeIdx = i;
      m.read = false;
      if (room.isGroup) {
        m.readCount = 0;
        m.readText = '';
      }
      delete m.failed;
    }
    if (lastMeIdx >= 0) {
      room.messages[lastMeIdx].failed = true;
      saveRooms();
    }
  }

  function retryLastFailedSend(roomId) {
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    if (!room) return;
    const flow = getFlow(roomId);
    cancelReplyTimers(flow, false);
    clearFailedFlags(room);
    ui.errorText = '';
    let chars = 0;
    for (let i = room.messages.length - 1; i >= 0; i--) {
      const m = room.messages[i];
      if (!m || m.from !== 'me') break;
      chars += String(m.text || '').length;
    }
    flow.batchChars = chars;
    saveRooms();
    updateRoomSurface(true);
    scheduleReadReceipt(roomId);
    const mySeq = ++flow.turnSeq;
    flow.debouncing = false;
    dispatchRoomReply(roomId, mySeq);
  }

  function scheduleDebouncedDispatch(roomId) {
    const flow = getFlow(roomId);
    if (flow.debounceTimer) {
      clearTimeout(flow.debounceTimer);
      flow.debounceTimer = null;
    }
    const mySeq = ++flow.turnSeq;
    flow.debouncing = true;
    flow.debounceTimer = setTimeout(function () {
      flow.debounceTimer = null;
      dispatchRoomReply(roomId, mySeq);
    }, DEBOUNCE_MS);
  }

  function sendCurrentMessage() {
    const roomId = ui.activeRoomId;
    const room = ROOMS.find(function (r) { return r.id === roomId; });
    if (!room) return;

    const text = String(ui.drafts[roomId] || '').trim();
    if (!text) return;

    ui.errorText = '';
    ui.menuOpen = false;

    // 軟中斷：停掉舊的回覆與剩餘泡泡，但依規則 1 保留 IDLE 狀態中的已讀計時器
    const flow = getFlow(roomId);
    cancelReplyTimers(flow, true);
    clearFailedFlags(room);

    const nowTs = Date.now();
    const nowText = formatTimeOf(new Date(nowTs));
    const replyPayload = (ui.replyTo && ui.replyTo.roomId === roomId)
      ? { msgIdx: ui.replyTo.msgIdx, senderName: ui.replyTo.senderName, text: ui.replyTo.text }
      : null;
    if (room.isGroup) {
      const mObj = { from: 'me', text: text, time: nowText, ts: nowTs, readCount: 0, readText: '' };
      if (replyPayload) mObj.replyTo = replyPayload;
      room.messages.push(mObj);
    } else {
      const mObj = { from: 'me', text: text, time: nowText, ts: nowTs, read: false };
      if (replyPayload) mObj.replyTo = replyPayload;
      room.messages.push(mObj);
    }
    ui.replyTo = null;
    ui.selectedMsg = null;
    room.preview = text;
    room.time = nowText;
    room.lastActivityAt = nowTs;
    room.unread = 0;
    ui.drafts[roomId] = '';
    flow.batchChars += text.length;
    if (flow.presence === 'ACTIVE') resetIdleTimer(roomId);
    saveRooms();

    const input = document.getElementById('chat-input');
    if (input) input.value = '';
    const sendBtn = document.getElementById('chat-send-btn');
    if (sendBtn) sendBtn.disabled = true;

    updateRoomSurface(true);
    scheduleReadReceipt(roomId);
    scheduleDebouncedDispatch(roomId);
    if (input) input.focus();
  }

  function resetRoom(roomId) {
    const idx = ROOMS.findIndex(function (r) { return r.id === roomId; });
    const def = DEFAULT_ROOMS.find(function (r) { return r.id === roomId; });
    if (idx < 0 || !def) return;
    const flow = getFlow(roomId);
    flow.turnSeq += 1;
    cancelReplyTimers(flow, true);
    if (flow.readTimer) { clearTimeout(flow.readTimer); flow.readTimer = null; }
    if (flow.idleTimer) { clearTimeout(flow.idleTimer); flow.idleTimer = null; }
    flow.presence = 'IDLE';
    flow.batchChars = 0;
    flow.readDone = true;
    ROOMS[idx] = cloneData(def);
    ROOMS[idx].unread = 0;
    const mem = getRoomMemory(roomId);
    mem.summarizedCount = ROOMS[idx].messages.length;
    saveChatMemory();
    ui.menuOpen = false;
    ui.menuPage = 'main';
    ui.confirmClearMem = false;
    ui.errorText = '';
    saveRooms();
    render(true);
  }

  async function resetAllChatData() {
    setProactiveDm(false);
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
        localStorage.removeItem(ATTEMPTS_KEY);
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        localStorage.removeItem(MEMORY_STORAGE_KEY);
        localStorage.removeItem(STATUS_STORAGE_KEY);
        localStorage.removeItem(CALENDAR_STORAGE_KEY);
      }
    } catch (e) { /* ignore */ }
    ROOMS.splice.apply(ROOMS, [0, ROOMS.length].concat(cloneData(DEFAULT_ROOMS)));
    playerProfile = defaultPlayerProfile();
    chatMemory = loadChatMemory();
    memberStatusStore = loadMemberStatusStore();
    calendarEvents = loadCalendarEvents();
    ui.confirmResetAll = false;
    ui.confirmClearMem = false;
    ui.menuOpen = false;
    ui.menuPage = 'main';
    ui.activeRoomId = '';
    ui.errorText = '';
    ui.relSuggest = null;
    ui.relCustomOpen = {};
    clearCalendarToast(true);
    await loadChatProfiles();
    await loadApiSettings();
    await loadSharedWorldbooks();
    ui.view = 'list';
    render(false);
  }

  window.addEventListener('focus', function () {
    loadApiSettings();
    loadChatProfiles();
  });

  document.addEventListener('input', function (e) {
    if (!e.target) return;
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
    const sendBtn = document.getElementById('chat-send-btn');
    if (sendBtn) {
      sendBtn.disabled = !e.target.value.trim();
    }
    // 玩家正在連打下一句時，延長送出 API 的等待時間
    const flow = getFlow(roomId);
    if (flow.debouncing && e.target.value.trim()) {
      scheduleDebouncedDispatch(roomId);
    }
  });

  document.addEventListener('change', function (e) {
    if (!e.target || !e.target.dataset) return;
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
    if (!e.target) return;
    if (e.target.id === 'chat-room-search-input') {
      if (e.key === 'Escape') {
        e.preventDefault();
        ui.roomSearchOpen = false;
        ui.roomSearchQuery = '';
        ui.roomSearchMatchIdx = 0;
        render(false);
      } else if (e.key === 'Enter' && !e.isComposing) {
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
    if (e.target.id !== 'chat-input') return;
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      sendCurrentMessage();
    }
  });

  function selectRoomBubble(bubbleEl) {
    if (!bubbleEl || ui.view !== 'room' || !ui.activeRoomId) return;
    const idx = Number(bubbleEl.dataset.bubbleIdx);
    if (!isFinite(idx) || idx < 0) return;
    if (ui.selectedMsg && ui.selectedMsg.roomId === ui.activeRoomId && ui.selectedMsg.msgIdx === idx) {
      ui.selectedMsg = null;
    } else {
      ui.selectedMsg = { roomId: ui.activeRoomId, msgIdx: idx };
    }
    updateRoomOverlays();
  }

  let longPressTimer = null;
  let longPressTriggered = false;
  document.addEventListener('touchstart', function (e) {
    const bubble = e.target && e.target.closest ? e.target.closest('.line-bubble[data-bubble-idx]') : null;
    if (!bubble || e.target.closest('.line-bubble-quote')) return;
    longPressTriggered = false;
    if (longPressTimer) clearTimeout(longPressTimer);
    longPressTimer = setTimeout(function () {
      longPressTriggered = true;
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
    const bubble = e.target && e.target.closest ? e.target.closest('.line-bubble[data-bubble-idx]') : null;
    if (!bubble || e.target.closest('.line-bubble-quote')) return;
    e.preventDefault();
    ui.selectedMsg = { roomId: ui.activeRoomId, msgIdx: Number(bubble.dataset.bubbleIdx) };
    updateRoomOverlays();
  });

  document.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) {
      const bubble = e.target.closest('.line-bubble[data-bubble-idx]');
      if (bubble && ui.view === 'room') {
        if (longPressTriggered) {
          longPressTriggered = false;
          return;
        }
        const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
        if (!sel) selectRoomBubble(bubble);
        return;
      }
      if (ui.selectedMsg && !e.target.closest('.line-bubble-popover')) {
        ui.selectedMsg = null;
        updateRoomOverlays();
      }
      if (ui.memMenuKey && !e.target.closest('.line-mem-more-wrap')) {
        ui.memMenuKey = '';
        render(false);
      }
      return;
    }
    const act = btn.dataset.act;
    if (act === 'open-room' || act === 'open-room-at') {
      const id = btn.dataset.id || '';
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
      ui.quickMem = null;
      const room = ROOMS.find(function (r) { return r.id === id; });
      if (room && room.unread) {
        room.unread = 0;
        saveRooms();
      }
      loadChatProfiles();
      loadApiSettings();
      if (act === 'open-room-at' && isFinite(targetIdx) && targetIdx >= 0) {
        render(false);
        setTimeout(function () { scrollToMessageIndex(targetIdx, true); }, 40);
      } else {
        render(true);
      }
      if (room) maybeTriggerAutoMemory(room.id);
    } else if (act === 'open-dm-notify') {
      const id = btn.dataset.id || '';
      dismissDmNotification(true);
      if (id && MEMBERS[id]) {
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
      updateRoomOverlays();
    } else if (act === 'start-reply') {
      const room = ROOMS.find(function (r) { return r.id === ui.activeRoomId; });
      if (room && ui.selectedMsg && ui.selectedMsg.roomId === room.id) {
        const msg = room.messages && room.messages[ui.selectedMsg.msgIdx];
        if (msg) {
          ui.replyTo = {
            roomId: room.id,
            msgIdx: ui.selectedMsg.msgIdx,
            senderName: getMessageSenderLabel(room, msg),
            text: trimQuoteSnippet(msg.text, 60)
          };
        }
      }
      ui.selectedMsg = null;
      updateRoomOverlays();
      const input = document.getElementById('chat-input');
      if (input) input.focus();
    } else if (act === 'cancel-reply') {
      ui.replyTo = null;
      updateRoomOverlays();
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
            list.unshift({ id: makeMemoryId('mi'), text: text, date: date, whoKnows: who });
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
    } else if (act === 'simulate-initiative') {
      simulateDm();
    } else if (act === 'test-proactive-dm') {
      checkProactiveDm(document.getElementById('dm-test-member').value);
    } else if (act === 'toggle-proactive-dm') {
      setProactiveDm(!nextProactiveTime());
      render(false);
      document.querySelector('[data-act="toggle-proactive-dm"]').focus({ preventScroll: true });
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
      ui.quickMem = null;
      render(false);
    } else if (act === 'toggle-theme') {
      ui.lightTheme = !ui.lightTheme;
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
    } else if (act === 'dismiss-error') {
      ui.errorText = '';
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
      const editTarget = ui.view === 'calendar' ? ui.calEdit : (isQuickMem ? ui.quickMem : ui.memEdit);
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
              list.unshift({ id: makeMemoryId('mi'), text: text, date: date, whoKnows: who });
            } else {
              const target = list.find(function (x) { return x && x.id === ui.memEdit.id; });
              if (target) {
                target.text = text;
                target.date = formatShortDate(new Date());
                target.whoKnows = who;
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
    } else if (act === 'close-menu') {
      ui.menuOpen = false;
      ui.menuPage = 'main';
      ui.confirmClearMem = false;
      render(false);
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
      resetRoom(ui.activeRoomId);
    }
  });

  // 每 30 秒靜默刷新一次狀態列與私訊標題狀態，讓「在線（3 分鐘）」到期後會自然切回日常活動
  setInterval(function () {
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

  loadApiSettings();
  loadChatProfiles();
  loadSharedWorldbooks();
  window.addEventListener('focus', function () { loadSharedWorldbooks(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) cancelProactiveDm();
    if (!document.hidden) loadSharedWorldbooks();
  });
  setInterval(checkProactiveDm, 30000);
  render(false);
})();
