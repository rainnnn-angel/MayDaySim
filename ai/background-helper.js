/* 選用的 Cloudflare 背景生成幫手（Phase 1 Step 1A：預設關閉）
   開啟後，主線回合會在畫面上照常逐字顯示；手機鎖屏或切出分頁時，
   由 Cloudflare Durable Objects 在背景把這一回合寫完，回來時自動領回並刪除暫存。 */
(window.MaydayFeatures ||= {}).backgroundHelper = function (appContext) {

const BG_JOB_STORAGE_KEY = 'mayday_sim_bg_job_v1';
const BG_JOB_MAX_AGE_MS = 20 * 60 * 1000;
let resumeInFlight = false;

function normalizeHelperUrl(raw) {
  const s = String(raw == null ? '' : raw).trim().replace(/\/+$/, '');
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'https:') return u.origin + u.pathname.replace(/\/+$/, '');
    if (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/i.test(u.hostname)) {
      return u.origin + u.pathname.replace(/\/+$/, '');
    }
  } catch (e) { /* ignore */ }
  return '';
}

function getBgHelperUrl() {
  const custom = appContext.state && appContext.state.bgHelperUrl;
  const fallback = (window.AIRP_DATA && window.AIRP_DATA.BG_HELPER_DEFAULT_URL) || '';
  return normalizeHelperUrl(custom || fallback);
}

function isBgHelperReady() {
  if (!appContext.state || !appContext.state.bgHelperEnabled) return false;
  if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
  return !!getBgHelperUrl();
}

function loadPendingBgJob() {
  try {
    if (!window.localStorage) return null;
    const raw = localStorage.getItem(BG_JOB_STORAGE_KEY);
    if (!raw) return null;
    const job = JSON.parse(raw);
    if (!job || typeof job !== 'object' || !job.jobId || !job.token || !job.helperUrl) return null;
    return job;
  } catch (e) {
    return null;
  }
}

function savePendingBgJob(job) {
  try {
    if (!window.localStorage) return;
    localStorage.setItem(BG_JOB_STORAGE_KEY, JSON.stringify(job));
  } catch (e) { /* ignore */ }
}

function clearPendingBgJob() {
  try {
    if (!window.localStorage) return;
    localStorage.removeItem(BG_JOB_STORAGE_KEY);
  } catch (e) { /* ignore */ }
}

async function postHelperJson(helperUrl, path, body, signal) {
  const res = await fetch(helperUrl + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: signal || undefined
  });
  let data = null;
  try { data = await res.json(); } catch (e) { /* ignore */ }
  if (!res.ok) {
    const msg = (data && data.error) ? data.error : ('背景幫手回應錯誤（HTTP ' + res.status + '）');
    const err = new Error(msg);
    err.httpStatus = res.status;
    err.serviceMessage = data?.error?.message ?? data?.error;
    throw err;
  }
  return data;
}

function fireAndForgetHelper(helperUrl, path, body) {
  try {
    fetch(helperUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true
    }).catch(function () {});
  } catch (e) { /* ignore */ }
}

async function streamBgJob(opts) {
  const helperUrl = opts.helperUrl;
  const jobId = opts.jobId;
  const token = opts.token;
  const onDelta = opts.onDelta;
  const signal = opts.signal;

  const controller = (typeof AbortController === 'function') ? new AbortController() : null;
  let abortedByUser = false;
  let detachedByHide = false;
  const onExternalAbort = function () {
    abortedByUser = true;
    if (controller) controller.abort();
  };
  const onVisibilityHide = function () {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      // Android keeps background sockets open after locking the screen; detach local stream
      // cleanly so Cloudflare knows the user left and sends the lock-screen notification.
      detachedByHide = true;
      if (controller) controller.abort();
    }
  };
  if (signal) {
    if (signal.aborted) {
      abortedByUser = true;
      if (controller) controller.abort();
    } else if (typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityHide);
  }
  const cleanupSignal = function () {
    if (signal && typeof signal.removeEventListener === 'function') {
      signal.removeEventListener('abort', onExternalAbort);
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityHide);
    }
  };

  const makeAbortError = function () {
    const err = new Error('已取消生成');
    err.aborted = true;
    return err;
  };
  const makeDetachedError = function () {
    const err = new Error('已切到背景繼續生成');
    err.bgDetached = true;
    return err;
  };

  let res;
  try {
    if (abortedByUser) throw makeAbortError();
    res = await fetch(helperUrl + '/api/story/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream'
      },
      body: JSON.stringify({ jobId: jobId, token: token }),
      signal: controller ? controller.signal : undefined
    });
  } catch (netErr) {
    cleanupSignal();
    if (!detachedByHide && (abortedByUser || (netErr && netErr.aborted))) {
      clearPendingBgJob();
      fireAndForgetHelper(helperUrl, '/api/story/cancel', { jobId: jobId, token: token });
      throw makeAbortError();
    }
    throw makeDetachedError();
  }

  if (!res.ok) {
    cleanupSignal();
    let msg = '背景幫手串流失敗（HTTP ' + res.status + '）';
    try {
      const errData = await res.json();
      if (errData && errData.error) msg = errData.error;
    } catch (e) { /* ignore */ }
    if (res.status === 404 || res.status === 403) clearPendingBgJob();
    const err = new Error(msg);
    err.httpStatus = res.status;
    err.serviceMessage = msg;
    throw err;
  }

  if (!res.body || typeof res.body.getReader !== 'function') {
    cleanupSignal();
    throw makeDetachedError();
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const acc = { content: '', reasoning: '', model: '' };
  let buffer = '';
  let currentEvent = 'message';
  let finishedResult = null;
  let serverError = null;
  let serverCancelled = false;

  const handleFrame = function (evName, dataStr) {
    if (!dataStr) return;
    let payload = null;
    try { payload = JSON.parse(dataStr); } catch (e) { return; }
    if (evName === 'snapshot') {
      acc.content = typeof payload.content === 'string' ? payload.content : '';
      acc.reasoning = typeof payload.reasoning === 'string' ? payload.reasoning : '';
      if (payload.model) acc.model = payload.model;
      if ((acc.content || acc.reasoning) && typeof onDelta === 'function') {
        try { onDelta({ content: acc.content, reasoning: acc.reasoning }); } catch (e) { /* ignore */ }
      }
      return;
    }
    if (evName === 'delta') {
      if (typeof payload.c === 'string' && payload.c) acc.content += payload.c;
      if (typeof payload.r === 'string' && payload.r) acc.reasoning += payload.r;
      if (typeof onDelta === 'function') {
        try { onDelta({ content: acc.content, reasoning: acc.reasoning }); } catch (e) { /* ignore */ }
      }
      return;
    }
    if (evName === 'done') {
      finishedResult = {
        content: String(payload.content || acc.content || '').trim(),
        reasoning: String(payload.reasoning || acc.reasoning || '').trim(),
        model: String(payload.model || acc.model || ''), usage:payload.usage, finish:payload.finish_reason
      };
      return;
    }
    if (evName === 'error') {
      serverError = new Error((payload && payload.message) || '背景生成失敗');
      serverError.serviceMessage = payload?.message;
      return;
    }
    if (evName === 'cancelled') {
      serverCancelled = true;
    }
  };

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      buffer += decoder.decode(step.value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) {
          currentEvent = 'message';
          continue;
        }
        if (line.charAt(0) === ':') continue;
        if (line.indexOf('event:') === 0) {
          currentEvent = line.slice(6).trim() || 'message';
        } else if (line.indexOf('data:') === 0) {
          handleFrame(currentEvent, line.slice(5).trim());
        }
      }
      if (finishedResult || serverError || serverCancelled) break;
    }
  } catch (readErr) {
    if (!detachedByHide && abortedByUser) {
      clearPendingBgJob();
      fireAndForgetHelper(helperUrl, '/api/story/cancel', { jobId: jobId, token: token });
      throw makeAbortError();
    }
    throw makeDetachedError();
  } finally {
    cleanupSignal();
    try { reader.releaseLock(); } catch (e) { /* ignore */ }
  }

  if (serverCancelled || abortedByUser) {
    clearPendingBgJob();
    fireAndForgetHelper(helperUrl, '/api/story/cancel', { jobId: jobId, token: token });
    throw makeAbortError();
  }
  if (serverError) {
    clearPendingBgJob();
    fireAndForgetHelper(helperUrl, '/api/story/ack', { jobId: jobId, token: token });
    throw serverError;
  }
  if (finishedResult) {
    clearPendingBgJob();
    fireAndForgetHelper(helperUrl, '/api/story/ack', { jobId: jobId, token: token });
    return finishedResult;
  }

  // Stream ended before done/error (e.g. mobile OS suspended socket); keep pending job for resume.
  throw makeDetachedError();
}

function getVapidPublicKey() {
  return String((window.AIRP_DATA && window.AIRP_DATA.BG_HELPER_VAPID_PUBLIC_KEY) || '').trim();
}

function isPushSupported() {
  if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (typeof window === 'undefined' || !('PushManager' in window) || !('Notification' in window)) return false;
  return !!getVapidPublicKey();
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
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

async function enableTurnPushNotification() {
  if (!isPushSupported()) {
    return { ok: false, reason: 'unsupported' };
  }
  let perm = Notification.permission;
  if (perm === 'default') {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') {
    return { ok: false, reason: 'denied' };
  }
  const reg = await getOrRegisterSw();
  if (!reg || !reg.pushManager) {
    return { ok: false, reason: 'unsupported' };
  }
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey())
    });
  }
  return { ok: !!(sub && sub.endpoint), endpoint: sub ? sub.endpoint : '' };
}

async function disableTurnPushNotification() {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    // 主線與聊天室共用同一組推播訂閱：聊天室背景通知啟用中時不取消訂閱，避免誤斷聊天室推播。
    try {
      const raw = window.localStorage && localStorage.getItem('mayday_sim_chat_bg_v1');
      if (raw) {
        const chatBg = JSON.parse(raw);
        if (chatBg && (chatBg.enabled || Number(chatBg.testBurstUntil || 0) > Date.now())) return;
      }
    } catch (e) { /* ignore */ }
    const reg = await navigator.serviceWorker.getRegistration('./sw.js');
    if (!reg || !reg.pushManager) return;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
  } catch (e) { /* ignore */ }
}

async function getActivePushEndpoint() {
  try {
    if (!appContext.state || !appContext.state.bgNotifyEnabled) return '';
    if (!isPushSupported()) return '';
    if (Notification.permission !== 'granted') return '';
    const reg = await getOrRegisterSw();
    if (!reg || !reg.pushManager) return '';
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey())
      });
    }
    return (sub && sub.endpoint) ? sub.endpoint : '';
  } catch (e) {
    return '';
  }
}

async function startAndStreamBgTurn(opts) {
  const helperUrl = getBgHelperUrl();
  if (!helperUrl) {
    throw new Error('尚未設定雲端背景幫手網址，請在設定填寫或先關閉背景生成幫手');
  }
  const profile = opts.profile || appContext.activeProfile();
  if (!profile) throw new Error('尚未設定 API 來源');
  const rawBaseUrl = String(profile.baseUrl || '').trim().replace(/\/+$/, '');
  const baseUrl = appContext.formatApiBaseUrl(rawBaseUrl) || rawBaseUrl;
  const apiKey = String(profile.apiKey || '').trim();
  const model = String(profile.model || '').trim();
  if (!baseUrl) throw new Error('請填寫 Base URL');
  if (!/^https:\/\//i.test(baseUrl)) {
    throw new Error('背景生成幫手只接受 https:// 開頭的 AI 網址，請改用 https:// 或先關閉背景幫手');
  }
  if (!apiKey) throw new Error('請填寫 API Key');
  if (!model) throw new Error('請填寫 Model ID');

  const temp = parseFloat(profile.temperature);
  const pushEndpoint = await getActivePushEndpoint();
  const startBody = {
    baseUrl: baseUrl,
    apiKey: apiKey,
    model: model,
    temperature: isNaN(temp) ? 0.85 : temp,
    messages: opts.messages
  };
  if (pushEndpoint) startBody.pushEndpoint = pushEndpoint;
  opts.trace?.step('等待雲端接收主線任務');
  const startData = await postHelperJson(helperUrl, '/api/story/start', startBody, opts.signal);

  const meta = opts.meta || {};
  const curTurns = Array.isArray(appContext.state.turns) ? appContext.state.turns : [];
  const lastTurn = curTurns.length ? curTurns[curTurns.length - 1] : null;
  const runFingerprint = {
    scriptId: String(appContext.state.activeScriptId || meta.scriptId || ''),
    protagonistIds: Array.isArray(appContext.state.activeProtagonistIds)
      ? appContext.state.activeProtagonistIds.slice().sort()
      : [],
    baseTurnCount: curTurns.length,
    lastTurnId: lastTurn && lastTurn.id != null ? String(lastTurn.id) : '',
    initSummary: String(appContext.state.initSummary || '').slice(0, 200),
    simulatorTitle: String(appContext.state.simulatorTitle || '')
  };
  opts.trace?.step('背景任務已建立，等待回覆');
  savePendingBgJob({
    traceId: opts.trace?.id,
    jobId: startData.jobId,
    token: startData.token,
    helperUrl: helperUrl,
    kind: meta.kind || 'turn',
    scriptId: meta.scriptId || '',
    expectedRound: Number(meta.expectedRound) || 1,
    runFingerprint: runFingerprint,
    playerChoice: meta.playerChoice || null,
    aiNotes: Array.isArray(meta.aiNotes) ? meta.aiNotes : [],
    beforeSnap: meta.beforeSnap || null,
    availableChoices: Array.isArray(meta.availableChoices) ? meta.availableChoices : [],
    createdAt: Date.now()
  });

  if (typeof opts.onDispatched === 'function') {
    try { opts.onDispatched(); } catch (e) { /* ignore */ }
  }

  return await streamBgJob({
    helperUrl: helperUrl,
    jobId: startData.jobId,
    token: startData.token,
    onDelta: opts.onDelta,
    signal: opts.signal
  });
}

let lastMismatchNotifiedKey = '';

function checkBgJobRunMatch(job) {
  const turns = Array.isArray(appContext.state.turns) ? appContext.state.turns : [];
  const curScript = String(appContext.state.activeScriptId || '');
  const expectedRound = Number(job.expectedRound || 1);
  const fp = job.runFingerprint && typeof job.runFingerprint === 'object' ? job.runFingerprint : null;

  if (fp) {
    if (fp.scriptId && curScript !== fp.scriptId) return 'mismatch';
    const curProtags = Array.isArray(appContext.state.activeProtagonistIds)
      ? appContext.state.activeProtagonistIds.slice().sort().join(',')
      : '';
    const fpProtags = Array.isArray(fp.protagonistIds)
      ? fp.protagonistIds.slice().sort().join(',')
      : '';
    if (curProtags !== fpProtags) return 'mismatch';
    if (String(appContext.state.initSummary || '').slice(0, 200) !== String(fp.initSummary || '').slice(0, 200)) {
      return 'mismatch';
    }
    const baseCount = Number(fp.baseTurnCount || 0);
    if (turns.length === baseCount) {
      if (baseCount > 0) {
        const lastId = turns[baseCount - 1] && turns[baseCount - 1].id != null ? String(turns[baseCount - 1].id) : '';
        if (fp.lastTurnId && lastId !== fp.lastTurnId) return 'mismatch';
      }
      return 'match';
    }
    if (turns.length > baseCount) {
      if (baseCount === 0 || (turns[baseCount - 1] && String(turns[baseCount - 1].id) === fp.lastTurnId)) {
        return 'already_applied';
      }
      return 'mismatch';
    }
    return 'mismatch';
  }

  // 相容舊版待領取資料（沒有 runFingerprint）：仍需劇本與預期回合數完全對應
  if (job.scriptId && curScript !== job.scriptId) return 'mismatch';
  if (job.kind === 'turn') {
    if (turns.length >= expectedRound) return 'already_applied';
    if (turns.length !== Math.max(0, expectedRound - 1)) return 'mismatch';
  }
  return 'match';
}

function notifyBgJobMismatch(job) {
  const key = String(job.jobId || '') + '|' + String(appContext.state.activeScriptId || '') + '|' + String((appContext.state.turns || []).length);
  if (lastMismatchNotifiedKey === key) return;
  lastMismatchNotifiedKey = key;
  const titleHint = job.runFingerprint && job.runFingerprint.simulatorTitle
    ? '「' + job.runFingerprint.simulatorTitle + '」'
    : '另一個存檔';
  appContext.showToast('背景生成的第 ' + (Number(job.expectedRound) || 1) + ' 回屬於' + titleHint + '，切回原存檔後會自動領取');
}

async function resumePendingBgJob() {
  if (resumeInFlight) return;
  if (appContext.state.isGenerating) return;
  const job = loadPendingBgJob();
  if (!job) return;

  if (Date.now() - (Number(job.createdAt) || 0) > BG_JOB_MAX_AGE_MS) {
    clearPendingBgJob();
    return;
  }

  // Only apply to the exact same run (script, protagonists, round, last turn) so we never mix saves.
  const matchState = checkBgJobRunMatch(job);
  if (matchState === 'already_applied') {
    clearPendingBgJob();
    fireAndForgetHelper(job.helperUrl, '/api/story/ack', { jobId: job.jobId, token: job.token });
    return;
  }
  if (matchState === 'mismatch') {
    notifyBgJobMismatch(job);
    return;
  }

  resumeInFlight = true;
  try {
    const status = await postHelperJson(job.helperUrl, '/api/story/status', {
      jobId: job.jobId,
      token: job.token
    });
    if (!status || status.status === 'not_found') {
      clearPendingBgJob();
      return;
    }
    if (status.status === 'done') {
      const recheck = checkBgJobRunMatch(job);
      if (recheck !== 'match') {
        if (recheck === 'mismatch') notifyBgJobMismatch(job);
        return;
      }
      const ok = appContext.applyCompletedBgTurn(job, {
        content: status.content || '',
        reasoning: status.reasoning || '',
        model: status.model || '', usage:status.usage, finish:status.finish_reason
      });
      clearPendingBgJob();
      fireAndForgetHelper(job.helperUrl, '/api/story/ack', { jobId: job.jobId, token: job.token });
      if (ok) {
        appContext.showToast('第 ' + appContext.currentRound() + ' 回已在背景生成完成');
      }
      return;
    }
    if (status.status === 'error') {
      if (job.traceId) {
        const trace = window.MaydayDiagnostics.begin('story','背景任務',{resume:job.traceId});
        trace.hide(job.token);
        trace.hide(appContext.activeProfile?.()?.apiKey);
        if (typeof status.error === 'string') trace.content('伺服器錯誤原文',status.error);
        trace.finish('背景生成失敗','error');
      }
      clearPendingBgJob();
      fireAndForgetHelper(job.helperUrl, '/api/story/ack', { jobId: job.jobId, token: job.token });
      appContext.showToast('背景生成失敗：' + (status.error || '請重試'));
      return;
    }
    if (status.status === 'running') {
      await appContext.attachRunningBgTurn(job);
    }
  } catch (err) {
    // Keep pending job on transient network errors so next visibility/reload can retry.
  } finally {
    resumeInFlight = false;
  }
}

return {
  BG_JOB_STORAGE_KEY,
  clearPendingBgJob,
  disableTurnPushNotification,
  enableTurnPushNotification,
  getBgHelperUrl,
  isBgHelperReady,
  isPushSupported,
  loadPendingBgJob,
  normalizeHelperUrl,
  resumePendingBgJob,
  startAndStreamBgTurn,
  streamBgJob
};
};
