// 主動私訊與群聊的試玩數值。這裡只算意願與機率，不讀寫存檔，也不呼叫 AI。
window.MaydayInitiative = (function () {
  const minute = 60000;
  const interval = 10 * minute;
  const BUSY_RELEASE_WINDOW_MS = 25 * minute;
  const BUSY_RELEASE_BOOST = 25;
  const HARD_PAUSE_LABELS = new Set([
    '進公司開會中',
    '開製作會議中',
    '配唱製作中',
    '錄吉他中',
    '錄貝斯中',
    '在錄音室',
    '開車兜風中',
    '看電影中'
  ]);
  const base = { char_ashin: 15, char_monster: 20, char_stone: 10, char_masa: 15, char_ming: 15 };
  const relationships = new Map([['好朋友', 5], ['損友', 10], ['曖昧中', 32], ['交往中', 45]]);

  const FREQUENCIES = [
    { key: 'quiet', label: '安靜', multiplier: 0.55 },
    { key: 'natural', label: '自然', multiplier: 1 },
    { key: 'lively', label: '熱鬧', multiplier: 1.5 }
  ];

  const LEVELS = [
    { key: 'follow', label: '跟隨設定', multiplier: null },
    { key: 'off', label: '關閉', multiplier: 0 },
    { key: 'occasional', label: '偶爾', multiplier: 0.55 },
    { key: 'natural', label: '自然', multiplier: 1 },
    { key: 'active', label: '積極', multiplier: 1.5 },
    { key: 'clingy', label: '黏人', multiplier: 2 }
  ];

  const DAILY_LIMIT_MIN = 1;
  const DAILY_LIMIT_MAX = 30;
  const DAILY_LIMIT_DEFAULT = 10;
  const FRIEND_SILENCE_STOP_DAYS = 3;
  const ROMANCE_SILENCE_SLOW_DAYS = 3;
  const ROMANCE_SILENCE_STOP_DAYS = 7;

  const FOLLOW_UP_MODES = [
    { key: 'off', label: '關閉' },
    { key: 'romance', label: '只限曖昧與交往' },
    { key: 'all', label: '全部成員' }
  ];

  const STYLES = [
    { key: 'daily', label: '日常分享', hint: '分享手邊正在發生的小事、看到的畫面或生活插曲' },
    { key: 'care', label: '主動關心', hint: '關心對方最近過得如何、提醒照顧自己，或延續先前聊過的近況與行程' },
    { key: 'chat', label: '無聊閒聊', hint: '沒什麼特別的事，單純想到對方就傳個輕鬆念頭、玩笑或閒聊' },
    { key: 'romance', label: '浪漫互動', romanceOnly: true, hint: '自然流露想念、親近感或一點只給對方的溫柔與心意' },
    { key: 'invite', label: '線上邀約', hint: '順口邀對方各自播放同一首歌，或邊看球邊傳訊息聊比賽' }
  ];

  const TIME_WINDOWS = [
    { key: 'morning', label: '早上', range: '07–12', match: h => h >= 7 && h < 12 },
    { key: 'afternoon', label: '下午', range: '12–18', match: h => h >= 12 && h < 18 },
    { key: 'evening', label: '晚上', range: '18–23', match: h => h >= 18 && h < 23 },
    { key: 'late_night', label: '深夜', range: '23–04', match: h => h >= 23 || h < 4 }
  ];

  const MEMBER_DEFAULTS = {
    char_ashin: { level: 'follow', styles: { daily: 4, care: 3, chat: 4, romance: 4, invite: 2 }, times: ['evening', 'late_night'], note: '' },
    char_monster: { level: 'follow', styles: { daily: 4, care: 5, chat: 3, romance: 3, invite: 4 }, times: ['evening', 'late_night'], note: '' },
    char_stone: { level: 'follow', styles: { daily: 5, care: 3, chat: 1, romance: 3, invite: 3 }, times: ['morning', 'evening'], note: '' },
    char_masa: { level: 'follow', styles: { daily: 4, care: 2, chat: 5, romance: 2, invite: 2 }, times: ['afternoon', 'late_night'], note: '' },
    char_ming: { level: 'follow', styles: { daily: 4, care: 5, chat: 2, romance: 2, invite: 3 }, times: ['morning', 'evening'], note: '' }
  };

  function defaultMemberPrefs(id) {
    const src = MEMBER_DEFAULTS[id] || MEMBER_DEFAULTS.char_ashin;
    return {
      level: src.level,
      styles: Object.assign({}, src.styles),
      times: src.times.slice(),
      note: ''
    };
  }

  function clampDailyLimit(raw) {
    const num = Number(raw);
    if (!Number.isFinite(num)) return DAILY_LIMIT_DEFAULT;
    if (num === 0) return DAILY_LIMIT_MAX;
    return Math.max(DAILY_LIMIT_MIN, Math.min(DAILY_LIMIT_MAX, Math.round(num)));
  }

  function dailyLimitMultiplier(dailyLimit) {
    const n = clampDailyLimit(dailyLimit);
    if (n <= 5) return 0.65;
    if (n <= 12) return 1;
    if (n <= 20) return 1.3;
    return 1.55;
  }

  function defaultConfig() {
    const members = {};
    Object.keys(MEMBER_DEFAULTS).forEach(function (id) {
      members[id] = defaultMemberPrefs(id);
    });
    return { dailyLimit: DAILY_LIMIT_DEFAULT, followUpMode: 'off', members };
  }

  function clampStyleWeight(n, fallback) {
    const num = Number(n);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(5, Math.round(num)));
  }

  function normalizeMemberPrefs(id, raw) {
    const def = defaultMemberPrefs(id);
    if (!raw || typeof raw !== 'object') return def;
    const validLevel = LEVELS.some(l => l.key === raw.level) ? raw.level : def.level;
    const styles = {};
    STYLES.forEach(function (s) {
      styles[s.key] = clampStyleWeight(raw.styles && raw.styles[s.key], def.styles[s.key]);
    });
    const validTimeKeys = TIME_WINDOWS.map(t => t.key);
    const times = Array.isArray(raw.times)
      ? raw.times.filter((k, i, arr) => validTimeKeys.includes(k) && arr.indexOf(k) === i)
      : def.times;
    const note = typeof raw.note === 'string' ? raw.note.slice(0, 200) : '';
    return { level: validLevel, styles, times, note };
  }

  function normalizeConfig(raw) {
    const def = defaultConfig();
    if (!raw || typeof raw !== 'object') return def;
    const dailyLimit = raw.dailyLimit !== undefined ? clampDailyLimit(raw.dailyLimit) : def.dailyLimit;
    const followUpMode = FOLLOW_UP_MODES.some(m => m.key === raw.followUpMode) ? raw.followUpMode : def.followUpMode;
    const members = {};
    Object.keys(MEMBER_DEFAULTS).forEach(function (id) {
      members[id] = normalizeMemberPrefs(id, raw.members && raw.members[id]);
    });
    return { dailyLimit, followUpMode, members };
  }

  function resolveMultiplier(levelKey, dailyLimit) {
    const lvl = LEVELS.find(l => l.key === levelKey) || LEVELS[0];
    if (lvl.multiplier !== null) return lvl.multiplier;
    return dailyLimitMultiplier(dailyLimit);
  }

  function matchesPreferredTime(times, hour) {
    if (!Array.isArray(times) || !times.length || typeof hour !== 'number') return false;
    return times.some(function (key) {
      const win = TIME_WINDOWS.find(t => t.key === key);
      return !!(win && win.match(hour));
    });
  }

  function drawStyle(styles, allowRomance, random = Math.random) {
    const pool = STYLES.filter(s => !s.romanceOnly || allowRomance).map(s => ({
      key: s.key,
      label: s.label,
      hint: s.hint,
      weight: clampStyleWeight(styles && styles[s.key], 3)
    })).filter(item => item.weight > 0);
    if (!pool.length) return null;
    const total = pool.reduce((sum, item) => sum + item.weight, 0);
    let roll = random() * total;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].weight;
      if (roll <= 0) return Object.assign({ total }, pool[i]);
    }
    return Object.assign({ total }, pool[pool.length - 1]);
  }

  function isBusyStatus(live) {
    if (!live) return false;
    if (live.state === 'sleeping' || live.rhythm?.state === 'sleeping') return false;
    if (live.state === 'busy') return true;
    if (live.realWorld && live.realWorld.busy) return true;
    if (live.bandActivity && live.bandActivity.state === 'busy') return true;
    return HARD_PAUSE_LABELS.has(live.label || '');
  }

  function activityPoints(live) {
    const label = live.label || '';
    if (/錄音|練團|彩排/.test(label)) return -20;
    if (/開會|會議/.test(label) || live.state === 'busy') return -15;
    if (/滑手機|放空|無聊|收工/.test(label)) return 20;
    if (/吃飯|聚餐|早餐|午餐|晚餐|宵夜/.test(label)) return 10;
    if (live.bandActivity) return -10;
    if (live.state === 'winding_down' || live.rhythm?.state === 'waking') return 10;
    if (live.category === 'work' || /打電動|寫詞/.test(label)) return -5;
    return live.category === 'moment' || live.state === 'fun' ? 5 : 0;
  }

  function gapPoints(minutes, isRomance) {
    if (minutes === null) return 0;
    if (isRomance) {
      if (minutes < 30) return 0;
      if (minutes < 60) return 5;
      if (minutes < 180) return 12;
      if (minutes < 360) return 18;
      if (minutes < 720) return 22;
      return 25;
    }
    if (minutes < 30) return -20;
    if (minutes < 60) return -10;
    if (minutes < 180) return 2;
    if (minutes < 360) return 5;
    if (minutes < 720) return 8;
    return minutes < 1440 ? 10 : 12;
  }

  function isRomanceRelation(relation) {
    return relation === '曖昧中' || relation === '交往中';
  }

  function isPriorityMember(relation, memberPrefs) {
    if (memberPrefs && memberPrefs.level === 'off') return false;
    if (isRomanceRelation(relation)) return true;
    return !!(memberPrefs && (memberPrefs.level === 'active' || memberPrefs.level === 'clingy'));
  }

  function getFollowUpPolicy(relation, mode) {
    if (!mode || mode === 'off') return null;
    if (mode === 'romance' && !isRomanceRelation(relation)) return null;
    if (relation === '交往中') return { minGapMin: 25, maxCount: 3, decay: 0.72 };
    if (relation === '曖昧中') return { minGapMin: 45, maxCount: 2, decay: 0.58 };
    return { minGapMin: 120, maxCount: 1, decay: 0.4 };
  }

  function getPeriodQuota(dailyLimit, hour) {
    if (!dailyLimit || dailyLimit <= 0 || typeof hour !== 'number') return null;
    let key = 'late_night';
    let label = '深夜';
    let ratio = 1;
    if (hour >= 5 && hour < 12) {
      key = 'morning'; label = '早上'; ratio = 0.2;
    } else if (hour >= 12 && hour < 18) {
      key = 'afternoon'; label = '下午'; ratio = 0.45;
    } else if (hour >= 18 && hour < 23) {
      key = 'evening'; label = '晚上'; ratio = 0.8;
    }
    const cap = Math.min(dailyLimit, Math.max(1, Math.round(dailyLimit * ratio)));
    return { key, label, cap };
  }

  function getNonRomanceDailyCap(dailyLimit, hasRomanceMember) {
    if (!dailyLimit || dailyLimit <= 0 || !hasRomanceMember) return null;
    return Math.max(1, Math.floor(dailyLimit * 0.2));
  }

  function evaluate({ id, relation, live, lastContact, unansweredAt, unansweredCount = 0, silentDays = 0, hasUnread = false, followUpMode = 'off', romanceReserveBlocked = false, blocked, now, preference, dailyLimit = DAILY_LIMIT_DEFAULT, memberPrefs = null, hour = null, recentBusy = null, calendarBoost = null }) {
    const prefs = memberPrefs ? normalizeMemberPrefs(id, memberPrefs) : null;
    const multiplier = typeof preference === 'number'
      ? preference
      : resolveMultiplier(prefs ? prefs.level : 'follow', dailyLimit);
    const minutes = lastContact ? (now - lastContact) / minute : null;
    const followUpPolicy = getFollowUpPolicy(relation, followUpMode);
    const isRomance = isRomanceRelation(relation);
    const silenceStopDays = isRomance ? ROMANCE_SILENCE_STOP_DAYS : FRIEND_SILENCE_STOP_DAYS;
    const inRomanceSlowMode = isRomance && silentDays >= ROMANCE_SILENCE_SLOW_DAYS && silentDays < ROMANCE_SILENCE_STOP_DAYS;
    if (!blocked && multiplier <= 0) blocked = '已關閉';
    if (!blocked && silentDays >= silenceStopDays) {
      blocked = isRomance ? '已一週未回，先安靜等你' : '已多日未回，先不打擾';
    }
    if (!blocked && romanceReserveBlocked) blocked = '今日保留給重點對象';
    if (!blocked && (live.state === 'sleeping' || live.rhythm?.state === 'sleeping')) blocked = '休息中';
    if (!blocked && isBusyStatus(live)) blocked = '忙碌中';
    if (!blocked && minutes !== null && minutes < 10) blocked = '剛聊過';
    let factor = 1;
    let followUp = false;
    if (inRomanceSlowMode) {
      if (!blocked && unansweredAt && now - unansweredAt < 1440 * minute) blocked = '今日已關心過';
      else {
        followUp = unansweredCount > 0;
        factor = 0.45;
      }
    } else if (followUpPolicy) {
      if (unansweredCount > 0) {
        if (!blocked && unansweredCount >= followUpPolicy.maxCount) blocked = '等你回覆';
        else if (!blocked && unansweredAt && now - unansweredAt < followUpPolicy.minGapMin * minute) blocked = '剛傳過';
        else {
          followUp = true;
          factor = Number(Math.pow(followUpPolicy.decay, unansweredCount).toFixed(2));
        }
      }
    } else {
      if (!blocked && hasUnread) blocked = '尚有未讀';
      if (!blocked && !isRomance && unansweredCount >= 2) blocked = '等你回覆';
      if (!blocked && unansweredAt && now - unansweredAt < 1440 * minute) blocked = '等你回覆';
      if (unansweredAt) factor = 0.25;
    }
    const points = {
      個性: base[id], 關係: relationships.get(relation) ?? 5,
      活動: activityPoints(live), 間隔: gapPoints(minutes, isRomance)
    };
    const timeBoost = prefs && matchesPreferredTime(prefs.times, hour) ? 15 : 0;
    if (timeBoost) points['時段'] = timeBoost;
    const busyReleaseBoost = (recentBusy && recentBusy.label && now - recentBusy.endedAt >= 0 && now - recentBusy.endedAt <= BUSY_RELEASE_WINDOW_MS)
      ? BUSY_RELEASE_BOOST : 0;
    if (busyReleaseBoost) points['收工釋放'] = busyReleaseBoost;
    const calPoints = (calendarBoost && Number(calendarBoost.points) > 0) ? Math.round(Number(calendarBoost.points)) : 0;
    if (calPoints) points['行事曆'] = calPoints;
    const score = Math.max(0, Object.values(points).reduce((sum, n) => sum + n, 0));
    const chance = blocked ? 0 : Math.min(1, score / 1500 * factor * multiplier);
    return { id, points, score, factor, multiplier, timeBoost, busyReleaseBoost, recentBusy: busyReleaseBoost ? recentBusy : null, calendarBoost: calPoints ? calendarBoost : null, followUp, unansweredCount, silentDays: Number(silentDays.toFixed(1)), chance, blocked, label: live.label };
  }

  function draw(rows, random = Math.random) {
    // 每人各抽一次。同時想開口時，依意願高低加權決定由誰傳（戀人／重點對象更優先）。
    const hits = rows.filter(row => row.chance > 0 && random() < row.chance);
    if (hits.length <= 1) return { hits, winner: hits[0] };
    const total = hits.reduce((sum, row) => sum + row.chance, 0);
    let roll = random() * total;
    let winner = hits[hits.length - 1];
    for (let i = 0; i < hits.length; i++) {
      roll -= hits[i].chance;
      if (roll <= 0) { winner = hits[i]; break; }
    }
    return { hits, winner };
  }

  function nextAllowed(attempts, now) {
    const recent = attempts.filter(t => t > now - 60 * minute);
    if (!recent.length) return now;
    return Math.max(now, recent[recent.length - 1] + interval,
      recent.length >= 2 ? recent[recent.length - 2] + 60 * minute : now);
  }

  const groupGap = 20 * minute;
  const groupCheck = 5 * minute;

  function groupActivity(limit) {
    return limit <= 2 ? '安靜' : limit <= 5 ? '自然' : limit <= 8 ? '活躍' : limit <= 12 ? '熱鬧' : '非常熱鬧';
  }

  function groupChance(limit, available, hour, afterWork) {
    const evening = hour >= 18 && hour < 24;
    const timing = evening ? 1.5 : hour < 6 ? 0.5 : 1;
    return Math.min(0.9, limit / 100 * timing * (afterWork ? 2 : 1) * (available / 5));
  }

  return {
    groupGap, groupCheck, groupActivity, groupChance,
    interval,
    BUSY_RELEASE_WINDOW_MS,
    BUSY_RELEASE_BOOST,
    FREQUENCIES,
    LEVELS,
    DAILY_LIMIT_MIN,
    DAILY_LIMIT_MAX,
    DAILY_LIMIT_DEFAULT,
    FRIEND_SILENCE_STOP_DAYS,
    ROMANCE_SILENCE_SLOW_DAYS,
    ROMANCE_SILENCE_STOP_DAYS,
    FOLLOW_UP_MODES,
    STYLES,
    styleValueLabel(value) {
      return value === 0 ? '停用' : value + ' · ' + ['', '極少', '偶爾', '一般', '常用', '頻繁'][value];
    },
    TIME_WINDOWS,
    clampDailyLimit,
    dailyLimitMultiplier,
    defaultMemberPrefs,
    defaultConfig,
    normalizeMemberPrefs,
    normalizeConfig,
    resolveMultiplier,
    isBusyStatus,
    isRomanceRelation,
    isPriorityMember,
    getFollowUpPolicy,
    getPeriodQuota,
    getNonRomanceDailyCap,
    drawStyle,
    evaluate,
    draw,
    nextAllowed
  };
})();
