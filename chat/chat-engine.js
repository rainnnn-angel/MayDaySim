// 獨立聊天室背景大腦：負責訊息收發、已讀與打字節奏、泡泡播放、群聊接話、主動私訊／群聊排程與新訊息橫幅通知。
window.MaydayChatEngine = (function () {
  function create(deps) {
    const PROACTIVE_DM_KEY = deps.proactiveDmKey || 'mayday_sim_chat_proactive_dm_v1';
    const PROACTIVE_GROUP_KEY = deps.proactiveGroupKey || 'mayday_sim_chat_proactive_group_v1';
    const ATTEMPTS_KEY = deps.attemptsKey || 'mayday_sim_chat_proactive_attempts_v1';
    const RECONNECT_KEY = 'mayday_sim_chat_reconnect_v1';
    const RECONNECT_AWAY_MIN_MS = 4 * 60 * 60 * 1000;
    const RECONNECT_COOLDOWN_MS = 2 * 60 * 60 * 1000;
    const initiative = deps.initiative;
    const MAX_GROUP_START_BUBBLES = deps.maxGroupStartBubbles;
    const DEBOUNCE_MS = deps.debounceMs;
    const ACTIVE_IDLE_TIMEOUT_MS = deps.activeIdleTimeoutMs;
    const MEMBERS = deps.members;
    const DEFAULT_TEXTING = deps.defaultTexting;
    const DEFAULT_ROOMS = deps.defaultRooms;
    const GROUP_ROOM_ID = deps.groupRoomId;
    const MEMBER_IDS = deps.memberIds;
    const apiState = deps.apiState;
    const ui = deps.ui;
    const showCalendarToast = deps.showCalendarToast;
    const cloneData = deps.cloneData;
    const saveRooms = deps.saveRooms;
    const isProfileReady = deps.isProfileReady;
    const loadApiSettings = deps.loadApiSettings;
    const loadChatProfiles = deps.loadChatProfiles;
    const randomBetween = deps.randomBetween;
    const isRealTs = deps.isRealTs;
    const formatTimeOf = deps.formatTimeOf;
    const getTaipeiParts = deps.getTaipeiParts;
    const startOfLocalDay = deps.startOfLocalDay;
    const applyMemberStatusUpdate = deps.applyMemberStatusUpdate;
    const getCurrentBandActivity = deps.getCurrentBandActivity;
    const getMemberLiveStatus = deps.getMemberLiveStatus;
    const getProactiveConfig = deps.getProactiveConfig;
    const getMemberProactivePrefs = deps.getMemberProactivePrefs;
    const getRoomMemory = deps.getRoomMemory;
    const saveChatMemory = deps.saveChatMemory;
    const recordSpokenMemoryHits = deps.recordSpokenMemoryHits || function () { return false; };
    const getChatDayKey = deps.getChatDayKey;
    const maybeTriggerAutoMemory = deps.maybeTriggerAutoMemory;
    const getEventDateRange = deps.getEventDateRange;
    const isCalendarEventVisibleTo = deps.isCalendarEventVisibleTo;
    const applyCalendarAddFromChat = deps.applyCalendarAddFromChat;
    const getBirthdaysForDate = deps.getBirthdaysForDate;
    const isMemberRomanceActive = deps.isMemberRomanceActive;
    const buildChatMessages = deps.buildChatMessages;
    const parseChatResponse = deps.parseChatResponse;
    const buildGroupMessages = deps.buildGroupMessages;
    const parseGroupChatResponse = deps.parseGroupChatResponse;
    const esc = deps.esc;
    const memberDisplayName = deps.memberDisplayName;
    const avatarHTML = deps.avatarHTML;
    const trimQuoteSnippet = deps.trimQuoteSnippet;
    const renderListResultsHTML = deps.renderListResultsHTML;
    const buildRelationSuggestion = deps.buildRelationSuggestion;
    const showRelationSuggestion = deps.showRelationSuggestion;
    const updateRoomSurface = deps.updateRoomSurface;
    const updateRoomOverlays = deps.updateRoomOverlays || function () { updateRoomSurface(false); };
    const getPlayerProfile = deps.getPlayerProfile;
    const getCalendarEvents = deps.getCalendarEvents;
    const getRooms = deps.getRooms;
    const getConnection = deps.getConnection;
    const isChatOpen = deps.isChatOpen || function () { return true; };
    const canShowDmNotification = deps.canShowDmNotification || function () { return true; };
    const hasRecentCloudPull = deps.hasRecentCloudPull || function () { return false; };
    const onPlayerSentMessage = deps.onPlayerSentMessage || function () {};
    const getBgPush = deps.getBgPush || function () { return null; };
    const groupDisplayTitle = deps.groupDisplayTitle || function () { return '五月天群組'; };

    const GROUP_PRIVATE_DM_COOLDOWN_MS = 10 * 60 * 1000;
    let lastGroupPrivateDmAt = 0;
    let dmNotifyTimer = null;
    let dmNotifyFadeTimer = null;
    let groupPrivateDmTimer = null;
    let groupPrivateDmSecondTimer = null;
    let automaticGroupDm = false;
    let reconnectRunning = false;

    function readReconnectState() {
      try {
        const raw = window.localStorage ? localStorage.getItem(RECONNECT_KEY) : '';
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
          return {
            enabled: parsed.enabled === true,
            groupEnabled: parsed.groupEnabled === true,
            lastMode: parsed.lastMode === 'reconnect' ? 'reconnect' : 'full',
            lastSeenAt: Number(parsed.lastSeenAt) || 0,
            lastCatchupAt: Number(parsed.lastCatchupAt) || 0,
            groupLastCatchupAt: Number(parsed.groupLastCatchupAt) || 0,
            callbacks: (parsed.callbacks && typeof parsed.callbacks === 'object' && !Array.isArray(parsed.callbacks)) ? parsed.callbacks : {},
            greetings: (parsed.greetings && typeof parsed.greetings === 'object' && !Array.isArray(parsed.greetings)) ? parsed.greetings : {}
          };
        }
      } catch (e) { /* ignore */ }
      return { enabled: false, groupEnabled: false, lastMode: 'full', lastSeenAt: 0, lastCatchupAt: 0, groupLastCatchupAt: 0, callbacks: {}, greetings: {} };
    }

    function saveReconnectState(st) {
      return deps.savePart(RECONNECT_KEY, st);
    }

    function isReconnectEnabled() {
      return readReconnectState().enabled === true;
    }

    function setReconnectEnabled(on) {
      const st = readReconnectState();
      st.enabled = Boolean(on);
      if (st.enabled && !st.lastSeenAt) st.lastSeenAt = Date.now();
      saveReconnectState(st);
    }

    function getProactiveDmMode() {
      if (nextProactiveTime() > 0) return 'full';
      if (isReconnectEnabled()) return 'reconnect';
      return 'off';
    }

    function setProactiveDmMode(mode) {
      const st = readReconnectState();
      if (mode === 'full') {
        st.enabled = true;
        st.lastMode = 'full';
        if (!st.lastSeenAt) st.lastSeenAt = Date.now();
        saveReconnectState(st);
        setProactiveDm(true);
      } else if (mode === 'reconnect') {
        st.enabled = true;
        st.lastMode = 'reconnect';
        if (!st.lastSeenAt) st.lastSeenAt = Date.now();
        saveReconnectState(st);
        setProactiveDm(false);
      } else {
        st.enabled = false;
        saveReconnectState(st);
        setProactiveDm(false);
      }
    }

    function toggleProactiveDmSwitch() {
      if (getProactiveDmMode() !== 'off') {
        setProactiveDmMode('off');
      } else {
        const st = readReconnectState();
        setProactiveDmMode(st.lastMode === 'reconnect' ? 'reconnect' : 'full');
      }
    }

    function getProactiveGroupMode() {
      if (groupConfig().enabled) return 'full';
      if (readReconnectState().groupEnabled) return 'reconnect';
      return 'off';
    }

    function setProactiveGroupMode(mode) {
      const st = readReconnectState();
      const cfg = groupConfig();
      groupError = '';
      if (mode === 'full') {
        st.groupEnabled = true;
        if (!st.lastSeenAt) st.lastSeenAt = Date.now();
        saveReconnectState(st);
        cfg.enabled = true;
        cfg.next = Date.now() + initiative.groupCheck;
        saveGroupConfig(cfg);
      } else if (mode === 'reconnect') {
        st.groupEnabled = true;
        if (!st.lastSeenAt) st.lastSeenAt = Date.now();
        saveReconnectState(st);
        cfg.enabled = false;
        cfg.next = 0;
        stopAutoGroup();
        saveGroupConfig(cfg);
      } else {
        st.groupEnabled = false;
        saveReconnectState(st);
        cfg.enabled = false;
        cfg.next = 0;
        stopAutoGroup();
        saveGroupConfig(cfg);
      }
    }

    function touchReconnectSeen(nowTs) {
      if (deps.chatPaused()) return;
      const st = readReconnectState();
      st.lastSeenAt = nowTs || Date.now();
      deps.savePart(RECONNECT_KEY, st, false);
    }

    const ROMANCE_GREETING_CHANCE = {
      char_ashin:   { goodnight: 0.65, goodmorning: 0.55 },
      char_ming:    { goodnight: 0.45, goodmorning: 0.40 },
      char_monster: { goodnight: 0.40, goodmorning: 0.30 },
      char_stone:   { goodnight: 0.22, goodmorning: 0.20 },
      char_masa:    { goodnight: 0.18, goodmorning: 0.15 }
    };

    function schedulePendingCallback(roomId, cb) {
      if (!roomId || !MEMBERS[roomId] || !cb) return;
      const now = Date.now();
      const reason = String(cb.reason || '忙完回來找你聊').trim().slice(0, 40);
      const isBeforeSleep = cb.kind === 'before_sleep' || cb.allowWhileSleeping === true || /睡(?:覺)?前|要睡|去睡/.test(reason);
      let mins = Math.max(15, Math.min(90, Math.round(Number(cb.minutes) || 25)));
      if (isBeforeSleep) {
        const rhythm = getCurrentRhythm(roomId, new Date(now));
        const tp = getTaipeiParts(now);
        if (rhythm && rhythm.state === 'active' && typeof rhythm.end === 'number') {
          let hoursUntilWindDown = rhythm.end - tp.hourFloat;
          if (hoursUntilWindDown < -12) hoursUntilWindDown += 24;
          if (hoursUntilWindDown > 0.25 && hoursUntilWindDown <= 4.5) {
            mins = Math.max(15, Math.round(hoursUntilWindDown * 60) + randomBetween(0, 12));
          }
        } else if (rhythm && rhythm.state === 'winding_down') {
          mins = randomBetween(15, 25);
        }
      }
      const dueAt = now + mins * 60000;
      const st = readReconnectState();
      st.callbacks[roomId] = {
        dueAt: dueAt,
        expiresAt: dueAt + 24 * 60 * 60 * 1000,
        reason: reason,
        kind: isBeforeSleep ? 'before_sleep' : 'general',
        allowWhileSleeping: isBeforeSleep,
        createdAt: now
      };
      saveReconnectState(st);
    }

    function getPendingCallbackForRoom(roomId) {
      if (!roomId) return null;
      const st = readReconnectState();
      const cb = st.callbacks && st.callbacks[roomId];
      if (!cb || Date.now() > (Number(cb.expiresAt) || 0)) return null;
      return cb;
    }

    function clearPendingCallback(roomId) {
      if (!roomId) return;
      const st = readReconnectState();
      if (st.callbacks && st.callbacks[roomId]) {
        delete st.callbacks[roomId];
        saveReconnectState(st);
      }
    }

    function findDueCallback(now, ignoreSleeping) {
      const st = readReconnectState();
      const cbs = st.callbacks || {};
      const rooms = getRooms();
      let dirty = false;
      let hit = null;
      for (const roomId of Object.keys(cbs)) {
        const cb = cbs[roomId];
        if (!cb || now > (Number(cb.expiresAt) || 0)) {
          delete cbs[roomId];
          dirty = true;
          continue;
        }
        if (hit || now < (Number(cb.dueAt) || 0)) continue;
        const room = rooms.find(function (r) { return r && !r.isGroup && r.id === roomId; });
        if (!room || dmBlockReason(room)) continue;
        const canWakeForPromise = Boolean(ignoreSleeping || cb.allowWhileSleeping || (now - (Number(cb.dueAt) || 0)) <= 45 * 60000);
        if (!canWakeForPromise) {
          const live = getMemberLiveStatus(roomId, now);
          if (live && (live.state === 'sleeping' || (live.rhythm && live.rhythm.state === 'sleeping'))) continue;
        }
        hit = { room: room, cb: cb };
      }
      if (dirty) saveReconnectState(st);
      return hit;
    }

    function findRomanceGreeting(now) {
      const st = readReconnectState();
      const greetings = st.greetings || {};
      const dayKey = getChatDayKey(now);
      const rooms = getRooms().filter(function (r) { return r && !r.isGroup && !r.isTest && MEMBERS[r.id]; });
      for (let i = 0; i < rooms.length; i++) {
        const room = rooms[i];
        const rel = getMemberRelation(room.id);
        const relStr = (rel && rel.relation) || '';
        if (relStr !== '交往中' && relStr !== '曖昧中') continue;
        const prefs = getMemberProactivePrefs(room.id);
        if (prefs && prefs.level === 'off') continue;
        if (dmBlockReason(room)) continue;
        const ev = evaluateDm(room, now);
        if (ev.blocked) continue;
        const live = getMemberLiveStatus(room.id, now);
        const rState = live && live.rhythm ? live.rhythm.state : '';
        let gKind = '';
        if (rState === 'winding_down' || (live && live.state === 'winding_down')) gKind = 'goodnight';
        else if (rState === 'waking') gKind = 'goodmorning';
        if (!gKind) continue;
        const gKey = dayKey + ':' + room.id + ':' + gKind;
        if (greetings[gKey]) continue;
        const lastTs = getLastConversationTs(room);
        if (gKind === 'goodmorning' && lastTs && (now - lastTs) < 2 * 60 * 60000) continue;
        if (gKind === 'goodnight' && lastTs && (now - lastTs) < 3 * 60 * 60000) {
          const recentText = (room.messages || []).slice(-6).map(function (m) { return (m && m.text) || ''; }).join(' ');
          if (/晚安|去睡|先睡|睡了|早點睡/.test(recentText)) continue;
        }
        const table = ROMANCE_GREETING_CHANCE[room.id] || { goodnight: 0.3, goodmorning: 0.25 };
        const baseChance = gKind === 'goodnight' ? table.goodnight : table.goodmorning;
        const chance = relStr === '交往中' ? baseChance : (baseChance * 0.35);
        if (Math.random() < chance) {
          return { room: room, kind: gKind, key: gKey };
        }
      }
      return null;
    }

    function markRomanceGreetingSent(gKey) {
      if (!gKey) return;
      const st = readReconnectState();
      const map = st.greetings || {};
      map[gKey] = Date.now();
      const keys = Object.keys(map);
      if (keys.length > 30) {
        keys.sort(function (a, b) { return (map[a] || 0) - (map[b] || 0); }).slice(0, keys.length - 20).forEach(function (k) { delete map[k]; });
      }
      st.greetings = map;
      saveReconnectState(st);
    }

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
        const offset = dy <= 0 ? dy : (18 * dy) / (dy + 60);
        banner.style.transform = 'translateY(' + offset.toFixed(2) + 'px)';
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

    function showDmNotification(senderId, previewText, holiday = false) {
      if (!senderId || !MEMBERS[senderId]) return;
      if (!holiday && !canShowDmNotification()) return;
      dismissDmNotification(true);
      const notifyHost = document.body || document.getElementById('app');
      if (!notifyHost) return;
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
      notifyHost.appendChild(banner);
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
      const totalUnread = getRooms().reduce(function (sum, r) {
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

    function pushIncomingDmBubble(senderId, text, showBanner, proactive, customTs) {
      const dmRoom = getRooms().find(function (r) { return !r.isGroup && r.id === senderId; });
      if (!dmRoom || !text || roomsChangedElsewhere) return;
      const msgTs = (typeof customTs === 'number' && Number.isFinite(customTs) && customTs > 0) ? customTs : Date.now();
      const msgText = formatTimeOf(new Date(msgTs));
      const bubble = { from: 'them', text: text, time: msgText, ts: msgTs };
      if (proactive) bubble.proactive = true;
      dmRoom.messages.push(bubble);
      dmRoom.preview = text;
      dmRoom.time = msgText;
      dmRoom.lastActivityAt = Math.max(Number(dmRoom.lastActivityAt) || 0, msgTs);
      const viewingThisDm = isChatOpen() && (ui.view === 'room' && ui.activeRoomId === senderId);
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

    function triggerPostCallMessage(roomId, meta) {
      if (!roomId || !MEMBERS[roomId] || roomsChangedElsewhere || !canWriteChat()) return;
      const room = getRooms().find(function (r) { return r && !r.isGroup && !r.isTest && r.id === roomId; });
      if (!room) return;
      loadApiSettings();
      if (!isProfileReady(apiState.active)) return;
      const endedBy = (meta && meta.endedBy === 'them') ? 'them' : 'me';
      const flow = getFlow(roomId);
      const startSeq = flow.turnSeq;
      setTimeout(async function () {
        if (roomsChangedElsewhere || !canWriteChat()) return;
        if (flow.turnSeq !== startSeq || flow.sending || flow.typing) return;
        if (String((ui.drafts && ui.drafts[roomId]) || '').trim()) return;
        if (typeof deps.isCallBusy === 'function' && deps.isCallBusy()) return;
        const viewingRoom = isChatOpen() && ui.view === 'room' && ui.activeRoomId === roomId;
        flow.typing = true;
        if (viewingRoom) updateRoomSurface(false);
        const trace = window.MaydayDiagnostics.begin('chat', memberDisplayName(roomId) + ' · 掛斷後私訊', {
          info: { 模式: '掛斷後私訊', 聊天室: memberDisplayName(roomId), 掛斷方: endedBy === 'them' ? '成員' : '玩家' }
        });
        trace.hide(apiState.active?.apiKey);
        trace.content('告訴 AI', room.aiNote?.text);
        try {
          const hint = endedBy === 'them'
            ? '【剛掛斷電話的收尾私訊】剛才是你主動掛斷上一筆語音通話。請順著最後道別的餘韻，自然補傳 1 則簡短私訊（像一句「晚安」、叮嚀早點睡，或補一句剛忘記講的小事）。只傳 1 則短訊。'
            : '【剛掛斷電話的收尾私訊】剛才是「玩家」主動按掛斷結束上一筆語音通話。請照最後幾句話的氣氛自然回 1 則簡短私訊：若兩人剛說好晚安或道別，就輕鬆回一句「晚安」或叮嚀；若你剛才在逗對方、講了曖昧或讓對方害羞的話，對方沒道別就直接掛掉，就順著那股情緒笑著接一句（像「喂怎麼直接掛了」「哎呀害羞了喔」）。只傳 1 則短訊。';
          const promptMsgs = buildChatMessages(room, true, {
            manual: true,
            callbackHint: hint
          }, trace);
          const res = await getConnection().callLLM(promptMsgs, null, null, apiState.active, null, trace);
          const parsed = parseChatResponse((res && res.content) || '', roomId, true);
          trace.step('辨識訊息', { 氣泡數: parsed.bubbles.length, 不回覆: !!parsed.noReply });
          const firstBubble = (!parsed.noReply && Array.isArray(parsed.bubbles))
            ? parsed.bubbles.find(function (b) { return b && String(b.text || '').trim(); })
            : null;
          flow.typing = false;
          if (flow.turnSeq !== startSeq || roomsChangedElsewhere || (typeof deps.isCallBusy === 'function' && deps.isCallBusy())) {
            trace.finish('已取消或條件已變更', 'cancel');
            if (isChatOpen() && ui.view === 'room' && ui.activeRoomId === roomId) updateRoomSurface(false);
            return;
          }
          if (firstBubble) {
            trace.finish('已收到掛斷後私訊');
            pushIncomingDmBubble(roomId, String(firstBubble.text).trim(), true, false);
          } else {
            trace.finish('未發送訊息');
            if (isChatOpen() && ui.view === 'room' && ui.activeRoomId === roomId) updateRoomSurface(false);
          }
        } catch (e) {
          trace.fail(e);
          flow.typing = false;
          if (isChatOpen() && ui.view === 'room' && ui.activeRoomId === roomId) updateRoomSurface(false);
        }
      }, 2400);
    }

    // 群聊轉私訊沿用主動私訊額度。只忽略本人剛在這段群聊說過話的間隔。
    function reserveGroupDm(senderId, seq) {
      const now = Date.now();
      const room = getRooms().find(r => r.id === senderId);
      if (!room || !nextProactiveTime() || !groupConfig(now).enabled || !onGroupSurface() ||
          proactiveError || proactiveRequest || getFlow(GROUP_ROOM_ID).turnSeq !== seq ||
          getCurrentBandActivity(now) || evaluateDm(room, now, null, true).blocked) return false;
      const attempts = readProactiveAttempts(now);
      const limit = getProactiveConfig().dailyLimit;
      const quota = initiative.getPeriodQuota(limit, getTaipeiParts(now).hours);
      const used = attempts.filter(a => getChatDayKey(a.ts) === getChatDayKey(now)).length;
      if (used >= limit || (quota && used >= quota.cap) ||
          initiative.nextAllowed(attempts.map(a => a.ts), now) > now) return false;
      const entry = { ts: now, id: senderId, romance: isMemberRomanceActive(senderId), priority: isMemberPriorityProactive(senderId) };
      try {
        localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts.concat(entry).slice(-40)));
        return true;
      } catch (e) { return false; }
    }

    function cancelAutomaticGroupDm() {
      if (!automaticGroupDm) return;
      clearTimeout(groupPrivateDmTimer);
      clearTimeout(groupPrivateDmSecondTimer);
      groupPrivateDmTimer = null;
      groupPrivateDmSecondTimer = null;
      automaticGroupDm = false;
    }

    function scheduleGroupPrivateDm(payload, autoSeq = null) {
      if (!payload || !payload.senderId || !Array.isArray(payload.messages) || !payload.messages.length) return;
      if (Date.now() - lastGroupPrivateDmAt < GROUP_PRIVATE_DM_COOLDOWN_MS) return;
      if (groupPrivateDmTimer) { clearTimeout(groupPrivateDmTimer); groupPrivateDmTimer = null; }
      if (groupPrivateDmSecondTimer) { clearTimeout(groupPrivateDmSecondTimer); groupPrivateDmSecondTimer = null; }
      const senderId = payload.senderId;
      const automatic = autoSeq !== null;
      automaticGroupDm = automatic;
      const msgs = payload.messages.slice(0, 2);
      const delayMs = randomBetween(4000, 7500);
      groupPrivateDmTimer = setTimeout(function () {
        groupPrivateDmTimer = null;
        automaticGroupDm = false;
        if (automatic && !reserveGroupDm(senderId, autoSeq)) return;
        lastGroupPrivateDmAt = Date.now();
        pushIncomingDmBubble(senderId, msgs[0], true, automatic);
        if (msgs[1]) {
          automaticGroupDm = automatic;
          groupPrivateDmSecondTimer = setTimeout(function () {
            groupPrivateDmSecondTimer = null;
            automaticGroupDm = false;
            if (automatic && (!onGroupSurface() || !nextProactiveTime() || !groupConfig().enabled ||
                getFlow(GROUP_ROOM_ID).turnSeq !== autoSeq || ui.drafts[senderId])) return;
            pushIncomingDmBubble(senderId, msgs[1], false, automatic);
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
      cancelAutomaticGroupDm();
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

    const busyReleaseMap = {};

    function syncBusyRelease(charId, live, now) {
      if (!charId || !live || !initiative || typeof initiative.isBusyStatus !== 'function') return null;
      const entry = busyReleaseMap[charId] || (busyReleaseMap[charId] = { wasBusy: false, busyLabel: '', released: null });
      const busy = initiative.isBusyStatus(live);
      if (busy) {
        entry.wasBusy = true;
        entry.busyLabel = (live.bandActivity && live.bandActivity.state === 'busy' && live.bandActivity.label) || live.label || '';
        entry.released = null;
        return null;
      }
      if (entry.wasBusy && entry.busyLabel) {
        const sleeping = live.state === 'sleeping' || live.rhythm?.state === 'sleeping';
        entry.released = sleeping ? null : { label: entry.busyLabel, endedAt: now };
        entry.wasBusy = false;
        entry.busyLabel = '';
      }
      if (entry.released && (now - entry.released.endedAt > initiative.BUSY_RELEASE_WINDOW_MS || live.state === 'sleeping' || live.rhythm?.state === 'sleeping')) {
        entry.released = null;
      }
      if (!entry.released && live.state !== 'sleeping' && live.rhythm?.state !== 'sleeping' && window.MaydayChatRealWorld) {
        const rwRel = window.MaydayChatRealWorld.getRecentBusyRelease(charId, now);
        if (rwRel) return rwRel;
      }
      return entry.released;
    }

    function syncAllBusyReleases(now) {
      const ts = now || Date.now();
      MEMBER_IDS.forEach(function (id) {
        syncBusyRelease(id, getMemberLiveStatus(id, ts), ts);
      });
    }

    function getBusyReleaseForMember(charId) {
      const entry = busyReleaseMap[charId];
      if (!entry || !entry.released) return null;
      if (Date.now() - entry.released.endedAt > initiative.BUSY_RELEASE_WINDOW_MS) return null;
      return entry.released;
    }

    function clearBusyRelease(charId) {
      if (busyReleaseMap[charId]) busyReleaseMap[charId].released = null;
    }

    function readProactiveAttempts(now) {
      try {
        const saved = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '[]');
        if (!Array.isArray(saved)) return [];
        const todayKey = getChatDayKey(now);
        return saved.map(function (item) {
          if (typeof item === 'number' && Number.isFinite(item)) return { ts: item, id: '', romance: null, priority: null };
          if (item && typeof item === 'object' && Number.isFinite(Number(item.ts))) {
            return {
              ts: Number(item.ts),
              id: String(item.id || ''),
              romance: typeof item.romance === 'boolean' ? item.romance : null,
              priority: typeof item.priority === 'boolean' ? item.priority : null
            };
          }
          return null;
        }).filter(item => item && (item.ts > now - 3600000 || getChatDayKey(item.ts) === todayKey)).slice(-40);
      } catch (e) {
        return [];
      }
    }

    function recordProactiveAttempt(charId, ts) {
      if (!charId || !MEMBERS[charId]) return false;
      const at = (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) ? ts : Date.now();
      const now = Date.now();
      const attempts = readProactiveAttempts(now);
      if (attempts.some(function (a) { return a.id === charId && Math.abs(a.ts - at) < 5000; })) return false;
      const entry = {
        ts: at,
        id: charId,
        romance: isMemberRomanceActive(charId),
        priority: isMemberPriorityProactive(charId)
      };
      try {
        const next = attempts.concat(entry).sort(function (a, b) { return a.ts - b.ts; }).slice(-40);
        localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(next));
        return true;
      } catch (e) {
        return false;
      }
    }

    function getTodayProactiveAttempts(now) {
      const todayKey = getChatDayKey(now);
      return readProactiveAttempts(now).filter(item => getChatDayKey(item.ts) === todayKey);
    }

    function isMemberPriorityProactive(charId) {
      const rel = (getPlayerProfile().relations[charId] && getPlayerProfile().relations[charId].relation) || '';
      return initiative.isPriorityMember(rel, getMemberProactivePrefs(charId));
    }

    function getTodayProactiveStats(now) {
      const list = getTodayProactiveAttempts(now);
      return {
        total: list.length,
        nonPriority: list.filter(item => item.priority === false || (item.priority === null && item.romance === false)).length
      };
    }

    function parseEventTimeMinutes(rawTime) {
      const s = String(rawTime || '').trim();
      if (!s) return null;
      const m24 = s.match(/(\d{1,2})\s*[:：]\s*(\d{1,2})/);
      if (m24) {
        let h = Number(m24[1]);
        const min = Number(m24[2]);
        if (/下午|晚上|晚間|pm/i.test(s) && h < 12) h += 12;
        if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return h * 60 + min;
      }
      const mZh = s.match(/(上午|早上|清晨|中午|下午|傍晚|晚上|深夜)?\s*(\d{1,2})\s*[點時](?:\s*(\d{1,2})\s*分?|半)?/);
      if (mZh) {
        let h = Number(mZh[2]);
        const min = /半/.test(mZh[0]) ? 30 : (mZh[3] ? Number(mZh[3]) : 0);
        const period = mZh[1] || '';
        if ((period === '下午' || period === '傍晚' || period === '晚上') && h < 12) h += 12;
        if (period === '中午' && h < 11) h += 12;
        if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return h * 60 + min;
      }
      return null;
    }

    function getCalendarBoostForMember(charId, nowMs) {
      const ts = nowMs || Date.now();
      const d = new Date(ts);
      const todayStart = startOfLocalDay(ts);
      const nowMin = d.getHours() * 60 + d.getMinutes();
      const nowHHMM = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      let best = null;
      function consider(cand) {
        if (!cand || !(cand.points > 0)) return;
        if (!best || cand.points > best.points) best = cand;
      }

      const todayBdays = getBirthdaysForDate(new Date(todayStart));
      todayBdays.forEach(function (b) {
        if (b.isPlayer) {
          consider({
            points: 35,
            label: '你的生日',
            hint: '今天是對方的生日，如果今天還沒祝過生日快樂，可以自然祝對方生日快樂。'
          });
        } else if (b.ownerKey === charId) {
          consider({
            points: 15,
            label: '自己的生日',
            hint: '今天是你自己的生日，可以順口分享今天的小事或心情。'
          });
        }
      });

      getCalendarEvents().forEach(function (ev) {
        if (!isCalendarEventVisibleTo(ev, 'dm', charId)) return;
        const r = getEventDateRange(ev);
        if (!r) return;
        const title = String(ev.title || '').trim();
        if (!title) return;
        if (todayStart >= r.startMs && todayStart <= r.endMs) {
          const evMin = parseEventTimeMinutes(ev.time);
          if (evMin !== null) {
            if (nowMin < evMin) {
              if (evMin - nowMin <= 240) {
                consider({
                  points: 10,
                  label: '行程前：' + title,
                  hint: '對方今天 ' + ev.time + ' 有「' + title + '」（目前 ' + nowHHMM + ' 還沒開始）；若提起只適合輕鬆加油或提醒，不要問結束得怎麼樣。'
                });
              }
            } else if (nowMin >= evMin + 60) {
              consider({
                points: 20,
                label: '行程後：' + title,
                hint: '對方今天 ' + ev.time + ' 的「' + title + '」已過預定開始時間，可能還在進行，依最近對話了解進度。'
              });
            }
          } else {
            consider({
              points: 12,
              label: '今日行程：' + title,
              hint: '今天有你知情的行程「' + title + '」（目前 ' + nowHHMM + '），可以依當下時間自然關心近況。'
            });
          }
        } else if (r.endMs === todayStart - 86400000) {
          consider({
            points: 15,
            label: '昨日行程：' + title,
            hint: '昨天有你知情的「' + title + '」，如果還沒聊過，可以自然問問昨天順不順利或後續怎麼樣。'
          });
        }
      });

      return best;
    }

    function getGlobalPlayerSilentDays(now) {
      let lastPlayerTs = 0;
      getRooms().forEach(function (r) {
        if (r && r.isTest) return;
        const msgs = (r && Array.isArray(r.messages)) ? r.messages : [];
        for (let i = msgs.length - 1; i >= 0; i--) {
          const m = msgs[i];
          if (m && m.from === 'me' && isRealTs(m.ts)) {
            if (m.ts > lastPlayerTs) lastPlayerTs = m.ts;
            break;
          }
        }
      });
      if (!lastPlayerTs) return 0;
      return Math.max(0, (now - lastPlayerTs) / (24 * 60 * 60000));
    }

    function evaluateDm(room, now, todayStats, fromGroup = false) {
      const live = getMemberLiveStatus(room.id, now);
      const recentBusy = syncBusyRelease(room.id, live, now);
      const calendarBoost = getCalendarBoostForMember(room.id, now);
      const last = room.messages[room.messages.length - 1];
      const lastTs = isRealTs(last?.ts) ? last.ts : 0;
      let blocked = dmBlockReason(room);
      if (!blocked && ui.drafts[room.id]) blocked = '有草稿';
      if (!blocked && last?.failed) blocked = '傳送失敗';
      const hasUnread = !!(lastTs && room.unread);
      let unansweredAt = 0;
      let firstUnansweredAt = 0;
      let unansweredCount = 0;
      for (let i = room.messages.length - 1; i >= 0; i--) {
        const msg = room.messages[i];
        if (msg.from === 'me') break;
        if (msg.proactive && !msg.ny2027) {
          if (!unansweredAt) unansweredAt = msg.ts;
          firstUnansweredAt = msg.ts;
          unansweredCount++;
        }
      }
      const memberSilentDays = (unansweredCount > 0 && isRealTs(firstUnansweredAt))
        ? Math.max(0, (now - firstUnansweredAt) / (24 * 60 * 60000))
        : 0;
      const silentDays = Math.max(memberSilentDays, getGlobalPlayerSilentDays(now));
      const cfg = getProactiveConfig();
      const memberPrefs = getMemberProactivePrefs(room.id);
      const tp = getTaipeiParts(now);
      const stats = todayStats || getTodayProactiveStats(now);
      const hasPriority = MEMBER_IDS.some(id => isMemberPriorityProactive(id));
      const hasRegular = MEMBER_IDS.some(id => !isMemberPriorityProactive(id) && getMemberProactivePrefs(id).level !== 'off');
      const nonPriorityCap = (hasPriority && hasRegular) ? initiative.getNonRomanceDailyCap(cfg.dailyLimit, true) : null;
      const romanceReserveBlocked = !!(nonPriorityCap !== null && !isMemberPriorityProactive(room.id) && stats.nonPriority >= nonPriorityCap);
      return initiative.evaluate({
        id: room.id,
        relation: getPlayerProfile().relations[room.id].relation,
        live,
        lastContact: fromGroup ? lastTs : Math.max(lastTs, live.lastActiveTs || 0),
        unansweredAt,
        unansweredCount,
        silentDays,
        hasUnread,
        followUpMode: cfg.followUpMode || 'off',
        romanceReserveBlocked,
        blocked,
        now,
        dailyLimit: cfg.dailyLimit,
        memberPrefs,
        hour: tp.hours,
        recentBusy,
        calendarBoost
      });
    }

    function initiativeRows(now) {
      const stats = getTodayProactiveStats(now);
      return getRooms().filter(room => !room.isGroup && !room.isTest).map(room => evaluateDm(room, now, stats));
    }

    function simulateDm() {
      const now = Date.now();
      const cfg = getProactiveConfig();
      const todayStats = getTodayProactiveStats(now);
      const todayCount = todayStats.total;
      const tp = getTaipeiParts(now);
      const periodQuota = initiative.getPeriodQuota(cfg.dailyLimit, tp.hours);
      const rows = initiativeRows(now);
      const { hits, winner } = initiative.draw(rows);
      let result = '這輪沒有人想開口。';
      if (winner) {
        const winnerStyle = initiative.drawStyle(getMemberProactivePrefs(winner.id).styles, isMemberRomanceActive(winner.id));
        result = hits.map(row => MEMBERS[row.id].name).join('、') + '想開口，這輪由' + MEMBERS[winner.id].name + '傳訊' +
          (winnerStyle ? '（方向：' + winnerStyle.label + '）' : '') + '。';
      }
      if (cfg.dailyLimit > 0 && todayCount >= cfg.dailyLimit) {
        result += '（今日已達自動上限 ' + todayCount + ' / ' + cfg.dailyLimit + ' 次，實際上會等到明天再自動發送。）';
      } else if (periodQuota && todayCount >= periodQuota.cap) {
        result += '（目前「' + periodQuota.label + '」累計配額已用完 ' + todayCount + ' / ' + periodQuota.cap + ' 次，實際上會留額度給下個時段。）';
      }
      document.getElementById('dm-simulation').innerHTML = rows.map(row => {
        const factors = Object.entries(row.points).map(([key, n]) => key + (n >= 0 ? ' +' : ' ') + n);
        if (row.factor < 1) factors.push('未回覆 × ' + row.factor);
        if (row.multiplier !== 1 && row.multiplier > 0) factors.push('偏好 × ' + row.multiplier);
        return '<details><summary>' + esc(MEMBERS[row.id].name) + ' · ' +
          (row.blocked || row.score + ' 分 · ' + Number((row.chance * 100).toFixed(2)) + '%') +
          '</summary>' + esc(row.label + '｜' + factors.join('、')) + '</details>';
      }).join('') + '<div role="status">' + esc(result) + '</div>';
    }

    function canReceiveProactiveDm(manual) {
      const group = getFlow('group_mayday');
      if (!manual && (group.groupTest || group.apiResult?.groupStart)) return false;
      if (manual) return !document.hidden && !roomsChangedElsewhere && isProfileReady(apiState.active);
      return !document.hidden && !roomsChangedElsewhere && !proactiveError &&
        (!isChatOpen() || ui.view === 'list' || (ui.view === 'room' && !ui.menuOpen)) &&
        !groupPrivateDmTimer && !groupPrivateDmSecondTimer && isProfileReady(apiState.active);
    }

    async function checkProactiveDm(testMember) {
      const manual = typeof testMember === 'string';
      const due = nextProactiveTime();
      const now = Date.now();
      const dueCallback = (!manual && due) ? findDueCallback(now) : null;
      if (!due || proactiveRequest || (!manual && !dueCallback && now < due)) return;
      if (manual) {
        await loadApiSettings();
        if (proactiveRequest || !nextProactiveTime()) return;
      }
      const group = getFlow('group_mayday');
      if (manual && (group.groupTest || group.apiResult?.groupStart)) {
        showDmTestStatus('群組正在聊天，請稍後再試。');
        return;
      }
      if (!canReceiveProactiveDm(manual)) {
        if (manual) showDmTestStatus(roomsChangedElsewhere ? '請先重新整理聊天室。' : '請先在主線設定 AI 連線。');
        return;
      }
      const cfg = getProactiveConfig();
      let room;
      let winnerEval = null;
      let callbackHint = '';
      let next = due;
      if (manual) {
        const eligible = getRooms().filter(r => !r.isGroup && !r.isTest && (!testMember || r.id === testMember) && !dmBlockReason(r));
        if (!eligible.length) {
          showDmTestStatus('成員正在回覆或尚未載入，請稍後再試。');
          return;
        }
        room = eligible[randomBetween(0, eligible.length - 1)];
        clearPendingCallback(room.id);
      } else {
        try {
          const attempts = readProactiveAttempts(now);
          const todayCount = attempts.filter(item => getChatDayKey(item.ts) === getChatDayKey(now)).length;
          const globalSilentDays = getGlobalPlayerSilentDays(now);
          const effectiveDailyLimit = globalSilentDays >= initiative.ROMANCE_SILENCE_SLOW_DAYS
            ? Math.min(cfg.dailyLimit, 1)
            : cfg.dailyLimit;
          if (dueCallback) {
            if (effectiveDailyLimit > 0 && todayCount >= effectiveDailyLimit) {
              clearPendingCallback(dueCallback.room.id);
              return;
            }
            room = dueCallback.room;
            callbackHint = dueCallback.cb.kind === 'before_sleep'
              ? ('你稍早答應對方「' + dueCallback.cb.reason + '」，現在準備去睡前兌現約定，自然主動敲對方說一聲或道個晚安。')
              : ('你稍早口頭答應對方「' + dueCallback.cb.reason + '」，現在忙完回來兌現，自然主動敲對方接續剛才的約定。');
            clearPendingCallback(room.id);
            const attemptEntry = { ts: now, id: room.id, romance: isMemberRomanceActive(room.id), priority: isMemberPriorityProactive(room.id) };
            localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts.concat(attemptEntry).slice(-40)));
          } else {
            const periodQuota = initiative.getPeriodQuota(effectiveDailyLimit, getTaipeiParts(now).hours);
            if ((effectiveDailyLimit > 0 && todayCount >= effectiveDailyLimit) || (periodQuota && todayCount >= periodQuota.cap)) {
              next = now + initiative.interval;
              localStorage.setItem(PROACTIVE_DM_KEY, String(next));
              return;
            }
            next = initiative.nextAllowed(attempts.map(item => item.ts), now);
            if (next > now) {
              localStorage.setItem(PROACTIVE_DM_KEY, String(next));
              return;
            }
            // 沒人想傳也要等下一輪。重開頁面時不補抽離開期間的輪次。
            next = now + initiative.interval;
            localStorage.setItem(PROACTIVE_DM_KEY, String(next));
            const romanceGreeting = findRomanceGreeting(now);
            if (romanceGreeting) {
              room = romanceGreeting.room;
              markRomanceGreetingSent(romanceGreeting.key);
              callbackHint = romanceGreeting.kind === 'goodnight'
                ? '你現在差不多準備要去睡了，照你平常的個性自然跟對方說一聲要睡了或道個晚安，不用制式打卡。'
                : '你剛起床沒多久，照你平常的個性自然跟對方打個招呼或說聲早安，不用制式打卡。';
              clearPendingCallback(room.id);
              const attemptEntry = { ts: now, id: room.id, romance: isMemberRomanceActive(room.id), priority: isMemberPriorityProactive(room.id) };
              localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts.concat(attemptEntry).slice(-40)));
            } else {
              const { winner } = initiative.draw(initiativeRows(now));
              if (!winner) return;
              winnerEval = winner;
              room = getRooms().find(r => r.id === winner.id);
              clearPendingCallback(room.id);
              const attemptEntry = { ts: now, id: room.id, romance: isMemberRomanceActive(room.id), priority: isMemberPriorityProactive(room.id) };
              localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts.concat(attemptEntry).slice(-40)));
            }
          }
        } catch (e) {
          proactiveError = '無法安排下一次主動私訊，這頁已暫停。';
          return;
        }
      }
      const memberPrefs = getMemberProactivePrefs(room.id);
      const drawnStyle = initiative.drawStyle(memberPrefs.styles, isMemberRomanceActive(room.id));
      const recentBusy = syncBusyRelease(room.id, getMemberLiveStatus(room.id, now), now);
      const calendarBoost = getCalendarBoostForMember(room.id, now);
      const proactiveMeta = {
        manual: Boolean(manual),
        style: drawnStyle,
        level: memberPrefs.level,
        note: memberPrefs.note,
        recentBusy: recentBusy,
        calendarHint: calendarBoost ? calendarBoost.hint : '',
        callbackHint: callbackHint,
        followUp: !!(winnerEval && winnerEval.followUp),
        silentDays: winnerEval ? winnerEval.silentDays : evaluateDm(room, now).silentDays
      };
      const request = { room, controller: new AbortController() };
      proactiveRequest = request;
      let feedback = '這次測試已取消。';
      if (manual) showDmTestStatus(memberDisplayName(room.id) + '正在準備私訊…');
      const trace = window.MaydayDiagnostics.begin('chat', memberDisplayName(room.id) + ' · 主動私訊', { info: { 模式: manual ? '手動測試主動私訊' : '主動私訊' } });
      trace.hide(apiState.active?.apiKey);
      trace.content('告訴 AI', room.aiNote?.text);
      try {
        const promptMsgs = buildChatMessages(room, true, proactiveMeta, trace);
        const result = await getConnection().callLLM(promptMsgs, null, null, apiState.active, request.controller.signal, trace);
        if (proactiveRequest !== request || nextProactiveTime() !== next || !canReceiveProactiveDm(manual) ||
            !getRooms().includes(room) || ((manual || Boolean(callbackHint)) ? dmBlockReason(room) : evaluateDm(room, Date.now()).blocked)) {
          trace.finish('已取消或條件已變更', 'cancel');
          return;
        }
        const opening = parseChatResponse(result.content, room.id, true);
        trace.step('辨識訊息', { 氣泡數: opening.bubbles.length, 不回覆: !!opening.noReply });
        if (opening.noReply || !opening.bubbles.length) {
          trace.finish('未發送訊息');
          if (manual) feedback = '這次沒有想傳的話。';
          return;
        }
        trace.finish('已收到主動私訊');
        // 第一則顯示通知，其餘沿用一般私訊的打字節奏，玩家插話就停。
        recordSpokenMemoryHits(room.id, opening.bubbles.map(function (b) { return b && b.text || ''; }).join('\n'));
        clearBusyRelease(room.id);
        pushIncomingDmBubble(room.id, opening.bubbles.shift().text, true, true);
        if (opening.bubbles.length) {
          const flow = getFlow(room.id);
          flow.apiResult = { proactive: true, bubbles: opening.bubbles };
          flow.playingBubbles = true;
          playBubbleStep(room.id, ++flow.turnSeq, false);
        }
        if (manual) feedback = memberDisplayName(room.id) + '已傳來私訊，可到聊天室查看。';
      } catch (e) {
        trace.fail(e);
        const reason = e && e.message ? String(e.message).trim() : '';
        if (manual) feedback = reason ? ('測試失敗：' + reason) : '測試失敗，請檢查 AI 連線或回覆格式。';
        else if (!request.controller.signal.aborted) proactiveError = '產生訊息失敗，已暫停。檢查 AI 設定後可關閉再開啟。';
      } finally {
        if (proactiveRequest === request) {
          proactiveRequest = null;
          showDmTestStatus(manual ? feedback : '');
        }
      }
    }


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
      flow.reroll = null;
      flow.failedReroll = null;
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
      clearTimeout(flow.lateGroupTimer);
      flow.lateGroupTimer = null;
      flow.pendingPrivateDm = null;
      if (flow === flows[GROUP_ROOM_ID]) cancelAutomaticGroupDm();
      flow.groupTest = false;
      flow.autoGroup = false;
      flow.postReadDone = false;
      flow.apiResult = null;
      flow.playingBubbles = false;
      flow.isTyping = false;
      flow.typingCharId = '';
      if (abortRequest && flow.bgReplyId && !flow.bgDetached) {
        const bp = getBgPush();
        if (bp && typeof bp.cancelBgReply === 'function') bp.cancelBgReply(flow.bgReplyId);
      }
      flow.bgReplyId = '';
      flow.bgDetached = false;
      if (abortRequest && flow.abortController) {
        try { flow.abortController.abort(); } catch (e) { /* ignore */ }
        flow.abortController = null;
      }
    }


    function calcTypingDuration(charId, text) {
      const tp = getTextingProfile(charId);
      const raw = String(text || '').length * tp.typingSpeedMsPerChar;
      const base = Math.min(tp.maxTypingMs, Math.max(tp.minTypingMs, raw));
      const live = getMemberLiveStatus(charId, Date.now());
      const isSleeping = !!(live && (live.state === 'sleeping' || live.rhythm?.state === 'sleeping'));
      const isBusy = !!(live && initiative && typeof initiative.isBusyStatus === 'function' && initiative.isBusyStatus(live));
      return (isSleeping || isBusy) ? Math.min(Math.round(tp.maxTypingMs * 1.35), Math.round(base * 1.45)) : base;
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
      const room = getRooms().find(function (r) { return r.id === roomId; });
      const flow = getFlow(roomId);
      if (!room || !room.isGroup) return;
      applyGroupReadFloor(room, minCount, flow.groupReadMaxIdx);
    }

    function scheduleGroupReadTicks(roomId, mySeq, targetCount) {
      const room = getRooms().find(function (r) { return r.id === roomId; });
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
      const room = getRooms().find(function (r) { return r.id === roomId; });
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

    function scheduleLateGroupReply(room, seq, item, automatic) {
      const flow = getFlow(room.id);
      const delay = automatic ? randomBetween(120000, 360000) : randomBetween(15000, 30000);
      flow.lateGroupTimer = setTimeout(function () {
        flow.lateGroupTimer = null;
        if (flow.turnSeq !== seq || !onGroupSurface() || (automatic && !groupConfig().enabled) ||
            groupTestBlockReason(room.id) || String(ui.drafts[room.id] || '').trim() ||
            !availableGroupSpeakers(Date.now()).includes(item.senderId)) return;
        flow.apiResult = { bubbles: [item], groupStart: true, autoGroup: automatic };
        flow.playingBubbles = true;
        playBubbleStep(room.id, seq, true);
      }, delay);
    }

    function playBubbleStep(roomId, mySeq, isFirst) {
      const room = getRooms().find(function (r) { return r.id === roomId; });
      const flow = getFlow(roomId);
      if (!room || flow.turnSeq !== mySeq) return;

      if (!flow.apiResult || !flow.apiResult.bubbles.length) {
        flow.isTyping = false;
        flow.typingCharId = '';
        flow.playingBubbles = false;
        flow.apiResult = null;
        if (ui.view === 'room' && ui.activeRoomId === roomId) updateRoomSurface(true);
        else if (ui.view === 'list') deps.render(false);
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
          if (!flow.reroll) ensureGroupBurstReadAtLeast(roomId, Object.keys(flow.groupSpokenSet).length);
        }
        if (ui.activeRoomId === roomId) updateRoomSurface(true);

        const typingMs = calcTypingDuration(speakerId, next.text);
        flow.bubbleTimer = setTimeout(function () {
          flow.bubbleTimer = null;
          if (flow.turnSeq !== mySeq) return;

          const reroll = flow.reroll;
          if (!deps.canWriteChat()) return;
          if (reroll && !canReplaceReply(room, reroll)) {
            failReroll(room, flow, false);
            return;
          }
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
          const pushedMsg = room.isGroup
            ? { from: 'them', senderId: itemSpeakerId, text: item.text, time: replyTime, ts: replyTs }
            : { from: 'them', text: item.text, time: replyTime, ts: replyTs };
          const sourceTrace = window.MaydayDiagnostics.links.get(item);
          if (sourceTrace) window.MaydayDiagnostics.links.set(pushedMsg, sourceTrace);
          if (item.mediaType === 'voice' || item.mediaType === 'photo') {
            pushedMsg.mediaType = item.mediaType;
            if (item.mediaType === 'voice' && item.duration) pushedMsg.duration = item.duration;
            if (item.voiceCues) pushedMsg.voiceCues = item.voiceCues;
          }
          if (reroll) {
            // 第一則新訊息已備妥，現在才能替換，存檔不會出現只剩上半段的空窗。
            flow.reroll = null;
            if (reroll.edit) {
              const edit = reroll.edit;
              if (!room.isGroup) edit.read = true;
              room.messages[reroll.start - 1] = edit;
              if (ui.editMsg?.roomId === room.id && ui.editMsg.msgIdx === reroll.start - 1) {
                ui.editMsg = null;
                if (String(ui.drafts[room.id] || '').trim() === edit.text) {
                  ui.drafts[room.id] = '';
                  if (typeof deps.saveDrafts === 'function') deps.saveDrafts();
                  if (ui.activeRoomId === room.id) {
                    const input = document.getElementById('chat-input');
                    if (input) input.value = '';
                  }
                }
              }
            }
            room.messages.splice(reroll.start, room.messages.length - reroll.start, pushedMsg);
            if (!room.isTest) {
              const mem = getRoomMemory(room.id);
              const unchanged = reroll.edit ? reroll.start - 1 : reroll.start;
              if (mem && mem.summarizedCount > unchanged) {
                mem.summarizedCount = unchanged;
                saveChatMemory();
              }
              const calHits = typeof deps.findAutoCalendarFrom === 'function' ? deps.findAutoCalendarFrom(room.id, unchanged) : [];
              const memHits = typeof deps.findAutoMemoriesFrom === 'function' ? deps.findAutoMemoriesFrom(room.id, unchanged) : [];
              if ((calHits.length || memHits.length) && ui.rerollCleanupNotice) {
                ui.rerollCleanupNotice[room.id] = { calHits: calHits, memHits: memHits };
              }
            }
            if (!room.isGroup) clearPendingCallback(room.id);
            clearFailedFlags(room);
            reroll.applyEffects();
            applyAiReactionsToLatestPlayerMsg(room, flow.apiResult.reactions);
          } else {
            room.messages.push(pushedMsg);
          }
          const previewText = pushedMsg.mediaType === 'voice'
            ? ('［語音 ' + (pushedMsg.duration || Math.max(2, Math.min(59, Math.round(String(item.text || '').length / 3.8) + 1))) + '"］')
            : (pushedMsg.mediaType === 'photo' ? '［照片］' : item.text);
          room.preview = room.isGroup
            ? memberDisplayName(itemSpeakerId) + '：' + previewText
            : previewText;
          if (item.recall) {
            const recallDelay = randomBetween(1700, 2400);
            setTimeout(function () {
              if (pushedMsg.recalled) return;
              pushedMsg.recalledText = String(pushedMsg.text || '');
              pushedMsg.text = '';
              pushedMsg.recalled = true;
              delete pushedMsg.reactions;
              if (room.messages[room.messages.length - 1] === pushedMsg) {
                room.preview = memberDisplayName(itemSpeakerId) + '收回了一則訊息';
              }
              saveRooms();
              if (ui.activeRoomId === roomId) updateRoomSurface(false);
              else if (ui.view === 'list') deps.render(false);
            }, recallDelay);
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

          if (room.isGroup && ui.view === 'list') {
            const results = document.getElementById('chat-list-results');
            if (results) results.innerHTML = renderListResultsHTML();
          }
          if (flow.apiResult.bubbles.length > 0) {
            playBubbleStep(roomId, mySeq, false);
          } else {
            flow.isTyping = false;
            flow.typingCharId = '';
            flow.playingBubbles = false;
            const completed = flow.apiResult;
            flow.apiResult = null;
            if (completed.groupStart && completed.late) {
              scheduleLateGroupReply(room, mySeq, completed.late, completed.autoGroup);
            }
            if (completed.autoGroup && completed.privateDm) {
              scheduleGroupPrivateDm(completed.privateDm, mySeq);
            }
            if (ui.activeRoomId === roomId) updateRoomSurface(true);
            else if (!ui.activeRoomId) deps.render(false);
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
            if (!room.isTest) maybeTriggerAutoMemory(roomId);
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

    function applyAiReactionsToLatestPlayerMsg(room, reactions) {
      if (!room || !Array.isArray(room.messages) || !Array.isArray(reactions) || !reactions.length) return false;
      let targetIdx = -1;
      for (let i = room.messages.length - 1; i >= 0; i--) {
        if (room.messages[i] && room.messages[i].from === 'me') {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx < 0) return false;
      const msg = room.messages[targetIdx];
      if (!msg.reactions || typeof msg.reactions !== 'object') msg.reactions = {};
      let changed = false;
      reactions.forEach(function (r) {
        if (!r || !r.senderId || !r.emoji) return;
        msg.reactions[r.senderId] = r.emoji;
        changed = true;
      });
      if (changed) {
        ui.lastReactedKey = room.id + ':' + targetIdx;
        saveRooms();
      }
      return changed;
    }

    /* 統一協調規則 1（已讀）、規則 2（閱讀與思考停頓）、規則 5（已讀不回）與泡泡播放 */
    function advanceTurn(roomId, mySeq) {
      const room = getRooms().find(function (r) { return r.id === roomId; });
      const flow = getFlow(roomId);
      if (!room || flow.turnSeq !== mySeq) return;
      if (flow.debouncing) return;
      if (!flow.readDone) return;

      // 規則 5：AI 決定自然結束（已讀不回，可能附帶表情反應）
      if (flow.apiResult && flow.apiResult.noReply) {
        if (flow.apiResult.reactions && flow.apiResult.reactions.length && !flow.apiResult._reactionsApplied) {
          flow.apiResult._reactionsApplied = true;
          applyAiReactionsToLatestPlayerMsg(room, flow.apiResult.reactions);
        }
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
        if (!room.isTest) maybeTriggerAutoMemory(roomId);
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
        if (flow.apiResult.reactions && flow.apiResult.reactions.length && !flow.apiResult._reactionsApplied) {
          flow.apiResult._reactionsApplied = true;
          if (applyAiReactionsToLatestPlayerMsg(room, flow.apiResult.reactions) && ui.activeRoomId === roomId) {
            updateRoomSurface(false);
          }
        }
        flow.playingBubbles = true;
        flow.batchChars = 0;
        playBubbleStep(roomId, mySeq, true);
      }
    }

    let groupError = '';

    function groupUsage(cfg) {
      return '活躍程度：' + initiative.groupActivity(cfg.limit) + '｜今日已用 ' + cfg.used + ' / ' + cfg.limit +
        ' 段。與私訊分開計算，清晨 5 點重置。開場至少間隔 20 分鐘，失敗或中斷也計入。';
    }

    function groupLimit(value) {
      if (value == null || value === '' || !Number.isFinite(Number(value))) return 3;
      return Math.min(20, Math.max(1, Math.round(Number(value))));
    }

    function getGroupPlayerSilentDays(room, now) {
      const msgs = (room && Array.isArray(room.messages)) ? room.messages : [];
      for (let i = msgs.length - 1; i >= 0; i--) {
        const m = msgs[i];
        if (m && m.from === 'me' && isRealTs(m.ts)) {
          return Math.max(0, (now - m.ts) / (24 * 60 * 60000));
        }
      }
      return getGlobalPlayerSilentDays(now);
    }

    function getEffectiveGroupLimit(room, cfg, now) {
      const silentDays = getGroupPlayerSilentDays(room, now);
      if (silentDays >= initiative.FRIEND_SILENCE_STOP_DAYS) return 0;
      const wholeDays = Math.floor(silentDays);
      if (wholeDays <= 0) return cfg.limit;
      if (wholeDays === 1) return Math.min(cfg.limit, 2);
      return Math.min(cfg.limit, 1);
    }

    function groupConfig(now = Date.now()) {
      const day = getChatDayKey(now);
      let saved;
      try {
        saved = JSON.parse(localStorage.getItem(PROACTIVE_GROUP_KEY) || '{}') || {};
      } catch (e) {
        groupError = '無法讀取主動群聊設定，已暫停。';
        saved = {};
      }
      return {
        enabled: saved.enabled === true, limit: groupLimit(saved.limit), day,
        used: saved.day === day ? Number(saved.used) || 0 : 0,
        last: Number(saved.last) || 0, next: Number(saved.next) || 0
      };
    }

    function saveGroupConfig(cfg) {
      try {
        localStorage.setItem(PROACTIVE_GROUP_KEY, JSON.stringify(cfg));
        return true;
      } catch (e) {
        groupError = '無法儲存主動群聊設定，已暫停。';
        return false;
      }
    }

    function recordProactiveGroupAttempt(ts) {
      const at = (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) ? ts : Date.now();
      const cfg = groupConfig(Date.now());
      if (cfg.last && Math.abs(cfg.last - at) < 5000) return false;
      if (getChatDayKey(at) === cfg.day) {
        cfg.used = (Number(cfg.used) || 0) + 1;
      }
      cfg.last = Math.max(Number(cfg.last) || 0, at);
      return saveGroupConfig(cfg);
    }

    function onGroupSurface() {
      return !document.hidden && !roomsChangedElsewhere &&
        (!isChatOpen() || ui.view === 'list' || (ui.view === 'room' && ui.activeRoomId === 'group_mayday' && !ui.menuOpen));
    }

    function groupDrawInfo(room, cfg, now) {
      const blocked = groupTestBlockReason(room.id);
      if (blocked) return { blocked };
      const effectiveLimit = getEffectiveGroupLimit(room, cfg, now);
      if (effectiveLimit <= 0) {
        return { blocked: '已多日未回，群組先安靜等你回來。' };
      }
      if (cfg.used >= effectiveLimit) return { blocked: '今天已達群聊上限。' };
      if (String(ui.drafts[room.id] || '').trim()) return { blocked: '群組有未送出的草稿。' };
      const wait = Math.max(cfg.last, room.lastActivityAt || 0) + initiative.groupGap - now;
      if (wait > 0) return { blocked: '讓群組休息一下，約 ' + Math.ceil(wait / 60000) + ' 分鐘後才能再開場。' };
      const speakers = availableGroupSpeakers(now);
      const afterWork = speakers.some(id => {
        const release = busyReleaseMap[id]?.released;
        return release && now - release.endedAt <= initiative.BUSY_RELEASE_WINDOW_MS;
      });
      const hour = getTaipeiParts(now).hours;
      const chance = initiative.groupChance(effectiveLimit, speakers.length, hour, afterWork);
      return { chance, speakers, afterWork, hour };
    }

    function simulateGroup() {
      const now = Date.now();
      const room = getRooms().find(r => r.isGroup);
      const info = groupDrawInfo(room, groupConfig(now), now);
      document.getElementById('group-simulation').textContent = info.blocked ||
        '這輪開聊機率 ' + (info.chance * 100).toFixed(1) + '%，' +
        (Math.random() < info.chance ? '有人想開口。' : '這輪先安靜。') +
        '有空的成員：' + info.speakers.map(id => memberDisplayName(id)).join('、') +
        (info.hour >= 18 ? '。晚間機率提高' : '') + (info.afterWork ? '。剛收工，機率提高' : '') + '。';
    }

    function checkProactiveGroup() {
      if (groupError || !onGroupSurface() || !isProfileReady(apiState.active)) return;
      const now = Date.now();
      const cfg = groupConfig(now);
      if (!cfg.enabled || cfg.next > now || cfg.used >= cfg.limit || now - cfg.last < initiative.groupGap) return;
      const room = getRooms().find(r => r.isGroup);
      if (!room) return;
      const info = groupDrawInfo(room, cfg, now);
      if (info.blocked) return;
      // 一次只抽當下這輪，離開期間不補抽。
      cfg.next = now + initiative.groupCheck;
      if (!saveGroupConfig(cfg) || Math.random() >= info.chance) return;
      startGroupConversation(room, true);
    }

    function stopAutoGroup() {
      cancelAutomaticGroupDm();
      const flow = getFlow('group_mayday');
      if (flow.autoGroup || flow.apiResult?.autoGroup || flow.lateGroupTimer) {
        stopGroupTest();
        if (ui.activeRoomId === 'group_mayday') updateRoomSurface(false);
      }
    }

    function stopGroupTest() {
      cancelAutomaticGroupDm();
      const group = getFlow('group_mayday');
      if (!group.groupTest && !group.apiResult?.groupStart && !group.lateGroupTimer) return false;
      group.turnSeq++;
      cancelReplyTimers(group, true);
      return true;
    }

    function availableGroupSpeakers(now) {
      return MEMBER_IDS.filter(id => {
        const live = getMemberLiveStatus(id, now);
        return live.state !== 'sleeping' && !initiative.isBusyStatus(live);
      });
    }

    function groupTestBlockReason(id) {
      if (roomsChangedElsewhere) return '另一頁已更新聊天，請先重新整理。';
      const room = getRooms().find(r => r.id === id);
      if (!room || room.messages.some(m => m.failed)) return '請先回群組處理傳送失敗的訊息。';
      const flow = getFlow(id);
      if (flow.groupTest || flow.debouncing || flow.abortController || flow.apiResult || flow.playingBubbles) {
        return '群組正在回覆，等大家聊完再試。';
      }
      if (proactiveRequest || groupPrivateDmTimer || groupPrivateDmSecondTimer ||
          getRooms().some(r => !r.isGroup && dmBlockReason(r) === '正在回覆')) {
        return '私訊正在回覆，請稍後再試。';
      }
      const now = Date.now();
      const band = getCurrentBandActivity(now);
      if (band) return '目前五人一起' + band.label + '，等大家分開再試。';
      if (!availableGroupSpeakers(now).length) return '大家都在忙或休息，請稍後再試。';
      return '';
    }

    async function startGroupConversation(room, automatic = false) {
      const id = room.id;
      const flow = getFlow(id);
      clearTimeout(flow.lateGroupTimer);
      flow.lateGroupTimer = null;
      const seq = ++flow.turnSeq;
      flow.groupTest = true;
      flow.autoGroup = automatic;
      if (!automatic) updateRoomSurface(false);
      try {
        await Promise.all([loadApiSettings(), loadChatProfiles()]);
        if (flow.turnSeq !== seq || roomsChangedElsewhere) return;
        if (!isProfileReady(apiState.active)) throw new Error('請先在主線設定 AI 連線。');
        const speakers = availableGroupSpeakers(Date.now());
        if (!speakers.length || getCurrentBandActivity(Date.now())) throw new Error('大家現在不方便聊天。');
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        flow.abortController = controller;
        const allowPrivate = automatic && !!nextProactiveTime() && !proactiveError;
        const trace = window.MaydayDiagnostics.begin('chat', '群聊 · 主動開話題', { info: { 模式: automatic ? '自動群聊開話題' : '手動群聊開話題' } });
        trace.hide(apiState.active?.apiKey);
        trace.content('告訴 AI', room.aiNote?.text);
        const messages = buildGroupMessages(room, speakers, allowPrivate, trace);
        if (automatic) {
          const now = Date.now();
          const cfg = groupConfig(now);
          const effectiveLimit = getEffectiveGroupLimit(room, cfg, now);
          if (!onGroupSurface() || !cfg.enabled || effectiveLimit <= 0 || cfg.used >= effectiveLimit || groupError ||
              String(ui.drafts[id] || '').trim() || now - cfg.last < initiative.groupGap) {
            trace.finish('條件已變更，取消發送', 'cancel');
            return;
          }
          // 送出前記一次，失敗、取消或重開頁面都不會立刻重試。
          cfg.used++;
          cfg.last = now;
          cfg.next = now + initiative.groupGap;
          if (!saveGroupConfig(cfg)) {
            trace.finish('無法保存群聊設定，取消發送', 'cancel');
            return;
          }
        }
        let result;
        try {
          result = await getConnection().callLLM(messages, null, null,
            apiState.active, controller ? controller.signal : undefined, trace);
        } catch (callErr) {
          trace.fail(callErr);
          throw callErr;
        }
        if (flow.turnSeq !== seq || roomsChangedElsewhere) { trace.finish('已被新訊息取代', 'cancel'); return; }
        const parsed = parseGroupChatResponse(result.content, room, MAX_GROUP_START_BUBBLES);
        const bubbles = parsed.bubbles.filter(item => speakers.includes(item.senderId));
        trace.step('辨識訊息', { 氣泡數: bubbles.length });
        if (!bubbles.length) {
          const noSpeakErr = new Error('這次沒有人開口。');
          trace.fail(noSpeakErr);
          throw noSpeakErr;
        }
        trace.finish('已收到主動群聊');
        recordSpokenMemoryHits(room.id, bubbles.map(function (b) { return b && b.text || ''; }).join('\n'));
        // 只播放實際送出的群聊，插話時沿用一般群聊的中斷流程。
        if (automatic && (!groupConfig().enabled || document.hidden)) return;
        const last = bubbles[bubbles.length - 1];
        const late = bubbles.length > 1 && last.later &&
          !bubbles.slice(0, -1).some(item => item.senderId === last.senderId) ? bubbles.pop() : null;
        const privateDm = allowPrivate && parsed.privateDm && speakers.includes(parsed.privateDm.senderId) &&
          parsed.readBy.includes(parsed.privateDm.senderId) && late?.senderId !== parsed.privateDm.senderId
          ? parsed.privateDm : null;
        flow.apiResult = { bubbles, groupStart: true, autoGroup: automatic, late, privateDm };
        flow.playingBubbles = true;
        scheduleGroupReadTicks(id, seq, parsed.readBy.filter(sid => sid !== late?.senderId).length);
        playBubbleStep(id, seq, true);
      } catch (err) {
        if (flow.turnSeq !== seq) return;
        if (automatic) {
          groupError = '主動群聊未成功，已暫停。請檢查 AI 設定後關閉再開啟。';
          if (ui.view === 'profile-menu') deps.render(false);
        } else if (ui.activeRoomId === id) {
          ui.errorText = '主動群聊未開始：' + (err.message || String(err));
        }
      } finally {
        if (flow.turnSeq === seq) {
          flow.groupTest = false;
          flow.autoGroup = false;
          flow.abortController = null;
          if (ui.activeRoomId === id) updateRoomSurface(false);
        }
      }
    }

    function canReplaceReply(room, pending) {
      return !roomsChangedElsewhere && room.messages.length === pending.original.length &&
        room.messages.every((m, i) => m === pending.original[i] && m.text === pending.texts[i]);
    }

    function failReroll(room, flow, retry) {
      const pending = flow.reroll;
      cancelReplyTimers(flow, true);
      if (retry && pending && canReplaceReply(room, pending)) flow.failedReroll = pending;
      if (ui.roomErrors) {
        ui.roomErrors[room.id] = flow.failedReroll ? (pending.edit ? '重發失敗，原對話和修改的文字都已保留。' : '重新生成失敗，已保留原本的對話。') : '對話有變動，已停止重新生成。';
      }
      if (ui.activeRoomId === room.id) {
        updateRoomSurface(false);
      }
    }

    async function dispatchRoomReply(roomId, mySeq, opts) {
      if (!deps.canWriteChat()) return;
      const options = opts || {};
      const room = getRooms().find(function (r) { return r.id === roomId; });
      const flow = getFlow(roomId);
      if (!room || flow.turnSeq !== mySeq) return;

      flow.debouncing = false;

      if (!isProfileReady(apiState.active)) {
        await loadApiSettings();
        if (flow.turnSeq !== mySeq) return;
      }
      if (!isProfileReady(apiState.active)) {
        window.MaydayDiagnostics.begin('chat', room.isGroup ? '群聊' : memberDisplayName(room.id) + ' · 私訊').finish('尚未設定 AI 連線','error');
        flow.isTyping = false;
        flow.typingCharId = '';
        if (flow.reroll) return failReroll(room, flow, true);
        markTrailingPlayerFailed(room);
        if (ui.roomErrors) ui.roomErrors[room.id] = '尚未設定 AI 連線，請先到「設定」填入 API。';
        updateRoomSurface(false);
        return;
      }

      const needProfiles = room.isTest
        ? false
        : (room.isGroup
          ? Object.keys(MEMBERS).some(function (id) { return !MEMBERS[id].profile; })
          : !MEMBERS[room.id].profile);
      if (needProfiles) {
        await loadChatProfiles();
        if (flow.turnSeq !== mySeq) return;
      }

      const clientHidden = Boolean(options.clientHidden || (typeof document !== 'undefined' && document.hidden));

      // 若已讀已完成且人在畫面上，現在就可啟動規則 2 的閱讀與思考空檔
      if (!clientHidden) {
        advanceTurn(roomId, mySeq);
      }

      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      flow.abortController = controller;
      const bp = getBgPush();
      // 雲端離線回覆只會追加訊息，無法確認舊對話仍相同。重骰留在這一頁完成。
      const useBgReply = !flow.reroll && !room.isTest && bp && typeof bp.isReplyBgReady === 'function' && bp.isReplyBgReady(apiState.active);
      const bgReplyId = useBgReply ? window.MaydayDiagnostics.uid() : '';
      const trace = window.MaydayDiagnostics.begin('chat', (room.isGroup ? '群聊' : memberDisplayName(room.id) + ' · 私訊') + (flow.reroll ? ' · 重骰' : ''), { localId: bgReplyId && 'reply-' + bgReplyId });
      trace.hide(apiState.active?.apiKey);

      try {
        const contextRoom = flow.reroll ? Object.assign({}, room, { messages: room.messages.slice(0, flow.reroll.start) }) : room;
        if (flow.reroll?.edit) contextRoom.messages[flow.reroll.start - 1] = flow.reroll.edit;
        const inputs = [];
        for (let i = contextRoom.messages.length - 1; i >= 0 && contextRoom.messages[i].from === 'me'; i--) {
          inputs.unshift(contextRoom.messages[i].text || '');
        }
        trace.content('玩家輸入', inputs.join('\n'));
        trace.content('告訴 AI', room.aiNote?.text);
        trace.step('組裝聊天內容', { 玩家訊息數: inputs.length, 背景生成: !!useBgReply });
        const promptMessages = room.isGroup ? buildGroupMessages(contextRoom, undefined, false, trace) : buildChatMessages(contextRoom, false, null, trace);
        let result;
        if (useBgReply) {
          flow.bgReplyId = bgReplyId;
          flow.bgDetached = clientHidden;
          trace.request(promptMessages, apiState.active);
          trace.step('等待背景回覆');
          result = await bp.requestBgReply({
            trace,
            replyId: bgReplyId,
            roomId: room.id,
            isGroup: Boolean(room.isGroup),
            roomTitle: room.isGroup ? groupDisplayTitle(room) : '',
            messages: promptMessages,
            apiProfile: apiState.active,
            signal: controller ? controller.signal : undefined,
            clientHidden: clientHidden
          });
        } else {
          result = await getConnection().callLLM(
            promptMessages,
            null,
            null,
            apiState.active,
            controller ? controller.signal : undefined, trace
          );
        }
        if (flow.turnSeq !== mySeq) { trace.finish('已被新訊息取代','cancel'); return; }
        if (useBgReply) trace.response(result);
        flow.abortController = null;
        flow.bgReplyId = '';
        flow.bgDetached = false;

        const parsed = room.isGroup
          ? parseGroupChatResponse(result.content, contextRoom)
          : parseChatResponse(result.content, room.id);
        if ((!parsed.noReply && !parsed.bubbles.length) || (flow.reroll && (parsed.noReply || !parsed.bubbles.length))) {
          throw new Error('AI 沒有回傳可用文字');
        }
        trace.step('辨識訊息', { 氣泡數: parsed.bubbles.length, 語音數: parsed.bubbles.filter(b=>b.mediaType==='voice').length });
        parsed.bubbles.forEach(b=>window.MaydayDiagnostics.links.set(b, trace.id));
        const replyBubbles = parsed.bubbles.slice();
        function applyEffects() {
          if (room.aiNote && room.aiNote.scope === 'next') {
            delete room.aiNote;
            saveRooms();
            updateRoomOverlays();
          }
          if (!room.isTest && !parsed.noReply && replyBubbles.length) {
            recordSpokenMemoryHits(room.id, replyBubbles.map(function (b) { return b && b.text || ''; }).join('\n'));
          }

          if (room.isTest) {
            // 測試室不寫入狀態、行事曆、關係或口頭約定
          } else if (room.isGroup) {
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
          if (!room.isTest && !room.isGroup && parsed.callback) {
            schedulePendingCallback(room.id, parsed.callback);
          }
          if (!room.isTest && !room.isGroup && parsed.callTrigger) {
            deps.onChatCallTrigger?.(room.id, parsed.callTrigger);
          }
          if (!room.isTest && parsed.calendarAdd) {
            const addedLabel = applyCalendarAddFromChat(parsed.calendarAdd, room.isGroup ? 'all' : room.id, { roomId: room.id, msgIdx: room.messages.length });
            if (addedLabel) {
              flow.pendingCalToast = '已記進行事曆：' + addedLabel;
            }
          }
          if (!room.isTest && parsed.relationSuggest) {
            const sug = buildRelationSuggestion(parsed.relationSuggest, room);
            if (sug) {
              flow.pendingRelSuggest = sug;
            }
          }
          if (!room.isTest && room.isGroup && parsed.privateDm) {
            flow.pendingPrivateDm = parsed.privateDm;
          }
        }

        flow.apiResult = parsed;
        if (flow.reroll) {
          flow.reroll.applyEffects = applyEffects;
          flow.playingBubbles = true;
          playBubbleStep(roomId, mySeq, true);
          trace.finish('已排入重骰回覆');
          return;
        }
        applyEffects();
        if (typeof document !== 'undefined' && document.hidden && useBgReply && !parsed.noReply && parsed.bubbles.length) {
          flushPendingBubblesAndNotify(room, flow, bp);
          trace.finish('已交給背景聊天室');
          return;
        }
        advanceTurn(roomId, mySeq);
        trace.finish(parsed.noReply ? '本次不回覆' : '回覆已交給聊天室');
      } catch (err) {
        if (err?.bgDetached || (flow.bgDetached && !err?.aborted && !err?.httpStatus)) trace.step('已轉交背景，等待領回');
        else trace.fail(err);
        if (flow.turnSeq !== mySeq) return;
        if (flow.reroll) return failReroll(room, flow, true);
        const wasDetached = Boolean(flow.bgDetached || (err && err.bgDetached));
        if (flow.bgReplyId === bgReplyId) {
          flow.bgReplyId = '';
          flow.bgDetached = false;
        }
        if (wasDetached) {
          flow.abortController = null;
          flow.isTyping = false;
          flow.typingCharId = '';
          return;
        }
        if (flow.turnSeq !== mySeq || (err && err.aborted)) return;
        cancelReplyTimers(flow, false);
        markTrailingPlayerFailed(room);
        if (ui.roomErrors) ui.roomErrors[room.id] = '傳送失敗：' + (err && err.message ? err.message : String(err));
        updateRoomSurface(false);
      }
    }

    function flushPendingBubblesAndNotify(room, flow, bp) {
      if (!room || !flow || !flow.apiResult || flow.apiResult.proactive) return;
      const remaining = Array.isArray(flow.apiResult.bubbles) ? flow.apiResult.bubbles.slice() : [];
      if (flow.apiResult.reactions && flow.apiResult.reactions.length && !flow.apiResult._reactionsApplied) {
        flow.apiResult._reactionsApplied = true;
        applyAiReactionsToLatestPlayerMsg(room, flow.apiResult.reactions);
      }
      if (!remaining.length) return;
      if (flow.postReadTimer) { clearTimeout(flow.postReadTimer); flow.postReadTimer = null; }
      if (flow.bubbleTimer) { clearTimeout(flow.bubbleTimer); flow.bubbleTimer = null; }
      flow.apiResult = null;
      flow.playingBubbles = false;
      flow.isTyping = false;
      flow.typingCharId = '';
      flow.batchChars = 0;

      if (room.isGroup) {
        const speakers = {};
        remaining.forEach(function (b) { if (b && b.senderId) speakers[b.senderId] = true; });
        applyGroupReadFloor(room, Math.max(1, Object.keys(speakers).length));
      } else {
        markPlayerMessagesRead(room);
      }

      const baseTs = Date.now();
      remaining.forEach(function (item, idx) {
        const itemSpeakerId = room.isGroup ? (item.senderId || '') : room.id;
        const replyTs = baseTs + idx * 1200;
        const replyTime = formatTimeOf(new Date(replyTs));
        const pushedMsg = room.isGroup
          ? { from: 'them', senderId: itemSpeakerId, text: item.text, time: replyTime, ts: replyTs }
          : { from: 'them', text: item.text, time: replyTime, ts: replyTs };
        if (item.mediaType === 'voice' || item.mediaType === 'photo') {
          pushedMsg.mediaType = item.mediaType;
          if (item.mediaType === 'voice' && item.duration) pushedMsg.duration = item.duration;
          if (item.voiceCues) pushedMsg.voiceCues = item.voiceCues;
        }
        const origin = window.MaydayDiagnostics.links.get(item);
        if (origin) window.MaydayDiagnostics.links.set(pushedMsg, origin);
        room.messages.push(pushedMsg);
        const previewText = pushedMsg.mediaType === 'voice'
          ? ('［語音 ' + (pushedMsg.duration || Math.max(2, Math.min(59, Math.round(String(item.text || '').length / 3.8) + 1))) + '"］')
          : (pushedMsg.mediaType === 'photo' ? '［照片］' : item.text);
        room.preview = room.isGroup
          ? memberDisplayName(itemSpeakerId) + '：' + previewText
          : previewText;
        room.time = replyTime;
        room.lastActivityAt = replyTs;
        room.unread = (room.unread || 0) + 1;
      });
      saveRooms();
      if (bp && typeof bp.notifyRemainingBubbles === 'function') {
        bp.notifyRemainingBubbles({
          roomId: room.id,
          isGroup: Boolean(room.isGroup),
          roomTitle: room.isGroup ? groupDisplayTitle(room) : '',
          bubbles: remaining
        });
      }
      if (!room.isTest) maybeTriggerAutoMemory(room.id);
    }

    function handlePageHidden() {
      const bp = getBgPush();
      if (!bp || typeof bp.isReplyBgReady !== 'function' || !bp.isReplyBgReady(apiState.active)) return;
      getRooms().forEach(function (room) {
        if (!room || room.isTest) return;
        const flow = flows[room.id];
        if (!flow) return;
        if (flow.debouncing) {
          if (flow.debounceTimer) {
            clearTimeout(flow.debounceTimer);
            flow.debounceTimer = null;
          }
          flow.debouncing = false;
          dispatchRoomReply(room.id, flow.turnSeq, { clientHidden: true });
          return;
        }
        if (flow.bgReplyId && !flow.bgDetached) {
          flow.bgDetached = true;
          if (typeof bp.detachBgReply === 'function') bp.detachBgReply(flow.bgReplyId);
          if (flow.abortController) {
            try { flow.abortController.abort(); } catch (e) { /* ignore */ }
            flow.abortController = null;
          }
          flow.isTyping = false;
          flow.typingCharId = '';
          return;
        }
        if (!flow.reroll && flow.apiResult && !flow.apiResult.proactive && Array.isArray(flow.apiResult.bubbles) && flow.apiResult.bubbles.length) {
          flushPendingBubblesAndNotify(room, flow, bp);
        }
      });
    }

    function applyCloudReplies(replies, accepted) {
      if (!Array.isArray(replies) || !replies.length) return 0;
      const rooms = getRooms();
      let totalAdded = 0;
      let activeRoomTouched = false;

      replies.forEach(function (rep) {
        if (!rep || !rep.roomId || !rep.rawContent) return;
        const room = rooms.find(function (r) { return r && r.id === rep.roomId; });
        if (!room || room.isTest) return;

        const trace = window.MaydayDiagnostics.begin('chat', (room.isGroup ? '群聊' : memberDisplayName(room.id)) + ' · 背景領回', { resume: rep.replyId || rep.id ? 'reply-' + (rep.replyId || rep.id) : '', info: { 聊天室: room.isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id), 模式: '背景領回' } });
        trace.hide(apiState.active?.apiKey);
        trace.response({ content: rep.rawContent, usage: rep.usage, model: rep.model, finish: rep.finish_reason || rep.finish });
        let parsed = null;
        try {
          parsed = room.isGroup
            ? parseGroupChatResponse(rep.rawContent, room)
            : parseChatResponse(rep.rawContent, room.id);
        } catch (e) {
          parsed = null;
        }
        if (!parsed) { trace.finish('無法辨識背景訊息','error'); return; }
        trace.step('已辨識背景回覆',{ 氣泡數: parsed.bubbles?.length || 0 });
        parsed.bubbles?.forEach(b=>window.MaydayDiagnostics.links.set(b, trace.id));

        const flow = flows[room.id];
        if (flow) {
          flow.isTyping = false;
          flow.typingCharId = '';
          flow.bgReplyId = '';
          flow.bgDetached = false;
        }
        clearFailedFlags(room);

        if (parsed.reactions && parsed.reactions.length) {
          applyAiReactionsToLatestPlayerMsg(room, parsed.reactions);
        }
        if (room.isGroup) {
          if (parsed.statusUpdates) {
            const nowTs = Date.now();
            Object.keys(parsed.statusUpdates).forEach(function (k) {
              applyMemberStatusUpdate(k, parsed.statusUpdates[k], nowTs);
            });
          }
          const readCount = Math.max((parsed.readBy || []).length, (parsed.bubbles || []).length ? 1 : 0);
          if (readCount > 0) applyGroupReadFloor(room, readCount);
        } else {
          markPlayerMessagesRead(room);
          if (parsed.statusUpdate) {
            applyMemberStatusUpdate(room.id, parsed.statusUpdate, Date.now());
          }
          if (parsed.callback) {
            schedulePendingCallback(room.id, parsed.callback);
          }
          if (parsed.callTrigger) {
            deps.onChatCallTrigger?.(room.id, parsed.callTrigger);
          }
        }
        if (parsed.calendarAdd) {
          applyCalendarAddFromChat(parsed.calendarAdd, room.isGroup ? 'all' : room.id, { roomId: room.id, msgIdx: room.messages.length });
        }

        const bubbles = (!parsed.noReply && Array.isArray(parsed.bubbles)) ? parsed.bubbles : [];
        if (!bubbles.length) {
          accepted?.(room, 'pendingReplies', rep);
          trace.finish(parsed.noReply ? '本次不回覆' : '沒有可用回覆', parsed.noReply ? 'ok' : 'warn');
          return;
        }

        recordSpokenMemoryHits(room.id, bubbles.map(function (b) { return b && b.text || ''; }).join('\n'));
        const viewingThis = isChatOpen() && ui.view === 'room' && ui.activeRoomId === room.id;
        const baseTs = (typeof rep.ts === 'number' && isFinite(rep.ts) && rep.ts > 0) ? rep.ts : Date.now();

        bubbles.forEach(function (item, idx) {
          const itemSpeakerId = room.isGroup ? (item.senderId || '') : room.id;
          const replyTs = baseTs + idx * 1200;
          const replyTime = formatTimeOf(new Date(replyTs));
          const pushedMsg = room.isGroup
            ? { from: 'them', senderId: itemSpeakerId, text: item.text, time: replyTime, ts: replyTs }
            : { from: 'them', text: item.text, time: replyTime, ts: replyTs };
          const sourceTrace = window.MaydayDiagnostics.links.get(item);
          if (sourceTrace) window.MaydayDiagnostics.links.set(pushedMsg, sourceTrace);
          if (item.mediaType === 'voice' || item.mediaType === 'photo') {
            pushedMsg.mediaType = item.mediaType;
            if (item.mediaType === 'voice' && item.duration) pushedMsg.duration = item.duration;
            if (item.voiceCues) pushedMsg.voiceCues = item.voiceCues;
          }
          room.messages.push(pushedMsg);
          const previewText = pushedMsg.mediaType === 'voice'
            ? ('［語音 ' + (pushedMsg.duration || Math.max(2, Math.min(59, Math.round(String(item.text || '').length / 3.8) + 1))) + '"］')
            : (pushedMsg.mediaType === 'photo' ? '［照片］' : item.text);
          room.preview = room.isGroup
            ? memberDisplayName(itemSpeakerId) + '：' + previewText
            : previewText;
          room.time = replyTime;
          room.lastActivityAt = Math.max(Number(room.lastActivityAt) || 0, replyTs);
          if (viewingThis) {
            room.unread = 0;
            activeRoomTouched = true;
          } else {
            room.unread = (room.unread || 0) + 1;
          }
          totalAdded += 1;
        });

        accepted?.(room, 'pendingReplies', rep);
        trace.finish('背景回覆已加入聊天室');
        maybeTriggerAutoMemory(room.id);
      });

      if (totalAdded > 0) {
        if (activeRoomTouched) {
          updateRoomSurface(true);
        } else if (isChatOpen()) {
          if (ui.view === 'list') {
            const resultsEl = document.getElementById('chat-list-results');
            if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
          } else if (ui.view === 'room') {
            refreshRoomBackUnreadBadge();
          }
        }
      }
      return totalAdded;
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
      if (!deps.canWriteChat()) return;
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room) return;
      const flow = getFlow(roomId);
      cancelReplyTimers(flow, false);
      clearFailedFlags(room);
      ui.errorText = '';
      if (ui.roomErrors) delete ui.roomErrors[room.id];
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

    function pauseDebouncedDispatch(roomId) {
      const flow = getFlow(roomId);
      if (!flow.debouncing) return;
      if (flow.debounceTimer) {
        clearTimeout(flow.debounceTimer);
        flow.debounceTimer = null;
      }
    }

    function resumePausedDebounces(keepRoomId) {
      getRooms().forEach(function (room) {
        if (keepRoomId && room.id === keepRoomId) return;
        const flow = getFlow(room.id);
        if (flow.debouncing && !flow.debounceTimer) {
          scheduleDebouncedDispatch(room.id);
        }
      });
    }

    function rerollFromMessage(roomId, msgIdx, confirmed) {
      if (!deps.canWriteChat() || getFlow(roomId).reroll) return;
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room || !Array.isArray(room.messages)) return;
      if (!isFinite(msgIdx) || msgIdx < 0 || msgIdx >= room.messages.length) return;
      const target = room.messages[msgIdx];
      if (!target || target.from !== 'them' || target.recalled) return;

      let burstStart = msgIdx;
      while (burstStart > 0 && room.messages[burstStart - 1] && room.messages[burstStart - 1].from === 'them') {
        burstStart -= 1;
      }
      if (burstStart <= 0) return;
      let burstEnd = msgIdx;
      while (burstEnd + 1 < room.messages.length && room.messages[burstEnd + 1] && room.messages[burstEnd + 1].from === 'them') {
        burstEnd += 1;
      }
      const afterCount = room.messages.length - 1 - burstEnd;
      if (afterCount > 0 && !confirmed) {
        ui.confirmAction = {
          roomId: roomId,
          type: 'reroll',
          msgIdx: msgIdx,
          title: '要回到這裡重骰嗎？',
          message: '新回覆成功後才會取代這一輪，並清除後面的 ' + afterCount + ' 則訊息。失敗或取消會保留原對話。',
          confirmLabel: '確定重骰'
        };
        updateRoomOverlays();
        return;
      }

      beginReplacement(room, burstStart, null);
    }

    function beginReplacement(room, start, edit) {
      const roomId = room.id;
      const flow = getFlow(roomId);
      cancelReplyTimers(flow, true);
      if (flow.readTimer) { clearTimeout(flow.readTimer); flow.readTimer = null; }
      flow.reroll = { start, edit, original: room.messages.slice(), texts: room.messages.map(m => m.text) };
      ui.errorText = '';
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;
      ui.replyTo = null;
      if (!edit) ui.editMsg = null;

      flow.readDone = true;
      flow.postReadDone = true;
      flow.debouncing = false;
      flow.batchChars = 0;
      updateRoomSurface(false);
      const mySeq = ++flow.turnSeq;
      dispatchRoomReply(roomId, mySeq).catch(function () {
        if (flow.turnSeq === mySeq && flow.reroll) failReroll(room, flow, true);
      });
    }

    function sendCurrentMessage(confirmed) {
      const roomId = ui.activeRoomId;
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room || !deps.canWriteChat() || getFlow(roomId).reroll?.edit) return;

      const text = String(ui.drafts[roomId] || '').trim();
      if (!text) return;

      // 編輯舊訊息重發模式
      if (ui.editMsg && ui.editMsg.roomId === roomId) {
        const mIdx = Number(ui.editMsg.msgIdx);
        if (isFinite(mIdx) && mIdx >= 0 && mIdx < room.messages.length && room.messages[mIdx] && room.messages[mIdx].from === 'me') {
          const afterCount = room.messages.length - 1 - mIdx;
          const hasLaterPlayerMsg = afterCount > 0 && room.messages.slice(mIdx + 1).some(function (m) { return m && m.from === 'me'; });
          if (hasLaterPlayerMsg && !confirmed) {
            ui.confirmAction = {
              roomId: roomId,
              type: 'edit',
              msgIdx: mIdx,
              title: '要修改並重新發送嗎？',
              message: '收到新回覆後才會替換這則訊息和後面 ' + afterCount + ' 則對話。失敗或取消時會保留原對話。',
              confirmLabel: '確定重發'
            };
            updateRoomOverlays();
            return;
          }
          const original = room.messages[mIdx];
          if (original.recalled || original.text !== ui.editMsg.origText) {
            ui.errorText = '原訊息已變動，請重新選擇要修改的訊息。';
            updateRoomSurface(false);
            return;
          }
          const nowTs = Date.now();
          const edit = Object.assign({}, original, { text, ts: nowTs, time: formatTimeOf(new Date(nowTs)) });
          delete edit.reactions;
          delete edit.failed;
          if (room.isGroup) { edit.readCount = 0; edit.readText = ''; }
          else edit.read = false;
          beginReplacement(room, mIdx + 1, edit);
          return;
        }
        ui.editMsg = null;
      }

      ui.errorText = '';
      ui.menuOpen = false;

      if (!room.isGroup) clearPendingCallback(roomId);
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
      if (typeof deps.saveDrafts === 'function') deps.saveDrafts();
      flow.batchChars += text.length;
      if (flow.presence === 'ACTIVE') resetIdleTimer(roomId);
      const saved = saveRooms();
      if (!saved) room.messages[room.messages.length - 1].failed = true;

      const input = document.getElementById('chat-input');
      if (input) input.value = '';
      const sendBtn = document.getElementById('chat-send-btn');
      if (sendBtn) sendBtn.disabled = true;

      updateRoomSurface(true);
      if (!saved) return;
      scheduleReadReceipt(roomId);
      scheduleDebouncedDispatch(roomId);
      if (input) input.focus();
    }

    function sendMediaMessage(roomId, kind, rawText, recording) {
      if (!deps.canWriteChat() || getFlow(roomId).reroll?.edit) return;
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room) return;
      const text = String(rawText || '').trim();
      if (!text) return;
      const mediaType = kind === 'photo' ? 'photo' : 'voice';
      if (!room.isGroup) clearPendingCallback(roomId);

      ui.mediaCompose = null;
      ui.errorText = '';
      ui.menuOpen = false;
      ui.selectedMsg = null;
      ui.customReactOpen = false;
      ui.reactDetail = null;

      const flow = getFlow(roomId);
      cancelReplyTimers(flow, true);
      clearFailedFlags(room);

      const nowTs = Date.now();
      const nowText = formatTimeOf(new Date(nowTs));
      const replyPayload = (ui.replyTo && ui.replyTo.roomId === roomId)
        ? { msgIdx: ui.replyTo.msgIdx, senderName: ui.replyTo.senderName, text: ui.replyTo.text }
        : null;
      const dur = recording?.duration || (mediaType === 'voice' ? Math.max(2, Math.min(59, Math.round(text.length / 3.8) + 1)) : 0);
      const mObj = room.isGroup
        ? { from: 'me', text: text, mediaType: mediaType, time: nowText, ts: nowTs, readCount: 0, readText: '' }
        : { from: 'me', text: text, mediaType: mediaType, time: nowText, ts: nowTs, read: false };
      if (dur) mObj.duration = dur;
      if (recording) mObj.recordingId = recording.id;
      if (replyPayload) mObj.replyTo = replyPayload;
      room.messages.push(mObj);
      ui.replyTo = null;
      room.preview = mediaType === 'voice' ? ('［語音 ' + dur + '"］') : '［照片］';
      room.time = nowText;
      room.lastActivityAt = nowTs;
      room.unread = 0;
      flow.batchChars += text.length;
      if (flow.presence === 'ACTIVE') resetIdleTimer(roomId);
      const saved = saveRooms();
      if (!saved) mObj.failed = true;

      updateRoomSurface(true);
      if (!saved) return;
      scheduleReadReceipt(roomId);
      scheduleDebouncedDispatch(roomId);
    }

    function resetRoom(roomId) {
      const idx = getRooms().findIndex(function (r) { return r.id === roomId; });
      const def = DEFAULT_ROOMS.find(function (r) { return r.id === roomId; });
      if (idx < 0 || !def || !def.isTest) return;
      const flow = getFlow(roomId);
      flow.turnSeq += 1;
      cancelReplyTimers(flow, true);
      if (flow.readTimer) { clearTimeout(flow.readTimer); flow.readTimer = null; }
      if (flow.idleTimer) { clearTimeout(flow.idleTimer); flow.idleTimer = null; }
      flow.presence = 'IDLE';
      flow.batchChars = 0;
      flow.readDone = true;
      getRooms()[idx] = cloneData(def);
      getRooms()[idx].unread = 0;
      getRooms()[idx].starterDateTs = startOfLocalDay(Date.now()) - (def.time === '前天' ? 2 : 1) * 86400000;
      ui.menuOpen = false;
      ui.menuPage = 'main';
      ui.confirmClearMem = false;
      ui.errorText = '';
      saveRooms();
      deps.render(true);
    }


    function formatRetroTimeLabel(ts) {
      const d = new Date(ts);
      const pad = function (n) { return String(n).padStart(2, '0'); };
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function pickPastAwakeTs(lastSeenAt, now) {
      const start = Math.max(lastSeenAt + 45 * 60000, now - 18 * 60 * 60000);
      const end = now - 15 * 60000;
      if (end <= start) return now - 20 * 60000;
      for (let i = 0; i < 8; i++) {
        const cand = Math.round(start + Math.random() * (end - start));
        const h = getTaipeiParts(cand).hours;
        if (h >= 8 || h <= 1) return cand;
      }
      return Math.round(start + (end - start) * 0.65);
    }

    async function checkReconnectCatchup() {
      const now = Date.now();
      const sourceRoom = getRooms()[0];
      const st = readReconnectState();
      const dmMode = getProactiveDmMode();
      const grpMode = getProactiveGroupMode();
      if ((dmMode === 'off' && grpMode === 'off') || reconnectRunning || proactiveRequest || document.hidden || roomsChangedElsewhere) {
        touchReconnectSeen(now);
        return;
      }
      if (hasRecentCloudPull()) {
        const syncedSt = readReconnectState();
        syncedSt.lastCatchupAt = now;
        syncedSt.lastSeenAt = now;
        saveReconnectState(syncedSt);
        return;
      }
      if (!isProfileReady(apiState.active)) {
        await loadApiSettings();
      }
      if (getRooms()[0] !== sourceRoom) return;
      if (!isProfileReady(apiState.active) || document.hidden || proactiveRequest) {
        touchReconnectSeen(now);
        return;
      }

      const prevSeenAt = Number(st.lastSeenAt) || 0;
      const dueCallback = dmMode !== 'off' ? findDueCallback(now, true) : null;
      const hasFreshCallback = Boolean(dueCallback && (Number(dueCallback.cb.createdAt) || 0) >= (Number(st.lastCatchupAt) || 0));
      const awayMs = prevSeenAt ? (now - prevSeenAt) : 0;
      const cooldownOk = (now - (Number(st.lastCatchupAt) || 0)) >= RECONNECT_COOLDOWN_MS;
      const groupCooldownOk = (now - (Number(st.groupLastCatchupAt) || 0)) >= RECONNECT_COOLDOWN_MS;

      let targetRoom = null;
      let retroTs = now - 20 * 60000;
      let callbackHint = '';
      let offlineCatchupHint = '';

      const dmAvailable = getTodayProactiveAttempts(now).length < getProactiveConfig().dailyLimit;
      if (dmAvailable && hasFreshCallback) {
        targetRoom = dueCallback.room;
        const cb = dueCallback.cb;
        retroTs = Math.min(now - 60000, Math.max(Number(cb.dueAt) || (now - 15 * 60000), (Number(cb.createdAt) || 0) + 15 * 60000));
        callbackHint = '你在 ' + formatRetroTimeLabel(retroTs) + ' 剛忙完，兌現稍早口頭答應對方的「' + cb.reason + '」，主動留 1～2 則訊息給對方（對方當時已離線，隔了一段時間才上線看到這則留言）。';
        clearPendingCallback(targetRoom.id);
      } else if (dmAvailable && dmMode !== 'off' && cooldownOk && awayMs >= RECONNECT_AWAY_MIN_MS) {
        const globalSilentDays = getGlobalPlayerSilentDays(now);
        if (globalSilentDays < initiative.ROMANCE_SILENCE_STOP_DAYS) {
          const candidates = getRooms().filter(function (r) {
            if (!r || r.isGroup || dmBlockReason(r)) return false;
            const prefs = getMemberProactivePrefs(r.id);
            if (prefs && prefs.level === 'off') return false;
            if (globalSilentDays >= initiative.FRIEND_SILENCE_STOP_DAYS && !isMemberRomanceActive(r.id)) return false;
            return true;
          });
          if (candidates.length) {
            const priority = candidates.filter(function (r) { return isMemberPriorityProactive(r.id); });
            const pool = priority.length ? priority : candidates;
            targetRoom = pool[randomBetween(0, pool.length - 1)];
            retroTs = pickPastAwakeTs(prevSeenAt, now);
            offlineCatchupHint = '這是你在 ' + formatRetroTimeLabel(retroTs) + '（對方不在線期間）自然想到對方、隨手留下的 1～2 則輕鬆私訊；對方現在重新上線才看到。';
          }
        }
      }

      if (targetRoom) {
        const latestSt = readReconnectState();
        latestSt.lastCatchupAt = now;
        latestSt.lastSeenAt = now;
        saveReconnectState(latestSt);

        reconnectRunning = true;
        try {
          const memberPrefs = getMemberProactivePrefs(targetRoom.id);
          const drawnStyle = initiative.drawStyle(memberPrefs.styles, isMemberRomanceActive(targetRoom.id));
          const proactiveMeta = {
            manual: false,
            style: drawnStyle,
            level: memberPrefs.level,
            note: memberPrefs.note,
            callbackHint: callbackHint,
            offlineCatchupHint: offlineCatchupHint,
            silentDays: evaluateDm(targetRoom, now).silentDays
          };
          if (!recordProactiveAttempt(targetRoom.id, now)) return;
          const trace = window.MaydayDiagnostics.begin('chat', memberDisplayName(targetRoom.id) + ' · 回線私訊', { info: { 模式: '回線私訊' } });
          trace.hide(apiState.active?.apiKey);
          trace.content('告訴 AI', targetRoom.aiNote?.text);
          try {
            const promptMsgs = buildChatMessages(targetRoom, true, proactiveMeta, trace);
            const result = await getConnection().callLLM(promptMsgs, null, null, apiState.active, null, trace);
            if (roomsChangedElsewhere || !getRooms().includes(targetRoom)) { trace.finish('已取消或房間變更', 'cancel'); return; }
            const opening = parseChatResponse(result.content, targetRoom.id, true);
            trace.step('辨識訊息', { 氣泡數: opening.bubbles.length, 不回覆: !!opening.noReply });
            trace.finish(opening.noReply || !opening.bubbles.length ? '未發送回線私訊' : '已收到回線私訊');
            if (!opening.noReply && opening.bubbles.length) {
              const bubbles = opening.bubbles.slice(0, 2);
              recordSpokenMemoryHits(targetRoom.id, bubbles.map(function (b) { return b && b.text || ''; }).join('\n'));
              bubbles.forEach(function (b, idx) {
                pushIncomingDmBubble(targetRoom.id, b.text, idx === 0, true, retroTs + idx * 45000);
              });
            }
          } catch (traceErr) {
            trace.fail(traceErr);
            throw traceErr;
          }
        } catch (e) {
          // 離線補訊失敗安靜略過，不彈錯打擾玩家
        } finally {
          reconnectRunning = false;
        }
        return;
      }

      // 若本次未補發私訊，且群組開啟了「上線時接收」或「他們隨時能聊」且離開超過 4 小時，補一段群聊
      if (grpMode !== 'off' && groupCooldownOk && awayMs >= RECONNECT_AWAY_MIN_MS) {
        const groupRoom = getRooms().find(function (r) { return r && r.id === GROUP_ROOM_ID; });
        const gFlow = getFlow(GROUP_ROOM_ID);
        const gCfg = groupConfig(now);
        const effLimit = groupRoom ? getEffectiveGroupLimit(groupRoom, gCfg, now) : 0;
        if (groupRoom && gCfg.used < effLimit && !gFlow.playingBubbles && !gFlow.groupTest && !gFlow.abortController && !ui.drafts[GROUP_ROOM_ID]) {
          const latestSt = readReconnectState();
          latestSt.groupLastCatchupAt = now;
          latestSt.lastSeenAt = now;
          saveReconnectState(latestSt);
          const gRetroTs = pickPastAwakeTs(prevSeenAt, now);
          const speakers = MEMBER_IDS.slice();
          reconnectRunning = true;
          try {
            const trace = window.MaydayDiagnostics.begin('chat', '群聊 · 回線', { info: { 模式: '群聊回線' } });
            trace.hide(apiState.active?.apiKey);
            trace.content('告訴 AI', groupRoom.aiNote?.text);
            try {
              const promptMsgs = buildGroupMessages(groupRoom, speakers, false, trace);
              if (promptMsgs.length) {
                promptMsgs[promptMsgs.length - 1].content += '\n\n【離線期間群聊】這是你們在 ' + formatRetroTimeLabel(gRetroTs) + '（玩家不在線期間）聊的一小段輕鬆日常（3～6 則即可），玩家重新上線時才會看到。';
              }
              if (!recordProactiveGroupAttempt(now)) { trace.finish('已達上限，取消發送', 'cancel'); return; }
              const result = await getConnection().callLLM(promptMsgs, null, null, apiState.active, null, trace);
              if (roomsChangedElsewhere || !getRooms().includes(groupRoom)) { trace.finish('已取消或房間變更', 'cancel'); return; }
              const parsed = parseGroupChatResponse(result.content, groupRoom, 6);
              const bubbles = (parsed.bubbles || []).filter(function (item) { return speakers.includes(item.senderId); }).slice(0, 6);
              trace.step('辨識訊息', { 氣泡數: bubbles.length });
              trace.finish(bubbles.length ? '已收到群聊回線' : '未發送群聊回線');
              if (bubbles.length) {
                recordSpokenMemoryHits(GROUP_ROOM_ID, bubbles.map(function (b) { return b && b.text || ''; }).join('\n'));
                const viewingGroup = isChatOpen() && ui.view === 'room' && ui.activeRoomId === GROUP_ROOM_ID;
                bubbles.forEach(function (b, idx) {
                  const bTs = gRetroTs + idx * 35000;
                  const bTime = formatTimeOf(new Date(bTs));
                  groupRoom.messages.push({ from: 'them', senderId: b.senderId, text: b.text, time: bTime, ts: bTs });
                  groupRoom.preview = memberDisplayName(b.senderId) + '：' + b.text;
                  groupRoom.time = bTime;
                  groupRoom.lastActivityAt = Math.max(Number(groupRoom.lastActivityAt) || 0, bTs);
                  if (!viewingGroup) groupRoom.unread = (groupRoom.unread || 0) + 1;
                });
                saveRooms();
                if (viewingGroup) {
                  updateRoomSurface(true);
                } else if (ui.view === 'list') {
                  const resultsEl = document.getElementById('chat-list-results');
                  if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
                } else if (ui.view === 'room') {
                  refreshRoomBackUnreadBadge();
                }
              }
            } catch (traceErr) {
              trace.fail(traceErr);
              throw traceErr;
            }
          } catch (e) {
            // 群聊補訊失敗安靜略過
          } finally {
            reconnectRunning = false;
          }
          return;
        }
      }

      touchReconnectSeen(now);
    }

    return {
      flows,
      getProactiveRequest: function () { return proactiveRequest; },
      getProactiveError: function () { return proactiveError; },
      getRoomsChangedElsewhere: function () { return roomsChangedElsewhere; },
      setRoomsChangedElsewhere: function (val) { roomsChangedElsewhere = Boolean(val); },
      getGroupError: function () { return groupError; },
      setGroupError: function (val) { groupError = String(val || ''); },
      dismissDmNotification,
      showDmNotification,
      refreshRoomBackUnreadBadge,
      getPendingCallbackForRoom,
      getBusyReleaseForMember,
      getCalendarBoostForMember,
      readProactiveAttempts,
      recordProactiveAttempt,
      nextProactiveTime,
      cancelProactiveDm,
      setProactiveDm,
      readReconnectState,
      saveReconnectState,
      isReconnectEnabled,
      setReconnectEnabled,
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
      triggerPostCallMessage,
      resetRoom
    };
  }

  return { create };
})();
