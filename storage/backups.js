/* 全資料、單局與劇本匯入匯出、存檔格 */
(window.MaydayFeatures ||= {}).backups = function (appContext) {

/* ---------- 全部資料匯出／匯入（可自選主線、聊天室、世界書與偏好設定、API 金鑰） ---------- */
const BACKUP_LIMIT = 100 * 1024 * 1024;

function backupBlob(value) {
  return new Blob([JSON.stringify(value)], { type: 'application/json' });
}

function downloadBackup(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function offerSeparateBackups(payload, name, recovery) {
  const { format, schemaVersion, appVersion, exportedAt, sections, chatBackup, apiProfiles, activeApiId,
    voiceApi, lightTheme, activeWbId, worldbooks, styleExcerpts, styleInjectMode, styleEnabledAt, ...story } = payload;
  const files = [];
  function add(key, label, content) {
    const blob = backupBlob({ format, schemaVersion, appVersion, exportedAt, sections: { [key]: true }, ...content });
    if (blob.size > BACKUP_LIMIT) throw new Error(label + '單獨仍超過 100 MB，請先分別匯出個別存檔');
    files.push({ key, label, blob });
  }
  if (sections.story) add('story', '主線故事與存檔', story);
  if (sections.settings) add('settings', '世界書與偏好設定', { lightTheme, activeWbId, worldbooks, styleExcerpts, styleInjectMode, styleEnabledAt });
  if (sections.chat) {
    const chat = Object.assign({}, chatBackup);
    if (chat.voice) chat.voice = Object.assign({}, chat.voice, { key: '', enabled: false });
    if (backupBlob(chat).size < BACKUP_LIMIT - 1024) add('chat', '聊天室存檔', { chatBackup: chat });
    else {
      const ordered = chat.saves.slice().sort((a, b) => Number(b.id === chat.activeId) - Number(a.id === chat.activeId));
      ordered.forEach(function (rec, i) {
        add('chat', '聊天存檔 ' + (i + 1) + '（' + rec.name + '）', {
          chatBackup: Object.assign({}, chat, { activeId: rec.id, saves: [rec] })
        });
      });
    }
  }
  if (sections.api) add('api', 'API 設定與金鑰', { apiProfiles, activeApiId, voiceApi: voiceApi || chatBackup?.voice });
  if (recovery) return files;
  // 每次由玩家按一下下載，避免手機瀏覽器擋下連續下載。
  function promptFile(i) {
    const part = files[i];
    appContext.openAppConfirm({
      title: '分開匯出（' + (i + 1) + ' / ' + files.length + '）',
      lead: (i ? '' : '整份備份超過 100 MB，請分開下載。') + part.label + '（' + (part.blob.size / 1048576).toFixed(1) + ' MB）',
      detail: part.key === 'api' ? '這份檔案含金鑰，請妥善保管。' : '各檔可分別匯入。多份聊天檔請選「保留並新增」。',
      iconName: 'download', danger: false, confirmLabel: '下載這份備份',
      onConfirm: function () {
        downloadBackup(part.blob, name + '-' + (i + 1) + '-' + part.key);
        if (files[i + 1]) promptFile(i + 1);
        else appContext.showToast('已送出全部下載，請確認檔案都已儲存');
      }
    });
  }
  promptFile(0);
}

async function exportAllData(opts, source) {
  try {
    const state = source || appContext.state;
    const isObj = typeof opts === 'object' && opts !== null;
    const withStory = isObj ? opts.includeStory !== false : true;
    const withChat = isObj ? opts.includeChat !== false : false;
    const withSettings = isObj ? opts.includeSettings !== false : true;
    const withApi = isObj ? !!opts.includeApi : !!opts;
    if (!withStory && !withChat && !withSettings && !withApi) {
      appContext.showToast('請至少勾選一項要匯出的資料');
      return;
    }
    const payload = {
      format: 'mayday_sim_backup_v1',
      schemaVersion: 2,
      appVersion: appContext.APP_VERSION || 'unknown',
      exportedAt: new Date().toISOString(),
      sections: {
        story: withStory,
        chat: withChat,
        settings: withSettings,
        api: withApi
      }
    };
    if (withStory) {
      payload.simulatorTitle = state.simulatorTitle;
      payload.titleManual = !!state.titleManual;
      payload.scripts = state.scripts;
      payload.activeScriptId = state.activeScriptId;
      payload.logRunId = state.logRunId;
      payload.activeProtagonistIds = state.activeProtagonistIds;
      payload.showPov = state.showPov;
      payload.characters = state.characters;
      payload.meta = state.meta;
      payload.nowState = state.nowState;
      payload.nowValues = state.nowValues;
      payload.wbAuto = state.wbAuto;
      payload.worldbookOverrides = (state.worldbookOverrides && typeof state.worldbookOverrides === 'object') ? state.worldbookOverrides : {};
      payload.storyEngine = state.storyEngine;
      payload.initSummary = state.initSummary;
      payload.runInitAnswers = state.runInitAnswers || null;
      payload.charNow = state.charNow;
      payload.storySummary = state.storySummary;
      payload.saves = state.saves;
      payload.turns = (state.turns || []).map(function (t) {
        const copy = Object.assign({}, t);
        delete copy.isEditing;
        delete copy.editBuffer;
        return copy;
      });
      payload.choices = state.choices;
    }
    if (withSettings) {
      payload.lightTheme = !!state.lightTheme;
      payload.activeWbId = state.activeWbId;
      payload.worldbooks = state.worldbooks;
      payload.styleExcerpts = state.styleExcerpts;
      payload.styleInjectMode = state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';
      payload.styleEnabledAt = (state.styleEnabledAt && typeof state.styleEnabledAt === 'object') ? state.styleEnabledAt : {};
    }
    if (withApi) {
      payload.apiProfiles = appContext.clone(state.apiProfiles || []);
      payload.activeApiId = state.activeApiId || '';
      if (!withChat) {
        try {
          const rawVoice = localStorage.getItem('mayday_sim_chat_fish_v1');
          if (rawVoice) payload.voiceApi = JSON.parse(rawVoice);
        } catch (e) {}
      }
    }
    if (source && source.apiProfiles?.length) {
      payload.sections.api = true;
      payload.apiProfiles = source.apiProfiles.map(p => ({ ...p, apiKey: '' }));
      payload.activeApiId = source.activeApiId;
    }
    let chatIncluded = false;
    if (withChat && !window.MaydayChatApp?.exportFullBackup) throw new Error('聊天室尚未就緒');
    if (withChat) {
      payload.chatBackup = await window.MaydayChatApp.exportFullBackup(withApi);
      chatIncluded = true;
    }

    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
    const blob = backupBlob(payload);
    const name = 'mayday-sim-backup-' + stamp;
    if (blob.size > BACKUP_LIMIT) {
      if (opts?.recovery) return offerSeparateBackups(payload, name, true);
      offerSeparateBackups(payload, name);
      return;
    }
    downloadBackup(blob, name + (withApi ? '-with-api' : ''));
    const parts = [];
    if (withStory) parts.push('主線故事');
    if (chatIncluded) parts.push('聊天室');
    if (withSettings) parts.push('世界書與偏好設定');
    parts.push(withApi ? '含 API 金鑰，請妥善保管' : '不含 API 金鑰');
    if (opts?.recovery) return '已送出下載，請確認檔案已儲存。不含金鑰與聊天室。';
    appContext.showToast('已匯出備份（' + parts.join('、') + '）');
  } catch (err) {
    if (opts?.recovery) return '匯出失敗，' + (err.message || '請再試一次。');
    appContext.showToast('匯出失敗：' + (err.message || err));
  }
}

// 不依賴主畫面完成啟動，讀取失敗時也能下載本機備份。
function openRecovery(reason = '', chatTab = false) {
  document.getElementById('local-recovery')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'local-recovery';
  dialog.className = 'recovery-shell';
  document.body.appendChild(dialog);
  const esc = appContext.esc;
  const failed = reason === 'failed' || reason === 'quota';
  const stale = reason === 'stale';
  let busy = false;
  const button = (action, text, primary = false) =>
    '<button class="btn' + (primary ? ' btn-primary' : '') + '" data-recovery="' + action + '">' + text + '</button>';
  function draw(title, body, actions) {
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = '<div class="modal-box compact"><div class="modal-head"><div class="drawer-title">' +
      appContext.icon('save') + '<span>' + title + '</span></div></div>' +
      '<div class="modal-body">' + body + '<div role="status" class="backup-hint" hidden></div></div>' +
      '<div class="modal-foot">' + actions + '</div></div>';
    dialog.querySelector('button')?.focus();
  }
  function status(text) {
    const el = dialog.querySelector('[role="status"]');
    el.hidden = false;
    el.textContent = text;
  }
  function warning() {
    const title = stale ? '另一個分頁已更新進度' : failed ? '遊戲進度尚未儲存' :
      reason === 'damaged' ? '主線資料不完整' : '暫時無法讀取遊戲資料';
    const detail = stale ? '已暫停這個分頁的儲存。重新讀取會放棄本頁未存的進度，建議先匯出。' :
      failed ? (reason === 'quota' ? '瀏覽器空間不足。' : '') + '請先不要關閉或重新整理遊戲。可重試儲存，或先下載目前的主線與設定。' :
      '為保護原本的進度，已暫停儲存。請先重新讀取，避免清除網站資料。';
    draw(title, '<div class="warn-banner">' + appContext.icon('alertTriangle') + '<div>' + detail + '</div></div>',
      (failed ? button('retry', '重新儲存', true) : button('reload', '重新讀取', !stale)) +
      (failed || stale ? button('export', '立即匯出備份', stale) : button('list', '查看本機備份')));
  }
  const names = ['最近備份', '每日備份', '仍可讀取的主線資料'];
  let items = [], parts = [];
  const chat = window.MaydayChatApp;
  const saves = window.MaydayChatSaves;
  const tabs = () => reason || !saves ? '' : '<div class="row recovery-tabs">' +
    button('story', '主線故事', !chatTab) + button('chat', '聊天室', chatTab) + '</div>';
  const lineNames = ['最近備份', '每日備份', '世界線存檔'];
  let selected = '', chatItems = [], requestNumber = 0;

  async function chatList(id, message = '') {
    const request = ++requestNumber;
    chatTab = true;
    draw('本機自動備份', tabs() + '<div class="backup-hint">讀取中…</div>', button('back', '關閉'));
    try {
      await chat.chatStorageReady();
      const state = saves.getCachedState();
      selected = id || state.activeId;
      if (!selected || !state.ready) throw new Error('暫時無法開啟聊天存檔，請稍後重新讀取。');
      const items = await saves.readCopies(selected);
      const rescue = chat.needsRescue();
      if (rescue) {
        const current = await saves.getSaveRecord(selected);
        if (saves.validData(current?.data)) items.push({ ...current, msgCount: current.data.rooms.reduce((n, r) => n + r.messages.length, 0) });
      }
      if (request !== requestNumber) return;
      chatItems = items;
      let body = tabs() + '<label class="field"><span class="label">世界線</span>' +
        '<select class="input" data-line-select>' + state.saves.map(s =>
          '<option value="' + esc(s.id) + '"' + (s.id === selected ? ' selected' : '') + '>' +
          esc(s.name) + (s.id === state.activeId ? '（目前）' : '') + '</option>').join('') + '</select></label>';
      if (message || state.copyWarning) body += '<div class="backup-hint">' + esc(message || '最近有備份未能更新，請先匯出存檔。') + '</div>';
      items.forEach((item, i) => {
        const info = item.data ? saves.formatTimestamp(item.updatedAt) + ' · ' + item.msgCount + ' 則訊息' +
          (item.memories != null ? ' · ' + item.memories + ' 筆記憶' : '') : item.damaged ? '資料不完整' : '尚無備份';
        body += '<div class="recovery-item"><strong>' + lineNames[i] + '</strong><div class="backup-hint">' +
          esc(info) + '</div>' + (item.data ? '<div class="row">' + button('chatfile' + i, '匯出') +
            button('chatask' + i, i === 2 ? '恢復對話' : '還原', true) + '</div>' : '') + '</div>';
      });
      body += '<div class="backup-hint">每條世界線獨立保存。聊天有變化時約每 15 分鐘備份一次，跨日後首次變更時另留一份。刪除世界線也會清除它的備份，建議定期匯出。</div>';
      draw('本機自動備份', body, button('back', '關閉'));
    } catch (err) {
      if (request === requestNumber) draw('本機自動備份', tabs() + '<div class="backup-hint">無法讀取聊天備份，請稍後再試。</div>', button('back', '關閉'));
    }
  }

  dialog.onchange = event => {
    if (event.target.matches('[data-line-select]')) chatList(event.target.value);
  };

  async function chatAction(act) {
    const index = Number(act.slice(-1));
    const item = chatItems[index];
    const line = saves.getCachedState().saves.find(s => s.id === selected);
    if (!line || !item?.data) return;
    if (act.startsWith('chatfile')) {
      const data = { ...item.data, rooms: item.data.rooms.filter(r => !r.isTest && r.id !== 'room_test') };
      downloadBackup(backupBlob({ format: 'mayday_sim_chat_save_v1', name: line.name, createdAt: item.createdAt,
        updatedAt: item.updatedAt, exportedAt: Date.now(), data }), 'mayday-chat-' + item.updatedAt);
      status('已送出下載，可從「聊天存檔」匯入。');
    } else if (act.startsWith('chatask')) {
      const rescue = chat.needsRescue();
      draw('還原' + lineNames[index] + '？', '<div class="backup-hint">「' + esc(line.name) + '」 · ' +
        esc(saves.formatTimestamp(item.updatedAt)) + '<br>' +
        (rescue ? '將重新載入聊天室，取代目前未能讀取的對話。' :
          '建議另存一條世界線，原進度會保留。選擇覆蓋時，原進度會先存入這條世界線的「最近備份」。') + '</div>',
        (index === 2 ? button('chatload2', '確認恢復對話', true) : button('chatnew' + index, '還原為新的世界線（推薦）', true) +
         (rescue ? '' : button('chatconfirm' + index, '覆蓋這條世界線'))) + button('chat', '取消'));
    } else if (act.startsWith('chatconfirm')) {
      draw('確認覆蓋世界線', '<div class="warn-banner">確定要以這份備份取代「' + esc(line.name) +
        '」的訊息、關係、記憶與行程嗎？</div>', button('chatapply' + index, '確定覆蓋', true) + button('chat', '取消'));
    } else {
      busy = true;
      status('正在還原…');
      try {
        if (chat.needsRescue()) await chat.rescueWorld(selected, item, index !== 2);
        else {
          const fresh = act.startsWith('chatnew');
          const res = await chat.restoreWorld(selected, item, fresh);
          if (!res?.ok) throw new Error('未能完成還原');
          await chatList(selected, fresh ? '已新增「' + res.save.name + '」，請到聊天存檔切換。' : '已還原「' + line.name + '」，原進度保留在最近備份。');
        }
      } finally { busy = false; }
    }
  }

  async function list() {
    const request = ++requestNumber;
    chatTab = false;
    draw('本機自動備份', '<div class="backup-hint">讀取中…</div>', button('back', reason ? '返回' : '關閉'));
    let body = '';
    try {
      items = await appContext.storage.readCopies();
      items.forEach(({ data, damaged }, i) => {
        let info = damaged ? '資料不完整，無法還原' : '尚無備份';
        if (data) {
          const latest = data.saves.reduce((a, b) => !a || b.updatedAt > a.updatedAt ? b : a, null);
          const round = data.turns[data.turns.length - 1]?.round || latest?.round;
          info = (data._savedAt ? new Date(data._savedAt).toLocaleString('zh-TW', { hour12: false }) : '時間未知') +
            ' · ' + data.saves.length + ' 個存檔' + (round ? ' · 第 ' + round + ' 回' : '');
        }
        body += '<div class="recovery-item"><strong>' + names[i] + '</strong><div class="backup-hint">' +
          esc(info) + '</div>' + (data ? '<div class="row">' + button('download' + i, '匯出') +
          (reason === 'read' ? '' : button('restore' + i, '還原', true)) + '</div>' : '') + '</div>';
      });
      body += '<div class="backup-hint">主線進度有變化時，約每 15 分鐘更新最近備份。跨日後首次變更進度前保留上一份。包含主線與設定，不含金鑰和聊天室。清除網站資料也會刪除這些備份，請定期匯出。</div>';
    } catch (e) {
      body = '<div class="backup-hint">目前無法讀取本機備份。請稍後重試，別清除網站資料。</div>';
    }
    if (request === requestNumber) draw('本機自動備份', tabs() + body, button('back', reason ? '返回' : '關閉'));
  }
  dialog.oncancel = e => { if (reason || busy) e.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  dialog.onkeydown = e => e.stopPropagation();
  dialog.onclick = async e => {
    const act = e.target.closest('[data-recovery]')?.dataset.recovery;
    if (!act || busy) return;
    const item = items[Number(act.slice(-1))];
    if (act === 'story') return list();
    if (act === 'chat') return chatList(selected);
    if (act.startsWith('chat')) {
      try { await chatAction(act); }
      catch (err) { status('操作未完成。' + (err.message || '請稍後再試')); }
      return;
    }
    if (act === 'reload') location.reload();
    else if (act === 'back') reason ? warning() : dialog.close();
    else if (act === 'list') list();
    else if (act === 'retry') {
      busy = true;
      status('儲存中…');
      if (await appContext.storage.retrySave()) dialog.close();
      busy = false;
    } else if (act === 'export' || act.startsWith('download')) {
      const result = await exportAllData({ includeChat: false, includeApi: false, recovery: true }, act === 'export' ? null : item.data);
      if (Array.isArray(result)) {
        parts = result;
        draw('分開匯出', '<div class="backup-hint">備份超過 100 MB，請分別下載。不含金鑰。</div>' +
          parts.map((part, i) => button('part' + i, esc(part.key === 'api' ? 'API 來源設定' : part.label))).join(''),
          button(act === 'export' ? 'back' : 'list', '返回'));
      } else status(result || '請確認檔案已下載。');
    } else if (act.startsWith('part')) {
      const part = parts[Number(act.slice(4))];
      downloadBackup(part.blob, 'mayday-sim-backup-' + Date.now() + '-' + part.key);
      status('已送出下載，請確認檔案已儲存。');
    } else if (act.startsWith('restore')) {
      draw('還原' + names[Number(act.slice(-1))] + '？',
        '<div class="backup-hint">將替換主線故事、存檔、角色、世界書與設定。' +
        (reason ? '目前損壞的資料可能無法保留。' : '目前的主線會先存入「最近備份」，取代原本的最近備份。') +
        '僅沿用相同來源和網址的金鑰，其他金鑰須重新填寫。聊天室不受影響。</div>',
        button('apply' + act.slice(-1), '確定還原', true) + button('list', '取消'));
    } else if (act.startsWith('apply')) {
      busy = true;
      status('正在保護原進度並還原…');
      if (!await appContext.storage.restoreCopy(item.key, item.savedAt)) {
        busy = false;
        status('未能完成還原。請檢查空間，或先將備份匯出。');
      }
    }
  };
  if (reason) warning();
  else if (chatTab) chatList();
  else list();
  if (dialog.showModal) dialog.showModal();
  else dialog.setAttribute('open', '');
}

function copyTurnAiNotes(notes) {
  return Array.isArray(notes)
    ? notes.filter((note) => typeof note === 'string').map((note) => note.trim()).filter(Boolean)
    : [];
}

function normalizeImportedTurn(t) {
  const c = Object.assign({}, t || {});
  c.id = c.id || Date.now() + Math.floor(Math.random() * 1000);
  c.round = Number(c.round) || 1;
  c.time = typeof c.time === 'string' ? c.time : '';
  c.location = typeof c.location === 'string' ? c.location : '';
  c.timeNote = typeof c.timeNote === 'string' ? c.timeNote : '';
  c.blocks = Array.isArray(c.blocks) ? c.blocks : [];
  c.pov = Array.isArray(c.pov) ? c.pov : [];
  c.povTitle = typeof c.povTitle === 'string' ? c.povTitle : '';
  c.povs = Array.isArray(c.povs) ? c.povs.map(function (p) {
    if (!p) return null;
    if (typeof p === 'string') return { charId: '', title: '', paragraphs: [p] };
    return {
      charId: typeof p.charId === 'string' ? p.charId : '',
      title: typeof p.title === 'string' ? p.title : '',
      paragraphs: Array.isArray(p.paragraphs) ? p.paragraphs.filter(function (x) { return typeof x === 'string' && x.trim(); }) : []
    };
  }).filter(function (p) { return p && p.paragraphs.length; }) : [];
  c.activePovIdx = Number(c.activePovIdx) || 0;
  c.playerChoice = (c.playerChoice && typeof c.playerChoice === 'object') ? c.playerChoice : null;
  if (Array.isArray(c.aiNotes)) c.aiNotes = copyTurnAiNotes(c.aiNotes);
  c.reasoning = typeof c.reasoning === 'string' ? c.reasoning : '';
  c.model = typeof c.model === 'string' ? c.model : '';
  c.isEditing = false;
  c.editBuffer = null;
  if (c.reasoningCollapsed == null) c.reasoningCollapsed = true;
  return c;
}

function importAllData(file) {
  if (!file) return;
  if (appContext.guardNotGenerating('匯入備份')) return;
  if (file.size > BACKUP_LIMIT) {
    appContext.showToast('備份檔超過 100 MB，請在原裝置分開匯出');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { appContext.showToast('讀取備份檔案失敗'); };
  reader.onload = function (ev) {
    let data;
    try {
      // Windows 記事本存 UTF-8 可能帶 BOM，JSON.parse 會失敗
      const raw = String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, '');
      data = JSON.parse(raw);
    } catch (err) {
      appContext.showToast('匯入失敗：JSON 格式錯誤');
      return;
    }
    if (!data || typeof data !== 'object') {
      appContext.showToast('檔案格式不正確，請選擇本模擬器匯出的 JSON 備份檔');
      return;
    }
    if (data.format && data.format !== 'mayday_sim_backup_v1') {
      appContext.showToast('備份格式不相容：' + data.format);
      return;
    }
    const sec = (data.sections && typeof data.sections === 'object') ? data.sections : null;
    const hasStory = sec
      ? (!!sec.story && Array.isArray(data.scripts) && data.scripts.length > 0 && Array.isArray(data.characters) && data.characters.length > 0)
      : (Array.isArray(data.scripts) && data.scripts.length > 0 && Array.isArray(data.characters) && data.characters.length > 0);
    const hasSettings = sec
      ? (!!sec.settings && (Array.isArray(data.worldbooks) || Array.isArray(data.styleExcerpts) || typeof data.lightTheme === 'boolean'))
      : (hasStory || Array.isArray(data.worldbooks) || Array.isArray(data.styleExcerpts));
    const hasChat = Boolean((!sec || sec.chat) && data.chatBackup && typeof data.chatBackup === 'object' && Array.isArray(data.chatBackup.saves) && data.chatBackup.saves.length);
    const hasApi = sec
      ? (!!sec.api && ((Array.isArray(data.apiProfiles) && data.apiProfiles.length > 0) || Boolean(data.voiceApi || data.chatBackup?.voice)))
      : (Array.isArray(data.apiProfiles) && data.apiProfiles.length > 0);
    if (!hasStory && !hasSettings && !hasChat && !hasApi) {
      appContext.showToast('備份檔裡沒有可匯入的資料');
      return;
    }
    const choices = [];
    if (hasStory) {
      const count = (Array.isArray(data.saves) ? data.saves.length : 0) + (data.turns?.length ? 1 : 0);
      choices.push({ key: 'story', label: '主線故事與存檔', hint: '新增會將備份中正在玩的進度另存一份。覆蓋會替換進度、存檔、劇本和角色。',
        mode: '新增為存檔（' + count + ' 份），保留目前進度', replace: '覆蓋整套主線，含劇本與角色' });
    }
    if (hasChat) {
      const count = window.MaydayChatSaves?.getCachedState().count || 0;
      const incoming = data.chatBackup.saves.length;
      choices.push({ key: 'chat', label: '聊天室存檔', checked: true,
        hint: '本機 ' + count + ' 份，備份 ' + incoming + ' 份。新增會保留目前使用的世界線和聊天設定。',
        mode: '保留並新增，匯入後共 ' + (count + incoming) + ' 份', replace: '覆蓋全部聊天存檔，改用備份的 ' + incoming + ' 份' });
    }
    if (hasSettings) choices.push({ key: 'settings', label: '世界書與偏好設定', hint: '覆蓋備份中的世界書、文風素材和主題設定。' });
    if (hasApi) choices.push({ key: 'api', label: 'API 連線設定與金鑰', hint: '覆蓋備份中的 AI 與語音連線設定，請確認備份來源可信。' });
    appContext.state.confirmPayload = { choices, apply: applyBackup };
    appContext.openConfirmModal('backupChoices');

    async function applyBackup(selected, sectionLabels) {
    if (appContext.guardNotGenerating('匯入備份')) return;
    const hasStory = !!selected.story;
    const hasChat = !!selected.chat;
    const hasSettings = !!selected.settings;
    const hasApi = !!selected.api;
    const voiceKey = 'mayday_sim_chat_fish_v1';
    let previousVoice;
    let savedMain = false;
    const before = {
      simulatorTitle: appContext.state.simulatorTitle,
      titleManual: appContext.state.titleManual,
      lightTheme: appContext.state.lightTheme,
      scripts: appContext.clone(appContext.state.scripts),
      activeScriptId: appContext.state.activeScriptId,
      logRunId: appContext.state.logRunId,
      activeProtagonistIds: appContext.clone(appContext.state.activeProtagonistIds),
      showPov: appContext.state.showPov,
      apiProfiles: appContext.clone(appContext.state.apiProfiles),
      activeApiId: appContext.state.activeApiId,
      activeWbId: appContext.state.activeWbId,
      worldbooks: appContext.clone(appContext.state.worldbooks),
      styleExcerpts: appContext.clone(appContext.state.styleExcerpts),
      styleInjectMode: appContext.state.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3',
      styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
      characters: appContext.clone(appContext.state.characters),
      meta: appContext.clone(appContext.state.meta),
      nowState: appContext.clone(appContext.state.nowState),
      nowValues: appContext.clone(appContext.state.nowValues),
      wbAuto: appContext.clone(appContext.state.wbAuto),
      worldbookOverrides: appContext.clone((appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {}),
      storyEngine: appContext.state.storyEngine,
      initSummary: appContext.state.initSummary,
      runInitAnswers: appContext.clone(appContext.state.runInitAnswers || null),
      charNow: appContext.clone(appContext.state.charNow),
      storySummary: appContext.clone(appContext.state.storySummary),
      saves: appContext.clone(appContext.state.saves),
      turns: appContext.clone(appContext.state.turns),
      choices: appContext.clone(appContext.state.choices),
      init: appContext.clone(appContext.state.init),
      view: appContext.state.view,
      settingsPage: appContext.state.settingsPage,
      searchOpen: appContext.state.searchOpen,
      sidebarOpen: appContext.state.sidebarOpen,
      nowModalOpen: appContext.state.nowModalOpen,
      charStatusModalOpen: appContext.state.charStatusModalOpen,
      isGenerating: appContext.state.isGenerating
    };

    try {
      // 先檢查聊天室備份是否完整，有錯就立刻停下來，完全不動到主線與金鑰設定
      if (hasChat) {
        if (!window.MaydayChatApp?.importFullBackup) throw new Error('聊天室尚未就緒');
        if (typeof window.MaydayChatApp.validateFullBackup === 'function') {
          await window.MaydayChatApp.validateFullBackup(data.chatBackup, { append: selected.chat === 'append' });
        }
      }
      let skippedKeyMismatch = 0;
      if (hasApi && Array.isArray(data.apiProfiles) && data.apiProfiles.length) {
        // 若備份檔內含金鑰則還原；否則僅在本機同 id 且網址完全一致時才沿用本機金鑰，避免把金鑰配到陌生網址
        const normApiUrl = function (raw) {
          const formatted = appContext.formatApiBaseUrl(raw);
          if (formatted) return formatted.toLowerCase();
          return String(raw == null ? '' : raw).trim().replace(/\/+$/, '').toLowerCase();
        };
        const localKeyMap = {};
        (appContext.state.apiProfiles || []).forEach(function (p) {
          if (p && p.id && p.apiKey) {
            localKeyMap[p.id] = { apiKey: p.apiKey, baseUrl: normApiUrl(p.baseUrl) };
          }
        });
        appContext.state.apiProfiles = data.apiProfiles.map(function (p, i) {
          const copy = Object.assign({}, p || {});
          copy.id = copy.id || ('api_imported_' + i);
          copy.name = copy.name || ('匯入來源 #' + (i + 1));
          if (typeof copy.apiKey === 'string' && copy.apiKey.trim()) {
            copy.apiKey = copy.apiKey.trim();
          } else if (localKeyMap[copy.id]) {
            const incomingUrl = normApiUrl(copy.baseUrl);
            if (incomingUrl && localKeyMap[copy.id].baseUrl && incomingUrl === localKeyMap[copy.id].baseUrl) {
              copy.apiKey = localKeyMap[copy.id].apiKey;
            } else {
              copy.apiKey = '';
              skippedKeyMismatch++;
            }
          } else {
            copy.apiKey = '';
          }
          return copy;
        });
        appContext.state.activeApiId = (typeof data.activeApiId === 'string' && appContext.state.apiProfiles.some(function (p) { return p.id === data.activeApiId; }))
          ? data.activeApiId
          : (before.activeApiId && appContext.state.apiProfiles.some(function (p) { return p.id === before.activeApiId; })
              ? before.activeApiId
              : (appContext.state.apiProfiles[0] ? appContext.state.apiProfiles[0].id : ''));
      }
      const voice = data.voiceApi || data.chatBackup?.voice;
      let pendingVoice = null;
      if (hasApi && voice && typeof voice === 'object') {
        previousVoice = localStorage.getItem(voiceKey);
        const incoming = Object.assign({}, voice);
        if (!incoming.key && previousVoice) incoming.key = JSON.parse(previousVoice)?.key || '';
        pendingVoice = JSON.stringify(incoming);
      }

      if (hasSettings) {
        if (Array.isArray(data.styleExcerpts)) {
          appContext.state.styleExcerpts = data.styleExcerpts.map(function (x, i) {
            const copy = Object.assign({}, x || {});
            copy.id = copy.id || ('style_imported_' + i);
            copy.title = copy.title || ('匯入文風素材 #' + (i + 1));
            copy.content = typeof copy.content === 'string' ? copy.content : '';
            copy.note = typeof copy.note === 'string' ? copy.note : '';
            copy.enabled = copy.enabled !== false;
            copy.isDefault = !!copy.isDefault;
            copy.requireProtag = typeof copy.requireProtag === 'string' ? copy.requireProtag : '';
            copy.requireScript = typeof copy.requireScript === 'string' ? copy.requireScript : '';
            return copy;
          });
        }
        if (data.styleInjectMode) appContext.state.styleInjectMode = data.styleInjectMode === 'periodic' ? 'periodic' : 'anchor3';
        if (data.styleEnabledAt && typeof data.styleEnabledAt === 'object') appContext.state.styleEnabledAt = appContext.clone(data.styleEnabledAt);
        if (Array.isArray(data.worldbooks)) {
          appContext.state.worldbooks = data.worldbooks.map(function (b, i) {
            const copy = Object.assign({}, b || {});
            copy.id = copy.id || ('wb_imported_' + i);
            copy.title = copy.title || ('匯入世界書 #' + (i + 1));
            copy.description = copy.description || '';
            copy.enabled = copy.enabled !== false;
            copy.globalOnly = typeof copy.globalOnly === 'boolean'
              ? copy.globalOnly
              : (appContext.DEFAULT_GLOBAL_ONLY_WB_IDS.indexOf(copy.id) >= 0);
            copy.entries = (Array.isArray(copy.entries) ? copy.entries : []).map(function (e, j) {
              const entry = Object.assign({}, e || {});
              entry.id = entry.id || ('entry_imported_' + i + '_' + j);
              entry.title = entry.title || ('匯入條目 #' + (j + 1));
              entry.description = entry.description || '';
              entry.content = entry.content || '';
              entry.enabled = entry.enabled !== false;
              entry.strategy = entry.strategy || 'keyword';
              entry.position = entry.position || 'after_char';
              entry.keys = entry.keys || '';
              entry.secondaryKeys = entry.secondaryKeys || '';
              entry.scanDepth = Number(entry.scanDepth) || 4;
              entry.depth = Number(entry.depth);
              if (!Number.isFinite(entry.depth) || entry.depth < 0) entry.depth = 4;
              const ord = Number(entry.order);
              entry.order = (entry.order !== '' && entry.order != null && Number.isFinite(ord)) ? ord : 100;
              entry.probability = Number(entry.probability);
              if (!Number.isFinite(entry.probability)) entry.probability = 100;
              appContext.normalizeWorldbookEntry(entry);
              return entry;
            });
            window.MaydayMemberProfile.migrateAshinLoreIds(copy);
            return copy;
          });
          appContext.state.activeWbId = (typeof data.activeWbId === 'string' && appContext.state.worldbooks.some(function (b) { return b.id === data.activeWbId; }))
            ? data.activeWbId
            : (appContext.state.worldbooks[0] ? appContext.state.worldbooks[0].id : '');
        }
        if (typeof data.lightTheme === 'boolean') appContext.state.lightTheme = data.lightTheme;
      }

      if (hasStory) {
        if (!data.scripts.every(function (s) { return s && typeof s === 'object' && s.id && s.title; })) {
          throw new Error('劇本資料格式錯誤');
        }
        if ((data.saves != null && (!Array.isArray(data.saves) || data.saves.some(s => !s?.id || !s.snapshot ||
            !Array.isArray(s.snapshot.turns)))) || (data.turns != null && !Array.isArray(data.turns))) {
          throw new Error('主線存檔資料損壞');
        }
      }
      if (selected.story === 'append') {
        appendStorySaves(data);
      } else if (hasStory) {
        appContext.state.scripts = data.scripts.map(function (s) { return Object.assign({}, s); });
        appContext.state.scripts.forEach(appContext.ensureScriptSchema);

        if (!data.characters.every(function (c) { return c && typeof c === 'object'; })) {
          throw new Error('角色資料格式錯誤');
        }
        appContext.state.characters = data.characters.map(function (c, i) {
          const copy = Object.assign({}, c);
          copy.id = copy.id || ('char_imported_' + i);
          copy.name = copy.name || '未命名角色';
          copy.avatar = typeof copy.avatar === 'string' ? copy.avatar : '';
          copy.isPlayer = !!copy.isPlayer;
          appContext.ensureCharProfile(copy);
          return copy;
        });
        if (!appContext.state.characters.some(function (c) { return c.isPlayer; })) {
          appContext.state.characters.unshift({ id: 'char_player', name: '你', role: '玩家本人', avatar: '', isPlayer: true });
          appContext.ensureCharProfile(appContext.state.characters[0]);
        }

        const scriptIds = appContext.state.scripts.map(function (s) { return s.id; });
        appContext.state.logRunId = window.MaydayDiagnostics.runId(data) || window.MaydayDiagnostics.uid();
        appContext.state.activeScriptId = (typeof data.activeScriptId === 'string' && scriptIds.indexOf(data.activeScriptId) >= 0)
          ? data.activeScriptId
          : appContext.state.scripts[0].id;
        appContext.state.activeProtagonistIds = Array.isArray(data.activeProtagonistIds)
          ? data.activeProtagonistIds.filter(function (id) { return !!appContext.getMember(id); })
          : [];

        appContext.migrateCharactersToScriptCast();

        appContext.state.meta = Object.assign(appContext.clone(appContext.DEFAULTS.meta), (data.meta && typeof data.meta === 'object') ? data.meta : {});
        appContext.state.nowState = Object.assign(appContext.clone(appContext.DEFAULTS.nowState), (data.nowState && typeof data.nowState === 'object') ? data.nowState : {});
        appContext.state.nowValues = (data.nowValues && typeof data.nowValues === 'object') ? data.nowValues : {};
        // 舊備份沒有 wbAuto 時降級成空物件（開場判定會自己再挑一次）
        appContext.state.wbAuto = (data.wbAuto && typeof data.wbAuto === 'object') ? data.wbAuto : {};
        appContext.state.worldbookOverrides = appContext.normalizeWorldbookOverrides(data.worldbookOverrides, data.enabledWorldbookIds);
        appContext.state.storyEngine = typeof data.storyEngine === 'string' ? data.storyEngine : '';
        appContext.state.initSummary = typeof data.initSummary === 'string' ? data.initSummary : '';
        appContext.state.runInitAnswers = (data.runInitAnswers && typeof data.runInitAnswers === 'object') ? appContext.clone(data.runInitAnswers) : null;
        appContext.state.charNow = (data.charNow && typeof data.charNow === 'object') ? data.charNow : {};
        appContext.state.storySummary = (data.storySummary && Array.isArray(data.storySummary.sections))
          ? data.storySummary
          : appContext.clone(appContext.DEFAULTS.storySummary);
        appContext.state.turns = Array.isArray(data.turns)
          ? data.turns.filter(function (t) { return t && typeof t === 'object'; }).map(normalizeImportedTurn)
          : [];
        appContext.state.choices = Array.isArray(data.choices)
          ? data.choices.filter(function (c) { return c && typeof c === 'object' && typeof c.text === 'string'; })
          : [];
        appContext.state.saves = Array.isArray(data.saves)
          ? data.saves.filter(function (s) { return s && typeof s === 'object' && s.id && s.snapshot && typeof s.snapshot === 'object'; })
          : [];
        appContext.state.showPov = (typeof data.showPov === 'boolean') ? data.showPov : true;

        appContext.state.simulatorTitle = typeof data.simulatorTitle === 'string' && data.simulatorTitle.trim()
          ? data.simulatorTitle
          : appContext.buildSessionTitle(appContext.state.scripts[0].title, appContext.state.activeProtagonistIds);
        appContext.state.titleManual = !!data.titleManual;

        // 重設初始化草稿與 UI 狀態，避免新舊局混在一起
        appContext.state.init = appContext.defaultInitDraft(appContext.state.activeScriptId, appContext.state.activeProtagonistIds);
        appContext.state.settingsPage = 'menu';
        appContext.state.searchOpen = false;
        appContext.state.sidebarOpen = false;
        appContext.state.nowModalOpen = false;
        appContext.state.charStatusModalOpen = false;
        appContext.state.isGenerating = false;
        appContext.state.view = appContext.state.turns.length ? 'game' : 'home';
      }

      if (hasStory || hasSettings || hasApi) {
        if (pendingVoice !== null) localStorage.setItem(voiceKey, pendingVoice);
        const ok = await appContext.saveNowAsync();
        if (!ok) throw new Error('SAVE_FAILED');
        savedMain = true;
      }
      if (hasChat) {
        if (!window.MaydayChatApp?.importFullBackup) throw new Error('聊天室尚未就緒');
        const chatRes = await window.MaydayChatApp.importFullBackup(data.chatBackup, {
          append: selected.chat === 'append', includeApi: hasApi
        });
        if (!chatRes || !chatRes.ok) throw new Error((chatRes && chatRes.error) || '聊天室資料匯入失敗');
      } else if ((hasApi || hasSettings) && window.MaydayChatApp && typeof window.MaydayChatApp.reloadApi === 'function') {
        window.MaydayChatApp.reloadApi();
      }
      if (selected.story === 'replace') appContext.clearInitDraft();
      appContext.render(true);
      appContext.showToast(skippedKeyMismatch > 0
        ? '已匯入：' + sectionLabels.join('、') + '（部分 API 網址與本機不同，為安全起見已清空金鑰）'
        : '已成功匯入：' + sectionLabels.join('、'));
    } catch (err) {
      Object.assign(appContext.state, before);
      if (previousVoice !== undefined && previousVoice !== localStorage.getItem(voiceKey)) {
        if (previousVoice === null) localStorage.removeItem(voiceKey);
        else localStorage.setItem(voiceKey, previousVoice);
      }
      if (savedMain && !await appContext.saveNowAsync()) {
        appContext.render(true);
        appContext.showToast('匯入失敗，原主線未能重新儲存，請先匯出備份');
        return;
      }
      appContext.render(true);
      appContext.showToast(err && err.message === 'SAVE_FAILED'
        ? '匯入失敗：瀏覽器儲存空間不足，已還原原資料'
        : '匯入失敗：' + (err.message || '資料格式錯誤'));
    }
    }
  };
  reader.readAsText(file, 'UTF-8');
}

/* ---------- 無限存檔、男主篩選與單局匯出／匯入 ---------- */
function formatSaveTime(ts) {
  const d = new Date(ts || Date.now());
  const pad = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' +
    pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

function getSaveProtagIds(rec) {
  if (!rec) return [];
  if (Array.isArray(rec.protagonistIds)) return rec.protagonistIds;
  if (rec.snapshot && Array.isArray(rec.snapshot.activeProtagonistIds)) return rec.snapshot.activeProtagonistIds;
  return [];
}

function matchesSaveFilter(rec, filter) {
  if (!filter || filter === 'all') return true;
  const ids = getSaveProtagIds(rec);
  if (filter === 'other') return ids.length === 0 || ids.length > 1;
  return ids.length === 1 && ids[0] === filter;
}

function captureRunSnapshot() {
  const sc = appContext.getActiveScriptObj();
  const cast = sc ? appContext.ensureScriptCast(sc) : null;
  const player = cast ? cast.player : null;
  return {
    scriptId: appContext.state.activeScriptId,
    logRunId: window.MaydayDiagnostics.runId(appContext.state),
    simulatorTitle: appContext.state.simulatorTitle,
    titleManual: !!appContext.state.titleManual,
    activeProtagonistIds: appContext.clone(appContext.state.activeProtagonistIds || []),
    showPov: !!appContext.state.showPov,
    meta: appContext.clone(appContext.state.meta || { time: '', location: '' }),
    nowState: appContext.clone(appContext.state.nowState || {}),
    nowValues: appContext.clone(appContext.state.nowValues || {}),
    storyEngine: appContext.state.storyEngine || '',
    initSummary: appContext.state.initSummary || '',
    runInitAnswers: appContext.state.runInitAnswers ? appContext.clone(appContext.state.runInitAnswers) : null,
    charNow: appContext.clone(appContext.state.charNow || {}),
    storySummary: appContext.clone(appContext.state.storySummary || appContext.DEFAULTS.storySummary),
    wbAuto: appContext.clone(appContext.state.wbAuto || {}),
    worldbookOverrides: appContext.clone((appContext.state.worldbookOverrides && typeof appContext.state.worldbookOverrides === 'object') ? appContext.state.worldbookOverrides : {}),
    styleEnabledAt: appContext.clone((appContext.state.styleEnabledAt && typeof appContext.state.styleEnabledAt === 'object') ? appContext.state.styleEnabledAt : {}),
    scriptCast: cast ? appContext.clone(cast) : null,
    turns: (appContext.state.turns || []).map((t) => {
      const c = Object.assign({}, t);
      delete c.isEditing; delete c.editBuffer;
      return c;
    }),
    choices: appContext.clone(appContext.state.choices || []),
    playerName: player ? player.name : '你',
    customChars: cast ? appContext.clone(cast.npcs || []) : []
  };
}

function applyRunSnapshot(snap, targetScriptId, slot) {
  if (!snap) return;
  appContext.state.logRunId = window.MaydayDiagnostics.runId(snap,slot) || window.MaydayDiagnostics.uid();
  appContext.state.activeScriptId = targetScriptId || snap.scriptId || appContext.state.activeScriptId;
  appContext.state.simulatorTitle = snap.simulatorTitle || appContext.state.simulatorTitle;
  appContext.state.titleManual = !!snap.titleManual;
  appContext.state.activeProtagonistIds = appContext.clone(snap.activeProtagonistIds || []);
  appContext.state.showPov = typeof snap.showPov === 'boolean' ? snap.showPov : true;
  appContext.state.meta = appContext.clone(snap.meta || appContext.DEFAULTS.meta);
  appContext.state.nowState = appContext.clone(snap.nowState || appContext.DEFAULTS.nowState);
  appContext.state.nowValues = appContext.clone(snap.nowValues || {});
  appContext.state.storyEngine = snap.storyEngine || '';
  appContext.state.initSummary = snap.initSummary || '';
  appContext.state.runInitAnswers = (snap.runInitAnswers && typeof snap.runInitAnswers === 'object') ? appContext.clone(snap.runInitAnswers) : null;
  appContext.state.charNow = appContext.clone(snap.charNow || {});
  appContext.state.storySummary = appContext.clone(snap.storySummary || appContext.DEFAULTS.storySummary);
  appContext.state.wbAuto = appContext.clone(snap.wbAuto || {});
  appContext.state.worldbookOverrides = appContext.normalizeWorldbookOverrides(snap.worldbookOverrides, snap.enabledWorldbookIds);
  appContext.state.styleEnabledAt = (snap.styleEnabledAt && typeof snap.styleEnabledAt === 'object') ? appContext.clone(snap.styleEnabledAt) : {};
  appContext.state.turns = (snap.turns || []).map(normalizeImportedTurn);
  appContext.state.choices = appContext.clone(snap.choices || []);
  appContext.state.selectedChoiceKeys = [];

  const targetSc = (appContext.state.scripts || []).find(function (s) { return s && s.id === appContext.state.activeScriptId; }) || null;
  if (targetSc) {
    if (snap.scriptCast) {
      targetSc.cast = appContext.clone(snap.scriptCast);
      appContext.ensureScriptCast(targetSc);
      appContext.syncProtagIdsFromCast(targetSc);
    } else {
      const cast = appContext.ensureScriptCast(targetSc);
      if (snap.playerName) cast.player.name = snap.playerName;
      (snap.customChars || []).forEach((cc) => {
        if (!cast.npcs.some((x) => x.id === cc.id)) {
          cast.npcs.push(Object.assign({ avatar: '', isPlayer: false }, cc));
        }
      });
      if (!appContext.state.activeProtagonistIds.length) {
        appContext.syncProtagIdsFromCast(targetSc);
      }
    }
  }

  appContext.state.sidebarOpen = false;
  appContext.state.unreadTurnRound = 0;
  appContext.state.view = 'game';
  appContext.gameVisibleCount = appContext.GAME_TURN_INITIAL;
  appContext.gameScrollMemory = -1;
  appContext.pendingGameScrollRestore = true;
  appContext.saveSoon();
  appContext.render(true);
}

function syncScriptSaveBadge(scriptId) {
  const s = appContext.state.scripts.find((x) => x.id === scriptId);
  if (!s) return;
  const list = (appContext.state.saves || []).filter((x) => x.scriptId === scriptId);
  if (!list.length) { s.status = 'new'; s.savedNote = ''; return; }
  const latest = list.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
  s.status = 'saved';
  s.savedNote = '已存檔・第 ' + latest.round + ' 回・' + (latest.location || '未定地點');
}

/* 把「目前這一局」整理成一筆存檔紀錄該有的欄位
   自動存檔／手動存檔／覆蓋存檔三條路徑共用這一份（稽核 DUP-07） */
function saveRecordFromSnapshot(snap, extra) {
  return Object.assign({
    title: (snap && snap.simulatorTitle) || '',
    protagonistIds: appContext.clone(snap.activeProtagonistIds || []),
    playerName: snap.playerName || '你',
    round: appContext.currentRound(),
    location: (appContext.state.meta && appContext.state.meta.location) || '',
    gameTime: (appContext.state.meta && appContext.state.meta.time) || '',
    updatedAt: Date.now(),
    snapshot: snap
  }, extra || {});
}

function upsertAutoSave() {
  if (!appContext.state.activeScriptId || !appContext.state.turns.length) return;
  const snap = captureRunSnapshot();
  let rec = appContext.state.saves.find((s) => s.scriptId === appContext.state.activeScriptId && s.isAuto);
  if (!rec) {
    rec = { id: 'auto_' + appContext.state.activeScriptId, scriptId: appContext.state.activeScriptId, isAuto: true };
    appContext.state.saves.unshift(rec);
  }
  Object.assign(rec, saveRecordFromSnapshot(snap));
  syncScriptSaveBadge(appContext.state.activeScriptId);
}

function createNewSave() {
  if (appContext.storage.saving) return;
  if (appContext.guardNotGenerating('儲存進度')) return;
  if (!appContext.state.activeScriptId) return;
  const snap = captureRunSnapshot();
  // 第一次手動保存沿用本局紀錄，再另存時才分支。自動存檔跟隨當前進度。
  const diag = window.MaydayDiagnostics;
  const fork = appContext.state.saves.some(s => !s.isAuto && s.scriptId===snap.scriptId && diag.runId(s.snapshot,s)===snap.logRunId);
  if (fork || !snap.logRunId) snap.logRunId = diag.uid();
  appContext.state.logRunId = snap.logRunId;
  appContext.state.saves.unshift(saveRecordFromSnapshot(snap, {
    id: 'save_' + Date.now(),
    scriptId: appContext.state.activeScriptId,
    isAuto: false
  }));
  syncScriptSaveBadge(appContext.state.activeScriptId);
  appContext.render();
  appContext.storage.confirmSave('已建立新存檔');
}

function overwriteSaveById(id) {
  if (appContext.guardNotGenerating('覆蓋存檔')) return;
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec) return;
  appContext.openAppConfirm({
    title: '覆蓋存檔',
    lead: '確定要用目前進度（第 ' + appContext.currentRound() + ' 回）覆蓋這個存檔嗎？',
    iconName: 'save',
    confirmLabel: '確定覆蓋',
    danger: true,
    onConfirm: function () {
      if (appContext.guardNotGenerating('覆蓋存檔')) return;
      const target = (appContext.state.saves || []).find((s) => s.id === id);
      if (!target) return;
      const snap = captureRunSnapshot();
      snap.logRunId = window.MaydayDiagnostics.runId(target.snapshot,target) || window.MaydayDiagnostics.uid();
      appContext.state.logRunId = snap.logRunId;
      Object.assign(target, saveRecordFromSnapshot(snap));
      syncScriptSaveBadge(target.scriptId);
      appContext.render();
      appContext.storage.confirmSave('已覆蓋保存');
    }
  });
}

function loadSaveById(id) {
  if (appContext.guardNotGenerating('讀取其他存檔')) return;
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec || !rec.snapshot) return;
  if (!(rec.isAuto && rec.scriptId === appContext.state.activeScriptId)) {
    upsertAutoSave();
  }
  applyRunSnapshot(rec.snapshot, rec.scriptId, rec);
  appContext.showToast('已讀取存檔（第 ' + rec.round + ' 回）');
  if (typeof appContext.resumePendingBgJob === 'function') {
    appContext.resumePendingBgJob();
  }
}

function deleteSaveById(id) {
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec || rec.isAuto) return;
  appContext.openAppConfirm({
    title: '刪除存檔',
    lead: '確定要刪除這個存檔嗎？',
    detail: '刪除後將無法復原。',
    iconName: 'trash',
    confirmLabel: '確定刪除',
    danger: true,
    onConfirm: function () {
      const target = (appContext.state.saves || []).find((s) => s.id === id);
      if (!target || target.isAuto) return;
      appContext.state.saves = appContext.state.saves.filter((s) => s.id !== id);
      syncScriptSaveBadge(target.scriptId);
      appContext.render();
      appContext.storage.confirmSave('已刪除存檔');
    }
  });
}

function exportSaveById(id) {
  const rec = (appContext.state.saves || []).find((s) => s.id === id);
  if (!rec || !rec.snapshot) return;
  const script = appContext.ensureScriptSchema(appContext.clone(appContext.getScript(rec.scriptId)));
  const payload = {
    format: 'mayday_sim_run_v1',
    exportedAt: new Date().toISOString(),
    script: script,
    snapshot: rec.snapshot
  };
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mayday-run-' + (script.title || 'save') + '-' + stamp + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  appContext.showToast('已匯出單局存檔（含劇本設定）');
}

function exportScriptJson(scriptId) {
  const sc = (appContext.state.scripts || []).find(function (s) { return s && s.id === scriptId; });
  if (!sc) { appContext.showToast('找不到這個劇本'); return; }
  const payload = {
    format: 'mayday_sim_script_v1',
    exportedAt: new Date().toISOString(),
    script: appContext.ensureScriptSchema(appContext.clone(sc))
  };
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
  const safe = String(sc.title || 'script').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mayday-script-' + safe + '-' + stamp + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  appContext.showToast('已匯出劇本「' + sc.title + '」');
}

function importScriptJsonFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = () => appContext.showToast('讀取劇本檔失敗');
  reader.onload = (ev) => {
    let data;
    try {
      data = JSON.parse(String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, ''));
    } catch (e) { appContext.showToast('匯入失敗：JSON 格式錯誤'); return; }
    if (data && data.format === 'mayday_sim_run_v1') {
      appContext.showToast('這是一份「單局存檔」檔，請到「存檔」頁點「匯入存檔」');
      return;
    }
    const rawScript = (data && data.format === 'mayday_sim_script_v1' && data.script && typeof data.script === 'object')
      ? data.script
      : ((data && typeof data === 'object' && !Array.isArray(data) && typeof data.title === 'string' && data.title.trim()) ? data : null);
    if (!rawScript) {
      appContext.showToast('這不是有效的劇本 JSON 檔');
      return;
    }
    try {
      const next = appContext.ensureScriptSchema(appContext.clone(rawScript));
      next.tag = '自訂劇本';
      next.status = 'new';
      next.savedNote = '';
      const dupId = !next.id || appContext.state.scripts.some((s) => s && s.id === next.id) || !!appContext.getBuiltinScriptSource(next.id);
      if (dupId) next.id = 'sim_' + Date.now();
      const dupTitle = appContext.state.scripts.some((s) => s && s.title === next.title);
      if (dupTitle) next.title = next.title + '（匯入）';
      appContext.state.scripts.push(next);
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已匯入劇本「' + next.title + '」');
    } catch (err) {
      appContext.showToast('匯入劇本失敗：格式不正確');
    }
  };
  reader.readAsText(file, 'UTF-8');
}

function scriptsDiffer(a, b) {
  const norm = (s) => JSON.stringify({
    systemPrompt: (s.systemPrompt || '').trim(),
    p3Fields: s.p3Fields || [],
    p4Fields: s.p4Fields || [],
    nowFields: s.nowFields || []
  });
  return norm(appContext.ensureScriptSchema(appContext.clone(a))) !== norm(appContext.ensureScriptSchema(appContext.clone(b)));
}

function appendStorySaves(data) {
  const stamp = Date.now();
  const scripts = appContext.state.scripts.map(s => Object.assign({}, s));
  const mapped = new Map();
  for (const source of data.scripts) {
    if (mapped.has(source.id)) throw new Error('備份內有重複的劇本');
    const local = scripts.find(s => s.id === source.id);
    if (local && !scriptsDiffer(local, source)) {
      mapped.set(source.id, local.id);
      continue;
    }
    const copy = appContext.ensureScriptSchema(appContext.clone(source));
    if (local) copy.id = 'sim_' + stamp + '_' + mapped.size;
    if (scripts.some(s => s.title === copy.title)) copy.title += '（匯入）';
    copy.savedNote = '';
    copy.status = 'new';
    scripts.push(copy);
    mapped.set(source.id, copy.id);
  }
  // 自動存檔與備份時的進度都轉為手動存檔，避免下次遊玩時被覆寫。
  const incoming = (data.saves || []).slice();
  if (data.turns?.length) {
    const script = data.scripts.find(s => s.id === data.activeScriptId);
    if (!script) throw new Error('找不到目前進度的劇本');
    const cast = script.cast;
    const snapshot = { scriptId: script.id, scriptCast: cast, playerName: cast?.player?.name || '你', customChars: cast?.npcs || [] };
    for (const key of ['simulatorTitle', 'titleManual', 'activeProtagonistIds', 'showPov', 'meta', 'nowState',
      'nowValues', 'storyEngine', 'initSummary', 'runInitAnswers', 'charNow', 'storySummary', 'wbAuto',
      'worldbookOverrides', 'styleEnabledAt', 'turns', 'choices']) snapshot[key] = data[key];
    incoming.unshift({ scriptId: script.id, title: (data.simulatorTitle || script.title) + '（備份時進度）', snapshot });
  }
  const records = incoming.map(function (src, i) {
    const scriptId = mapped.get(src.scriptId || src.snapshot.scriptId);
    if (!scriptId) throw new Error('有存檔找不到對應的劇本');
    const snap = Object.assign({}, src.snapshot, { scriptId, logRunId: window.MaydayDiagnostics.uid() });
    const last = snap.turns[snap.turns.length - 1];
    return saveRecordFromSnapshot(snap, {
      id: 'save_' + stamp + '_' + i, isAuto: false, scriptId,
      title: src.title || snap.simulatorTitle || '匯入存檔',
      round: Number(last?.round) || src.round || snap.turns.length,
      location: snap.meta?.location || '', gameTime: snap.meta?.time || '',
      updatedAt: Number(src.updatedAt) || stamp
    });
  });
  appContext.state.scripts = scripts;
  appContext.state.saves = records.concat(appContext.state.saves);
  new Set(records.map(r => r.scriptId)).forEach(syncScriptSaveBadge);
}

function finalizeRunImport(scriptId, snap, targetSaveId) {
  if (appContext.guardNotGenerating('匯入存檔')) return;
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
    appContext.showToast('匯入失敗：存檔內容格式損壞');
    return;
  }
  try {
    const cleanSnap = appContext.clone(snap);
    cleanSnap.turns = Array.isArray(cleanSnap.turns)
      ? cleanSnap.turns.filter(function (t) { return t && typeof t === 'object'; }).map(normalizeImportedTurn)
      : [];
    cleanSnap.choices = Array.isArray(cleanSnap.choices)
      ? cleanSnap.choices.filter(function (c) { return c && typeof c === 'object' && typeof c.text === 'string'; })
      : [];
    const lastTurn = cleanSnap.turns.length ? cleanSnap.turns[cleanSnap.turns.length - 1] : null;
    const round = (lastTurn && Number(lastTurn.round)) ? Number(lastTurn.round) : (cleanSnap.turns.length || 1);
    const fields = {
      scriptId: scriptId,
      protagonistIds: appContext.clone(cleanSnap.activeProtagonistIds || []),
      playerName: cleanSnap.playerName || '你',
      round: round,
      location: (cleanSnap.meta && cleanSnap.meta.location) || '',
      gameTime: (cleanSnap.meta && cleanSnap.meta.time) || '',
      updatedAt: Date.now(),
      snapshot: cleanSnap
    };
    const existing = targetSaveId ? (appContext.state.saves || []).find((s) => s.id === targetSaveId && !s.isAuto) : null;
    cleanSnap.logRunId = existing ? window.MaydayDiagnostics.runId(existing.snapshot,existing) : window.MaydayDiagnostics.uid();
    if (existing) {
      Object.assign(existing, fields);
    } else {
      appContext.state.saves.unshift(Object.assign({ id: 'save_' + Date.now(), isAuto: false }, fields));
    }
    syncScriptSaveBadge(scriptId);
    applyRunSnapshot(cleanSnap, scriptId);
    upsertAutoSave();
    appContext.storage.confirmSave('已匯入並讀取單局存檔');
  } catch (err) {
    appContext.showToast('匯入失敗：' + ((err && err.message) || '存檔內容格式損壞'));
  }
}

function importRunFile(file, targetSaveId) {
  if (!file) return;
  if (appContext.guardNotGenerating('匯入存檔')) return;
  const reader = new FileReader();
  reader.onerror = () => appContext.showToast('讀取存檔失敗');
  reader.onload = (ev) => {
    let data;
    try {
      data = JSON.parse(String((ev.target && ev.target.result) || '').replace(/^\uFEFF/, ''));
    } catch (e) { appContext.showToast('匯入失敗：JSON 格式錯誤'); return; }
    if (!data || data.format !== 'mayday_sim_run_v1' || !data.snapshot || typeof data.snapshot !== 'object' || Array.isArray(data.snapshot) || !data.script || typeof data.script !== 'object' || Array.isArray(data.script)) {
      appContext.showToast('這不是有效的單局存檔檔（若要匯入全部備份，請至設定）');
      return;
    }
    const incomingScript = appContext.ensureScriptSchema(appContext.clone(data.script));
    const match = appContext.state.scripts.find((s) => s.id === incomingScript.id)
      || appContext.state.scripts.find((s) => s.title === incomingScript.title);

    if (!match) {
      appContext.state.scripts.push(incomingScript);
      finalizeRunImport(incomingScript.id, data.snapshot, targetSaveId);
      return;
    }
    if (!scriptsDiffer(match, incomingScript)) {
      finalizeRunImport(match.id, data.snapshot, targetSaveId);
      return;
    }
    appContext.state.saveImportConflict = {
      existingId: match.id, existingTitle: match.title,
      incomingScript: incomingScript, snapshot: data.snapshot, targetSaveId: targetSaveId || ''
    };
    appContext.renderModalHost();
  };
  reader.readAsText(file, 'UTF-8');
}

function resolveSaveImportConflict(mode) {
  const c = appContext.state.saveImportConflict;
  if (!c) return;
  appContext.state.saveImportConflict = null;
  if (mode === 'keep') {
    finalizeRunImport(c.existingId, c.snapshot, c.targetSaveId);
  } else if (mode === 'update') {
    const idx = appContext.state.scripts.findIndex((s) => s.id === c.existingId);
    if (idx >= 0) { c.incomingScript.id = c.existingId; appContext.state.scripts[idx] = c.incomingScript; }
    finalizeRunImport(c.existingId, c.snapshot, c.targetSaveId);
  } else if (mode === 'copy') {
    const copy = appContext.clone(c.incomingScript);
    copy.id = 'sim_' + Date.now();
    copy.title = copy.title + '（匯入副本）';
    appContext.state.scripts.push(copy);
    finalizeRunImport(copy.id, c.snapshot, '');
  }
  appContext.renderModalHost();
}

/* 一張存檔卡片：劇本頁的存檔彈窗與側邊欄存檔頁共用這一份（稽核 DUP-03）
   opts: { slotLabel, variant: 'modal' | 'sidebar' }
   - modal  ：讀取／匯出／（手動存檔才有）刪除
   - sidebar：自動存檔＝讀取／匯出；手動存檔＝覆蓋保存／讀取／匯出／匯入／刪除 */
function saveSlotCard(rec, opts) {
  const o = opts || {};
  const isModal = o.variant === 'modal';
  const loadAct = isModal ? 'script-saves-load' : 'save-load';
  const exportAct = isModal ? 'script-saves-export' : 'save-export';
  const delAct = isModal ? 'script-saves-del' : 'save-del';
  const slotLabel = o.slotLabel || (rec.isAuto ? '自動存檔' : '存檔');
  const locLine = [rec.location, rec.gameTime].filter(Boolean).join(' · ') || '未記錄地點與時間';
  const protagLabel = appContext.formatProtagonistNames(getSaveProtagIds(rec));
  const delBtn = rec.isAuto
    ? ''
    : '<button class="save-slot-del" data-act="' + delAct + '" data-id="' + appContext.esc(rec.id) + '" aria-label="刪除這個存檔">' + appContext.icon('trash') + '</button>';

  let actionsHTML;
  if (!isModal && !rec.isAuto) {
    actionsHTML = '<div class="save-slot-btns">' +
        '<div class="save-slot-row2">' +
          '<button class="btn" data-act="save-overwrite" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('save') + '<span>覆蓋保存</span></button>' +
          '<button class="btn btn-primary" data-act="' + loadAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('rotate') + '<span>讀取</span></button>' +
        '</div>' +
        '<div class="save-slot-row2">' +
          '<button class="btn" data-act="' + exportAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('download') + '<span>匯出</span></button>' +
          '<label class="btn" tabindex="0" role="button">' + appContext.icon('upload') + '<span>匯入</span>' +
            '<input type="file" accept=".json,application/json" data-run-import="' + appContext.esc(rec.id) + '" style="display:none">' +
          '</label>' +
          delBtn +
        '</div>' +
      '</div>';
  } else {
    actionsHTML = '<div class="save-slot-row2">' +
        '<button class="btn btn-primary" data-act="' + loadAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('rotate') + '<span>讀取</span></button>' +
        '<button class="btn" data-act="' + exportAct + '" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('download') + '<span>匯出</span></button>' +
        delBtn +
      '</div>';
  }

  const saveTitle = String(rec.title || (rec.snapshot && rec.snapshot.simulatorTitle) || '').trim();
  return '<div class="save-slot-card">' +
    '<div class="save-slot-head">' +
      '<span class="row" style="gap:6px">' +
        '<span class="save-slot-num">' + appContext.esc(slotLabel) + '</span>' +
        '<span class="mini-tag subtle">' + appContext.esc(protagLabel) + '</span>' +
      '</span>' +
      '<span class="save-slot-time">' + appContext.icon('clock') + '<span>' + appContext.esc(formatSaveTime(rec.updatedAt)) + '</span></span>' +
    '</div>' +
    '<div class="save-slot-info">' +
      (saveTitle ? '<div class="save-slot-title">' + appContext.esc(saveTitle) + '</div>' : '') +
      '<div class="' + (saveTitle ? 'save-slot-meta' : 'save-slot-title') + '">' + appContext.esc(rec.playerName || '你') + ' <span class="round-txt">· 第 ' + appContext.esc(rec.round) + ' 回合</span></div>' +
      '<div class="save-slot-loc">' + appContext.icon('pin') + '<span>' + appContext.esc(locLine) + '</span></div>' +
    '</div>' +
    actionsHTML +
  '</div>';
}

function saveSlotOrder(rec) {
  const m = rec && typeof rec.id === 'string' && rec.id.match(/^save_(\d+)/);
  return m ? Number(m[1]) : (rec && rec.updatedAt) || 0;
}

function renderScriptSavesModal() {
  const sid = appContext.state.saveBrowserScriptId;
  if (!sid) return '';
  const script = appContext.state.scripts.find(function (x) { return x.id === sid; });
  const allForScript = (appContext.state.saves || []).filter(function (s) { return s && s.scriptId === sid; });
  const autoRec = allForScript.find(function (s) { return s.isAuto; });
  const manualList = allForScript
    .filter(function (s) { return !s.isAuto; })
    .sort(function (a, b) { return saveSlotOrder(a) - saveSlotOrder(b); });
  const list = (autoRec ? [autoRec] : []).concat(manualList);

  const rows = (autoRec ? [saveSlotCard(autoRec, { variant: 'modal', slotLabel: '自動存檔' })] : [])
    .concat(manualList.map(function (rec, idx) {
      return saveSlotCard(rec, {
        variant: 'modal',
        slotLabel: '存檔位 ' + (idx + 1)
      });
    }))
    .join('');

  return '<div class="modal-backdrop center" data-act="script-saves-close-backdrop">' +
    '<div class="modal-box" role="dialog" aria-label="劇本存檔">' +
      '<div class="modal-head">' +
        '<div class="drawer-title">' + appContext.icon('save') + '<span>存檔・' + appContext.esc(script ? script.title : '劇本') + '</span></div>' +
        '<button class="icon-btn" data-act="script-saves-close" aria-label="關閉">' + appContext.icon('close') + '</button>' +
      '</div>' +
      '<div class="modal-body">' +
        (list.length
          ? '<div class="hint">共 ' + list.length + ' 筆。讀取會直接切換到那個進度；自動存檔每次生成都會更新。</div>' +
            '<div class="stack">' + rows + '</div>'
          : '<div class="empty">這個劇本還沒有存檔。開一局、玩到第一回之後就會自動產生。</div>') +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderAllSavesView() {
  const allSaves = (appContext.state.saves || []).filter(function (s) { return s && s.snapshot; });
  const grouped = [];
  const knownIds = {};

  (appContext.state.scripts || []).forEach(function (sc) {
    if (!sc || !sc.id) return;
    knownIds[sc.id] = true;
    const list = allSaves.filter(function (s) { return s.scriptId === sc.id; });
    const autoRec = list.find(function (s) { return s.isAuto; });
    const manualList = list.filter(function (s) { return !s.isAuto; }).sort(function (a, b) { return saveSlotOrder(a) - saveSlotOrder(b); });
    grouped.push({
      id: sc.id,
      title: sc.title || '未命名劇本',
      list: (autoRec ? [autoRec] : []).concat(manualList)
    });
  });

  const orphanList = allSaves.filter(function (s) { return !knownIds[s.scriptId]; })
    .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  if (orphanList.length) {
    grouped.push({ id: '__orphan__', title: '其他／已移除劇本', list: orphanList });
  }

  let curFilter = appContext.state.allSavesScriptFilter || 'all';
  if (curFilter !== 'all' && !grouped.some(function (g) { return g.id === curFilter; })) {
    curFilter = 'all';
  }
  const visibleGroups = curFilter === 'all'
    ? grouped
    : grouped.filter(function (g) { return g.id === curFilter; });
  const filterOptions = [{ id: 'all', label: '全部劇本（' + allSaves.length + '）' }].concat(
    grouped.map(function (g) { return { id: g.id, label: g.title + '（' + g.list.length + '）' }; })
  );
  const currentFilterOpt = filterOptions.find(function (o) { return o.id === curFilter; }) || filterOptions[0];

  function renderCompactSaveRow(rec, slotLabel) {
    const protagLabel = appContext.formatProtagonistNames(getSaveProtagIds(rec));
    const saveTitle = String(rec.title || (rec.snapshot && rec.snapshot.simulatorTitle) || '').trim();
    const whoLine = [rec.playerName || '你', '第 ' + (rec.round || 1) + ' 回'].filter(Boolean).join(' · ');
    const timeText = formatSaveTime(rec.updatedAt);
    const locText = String(rec.location || '').replace(/\s*·\s*/g, '·').trim();
    return '<div class="save-compact-row">' +
      '<div class="save-compact-main">' +
        '<div class="save-compact-top">' +
          '<span class="save-compact-slot">' + appContext.esc(slotLabel) + '</span>' +
          '<span class="mini-tag subtle">' + appContext.esc(protagLabel) + '</span>' +
          (saveTitle ? '<span class="save-compact-title">' + appContext.esc(saveTitle) + '</span>' : '') +
        '</div>' +
        '<div class="save-compact-sub">' + appContext.esc(whoLine) + '</div>' +
        '<div class="save-compact-meta">' +
          '<span class="save-compact-time">' + appContext.esc(timeText) + '</span>' +
          (locText ? ' · ' + appContext.esc(locText) : '') +
        '</div>' +
      '</div>' +
      '<div class="save-compact-actions">' +
        '<button class="mini-btn on" data-act="script-saves-load" data-id="' + appContext.esc(rec.id) + '">' + appContext.icon('rotate') + '<span>讀取</span></button>' +
        '<button class="mini-btn" data-act="script-saves-export" data-id="' + appContext.esc(rec.id) + '" aria-label="匯出此存檔">' + appContext.icon('download') + '</button>' +
        (!rec.isAuto
          ? '<button class="mini-btn save-compact-del" data-act="script-saves-del" data-id="' + appContext.esc(rec.id) + '" aria-label="刪除此存檔">' + appContext.icon('trash') + '</button>'
          : '') +
      '</div>' +
    '</div>';
  }

  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      appContext.backButton('劇本列表', 'view-scripts') +
      appContext.renderBookletTitle('所有存檔', 'Archives', false) +
      appContext.renderBookletStoryButton() +
    '</div>' +

    '<div class="row between" style="gap:10px;align-items:flex-end;flex-wrap:wrap">' +
      '<div class="hint">匯入 .json 時會一併加入缺少的劇本。</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' +
        (grouped.length > 0
          ? '<details class="save-filter-wrap">' +
              '<summary class="save-filter-btn" aria-label="篩選劇本">' +
                '<span class="save-filter-label">' + appContext.esc(currentFilterOpt.label) + '</span>' +
                '<span class="save-filter-chevron">' + appContext.icon('chevronDown') + '</span>' +
              '</summary>' +
              '<div class="save-filter-menu save-filter-menu-left" role="listbox" aria-label="篩選劇本">' +
                filterOptions.map(function (o) {
                  const active = curFilter === o.id;
                  return '<button class="save-filter-option' + (active ? ' on' : '') + '" data-act="all-saves-filter-pick" data-value="' + appContext.esc(o.id) + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '">' +
                    '<span class="save-filter-option-main"><span>' + appContext.esc(o.label) + '</span></span>' +
                    '<span class="save-filter-check">' + (active ? appContext.icon('check') : '') + '</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</details>'
          : '') +
        '<label class="btn" tabindex="0" role="button" style="cursor:pointer">' + appContext.icon('upload') + '<span>匯入存檔</span>' +
          '<input type="file" accept=".json,application/json" data-run-import="" style="display:none">' +
        '</label>' +
      '</div>' +
    '</div>' +

    (visibleGroups.length === 0
      ? '<div class="empty">尚無劇本</div>'
      : visibleGroups.map(function (g) {
          let manualIdx = 0;
          return '<div class="save-group-block">' +
            '<div class="row between">' +
              '<span class="card-title">' + appContext.esc(g.title) + '</span>' +
              '<span class="tiny muted">' + (g.list.length ? g.list.length + ' 筆存檔' : '尚無存檔') + '</span>' +
            '</div>' +
            (g.list.length ? '<div class="save-compact-list">' +
              g.list.map(function (rec) {
                const slotLabel = rec.isAuto ? '自動存檔' : ('存檔位 ' + (++manualIdx));
                return renderCompactSaveRow(rec, slotLabel);
              }).join('') +
            '</div>' : '') +
          '</div>';
        }).join('')) +
  '</div></main>';
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, el, e, d) {
  switch (act) {
    case 'view-saves':
      appContext.ensureAutoSaveExists();
      appContext.state.view = 'saves';
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.state.exitModalOpen = false;
      appContext.render(true);
      break;

    case 'backup-review': {
      const payload = appContext.state.confirmPayload;
      if (!payload?.choices) break;
      const selected = {};
      const labels = [];
      const overwrite = [];
      for (const item of payload.choices) {
        if (!document.getElementById('import-opt-' + item.key)?.checked) continue;
        const mode = document.getElementById('import-mode-' + item.key)?.value || 'replace';
        selected[item.key] = mode;
        labels.push(item.label);
        if (mode === 'replace') overwrite.push(item.key === 'story' ? '整套主線（含劇本與角色）' : item.label);
      }
      if (!labels.length) {
        appContext.showToast('請至少勾選一項要匯入的資料');
        break;
      }
      const added = payload.choices.filter(item => selected[item.key] === 'append').map(item => item.label);
      appContext.openAppConfirm({
        title: overwrite.length ? '確認匯入並覆蓋' : '確認新增存檔',
        lead: overwrite.length ? '將覆蓋' + overwrite.join('、') + '，原有資料會被取代。' : '將新增' + added.join('、') + '，保留目前進度與原有存檔。',
        detail: overwrite.length && added.length ? '另行新增並保留原存檔的項目為' + added.join('、') + '。' : '',
        iconName: 'upload', danger: !!overwrite.length,
        confirmLabel: overwrite.length ? '確定匯入並覆蓋' : '確定新增',
        onConfirm: function () { return payload.apply(selected, labels); }
      });
      break;
    }

    case 'data-export':
      appContext.openConfirmModal('exportData');
      break;

    case 'data-export-confirm': {
      const storyEl = document.getElementById('export-opt-story');
      const chatEl = document.getElementById('export-opt-chat');
      const settingsEl = document.getElementById('export-opt-settings');
      const apiEl = document.getElementById('export-opt-api');
      const includeStory = storyEl ? !!storyEl.checked : true;
      const includeChat = chatEl ? !!chatEl.checked : true;
      const includeSettings = settingsEl ? !!settingsEl.checked : true;
      const includeApi = apiEl ? !!apiEl.checked : false;
      if (!includeStory && !includeChat && !includeSettings && !includeApi) {
        appContext.showToast('請至少勾選一項要匯出的資料');
        break;
      }
      appContext.state.confirmKind = '';
      appContext.renderModalHost();
      exportAllData({
        includeStory: includeStory,
        includeChat: includeChat,
        includeSettings: includeSettings,
        includeApi: includeApi
      });
      break;
    }

    case 'data-export-no-api':
      appContext.state.confirmKind = '';
      appContext.renderModalHost();
      exportAllData({ includeChat: true, includeApi: false });
      break;

    case 'data-export-with-api':
      appContext.state.confirmKind = '';
      appContext.renderModalHost();
      exportAllData({ includeChat: true, includeApi: true });
      break;

    case 'local-backups':
      if (!appContext.guardNotGenerating('還原備份')) openRecovery();
      break;

    case 'data-clear-all':
      appContext.openConfirmModal('clearDataChoices');
      break;

    case 'data-clear-review': {
      const clearStory = !!document.getElementById('clear-opt-story')?.checked;
      const clearChat = !!document.getElementById('clear-opt-chat')?.checked;
      const clearApi = !!document.getElementById('clear-opt-api')?.checked;
      const clearDiagnostics = !!document.getElementById('clear-opt-diagnostics')?.checked;
      const picked = [];
      if (clearStory) picked.push('主線故事、設定與本機自動備份');
      if (clearChat) picked.push('獨立聊天室');
      if (clearApi) picked.push('AI 與語音金鑰');
      if (clearDiagnostics) picked.push('生成紀錄與私人原文');
      if (!picked.length) {
        appContext.showToast('請至少勾選一項要清除的資料');
        break;
      }
      const kept = [];
      if (!clearStory) kept.push('主線故事與設定');
      if (!clearChat) kept.push('獨立聊天室');
      if (!clearApi) kept.push('AI 與語音金鑰');
      if (!clearDiagnostics) kept.push('生成紀錄與私人原文');
      appContext.openAppConfirm({
        title: '確認永久清除',
        lead: '將永久刪除：' + picked.join('、') + '，且無法復原。',
        detail: kept.length ? '未勾選的項目會完整保留：' + kept.join('、') + '。' : '瀏覽器裡所有遊戲資料、聊天紀錄與金鑰都會清空。',
        iconName: 'trash',
        confirmLabel: '確定永久刪除',
        danger: true,
        onConfirm: async function () {
          if (clearDiagnostics && !await window.MaydayDiagnostics.clear()) {
            appContext.showToast('生成紀錄未能清除，請重新讀取後再試');
            return;
          }
          if (!clearStory && !clearChat && !clearApi) { appContext.showToast('已清除生成紀錄'); return; }
          appContext.isPurging = true;
          clearTimeout(appContext.saveTimer);
          appContext.saveTimer = null;
          appContext.savePending = null;
          try { await appContext.saveChain; } catch (e) { /* ignore */ }

          if ((clearStory || clearApi) && !await appContext.purgeAllStorage(clearStory, clearApi)) {
            appContext.isPurging = false;
            appContext.showToast('清除未完成，請重新讀取後再試');
            return;
          }
          if (clearChat) {
            if (window.MaydayChatApp && typeof window.MaydayChatApp.purgeAllData === 'function') {
              try { await window.MaydayChatApp.purgeAllData(); } catch (e) { /* ignore */ }
            } else {
              const fallbackChatKeys = [
                'mayday_sim_chat_v1', 'mayday_sim_chat_profile_v1', 'mayday_sim_chat_memory_v1',
                'mayday_sim_chat_status_v1', 'mayday_sim_chat_calendar_v1', 'mayday_sim_chat_proactive_dm_v1',
                'mayday_sim_chat_proactive_group_v1', 'mayday_sim_chat_proactive_attempts_v1',
                'mayday_sim_chat_reconnect_v1', 'mayday_sim_chat_saves_active_v1',
                'mayday_sim_chat_saves_fallback_v1', 'mayday_sim_chat_glass_v1',
                'mayday_sim_chat_bg_v1', 'mayday_sim_chat_real_world_v1'
              ];
              fallbackChatKeys.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
              ['mayday_sim_chat_saves_db', 'mayday_sim_chat_wallpaper'].forEach(function (dbName) {
                try { indexedDB.deleteDatabase(dbName); } catch (e) {}
              });
            }
          }

          if (clearApi) {
            try { localStorage.removeItem('mayday_sim_chat_fish_v1'); } catch (e) {}
            try { localStorage.removeItem('mayday_sim_chat_api_id_v1'); } catch (e) {}
            if (typeof indexedDB !== 'undefined') {
              await new Promise(function (resolve) {
                try {
                  const req = indexedDB.deleteDatabase('mayday_sim_chat_voice_cache');
                  req.onsuccess = function () { resolve(); };
                  req.onerror = function () { resolve(); };
                  req.onblocked = function () { resolve(); };
                } catch (e) {
                  resolve();
                }
              });
            }
          }

          if (clearStory) {
            try { localStorage.removeItem('mayday_sim_display_language_v1'); } catch (e) {}
          }
          location.reload();
        }
      });
      break;
    }

    case 'script-saves-open':
      appContext.state.saveBrowserScriptId = d.id || '';
      appContext.renderModalHost();
      break;

    case 'script-saves-close':
      appContext.state.saveBrowserScriptId = '';
      appContext.renderModalHost();
      break;

    case 'script-saves-close-backdrop':
      if (e && e.target !== el) return;
      appContext.state.saveBrowserScriptId = '';
      appContext.renderModalHost();
      break;

    case 'script-saves-load':
      if (appContext.guardNotGenerating('讀取其他存檔')) break;
      appContext.state.saveBrowserScriptId = '';
      loadSaveById(d.id);
      break;

    case 'script-saves-export':
      exportSaveById(d.id);
      break;

    case 'script-saves-del':
      deleteSaveById(d.id);
      break;

    case 'script-load-saved': {
      const list = (appContext.state.saves || [])
        .filter((s) => s.scriptId === d.id)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!list.length) { appContext.showToast('這個劇本目前沒有存檔'); return; }
      loadSaveById(list[0].id);
      break;
    }

    case 'script-export':
      exportScriptJson(d.id);
      break;

    case 'save-create':
      createNewSave();
      break;

    case 'save-overwrite':
      overwriteSaveById(d.id);
      break;

    case 'save-load':
      loadSaveById(d.id);
      break;

    case 'save-del':
      deleteSaveById(d.id);
      break;

    case 'save-export':
      exportSaveById(d.id);
      break;

    case 'save-filter-pick':
      appContext.state.saveFilter = d.value || 'all';
      appContext.render();
      break;

    case 'all-saves-filter-pick':
      appContext.state.allSavesScriptFilter = d.value || 'all';
      appContext.render();
      break;

    case 'save-conflict-resolve':
      resolveSaveImportConflict(d.mode);
      break;

    case 'save-conflict-close':
      if (e && el.classList.contains('modal-backdrop') && e.target !== el) return;
      appContext.state.saveImportConflict = null;
      appContext.renderModalHost();
      break;
    default:
      return false;
  }
  return true;
}

return {
  openRecovery,
  copyTurnAiNotes,
  importAllData,
  importRunFile,
  importScriptJsonFile,
  matchesSaveFilter,
  renderAllSavesView,
  renderScriptSavesModal,
  saveSlotCard,
  saveSlotOrder,
  upsertAutoSave,
  handleAction
};
};
