// 獨立聊天室共用行事曆：負責日期與生日格式、存檔讀寫、對話自動記行程，以及整理給 AI 看的近期行程。
window.MaydayChatCalendar = (function () {
  const DEFAULT_SHORT_WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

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
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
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

  function create(deps) {
    const storageKey = deps.storageKey || 'mayday_sim_chat_calendar_v1';
    const memberIds = deps.memberIds || [];
    const members = deps.members || {};
    const shortWeekdays = deps.shortWeekdays || DEFAULT_SHORT_WEEKDAYS;
    const resolveMemberId = deps.resolveMemberId;
    const memberDisplayName = deps.memberDisplayName;
    const makeMemoryId = deps.makeMemoryId;
    const normalizeWhoKnows = deps.normalizeWhoKnows;
    const addScopeToWhoKnows = deps.addScopeToWhoKnows;
    const getPlayerProfile = deps.getPlayerProfile;
    const startOfLocalDay = deps.startOfLocalDay;
    const getEvents = deps.getEvents;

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
      memberIds.forEach(function (id) {
        if (set[id]) ordered.push(id);
      });
      if (!ordered.length) return ['me'];
      if (ordered.length === memberIds.length + 1) return ['all'];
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
        return members[key] ? memberDisplayName(key) : key;
      });
      return names.join('、') + '的行程：';
    }

    function loadCalendarEvents() {
      try {
        const raw = localStorage.getItem(storageKey);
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

    function saveCalendarEvents() {
      const events = getEvents();
      events.sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        const ta = a.time || '99:99';
        const tb = b.time || '99:99';
        return ta < tb ? -1 : (ta > tb ? 1 : 0);
      });
      return deps.savePart(storageKey, events);
    }

    function isCalendarEventVisibleTo(ev, mode, charId) {
      const who = normalizeWhoKnows(ev && ev.whoKnows, 'all');
      if (who.indexOf('all') >= 0) return true;
      if (mode === 'dm' && charId && who.indexOf(charId) >= 0) return true;
      return false;
    }

    function applyCalendarAddFromChat(rawAdd, scopeTag, sourceMeta) {
      if (!rawAdd) return '';
      const events = getEvents();
      const items = Array.isArray(rawAdd) ? rawAdd : [rawAdd];
      const scope = scopeTag || 'all';
      const srcRoomId = sourceMeta && sourceMeta.roomId ? String(sourceMeta.roomId) : '';
      const srcMsgIdx = sourceMeta && Number.isFinite(Number(sourceMeta.msgIdx)) ? Number(sourceMeta.msgIdx) : null;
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
        const incomingWho = normalizeWhoKnows([scope], scope);
        const existing = events.find(function (ev) {
          if (ev.date !== date) return false;
          // 不同知情範圍絕不自動合併，避免私人行程被群組相似行程改成全員知情
          const exWho = normalizeWhoKnows(ev.whoKnows, 'all');
          if (exWho.length !== incomingWho.length || exWho.some(function (w, idx) { return w !== incomingWho[idx]; })) {
            return false;
          }
          // 同一天但明確不同時間視為兩個獨立行程，不自動合併
          if (ev.time && time && ev.time !== time) return false;
          const exNorm = String(ev.title || '').replace(/\s+/g, '').toLowerCase();
          return exNorm === normTitle || (normTitle.length >= 2 && (exNorm.indexOf(normTitle) >= 0 || normTitle.indexOf(exNorm) >= 0));
        });

        if (existing) {
          existing.whoKnows = addScopeToWhoKnows(existing.whoKnows, scope);
          if (endDate && (!existing.endDate || endDate > existing.endDate)) existing.endDate = endDate;
          if (!existing.time && time) existing.time = time;
          if (!existing.note && note) existing.note = note;
        } else {
          const newEv = {
            id: makeMemoryId('cal'),
            date: date,
            endDate: endDate,
            time: time,
            owner: owner,
            title: title,
            note: note,
            whoKnows: normalizeWhoKnows([scope], scope)
          };
          if (srcRoomId && srcMsgIdx !== null) {
            newEv.sourceRoomId = srcRoomId;
            newEv.sourceMsgIdx = srcMsgIdx;
          }
          events.push(newEv);
        }
        const span = formatEventDateSpan({ date: date, endDate: endDate });
        touched.push(span + ' ' + title);
      });

      if (!touched.length) return '';
      saveCalendarEvents();
      return touched.slice(0, 2).join('、');
    }

    function findAutoEventsFrom(roomId, fromIdx) {
      if (!roomId || !Number.isFinite(Number(fromIdx))) return [];
      const minIdx = Number(fromIdx);
      return getEvents().filter(function (ev) {
        return ev && ev.sourceRoomId === roomId && Number.isFinite(Number(ev.sourceMsgIdx)) && Number(ev.sourceMsgIdx) >= minIdx;
      }).map(function (ev) {
        return { id: ev.id, title: ev.title || '行程', date: ev.date || '' };
      });
    }

    function removeAutoEventsByIds(ids) {
      if (!Array.isArray(ids) || !ids.length) return 0;
      const idSet = new Set(ids);
      const events = getEvents();
      let removed = 0;
      for (let i = events.length - 1; i >= 0; i--) {
        if (events[i] && idSet.has(events[i].id)) {
          events.splice(i, 1);
          removed++;
        }
      }
      if (removed > 0) saveCalendarEvents();
      return removed;
    }

    function getBirthdaysForDate(dateObj) {
      const d = dateObj instanceof Date ? dateObj : parseISODate(dateObj);
      if (!d) return [];
      const md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const out = [];
      memberIds.forEach(function (id) {
        const m = members[id];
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
      const playerProfile = getPlayerProfile();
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
    function buildChatCalendarSlot(mode, charId, nowMs, background) {
      const events = getEvents();
      const todayStart = startOfLocalDay(nowMs || Date.now());
      const minDay = todayStart - 86400000;
      const horizon = background ? 2 : 7;
      const maxDay = todayStart + horizon * 86400000;
      const relevant = events.filter(function (ev) {
        if (!isCalendarEventVisibleTo(ev, mode, charId)) return false;
        const r = getEventDateRange(ev);
        if (!r) return false;
        return r.endMs >= minDay && r.startMs <= maxDay;
      });

      const bdayLines = [];
      if (background) {
        background.plans = relevant.map(function (ev) {
          const range = getEventDateRange(ev);
          return { start: range.startStr, end: range.endStr, time: ev.time || '',
            text: calendarOwnerPromptPrefix(ev.owner, charId) + ev.title };
        });
      }
      for (let offset = -1; offset <= horizon; offset++) {
        const d = new Date(todayStart + offset * 86400000);
        const bdays = getBirthdaysForDate(d);
        if (!bdays.length) continue;
        const span = (d.getMonth() + 1) + '/' + d.getDate() + '(' + shortWeekdays[d.getDay()] + ')';
        const relTag = offset === -1 ? '昨天' : (offset === 0 ? '今天' : (offset === 1 ? '明天' : offset + ' 天後'));
        bdays.forEach(function (b) {
          if (background) {
            const date = formatISODate(d);
            background.plans.push({ start: date, end: date, time: '', text: b.title });
            return;
          }
          bdayLines.push('- ' + span + '（' + relTag + '）' + b.title);
        });
      }

      if (background || (!relevant.length && !bdayLines.length)) return '';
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

    return {
      formatISODate,
      parseISODate,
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
      findAutoEventsFrom,
      removeAutoEventsByIds,
      parseBirthdayMD,
      formatBirthdayInputHint,
      getBirthdaysForDate,
      buildChatCalendarSlot
    };
  }

  return {
    formatISODate,
    parseISODate,
    getEventDateRange,
    formatEventDateSpan,
    normalizeCalendarDateStr,
    normalizeCalendarTimeStr,
    parseBirthdayMD,
    formatBirthdayInputHint,
    create
  };
})();
