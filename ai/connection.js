/* AI 連線、模型與串流接收 */
(window.MaydayFeatures ||= {}).connection = function (appContext) {

/* API Base URL 自動整理：清掉網頁路徑、補上 https、保留 /v1 結尾 */
function formatApiBaseUrl(raw) {
  let v = String(raw == null ? '' : raw).trim().replace(/\s+/g, '');
  if (!v) return '';

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) {
    if (v.indexOf('//') === 0) {
      v = 'https:' + v;
    } else {
      const hostToken = v.split(/[/?#]/, 1)[0] || '';
      const host = hostToken.replace(/^[^@]*@/, '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
      const isLocalHost = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0)$/i.test(host);
      const isIp = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || (host.indexOf(':') >= 0 && /^[0-9a-f:]+$/i.test(host));
      v = (isLocalHost || isIp ? 'http://' : 'https://') + v;
    }
  }

  let u;
  try { u = new URL(v); } catch (err) { return ''; }
  u.search = '';
  u.hash = '';

  let path = String(u.pathname || '');
  path = path.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  path = path.replace(/\/(?:chat\/completions|completions|models)$/i, '');
  if (!path || path === '/') {
    u.pathname = '/v1';
  } else {
    u.pathname = path;
  }

  return u.toString().replace(/\/+$/, '');
}

function warnIfInsecureApiUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'http:') return;
    const host = (u.hostname || '').replace(/^\[|\]$/g, '');
    const isLocal = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|::1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2})$/i.test(host);
    if (!isLocal) {
      appContext.showToast('提醒：此 API 網址為未加密的 http://，建議改用 https:// 以保護金鑰');
    }
  } catch (e) { /* ignore */ }
}

/* ============================================================
   API & Basic AI Response (Test Layer)
   ============================================================ */

const API_TIMEOUT_MS = 120000;

/* 整理目前的 API 來源：去掉網址尾斜線、補上標準結尾、清掉金鑰前後空白
   連線層與設定頁共用（稽核 DUP-08） */
function resolveApiTarget(profile) {
  const p = profile || appContext.activeProfile();
  if (!p) throw new Error('尚未設定 API 來源');
  const rawBaseUrl = String(p.baseUrl || '').trim().replace(/\/+$/, '');
  const baseUrl = formatApiBaseUrl(rawBaseUrl) || rawBaseUrl;
  // 刻意保留（稽核 MIX-05）：連線前順手把網址修成標準格式並存檔，讓玩家少一個出錯點。
  if (baseUrl && baseUrl !== p.baseUrl) { p.baseUrl = baseUrl; appContext.saveSoon(); }
  return { profile: p, baseUrl: baseUrl, apiKey: String(p.apiKey || '').trim() };
}

/* 把 SSE（伺服器邊算邊送）的內容讀成完整文字
   每到一段就重新計時：只有真的「完全沒收到東西」達到上限才會中止（稽核 DUP-08） */
function extractDeltaText(val) {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val.map(function (part) {
      if (!part) return '';
      if (typeof part === 'string') return part;
      if (part.type === 'text' || part.type === 'output_text') return part.text || '';
      return '';
    }).join('');
  }
  return '';
}

function extractDeltaReasoning(d) {
  if (!d || typeof d !== 'object') return '';
  const direct = d.reasoning_content || d.reasoning || d.thinking || d.reasoning_text;
  if (typeof direct === 'string') return direct;
  if (direct && typeof direct === 'object' && typeof direct.content === 'string') return direct.content;
  if (Array.isArray(d.reasoning_details)) {
    return d.reasoning_details.map(function (p) {
      if (!p) return '';
      return p.text || p.content || p.summary || '';
    }).join('');
  }
  if (Array.isArray(d.content)) {
    return d.content.map(function (part) {
      if (!part) return '';
      if (part.type === 'thinking' || part.type === 'reasoning') {
        return part.thinking || part.text || part.reasoning || '';
      }
      return '';
    }).join('');
  }
  return '';
}

function consumeSSELine(line, acc, onDelta) {
  const s = String(line || '').trim();
  if (!s || s.charAt(0) === ':') return;
  if (s.indexOf('data:') !== 0) return;
  const payload = s.slice(5).trim();
  if (!payload || payload === '[DONE]') return;
  let json = null;
  try { json = JSON.parse(payload); } catch (e) { return; }
  if (json && json.error && json.error.message) {
    const err = new Error('API 回報錯誤：' + json.error.message);
    err.serviceMessage = json.error.message;
    throw err;
  }
  if (json && json.model) acc.model = json.model;
  const ch = json && json.choices && json.choices[0];
  if (ch?.finish_reason) acc.finish = ch.finish_reason;
  const u = json?.usage || ch?.usage || json?.x_groq?.usage;
  if (u) acc.usage = u;
  const d = (ch && (ch.delta || ch.message)) || {};
  const rChunk = extractDeltaReasoning(d);
  const cChunk = extractDeltaText(d.content);
  if (rChunk) acc.reasoning += rChunk;
  if (cChunk) acc.content += cChunk;
  if (typeof onDelta === 'function') {
    try { onDelta({ content: acc.content, reasoning: acc.reasoning }); } catch (e) { /* ignore */ }
  }
}

function readSSEText(raw, onDelta) {
  const acc = { streamed: true, content: '', reasoning: '', model: '' };
  const lines = String(raw || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
  return acc;
}

function isLikelySSEText(raw) {
  const s = String(raw || '');
  return /^\s*(?:data:|event:|:)/m.test(s.trimStart()) && /(?:^|\r?\n)data:/i.test(s);
}

async function readSSEStream(res, onDelta, touchWatchdog) {
  const reader = res.body.getReader();
  const decoder = new (typeof TextDecoder === 'function' ? TextDecoder : function () { return { decode: function (v) { return String(v || ''); } }; })();
  const acc = { streamed: true, content: '', reasoning: '', model: '' };
  let buffer = '';

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      if (typeof touchWatchdog === 'function') touchWatchdog();
      buffer += decoder.decode(step.value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
    }
    buffer += decoder.decode();
    if (buffer) {
      const tailLines = buffer.split(/\r?\n/);
      for (let i = 0; i < tailLines.length; i++) consumeSSELine(tailLines[i], acc, onDelta);
    }
  } finally {
    try { reader.releaseLock(); } catch (e) { /* ignore */ }
  }
  return acc;
}

/* 給沒在標頭註明 event-stream 的回應使用：一樣分段讀、每收到資料就歸零計時器；
   若內容其實是串流格式，立刻邊收邊出字，避免被超時誤殺 */
async function readFlexibleStream(res, onDelta, touchWatchdog) {
  const reader = res.body.getReader();
  const decoder = new (typeof TextDecoder === 'function' ? TextDecoder : function () { return { decode: function (v) { return String(v || ''); } }; })();
  const acc = { streamed: true, content: '', reasoning: '', model: '' };
  let rawAll = '';
  let sseBuffer = '';
  let mode = 'detect'; // 'detect' | 'sse' | 'plain'

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      if (typeof touchWatchdog === 'function') touchWatchdog();
      const chunk = decoder.decode(step.value, { stream: true });
      if (!chunk) continue;
      if (mode === 'sse') {
        sseBuffer += chunk;
        const lines = sseBuffer.split(/\r?\n/);
        sseBuffer = lines.pop() || '';
        for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
        continue;
      }
      rawAll += chunk;
      if (mode === 'detect') {
        const trimmed = rawAll.trimStart();
        if (!trimmed) continue;
        if (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') {
          mode = 'plain';
        } else if (isLikelySSEText(trimmed)) {
          mode = 'sse';
          sseBuffer = rawAll;
          rawAll = '';
          const lines = sseBuffer.split(/\r?\n/);
          sseBuffer = lines.pop() || '';
          for (let i = 0; i < lines.length; i++) consumeSSELine(lines[i], acc, onDelta);
        }
      }
    }
    const tail = decoder.decode();
    if (mode === 'sse') {
      sseBuffer += tail;
      if (sseBuffer) {
        const tailLines = sseBuffer.split(/\r?\n/);
        for (let i = 0; i < tailLines.length; i++) consumeSSELine(tailLines[i], acc, onDelta);
      }
      return acc;
    }
    rawAll += tail;
    if (isLikelySSEText(rawAll)) return readSSEText(rawAll, onDelta);
    try {
      return JSON.parse(rawAll);
    } catch (e) {
      throw new Error('API 回傳格式無法解析（既不是串流也不是一般 JSON）');
    }
  } finally {
    try { reader.releaseLock(); } catch (e) { /* ignore */ }
  }
}

/* 跟 AI 服務講話的共用連線層：帶金鑰、計時、把錯誤化成看得懂的訊息
   opts: { method, body, timeoutMs, stream, onDispatched, onDelta, profile }（稽核 DUP-08）
   profile 只有「測試連線／讀取模型」會帶，用來測正在編輯的那一張來源 */
async function apiRequest(path, opts) {
  const o = opts || {};
  const t = resolveApiTarget(o.profile);
  if (!t.baseUrl) throw new Error('請填寫 Base URL');
  if (!t.apiKey) throw new Error('請填寫 API Key');

  const timeoutMs = Number(o.timeoutMs) > 0 ? Number(o.timeoutMs) : API_TIMEOUT_MS;
  const controller = (typeof AbortController === 'function') ? new AbortController() : null;
  let abortedByUser = false;
  const onExternalAbort = function () {
    abortedByUser = true;
    if (controller) controller.abort();
  };
  if (o.signal) {
    if (o.signal.aborted) {
      abortedByUser = true;
      if (controller) controller.abort();
    } else if (typeof o.signal.addEventListener === 'function') {
      o.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const cleanupSignal = function () {
    if (o.signal && typeof o.signal.removeEventListener === 'function') {
      o.signal.removeEventListener('abort', onExternalAbort);
    }
  };
  let timer = null;
  const touchWatchdog = function () {
    if (!controller) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { controller.abort(); }, timeoutMs);
  };
  touchWatchdog();
  const makeTimeoutError = function () {
    const err = new Error('等了 ' + Math.max(1, Math.round(timeoutMs / 1000)) + ' 秒都沒有收到任何回應，請檢查網路或 API 狀態');
    err.timeout = true;
    return err;
  };
  const makeAbortError = function () {
    const err = new Error('已取消生成');
    err.aborted = true;
    return err;
  };
  const clearWatchdog = function () { if (timer) clearTimeout(timer); };

  const bodyObj = o.body ? Object.assign({}, o.body, o.stream ? { stream: true } : {}) : undefined;
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + t.apiKey
  };
  if (o.stream) headers['Accept'] = 'text/event-stream';

  let res;
  try {
    if (abortedByUser) throw makeAbortError();
    const request = fetch(t.baseUrl + path, {
      method: o.method || 'GET',
      headers: headers,
      body: bodyObj ? JSON.stringify(bodyObj) : undefined,
      signal: controller ? controller.signal : undefined
    });
    // 請求已送出後才通知呼叫端（例如清掉「僅限下一輪」的指示）
    if (typeof o.onDispatched === 'function') {
      try { o.onDispatched(); } catch (e) { /* ignore */ }
    }
    o.trace?.step('已發送，等待服務回應');
    res = await request;
    o.trace?.step('收到 HTTP 回應', { HTTP: res.status });
  } catch (netErr) {
    clearWatchdog();
    cleanupSignal();
    if (netErr && netErr.aborted) throw netErr;
    if (netErr && netErr.name === 'AbortError') throw abortedByUser ? makeAbortError() : makeTimeoutError();
    throw new Error('無法連線到 API（請確認 Base URL、網路，或此服務是否允許瀏覽器直接連線）');
  }

  try {
    if (!res.ok) {
      let errMsg = 'HTTP ' + res.status, serviceMessage;
      try {
        const errData = await res.json();
        serviceMessage = errData?.error?.message ?? errData?.message ?? errData?.detail ?? errData?.error;
        if (errData && errData.error && errData.error.message) {
          errMsg += '：' + errData.error.message;
        }
      } catch (e) { /* ignore parse error */ }
      const httpErr = new Error(errMsg);
      httpErr.httpStatus = res.status;
      httpErr.serviceMessage = serviceMessage;
      throw httpErr;
    }

    const contentType = String((res.headers && res.headers.get && res.headers.get('content-type')) || '');
    const canReadStream = o.stream && res.body && typeof res.body.getReader === 'function';
    if (canReadStream && /event-stream/i.test(contentType)) {
      return await readSSEStream(res, o.onDelta, touchWatchdog);
    }
    if (canReadStream) {
      // 有些代理會邊送邊回、卻沒有標成 event-stream：分段讀取並持續重置計時器
      return await readFlexibleStream(res, o.onDelta, touchWatchdog);
    }
    if (typeof res.json === 'function') return await res.json();
    const rawText = await res.text();
    if (isLikelySSEText(rawText)) return readSSEText(rawText, o.onDelta);
    return JSON.parse(rawText);
  } catch (err) {
    if (err && err.aborted) throw err;
    if (err && err.name === 'AbortError') throw abortedByUser ? makeAbortError() : makeTimeoutError();
    throw err;
  } finally {
    clearWatchdog();
    cleanupSignal();
  }
}

async function callLLM(messages, onDispatched, onDelta, profile, signal, options) {
  const own = !options?.step;
  const trace = own ? window.MaydayDiagnostics.begin(options?.kind || 'other', options?.title || 'AI 請求', options) : options;
  try {
    const target = resolveApiTarget(profile);
    trace.hide(target.apiKey);
    trace.content('玩家輸入', options?.input);
    trace.request(messages, target.profile);
    const result = await requestLLM(messages, onDispatched, delta => {
      trace.progress(delta);
      if (onDelta) onDelta(delta);
    }, target, signal, trace);
    trace.response(result);
    if (own) trace.finish('已收到 AI 回覆');
    return result;
  } catch (err) { trace.fail(err); throw err; }
}

async function requestLLM(messages, onDispatched, onDelta, t, signal, trace) {
  if (!t.baseUrl) throw new Error('請填寫 Base URL');
  if (!t.apiKey) throw new Error('請填寫 API Key');
  const model = String(t.profile.model || '').trim();
  if (!model) throw new Error('請填寫 Model ID');

  const temp = parseFloat(t.profile.temperature);
  const payload = {
    model: model,
    messages: messages,
    temperature: isNaN(temp) ? 0.85 : temp
  };

  let data;
  try {
    data = await apiRequest('/chat/completions', {
      method: 'POST',
      timeoutMs: API_TIMEOUT_MS,
      stream: true,
      onDispatched: onDispatched,
      onDelta: onDelta,
      profile: t.profile,
      signal: signal,
      trace, body: Object.assign({}, payload, { stream_options: { include_usage: true } })
    });
  } catch (err) {
    if (err && err.aborted) throw err;
    // 有些服務不認得 stream_options 或 stream 參數（回 400／422）：先退回不帶用量選項的串流，不行再退回一般請求
    const status = err && err.httpStatus;
    if (status === 400 || status === 422) {
      try {
        trace?.step('串流不支援用量參數（HTTP ' + status + '），改用一般串流');
        data = await apiRequest('/chat/completions', {
          method: 'POST',
          timeoutMs: API_TIMEOUT_MS,
          stream: true,
          onDispatched: onDispatched,
          onDelta: onDelta,
          profile: t.profile,
          signal: signal,
          trace, body: payload
        });
      } catch (err2) {
        if (err2 && err2.aborted) throw err2;
        const status2 = err2 && err2.httpStatus;
        if (status2 === 400 || status2 === 422) {
          trace?.step('串流請求收到 HTTP ' + status2 + '，改用一般請求');
          data = await apiRequest('/chat/completions', {
            method: 'POST',
            timeoutMs: API_TIMEOUT_MS,
            onDispatched: onDispatched,
            profile: t.profile,
            signal: signal,
            trace, body: payload
          });
        } else {
          throw err2;
        }
      }
    } else {
      throw err;
    }
  }

  let content;
  let reasoning;
  if (data && data.streamed) {
    content = data.content;
    reasoning = data.reasoning;
  } else {
    const choice = data && data.choices && data.choices[0];
    const msg = choice && choice.message;
    content = extractMessageContent(msg);
    reasoning = extractReasoning(msg);
  }
  const finish = data?.finish || data?.choices?.[0]?.finish_reason;
  trace?.fields({ 串流: !!data?.streamed, 結束原因: finish });
  const trimmedContent = String(content == null ? '' : content).trim();
  if (!trimmedContent) {
    if (data?.error?.message) {
      const err = new Error('API 回報錯誤：'+data.error.message);
      err.serviceMessage = data.error.message;
      throw err;
    }
    trace?.response({ content: '', reasoning, finish, usage: data?.usage });
    throw new Error(reasoning ? 'API 只回傳思考內容，沒有正式回覆' : 'API 回傳內容為空');
  }
  return {
    content: trimmedContent, finish, usage: data?.usage, reasoning_time_ms: data?.reasoning_time_ms,
    reasoning: String(reasoning || '').trim(),
    model: (data && data.model) || model
  };
}

/* 有些模型會把「思考」放在 reasoning_content／reasoning／thinking，
   或放在 content 陣列裡 type: 'thinking' 的區塊 */
function extractMessageContent(msg) {
  if (!msg) return '';
  const c = msg.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c.map(function (part) {
      if (!part) return '';
      if (typeof part === 'string') return part;
      if (part.type === 'text' || part.type === 'output_text') return part.text || '';
      return '';
    }).filter(Boolean).join('\n\n');
  }
  return '';
}

function extractReasoning(msg) {
  if (!msg) return '';
  const direct = msg.reasoning_content || msg.reasoning || msg.thinking || msg.reasoning_text;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (direct && typeof direct === 'object' && typeof direct.content === 'string') return direct.content.trim();
  if (Array.isArray(msg.reasoning_details)) {
    const joined = msg.reasoning_details.map(function (p) {
      if (!p) return '';
      return p.text || p.content || p.summary || '';
    }).filter(Boolean).join('\n\n').trim();
    if (joined) return joined;
  }
  const c = msg.content;
  if (Array.isArray(c)) {
    return c.map(function (part) {
      if (!part) return '';
      if (part.type === 'thinking' || part.type === 'reasoning') {
        return part.thinking || part.text || part.reasoning || '';
      }
      return '';
    }).filter(Boolean).join('\n\n').trim();
  }
  return '';
}

async function fetchModelList() {
  if (appContext.state.isFetchingModels) return;
  let target;
  try {
    // 讀的是「正在編輯」的那一張；沒有開編輯面板時才退回使用中的那一張
    target = resolveApiTarget(appContext.editProfile());
  } catch (err) {
    appContext.showToast(err.message || '尚未設定 API 來源');
    return;
  }
  if (!target.baseUrl) { appContext.showToast('請先填寫 Base URL'); return; }
  if (!target.apiKey) { appContext.showToast('請先填寫 API Key'); return; }

  appContext.state.isFetchingModels = true;
  appContext.state.modelPickOpen = false;
  appContext.state.modelQuery = '';
  appContext.render();

  try {
    const data = await apiRequest('/models', { method: 'GET', timeoutMs: API_TIMEOUT_MS, profile: target.profile });
    const list = Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []));
    const ids = list.map(function (item) {
      if (typeof item === 'string') return item;
      if (!item) return '';
      return item.id || item.name || item.model || '';
    }).map(function (s) { return String(s).replace(/^models\//, '').trim(); }).filter(Boolean);
    const unique = ids.filter(function (id, i) { return ids.indexOf(id) === i; }).sort();
    appContext.state.modelList = unique;
    appContext.state.modelListFor = target.profile.id;
    appContext.state.modelQuery = '';
    // 讀完直接打開下拉清單（只有超過 10 個才用下拉；10 個以內走下面的標籤排法）
    appContext.state.modelPickOpen = unique.length > 10;
    if (!unique.length) appContext.showToast('讀取成功，但這個服務沒有回傳任何模型');
    else appContext.showToast('已讀取 ' + unique.length + ' 個模型，點選即可套用');
  } catch (err) {
    if (err && err.timeout) appContext.showToast('讀取模型逾時，請稍後再試');
    else appContext.showToast('讀取模型失敗：' + (err.message || err));
  } finally {
    appContext.state.isFetchingModels = false;
    appContext.render();
    if (appContext.state.modelPickOpen) appContext.focusModelSearch();
  }
}

async function testApiConnection(profile) {
  const pid = profile && profile.id ? profile.id : '';
  if (appContext.state.apiTest && appContext.state.apiTest.profileId === pid && appContext.state.apiTest.status === 'testing') return;
  appContext.state.apiTest = { profileId: pid, status: 'testing', text: '正在測試 API 連線…' };
  appContext.render();
  try {
    const result = await requestLLM([{ role: 'user', content: 'Hi, reply with OK only.' }], null, null, resolveApiTarget(profile));
    if (appContext.state.apiTest && appContext.state.apiTest.profileId === pid) {
      appContext.state.apiTest = {
        profileId: pid,
        status: 'ok',
        text: '連線成功！回覆：' + result.content.slice(0, 30) + (result.reasoning ? '（含思考內容）' : '')
      };
      appContext.render();
    }
  } catch (err) {
    if (appContext.state.apiTest && appContext.state.apiTest.profileId === pid) {
      appContext.state.apiTest = {
        profileId: pid,
        status: 'err',
        text: '連線失敗：' + (err.message || err)
      };
      appContext.render();
    }
  }
}

return {
  callLLM,
  fetchModelList,
  formatApiBaseUrl,
  testApiConnection,
  warnIfInsecureApiUrl
};
};
