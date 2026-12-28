// 獨立聊天室時間與五人即時近況引擎：負責台北時間、日期時間顯示、24 小時作息、團日班表與成員即時狀態。
window.MaydayChatStatusEngine = (function () {
  const TAIPEI_OFFSET_MS = 8 * 60 * 60000;
  const BAND_SHARED_ACTIVITIES = [
    { label: '練團中', state: 'busy', start: 16, end: 18, hint: '五個人現在正在大雞腿練團室一起練團，空檔滑一下手機。' },
    { label: '錄音中', state: 'busy', start: 16, end: 18, hint: '五個人現在正在錄音室一起錄音，趁換檔空檔看手機。' },
    { label: '開會討論中', state: 'busy', start: 16, end: 18, hint: '五個人現在正聚在一起開會，討論巡演或新歌的事。' },
    { label: '練團中', state: 'busy', start: 19, end: 21, hint: '五個人現在正在大雞腿練團室一起練團，休息空檔看手機。' },
    { label: '聚餐吃飯中', state: 'awake', start: 18, end: 20, hint: '五個人現在正聚在一起吃飯聊天，氣氛輕鬆。' }
  ];

  function create(deps) {
    const STATUS_STORAGE_KEY = deps.statusStorageKey || 'mayday_sim_chat_status_v1';
    const RECENT_ACTIVE_WINDOW_MS = deps.recentActiveWindowMs;
    const STATUS_DEFAULT_TTL_MS = deps.statusDefaultTtlMs;
    const STATUS_SLEEP_TTL_MS = deps.statusSleepTtlMs;
    const MEMBERS = deps.members;
    const MEMBER_IDS = deps.memberIds;
    const GROUP_ROOM_ID = deps.groupRoomId;
    const DEFAULT_ROOMS = deps.defaultRooms;
    const formatISODate = deps.formatISODate;
    const parseISODate = deps.parseISODate;
    const resolveMemberId = deps.resolveMemberId;
    const randomBetween = deps.randomBetween;
    const getRooms = deps.getRooms;
    let nyMarketClock;
    let memberStatusStore = loadMemberStatusStore();
    let readonlyPreviewDepth = 0;
    let sandboxDepth = 0;
    // 只在這次開啟的聊天室記住上一個公開活動，切檔時一起清掉。
    const recentActivities = new Map();

    function reloadMemberStatusStore() {
      recentActivities.clear();
      memberStatusStore = loadMemberStatusStore();
      return memberStatusStore;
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
      const hasRealActivity = isRealTs(room.lastActivityAt);
      const ts = hasRealActivity ? room.lastActivityAt : room.starterDateTs;
      if (!isRealTs(ts)) return room.time || '';
      const nowMs = Date.now();
      const diff = dayDiffBetween(ts, nowMs);
      const d = new Date(ts);
      if (diff === 0 && hasRealActivity) return formatTimeOf(d);
      if (diff === 1) return '昨天';
      if (diff === 2 && !hasRealActivity) return '前天';
      if (d.getFullYear() === new Date(nowMs).getFullYear()) {
        return (d.getMonth() + 1) + '/' + d.getDate();
      }
      return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
    }

    function getLegacyMessageDateLabel(room) {
      if (isRealTs(room && room.starterDateTs)) {
        const d = new Date(room.starterDateTs);
        return (d.getMonth() + 1) + '/' + d.getDate();
      }
      const defRoom = room ? DEFAULT_ROOMS.find(function (r) { return r.id === room.id; }) : null;
      const legacySrc = (defRoom && defRoom.time) || (room && room.time);
      return legacySrc === '前天' ? '前天' : (legacySrc === '昨天' ? '昨天' : '較早之前');
    }

    /* 固定日曆格式（M/D HH:MM），避免跨午夜後「昨天」文字變動而破壞 Prompt Cache */
    function formatMsgPromptStamp(msg, room) {
      if (isRealTs(msg && msg.ts)) {
        const d = new Date(msg.ts);
        return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + formatTimeOf(d);
      }
      const rawTime = (msg && msg.time) ? String(msg.time).trim() : '';
      if (!room) return rawTime;
      const legacyLabel = getLegacyMessageDateLabel(room);
      return rawTime ? (legacyLabel + ' ' + rawTime) : legacyLabel;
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
        const prevDate = new Date(prevTs);
        const nowDate = new Date(nowMs);
        const days = dayDiffBetween(prevTs, nowMs);
        const prevHm = formatTimeOf(prevDate);
        const nowHm = formatTimeOf(nowDate);
        if (days >= 1) {
          const prevFull = (prevDate.getMonth() + 1) + '/' + prevDate.getDate() + ' ' + prevHm;
          const nowFull = (nowDate.getMonth() + 1) + '/' + nowDate.getDate() + ' ' + nowHm;
          return gapText + '（上次 ' + prevFull + ' → 現在 ' + nowFull + '，已經是不同天）';
        }
        const cleanGap = gapText.replace(/前$/, '');
        return '已過 ' + cleanGap + '（上次 ' + prevHm + ' → 現在 ' + nowHm + '）';
      }
      return gapText;
    }

    function formatRoomLastTurnGap(room, nowMs) {
      const lastTs = getLastConversationTs(room);
      if (isRealTs(lastTs)) return formatTurnTimeJump(lastTs, nowMs);
      const list = (room && Array.isArray(room.messages)) ? room.messages : [];
      let lastLegacy = null;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i] && list[i].from === 'them') {
          lastLegacy = list[i];
          break;
        }
      }
      if (!lastLegacy) return '';
      const legacyLabel = getLegacyMessageDateLabel(room);
      const legacyTime = lastLegacy.time ? (' ' + String(lastLegacy.time).trim()) : '';
      return legacyLabel + legacyTime + '（' + legacyLabel + '那段對話已經自然聊完收尾，現在是新的一天）';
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
      // 先看整天的團體安排，同一天重開聊天室也沿用同一次抽選。
      const vacation = mCfg?.vacation;
      const away = vacation && tp.isWeekend && !getBandActivityForDate(iso) &&
        seededUnit(iso + ':' + charId + ':vacation') < (moodKey === 'lazy' ? vacation.lazyChance : vacation.chance);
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
        moodKey: away ? 'vacation' : moodKey,
        label: away ? vacation.label : meta.label || '一般日',
        hint: away ? vacation.hint : meta.hint || '',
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
          return { start: sleepStart, end: sleepEnd, sleepStart: sleepStart, sleepEnd: sleepEnd, state: 'sleeping', labels: ['休息中'], hint: hints.sleeping || '', daily: daily };
        }
        if (inHourRange24(hour, sleepEnd, wakeEnd)) {
          return { start: sleepEnd, end: wakeEnd, sleepStart: sleepStart, sleepEnd: sleepEnd, state: 'waking', labels: [], hint: hints.waking || '', daily: daily };
        }
        if (inHourRange24(hour, windDownStart, sleepStart)) {
          return { start: windDownStart, end: sleepStart, sleepStart: sleepStart, sleepEnd: sleepEnd, state: 'winding_down', labels: [], hint: hints.winddown || '', daily: daily };
        }
        return { start: wakeEnd, end: windDownStart, sleepStart: sleepStart, sleepEnd: sleepEnd, state: 'active', labels: [], hint: daily.moodKey === 'vacation' ? '' : hints.active || '', daily: daily };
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


    function saveMemberStatusStore() {
      if (readonlyPreviewDepth > 0) return;
      return deps.savePart(STATUS_STORAGE_KEY, memberStatusStore);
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
      const nextState = state || 'online';
      const prev = memberStatusStore[id];
      const prevState = prev ? prev.state : '';
      const isMajorTransition = (
        (nextState === 'sleeping' && prevState !== 'sleeping') ||
        (nextState === 'winding_down' && prevState !== 'winding_down' && prevState !== 'sleeping') ||
        (nextState === 'busy' && prevState !== 'busy')
      );
      // 避免 AI 每回一句就改寫一次狀態：15 分鐘內除非真的切換成去睡或開始忙，否則維持原狀態不動
      if (prev && prev.text === text && prevState === nextState && ts < (Number(prev.expiresAt) || 0)) {
        return false;
      }
      if (prev && prev.updatedAt && (ts - prev.updatedAt) < 15 * 60000 && !isMajorTransition) {
        return false;
      }
      const ttl = (nextState === 'sleeping' || nextState === 'winding_down') ? STATUS_SLEEP_TTL_MS : STATUS_DEFAULT_TTL_MS;
      memberStatusStore[id] = Object.assign({}, (prev && typeof prev === 'object') ? prev : {}, {
        text: text,
        state: nextState,
        updatedAt: ts,
        expiresAt: ts + ttl
      });
      saveMemberStatusStore();
      return true;
    }

    function getMemberLastActivity(charId) {
      let bestTs = 0;
      let bestSource = '';
      const dmRoom = getRooms().find(function (r) { return r && !r.isGroup && r.id === charId; });
      if (dmRoom) {
        const dmTs = getLastConversationTs(dmRoom);
        if (dmTs > bestTs) {
          bestTs = dmTs;
          bestSource = 'dm';
        }
      }
      const groupRoom = getRooms().find(function (r) { return r && r.id === GROUP_ROOM_ID; });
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

    function bandDayType(bd, date) {
      const weekend = date.getDay() === 0 || date.getDay() === 6;
      return pickWeightedKey(weekend ? bd.weights.weekend : bd.weights.weekday, seededUnit(formatISODate(date) + ':bandDay'));
    }

    function isRealWorldSyncOn() {
      return Boolean(window.MaydayChatRealWorld && typeof window.MaydayChatRealWorld.isEnabled === 'function' && window.MaydayChatRealWorld.isEnabled());
    }

    function filterBandItemsForRealWorld(list) {
      if (!Array.isArray(list)) return [];
      if (!isRealWorldSyncOn()) return list;
      const filtered = list.filter(function (item) {
        const text = String((item && (item.title || item.label)) || '');
        return !/演唱會彩排|試音調器材/.test(text);
      });
      return filtered.length ? filtered : list;
    }

    // 只在已排定團體工作的日子接續錄音。沿日期往前找，讓月曆和聊天不受查看順序影響。
    function continuesRecording(bd, date) {
      const cursor = new Date(date);
      const templates = filterBandItemsForRealWorld(bd.busyTemplates);
      while (seededUnit(formatISODate(cursor) + ':recordingFollow') < bd.recordingFollowChance) {
        cursor.setDate(cursor.getDate() - 1);
        if (bandDayType(bd, cursor) !== 'busy') break;
        const idx = Math.floor(seededUnit(formatISODate(cursor) + ':busyTpl') * templates.length);
        if (templates[idx] && templates[idx].title === '錄音衝刺日') return true;
      }
      return false;
    }

    const mealLabel = /聚餐|吃飯|火鍋|燒肉|吃宵夜|吃晚餐|吃午餐|吃水餃|吃義大利麵|吃泡麵中/;

    function fitsBandTime(item, h, afterWork = false) {
      if (/收工吃宵夜/.test(item.label)) return afterWork && h >= 21;
      // 聚餐至少留 45 分鐘，避免快過飯點才剛坐下就散場。
      if (mealLabel.test(item.label)) return (h >= 11 && h <= 13.75) || (h >= 17.5 && h <= 20.25);
      if (/開會|會議|通告/.test(item.label)) return h >= 10 && h < 21;
      return true;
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
          const templates = filterBandItemsForRealWorld(bd.busyTemplates);
          const idx = Math.floor(seededUnit(iso + ':busyTpl') * templates.length);
          const continued = continuesRecording(bd, d) && templates.find(function (t) { return t.title === '錄音衝刺日'; });
          const tpl = continued || templates[idx] || templates[0];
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
        const baseSlot = slots[Math.floor(seededUnit(iso + ':bandSlot') * slots.length)] || slots[0];
        const startJitter = (Math.floor(seededUnit(iso + ':bandStartJitter') * 8) - 3) * 0.25; // -45 ~ +60 分（15 分為單位）
        const durJitter = (Math.floor(seededUnit(iso + ':bandDurJitter') * 6) - 2) * 0.25;     // -30 ~ +45 分
        const baseDur = Math.max(1.5, (Number(baseSlot.end) || 18) - (Number(baseSlot.start) || 16));
        const jitteredStart = Math.max(13, Math.min(22.25, (Number(baseSlot.start) || 16) + startJitter));
        const jitteredEnd = Math.min(24, Math.max(jitteredStart + 1.5, jitteredStart + baseDur + durJitter));
        const slot = { start: jitteredStart, end: jitteredEnd };
        const useHangout = slot.start >= 21.5 || (isWeekend ? seededUnit(iso + ':bandKind') < 0.72 : seededUnit(iso + ':bandKind') < 0.25);
        const pool = (useHangout ? bd.normalHangout : filterBandItemsForRealWorld(bd.normalWork)) || [];
        const continued = !useHangout && continuesRecording(bd, d) && pool.find(function (item) { return item.label === '錄音中'; });
        let picked = continued || pool[Math.floor(seededUnit(iso + ':bandAct') * pool.length)] || BAND_SHARED_ACTIVITIES[0];
        if (!fitsBandTime(picked, slot.start)) {
          const valid = pool.filter(item => fitsBandTime(item, slot.start));
          picked = valid[Math.floor(seededUnit(iso + ':bandAlternative') * valid.length)] || BAND_SHARED_ACTIVITIES[0];
        }
        if (mealLabel.test(picked.label)) slot.end = Math.min(slot.end, slot.start < 15 ? 14.5 : 21);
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

    function pickImpromptuBandPlan(tsNow) {
      const tp = getTaipeiParts(tsNow || Date.now());
      const cfg = getStatusConfig();
      const bd = cfg && cfg.bandDays;
      const workPool = (bd && Array.isArray(bd.normalWork) && bd.normalWork.length) ? filterBandItemsForRealWorld(bd.normalWork) : [
        { label: '練團中', state: 'busy', hint: '五個人現在正在練團室一起練團，空檔滑一下手機。' },
        { label: '錄音中', state: 'busy', hint: '五個人現在正在錄音室一起錄音，趁換檔空檔看手機。' }
      ];
      const hangoutPool = (bd && Array.isArray(bd.normalHangout) && bd.normalHangout.length) ? bd.normalHangout : [
        { label: '聚餐吃飯中', state: 'awake', hint: '五個人正聚在一起吃飯聊天，氣氛輕鬆。' },
        { label: '收工吃宵夜中', state: 'awake', hint: '五個人一起去吃宵夜聊天。' }
      ];
      const preferHangout = (tp.isWeekend || tp.hourFloat >= 22.5) ? (Math.random() < 0.52) : (Math.random() < 0.25);
      const afterWork = justFinishedWork(tp);
      const pool = (preferHangout ? hangoutPool : workPool).filter(item => fitsBandTime(item, tp.hourFloat, afterWork));
      const picked = pool[Math.floor(Math.random() * pool.length)] || workPool[0];
      return {
        label: picked.label || '練團中',
        state: picked.state || 'busy',
        hint: picked.hint || '五個人剛到齊正在一起忙，空檔滑一下手機。'
      };
    }

    function inferImpromptuBandFromRecentChat(tsNow) {
      const now = tsNow || Date.now();
      const cutoff = now - 20 * 60000;
      const rooms = typeof getRooms === 'function' ? (getRooms() || []) : [];
      const recent = [];
      rooms.forEach(function (room) {
        const list = (room && Array.isArray(room.messages)) ? room.messages : [];
        for (let i = list.length - 1; i >= 0; i--) {
          const m = list[i];
          if (!m || !isRealTs(m.ts)) continue;
          if (m.ts < cutoff) break;
          if (m.text) recent.push({ ts: m.ts, text: String(m.text) });
        }
      });
      if (!recent.length) return null;
      recent.sort(function (a, b) { return b.ts - a.ts; });
      const rules = [
        { re: /彩排|試音/, plan: { label: '演唱會彩排中', state: 'busy', hint: '五個人剛到齊，正在進行演唱會彩排與對曲目，中場空檔滑手機。' } },
        { re: /錄音|配唱|混音/, plan: { label: '錄音中', state: 'busy', hint: '五個人剛到齊，正在錄音室一起錄音，趁換檔空檔看手機。' } },
        { re: /練團|練歌|排練|大雞腿/, plan: { label: '練團中', state: 'busy', hint: '五個人剛到齊，正在練團室一起練團，休息空檔看手機。' } },
        { re: /開會|討論歌單|企劃/, plan: { label: '開會討論中', state: 'busy', hint: '五個人剛到齊，正聚在一起開會討論，空檔看手機。' } },
        { re: /打電動|玩遊戲|電動|遊戲/, plan: { label: '打電動中', state: 'awake', hint: '五個人剛到齊，正聚在一起打電動互虧。' } },
        { re: /火鍋/, plan: { label: '約吃火鍋中', state: 'awake', hint: '五個人剛到齊，正約在一起吃火鍋聊天。' } },
        { re: /燒肉/, plan: { label: '吃燒肉中', state: 'awake', hint: '五個人剛到齊，正一起吃燒肉聊天。' } },
        { re: /宵夜/, plan: { label: '吃宵夜中', state: 'awake', hint: '五個人剛到齊，正一起吃宵夜聊天。' } },
        { re: /聚餐|吃飯/, plan: { label: '聚餐吃飯中', state: 'awake', hint: '五個人剛到齊，正聚在一起吃飯聊天，氣氛輕鬆。' } }
      ];
      for (let i = 0; i < recent.length; i++) {
        const txt = recent[i].text;
        for (let r = 0; r < rules.length; r++) {
          if (!rules[r].re.test(txt)) continue;
          if (rules[r].plan.label === '吃宵夜中' && getTaipeiParts(now).hourFloat < 21) continue;
          return Object.assign({}, rules[r].plan);
        }
      }
      return null;
    }

    function promoteExpiredFollowBand(tsNow) {
      const now = tsNow || Date.now();
      const saved = memberStatusStore.__groupEvent;
      if (!saved || !saved.followBand || saved.followPromoted) return;
      const exp = Number(saved.expiresAt) || 0;
      if (!exp || now < exp) return;
      saved.followPromoted = true;
      saved.active = false;
      const startTs = exp;
      const startTp = getTaipeiParts(startTs);
      const agreed = sandboxDepth > 0 ? null : inferImpromptuBandFromRecentChat(now);
      const plan = agreed ||
        (fitsBandTime(saved.followBand, startTp.hourFloat, justFinishedWork(startTp)) ? saved.followBand : pickImpromptuBandPlan(startTs));
      const durMs = randomBetween(45, 105) * 60000;
      let endTs = startTs + durMs;
      if (!agreed && mealLabel.test(plan.label) && startTp.hourFloat < 21) {
        const mealEnd = startTp.hourFloat < 15 ? 14.5 : 21;
        endTs = Math.min(endTs, startTs + (mealEnd - startTp.hourFloat) * 3600000);
      }
      // 晚間臨時開練／趕進度最晚可到台北時間凌晨 01:15，避免一路拖到半夜三點
      const scheduled = getBandActivityForDate(startTp.iso);
      if (scheduled && scheduled.start >= startTp.hourFloat) {
        endTs = Math.min(endTs, startTs + (scheduled.start - startTp.hourFloat) * 3600000);
      }
      if (startTp.hourFloat >= 21.5 || startTp.hourFloat < 2) {
        const capHours = startTp.hourFloat >= 21.5 ? (25.25 - startTp.hourFloat) : Math.max(0.5, 1.25 - startTp.hourFloat);
        const capEndTs = startTs + Math.round(capHours * 3600000);
        if (endTs > capEndTs) endTs = capEndTs;
      }
      if (now < endTs) {
        const endTp = getTaipeiParts(endTs);
        memberStatusStore.__impromptuBand = {
          dayType: 'impromptu',
          label: plan.label || '練團中',
          state: plan.state || 'busy',
          hint: plan.hint || '五個人剛到齊正在一起忙，空檔滑一下手機。',
          start: startTp.hourFloat,
          end: endTp.hourFloat,
          startedAt: startTs,
          expiresAt: endTs,
          forceAwake: true
        };
      }
      saveMemberStatusStore();
    }

    function getCurrentBandActivity(tsNow) {
      const now = tsNow || Date.now();
      if (window.MaydayChatRealWorld && window.MaydayChatRealWorld.isBandDisrupted(now)) {
        return null;
      }
      promoteExpiredFollowBand(now);
      const tp = getTaipeiParts(now);
      const act = getBandActivityForDate(tp.iso);
      if (act) {
        const hour = tp.hourFloat;
        if (Array.isArray(act.stages) && act.stages.length) {
          for (let i = 0; i < act.stages.length; i++) {
            const st = act.stages[i];
            if (hour >= st.start && hour < st.end) {
              return Object.assign({ dayType: act.dayType }, st);
            }
          }
        } else if (hour >= act.start && hour < act.end) {
          return act;
        }
      }
      const imp = memberStatusStore.__impromptuBand;
      if (imp && now >= (Number(imp.startedAt) || 0) && now < (Number(imp.expiresAt) || 0)) {
        return imp;
      }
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

    function justFinishedWork(tp) {
      return getBandActivityForDate(tp.iso)?.stages?.some(s =>
        s.state === 'busy' && tp.hourFloat >= s.end && tp.hourFloat < s.end + 1);
    }

    // 凌晨仍算前一晚的宵夜，下午的晚餐則是新的一餐。
    function mealSlot(tp) {
      if (tp.hourFloat < 5) return getTaipeiParts(tp.timestamp - 86400000).iso + ':21';
      return tp.iso + ':' + (tp.hourFloat >= 21 ? 21 : tp.hourFloat >= 16.5 ? 16.5 : 11);
    }

    function mealStarted(tp, bandAct) {
      if (mealLabel.test(bandAct?.label)) return true;
      const h = tp.hourFloat;
      const since = h >= 21 ? 21 : h >= 16.5 ? 16.5 : 11;
      if (getBandActivityForDate(tp.iso)?.stages?.some(s => s.start >= since && s.start <= h && mealLabel.test(s.label))) return true;
      return MEMBER_IDS.some(id => {
        const e = memberStatusStore[id];
        return e && (e.lastMealSlot === mealSlot(tp) ||
          e.expiresAt > tp.timestamp && mealLabel.test(e.text) ||
          e.autoExpiresAt > tp.timestamp && mealLabel.test(e.autoLabel));
      });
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
      if (tag === 'lateWalk') return h >= 23 || h < 3;
      if (tag === 'dawn') return h >= 5 && h < 8;
      if (tag === 'weekday') return !isWeekend;
      if (tag === 'weekdayDay') return !isWeekend && h >= 9 && h < 18;
      if (tag === 'weekdayEvening') return !isWeekend && h >= 17 && h < 20;
      if (tag === 'weekendBias') return isWeekend ? true : (Math.random() < 0.3);
      if (tag === 'winddown') return rhythmState === 'winding_down';
      if (tag === 'bandGap') return bandAct?.isGap && getBandActivityForDate(tp.iso)?.stages?.some(s =>
        s.end === bandAct.start && /練團|彩排/.test(s.label));
      if (tag === 'dinnerPlan') return h >= 16.5 && h < 19.5;
      if (tag === 'museum') return h >= 10 && h < 18;
      if (tag === 'hike') return h >= 7 && h < 15;
      if (tag === 'musicShop') return h >= 11 && h < 21;
      return true;
    }

    function pickCategoryDurationMs(cat, charId, label) {
      const cfg = getStatusConfig();
      const overrides = cfg && cfg.durationOverrides;
      if (overrides && label) {
        const keys = Object.keys(overrides);
        for (let i = 0; i < keys.length; i++) {
          const rule = overrides[keys[i]];
          if (!rule || !Array.isArray(rule.labels)) continue;
          if (rule.charId && rule.charId !== charId) continue;
          if (rule.labels.indexOf(label) >= 0 && Array.isArray(rule.range)) {
            return randomBetween(rule.range[0], rule.range[1]) * 60000;
          }
        }
      }
      const range = (cfg && cfg.durations && cfg.durations[cat]) || [25, 60];
      return randomBetween(range[0], range[1]) * 60000;
    }

    // 個人玩笑跟著當天的安排或剛發生的互動走。重讀時也檢查時段，不重抽機率。
    function fitsPersonalScene(text, tp, id, entry, rhythm, plan) {
      const h = tp.hourFloat;
      const upcoming = plan && plan.start >= h && plan.start - h <= 1;
      const recent = entry.autoDate === tp.iso && entry.autoExpiresAt > tp.timestamp - 25 * 60000;
      const finished = plan?.stages?.some(s => s.state === 'busy' && h >= s.end && h < s.end + 1);
      const worked = recent && entry.autoCategory === 'work' || finished;
      const starting = upcoming && plan.state === 'busy';
      if (id === 'char_ashin') {
        const previous = recent ? entry.autoLabel : '';
        const creating = /深夜寫詞|改詞|改一個字|找一個字|寫東西|寫文案|寫旋律|修改副歌|畫圖|畫草稿|設計稿|研究字體/.test(previous);
        if (text === '補眠中') return !upcoming && !(plan?.state === 'busy' && plan.start < 12);
        if (text === '找一塊零件中') return /^(拼樂高中|不看說明書挑戰中|拆掉重拼中)$/.test(previous);
        if (text === '拆掉重拼中') return /^(拼樂高中|不看說明書挑戰中|找一塊零件中)$/.test(previous);
        if (text === '整理收藏結果開始玩') return previous === '整理收藏中';
        if (text === '假裝很會玩') return previous === '打電動中';
        if (text === '忘記時間中') return creating || /^(拼樂高中|不看說明書挑戰中|拆掉重拼中)$/.test(previous);
        if (text === '咖啡又涼了') return creating && entry.startedWithCoffee === true;
        if (text === '跟截稿日搏鬥中') return creating && entry.autoCategory === 'work';
        if (text === '還在吃') return /^(吃飯中|吃宵夜中|吃泡麵中|邊吃邊想事情)$/.test(previous);
        if (text === '邊吃邊想事情') return /^(吃飯中|吃宵夜中|吃泡麵中)$/.test(previous);
        if (text === '吃泡麵中') return previous === '泡泡麵中';
        if (text === '泡泡麵中') return entry.lastMealSlot !== mealSlot(tp) &&
          (matchesStatusTimeTag('meal', tp) || (matchesStatusTimeTag('night', tp) && wrapHour24(rhythm.end - h) > 0.25));
      }
      if (id === 'char_monster') {
        const previous = recent ? entry.autoLabel : '';
        if (text === '重聽剛剛那段') return /^(錄吉他中|重錄 solo 中)$/.test(previous);
        if (text === '重錄 solo 中') return /^(錄吉他中|重聽剛剛那段)$/.test(previous);
        if (text === '遊戲卡關中') return previous === '打電動中';
        if (text === '又輸了' || text === '不服輸中') return /^(打電動中|打撞球中|遊戲卡關中)$/.test(previous);
        if (text === '吃義大利麵') return entry.lastMealSlot !== mealSlot(tp);
      }
      if (id === 'char_ming') {
        const previous = recent ? entry.autoLabel : '';
        if (text === '剛運動完' || text === '運動後休息中') return /^(晨運中|運動中|做伸展中)$/.test(previous);
        if (/^(研究菜單中|飯還是麵|選擇困難中|找飯吃|吃水餃中|想喝熱湯)$/.test(text)) {
          const since = h < 15 ? 11 : 17.5;
          return entry.lastMealSlot !== mealSlot(tp) &&
            !plan?.stages?.some(s => s.start >= since && s.start <= h && mealLabel.test(s.label));
        }
        if (text === '跟技師討論中') return starting || worked || previous === '調整鼓組中';
        if (text === '努力解釋中' && previous === '又被點名了') return true;
        if (text === '申請換人中' && previous === '努力解釋中') return true;
        if (/努力解釋中|申請換人中|準備反擊|偷偷告狀中|研究下一個受害者/.test(text)) {
          const last = getRooms().find(r => r.id === GROUP_ROOM_ID)?.messages?.at(-1);
          if (!last || last.senderId === id || !(last.ts <= tp.timestamp && tp.timestamp - last.ts <= 20 * 60000)) return false;
          return /冠佑|冠祐|點名|換誰|輪到|遊戲|猜拳|換人|整人|爆料|請客/.test(last.text);
        }
      }
      if (id === 'char_stone') {
        const previous = recent ? entry.autoLabel : '';
        if (text === '爬山中') return !plan || plan.start < h || plan.start - h >= 4;
        if (text === '下山中') return previous === '爬山中';
        if (text === '剛游完泳') return previous === '游泳中';
        if (text === '找工具中' || text === '少了一顆螺絲') return /^(修東西中|拆東西研究中)$/.test(previous);
        if (text === '散步走太遠了') return /散步|巷子/.test(previous);
        if (text === '今日步數超標') return /散步|下山|爬山|巷子/.test(previous);
        if (/準備使壞|偷偷觀察中|憋笑中|默默補刀中|已讀先不講話|安靜看戲中/.test(text)) {
          const last = getRooms().find(r => r.id === GROUP_ROOM_ID)?.messages?.at(-1);
          return last && last.senderId !== id && last.ts <= tp.timestamp && tp.timestamp - last.ts <= 20 * 60000;
        }
      }
      if (text === '在路上' || text === '假裝沒遲到') return upcoming;
      if (text === '逃避做造型中') return upcoming && /拍攝|通告|彩排/.test(plan.label);
      if (/上班/.test(text)) return starting;
      if (id === 'char_masa' && text === '靈魂已下班' && recent && entry.autoLabel === '倒數下班中') return true;
      if (/下班|今天先這樣|天亮收工/.test(text)) return worked && (h >= 17 || h < 8 || finished);
      if (/偷懶五分鐘|想放假|跟截稿日/.test(text)) return worked || starting;
      if (id === 'char_masa') {
        if (text === '收納放棄中') return recent && entry.autoLabel === '研究樂高中';
        if (masaChatJokes.has(text)) {
          const messages = getRooms().find(r => r.id === GROUP_ROOM_ID)?.messages || [];
          const last = messages.at(-1);
          if (!last || !(last.ts <= tp.timestamp && tp.timestamp - last.ts <= 20 * 60000)) return false;
          if (text === '申請上訴中') return /遊戲|電動|輸|贏|比賽|猜拳|判決/.test(last.text);
          return true;
        }
      }
      if (text === '日出前下線') return h < 6;
      if (/宵夜/.test(text)) {
        const night = h < 5 ? getBandActivityForDate(getTaipeiParts(tp.timestamp - 86400000).iso) : plan;
        return wrapHour24(rhythm.end - h) > 0.25 && entry.lastMealSlot !== mealSlot(tp) &&
          !night?.stages?.some(s => (h < 5 || s.start <= h) && /宵夜/.test(s.label));
      }
      if (/群組潛水|找人中|又被點名|無辜被牽連|還沒搞清楚/.test(text)) {
        const group = getRooms().find(r => r.id === GROUP_ROOM_ID);
        const msg = group?.messages?.at(-1);
        if (!msg || msg.senderId === id || tp.timestamp - msg.ts > 20 * 60000) return false;
        if (text === '群組潛水中') return true;
        if (text === '找人中') return /在哪|人呢|找誰/.test(msg.text);
        return !!MEMBERS[id]?.name && msg.text?.includes(MEMBERS[id].name);
      }
      return true;
    }

    // 先檢查時段，再決定稀有詞是否能和普通詞一起抽。
    function eligibleStatus(item, tp, state, bandAct) {
      if (!item || !matchesStatusTimeTag(item.time, tp, state, bandAct)) return false;
      return item.chance == null || Math.random() < item.chance;
    }

    const masaChatJokes = new Set(['準備吐槽中', '吃瓜看戲中', '試圖講道理',
      '垃圾話輸出中', '申請上訴中', '放空但有在聽']);

    function pickStatusFollowUp(cfg, charId, entry, tp, state, pools, eligible) {
      const rules = cfg.followUps?.[charId];
      const bedtime = (charId === 'char_masa' || charId === 'char_ming') && state === 'winding_down';
      if (!rules || (!bedtime && state !== 'active' && state !== 'waking')) return null;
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
      const categories = bedtime ? ['winddown'] : state === 'waking' ? ['waking'] : ['daily', 'work', 'moment', 'fun'];
      for (const category of categories) {
        for (const raw of pools[category] || []) {
          const item = normalizeStatusPoolItem(raw);
          if (item && next.includes(item.text) && eligible(item)) {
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

    function pickTourIdleStatus(charId, rhythm, tsNow) {
      const now = tsNow || Date.now();
      const tp = getTaipeiParts(now);
      const cfg = getStatusConfig();
      const rState = rhythm ? rhythm.state : 'active';
      if (rState === 'sleeping') return { label: '休息中', aiText: '', category: 'sleeping' };

      const bucket = rState === 'waking' ? 'waking'
        : rState === 'winding_down' ? 'winddown'
        : tp.hourFloat < 12 ? 'morning'
        : tp.hourFloat < 18 ? 'afternoon' : 'evening';
      const slotKey = 'tourIdle:' + bucket;
      const entry = (memberStatusStore[charId] && typeof memberStatusStore[charId] === 'object')
        ? memberStatusStore[charId]
        : {};
      if (entry.autoLabel && entry.autoDate === tp.iso && entry.autoSlotKey === slotKey && now < (Number(entry.autoExpiresAt) || 0)) {
        return { label: entry.autoLabel, aiText: entry.autoAiText || '', category: entry.autoCategory || 'daily' };
      }

      const tourCfg = cfg && cfg.tourIdlePools;
      const sharedList = (tourCfg && tourCfg.shared && tourCfg.shared[bucket]) || ['在飯店放空', '滑手機中'];
      const memberList = (tourCfg && tourCfg.members && tourCfg.members[charId] && tourCfg.members[charId][bucket]) || [];
      const merged = sharedList.concat(memberList, memberList).map(normalizeStatusPoolItem).filter(Boolean);
      const nonRep = merged.length > 1 ? merged.filter(function (it) { return it.text !== entry.autoLabel; }) : merged;
      const pool = nonRep.length ? nonRep : merged;
      const picked = pool[Math.floor(Math.random() * pool.length)] || { text: '在飯店放空', ai: '' };
      const cat = rState === 'waking' ? 'waking' : rState === 'winding_down' ? 'winddown' : 'daily';
      const durMs = pickCategoryDurationMs(cat, charId, picked.text);
      entry.autoDate = tp.iso;
      entry.autoLabel = picked.text;
      entry.autoTime = '';
      entry.autoAiText = picked.ai || '';
      entry.autoCategory = cat;
      entry.autoSlotKey = slotKey;
      entry.autoExpiresAt = now + durMs;
      memberStatusStore[charId] = entry;
      saveMemberStatusStore();
      return { label: picked.text, aiText: picked.ai || '', category: cat };
    }

    function pickMemberAutoStatus(charId, rhythm, tsNow, bandAct, rwState) {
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
      const moodKey = rhythm && rhythm.daily ? rhythm.daily.moodKey : 'normal';
      const isRwVacation = Boolean(rwState && rwState.mode === 'vacation');
      const isVacation = moodKey === 'vacation' && Boolean(mCfg.vacation?.pools);
      const vacPeriod = isVacation
        ? (rState === 'waking' ? 'waking'
          : rState === 'winding_down' ? 'winddown'
          : tp.hourFloat < 12 ? 'morning'
          : tp.hourFloat < 17 ? 'afternoon'
          : tp.hourFloat < 19.5 ? 'dusk' : 'evening')
        : '';
      const slotKey = isVacation
        ? ('vac:' + vacPeriod)
        : ((isRwVacation ? 'rwvac:' : '') + rState + ':' + (isWeekend ? 'we' : 'wd') + ':' + getTaipeiTimeBucket(tp));
      const entry = (memberStatusStore[charId] && typeof memberStatusStore[charId] === 'object')
        ? memberStatusStore[charId]
        : {};

      const blockedLegacy = isVacation
        ? ['團費催繳中', '揪團打撞球', '揪人吃宵夜']
        : ['團費催繳中', '度假中', '揪團打撞球', '揪人吃宵夜'];
      if (entry.autoLabel && !blockedLegacy.includes(entry.autoLabel) && entry.autoDate === tp.iso && entry.autoSlotKey === slotKey && now < (Number(entry.autoExpiresAt) || 0) &&
          !marketStatusExpired(charId, entry.autoLabel, now) &&
          (!entry.autoTime || entry.autoTime === 'weekendBias' || matchesStatusTimeTag(entry.autoTime, tp, rState, bandAct))) {
        return { label: entry.autoLabel, aiText: entry.autoAiText || '', category: entry.autoCategory || '' };
      }

      if (isVacation) {
        const vacRaw = mCfg.vacation.pools[vacPeriod] || ['度假中'];
        const vacItems = vacRaw.map(normalizeStatusPoolItem);
        const nonRep = vacItems.length > 1 ? vacItems.filter(it => it.text !== entry.autoLabel) : vacItems;
        const chosen = (nonRep.length ? nonRep : vacItems)[Math.floor(Math.random() * (nonRep.length ? nonRep : vacItems).length)] || vacItems[0];
        const vacCat = rState === 'waking' ? 'waking' : rState === 'winding_down' ? 'winddown' : 'daily';
        const durMs = pickCategoryDurationMs(vacCat, charId, chosen.text);
        entry.autoDate = tp.iso;
        entry.autoLabel = chosen.text;
        entry.autoTime = chosen.time;
        entry.autoAiText = chosen.ai || '';
        entry.autoCategory = vacCat;
        entry.autoSlotKey = slotKey;
        entry.autoExpiresAt = now + durMs;
        memberStatusStore[charId] = entry;
        saveMemberStatusStore();
        return { label: chosen.text, aiText: chosen.ai || '', category: vacCat };
      }

      const pools = mCfg.pools;
      const shared = cfg.shared || {};
      const period = getStatusPeriod(tp);
      const pref = cfg.preferences?.[charId];
      const plan = getBandActivityForDate(tp.iso);
      const eligible = it => eligibleStatus(it, tp, rState, bandAct) && fitsPersonalScene(it.text, tp, charId, entry, rhythm, plan);
      const follow = pickStatusFollowUp(cfg, charId, entry, tp, rState, pools, eligible);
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
          work: isRwVacation ? 0 : baseW.work * (pref?.workFactor?.[period] || 1),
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
      }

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
      const durMs = pickCategoryDurationMs(chosenCat, charId, picked.text);

      if (charId === 'char_ashin') {
        // 只記到下一個活動結束，讓放涼的咖啡接在喝咖啡、忙創作之後。
        if (entry.autoLabel === '喝黑咖啡中' && entry.autoDate === tp.iso && entry.autoExpiresAt > now - 25 * 60000) {
          entry.startedWithCoffee = true;
        } else {
          delete entry.startedWithCoffee;
        }
      }
      entry.autoDate = tp.iso;
      if (picked.text === '上班嘆氣中') entry.countdownDate = tp.iso;
      if (picked.text === '倒數下班中') delete entry.countdownDate;
      entry.autoLabel = picked.text;
      entry.autoTime = picked.time;
      if (mealLabel.test(picked.text)) entry.lastMealSlot = mealSlot(tp);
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
      if (bandAct.state !== 'busy' || bandAct.isGap) return null;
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
      const scene = bandAct.label;
      function fitsVenue(text) {
        if (/錄音|練團|彩排/.test(scene) && text === '試唱中') return true;
        if (/錄音|練團|彩排|試音/.test(scene) && /^(調音色中|在找那個聲音|研究破音)$/.test(text)) return true;
        if (/開會|企劃|歌單|彩排/.test(scene) && /^(討論演出細節|確認歌單中)$/.test(text)) return true;
        if (/錄音|練團|彩排|試音/.test(scene) && /試鼓的聲音|調整鼓組中|研究鼓點中|確認進歌的位置|跟技師討論中|補充水分/.test(text)) return true;
        if (/^(滑手機中|喝茶中|喝咖啡中|翻留言中|回留言中|泡茶中)$/.test(text)) return true;
        if (/錄音/.test(scene)) return /錄吉他|錄貝斯|配唱|混音|改詞|調效果器|調鼓皮|試鼓棒|貝斯音色|聽 demo|編曲|編鼓|編吉他|人聲|比較兩個版本|研究低頻|研究鼓跟貝斯|反覆聽同一段/.test(text);
        if (/練團|彩排|試音/.test(scene)) return /練吉他|練 solo|練鼓|練貝斯|調效果器|調鼓皮|試鼓棒|試貝斯音色/.test(text);
        if (/demo/.test(scene)) return /聽 demo|編曲|編吉他|編鼓|聽混音/.test(text);
        if (/開會|企劃|歌單/.test(scene)) return /處理團務|處理公事|看設計稿/.test(text);
        return false;
      }
      const shuffled = MEMBER_IDS.slice().sort(function () { return Math.random() - 0.5; });
      const count = Math.random() < 0.55 ? 2 : 1;
      const pickedMembers = {};

      for (let i = 0; i < count; i++) {
        const id = shuffled[i];
        const mCfg = cfg.members[id];
        if (!mCfg || !mCfg.pools) continue;
        const useWork = !/通告/.test(scene) && Math.random() < 0.5;
        const rawPool = useWork
          ? (mCfg.pools.work || [])
          : (mCfg.pools.moment || []).concat(sharedMoment);
        const valid = rawPool.map(normalizeStatusPoolItem).filter(function (it) {
          if (!it || !it.text) return false;
          if (!fitsVenue(it.text)) return false;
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

      // 深夜／清晨靜音時段（台北時間 23:30～10:00，非共同行程期間）不觸發吵鬧的群組玩梗，僅允許安靜型雙人彩蛋（如早起偶遇、熬夜）
      const isQuietHours = !inBand && (tp.hourFloat >= 23.5 || tp.hourFloat < 10);

      const saved = memberStatusStore.__groupEvent;
      const context = bandAct ? bandAct.label : '';
      const together = /聚在一起打屁|聚餐|火鍋|燒肉|吃宵夜|共同外出/.test(context);
      function duoFits(duo) {
        if (isQuietHours && !duo.allowQuiet) return false;
        if (duo.soloOnly && inBand) return false;
        if (duo.casualOnly && inBand && !together) return false;
        if (duo.time && !matchesStatusTimeTag(duo.time, tp, 'active', bandAct)) return false;
        if (duo.noMeal && mealStarted(tp, bandAct)) return false;
        return true;
      }
      function hasCustomFor(id) {
        return Boolean(memberStatusStore[id]?.text && memberStatusStore[id].expiresAt > now);
      }
      const recentGroup = (sandboxDepth === 0 && !inBand) && (getRooms().find(r => r.id === GROUP_ROOM_ID)?.messages || [])
        .slice(-12).filter(m => !m.failed && !m.recalled && m.ts <= now && now - m.ts < 20 * 60000);
      function stillLookingFor(id) {
        if (!recentGroup || !MEMBERS[id]) return false;
        const name = MEMBERS[id].name;
        for (let i = recentGroup.length - 1; i >= 0; i--) {
          const msg = recentGroup[i];
          const text = String(msg.text || '').replace(/陳信宏/g, '阿信');
          if (msg.senderId === id || /找到了|不用找了|人到齊了/.test(text)) return false;
          const pos = text.indexOf(name);
          if (pos < 0) continue;
          const before = text.slice(0, pos);
          const after = text.slice(pos + name.length);
          if (/不用找|找到/.test(before)) return false;
          return /(?:找|呼叫|有誰看到|有沒有人看到)\s*@?$/.test(before) ||
            /^[，、：？?\s]*(?:人呢|人在哪|在哪|在嗎|去哪|跑哪|失聯|不見|呢)/.test(after);
        }
        return false;
      }
      function syncFits(item) {
        if (item.bandOnly && !inBand) return false;
        if (item.scene === 'shoot' && !/拍通告/.test(context)) return false;
        if (item.scene === 'gaming' && !/打電動/.test(context)) return false;
        if (!matchesStatusTimeTag(item.time, tp, 'active', bandAct)) return false;
        if (['meal', 'dinnerPlan', 'supper'].includes(item.time) && mealStarted(tp, bandAct)) return false;
        if (item.time === 'supper') return inBand || justFinishedWork(tp);
        if (item.text === '今天不想開會') {
          const plan = getBandActivityForDate(tp.iso);
          return plan && /開會|會議/.test(plan.label) && tp.hourFloat < plan.start;
        }
        return true;
      }
      function matchesSyncSaved(s, members) {
        if (!s || !members) return false;
        if (s.text && Object.values(members).every(m => m.label === s.text)) return true;
        const map = s.reactions || s.alternate;
        if (map && MEMBER_IDS.every(id => members[id]?.label === map[id])) return true;
        return false;
      }
      if (saved && saved.active && saved.context === context && now < (Number(saved.expiresAt) || 0)) {
        const labels = Object.values(saved.members || {}).map(item => item.label);
        if (labels.includes('群組洗版中')) return null;
        if ((!inBand || isQuietHours) && saved.kind !== 'duo') return null;
        if (saved.kind === 'duo') {
          const matchedDuo = (ge.duo || []).find(d =>
            saved.members?.[d.aId]?.label === d.aText && saved.members?.[d.bId]?.label === d.bText
          );
          if (!matchedDuo || !duoFits(matchedDuo)) return null;
        }
        if (saved.kind === 'sync' && !ge.sync.some(s => matchesSyncSaved(s, saved.members) && syncFits(s))) return null;
        if (labels.includes('等阿信起床中') && getCurrentRhythm('char_ashin', now)?.state !== 'waking') return null;
        if (labels.includes('等冠佑點餐') && (!matchesStatusTimeTag('meal', tp) || mealStarted(tp, bandAct))) return null;
        if (saved.searchId && !stillLookingFor(saved.searchId)) return null;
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
            const rwM = window.MaydayChatRealWorld ? window.MaydayChatRealWorld.getMemberState(id, now) : null;
            if (rwM && (rwM.mode === 'slot' || rwM.mode === 'away_idle' || rwM.mode === 'vacation')) return false;
            return !r || (r.state === 'active' && r.daily?.moodKey !== 'vacation');
          });
      if (activeIds.length < 2) return null;
      const allFiveActive = inBand || activeIds.length === MEMBER_IDS.length;

      const duoPool = (ge.duo || []).filter(function (duo) {
        return duoFits(duo) &&
          activeIds.indexOf(duo.aId) >= 0 && activeIds.indexOf(duo.bId) >= 0 &&
          !hasCustomFor(duo.aId) && !hasCustomFor(duo.bId);
      });
      if ((!inBand || isQuietHours) && !duoPool.length) return null;

      // 共同行程中約 28% 機率觸發彩蛋；各自生活時僅抽雙人彩蛋（約 14%），沒中就等 15～25 分鐘再試
      const triggerChance = inBand ? 0.28 : 0.14;
      if (Math.random() > triggerChance) {
        memberStatusStore.__groupEvent = { active: false, cooldownUntil: now + randomBetween(15, 25) * 60000 };
        saveMemberStatusStore();
        return null;
      }

      const candidates = [];

      // 1) 雙人短暫彩蛋（需兩人皆完全清醒活動中，四類彩蛋均衡分配比重）
      const duoCap = inBand ? 36 : 34;
      const duoWeight = duoPool.length ? Math.min(inBand ? 18 : 17, duoCap / duoPool.length) : 0;
      duoPool.forEach(function (duo) {
        candidates.push({
          weight: duoWeight,
          build: function () {
            const members = {};
            members[duo.aId] = { label: duo.aText, ai: duo.ai || '' };
            members[duo.bId] = { label: duo.bText, ai: duo.ai || '' };
            return { kind: 'duo', members: members };
          }
        });
      });

      // 2) 專屬點名。只看群組公開互動，私訊不當作五人一起聊天。
      const chatting = recentGroup && recentGroup.some(m => m.from === 'them' && MEMBER_IDS.includes(m.senderId));
      function fitsCallout(mc) {
        if (mc.scene === 'waking') {
          return !inBand && matchesStatusTimeTag('noon', tp) &&
            rhythmMap[mc.targetId]?.state === 'waking' && activeIds.length === MEMBER_IDS.length - 1;
        }
        if (!allFiveActive) return false;
        switch (mc.scene) {
          case 'studio': return /錄音|聽 demo/.test(context);
          case 'wrap': return /錄音/.test(context) &&
            (bandAct.expiresAt ? bandAct.expiresAt - now <= 30 * 60000 : bandAct.end - tp.hourFloat <= 0.5);
          case 'sound': return /錄音|試音/.test(context);
          case 'gaming': return /打電動/.test(context);
          case 'outing': return /火鍋|燒肉|共同外出/.test(context);
          case 'together': return together;
          case 'chat': return together || chatting;
          case 'order': {
            if (inBand || !matchesStatusTimeTag('meal', tp) || mealStarted(tp, bandAct)) return false;
            const plan = getBandActivityForDate(tp.iso);
            const mealSoon = plan?.stages?.some(s => s.start >= tp.hourFloat &&
              s.start - tp.hourFloat <= 0.5 && /聚餐/.test(s.label));
            return mealSoon || (chatting && recentGroup.some(m => /點餐|點什麼|要點|訂餐|菜單|叫外送/.test(m.text)));
          }
          default: return false;
        }
      }
      const hasCustom = MEMBER_IDS.some(hasCustomFor);
      const callouts = (!inBand || isQuietHours || hasCustom) ? [] : (ge.memberCallout || []).filter(fitsCallout);
      // 四類彩蛋均衡分配比重，變化版不另佔抽選機會。
      const generalCount = callouts.filter(mc => mc.scene !== 'studio').length;
      callouts.forEach(function (mc) {
        candidates.push({
          weight: mc.scene === 'studio' ? 34 : Math.min(18, 34 / generalCount),
          build: function () {
            const members = {};
            const reactions = mc.alternate && Math.random() < 0.5 ? mc.alternate : mc.reactions;
            const target = mc.target[Math.floor(Math.random() * mc.target.length)];
            for (const id of MEMBER_IDS) {
              const label = id === mc.targetId ? target : reactions?.[id] || mc.others;
              members[id] = { label, ai: mc.ai };
            }
            return { kind: 'memberCallout', members };
          }
        });
      });

      // 3) 隨機點名。群組已經指名找人時，不能把正在回話的人抽成失聯那位。
      const searchTargets = activeIds.filter(stillLookingFor);
      const rcPool = (!inBand || isQuietHours || hasCustom) ? [] : (ge.randomCallout || []).filter(function (tpl) {
        if (tpl.allAwake && !allFiveActive) return false;
        if (tpl.scene === 'search') return searchTargets.length > 0;
        if (tpl.scene === 'treat') {
          if (inBand) return mealLabel.test(context) || (together && matchesStatusTimeTag('meal', tp));
          return matchesStatusTimeTag('meal', tp) || matchesStatusTimeTag('dinnerPlan', tp) ||
            recentGroup.some(m => /點餐|吃什麼|聚餐|菜單|買飲料|訂飲料/.test(m.text));
        }
        if (tpl.followBand) {
          if (inBand) return false;
          const plan = getBandActivityForDate(tp.iso);
          if (plan && plan.start > tp.hourFloat && plan.start - tp.hourFloat < 1) return false;
        }
        return true;
      });
      if (rcPool.length) {
        candidates.push({
          weight: inBand ? 24 : 26,
          build: function () {
            const tpl = rcPool[Math.floor(Math.random() * rcPool.length)];
            const targets = tpl.scene === 'search' ? searchTargets : activeIds;
            const targetId = targets[Math.floor(Math.random() * targets.length)];
            const targetName = (MEMBERS[targetId] && MEMBERS[targetId].name) || '';
            const members = {};
            const responses = tpl.target[targetId];
            const tText = responses[Math.floor(Math.random() * responses.length)];
            const varied = tpl.alternate && Math.random() < 0.4;
            let followBand = null;
            let othersAi = tpl.ai.replace('{name}', targetName);
            let targetAi = othersAi;
            if (tpl.followBand && !inBand) {
              followBand = inferImpromptuBandFromRecentChat(now) || pickImpromptuBandPlan(now);
              const actShort = String(followBand.label || '練團').replace(/中$/, '');
              othersAi = '大家正在等' + targetName + '到齊，準備一起「' + actShort + '」';
              targetAi = '正在趕路過去跟大家會合，準備一起「' + actShort + '」';
            }
            members[targetId] = { label: tText, ai: targetAi };
            activeIds.forEach(function (oid) {
              if (oid === targetId) return;
              let reaction = varied ? tpl.alternate[oid] : tpl.others;
              // 阿信自己被拱請客或被爆料時，換怪獸帶頭。
              if (varied && targetId === 'char_ashin' && oid === 'char_monster' &&
                  tpl.alternate.char_ashin === tpl.others) reaction = tpl.others;
              const name = reaction === '呼叫{name}' && targetId === 'char_ashin' ? '陳信宏' : targetName;
              members[oid] = { label: reaction.replace('{name}', name), ai: othersAi };
            });
            return { kind: 'randomCallout', members, followBand, searchId: tpl.scene === 'search' ? targetId : undefined };
          }
        });
      }

      // 4) 全員／多人同步（部分共同行程場次可顯示五人各自反應）
      const syncPool = (!inBand || isQuietHours) ? [] : (ge.sync || []).filter(function (s) {
        if (!s) return false;
        if (s.bandOnly && !inBand) return false;
        if (s.allAwake && !allFiveActive) return false;
        return syncFits(s);
      });
      if (syncPool.length) {
        candidates.push({
          weight: inBand ? 26 : 28,
          build: function () {
            const item = syncPool[Math.floor(Math.random() * syncPool.length)];
            const varied = item.reactions || (item.alternate && Math.random() < 0.4 ? item.alternate : null);
            const members = {};
            activeIds.forEach(function (id) {
              const label = (varied && varied[id]) || item.text;
              members[id] = { label: label, ai: item.ai || '' };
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
        searchId: built.searchId,
        context: context,
        members: built.members,
        followBand: built.followBand || null,
        expiresAt: now + durMs,
        cooldownUntil: now + durMs + randomBetween(25, 45) * 60000
      };
      memberStatusStore.__groupEvent = eventObj;
      saveMemberStatusStore();
      return eventObj;
    }

    function getMemberLiveStatus(charId, nowMs, opts) {
      if (opts && opts.readonly) {
        const prevStore = memberStatusStore;
        readonlyPreviewDepth += 1;
        try {
          memberStatusStore = JSON.parse(JSON.stringify(prevStore || {}));
          return readLiveStatus(charId, nowMs);
        } finally {
          memberStatusStore = prevStore;
          readonlyPreviewDepth -= 1;
        }
      }
      const now = nowMs || Date.now();
      const live = readLiveStatus(charId, now);
      const label = live.label;
      if (!label || live.customText || ['在線', '休息中', '清醒中', '度假中'].includes(label)) {
        recentActivities.delete(charId);
        return live;
      }
      const prior = recentActivities.get(charId);
      const until = live.activityUntil || (live.bandActivity ? now : memberStatusStore[charId]?.autoExpiresAt) || now;
      const current = { label, until, seen: now };
      if (prior && now >= prior.seen) {
        if (prior.label === label) {
          current.previous = prior.previous;
          current.previousUntil = prior.previousUntil;
        } else {
          const ended = Math.min(now, prior.until);
          const follows = !live.bandActivity && !live.eventMembers &&
            getStatusConfig()?.followUps?.[charId]?.[prior.label]?.includes(label);
          if (follows && now - ended < 25 * 60000) {
            current.previous = prior.label;
            current.previousUntil = until;
          } else if (now - ended < 10 * 60000) {
            current.previous = prior.label;
            current.previousUntil = ended + 10 * 60000;
          }
        }
      }
      recentActivities.set(charId, current);
      if (now < current.previousUntil) live.previousLabel = current.previous;
      return live;
    }

    function readLiveStatus(charId, nowMs) {
      const tsNow = nowMs || Date.now();
      const rhythm = getCurrentRhythm(charId, new Date(tsNow));
      const bandAct = getCurrentBandActivity(tsNow);
      const activity = sandboxDepth > 0 ? { ts: 0, source: '' } : getMemberLastActivity(charId);
      const isRecent = activity.ts > 0 && (tsNow - activity.ts) <= RECENT_ACTIVE_WINDOW_MS;
      const dailyMood = rhythm && rhythm.daily ? rhythm.daily : null;

      function applyRecentOnline(info) {
        if (!isRecent) return info;
        info.isRecent = true;
        info.recentSource = activity.source;
        if (info.state === 'sleeping') {
          info.label = '在線';
        }
        info.state = 'online';
        return info;
      }

      const stored = memberStatusStore[charId];
      let hasValidCustom = !!(stored && stored.text && stored.text !== '群組洗版中' &&
        !(charId === 'char_stone' && stored.text === '度假中') && tsNow < (Number(stored.expiresAt) || 0));
      if (hasValidCustom && stored.state === 'sleeping' && activity.ts > (Number(stored.updatedAt) || 0) + 60000) {
        hasValidCustom = false;
      }

      if (hasValidCustom && !marketStatusExpired(charId, stored.text, tsNow)) {
        let state = normalizeStatusState(stored.state) || 'awake';
        if (isRecent) state = 'online';
        else if (state === 'online') state = 'awake';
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

      const rState = rhythm ? rhythm.state : 'active';
      const rwState = window.MaydayChatRealWorld ? window.MaydayChatRealWorld.getMemberState(charId, tsNow) : null;

      // 真實行程時間表正落中的時段：顯示乾淨短詞（不顯示「忙」字），忙碌時段自動標記 state: 'busy' 暫停主動打擾
      if (rwState && rwState.mode === 'slot') {
        const slotInfo = {
          state: rwState.busy ? 'busy' : 'awake',
          label: rwState.label,
          activityUntil: rwState.endsAtMs || 0,
          customText: '',
          aiText: rwState.detail || '',
          bandActivity: null,
          realWorld: rwState,
          isRecent: isRecent,
          recentSource: isRecent ? activity.source : '',
          lastActiveTs: activity.ts,
          rhythm: rhythm,
          dailyMood: dailyMood
        };
        return rwState.busy ? slotInfo : applyRecentOnline(slotInfo);
      }

      // 外地公開活動／演唱會空檔：改走外地飯店空檔詞庫，不抽台北錄音室與在家詞庫
      if (rwState && rwState.mode === 'away_idle') {
        const pickedTour = pickTourIdleStatus(charId, rhythm, tsNow);
        const st = rState === 'sleeping' ? 'sleeping' : (rState === 'winding_down' ? 'winding_down' : 'awake');
        return applyRecentOnline({
          state: st,
          label: pickedTour.label || (st === 'sleeping' ? '休息中' : '在飯店放空'),
          customText: '',
          aiText: pickedTour.aiText || '',
          bandActivity: null,
          realWorld: rwState,
          isRecent: false,
          recentSource: '',
          lastActiveTs: activity.ts,
          rhythm: rhythm,
          dailyMood: dailyMood
        });
      }

      const groupEv = getActiveGroupEvent(tsNow, bandAct);

      if (bandAct) {
        if (groupEv && groupEv.members && groupEv.members[charId]) {
          const gItem = groupEv.members[charId];
          const isAllFive = Object.keys(groupEv.members).length === MEMBER_IDS.length;
          return applyRecentOnline({
            state: isAllFive ? 'band' : 'awake',
            label: gItem.label,
            eventMembers: groupEv.members,
            activityUntil: groupEv.expiresAt,
            customText: '',
            aiText: gItem.ai || '',
            bandActivity: bandAct,
            isRecent: false,
            recentSource: '',
            lastActiveTs: activity.ts,
            rhythm: rhythm,
            dailyMood: dailyMood
          });
        }
        if (!groupEv) {
          const bandSides = getActiveBandSides(tsNow, bandAct);
          const sItem = bandSides && bandSides.members && bandSides.members[charId];
          if (sItem && !marketStatusExpired(charId, sItem.label, tsNow)) {
            return applyRecentOnline({
              state: 'awake',
              label: sItem.label,
              activityUntil: bandSides.expiresAt,
              customText: '',
              aiText: sItem.ai || '',
              bandActivity: bandAct,
              isRecent: false,
              recentSource: '',
              lastActiveTs: activity.ts,
              rhythm: rhythm,
              dailyMood: dailyMood
            });
          }
        }
        return applyRecentOnline({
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
        });
      }

      if (rState !== 'sleeping' && groupEv && groupEv.members && groupEv.members[charId]) {
        const gItem = groupEv.members[charId];
        const isAllFive = Object.keys(groupEv.members).length === MEMBER_IDS.length;
        return applyRecentOnline({
          state: isAllFive ? 'band' : 'awake',
          label: gItem.label,
          eventMembers: groupEv.members,
          activityUntil: groupEv.expiresAt,
          customText: '',
          aiText: gItem.ai || '',
          bandActivity: null,
          isRecent: false,
          recentSource: '',
          lastActiveTs: activity.ts,
          rhythm: rhythm,
          dailyMood: dailyMood
        });
      }

      const picked = pickMemberAutoStatus(charId, rhythm, tsNow, bandAct, rwState);
      if (rState === 'sleeping') {
        return applyRecentOnline({ state: 'sleeping', label: picked.label || '休息中', customText: '', aiText: '', bandActivity: null, realWorld: rwState || null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood });
      }
      if (rState === 'winding_down') {
        return applyRecentOnline({ state: 'winding_down', label: picked.label || '準備休息', customText: '', aiText: picked.aiText || '', bandActivity: null, realWorld: rwState || null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood });
      }
      if (rState === 'waking') {
        return applyRecentOnline({ state: 'awake', label: picked.label || '剛醒', customText: '', aiText: picked.aiText || '', bandActivity: null, realWorld: rwState || null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood });
      }
      const autoState = picked.category === 'fun' ? 'fun' : 'awake';
      return applyRecentOnline({ state: autoState, category: picked.category, label: picked.label || '清醒中', customText: '', aiText: picked.aiText || '', bandActivity: null, realWorld: rwState || null, isRecent: false, recentSource: '', lastActiveTs: activity.ts, rhythm: rhythm, dailyMood: dailyMood });
    }

    function simulateStatusSandbox(nowMs, sandboxStore, opts) {
      const tsNow = Number.isFinite(nowMs) ? nowMs : Date.now();
      const store = (sandboxStore && typeof sandboxStore === 'object') ? sandboxStore : {};
      const options = opts || {};
      if (options.resetAll) {
        Object.keys(store).forEach(function (k) { delete store[k]; });
      } else if (options.rerollAll) {
        delete store.__groupEvent;
        delete store.__bandSides;
        delete store.__impromptuBand;
        MEMBER_IDS.forEach(function (id) {
          if (store[id] && typeof store[id] === 'object') {
            store[id].autoExpiresAt = 0;
          }
        });
      } else if (options.rerollMemberId && MEMBERS[options.rerollMemberId]) {
        const rid = options.rerollMemberId;
        if (store.__groupEvent && store.__groupEvent.members && store.__groupEvent.members[rid]) {
          delete store.__groupEvent.members[rid];
          if (!Object.keys(store.__groupEvent.members).length) delete store.__groupEvent;
        }
        if (store.__bandSides && store.__bandSides.members && store.__bandSides.members[rid]) {
          delete store.__bandSides.members[rid];
        }
        if (store[rid] && typeof store[rid] === 'object') {
          store[rid].autoExpiresAt = 0;
        }
      }

      const prevStore = memberStatusStore;
      readonlyPreviewDepth += 1;
      sandboxDepth += 1;
      try {
        memberStatusStore = store;
        const tp = getTaipeiParts(tsNow);
        const bandPlan = getBandActivityForDate(tp.iso);
        const bandAct = getCurrentBandActivity(tsNow);
        const members = {};
        MEMBER_IDS.forEach(function (id) {
          members[id] = readLiveStatus(id, tsNow);
        });
        return { tp: tp, bandPlan: bandPlan, bandAct: bandAct, members: members, store: store };
      } finally {
        memberStatusStore = prevStore;
        sandboxDepth -= 1;
        readonlyPreviewDepth -= 1;
      }
    }

    return {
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
      loadMemberStatusStore,
      reloadMemberStatusStore,
      applyMemberStatusUpdate,
      getBandActivityForDate,
      getCurrentBandActivity,
      getMemberLiveStatus,
      simulateStatusSandbox
    };
  }

  return { create };
})();
