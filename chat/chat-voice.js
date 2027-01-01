// 語音設定只留在本機，不跟著聊天室存檔匯出。
window.MaydayChatVoice = (function () {
  const settingsKey = 'mayday_sim_chat_fish_v1';
  const defaultVoiceIds = {
    char_ashin: '046fb434db7b473a96e75ea600f40bac',
    char_monster: '562ddb40b56b448193bc9082cd86016a',
    char_masa: 'ceb8bdb7bcbe4358b5e194e4c3213715'
  };
  const monsterVoiceId = defaultVoiceIds.char_monster;
  const masaVoiceId = defaultVoiceIds.char_masa;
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
    return { enabled: false, key: '', ids: { ...defaultVoiceIds } };
  }

  function cache(method, ...args) {
    return new Promise(function (resolve, reject) {
      const open = indexedDB.open('mayday_sim_chat_voice_cache', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('clips');
      open.onerror = () => reject(open.error);
      open.onsuccess = function () {
        const db = open.result;
        try {
          const tx = db.transaction('clips', method === 'get' || method === 'getKey' ? 'readonly' : 'readwrite');
          const request = tx.objectStore('clips')[method](...args);
          tx.oncomplete = () => resolve(request.result);
          tx.onabort = () => reject(tx.error);
        } catch (err) { reject(err); }
        finally { db.close(); }
      };
    });
  }

  function latencyForModel(model) {
    return (model === 's3-pro' || model === 's3-pro-free') ? 'low' : 'balanced';
  }

  function supportsScopedTags(model) {
    return model === 's3-pro' || model === 's3-pro-free' || model === 'drama-3';
  }

  const scopedTagRe = /<\/?(whisper|emphasis|soft|fast|slow|stress|forceful)>/gi;
  function stripScopedTags(raw) {
    return String(raw || '').replace(scopedTagRe, '');
  }

  // 送往 Fish Audio 念出前，修正易念歪的繁體字（「著→着」口語多音字、「講→讲」避免誤讀成 gang）；畫面字幕與舊音檔快取維持原繁體不變。
  const SPOKEN_ZHE_RE = /(?:不|睡|醒|看|聽|想|等|跟|忙|笑|留|撐|拿|抱|牽|靠|躺|坐|站|走|跑|開|關|放|掛|藏|帶|盯|寫|念|唱|彈|按|壓|抓|摸|捧|端|吹|淋|曬|泡|吃|喝|哭|鬧|哄|寵|護|守|陪|賴|晾|擺|裝|憋|忍|順|照|對|朝|沿|衝|趁|挨|貼|慢)著|著(?:急|涼|迷|火|魔|呢|啦|吧|嘛|喔|哦|啊|呀)/g;
  function normalizeTtsText(text) {
    return String(text || '')
      .replace(/講/g, '讲')
      .replace(SPOKEN_ZHE_RE, function (m) {
        return m.replace('著', '着');
      });
  }

  async function fetchFishAudio(key, model, payload, fallbackPayload, signal) {
    const prep = function (bodyObj) {
      if (!bodyObj || typeof bodyObj.text !== 'string') return bodyObj;
      return Object.assign({}, bodyObj, { text: normalizeTtsText(bodyObj.text) });
    };
    const reqInit = function (bodyObj) {
      return {
        method: 'POST',
        signal: signal,
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', model: model },
        body: JSON.stringify(prep(bodyObj))
      };
    };
    let response = await fetch('https://api.fish.audio/v1/tts', reqInit(payload));
    if (!response.ok && (response.status === 400 || response.status === 422) && fallbackPayload) {
      response = await fetch('https://api.fish.audio/v1/tts', reqInit(fallbackPayload));
    }
    return response;
  }

  // 讀取失敗和查無音檔分開處理，只有確定查無音檔才可送出合成請求。
  async function readClip(source, checkOnly = false) {
    try {
      for (const token of source.tokens) {
        if (temporary.has(token)) return { blob: temporary.get(token), temporary: true };
        const found = await cache(checkOnly ? 'getKey' : 'get', token);
        if (found === undefined) continue;
        if (checkOnly) return { temporary: false };
        if (!(found instanceof Blob) || !found.size) throw new Error('音檔內容不完整');
        return { blob: found };
      }
      return null;
    } catch (cause) {
      const err = new Error('讀取本機音檔失敗，未重新生成。');
      err.readFailed = true;
      err.voiceDetail = cause?.name === 'Error' ? cause.message : cause?.name;
      throw err;
    }
  }

  async function loadClip(id, text, key, model, token, epoch, job, source) {
    const origin = window.MaydayDiagnostics.chatSource();
    const cached = await readClip(source);
    if (cached) return cached;
    const diag = window.MaydayDiagnostics;
    const trace = diag.begin('voice', (source.roomId ? diag.member(source.roomId)+' · ' : '') + (source.operation || '語音合成'), { parent: source.parent, source:origin });
    trace.hide(key); trace.hide(id);
    trace.content('語音文字', text);
    trace.step('已請求合成，等待音檔', { 模型:model, 字數:text.length });
    job.generating = true;
    job.listeners.forEach(fn => fn());
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetchFishAudio(
        key,
        model,
        { reference_id: id, text, format: 'mp3', mp3_bitrate: 128, latency: latencyForModel(model) },
        { reference_id: id, text, format: 'mp3' },
        controller.signal
      );
      trace.step('收到語音服務回應', { HTTP:response.status });
      if (!response.ok || /json|text\//i.test(response.headers.get('content-type') || '')) {
        const reason = {
          400: '請檢查語音模型、聲音和台詞設定',
          401: '請檢查 Fish Audio API Key', 402: '請檢查 Fish Audio 餘額',
          403: '請檢查金鑰和聲音使用權限', 404: '請檢查 Voice ID',
          408: '服務等待逾時，請稍後重試',
          422: '請檢查 Voice ID 和語音內容', 429: '請求過於頻繁或已達額度限制，請稍後重試'
        };
        const err = new Error(reason[response.status] || (response.ok ? '沒有收到可播放的音檔' :
          'Fish Audio 暫時無法提供語音（' + response.status + '）'));
        err.voiceDetail = 'Fish Audio · ' + model + ' · HTTP ' + response.status;
        try {
          const body = await response.json();
          const detail = body.detail ?? body.message ?? body.error;
          const message = Array.isArray(detail) ? detail[0]?.msg : (detail?.message ?? detail);
          if (typeof message === 'string') {
            err.serviceMessage = message.replaceAll(key, '***').replaceAll(id, '***');
            err.voiceDetail += ' · ' + err.serviceMessage
              .replace(/Bearer\s+\S+/gi, 'Bearer ***').slice(0, 200);
          }
        } catch (_) { /* 沒有文字說明時仍可查看狀態碼。 */ }
        err.httpStatus = response.status;
        throw err;
      }
      const blob = await response.blob();
      if (!blob.size || /json|text\//i.test(blob.type)) throw new Error('沒有收到可播放的音檔');
      trace.step('取得音檔', { 音檔位元組:blob.size });
      if (epoch === generation) {
        try { await cache('put', blob, token); }
        catch (_) {
          if (epoch === generation) temporary.set(token, blob);
          trace.finish('無法長期儲存，暫存於本頁','warn');
          return { blob, temporary: true };
        }
      }
      trace.finish('音檔已就緒');
      return { blob };
    } catch (err) {
      trace.fail(controller.signal.aborted ? {timeout:true} : err);
      if (controller.signal.aborted || err.name === 'TypeError') {
        const failure = new Error(controller.signal.aborted ? '等待語音超過 60 秒，請稍後重試。' : '無法連上 Fish Audio，請檢查網路後重試。');
        failure.voiceDetail = 'Fish Audio · ' + model + ' · ' + err.name;
        throw failure;
      }
      throw err;
    } finally { clearTimeout(timeout); }
  }

  function cacheToken(model, id, text, take) {
    return take ? JSON.stringify([model, id, text, String(take)]) : JSON.stringify([model, id, text]);
  }

  function clip(id, text, key, model = 's3-pro', onGenerating, take = '', source, meta) {
    if (!Object.hasOwn(models, model)) return Promise.reject(new Error('請重新選擇語音模型並儲存。'));
    const token = cacheToken(model, id, text, take);
    let job = pending.get(token);
    if (!job) {
      job = { generating: false, listeners: [] };
      job.promise = loadClip(id, text, key, model, token, generation, job, { ...(source || { tokens: [token] }), ...meta }).finally(() => pending.delete(token));
      pending.set(token, job);
    }
    if (onGenerating) {
      job.listeners.push(onGenerating);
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
  const scopedTagNames = new Set(['whisper', 'emphasis', 'soft', 'fast', 'slow', 'stress', 'forceful']);
  const cueAliases = {
    soft: 'soft tone',
    whisper: 'whispering',
    chuckle: 'chuckling',
    laugh: 'laughing',
    sigh: 'sighing',
    yawn: 'yawning'
  };
  function normalizeCueName(rawName) {
    const clean = String(rawName || '')
      .trim()
      .toLowerCase()
      .replace(/\s*[,&/]\s*/g, ' and ')
      .replace(/\s+/g, ' ');
    return cueAliases[clean] || clean;
  }
  const naturalCueRe = /^[a-z]+(?:[ -][a-z]+){0,4}$/;
  function isValidCue(name) {
    if (!name || typeof name !== 'string') return false;
    if (cueNames.has(name)) return true;
    const mod = name.match(/^(?:slightly|very|extremely)\s+(.+)$/);
    if (mod && emotionNames.has(mod[1])) return true;
    return name.length <= 40 && naturalCueRe.test(name);
  }
  const pauseCues = new Set(['break', 'long-break']);
  const noSpaceBeforeRe = /[，。！？、；：…—「『（《【\s]/;
  const noSpaceAfterRe = /[，。！？、；：…—」』）》】,.!?;:\s]/;

  function splitCues(line, exactText) {
    const raw = String(line || '');
    const tokens = [];
    let pos = 0;
    const tokenRe = /(?:[\[［]([a-z][a-z ,&/-]{0,38}[a-z]|[a-z])[\]］])|(?:<(\/?)(whisper|emphasis|soft|fast|slow|stress|forceful)>)/gi;
    for (const match of raw.matchAll(tokenRe)) {
      if (match[1] != null) {
        if (raw.charAt(match.index + match[0].length) === '(') continue;
        const name = normalizeCueName(match[1]);
        if (!isValidCue(name)) continue;
        if (match.index > pos) tokens.push({ type: 'text', value: raw.slice(pos, match.index) });
        tokens.push({ type: 'cue', name });
        pos = match.index + match[0].length;
      } else if (match[3] != null) {
        const tag = match[3].toLowerCase();
        if (!scopedTagNames.has(tag)) continue;
        if (match.index > pos) tokens.push({ type: 'text', value: raw.slice(pos, match.index) });
        tokens.push({ type: 'scoped', tag, close: match[2] === '/', paired: false });
        pos = match.index + match[0].length;
      }
    }
    if (pos < raw.length) tokens.push({ type: 'text', value: raw.slice(pos) });

    // 只保留有正確成對開關的局部標籤，未閉合的標籤會從字幕清掉且不送壞格式給 Fish Audio。
    const openStack = [];
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (tok.type !== 'scoped') continue;
      if (!tok.close) {
        openStack.push(tok);
      } else {
        for (let s = openStack.length - 1; s >= 0; s--) {
          if (openStack[s].tag === tok.tag) {
            openStack[s].paired = true;
            tok.paired = true;
            openStack.splice(s, 1);
            break;
          }
        }
      }
    }

    const isMetaTok = function (tok) {
      return tok && (tok.type === 'cue' || tok.type === 'scoped');
    };
    const pushMetaCue = function (atPos, c) {
      if (c.type === 'cue') {
        cues.push({ at: atPos, name: c.name });
      } else if (c.type === 'scoped' && c.paired) {
        cues.push({ at: atPos, tag: c.tag, close: c.close });
      }
    };

    const cues = [];
    let text = '';
    // 一般編輯只取標籤的位置，連 [break] 前後的空格也以玩家原文為準。
    if (typeof exactText === 'string') {
      const stack = [];
      for (const token of tokens) {
        if (token.type === 'text') {
          // 有些模型會在標籤旁補空白。只略過額外的空白，原文的空格、標點都要對得上。
          for (const ch of token.value) {
            if (exactText.startsWith(ch, text.length)) text += ch;
            else if (!/\s/.test(ch)) return null;
          }
          continue;
        }
        if (token.type === 'scoped') {
          if (!token.paired) return null;
          if (token.close) {
            if (stack.pop() !== token.tag) return null;
          } else stack.push(token.tag);
        }
        pushMetaCue(text.length, token);
      }
      return text === exactText ? { text, cues } : null;
    }
    let i = 0;
    while (i < tokens.length) {
      if (tokens[i].type === 'text' && tokens[i].value.trim()) {
        let chunk = tokens[i].value;
        if (!text) chunk = chunk.replace(/^[ \t\r\n]+/, '');
        const nextIsCue = i + 1 < tokens.length && isMetaTok(tokens[i + 1]);
        if (nextIsCue) {
          const mTrail = chunk.match(/[ \t\r\n]+$/);
          const trailWs = mTrail ? mTrail[0] : '';
          if (trailWs) chunk = chunk.slice(0, -trailWs.length);
          text += chunk;
          i++;
          let gapHadWs = Boolean(trailWs);
          const gapCues = [];
          let prevHadWs = Boolean(trailWs);
          while (i < tokens.length) {
            if (isMetaTok(tokens[i])) {
              gapCues.push(Object.assign({ spaceBefore: prevHadWs }, tokens[i]));
              prevHadWs = false;
              i++;
            } else if (!tokens[i].value.trim()) {
              if (tokens[i].value) {
                gapHadWs = true;
                prevHadWs = true;
              }
              i++;
            } else {
              break;
            }
          }
          let nextChunk = '';
          if (i < tokens.length) {
            const mLead = tokens[i].value.match(/^[ \t\r\n]+/);
            const leadWs = mLead ? mLead[0] : '';
            if (leadWs) gapHadWs = true;
            nextChunk = leadWs ? tokens[i].value.slice(leadWs.length) : tokens[i].value;
            tokens[i] = { type: 'text', value: nextChunk };
          }
          if (!nextChunk) {
            for (const c of gapCues) pushMetaCue(text.length, c);
          } else {
            const prevChar = text.slice(-1);
            const nextChar = nextChunk.charAt(0);
            const hasBreak = gapCues.some(c => c.type === 'cue' && pauseCues.has(c.name));
            const needSpace = (
              (gapHadWs && !noSpaceBeforeRe.test(prevChar) && !noSpaceAfterRe.test(nextChar)) ||
              (hasBreak && !noSpaceBeforeRe.test(prevChar) && !noSpaceAfterRe.test(nextChar) && !/[,.!?;:()\[\]]/.test(prevChar))
            );
            if (needSpace) {
              const spaceIdx = text.length;
              text += ' ';
              let lastBreakIdx = -1;
              for (let k = 0; k < gapCues.length; k++) {
                if (gapCues[k].type === 'cue' && pauseCues.has(gapCues[k].name)) lastBreakIdx = k;
              }
              for (let k = 0; k < gapCues.length; k++) {
                const c = gapCues[k];
                const beforeSpace = lastBreakIdx >= 0 ? k <= lastBreakIdx : !c.spaceBefore;
                pushMetaCue(beforeSpace ? spaceIdx : spaceIdx + 1, c);
              }
            } else {
              for (const c of gapCues) pushMetaCue(text.length, c);
            }
          }
        } else {
          text += chunk.replace(/[ \t\r\n]+$/, '');
          i++;
        }
      } else {
        while (i < tokens.length) {
          if (isMetaTok(tokens[i])) {
            pushMetaCue(0, tokens[i]);
            i++;
          } else if (!tokens[i].value.trim()) {
            i++;
          } else {
            break;
          }
        }
      }
    }
    return { text, cues };
  }

  function editedVoiceCues(content, text) {
    const raw = String(content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    let voice = raw;
    if (raw.startsWith('{')) {
      try { voice = JSON.parse(raw).voice; } catch (_) { return null; }
    }
    if (typeof voice !== 'string') return null;
    const parsed = splitCues(voice, text);
    return parsed ? parsed.cues : null;
  }

  function speechText(msg, options) {
    if (!msg) return '';
    const baseText = String(msg.text || '');
    if (!Array.isArray(msg.voiceCues) || !msg.voiceCues.length) return baseText;
    const allowScoped = !(options && options.allowScoped === false);
    let spoken = '', start = 0;
    for (const cue of msg.voiceCues) {
      if (!cue || !Number.isInteger(cue.at) || cue.at < start || cue.at > baseText.length) continue;
      if (cue.tag && scopedTagNames.has(cue.tag)) {
        if (!allowScoped) continue;
        spoken += baseText.slice(start, cue.at) + (cue.close ? '</' : '<') + cue.tag + '>';
        start = cue.at;
      } else if (isValidCue(normalizeCueName(cue.name))) {
        const name = options?.originalCues ? cue.name : normalizeCueName(cue.name);
        spoken += baseText.slice(start, cue.at) + '[' + name + ']';
        start = cue.at;
      }
    }
    return spoken + baseText.slice(start);
  }

  function canSynthesize(roomId, msg) {
    if (!msg || msg.from !== 'them' || msg.mediaType !== 'voice' || msg.recalled || !msg.text) {
      return { ok: false, reason: '這則訊息不是可合成的成員語音。' };
    }
    const config = settings();
    if (!config.enabled) return { ok: false, reason: '請先到「聊天室設定 → 語音合成」開啟 AI 合成語音。' };
    if (!String(config.key || '').trim()) return { ok: false, reason: '請先到「聊天室設定 → 語音合成」填入 Fish Audio API Key。' };
    const id = String((config.ids && config.ids[msg.senderId || roomId]) || '').trim();
    if (!id) return { ok: false, reason: '這位成員尚未設定 Voice ID，請先到語音設定填寫。' };
    const model = config.model || 's3-pro';
    if (!Object.hasOwn(models, model)) return { ok: false, reason: '請重新選擇語音模型並儲存。' };
    return { ok: true, id, key: config.key.trim(), model };
  }

  function messageSource(roomId, msg) {
    const config = settings();
    const model = config.model || 's3-pro';
    const id = String(config.ids[msg.senderId || roomId] || '').trim();
    if (!config.enabled || !id || !Object.hasOwn(models, model)) return null;
    const allowScoped = supportsScopedTags(model);
    const spoken = speechText(msg, { allowScoped });
    const original = speechText(msg, { allowScoped, originalCues: true });
    const tokens = [cacheToken(model, id, spoken, msg.voiceTake)];
    // 舊音檔可能採用當時儲存的 [soft] 等簡寫，僅用於查找，不改寫原音檔。
    if (original !== spoken) tokens.push(cacheToken(model, id, original, msg.voiceTake));
    return { spoken, tokens, identity: generation + ':' + tokens[0] };
  }

  function forMessage(roomId, msg, onGenerating, readOnly = false) {
    if (!msg || msg.from !== 'them' || msg.mediaType !== 'voice' || msg.recalled || !msg.text) return null;
    if (!settings().enabled) return null;
    const source = messageSource(roomId, msg);
    if (readOnly && source) {
      return readClip(source).then(result => {
        if (result) return result;
        const err = new Error('找不到原音檔，未重新生成。');
        err.missingClip = true;
        throw err;
      });
    }
    const check = canSynthesize(roomId, msg);
    if (!check.ok) return Promise.reject(new Error(check.reason));
    return clip(check.id, source.spoken, check.key, check.model, onGenerating, msg.voiceTake || '', source, {roomId:msg.senderId || roomId, parent:window.MaydayDiagnostics.links.get(msg)});
  }

  function makeVoiceTakeId() {
    return 't' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function regenerateForMessage(roomId, msg, options) {
    const check = canSynthesize(roomId, msg);
    if (!check.ok) return Promise.reject(new Error(check.reason));
    const allowScoped = supportsScopedTags(check.model);
    const rawSpoken = (options && typeof options.spokenText === 'string') ? options.spokenText : speechText(msg, { allowScoped });
    const spoken = allowScoped ? rawSpoken : stripScopedTags(rawSpoken);
    if (!spoken.trim()) return Promise.reject(new Error('語音內容不能為空。'));
    const take = options?.take || makeVoiceTakeId();
    return clip(check.id, spoken, check.key, check.model, options?.onGenerating, take, null, {operation:'重新合成',roomId:msg.senderId || roomId,parent:window.MaydayDiagnostics.links.get(msg)}).then(function (result) {
      return Object.assign({}, result, { take, model: check.model, id: check.id, spoken });
    });
  }

  function deleteTakeClip(roomId, msg, take, spokenOverride) {
    if (!take) return;
    const config = settings();
    const id = String((config.ids && config.ids[(msg && msg.senderId) || roomId]) || '').trim();
    const model = config.model || 's3-pro';
    if (!id) return;
    const rawSpoken = typeof spokenOverride === 'string' ? spokenOverride : speechText(msg, { allowScoped: supportsScopedTags(model) });
    const spoken = supportsScopedTags(model) ? rawSpoken : stripScopedTags(rawSpoken);
    const token = cacheToken(model, id, spoken, take);
    temporary.delete(token);
    cache('delete', token).catch(() => {});
  }

  function modelLabel() {
    const m = settings().model || 's3-pro';
    return models[m] || m;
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
      <div class="row control-row">
        <strong class="card-title grow">成員 Voice ID</strong>
        <button type="button" class="btn" name="restore">還原預設</button>
      </div>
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
          }, '', null, {operation:'語音試聽',roomId:member});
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
    const restore = panel.querySelector('[name=restore]');
    restore.onclick = function () {
      stopPreview();
      for (const member in defaultVoiceIds) {
        if (fields[member]) fields[member].value = defaultVoiceIds[member];
      }
      status.textContent = '已填入內建預設 Voice ID（阿信、怪獸、瑪莎），請按「儲存」套用。';
    };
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
  return {
    enabled: () => !!settings().enabled,
    setEnabled,
    createSettings,
    messageSource,
    checkClip: source => readClip(source, true),
    forMessage,
    canSynthesize,
    ...window.MaydayChatCall?.createVoice?.({
      settings, models, supportsScopedTags, stripScopedTags, fetchFishAudio, latencyForModel, normalizeTtsText
    }),
    regenerateForMessage,
    makeVoiceTakeId,
    deleteTakeClip,
    speechText,
    editedVoiceCues,
    modelLabel,
    errorText,
    splitCues
  };
})();
