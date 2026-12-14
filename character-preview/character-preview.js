    (function () {
      const MEMBERS = [
        { key: 'masa', name: '瑪莎', idPrefix: 'mae_', romPrefix: 'marom_', charId: 'char_masa', locked: true },
        { key: 'stone', name: '石頭', idPrefix: 'se_', romPrefix: 'srom_', charId: 'char_stone', locked: true },
        { key: 'ming', name: '冠佑', idPrefix: 'ge_', romPrefix: 'grom_', charId: 'char_ming', locked: true },
        { key: 'ashin', name: '阿信', idPrefix: 'be_', romPrefix: 'rom_', charId: 'char_ashin', locked: false },
        { key: 'monster', name: '怪獸', idPrefix: 'me_', romPrefix: 'mrom_', charId: 'char_monster', locked: false }
      ];
      const PARTS = [
        { key: 'card', label: '角色卡', file: 'card.js', comment: '角色卡（共用人設、主線與聊天習慣）' },
        { key: 'lorebook', label: '角色書', file: 'lorebook.js', comment: '角色書（非戀愛細節、舊事、習慣、語氣示範、群聊，關鍵字觸發）' },
        { key: 'romance', label: '戀愛書', file: 'romance.js', comment: '戀愛書（可攻略關係操作層：啟用時機、關心、撒嬌、吵架、佔有、親密、語感範例）' },
        { key: 'style', label: '文風素材', file: 'style.js', comment: '文風素材（示範場景與視角獨白）' }
      ];
      const profiles = window.MaydayMemberProfile;
      let profileView = 'fields';
      const profileViews = document.getElementById('profile-views');
      const viewButtons = profileViews.querySelectorAll('[data-profile-view]');

      const data = window.MAYDAY_CHAR_INFO || {};
      let activeMember = 'masa';
      let activePart = 'card';
      let editMode = false;
      let query = '';
      const dirtyMap = {};
      const fileHandles = {};
      let toastTimer = null;

      function getMemberObj(key) {
        return MEMBERS.find(function (m) { return m.key === key; }) || MEMBERS[0];
      }
      function getPartObj(key) {
        return PARTS.find(function (p) { return p.key === key; }) || PARTS[0];
      }
      function slotKey(m, p) { return m + '/' + p; }

      function showToast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
      }

      function markDirty() {
        dirtyMap[slotKey(activeMember, activePart)] = true;
        updateHeaderControls();
        renderTabs();
      }

      function updateHeaderControls() {
        const isDirty = !!dirtyMap[slotKey(activeMember, activePart)];
        document.getElementById('dirty-badge').style.display = isDirty ? 'inline-block' : 'none';
        const toggleBtn = document.getElementById('toggle-edit-btn');
        toggleBtn.textContent = editMode ? '切回檢視模式' : '開啟編輯模式';
        const addBtn = document.getElementById('add-entry-btn');
        addBtn.style.display = (editMode && activePart !== 'card') ? 'inline-block' : 'none';
        addBtn.textContent = activePart === 'style' ? '＋ 新增一篇素材' : '＋ 新增條目';
      }

      function esc(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function formatText(str) {
        return esc(str).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      }

      function getCountText(pack, partKey) {
        if (!pack) return '0';
        if (partKey === 'card') {
          const p = (pack.card && pack.card.profile) || {};
          return Object.values(p).join('').length + ' 字';
        }
        if (partKey === 'lorebook') return ((pack.lorebook && pack.lorebook.entries) || []).length + ' 則';
        if (partKey === 'romance') return ((pack.romance && pack.romance.entries) || []).length + ' 則';
        if (partKey === 'style') return (pack.style || []).length + ' 篇';
        return '';
      }

      function serializeCurrentFile() {
        const m = getMemberObj(activeMember);
        const p = getPartObj(activePart);
        const pack = data[activeMember] || {};
        const payload = pack[activePart];
        return '/* ' + m.name + '｜' + p.comment + ' */\n' +
          'window.MAYDAY_CHAR_INFO = window.MAYDAY_CHAR_INFO || {};\n' +
          'window.MAYDAY_CHAR_INFO.' + m.key + ' = window.MAYDAY_CHAR_INFO.' + m.key + ' || {};\n' +
          'window.MAYDAY_CHAR_INFO.' + m.key + '.' + p.key + ' = ' +
          JSON.stringify(payload, null, 2) + ';\n';
      }

      function downloadCurrentFile() {
        const m = getMemberObj(activeMember);
        const p = getPartObj(activePart);
        const content = serializeCurrentFile();
        const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = p.file;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        dirtyMap[slotKey(activeMember, activePart)] = false;
        updateHeaderControls();
        showToast('已下載 ' + p.file + '，放進 character/' + m.key + '/ 取代原檔即可！');
      }

      async function saveCurrentFile() {
        const m = getMemberObj(activeMember);
        const p = getPartObj(activePart);
        const k = slotKey(activeMember, activePart);
        const content = serializeCurrentFile();

        if (typeof window.showSaveFilePicker === 'function') {
          try {
            let handle = fileHandles[k];
            if (!handle) {
              handle = await window.showSaveFilePicker({
                suggestedName: p.file,
                types: [{ description: 'JavaScript 檔案', accept: { 'application/javascript': ['.js'] } }]
              });
              fileHandles[k] = handle;
            }
            const writable = await handle.createWritable();
            await writable.write(content);
            await writable.close();
            dirtyMap[k] = false;
            updateHeaderControls();
            showToast('已直接儲存到 character/' + m.key + '/' + p.file + '！');
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
            // 瀏覽器限制 file:// 或資料夾權限時，改用下載備案
            fileHandles[k] = null;
          }
        }
        downloadCurrentFile();
      }

      function renderTabs() {
        const mEl = document.getElementById('member-tabs');
        mEl.innerHTML = MEMBERS.map(function (m) {
          const status = m.locked
            ? '<span class="badge locked">隱藏中</span>'
            : '<span class="badge open">已開放</span>';
          return '<button class="tab-btn' + (m.key === activeMember ? ' active' : '') +
            '" data-member="' + m.key + '">' + esc(m.name) + status + '</button>';
        }).join('');

        const pack = data[activeMember] || {};
        const pEl = document.getElementById('part-tabs');
        pEl.innerHTML = PARTS.map(function (p) {
          const dot = dirtyMap[slotKey(activeMember, p.key)] ? ' *' : '';
          return '<button class="subtab-btn' + (p.key === activePart ? ' active' : '') +
            '" data-part="' + p.key + '">' + esc(p.label) + '（' + getCountText(pack, p.key) + '）' + dot + '</button>';
        }).join('');
      }

      function updateCardStats(card) {
        const fields = profiles[profileView];
        const count = fields.reduce((sum, f) => sum + (card.profile[f.key] || '').length, 0);
        document.getElementById('stats').textContent = card.name + ' · ' + fields.length + ' 欄 · 共 ' + count + ' 字';
      }

      function renderContent() {
        const pack = data[activeMember] || {};
        const contentEl = document.getElementById('content');
        const statsEl = document.getElementById('stats');
        const q = query.trim().toLowerCase();

        profileViews.hidden = activePart !== 'card';
        if (activePart === 'card') {
          viewButtons.forEach(function (button) {
            const active = button.dataset.profileView === profileView;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
          });
          const card = pack.card;
          if (!card || !card.profile) {
            statsEl.textContent = '';
            contentEl.innerHTML = '<div class="empty">尚無角色卡資料。</div>';
            return;
          }
          const items = profiles[profileView].map(function (f) {
            const scope = f.scope === 'story' ? '主線專用' : f.scope === 'chat' ? '獨立聊天專用' : '主線與聊天共用';
            return { key: f.key, title: f.label + '（' + f.key + '）', scope, text: card.profile[f.key] || '' };
          }).filter(function (it) {
            return !q || it.title.toLowerCase().includes(q) || it.scope.includes(q) || it.text.toLowerCase().includes(q);
          });
          updateCardStats(card);
          contentEl.innerHTML = items.length ? items.map(function (it) {
            const body = editMode
              ? '<textarea class="textarea" aria-label="' + esc(it.title) + '" data-card-field="' + it.key + '">' + esc(it.text) + '</textarea>'
              : '<div class="body">' + (it.text ? formatText(it.text) : '尚未填寫') + '</div>';
            return '<section class="card">' +
              '<div class="card-head"><div class="card-title">' + esc(it.title) + '</div>' +
              '<div class="meta-row">' + it.scope + '<span class="pill" data-char-count="' + it.key + '">' + it.text.length + ' 字</span></div></div>' +
              body + '</section>';
          }).join('') : '<div class="empty">沒有符合「' + esc(query) + '」的段落。</div>';
          return;
        }

        if (activePart === 'lorebook' || activePart === 'romance') {
          const book = pack[activePart];
          const entries = (book && Array.isArray(book.entries)) ? book.entries : [];
          if (!entries.length) {
            statsEl.textContent = '0 則';
            contentEl.innerHTML = '<div class="empty">目前還沒有條目' + (editMode ? '，點上方「＋ 新增條目」開始。' : '（待補）。') + '</div>';
            return;
          }
          const indexed = entries.map(function (e, idx) { return { entry: e, idx: idx }; }).filter(function (w) {
            if (!q) return true;
            const e = w.entry;
            return (e.title || '').toLowerCase().includes(q) ||
              (e.keys || '').toLowerCase().includes(q) ||
              (e.content || '').toLowerCase().includes(q);
          });
          const totalChars = entries.reduce(function (s, e) { return s + (e.content || '').length; }, 0);
          statsEl.textContent = '顯示 ' + indexed.length + ' / ' + entries.length + ' 則 · 總字數 ' + totalChars + ' 字';
          contentEl.innerHTML = indexed.length ? indexed.map(function (w) {
            const e = w.entry;
            const idx = w.idx;
            if (editMode) {
              return '<section class="card">' +
                '<div class="card-head">' +
                  '<div class="meta-row"><span class="pill">' + esc(e.id) + '</span></div>' +
                  '<button class="btn danger" data-del-entry="' + idx + '">刪除這則</button>' +
                '</div>' +
                '<div class="field-grid">' +
                  '<div><label class="field-label">標題</label><input class="input" data-entry-idx="' + idx + '" data-entry-field="title" value="' + esc(e.title) + '" /></div>' +
                  '<div><label class="field-label">順序（order）</label><input class="input" type="number" data-entry-idx="' + idx + '" data-entry-field="order" value="' + esc(e.order) + '" /></div>' +
                  '<div><label class="field-label">觸發機率（%）</label><input class="input" type="number" data-entry-idx="' + idx + '" data-entry-field="probability" value="' + esc(e.probability) + '" /></div>' +
                '</div>' +
                (activePart === 'lorebook'
                  ? '<div style="margin-bottom:10px;"><label class="field-label">關鍵字（逗號分隔）</label><input class="input" data-entry-idx="' + idx + '" data-entry-field="keys" value="' + esc(e.keys) + '" /></div>'
                  : '') +
                '<div><label class="field-label">內容</label><textarea class="textarea" data-entry-idx="' + idx + '" data-entry-field="content">' + esc(e.content) + '</textarea></div>' +
              '</section>';
            }
            const strat = e.strategy === 'constant' ? '常駐' : '關鍵字';
            return '<section class="card">' +
              '<div class="card-head">' +
                '<div class="card-title">' + esc(e.title || e.id) + '</div>' +
                '<div class="meta-row">' +
                  '<span class="pill">' + esc(e.id) + '</span>' +
                  '<span class="pill">' + strat + '</span>' +
                  '<span class="pill">order ' + esc(e.order) + '</span>' +
                  '<span class="pill">機率 ' + esc(e.probability) + '%</span>' +
                '</div>' +
              '</div>' +
              (e.keys ? '<div class="keys">關鍵字：' + esc(e.keys) + '</div>' : '') +
              '<div class="body">' + formatText(e.content) + '</div>' +
            '</section>';
          }).join('') : '<div class="empty">沒有符合「' + esc(query) + '」的條目。</div>';
          return;
        }

        if (activePart === 'style') {
          const list = Array.isArray(pack.style) ? pack.style : [];
          if (!list.length) {
            statsEl.textContent = '0 篇';
            contentEl.innerHTML = '<div class="empty">目前還沒有文風素材' + (editMode ? '，點上方「＋ 新增一篇素材」開始。' : '（待補）。') + '</div>';
            return;
          }
          const indexed = list.map(function (s, idx) { return { item: s, idx: idx }; }).filter(function (w) {
            if (!q) return true;
            return (w.item.title || '').toLowerCase().includes(q) || (w.item.content || '').toLowerCase().includes(q);
          });
          statsEl.textContent = '顯示 ' + indexed.length + ' / ' + list.length + ' 篇';
          contentEl.innerHTML = indexed.length ? indexed.map(function (w) {
            const s = w.item;
            const idx = w.idx;
            if (editMode) {
              return '<section class="card">' +
                '<div class="card-head">' +
                  '<div class="meta-row"><span class="pill">' + esc(s.id) + '</span></div>' +
                  '<button class="btn danger" data-del-style="' + idx + '">刪除這篇</button>' +
                '</div>' +
                '<div style="margin-bottom:10px;"><label class="field-label">標題</label><input class="input" data-style-idx="' + idx + '" data-style-field="title" value="' + esc(s.title) + '" /></div>' +
                '<div><label class="field-label">內文</label><textarea class="textarea" style="min-height:240px;" data-style-idx="' + idx + '" data-style-field="content">' + esc(s.content) + '</textarea></div>' +
              '</section>';
            }
            return '<section class="card">' +
              '<div class="card-head"><div class="card-title">' + esc(s.title || s.id) + '</div>' +
              '<div class="meta-row"><span class="pill">' + (s.content || '').length + ' 字</span></div></div>' +
              '<div class="body">' + formatText(s.content) + '</div></section>';
          }).join('') : '<div class="empty">沒有符合「' + esc(query) + '」的文風素材。</div>';
        }
      }

      document.getElementById('member-tabs').addEventListener('click', function (ev) {
        const btn = ev.target.closest('[data-member]');
        if (!btn) return;
        activeMember = btn.getAttribute('data-member');
        updateHeaderControls();
        renderTabs();
        renderContent();
      });

      document.getElementById('part-tabs').addEventListener('click', function (ev) {
        const btn = ev.target.closest('[data-part]');
        if (!btn) return;
        activePart = btn.getAttribute('data-part');
        updateHeaderControls();
        renderTabs();
        renderContent();
      });

      viewButtons.forEach(function (button) {
        button.addEventListener('click', function () {
          profileView = button.dataset.profileView;
          renderContent();
        });
      });

      document.getElementById('search-input').addEventListener('input', function (ev) {
        query = ev.target.value || '';
        renderContent();
      });

      document.getElementById('toggle-edit-btn').addEventListener('click', function () {
        editMode = !editMode;
        updateHeaderControls();
        renderContent();
      });

      document.getElementById('save-btn').addEventListener('click', saveCurrentFile);
      document.getElementById('download-btn').addEventListener('click', downloadCurrentFile);

      document.getElementById('add-entry-btn').addEventListener('click', function () {
        const m = getMemberObj(activeMember);
        const pack = data[activeMember];
        if (activePart === 'lorebook' || activePart === 'romance') {
          const entries = pack[activePart].entries;
          const prefix = activePart === 'romance' ? m.romPrefix : m.idPrefix;
          const nextNum = entries.length + 1;
          const lastOrder = entries.length ? Number(entries[entries.length - 1].order || 100) : (activePart === 'romance' ? 0 : 90);
          entries.push({
            id: prefix + nextNum,
            title: '新條目',
            description: '新條目',
            enabled: true,
            strategy: activePart === 'romance' ? 'constant' : 'keyword',
            position: activePart === 'romance' ? 'before_char' : 'after_char',
            keys: '',
            secondaryKeys: '',
            scanDepth: 4,
            depth: 4,
            order: lastOrder + 10,
            probability: 100,
            content: ''
          });
          markDirty();
          renderContent();
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        } else if (activePart === 'style') {
          const list = pack.style;
          list.push({
            id: 'style_default_' + m.key + '_' + (list.length + 1),
            title: m.name + '｜新示範場景',
            content: '',
            enabled: true,
            isDefault: true,
            requireProtag: m.charId,
            requireScript: ''
          });
          markDirty();
          renderContent();
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        }
      });

      document.getElementById('content').addEventListener('input', function (ev) {
        const t = ev.target;
        const pack = data[activeMember];
        if (t.hasAttribute('data-card-field')) {
          const f = t.getAttribute('data-card-field');
          pack.card.profile[f] = t.value;
          updateCardStats(pack.card);
          const pill = document.querySelector('[data-char-count="' + f + '"]');
          if (pill) pill.textContent = t.value.length + ' 字';
          markDirty();
          return;
        }
        if (t.hasAttribute('data-entry-idx')) {
          const idx = Number(t.getAttribute('data-entry-idx'));
          const f = t.getAttribute('data-entry-field');
          const entry = pack[activePart].entries[idx];
          if (!entry) return;
          if (f === 'order' || f === 'probability') {
            entry[f] = Number(t.value) || 0;
          } else {
            entry[f] = t.value;
            if (f === 'title') entry.description = t.value;
          }
          markDirty();
          return;
        }
        if (t.hasAttribute('data-style-idx')) {
          const idx = Number(t.getAttribute('data-style-idx'));
          const f = t.getAttribute('data-style-field');
          const item = pack.style[idx];
          if (!item) return;
          item[f] = t.value;
          markDirty();
        }
      });

      document.getElementById('content').addEventListener('click', function (ev) {
        const delEntry = ev.target.closest('[data-del-entry]');
        if (delEntry) {
          const idx = Number(delEntry.getAttribute('data-del-entry'));
          if (!confirm('確定要刪除這則條目嗎？（按下「儲存回 .js 檔」後才會寫進檔案）')) return;
          data[activeMember][activePart].entries.splice(idx, 1);
          markDirty();
          renderContent();
          return;
        }
        const delStyle = ev.target.closest('[data-del-style]');
        if (delStyle) {
          const idx = Number(delStyle.getAttribute('data-del-style'));
          if (!confirm('確定要刪除這篇文風素材嗎？')) return;
          data[activeMember].style.splice(idx, 1);
          markDirty();
          renderContent();
        }
      });

      window.addEventListener('beforeunload', function (ev) {
        if (Object.values(dirtyMap).some(Boolean)) {
          ev.preventDefault();
          ev.returnValue = '';
        }
      });

      updateHeaderControls();
      renderTabs();
      renderContent();
    })();
