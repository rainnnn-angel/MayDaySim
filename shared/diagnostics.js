/* 只記錄生成嘗試，與遊戲存檔分開。 */
(function (root) {
  'use strict';
  const kinds = {
    story: '主線生成', chat: '聊天生成', voice: '語音生成', phone: '通話回覆',
    memory: '記憶整理', other: '其他 AI'
  };
  const limits = { story: 50, chat: 100, voice: 50, phone: 50, memory: 50, other: 50 };
  const states = { ok: '成功', warn: '異常', error: '失敗', running: '進行中', stalled: '疑似中斷', cancel: '已取消' };
  let ready, lastError = '', pending = Promise.resolve();
  const uid = () => root.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const session = uid();
  const links = new WeakMap();
  const member = id => ({ char_ashin:'阿信', char_monster:'怪獸', char_stone:'石頭', char_ming:'冠佑', char_masa:'瑪莎', group_mayday:'群聊', room_test:'測試室' }[id] || '聊天室');
  // 服務沒回傳用量時，用字元比例估算 Token（中文字約 1.3，其餘約 4 字 1 Token）。
  function estimateTokens(text) {
    const s = String(text ?? '');
    if (!s) return 0;
    const cjk = (s.match(/[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/g) || []).length;
    return Math.max(1, Math.ceil(cjk * 1.3 + (s.length - cjk) / 4));
  }
  // 名稱可以改，來源編號只在開新局或另存分支時分開。
  function runId(state, slot) {
    const id=state?.logRunId;
    if (typeof id==='string' && id) return id;
    if (slot && !slot.isAuto) return 'slot-'+slot.id;
    const first=state?.turns?.[0]?.id;
    return first!=null ? 'first-'+first : '';
  }
  function storySource(ctx, slot) {
    const s=slot ? slot.snapshot : ctx.state;
    const script=slot ? slot.scriptId : s.activeScriptId;
    const id=runId(s,slot);
    if(!script || !id) return null;
    const title=(ctx.state.scripts || []).find(x=>x.id===script)?.title || '主線';
    return {type:'story', id:JSON.stringify([script,id]), script:clean(title),
      name:clean(slot?.title || s?.simulatorTitle || title)};
  }
  function chatSlot(slot) {
    return slot ? {type:'chat', id:slot.id, name:clean(slot.name)} : null;
  }
  function chatSource() {
    const chat=root.MaydayChatSaves?.getCachedState?.();
    if(!chat?.ready || !chat.activeId) return null;
    return chatSlot(chat.saves.find(s=>s.id===chat.activeId));
  }
  function open() {
    if (!ready) ready = new Promise((resolve, reject) => {
      const req = root.indexedDB.open('mayday_local_diagnostics', 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore('events', { keyPath: 'id' });
        store.createIndex('kind', 'kind');
      };
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); ready = null; };
        resolve(db);
      };
    });
    return ready;
  }
  // 寫入失敗不影響遊戲。標記與清除和生成中的更新依序執行。
  function run(mode, action) {
    pending = pending.then(async () => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('events', mode);
        let result = true;
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(tx.error);
        action(tx.objectStore('events'), value => { result = value; });
      });
    }).catch(() => {
      ready = null;
      lastError = '本機診斷無法讀寫，部分紀錄可能遺失。請確認瀏覽器儲存空間。';
      return false;
    });
    return pending;
  }
  // 舊版另有通知、頁面錯誤、整通電話及音檔播放紀錄，隱藏但不主動刪除。
  function isGeneration(row) {
    if (!Object.hasOwn(kinds, row.kind)) return false;
    if (row.kind === 'phone') return !row.title.endsWith(' · 通話');
    if (row.kind === 'other') return row.title !== '測試 AI 連線';
    if (row.kind === 'voice') return row.title !== '播放語音' && row.summary !== '使用既有音檔' &&
      !(row.steps.some(s => s.label === '檢查音檔快取') && !row.steps.some(s => s.label === '已請求合成，等待音檔'));
    return true;
  }
  function trim(store, kind) {
    const rows = store.index('kind').getAll(kind);
    rows.onsuccess = () => {
      const old = rows.result.filter(r => isGeneration(r) && !r.marked && status(r) !== 'running');
      old.sort((a,b) => b.start - a.start);
      old.slice(limits[kind]).forEach(r => store.delete(r.id));
    };
  }
  function status(r) {
    return r.state === 'running' && Date.now() - r.updated > 120000 ? 'stalled' : r.state;
  }
  function write(row, create) {
    if (!Object.hasOwn(kinds, row.kind)) return;
    const copy = { ...row, steps: row.steps.slice(), info: { ...row.info }, private: { ...row.private } };
    return run('readwrite', store => {
      const found = store.get(row.id);
      found.onsuccess = () => {
        const prev = found.result;
        if (!prev && !create) return;
        if (prev && (prev.kind !== copy.kind || (prev.resume && !copy.resume))) return;
        // 接回背景任務時沿用先前的步驟，不能把已清除的內容寫回。
        const resumed = copy.resume && prev;
        const prefix = resumed && prev.resume === copy.resume ? prev.steps.slice(0,prev.prefixCount) : prev?.steps;
        const data = resumed ? { ...prev, ...copy, start: prev.start, title: prev.title, group: prev.group,
          source: prev.source || null, parent: prev.parent || '',
          info: { ...prev.info, ...copy.info }, private: { ...prev.private, ...copy.private },
          prefixCount: prefix.length, steps: prefix.concat(copy.steps) } : copy;
        store.put({ ...data, marked: !!prev?.marked, note: prev?.note || '' });
        if (copy.state !== 'running') trim(store, copy.kind);
      };
    });
  }
  function list() {
    return run('readonly', (store, done) => {
      const q = store.getAll();
      q.onsuccess = () => done(q.result
        .filter(isGeneration)
        .map(r => r.kind === 'chat' && r.title.endsWith(' · 通話回覆') ? { ...r, kind:'phone' } : r)
        .sort((a,b) => b.start - a.start));
    });
  }
  function clean(value, secrets = []) {
    let text = String(value ?? '');
    for (const secret of secrets) if (secret) text = text.split(secret).join('＊＊＊');
    return text.replace(/\b(?:bearer\s+|sk-)[\w./+=-]+/ig, '＊＊＊')
      .replace(/((?:api[_ -]?key|access_token|authorization|token|密鑰|金鑰)["']?\s*[:=]\s*["']?)[^\s"',}]+/ig, '$1＊＊＊')
      .replace(/https?:\/\/[^\s]+/ig, '[連結已省略]');
  }
  function mark(id, marked, note) {
    return run('readwrite', store => {
      const found = store.get(id);
      found.onsuccess = () => {
        const row = found.result;
        if (!row) return;
        store.put({ ...row, marked, note: marked ? clean(note).slice(0,500) : '' });
        if (!marked) trim(store, row.kind);
      };
    });
  }
  function clear(ids) {
    return run('readwrite', store => {
      if (ids) ids.forEach(id => store.delete(id));
      else store.clear();
    });
  }
  function issue(e) {
    const http = e?.httpStatus || String(e?.message || '').match(/HTTP\s*(\d{3})/i)?.[1];
    if (http) return 'HTTP ' + Number(http);
    if (e?.timeout || /逾時|超過 60 秒/.test(e?.message)) return '等待逾時';
    if (e?.aborted || e?.name === 'AbortError') return '已取消';
    if (/沒有回傳可用正文/.test(e?.message)) return '沒有可用正文';
    if (/沒有回傳可用|回傳內容為空|沒有正式回覆/.test(e?.message)) return '沒有可用回覆';
    if (/無法解析|格式錯誤/.test(e?.message)) return '回覆格式無法辨識';
    if (/尚未設定|請填寫|請先填寫/.test(e?.message)) return '連線設定不完整';
    if (/無法連|網路|fetch/i.test(e?.message)) return '連線失敗';
    return '處理失敗';
  }
  function begin(kind, title, opts = {}) {
    const start = Date.now();
    const source=Object.hasOwn(opts,'source') ? opts.source : (['chat','voice','phone','memory'].includes(kind) ? chatSource() : null);
    const row = {
      source, id: opts.resume || opts.localId || uid(), kind, title: clean(title), start, updated: start, session,
      version: root.AIRP_DATA?.__version || '', state: 'running', group: opts.group || '', parent: opts.parent || '',
      info: {}, private: {}, steps: [], resume: opts.resume ? uid() : ''
    };
    let closed = false, warning = '', saved, lastProgress = 0, firstThought = 0, firstText = 0, estInput = 0;
    const secrets = new Set();
    function fields(info) {
      if (closed || !info) return;
      for (const [k,v] of Object.entries(info)) {
        if (v == null) continue;
        row.info[k] = typeof v === 'number' || typeof v === 'boolean' ? v : clean(v, secrets);
      }
    }
    function content(label, value) {
      if (closed || !value) return;
      row.private[label] = clean(value, secrets);
    }
    function step(label, info) {
      if (closed) return saved;
      fields(info);
      row.updated = Date.now();
      row.steps.push({ at: row.updated, label: clean(label, secrets) });
      saved = write(row, row.steps.length === 1 && !opts.resume);
      return saved;
    }
    function finish(label, state, info) {
      if (closed) return saved;
      row.state = state || (warning ? 'warn' : 'ok');
      row.summary = clean(state ? label : (warning || label || '完成'), secrets);
      step(label || '完成', info);
      closed = true;
      secrets.clear();
      return saved;
    }
    function fail(e) {
      if (e?.bgDetached) return step('轉往背景，等待領回');
      const msg = issue(e);
      if (e?.httpStatus) fields({ HTTP: e.httpStatus });
      if (typeof e?.serviceMessage === 'string') content('伺服器錯誤原文',e.serviceMessage);
      return finish(msg, msg === '已取消' ? 'cancel' : 'error');
    }
    function warn(reason) { warning = warning || reason; step(reason); }
    function request(messages, profile) {
      const list = Array.isArray(messages) ? messages : [];
      estInput = list.reduce((sum,m) => sum + estimateTokens(m?.content), 0);
      if (!row.private['玩家輸入'] && !row.private['本次輸入']) {
        const lastUser = [...list].reverse().find(m => m?.role === 'user' && String(m?.content || '').trim());
        if (lastUser) content('本次輸入', lastUser.content);
      }
      step('準備送出請求', { 模型: profile?.model, 溫度: profile?.temperature, 訊息數: list.length,
        輸入字數: list.reduce((sum,m) => sum + String(m?.content || '').length, 0) });
    }
    function progress(delta) {
      if (closed) return;
      const now = Date.now();
      if (!firstText && !firstThought && delta?.reasoning) firstThought = now;
      if (!firstText && delta?.content) {
        firstText = now;
        if (firstThought && firstText > firstThought) fields({ 思考串流間隔: firstText-firstThought });
      }
      if (now - lastProgress < 5000) return;
      const first = !lastProgress;
      lastProgress = Date.now();
      if (first) step('收到串流，等待完整回覆');
      else {
        row.updated = lastProgress;
        fields({ 已收字數: delta?.content?.length || 0 });
        saved = write(row, false);
      }
    }
    function response(result) {
      content('AI 正式回覆原文', result?.content);
      content('服務回傳的思考欄位', result?.reasoning);
      if (kind === 'story') {
        const raw = String(result?.content || '');
        fields({ 正式回覆有選項起始標籤: /<choices\b[^>]*>/i.test(raw), 正式回覆有選項結束標籤: /<\/choices\s*>/i.test(raw) });
      }
      const usage = result?.usage;
      const count = v => Number.isSafeInteger(v) && v >= 0 ? v : undefined;
      const input = count(usage?.prompt_tokens ?? usage?.input_tokens);
      const output = count(usage?.completion_tokens ?? usage?.output_tokens);
      const cached = count(usage?.prompt_tokens_details?.cached_tokens ?? usage?.input_tokens_details?.cached_tokens ?? usage?.prompt_cache_hit_tokens);
      const hasRealUsage = input != null || output != null;
      const estOut = !hasRealUsage ? estimateTokens(String(result?.content || '') + String(result?.reasoning || '')) : undefined;
      const estIn = !hasRealUsage ? (estInput || (row.info.輸入字數 ? Math.ceil(row.info.輸入字數 * 0.8) : undefined)) : undefined;
      fields({ 快取Token: input==null || cached<=input ? cached : undefined,
        思考耗時: count(usage?.reasoning_time_ms ?? result?.reasoning_time_ms),
        思考字數: result?.reasoning?.length || undefined,
        Token來源: hasRealUsage ? '服務回傳' : '字數估算（服務未回傳）',
        估算輸入Token: estIn, 估算輸出Token: estOut });
      step('收到回覆', { 模型: result?.model || undefined, 回覆字數: result?.content?.length || 0,
        結束原因: result?.finish || '服務未提供', 輸入Token: input, 輸出Token: output });
      if (result?.finish === 'length' || result?.finish === 'max_tokens') warn('回覆達到長度上限');
      if (result?.finish === 'content_filter') warn('服務過濾了回覆');
    }
    function parsed(p, showPov) {
      const count = p.choices.length;
      const chats = p.blocks.filter(b => b.type === 'chat');
      step('辨識正文、視角與選項', { 正文區塊: p.blocks.length, 視角: p.povs.length,
        選項: count, 私訊數: p.blocks.reduce((n,b) => n + (b.messages?.length || 0),0),
        私訊每框氣泡數: chats.length ? chats.map(b=>b.messages?.length || 0).join('、') : undefined,
        角色狀態更新數: Object.keys(p.charNowUpdates || {}).length });
      if (!count) warn('未讀到選項，使用內建四項');
      else if (count !== 4) warn('只讀到 ' + count + ' 個選項');
      if (showPov && !p.povs.length) warn('缺少角色視角');
    }
    step(opts.resume ? '重新連接背景任務' : '開始' + kinds[kind], opts.info);
    return { id: row.id, step, fields, warn, finish, fail, request, progress, response, parsed, content,
      hide(value) { if (!value) return; secrets.add(String(value)); for (const k in row.private) row.private[k] = clean(row.private[k], secrets); } };
  }
  function story(ctx, action, round, input, notes, resume) {
    const s = ctx.state;
    const name = ctx.getActiveScriptObj()?.title || '主線';
    if (!s.logRunId && !resume) s.logRunId=runId(s) || uid();
    const source=storySource(ctx);
    const group=source ? JSON.stringify([source.id,round]) : '';
    const t = begin('story', name + ' · 第 ' + round + ' 回 · ' + action, { group, resume, source,
      info: { 劇本: name, 回合: round, 操作: action, 開啟視角: !!s.showPov, 指示數: notes?.length || 0,
        角色: ctx.formatProtagonistNames?.(s.activeProtagonistIds) } });
    t.hide(ctx.activeProfile?.()?.apiKey);
    t.content('玩家輸入', input);
    t.content('告訴 AI', notes?.map(n => n.text || n).join('\n'));
    t.step('組裝劇情與設定');
    return t;
  }
  root.MaydayDiagnostics = { runId, storySource, chatSource, chatSlot, links, member, estimateTokens, begin, story, kinds, states, limits, status, list, clear, mark, uid,
    error: () => lastError };
})(self);
