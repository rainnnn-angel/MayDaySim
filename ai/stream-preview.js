/* 生成進度、取消和即時預覽 */
(window.MaydayFeatures ||= {}).streamPreview = function (appContext) {

/* ---------- 生成中的即時串流預覽（思考過程＋正文＋視角）
   一邊收資料一邊把 <narrative> 與 <pov> 照正式版面畫出來，同時藏起 <plan>/<meta>/<choices>/<now> 等內部標籤 ---------- */
let streamRawReasoning = '';

let streamRawContent = '';

let streamChars = 0;

let streamThinkOpen = false;

let streamPaintAt = 0;

let streamGotDelta = false;

let streamNoProgressTimer = null;

let streamElapsedTimer = null;

let streamStartedAt = 0;

let streamContext = 'game';

function stopStreamPreviewTimers() {
  if (streamNoProgressTimer) { clearTimeout(streamNoProgressTimer); streamNoProgressTimer = null; }
  if (streamElapsedTimer) { clearInterval(streamElapsedTimer); streamElapsedTimer = null; }
}

function isAnyGenerationActive() {
  if (appContext.state.isGenerating) return true;
  const ini = appContext.state && appContext.state.init;
  return !!(ini && (ini.stage2Loading || ini.stage3Loading || ini.adaptLoading));
}

function cancelActiveGeneration() {
  if (!isAnyGenerationActive() && !appContext.activeGenAbort) return;
  appContext.lastGenAborted = true;
  stopStreamPreviewTimers();
  if (appContext.activeGenAbort) {
    try { appContext.activeGenAbort.abort(); } catch (e) { /* ignore */ }
  }
}

function updateStreamHint(text, thinking) {
  const el = document.getElementById('gen-stream-hint');
  if (!el) return;
  const textEl = document.getElementById('gen-stream-text');
  const dots = document.getElementById('gen-dots');
  if (textEl) textEl.textContent = text; else el.textContent = text;
  if (dots) dots.hidden = !thinking;
}

function paintInitStreamStatus() {
  const sec = streamStartedAt ? Math.max(0, Math.floor((Date.now() - streamStartedAt) / 1000)) : 0;
  const secNote = sec > 0 ? '（已等 ' + sec + ' 秒）' : '';
  const cleanChars = String(streamRawContent || '').replace(/<[^>]*>/g, '').replace(/\s+/g, '').length;
  if (cleanChars > 0) {
    updateStreamHint('正在接收內容…（已收到 ' + cleanChars + ' 字）', true);
  } else if (streamChars > 0) {
    updateStreamHint('正在整理內容' + secNote, true);
  } else if (String(streamRawReasoning || '').trim()) {
    updateStreamHint('AI 正在思考' + secNote, true);
  } else if (!streamGotDelta && sec >= 3) {
    updateStreamHint('正在等待 AI 回應…（已等 ' + sec + ' 秒，此服務無即時進度）', true);
  } else {
    updateStreamHint('正在連線給 AI' + secNote, true);
  }
}

/* 每次開始生成時呼叫：清空內容、收起思考面板，並在 3 秒內沒有任何進度時說明原因 */
function startStreamPreview(contextMode) {
  streamContext = contextMode === 'init' ? 'init' : 'game';
  if (streamContext === 'game') appContext.pendingTurnLyric = appContext.state.lightTheme ? appContext.pickRandomLyric() : '';
  streamRawReasoning = '';
  streamRawContent = '';
  streamChars = 0;
  streamThinkOpen = false;
  streamPaintAt = 0;
  streamGotDelta = false;
  appContext.streamHadNarrative = false;
  streamStartedAt = Date.now();
  stopStreamPreviewTimers();
  if (streamContext === 'init') {
    streamElapsedTimer = setInterval(function () {
      paintInitStreamStatus();
    }, 1000);
    paintInitStreamStatus();
  } else {
    streamNoProgressTimer = setTimeout(function () {
      if (streamGotDelta) return;
      updateStreamHint('AI 正在生成下一回…（這個服務沒有回傳即時進度，請稍候）');
    }, 3000);
  }
  paintStreamPreview();
}

function renderStreamThinking() {
  return '<div class="think" id="gen-think" hidden>' +
    '<button class="think-head collapsed" id="gen-think-head" data-act="gen-think-toggle">' +
      '<span>' + appContext.icon('wand') + '<span>思考過程</span></span>' +
      '<span id="gen-think-chevron">' + appContext.icon('chevronDown') + '</span>' +
    '</button>' +
    '<div class="think-body" id="gen-think-body" hidden></div>' +
  '</div>';
}

function paintStreamPreview() {
  const box = document.getElementById('gen-think');
  const narEl = document.getElementById('gen-stream-narrative');
  const povEl = document.getElementById('gen-stream-pov');
  if (!box && !narEl && !povEl) return;

  let grew = false;

  if (box) {
    const wasHidden = box.hidden;
    const body = document.getElementById('gen-think-body');
    const head = document.getElementById('gen-think-head');
    const chevronEl = document.getElementById('gen-think-chevron');
    const reasoning = String(streamRawReasoning || '').trim();

    if (!reasoning) {
      box.hidden = true;
      if (body) { body.hidden = true; body.textContent = ''; }
    } else {
      box.hidden = false;
      if (head) head.classList.toggle('collapsed', !streamThinkOpen);
      if (chevronEl) chevronEl.innerHTML = appContext.icon(streamThinkOpen ? 'chevronUp' : 'chevronDown');
      if (body) {
        body.hidden = !streamThinkOpen;
        body.textContent = streamThinkOpen ? reasoning.slice(-4000) : '';
      }
      if (wasHidden || streamThinkOpen) grew = true;
    }
  }

  if (streamContext === 'init') {
    paintInitStreamStatus();
    return;
  }

  const view = appContext.extractStreamView(streamRawContent);

  if (narEl) {
    if (view.narrativeText) {
      const blocks = appContext.parseNarrativeBlocks(view.narrativeText);
      const html = blocks.map(appContext.renderBlock).join('');
      if (html) {
        narEl.hidden = false;
        if (narEl.dataset.lastHtml !== html) {
          narEl.innerHTML = html;
          narEl.dataset.lastHtml = html;
          grew = true;
        }
        appContext.streamHadNarrative = true;
      }
    } else if (!narEl.hidden) {
      narEl.hidden = true;
      narEl.innerHTML = '';
      narEl.dataset.lastHtml = '';
    }
  }

  if (povEl) {
    if (view.povs.length) {
      const povHtml = view.povs.map(function (p) {
        return '<div class="pov">' +
          '<div class="pov-head"><span>' + appContext.icon('eye') + '<span>' + appContext.esc(p.title) + '</span></span></div>' +
          '<div class="pov-body">' +
            p.paragraphs.map(function (para) { return '<p>' + appContext.nl2br(para) + '</p>'; }).join('') +
          '</div>' +
        '</div>';
      }).join('');
      povEl.hidden = false;
      if (povEl.dataset.lastHtml !== povHtml) {
        povEl.innerHTML = povHtml;
        povEl.dataset.lastHtml = povHtml;
        grew = true;
      }
    } else if (!povEl.hidden) {
      povEl.hidden = true;
      povEl.innerHTML = '';
      povEl.dataset.lastHtml = '';
    }
  }

  const visibleNarChars = view.narrativeText
    ? view.narrativeText.replace(/<[^>]*>/g, '').replace(/\s+/g, '').length
    : 0;
  const visiblePovChars = view.povs.reduce(function (sum, p) {
    return sum + (p.paragraphs || []).join('').replace(/\s+/g, '').length;
  }, 0);
  const visibleChars = visibleNarChars + visiblePovChars;

  if (view.inTailTags) {
    updateStreamHint('AI 正在整理選項與狀態', true);
  } else if (visibleChars > 0) {
    updateStreamHint('AI 正在生成下一回…（已寫 ' + visibleChars + ' 字）');
  } else if (streamChars > 0) {
    updateStreamHint('AI 正在構思劇情', true);
  } else if (streamRawReasoning) {
    updateStreamHint('AI 正在思考', true);
  }

  if (grew) {
    appContext.scrollGameToGenerating({ immediate: true, respectUserScroll: true });
  }
}

/* 每收到一段就更新（最多每 80 毫秒畫一次，兼顧串流順暢與效能） */
function onStreamDelta(delta) {
  if (!delta) return;
  streamGotDelta = true;
  if (streamNoProgressTimer) { clearTimeout(streamNoProgressTimer); streamNoProgressTimer = null; }
  streamRawReasoning = String(delta.reasoning || '');
  streamRawContent = String(delta.content || '');
  streamChars = streamRawContent.length;
  const now = Date.now();
  if (now - streamPaintAt < 80) return;
  streamPaintAt = now;
  paintStreamPreview();
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, d) {
  switch (act) {
    case 'gen-cancel':
      cancelActiveGeneration();
      break;

    case 'gen-think-toggle':
      streamThinkOpen = !streamThinkOpen;
      paintStreamPreview();
      if (streamThinkOpen) appContext.scrollGameToGenerating();
      break;
    default:
      return false;
  }
  return true;
}

return {
  isAnyGenerationActive,
  onStreamDelta,
  paintStreamPreview,
  renderStreamThinking,
  startStreamPreview,
  stopStreamPreviewTimers,
  handleAction
};
};
