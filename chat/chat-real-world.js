/* 五月天模擬器｜聊天室「真實動態與行程同步」唯讀客戶端（離線／連線失敗安靜略過，不影響本機遊玩） */
window.MaydayChatRealWorld = (function () {
  const FEED_URL = 'https://mayday-sim-publisher.angelinakamhappy.workers.dev/api/feed';
  const CACHE_KEY = 'mayday_sim_chat_real_world_v1';
  const CACHE_TTL_MS = 60 * 60 * 1000;
  const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
  const BUSY_RELEASE_WINDOW_MS = 25 * 60 * 1000;

  const ID_TO_NAME = {
    char_ashin: '阿信',
    char_monster: '怪獸',
    char_stone: '石頭',
    char_masa: '瑪莎',
    char_ming: '冠佑'
  };
  const ALL_NAMES = ['阿信', '怪獸', '石頭', '瑪莎', '冠佑'];

  let cache = loadCache();
  let inflight = null;
  let enabledGetter = function () { return true; };
  let onUpdatedCallback = null;
  let previewItemsOverride = null;

  function loadCache() {
    try {
      if (!window.localStorage) return { fetchedAt: 0, updatedAt: 0, items: [] };
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return { fetchedAt: 0, updatedAt: 0, items: [] };
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return { fetchedAt: 0, updatedAt: 0, items: [] };
      return {
        fetchedAt: Number(parsed.fetchedAt) || 0,
        updatedAt: Number(parsed.updatedAt) || 0,
        items: parsed.items
      };
    } catch (e) {
      return { fetchedAt: 0, updatedAt: 0, items: [] };
    }
  }

  function saveCache(next) {
    cache = next;
    try {
      if (window.localStorage) localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    } catch (e) { /* ignore quota */ }
  }

  function configure(opts) {
    if (!opts || typeof opts !== 'object') return;
    if (typeof opts.isEnabled === 'function') enabledGetter = opts.isEnabled;
    if (typeof opts.onUpdated === 'function') onUpdatedCallback = opts.onUpdated;
  }

  function isEnabled() {
    try {
      return Boolean(enabledGetter());
    } catch (e) {
      return true;
    }
  }

  function getTaipei(nowMs) {
    const ms = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    const d = new Date(ms + TAIPEI_OFFSET_MS);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    const hh = d.getUTCHours();
    const mm = d.getUTCMinutes();
    const iso = y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const hm = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    return { ms: ms, iso: iso, hm: hm, stamp: iso + 'T' + hm, minutes: hh * 60 + mm };
  }

  function parseHMToMin(hm, isEnd) {
    if (!hm || !/^\d{2}:\d{2}$/.test(hm)) return isEnd ? 1440 : 0;
    const parts = hm.split(':');
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!isFinite(h) || !isFinite(m)) return isEnd ? 1440 : 0;
    if (isEnd && h === 0 && m === 0) return 1440;
    return h * 60 + m;
  }

  function taipeiDayMinToMs(isoDate, totalMin) {
    const base = Date.parse(isoDate + 'T00:00:00Z');
    if (!isFinite(base)) return 0;
    return base - TAIPEI_OFFSET_MS + totalMin * 60000;
  }

  function shiftIso(isoDate, deltaDays) {
    const base = Date.parse(isoDate + 'T00:00:00Z');
    if (!isFinite(base)) return isoDate;
    return new Date(base + deltaDays * 86400000).toISOString().slice(0, 10);
  }

  function inferSlotVisual(slot, eventKind) {
    const rawShort = slot && typeof slot.short === 'string' ? slot.short.trim() : '';
    const hasExplicitBusy = slot && typeof slot.busy === 'boolean';
    const text = String((slot && slot.label) || '');

    if (rawShort) {
      let busy = hasExplicitBusy ? slot.busy : /演出|開演|彩排|試音|搭機|飛|開會|錄音|拍攝|通告/.test(rawShort + text);
      return { label: rawShort, busy: Boolean(busy) };
    }

    const rules = [
      { re: /搭機|飛抵|返台|飛機|登機/, label: '搭機中', busy: true },
      { re: /高鐵|搭車|移動|趕路/, label: '移動中', busy: true },
      { re: /演出|開演|開唱|演唱會|盛典/, label: '演出中', busy: true },
      { re: /彩排|試音|妝髮/, label: '彩排中', busy: true },
      { re: /錄音|配唱|混音/, label: '錄音中', busy: true },
      { re: /拍通告|拍攝|錄影|採訪|記者會|開會/, label: '工作中', busy: true },
      { re: /慶功/, label: '慶功宴中', busy: false },
      { re: /宵夜/, label: '吃宵夜中', busy: false },
      { re: /聚餐|吃飯|晚餐|午餐|早餐/, label: '吃飯中', busy: false },
      { re: /飯店|休息|休整/, label: '飯店休息中', busy: false }
    ];
    for (let i = 0; i < rules.length; i++) {
      if (rules[i].re.test(text)) {
        return {
          label: rules[i].label,
          busy: hasExplicitBusy ? slot.busy : rules[i].busy
        };
      }
    }
    return {
      label: eventKind === '公開活動／演唱會' ? '活動中' : (eventKind === '休假中' ? '休假中' : '工作中'),
      busy: hasExplicitBusy ? slot.busy : (eventKind !== '休假中')
    };
  }

  function isItemExpired(item, tp) {
    if (!item || !item.start) return true;
    if (!item.end) return false;
    const endHM = item.until === '00:00' ? '24:00' : (item.until || '24:00');
    return tp.stamp >= item.end + 'T' + endHM;
  }

  function isEventActiveNow(ev, tp) {
    if (!ev || ev.type !== 'event' || !ev.start) return false;
    const endDate = ev.end || ev.start;
    if (tp.iso < ev.start || tp.iso > endDate) return false;
    // 若活動有時間表，整段日期區間都算涵蓋；若無時間表，再比對起訖時間
    if (Array.isArray(ev.timetable) && ev.timetable.length) return true;
    const startHM = ev.from || '00:00';
    const endHM = ev.until === '00:00' ? '24:00' : (ev.until || '24:00');
    return tp.stamp >= ev.start + 'T' + startHM && tp.stamp < endDate + 'T' + endHM;
  }

  function getRawItems() {
    if (Array.isArray(previewItemsOverride)) return previewItemsOverride;
    return Array.isArray(cache.items) ? cache.items : [];
  }

  function getAllItems() {
    if (!isEnabled()) return [];
    return getRawItems().filter(function (it) {
      return Boolean(it && it.start);
    });
  }

  function getActiveItems(nowMs) {
    if (!isEnabled()) return [];
    const tp = getTaipei(nowMs);
    return getRawItems().filter(function (it) {
      return it && !isItemExpired(it, tp);
    });
  }

  function getEventsForDate(isoDate) {
    if (!isEnabled() || !isoDate) return [];
    return getAllItems().filter(function (it) {
      if (it.type !== 'event') return false;
      const endDate = it.end || it.start;
      return isoDate >= it.start && isoDate <= endDate;
    });
  }

  function getEventsInRange(startIso, endIso) {
    if (!isEnabled() || !startIso || !endIso) return [];
    return getAllItems().filter(function (it) {
      if (it.type !== 'event') return false;
      const evEnd = it.end || it.start;
      return evEnd >= startIso && it.start <= endIso;
    }).sort(function (a, b) {
      return String(a.start || '').localeCompare(String(b.start || ''));
    });
  }

  function getEventDatesInMonth(year, monthZeroBased) {
    const map = {};
    if (!isEnabled()) return map;
    const y = Number(year);
    const m = Number(monthZeroBased);
    if (!isFinite(y) || !isFinite(m)) return map;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const monthStart = y + '-' + String(m + 1).padStart(2, '0') + '-01';
    const monthEnd = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(daysInMonth).padStart(2, '0');
    const events = getEventsInRange(monthStart, monthEnd);
    events.forEach(function (ev) {
      const evEnd = ev.end || ev.start;
      const from = ev.start > monthStart ? ev.start : monthStart;
      const to = evEnd < monthEnd ? evEnd : monthEnd;
      let cur = from;
      let guard = 0;
      while (cur <= to && guard < 40) {
        map[cur] = (map[cur] || 0) + 1;
        cur = shiftIso(cur, 1);
        guard++;
      }
    });
    return map;
  }

  function getNewsForDate(isoDate) {
    if (!isEnabled() || !isoDate) return [];
    return getAllItems().filter(function (it) {
      return it.type === 'news' && it.start === isoDate;
    });
  }

  function getNewsInRange(startIso, endIso) {
    if (!isEnabled() || !startIso || !endIso) return [];
    return getAllItems().filter(function (it) {
      return it.type === 'news' && it.start >= startIso && it.start <= endIso;
    }).sort(function (a, b) {
      return String(a.start || '').localeCompare(String(b.start || ''));
    });
  }

  function getNewsDatesInMonth(year, monthZeroBased) {
    const map = {};
    if (!isEnabled()) return map;
    const y = Number(year);
    const m = Number(monthZeroBased);
    if (!isFinite(y) || !isFinite(m)) return map;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const monthStart = y + '-' + String(m + 1).padStart(2, '0') + '-01';
    const monthEnd = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(daysInMonth).padStart(2, '0');
    getNewsInRange(monthStart, monthEnd).forEach(function (it) {
      map[it.start] = (map[it.start] || 0) + 1;
    });
    return map;
  }

  function includesMember(list, charId) {
    const name = ID_TO_NAME[charId];
    if (!name || !Array.isArray(list)) return false;
    return list.indexOf(name) >= 0 || list.indexOf('全員') >= 0;
  }

  function slotAppliesToMember(slot, charId) {
    if (!slot || !Array.isArray(slot.people) || !slot.people.length) return true;
    return includesMember(slot.people, charId);
  }

  function getMemberState(charId, nowMs) {
    if (!isEnabled()) return null;
    const tp = getTaipei(nowMs);
    const items = getActiveItems(nowMs);
    const activeEvents = items.filter(function (it) {
      return it.type === 'event' && isEventActiveNow(it, tp) && includesMember(it.people, charId);
    });
    if (!activeEvents.length) return null;

    // 1. 優先比對此刻正落中的時間表時段
    for (let i = 0; i < activeEvents.length; i++) {
      const ev = activeEvents[i];
      const tt = Array.isArray(ev.timetable) ? ev.timetable : [];
      for (let j = 0; j < tt.length; j++) {
        const slot = tt[j];
        if (!slot || slot.date !== tp.iso || !slotAppliesToMember(slot, charId)) continue;
        const fromMin = parseHMToMin(slot.from, false);
        const untilMin = parseHMToMin(slot.until, true);
        if (tp.minutes >= fromMin && tp.minutes < untilMin) {
          const vis = inferSlotVisual(slot, ev.kind);
          return {
            mode: 'slot',
            label: vis.label,
            busy: vis.busy,
            detail: slot.label || vis.label,
            kind: ev.kind || '',
            eventText: ev.text || '',
            endsAtMs: taipeiDayMinToMs(slot.date, untilMin),
            event: ev,
            slot: slot
          };
        }
      }
    }

    // 2. 公開活動／演唱會日期區間內的空檔（改走外地飯店／演出日空檔詞庫，不抽台北錄音室與在家詞庫）
    const awayEv = activeEvents.find(function (ev) { return ev.kind === '公開活動／演唱會'; });
    if (awayEv) {
      const tt = Array.isArray(awayEv.timetable) ? awayEv.timetable : [];
      let nextSlot = null;
      let prevSlot = null;
      for (let j = 0; j < tt.length; j++) {
        const s = tt[j];
        if (!s || s.date !== tp.iso || !slotAppliesToMember(s, charId)) continue;
        const fMin = parseHMToMin(s.from, false);
        const uMin = parseHMToMin(s.until, true);
        if (uMin <= tp.minutes) prevSlot = s;
        if (!nextSlot && fMin > tp.minutes) nextSlot = s;
      }
      return {
        mode: 'away_idle',
        kind: awayEv.kind,
        eventText: awayEv.text || '',
        prevSlot: prevSlot,
        nextSlot: nextSlot,
        event: awayEv
      };
    }

    // 3. 休假中（關閉工作／錄音室／練團詞庫，保留輕鬆個人日常）
    const vacEv = activeEvents.find(function (ev) { return ev.kind === '休假中'; });
    if (vacEv) {
      return {
        mode: 'vacation',
        kind: vacEv.kind,
        eventText: vacEv.text || '',
        event: vacEv
      };
    }

    // 4. 工作／錄音／排練期間
    const workEv = activeEvents[0];
    return {
      mode: 'work_period',
      kind: workEv.kind || '工作／錄音／排練',
      eventText: workEv.text || '',
      event: workEv
    };
  }

  // 若今天有公開活動／演唱會或休假中行程，停用隨機五人台北練團／錄音排程，避免未出席成員獨自出現在練團室。
  function isBandDisrupted(nowMs) {
    if (!isEnabled()) return false;
    const tp = getTaipei(nowMs);
    const items = getActiveItems(nowMs);
    return items.some(function (it) {
      if (it.type !== 'event' || !isEventActiveNow(it, tp)) return false;
      return it.kind === '公開活動／演唱會' || it.kind === '休假中';
    });
  }

  // 忙碌時段（彩排／演出／搭機等）剛結束 25 分鐘內，回傳收工釋放加權資訊
  function getRecentBusyRelease(charId, nowMs) {
    if (!isEnabled()) return null;
    const tp = getTaipei(nowMs);
    const items = getActiveItems(nowMs);
    let latest = null;
    for (let i = 0; i < items.length; i++) {
      const ev = items[i];
      if (ev.type !== 'event' || !isEventActiveNow(ev, tp) || !includesMember(ev.people, charId)) continue;
      const tt = Array.isArray(ev.timetable) ? ev.timetable : [];
      for (let j = 0; j < tt.length; j++) {
        const slot = tt[j];
        if (!slot || slot.date !== tp.iso || !slotAppliesToMember(slot, charId)) continue;
        const vis = inferSlotVisual(slot, ev.kind);
        if (!vis.busy) continue;
        const untilMin = parseHMToMin(slot.until, true);
        if (untilMin > tp.minutes) continue;
        const endedAt = taipeiDayMinToMs(slot.date, untilMin);
        const elapsed = tp.ms - endedAt;
        if (elapsed >= 0 && elapsed <= BUSY_RELEASE_WINDOW_MS) {
          if (!latest || endedAt > latest.endedAt) {
            latest = { label: vis.label, endedAt: endedAt };
          }
        }
      }
    }
    return latest;
  }

  function formatMD(iso) {
    if (!iso || iso.length < 10) return iso || '';
    return Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10));
  }

  function formatPeopleTag(people) {
    if (!Array.isArray(people) || !people.length) return '全員';
    if (people.length >= ALL_NAMES.length) return '全員';
    return people.join('、');
  }

  const WB_STOPWORDS = new Set([
    '五月天', '阿信', '怪獸', '石頭', '瑪莎', '冠佑', '全員', '大家', '我們', '你們', '他們', '自己',
    '今天', '昨天', '明天', '最近', '時間', '日期', '活動', '行程', '動態', '演出', '開始', '結束',
    '進行', '可以', '已經', '沒有', '因為', '所以', '如果', '但是', '然後', '一個', '時候', '地方',
    '照片', '留言', '貼文', '公開', '分享', '部分', '休息', '無法', '出席', '現場', '工作', '錄音',
    '排練', '休假', '表示', '提到', '回覆', '大家', '一下', '這個', '那個', '什麼', '怎麼', '現在',
    '人員', '期間', '返回', '進場', '時間', '小時', '分鐘', '各一', '一場', '兩場', '四人', '五人'
  ]);

  const TRAD_TO_SIMP_FALLBACK = {
    '萬': '万', '場': '场', '體': '体', '館': '馆', '臺': '台', '灣': '湾', '樂': '乐', '團': '团',
    '開': '开', '會': '会', '聲': '声', '車': '车', '飛': '飞', '機': '机', '錄': '录', '攝': '摄',
    '與': '与', '為': '为', '這': '这', '個': '个', '裡': '里', '說': '说', '話': '话', '聽': '听',
    '點': '点', '時': '时', '間': '间', '廣': '广', '東': '东', '華': '华', '國': '国', '際': '际',
    '節': '节', '慶': '庆', '愛': '爱', '戀': '恋', '夢': '梦', '鳥': '鸟', '銀': '银', '瑪': '玛',
    '頭': '头', '獸': '兽', '專': '专', '輯': '辑', '單': '单', '詞': '词', '寫': '写', '書': '书',
    '頁': '页', '網': '网', '線': '线', '週': '周', '邊': '边', '過': '过', '還': '还', '來': '来',
    '後': '后', '諾': '诺', '亞': '亚', '園': '园', '桃': '桃', '雄': '雄', '港': '港', '門': '门',
    '紅': '红', '藍': '蓝', '綠': '绿', '黃': '黄', '黑': '黑', '白': '白', '電': '电', '視': '视',
    '影': '影', '劇': '剧', '獎': '奖', '紀': '纪', '念': '念', '願': '愿', '現': '现', '實': '实',
    '動': '动', '態': '态', '訊': '讯', '號': '号', '標': '标', '籤': '签', '題': '题', '評': '评',
    '論': '论', '轉': '转', '發': '发', '貼': '贴', '關': '关', '鍵': '键', '稱': '称', '別': '别',
    '總': '总', '結': '结', '經': '经', '歷': '历', '記': '记', '憶': '忆', '約': '约', '歡': '欢',
    '盛': '盛', '輪': '轮', '歸': '归', '返': '返', '連': '连', '趕': '赶', '飯': '饭', '麵': '面'
  };
  let openccSimpConverter = null;
  let openccChecked = false;

  function toMatchForm(text) {
    const str = String(text || '').toLowerCase();
    if (!str) return '';
    if (!openccChecked) {
      openccChecked = true;
      try {
        if (window.OpenCC && typeof window.OpenCC.Converter === 'function') {
          openccSimpConverter = window.OpenCC.Converter({ from: 'tw', to: 'cn' });
        }
      } catch (e) {
        openccSimpConverter = null;
      }
    }
    if (openccSimpConverter) {
      try {
        return openccSimpConverter(str);
      } catch (e) { /* fallback below */ }
    }
    return str.replace(/[\u4e00-\u9fff]/g, function (ch) {
      return TRAD_TO_SIMP_FALLBACK[ch] || ch;
    });
  }

  function scoreOlderItem(it, recentNorm) {
    if (!recentNorm || !it) return 0;
    let score = 0;

    // 0. 作者或 AI 填寫的觸發關鍵詞（繁簡互通，命中直接高分喚醒）
    if (Array.isArray(it.keywords) && it.keywords.length) {
      for (let k = 0; k < it.keywords.length; k++) {
        const kwNorm = toMatchForm(String(it.keywords[k] || '').trim());
        if (kwNorm && recentNorm.indexOf(kwNorm) >= 0) {
          score += 10;
        }
      }
    }

    const rawPieces = [String(it.text || ''), String(it.kind || '')];
    if (Array.isArray(it.timetable)) {
      it.timetable.forEach(function (s) {
        if (s && s.label) rawPieces.push(String(s.label));
      });
    }
    const blob = rawPieces.join(' ');
    const blobNorm = toMatchForm(blob);

    // 1. 書名號／引號內的專有名稱（例如《五月天 5525 昨日重現》、「我的私房歌」）
    const quoted = blobNorm.match(/[《「『]([^》」』]{2,18})[》」』]/g) || [];
    quoted.forEach(function (q) {
      const inner = q.slice(1, -1).trim();
      if (inner.length >= 2 && recentNorm.indexOf(inner) >= 0) score += 4;
    });

    // 2. 英文／數字關鍵詞（例如 5525、apple、music、spotify、kkbox）
    const alnumMatches = blobNorm.match(/[a-z0-9]{2,}/g) || [];
    const seenAlnum = new Set();
    alnumMatches.forEach(function (tok) {
      if (seenAlnum.has(tok) || /^\d{1,2}$/.test(tok)) return;
      seenAlnum.add(tok);
      if (recentNorm.indexOf(tok) >= 0) score += 3;
    });

    // 3. 日期線索（例如 12/20、12月20、12月）
    if (it.start && it.start.length >= 10) {
      const mm = Number(it.start.slice(5, 7));
      const dd = Number(it.start.slice(8, 10));
      const mdSlash = mm + '/' + dd;
      const mdZh = mm + '月' + dd;
      const mZh = mm + '月';
      if (recentNorm.indexOf(mdSlash) >= 0 || recentNorm.indexOf(mdZh) >= 0) {
        score += 3;
      } else if (recentNorm.indexOf(mZh) >= 0) {
        score += 1;
      }
    }

    // 4. 中文雙字詞組比對（略過常見虛詞與團員名，避免誤觸發）
    const cjkRuns = blob.match(/[\u4e00-\u9fff]{2,}/g) || [];
    const seenBi = new Set();
    let biHits = 0;
    for (let r = 0; r < cjkRuns.length && biHits < 4; r++) {
      const run = cjkRuns[r];
      for (let i = 0; i <= run.length - 2 && biHits < 4; i++) {
        const biRaw = run.slice(i, i + 2);
        if (WB_STOPWORDS.has(biRaw)) continue;
        const biNorm = toMatchForm(biRaw);
        if (seenBi.has(biNorm)) continue;
        seenBi.add(biNorm);
        if (recentNorm.indexOf(biNorm) >= 0) {
          score += 2;
          biHits++;
        }
      }
    }

    // 5. 聊到過去的演唱會／那場活動時給公開活動一點加權（需搭配其他線索才觸發，避免亂撈）
    if (it.type === 'event' && it.kind === '公開活動／演唱會' && /演唱会|那场|巡演|开唱|巨幕/.test(recentNorm)) {
      score += 1;
    }

    return score;
  }

  function formatPromptSlot(mode, charId, nowMs, recentText) {
    if (!isEnabled()) return '';
    const tp = getTaipei(nowMs);
    const items = getAllItems();
    if (!items.length) return '';

    const isDm = mode === 'dm' && Boolean(ID_TO_NAME[charId]);
    const myName = isDm ? ID_TO_NAME[charId] : '';
    const recentCutoff = shiftIso(tp.iso, -14);
    const upcomingLimit = shiftIso(tp.iso, 7);
    const upcomingNewsLimit = shiftIso(tp.iso, 14);
    const recentNorm = toMatchForm(recentText);

    const newsLines = [];
    const eventLines = [];
    const olderCandidates = [];

    function formatItemLine(it, isOlder) {
      const knownNote = (!isDm && Array.isArray(it.known) && it.known.length < ALL_NAMES.length)
        ? '（僅' + it.known.join('、') + '知情，其餘成員不知情）'
        : '';
      const aliasNote = (Array.isArray(it.keywords) && it.keywords.length)
        ? '（別稱：' + it.keywords.join('、') + '）'
        : '';
      const isSelf = isDm && includesMember(it.people, charId);

      if (it.type === 'news') {
        const who = isSelf ? '你的動態' : formatPeopleTag(it.people);
        const stamp = formatMD(it.start) + (it.from ? ' ' + it.from : '');
        const futureTag = it.start > tp.iso ? '・即將到來' : '';
        return '- [' + stamp + futureTag + '｜' + who + ']' + knownNote + aliasNote + ' ' + it.text;
      }

      const endDate = it.end || it.start;
      const isNow = !isOlder && isEventActiveNow(it, tp);
      const who = isSelf
        ? (it.people.length === 1 ? '你的行程' : '你與' + it.people.filter(function (n) { return n !== myName; }).join('、'))
        : formatPeopleTag(it.people);
      const range = it.start === endDate ? formatMD(it.start) : (formatMD(it.start) + '～' + formatMD(endDate));
      const tag = isNow ? '進行中' : (it.start > tp.iso ? '即將到來' : '已結束');
      let line = '- [' + range + '｜' + (it.kind || '行程') + '・' + tag + '｜' + who + ']' + knownNote + aliasNote + ' ' + it.text;
      if (isNow && Array.isArray(it.timetable) && it.timetable.length) {
        const todaySlots = it.timetable.filter(function (s) { return s && s.date === tp.iso; });
        if (todaySlots.length) {
          const slotStr = todaySlots.map(function (s) {
            const t = (s.from || s.until) ? ((s.from || '') + (s.until ? '～' + s.until : '') + ' ') : '';
            const whoTag = (Array.isArray(s.people) && s.people.length) ? ('（僅' + s.people.join('、') + '）') : '';
            return t + s.label + whoTag;
          }).join('；');
          line += '\n  今日時間表：' + slotStr;
        }
      }
      return line;
    }

    items.forEach(function (it) {
      if (isDm && !includesMember(it.known, charId)) return;
      if (!isDm && (!Array.isArray(it.known) || !it.known.length)) return;

      if (it.type === 'news') {
        if (it.start >= recentCutoff && it.start <= upcomingNewsLimit) {
          if (newsLines.length < 6) newsLines.push(formatItemLine(it, false));
        } else {
          olderCandidates.push(it);
        }
        return;
      }

      if (it.type === 'event') {
        const endDate = it.end || it.start;
        if (it.start > upcomingLimit) {
          olderCandidates.push(it);
          return;
        }
        if (endDate >= recentCutoff) {
          if (eventLines.length < 6) eventLines.push(formatItemLine(it, false));
        } else {
          olderCandidates.push(it);
        }
      }
    });

    const olderLines = [];
    if (recentNorm && olderCandidates.length) {
      const scored = olderCandidates.map(function (it) {
        return { item: it, score: scoreOlderItem(it, recentNorm) };
      }).filter(function (x) {
        return x.score >= 2;
      }).sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return String(b.item.start || '').localeCompare(String(a.item.start || ''));
      }).slice(0, 4);

      const picked = scored.map(function (x) { return x.item; });

      // 若已喚醒的過往紀錄少於 4 筆，順藤摸瓜帶出前後 4 天內同主題（或共享自訂關鍵詞）的關聯卡片（最多補 2 筆）
      if (picked.length && picked.length < 4) {
        const pickedSet = new Set(picked);
        const anchorTexts = picked.map(function (it) {
          const kw = Array.isArray(it.keywords) ? it.keywords.join(' ') : '';
          return toMatchForm(kw + ' ' + String(it.text || '') + ' ' + String(it.kind || ''));
        });
        const related = [];
        olderCandidates.forEach(function (cand) {
          if (pickedSet.has(cand)) return;
          const cStart = cand.start || '';
          const cEnd = cand.end || cStart;
          let bestScore = 0;
          for (let i = 0; i < picked.length; i++) {
            const anc = picked[i];
            const aStart = anc.start || '';
            const aEnd = anc.end || aStart;
            const nearDate = Boolean(
              cStart && aStart &&
              cStart <= shiftIso(aEnd, 4) &&
              cEnd >= shiftIso(aStart, -4)
            );
            const relScore = scoreOlderItem(cand, anchorTexts[i]);
            if ((nearDate && relScore >= 4) || relScore >= 10) {
              if (relScore > bestScore) bestScore = relScore;
            }
          }
          if (bestScore > 0) related.push({ item: cand, score: bestScore });
        });
        related.sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return String(b.item.start || '').localeCompare(String(a.item.start || ''));
        });
        const maxAdd = Math.min(2, 4 - picked.length);
        for (let r = 0; r < related.length && r < maxAdd; r++) {
          picked.push(related[r].item);
        }
      }

      picked.forEach(function (it) {
        olderLines.push(formatItemLine(it, true));
      });
    }

    if (!newsLines.length && !eventLines.length && !olderLines.length) return '';
    const blocks = [];
    if (eventLines.length || newsLines.length) {
      blocks.push('【現實世界近期動態與行程（台北時間）】');
      if (eventLines.length) blocks.push(eventLines.join('\n'));
      if (newsLines.length) blocks.push(newsLines.join('\n'));
    }
    if (olderLines.length) {
      blocks.push('【相關現實紀錄（依目前話題想起）】');
      blocks.push(olderLines.join('\n'));
    }
    blocks.push('（只在聊到相關話題或你自然想分享時帶出，不要每次見面都刻意報備或背稿；已結束的活動用過去式、尚未到日期的事項用即將到來的語氣自然聊起，進行中的外地或休假行程則需與當下所在地點和狀態一致。）');
    return blocks.join('\n');
  }

  function fetchFeed(force) {
    if (!isEnabled()) return Promise.resolve({ ok: false, skipped: true, cache: cache });
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, cache: cache });
    const now = Date.now();
    if (!force && cache.fetchedAt && (now - cache.fetchedAt) < CACHE_TTL_MS) {
      return Promise.resolve({ ok: true, cached: true, cache: cache, totalCount: getAllItems().length, activeCount: getActiveItems(now).length });
    }
    if (inflight) return inflight;
    const url = force ? (FEED_URL + '?t=' + now) : FEED_URL;
    inflight = fetch(url, { method: 'GET', credentials: 'omit', cache: 'no-cache' })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.items)) {
          return { ok: false, cache: cache };
        }
        const prevUpdated = cache.updatedAt;
        const prevLen = Array.isArray(cache.items) ? cache.items.length : 0;
        const next = {
          fetchedAt: Date.now(),
          updatedAt: Number(data.updatedAt) || 0,
          items: data.items
        };
        saveCache(next);
        if ((force || next.updatedAt !== prevUpdated || next.items.length !== prevLen) && typeof onUpdatedCallback === 'function') {
          try { onUpdatedCallback(next); } catch (e) { /* ignore */ }
        }
        return { ok: true, cache: next, totalCount: getAllItems().length, activeCount: getActiveItems(Date.now()).length };
      })
      .catch(function () {
        // 離線或連線失敗時安靜略過，不影響正常遊玩
        return { ok: false, cache: cache };
      })
      .finally(function () {
        inflight = null;
      });
    return inflight;
  }

  function refresh(force) {
    return fetchFeed(Boolean(force)).then(function (res) {
      return (res && res.cache) ? res.cache : cache;
    });
  }

  function refreshNow() {
    return fetchFeed(true);
  }

  function getStatusSummary() {
    const all = getAllItems();
    const active = getActiveItems(Date.now());
    return {
      enabled: isEnabled(),
      fetchedAt: cache.fetchedAt || 0,
      totalCount: all.length,
      activeCount: active.length
    };
  }

  function setPreviewItems(itemsOrNull) {
    previewItemsOverride = Array.isArray(itemsOrNull) ? itemsOrNull : null;
  }

  return {
    FEED_URL: FEED_URL,
    CACHE_KEY: CACHE_KEY,
    configure: configure,
    isEnabled: isEnabled,
    refresh: refresh,
    refreshNow: refreshNow,
    getAllItems: getAllItems,
    getActiveItems: getActiveItems,
    getEventsForDate: getEventsForDate,
    getEventsInRange: getEventsInRange,
    getEventDatesInMonth: getEventDatesInMonth,
    getNewsForDate: getNewsForDate,
    getNewsInRange: getNewsInRange,
    getNewsDatesInMonth: getNewsDatesInMonth,
    getMemberState: getMemberState,
    isBandDisrupted: isBandDisrupted,
    getRecentBusyRelease: getRecentBusyRelease,
    formatPromptSlot: formatPromptSlot,
    getStatusSummary: getStatusSummary,
    setPreviewItems: setPreviewItems
  };
})();
