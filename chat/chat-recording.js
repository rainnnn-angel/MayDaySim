// 玩家原聲獨立保存，聊天室與備份只帶文字和音檔編號。
window.MaydayRecording = (() => {
  function clips(method, key, blob) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('mayday_sim_player_recordings', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('clips');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction('clips', method === 'get' ? 'readonly' : 'readwrite');
          const store = tx.objectStore('clips');
          const req = method === 'put' ? store.put(blob, key) : store[method](key);
          tx.oncomplete = () => resolve(req.result);
          tx.onabort = () => reject(tx.error);
        } catch (e) { reject(e); }
        finally { db.close(); }
      };
    });
  }

  const supported = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  let live;
  function getTranscribeUrl() {
    if (typeof location !== 'undefined' && location.protocol === 'file:') return '';
    const base = String(window.AIRP_DATA?.BG_HELPER_DEFAULT_URL || '').trim().replace(/\/+$/, '');
    return base ? base + '/api/chat/transcribe' : '';
  }
  function release(session) {
    clearInterval(session.timer);
    clearTimeout(session.timeout);
    session.stream?.getTracks().forEach(track => track.stop());
    try { session.abort?.abort(); } catch {}
  }
  function cancel(mc) {
    if (!mc) return;
    if (live?.mc === mc) {
      const session = live;
      live = null;
      if (session.recorder?.state === 'recording') session.recorder.stop();
      release(session);
    }
    if (mc.preview) URL.revokeObjectURL(mc.preview);
    mc.preview = mc.blob = null;
    mc.phase = '';
  }

  async function transcribe(session, blob) {
    const url = getTranscribeUrl();
    if (!url) {
      return { ok: false, notice: '本機檔案開啟不支援雲端轉文字，可試聽原聲並手動填字。' };
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    session.abort = controller;
    let timedOut = false;
    if (controller) {
      session.timeout = setTimeout(() => {
        timedOut = true;
        try { controller.abort(); } catch {}
      }, 25000);
    }
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'application/octet-stream' },
        body: blob,
        signal: controller?.signal
      });
      let data = null;
      try { data = await res.json(); } catch {}
      if (!res.ok) {
        const msg = data?.error || ('雲端轉文字失敗（HTTP ' + res.status + '）');
        return { ok: false, notice: msg + '。可試聽原聲並手動填字。' };
      }
      const text = typeof data?.text === 'string' ? data.text.trim() : '';
      if (!text) {
        return { ok: false, notice: '沒有辨識到說話聲，可試聽原聲並手動填字。' };
      }
      return { ok: true, text };
    } catch {
      if (timedOut) return { ok: false, notice: '雲端轉文字逾時，可試聽原聲並手動填字。' };
      return { ok: false, notice: '雲端轉文字連線失敗，可試聽原聲並手動填字。' };
    } finally {
      clearTimeout(session.timeout);
      session.timeout = null;
      session.abort = null;
    }
  }

  async function record(mc, render) {
    if (live || mc.phase || !supported()) return;
    const session = live = { mc, render, previousText: mc.text };
    mc.phase = 'asking';
    mc.notice = '正在開啟麥克風…';
    render();
    function fail(message) {
      if (live !== session) return;
      live = null;
      release(session);
      mc.phase = '';
      mc.text = session.previousText;
      mc.notice = message;
      render();
    }
    try {
      const stream = session.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (live !== session || document.hidden) {
        fail('錄音已取消，請回到聊天室再試。');
        return;
      }
      const recorder = session.recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onerror = () => fail('錄音中斷，請重新錄製。');
      recorder.onstop = async () => {
        if (live !== session) return;
        if (!session.duration) {
          session.duration = Math.max(1, Math.min(59, Math.ceil((performance.now() - session.start) / 1000)));
        }
        clearInterval(session.timer);
        session.stream?.getTracks().forEach(track => track.stop());
        if (!chunks.length) return fail('沒有錄到聲音，請再試一次。');
        if (mc.preview) URL.revokeObjectURL(mc.preview);
        mc.blob = new Blob(chunks, { type: recorder.mimeType || chunks[0].type || 'audio/webm' });
        mc.preview = URL.createObjectURL(mc.blob);
        mc.duration = session.duration;
        mc.phase = 'transcribing';
        mc.notice = '正在將錄音轉成文字…';
        render();
        const result = await transcribe(session, mc.blob);
        if (live !== session) return;
        live = null;
        release(session);
        mc.phase = '';
        if (result.ok) {
          mc.text = result.text;
          mc.notice = '請核對文字，漏字或聽錯都可以修改。';
        } else {
          mc.notice = result.notice;
        }
        render();
      };
      mc.text = '';
      recorder.start();
      session.start = performance.now();
      mc.phase = 'recording';
      mc.notice = '錄音中 · 0 秒 · 可以說話了';
      render();
      session.timer = setInterval(() => {
        const seconds = Math.floor((performance.now() - session.start) / 1000);
        if (seconds >= 59) return stop();
        const notice = seconds < 2 ? '錄音中 · ' + seconds + ' 秒 · 可以說話了' : '錄音中 · ' + seconds + ' 秒';
        if (mc.notice === notice) return;
        mc.notice = notice;
        const status = document.getElementById('chat-record-status');
        if (status) status.textContent = mc.notice;
      }, 250);
    } catch {
      fail('無法開啟麥克風，請檢查網站權限，或直接打字。');
    }
  }
  function stop() {
    const s = live;
    if (s?.mc.phase === 'asking') {
      live = null;
      release(s);
      s.mc.phase = '';
      s.mc.notice = '已取消啟動錄音。';
      s.render();
      return;
    }
    if (!s || s.mc.phase !== 'recording') return;
    clearInterval(s.timer);
    s.duration = Math.max(1, Math.min(59, Math.ceil((performance.now() - s.start) / 1000)));
    s.mc.phase = 'stopping';
    s.mc.notice = '正在整理錄音…';
    if (s.recorder?.state === 'recording') s.recorder.stop();
    s.stream?.getTracks().forEach(track => track.stop());
    if (live === s) s.render();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && live?.mc.phase === 'recording') stop();
  });
  window.addEventListener('pagehide', () => cancel(live?.mc));
  return { supported, record, stop, cancel,
    save: async blob => {
      const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      await clips('put', id, blob);
      return id;
    },
    read: id => clips('get', id),
    remove: id => clips('delete', id).catch(() => {})
  };
})();
