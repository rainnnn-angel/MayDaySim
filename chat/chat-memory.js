// 獨立聊天室長期記憶：負責個人與共用記憶庫讀寫、「誰知道」權限、跨夜對話範圍與記憶整理。
window.MaydayChatMemory = (function () {
  function create(deps) {
    const MEMORY_STORAGE_KEY = deps.memoryStorageKey || 'mayday_sim_chat_memory_v1';
    const MAX_HISTORY_MESSAGES = deps.maxHistoryMessages;
    const MAX_DAILY_CONTEXT_MESSAGES = deps.maxDailyContextMessages;
    const MIN_TAIL_CONTEXT_MESSAGES = deps.minTailContextMessages;
    const CONTEXT_WINDOW_MS = deps.contextWindowMs || (72 * 60 * 60000);
    const CONTEXT_CHAR_BUDGET = deps.contextCharBudget || 3500;
    const CONTEXT_MIN_MESSAGES = deps.contextMinMessages || 24;
    const CONTEXT_MAX_MESSAGES = deps.contextMaxMessages || 150;
    const DAY_RESET_HOUR = deps.dayResetHour;
    const SESSION_GAP_MS = deps.sessionGapMs;
    const MEMORY_MAX_LOGS = deps.memoryMaxLogs;
    const MEMORY_PROMPT_LOGS = deps.memoryPromptLogs;
    const MEMBERS = deps.members;
    const MEMBER_IDS = deps.memberIds;
    const GROUP_ROOM_ID = deps.groupRoomId;
    const apiState = deps.apiState;
    const ui = deps.ui;
    const groupDisplayTitle = deps.groupDisplayTitle;
    const isProfileReady = deps.isProfileReady;
    const loadApiSettings = deps.loadApiSettings;
    const isRealTs = deps.isRealTs;
    const formatTimeOf = deps.formatTimeOf;
    const formatFullNow = deps.formatFullNow;
    const getChatMemory = deps.getChatMemory;
    const getRooms = deps.getRooms;
    const getConnection = deps.getConnection;
    const getPlayerProfile = deps.getPlayerProfile || function () { return { relations: {} }; };

    const ALL_MEM_ROOM_IDS = MEMBER_IDS.concat([GROUP_ROOM_ID]);
    const SHARED_MEM_KEYS = ['aboutYou', 'recentLife', 'promises'];
    const RECENT_LIFE_TTL_MS = 48 * 60 * 60 * 1000;
    const MEMORY_SPOKEN_COOLDOWN_MS = 12 * 60 * 60 * 1000;
    const BLIND_BOX_MIN_AGE_MS = 14 * 24 * 60 * 60 * 1000;
    const BLIND_BOX_RECALL_GAP_MS = 14 * 24 * 60 * 60 * 1000;
    const TIER_REMIND_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const TIER_REMIND_MIN_COUNT = 10;
    const TIER_REMIND_HIGH_COUNT = 20;
    const TIER_ALWAYS_TARGET = 10;
    const MEMORY_STOP_TERMS = new Set([
      '我們', '你們', '他們', '她們', '自己', '這個', '那個', '這些', '那些',
      '什麼', '怎麼', '為什麼', '可以', '不能', '應該', '覺得', '知道', '喜歡',
      '今天', '明天', '昨天', '現在', '最近', '以前', '之前', '時候', '事情',
      '東西', '地方', '一下', '一點', '有點', '真的', '其實', '已經', '正在',
      '還是', '不是', '就是', '因為', '所以', '但是', '如果', '記得', '忘了',
      '大家', '團員', '阿信', '怪獸', '石頭', '瑪莎', '冠佑', '五月天',
      'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'you', 'your'
    ]);

    const MEMORY_SECTIONS = [
      { key: 'aboutYou', shared: true, tabLabel: '關於你', sub: '依「誰知道」分配', placeholder: '例：家裡養了一隻橘貓叫布丁' },
      { key: 'recentLife', shared: true, tabLabel: '近況', sub: '48 小時未更新自動過期', placeholder: '例：這週加班特別累' },
      { key: 'sharedMemories', shared: false, tabLabel: '共同回憶', sub: '', placeholder: '例：聊過新效果器，他說聽不出來沒關係會講到你懂' },
      { key: 'promises', shared: true, tabLabel: '未完約定', sub: '完成或取消後移除', placeholder: '例：怪獸答應聽完你的作品再給意見' }
    ];

    function isSharedMemorySection(key) {
      return SHARED_MEM_KEYS.indexOf(key) >= 0;
    }

    function defaultRoomMemory() {
      return {
        sharedMemories: [],
        logs: [],
        impression: '',
        impressionUpdatedAt: 0,
        summarizedCount: 0,
        lastSummarizedTs: 0,
        lastTieredAt: 0,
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
            if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt > 0) {
              obj.updatedAt = item.updatedAt;
            }
            if (typeof item.lastSpokenAt === 'number' && Number.isFinite(item.lastSpokenAt) && item.lastSpokenAt > 0) {
              obj.lastSpokenAt = item.lastSpokenAt;
            }
            if (typeof item.spokenCount === 'number' && Number.isFinite(item.spokenCount) && item.spokenCount > 0) {
              obj.spokenCount = Math.floor(item.spokenCount);
            }
            if (item.tier === 'always' || item.tier === 'recall' || item.tier === 'archived') {
              obj.tier = item.tier;
            }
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
        if (typeof item.updatedAt === 'number' && item.updatedAt > (existing.updatedAt || 0)) {
          existing.updatedAt = item.updatedAt;
        }
      } else {
        const entry = {
          id: item.id || makeMemoryId('mi'),
          text: cleanText,
          date: item.date || formatShortDate(new Date()),
          whoKnows: normalizeWhoKnows(item.whoKnows, 'all')
        };
        if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt > 0) {
          entry.updatedAt = item.updatedAt;
        }
        targetList.push(entry);
      }
    }

    function getRecentLifeRefTs(item, nowMs) {
      if (!item || typeof item !== 'object') return 0;
      if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt > 0) {
        return item.updatedAt;
      }
      const idMatch = String(item.id || '').match(/(\d{13})/);
      if (idMatch) {
        const parsedIdTs = Number(idMatch[1]);
        if (Number.isFinite(parsedIdTs) && parsedIdTs > 0) return parsedIdTs;
      }
      const dateMatch = String(item.date || '').trim().match(/^(\d{1,2})\/(\d{1,2})$/);
      if (dateMatch) {
        const now = new Date(nowMs);
        const month = Number(dateMatch[1]) - 1;
        const day = Number(dateMatch[2]);
        let candidate = new Date(now.getFullYear(), month, day, 23, 59, 59, 999);
        if (candidate.getTime() > nowMs + 24 * 60 * 60 * 1000) {
          candidate = new Date(now.getFullYear() - 1, month, day, 23, 59, 59, 999);
        }
        if (!isNaN(candidate.getTime())) return candidate.getTime();
      }
      return 0;
    }

    function pruneExpiredRecentLife(targetMem, shouldSave) {
      const mem = targetMem || getChatMemory();
      if (!mem || !mem.shared || !Array.isArray(mem.shared.recentLife) || !mem.shared.recentLife.length) return false;
      const nowMs = Date.now();
      const before = mem.shared.recentLife.length;
      mem.shared.recentLife = mem.shared.recentLife.filter(function (item) {
        const refTs = getRecentLifeRefTs(item, nowMs);
        if (!refTs) return true;
        return (nowMs - refTs) <= RECENT_LIFE_TTL_MS;
      });
      if (mem.shared.recentLife.length !== before) {
        if (shouldSave) saveChatMemory();
        return true;
      }
      return false;
    }

    function loadChatMemory() {
      const base = { autoUpdate: true, pendingAboutYou: [], shared: defaultSharedMemory(), rooms: {} };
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
        if (Array.isArray(saved.pendingAboutYou)) {
          base.pendingAboutYou = saved.pendingAboutYou.map(function (it, idx) {
            if (!it || typeof it !== 'object') return null;
            const t = String(it.text || '').trim();
            if (!t) return null;
            return {
              id: typeof it.id === 'string' && it.id ? it.id : ('pab_' + idx + '_' + Date.now()),
              text: t,
              date: typeof it.date === 'string' && it.date.trim() ? it.date.trim() : formatShortDate(new Date()),
              whoKnows: normalizeWhoKnows(it.whoKnows, it.sourceRoomId === GROUP_ROOM_ID ? 'all' : (it.sourceRoomId || 'all')),
              sourceRoomId: typeof it.sourceRoomId === 'string' ? it.sourceRoomId : ''
            };
          }).filter(Boolean);
        }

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
              impression: typeof rm.impression === 'string' ? rm.impression : '',
              impressionUpdatedAt: Number(rm.impressionUpdatedAt) || 0,
              summarizedCount: Math.max(0, Number(rm.summarizedCount) || 0),
              lastSummarizedTs: Number(rm.lastSummarizedTs) || 0,
              lastTieredAt: Number(rm.lastTieredAt) || 0,
              updatedAt: Number(rm.updatedAt) || 0
            };
          });
        }
        pruneExpiredRecentLife(base, false);
        return base;
      } catch (e) {
        pruneExpiredRecentLife(base, false);
        return base;
      }
    }

    const memoryRuntime = {};

    // 每次切檔或清空後重新建立工作狀態。即使切回同一存檔，舊請求也不能再寫入。
    function invalidateMemoryWork(roomId) {
      if (roomId) delete memoryRuntime[roomId];
      else Object.keys(memoryRuntime).forEach(id => { delete memoryRuntime[id]; });
      if (!roomId || ui.impressionEdit?.roomId === roomId) {
        ui.impressionEdit = null;
        ui.impressionOpen = false;
      }
    }

    function getRoomMemory(roomId) {
      if (!getChatMemory().rooms[roomId]) {
        getChatMemory().rooms[roomId] = defaultRoomMemory();
      }
      return getChatMemory().rooms[roomId];
    }

    function getSharedMemoryList(secKey) {
      if (!getChatMemory().shared) getChatMemory().shared = defaultSharedMemory();
      if (!Array.isArray(getChatMemory().shared[secKey])) getChatMemory().shared[secKey] = [];
      return getChatMemory().shared[secKey];
    }

    function getPendingAboutYouList() {
      const mem = getChatMemory();
      if (!Array.isArray(mem.pendingAboutYou)) mem.pendingAboutYou = [];
      return mem.pendingAboutYou;
    }

    function getPendingAboutYouForFilter(filterId) {
      const list = getPendingAboutYouList();
      if (!filterId || filterId === 'all_items') return list;
      return list.filter(function (it) { return itemVisibleToRoom(it, filterId); });
    }

    function queuePendingAboutYou(text, roomId, dateStr) {
      const clean = String(text || '').trim();
      if (!clean) return false;
      const scopeTag = roomId === GROUP_ROOM_ID ? 'all' : roomId;
      const pending = getPendingAboutYouList();
      const existing = pending.find(function (it) { return it && it.text === clean; });
      if (existing) {
        existing.whoKnows = addScopeToWhoKnows(existing.whoKnows, scopeTag);
        return false;
      }
      pending.unshift({
        id: makeMemoryId('pab'),
        text: clean,
        date: dateStr || formatShortDate(new Date()),
        whoKnows: [scopeTag],
        sourceRoomId: roomId || ''
      });
      return true;
    }

    function acceptPendingAboutYou(itemId, editedText, editedWho) {
      const pending = getPendingAboutYouList();
      const idx = pending.findIndex(function (it) { return it && it.id === itemId; });
      if (idx < 0) return false;
      const item = pending[idx];
      const finalText = String(editedText !== undefined ? editedText : item.text || '').trim();
      if (!finalText) return false;
      const finalWho = normalizeWhoKnows(editedWho !== undefined ? editedWho : item.whoKnows, 'all');
      pending.splice(idx, 1);
      mergeSharedPoolItem(getSharedMemoryList('aboutYou'), {
        id: makeMemoryId('mi'),
        text: finalText,
        date: item.date || formatShortDate(new Date()),
        whoKnows: finalWho
      });
      saveChatMemory();
      return true;
    }

    function dismissPendingAboutYou(itemId) {
      const pending = getPendingAboutYouList();
      const idx = pending.findIndex(function (it) { return it && it.id === itemId; });
      if (idx < 0) return false;
      pending.splice(idx, 1);
      saveChatMemory();
      return true;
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
      return deps.savePart(MEMORY_STORAGE_KEY, getChatMemory());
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
      return deps.memberDisplayName(roomId);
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

    /* 一對一私訊與群組共用動態上下文窗口：72 小時內依字數預算（約 3,500 字）自動浮動，保底 24 則、上限 150 則 */
    function getPersonalContextMessages(room, nowMs, options) {
      const all = (room && Array.isArray(room.messages)) ? room.messages : [];
      const valid = all.filter(function (m) { return m && !m.failed; });
      if (!valid.length) return [];

      const hasAnyRealTs = valid.some(function (m) { return isRealTs(m.ts); });
      if (!hasAnyRealTs) {
        return valid.slice(-MAX_HISTORY_MESSAGES);
      }

      const opts = options || {};
      const minCount = typeof opts.minMessages === 'number' ? opts.minMessages : CONTEXT_MIN_MESSAGES;
      const cutoffMs = nowMs - CONTEXT_WINDOW_MS;
      const picked = [];
      let totalChars = 0;

      for (let i = valid.length - 1; i >= 0; i--) {
        if (picked.length >= CONTEXT_MAX_MESSAGES) break;
        const msg = valid[i];
        const inWindow = isRealTs(msg.ts) && msg.ts >= cutoffMs;
        if (!inWindow && picked.length >= minCount) break;

        const textLen = String(msg.text || '').trim().length;
        const quoteLen = (msg.replyTo && msg.replyTo.text)
          ? Math.min(String(msg.replyTo.text).trim().length, 48)
          : 0;
        const msgLen = textLen + quoteLen;

        if (picked.length > 0 && (totalChars + msgLen) > CONTEXT_CHAR_BUDGET) {
          break;
        }

        picked.push(msg);
        totalChars += msgLen;
      }

      picked.reverse();
      return picked;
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

    function extractMemoryTerms(text) {
      const result = new Set();
      const normalized = String(text || '').toLowerCase();
      const runs = normalized.match(/[\u3400-\u9fff]+|[a-z0-9_]{2,}/g) || [];
      runs.forEach(function (run) {
        if (/^[\u3400-\u9fff]+$/.test(run)) {
          for (let i = 0; i + 1 < run.length; i++) {
            const bg = run.slice(i, i + 2);
            if (!MEMORY_STOP_TERMS.has(bg)) result.add(bg);
          }
        } else if (run.length >= 2 && !MEMORY_STOP_TERMS.has(run)) {
          result.add(run);
        }
      });
      return Array.from(result);
    }

    function memoryMatchesText(memText, targetText) {
      const target = String(targetText || '').toLowerCase();
      if (!target.trim()) return false;
      const terms = extractMemoryTerms(memText);
      if (!terms.length) return false;
      let hits = 0;
      for (let i = 0; i < terms.length; i++) {
        if (target.indexOf(terms[i]) >= 0) {
          hits++;
          if (hits >= 2) return true;
        }
      }
      return terms.length === 1 && hits === 1;
    }

    function getMemoryTier(item) {
      if (!item || typeof item !== 'object') return 'always';
      if (item.tier === 'recall' || item.tier === 'archived') return item.tier;
      return 'always';
    }

    function getTierReminderInfo(roomId, nowMs) {
      const now = nowMs || Date.now();
      const rm = getRoomMemory(roomId);
      const activeCount = (rm.sharedMemories || []).filter(function (item) {
        return item && getMemoryTier(item) !== 'archived';
      }).length;
      if (activeCount >= TIER_REMIND_HIGH_COUNT) {
        return {
          show: true,
          activeCount: activeCount,
          reason: '共同回憶已有 ' + activeCount + ' 條，建議按「自動分層」整理常駐與背景回憶（可略過）。'
        };
      }
      if (activeCount >= TIER_REMIND_MIN_COUNT && (!rm.lastTieredAt || (now - rm.lastTieredAt) >= TIER_REMIND_DAYS_MS)) {
        return {
          show: true,
          activeCount: activeCount,
          reason: '已累積 ' + activeCount + ' 條且距上次分層超過一週，可按「自動分層」整理常駐回憶（可略過）。'
        };
      }
      return { show: false, activeCount: activeCount, reason: '' };
    }

    function isMemoryInCooldown(item, nowMs) {
      if (!item || typeof item.lastSpokenAt !== 'number' || item.lastSpokenAt <= 0) return false;
      return (nowMs - item.lastSpokenAt) < MEMORY_SPOKEN_COOLDOWN_MS;
    }

    function buildExemptMemorySlot(roomId, playerText, nowMs) {
      if (!playerText || !String(playerText).trim()) return '';
      const now = nowMs || Date.now();
      const hits = [];
      const seen = new Set();
      function collectFrom(rid) {
        const rm = getRoomMemory(rid);
        (rm.sharedMemories || []).forEach(function (item) {
          if (!item || !item.text || seen.has(item.text)) return;
          const tier = getMemoryTier(item);
          if (tier === 'archived') return;
          if (tier !== 'recall' && !isMemoryInCooldown(item, now)) return;
          if (memoryMatchesText(item.text, playerText)) {
            seen.add(item.text);
            hits.push(item.text);
          }
        });
      }
      collectFrom(roomId);
      if (roomId && roomId !== GROUP_ROOM_ID) collectFrom(GROUP_ROOM_ID);
      if (!hits.length) return '';
      return '【對方剛提起、立刻喚回的共同回憶】\n' + hits.slice(0, 3).map(function (t) {
        return '- ' + t;
      }).join('\n');
    }

    function shouldYieldBlindBoxForPlayerText(playerText) {
      const s = String(playerText || '').trim();
      if (!s || s.length > 45) return true;
      return /[？?]|幾點|哪天|什麼時候|怎麼辦|為什麼|難過|生氣|委屈|哭|煩死|好累|累死|焦慮|崩潰|生病|不舒服|發燒|醫院|分手|吵架/.test(s);
    }

    function buildBlindBoxMemorySlot(charId, playerText, proactive, proactiveMeta, nowMs, isRomantic) {
      if (!charId || charId === GROUP_ROOM_ID) return '';
      const now = nowMs || Date.now();
      const romantic = Boolean(isRomantic);
      if (proactive) {
        if (proactiveMeta && (proactiveMeta.calendarHint || Number(proactiveMeta.silentDays) >= 3)) return '';
        if (Math.random() >= (romantic ? 0.45 : 0.20)) return '';
      } else {
        if (shouldYieldBlindBoxForPlayerText(playerText)) return '';
        if (Math.random() >= (romantic ? 0.25 : 0.10)) return '';
      }
      const rm = getRoomMemory(charId);
      const candidates = (rm.sharedMemories || []).filter(function (item) {
        if (!item || !item.text) return false;
        if (getMemoryTier(item) === 'archived') return false;
        if (isMemoryInCooldown(item, now)) return false;
        const refTs = getRecentLifeRefTs(item, now);
        if (!refTs || (now - refTs) < BLIND_BOX_MIN_AGE_MS) return false;
        if (typeof item.lastSpokenAt === 'number' && item.lastSpokenAt > 0 && (now - item.lastSpokenAt) < BLIND_BOX_RECALL_GAP_MS) {
          return false;
        }
        return true;
      });
      if (!candidates.length) return '';
      candidates.sort(function (a, b) {
        const cDiff = (Number(a.spokenCount) || 0) - (Number(b.spokenCount) || 0);
        if (cDiff !== 0) return cDiff;
        return (Number(a.lastSpokenAt) || 0) - (Number(b.lastSpokenAt) || 0);
      });
      const pool = candidates.slice(0, Math.min(4, candidates.length));
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (!picked) return '';
      return '【突然閃過的一點舊印象（純靈感，若眼下話題不適合就直接忽略，不必硬提）】\n- ' + picked.text;
    }

    function recordSpokenMemoryHits(roomId, replyText, nowMs) {
      if (!roomId || !replyText || !String(replyText).trim()) return false;
      const now = nowMs || Date.now();
      let changed = false;
      function scanList(list) {
        (list || []).forEach(function (item) {
          if (!item || !item.text) return;
          if (memoryMatchesText(item.text, replyText)) {
            item.lastSpokenAt = now;
            item.spokenCount = (Number(item.spokenCount) || 0) + 1;
            changed = true;
          }
        });
      }
      scanList(getRoomMemory(roomId).sharedMemories);
      if (roomId !== GROUP_ROOM_ID) {
        scanList((getRoomMemory(GROUP_ROOM_ID).sharedMemories || []).slice(0, 4));
      }
      if (changed) saveChatMemory();
      return changed;
    }

    function formatMemoryForPrompt(charId, background) {
      pruneExpiredRecentLife(null, true);
      const nowMs = Date.now();
      const rm = getRoomMemory(charId);
      const parts = [];
      const memberLabel = deps.memberDisplayName ? deps.memberDisplayName(charId) : ((MEMBERS[charId] && MEMBERS[charId].name) || charId);
      if (rm && typeof rm.impression === 'string' && rm.impression.trim()) {
        parts.push('【你（' + memberLabel + '）私下眼裡的對方（個人印象與相處手感，僅限這間私訊參考）】\n' + rm.impression.trim());
      }
      const labels = {
        aboutYou: '關於你（玩家）',
        recentLife: '近期近況與心情',
        sharedMemories: '你們的共同回憶與默契',
        promises: '未完成的約定'
      };
      MEMORY_SECTIONS.forEach(function (sec) {
        let list = getItemsForRoomSection(sec.key, charId);
        if (background && sec.key === 'recentLife') {
          background.updates = list.map(function (item) {
            return { text: item.text, updatedAt: getRecentLifeRefTs(item, nowMs) || nowMs };
          });
          return;
        }
        if (sec.key === 'sharedMemories') {
          list = list.filter(function (item) {
            return getMemoryTier(item) === 'always' && !isMemoryInCooldown(item, nowMs);
          });
        }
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
      const groupNotes = (groupRm.sharedMemories || [])
        .filter(function (it) { return getMemoryTier(it) === 'always' && !isMemoryInCooldown(it, nowMs); })
        .slice(0, 4)
        .map(function (it) { return '- ' + it.text; });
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
      pruneExpiredRecentLife(null, true);
      const nowMs = Date.now();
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
        let list = getItemsForRoomSection(sec.key, gid);
        if (sec.key === 'sharedMemories') {
          list = list.filter(function (item) {
            return getMemoryTier(item) === 'always' && !isMemoryInCooldown(item, nowMs);
          });
        }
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


    function buildMemoryUpdateMessages(room, mem, unsummarized, targetLogDate) {
      pruneExpiredRecentLife(null, true);
      const isGroup = Boolean(room && room.isGroup);
      const m = !isGroup ? MEMBERS[room.id] : null;
      const memberName = isGroup ? ('六人群組「' + groupDisplayTitle(room) + '」') : (m ? m.fullName : room.id);
      const memberShort = isGroup ? '群組大家' : (m ? m.name : room.id);
      const existingLogs = (mem.logs || []).slice(0, 5).map(function (l) {
        return (l.date ? l.date + '｜' : '') + l.summary;
      }).join('\n');

      const transcript = unsummarized.slice(-MAX_DAILY_CONTEXT_MESSAGES).map(function (msg) {
        const stamp = isRealTs(msg.ts)
          ? (formatShortDate(msg.ts) + ' ' + formatTimeOf(new Date(msg.ts)))
          : (msg.time || '');
        if (msg.from === 'call') {
          const excerpt = window.MaydayChatCall?.memoryExcerpt?.(msg, memberShort, 600);
          return excerpt ? (stamp ? '[' + stamp + '] ' : '') + excerpt : '';
        }
        let who = '你';
        if (msg.from === 'scene') {
          who = '場景過場';
        } else if (msg.from !== 'me') {
          if (isGroup && msg.senderId && MEMBERS[msg.senderId]) who = MEMBERS[msg.senderId].name;
          else who = memberShort;
        }
        return (stamp ? '[' + stamp + '] ' : '') + who + '：' + String(msg.text || '').trim();
      }).join('\n');

      const logDateStr = targetLogDate || formatChatDayLabel(Date.now());
      const sameDayExistingLog = (mem.logs || []).find(function (l) { return l && l.date === logDateStr; });

      // 整理其他成員已知、但這間聊天室還不知道的共用條目，讓 AI 遇到相同事實時直接標記共用而非重複新增
      const otherSharedRef = [];
      const otherIdMap = {};
      const membersOnly = isGroup && unsummarized.every(msg => msg.from !== 'me' && msg.from !== 'scene');
      if (!membersOnly) SHARED_MEM_KEYS.forEach(function (secKey) {
        getSharedMemoryList(secKey).forEach(function (it) {
          if (!itemVisibleToRoom(it, room.id)) {
            const code = 'O' + (otherSharedRef.length + 1);
            otherIdMap[code] = { section: secKey, id: it.id };
            otherSharedRef.push('[' + code + '] (' + secKey + ') ' + it.text);
          }
        });
      });

      // 編號只對本次送出的卡片有效，保留原文以核對整理期間的手動修改。
      const review = new Map();
      function reviewSection(key) {
        const list = getItemsForRoomSection(key, room.id);
        return list.map(item => {
          const code = 'C' + (review.size + 1);
          review.set(code, { key, item, text: item.text, scope: JSON.stringify(item.whoKnows) });
          return '[' + code + '] ' + (item.date ? '[' + item.date + '] ' : '') + item.text;
        }).join('\n') || '（無）';
      }

      const compactStyle = '先把同一件事的來回合起來，寫成脫離原對話也能看懂的一句短話：寫清具體人物、對象與結果，不留「聊了那件事」這類殘句。' +
        (isGroup ? '例如整段討論點飲料，若值得留下的是反覆出現的請客梗，只記「大家又拱冠佑請客，他抗議每次都被直接決定。」' : '例如多次聊到考試壓力，只記「你考前緊張時，比較想有人陪你聊。」') +
        '嚴格以原文為準，沒在對話出現過的歌名、書名或地名絕不補寫。';
      const compactFormat = '同一段共同回憶若有重複或過長，用 compact 列出來源編號與精簡後的文字，如 {"from":["C2","C3"],"text":"…"}。以「過了三個月對關係還有意義嗎」保留重點，不同事件分開，留住關鍵人物、笑點與感情溫度，不壓成乾巴巴的一句。已精簡就填 []。';
      if (!unsummarized.length) {
        return {
          messages: [
            { role: 'system', content: compactStyle + compactFormat + '只整理以下舊回憶。用台灣繁體中文，回傳嚴格 JSON {"compact":[]}。' },
            { role: 'user', content: reviewSection('sharedMemories') }
          ],
          review, otherIdMap
        };
      }

      const systemPrompt = [
        '你是聊天室長期記憶整理助手，要幫' + (isGroup ? memberName : ('五月天的' + memberName + '整理與檢視他跟「你」這間一對一私訊')) + '的記憶卡片。',
        '現在時間：' + formatFullNow(),
        '',
        '【什麼值得留下】',
        '想像明天再聊，忘了這件事會影響理解、感情或某人認真在等的結果嗎？只留下有後續價值的事。日常跑腿、當下吃喝、一次性熱搜閒話或當場操作指令（如換語氣、跳過）留在原對話就好，除非明確建立跨場次的長期界線。小事的意義在情感時，記下那份意義，例如戒菸後第一次主動分享自己忍住了。',
        membersOnly
          ? '這段只有團員發言，按名字記清誰做了什麼。提到「你」只表示點名。alsoKnowIds 填 []。'
          : '稱呼玩家為「你」。新對話明確提到值得記住、其他人已知的同一事實時，用 alsoKnowIds 列出 O 編號，只另寫新增的細節。',
        compactStyle,
        '',
        '【防寫髒準則】',
        '1. 主體與信源：aboutYou 與 recentLife 只以「你」本人親口說的為準。團員的調侃、吐槽或猜測（如關心問你是不是感冒、沒睡好），未經你親口承認絕不算你的事實；團員自己的事明確寫出團員名字。',
        '2. 偏好、問句與拍板：單次吃過或看過不算偏好；原話明確表達「喜歡／超愛／一直」或「討厭／不吃／受不了」才記為偏好（只吐槽某個橋段或細節時寫明觸發點，不放大成討厭整部作品）。問句不是事實，原話帶「可能／好像」保留不確定語氣。來回討論或短時間改口只記最終拍板的決定，略過被推翻的草稿。',
        '3. 現實與手機玩笑分開：這裡只是手機文字聊天。聊到主線劇情、歌詞、MV，或訊息裡的隔空餵食／抱抱／撒嬌嘴砲，都是文字玩笑而非真實見面或開視訊動作；若真有值得記的梗，須寫明「在訊息裡開玩笑說…」，絕不寫成現實中真的做了這件事。',
        '4. 換算真實日期：卡片本身會記錄日期，句首不要加 [12/22] 這類日期前綴；只有正文裡提到「昨天、明天、下週五」等相對時間時，才依訊息時間戳換算成具體日期（如 12/21、約 12 月底）。',
        '5. 去重與演進：話題相同且結論相同就是重複，換個說法不算新資訊，直接跳過；同一件事有新進展或狀態改變（如找工作變已入職），用 retire 換成最新結果。',
        '',
        '用台灣繁體中文。同一重點歸入最合適的一類，沿用原本稱呼。',
        '【只回報變動】四個清單只填新增或更新後的文字。原卡預設保留。沒有值得新增的內容就填 []，全部留空也可以。',
        'aboutYou：你長期穩定的偏好、習慣和個人事實。以本人明確自述或持續表現為準，舊資料以本人更正為準。',
        'recentLife：仍在持續、會影響接下來聊天的處境、心情或重要變化。',
        'sharedMemories：只填真的形成固定稱呼、反覆出現的梗或重大關係轉折，團員間也算；單次撒嬌、過節日常或當天聊完就過的互動留給 newLog 就好。舊回憶有後續就用 compact 合併。',
        compactFormat,
        'promises：有人明確答應、往後仍值得追問的承諾，寫清楚誰答應誰什麼。幫忙買杯飲料屬於眼前小事，答應聽完你的作品給意見才值得跟進。',
        'retire：僅處理共用卡，列出已完成或取消的約定、過期近況、誤存的臨時差事、已明確更正或演進的舊卡編號。更新時一併填入原卡編號與對應分類的新文字。結果不明的重要承諾保留。',
        'newLog：用短句記下當天真正的變化。只有卡片已涵蓋的細節或閒聊時，summary 填空字串。' +
          (sameDayExistingLog ? '若有新進展，與當天日誌「' + sameDayExistingLog.summary + '」合併，保留原重點。' : ''),
        '【回傳嚴格 JSON，清單元素為字串，編號只寫 C1、O1 這樣的代碼】',
        '{"aboutYou":[],"recentLife":[],"sharedMemories":[],"promises":[],"compact":[],"retire":[],"alsoKnowIds":[],"newLog":{"date":"' + logDateStr + '","summary":""}}'
      ].join('\n');

      const userContent = [
        '【舊卡（只回報變動）】',
        '1. aboutYou（關於你）：\n' + reviewSection('aboutYou'),
        '',
        '2. recentLife（近期近況與心情，過時請移除）：\n' + reviewSection('recentLife'),
        '',
        '3. sharedMemories（這間聊天室的共同回憶與默契）：\n' + reviewSection('sharedMemories'),
        '',
        '4. promises（未完成的約定，已完成或取消請移除）：\n' + reviewSection('promises'),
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
        review, otherIdMap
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
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      if (!MEMORY_SECTIONS.some(sec => Array.isArray(parsed[sec.key]) || typeof parsed[sec.key] === 'string') &&
          !Array.isArray(parsed.retire) && !Array.isArray(parsed.compact) && !parsed.newLog && !Array.isArray(parsed.alsoKnowIds)) return null;
      const toList = function (v) {
        const lines = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/\n+/) : [];
        return lines.filter(x => typeof x === 'string').map(x =>
          x.trim()
            .replace(/^(?:[・•*·-]+|\d+[、)]|\d+\.(?!\d))\s*/, '')
            .replace(/^[\[\(（【]\s*\d{1,2}[\/\-]\d{1,2}\s*[\]\)）】]\s*/, '')
        ).filter(Boolean);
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
        compact: Array.isArray(parsed.compact) ? parsed.compact : [],
        retire: Array.isArray(parsed.retire) ? parsed.retire : [],
        alsoKnowIds: alsoKnowIds,
        newLog: newLogRaw ? {
          date: String(newLogRaw.date || '').trim() || formatShortDate(new Date()),
          summary: String(newLogRaw.summary || '').trim()
        } : null
      };
    }

    // 只合併這間房已送審且仍未變動的回憶，沿用第一張的日期、編號和位置。
    function compactRoomMemories(mem, review, changes) {
      const available = new Set(mem.sharedMemories);
      const removed = new Set();
      let changed = false;
      for (const change of changes) {
        if (!Array.isArray(change?.from) || !change.from.length || typeof change.text !== 'string') continue;
        const text = change.text.trim();
        const sources = [...new Set(change.from)].map(code => review.get(code));
        if (!text || sources.some(old => !old || !available.has(old.item) || old.item.text !== old.text)) continue;
        if (text.length >= sources.reduce((sum, old) => sum + old.text.length, 0)) continue;
        sources[0].item.text = text;
        sources.forEach((old, i) => {
          available.delete(old.item);
          if (i) removed.add(old.item);
        });
        changed = true;
      }
      if (removed.size) mem.sharedMemories = mem.sharedMemories.filter(item => !removed.has(item));
      return changed;
    }

    function mergeReviewedMemoryList(existingList, newTexts, todayStr, sourceMeta) {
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
          const item = { id: makeMemoryId('mi'), text: clean, date: todayStr };
          if (sourceMeta && sourceMeta.roomId && Number.isFinite(Number(sourceMeta.msgIdx))) {
            item.sourceRoomId = String(sourceMeta.roomId);
            item.sourceMsgIdx = Number(sourceMeta.msgIdx);
          }
          merged.push(item);
        }
      });
      return merged;
    }

    function applyReviewedSharedSection(secKey, roomId, newTexts, linkedIds, todayStr, sourceMeta) {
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
          if (secKey === 'recentLife') item.updatedAt = Date.now();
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
      const nowTs = Date.now();
      Object.keys(keepTextSet).forEach(function (text) {
        const nextItem = {
          id: makeMemoryId('mi'),
          text: text,
          date: todayStr,
          whoKnows: [scopeTag]
        };
        if (sourceMeta && sourceMeta.roomId && Number.isFinite(Number(sourceMeta.msgIdx))) {
          nextItem.sourceRoomId = String(sourceMeta.roomId);
          nextItem.sourceMsgIdx = Number(sourceMeta.msgIdx);
        }
        if (secKey === 'recentLife') nextItem.updatedAt = nowTs;
        nextPool.unshift(nextItem);
      });

      getChatMemory().shared[secKey] = nextPool;
    }

    function isViewingRoomMemory(roomId) {
      return (ui.view === 'all-memory') ||
        (ui.view === 'room-memory' && ui.activeRoomId === roomId) ||
        (ui.view === 'room' && ui.activeRoomId === roomId && ui.menuOpen);
    }

    async function updateRoomMemory(roomId, isAuto, customBatch) {
      if (deps.chatPaused()) return;
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room) return;
      const rt = getMemoryRuntime(roomId);
      if (rt.isUpdating) return;

      const mem = getRoomMemory(roomId);
      const unsummarized = customBatch ? customBatch.messages : getUnsummarizedMessages(room, mem);
      const compactOnly = !isAuto && !unsummarized.length && mem.sharedMemories.length > 0;
      if (!unsummarized.length && !compactOnly) {
        if (!isAuto) {
          rt.statusText = '目前沒有尚未整理的新對話。';
          if (isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);
        }
        return;
      }

      if (!isProfileReady(apiState.active)) {
        await loadApiSettings();
        if (memoryRuntime[roomId] !== rt || rt.isUpdating) return;
      }
      if (!isProfileReady(apiState.active)) {
        if (!isAuto) {
          rt.statusText = '尚未讀到可用的主線 AI 設定，無法整理記憶。';
          if (isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);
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
        deps.render(false);
      }

      try {
        const built = buildMemoryUpdateMessages(room, mem, unsummarized, targetLogDate);
        const result = await getConnection().callLLM(built.messages, null, null, apiState.active, null, { kind:'memory', title:window.MaydayDiagnostics.member(roomId)+' · 聊天記憶' });
        if (memoryRuntime[roomId] !== rt) return;
        const parsed = parseMemoryUpdateResponse(result && result.content);
        if (!parsed) {
          throw new Error('AI 回傳格式無法解析');
        }

        const compacted = compactRoomMemories(mem, built.review, parsed.compact);
        if (compactOnly) {
          if (compacted) {
            mem.updatedAt = Date.now();
            saveChatMemory();
          }
          rt.isUpdating = false;
          rt.statusText = compacted ? '已精簡回憶。' : '目前沒有需要合併或縮短的回憶。';
          if (isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);
          return;
        }

        const linkedBySec = { aboutYou: [], recentLife: [], promises: [] };
        (parsed.alsoKnowIds || []).forEach(function (code) {
          const hit = built.otherIdMap[code];
          if (hit && linkedBySec[hit.section]) {
            linkedBySec[hit.section].push(hit.id);
          }
        });

        // 空清單表示沒有新增。只有被明確點名、內容和知情範圍仍相同的卡片才退掉。
        const retired = new Set();
        for (const code of parsed.retire) {
          const old = built.review.get(code);
          if (old && isSharedMemorySection(old.key) && old.item.text === old.text && JSON.stringify(old.item.whoKnows) === old.scope) {
            retired.add(old.item);
          }
        }
        const todayStr = targetLogDate || formatChatDayLabel(Date.now());
        let queuedAboutCount = 0;
        for (const { key, shared } of MEMORY_SECTIONS) {
          const current = getItemsForRoomSection(key, roomId);
          const kept = current.filter(item => !retired.has(item));
          if (kept.length === current.length && !parsed[key].length && !linkedBySec[key]?.length) continue;
          if (key === 'aboutYou') {
            const existingAllTexts = new Set(getSharedMemoryList('aboutYou').map(function (it) { return it && it.text; }).filter(Boolean));
            const immediateAdds = [];
            (parsed.aboutYou || []).forEach(function (t) {
              const clean = String(t || '').trim();
              if (!clean) return;
              if (existingAllTexts.has(clean)) {
                immediateAdds.push(clean);
              } else if (queuePendingAboutYou(clean, roomId, todayStr)) {
                queuedAboutCount++;
              }
            });
            if (kept.length !== current.length || immediateAdds.length || (linkedBySec.aboutYou && linkedBySec.aboutYou.length)) {
              const texts = kept.map(item => item.text).concat(immediateAdds);
              applyReviewedSharedSection('aboutYou', roomId, texts, linkedBySec.aboutYou, todayStr, { roomId: roomId, msgIdx: Math.max(0, targetCount - 1) });
            }
          } else {
            const texts = kept.map(item => item.text).concat(parsed[key]);
            const srcMeta = { roomId: roomId, msgIdx: Math.max(0, targetCount - 1) };
            if (shared) applyReviewedSharedSection(key, roomId, texts, linkedBySec[key], todayStr, srcMeta);
            else mem[key] = mergeReviewedMemoryList(current, texts, todayStr, srcMeta);
          }
        }

        if (parsed.newLog && parsed.newLog.summary) {
          const logDate = todayStr;
          const existingLog = (mem.logs || []).find(function (l) { return l && l.date === logDate; });
          if (existingLog) {
            existingLog.summary = parsed.newLog.summary;
          } else {
            mem.logs.unshift({
              id: makeMemoryId('log'),
              date: logDate,
              summary: parsed.newLog.summary,
              sourceRoomId: roomId,
              sourceMsgIdx: Math.max(0, targetCount - 1)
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
        rt.statusText = isAuto
          ? ''
          : (queuedAboutCount > 0 ? ('記憶已整理完成（另有 ' + queuedAboutCount + ' 條「關於你」待你確認）。') : '記憶已整理完成！');
        if (isViewingRoomMemory(roomId) && !ui.memEdit) {
          deps.render(false);
        }
      } catch (err) {
        if (memoryRuntime[roomId] !== rt) return;
        rt.isUpdating = false;
        rt.statusText = isAuto ? '' : ('整理失敗：' + (err && err.message ? err.message : String(err)));
        if (isViewingRoomMemory(roomId) && !ui.memEdit) {
          deps.render(false);
        }
      }
    }

    function maybeTriggerAutoMemory(roomId) {
      if (deps.chatPaused()) return;
      if (!getChatMemory().autoUpdate) return;
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room) return;
      const rt = getMemoryRuntime(roomId);
      if (rt.isUpdating) return;

      const mem = getRoomMemory(roomId);
      const batch = findFinishedDayBatch(room, mem, Date.now());
      if (batch) {
        updateRoomMemory(roomId, true, batch);
      }
    }


    async function runMemoryTiering(roomId) {
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room) return;
      const rt = getMemoryRuntime(roomId);
      if (rt.isUpdating) return;
      const mem = getRoomMemory(roomId);
      const activeItems = (mem.sharedMemories || []).filter(function (item) {
        return item && item.text && getMemoryTier(item) !== 'archived';
      });
      if (activeItems.length < 2) {
        rt.statusText = '未封存的共同回憶還不多，暫不需要分層。';
        if (isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);
        return;
      }
      if (!isProfileReady(apiState.active)) {
        await loadApiSettings();
        if (memoryRuntime[roomId] !== rt || rt.isUpdating) return;
      }
      if (!isProfileReady(apiState.active)) {
        rt.statusText = '尚未讀到可用的主線 AI 設定，無法自動分層。';
        if (isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);
        return;
      }

      const codeMap = new Map();
      const lines = activeItems.map(function (item, idx) {
        const code = 'M' + (idx + 1);
        codeMap.set(code, item);
        const curLabel = getMemoryTier(item) === 'recall' ? '目前：聊到才帶' : '目前：常駐';
        return '[' + code + '] ' + (item.date ? '[' + item.date + '] ' : '') + '(' + curLabel + ') ' + item.text;
      });
      const isGroup = Boolean(room.isGroup);
      const sysPrompt = [
        '你是聊天室長期記憶分層助手，負責把這間' + (isGroup ? '六人群組' : '一對一私訊') + '的「共同回憶」分成兩層（絕不刪除任何記憶）：',
        '1. always（常駐，最多選 ' + Math.min(TIER_ALWAYS_TARGET, activeItems.length) + ' 條）：對雙方關係最有分量、最常延伸互動的核心默契、重要轉折或近期仍在發酵的回憶。',
        '2. recall（聊到才帶）：其餘較舊或階段性的回憶，平常不佔背景，聊到相關話題或偶爾翻舊帳時會自動喚回。',
        '每條編號必須只放進 always 或 recall 其中一邊。只回傳嚴格 JSON：{"always":["M1"],"recall":["M2"]}'
      ].join('\n');

      rt.isUpdating = true;
      rt.statusText = '正在請 AI 自動分層共同回憶…';
      if (isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);

      try {
        const result = await getConnection().callLLM([
          { role: 'system', content: sysPrompt },
          { role: 'user', content: lines.join('\n') }
        ], null, null, apiState.active, null, { kind:'memory', title:window.MaydayDiagnostics.member(roomId)+' · 聊天記憶' });
        if (memoryRuntime[roomId] !== rt) return;
        let raw = String(result && result.content || '').trim();
        raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch (e) {
          const s = raw.indexOf('{');
          const eIdx = raw.lastIndexOf('}');
          if (s >= 0 && eIdx > s) {
            try { parsed = JSON.parse(raw.slice(s, eIdx + 1)); } catch (_) { parsed = null; }
          }
        }
        if (!parsed || (!Array.isArray(parsed.always) && !Array.isArray(parsed.recall))) {
          throw new Error('AI 分層回傳格式無法解析');
        }
        const alwaysSet = new Set((Array.isArray(parsed.always) ? parsed.always : []).map(function (x) { return String(x || '').trim(); }));
        const recallSet = new Set((Array.isArray(parsed.recall) ? parsed.recall : []).map(function (x) { return String(x || '').trim(); }));
        let alwaysCount = 0;
        let recallCount = 0;
        codeMap.forEach(function (item, code) {
          if (recallSet.has(code) && !alwaysSet.has(code)) {
            item.tier = 'recall';
            recallCount++;
          } else {
            item.tier = 'always';
            alwaysCount++;
          }
        });
        mem.lastTieredAt = Date.now();
        saveChatMemory();
        rt.statusText = '自動分層完成：常駐 ' + alwaysCount + ' 條、聊到才帶 ' + recallCount + ' 條。';
      } catch (e) {
        rt.statusText = '自動分層失敗：' + (e && e.message ? e.message : '未知錯誤');
      } finally {
        rt.isUpdating = false;
        if (memoryRuntime[roomId] === rt && isViewingRoomMemory(roomId) && !ui.memEdit) deps.render(false);
      }
    }

    async function draftMemberImpression(roomId) {
      const room = getRooms().find(function (r) { return r && !r.isGroup && r.id === roomId; });
      if (!room) return;
      const rt = getMemoryRuntime(roomId);
      if (rt.isUpdating) return;
      if (!isProfileReady(apiState.active)) {
        await loadApiSettings();
        if (memoryRuntime[roomId] !== rt || rt.isUpdating) return;
      }
      if (!isProfileReady(apiState.active)) {
        rt.statusText = '尚未讀到可用的主線 AI 設定，無法起草私下印象。';
        deps.render(false);
        return;
      }
      const mem = getRoomMemory(roomId);
      const m = MEMBERS[roomId];
      const memberName = m ? m.fullName : roomId;
      const memberShort = m ? m.name : roomId;
      const prof = getPlayerProfile() || {};
      const relObj = (prof.relations && prof.relations[roomId]) || {};
      const relLabel = String(relObj.relation || '').trim() || '好朋友';
      const nick = String(relObj.nickname || '').trim();
      const aboutList = getItemsForRoomSection('aboutYou', roomId).map(function (it) { return '- ' + it.text; }).join('\n');
      const sharedMems = (mem.sharedMemories || []).filter(function (it) { return it && it.text && getMemoryTier(it) !== 'archived'; })
        .map(function (it) { return '- ' + it.text; }).join('\n');
      const recentLogs = (mem.logs || []).slice(0, 10).map(function (l) {
        return (l.date ? l.date + '｜' : '') + (l.summary || '');
      }).filter(Boolean).join('\n');
      const recentMsgs = (room.messages || []).filter(function (msg) { return msg && !msg.failed && String(msg.text || '').trim(); })
        .slice(-40).map(function (msg) {
          if (msg.from === 'call') {
            return window.MaydayChatCall?.memoryExcerpt?.(msg, memberShort, 420) || '';
          }
          const who = msg.from === 'scene' ? '場景過場' : (msg.from === 'me' ? '你' : memberShort);
          return who + '：' + String(msg.text || '').trim();
        }).join('\n');

      const sysPrompt = [
        '你是五月天的' + memberName + '，請用你自己的眼光與感受，整理一份你私下對「你」（玩家）的個人印象筆記。',
        '【寫作原則】',
        '1. 用台灣繁體中文，稱呼對方為「你」，寫出只有你這個角度會注意到的相處手感、她的個性眉角、她表達情緒或需要安慰時的樣子、你們之間特別的默契或你私心覺得她可愛／在意的地方。',
        '2. 不要照抄「關於你」裡的純客觀履歷（如住哪裡、養什麼寵物），也不要寫成日記流水帳，而是提煉成你對這個人的理解與互動心得。',
        '3. 不限字數與句數，完全依目前你們的關係深淺與互動多寡自然決定篇幅：剛認識或互動少就輕鬆寫幾句；交情深、回憶多就自然分段寫豐滿，沒有硬性上限。',
        '4. 若下方已有「原本的私下印象」，請在保留原本仍準確的細膩觀察的前提下，把新互動的體會自然融進去長大或微調，不要把原本寫得好的感受隨便洗掉。',
        '5. 只輸出純文字內容，不要加 JSON、標題或程式碼框。'
      ].join('\n');

      const userParts = [
        '目前你們的關係：' + relLabel + (nick ? '（你私下叫她：' + nick + '）' : ''),
        mem.impression && mem.impression.trim() ? ('【原本的私下印象（請保留準確的部分並自然融合更新）】\n' + mem.impression.trim()) : '',
        aboutList ? ('【已知客觀資料（僅供背景參考，勿照抄）】\n' + aboutList) : '',
        sharedMems ? ('【你們的共同回憶】\n' + sharedMems) : '',
        recentLogs ? ('【近期對話日誌】\n' + recentLogs) : '',
        recentMsgs ? ('【近期對話原文】\n' + recentMsgs) : ''
      ].filter(Boolean).join('\n\n');

      rt.isUpdating = true;
      rt.statusText = '正在請 ' + memberShort + ' 整理對你的私下印象…';
      ui.impressionOpen = true;
      deps.render(false);

      try {
        const result = await getConnection().callLLM([
          { role: 'system', content: sysPrompt },
          { role: 'user', content: userParts }
        ], null, null, apiState.active, null, { kind:'memory', title:window.MaydayDiagnostics.member(roomId)+' · 聊天記憶' });
        if (memoryRuntime[roomId] !== rt) return;
        const draft = String(result && result.content || '').trim().replace(/^```(?:\w+)?\s*/i, '').replace(/\s*```$/i, '').trim();
        if (!draft) throw new Error('AI 沒有回傳可用文字');
        ui.impressionOpen = true;
        ui.impressionEdit = { roomId: roomId, text: draft, fromAi: true };
        rt.statusText = '私下印象草稿已產生，確認或修改後按「儲存」才會生效。';
      } catch (e) {
        rt.statusText = '起草私下印象失敗：' + (e && e.message ? e.message : '未知錯誤');
      } finally {
        rt.isUpdating = false;
        if (memoryRuntime[roomId] === rt) deps.render(false);
      }
    }

    function findAutoMemoriesFrom(roomId, fromIdx) {
      if (!roomId || !Number.isFinite(Number(fromIdx))) return [];
      const minIdx = Number(fromIdx);
      const hits = [];
      SHARED_MEM_KEYS.forEach(function (secKey) {
        const list = getSharedMemoryList(secKey);
        list.forEach(function (it) {
          if (it && it.sourceRoomId === roomId && Number.isFinite(Number(it.sourceMsgIdx)) && Number(it.sourceMsgIdx) >= minIdx) {
            hits.push({ section: secKey, id: it.id, label: String(it.text || '').slice(0, 20) });
          }
        });
      });
      const rm = getRoomMemory(roomId);
      if (rm && Array.isArray(rm.logs)) {
        rm.logs.forEach(function (l) {
          if (l && l.sourceRoomId === roomId && Number.isFinite(Number(l.sourceMsgIdx)) && Number(l.sourceMsgIdx) >= minIdx) {
            hits.push({ section: 'logs', roomId: roomId, id: l.id, label: String(l.summary || '對話紀錄').slice(0, 20) });
          }
        });
      }
      return hits;
    }

    function removeAutoMemoriesByRefs(refs) {
      if (!Array.isArray(refs) || !refs.length) return 0;
      let removed = 0;
      const bySec = {};
      refs.forEach(function (r) {
        if (!r || !r.section || !r.id) return;
        if (!bySec[r.section]) bySec[r.section] = new Set();
        bySec[r.section].add(r.id);
      });
      SHARED_MEM_KEYS.forEach(function (secKey) {
        if (!bySec[secKey]) return;
        const list = getSharedMemoryList(secKey);
        const before = list.length;
        const next = list.filter(function (it) { return !(it && bySec[secKey].has(it.id)); });
        if (next.length !== before) {
          getChatMemory().shared[secKey] = next;
          removed += (before - next.length);
        }
      });
      if (bySec.logs) {
        refs.forEach(function (r) {
          if (r && r.section === 'logs' && r.roomId) {
            const rm = getRoomMemory(r.roomId);
            if (rm && Array.isArray(rm.logs)) {
              const before = rm.logs.length;
              rm.logs = rm.logs.filter(function (l) { return !(l && bySec.logs.has(l.id)); });
              removed += (before - rm.logs.length);
            }
          }
        });
      }
      if (removed > 0) saveChatMemory();
      return removed;
    }

    return {
      ALL_MEM_ROOM_IDS,
      findAutoMemoriesFrom,
      removeAutoMemoriesByRefs,
      SHARED_MEM_KEYS,
      MEMORY_SECTIONS,
      isSharedMemorySection,
      defaultRoomMemory,
      defaultSharedMemory,
      makeMemoryId,
      normalizeWhoKnows,
      normalizeMemoryItems,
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
      getChatDayDate,
      getChatDayKey,
      formatChatDayLabel,
      getPersonalContextMessages,
      findFinishedDayBatch,
      formatMemoryUpdatedAt,
      getUnsummarizedStartIndex,
      getUnsummarizedMessages,
      getUnsummarizedRealMessages,
      getMemoryTier,
      getTierReminderInfo,
      formatMemoryForPrompt,
      formatGroupMemoryForPrompt,
      buildExemptMemorySlot,
      buildBlindBoxMemorySlot,
      recordSpokenMemoryHits,
      runMemoryTiering,
      draftMemberImpression,
      updateRoomMemory,
      maybeTriggerAutoMemory
    };
  }

  return { create };
})();
