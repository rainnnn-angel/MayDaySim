/* 聊天室 Cloudflare 背景主動私訊、主動群聊與像 Line 一樣的手機鎖屏通知（Phase 2 Step 2.1 + 2.2，預設關閉）
   開啟後，會將最新小抄、作息排程與加密 AI 設定同步至 Cloudflare，
   關掉網頁後仍能依原本作息與多日降溫休眠規則主動傳訊並推播，點開即秒領回。 */
window.MaydayChatBgPush = (function () {
  const STORAGE_KEY = 'mayday_sim_chat_bg_v1';
  const SYNC_DEBOUNCE_MS = 2500;
  const MAX_SYNC_BYTES = 440 * 1024;

  function randomHex(byteCount) {
    const arr = new Uint8Array(byteCount);
    if (window.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function makeDeviceId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'dev-' + randomHex(16);
  }

  function getActiveChatSaveId() {
    try {
      return String(localStorage.getItem('mayday_sim_chat_saves_active_v1') || '').trim() || 'default';
    } catch (e) {
      return 'default';
    }
  }

  function readState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        enabled: Boolean(parsed && parsed.enabled),
        pausedBySave: Boolean(parsed && parsed.pausedBySave),
        pendingDisable: Boolean(parsed && parsed.pendingDisable),
        hidePreview: Boolean(parsed && parsed.hidePreview),
        groupDigest: (parsed && typeof parsed.groupDigest === 'boolean') ? parsed.groupDigest : true,
        deviceId: (parsed && typeof parsed.deviceId === 'string' && parsed.deviceId) ? parsed.deviceId : '',
        token: (parsed && typeof parsed.token === 'string' && parsed.token) ? parsed.token : '',
        lastSyncedAt: Number(parsed && parsed.lastSyncedAt) || 0,
        testBurstUntil: Number(parsed && parsed.testBurstUntil) || 0,
        syncedSaveId: (parsed && typeof parsed.syncedSaveId === 'string') ? parsed.syncedSaveId : '',
        replySaveMap: (parsed && parsed.replySaveMap && typeof parsed.replySaveMap === 'object' && !Array.isArray(parsed.replySaveMap)) ? parsed.replySaveMap : {},
        stashedBySave: (parsed && parsed.stashedBySave && typeof parsed.stashedBySave === 'object' && !Array.isArray(parsed.stashedBySave)) ? parsed.stashedBySave : {}
      };
    } catch (e) {
      return {
        enabled: false, pausedBySave: false, pendingDisable: false, hidePreview: false, groupDigest: true,
        deviceId: '', token: '', lastSyncedAt: 0, testBurstUntil: 0,
        syncedSaveId: '', replySaveMap: {}, stashedBySave: {}
      };
    }
  }

  function writeState(st) {
    try {
      const rawMap = (st.replySaveMap && typeof st.replySaveMap === 'object') ? st.replySaveMap : {};
      const mapKeys = Object.keys(rawMap);
      const trimmedMap = {};
      mapKeys.slice(-40).forEach(function (k) { if (rawMap[k]) trimmedMap[k] = String(rawMap[k]); });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        enabled: Boolean(st.enabled),
        pausedBySave: Boolean(st.pausedBySave),
        pendingDisable: Boolean(st.pendingDisable),
        hidePreview: Boolean(st.hidePreview),
        groupDigest: typeof st.groupDigest === 'boolean' ? st.groupDigest : true,
        deviceId: st.deviceId || '',
        token: st.token || '',
        lastSyncedAt: Number(st.lastSyncedAt) || 0,
        testBurstUntil: Number(st.testBurstUntil) || 0,
        syncedSaveId: typeof st.syncedSaveId === 'string' ? st.syncedSaveId : '',
        replySaveMap: trimmedMap,
        stashedBySave: (st.stashedBySave && typeof st.stashedBySave === 'object') ? st.stashedBySave : {}
      }));
    } catch (e) { /* ignore */ }
  }

  function ensureCredentials(st) {
    let changed = false;
    if (!st.deviceId) {
      st.deviceId = makeDeviceId();
      changed = true;
    }
    if (!st.token) {
      st.token = randomHex(32);
      changed = true;
    }
    if (changed) writeState(st);
    return st;
  }

  function getHelperUrl() {
    const fallback = (window.AIRP_DATA && window.AIRP_DATA.BG_HELPER_DEFAULT_URL) || '';
    const raw = String(fallback || '').trim().replace(/\/+$/, '');
    if (!raw) return '';
    try {
      const u = new URL(raw);
      if (u.protocol === 'https:') return u.origin + u.pathname.replace(/\/+$/, '');
      if (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/i.test(u.hostname)) {
        return u.origin + u.pathname.replace(/\/+$/, '');
      }
    } catch (e) { /* ignore */ }
    return '';
  }

  function getVapidPublicKey() {
    return String((window.AIRP_DATA && window.AIRP_DATA.BG_HELPER_VAPID_PUBLIC_KEY) || '').trim();
  }

  function isPushSupported() {
    if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    if (typeof window === 'undefined' || !('PushManager' in window) || !('Notification' in window)) return false;
    return Boolean(getVapidPublicKey() && getHelperUrl());
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const out = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i++) out[i] = rawData.charCodeAt(i);
    return out;
  }

  async function getOrRegisterSw() {
    const existing = await navigator.serviceWorker.getRegistration('./sw.js');
    if (existing) {
      existing.update().catch(function () {});
      return existing;
    }
    await navigator.serviceWorker.register('./sw.js');
    return await navigator.serviceWorker.ready;
  }

  async function getPushSubscriptionData(requestPermission) {
    if (!isPushSupported()) return { ok: false, error: '目前環境不支援手機鎖屏推播（iPhone 需先「加入主畫面」並從主畫面開啟）' };
    let perm = Notification.permission;
    if (perm === 'default' && requestPermission) {
      perm = await Notification.requestPermission();
    }
    if (perm !== 'granted') {
      return { ok: false, error: '尚未允許通知權限，請在瀏覽器或手機設定中允許通知後再試' };
    }
    const reg = await getOrRegisterSw();
    if (!reg || !reg.pushManager) {
      return { ok: false, error: '此瀏覽器不支援背景推播' };
    }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey())
      });
    }
    const json = sub && typeof sub.toJSON === 'function' ? sub.toJSON() : null;
    if (!json || !json.endpoint || !json.keys || !json.keys.p256dh || !json.keys.auth) {
      return { ok: false, error: '無法取得推播訂閱資訊，請重新整理後再試' };
    }
    return {
      ok: true,
      subscription: {
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth
      }
    };
  }

  async function postJson(path, body, keepalive) {
    const helperUrl = getHelperUrl();
    if (!helperUrl) throw new Error('尚未設定雲端幫手網址');
    const res = await fetch(helperUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: Boolean(keepalive)
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok) {
      throw new Error((data && data.error) || ('雲端幫手回應錯誤（HTTP ' + res.status + '）'));
    }
    return data;
  }

  function create(deps) {
    const {
      memberIds,
      members,
      initiative,
      getRooms,
      saveRooms,
      getPlayerProfile,
      getProactiveConfig,
      getMemberProactivePrefs,
      getProactiveDmMode,
      getProactiveGroupMode,
      groupConfig,
      recordProactiveGroupAttempt,
      groupDisplayTitle,
      getApiProfile,
      loadApiSettings,
      formatApiBaseUrl,
      buildChatMessages,
      buildGroupMessages,
      getMemberLiveStatus,
      getCalendarBoostForMember,
      getPendingCallbackForRoom,
      getBusyReleaseForMember,
      readProactiveAttempts,
      recordProactiveAttempt,
      formatTimeOf,
      isChatOpen,
      getUi,
      updateRoomSurface,
      renderListResultsHTML,
      refreshRoomBackUnreadBadge,
      onCloudReplies,
      render
    } = deps;

    let runtimeStatus = '';
    let runtimeBusy = false;
    let testBurstStatus = '';
    let testBurstBusy = false;
    let syncTimer = null;
    let syncVersion = 0;
    let syncTail = null;
    let queuedSync = null;
    let enabling = false;
    let pullInFlight = null;
    let lastCloudPullAt = 0;

    function getTestBurstState() {
      const st = readState();
      const active = Number(st.testBurstUntil || 0) > Date.now();
      return {
        supported: isPushSupported(),
        active: active,
        busy: testBurstBusy,
        status: testBurstStatus
      };
    }

    function getState() {
      const st = readState();
      return {
        supported: isPushSupported(),
        enabled: st.enabled,
        pausedBySave: st.pausedBySave,
        pendingDisable: st.pendingDisable,
        enabling,
        hidePreview: st.hidePreview,
        groupDigest: st.groupDigest,
        lastSyncedAt: st.lastSyncedAt,
        busy: runtimeBusy || enabling,
        status: runtimeStatus || (st.pendingDisable && !st.enabled ? '已關閉本機通知，等待恢復網路後同步給雲端' : '')
      };
    }

    function isAnyProactiveFull() {
      const dmFull = typeof getProactiveDmMode === 'function' && getProactiveDmMode() === 'full';
      const grpFull = typeof getProactiveGroupMode === 'function' && getProactiveGroupMode() === 'full';
      return dmFull || grpFull;
    }

    function setStatus(msg) {
      runtimeStatus = String(msg || '');
    }

    function hadRecentPull(withinMs) {
      return lastCloudPullAt > 0 && (Date.now() - lastCloudPullAt) < (withinMs || 15000);
    }

    function isReplyBgReady(apiProfile) {
      const st = readState();
      if (!st.enabled || !st.deviceId || !st.token) return false;
      if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
      if (!getHelperUrl()) return false;
      if (apiProfile && apiProfile.baseUrl) {
        const rawUrl = String(apiProfile.baseUrl || '').trim();
        const formatted = (typeof formatApiBaseUrl === 'function' ? formatApiBaseUrl(rawUrl) : rawUrl) || rawUrl;
        if (!/^https:\/\//i.test(formatted)) return false;
      }
      return true;
    }

    async function requestBgReply(opts) {
      const st = readState();
      const helperUrl = getHelperUrl();
      if (!st.enabled || !st.deviceId || !st.token || !helperUrl) {
        throw new Error('雲端背景幫手未啟用');
      }
      const profile = opts.apiProfile || getApiProfile();
      let apiPayload;
      if (profile && profile.baseUrl && profile.apiKey && profile.model) {
        const rawBaseUrl = String(profile.baseUrl || '').trim().replace(/\/+$/, '');
        const baseUrl = (typeof formatApiBaseUrl === 'function' ? formatApiBaseUrl(rawBaseUrl) : rawBaseUrl) || rawBaseUrl;
        if (/^https:\/\//i.test(baseUrl)) {
          const temp = parseFloat(profile.temperature);
          apiPayload = {
            baseUrl: baseUrl,
            apiKey: String(profile.apiKey || '').trim(),
            model: String(profile.model || '').trim(),
            temperature: isNaN(temp) ? 0.85 : temp
          };
        }
      }
      const bodyObj = {
        deviceId: st.deviceId,
        token: st.token,
        saveId: getActiveChatSaveId(),
        replyId: opts.replyId,
        roomId: opts.roomId,
        isGroup: Boolean(opts.isGroup),
        roomTitle: opts.roomTitle || '',
        messages: opts.messages || [],
        clientHidden: Boolean(opts.clientHidden),
        hidePreview: Boolean(st.hidePreview),
        groupDigest: Boolean(st.groupDigest)
      };
      if (apiPayload) bodyObj.api = apiPayload;
      // 記下這筆背景回覆屬於哪條聊天世界線，避免離線切檔後回覆落在別條世界線
      if (opts && opts.replyId) {
        const curSt = readState();
        curSt.replySaveMap[String(opts.replyId)] = getActiveChatSaveId();
        writeState(curSt);
      }

      let bodyStr = JSON.stringify(bodyObj);
      let useKeepalive = false;
      if (opts.clientHidden) {
        const measureBytes = function (s) {
          try { return new TextEncoder().encode(s).length; } catch (e) { return s.length * 3; }
        };
        let bytes = measureBytes(bodyStr);
        // 瀏覽器 keepalive 上限約 64KB；群聊若在 2.5 秒防抖內立刻跳出，優先精簡較舊對話讓請求一定送出
        if (bytes >= 58000 && Array.isArray(bodyObj.messages) && bodyObj.messages.length > 4) {
          const sys = bodyObj.messages[0];
          let tail = bodyObj.messages.slice(1);
          while (bytes >= 58000 && tail.length > 2) {
            tail = tail.slice(Math.max(1, Math.floor(tail.length / 3)));
            bodyObj.messages = [sys].concat(tail);
            bodyStr = JSON.stringify(bodyObj);
            bytes = measureBytes(bodyStr);
          }
        }
        if (bytes >= 58000 && Array.isArray(bodyObj.messages) && bodyObj.messages[0] && typeof bodyObj.messages[0].content === 'string') {
          const over = bytes - 54000;
          const cutChars = Math.max(500, Math.ceil(over / 2));
          const sysContent = bodyObj.messages[0].content;
          if (sysContent.length > cutChars + 2000) {
            bodyObj.messages = [{ role: bodyObj.messages[0].role, content: sysContent.slice(0, sysContent.length - cutChars) }].concat(bodyObj.messages.slice(1));
            bodyStr = JSON.stringify(bodyObj);
            bytes = measureBytes(bodyStr);
          }
        }
        useKeepalive = bytes < 60000;
      }

      const res = await fetch(helperUrl + '/api/chat/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyStr,
        signal: opts.signal || undefined,
        keepalive: useKeepalive
      });
      opts.trace?.step('收到背景幫手回應',{HTTP:res.status, 請求字數:bodyStr.length});
      let data = null;
      try { data = await res.json(); } catch (e) { /* ignore */ }
      if (!res.ok) {
        const err = new Error((data && data.error) || ('背景幫手回應錯誤（HTTP ' + res.status + '）'));
        err.httpStatus = res.status;
        err.serviceMessage = data?.error?.message ?? data?.error;
        throw err;
      }
      if (data && data.deliveredBg) {
        const err = new Error('已切到背景繼續回覆');
        err.bgDetached = true;
        throw err;
      }
      if (data && data.cancelled) {
        const err = new Error('已取消回覆');
        err.aborted = true;
        throw err;
      }
      return { content: String((data && data.content) || ''), usage:data?.usage, model:data?.model, finish:data?.finish_reason };
    }

    function detachBgReply(replyId) {
      const st = readState();
      if (!replyId || !st.deviceId || !st.token || !getHelperUrl()) return;
      postJson('/api/chat/reply/detach', {
        deviceId: st.deviceId,
        token: st.token,
        replyId: replyId
      }, true).catch(function () {});
    }

    function cancelBgReply(replyId) {
      const st = readState();
      if (!replyId || !st.deviceId || !st.token || !getHelperUrl()) return;
      postJson('/api/chat/reply/cancel', {
        deviceId: st.deviceId,
        token: st.token,
        replyId: replyId
      }, true).catch(function () {});
    }

    function notifyRemainingBubbles(opts) {
      const st = readState();
      if (!st.enabled || !st.deviceId || !st.token || !getHelperUrl()) return;
      const list = (opts && Array.isArray(opts.bubbles)) ? opts.bubbles : [];
      if (!list.length) return;
      postJson('/api/chat/reply/notify', {
        deviceId: st.deviceId,
        token: st.token,
        roomId: opts.roomId,
        isGroup: Boolean(opts.isGroup),
        roomTitle: opts.roomTitle || '',
        groupDigest: Boolean(st.groupDigest),
        bubbles: list.slice(0, opts.isGroup ? 10 : 5).map(function (b) {
          return {
            text: String((b && b.text) || '').slice(0, 200),
            senderId: (b && b.senderId) ? String(b.senderId) : undefined,
            mediaType: (b && (b.mediaType === 'voice' || b.mediaType === 'photo')) ? b.mediaType : undefined
          };
        })
      }, true).catch(function () {});
    }

    function build24hSchedule(charId, nowMs) {
      const stepMs = 30 * 60 * 1000;
      const slots = [];
      for (let i = 0; i < 48; i++) {
        const t = nowMs + i * stepMs;
        let live = null;
        try { live = getMemberLiveStatus(charId, t, { readonly: true }); } catch (e) { live = null; }
        const label = (live && live.label) || '日常空檔';
        const state = (live && (live.state === 'sleeping' || (live.rhythm && live.rhythm.state === 'sleeping')))
          ? 'sleeping'
          : (live && live.state === 'busy' ? 'busy'
            : (live && live.state === 'winding_down' ? 'winding_down'
              : (live && live.rhythm && live.rhythm.state === 'waking' ? 'waking'
                : (live && live.state === 'fun' ? 'fun' : 'normal'))));
        const category = (live && live.category) || '';
        const bandBusy = Boolean(live && live.bandActivity && live.bandActivity.state === 'busy');
        const bandTogether = Boolean(live && live.bandActivity);
        const prev = slots[slots.length - 1];
        if (prev && prev.label === label && prev.state === state && prev.bandBusy === bandBusy && prev.bandTogether === bandTogether) {
          prev.endMs = t + stepMs;
        } else {
          slots.push({
            startMs: t,
            endMs: t + stepMs,
            label: label,
            state: state,
            category: category,
            bandBusy: bandBusy,
            bandTogether: bandTogether
          });
        }
      }
      return slots;
    }

    function getMemberTimestamps(room) {
      let lastContact = null;
      let lastPlayerAt = null;
      let unansweredAt = null;
      let unansweredCount = 0;
      const msgs = (room && Array.isArray(room.messages)) ? room.messages : [];
      for (let i = msgs.length - 1; i >= 0; i--) {
        const m = msgs[i];
        if (!m || m.demo) continue;
        const ts = (typeof m.ts === 'number' && Number.isFinite(m.ts) && m.ts > 0) ? m.ts : null;
        if (lastContact === null && ts) lastContact = ts;
        if (m.from === 'me') {
          if (lastPlayerAt === null && ts) lastPlayerAt = ts;
          break;
        }
        if (m.from === 'them' && m.proactive && !m.ny2027) {
          unansweredCount += 1;
          if (unansweredAt === null && ts) unansweredAt = ts;
        }
      }
      if (lastPlayerAt === null) {
        for (let i = msgs.length - 1; i >= 0; i--) {
          const m = msgs[i];
          if (m && !m.demo && m.from === 'me' && typeof m.ts === 'number' && m.ts > 0) {
            lastPlayerAt = m.ts;
            break;
          }
        }
      }
      return { lastContact, lastPlayerAt, unansweredAt, unansweredCount };
    }

    function buildSyncPayload(st, sub, profile) {
      const now = Date.now();
      const cfg = getProactiveConfig();
      const playerProf = getPlayerProfile();
      const rooms = getRooms();
      const dmFull = typeof getProactiveDmMode === 'function' && getProactiveDmMode() === 'full';
      const grpFull = typeof getProactiveGroupMode === 'function' && getProactiveGroupMode() === 'full';
      const scheduleCache = {};
      memberIds.forEach(function (charId) {
        scheduleCache[charId] = build24hSchedule(charId, now);
      });
      const memberPacks = [];

      memberIds.forEach(function (charId) {
        const room = rooms.find(function (r) { return r && !r.isGroup && r.id === charId; });
        if (!room) return;
        const prefs = getMemberProactivePrefs(charId);
        if (prefs && prefs.level === 'off') return;
        if (!dmFull) return;
        const relObj = playerProf && playerProf.relations && playerProf.relations[charId];
        const relation = (relObj && relObj.relation) || '好朋友';
        const isRom = initiative.isRomanceRelation(relation);
        const drawnStyle = initiative.drawStyle(prefs.styles, isRom);
        const calBoost = getCalendarBoostForMember ? getCalendarBoostForMember(charId, now) : null;
        const recentBusy = getBusyReleaseForMember ? getBusyReleaseForMember(charId) : null;
        const pendingCb = getPendingCallbackForRoom ? getPendingCallbackForRoom(charId) : null;
        const tsInfo = getMemberTimestamps(room);

        const background = {};
        let baseMessages = [];
        try {
          baseMessages = buildChatMessages(room, true, { background }) || [];
        } catch (e) {
          return;
        }
        if (!baseMessages.length) return;

        memberPacks.push({
          id: charId,
          name: (members[charId] && members[charId].name) || '',
          relation: relation,
          level: prefs.level || 'follow',
          times: Array.isArray(prefs.times) ? prefs.times : [],
          styleHint: drawnStyle ? (drawnStyle.label + '：' + drawnStyle.hint) : '',
          note: prefs.note || '',
          lastContact: tsInfo.lastContact,
          lastPlayerAt: tsInfo.lastPlayerAt,
          unansweredAt: tsInfo.unansweredAt,
          unansweredCount: tsInfo.unansweredCount,
          hasUnread: Number(room.unread || 0) > 0,
          calendarPoints: calBoost ? Number(calBoost.points) || 0 : 0,
          plans: background.plans,
          updates: background.updates,
          recentBusy: recentBusy ? { label: recentBusy.label, endedAt: recentBusy.endedAt } : null,
          pendingCallback: pendingCb ? {
            reason: pendingCb.reason,
            dueAt: pendingCb.dueAt,
            expiresAt: pendingCb.expiresAt,
            createdAt: pendingCb.createdAt,
            allowWhileSleeping: Boolean(pendingCb.allowWhileSleeping)
          } : null,
          schedule: scheduleCache[charId] || [],
          baseMessages: baseMessages
        });
      });

      let groupPack = null;
      const groupRoom = rooms.find(function (r) { return r && r.isGroup; });
      if (grpFull && groupRoom && typeof buildGroupMessages === 'function') {
        let gFullMsgs = [];
        try {
          gFullMsgs = buildGroupMessages(groupRoom, memberIds, false) || [];
        } catch (e) {
          gFullMsgs = [];
        }
        const gBaseWithoutLive = gFullMsgs.length > 1 ? gFullMsgs.slice(0, -1) : gFullMsgs;
        const gSys = gBaseWithoutLive[0] ? [gBaseWithoutLive[0]] : [];
        const gHist = gBaseWithoutLive.slice(1).slice(-14);
        const gBaseMessages = gSys.concat(gHist);
        if (gBaseMessages.length) {
          const gCfg = typeof groupConfig === 'function' ? groupConfig(now) : { limit: 3, used: 0, day: '', last: 0 };
          const gTsInfo = getMemberTimestamps(groupRoom);
          groupPack = {
            roomId: groupRoom.id,
            title: (typeof groupDisplayTitle === 'function' ? groupDisplayTitle(groupRoom) : '') || '五月天群組',
            enabled: true,
            limit: gCfg.limit,
            used: gCfg.used,
            day: gCfg.day || '',
            last: Math.max(Number(gCfg.last) || 0, Number(groupRoom.lastActivityAt) || 0),
            lastPlayerAt: gTsInfo.lastPlayerAt,
            schedules: scheduleCache,
            baseMessages: gBaseMessages
          };
        }
      }

      const rawBaseUrl = String(profile.baseUrl || '').trim().replace(/\/+$/, '');
      const baseUrl = (typeof formatApiBaseUrl === 'function' ? formatApiBaseUrl(rawBaseUrl) : rawBaseUrl) || rawBaseUrl;
      const temp = parseFloat(profile.temperature);

      const payload = {
        deviceId: st.deviceId,
        token: st.token,
        api: {
          baseUrl: baseUrl,
          apiKey: String(profile.apiKey || '').trim(),
          model: String(profile.model || '').trim(),
          temperature: isNaN(temp) ? 0.85 : temp
        },
        pushSubscription: sub,
        hidePreview: Boolean(st.hidePreview),
        groupDigest: Boolean(st.groupDigest),
        dailyLimit: dmFull ? cfg.dailyLimit : 0,
        followUpMode: cfg.followUpMode || 'off',
        attempts: readProactiveAttempts ? readProactiveAttempts(now) : [],
        members: memberPacks,
        group: groupPack
      };

      // Trim history gently if payload ever approaches 440KB
      let encodedLen = new TextEncoder().encode(JSON.stringify(payload)).length;
      for (const keep of [20, 14, 10, 6]) {
        if (encodedLen <= MAX_SYNC_BYTES) break;
        payload.members.forEach(function (m) {
          if (m.baseMessages.length > keep + 1) {
            m.baseMessages = [m.baseMessages[0]].concat(m.baseMessages.slice(-keep));
          }
        });
        encodedLen = new TextEncoder().encode(JSON.stringify(payload)).length;
      }
      if (encodedLen > MAX_SYNC_BYTES) {
        if (payload.group && payload.group.baseMessages && payload.group.baseMessages.length > 7) {
          payload.group.baseMessages = [payload.group.baseMessages[0]].concat(payload.group.baseMessages.slice(-6));
        }
      }
      return payload;
    }

    // 同一時間只送一份設定。等待中的修改共用下一次同步，輪到時才讀取最新內容。
    function enqueueSettings(run) {
      const task = syncTail ? syncTail.then(run, run) : run();
      syncTail = task;
      const done = () => { if (syncTail === task) syncTail = null; };
      task.then(done, done);
      return task;
    }

    function syncNow(opts = {}) {
      if (deps.isChatPaused?.()) return Promise.resolve({ ok: false, skipped: true });
      const st = readState();
      if ((!st.enabled && !opts.forceEnable && !enabling) || !isAnyProactiveFull()) {
        return Promise.resolve({ ok: false, skipped: true });
      }
      if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
      }
      if (queuedSync) {
        const options = queuedSync.options;
        options.keepalive ||= opts.keepalive;
        options.silent = options.silent && opts.silent;
        options.forceEnable ||= opts.forceEnable;
        options.requestPermission ||= opts.requestPermission;
        return queuedSync.task;
      }
      const job = { options: { ...opts }, version: syncVersion };
      queuedSync = job;
      job.task = enqueueSettings(async function () {
        if (queuedSync === job) queuedSync = null;
        if (job.version !== syncVersion) return { ok: false, skipped: true };
        return sendSettings(job.options, job.version);
      });
      return job.task;
    }

    async function sendSettings(options, version) {
      const st = readState();
      if (!st.enabled && !options.forceEnable) return { ok: false, skipped: true };
      if (!isAnyProactiveFull()) return { ok: false, skipped: true };
      try {
        ensureCredentials(st);
        let profile = getApiProfile();
        if (!profile || !profile.apiKey || !profile.baseUrl || !profile.model) {
          if (typeof loadApiSettings === 'function') await loadApiSettings();
          if (version !== syncVersion) return { ok: false, skipped: true };
          profile = getApiProfile();
        }
        if (!profile || !profile.apiKey || !profile.baseUrl || !profile.model) {
          throw new Error('請先在主線設定填寫有效的 AI 連線與 API Key');
        }
        if (!/^https:\/\//i.test(String(profile.baseUrl || '').trim())) {
          throw new Error('為了保護金鑰，鎖屏通知只接受 https:// 開頭的 AI 網址');
        }

        const subRes = await getPushSubscriptionData(Boolean(options.requestPermission));
        if (version !== syncVersion || !isAnyProactiveFull()) return { ok: false, skipped: true };
        if (!subRes.ok) throw new Error(subRes.error);

        const payload = buildSyncPayload(readState(), subRes.subscription, profile);
        payload.saveId = getActiveChatSaveId();
        payload.newYear2027 = deps.newYearChat?.syncData();
        if (!payload.members.length && !(payload.group && payload.group.enabled)) {
          throw new Error('目前主動私訊與主動群聊皆無可同步對象，請至少開啟一位成員或主動群聊');
        }

        let useKeepalive = Boolean(options.keepalive);
        if (useKeepalive) {
          try {
            if (new TextEncoder().encode(JSON.stringify(payload)).length >= 60000) useKeepalive = false;
          } catch (e) { useKeepalive = false; }
        }
        await postJson('/api/chat/sync', payload, useKeepalive);
        if (version !== syncVersion) return { ok: false, skipped: true };
        const current = readState();
        if (options.forceEnable) {
          current.enabled = true;
          current.pausedBySave = false;
        }
        current.pendingDisable = false;
        current.syncedSaveId = payload.saveId;
        current.lastSyncedAt = Date.now();
        writeState(current);
        if (payload.hidePreview === current.hidePreview) {
          setStatus('已同步（' + formatTimeOf(new Date(current.lastSyncedAt)) + '）');
        }
        return { ok: true };
      } catch (err) {
        if (version !== syncVersion) return { ok: false, skipped: true };
        const msg = (err && err.message) ? err.message : '同步失敗，請稍後再試';
        if (!options.silent && (!queuedSync || queuedSync.options.silent)) setStatus(msg);
        return { ok: false, error: msg };
      }
    }

    function scheduleSync() {
      const st = readState();
      if ((!st.enabled && !enabling) || !isAnyProactiveFull()) return;
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(function () {
        syncTimer = null;
        syncNow({ silent: true });
      }, SYNC_DEBOUNCE_MS);
    }

    async function enable(resume = false) {
      if (enabling) {
        scheduleSync();
        return;
      }
      const version = syncVersion;
      enabling = true;
      if (!resume) {
        setStatus('正在請求通知權限並同步…');
        render(false);
      }
      const res = await syncNow({ forceEnable: true, requestPermission: !resume, silent: resume });
      if (version !== syncVersion) return res;
      enabling = false;
      if (!resume) render(false);
      return res;
    }

    // 切到沒有全天主動訊息的存檔時，停止上一份存檔的雲端排程。
    // 只有本機先前啟用過、因切檔暫停的通知，才會在切回時恢復。
    async function syncAfterSaveSwitch() {
      await pullNow();
      const st = readState();
      if (!isAnyProactiveFull()) {
        if (st.enabled || enabling) await disable(true, st.enabled || st.pausedBySave);
        return;
      }
      if (st.pausedBySave && !enabling) await enable(true);
      else if (st.enabled || enabling) await syncNow({ silent: true });
    }

    async function retryPendingDisable(silent) {
      const st = readState();
      if (!st.pendingDisable || st.enabled || !st.deviceId || !st.token || !getHelperUrl()) return false;
      let confirmed = false;
      await enqueueSettings(async function () {
        const cur = readState();
        if (!cur.pendingDisable || cur.enabled) return;
        try {
          await postJson('/api/chat/disable', { deviceId: cur.deviceId, token: cur.token, pause: cur.pausedBySave }, true);
          const latest = readState();
          if (!latest.enabled) {
            latest.pendingDisable = false;
            writeState(latest);
            confirmed = true;
            if (!silent || runtimeStatus.indexOf('等待恢復網路') >= 0) {
              setStatus('雲端通知已確認關閉');
              render(false);
            }
          }
        } catch (e) { /* 仍離線，保留待同步標記等下次恢復網路重試 */ }
      });
      return confirmed;
    }

    async function disable(silent, pausedBySave = false) {
      // 本機立即停用，已送出的設定完成後再送出關閉，避免舊回覆重新開啟通知。
      syncVersion++;
      queuedSync = null;
      enabling = false;
      if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
      }
      const st = readState();
      const hadCreds = Boolean(st.deviceId && st.token);
      const shouldNotifyCloud = Boolean(hadCreds && getHelperUrl());
      st.enabled = false;
      st.pausedBySave = pausedBySave;
      st.pendingDisable = shouldNotifyCloud;
      st.lastSyncedAt = 0;
      writeState(st);
      setStatus(silent ? '' : (shouldNotifyCloud ? '已關閉本機通知，正在通知雲端…' : '已關閉本機通知'));
      if (!silent) render(false);
      if (shouldNotifyCloud) {
        await enqueueSettings(async function () {
          try {
            await postJson('/api/chat/disable', { deviceId: st.deviceId, token: st.token, pause: st.pausedBySave }, true);
            const latest = readState();
            if (!latest.enabled) {
              latest.pendingDisable = false;
              writeState(latest);
            }
            if (!silent) setStatus('雲端通知已確認關閉');
          } catch (e) {
            if (!silent) setStatus('已關閉本機通知，等待恢復網路後同步給雲端');
          }
        });
      }
      if (!silent) render(false);
    }

    async function toggleEnabled() {
      const st = readState();
      if (st.enabled || enabling) {
        await disable(false);
      } else {
        await enable();
      }
    }

    async function toggleHidePreview() {
      const st = readState();
      st.hidePreview = !st.hidePreview;
      writeState(st);
      if (st.enabled) setStatus('正在同步鎖屏設定…');
      render(false);
      if (st.enabled) {
        await syncNow({ silent: false });
        render(false);
      }
    }

    async function toggleGroupDigest() {
      const st = readState();
      st.groupDigest = !st.groupDigest;
      writeState(st);
      if (st.enabled) setStatus('正在同步群聊通知設定…');
      render(false);
      if (st.enabled) {
        await syncNow({ silent: false });
        render(false);
      }
    }

    // 只對照最近一輪。手機端按推播編號計數，領回聊天訊息不算收到推播。
    let stabilityRun = null;
    let stabilityLocal = null;
    let stabilityBusy = '';
    let stabilityError = '';
    let stabilityTimer = null;

    function drawStability() {
      const summary = document.getElementById('stability-summary');
      if (!summary) return;
      const grid = document.getElementById('stability-results');
      const run = stabilityRun;
      const active = Boolean(run?.nextAt);
      const start = document.querySelector('[data-act="start-stability"]');
      const stop = document.querySelector('[data-act="stop-stability"]');
      const refresh = document.querySelector('[data-act="refresh-stability"]');
      start.hidden = active;
      stop.hidden = !active;
      start.disabled = stop.disabled = refresh.disabled = Boolean(stabilityBusy);
      start.textContent = run ? '再測一次' : '開始測試';
      grid.replaceChildren();
      const notice = stabilityError || (stabilityBusy === 'start' ? '正在準備通知…'
        : stabilityBusy === 'stop' ? '正在停止…' : '');
      if (!run) {
        summary.textContent = notice || (stabilityBusy ? '正在讀取…' : '');
        return;
      }
      const received = stabilityLocal?.id === run.id ? stabilityLocal.received : null;
      function stamp(at) {
        const d = new Date(at);
        return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
      }
      let accepted = 0, seen = 0, missing = 0;
      const cells = ['編號', '雲端接受', '手機收到'];
      for (let i = 1; i <= 5; i++) {
        const result = run.results[i - 1];
        const ok = result && result.status >= 200 && result.status < 300;
        const at = received?.[i];
        if (ok) accepted++;
        if (at) seen++;
        if (ok && !at) missing++;
        const cloud = !result ? (active ? '待送出' : '已停止') : ok ? stamp(result.at)
          : result.status ? '失敗 ' + result.status : '送出失敗';
        cells.push(String(i), cloud, !received ? '待核對' : at ? stamp(at) : ok ? '尚未收到' : '—');
      }
      cells.forEach(function (text) {
        const cell = document.createElement('span');
        cell.textContent = text;
        grid.appendChild(cell);
      });
      const failed = run.results.length - accepted;
      const state = active ? '已排程' : run.stopped ? '已停止' : '測試結束';
      summary.textContent = notice || (state + ' · 雲端接受 ' + accepted + ' 則' +
        (failed ? '，送出失敗 ' + failed + ' 則' : '') +
        (received ? '，手機收到 ' + seen + ' 則，尚未收到 ' + missing + ' 則。' : '，等待本機紀錄。'));
    }

    async function stabilityAction(action) {
      if (stabilityBusy) return;
      clearTimeout(stabilityTimer);
      stabilityTimer = null;
      stabilityBusy = action;
      stabilityError = '';
      drawStability();
      try {
        let st = readState();
        const body = { action: action === 'refresh' ? 'status' : action, id: stabilityRun?.id };
        if (action === 'start') {
          const sub = await getPushSubscriptionData(true);
          if (!sub.ok) throw new Error(sub.error);
          // 舊版通知程式不會記編號，先確認手機可以記錄再開始計時。
          const reg = await getOrRegisterSw();
          const ready = await new Promise(function (resolve) {
            const channel = new MessageChannel();
            const timer = setTimeout(() => { channel.port1.close(); resolve(false); }, 3500);
            channel.port1.onmessage = function (event) {
              clearTimeout(timer);
              channel.port1.close();
              resolve(event.data === true);
            };
            reg.active?.postMessage({ type: 'mayday-test-log', action: 'check-ready' }, [channel.port2]);
          });
          if (!ready) throw new Error('通知程式還沒準備好，請重新開啟遊戲再測。');
          st = ensureCredentials(readState());
          body.pushSubscription = sub.subscription;
        }
        if (!st.deviceId || !st.token) throw new Error('請先開始一輪測試。');
        const res = await postJson('/api/chat/stability', { ...body, deviceId: st.deviceId, token: st.token }, false);
        stabilityRun = res.test;
        if (action === 'start' && stabilityRun) {
          await requestTestLog('start', 'room_test', stabilityRun.id);
        } else if (action === 'refresh') {
          await requestTestLog('read');
        }
        if (!stabilityRun) stabilityError = '目前沒有測試結果，請開始新一輪。';
      } catch (err) {
        stabilityError = err?.message || '連線失敗，請點「更新結果」重試。';
      } finally {
        stabilityBusy = '';
        drawStability();
        if (stabilityRun?.nextAt && !stabilityError) {
          stabilityTimer = setTimeout(function () {
            stabilityTimer = null;
            if (!document.hidden && document.getElementById('stability-summary')) stabilityAction('status');
          }, Math.max(2500, Math.min(16000, stabilityRun.nextAt - Date.now() + 1200)));
        }
      }
    }

    // 診斷失敗不影響排程、通知或領回。測試室以外不顯示紀錄。
    async function requestTestLog(action, roomId, testId) {
      const pane = document.getElementById('chat-test-log');
      if (!pane && (action === 'read' || action === 'clear')) return;
      try {
        if (!isPushSupported()) throw new Error();
        const worker = navigator.serviceWorker.controller ||
          (await navigator.serviceWorker.getRegistration('./sw.js'))?.active;
        if (!worker) throw new Error();
        if (pane && action === 'read') {
          const marker = String(Date.now());
          pane.dataset.waiting = marker;
          setTimeout(function () {
            if (pane.isConnected && pane.dataset.waiting === marker) {
              pane.textContent = '通知程式尚未回應，請重新開啟遊戲再試。';
            }
          }, 4000);
        }
        worker.postMessage({ type: 'mayday-test-log', action, roomId, testId });
      } catch (e) {
        if (pane) pane.textContent = '請從線上版開啟聊天室通知，再使用診斷。';
      }
    }

    function showTestLog(log) {
      const pane = document.getElementById('chat-test-log');
      if (!pane) return;
      delete pane.dataset.waiting;
      if (!log || log.error) {
        pane.textContent = '無法讀寫這台裝置的診斷紀錄。';
        return;
      }
      stabilityLocal = log.stability || null;
      drawStability();
      if (stabilityLocal && !stabilityBusy && !document.hidden &&
          (stabilityRun?.id !== stabilityLocal.id || (stabilityRun.nextAt && (!stabilityTimer || Date.now() >= stabilityRun.nextAt)))) {
        stabilityAction('status');
      }
      function time(ms) {
        const d = new Date(ms);
        return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
      }
      const active = log.until > Date.now();
      const lines = log.rows.map(function (row) {
        const date = new Date(row.at);
        return (date.getMonth() + 1) + '/' + date.getDate() + ' ' + time(row.at) + '　' + row.kind + '・' + row.text;
      });
      if (!lines.length) lines.push('目前沒有紀錄。');
      if (active) lines.unshift('記錄至 ' + time(log.until) + '（本機時間）');
      pane.textContent = lines.join('\n');
    }

    async function scheduleCloudTestDm(memberId) {
      const statusEl = document.getElementById('dm-test-status');
      const setDmStatus = function (msg) {
        if (statusEl) statusEl.textContent = msg;
      };
      const st = readState();
      if (!st.enabled) {
        setDmStatus('請先在「選單 → 主動私訊（他隨時能找你）」開啟手機鎖屏通知');
        return;
      }
      setDmStatus('正在同步最新小抄並排程 15 秒後背景推播…');
      try {
        const synced = await syncNow({ silent: false });
        if (!synced.ok) throw new Error(synced.error || '同步失敗');
        const fresh = readState();
        const res = await postJson('/api/chat/test-dm', {
          deviceId: fresh.deviceId,
          token: fresh.token,
          memberId: memberId || ''
        }, false);
        const who = (res && res.memberName) ? res.memberName : '成員';
        requestTestLog('start', 'dm');
        setDmStatus('已排程！現在可以鎖屏或關掉網頁。15 秒後 AI 開始寫「' + who + '」的私訊，寫好就發通知。');
      } catch (err) {
        requestTestLog('failed', 'dm');
        setDmStatus((err && err.message) || '背景測試排程失敗');
      }
    }

    async function scheduleCloudTestGroup() {
      const statusEl = document.getElementById('group-test-status');
      const setGrpStatus = function (msg) {
        if (statusEl) statusEl.textContent = msg;
      };
      const st = readState();
      if (!st.enabled || (typeof getProactiveGroupMode === 'function' && getProactiveGroupMode() !== 'full')) {
        setGrpStatus('請先在「選單 → 主動群聊」選擇「他們隨時能聊」');
        return;
      }
      setGrpStatus('正在同步群組小抄並排程 15 秒後背景推播…');
      try {
        const synced = await syncNow({ silent: false });
        if (!synced.ok) throw new Error(synced.error || '同步失敗');
        const fresh = readState();
        const res = await postJson('/api/chat/test-group', {
          deviceId: fresh.deviceId,
          token: fresh.token
        }, false);
        const title = (res && res.roomTitle) ? res.roomTitle : '五月天群組';
        requestTestLog('start', 'group_mayday');
        setGrpStatus('已排程！現在可以鎖屏或關掉網頁。15 秒後 AI 開始寫「' + title + '」的群聊，寫好就發通知。');
      } catch (err) {
        requestTestLog('failed', 'group_mayday');
        setGrpStatus((err && err.message) || '群聊背景測試排程失敗');
      }
    }

    async function testPush() {
      if (runtimeBusy) return;
      const st = readState();
      if (!st.enabled) return;
      runtimeBusy = true;
      setStatus('正在送出測試通知…');
      render(false);
      try {
        const synced = await syncNow({ silent: false });
        if (!synced.ok) throw new Error(synced.error || '同步失敗');
        const fresh = readState();
        await postJson('/api/chat/test-push', { deviceId: fresh.deviceId, token: fresh.token }, false);
        setStatus('已送出測試通知！若手機沒跳出，請確認系統未靜音通知');
      } catch (err) {
        setStatus((err && err.message) || '測試通知失敗');
      } finally {
        runtimeBusy = false;
        render(false);
      }
    }

    async function startTestBurst() {
      if (testBurstBusy) return;
      testBurstBusy = true;
      testBurstStatus = '正在請求通知權限並啟動 5 分鐘測試…';
      render(false);
      try {
        const st = ensureCredentials(readState());
        let profile = getApiProfile();
        if (!profile || !profile.apiKey || !profile.baseUrl || !profile.model) {
          if (typeof loadApiSettings === 'function') await loadApiSettings();
          profile = getApiProfile();
        }
        if (!profile || !profile.apiKey || !profile.baseUrl || !profile.model) {
          throw new Error('請先在主線設定填寫有效的 AI 連線與 API Key');
        }
        const rawBaseUrl = String(profile.baseUrl || '').trim().replace(/\/+$/, '');
        const baseUrl = (typeof formatApiBaseUrl === 'function' ? formatApiBaseUrl(rawBaseUrl) : rawBaseUrl) || rawBaseUrl;
        if (!/^https:\/\//i.test(baseUrl)) {
          throw new Error('為了保護金鑰，雲端測試只接受 https:// 開頭的 AI 網址');
        }
        const subRes = await getPushSubscriptionData(true);
        if (!subRes.ok) throw new Error(subRes.error);
        const temp = parseFloat(profile.temperature);

        await postJson('/api/chat/test-burst/start', {
          deviceId: st.deviceId,
          token: st.token,
          api: {
            baseUrl: baseUrl,
            apiKey: String(profile.apiKey || '').trim(),
            model: String(profile.model || '').trim(),
            temperature: isNaN(temp) ? 0.85 : temp
          },
          pushSubscription: subRes.subscription,
          hidePreview: Boolean(readState().hidePreview)
        }, false);

        writeState({ ...readState(), testBurstUntil: Date.now() + 6 * 60 * 1000 });
        requestTestLog('start', 'room_test');
        testBurstStatus = '已啟動！現在可以把手機鎖屏或關掉網頁，接下來 5 分鐘每分鐘會收到 1 次 Test 通知（共 5 次自動結束）';
      } catch (err) {
        requestTestLog('failed', 'room_test');
        testBurstStatus = (err && err.message) || '啟動失敗，請稍後再試';
      } finally {
        testBurstBusy = false;
        render(false);
      }
    }

    async function stopTestBurst() {
      if (testBurstBusy) return;
      testBurstBusy = true;
      const st = readState();
      st.testBurstUntil = 0;
      writeState(st);
      try {
        if (st.deviceId && st.token && getHelperUrl()) {
          await postJson('/api/chat/test-burst/stop', { deviceId: st.deviceId, token: st.token }, true);
        }
        testBurstStatus = '已停止 5 分鐘雲端測試';
      } catch (err) {
        testBurstStatus = (err && err.message) || '已停止';
      } finally {
        testBurstBusy = false;
        render(false);
      }
    }

    function deliverCloudItems(replies, batches, accept) {
      let received = false;
      const accepted = (room, kind, item) => { received = true; accept?.(room, kind, item); };
      const safeReplies = Array.isArray(replies) ? replies : [];
      const safeBatches = Array.isArray(batches) ? batches : [];
      if (!safeReplies.length && !safeBatches.length) return 0;

      const rooms = getRooms();
      const ui = getUi();
      let addedTotal = 0;
      let activeRoomTouched = false;

      if (safeReplies.length && typeof onCloudReplies === 'function') {
        try {
          addedTotal += Number(onCloudReplies(safeReplies, accepted)) || 0;
        } catch (e) { /* ignore */ }
      }

      safeBatches.forEach(function (batch) {
        if (!batch || !batch.roomId || !Array.isArray(batch.bubbles)) return;
        const isGroupBatch = Boolean(batch.isGroup);
        const room = rooms.find(function (r) {
          return r && (isGroupBatch ? Boolean(r.isGroup) : !r.isGroup) && r.id === batch.roomId;
        });
        if (!room) return;
        const viewingThis = isChatOpen() && ui.view === 'room' && ui.activeRoomId === room.id;
        let batchAdded = 0;

        batch.bubbles.forEach(function (b) {
          const text = String((b && b.text) || '').trim();
          if (!text) return;
          const msgTs = (typeof b.ts === 'number' && Number.isFinite(b.ts) && b.ts > 0) ? b.ts : Date.now();
          const timeLabel = formatTimeOf(new Date(msgTs));
          const bubble = { from: 'them', text: text, time: timeLabel, ts: msgTs };
          if (batch.id === 'ny2027-' + room.id) bubble.ny2027 = true;
          else if (batch.proactive) bubble.proactive = true;
          if (isGroupBatch && b.senderId && members && members[b.senderId]) {
            bubble.senderId = b.senderId;
          }
          if (b.mediaType === 'voice') {
            bubble.mediaType = 'voice';
            bubble.durationSec = Number(b.durationSec) || 4;
          } else if (b.mediaType === 'photo') {
            bubble.mediaType = 'photo';
          }
          room.messages.push(bubble);
          const rawPreview = b.mediaType === 'voice'
            ? '[語音訊息]'
            : (b.mediaType === 'photo' ? '[照片]' : text);
          const speakerName = (isGroupBatch && bubble.senderId && members && members[bubble.senderId])
            ? members[bubble.senderId].name
            : '';
          room.preview = speakerName ? (speakerName + '：' + rawPreview) : rawPreview;
          room.time = timeLabel;
          room.lastActivityAt = Math.max(Number(room.lastActivityAt) || 0, msgTs);
          if (viewingThis) {
            room.unread = 0;
            activeRoomTouched = true;
          } else {
            room.unread = (room.unread || 0) + 1;
          }
          addedTotal += 1;
          batchAdded += 1;
        });

        if (batchAdded > 0) {
          accepted(room, 'pending', batch);
          if (room.isTest) requestTestLog('pull', room.id);
        }
        if (batchAdded > 0 && batch.proactive && !room.isTest) {
          if (isGroupBatch && typeof recordProactiveGroupAttempt === 'function') {
            recordProactiveGroupAttempt(batch.ts);
          } else if (!isGroupBatch && members && members[room.id] && typeof recordProactiveAttempt === 'function') {
            recordProactiveAttempt(room.id, batch.ts);
          }
        }
      });

      if (received || addedTotal > 0) {
        lastCloudPullAt = Date.now();
        saveRooms();
        if (activeRoomTouched) {
          updateRoomSurface(true);
        } else if (isChatOpen()) {
          if (ui.view === 'list') {
            const resultsEl = document.getElementById('chat-list-results');
            if (resultsEl) resultsEl.innerHTML = renderListResultsHTML();
          } else if (ui.view === 'room') {
            refreshRoomBackUnreadBadge();
          } else if (ui.view === 'menu') {
            render();
          }
        }
        scheduleSync();
      }
      return addedTotal;
    }

    function receipt(kind, item) {
      return kind + ':' + item.id + ':' + item.ts;
    }

    // 手機先將收件編號和訊息一起儲存。回報途中斷線時，再領到同一批也不會重複新增。
    function remember(room, key) {
      room.receivedIds = (room.receivedIds || []).concat(key).slice(-80);
    }

    async function flushStashedForActiveSave() {
      if (!deps.canWriteChat()) return 0;
      const activeId = getActiveChatSaveId();
      const entry = readState().stashedBySave[activeId];
      if (!entry) return 0;
      const count = deliverCloudItems(entry.replies, entry.batches);
      if (await deps.confirmDelivery()) {
        const current = readState();
        delete current.stashedBySave[activeId];
        writeState(current);
      }
      return count;
    }

    async function pullNow() {
      if (!deps.canWriteChat()) return 0;
      if (pullInFlight) return pullInFlight;
      pullInFlight = receivePending();
      try { return await pullInFlight; }
      finally { pullInFlight = null; }
    }

    async function receivePending() {
      let count = 0;
      try {
        count = await flushStashedForActiveSave();
        const st = readState();
        if (st.pendingDisable && !st.enabled) retryPendingDisable(true);
        if ((!st.enabled && !st.pausedBySave && !st.testBurstUntil) || !st.deviceId || !st.token || !deps.canWriteChat()) return count;
        const activeId = getActiveChatSaveId();
        const auth = { deviceId: st.deviceId, token: st.token };
        const res = await postJson('/api/chat/inbox', auth, false);
        if (!deps.canWriteChat() || getActiveChatSaveId() !== activeId) return count;
        if (res.testBurstRemaining === 0 && st.testBurstUntil) {
          const current = readState();
          if (current.testBurstUntil === st.testBurstUntil) writeState({ ...current, testBurstUntil: 0 });
        }
        const receipts = [];
        const fresh = { pending: [], pendingReplies: [] };
        for (const [kind, list] of [['pendingReplies', res.replies], ['pending', res.batches]]) {
          for (const item of list || []) {
            const rid = item.replyId || item.id;
            const target = item.saveId || (kind === 'pendingReplies' && st.replySaveMap[rid]) || st.syncedSaveId || activeId;
            if (target !== activeId && item.roomId !== 'room_test') continue;
            const room = getRooms().find(r => r.id === item.roomId);
            if (!room || !item.id || !item.ts) continue;
            const key = receipt(kind, item);
            // 新版由本機按秒放回每句，舊版才使用雲端整封。存好後才回報已收。
            if (kind === 'pending' && deps.newYearChat && item.id === 'ny2027-' + room.id) {
              deps.newYearChat.wake();
              if (room.newYear2027 === 'done' || Date.now() >= window.MaydayNewYear.end) receipts.push(key);
              continue;
            }
            if (room.receivedIds?.includes(key)) receipts.push(key);
            else fresh[kind].push(item);
          }
        }
        const accepted = (room, kind, item) => {
          const key = receipt(kind, item);
          remember(room, key);
          receipts.push(key);
        };
        count += deliverCloudItems(fresh.pendingReplies, fresh.pending, accepted);
        if (!receipts.length || !deps.canWriteChat()) return count;
        if (!await deps.confirmDelivery()) return count;
        await postJson('/api/chat/ack', { ...auth, receipts }, false);
        const current = readState();
        for (const item of res.replies || []) {
          if (receipts.includes(receipt('pendingReplies', item))) delete current.replySaveMap[item.id];
        }
        if (res.replies?.length) writeState(current);
      } catch (err) { /* 未確認的訊息留在雲端，下次再領。 */ }
      return count;
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', function () {
        retryPendingDisable(true);
      });
    }
    if (isPushSupported() && readState().enabled) {
      navigator.serviceWorker.getRegistration('./sw.js')
        .then(function (reg) { if (reg) reg.update().catch(function () {}); })
        .catch(function () {});
    }

    return {
      getState,
      getTestBurstState,
      hadRecentPull,
      isReplyBgReady,
      requestBgReply,
      detachBgReply,
      cancelBgReply,
      notifyRemainingBubbles,
      enable,
      disable,
      retryPendingDisable,
      flushStashedForActiveSave,
      toggleEnabled,
      toggleHidePreview,
      toggleGroupDigest,
      testPush,
      requestTestLog,
      showTestLog,
      stabilityAction,
      scheduleCloudTestDm,
      scheduleCloudTestGroup,
      startTestBurst,
      stopTestBurst,
      syncNow,
      syncAfterSaveSwitch,
      scheduleSync,
      pullNow
    };
  }

  return { create, STORAGE_KEY };
})();
