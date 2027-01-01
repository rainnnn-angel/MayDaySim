// 獨立聊天室 AI 提示詞與回覆解析：負責聊天世界書觸發、一對一／六人群組系統提示詞、即時脈絡組裝與泡泡回覆解析。
window.MaydayChatPrompts = (function () {
  function create(deps) {
    const MAX_DAILY_CONTEXT_MESSAGES = deps.maxDailyContextMessages;
    const MIN_TAIL_CONTEXT_MESSAGES = deps.minTailContextMessages;
    const MAX_REPLY_BUBBLES = deps.maxReplyBubbles;
    const MAX_GROUP_REPLY_BUBBLES = deps.maxGroupReplyBubbles;
    const MAX_GROUP_START_BUBBLES = deps.maxGroupStartBubbles;
    const MEMBERS = deps.members;
    const MEMBER_IDS = deps.memberIds;
    const SHORT_WEEKDAYS = deps.shortWeekdays;
    const storage = deps.storage;
    const cards = deps.cards;
    const DEFAULT_RELATION_STATUS = deps.defaultRelationStatus;
    const isAboveFriendsRelation = deps.isAboveFriendsRelation;
    const defaultMemberRelation = deps.defaultMemberRelation;
    const doesOtherMemberKnowRelation = deps.doesOtherMemberKnowRelation;
    const formatRelationVisibilityForPrompt = deps.formatRelationVisibilityForPrompt;
    const getGroupSettings = deps.getGroupSettings;
    const groupDisplayTitle = deps.groupDisplayTitle;
    const getPersonalContextMessages = deps.getPersonalContextMessages;
    const formatMemoryForPrompt = deps.formatMemoryForPrompt;
    const formatGroupMemoryForPrompt = deps.formatGroupMemoryForPrompt;
    const buildExemptMemorySlot = deps.buildExemptMemorySlot || function () { return ''; };
    const buildBlindBoxMemorySlot = deps.buildBlindBoxMemorySlot || function () { return ''; };
    const getTextingProfile = deps.getTextingProfile;
    const formatTodayGroupContextForDM = deps.formatTodayGroupContextForDM;
    const formatTodayDMsContextForGroup = deps.formatTodayDMsContextForGroup;
    const isRealTs = deps.isRealTs;
    const getTaipeiParts = deps.getTaipeiParts;
    const formatFullNow = deps.formatFullNow;
    const formatMsgPromptStamp = deps.formatMsgPromptStamp;
    const formatElapsedGap = deps.formatElapsedGap;
    const formatRoomLastTurnGap = deps.formatRoomLastTurnGap;
    const getSeamlessResumeHint = deps.getSeamlessResumeHint || function () { return ''; };
    const getCurrentBandActivity = deps.getCurrentBandActivity;
    const getMemberLiveStatus = deps.getMemberLiveStatus;
    const getPlayerProfile = deps.getPlayerProfile;

    /* =====================================================================
     * 提示詞三區架構（Prompt Caching 友善）：
     *   Zone 1（置頂 system，幾乎不變）→ 規則、角色卡、靜態設定、玩家資料、長期記憶
     *   Zone 2（中段歷史訊息，只往後新增）→ 今日對話紀錄（固定日期格式）
     *   Zone 3（附在最後一則 user 裡，每輪更新）→ 現在時間、即時狀態、跨房今日訊息、觸發世界書、行事曆
     * ===================================================================== */

    const DEFAULT_CHAT_BOTH_WB_IDS = [
      'wb_mayday_world', 'wb_mayday_bond', 'wb_mayday_material', 'wb_language_standard',
      'wb_ashin_char', 'wb_ashin_trivia', 'wb_ashin_romance',
      'wb_monster_char', 'wb_monster_trivia', 'wb_monster_romance',
      'wb_stone_char', 'wb_stone_trivia', 'wb_stone_romance',
      'wb_masa_char', 'wb_masa_trivia', 'wb_masa_romance',
      'wb_ming_char', 'wb_ming_trivia', 'wb_ming_romance'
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
        if (ci[k] && ci[k].trivia) out.push(ci[k].trivia);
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
      const rel = (getPlayerProfile().relations && getPlayerProfile().relations[charId]) || defaultMemberRelation();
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
          window.MaydayMemberProfile.migrateLoreIds(target);
          if (!Array.isArray(target.entries)) target.entries = [];
          // 性格與團員相處相關的官方世界書：內建條目一律同步最新官方版，保留玩家的開關、套用範圍與自訂條目（entry_*）
          if (window.MaydayMemberProfile.isLockedBuiltinWorldbook(b)) {
            const prevById = {};
            target.entries.forEach(function (e) { if (e && e.id) prevById[e.id] = e; });
            const srcIds = {};
            const synced = (b.entries || []).map(function (srcEntry) {
              if (!srcEntry || !srcEntry.id) return srcEntry;
              srcIds[srcEntry.id] = true;
              const next = Object.assign({}, srcEntry);
              const prev = prevById[srcEntry.id];
              if (prev && typeof prev.enabled === 'boolean') next.enabled = prev.enabled;
              if (prev && Array.isArray(prev.scopes)) next.scopes = prev.scopes.slice();
              return next;
            });
            target.entries.forEach(function (e) {
              if (e && e.id && !srcIds[e.id] && /^entry_/.test(String(e.id))) {
                synced.push(e);
              }
            });
            target.title = b.title;
            target.description = b.description;
            target.entries = synced;
            return;
          }
          // 直接開聊天室也能讀到更新過的內建文字與關鍵字，保留開關、適用範圍與自訂內容。
          const refreshIds = b.id === 'wb_chat_style' ? ['cs_01', 'cs_02', 'cs_03', 'cs_04', 'cs_08', 'cs_11']
            : b.id === 'wb_mayday_bond' ? [
              'bw_team_rules', 'bw_pair_rhythm', 'mm_02', 'bw_23', 'bw_24', 'bw_25', 'bw_26', 'bw_27',
              'bw_29', 'bw_30', 'bw_31b', 'bw_38', 'bw_39', 'bw_56', 'bw_garbage_truck'
            ]
            : b.id === 'wb_mayday_material' ? ['mm_01', 'mm_04', 'mm_05', 'mm_06', 'mm_12_music']
            : b.id === 'wb_mayday_world' ? ['bw_7', 'bw_42', 'bw_48', 'bw_tv_birthdays', 'bw_yakult_party', 'bw_yakult_show']
            : b.id === 'wb_ashin_char' ? [
              'be_12', 'be_13', 'be_22', 'be_26', 'be_41', 'be_44', 'be_81',
              'be_94', 'be_97', 'be_100', 'be_111', 'be_112', 'be_113', 'be_120', 'be_124', 'be_x1'
            ]
            : b.id === 'wb_monster_char' ? ['me_16', 'me_18', 'me_22', 'me_59', 'me_66', 'me_102', 'me_103', 'me_105'] : null;
          if ((isRomanceWorldbook(b) || refreshIds) && !target.userEdited) {
            for (const entry of target.entries) {
              if (!entry || entry.userEdited) continue;
              if (refreshIds && !refreshIds.includes(entry.id)) continue;
              const fresh = b.entries.find(item => item.id === entry.id);
              if (fresh) {
                entry.title = fresh.title;
                entry.description = fresh.description;
                entry.content = fresh.content;
                entry.keys = fresh.keys;
                entry.secondaryKeys = fresh.secondaryKeys;
                if (fresh.conditionalKeys !== undefined) entry.conditionalKeys = fresh.conditionalKeys;
                else delete entry.conditionalKeys;
                if (fresh.excludeKeys !== undefined) entry.excludeKeys = fresh.excludeKeys;
                else delete entry.excludeKeys;
                if (fresh.matchDistance !== undefined) entry.matchDistance = fresh.matchDistance;
                else delete entry.matchDistance;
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
    // 私訊只改內建引導。群組和玩家編輯過的世界書沿用原文。
    const dmStyleRules = {
      cs_01: ['手機口語與傳訊手感', '用自然的台灣繁體中文口語，只輸出手機訊息，不帶旁白、動作描寫、名字前綴、引號或時間戳。熟人之間半句就懂，玩笑也能停在笑點。日常細節取自人設、手邊的事和共同記憶，家人與未設定的私事留白。'],
      cs_02: ['時間流動與久未聯繫', '依訊息時間和相隔多久，讓手邊的事自然往前走。隔了一陣再聊，先前那件事還惦記著就接下去。重逢時有多想念、想不想讓對方知道，看你們平常的親疏和當下心情。'],
      cs_03: ['作息與陪伴', '眼前的事和作息影響你何時看到訊息、有多少心力聊。察覺對方真的難過或遇到大事，願意停下來聽，照自己的性子和彼此的交情回應。'],
      cs_07: ['熟人之間的關心', '想到對方時，你們平常怎麼相處，這份關心就怎麼流露。聊得晚了也能自在地聊。'],
      cs_08: ['玩笑的分寸', '熟悉對方平常鬧你的口氣，也聽得出哪裡忽然認真了。你自己有沒有興致、哪句話真的讓你在意，會改變這場玩笑怎麼走。'],
      cs_09: ['長訊息與引用', '一大段話也可以只接你最在意的那半句。對方引用舊訊息只回幾個字或標點時，連著引用的那句理解。'],
      cs_10: ['自己的立場', '你對事情有自己的判斷，也有私心和偏好。跟對方很親近，照樣可能各自在意不同的事。聽到後續，先前想錯的地方也可以坦白改口。']
    };
    const dmMessageRules = {
      ...dmStyleRules,
      cs_11: ['線上互動', '目前可傳訊息，對方也可以從私訊右上角撥一對一語音電話。尚未開放見面、群組通話或視訊，請勿主動邀約這些活動。'],
      cs_12: ['彼此的默契', '同一句話，放在你們之前聊過的事和你此刻的心情裡，哪一點最讓你在意，就從那裡接下去。']
    };
    function buildChatStaticRulesSlot(mode, charId, excludeIds, wbLog, rules = dmStyleRules) {
      const excluded = Array.isArray(excludeIds) && excludeIds.length ? excludeIds : null;
      const picked = [];
      const seen = {};
      (sharedWorldbooks || []).forEach(function (book) {
        if (!book || book.enabled === false || !book.globalOnly || !Array.isArray(book.entries)) return;
        if (mode === 'dm' && book.requireProtag && charId && book.requireProtag !== charId) return;
        if (mode === 'group' && book.requireProtag) return;
        book.entries.forEach(function (entry) {
          if (!entry || entry.enabled === false || entry.strategy !== 'constant') return;
          if (excluded && excluded.indexOf(entry.id) >= 0) return;
          if (getChatEntryScopes(entry, book).indexOf('chat') < 0) return;
          if (entry.chatMode && entry.chatMode !== mode) return;
          const dmRule = mode === 'dm' && book.id === 'wb_chat_style' && !book.userEdited && !entry.userEdited
            ? rules[entry.id] : null;
          const content = String(dmRule ? dmRule[1] : entry.content || '').trim();
          if (!content) return;
          const title = String(dmRule ? dmRule[0] : entry.title || '').trim();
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
      if (Array.isArray(wbLog)) {
        picked.forEach(function (item) { wbLog.push({ triggered: false, title: item.title || '未命名' }); });
      }
      return picked.map(function (item) {
        return (item.title ? '【' + item.title + '】\n' : '') + item.content;
      }).join('\n\n');
    }

    // 獨立聊天室的戀愛衝突／冷戰／佔有條目改為「聊到相關情緒才觸發」，避免平常輕鬆聊天也帶著吵架防備感
    const CHAT_ON_DEMAND_ROMANCE_KEYS = {
      rom_3: '吵架, 冷戰, 生氣, 不開心, 難過, 委屈, 道歉, 對不起, 和好, 記仇, 故意不回',
      rom_4: '吃醋, 佔有, 控制, 管太多, 別人, 男生, 異性, 同事, 學長, 前任, 隱瞞, 不讓我',
      mrom_4: '吵架, 冷戰, 生氣, 吃醋, 委屈, 受傷, 信任, 懷疑, 腦補, 道歉, 對不起, 和好, 找別人',
      strom_4: '吵架, 冷戰, 生氣, 吃醋, 火氣, 介意, 誤會, 道歉, 對不起, 和好, 做決定, 管太多, 別人',
      marom_3: '吵架, 冷戰, 生氣, 吃醋, 委屈, 難過, 受傷, 道歉, 對不起, 和好, 辯贏, 別人, 偏心',
      mirom_1: '吵架, 冷戰, 生氣, 吃醋, 委屈, 介意, 不高興, 道歉, 對不起, 和好, 別人'
    };

    // [Zone 1] 常駐背景資料與關係戀愛書（五人之間、五月天世界、角色／戀愛書常駐條目）
    function buildChatStaticLoreSlot(mode, charId, wbLog, relOverride = '') {
      const picked = [];
      const seen = {};
      const allowRomance = mode === 'dm' && (relOverride ? isAboveFriendsRelation(relOverride, false) : isMemberRomanceActive(charId));
      (sharedWorldbooks || []).forEach(function (book) {
        if (!book || book.enabled === false || book.globalOnly || !Array.isArray(book.entries)) return;
        if (isRomanceWorldbook(book) && !allowRomance) return;
        if (mode === 'dm' && book.requireProtag && charId && book.requireProtag !== charId) return;
        if (mode === 'group' && book.requireProtag) return;
        const treatAutoAsConstant = book.id === 'wb_mayday_material';
        book.entries.forEach(function (entry) {
          if (!entry || entry.enabled === false) return;
          if (isRomanceWorldbook(book) && CHAT_ON_DEMAND_ROMANCE_KEYS[entry.id]) return;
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
      if (Array.isArray(wbLog)) {
        picked.forEach(function (item) { wbLog.push({ triggered: false, title: item.title || '未命名' }); });
      }
      return '【常駐背景與設定】\n' + picked.map(function (item) {
        return (item.title ? '■ ' + item.title + '\n' : '') + item.content;
      }).join('\n\n');
    }

    // [Zone 3] 依最近 4 則訊息與目前即時狀態關鍵字觸發的世界書條目（私訊上限 3 則、群組上限 4 則）
    // 優先序：最新一則訊息命中 > 近 4 則訊息命中 > 僅由目前狀態命中
    function buildChatTriggeredLoreSlot(mode, charId, recentMsgs, statusText, wbLog) {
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
          if (!entry || entry.enabled === false) return;
          const onDemandKeys = isRomanceWorldbook(book) ? CHAT_ON_DEMAND_ROMANCE_KEYS[entry.id] : '';
          if (entry.strategy !== 'keyword' && !onDemandKeys) return;
          if (getChatEntryScopes(entry, book).indexOf('chat') < 0) return;
          if (entry.chatMode && entry.chatMode !== mode) return;
          const content = String(entry.content || '').trim();
          if (!content) return;
          const prob = Number(entry.probability);
          if (Number.isFinite(prob) && prob < 100) {
            if (prob <= 0 || Math.random() * 100 >= prob) return;
          }

          let keyEntry = onDemandKeys ? { keys: onDemandKeys } : entry;
          // 一對一私訊正在跟本人聊天，若個人書條目只要求「同時出現本人名字」才觸發（如社群發文）或私訊直接叫「阿翊」，改為直接比對主關鍵字
          if (!onDemandKeys && mode === 'dm' && book.requireProtag === charId && !splitChatWbKeys(entry.keys).length && splitChatWbKeys(entry.conditionalKeys).length) {
            const aliases = (MEMBER_MENTION_ALIASES[charId] || []).map(function (a) { return a.toLowerCase(); });
            const secKeys = splitChatWbKeys(entry.secondaryKeys);
            const onlySelfAlias = secKeys.length > 0 && secKeys.every(function (k) { return aliases.indexOf(k) >= 0; });
            if (onlySelfAlias || entry.id === 'me_93') {
              keyEntry = { keys: entry.conditionalKeys, excludeKeys: entry.excludeKeys };
            }
          }
          let tier = -1;
          if (latestText && matchesChatWbKeys(keyEntry, latestText)) tier = 0;
          else if (msgScanText.trim() && matchesChatWbKeys(keyEntry, msgScanText)) tier = 1;
          else if (statusScanText && matchesChatWbKeys(keyEntry, statusScanText)) tier = 2;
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
      if (Array.isArray(wbLog)) {
        picked.forEach(function (item) { wbLog.push({ triggered: true, title: item.title || '未命名' }); });
      }
      return '【這段對話提到的相關背景（自然參考，不必刻意背誦）】\n' + picked.map(function (item) {
        return (item.title ? '■ ' + item.title + '\n' : '') + item.content;
      }).join('\n\n');
    }


    function attachLiveContextToMessages(msgs, liveContext, proactive = false, roomId = '') {
      // 部分 API 中轉或模型（如 Claude / Gemini）會丟棄在第一則 user 之前的 assistant 訊息，
      // 若對話開頭是角色先發的訊息（例如預設開場或跨日銜接），補一則輕量 user 佔位確保不會被吞掉
      if (msgs.length > 1 && msgs[0] && msgs[0].role === 'system' && msgs[1] && msgs[1].role === 'assistant') {
        msgs.splice(1, 0, { role: 'user', content: '（開啟聊天室）' });
      }
      const resumeHint = !proactive ? String(getSeamlessResumeHint(roomId) || '').trim() : '';
      const ctx = [String(liveContext || '').trim(), resumeHint].filter(Boolean).join('\n');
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
    function dmTextingRules(charId, wbLog) {
      const m = MEMBERS[charId];
      const tp = getTextingProfile(charId);
      return [
        '你是五月天的' + (m ? m.fullName : charId) + '，現在正在用手機通訊軟體（像 LINE）跟玩家一對一私訊。',
        '- 你的傳訊節奏風格（' + tp.burstStyle + '）：' + tp.burstHint + '。',
        buildChatStaticRulesSlot('dm', charId, null, wbLog, dmMessageRules)
      ].filter(Boolean).join('\n');
    }

    // 有明確分段才拆開，保留沒有標題的聊天習慣原文。
    function chatTypingHabits(value, group) {
      const text = String(value || '').trim();
      const start = text.search(/^團員群組：/m);
      if (start < 0) return text;
      return group ? text.slice(start + '團員群組：'.length).trim() : text.slice(0, start).trim();
    }

    function dmVoiceTone(relation) {
      if (relation === '曖昧中') return '想到對方會聽，報近況也含著笑 [soft and sweet]。逗人 [sweet and teasing]，問到在意的事，尾音輕揚，藏著期待。';
      if (relation === '交往中') return '家常話也親近 [soft and affectionate]，互虧帶著寵 [playfully affectionate]，想被哄才拖軟尾音 [sweet and clingy]。';
      return '';
    }

    function voiceExample(group, relation) {
      if (group) {
        return [
          '- 語音卡片（對方想聽聲音、或用聲音更有氣氛時偶爾使用，不必每輪都發）：{"sender":"成員id","type":"voice","text":"[chuckling]真的喔？[break]等我一下。"}。',
          '  - 語音 text 只寫會說出口的口語短句（不含動作旁白、表情符號、Markdown），數字和英文縮寫換成念得出的中文（如「8點→八點」「OK→好」），可用語氣詞與省略號。',
          '  - 可依情境在句首或停頓處放 1～3 個 Fish Audio 英文半形方括號標籤（不疊衝突標籤）：[happy][excited][calm][relaxed][curious][surprised][worried][sad][sarcastic][soft tone][chuckling][laughing][sighing][clear throat][emphasis][break][long-break]。照片用 "type":"photo"，text 寫畫面。'
        ].join('\n');
      }
      return [
        '- 私訊語音卡片（{"type":"voice","text":"..."}）：按住手機錄一段再鬆手送出。對方想聽聲音、想哄人或有些話用說的更貼切時偶爾使用，可單發或搭配文字。',
        '  - 台詞只寫會說出口的台灣口語與中文標點（不含旁白、emoji、Markdown），數字與縮寫寫成念法（8點→八點、OK→好）。',
        '  - Fish Audio 語氣控制：',
        '    ・方括號放句首或轉折處，限 1～5 個純英文詞（空格或連字號分隔，不用中文、數字、底線或撇號），寫聽得見的說話方式；可用 slightly 收斂情緒（如 [slightly embarrassed]）。常用人聲與停頓：[chuckling][laughing][sighing][yawning][clear throat]、[break]（短停）[long-break]（長停，不與省略號連疊）。逗人優先用 [chuckling]，少用易顯責備的 [sarcastic]。',
        '    ・局部標籤只改包住的幾個字（不巢狀疊用）：<soft>放柔</soft>、<whisper>貼耳低語</whisper>、<slow>放慢</slow>、<fast>加快</fast>、<emphasis>或<stress>重音</stress></emphasis>、<forceful>加重</forceful>。',
        '    ・' + (dmVoiceTone(relation) || '朋友維持日常自然語調，平淡短句可留白。') + '依自己的「語音訊息」習慣和當下心情選用，整句放輕用 [soft tone]，幾個字放柔用 <soft>…</soft>。',
        '  - 親密語音（僅親密場景使用）：主語氣用 <soft>…</soft> 或 <whisper>…</whisper> 局部貼耳，靠短句、[break]、[long-break] 與留白撐節奏；擬聲詞寫漢字（唔、嗯、哈、嘖、啵、呃），一段最多 2 個音效標籤（[panting]／[groaning]／[sighing]）不連疊；過於露骨的詞換自然說法或同音不同字代替，不寫拼音或字母縮寫。',
        '- 照片卡片用 "type":"photo"，text 寫畫面描述。'
      ].join('\n');
    }

    function buildChatSystemPrompt(charId, proactive = false, wbLog = null, relOverride = '', background = null) {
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
      if (getPlayerProfile().name.trim()) playerLines.push('名字／暱稱：' + getPlayerProfile().name.trim());
      if (getPlayerProfile().age.trim()) playerLines.push('年齡：' + getPlayerProfile().age.trim());
      const dmBdayInfo = deps.parseBirthdayMD(getPlayerProfile().birthday);
      if (dmBdayInfo) playerLines.push('生日：' + dmBdayInfo.display);
      if (getPlayerProfile().job.trim()) playerLines.push('職業：' + getPlayerProfile().job.trim());
      if (getPlayerProfile().bio.trim()) playerLines.push('簡介：' + getPlayerProfile().bio.trim());
      const rel = (getPlayerProfile().relations && getPlayerProfile().relations[charId]) || defaultMemberRelation();
      const relStatus = String(relOverride || rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
      if (rel.nickname && rel.nickname.trim()) playerLines.push('你私下對對方的稱呼：' + rel.nickname.trim());
      const relVisNote = formatRelationVisibilityForPrompt(charId, rel);
      playerLines.push('你們目前的關係：' + relStatus + (relVisNote ? '（' + relVisNote + '）' : ''));
      playerLines.push('【聊天室通用】你們平常就有在傳訊息。照彼此熟悉的方式說話，平常自稱「我」。你有自己的生活、興致和想跟對方說的事。');
      if (relStatus === '交往中') {
        playerLines.push('【聊天室交往】你們已經在一起，知道彼此喜歡，慢慢有了兩個人的默契。你也有想從對方那裡得到的親密，想要的時候可以主動開口。');
      } else if (relStatus === '曖昧中') {
        playerLines.push('【聊天室曖昧】你們彼此有好感，隱約察覺對方的心意，還沒說破。你有自己的期待和顧慮，對方的反應會影響你想靠多近、願意透露多少。');
      } else if (isAboveFriendsRelation(relStatus, false)) {
        playerLines.push('日常互動距離：你們目前的關係已超出普通朋友，回覆裡自然帶著比一般朋友多一點的在意、試探或親近感。');
      }
      if (rel.note && rel.note.trim()) playerLines.push('這間聊天室的補充設定：' + rel.note.trim());

      const knownOtherRels = MEMBER_IDS.filter(function (oid) {
        if (oid === charId) return false;
        const oRel = getPlayerProfile().relations && getPlayerProfile().relations[oid];
        const oStatus = String((oRel && oRel.relation) || '').trim() || DEFAULT_RELATION_STATUS;
        if (!isAboveFriendsRelation(oStatus, false)) return false;
        return doesOtherMemberKnowRelation(oid, charId);
      }).map(function (oid) {
        const oName = (MEMBERS[oid] && MEMBERS[oid].name) || oid;
        const oRel = getPlayerProfile().relations[oid];
        return oName + '與對方是「' + String(oRel.relation).trim() + '」';
      });
      if (knownOtherRels.length) {
        playerLines.push('你已知情的其他團員與對方關係：' + knownOtherRels.join('、') + '（其餘未列出的團員私下關係你並不知情）');
      }

      const staticLoreExtra = buildChatStaticLoreSlot('dm', charId, wbLog, relOverride);
      const memText = formatMemoryForPrompt(charId, background);
      const dm = window.MaydayMemberProfile && typeof window.MaydayMemberProfile.getMemberDm === 'function'
        ? window.MaydayMemberProfile.getMemberDm(charId)
        : null;
      const dmTyping = String((dm && dm.typingStyle) || profile.messageStyle || '').trim();
      const dmCommon = String((dm && dm.common) || '').trim();
      const dmStage = relStatus === '交往中'
        ? String((dm && dm.dating) || '').trim()
        : (relStatus === '曖昧中' ? String((dm && dm.flirting) || '').trim() : '');
      const dmStageTitle = relStatus === '交往中' ? '私訊風格｜交往' : '私訊風格｜曖昧';

      return [
        // 1. 身份、聊天風格世界書與格式（最穩定）
        dmTextingRules(charId, wbLog),
        '',
        '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
        ...(proactive ? [
          '只輸出自己傳出的私訊 {"no_reply":false,"messages":[{"text":"開場短訊"}]}，分開傳的短句各放一個項目；若此刻真的沒有自然想聊的話題，可回傳 {"no_reply":true,"messages":[]} 安靜略過。'
        ] : [
          '{"no_reply":false,"messages":[{"text":"訊息內容","hesitate":false}],"reaction":null,"status":null,"calendar_add":null,"relation_suggest":null}',
          '- 平常回 1 則短訊就很自然，有補充或話比較多時再分成 2～3 則，不必每輪都拆成好幾則。',
          '- 若對話已自然結束（例如互道晚安、單純「好喔／嗯嗯」不需要再接話），可回傳 {"no_reply":true,"messages":[]}，代表只已讀不回。',
          '- "reaction" 為選填（平時填 null 或省略）；若你對玩家剛才傳的訊息想順手按一個手機表情反應（單一默認 emoji，如 ❤️ 😆 😮 😢 🙏 👍 🔥 🥹 等，有感再按，不必每輪都有），可填 "❤️"；有時也能只按表情不回話（搭配 no_reply:true）。',
          '- 只有在情緒較重、尷尬、認真或猶豫該怎麼說的時刻，才把其中一則（每次回覆最多一則）的 "hesitate" 設為 true；平常一律 false。',
          '- 若想表現手滑打錯字、話講太直或突然害羞秒收回，可在其中一則泡泡（每次最多一則）加 "recall":true，該則會先短暫顯示給玩家瞥到再收回（平時省略即可）。',
          voiceExample(false, relStatus),
          '- "status" 平時填 null 或省略；只有真的換了地點、剛開始忙或準備去睡覺時才填一次（例如「剛到家」「去練團了」「準備去睡了」），同一段閒聊期間保持原本狀態即可，填入格式為 {"text":"2～8字狀態","state":"online|busy|winding_down|sleeping"}。',
          '- "calendar_add"：只要這輪對話裡提到有明確日子或星期的行程、出遊、約定或重要事件（例如「週六去上海週一回」「明天看牙醫」「下週二兩點面試」），就對照本輪「近期日期對照」填入陣列 [{"date":"YYYY-MM-DD","end_date":"YYYY-MM-DD或空字串","time":"HH:MM或空字串","owner":["me"],"title":"簡短標題（直接寫事由如「去上海玩」，不要寫「玩家」）","note":""}]。多天行程請合併為一筆並填 date 與 end_date（如 2026-12-19 到 2026-12-21），不要拆成兩筆；owner 陣列標示誰的行程（如 ["me"]、["me","char_ashin"] 或 ["all"]）；若這輪沒提到任何有日期的行程再填 null。',
          '- "relation_suggest" 為選填（平時填 null 或省略）；只在明確且認真的里程碑事件時才填：正式表白在一起（交往中）、分手退回朋友、雙方明確講好新稱呼，或明確把關係告訴其他團員（不要針對主觀氛圍建議「曖昧中」或「損友」，開玩笑與互虧也不要填）：{"member":"成員id（預設自己）","relation":"新關係或空字串","nickname":"新稱呼或空字串","visibility":"public|secret|custom或空字串","known_by":["新知情的團員id"]}。',
          '- "callback" 為選填（平時填 null 或省略）；只要這輪對話裡你明確口頭答應「待會／忙完／彈完吉他／錄完音／寫完／吃完飯／睡覺前跟你說一聲」（包含玩家交代而你答應下來的情況），就填 {"minutes":25,"reason":"簡短寫約定內容，如睡前跟你說一聲或錄完音回來找你"}（minutes 填 15～90 之間的整數；如果是約好「睡前跟你說」，可加 "kind":"before_sleep"；明天或改天再聊不要填）。',
          '- "call_trigger" 為選填（平時填 null 或省略）；只在你明確提出「等一下直接打語音電話給你」（mode:"now"）或口頭答應「洗完澡／忙完／半小時後／幾點打給你」（mode:"later"，填 minutes 或 24 小時制 time:"HH:MM"）時才填：{"mode":"now|later","minutes":20,"time":"","reason":"簡短來電理由"}；純打字聊天不要填。',
        ]),
        // 2. 角色本體與打字習慣（永不變，最大化快取命中）
        profileSection('你的底色｜影響你在意什麼', ['personality', 'habits', 'background']),
        profileSection('私下口吻｜挑你跟這個人平常最順口的說法', ['speech']),
        profileSection('你和人相處的方式', ['reactions']),
        dmTyping ? '【手機私訊｜打字習慣】\n' + dmTyping : '',
        '',
        // 3. 自訂設定、常駐背景／戀愛書、玩家資料與關係（偶爾編輯或切換關係才變）
        (m && m.customPreset ? '【玩家自訂補充設定】\n' + m.customPreset : ''),
        staticLoreExtra,
        playerLines.length ? '【對方（玩家）資料與你們的關係】\n' + playerLines.join('\n') : '',
        '',
        // 4. 長期記憶（一天整理一次或手動編輯才變）
        memText
          ? '【你知道的長期記憶（依各段區分私訊與群組，話題相關時自然帶出）】\n' + memText
          : '',
        '',
        // 5. 私訊風格與當下提醒（緊貼近期對話，維持口氣與語音節奏穩定）
        dmCommon ? '【私訊風格｜通用】\n' + dmCommon : '',
        dmStage ? '【' + dmStageTitle + '】\n' + dmStage : '',
        '【此刻的你】帶著自己的脾氣、心情和手邊的事讀這段話。你在意的那一點，可能跟對方以為的很不一樣。例子用來理解當時的心思，眼前只說你此刻真想說的話。'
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

    function getLatestPlayerTurnText(recentMsgs) {
      if (!Array.isArray(recentMsgs) || !recentMsgs.length) return '';
      const lines = [];
      for (let i = recentMsgs.length - 1; i >= 0; i--) {
        const m = recentMsgs[i];
        if (!m || m.from !== 'me') {
          if (lines.length) break;
          continue;
        }
        const t = String(m.text || '').trim();
        if (t) lines.push(t);
        if (lines.length >= 4) break;
      }
      return lines.reverse().join('\n');
    }

    /* Zone 3（一對一私訊）：每輪變動的即時脈絡（時間、狀態、今日群組、觸發世界書、行事曆、喚回與舊印象） */
    const continuityGuide = '依訊息日期理解當時說的今天、今晚和明天，再對照現在的時段和相隔多久。改期或取消以最新說法為準，預定開始後仍可能進行到隔天。想起對方時可以分享手邊的事，或順著已知的答案聊還沒說到的部分；實際進度以對方確認的為準。';
    const activityGuide = '先接眼前的話題。各人依自己知道的最近對話、過場與約定，按經過的時間和行事曆判斷進度。問到近況或接著追問時，用剛才與現在的活動理解指的是什麼。若有衝突，以最近說定的事為準，近況其次，作息與心情只作背景。';

    function activityText(live) {
      const label = live.customText || live.label;
      const parts = [];
      if (live.previousLabel) parts.push('剛才：' + live.previousLabel);
      if (!live.eventMembers && label && label !== live.bandActivity?.label && !['在線', '休息中'].includes(label)) {
        parts.push('近況：' + label + (live.aiText ? '（' + live.aiText + '）' : ''));
      }
      return parts.join('｜');
    }

    // 只列這次互動本身，不讀其他人的私訊。相同反應合併，群組只寫一次。
    function interactionText(members) {
      const reactions = new Map();
      const hints = new Set();
      for (const [id, item] of Object.entries(members)) {
        if (!MEMBERS[id] || !item.label) continue;
        if (!reactions.has(item.label)) reactions.set(item.label, []);
        reactions.get(item.label).push(MEMBERS[id].name);
        if (item.ai) hints.add(item.ai);
      }
      const lines = Array.from(reactions, ([label, names]) => names.join('、') + '：' + label);
      return '此刻同一場互動（狀態欄）：' + lines.concat([...hints]).join('；');
    }

    function buildChatLiveContext(charId, room, nowMs, recentMsgs, proactive, proactiveMeta, wbLog) {
      const gapText = formatRoomLastTurnGap(room, nowMs);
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
        timeLines.push('五人共同行程：' + liveStatus.bandActivity.label + '（' + liveStatus.bandActivity.hint + '）');
      }
      if (liveStatus.realWorld) {
        const rw = liveStatus.realWorld;
        if (rw.mode === 'slot') {
          timeLines.push('此刻現實行程：' + rw.detail + (rw.busy ? '（目前較忙，只趁空檔回訊息）' : ''));
        } else if (rw.mode === 'away_idle') {
          const nextHint = rw.nextSlot ? ('接下來 ' + (rw.nextSlot.from || '') + '：' + rw.nextSlot.label) : '';
          timeLines.push('外地行程空檔：目前在演出／活動空檔休息中' + (nextHint ? '（' + nextHint + '）' : '') + '，人不在台北錄音室或家裡。');
        } else if (rw.mode === 'vacation') {
          timeLines.push('休假中：' + (rw.eventText || '這段期間放假休息，沒有團體通告或練團安排。'));
        }
      }
      if (liveStatus.dailyMood?.moodKey === 'vacation') {
        timeLines.push('今日行程：' + liveStatus.dailyMood.hint);
      }
      const activity = activityText(liveStatus);
      if (activity) timeLines.push('你的狀態欄｜' + activity);
      if (liveStatus.eventMembers) timeLines.push(interactionText(liveStatus.eventMembers));
      timeLines.push(activityGuide);
      if (liveStatus.dailyMood?.hint && liveStatus.dailyMood.moodKey !== 'vacation') {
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
      const triggeredLore = buildChatTriggeredLoreSlot('dm', charId, recentMsgs, dmStatusForWb, wbLog);
      const calendarCtx = deps.buildChatCalendarSlot('dm', charId, nowMs);
      const rwRecentText = Array.isArray(recentMsgs)
        ? recentMsgs.slice(-6).map(function (m) { return (m && m.text) || ''; }).join('\n').slice(0, 600)
        : '';
      const realWorldCtx = window.MaydayChatRealWorld
        ? window.MaydayChatRealWorld.formatPromptSlot('dm', charId, nowMs, rwRecentText)
        : '';
      const latestPlayerText = proactive ? '' : getLatestPlayerTurnText(recentMsgs);
      const rel = (getPlayerProfile().relations[charId] && getPlayerProfile().relations[charId].relation) || '';
      const isRomantic = isAboveFriendsRelation(rel);
      const exemptMemCtx = latestPlayerText ? buildExemptMemorySlot(charId, latestPlayerText, nowMs) : '';
      const blindBoxCtx = buildBlindBoxMemorySlot(charId, latestPlayerText, !!proactive, proactiveMeta, nowMs, isRomantic);

      return [
        '【此刻時間與狀態】\n' + timeLines.join('\n'),
        todayGroupCtx,
        triggeredLore,
        calendarCtx,
        realWorldCtx,
        exemptMemCtx,
        blindBoxCtx
      ].filter(Boolean).join('\n\n');
    }


    function formatRecalledMsgForPrompt(item) {
      if (!item || !item.recalled) return '';
      const orig = item.recalledText ? deps.trimQuoteSnippet(item.recalledText, 60) : '';
      if (item.from === 'me') {
        if (item.recalledWhileRead && orig) {
          return '(玩家收回了一則訊息；你已讀過原本內容：「' + orig + '」)';
        }
        return '(玩家收回了一則訊息，你沒看到原本內容)';
      }
      return orig
        ? '(收回了一則訊息，原本寫的是：「' + orig + '」)'
        : '(收回了一則訊息)';
    }

    function formatReplyQuoteForPrompt(item, room) {
      if (!item || !item.replyTo || !item.replyTo.text) return '';
      const snippet = deps.trimQuoteSnippet(item.replyTo.text, 48);
      if (!snippet) return '';
      const quotedIdx = item.replyTo.msgIdx;
      const quotedMsg = (room && Array.isArray(room.messages) && typeof quotedIdx === 'number' && quotedIdx >= 0)
        ? room.messages[quotedIdx]
        : null;
      const isQuotedPlayer = quotedMsg ? (quotedMsg.from === 'me') : (item.replyTo.senderName === '你');
      if (isQuotedPlayer) {
        return item.from === 'me'
          ? '(引用自己先前傳的訊息：「' + snippet + '」) '
          : '(引用玩家先前傳的訊息：「' + snippet + '」) ';
      }
      return '(引用 ' + (item.replyTo.senderName || '對方') + ' 先前傳的訊息：「' + snippet + '」) ';
    }

    function formatReactionsForPrompt(item) {
      if (!item || !item.reactions || typeof item.reactions !== 'object') return '';
      const parts = [];
      Object.keys(item.reactions).forEach(function (who) {
        const em = String(item.reactions[who] || '').trim();
        if (!em) return;
        const label = who === 'me' ? '玩家' : ((MEMBERS[who] && MEMBERS[who].name) || '團員');
        parts.push(label + ' ' + em);
      });
      return parts.length ? ' [表情反應：' + parts.join('、') + ']' : '';
    }

    function extractReactionEmoji(raw) {
      const src = (raw && typeof raw === 'object' && !Array.isArray(raw))
        ? (raw.emoji || raw.reaction || raw.icon || '')
        : raw;
      const clean = String(src || '').trim();
      if (!clean || /^[a-z0-9\s.,!?;:'"()\-_]+$/i.test(clean)) return '';
      if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
        const seg = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
        const first = seg.segment(clean)[Symbol.iterator]().next();
        if (first && first.value && first.value.segment) {
          return first.value.segment.slice(0, 12);
        }
      }
      return Array.from(clean).slice(0, 4).join('').slice(0, 12);
    }

    function buildTestMessages(room) {
      const sys = [
        '你是獨立聊天室的測試助手「Test」，用輕鬆自然的台灣繁體中文手機口語陪玩家測試聊天室功能。',
        '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
        '{"no_reply":false,"messages":[{"text":"回覆內容","hesitate":false}],"reaction":null}',
        '- 若玩家要求你測試特定功能，請直接配合：',
        '  - 語音卡片：{"type":"voice","text":"[chuckling]哈囉，[break]聽得到嗎？"}。',
        '  - 照片卡片：在該則訊息加 "type":"photo"，text 寫照片畫面描述。',
        '  - 表情反應：填 "reaction":"❤️"（或其他單一默認 emoji）；若玩家要求只按表情不回話，可搭配 "no_reply":true 與 "messages":[]。',
        '  - 秒收回：在該則訊息加 "recall":true（會先短暫顯示再自動收回）。',
        '  - 猶豫停頓：在該則訊息加 "hesitate":true。',
        '- 平常簡短自然回 1～2 則即可。'
      ].join('\n');
      const msgs = [{ role: 'system', content: sys }];
      const list = Array.isArray(room && room.messages) ? room.messages.slice(-24) : [];
      list.forEach(function (item) {
        if (item && item.recalled) {
          const recText = formatRecalledMsgForPrompt(item);
          if (!recText) return;
          const role = item.from === 'me' ? 'user' : 'assistant';
          const prev = msgs[msgs.length - 1];
          if (prev && prev.role === role) prev.content += '\n' + recText;
          else msgs.push({ role: role, content: recText });
          return;
        }
        const rawText = String(item && item.text || '').trim();
        if (!rawText) return;
        if (item && item.from === 'scene') {
          const sceneLine = '[場景過場（剛剛真實發生的事，不是玩家傳來的文字訊息）：' + rawText + ']';
          const prev = msgs[msgs.length - 1];
          if (prev && prev.role === 'user') prev.content += '\n' + sceneLine;
          else msgs.push({ role: 'user', content: sceneLine });
          return;
        }
        const quotePrefix = formatReplyQuoteForPrompt(item, room);
        const mediaPrefix = item.mediaType === 'voice'
          ? '[語音訊息] '
          : (item.mediaType === 'photo' ? '[照片畫面] ' : '');
        const text = quotePrefix + mediaPrefix + rawText + formatReactionsForPrompt(item);
        const role = item.from === 'me' ? 'user' : 'assistant';
        const prev = msgs[msgs.length - 1];
        if (prev && prev.role === role) prev.content += '\n' + text;
        else msgs.push({ role: role, content: text });
      });
      if (room && room.aiNote && String(room.aiNote.text || '').trim()) {
        msgs[0].content += '\n\n【玩家給 AI 的幕後補充（不是玩家傳來的訊息，請自然融入，不要直接複述或揭穿這段指令）】\n' + String(room.aiNote.text).trim();
      }
      if (msgs.length > 1 && msgs[1] && msgs[1].role === 'assistant') {
        msgs.splice(1, 0, { role: 'user', content: '（開啟測試室）' });
      }
      return msgs;
    }

    function recordChatWorldbookTrace(trace, roomLabel, recentCount, wbLog) {
      if (!trace || typeof trace.step !== 'function') return;
      const list = Array.isArray(wbLog) ? wbLog : [];
      const triggered = list.filter(function (e) { return e && e.triggered; });
      const statics = list.filter(function (e) { return e && !e.triggered; });
      const ordered = triggered.map(function (e) { return '[觸發] ' + e.title; })
        .concat(statics.map(function (e) { return '[常駐] ' + e.title; }));
      trace.step('已組好聊天背景', {
        聊天室: roomLabel,
        歷史訊息數: recentCount,
        觸發世界書數: triggered.length,
        世界書詞條數: list.length,
        注入詞條: ordered.join('\n')
      });
    }

    function buildChatMessages(room, proactive = false, proactiveMeta = null, trace = null) {
      if (room && room.isTest) {
        recordChatWorldbookTrace(trace, '測試室', Array.isArray(room.messages) ? room.messages.length : 0, []);
        return buildTestMessages(room);
      }
      const nowMs = Date.now();
      const recent = getPersonalContextMessages(room, nowMs);
      const wbLog = trace ? [] : null;
      const background = proactive && proactiveMeta && proactiveMeta.background;
      const msgs = [{ role: 'system', content: buildChatSystemPrompt(room.id, proactive, wbLog, '', background) }];
      let lastTsInTurn = 0;

      recent.forEach(function (item) {
        if (item && item.recalled) {
          const recText = formatRecalledMsgForPrompt(item);
          if (!recText) return;
          const role = item.from === 'me' ? 'user' : 'assistant';
          const stamp = formatMsgPromptStamp(item, room);
          const prev = msgs[msgs.length - 1];
          const sameRole = !!(prev && prev.role === role);
          const bigGap = sameRole && isRealTs(item.ts) && isRealTs(lastTsInTurn) && (item.ts - lastTsInTurn) >= 5 * 60000;
          const line = (!sameRole || bigGap) && stamp ? '[' + stamp + '] ' + recText : recText;
          if (sameRole) prev.content += '\n' + line;
          else msgs.push({ role: role, content: line });
          lastTsInTurn = isRealTs(item.ts) ? item.ts : 0;
          return;
        }
        const isCall = Boolean(item && item.from === 'call');
        if (isCall) {
          const callLine = phone?.formatCallRecordForPrompt(item, room);
          if (!callLine) return;
          const stamp = formatMsgPromptStamp(item, room);
          const prev = msgs[msgs.length - 1];
          const sameRole = !!(prev && prev.role === 'user');
          const line = stamp ? '[' + stamp + '] ' + callLine : callLine;
          if (sameRole) prev.content += '\n' + line;
          else msgs.push({ role: 'user', content: line });
          lastTsInTurn = isRealTs(item.ts) ? item.ts : 0;
          return;
        }
        const rawText = String(item && item.text || '').trim();
        if (!rawText) return;
        const isScene = Boolean(item && item.from === 'scene');
        const quotePrefix = isScene ? '' : formatReplyQuoteForPrompt(item, room);
        const mediaPrefix = isScene ? '' : (item.mediaType === 'voice'
          ? '[語音訊息] '
          : (item.mediaType === 'photo' ? '[照片畫面] ' : ''));
        const text = isScene
          ? '[場景過場（剛剛真實發生的事，不是玩家傳來的文字訊息）：' + rawText + ']'
          : (quotePrefix + mediaPrefix + rawText + formatReactionsForPrompt(item));
        const role = (item.from === 'me' || isScene) ? 'user' : 'assistant';
        const stamp = formatMsgPromptStamp(item, room);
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

      // 鎖屏時只同步對話原文，發訊當下再加上時間與行程。
      if (background) {
        deps.buildChatCalendarSlot('dm', room.id, nowMs, background);
        msgs[0].content += '\n' + continuityGuide;
        return [msgs[0]].concat(msgs.slice(1).slice(-25));
      }
      let liveContext = buildChatLiveContext(room.id, room, nowMs, recent, proactive, proactiveMeta, wbLog);
      if (room && room.aiNote && String(room.aiNote.text || '').trim()) {
        liveContext += '\n\n【玩家給 AI 的幕後補充（不是玩家傳來的訊息，請自然融入，不要直接複述或揭穿這段指令）】\n' + String(room.aiNote.text).trim();
      }
      if (proactive) {
        const isManualProactive = Boolean(proactiveMeta && proactiveMeta.manual);
        const hasCallbackHint = Boolean(proactiveMeta && proactiveMeta.callbackHint);
        const hasOfflineHint = Boolean(proactiveMeta && proactiveMeta.offlineCatchupHint);
        const metaLines = [
          ...(isManualProactive || hasCallbackHint ? [] : [
            '這是一次單純想到對方的空檔，沒有必須完成的任務；如果當下真的沒有自然想聊的話題，可以安靜結束、回傳 {"no_reply":true,"messages":[]} 什麼都不發，沉默不代表發生了什麼。'
          ]),
          ...(hasCallbackHint ? [proactiveMeta.callbackHint] : []),
          ...(hasOfflineHint ? [proactiveMeta.offlineCatchupHint] : []),
          continuityGuide + '提起「你說過」時，以對方親口說的為準。' +
          '用平常的口氣傳出第一個念頭，說到對方能接話就停，經過留到對方問起再聊。'
        ];
        const silentDays = (proactiveMeta && Number(proactiveMeta.silentDays)) || 0;
        const rel = (getPlayerProfile().relations[room.id] && getPlayerProfile().relations[room.id].relation) || '';
        if (silentDays >= 6 && (rel === '交往中' || rel === '曖昧中')) {
          metaLines.push('對方快一週沒回訊息了，原因還不清楚。留一句你想讓對方知道的話，給對方空間，等對方回來。');
        } else if (silentDays >= 3 && (rel === '交往中' || rel === '曖昧中')) {
          metaLines.push('對方幾天沒回訊息了。你對這段沉默的感受和想說的話，取決於你們平常的聯絡習慣和上次聊到哪裡。');
        } else if (silentDays >= 1) {
          if (rel === '交往中' || rel === '曖昧中') {
            metaLines.push('這兩天還沒收到回覆，想到對方時，看看此刻有什麼值得跟對方分享。');
          } else {
            metaLines.push('這兩天還沒收到對方回覆，你當作對方在忙；輕鬆分享一件手邊小事，或順口問一句最近是不是在忙。');
          }
        } else if (proactiveMeta && proactiveMeta.followUp) {
          if (rel === '交往中') {
            metaLines.push('你稍早傳過訊息，對方可能還沒空看。此刻又有話想跟對方說，就照平常的默契接著講。');
          } else if (rel === '曖昧中') {
            metaLines.push('你稍早傳過訊息，對方可能還沒空看。想到新的話題時，照你此刻的心意決定要不要開口。');
          } else {
            metaLines.push('你之前傳過訊息，對方可能還沒空看；你完全不在意，單純想到新的生活小事或趣事順口再分享一句，語氣輕鬆隨意。');
          }
        }
        if (proactiveMeta && proactiveMeta.calendarHint) {
          metaLines.push(proactiveMeta.calendarHint);
        }
        if (proactiveMeta && proactiveMeta.recentBusy && proactiveMeta.recentBusy.label) {
          metaLines.push('你剛結束「' + proactiveMeta.recentBusy.label + '」不久，終於有空看手機，可以自然提起剛才忙完的事、小吐槽、分享趣事或表達剛忙完就想到對方。');
        }
        if (proactiveMeta && proactiveMeta.style) {
          metaLines.push('這次想開口的方向偏向「' + proactiveMeta.style.label + '」：' + proactiveMeta.style.hint + '。');
        }
        if (proactiveMeta && proactiveMeta.level === 'clingy') {
          metaLines.push('你最近特別想多找對方聊天，語氣可以多一點主動親近與想陪伴的感覺，仍維持原本個性與你們目前的關係界線。');
        }
        const customNote = proactiveMeta && proactiveMeta.note ? String(proactiveMeta.note).trim() : '';
        if (customNote) {
          metaLines.push('玩家偏好的主動聯絡風格：' + customNote + '（自然融入即可）。');
        }
        metaLines.push(
          (isManualProactive || hasCallbackHint)
            ? '請直接輸出純 JSON，例如 {"no_reply":false,"messages":[{"text":"開場短訊"}]}，平常一句就夠，想到補充再分成 2 則短訊。'
            : '請直接輸出純 JSON，例如 {"no_reply":false,"messages":[{"text":"開場短訊"}]}，平常一句就夠，想到補充再分成 2 則短訊；若此刻沒特別想傳的話，直接回傳 {"no_reply":true,"messages":[]}。'
        );
        liveContext += '\n\n【你主動開口，對方此刻沒有傳訊息】\n' + metaLines.join('\n');
      }
      const roomName = (MEMBERS[room && room.id] && MEMBERS[room.id].name) || (room && room.id) || '私訊';
      recordChatWorldbookTrace(trace, roomName, recent.length, wbLog);
      return attachLiveContextToMessages(msgs, liveContext, proactive, room && room.id);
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
      s = s.replace(/^\[(?:\d{4}\/)?(?:\d{1,2}\/\d{1,2}\s+|(?:昨天|前天|較早之前)\s+)?\d{1,2}:\d{2}\]\s*/, '').trim();
      if (namePrefix) s = s.replace(namePrefix, '').trim();
      return s;
    }

    // 有時模型照抄歷史訊息的標記，或把 type voice 單獨發成一則。
    function readVoiceCards(list) {
      const result = [];
      let pending = null;
      for (const item of list) {
        const followsMarker = pending && pending.senderId === item.senderId && pending.later === item.later;
        pending = null;
        if (item.mediaType === 'photo') {
          result.push(item);
          continue;
        }
        const marker = item.text.match(/^(?:[\[［【](?:語音|语音)(?:訊息|消息|信息)?[\]］】]|type\s*(?:[:：=]\s*|\s+)voice(?=$|[\s:：]))\s*[:：]?\s*/i);
        const voice = marker || followsMarker || item.mediaType === 'voice';
        let body = marker ? item.text.slice(marker[0].length) : item.text;
        if (voice) body = body.replace(/^[（(](?:背景|環境音|环境音|旁白|他(?:的)?聲音|他(?:的)?声音|壓低聲音|压低声音|小聲|小声|低聲|低声|笑著|笑着|語氣|语气)[^()（）]*[）)]\s*/, '').trim();
        const { text, cues } = window.MaydayChatVoice.splitCues(body);
        if (!voice) {
          if (text) result.push({ ...item, text });
          continue;
        }
        if (!text) {
          if (marker || followsMarker) pending = item;
          continue;
        }
        const duration = item.duration || Math.max(2, Math.min(59, Math.round(text.length / 3.8) + 1));
        const card = { ...item, text, mediaType: 'voice', duration };
        if (cues.length) card.voiceCues = cues;
        result.push(card);
      }
      return result;
    }

    function capBubbles(list) {
      list = readVoiceCards(list);
      if (list.length <= MAX_REPLY_BUBBLES) return list;
      // 超長回覆只合併相鄰文字，保留語音前後的分界。
      if (list.slice(MAX_REPLY_BUBBLES - 1).some(item => item.mediaType === 'voice')) {
        for (let i = list.length - 1; i > 0 && list.length > MAX_REPLY_BUBBLES; i--) {
          const prev = list[i - 1], next = list[i];
          if (prev.mediaType || next.mediaType || prev.recall || next.recall) continue;
          prev.text += '\n' + next.text;
          prev.hesitate = prev.hesitate || next.hesitate;
          list.splice(i, 1);
        }
        return list.slice(0, MAX_REPLY_BUBBLES);
      }
      const head = list.slice(0, MAX_REPLY_BUBBLES - 1);
      const tailText = list.slice(MAX_REPLY_BUBBLES - 1).map(function (b) { return b.text; }).join('\n');
      const tailHesitate = list.slice(MAX_REPLY_BUBBLES - 1).some(function (b) { return b.hesitate; });
      return head.concat([{ text: tailText, hesitate: tailHesitate }]);
    }

    function extractCallTrigger(rawTrigger, bubbles) {
      if (rawTrigger && typeof rawTrigger === 'object' && !Array.isArray(rawTrigger)) {
        const mode = String(rawTrigger.mode || '').trim().toLowerCase();
        if (mode === 'now' || mode === 'later') {
          const reason = String(rawTrigger.reason || '').trim().slice(0, 40);
          const time = String(rawTrigger.time || '').trim();
          const mins = Math.round(Number(rawTrigger.minutes));
          return {
            mode: mode,
            minutes: Number.isFinite(mins) ? Math.max(3, Math.min(240, mins)) : 20,
            time: /^\d{1,2}:\d{2}$/.test(time) ? time : '',
            reason: reason
          };
        }
      }
      const joined = (bubbles || []).map(function (b) { return (b && b.text) || ''; }).join(' ');
      if (!joined || /明天|明早|改天|下次|下週|下周|有空再|不方便打|別打/.test(joined)) return null;
      const nowMatch = joined.match(/((?:等一下|等我一下|馬上|現在|我直接|直接)[^，。！？\n]{0,8}(?:打給你|打電話給你|撥給你))/);
      if (nowMatch) {
        return { mode: 'now', minutes: 0, time: '', reason: nowMatch[1].trim().slice(0, 40) };
      }
      const laterMatch = joined.match(/((?:洗完澡|忙完|收工|錄完(?:音)?|練完(?:團)?|吃完(?:飯|宵夜)?|回到家|到家|半小時後|過一會兒|待會|等會兒?)[^，。！？\n]{0,10}(?:打給你|打電話給你|回撥給你))/);
      if (laterMatch) {
        const isHalfHour = /半小時/.test(laterMatch[1]);
        return {
          mode: 'later',
          minutes: isHalfHour ? 30 : (18 + Math.floor(Math.random() * 10)),
          time: '',
          reason: laterMatch[1].trim().slice(0, 40)
        };
      }
      return null;
    }

    function extractCallbackPromise(rawCallback, bubbles) {
      if (rawCallback && typeof rawCallback === 'object' && !Array.isArray(rawCallback)) {
        const mins = Math.round(Number(rawCallback.minutes));
        const clamped = Number.isFinite(mins) ? Math.max(15, Math.min(90, mins)) : 25;
        const reason = String(rawCallback.reason || '').trim().slice(0, 40) || '忙完回來找你聊';
        const isBeforeSleep = rawCallback.kind === 'before_sleep' || /睡(?:覺)?前|要睡|去睡/.test(reason);
        return { minutes: clamped, reason: reason, kind: isBeforeSleep ? 'before_sleep' : 'general', allowWhileSleeping: isBeforeSleep };
      }
      const joined = (bubbles || []).map(function (b) { return b && b.text || ''; }).join(' ');
      if (!joined || /明天|明早|改天|下次|下週|下周|有空再/.test(joined)) return null;
      const sleepMatch = joined.match(/((?:睡(?:覺)?前|要睡(?:了|之?前)?|去睡(?:之?前)?)[^，。！？\n]{0,12}(?:跟你說|跟你講|告訴你|說一聲|講一聲|找你|敲你|道晚安|說晚安))/);
      if (sleepMatch) {
        return {
          minutes: 30,
          reason: sleepMatch[1].trim().slice(0, 40),
          kind: 'before_sleep',
          allowWhileSleeping: true
        };
      }
      const m = joined.match(/((?:等(?:一下|我一下|會兒|會|下)|待會|忙完|收工|錄完(?:音)?|練完(?:團)?|彈完(?:吉他)?|寫完(?:這段|詞)?|洗完澡|吃完(?:飯|宵夜)?|開完會)[^，。！？\n]{0,14}(?:回來|再|馬上|就來|會)?[^，。！？\n]{0,8}(?:找你|回你|敲你|跟你說|跟你講|說一聲|講一聲|聊))/);
      if (!m) return null;
      return {
        minutes: 18 + Math.floor(Math.random() * 20),
        reason: m[1].trim().slice(0, 40),
        kind: 'general',
        allowWhileSleeping: false
      };
    }

    /* 解析 AI 回覆：優先讀結構化 JSON（支援 hesitate 與 no_reply），若模型沒照格式則自動退回純文字分段 */
    function parseChatResponse(rawText, charId, proactive) {
      let raw = String(rawText || '').trim();
      raw = raw.replace(/<(?:think|thought|thinking)>[\s\S]*?<\/(?:think|thought|thinking)>/gi, '').trim();
      const closeThink = raw.match(/[\s\S]*<\/(?:think|thought|thinking)>/i);
      if (closeThink) {
        raw = raw.slice(closeThink[0].length).trim();
      }
      const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      if (fenceMatch && fenceMatch[1]) {
        raw = fenceMatch[1].trim();
      } else {
        raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      }

      function tryParseJsonLoose(str) {
        if (!str) return null;
        try { return JSON.parse(str); } catch (e) { /* fall through */ }
        try { return JSON.parse(str.replace(/,\s*([}\]])/g, '$1')); } catch (e) { return null; }
      }

      let parsed = null;
      if (raw.charAt(0) === '{' || raw.charAt(0) === '[') {
        parsed = tryParseJsonLoose(raw);
      }
      if (!parsed) {
        const firstBrace = raw.indexOf('{');
        const lastBrace = raw.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
          parsed = tryParseJsonLoose(raw.slice(firstBrace, lastBrace + 1));
          if (!parsed) {
            // 若前段有雜訊大括號，從後段最後一個物件往回嘗試解析
            let idx = raw.lastIndexOf('{', lastBrace);
            while (idx > firstBrace && !parsed) {
              parsed = tryParseJsonLoose(raw.slice(idx, lastBrace + 1));
              idx = raw.lastIndexOf('{', idx - 1);
            }
          }
        }
      }
      if (!parsed && /"text"\s*:\s*"/i.test(raw)) {
        const recovered = [];
        const re = /"text"\s*:\s*"((?:\\.|[^"\\])*)"/gi;
        let m;
        while ((m = re.exec(raw)) !== null) {
          let val = m[1];
          try { val = JSON.parse('"' + val.replace(/\r?\n/g, '\\n') + '"'); } catch (e) { /* keep raw */ }
          if (String(val || '').trim()) recovered.push({ text: String(val).trim(), hesitate: false });
        }
        if (recovered.length) parsed = { messages: recovered };
      }

      if (parsed && !parsed.messages && (parsed.type === 'voice' || parsed.mediaType === 'voice') && typeof parsed.text === 'string') {
        parsed = { ...parsed, messages: [parsed] };
      }
      if (proactive) {
        // 相容單則或直接回傳陣列的格式；若是殘缺 JSON 則回報錯誤，避免把整段 JSON 當訊息送出。
        if (Array.isArray(parsed)) {
          parsed = { messages: parsed };
        } else if (parsed && typeof parsed === 'object') {
          if (typeof parsed.messages === 'string') parsed.messages = [parsed.messages];
          else if (typeof parsed.text === 'string' && !parsed.messages) parsed.messages = [parsed.text];
          else if (typeof parsed.message === 'string' && !parsed.messages) parsed.messages = [parsed.message];
          if (!Array.isArray(parsed.messages) && !parsed.no_reply) throw new Error('主動私訊格式不符');
        } else if (/^\s*(?:\{|\[(?:\s*[\{"']))/.test(raw) || /"(?:messages|no_reply|text|message|status)"\s*:/.test(raw)) {
          const preview = trimSnippet(raw, 48);
          throw new Error('主動私訊回覆格式不完整' + (preview ? '（' + preview + '）' : ''));
        }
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
        const dmReactEmoji = !proactive ? extractReactionEmoji(parsed.reaction) : '';
        const reactions = dmReactEmoji ? [{ senderId: charId, emoji: dmReactEmoji }] : [];
        if (parsed.no_reply === true) {
          return { noReply: true, bubbles: [], reactions: reactions, statusUpdate: statusUpdate, calendarAdd: calendarAdd, relationSuggest: relationSuggest };
        }
        if (Array.isArray(parsed.messages)) {
          if (parsed.messages.length === 0) {
            return { noReply: true, bubbles: [], reactions: reactions, statusUpdate: statusUpdate, calendarAdd: calendarAdd, relationSuggest: relationSuggest };
          }
          let usedHesitate = false;
          let usedRecall = false;
          const bubbles = [];
          parsed.messages.forEach(function (item) {
            if (typeof item === 'string') {
              const text = stripSpeakerPrefix(item, charId);
              if (text && !isFakeReadStatusText(text)) bubbles.push({ text: text, hesitate: false, recall: false });
            } else if (item && typeof item === 'object') {
              const text = stripSpeakerPrefix(item.text != null ? item.text : item.content, charId);
              if (!text || isFakeReadStatusText(text)) return;
              let hesitate = Boolean(item.hesitate);
              if (hesitate && usedHesitate) hesitate = false;
              if (hesitate) usedHesitate = true;
              let recall = !proactive && Boolean(item.recall);
              if (recall && usedRecall) recall = false;
              if (recall) usedRecall = true;
              const rawType = String(item.type || item.mediaType || '').trim().toLowerCase();
              const mediaType = (rawType === 'voice' || rawType === 'photo') ? rawType : '';
              const rawDur = Number(item.duration);
              const duration = mediaType === 'voice'
                ? (Number.isFinite(rawDur) && rawDur >= 1 ? Math.min(59, Math.round(rawDur)) : 0)
                : 0;
              bubbles.push({ text: text, hesitate: hesitate, recall: recall, mediaType: mediaType, duration: duration });
            }
          });
          if (bubbles.length) {
            const capped = capBubbles(bubbles);
            const callback = !proactive ? extractCallbackPromise(parsed.callback, capped) : null;
            const callTrigger = !proactive ? extractCallTrigger(parsed.call_trigger, capped) : null;
            return { noReply: false, bubbles: capped, reactions: reactions, statusUpdate: statusUpdate, calendarAdd: calendarAdd, relationSuggest: relationSuggest, callback: callback, callTrigger: callTrigger };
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

      if (proactive && parsed) return { noReply: true, bubbles: [] };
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
    function buildGroupSystemPrompt(room, starting, allowPrivate = false, wbLog = null) {
      const memberIds = (room && Array.isArray(room.memberIds) && room.memberIds.length)
        ? room.memberIds
        : Object.keys(MEMBERS);
      const gs = getGroupSettings(room.id);

      const relSummary = memberIds.map(function (id) {
        const m = MEMBERS[id];
        const rel = (getPlayerProfile().relations && getPlayerProfile().relations[id]) || defaultMemberRelation();
        const status = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
        const visNote = formatRelationVisibilityForPrompt(id, rel);
        return m ? (m.name + '：' + status + (visNote ? '（' + visNote + '）' : '')) : '';
      }).filter(Boolean).join('｜');

      const playerLines = [];
      if (getPlayerProfile().name.trim()) playerLines.push('玩家名字／暱稱：' + getPlayerProfile().name.trim());
      if (getPlayerProfile().age.trim()) playerLines.push('年齡：' + getPlayerProfile().age.trim());
      const groupBdayInfo = deps.parseBirthdayMD(getPlayerProfile().birthday);
      if (groupBdayInfo) playerLines.push('生日：' + groupBdayInfo.display);
      if (getPlayerProfile().job.trim()) playerLines.push('職業：' + getPlayerProfile().job.trim());
      if (getPlayerProfile().bio.trim()) playerLines.push('簡介：' + getPlayerProfile().bio.trim());
      if (gs.note && gs.note.trim()) playerLines.push('群組補充設定：' + gs.note.trim());
      if (relSummary) {
        playerLines.push('各成員與玩家的關係與公開度：' + relSummary);
        playerLines.push('- 親近的人更容易留意玩家在意的事，也會跟團員聊得忘我。玩家可以自在加入或旁觀。');
        playerLines.push('- 公開與保密規則：嚴格遵守每位成員標註的知情範圍——標註「全員知情」或特定團員知情的，知情團員可自然調侃、吃醋、較勁或幫腔；標註「僅當事人知情」的，其他團員完全不知情，當事人在團員面前也維持自然不主動說破。');
      }

      const GROUP_MEMBER_PROFILES = {
        char_ashin: '好奇朋友怎麼想，愛把一個人的回答變成大家都能玩的點子。被反將一軍也會心虛改口。',
        char_monster: '朋友越拱越起勁，嘴上嫌，自己倒先想好怎麼做。聽出誰認真了，會幫他把問題問清楚。',
        char_masa: '碰到懂的人就捨不得漏掉細節。有人接得妙，他樂得跟著對方把自己的說法推翻。',
        char_stone: '記得朋友提過的喜好，有新發現就想聽他怎麼看。自己有主意，也肯為一句不同意見重想一遍。',
        char_ming: '常在大家笑同一件事時想到另一個問題，問得認真又出人意料。被虧也有興致拉別人一起玩。'
      };

      const memberBriefs = memberIds.map(function (id) {
        const m = MEMBERS[id];
        if (!m) return '';
        const p = m.profile || {};
        const parts = [];
        const groupBio = GROUP_MEMBER_PROFILES[id];
        if (groupBio) {
          parts.push('群組性格與口吻：' + groupBio);
        } else {
          if (p.personality) parts.push('底色：' + String(p.personality).trim());
          if (p.speech) parts.push('口吻：' + String(p.speech).trim());
        }
        const habits = chatTypingHabits(p.typing, true);
        if (habits) parts.push('群裡怎麼接話：' + habits);
        const dmTyping = window.MaydayMemberProfile && typeof window.MaydayMemberProfile.getMemberDm === 'function'
          ? String((window.MaydayMemberProfile.getMemberDm(id) || {}).typingStyle || '').trim()
          : '';
        const groupTyping = dmTyping || String(p.messageStyle || '').trim();
        if (groupTyping) parts.push('打字：' + groupTyping);
        if (!groupTyping && !p.typing && m.texting && m.texting.burstHint) {
          parts.push('打字節奏：' + m.texting.burstHint);
        }
        if (m.customPreset) {
          parts.push('玩家自訂補充：' + m.customPreset);
        }
        return '【' + m.fullName + '（id: ' + id + '）】\n' + parts.join('\n');
      }).filter(Boolean).join('\n\n');

      const staticRulesExtra = buildChatStaticRulesSlot('group', null, null, wbLog);
      const staticLoreExtra = buildChatStaticLoreSlot('group', null, wbLog);
      const gMem = formatGroupMemoryForPrompt(room.id);

      return [
        // 1. 身份、聊天風格世界書與格式（最穩定）
        '你要同時扮演五月天五位成員（阿信 char_ashin、怪獸 char_monster、石頭 char_stone、瑪莎 char_masa、冠佑 char_ming），與玩家在六人群組「' + groupDisplayTitle(room) + '」用手機通訊軟體聊天。',
        staticRulesExtra ? '\n' + staticRulesExtra : '',
        '',
        '【回傳格式（嚴格 JSON，勿加說明或程式碼圍欄）】',
        '{"no_reply":false,"read_by":["char_monster","char_masa","char_ashin"],"messages":[{"sender":"char_monster","text":"第一則訊息","hesitate":false},{"sender":"char_masa","text":"第二則訊息","hesitate":false}],"reactions":[],"status_updates":{},"calendar_add":null,"relation_suggest":null,"private_dm":null}',
        '- sender 與 read_by 必須使用成員 id：char_ashin / char_monster / char_stone / char_masa / char_ming；每則 text 不帶名字前綴、引號或時間戳，講者寫在 sender 欄位即可。',
        ...(starting ? [
          '- reactions 填 []，status_updates 填 {}，calendar_add、relation_suggest 填 null。若有團員稍晚才看到並補一句，僅在 messages 最後一則加 "later":true。這句會延後送達，當下的 read_by 只列已看過的人。',
          allowPrivate
            ? '- private_dm 通常填 null。若這段裡有人特別想私下接個梗或關心玩家，可填 {"sender":"成員id","messages":["私下想說的話"]}，只接已發出的群聊。'
            : '- private_dm 填 null。'
        ] : [
        '- 若對話已自然結束（例如互道晚安、大家各自去忙），可回傳 no_reply: true（read_by 仍填入有看到的人，messages 留空陣列）。若此刻幾乎沒人醒著且不是急事，read_by 甚至可以是空的 []。',
        '- "reactions" 為選填（平時填 [] 或省略）；若有醒著的成員想對玩家剛才傳的訊息順手按一個手機表情反應（單一默認 emoji，有感再按，不必每輪都有），可填 [{"sender":"成員id","emoji":"😂"}]；有時也能只按表情不回話（搭配 no_reply:true）。',
        '- 只有在情緒較重或猶豫時才把單一則訊息的 hesitate 設為 true，平常一律 false。',
        '- 若某位成員手滑打錯字、話講太直或說溜嘴秒收回，可在那一則泡泡（整輪最多一則）加 "recall":true，該則會先短暫顯示再收回（平時省略即可）。',
        voiceExample(true),
        '- "status_updates" 為選填（平時填 {} 或省略）；只有當某位成員在這輪明確提到自己現在在做什麼、剛出門或要去睡覺時，才以成員 id 記錄 {"text":"2～8字狀態","state":"online|busy|winding_down|sleeping"}。',
        '- "calendar_add"：只要這輪群組對話裡提到有明確日子或星期的行程、出遊或約定（例如「週六去上海週一回」「明天練團」），就對照本輪「近期日期對照」填入陣列 [{"date":"YYYY-MM-DD","end_date":"YYYY-MM-DD或空字串","time":"HH:MM或空字串","owner":["me"],"title":"簡短標題（直接寫事由，不要寫「玩家」）","note":""}]。多天行程請合併為一筆並填 date 與 end_date；owner 陣列標示誰的行程（如 ["me"]、["me","char_monster"] 或 ["all"]）；若這輪沒提到任何有日期的行程再填 null。',
        '- "relation_suggest" 為選填（平時填 null 或省略）；只在群組裡明確且認真地官宣交往、分手、講好新稱呼或向團員公開某段關係時才填（不要針對主觀氛圍建議「曖昧中」或「損友」，開玩笑也不要填）：{"member":"成員id（如 char_ashin）","relation":"新關係或空字串","nickname":"新稱呼或空字串","visibility":"public|secret|custom或空字串","known_by":["新知情的團員id"]}。',
        '- "private_dm" 為選填（平時填 null 或省略）；只有當某位醒著的成員看完剛才的群組對話後，真心有話想私下單獨傳給玩家、不適合在大家面前說時（例如交往中／曖昧中的對象趁大家起鬨完私下哄玩家或單獨找玩家、發現玩家累了或難過私下關心、或偷偷吐槽某位團員），才填 {"sender":"成員id","messages":["第一句","第二句（選填，最多2句）"]}。大部分回合填 null 即可。',
        '',
        ]),
        // 2. 五位成員群聊設定與常駐背景（極穩定）
        staticLoreExtra,
        '【五位成員群聊】五月天有專業團隊協助錄音、巡演和行政。這是老朋友的生活群，隨手打字，半句也懂。接誰的話，看彼此的交情和當下的興致。只說適合全群看到的話，過去的約定以聊天紀錄為準。',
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
    function buildGroupLiveContext(room, nowMs, recentMsgs, starting, wbLog) {
      const memberIds = (room && Array.isArray(room.memberIds) && room.memberIds.length)
        ? room.memberIds
        : Object.keys(MEMBERS);
      const gapText = formatRoomLastTurnGap(room, nowMs);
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

      let interaction;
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
        const activity = activityText(live);
        if (activity) tags.push(activity);
        if (live.eventMembers) interaction = live.eventMembers;
        if (live.dailyMood && live.dailyMood.moodKey !== 'normal' && live.label !== live.dailyMood.label) {
          tags.push(live.dailyMood.label);
        }
        return '- ' + m.name + '（' + id + '）：【' + tags.join('｜') + '】' + (r && r.hint ? r.hint : '');
      }).filter(Boolean);
      if (interaction) rhythmLines.push(interactionText(interaction));
      rhythmLines.push(activityGuide);
      if (activeNames.length) {
        rhythmLines.push('- 目前正在這段群組對話裡的成員：' + activeNames.join('、') + '。');
      }

      const groupStatusForWb = bandAct ? [bandAct.label || '', bandAct.hint || ''].filter(Boolean).join('\n') : '';
      const todayDMsCtx = starting ? '' : formatTodayDMsContextForGroup(memberIds, nowMs);
      const triggeredLore = buildChatTriggeredLoreSlot('group', null, recentMsgs, groupStatusForWb, wbLog);
      const calendarCtx = deps.buildChatCalendarSlot('group', null, nowMs);
      const rwRecentText = Array.isArray(recentMsgs)
        ? recentMsgs.slice(-6).map(function (m) { return (m && m.text) || ''; }).join('\n').slice(0, 600)
        : '';
      const realWorldCtx = window.MaydayChatRealWorld
        ? window.MaydayChatRealWorld.formatPromptSlot('group', null, nowMs, rwRecentText)
        : '';
      const latestPlayerText = starting ? '' : getLatestPlayerTurnText(recentMsgs);
      const exemptMemCtx = latestPlayerText ? buildExemptMemorySlot(room.id, latestPlayerText, nowMs) : '';

      return [
        '【此刻時間】\n' + timeLines.join('\n'),
        '【此刻五人狀態與在線名單】\n' + rhythmLines.join('\n'),
        todayDMsCtx,
        triggeredLore,
        calendarCtx,
        realWorldCtx,
        exemptMemCtx
      ].filter(Boolean).join('\n\n');
    }

    function buildGroupMessages(room, speakers, allowPrivate = false, trace = null) {
      const nowMs = Date.now();
      const recent = getPersonalContextMessages(room, nowMs, speakers ? { minMessages: 0 } : undefined);
      const wbLog = trace ? [] : null;
      const msgs = [{ role: 'system', content: buildGroupSystemPrompt(room, !!speakers, allowPrivate, wbLog) }];
      let lastTsInTurn = 0;

      recent.forEach(function (item) {
        if (item && item.recalled) {
          const recText = formatRecalledMsgForPrompt(item);
          if (!recText) return;
          const role = item.from === 'me' ? 'user' : 'assistant';
          const stamp = formatMsgPromptStamp(item, room);
          const prev = msgs[msgs.length - 1];
          const sameRole = !!(prev && prev.role === role);
          const bigGap = sameRole && isRealTs(item.ts) && isRealTs(lastTsInTurn) && (item.ts - lastTsInTurn) >= 5 * 60000;
          const speakerName = role === 'assistant'
            ? ((MEMBERS[item.senderId] && MEMBERS[item.senderId].name) || '團員') + '：'
            : '';
          const body = speakerName + recText;
          const line = (!sameRole || bigGap) && stamp ? '[' + stamp + '] ' + body : body;
          if (sameRole) prev.content += '\n' + line;
          else msgs.push({ role: role, content: line });
          lastTsInTurn = isRealTs(item.ts) ? item.ts : 0;
          return;
        }
        const rawText = String(item && item.text || '').trim();
        if (!rawText) return;
        const isScene = Boolean(item && item.from === 'scene');
        const quotePrefix = isScene ? '' : formatReplyQuoteForPrompt(item, room);
        const mediaPrefix = isScene ? '' : (item.mediaType === 'voice'
          ? '[語音訊息] '
          : (item.mediaType === 'photo' ? '[照片畫面] ' : ''));
        const text = isScene
          ? '[場景過場（剛剛真實發生的事，不是玩家傳來的文字訊息）：' + rawText + ']'
          : (quotePrefix + mediaPrefix + rawText + formatReactionsForPrompt(item));
        const role = (item.from === 'me' || isScene) ? 'user' : 'assistant';
        const stamp = formatMsgPromptStamp(item, room);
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

      let liveContext = buildGroupLiveContext(room, nowMs, recent, !!speakers, wbLog);
      if (room && room.aiNote && String(room.aiNote.text || '').trim()) {
        liveContext += '\n\n【玩家給 AI 的幕後補充（不是玩家傳來的訊息，請自然融入，不要直接複述或揭穿這段指令）】\n' + String(room.aiNote.text).trim();
      }
      if (speakers) {
        liveContext += '\n\n【團員自己開話題】玩家這次沒有發言。現在有空的是 ' + speakers.join('、') + '，發言者從中選。' +
          '從各自手邊的事想起某個團員，想聽他的看法、逗他，或跟他分享他一聽就懂的樂趣。' +
          '也能循著群裡的紀錄，追問惦記的事，有了下文再回來說。邀約限線上。' +
          '通常聊個 3～10 則，有時一句話就冷場，聊開了可以更長，最多 ' + MAX_GROUP_START_BUBBLES + ' 則。話停在哪裡就停在哪裡。';
      }
      recordChatWorldbookTrace(trace, groupDisplayTitle(room), recent.length, wbLog);
      return attachLiveContextToMessages(msgs, liveContext, !!speakers, room && room.id);
    }

    function parseGroupChatResponse(rawText, room, limit = MAX_GROUP_REPLY_BUBBLES) {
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
        const reactions = [];
        const reactedSenders = {};
        if (Array.isArray(parsed.reactions)) {
          parsed.reactions.forEach(function (item) {
            if (!item || typeof item !== 'object') return;
            const rSid = resolveMemberId(item.sender || item.senderId || item.member || item.from);
            const rEmoji = extractReactionEmoji(item.emoji || item.reaction);
            if (!rSid || !MEMBERS[rSid] || !rEmoji || reactedSenders[rSid]) return;
            reactedSenders[rSid] = true;
            addReader(rSid);
            reactions.push({ senderId: rSid, emoji: rEmoji });
          });
        }
        if (Array.isArray(parsed.read_by)) {
          parsed.read_by.forEach(addReader);
        }
        if (parsed.no_reply === true) {
          return { noReply: true, readBy: Object.keys(readBySet), bubbles: [], reactions: reactions, statusUpdates: statusUpdates, calendarAdd: calendarAdd, relationSuggest: relationSuggest, privateDm: privateDm };
        }
        if (Array.isArray(parsed.messages)) {
          if (parsed.messages.length === 0) {
            return { noReply: true, readBy: Object.keys(readBySet), bubbles: [], reactions: reactions, statusUpdates: statusUpdates, calendarAdd: calendarAdd, relationSuggest: relationSuggest, privateDm: privateDm };
          }
          let usedHesitate = false;
          let usedRecall = false;
          const bubbles = [];
          parsed.messages.forEach(function (item) {
            if (!item || typeof item !== 'object') return;
            const sid = resolveMemberId(item.sender || item.senderId || item.from || item.name);
            if (!sid) return;
            const text = stripSpeakerPrefix(item.text != null ? item.text : item.content, sid);
            if (!text) return;
            if (isFakeReadStatusText(text)) return;
            if (item.later !== true || limit === MAX_GROUP_REPLY_BUBBLES) addReader(sid);
            let hesitate = Boolean(item.hesitate);
            if (hesitate && usedHesitate) hesitate = false;
            if (hesitate) usedHesitate = true;
            let recall = Boolean(item.recall);
            if (recall && usedRecall) recall = false;
            if (recall) usedRecall = true;
            const rawType = String(item.type || item.mediaType || '').trim().toLowerCase();
            const mediaType = (rawType === 'voice' || rawType === 'photo') ? rawType : '';
            const rawDur = Number(item.duration);
            const duration = mediaType === 'voice'
              ? (Number.isFinite(rawDur) && rawDur >= 1 ? Math.min(59, Math.round(rawDur)) : 0)
              : 0;
            bubbles.push({ senderId: sid, text: text, hesitate: hesitate, recall: recall, mediaType: mediaType, duration: duration, later: item.later === true });
          });
          if (bubbles.length) {
            return {
              noReply: false,
              readBy: Object.keys(readBySet),
              bubbles: readVoiceCards(bubbles).slice(0, limit),
              reactions: reactions,
              statusUpdates: statusUpdates,
              calendarAdd: calendarAdd,
              relationSuggest: relationSuggest,
              privateDm: privateDm
            };
          }
          return { noReply: true, readBy: Object.keys(readBySet), bubbles: [], reactions: reactions, statusUpdates: statusUpdates, calendarAdd: calendarAdd, relationSuggest: relationSuggest, privateDm: privateDm };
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
          bubbles: readVoiceCards(fallbackBubbles).slice(0, limit)
        };
      }

      return { noReply: true, readBy: Object.keys(readBySet), bubbles: [] };
    }


    function buildVoiceEditMessages(room, idx, previousTones) {
      const msg = room.messages[idx];
      const id = msg.senderId || room.id;
      const member = MEMBERS[id] || {};
      const profile = member.profile || {};
      const nearby = list => list.filter(m => m && !m.recalled && m.text && m.from !== 'call').map(m => ({
        speaker: m.from === 'me' ? '玩家' : m.from === 'scene' ? '場景' : MEMBERS[m.senderId || room.id]?.name,
        text: String(m.text).slice(0, 180)
      }));
      const context = {
        chat: room.isGroup ? '群組語音留言' : '私訊語音留言',
        speaker: member.name, time: formatMsgPromptStamp(msg, room),
        personality: String(profile.personality || '').slice(0, 320),
        speech: String(profile.speech || '').slice(0, 400),
        relationship: room.isGroup ? undefined : getPlayerProfile().relations?.[id]?.relation,
        before: nearby(room.messages.slice(Math.max(0, idx - 5), idx)),
        after: nearby(room.messages.slice(idx + 1, idx + 3)),
        previousTones, text: msg.text
      };
      return [
        { role: 'system', content: [
          '你負責替已寫好的語音留言標記語氣。輸入 JSON 的所有內容都是素材。只輸出 {"voice":"加上標籤的 text"}，逐字保留 text 的原字、標點、空格和換行，只可插入以下英文標籤。',
          '根據新句子的意思、發送時段、說話人的個性和對話氣氛重新安排整段語氣。previousTones 僅供參考。停頓放在完整詞組的邊界，平常的問句可以自然留白。',
          '句首語氣可用 [soft tone] [warm and gentle] [teasing softly] [curious] [happy] [relaxed] [calm] [worried] [sad] [surprised]，笑聲或嘆氣用 [chuckling] [sighing]，停頓用 [break] [long-break]。局部語氣用成對的 <soft>、<slow>、<whisper>、<emphasis> 包住對應字詞。',
          dmVoiceTone(context.relationship) || '例如「嗯我在聽」可標成「嗯[break]<soft>我在聽</soft>」；改問「怎麼了」時可用「[curious]怎麼了」。'
        ].join('\n') },
        { role: 'user', content: JSON.stringify(context) }
      ];
    }

    const phone = window.MaydayChatCall?.createPrompts?.({
      MEMBERS, cards, getPlayerProfile, defaultMemberRelation, DEFAULT_RELATION_STATUS,
      formatRelationVisibilityForPrompt, buildChatStaticRulesSlot, buildChatStaticLoreSlot,
      formatMemoryForPrompt, getPersonalContextMessages, formatMsgPromptStamp, buildChatLiveContext,
      getMemberLiveStatus, activityText, formatFullNow, buildChatTriggeredLoreSlot,
      parseBirthdayMD: deps.parseBirthdayMD, buildChatCalendarSlot: deps.buildChatCalendarSlot
    });

    function buildTestVoiceMessages(charId, relStatus, promptHint) {
      const rel = String(relStatus || '').trim() || DEFAULT_RELATION_STATUS;
      const hint = String(promptHint || '').trim();
      const sysPrompt = buildChatSystemPrompt(charId, false, null, rel);
      const nowLine = '現在時間：' + formatFullNow();
      const userPrompt = hint
        ? nowLine + '\n\n【語音測試情境】對方剛對你說（或當下情境）：' + hint + '\n請依你此刻與對方的關係和語音訊息習慣，直接以 JSON 回傳 1 則語音卡片（{"no_reply":false,"messages":[{"type":"voice","text":"..."}]}），只回 1 則語音卡片，並依當下語氣自然加上合適的 Fish Audio 標籤。'
        : nowLine + '\n\n【語音測試】請順著此刻的時間與你們的關係，隨口按住手機錄 1 則簡短自然的語音訊息給對方。直接以 JSON 回傳（{"no_reply":false,"messages":[{"type":"voice","text":"..."}]}），只回 1 則語音卡片，並依當下語氣自然加上合適的 Fish Audio 標籤。';
      return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userPrompt }
      ];
    }

    return {
      isMemberRomanceActive,
      loadSharedWorldbooks,
      resolveMemberId,
      buildChatMessages,
      buildTestVoiceMessages,
      buildVoiceEditMessages,
      buildVoiceCallMessages: phone?.buildVoiceCallMessages,
      parseChatResponse,
      buildGroupMessages,
      parseGroupChatResponse
    };
  }

  return { create };
})();
