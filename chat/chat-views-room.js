// 獨立聊天室主畫面繪製：負責聊天列表、對話室訊息泡泡、搜尋列、貼圖、快速記一筆、個人與群組抽屜。
window.MaydayChatViewsRoom = (function () {
  function create(deps) {
    const initiative = deps.initiative;
    const MEMBERS = deps.members;
    const DEFAULT_ROOMS = deps.defaultRooms;
    const MEMBER_IDS = deps.memberIds;
    const apiState = deps.apiState;
    const ui = deps.ui;
    const nextProactiveTime = deps.nextProactiveTime;
    const DEFAULT_RELATION_STATUS = deps.defaultRelationStatus;
    const RELATION_PRESETS = deps.relationPresets;
    const isPresetRelation = deps.isPresetRelation;
    const isAboveFriendsRelation = deps.isAboveFriendsRelation;
    const BAND_QUICK_PRESETS = deps.bandQuickPresets;
    const defaultMemberRelation = deps.defaultMemberRelation;
    const normalizeRelVisibility = deps.normalizeRelVisibility;
    const normalizeRelKnownBy = deps.normalizeRelKnownBy;
    const getMemberProactivePrefs = deps.getMemberProactivePrefs;
    const proactivePrefsSummary = deps.proactivePrefsSummary;
    const getGroupSettings = deps.getGroupSettings;
    const groupDisplayTitle = deps.groupDisplayTitle;
    const MEMORY_SECTIONS = deps.memorySections;
    const isSharedMemorySection = deps.isSharedMemorySection;
    const getRoomMemory = deps.getRoomMemory;
    const getMemoryRuntime = deps.getMemoryRuntime;
    const countRoomMemoryItems = deps.countRoomMemoryItems;
    const hasRoomMemoryContent = deps.hasRoomMemoryContent;
    const formatShortDate = deps.formatShortDate;
    const getUnsummarizedMessages = deps.getUnsummarizedMessages;
    const getFlow = deps.getFlow;
    const isProfileReady = deps.isProfileReady;
    const isMemberRomanceActive = deps.isMemberRomanceActive;
    const resolveMemberId = deps.resolveMemberId;
    const isRealTs = deps.isRealTs;
    const formatDateDivider = deps.formatDateDivider;
    const formatListTime = deps.formatListTime;
    const getMemberLiveStatus = deps.getMemberLiveStatus;
    const formatHourHM = deps.formatHourHM || function (h) {
      const m = Math.round(((Number(h) || 0) % 24 + 24) % 24 * 60);
      return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    };
    const SHORT_WEEKDAYS = deps.shortWeekdays || ['日', '一', '二', '三', '四', '五', '六'];
    const getPlayerProfile = deps.getPlayerProfile;
    const getRooms = deps.getRooms;
    const getProactiveRequest = deps.getProactiveRequest || function () { return null; };
    const getTestBurstState = deps.getTestBurstState || function () { return { supported: false, active: false, busy: false, status: '' }; };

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
      if (charId === 'room_test') return 'Test';
      const rel = getPlayerProfile().relations && getPlayerProfile().relations[charId];
      if (rel && rel.remark && rel.remark.trim()) return rel.remark.trim();
      const m = MEMBERS[charId];
      return (m && m.name) || charId;
    }

    function avatarHTML(charId, cls) {
      if (charId === 'room_test') {
        return '<div class="' + esc(cls || 'line-avatar') + '"><span>T</span></div>';
      }
      const m = MEMBERS[charId] || { name: '?', avatar: '' };
      const rel = (getPlayerProfile().relations && getPlayerProfile().relations[charId]) || null;
      const src = (rel && rel.avatar) ? rel.avatar : m.avatar;
      const initial = m.name.charAt(0) || '?';
      return '<div class="' + esc(cls || 'line-avatar') + '">' +
        (src ? '<img src="' + esc(src) + '" alt="' + esc(m.name) + '">' : '<span>' + esc(initial) + '</span>') +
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
        '<span class="line-api-text">尚未設定 AI 連線，請先到「設定」填入 API</span>' +
        '<button class="line-api-refresh" type="button" data-act="open-main-api">前往設定</button>' +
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
      if (charId === 'room_test') {
        return '<span class="line-room-status is-online">' +
          '<span class="line-status-dot is-online" aria-hidden="true"></span>' +
          '<span class="line-room-status-text">測試窗口</span>' +
        '</span>';
      }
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
      let el = document.querySelector('#chat-msg-list .line-msg[data-msg-idx="' + msgIdx + '"]');
      if (!el && ui.activeRoomId) {
        const room = getRooms().find(function (r) { return r.id === ui.activeRoomId; });
        const msgList = document.getElementById('chat-msg-list');
        if (room && msgList && msgIdx >= 0 && msgIdx < room.messages.length) {
          if (!ui.roomRenderLimits) ui.roomRenderLimits = {};
          ui.roomRenderLimits[room.id] = Math.max(
            Number(ui.roomRenderLimits[room.id]) || 80,
            room.messages.length - msgIdx + 20
          );
          msgList.innerHTML = renderMessagesInnerHTML(room);
          el = document.querySelector('#chat-msg-list .line-msg[data-msg-idx="' + msgIdx + '"]');
        }
      }
      if (!el) return;
      const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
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
      let devModeOn = false;
      try { devModeOn = localStorage.getItem('mayday_sim_dev_mode_v1') === '1'; } catch (e) {}
      const sortedRooms = getRooms().filter(function (r) {
        return !r.isTest || devModeOn;
      }).slice().sort(function (a, b) {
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

      return '<main class="main chat-page line-chat-shell line-chat-shell--list" id="chat-main">' +
        '<header class="line-topbar--list">' +
          '<div class="topbar">' +
            '<a class="icon-btn" href="index.html" data-act="back-home" aria-label="返回首頁"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 20.5 L4.5 6.5 L12 14 L19.5 6.5 L19.5 20.5 L13.5 20.5 L12 19 L10.5 20.5 Z"/><path d="M7 20.5 L12 1.5 L17 20.5"/><path d="M12 14 L12 19"/></svg></a>' +
            '<h1 class="brand line-list-title">聊天</h1>' +
            '<div class="top-actions">' +
              '<button class="icon-btn" type="button" data-act="open-main-story" aria-label="切換至主線">' +
                '<svg class="ic" viewBox="4 -6 64 64" fill="none" stroke="currentColor" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                  '<path d="M36 12Q26 5 13 8Q11 8.5 11 11V35Q11 37 13 36.5Q26 34 36 41V12Q46 5 59 8Q61 8.5 61 11V35Q61 37 59 36.5Q46 34 36 41"/>' +
                '</svg>' +
              '</button>' +
              '<button class="icon-btn" type="button" data-act="toggle-theme" aria-label="切換至' + (ui.lightTheme ? '深色模式' : '秋日淺色') + '">' +
                '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                  (ui.lightTheme ? '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>' :
                    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>') +
                '</svg>' +
              '</button>' +
              '<button class="icon-btn" type="button" data-act="open-profile" aria-label="選單"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg></button>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<div class="line-search-wrap">' +
          '<div class="line-search-pill">' +
            '<svg class="line-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
            '<input class="line-search-input" id="chat-list-search" type="text" value="' + esc(q) + '" placeholder="搜尋訊息…" autocomplete="off" aria-label="搜尋訊息">' +
            '<button class="line-search-clear' + (q ? '' : ' is-hidden') + '" id="chat-list-search-clear" type="button" data-act="clear-list-search" aria-label="清除搜尋">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="line-list-overview">' +
          renderMemberStatusStrip() +
        '</div>' +
        '<div class="line-chat-list" id="chat-list-results" role="list">' + rowsHTML + '</div>' +
      '</main>';
    }

    const SANDBOX_FAKE_PREVIEWS = {
      group_mayday: '阿信：等一下練團室見',
      char_ashin: '剛寫完一段旋律，晚點給你聽',
      char_monster: '剛調完效果器，等等去吃飯',
      char_stone: '今天天氣不錯，先泡杯咖啡',
      char_masa: '剛聽完一段 demo，還不錯耶',
      char_ming: '剛練完鼓，先喘口氣休息一下'
    };

    const SANDBOX_STATE_NAMES = {
      band: '團日共同行程',
      online: '在線',
      awake: '清醒活動中',
      fun: '輕鬆玩樂中',
      busy: '忙碌行程',
      winding_down: '準備休息',
      sleeping: '休息睡覺中'
    };

    function formatSandboxHM(tp) {
      return String(tp.hours).padStart(2, '0') + ':' + String(tp.minutes).padStart(2, '0');
    }

    function renderStatusSandbox() {
      const sb = ui.statusSandbox || {};
      const snap = sb.snapshot;
      const tp = (snap && snap.tp) || { year: 2026, month: 12, day: 27, dow: 0, hours: 12, minutes: 0, iso: '' };
      const membersMap = (snap && snap.members) || {};
      const hm = formatSandboxHM(tp);
      const minsOfDay = Math.max(0, Math.min(1435, tp.hours * 60 + tp.minutes));
      const dateStr = tp.year + '/' + String(tp.month).padStart(2, '0') + '/' + String(tp.day).padStart(2, '0') +
        '（' + SHORT_WEEKDAYS[tp.dow || 0] + '） ' + hm;

      let bandNote = '今日無排定團日';
      if (snap && snap.bandAct) {
        bandNote = '現在團日：' + snap.bandAct.label;
      } else if (snap && snap.bandPlan) {
        const bp = snap.bandPlan;
        const range = (typeof bp.start === 'number' && typeof bp.end === 'number')
          ? (' ' + formatHourHM(bp.start) + '–' + formatHourHM(bp.end))
          : '';
        bandNote = '今日團日：' + (bp.label || '團日') + range;
      }

      const stripItemsHTML = MEMBER_IDS.map(function (id) {
        const live = membersMap[id] || { state: 'awake', label: '清醒中' };
        const name = memberDisplayName(id);
        const stateCls = 'is-' + live.state;
        const pickedCls = sb.selectedId === id ? ' is-sandbox-picked' : '';
        return '<button class="line-status-item ' + stateCls + pickedCls + '" type="button" data-act="sandbox-select-member" data-id="' + esc(id) + '" aria-pressed="' + (sb.selectedId === id ? 'true' : 'false') + '">' +
          '<span class="line-status-avatar-wrap">' +
            avatarHTML(id, 'line-status-avatar') +
            '<span class="line-status-dot ' + stateCls + '" aria-hidden="true"></span>' +
          '</span>' +
          '<span class="line-status-name">' + esc(name) + '</span>' +
          '<span class="line-status-label">' + esc(live.label) + '</span>' +
        '</button>';
      }).join('');

      const groupRoom = getRooms().find(function (r) { return r && r.isGroup; }) || { id: 'group_mayday', title: '五月天（6）', isGroup: true, memberIds: MEMBER_IDS };
      const fakeRowsHTML =
        '<div class="line-chat-row is-sandbox-inert">' +
          groupAvatarHTML(groupRoom, 'line-avatar') +
          '<div class="line-chat-body">' +
            '<span class="line-chat-name">' + esc(groupDisplayTitle(groupRoom)) + '</span>' +
            '<span class="line-chat-preview">' + esc(SANDBOX_FAKE_PREVIEWS.group_mayday) + '</span>' +
          '</div>' +
          '<div class="line-chat-side">' +
            '<span class="line-chat-time">' + esc(hm) + '</span>' +
            '<span class="line-unread-spacer" aria-hidden="true"></span>' +
          '</div>' +
        '</div>' +
        MEMBER_IDS.map(function (id) {
          const name = memberDisplayName(id);
          return '<div class="line-chat-row is-sandbox-inert">' +
            avatarHTML(id, 'line-avatar') +
            '<div class="line-chat-body">' +
              '<span class="line-chat-name">' + esc(name) + '</span>' +
              '<span class="line-chat-preview">' + esc(SANDBOX_FAKE_PREVIEWS[id] || '模擬列表示意') + '</span>' +
            '</div>' +
            '<div class="line-chat-side">' +
              '<span class="line-chat-time">' + esc(hm) + '</span>' +
              '<span class="line-unread-spacer" aria-hidden="true"></span>' +
            '</div>' +
          '</div>';
        }).join('');

      let detailHTML = '';
      if (sb.selectedId && MEMBERS[sb.selectedId] && membersMap[sb.selectedId]) {
        const sid = sb.selectedId;
        const live = membersMap[sid];
        const stateText = SANDBOX_STATE_NAMES[live.state] || live.state;
        const moodLabel = (live.dailyMood && live.dailyMood.label) ? live.dailyMood.label : '';
        const rhythm = live.rhythm;
        const schedText = (rhythm && typeof rhythm.sleepEnd === 'number' && typeof rhythm.sleepStart === 'number')
          ? ('作息 ' + formatHourHM(rhythm.sleepEnd) + ' 醒 ～ ' + formatHourHM(rhythm.sleepStart) + ' 睡')
          : '';
        const metaParts = [stateText, moodLabel, schedText].filter(Boolean);
        let extraLine = '';
        if (live.realWorld && live.realWorld.mode) {
          extraLine = '現實日程：' + (live.realWorld.detail || live.realWorld.label || live.realWorld.mode);
        } else if (live.eventMembers) {
          const names = Object.keys(live.eventMembers).map(function (oid) { return memberDisplayName(oid); }).join('、');
          extraLine = '互動事件：' + names;
        } else if (live.bandActivity && live.bandActivity.hint) {
          extraLine = live.bandActivity.hint;
        }
        const aiLine = live.aiText ? ('AI 補充：' + live.aiText) : '';
        detailHTML = '<div class="line-sandbox-detail">' +
          '<div class="line-sandbox-detail-head">' +
            '<div class="line-sandbox-detail-title">' +
              '<strong>' + esc(memberDisplayName(sid)) + '</strong>' +
              '<span class="line-sandbox-detail-label">' + esc(live.label) + '</span>' +
            '</div>' +
            '<button class="line-pd-mini-btn" type="button" data-act="sandbox-reroll-one" data-id="' + esc(sid) + '">重骰這位</button>' +
          '</div>' +
          '<div class="line-sandbox-detail-meta">' + esc(metaParts.join(' · ')) + '</div>' +
          (extraLine ? '<div class="line-sandbox-detail-note">' + esc(extraLine) + '</div>' : '') +
          (aiLine ? '<div class="line-sandbox-detail-note">' + esc(aiLine) + '</div>' : '') +
        '</div>';
      }

      const collapsed = Boolean(sb.collapsed);
      const controlsBodyHTML = collapsed ? '' : (
        detailHTML +
        '<div class="line-sandbox-slider-row">' +
          '<span class="line-sandbox-slider-time" id="sandbox-time-readout">' + esc(hm) + '</span>' +
          '<input class="line-sandbox-slider" id="sandbox-time-slider" type="range" min="0" max="1435" step="15" value="' + minsOfDay + '" data-sandbox-time-slider="1" aria-label="調整模擬時間">' +
        '</div>' +
        '<div class="line-sandbox-btn-row">' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-shift-min" data-delta="-60">-1時</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-shift-min" data-delta="30">+30分</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-shift-min" data-delta="60">+1時</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-set-hm" data-h="9" data-m="0">早</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-set-hm" data-h="13" data-m="0">午</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-set-hm" data-h="19" data-m="0">晚</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-set-hm" data-h="1" data-m="0">深夜</button>' +
        '</div>' +
        '<div class="line-sandbox-btn-row">' +
          '<button class="line-rel-pill is-on" type="button" data-act="sandbox-reroll-all">重骰狀態</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-next-day" data-days="-1">上一天</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-next-day" data-days="1">新一天</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-rand-day">隨機一天</button>' +
          '<button class="line-rel-pill" type="button" data-act="sandbox-reset-now">回到現在</button>' +
        '</div>'
      );

      return '<main class="main chat-page line-chat-shell line-chat-shell--list line-chat-shell--sandbox" id="chat-main">' +
        '<header class="line-topbar--list">' +
          '<div class="topbar">' +
            '<button class="icon-btn" type="button" data-act="close-status-sandbox" aria-label="返回 Test 測試室">' +
              '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="brand line-list-title">聊天<span class="line-sandbox-badge">模擬</span></h1>' +
            '<div class="top-actions" aria-hidden="true">' +
              '<span class="icon-btn is-sandbox-inert">' +
                '<svg class="ic" viewBox="4 -6 64 64" fill="none" stroke="currentColor" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"><path d="M36 12Q26 5 13 8Q11 8.5 11 11V35Q11 37 13 36.5Q26 34 36 41V12Q46 5 59 8Q61 8.5 61 11V35Q61 37 59 36.5Q46 34 36 41"/></svg>' +
              '</span>' +
              '<span class="icon-btn is-sandbox-inert">' +
                '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
                  (ui.lightTheme ? '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>' :
                    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>') +
                '</svg>' +
              '</span>' +
              '<span class="icon-btn is-sandbox-inert"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg></span>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<div class="line-search-wrap is-sandbox-inert" aria-hidden="true">' +
          '<div class="line-search-pill">' +
            '<svg class="line-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
            '<input class="line-search-input" type="text" value="" placeholder="搜尋訊息…" disabled tabindex="-1">' +
          '</div>' +
        '</div>' +
        '<div class="line-list-overview">' +
          '<section class="line-status-strip" aria-label="模擬成員狀態">' + stripItemsHTML + '</section>' +
        '</div>' +
        '<div class="line-chat-list is-sandbox-fake" aria-hidden="true">' + fakeRowsHTML + '</div>' +
        '<section class="line-sandbox-panel" aria-label="狀態模擬控制">' +
          '<div class="line-sandbox-head">' +
            '<div class="line-sandbox-meta">' +
              '<span class="line-sandbox-date">' + esc(dateStr) + '</span>' +
              '<span class="line-sandbox-band">' + esc(bandNote) + '</span>' +
            '</div>' +
            '<button class="line-pd-mini-btn" type="button" data-act="sandbox-toggle-collapse">' + (collapsed ? '展開' : '收起') + '</button>' +
          '</div>' +
          controlsBodyHTML +
        '</section>' +
      '</main>';
    }

    const QUICK_REACTION_EMOJIS = ['❤️', '😆', '😮', '😢', '🙏', '👍'];
    const EXTRA_REACTION_EMOJIS = ['🔥', '🥹', '🤣', '🫶', '✨', '🙄', '😭', '🫠', '👀', '💯', '🎸', '🍺'];

    function getReactionEntries(msg) {
      if (!msg || !msg.reactions || typeof msg.reactions !== 'object') return [];
      const out = [];
      Object.keys(msg.reactions).forEach(function (who) {
        const emoji = String(msg.reactions[who] || '').trim();
        if (emoji) out.push({ who: who, emoji: emoji });
      });
      return out;
    }

    function isDevModeOn() {
      try { return localStorage.getItem('mayday_sim_dev_mode_v1') === '1'; } catch (e) { return false; }
    }

    function renderBubblePopoverHTML(room, idx) {
      const msg = room && Array.isArray(room.messages) ? room.messages[idx] : null;
      const isMemberVoice = Boolean(
        msg && msg.from === 'them' && msg.mediaType === 'voice' && !msg.recalled &&
        MEMBERS[msg.senderId || (room ? room.id : '')]
      );
      const showDevVoice = isMemberVoice && isDevModeOn();
      const posCls = (idx === 0 || (idx === 1 && showDevVoice)) ? ' is-below' : '';
      const myEmoji = (msg && msg.reactions && msg.reactions.me) ? String(msg.reactions.me).trim() : '';
      const quickBtns = QUICK_REACTION_EMOJIS.map(function (em) {
        const activeCls = myEmoji === em ? ' is-active' : '';
        return '<button class="line-react-pick-btn' + activeCls + '" type="button" data-act="toggle-react" data-msg-idx="' + idx + '" data-emoji="' + esc(em) + '" aria-label="表情反應 ' + esc(em) + '">' + esc(em) + '</button>';
      }).join('');
      const extraOpen = !!ui.customReactOpen;
      const extraHTML = extraOpen
        ? '<div class="line-bubble-react-extra">' +
            '<div class="line-bubble-react-extra-grid">' +
              EXTRA_REACTION_EMOJIS.map(function (em) {
                const activeCls = myEmoji === em ? ' is-active' : '';
                return '<button class="line-react-pick-btn' + activeCls + '" type="button" data-act="toggle-react" data-msg-idx="' + idx + '" data-emoji="' + esc(em) + '" aria-label="表情反應 ' + esc(em) + '">' + esc(em) + '</button>';
              }).join('') +
            '</div>' +
            '<div class="line-bubble-react-custom-row">' +
              '<input class="line-react-custom-input" id="chat-custom-react-input" type="text" maxlength="12" placeholder="輸入任意 Emoji…" autocomplete="off" aria-label="自訂表情符號">' +
              '<button class="line-react-custom-submit" type="button" data-act="submit-custom-react" data-msg-idx="' + idx + '">貼上</button>' +
            '</div>' +
          '</div>'
        : '';
      const canRecall = !!(msg && msg.from === 'me' && !msg.recalled);
      const canEdit = canRecall;
      const canInPlaceEdit = !!(msg && !msg.recalled);
      let canReroll = false;
      if (msg && msg.from === 'them' && !msg.recalled && room && Array.isArray(room.messages)) {
        let burstStart = idx;
        while (burstStart > 0 && room.messages[burstStart - 1] && room.messages[burstStart - 1].from === 'them') {
          burstStart -= 1;
        }
        canReroll = burstStart > 0;
      }
      const actButtons = [
        '<button class="line-bubble-pop-btn" type="button" data-act="start-reply">回覆</button>'
      ];
      if (canEdit) {
        actButtons.push('<button class="line-bubble-pop-btn" type="button" data-act="start-edit-msg" data-msg-idx="' + idx + '">改寫重發</button>');
      } else if (canReroll) {
        actButtons.push('<button class="line-bubble-pop-btn" type="button" data-act="reroll-msg" data-msg-idx="' + idx + '">重骰</button>');
      }
      if (canInPlaceEdit) {
        actButtons.push('<button class="line-bubble-pop-btn" type="button" data-act="open-msg-editor" data-msg-idx="' + idx + '">編輯</button>');
      }
      if (!(room && room.isTest)) {
        actButtons.push('<button class="line-bubble-pop-btn" type="button" data-act="start-quick-mem">記憶</button>');
      }
      if (canRecall) {
        actButtons.push('<button class="line-bubble-pop-btn is-danger" type="button" data-act="recall-msg" data-msg-idx="' + idx + '">收回</button>');
      }
      const useGrid = actButtons.length >= 4;
      const actRowHTML = useGrid
        ? actButtons.join('')
        : actButtons.join('<span class="line-bubble-pop-sep" aria-hidden="true"></span>');
      const devVoiceHTML = showDevVoice
        ? '<div class="line-bubble-dev-voice">' +
            '<div class="line-bubble-dev-label">語音測試</div>' +
            '<button class="line-bubble-pop-btn" type="button" data-act="view-voice-raw" data-msg-idx="' + idx + '">查看語音原文</button>' +
            '<button class="line-bubble-pop-btn" type="button" data-act="edit-voice-tags" data-msg-idx="' + idx + '">編輯原文</button>' +
            '<button class="line-bubble-pop-btn" type="button" data-act="regen-voice-audio" data-msg-idx="' + idx + '">重新生成語音</button>' +
          '</div>'
        : '';
      return '<div class="line-bubble-popover' + posCls + '" role="toolbar" aria-label="訊息操作">' +
        '<div class="line-bubble-react-row">' +
          quickBtns +
          '<button class="line-react-pick-btn line-react-more-btn' + (extraOpen ? ' is-active' : '') + '" type="button" data-act="toggle-custom-react" aria-label="更多表情符號" aria-expanded="' + (extraOpen ? 'true' : 'false') + '">＋</button>' +
        '</div>' +
        extraHTML +
        '<div class="line-bubble-act-row' + (useGrid ? ' is-grid-2x2' : '') + '">' +
          actRowHTML +
        '</div>' +
        devVoiceHTML +
      '</div>';
    }

    function renderBubbleReactionsHTML(room, msg, idx) {
      const entries = getReactionEntries(msg);
      if (!entries.length) return '';
      const grouped = [];
      const byEmoji = {};
      entries.forEach(function (item) {
        if (!byEmoji[item.emoji]) {
          byEmoji[item.emoji] = { emoji: item.emoji, count: 0, byMe: false };
          grouped.push(byEmoji[item.emoji]);
        }
        byEmoji[item.emoji].count += 1;
        if (item.who === 'me') byEmoji[item.emoji].byMe = true;
      });
      const hasMe = entries.some(function (e) { return e.who === 'me'; });
      const pillsHTML = grouped.map(function (g) {
        return '<span class="line-react-chip">' +
          '<span class="line-react-emoji">' + esc(g.emoji) + '</span>' +
          (g.count > 1 ? '<span class="line-react-count">' + g.count + '</span>' : '') +
        '</span>';
      }).join('');
      const detailOpen = !!(ui.reactDetail && ui.reactDetail.roomId === room.id && ui.reactDetail.msgIdx === idx);
      let detailHTML = '';
      if (detailOpen) {
        const rows = entries.map(function (item) {
          const isMe = item.who === 'me';
          const label = isMe ? '你' : (MEMBERS[item.who] ? memberDisplayName(item.who) : '團員');
          if (isMe) {
            return '<button class="line-react-detail-item is-me" type="button" data-act="toggle-react" data-msg-idx="' + idx + '" data-emoji="' + esc(item.emoji) + '" aria-label="收回你的表情反應">' +
              '<span class="line-react-detail-em">' + esc(item.emoji) + '</span>' +
              '<span class="line-react-detail-name">' + esc(label) + '</span>' +
              '<span class="line-react-detail-undo">收回</span>' +
            '</button>';
          }
          return '<div class="line-react-detail-item">' +
            '<span class="line-react-detail-em">' + esc(item.emoji) + '</span>' +
            '<span class="line-react-detail-name">' + esc(label) + '</span>' +
          '</div>';
        }).join('');
        detailHTML = '<div class="line-react-detail" role="dialog" aria-label="表情反應名單">' + rows + '</div>';
      }
      return '<div class="line-bubble-reactions" data-react-msg-idx="' + idx + '">' +
        '<button class="line-react-pill' + (hasMe ? ' has-me' : '') + '" type="button" data-act="toggle-react-detail" data-msg-idx="' + idx + '" aria-label="查看表情反應">' +
          pillsHTML +
        '</button>' +
        detailHTML +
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

    function getVoiceDurationSec(sec, text) {
      const n = Number(sec);
      if (Number.isFinite(n) && n >= 1) {
        return Math.min(59, Math.max(1, Math.round(n)));
      }
      const len = String(text || '').trim().length;
      return Math.min(59, Math.max(2, Math.round(len / 3.8) + 1));
    }

    function renderVoiceStatusHTML(msg, idx) {
      const status = ui.voiceJobs.get(msg);
      if (!status || status.text !== msg.text) return '';
      if (status.pending) {
        if (!status.started || !isDevModeOn()) return '';
        const seconds = Math.floor((Date.now() - status.started) / 1000);
        return '已等待 <span class="line-voice-elapsed">' + Math.max(0, seconds) + '</span> 秒';
      }
      const dev = isDevModeOn();
      if (status.ready && !dev) return '';
      let html = esc(status.notice);
      if (status.cueRetry) {
        return html + ' <button type="button" class="line-voice-retry" data-act="retry-voice-cues" data-msg-idx="' + idx + '">重試</button>';
      }
      if (status.retry && (!status.regen || dev)) {
        const action = status.regen ? 'regen-voice-audio' : 'play-voice-card';
        const label = status.regen ? '重試' :
          status.missingClip ? '生成語音' : status.readOnly ? '重新讀取' : '重試';
        html += ' <button type="button" class="line-voice-retry" data-act="' + action +
          '" data-msg-idx="' + idx + '" data-dur="' + getVoiceDurationSec(msg.duration, msg.text) + '"' +
          (status.missingClip ? ' data-generate-missing="yes"' : '') + '>' + label + '</button>';
      }
      if (dev && status.detail) {
        html += '<details><summary>查看錯誤</summary>' + esc(status.detail) + '</details>';
      }
      return html;
    }

    function renderMediaCardHTML(room, msg, idx, bodyHTML) {
      const openKey = (room ? room.id : '') + ':' + idx;
      const isOpen = !!(ui.openMediaCards && ui.openMediaCards[openKey]);
      const moreBtn = '<button class="line-media-more-btn" type="button" data-act="open-bubble-menu" data-msg-idx="' + idx + '" aria-label="回覆或更多操作">⋯</button>';
      if (msg.mediaType === 'voice') {
        const durSec = getVoiceDurationSec(msg.duration, msg.text);
        if (msg.from === 'them' && !msg.recalled) deps.restoreVoiceStatus(room, msg, durSec);
        const isPlaying = !!(ui.playingVoice && ui.playingVoice.key === openKey);
        const shownSec = isPlaying ? Math.max(1, ui.playingVoice.remainSec) : durSec;
        const waiting = isPlaying && ui.playingVoice.remainSec == null;
        const job = ui.voiceJobs.get(msg);
        const busyLabel = job?.pending ? job.label : '';
        const playSvg = isPlaying || busyLabel
          ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
        return '<div class="line-media-card line-media-card--voice' + (isOpen ? ' is-open' : '') + (isPlaying && !waiting ? ' is-playing' : '') + '" data-voice-key="' + esc(openKey) + '">' +
          '<div class="line-media-card-head">' +
            '<button class="line-voice-play-btn" type="button" data-act="play-voice-card" data-msg-idx="' + idx + '" data-dur="' + durSec + '"' + (busyLabel ? ' disabled' : '') + ' aria-label="' + (busyLabel ? '語音' + busyLabel : isPlaying ? '暫停語音' : '播放語音') + '">' +
              '<span class="line-voice-play" aria-hidden="true">' + playSvg + '</span>' +
              '<span class="line-voice-waves" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>' +
              '<span class="line-voice-dur">' + (busyLabel || (waiting ? '…' : esc(shownSec + '"'))) + '</span>' +
              '<span class="line-typing-dots line-voice-dots" aria-hidden="true"' + (busyLabel ? '' : ' hidden') + '><span></span><span></span><span></span></span>' +
            '</button>' +
            '<button class="line-voice-text-btn" type="button" data-act="toggle-media-card" data-msg-idx="' + idx + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
              '<span class="line-media-hint">' + (isOpen ? '收起' : '轉文字') + '</span>' +
            '</button>' +
            moreBtn +
          '</div>' +
          '<div class="line-voice-status">' + renderVoiceStatusHTML(msg, idx) + '</div>' +
          '<div class="line-media-reveal-wrap" aria-hidden="' + (isOpen ? 'false' : 'true') + '">' +
            '<div class="line-media-reveal">' + bodyHTML +
              (msg.from === 'me' && msg.recordingId ? '<button type="button" class="line-mem-edit-btn" data-act="open-msg-editor" data-msg-idx="' + idx + '">修改文字</button>' : '') + '</div>' +
          '</div>' +
        '</div>';
      }
      if (msg.mediaType === 'photo') {
        return '<div class="line-media-card line-media-card--photo' + (isOpen ? ' is-open' : '') + '">' +
          '<div class="line-media-card-head">' +
            '<button class="line-media-card-btn" type="button" data-act="toggle-media-card" data-msg-idx="' + idx + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
              '<span class="line-photo-ic" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
              '</span>' +
              '<span class="line-photo-meta">' +
                '<span class="line-photo-label">照片</span>' +
                '<span class="line-media-hint">' + (isOpen ? '點此收起' : '點開查看畫面') + '</span>' +
              '</span>' +
            '</button>' +
            moreBtn +
          '</div>' +
          '<div class="line-media-reveal-wrap" aria-hidden="' + (isOpen ? 'false' : 'true') + '">' +
            '<div class="line-media-reveal">' + bodyHTML + '</div>' +
          '</div>' +
        '</div>';
      }
      return '';
    }

    function renderMessagesInnerHTML(room) {
      const flow = getFlow(room.id);
      const isTyping = room.isGroup ? !!(flow.isTyping && flow.typingCharId) : flow.isTyping;
      const nowMs = Date.now();
      const defRoom = DEFAULT_ROOMS.find(function (r) { return r.id === room.id; });
      const legacySrc = (defRoom && defRoom.time) || room.time;
      const legacyLabel = isRealTs(room.starterDateTs)
        ? formatDateDivider(room.starterDateTs, nowMs)
        : (legacySrc === '前天' ? '前天' : (legacySrc === '昨天' ? '昨天' : '較早之前'));
      let lastDateLabel = '';
      const activeSearchQuery = (ui.roomSearchOpen && ui.activeRoomId === room.id) ? String(ui.roomSearchQuery || '').trim() : '';
      const searchMatches = activeSearchQuery ? getRoomSearchMatches(room, activeSearchQuery) : [];
      const focusedMatchMsgIdx = (searchMatches.length && ui.roomSearchMatchIdx >= 0 && ui.roomSearchMatchIdx < searchMatches.length)
        ? searchMatches[ui.roomSearchMatchIdx]
        : -1;

      const pendingReroll = flow.reroll;
      const visibleMessages = pendingReroll
        ? room.messages.slice(0, pendingReroll.start).map(function (m, i) {
            return (pendingReroll.edit && i === pendingReroll.start - 1) ? pendingReroll.edit : m;
          })
        : room.messages;

      const renderLimit = Math.max(80, Number(ui.roomRenderLimits && ui.roomRenderLimits[room.id]) || 80);
      const startIdx = Math.max(0, visibleMessages.length - renderLimit);
      const loadOlderHTML = startIdx > 0
        ? '<div class="line-load-older-wrap">' +
            '<button class="line-load-older-btn" type="button" data-act="load-older-msgs">載入更早的訊息（還有 ' + startIdx + ' 則）</button>' +
          '</div>'
        : '';

      const messagesHTML = loadOlderHTML + visibleMessages.slice(startIdx).map(function (msg, offset) {
        const idx = startIdx + offset;
        const isSearchFocus = focusedMatchMsgIdx === idx;
        const dateLabel = isRealTs(msg.ts) ? formatDateDivider(msg.ts, nowMs) : legacyLabel;
        const showDivider = dateLabel !== lastDateLabel;
        lastDateLabel = dateLabel;
        const dividerHTML = showDivider
          ? '<div class="line-date-divider"><span>' + esc(dateLabel) + '</span></div>'
          : '';

        if (msg && msg.recalled) {
          const recallWho = msg.from === 'me'
            ? '你'
            : (MEMBERS[msg.senderId || room.id] ? memberDisplayName(msg.senderId || room.id) : '對方');
          return dividerHTML +
            '<div class="line-recalled-notice" data-msg-idx="' + idx + '">' +
              '<span>' + esc(recallWho + '收回了一則訊息') + '</span>' +
            '</div>';
        }

        if (msg && msg.from === 'scene') {
          const sceneBody = activeSearchQuery ? highlightMatchHTML(msg.text, activeSearchQuery) : esc(msg.text);
          return dividerHTML +
            '<div class="line-scene-row' + (isSearchFocus ? ' is-search-focus' : '') + '" data-msg-idx="' + idx + '">' +
              '<button class="line-scene-card" type="button" data-act="open-msg-editor" data-msg-idx="' + idx + '" aria-label="編輯或刪除此場景過場">' +
                '<span class="line-scene-text">' + sceneBody + '</span>' +
                (msg.time ? '<span class="line-scene-time">' + esc(msg.time) + '</span>' : '') +
              '</button>' +
            '</div>';
        }

        if (msg && msg.from === 'call') {
          return phone?.record(msg, idx, activeSearchQuery, isSearchFocus, dividerHTML) || '';
        }

        const prev = idx > 0 ? visibleMessages[idx - 1] : null;
        const senderId = msg.senderId || room.id;
        const prevSenderId = prev ? (prev.senderId || room.id) : '';
        const timeGapMs = (!showDivider && prev && isRealTs(prev.ts) && isRealTs(msg.ts))
          ? Math.max(0, msg.ts - prev.ts)
          : 0;
        const hasTimeGap = timeGapMs >= 5 * 60000;
        const gapCls = timeGapMs >= 30 * 60000 ? ' is-time-gap-lg' : (hasTimeGap ? ' is-time-gap' : '');
        const isContinuation = !showDivider && !hasTimeGap && !!(prev && !prev.recalled && prev.from === msg.from && (msg.from === 'me' || prevSenderId === senderId));
        const isSelected = !!(ui.selectedMsg && ui.selectedMsg.roomId === room.id && ui.selectedMsg.msgIdx === idx);
        const quoteHTML = renderBubbleQuoteHTML(msg);
        let bodyHTML = activeSearchQuery ? highlightMatchHTML(msg.text, activeSearchQuery) : esc(msg.text);
        if (stickers.length && msg.from === 'me' && !activeSearchQuery && !msg.mediaType) {
          bodyHTML = bodyHTML.replace(/［貼圖：([^］]+)］/g, function (label, name) {
            const item = stickers.find(function (s) { return esc(s.name) === name; });
            return item ? '<img class="line-sticker-image" src="' + esc(item.src) + '" alt="' + label + '">' : label;
          });
        }
        const mediaCardHTML = (msg.mediaType === 'voice' || msg.mediaType === 'photo')
          ? renderMediaCardHTML(room, msg, idx, bodyHTML)
          : '';
        const bubbleInnerHTML = mediaCardHTML || ('<span class="line-bubble-text">' + bodyHTML + '</span>');
        const mediaCls = mediaCardHTML ? ' has-media-card' : '';

        if (msg.from === 'me') {
          const readLabel = msg.readText || (msg.read ? '已讀' : '');
          const reactionsHTML = renderBubbleReactionsHTML(room, msg, idx);
          const metaHTML = msg.failed
            ? '<button class="line-msg-retry" type="button" data-act="retry-send" aria-label="重新傳送">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>' +
              '</button>'
            : (readLabel ? '<span class="line-msg-read">' + esc(readLabel) + '</span>' : '') +
              '<span class="line-msg-time">' + esc(msg.time) + '</span>';
          return dividerHTML +
            '<div class="line-msg line-msg--me' + (isContinuation ? ' is-cont' : '') + gapCls + (msg.failed ? ' is-failed' : '') + (isSelected ? ' is-selected' : '') + (isSearchFocus ? ' is-search-focus' : '') + (reactionsHTML ? ' has-reactions' : '') + '" data-msg-idx="' + idx + '">' +
              '<div class="line-msg-meta line-msg-meta--me">' + metaHTML + '</div>' +
              (isSelected ? renderBubblePopoverHTML(room, idx) : '') +
              '<div class="line-bubble line-bubble--me' + (isContinuation ? ' is-cont' : '') + (quoteHTML ? ' has-quote' : '') + mediaCls + '" data-bubble-idx="' + idx + '" tabindex="0" role="button" aria-haspopup="menu" aria-label="訊息操作">' +
                quoteHTML +
                bubbleInnerHTML +
              '</div>' +
              reactionsHTML +
            '</div>';
        }
        const senderName = MEMBERS[senderId] ? memberDisplayName(senderId) : '';
        const senderLabel = (room.isTest && msg.testVoiceRel && senderName)
          ? (senderName + ' · ' + msg.testVoiceRel)
          : senderName;
        const showSenderName = !!((room.isGroup || (room.isTest && msg.senderId && MEMBERS[msg.senderId])) && !isContinuation && senderLabel);
        const reactionsHTML = renderBubbleReactionsHTML(room, msg, idx);
        return dividerHTML +
          '<div class="line-msg line-msg--them' + (isContinuation ? ' is-cont' : '') + gapCls + (showSenderName ? ' has-sender' : '') + (isSelected ? ' is-selected' : '') + (isSearchFocus ? ' is-search-focus' : '') + (reactionsHTML ? ' has-reactions' : '') + '" data-msg-idx="' + idx + '">' +
            '<div class="line-msg-avatar-col">' +
              (isContinuation ? '' : avatarHTML(senderId, 'line-room-avatar')) +
            '</div>' +
            '<div class="line-msg-them-col">' +
              (showSenderName ? '<div class="line-msg-sender">' + esc(senderLabel) + '</div>' : '') +
              '<div class="line-msg-bubble-row">' +
                (isSelected ? renderBubblePopoverHTML(room, idx) : '') +
                '<div class="line-bubble line-bubble--them' + (isContinuation ? ' is-cont' : '') + (quoteHTML ? ' has-quote' : '') + mediaCls + '" data-bubble-idx="' + idx + '" tabindex="0" role="button" aria-haspopup="menu" aria-label="訊息操作">' +
                  quoteHTML +
                  bubbleInnerHTML +
                '</div>' +
                reactionsHTML +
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
      if (!memberId || !MEMBERS[memberId] || !getPlayerProfile().relations || !getPlayerProfile().relations[memberId]) return null;
      const cur = getPlayerProfile().relations[memberId];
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
          (viewAct === 'dismiss-cal-toast' ? '' : '<button class="line-api-refresh" type="button" data-act="' + esc(viewAct) + '" data-from="room">查看</button>') +
          '<button class="line-room-notice-close" type="button" data-act="dismiss-cal-toast" aria-label="關閉提醒">✕</button>' +
        '</div>' +
      '</div>';
    }

    function renderRoomNoticeHTML(room) {
      const flow = getFlow(room.id);
      if (flow.reroll) {
        return '<div class="line-room-notice" role="status"><span>' + (flow.reroll.edit ? '正在重新發送…' : '正在重新生成…') + '</span>' +
          '<button class="line-api-refresh" type="button" data-act="cancel-reroll">取消</button></div>';
      }
      if (room.isGroup && getFlow(room.id).groupTest && !getFlow(room.id).autoGroup) {
        return '<div class="line-room-notice" role="status">正在準備一段主動群聊…</div>';
      }
      const roomErr = (ui.roomErrors && ui.roomErrors[room.id]) || ui.errorText;
      if (roomErr) {
        return '<div class="line-room-notice" role="alert">' +
          '<span>' + esc(roomErr) + '</span>' +
          (flow.failedReroll ? '<button class="line-api-refresh" type="button" data-act="retry-reroll">再試一次</button>' : '') +
          '<button class="line-room-notice-close" type="button" data-act="dismiss-error" aria-label="關閉提醒">✕</button>' +
        '</div>';
      }
      const cleanup = ui.rerollCleanupNotice && ui.rerollCleanupNotice[room.id];
      if (cleanup && ((cleanup.calHits && cleanup.calHits.length) || (cleanup.memHits && cleanup.memHits.length))) {
        const parts = [];
        if (cleanup.calHits && cleanup.calHits.length) parts.push(cleanup.calHits.length + ' 筆行程');
        if (cleanup.memHits && cleanup.memHits.length) parts.push(cleanup.memHits.length + ' 筆記憶');
        const names = (cleanup.calHits || []).map(function (c) { return c.title; })
          .concat((cleanup.memHits || []).map(function (m) { return m.label; }))
          .filter(Boolean).slice(0, 2).join('、');
        return '<div class="line-room-notice is-warn" role="status">' +
          '<span>有 ' + esc(parts.join('、')) + '來自剛才改掉的舊對話' + (names ? '（' + esc(names) + '）' : '') + '，要一併清除嗎？</span>' +
          '<button class="line-api-refresh" type="button" data-act="confirm-reroll-cleanup">一併清除</button>' +
          '<button class="line-api-refresh" type="button" data-act="dismiss-reroll-cleanup">保留</button>' +
        '</div>';
      }
      if (apiState.loaded && !isProfileReady(apiState.active)) {
        return '<div class="line-room-notice is-warn">' +
          '<span>尚未設定 AI 連線，請先到「設定」填入 API</span>' +
          '<button class="line-api-refresh" type="button" data-act="open-main-api">前往設定</button>' +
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
        '<input class="line-room-search-input" id="chat-room-search-input" type="text" value="' + esc(q) + '" placeholder="搜尋訊息…" autocomplete="off" aria-label="搜尋這間聊天室的訊息">' +
        '<span class="line-room-search-count" id="chat-room-search-count">' + esc(countText) + '</span>' +
        '<button class="line-room-search-nav" id="chat-room-search-prev" type="button" data-act="room-search-prev" aria-label="上一筆"' + (total > 1 ? '' : ' disabled') + '>▲</button>' +
        '<button class="line-room-search-nav" id="chat-room-search-next" type="button" data-act="room-search-next" aria-label="下一筆"' + (total > 1 ? '' : ' disabled') + '>▼</button>' +
        '<button class="line-room-search-close" type="button" data-act="close-room-search" aria-label="關閉搜尋">✕</button>' +
      '</div>';
    }

    function renderReplyBarHTML(room) {
      if (!room) return '';
      if (ui.editMsg && ui.editMsg.roomId === room.id && !getFlow(room.id).reroll?.edit) {
        return '<div class="line-reply-bar" role="status">' +
          '<div class="line-reply-bar-body">' +
            '<span class="line-reply-bar-label">編輯訊息（送出後將從此處重新發送）</span>' +
            '<span class="line-reply-bar-text">' + esc(trimQuoteSnippet(ui.editMsg.origText, 60)) + '</span>' +
          '</div>' +
          '<button class="line-reply-bar-close" type="button" data-act="cancel-edit-msg" aria-label="取消編輯">✕</button>' +
        '</div>';
      }
      if (ui.replyTo && ui.replyTo.roomId === room.id) {
        return '<div class="line-reply-bar" role="status">' +
          '<div class="line-reply-bar-body">' +
            '<span class="line-reply-bar-label">回覆 ' + esc(ui.replyTo.senderName || '訊息') + '</span>' +
            '<span class="line-reply-bar-text">' + esc(ui.replyTo.text) + '</span>' +
          '</div>' +
          '<button class="line-reply-bar-close" type="button" data-act="cancel-reply" aria-label="取消回覆">✕</button>' +
        '</div>';
      }
      if (room.aiNote && String(room.aiNote.text || '').trim()) {
        const scopeLabel = room.aiNote.scope === 'persist' ? '持續生效' : '僅下一輪';
        return '<div class="line-reply-bar is-ai-note" role="status">' +
          '<button class="line-reply-bar-body line-reply-bar-btn" type="button" data-act="open-director-modal" data-mode="note">' +
            '<span class="line-reply-bar-label">告訴 AI（' + scopeLabel + '）</span>' +
            '<span class="line-reply-bar-text">' + esc(trimQuoteSnippet(room.aiNote.text, 60)) + '</span>' +
          '</button>' +
          '<button class="line-reply-bar-close" type="button" data-act="clear-room-ai-note" aria-label="清除告訴 AI">✕</button>' +
        '</div>';
      }
      return '';
    }

    function renderQuickMemModalHTML(room) {
      const ca = ui.confirmAction;
      if (ca && room && ca.roomId === room.id) {
        return '<div class="line-quick-mem-backdrop" data-act="cancel-confirm-action"></div>' +
          '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="' + esc(ca.title || '確認操作') + '">' +
            '<div class="line-quick-mem-head">' +
              '<div class="line-quick-mem-title">' + esc(ca.title || '確認操作') + '</div>' +
              '<button class="line-quick-mem-close" type="button" data-act="cancel-confirm-action" aria-label="關閉">✕</button>' +
            '</div>' +
            '<div class="line-quick-mem-sub">' + esc(ca.message || '') + '</div>' +
            '<div class="line-quick-mem-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-confirm-action">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="apply-confirm-action">' + esc(ca.confirmLabel || '確定') + '</button>' +
            '</div>' +
          '</div>';
      }
      const vi = ui.voiceInspect;
      if (vi && room && vi.roomId === room.id) {
        const isEdit = vi.mode === 'edit';
        const targetMsg = Array.isArray(room.messages) ? room.messages[vi.msgIdx] : null;
        const cueCount = targetMsg && Array.isArray(targetMsg.voiceCues) ? targetMsg.voiceCues.length : 0;
        const modelName = (window.MaydayChatVoice && typeof window.MaydayChatVoice.modelLabel === 'function')
          ? window.MaydayChatVoice.modelLabel()
          : '';
        if (!isEdit) {
          const metaText = (cueCount ? ('共 ' + cueCount + ' 個語氣／停頓標籤') : '這則目前沒有語氣標籤') +
            (modelName ? (' · 目前模型：' + modelName) : '');
          return '<div class="line-quick-mem-backdrop" data-act="cancel-voice-inspect"></div>' +
            '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="語音原文">' +
              '<div class="line-quick-mem-head">' +
                '<div class="line-quick-mem-title">語音原文</div>' +
                '<button class="line-quick-mem-close" type="button" data-act="cancel-voice-inspect" aria-label="關閉">✕</button>' +
              '</div>' +
              '<div class="line-quick-mem-sub">目前的原文，包含語氣與停頓標籤。</div>' +
              '<div class="line-voice-raw-box">' + esc(vi.rawText || '') + '</div>' +
              '<div class="line-quick-mem-sub">' + esc(metaText) + '</div>' +
              '<div class="line-quick-mem-actions is-split">' +
                '<button class="line-mem-edit-btn" type="button" data-act="copy-voice-raw">複製原文</button>' +
                '<div class="line-quick-mem-actions-right">' +
                  '<button class="line-mem-edit-btn" type="button" data-act="switch-voice-edit">編輯原文</button>' +
                  '<button class="line-mem-edit-btn is-save" type="button" data-act="cancel-voice-inspect">關閉</button>' +
                '</div>' +
              '</div>' +
            '</div>';
        }
        return '<div class="line-quick-mem-backdrop" data-act="cancel-voice-inspect"></div>' +
          '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="編輯原文">' +
            '<div class="line-quick-mem-head">' +
              '<div class="line-quick-mem-title">編輯原文</div>' +
              '<button class="line-quick-mem-close" type="button" data-act="cancel-voice-inspect" aria-label="關閉">✕</button>' +
            '</div>' +
            '<div class="line-quick-mem-sub">支援 [情緒/英文短描述] 與 S3 Pro 局部標籤（&lt;soft&gt;…&lt;/soft&gt;、&lt;whisper&gt;…&lt;/whisper&gt;、&lt;slow&gt;…&lt;/slow&gt;、&lt;emphasis&gt;…&lt;/emphasis&gt;），常用：[soft tone] [chuckling] [sighing] [break] [long-break]</div>' +
            '<textarea class="line-drawer-textarea" id="chat-voice-raw-input" rows="4" data-voice-raw-text="1" placeholder="輸入台詞，也可以加上語氣標籤…">' + esc(vi.rawText || '') + '</textarea>' +
            '<div class="line-quick-mem-sub">儲存後「轉文字」會立即更新。生成語音可能使用額度，失敗時會保留新原文，可直接重試。</div>' +
            '<div class="line-quick-mem-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-voice-inspect">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="submit-voice-edit">儲存並生成</button>' +
            '</div>' +
          '</div>';
      }
      const phoneModal = phone?.modal(room);
      if (phoneModal) return phoneModal;
      const me = ui.msgEditor;
      if (me && room && me.roomId === room.id) {
        const isInsert = me.mode === 'insert';
        const targetMsg = Array.isArray(room.messages) ? room.messages[me.msgIdx] : null;
        const isScene = Boolean(targetMsg && targetMsg.from === 'scene');
        const isVoiceEdit = !isInsert && (targetMsg?.mediaType === 'voice' || targetMsg?.media?.type === 'voice');
        const editorTitle = isVoiceEdit ? '編輯語音' : '編輯訊息';
        const isMedia = Boolean(targetMsg && targetMsg.media);
        const mediaLabel = isMedia && targetMsg.media.type === 'voice' ? '語音' : '照片';
        const subText = isVoiceEdit && targetMsg.from === 'them'
          ? '儲存只更新「轉文字」，不使用額度。點 ▶ 時，文字 AI 會先安排語氣，再自動合成語音。'
          : isVoiceEdit ? '儲存後只會更新「轉文字」，原聲和後面的對話都會保留。' : isInsert
          ? '在這一則後面插入一則新訊息（時間跟隨上一則），不會清除後面的對話。'
          : (isScene
            ? '修改這條場景過場的文字，不會清除後面的對話，也不會重跑 AI。'
            : (isMedia
              ? '只修改這張' + mediaLabel + '卡片的文字內容，不會清除後面的對話，也不會重跑 AI。'
              : '只修改這一則的文字，不會清除後面的對話，也不會重跑 AI。'));
        let speakerPickerHTML = '';
        if (isInsert) {
          const speakerOpts = [{ from: 'me', senderId: '', label: '我' }];
          if (room.isGroup) {
            MEMBER_IDS.forEach(function (id) {
              speakerOpts.push({ from: 'them', senderId: id, label: memberDisplayName(id) });
            });
          } else {
            const partnerLabel = room.isTest ? 'Test' : memberDisplayName(room.id);
            speakerOpts.push({ from: 'them', senderId: room.id, label: partnerLabel });
          }
          speakerPickerHTML = '<div class="line-rel-pills line-quick-mem-secs">' +
            speakerOpts.map(function (opt) {
              const on = opt.from === 'me'
                ? me.insertFrom === 'me'
                : (me.insertFrom === 'them' && (me.insertSenderId || room.id) === opt.senderId);
              return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="set-msg-editor-speaker" data-from="' + esc(opt.from) + '" data-sender="' + esc(opt.senderId) + '">' + esc(opt.label) + '</button>';
            }).join('') +
          '</div>';
        }
        const actionsHTML = isInsert
          ? '<div class="line-quick-mem-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-msg-editor">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="insert-msg-below">插入</button>' +
            '</div>'
          : '<div class="line-quick-mem-actions is-split">' +
              '<button class="line-mem-edit-btn is-danger" type="button" data-act="request-delete-msg">刪除此則</button>' +
              '<div class="line-quick-mem-actions-right">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-msg-editor">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-msg-editor">儲存</button>' +
              '</div>' +
            '</div>';
        return '<div class="line-quick-mem-backdrop" data-act="cancel-msg-editor"></div>' +
          '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="' + editorTitle + '">' +
            '<div class="line-quick-mem-head">' +
              '<div class="line-quick-mem-title">' + editorTitle + '</div>' +
              '<button class="line-quick-mem-close" type="button" data-act="cancel-msg-editor" aria-label="關閉">✕</button>' +
            '</div>' +
            '<div class="line-rel-pills line-quick-mem-secs">' +
              '<button class="line-rel-pill' + (!isInsert ? ' is-on' : '') + '" type="button" data-act="set-msg-editor-mode" data-mode="edit">編輯此則</button>' +
              '<button class="line-rel-pill' + (isInsert ? ' is-on' : '') + '" type="button" data-act="set-msg-editor-mode" data-mode="insert">在下方加一則</button>' +
            '</div>' +
            '<div class="line-quick-mem-sub">' + esc(subText) + '</div>' +
            speakerPickerHTML +
            '<textarea class="line-drawer-textarea" id="chat-msg-editor-input" rows="' + (isInsert ? '3' : '4') + '" data-msg-editor-text="1" placeholder="' + (isInsert ? '輸入要插入的訊息內容…' : isVoiceEdit ? '輸入修改後的語音內容…' : '輸入修改後的訊息內容…') + '">' + esc(me.text || '') + '</textarea>' +
            actionsHTML +
          '</div>';
      }
      const dm = ui.directorModal;
      if (dm && room && dm.roomId === room.id) {
        const isNote = dm.mode === 'note';
        const hasExistingNote = Boolean(room.aiNote && String(room.aiNote.text || '').trim());
        const subText = isNote
          ? '寫給幕後 AI 的補充或導演提示，不會變成泡泡，也不會留在聊天畫面裡。'
          : '在對話中插一條居中的場景過場（例如剛講完電話、剛一起吃飯分開），會留在聊天紀錄裡，對方會順著這件事往下聊。';
        const scopeHTML = isNote
          ? '<div class="line-rel-pills line-quick-mem-secs">' +
              '<button class="line-rel-pill' + (dm.noteScope !== 'persist' ? ' is-on' : '') + '" type="button" data-act="set-director-scope" data-scope="next">只對下一輪生效</button>' +
              '<button class="line-rel-pill' + (dm.noteScope === 'persist' ? ' is-on' : '') + '" type="button" data-act="set-director-scope" data-scope="persist">持續生效</button>' +
            '</div>'
          : '';
        const textVal = isNote ? (dm.noteText || '') : (dm.sceneText || '');
        const ph = isNote
          ? '例：他現在其實還沒睡、語氣稍微吃醋一點，或接下來先聊剛剛那件事…'
          : '例：約好去吃牛肉麵，一起吃完剛分開回家；或剛講完 20 分鐘電話剛掛掉…';
        const actionsHTML = isNote
          ? '<div class="line-quick-mem-actions' + (hasExistingNote ? ' is-split' : '') + '">' +
              (hasExistingNote ? '<button class="line-mem-edit-btn is-danger" type="button" data-act="clear-room-ai-note">清除指示</button>' : '') +
              '<div class="line-quick-mem-actions-right">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-director-modal">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-room-ai-note">儲存</button>' +
              '</div>' +
            '</div>'
          : '<div class="line-quick-mem-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-director-modal">取消</button>' +
              '<button class="line-mem-edit-btn" type="button" data-act="submit-scene-only">只插入</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="submit-scene-reply">插入並接話</button>' +
            '</div>';
        return '<div class="line-quick-mem-backdrop" data-act="cancel-director-modal"></div>' +
          '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="告訴 AI">' +
            '<div class="line-quick-mem-head">' +
              '<div class="line-quick-mem-title">告訴 AI</div>' +
              '<button class="line-quick-mem-close" type="button" data-act="cancel-director-modal" aria-label="關閉">✕</button>' +
            '</div>' +
            '<div class="line-rel-pills line-quick-mem-secs">' +
              '<button class="line-rel-pill' + (isNote ? ' is-on' : '') + '" type="button" data-act="set-director-mode" data-mode="note">告訴 AI</button>' +
              '<button class="line-rel-pill' + (!isNote ? ' is-on' : '') + '" type="button" data-act="set-director-mode" data-mode="scene">插入過場</button>' +
            '</div>' +
            '<div class="line-quick-mem-sub">' + esc(subText) + '</div>' +
            scopeHTML +
            '<textarea class="line-drawer-textarea" id="chat-director-input" rows="3" data-director-text="1" placeholder="' + esc(ph) + '">' + esc(textVal) + '</textarea>' +
            actionsHTML +
          '</div>';
      }
      const mc = ui.mediaCompose;
      if (mc && room && mc.roomId === room.id) {
        const isVoice = mc.kind === 'voice';
        const title = isVoice ? '傳送語音訊息' : '傳送照片卡片';
        const canRecord = isVoice && window.MaydayRecording.supported();
        const sub = isVoice
          ? (canRecord ? '' : '此瀏覽器無法錄音，仍可打字送出語音卡片。')
          : '用文字形容你想傳的畫面，會以照片卡片送出，對方會點開來看。';
        const ph = isVoice ? '例：欸你還在練團嗎，累不累啊…' : '例：剛拍到的夕陽、桌上的一杯熱拿鐵、剛煮好的宵夜…';
        const isRecording = mc.phase === 'recording';
        const recLabel = isRecording ? '停止錄音' : mc.preview ? '重新錄音' : '開始錄音';
        const recIcon = isRecording
          ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>';
        return '<div class="line-quick-mem-backdrop" data-act="cancel-media-compose"></div>' +
          '<div class="line-quick-mem-modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
            '<div class="line-quick-mem-head">' +
              '<div class="line-quick-mem-title">' + esc(title) + '</div>' +
              '<button class="line-quick-mem-close" type="button" data-act="cancel-media-compose" aria-label="關閉">✕</button>' +
            '</div>' +
            (sub ? '<div class="line-quick-mem-sub">' + esc(sub) + '</div>' : '') +
            (canRecord ? '<div class="line-player-record">' +
              '<button type="button" class="line-record-mic-btn' + (isRecording ? ' is-recording' : '') + '" data-act="record-player-voice" aria-label="' + esc(recLabel) + '"' + (mc.phase && !isRecording ? ' disabled' : '') + '>' +
              recIcon + '</button>' +
              '<span class="line-quick-mem-sub line-record-status" role="status" id="chat-record-status">' + esc(mc.notice || '') + '</span></div>' +
              (mc.preview && !mc.phase ? '<audio controls playsinline aria-label="試聽我的錄音" src="' + esc(mc.preview) + '"></audio>' : '') : '') +
            '<textarea class="line-drawer-textarea" id="chat-media-compose-input" rows="3" data-media-compose-text="1" aria-label="' + (isVoice ? '語音轉文字，可自行修改' : '照片描述') + '"' + (mc.phase ? ' readonly' : '') + ' placeholder="' + esc(ph) + '">' + esc(mc.text || '') + '</textarea>' +
            '<div class="line-quick-mem-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-media-compose">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="submit-media-compose"' + (mc.phase ? ' disabled' : '') + '>' + (isVoice ? '送出語音' : '送出照片') + '</button>' +
            '</div>' +
          '</div>';
      }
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
          '<div class="line-quick-mem-sub">可先編輯，儲存在本機，不耗 AI 額度。</div>' +
          '<div class="line-rel-pills line-quick-mem-secs">' +
            secOpts.map(function (sec) {
              const label = (isGroup && sec.key === 'sharedMemories') ? '群組回憶' : sec.tabLabel;
              const on = qm.section === sec.key;
              return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="set-quick-mem-sec" data-sec="' + esc(sec.key) + '">' + esc(label) + '</button>';
            }).join('') +
          '</div>' +
          '<textarea class="line-drawer-textarea" rows="3" data-quick-mem-text="1" placeholder="想記住的內容…">' + esc(qm.text) + '</textarea>' +
          (showWho ? deps.renderWhoKnowsPickerHTML(qm.whoKnows) : '') +
          '<div class="line-quick-mem-actions">' +
            '<button class="line-mem-edit-btn" type="button" data-act="cancel-quick-mem">取消</button>' +
            '<button class="line-mem-edit-btn is-save" type="button" data-act="save-quick-mem">儲存</button>' +
          '</div>' +
        '</div>';
    }

    function updateRoomOverlays() {
      const room = getRooms().find(function (r) { return r.id === ui.activeRoomId; });
      if (!room) return;
      const replyHost = document.getElementById('chat-reply-bar-host');
      if (replyHost) replyHost.innerHTML = renderReplyBarHTML(room);
      const aiBtn = document.getElementById('chat-director-btn');
      if (aiBtn) {
        const hasNote = Boolean(room.aiNote && String(room.aiNote.text || '').trim());
        aiBtn.classList.toggle('has-ai-note', hasNote);
      }
      const quickMemHost = document.getElementById('chat-quick-mem-host');
      if (quickMemHost) quickMemHost.innerHTML = renderQuickMemModalHTML(room);
      const msgList = document.getElementById('chat-msg-list');
      if (msgList) {
        const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        const selIdx = (ui.selectedMsg && ui.selectedMsg.roomId === room.id) ? ui.selectedMsg.msgIdx : -1;
        msgList.querySelectorAll('.line-bubble-popover').forEach(function (el) {
          const parentMsg = el.closest('.line-msg[data-msg-idx]');
          const parentIdx = parentMsg ? Number(parentMsg.dataset.msgIdx) : -1;
          if (reduced || parentIdx === selIdx) {
            el.remove();
            return;
          }
          if (!el.classList.contains('is-closing')) {
            el.classList.add('is-closing');
            setTimeout(function () { if (el.parentNode) el.remove(); }, 130);
          }
        });
        msgList.querySelectorAll('.line-msg[data-msg-idx]').forEach(function (el) {
          el.classList.toggle('is-selected', Number(el.dataset.msgIdx) === selIdx);
        });
        if (selIdx >= 0) {
          const bubble = msgList.querySelector('.line-bubble[data-bubble-idx="' + selIdx + '"]');
          if (bubble) bubble.insertAdjacentHTML('beforebegin', renderBubblePopoverHTML(room, selIdx));
        }
        const pendingReroll = getFlow(room.id).reroll;
        msgList.querySelectorAll('.line-msg[data-msg-idx]').forEach(function (msgEl) {
          const mIdx = Number(msgEl.dataset.msgIdx);
          const msg = (pendingReroll && pendingReroll.edit && mIdx === pendingReroll.start - 1)
            ? pendingReroll.edit
            : (room.messages && room.messages[mIdx]);
          if (!msg) return;
          const nextHTML = renderBubbleReactionsHTML(room, msg, mIdx);
          const existing = msgEl.querySelector('.line-bubble-reactions');
          const hadReactions = !!existing;
          if (existing) existing.remove();
          if (nextHTML) {
            const b = msgEl.querySelector('.line-bubble[data-bubble-idx="' + mIdx + '"]');
            if (b) b.insertAdjacentHTML('afterend', nextHTML);
          }
          msgEl.classList.toggle('has-reactions', !!nextHTML);
          if (!hadReactions && nextHTML && ui.lastReactedKey === (room.id + ':' + mIdx)) {
            const added = msgEl.querySelector('.line-react-pill');
            if (added) added.classList.add('is-pop');
          }
        });
        ui.lastReactedKey = '';
      }
    }

    function updateRoomSearchView(shouldScrollToMatch) {
      const room = getRooms().find(function (r) { return r.id === ui.activeRoomId; });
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
      const room = getRooms().find(function (r) { return r.id === roomId; }) || getRooms()[0];
      const m = room.isGroup ? null : MEMBERS[room.id];
      const name = room.isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id);
      const totalUnread = getRooms().reduce(function (sum, r) {
        return sum + (r.id === room.id ? 0 : (r.unread || 0));
      }, 0);
      const draft = ui.drafts[room.id] || '';
      const canSend = draft.trim().length > 0;

      let sidebarHTML = '';
      if (ui.menuOpen && room.isTest) {
        const burst = getTestBurstState();
        const burstBusy = burst.busy ? ' disabled' : '';
        const dmOnline = nextProactiveTime() > 0;
        const dmBusy = getProactiveRequest() ? ' disabled' : '';
        sidebarHTML = '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
          '<aside class="line-drawer" role="dialog" aria-modal="true" aria-label="測試室設定">' +
            '<div class="line-drawer-head">' +
              '<div class="line-drawer-name">Test 測試窗口</div>' +
              '<button class="line-icon-btn" type="button" data-act="close-menu" aria-label="關閉">✕</button>' +
            '</div>' +
            '<div class="line-drawer-body line-test-drawer-body">' +
              '<div class="line-pd-hint">獨立測試室，不寫入記憶與行事曆，也不影響五位團員。</div>' +
              '<div class="line-drawer-section">' +
                '<div class="line-pd-label">畫面預覽</div>' +
                '<div class="line-rel-pills">' +
                  '<button class="line-rel-pill is-on" type="button" data-act="open-status-sandbox">狀態模擬列表</button>' +
                '</div>' +
                '<div class="line-pd-hint">預覽五人狀態列表，不影響真實狀態。</div>' +
              '</div>' +
              '<details class="line-test-group" open>' +
                '<summary class="line-test-group-head"><span>語音訊息測試</span><span class="line-test-group-tag">指定成員・關係</span></summary>' +
                '<div class="line-test-group-body">' +
                  '<div class="line-dm-test">' +
                    '<select class="line-mem-filter-select" id="voice-test-member" aria-label="指定語音測試成員">' +
                      MEMBER_IDS.map(function (id) { return '<option value="' + esc(id) + '">' + esc(MEMBERS[id].name) + '</option>'; }).join('') +
                    '</select>' +
                    '<select class="line-mem-filter-select" id="voice-test-rel" aria-label="指定語音測試關係">' +
                      '<option value="好朋友">好朋友</option>' +
                      '<option value="曖昧中">曖昧中</option>' +
                      '<option value="交往中" selected>交往中</option>' +
                    '</select>' +
                    '<input class="input" id="voice-test-hint" type="text" maxlength="80" placeholder="選填一句你想說的話或情境（留空自動起頭）" aria-label="語音測試情境">' +
                    '<button class="line-mem-edit-btn is-save" type="button" data-act="test-voice-card">讓他發一則語音</button>' +
                    '<span>直接走該成員真實私訊設定生成，不改動真實關係或記憶。</span>' +
                    '<span id="voice-test-status" role="status"></span>' +
                  '</div>' +
                '</div>' +
              '</details>' +
              (phone?.testPanel?.() || '') +
              '<details class="line-test-group">' +
                '<summary class="line-test-group-head"><span>主動訊息測試</span><span class="line-test-group-tag">私訊・群聊</span></summary>' +
                '<div class="line-test-group-body">' +
                  '<div class="line-test-sub">' +
                    '<div class="line-pd-label">主動私訊</div>' +
                    (dmOnline ? '<div class="line-dm-test">' +
                      '<select class="line-mem-filter-select" id="dm-test-member" aria-label="測試私訊成員"' + dmBusy + '>' +
                        '<option value="">隨機成員</option>' +
                        MEMBER_IDS.map(function (id) { return '<option value="' + esc(id) + '">' + esc(MEMBERS[id].name) + '</option>'; }).join('') +
                      '</select>' +
                      '<button class="line-mem-edit-btn is-save" type="button" data-act="test-proactive-dm"' + dmBusy + '>15 秒後背景推播</button>' +
                      '<span>看到「已排程」即可鎖屏，不扣每日次數。</span>' +
                      '<span id="dm-test-status" role="status">' + (dmBusy ? '正在準備私訊…' : '') + '</span>' +
                    '</div>' : '<div class="line-pd-hint">需先於選單將主動私訊設為「他隨時能找你」才可推播。</div>') +
                    '<div class="line-dm-test line-dm-simulation">' +
                      '<button class="line-mem-edit-btn" type="button" data-act="simulate-initiative">免費模擬一次</button>' +
                      '<span>點名字看分數，不傳訊、不耗 AI 額度。</span>' +
                      '<div id="dm-simulation"></div>' +
                    '</div>' +
                  '</div>' +
                  '<div class="line-test-sub">' +
                    '<div class="line-pd-label">主動群聊</div>' +
                    '<div class="line-dm-test">' +
                      '<button class="line-mem-edit-btn" type="button" data-act="simulate-group">免費模擬一次</button>' +
                      '<button class="line-mem-edit-btn" type="button" data-act="test-proactive-group" aria-label="立即測試主動群聊" aria-describedby="group-test-status">前景立即測試</button>' +
                      '<button class="line-mem-edit-btn is-save" type="button" data-act="test-proactive-group-cloud" aria-label="15 秒後背景推播主動群聊" aria-describedby="group-test-status">15 秒後背景推播</button>' +
                      '<span>前景立刻開聊；背景排程 15 秒後推播，皆不扣次數。</span>' +
                      '<span id="group-test-status" role="status"></span>' +
                      '<span id="group-simulation" role="status"></span>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</details>' +
              '<details class="line-test-group"' + (burst.active ? ' open' : '') + '>' +
                '<summary class="line-test-group-head"><span>背景推播與鎖屏</span><span class="line-test-group-tag">' + (burst.active ? '執行中' : '穩定性・5 分鐘') + '</span></summary>' +
                '<div class="line-test-group-body">' +
                  '<div class="line-test-sub">' +
                    '<div class="line-pd-label">推播穩定性（5 則固定文字）</div>' +
                    '<div class="line-pd-hint">每 15 秒送 1 則，不呼叫 AI；看到「已排程」即可切出，約 75 秒後回來查看。</div>' +
                    '<div class="line-rel-pills">' +
                      '<button class="line-rel-pill" type="button" data-act="start-stability">開始測試</button>' +
                      '<button class="line-rel-pill" type="button" data-act="stop-stability" hidden>停止測試</button>' +
                      '<button class="line-rel-pill" type="button" data-act="refresh-stability">更新結果</button>' +
                    '</div>' +
                    '<div id="stability-summary" role="status"></div>' +
                    '<div id="stability-results"></div>' +
                  '</div>' +
                  '<div class="line-test-sub">' +
                    '<div class="line-pd-label">鎖屏自動測試（5 分鐘・呼叫 AI）</div>' +
                    '<div class="line-rel-pills">' +
                      (burst.active
                        ? '<button class="line-rel-pill is-on" type="button" data-act="stop-test-burst"' + burstBusy + '>停止 5 分鐘測試</button>'
                        : '<button class="line-rel-pill" type="button" data-act="start-test-burst"' + burstBusy + '>開始 5 分鐘測試（每分鐘 1 次）</button>') +
                    '</div>' +
                    '<div class="line-pd-hint">鎖屏或關閉網頁後每分鐘傳 1 則訊息到 Test，共 5 次自動停止。</div>' +
                    (burst.status ? '<div class="line-pd-hint" role="status">' + esc(burst.status) + '</div>' : '') +
                  '</div>' +
                '</div>' +
              '</details>' +
              '<details class="line-test-group">' +
                '<summary class="line-test-group-head"><span>通知診斷紀錄</span><span class="line-test-group-tag">最近 40 筆</span></summary>' +
                '<div class="line-test-group-body">' +
                  '<div class="line-pd-hint">排程測試後記錄 10 分鐘推播狀態，不含訊息內容。</div>' +
                  '<div class="line-pd-quick-actions">' +
                    '<button type="button" class="line-pd-mini-btn" data-act="refresh-test-log">重新讀取</button>' +
                    '<button type="button" class="line-pd-mini-btn" data-act="clear-test-log">清空診斷紀錄</button>' +
                  '</div>' +
                  '<div id="chat-test-log" role="region" aria-label="通知診斷紀錄" tabindex="0">讀取中…</div>' +
                '</div>' +
              '</details>' +
              '<div class="line-drawer-section">' +
                '<button class="line-settings-reset-btn line-settings-reset-btn--danger" type="button" data-act="reset-room">重設測試室紀錄</button>' +
              '</div>' +
            '</div>' +
          '</aside>';
      } else if (ui.menuOpen && room.isGroup) {
        sidebarHTML = renderGroupDrawerHTML(room, name);
      } else if (ui.menuOpen && !room.isGroup) {
        sidebarHTML = renderPersonalDrawerHTML(room, name, m);
      }

      const inputPlaceholder = '輸入訊息…';

      return '<main class="main chat-page line-chat-shell line-chat-shell--room" id="chat-main" data-room-id="' + esc(room.id) + '">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-list" aria-label="返回聊天列表">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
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
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>' +
            '</button>' +
            (phone?.trigger(room) || '') +
            '<button class="line-icon-btn" type="button" data-act="toggle-menu" aria-label="聊天室選單">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>' +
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
            '<button class="line-composer-btn" type="button" data-act="open-media-compose" data-kind="voice" aria-label="傳送語音訊息">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>' +
            '</button>' +
            '<button class="line-composer-btn" type="button" data-act="open-media-compose" data-kind="photo" aria-label="傳送照片卡片">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
            '</button>' +
            '<button class="line-composer-btn line-composer-ai' + (room.aiNote && String(room.aiNote.text || '').trim() ? ' has-ai-note' : '') + '" id="chat-director-btn" type="button" data-act="open-director-modal" data-mode="note" aria-label="告訴 AI 或插入過場">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="13" y2="13"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="line-composer-input-wrap">' +
            '<textarea class="line-composer-input" id="chat-input" rows="1" placeholder="' + esc(inputPlaceholder) + '"' +
              ' autocomplete="off" enterkeyhint="send" aria-label="訊息輸入框">' + esc(draft) + '</textarea>' +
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
          ? '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(charId) + '.relation" value="' + esc(isPresetRelation(rawRel) ? '' : rawRel) + '" placeholder="例：秘密交往、前任">'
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
        { key: 'public', label: '全員公開' },
        { key: 'secret', label: '保密（只有兩人知道）' },
        { key: 'custom', label: '指定團員' }
      ];
      const customHTML = vis === 'custom'
        ? '<div class="line-mem-who-picker line-rel-known-picker">' +
            '<span class="line-mem-who-label">誰知道：</span>' +
            MEMBER_IDS.filter(function (id) { return id !== charId; }).map(function (oid) {
              const on = known.indexOf(oid) >= 0;
              return '<button class="line-mem-who-opt ' + esc(deps.whoTagClass(oid)) + (on ? ' is-on' : '') + '" type="button" data-act="toggle-rel-known" data-id="' + esc(charId) + '" data-member="' + esc(oid) + '">' + esc(memberDisplayName(oid)) + '</button>';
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
                  '<label class="line-drawer-action-btn" style="text-align:center;cursor:pointer;">更換頭像<input type="file" accept="image/*" data-group-upload="' + esc(room.id) + '" hidden></label>' +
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
                '</div>' +
                chevronSvg +
              '</button>' +
            '</div>' +
            '<div class="line-pd-divider"></div>' +
            '<div class="line-drawer-actions">' +
              '<button class="line-drawer-action-btn" type="button" data-act="refresh-api">重新讀取主線 AI 設定</button>' +
            '</div>' +
          '</div>' +
        '</aside>';
    }

    function renderMemberProactivePrefsHTML(charId) {
      const prefs = getMemberProactivePrefs(charId);
      const allowRomance = isMemberRomanceActive(charId);
      const slidersHTML = initiative.STYLES.map(function (st) {
        const val = prefs.styles && typeof prefs.styles[st.key] === 'number' ? prefs.styles[st.key] : 3;
        const locked = Boolean(st.romanceOnly && !allowRomance);
        const valLabel = locked ? '關係未開放' : initiative.styleValueLabel(val);
        return '<div class="line-dm-slider-row' + (locked ? ' is-locked' : '') + '">' +
          '<div class="line-dm-slider-head">' +
            '<span class="line-dm-slider-name">' + esc(st.label) + '</span>' +
            '<span class="line-dm-slider-val" data-proactive-slider-val="' + esc(charId + '.' + st.key) + '">' + esc(valLabel) + '</span>' +
          '</div>' +
          '<input class="line-dm-slider" type="range" min="0" max="5" step="1" value="' + val + '" data-proactive-slider="' + esc(charId + '.' + st.key) + '" aria-label="' + esc(st.label) + '"' + (locked ? ' disabled' : '') + '>' +
        '</div>';
      }).join('');

      return '<div class="line-dm-member-prefs">' +
        '<div class="line-drawer-section">' +
          '<div class="line-pd-label">主動程度</div>' +
          '<div class="line-rel-pills">' +
            initiative.LEVELS.map(function (lvl) {
              const on = prefs.level === lvl.key;
              return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="set-proactive-level" data-id="' + esc(charId) + '" data-val="' + esc(lvl.key) + '">' + esc(lvl.label) + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="line-drawer-section">' +
          '<div class="line-pd-label">偏好的互動方式</div>' +
          '<div class="line-dm-sliders">' + slidersHTML + '</div>' +
        '</div>' +
        '<div class="line-drawer-section">' +
          '<div class="line-pd-label">偏好的聯絡時段</div>' +
          '<div class="line-rel-pills">' +
            initiative.TIME_WINDOWS.map(function (win) {
              const on = Array.isArray(prefs.times) && prefs.times.indexOf(win.key) >= 0;
              return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="toggle-proactive-time" data-id="' + esc(charId) + '" data-time="' + esc(win.key) + '">' + esc(win.label) + ' ' + esc(win.range) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="line-pd-hint">可複選，留空不限。偏好時段仍依作息判斷。</div>' +
        '</div>' +
        '<div class="line-drawer-section">' +
          '<label class="line-pd-label">特別偏好（選填）</label>' +
          '<textarea class="line-drawer-textarea" rows="2" maxlength="200" data-proactive-note="' + esc(charId) + '" placeholder="例：半夜分享靈感、主動聊創作">' + esc(prefs.note || '') + '</textarea>' +
        '</div>' +
        '<div class="line-dm-pref-footer">' +
          '<button class="line-mem-edit-btn" type="button" data-act="reset-proactive-member" data-id="' + esc(charId) + '">恢復角色預設</button>' +
        '</div>' +
      '</div>';
    }

    function renderPersonalDrawerHTML(room, name, m) {
      const rel = (getPlayerProfile().relations && getPlayerProfile().relations[room.id]) || defaultMemberRelation();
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
                '<input class="line-drawer-input" type="text" data-profile-rel="' + esc(room.id) + '.nickname" value="' + esc(rel.nickname || '') + '" placeholder="預設使用個人檔案姓名">' +
              '</div>' +
              '<div class="line-drawer-section">' +
                '<label class="line-pd-label">聊天室補充設定（選填）</label>' +
                '<textarea class="line-drawer-textarea" rows="3" data-profile-rel="' + esc(room.id) + '.note" placeholder="例：目前秘密交往中、最近剛一起去吃宵夜…">' + esc(rel.note || '') + '</textarea>' +
              '</div>' +
            '</div>' +
          '</aside>';
      }

      if (page === 'proactive') {
        return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
          '<aside class="line-drawer" aria-label="主動訊息偏好">' +
            '<div class="line-drawer-head">' +
              '<div class="line-drawer-head-left">' +
                backBtn +
                '<div class="line-drawer-name">' + esc(name) + '｜主動訊息偏好</div>' +
              '</div>' +
              closeBtn +
            '</div>' +
            '<div class="line-drawer-body">' +
              (nextProactiveTime() > 0 ? '' : '<div class="line-pd-hint">主動私訊已關閉，偏好將保留至開啟後生效。</div>') +
              renderMemberProactivePrefsHTML(room.id) +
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

      const cameraBadgeSvg = '<span class="line-drawer-avatar-badge" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>' +
          '<circle cx="12" cy="13" r="4"/>' +
        '</svg>' +
      '</span>';

      return '<div class="line-drawer-backdrop" data-act="close-menu"></div>' +
        '<aside class="line-drawer" aria-label="聊天室選單">' +
          '<div class="line-drawer-head">' +
            '<div class="line-drawer-member">' +
              '<label class="line-drawer-avatar-edit" aria-label="更換' + esc(name) + '的頭像">' +
                avatarHTML(room.id, 'line-room-avatar') +
                cameraBadgeSvg +
                '<input type="file" accept="image/*" data-member-upload="' + esc(room.id) + '" hidden>' +
              '</label>' +
              '<div>' +
                '<div class="line-drawer-name">' + esc(name) + '</div>' +
                '<div class="line-drawer-sub">個性與打字習慣沿用主線角色卡</div>' +
                (rel.avatar ? '<button class="line-drawer-avatar-reset" type="button" data-act="reset-member-avatar" data-id="' + esc(room.id) + '">恢復預設頭像</button>' : '') +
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
              '<button class="line-drawer-menu-row" type="button" data-act="drawer-page" data-page="proactive">' +
                '<div class="line-drawer-menu-main">' +
                  '<div class="line-drawer-menu-title">主動訊息偏好</div>' +
                  '<div class="line-drawer-menu-sub">' + esc(proactivePrefsSummary(room.id)) + '</div>' +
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
                '</div>' +
                chevronSvg +
              '</button>' +
            '</div>' +
            '<div class="line-pd-divider"></div>' +
            '<div class="line-drawer-actions">' +
              '<button class="line-drawer-action-btn" type="button" data-act="refresh-api">重新讀取主線 AI 設定</button>' +
            '</div>' +
          '</div>' +
        '</aside>';
    }


    /* 只更新訊息列表與提醒條，不重建輸入框，連傳訊息或打字時不會掉焦點 */
    function updateRoomSurface(shouldScroll) {
      if (!ui.activeRoomId) {
        deps.render(false);
        return;
      }
      const room = getRooms().find(function (r) { return r.id === ui.activeRoomId; });
      const msgList = document.getElementById('chat-msg-list');
      const mainEl = document.getElementById('chat-main');
      if (!room || !msgList || !mainEl || mainEl.dataset.roomId !== room.id) {
        deps.render(shouldScroll);
        return;
      }
      msgList.innerHTML = renderMessagesInnerHTML(room);
      deps.updateChatControls();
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


    const phone = window.MaydayChatCall?.createViews?.({ MEMBERS, ui, esc, memberDisplayName, highlightMatchHTML });

    return {
      stickers,
      scrollRoomToBottom,
      esc,
      memberDisplayName,
      avatarHTML,
      groupAvatarHTML,
      renderApiStatusBar,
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
      updateRoomOverlays,
      updateRoomSearchView,
      renderRoom,
      renderMessagesInnerHTML,
      renderRelationEditorFieldsHTML,
      renderMemberProactivePrefsHTML,
      updateRoomSurface
    };
  }

  return { create };
})();
