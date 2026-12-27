// 語音設定只留在本機，不跟著聊天室存檔匯出。
window.MaydayChatVoice = (function () {
  const settingsKey = 'mayday_sim_chat_fish_v1';
  const monsterVoiceId = '562ddb40b56b448193bc9082cd86016a';
  const masaVoiceId = '588eab37cc0e46d69bfa4611c35823ef';
  const models = {
    's3-pro': 'S3 Pro（預設）',
    's3-pro-free': 'S3 Pro Free（限測試）',
    's2.1-pro': 'S2.1 Pro',
    'drama-3': 'Drama 3',
    's2-pro': 'S2 Pro'
  };
  const pending = new Map();
  const temporary = new Map();
  let generation = 0;

  function settings() {
    try {
      const saved = JSON.parse(localStorage.getItem(settingsKey));
      if (saved && saved.ids) {
        // 舊版會把未設定的怪獸、瑪莎欄位存成空字串。新版儲存後尊重手動清空。
        if (!saved.monsterConfigured && !saved.ids.char_monster) saved.ids.char_monster = monsterVoiceId;
        if (!saved.masaConfigured && !saved.ids.char_masa) saved.ids.char_masa = masaVoiceId;
        return saved;
      }
    } catch (_) {}
    return { enabled: false, key: '', ids: { char_ashin: '3af0014801504320b312b8d663afd753', char_monster: monsterVoiceId, char_masa: masaVoiceId } };
  }

  function cache(method, ...args) {
    return new Promise(function (resolve, reject) {
      const open = indexedDB.open('mayday_sim_chat_voice_cache', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('clips');
      open.onerror = () => reject(open.error);
      open.onsuccess = function () {
        const db = open.result;
        try {
          const tx = db.transaction('clips', method === 'get' ? 'readonly' : 'readwrite');
          const request = tx.objectStore('clips')[method](...args);
          tx.oncomplete = () => resolve(request.result);
          tx.onabort = () => reject(tx.error);
        } catch (err) { reject(err); }
        finally { db.close(); }
      };
    });
  }

  async function loadClip(id, text, key, model, token, epoch, job) {
    const cached = await cache('get', token).catch(() => null);
    if (cached) return { blob: cached };
    if (temporary.has(token)) return { blob: temporary.get(token), temporary: true };
    job.generating = true;
    job.onGenerating?.();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST', signal: controller.signal, redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', model },
        body: JSON.stringify({ reference_id: id, text, format: 'mp3' })
      });
      if (!response.ok) {
        const reason = {
          401: '請檢查 Fish Audio API Key', 402: '請檢查 Fish Audio 餘額',
          403: '請檢查金鑰和聲音使用權限', 404: '請檢查 Voice ID',
          422: '請檢查 Voice ID 和語音內容', 429: '請稍後再試或檢查額度'
        };
        throw new Error(reason[response.status] || 'Fish Audio 生成失敗（' + response.status + '）');
      }
      const blob = await response.blob();
      if (!blob.size || /json|text\//i.test(blob.type)) throw new Error('沒有收到可播放的音檔');
      if (epoch === generation) {
        try { await cache('put', blob, token); }
        catch (_) {
          if (epoch === generation) temporary.set(token, blob);
          return { blob, temporary: true };
        }
      }
      return { blob };
    } finally { clearTimeout(timeout); }
  }

  function clip(id, text, key, model = 's3-pro', onGenerating) {
    if (!Object.hasOwn(models, model)) return Promise.reject(new Error('請重新選擇語音模型並儲存。'));
    const token = JSON.stringify([model, id, text]);
    let job = pending.get(token);
    if (!job) {
      job = { generating: false };
      job.promise = loadClip(id, text, key, model, token, generation, job).finally(() => pending.delete(token));
      pending.set(token, job);
    }
    if (onGenerating) {
      job.onGenerating = onGenerating;
      if (job.generating) onGenerating();
    }
    return job.promise;
  }

  // 只記下提示的位置和種類，聊天、搜尋與記憶共用乾淨的台詞。
  const baseEmotions = [
    'happy', 'sad', 'angry', 'excited', 'calm', 'nervous', 'confident', 'surprised',
    'satisfied', 'delighted', 'scared', 'worried', 'upset', 'frustrated', 'depressed', 'empathetic',
    'embarrassed', 'disgusted', 'moved', 'proud', 'relaxed', 'grateful', 'curious', 'sarcastic',
    'disdainful', 'unhappy', 'anxious', 'hysterical', 'indifferent', 'uncertain', 'doubtful', 'confused',
    'disappointed', 'regretful', 'guilty', 'ashamed', 'jealous', 'envious', 'hopeful', 'optimistic',
    'pessimistic', 'nostalgic', 'lonely', 'bored', 'contemptuous', 'sympathetic', 'compassionate', 'determined', 'resigned'
  ];
  const emotionNames = new Set(baseEmotions);
  const cueNames = new Set([
    ...baseEmotions,
    'soft tone', 'whispering', 'in a hurry tone', 'shouting', 'screaming', 'emphasis',
    'laughing', 'chuckling', 'sighing', 'sobbing', 'crying loudly', 'groaning', 'panting', 'gasping', 'yawning', 'snoring', 'clear throat',
    'break', 'long-break'
  ]);
  function isValidCue(name) {
    if (cueNames.has(name)) return true;
    const mod = name.match(/^(?:slightly|very)\s+(.+)$/);
    return !!(mod && emotionNames.has(mod[1]));
  }
  function splitCues(line) {
    const cues = [];
    let text = '', start = 0;
    for (const match of line.matchAll(/[\[［]([a-z -]+)[\]］]/gi)) {
      const name = match[1].trim().toLowerCase().replace(/\s+/g, ' ');
      if (!isValidCue(name)) continue;
      let chunk = line.slice(start, match.index);
      if (cues.length) {
        const prevChar = text.slice(-1);
        const afterSpaces = chunk.replace(/^[ \t]+/, '');
        const nextChar = afterSpaces.charAt(0);
        if (!(/[a-z0-9]/i.test(prevChar) && /[a-z0-9]/i.test(nextChar))) {
          chunk = afterSpaces;
        }
      }
      const trimmedEnd = chunk.replace(/[ \t]+$/, '');
      if (trimmedEnd.length < chunk.length) {
        const beforeSpace = trimmedEnd ? trimmedEnd.slice(-1) : text.slice(-1);
        if (!/[a-z0-9]/i.test(beforeSpace)) chunk = trimmedEnd;
      }
      text += chunk;
      cues.push({ at: text.length, name });
      start = match.index + match[0].length;
    }
    let tail = line.slice(start);
    if (cues.length) {
      const prevChar = text.slice(-1);
      const afterSpaces = tail.replace(/^[ \t]+/, '');
      const nextChar = afterSpaces.charAt(0);
      if (!(/[a-z0-9]/i.test(prevChar) && /[a-z0-9]/i.test(nextChar))) {
        tail = afterSpaces;
      }
    }
    text += tail;
    const leading = text.length - text.trimStart().length;
    text = text.trim();
    for (const cue of cues) cue.at = Math.max(0, Math.min(text.length, cue.at - leading));
    return { text, cues };
  }

  function speechText(msg) {
    if (!Array.isArray(msg.voiceCues)) return msg.text;
    let spoken = '', start = 0;
    for (const cue of msg.voiceCues) {
      if (!cue || !isValidCue(cue.name) || !Number.isInteger(cue.at) ||
          cue.at < start || cue.at > msg.text.length) continue;
      spoken += msg.text.slice(start, cue.at) + '[' + cue.name + ']';
      start = cue.at;
    }
    return spoken + msg.text.slice(start);
  }

  function forMessage(roomId, msg, onGenerating) {
    if (!msg || msg.from !== 'them' || msg.mediaType !== 'voice' || msg.recalled || !msg.text) return null;
    const config = settings();
    const id = config.ids[msg.senderId || roomId];
    return config.enabled && config.key && id ? clip(id, speechText(msg), config.key, config.model, onGenerating) : null;
  }

  function createVoiceGuide() {
    const guide = document.createElement('details');
    guide.className = 'card api-guide-card line-voice-guide';
    const steps = [
      ['取得 Fish Audio 金鑰',
        '登入 <a href="https://fish.audio/app/developers/get-started/" target="_blank" rel="noopener noreferrer">Fish Audio 開發者頁面</a>，點「Get your API key」。金鑰只顯示一次，請立即複製，別分享或截圖。已有帳戶也可到 <a href="https://fish.audio/app/developers/api-keys/" target="_blank" rel="noopener noreferrer">API Keys</a> 管理金鑰。'],
      ['選模型，貼上 API Key',
        '回到下方設定。預設的 S3 Pro 會收費，想先免費測試可選 S3 Pro Free（依官方供應及用量限制）。在 API Key 貼上剛才的金鑰，聊天用的 AI 金鑰不能代替。'],
      ['選一位成員試聽',
        'Voice ID 決定音色。阿信、怪獸和瑪莎已有預填值，點名字旁的「試聽」即可聽範例。要替換時，從 Fish Audio 聲音庫複製有權使用的聲音 ID，貼到對應欄位。'],
      ['開啟並儲存',
        '打開「啟用 AI 合成語音」，按頁底「儲存」。回到私訊或群組，收到語音卡片後點 ▶，等「生成中」結束就會播放。一般文字訊息不會朗讀。']
    ];
    guide.innerHTML = `
      <summary class="api-guide-toggle">
        <span class="card-title">新手教學</span>
        <svg class="api-guide-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </summary>
      <div class="api-guide-body">
        <div class="api-timeline">${steps.map(([title, text], i) => `
          <div class="api-tl-item">
            <span class="api-tl-num">${i + 1}</span>
            <div class="api-tl-content">
              <strong class="api-tl-title">${title}</strong>
              <div class="api-tl-line">${text}</div>
            </div>
          </div>`).join('')}
        </div>
        <div class="api-tl-line"><strong>聽不到聲音？</strong> 如果只有聲波在動，請確認已啟用並儲存，且該成員有填 Voice ID。若提示餘額不足，請查看 <a href="https://fish.audio/app/developers/billing/" target="_blank" rel="noopener noreferrer">API 餘額</a>和金鑰的消費上限。</div>
      </div>`;
    return guide;
  }

  function createSettings(members, onClose) {
    const saved = settings();
    const panel = document.createElement('section');
    panel.className = 'card line-voice-settings';
    panel.setAttribute('aria-label', '語音合成');
    panel.innerHTML = `
      <label class="row line-voice-toggle">
        <strong class="card-title grow">啟用 AI 合成語音</strong>
        <input type="checkbox" role="switch" name="enabled" aria-label="啟用 AI 合成語音">
        <span class="switch" aria-hidden="true"></span>
      </label>
      <div class="hint">試聽或播放新語音會將文字送至 Fish Audio，可能收費。</div>
      <div class="field">
        <label class="label" for="fish-model">語音模型</label>
        <select class="input" id="fish-model" name="model"></select>
      </div>
      <div class="field">
        <label class="label" for="fish-key">API Key</label>
        <div class="row control-row">
          <input class="input mono grow" id="fish-key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="填入自己的金鑰">
          <button type="button" class="icon-btn" name="reveal" aria-label="顯示金鑰">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="line-key-slash" d="M3 3l18 18"/></svg>
          </button>
        </div>
        <div class="hint">金鑰存於此瀏覽器，請勿在共用裝置使用。</div>
      </div>
      <strong class="card-title">成員 Voice ID</strong>
      <div class="row line-voice-actions">
        <button type="button" class="btn" name="clear">清除音檔</button>
        <button type="button" class="btn" name="cancel">取消</button>
        <button type="button" class="btn btn-primary grow" name="save">儲存</button>
      </div>
      <output role="status"></output>`;
    const enabled = panel.querySelector('[name=enabled]');
    const picker = panel.querySelector('[name=model]');
    for (const [id, label] of Object.entries(models)) picker.add(new Option(label, id));
    picker.value = saved.model || 's3-pro';
    const secret = panel.querySelector('[type=password]');
    const status = panel.querySelector('output');
    const actions = panel.querySelector('.line-voice-actions');
    const reveal = panel.querySelector('[name=reveal]');
    reveal.onclick = function () {
      const show = secret.type === 'password';
      secret.type = show ? 'text' : 'password';
      reveal.setAttribute('aria-label', show ? '隱藏金鑰' : '顯示金鑰');
      reveal.classList.toggle('is-revealed', show);
    };
    const fields = {};
    enabled.checked = saved.enabled;
    const toggle = panel.querySelector('.switch');
    enabled.onchange = () => toggle.classList.toggle('on', enabled.checked);
    enabled.onchange();
    secret.value = saved.key;
    let preview;
    picker.onchange = function () {
      stopPreview();
      status.textContent = '';
    };
    function stopPreview() {
      if (!preview) return;
      preview.pause();
      URL.revokeObjectURL(preview.src);
      preview = null;
    }
    for (const [member, info] of Object.entries(members)) {
      const row = document.createElement('div');
      row.className = 'field';
      row.innerHTML = '<label class="label"></label><div class="row control-row"><input class="input mono grow" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="未設定"><button class="btn" type="button">試聽</button></div>';
      const field = fields[member] = row.querySelector('input');
      field.id = 'fish-' + member;
      const label = row.querySelector('label');
      label.htmlFor = field.id;
      label.textContent = info.name;
      row.querySelector('button').setAttribute('aria-label', '試聽' + info.name);
      field.value = saved.ids[member] || '';
      row.querySelector('button').onclick = async function () {
        if (!secret.value.trim() || !field.value.trim()) {
          status.textContent = '請先填寫 API Key 和這位成員的 Voice ID。';
          return;
        }
        stopPreview();
        const audio = preview = new Audio();
        status.textContent = '正在準備試聽…';
        try {
          const result = await clip(field.value.trim(), '[chuckling]嗨。[break][soft tone]今天過得怎麼樣？', secret.value.trim(), picker.value, function () {
            if (preview === audio) status.textContent = '語音生成中…';
          });
          if (preview !== audio) return;
          audio.src = URL.createObjectURL(result.blob);
          await audio.play();
          if (preview === audio) status.textContent = result.temporary ? '空間不足或無法保存，只在本次開啟時保留。' : '試聽成功';
        } catch (err) {
          if (preview === audio) status.textContent = errorText(err);
        }
      };
      actions.before(row);
    }
    const clear = panel.querySelector('[name=clear]');
    clear.onclick = async function () {
      if (clear.textContent === '清除音檔') {
        clear.textContent = '確定清除';
        status.textContent = '會清除所有聊天存檔共用的合成音檔，之後重新生成可能收費。';
        return;
      }
      stopPreview();
      generation++;
      temporary.clear();
      try { await cache('clear'); status.textContent = '已清除本機合成音檔。'; }
      catch (_) { status.textContent = '無法清除，請檢查瀏覽器儲存設定。'; }
      clear.textContent = '清除音檔';
    };
    panel.querySelector('[name=cancel]').onclick = () => onClose();
    panel.querySelector('[name=save]').onclick = function () {
      const ids = {};
      for (const member in fields) ids[member] = fields[member].value.trim();
      const key = secret.value.trim();
      if (enabled.checked && (!key || !Object.values(ids).some(Boolean))) {
        status.textContent = '啟用時請填寫 API Key 和至少一位成員的 Voice ID。';
        return;
      }
      try { localStorage.setItem(settingsKey, JSON.stringify({ enabled: enabled.checked, key, ids, model: picker.value, monsterConfigured: true, masaConfigured: true })); }
      catch (_) { status.textContent = '無法儲存設定，請檢查瀏覽器空間。'; return; }
      onClose();
    };
    return { guide: createVoiceGuide(), panel, stopPreview };
  }

  function errorText(err) {
    if (err.name === 'NotAllowedError') return '瀏覽器暫停了播放，請再點一次。';
    if (err.name === 'AbortError') return '等待語音逾時，請稍後再試。';
    return err.name === 'Error' ? err.message : '無法播放語音，請檢查網路或查看文字。';
  }
  function setEnabled(next) {
    const saved = settings();
    const want = Boolean(next);
    const hasKey = Boolean(String(saved.key || '').trim());
    const hasId = Boolean(saved.ids && Object.values(saved.ids).some(function (v) { return Boolean(String(v || '').trim()); }));
    if (want && (!hasKey || !hasId)) return false;
    try {
      localStorage.setItem(settingsKey, JSON.stringify({
        enabled: want,
        key: saved.key || '',
        ids: saved.ids || {},
        model: saved.model || 's3-pro',
        monsterConfigured: true,
        masaConfigured: true
      }));
      return true;
    } catch (_) {
      return false;
    }
  }
  return { enabled: () => !!settings().enabled, setEnabled, createSettings, forMessage, errorText, splitCues };
})();
