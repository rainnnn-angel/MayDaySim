(function () {
  const CHAT_STORAGE_KEY = 'mayday_sim_chat_v1';
  const PROFILE_STORAGE_KEY = 'mayday_sim_chat_profile_v1';
  const MEMORY_STORAGE_KEY = 'mayday_sim_chat_memory_v1';
  const MAX_HISTORY_MESSAGES = 24;
  const MAX_DAILY_CONTEXT_MESSAGES = 60;
  const MIN_TAIL_CONTEXT_MESSAGES = 6;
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
        { start: 5, end: 12, state: 'sleeping', hint: '平常這段時間多半還在睡，如果現在回訊會偏迷糊、話短，帶一點剛醒或沒睡飽的倦意。' },
        { start: 12, end: 16, state: 'waking', hint: '剛起床不久或慢慢開機中，步調還偏慢、有點懶洋洋的。' },
        { start: 16, end: 22, state: 'active', hint: '清醒活動中，可能在處理公事、練團、錄音或自己待著。' },
        { start: 22, end: 5, state: 'active', hint: '深夜是你最清醒活躍的時段，常在寫詞、錄音、滑手機或找人聊天。' }
      ]
    },
    char_monster: {
      name: '怪獸',
      fullName: '溫尚翊（怪獸）',
      avatar: 'assets/chat/monster.jpg',
      texting: {
        typingSpeedMsPerChar: 28,
        minTypingMs: 500,
        maxTypingMs: 3600,
        readDelayMultiplier: 0.85,
        thinkingDelayMultiplier: 0.85,
        interBubblePauseMs: [320, 720],
        burstStyle: 'short_rapid',
        burstHint: '一句一則、節奏俐落直接（兩三個字也會單獨發，純文字不帶表情符號）'
      },
      rhythm: [
        { start: 3, end: 10, state: 'sleeping', hint: '平常這段時間多半在睡覺補眠，如果現在回訊會帶點剛醒、簡短的語氣。' },
        { start: 10, end: 13, state: 'waking', hint: '剛醒不久、喝黑咖啡開機中，步調比較隨興。' },
        { start: 13, end: 22, state: 'active', hint: '白天到傍晚多半醒著，可能在練團、調器材、處理團務或出門辦事。' },
        { start: 22, end: 3, state: 'active', hint: '晚上到深夜精神還不錯，常在練吉他、錄音、找宵夜或跟人閒聊。' }
      ]
    },
    char_stone: {
      name: '石頭',
      fullName: '石錦航（石頭）',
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
        { start: 1, end: 8, state: 'sleeping', hint: '平常這段時間多半在休息睡覺，如果現在回訊會安靜簡短、帶點睡意。' },
        { start: 8, end: 12, state: 'active', hint: '早晨到中午多半已醒著，步調從容安靜。' },
        { start: 12, end: 22, state: 'active', hint: '白天到晚上正常活動中，可能在散步、看書、練琴或忙自己的事。' },
        { start: 22, end: 1, state: 'winding_down', hint: '深夜準備收心休息，語氣比平常更沉靜柔和。' }
      ]
    },
    char_masa: {
      name: '瑪莎',
      fullName: '蔡昇晏（瑪莎）',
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
        { start: 2, end: 10, state: 'sleeping', hint: '平常這段時間多半還在睡，如果現在回訊會比較簡短、帶點沒睡飽的懶散。' },
        { start: 10, end: 13, state: 'waking', hint: '剛醒不久、慢節奏開機中，還在醒腦。' },
        { start: 13, end: 20, state: 'active', hint: '下午到傍晚醒著，可能在聽音樂、看書、喝咖啡、忙製作或獨處。' },
        { start: 20, end: 2, state: 'active', hint: '晚上到深夜頭腦最清醒、反應最快，適合聊天或互虧。' }
      ]
    },
    char_ming: {
      name: '冠佑',
      fullName: '劉冠佑（冠佑）',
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
        { start: 0.5, end: 7.5, state: 'sleeping', hint: '平常這段時間已經睡了，如果現在回訊會帶點被吵醒或迷糊的語氣。' },
        { start: 7.5, end: 12, state: 'active', hint: '早上作息規律，通常已經起床開始一天的日常。' },
        { start: 12, end: 21.5, state: 'active', hint: '白天到晚上正常活動中，可能在忙日常瑣事、陪家人或準備團務。' },
        { start: 21.5, end: 0.5, state: 'winding_down', hint: '晚間準備收尾休息、快睡覺了，語氣溫和家常。' }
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
      time: '20:30',
      lastActivityAt: 6,
      unread: 3,
      preview: '瑪莎：等一下練完團要不要去吃宵夜？',
      messages: [
        { from: 'them', senderId: 'char_monster', text: '大家今天九點準時在大雞腿集合喔', time: '20:24' },
        { from: 'them', senderId: 'char_stone', text: '我已經在路上了，順路買了飲料。', time: '20:25' },
        { from: 'me', text: '好～我再十分鐘就到！', time: '20:26', readText: '已讀 5' },
        { from: 'them', senderId: 'char_ashin', text: '先幫我留一杯無糖的，謝謝石頭', time: '20:27' },
        { from: 'them', senderId: 'char_ming', text: '大家路上小心，外面好像開始飄雨了', time: '20:29' },
        { from: 'them', senderId: 'char_masa', text: '等一下練完團要不要去吃宵夜？', time: '20:30' }
      ]
    },
    {
      id: 'char_ashin',
      time: '20:23',
      lastActivityAt: 5,
      unread: 2,
      preview: '明天練團前要不要順便買杯咖啡？',
      messages: [
        { from: 'them', text: '剛剛才從錄音室出來', time: '20:21' },
        { from: 'them', text: '台北今晚風有點涼，你回家了嗎？', time: '20:21' },
        { from: 'me', text: '剛到家！你今天又待到這麼晚喔', time: '20:22', read: true },
        { from: 'them', text: '還好啦，只是把副歌的詞再修了一句', time: '20:23' },
        { from: 'them', text: '明天練團前要不要順便買杯咖啡？', time: '20:23' }
      ]
    },
    {
      id: 'char_monster',
      time: '19:48',
      lastActivityAt: 4,
      unread: 1,
      preview: '新買的效果器聲音超猛，下次彈給你聽',
      messages: [
        { from: 'them', text: '剛調完音箱', time: '19:46' },
        { from: 'me', text: '聽起來心情很好欸', time: '19:47', read: true },
        { from: 'them', text: '新買的效果器聲音超猛，下次彈給你聽', time: '19:48' }
      ]
    },
    {
      id: 'char_stone',
      time: '18:10',
      lastActivityAt: 3,
      unread: 0,
      preview: '這張夕陽的光線很漂亮，分享給你。',
      messages: [
        { from: 'them', text: '剛剛在河堤邊散步，天空剛好變橘紅色。', time: '18:08' },
        { from: 'me', text: '好羨慕，我剛剛還在忙沒看到', time: '18:09', read: true },
        { from: 'them', text: '這張夕陽的光線很漂亮，分享給你。', time: '18:10' }
      ]
    },
    {
      id: 'char_masa',
      time: '昨天',
      lastActivityAt: 2,
      unread: 0,
      preview: '那家咖啡店真的不錯，下次再一起去',
      messages: [
        { from: 'them', text: '你上次說的那張黑膠我找到了', time: '21:14' },
        { from: 'me', text: '真的假的！在哪裡找到的', time: '21:15', read: true },
        { from: 'them', text: '那家咖啡店真的不錯，下次再一起去', time: '21:16' }
      ]
    },
    {
      id: 'char_ming',
      time: '昨天',
      lastActivityAt: 1,
      unread: 0,
      preview: '早點休息，別太晚睡囉',
      messages: [
        { from: 'them', text: '今天練團辛苦了，回家路上小心', time: '22:05' },
        { from: 'me', text: '好～冠佑哥也辛苦了！', time: '22:06', read: true },
        { from: 'them', text: '早點休息，別太晚睡囉', time: '22:07' }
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
    view: 'list', // 'list' | 'room' | 'room-memory' | 'all-memory' | 'profile-menu' | 'profile-detail'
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
    memEdit: null   // { section, roomId, id, text, date, whoKnows, isNew }
  };

  const DEFAULT_RELATION_STATUS = '好朋友';
  const RELATION_PRESETS = ['好朋友', '損友', '曖昧中', '交往中', '工作夥伴', '剛認識'];

  function defaultMemberRelation() {
    return { remark: '', nickname: '', relation: DEFAULT_RELATION_STATUS, note: '' };
  }

  function defaultGroupSetting() {
    return { name: '', avatar: '', note: '' };
  }

  function defaultPlayerProfile() {
    return {
      name: '',
      age: '',
      job: '',
      bio: '',
      avatar: '',
      cover: '',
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
      base.job = typeof saved.job === 'string' ? saved.job : '';
      base.bio = typeof saved.bio === 'string' ? saved.bio : '';
      base.avatar = typeof saved.avatar === 'string' ? saved.avatar : '';
      base.cover = typeof saved.cover === 'string' ? saved.cover : '';
      base._updatedAt = Number(saved._updatedAt) || 0;
      if (saved.relations && typeof saved.relations === 'object') {
        Object.keys(base.relations).forEach(function (id) {
          const r = saved.relations[id];
          if (r && typeof r === 'object') {
            base.relations[id] = {
              remark: typeof r.remark === 'string' ? r.remark : '',
              nickname: typeof r.nickname === 'string' ? r.nickname : '',
              relation: typeof r.relation === 'string' && r.relation.trim() ? r.relation : DEFAULT_RELATION_STATUS,
              note: typeof r.note === 'string' ? r.note : ''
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

  function formatFullNow() {
    const d = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
      weekdays[d.getDay()] + ' ' + formatTimeOf(d);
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

  function formatMsgPromptStamp(msg, nowMs) {
    if (isRealTs(msg && msg.ts)) {
      const d = new Date(msg.ts);
      const hm = formatTimeOf(d);
      const diff = dayDiffBetween(msg.ts, nowMs);
      if (diff === 0) return hm;
      if (diff === 1) return '昨天 ' + hm;
      if (d.getFullYear() === new Date(nowMs).getFullYear()) {
        return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
      }
      return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
    }
    return (msg && msg.time) ? String(msg.time) : '';
  }

  function formatElapsedGap(prevTs, nowMs) {
    if (!isRealTs(prevTs)) return '';
    const diffMs = Math.max(0, nowMs - prevTs);
    const mins = Math.floor(diffMs / 60000);
    if (mins < 3) return '剛才（正在連續聊天）';
    if (mins < 60) return '約 ' + mins + ' 分鐘前';
    const hours = Math.round(diffMs / 3600000);
    const days = dayDiffBetween(prevTs, nowMs);
    if (days === 0) return '約 ' + hours + ' 小時前';
    if (days === 1) return '昨天（約 ' + hours + ' 小時前）';
    return '相隔 ' + days + ' 天';
  }

  function getCurrentRhythm(charId, dateObj) {
    const slots = MEMBERS[charId] && MEMBERS[charId].rhythm;
    if (!Array.isArray(slots) || !slots.length) return null;
    const d = dateObj || new Date();
    const hour = d.getHours() + d.getMinutes() / 60;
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

  function buildChatSystemPrompt(charId, room) {
    const m = MEMBERS[charId];
    const tp = getTextingProfile(charId);
    const profile = (m && m.profile) || {};
    const profileLines = cards.chat.map(function (field) {
      const val = String(profile[field.key] || '').trim();
      return val ? '【' + field.label + '】\n' + val : '';
    }).filter(Boolean).join('\n\n');

    const playerLines = [];
    if (playerProfile.name.trim()) playerLines.push('名字／暱稱：' + playerProfile.name.trim());
    if (playerProfile.age.trim()) playerLines.push('年齡：' + playerProfile.age.trim());
    if (playerProfile.job.trim()) playerLines.push('職業：' + playerProfile.job.trim());
    if (playerProfile.bio.trim()) playerLines.push('簡介：' + playerProfile.bio.trim());
    const rel = (playerProfile.relations && playerProfile.relations[charId]) || defaultMemberRelation();
    const relStatus = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
    if (rel.nickname && rel.nickname.trim()) playerLines.push('你私下對對方的稱呼：' + rel.nickname.trim());
    playerLines.push('你們目前的關係：' + relStatus);
    if (rel.note && rel.note.trim()) playerLines.push('這間聊天室的補充設定：' + rel.note.trim());

    const nowMs = Date.now();
    const lastTs = getLastConversationTs(room);
    const gapText = formatElapsedGap(lastTs, nowMs);
    const rhythm = getCurrentRhythm(charId, new Date(nowMs));
    const timeLines = [
      '現在時間：' + formatFullNow()
    ];
    if (gapText) {
      timeLines.push('距離上次對話：' + gapText);
    }
    if (rhythm && rhythm.hint) {
      timeLines.push('此刻常見作息（軟參考）：' + rhythm.hint);
      timeLines.push('- 重要例外：只要玩家正在深聊、心情很差、難過、遇到大事或明顯需要陪伴，立刻放下上述作息與睏意，完全清醒並專心陪對方說完（例如玩家一早很難過想找你說話時，不要迷糊敷衍或裝沒睡醒）；若對話中已說好你在做別的事，也以對話為準。');
    }
    timeLines.push('- 對話紀錄中的 [時間] 只供你掌握經過多久，回覆時不要輸出時間戳。');
    timeLines.push('- 若距離上次對話隔了很久（幾小時或幾天），不要質問、責怪或把它當成問題（不要說「你為什麼不理我」「怎麼都不回我」，也不要假設對方在生氣或故意冷落）；可以照你的個性自然順口提一下隔了一陣子、想對方，或隨口問最近在忙什麼，不帶壓力。');

    return [
      '你是五月天的' + (m ? m.fullName : charId) + '，現在正在用手機通訊軟體（像 LINE）跟玩家一對一私訊。',
      '',
      '【聊天規則】',
      '- 使用自然的台灣繁體中文口語回訊，像真的在用手機打字聊天。',
      '- 不要寫小說旁白、場景描寫、動作描寫或第三人稱敘述，只輸出你傳給對方的訊息文字。',
      '- 你的傳訊節奏風格（' + tp.burstStyle + '）：' + tp.burstHint + '。',
      '- 若要回覆比較長或詳細的內容，偶爾可以先用 1～3 個字的短反應當第一則泡泡（例如「等一下」「真的假的」「我想一下」），再接主要內容。',
      '- 不要在訊息前面加上名字（例如「阿信：」）、引號或時間戳。',
      '- 延續目前的對話脈絡與自然熟悉感，話說完就停，不必每次都硬拋問題。',
      '',
      '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
      '{"no_reply":false,"messages":[{"text":"第一則訊息","hesitate":false},{"text":"第二則訊息","hesitate":false}]}',
      '- 若對話已自然結束（例如互道晚安、單純「好喔／嗯嗯」不需要再接話），可回傳 {"no_reply":true,"messages":[]}，代表只已讀不回。',
      '- 只有在情緒較重、尷尬、認真或猶豫該怎麼說的時刻，才把其中一則（每次回覆最多一則）的 "hesitate" 設為 true；平常一律 false。',
      '',
      '【時間脈絡】',
      timeLines.join('\n'),
      '',
      playerLines.length ? '【對方（玩家）資料與你們的關係】\n' + playerLines.join('\n') : '',
      '',
      (function () {
        const memText = formatMemoryForPrompt(charId);
        if (!memText) return '';
        return '【你們的長期記憶（僅存在這間私訊，你自然記得這些事）】\n' +
          memText + '\n' +
          '- 這些是你私下跟對方聊過、自然記得的事；聊到相關話題時可以自然帶出或關心，不要刻意背誦或硬提。';
      })(),
      '',
      profileLines ? '【你的角色設定】\n' + profileLines : ''
    ].filter(Boolean).join('\n');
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

  function buildChatMessages(room) {
    const nowMs = Date.now();
    const recent = getPersonalContextMessages(room, nowMs);
    const msgs = [{ role: 'system', content: buildChatSystemPrompt(room.id, room) }];
    let lastTsInTurn = 0;

    recent.forEach(function (item) {
      const text = String(item && item.text || '').trim();
      if (!text) return;
      const role = item.from === 'me' ? 'user' : 'assistant';
      const stamp = formatMsgPromptStamp(item, nowMs);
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

    return msgs;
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
  function parseChatResponse(rawText, charId) {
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

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      if (parsed.no_reply === true) {
        return { noReply: true, bubbles: [] };
      }
      if (Array.isArray(parsed.messages)) {
        if (parsed.messages.length === 0) {
          return { noReply: true, bubbles: [] };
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
          return { noReply: false, bubbles: capBubbles(bubbles) };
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

  function buildGroupSystemPrompt(room) {
    const memberIds = (room && Array.isArray(room.memberIds) && room.memberIds.length)
      ? room.memberIds
      : Object.keys(MEMBERS);
    const nowMs = Date.now();
    const nowDate = new Date(nowMs);
    const lastTs = getLastConversationTs(room);
    const gapText = formatElapsedGap(lastTs, nowMs);
    const gs = getGroupSettings(room.id);
    const activeIds = getRecentGroupSpeakers(room, nowMs, 15 * 60000);
    const activeNames = activeIds.map(function (id) { return MEMBERS[id].name + '（' + id + '）'; });

    const relSummary = memberIds.map(function (id) {
      const m = MEMBERS[id];
      const rel = (playerProfile.relations && playerProfile.relations[id]) || defaultMemberRelation();
      const status = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
      return m ? (m.name + '：' + status) : '';
    }).filter(Boolean).join('｜');

    const playerLines = [];
    if (playerProfile.name.trim()) playerLines.push('玩家名字／暱稱：' + playerProfile.name.trim());
    if (playerProfile.age.trim()) playerLines.push('年齡：' + playerProfile.age.trim());
    if (playerProfile.job.trim()) playerLines.push('職業：' + playerProfile.job.trim());
    if (playerProfile.bio.trim()) playerLines.push('簡介：' + playerProfile.bio.trim());
    if (gs.note && gs.note.trim()) playerLines.push('群組補充設定：' + gs.note.trim());
    if (relSummary) {
      playerLines.push('各成員私下與玩家的關係（僅當事人自己知道）：' + relSummary);
      playerLines.push('- 關注度規則：與玩家有特別或親密關係（例如交往中、曖昧中）的成員，即使平常在群組裡不算多話，也會更常留意玩家、較頻繁地回覆或順手照顧玩家。');
      playerLines.push('- 保密規則：除非群組補充設定有寫明大家都知道，或玩家自己在群裡提起，否則該成員在團員面前維持自然互動、不主動說破私下感情或叫私密暱稱，其他團員也預設不知情。');
    }

    const rhythmLines = memberIds.map(function (id) {
      const m = MEMBERS[id];
      const r = getCurrentRhythm(id, nowDate);
      if (!m || !r) return '';
      const inChat = activeIds.indexOf(id) >= 0;
      return '- ' + m.name + '（' + id + '）：【' + rhythmStateLabel(r.state) + (inChat ? '・剛才在群組裡' : '') + '】' + r.hint;
    }).filter(Boolean);

    const memberBriefs = memberIds.map(function (id) {
      const m = MEMBERS[id];
      if (!m) return '';
      const p = m.profile || {};
      const parts = [];
      if (p.personality) parts.push('性格：' + trimSnippet(p.personality, 150));
      if (p.speech) parts.push('說話：' + trimSnippet(p.speech, 140));
      if (p.messageStyle) parts.push('打字：' + trimSnippet(p.messageStyle, 140));
      if (p.typing) parts.push('群聊習慣：' + trimSnippet(p.typing, 150));
      if (!p.messageStyle && !p.typing && m.texting && m.texting.burstHint) {
        parts.push('打字節奏：' + m.texting.burstHint);
      }
      return '【' + m.fullName + '（id: ' + id + '）】\n' + parts.join('\n');
    }).filter(Boolean).join('\n\n');

    const timeLines = [
      '現在時間：' + formatFullNow()
    ];
    if (gapText) {
      timeLines.push('距離上次對話：' + gapText);
    }
    timeLines.push('- 對話紀錄中的 [時間] 只供掌握經過多久，回覆時不要輸出時間戳。');
    timeLines.push('- 若隔了很久才有人說話，不要質問或責怪玩家為什麼不回，自然接話即可。');

    return [
      '你要同時扮演五月天五位成員（阿信 char_ashin、怪獸 char_monster、石頭 char_stone、瑪莎 char_masa、冠佑 char_ming），與玩家在六人群組「' + groupDisplayTitle(room) + '」用手機通訊軟體聊天。',
      '',
      '【群組聊天規則】',
      '- 使用自然的台灣繁體中文口語回訊，像真的在六人群組用手機打字，不要寫小說旁白、動作描寫或第三人稱敘述。',
      '- 不要每個人都排隊輪流講一句！依話題、個性與此刻作息，自然決定誰有看到（read_by）以及誰會回話：',
      '  - 一般情況由 2～4 位有醒著的成員互動（共約 3～6 則泡泡），團員之間可以互相接話、吐槽、補刀；如果玩家直接點名某人，可由 1～2 人回覆。',
      '  - 有人可以「已讀不回」（出現在 read_by，但不放進 messages）；絕對不要把「(已讀)」「（已讀）」「已讀不回」當成訊息文字發出來！也有人可以完全沒看訊息（不出現在 read_by）。',
      '- 每則訊息 text 裡不要加上名字前綴（例如「阿信：」）、引號或時間戳，講者寫在 sender 欄位就好。',
      '- 預設把玩家當成團員熟悉的朋友／圈內人；各成員可依自己的私下關係調整對玩家的關注度，但預設不洩漏私訊秘密或感情狀態。',
      '',
      '【此刻五人作息狀態與在線連貫性（群組強規則）】',
      rhythmLines.join('\n'),
      activeNames.length ? '- 目前正在這段對話裡的成員：' + activeNames.join('、') + '。' : '',
      '- 在線連貫性（非常重要）：剛才已經在群組裡聊天的人，除非他剛剛自己說要去睡或先去忙了，否則不會突然憑空消失——就算這次他選擇不接話，也應該仍在 read_by 裡（代表他有看到訊息）。',
      '- 不隨便冒出：標記為【睡覺中】或【準備休息】且「剛才不在群組裡」的成員，不要無故突然跳出來插話或道晚安（既不放進 read_by 也不發言）；只有被直接點名，或玩家正在深聊、心情很差、難過、遇到急事明顯需要大家陪伴時，才放下作息出來回訊。',
      '- 若對話已自然結束（例如互道晚安、大家各自去忙），可回傳 no_reply: true（read_by 仍填入有看到的人，messages 留空陣列）。若此刻幾乎沒人醒著且不是急事，read_by 甚至可以是空的 []。',
      '',
      '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
      '{"no_reply":false,"read_by":["char_monster","char_masa","char_ashin"],"messages":[{"sender":"char_monster","text":"第一則訊息","hesitate":false},{"sender":"char_masa","text":"第二則訊息","hesitate":false}]}',
      '- sender 與 read_by 必須使用成員 id：char_ashin / char_monster / char_stone / char_masa / char_ming。',
      '- 只有在情緒較重或猶豫時才把單一則訊息的 hesitate 設為 true，平常一律 false。',
      '',
      '【時間脈絡】',
      timeLines.join('\n'),
      '',
      playerLines.length ? '【玩家與群組設定】\n' + playerLines.join('\n') : '',
      '',
      (function () {
        const gMem = formatGroupMemoryForPrompt(room.id);
        if (!gMem) return '';
        return '【群組長期記憶（全員都知道的事，請自然記住；切勿提及未在此出現的私訊秘密）】\n' + gMem;
      })(),
      '',
      '【五位成員群聊設定】',
      memberBriefs
    ].filter(Boolean).join('\n');
  }

  function buildGroupMessages(room) {
    const nowMs = Date.now();
    const recent = getPersonalContextMessages(room, nowMs);
    const msgs = [{ role: 'system', content: buildGroupSystemPrompt(room) }];
    let lastTsInTurn = 0;

    recent.forEach(function (item) {
      const text = String(item && item.text || '').trim();
      if (!text) return;
      const role = item.from === 'me' ? 'user' : 'assistant';
      const stamp = formatMsgPromptStamp(item, nowMs);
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

    return msgs;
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
      if (Array.isArray(parsed.read_by)) {
        parsed.read_by.forEach(addReader);
      }
      if (parsed.no_reply === true) {
        return { noReply: true, readBy: Object.keys(readBySet), bubbles: [] };
      }
      if (Array.isArray(parsed.messages)) {
        if (parsed.messages.length === 0) {
          return { noReply: true, readBy: Object.keys(readBySet), bubbles: [] };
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
            bubbles: bubbles.slice(0, MAX_GROUP_REPLY_BUBBLES)
          };
        }
        return { noReply: true, readBy: Object.keys(readBySet), bubbles: [] };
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

  function renderList() {
    const sortedRooms = ROOMS.slice().sort(function (a, b) {
      return (Number(b.lastActivityAt) || 0) - (Number(a.lastActivityAt) || 0);
    });
    const rowsHTML = sortedRooms.map(function (room) {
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

    return '<main class="main chat-page line-chat-shell line-chat-shell--list" id="main">' +
      '<header class="line-topbar line-topbar--list">' +
        '<div class="line-topbar-left">' +
          '<h1 class="line-list-title">聊天</h1>' +
        '</div>' +
        '<div class="line-topbar-right">' +
          '<button class="line-theme-pill" type="button" data-act="toggle-theme">' +
            (ui.lightTheme ? '深色模式' : '秋日淺色') +
          '</button>' +
          '<button class="line-icon-btn" type="button" data-act="open-profile" aria-label="個人與角色設定">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.4"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg>' +
          '</button>' +
          '<button class="line-icon-btn" type="button" aria-label="設定（預覽）" tabindex="-1">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.67 4.61 L10.49 1.91 L13.51 1.91 L14.33 4.61 L15.58 5.13 L18.07 3.80 L20.20 5.93 L18.87 8.42 L19.39 9.67 L22.09 10.49 L22.09 13.51 L19.39 14.33 L18.87 15.58 L20.20 18.07 L18.07 20.20 L15.58 18.87 L14.33 19.39 L13.51 22.09 L10.49 22.09 L9.67 19.39 L8.42 18.87 L5.93 20.20 L3.80 18.07 L5.13 15.58 L4.61 14.33 L1.91 13.51 L1.91 10.49 L4.61 9.67 L5.13 8.42 L3.80 5.93 L5.93 3.80 L8.42 5.13 Z"/><circle cx="12" cy="12" r="3.4"/></svg>' +
          '</button>' +
        '</div>' +
      '</header>' +
      '<div class="line-search-wrap">' +
        '<div class="line-search-pill" aria-hidden="true">' +
          '<svg class="line-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
          '<span class="line-search-placeholder">搜尋</span>' +
          '<svg class="line-scan-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 20H6a2 2 0 0 1-2-2v-2"/><line x1="8" y1="12" x2="16" y2="12"/></svg>' +
        '</div>' +
      '</div>' +
      renderApiStatusBar() +
      '<div class="line-chat-list" role="list">' + rowsHTML + '</div>' +
    '</main>';
  }

  function renderMessagesInnerHTML(room) {
    const flow = getFlow(room.id);
    const isTyping = room.isGroup ? !!(flow.isTyping && flow.typingCharId) : flow.isTyping;
    const nowMs = Date.now();
    const legacyLabel = room.time === '昨天' ? '昨天' : '今天';
    let lastDateLabel = '';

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
      if (msg.from === 'me') {
        const readLabel = msg.readText || (msg.read ? '已讀' : '');
        return dividerHTML +
          '<div class="line-msg line-msg--me' + (isContinuation ? ' is-cont' : '') + '">' +
            '<div class="line-msg-meta line-msg-meta--me">' +
              (readLabel ? '<span class="line-msg-read">' + esc(readLabel) + '</span>' : '') +
              '<span class="line-msg-time">' + esc(msg.time) + '</span>' +
            '</div>' +
            '<div class="line-bubble line-bubble--me' + (isContinuation ? ' is-cont' : '') + '">' + esc(msg.text) + '</div>' +
          '</div>';
      }
      const senderName = MEMBERS[senderId] ? memberDisplayName(senderId) : '';
      const showSenderName = !!(room.isGroup && !isContinuation && senderName);
      return dividerHTML +
        '<div class="line-msg line-msg--them' + (isContinuation ? ' is-cont' : '') + (showSenderName ? ' has-sender' : '') + '">' +
          '<div class="line-msg-avatar-col">' +
            (isContinuation ? '' : avatarHTML(senderId, 'line-room-avatar')) +
          '</div>' +
          '<div class="line-msg-them-col">' +
            (showSenderName ? '<div class="line-msg-sender">' + esc(senderName) + '</div>' : '') +
            '<div class="line-msg-bubble-row">' +
              '<div class="line-bubble line-bubble--them' + (isContinuation ? ' is-cont' : '') + '">' + esc(msg.text) + '</div>' +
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
          '<h1 class="line-room-title">' + esc(name) + '</h1>' +
        '</div>' +
        '<div class="line-topbar-right">' +
          '<button class="line-icon-btn" type="button" aria-label="搜尋訊息（預覽）" tabindex="-1">' +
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
      '<div class="line-room-scroll">' +
        '<div class="line-msg-list" id="chat-msg-list">' + renderMessagesInnerHTML(room) + '</div>' +
      '</div>' +
      '<div id="chat-notice-host">' + renderRoomNoticeHTML(room) + '</div>' +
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
          '<button class="line-composer-emoji" type="button" aria-label="貼圖與表情（預覽）" tabindex="-1">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8"/><line x1="9" y1="10" x2="9.01" y2="10"/><line x1="15" y1="10" x2="15.01" y2="10"/></svg>' +
          '</button>' +
        '</div>' +
        '<button class="line-composer-btn line-composer-send" id="chat-send-btn" type="button" data-act="send-msg" aria-label="傳送訊息"' + (canSend ? '' : ' disabled') + '>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>' +
        '</button>' +
      '</footer>' +
      sidebarHTML +
    '</main>';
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
            '<button class="line-drawer-menu-row" type="button" data-act="drawer-page" data-page="calendar">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">行事曆 <span class="line-drawer-pill-tag">即將推出</span></div>' +
                '<div class="line-drawer-menu-sub">共同約定與行程</div>' +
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
            '<div class="line-drawer-section">' +
              '<div class="line-pd-label">你們的關係</div>' +
              '<div class="line-rel-pills">' +
                RELATION_PRESETS.map(function (opt) {
                  return '<button class="line-rel-pill' + (currentRel === opt ? ' is-on' : '') + '" type="button" data-act="set-rel-preset" data-id="' + esc(room.id) + '" data-val="' + esc(opt) + '">' + esc(opt) + '</button>';
                }).join('') +
              '</div>' +
              '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(room.id) + '.relation" value="' + esc(rel.relation || '') + '" placeholder="預設：好朋友">' +
            '</div>' +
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
            '<button class="line-drawer-menu-row" type="button" data-act="drawer-page" data-page="calendar">' +
              '<div class="line-drawer-menu-main">' +
                '<div class="line-drawer-menu-title">行事曆 <span class="line-drawer-pill-tag">即將推出</span></div>' +
                '<div class="line-drawer-menu-sub">約定與重要日期</div>' +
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
    if (!ui.menuOpen) {
      const openDrawer = document.querySelector('.line-drawer');
      if (openDrawer) openDrawer.remove();
      const openBackdrop = document.querySelector('.line-drawer-backdrop');
      if (openBackdrop) openBackdrop.remove();
    }
    if (shouldScroll !== false) scrollRoomToBottom();
  }

  function playerAvatarHTML(cls) {
    const initial = (playerProfile.name || '你').trim().charAt(0) || '你';
    return '<div class="' + esc(cls || 'line-avatar') + '">' +
      (playerProfile.avatar
        ? '<img src="' + esc(playerProfile.avatar) + '" alt="個人頭像">'
        : '<span>' + esc(initial) + '</span>') +
    '</div>';
  }

  function renderProfileMenuPage() {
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
      '</div>' +
    '</main>';
  }

  function renderProfileDetailPage() {
    const cameraSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="3.6"/></svg>';

    const coverStyle = playerProfile.cover
      ? ' style="background-image:url(\'' + esc(playerProfile.cover) + '\')"'
      : '';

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
        '<div class="line-pd-banner"' + coverStyle + '>' +
          '<label class="line-pd-avatar-wrap" aria-label="更換個人頭像">' +
            playerAvatarHTML('line-pd-avatar') +
            '<span class="line-pd-cam line-pd-cam--avatar">' + cameraSvg + '</span>' +
            '<input type="file" accept="image/*" data-profile-upload="avatar" hidden>' +
          '</label>' +
          '<label class="line-pd-cam line-pd-cam--cover" aria-label="更換封面背景">' +
            cameraSvg +
            '<input type="file" accept="image/*" data-profile-upload="cover" hidden>' +
          '</label>' +
        '</div>' +
        '<section class="line-pd-section">' +
          '<label class="line-pd-row">' +
            '<span class="line-pd-label">姓名</span>' +
            '<input class="line-pd-input" type="text" data-profile-field="name" value="' + esc(playerProfile.name) + '" placeholder="尚未設定">' +
          '</label>' +
          '<label class="line-pd-row">' +
            '<span class="line-pd-label">年齡</span>' +
            '<input class="line-pd-input" type="text" data-profile-field="age" value="' + esc(playerProfile.age) + '" placeholder="尚未設定">' +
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
      '</div>' +
    '</main>';
  }

  function render(shouldScroll) {
    if (ui.lightTheme) {
      document.documentElement.setAttribute('data-appearance', 'light');
    } else {
      document.documentElement.removeAttribute('data-appearance');
    }
    let html = '';
    if (ui.view === 'room' && ui.activeRoomId) html = renderRoom(ui.activeRoomId);
    else if (ui.view === 'room-memory' && ui.activeRoomId) html = renderRoomMemoryPage(ui.activeRoomId);
    else if (ui.view === 'all-memory') html = renderAllMemoryPage();
    else if (ui.view === 'profile-menu') html = renderProfileMenuPage();
    else if (ui.view === 'profile-detail') html = renderProfileDetailPage();
    else html = renderList();
    document.getElementById('app').innerHTML = html;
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
        scheduleGroupReadTicks(roomId, mySeq, (parsed.readBy || []).length);
      }

      flow.apiResult = parsed;
      advanceTurn(roomId, mySeq);
    } catch (err) {
      if (flow.turnSeq !== mySeq || (err && err.aborted)) return;
      cancelReplyTimers(flow, false);
      ui.errorText = '傳送失敗：' + (err && err.message ? err.message : String(err));
      updateRoomSurface(false);
    }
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

    const nowTs = Date.now();
    const nowText = formatTimeOf(new Date(nowTs));
    if (room.isGroup) {
      room.messages.push({ from: 'me', text: text, time: nowText, ts: nowTs, readCount: 0, readText: '' });
    } else {
      room.messages.push({ from: 'me', text: text, time: nowText, ts: nowTs, read: false });
    }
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
          document.querySelectorAll('.line-rel-pill').forEach(function (pill) {
            pill.classList.toggle('is-on', pill.dataset.val === val);
          });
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
    if (!e.target || e.target.id !== 'chat-input') return;
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      sendCurrentMessage();
    }
  });

  document.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) {
      if (ui.memMenuKey && !e.target.closest('.line-mem-more-wrap')) {
        ui.memMenuKey = '';
        render(false);
      }
      return;
    }
    const act = btn.dataset.act;
    if (act === 'open-room') {
      const id = btn.dataset.id || '';
      ui.view = 'room';
      ui.activeRoomId = id;
      ui.menuOpen = false;
      ui.menuPage = 'main';
      ui.confirmClearMem = false;
      ui.errorText = '';
      const room = ROOMS.find(function (r) { return r.id === id; });
      if (room && room.unread) {
        room.unread = 0;
        saveRooms();
      }
      loadChatProfiles();
      loadApiSettings();
      render(true);
      if (room) maybeTriggerAutoMemory(room.id);
    } else if (act === 'open-profile') {
      ui.view = 'profile-menu';
      ui.activeRoomId = '';
      ui.menuOpen = false;
      ui.errorText = '';
      loadChatProfiles();
      render(false);
    } else if (act === 'open-profile-detail') {
      ui.view = 'profile-detail';
      loadChatProfiles();
      render(false);
    } else if (act === 'back-profile-menu') {
      ui.view = 'profile-menu';
      render(false);
    } else if (act === 'reset-profile') {
      playerProfile = defaultPlayerProfile();
      savePlayerProfile(true);
      render(false);
    } else if (act === 'back-list') {
      ui.view = 'list';
      ui.activeRoomId = '';
      ui.menuOpen = false;
      ui.errorText = '';
      render(false);
    } else if (act === 'toggle-theme') {
      ui.lightTheme = !ui.lightTheme;
      render(false);
    } else if (act === 'refresh-api') {
      ui.menuOpen = false;
      ui.errorText = '';
      loadApiSettings(true);
    } else if (act === 'send-msg') {
      sendCurrentMessage();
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
      if (ui.memEdit) {
        const who = btn.dataset.who || 'all';
        if (who === 'all') {
          ui.memEdit.whoKnows = ['all'];
        } else {
          let cur = normalizeWhoKnows(ui.memEdit.whoKnows, 'all');
          if (cur.indexOf('all') >= 0) {
            cur = [who];
          } else if (cur.indexOf(who) >= 0) {
            if (cur.length > 1) cur = cur.filter(function (x) { return x !== who; });
          } else {
            cur = cur.concat([who]);
          }
          ui.memEdit.whoKnows = normalizeWhoKnows(cur, who);
        }
        render(false);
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
        savePlayerProfile(false);
        render(false);
      }
    } else if (act === 'reset-room') {
      resetRoom(ui.activeRoomId);
    }
  });

  loadApiSettings();
  loadChatProfiles();
  render(false);
})();
