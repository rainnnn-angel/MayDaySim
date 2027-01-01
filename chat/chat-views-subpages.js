// 獨立聊天室子頁畫面繪製：負責單房記憶頁、總記憶庫、個人選單與檔案頁、主動私訊設定頁與行事曆頁。
window.MaydayChatViewsSubpages = (function () {
  function create(deps) {
    const initiative = deps.initiative;
    const MAX_DAILY_CONTEXT_MESSAGES = deps.maxDailyContextMessages;
    const MEMBERS = deps.members;
    const GROUP_ROOM_ID = deps.groupRoomId;
    const MEMBER_IDS = deps.memberIds;
    const SHORT_WEEKDAYS = deps.shortWeekdays;
    const ui = deps.ui;
    const nextProactiveTime = deps.nextProactiveTime;
    const getProactiveDmMode = deps.getProactiveDmMode || function () { return nextProactiveTime() > 0 ? 'full' : 'off'; };
    const getProactiveGroupMode = deps.getProactiveGroupMode || function () { return 'off'; };
    const getTodayProactiveAttempts = deps.getTodayProactiveAttempts;
    const DEFAULT_RELATION_STATUS = deps.defaultRelationStatus;
    const defaultMemberRelation = deps.defaultMemberRelation;
    const getProactiveConfig = deps.getProactiveConfig;
    const getMemberProactivePrefs = deps.getMemberProactivePrefs;
    const groupDisplayTitle = deps.groupDisplayTitle;
    const ALL_MEM_ROOM_IDS = deps.allMemRoomIds;
    const MEMORY_SECTIONS = deps.memorySections;
    const normalizeWhoKnows = deps.normalizeWhoKnows;
    const itemVisibleToRoom = deps.itemVisibleToRoom;
    const getRoomMemory = deps.getRoomMemory;
    const getSharedMemoryList = deps.getSharedMemoryList;
    const getItemsForRoomSection = deps.getItemsForRoomSection;
    const getMemoryRuntime = deps.getMemoryRuntime;
    const getPendingAboutYouForFilter = deps.getPendingAboutYouForFilter || function () { return []; };
    const getMemoryTier = deps.getMemoryTier || function () { return 'always'; };
    const getTierReminderInfo = deps.getTierReminderInfo || function () { return { show: false, activeCount: 0, reason: '' }; };
    const roomShortLabel = deps.roomShortLabel;
    const formatMemoryUpdatedAt = deps.formatMemoryUpdatedAt;
    const getUnsummarizedMessages = deps.getUnsummarizedMessages;
    const esc = deps.esc;
    const memberDisplayName = deps.memberDisplayName;
    const renderList = deps.renderList;
    const renderRelationEditorFieldsHTML = deps.renderRelationEditorFieldsHTML;
    const renderMemberProactivePrefsHTML = deps.renderMemberProactivePrefsHTML;
    const renderIncomingCallSettingsHTML = deps.renderIncomingCallSettingsHTML || function () { return ''; };
    const groupUsage = deps.groupUsage;
    const groupConfig = deps.groupConfig;
    const getTaipeiParts = deps.getTaipeiParts;
    const startOfLocalDay = deps.startOfLocalDay;
    const formatHourHM = deps.formatHourHM;
    const getBandActivityForDate = deps.getBandActivityForDate;
    const normalizeCalendarOwners = deps.normalizeCalendarOwners;
    const getEventDateRange = deps.getEventDateRange;
    const formatEventDateSpan = deps.formatEventDateSpan;
    const formatBirthdayInputHint = deps.formatBirthdayInputHint;
    const getBirthdaysForDate = deps.getBirthdaysForDate;
    const formatISODate = deps.formatISODate;
    const parseISODate = deps.parseISODate;
    const getPlayerProfile = deps.getPlayerProfile;
    const getChatMemory = deps.getChatMemory;
    const getCalendarEvents = deps.getCalendarEvents;
    const getRooms = deps.getRooms;
    const getProactiveRequest = deps.getProactiveRequest;
    const getProactiveError = deps.getProactiveError;
    const getRoomsChangedElsewhere = deps.getRoomsChangedElsewhere;
    const getGroupError = deps.getGroupError;
    const getBgPushState = deps.getBgPushState || function () { return { supported: false, enabled: false, hidePreview: false, groupDigest: true, lastSyncedAt: 0, busy: false, status: '' }; };
    const getApiState = deps.getApiState || function () { return { loaded: false, profiles: [], activeId: '', chatOverrideId: '', active: null }; };
    const getChatSavesState = deps.getChatSavesState || function () { return { ready: false, activeId: '', activeName: '主世界線', count: 1, saves: [] }; };
    const formatSaveTimestamp = deps.formatSaveTimestamp || function () { return ''; };
    const CHAT_THEMES = Array.isArray(deps.chatThemes) ? deps.chatThemes : [
      { id: 'mayday', label: '五月天藍' },
      { id: 'char_ashin', label: '阿信粉' },
      { id: 'char_monster', label: '怪獸紅' },
      { id: 'char_stone', label: '石頭綠' },
      { id: 'char_masa', label: '瑪莎金' },
      { id: 'char_ming', label: '冠佑藍' }
    ];

    function whoTagClass(id) {
      if (id === 'all' || id === GROUP_ROOM_ID) return 'is-all';
      if (MEMBERS[id]) return 'is-' + id;
      return '';
    }

    function renderWhoKnowsTagsHTML(whoKnows) {
      const list = normalizeWhoKnows(whoKnows, 'all');
      if (list.indexOf('all') >= 0) {
        return '<div class="line-mem-who-tags"><span class="line-mem-who-tag is-all">全員</span></div>';
      }
      return '<div class="line-mem-who-tags">' + list.map(function (id) {
        return '<span class="line-mem-who-tag ' + esc(whoTagClass(id)) + '">' + esc(roomShortLabel(id)) + '</span>';
      }).join('') + '</div>';
    }

    function renderWhoKnowsPickerHTML(whoKnows) {
      const list = normalizeWhoKnows(whoKnows, 'all');
      const isAll = list.indexOf('all') >= 0;
      return '<div class="line-mem-who-picker">' +
        '<span class="line-mem-who-label">誰知道：</span>' +
        '<button class="line-mem-who-opt is-all' + (isAll ? ' is-on' : '') + '" type="button" data-act="toggle-mem-who" data-who="all">全員</button>' +
        MEMBER_IDS.map(function (id) {
          const on = !isAll && list.indexOf(id) >= 0;
          return '<button class="line-mem-who-opt ' + esc(whoTagClass(id)) + (on ? ' is-on' : '') + '" type="button" data-act="toggle-mem-who" data-who="' + esc(id) + '">' + esc(memberDisplayName(id)) + '</button>';
        }).join('') +
      '</div>';
    }

    function memoryScopeBadge(shared, isGroup) {
      const label = shared ? '共用' : (isGroup ? '群組專屬' : '私訊專屬');
      return '<span class="wb-global-tag" style="display:inline-block;white-space:nowrap">' + label + '</span>';
    }

    function renderPendingAboutYouBlock(filterId) {
      const list = getPendingAboutYouForFilter(filterId);
      if (!list.length) return '';
      const rowsHTML = list.map(function (item) {
        const isEditing = ui.pendingAboutEdit && ui.pendingAboutEdit.id === item.id;
        if (isEditing) {
          return '<div class="line-mem-edit-card">' +
            '<textarea class="line-drawer-textarea" rows="3" data-pending-about-text="1">' + esc(ui.pendingAboutEdit.text || '') + '</textarea>' +
            renderWhoKnowsPickerHTML(ui.pendingAboutEdit.whoKnows) +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cancel-pending-about">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="save-pending-about">收下並儲存</button>' +
            '</div>' +
          '</div>';
        }
        return '<div class="line-mem-pending-item">' +
          '<div class="line-mem-item-body">' +
            '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
            renderWhoKnowsTagsHTML(item.whoKnows) +
          '</div>' +
          '<div class="line-mem-pending-actions">' +
            '<button class="line-mem-mini-btn is-save" type="button" data-act="accept-pending-about" data-item-id="' + esc(item.id) + '">收下</button>' +
            '<button class="line-mem-mini-btn" type="button" data-act="edit-pending-about" data-item-id="' + esc(item.id) + '">修改</button>' +
            '<button class="line-mem-mini-btn" type="button" data-act="dismiss-pending-about" data-item-id="' + esc(item.id) + '">略過</button>' +
          '</div>' +
        '</div>';
      }).join('');
      return '<section class="line-mem-pending-card">' +
        '<div class="line-mem-pending-head">新整理出 ' + list.length + ' 條「關於你」待你確認</div>' +
        '<div class="line-mem-pending-list">' + rowsHTML + '</div>' +
      '</section>';
    }

    function renderMemberImpressionCard(memberId) {
      if (!memberId || memberId === GROUP_ROOM_ID || !MEMBERS[memberId]) return '';
      const rm = getRoomMemory(memberId);
      const rt = getMemoryRuntime(memberId);
      const name = memberDisplayName(memberId);
      const hasText = Boolean(rm.impression && rm.impression.trim());
      const isEditing = Boolean(ui.impressionEdit && ui.impressionEdit.roomId === memberId);
      const isOpen = Boolean(ui.impressionOpen || isEditing);
      const bodyHTML = !isOpen ? '' : (
        isEditing
          ? '<div class="line-mem-impression-body">' +
              (ui.impressionEdit.fromAi ? '<div class="line-mem-meta">AI 草稿已產生，可直接修改（不限字數），按「儲存」才會覆蓋生效。</div>' : '') +
              '<textarea class="line-drawer-textarea line-mem-impression-textarea" rows="6" data-impression-edit-text="1" placeholder="寫下' + esc(name) + '眼裡的妳、相處默契、怎麼哄妳或他私下對妳的觀察（不限字數）…">' + esc(ui.impressionEdit.text || '') + '</textarea>' +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-impression">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-impression" data-room-id="' + esc(memberId) + '">儲存</button>' +
              '</div>' +
            '</div>'
          : '<div class="line-mem-impression-body">' +
              (hasText
                ? '<div class="line-mem-impression-text">' + esc(rm.impression.trim()) + '</div>'
                : '<div class="line-mem-empty">尚未建立私下印象，可自己寫或請 ' + esc(name) + ' 依目前回憶起草。</div>') +
              (rm.impressionUpdatedAt ? '<div class="line-mem-item-date">更新於 ' + esc(formatMemoryUpdatedAt(rm.impressionUpdatedAt)) + '</div>' : '') +
              '<div class="line-mem-head-actions">' +
                '<button class="line-mem-mini-btn" type="button" data-act="edit-mem-impression" data-room-id="' + esc(memberId) + '">編輯</button>' +
                '<button class="line-mem-mini-btn" type="button" data-act="draft-mem-impression" data-room-id="' + esc(memberId) + '"' + (rt.isUpdating ? ' disabled' : '') + '>' +
                  (rt.isUpdating ? '起草中…' : (hasText ? '請 AI 更新草稿' : '請 AI 起草')) +
                '</button>' +
              '</div>' +
            '</div>'
      );
      return '<section class="line-mem-card line-mem-impression-card">' +
        '<button class="line-mem-impression-toggle" type="button" data-act="toggle-mem-impression">' +
          '<div class="line-mem-impression-title-wrap">' +
            '<div class="line-mem-toggle-title">' + esc(name) + '眼裡的妳（私下印象）</div>' +
            '<div class="line-mem-toggle-sub">僅限與' + esc(name) + '私訊參考・不限字數' + (hasText ? '・已建立' : '') + '</div>' +
          '</div>' +
          '<span class="line-mem-impression-arrow">' + (isOpen ? '收合' : '展開') + '</span>' +
        '</button>' +
        bodyHTML +
      '</section>';
    }

    function renderRoomMemoryPage(roomId) {
      const room = getRooms().find(function (r) { return r.id === roomId; });
      if (!room) return renderList();
      const isGroup = Boolean(room.isGroup);
      const name = isGroup ? groupDisplayTitle(room) : memberDisplayName(room.id);
      const mem = getRoomMemory(room.id);
      const rt = getMemoryRuntime(room.id);
      const unsummarizedCount = getUnsummarizedMessages(room, mem).length;
      const moreSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
      const activeTab = ui.memTab || 'aboutYou';

      const tabsHTML = '<div class="line-mem-tabs" role="tablist" aria-label="記憶分類">' +
        MEMORY_SECTIONS.map(function (sec) {
          const count = getItemsForRoomSection(sec.key, room.id).length;
          const isOn = activeTab === sec.key;
          const label = (isGroup && sec.key === 'sharedMemories') ? '群組回憶' : sec.tabLabel;
          return '<button class="line-mem-tab' + (isOn ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (isOn ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="' + esc(sec.key) + '">' +
            '<span class="line-mem-tab-count">' + count + '</span>' +
            '<span class="line-mem-tab-label">' + esc(label) + '</span>' +
          '</button>';
        }).join('') +
        (function () {
          const logCount = Array.isArray(mem.logs) ? mem.logs.length : 0;
          const isOn = activeTab === 'logs';
          return '<button class="line-mem-tab' + (isOn ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (isOn ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="logs">' +
            '<span class="line-mem-tab-count">' + logCount + '</span>' +
            '<span class="line-mem-tab-label">對話日誌</span>' +
          '</button>';
        })() +
      '</div>';

      let activePanelHTML = '';
      if (activeTab === 'logs') {
        const logs = Array.isArray(mem.logs) ? mem.logs : [];
        const isAddingLog = ui.memEdit && ui.memEdit.isNew && ui.memEdit.section === 'logs';
        const addLogHTML = isAddingLog
          ? '<div class="line-mem-edit-card">' +
              '<input class="line-mem-log-date" type="text" data-mem-edit-date="1" value="' + esc(ui.memEdit.date || '') + '" placeholder="MM/DD">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="對話摘要">' + esc(ui.memEdit.text || '') + '</textarea>' +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">新增</button>' +
              '</div>' +
            '</div>'
          : '';

        const logsHTML = logs.map(function (log) {
          const isEditingLog = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === 'logs' && ui.memEdit.id === log.id;
          if (isEditingLog) {
            return '<div class="line-mem-edit-card">' +
              '<input class="line-mem-log-date" type="text" data-mem-edit-date="1" value="' + esc(ui.memEdit.date || '') + '" placeholder="MM/DD">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="對話摘要">' + esc(ui.memEdit.text || '') + '</textarea>' +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
              '</div>' +
            '</div>';
          }
          const menuKey = 'logs:' + log.id;
          const menuOpen = ui.memMenuKey === menuKey;
          return '<div class="line-mem-item-card">' +
            '<div class="line-mem-item-body">' +
              (log.date ? '<div class="line-mem-item-date">' + esc(log.date) + '</div>' : '') +
              '<div class="line-mem-item-text">' + esc(log.summary || '') + '</div>' +
            '</div>' +
            '<div class="line-mem-more-wrap">' +
              '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
              (menuOpen
                ? '<div class="line-mem-popover">' +
                    '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-log" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(log.id) + '">編輯</button>' +
                    '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-log" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(log.id) + '">刪除</button>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>';
        }).join('');

        const logsEmptyHTML = (!logs.length && !isAddingLog)
          ? '<div class="line-mem-empty">尚無對話日誌</div>'
          : '';

        activePanelHTML = '<section class="line-mem-group">' +
          '<div class="line-mem-group-head">' +
            '<div class="line-mem-group-sub">每日對話摘要</div>' +
            '<button class="line-mem-mini-btn" type="button" data-act="add-mem-log" data-room-id="' + esc(room.id) + '">＋ 新增</button>' +
          '</div>' +
          '<div class="line-mem-item-list">' + addLogHTML + logsHTML + logsEmptyHTML + '</div>' +
        '</section>';
      } else {
        const sec = MEMORY_SECTIONS.find(function (s) { return s.key === activeTab; }) || MEMORY_SECTIONS[0];
        const list = getItemsForRoomSection(sec.key, room.id);
        const isAddingHere = ui.memEdit && ui.memEdit.isNew && ui.memEdit.section === sec.key;

        const itemsHTML = list.map(function (item) {
          const isEditingThis = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === sec.key && ui.memEdit.id === item.id;
          if (isEditingThis) {
            return '<div class="line-mem-edit-card">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
              (sec.shared ? renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) : '') +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
              '</div>' +
            '</div>';
          }
          const menuKey = sec.key + ':' + item.id;
          const menuOpen = ui.memMenuKey === menuKey;
          const tier = sec.key === 'sharedMemories' ? getMemoryTier(item) : '';
          const tierBadgeHTML = tier
            ? '<div class="line-mem-who-tags"><span class="line-mem-who-tag is-tier-' + tier + '">' +
                (tier === 'archived' ? '封存' : tier === 'recall' ? '聊到才帶' : '常駐') +
              '</span></div>'
            : '';
          const tierMenuHTML = tier
            ? (tier !== 'always' ? '<button class="line-mem-pop-btn" type="button" data-act="set-mem-tier" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '" data-tier="always">設為常駐</button>' : '') +
              (tier !== 'recall' ? '<button class="line-mem-pop-btn" type="button" data-act="set-mem-tier" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '" data-tier="recall">設為聊到才帶</button>' : '') +
              (tier !== 'archived' ? '<button class="line-mem-pop-btn" type="button" data-act="set-mem-tier" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '" data-tier="archived">封存（保留不主動提）</button>' : '')
            : '';
          return '<div class="line-mem-item-card' + (tier === 'archived' ? ' is-archived' : '') + '">' +
            '<div class="line-mem-item-body">' +
              '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
              (sec.shared ? renderWhoKnowsTagsHTML(item.whoKnows) : tierBadgeHTML) +
            '</div>' +
            '<div class="line-mem-more-wrap">' +
              '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
              (menuOpen
                ? '<div class="line-mem-popover">' +
                    '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-item" data-sec="' + esc(sec.key) + '" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '">編輯</button>' +
                    tierMenuHTML +
                    (sec.key === 'promises'
                      ? '<button class="line-mem-pop-btn" type="button" data-act="done-mem-promise" data-item-id="' + esc(item.id) + '">標記已完成</button>'
                      : '') +
                    '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-item" data-sec="' + esc(sec.key) + '" data-room-id="' + esc(room.id) + '" data-item-id="' + esc(item.id) + '">刪除</button>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>';
        }).join('');

        const addBoxHTML = isAddingHere
          ? '<div class="line-mem-edit-card">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
              (sec.shared ? renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) : '') +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">新增</button>' +
              '</div>' +
            '</div>'
          : '';

        const emptyHTML = (!list.length && !isAddingHere)
          ? '<div class="line-mem-empty">尚無記錄</div>'
          : '';

        const tierReminder = sec.key === 'sharedMemories' ? getTierReminderInfo(room.id) : { show: false, activeCount: 0, reason: '' };
        const tierBtnHTML = (sec.key === 'sharedMemories' && tierReminder.activeCount >= 2)
          ? '<button class="line-mem-mini-btn" type="button" data-act="run-mem-tier" data-room-id="' + esc(room.id) + '"' + (rt.isUpdating ? ' disabled' : '') + '>自動分層</button>'
          : '';
        const tierHintHTML = tierReminder.show
          ? '<div class="line-mem-tier-hint">' + esc(tierReminder.reason) + '</div>'
          : '';

        activePanelHTML = '<section class="line-mem-group">' +
          '<div class="line-mem-group-head">' +
            '<div class="line-mem-group-sub">' + memoryScopeBadge(sec.shared, isGroup) + (sec.sub ? ' ' + esc(sec.sub) : '') + '</div>' +
            '<div class="line-mem-head-actions">' +
              tierBtnHTML +
              '<button class="line-mem-mini-btn" type="button" data-act="add-mem-item" data-sec="' + esc(sec.key) + '" data-room-id="' + esc(room.id) + '">＋ 新增</button>' +
            '</div>' +
          '</div>' +
          tierHintHTML +
          '<div class="line-mem-item-list">' + addBoxHTML + itemsHTML + emptyHTML + '</div>' +
        '</section>';
      }

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-room" aria-label="返回聊天室">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">' + esc(name) + '的記憶</h1>' +
          '</div>' +
          '<div class="line-topbar-right">' +
            '<button class="line-mem-top-btn" type="button" data-act="open-all-memory" data-from="room-memory">總記憶庫</button>' +
          '</div>' +
        '</header>' +
        '<div class="line-mem-page-scroll">' +
          '<div class="line-mem-card">' +
            '<div class="line-mem-toggle-row">' +
              '<div>' +
                '<div class="line-mem-toggle-title">自動整理記憶</div>' +
                '<div class="line-mem-toggle-sub">跨日且隔 5 小時以上再聊時自動整理前一天的對話（單日達 ' + MAX_DAILY_CONTEXT_MESSAGES + ' 則也會提前整理）</div>' +
              '</div>' +
              '<button class="line-mem-switch' + (getChatMemory().autoUpdate ? ' is-on' : '') + '" type="button" data-act="toggle-auto-mem">' + (getChatMemory().autoUpdate ? '開啟' : '關閉') + '</button>' +
            '</div>' +
            '<div class="line-mem-meta">待整理 ' + unsummarizedCount + ' 則 · ' + (mem.updatedAt ? '更新於 ' : '') + esc(formatMemoryUpdatedAt(mem.updatedAt)) + '</div>' +
            (!unsummarizedCount && mem.sharedMemories.length
              ? '<div class="line-mem-meta">精簡會直接合併或縮短本房間的回憶卡，保留原始聊天紀錄。</div>' : '') +
            (rt.statusText ? '<div class="line-mem-status">' + esc(rt.statusText) + '</div>' : '') +
            '<button class="line-drawer-action-btn is-primary" type="button" data-act="run-mem-update" data-id="' + esc(room.id) + '"' + (rt.isUpdating ? ' disabled' : '') + '>' +
              (rt.isUpdating ? '正在整理記憶…' : !unsummarizedCount && mem.sharedMemories.length
                ? (isGroup ? '精簡群組回憶（使用 AI 額度）' : '精簡共同回憶（使用 AI 額度）')
                : '立即整理記憶') +
            '</button>' +
          '</div>' +
          renderPendingAboutYouBlock(room.id) +
          (!isGroup ? renderMemberImpressionCard(room.id) : '') +
          tabsHTML +
          activePanelHTML +
          '<div class="line-pd-divider"></div>' +
          '<div class="line-drawer-actions">' +
            '<button class="line-drawer-action-btn is-danger" type="button" data-act="clear-room-mem" data-id="' + esc(room.id) + '">' +
              (ui.confirmClearMem ? '再點一次確認清空這間記憶' : (isGroup ? '清空群組記憶' : '清空這位成員的記憶')) +
            '</button>' +
          '</div>' +
        '</div>' +
      '</main>';
    }

    function renderAllMemoryPage() {
      const moreSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
      const activeTab = ui.memTab || 'aboutYou';
      const filter = ui.memAllFilter || 'all_items';
      const filterRoomIds = filter === 'all_items' ? ALL_MEM_ROOM_IDS : [filter];

      const filterSelectHTML = '<select class="line-mem-filter-select" data-mem-all-filter="1" aria-label="篩選成員">' +
        '<option value="all_items"' + (filter === 'all_items' ? ' selected' : '') + '>全部記憶</option>' +
        '<option value="' + esc(GROUP_ROOM_ID) + '"' + (filter === GROUP_ROOM_ID ? ' selected' : '') + '>全員（群組）</option>' +
        MEMBER_IDS.map(function (id) {
          return '<option value="' + esc(id) + '"' + (filter === id ? ' selected' : '') + '>' + esc(memberDisplayName(id)) + '</option>';
        }).join('') +
      '</select>';

      const getFilteredShared = function (secKey) {
        const list = getSharedMemoryList(secKey);
        if (filter === 'all_items') return list;
        return list.filter(function (it) { return itemVisibleToRoom(it, filter); });
      };

      const totalSharedMemories = filterRoomIds.reduce(function (sum, rid) {
        return sum + (getRoomMemory(rid).sharedMemories || []).length;
      }, 0);
      const totalLogs = filterRoomIds.reduce(function (sum, rid) {
        return sum + (getRoomMemory(rid).logs || []).length;
      }, 0);

      const tabsHTML = '<div class="line-mem-tabs" role="tablist" aria-label="總記憶庫分類">' +
        MEMORY_SECTIONS.map(function (sec) {
          const count = sec.shared ? getFilteredShared(sec.key).length : totalSharedMemories;
          const isOn = activeTab === sec.key;
          return '<button class="line-mem-tab' + (isOn ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (isOn ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="' + esc(sec.key) + '">' +
            '<span class="line-mem-tab-count">' + count + '</span>' +
            '<span class="line-mem-tab-label">' + esc(sec.tabLabel) + '</span>' +
          '</button>';
        }).join('') +
        '<button class="line-mem-tab' + (activeTab === 'logs' ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (activeTab === 'logs' ? 'true' : 'false') + '" data-act="set-mem-tab" data-tab="logs">' +
          '<span class="line-mem-tab-count">' + totalLogs + '</span>' +
          '<span class="line-mem-tab-label">對話日誌</span>' +
        '</button>' +
      '</div>';

      let activePanelHTML = '';
      if (activeTab === 'logs') {
        const allLogs = [];
        filterRoomIds.forEach(function (rid) {
          (getRoomMemory(rid).logs || []).forEach(function (log) {
            allLogs.push({ roomId: rid, log: log });
          });
        });

        const logsHTML = allLogs.map(function (entry) {
          const rid = entry.roomId;
          const log = entry.log;
          const isEditing = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === 'logs' && ui.memEdit.roomId === rid && ui.memEdit.id === log.id;
          if (isEditing) {
            return '<div class="line-mem-edit-card">' +
              '<input class="line-mem-log-date" type="text" data-mem-edit-date="1" value="' + esc(ui.memEdit.date || '') + '" placeholder="MM/DD">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="對話摘要">' + esc(ui.memEdit.text || '') + '</textarea>' +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
              '</div>' +
            '</div>';
          }
          const menuKey = 'all-logs:' + rid + ':' + log.id;
          const menuOpen = ui.memMenuKey === menuKey;
          return '<div class="line-mem-item-card">' +
            '<div class="line-mem-item-body">' +
              (log.date ? '<div class="line-mem-item-date">' + esc(log.date) + '</div>' : '') +
              '<div class="line-mem-item-text">' + esc(log.summary || '') + '</div>' +
              '<div class="line-mem-who-tags"><span class="line-mem-who-tag ' + esc(whoTagClass(rid)) + '">' + esc(rid === GROUP_ROOM_ID ? '群組' : roomShortLabel(rid)) + '</span></div>' +
            '</div>' +
            '<div class="line-mem-more-wrap">' +
              '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
              (menuOpen
                ? '<div class="line-mem-popover">' +
                    '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-log" data-room-id="' + esc(rid) + '" data-item-id="' + esc(log.id) + '">編輯</button>' +
                    '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-log" data-room-id="' + esc(rid) + '" data-item-id="' + esc(log.id) + '">刪除</button>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>';
        }).join('');

        activePanelHTML = '<section class="line-mem-group">' +
          '<div class="line-mem-item-list">' + (logsHTML || '<div class="line-mem-empty">無符合的日誌</div>') + '</div>' +
        '</section>';
      } else if (activeTab === 'sharedMemories') {
        const allSharedMems = [];
        filterRoomIds.forEach(function (rid) {
          (getRoomMemory(rid).sharedMemories || []).forEach(function (item) {
            allSharedMems.push({ roomId: rid, item: item });
          });
        });

        const itemsHTML = allSharedMems.map(function (entry) {
          const rid = entry.roomId;
          const item = entry.item;
          const isEditing = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === 'sharedMemories' && ui.memEdit.roomId === rid && ui.memEdit.id === item.id;
          if (isEditing) {
            return '<div class="line-mem-edit-card">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1">' + esc(ui.memEdit.text || '') + '</textarea>' +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
              '</div>' +
            '</div>';
          }
          const menuKey = 'all-sm:' + rid + ':' + item.id;
          const menuOpen = ui.memMenuKey === menuKey;
          const tier = getMemoryTier(item);
          const tierLabel = tier === 'archived' ? '封存' : tier === 'recall' ? '聊到才帶' : '常駐';
          const tierMenuHTML =
            (tier !== 'always' ? '<button class="line-mem-pop-btn" type="button" data-act="set-mem-tier" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '" data-tier="always">設為常駐</button>' : '') +
            (tier !== 'recall' ? '<button class="line-mem-pop-btn" type="button" data-act="set-mem-tier" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '" data-tier="recall">設為聊到才帶</button>' : '') +
            (tier !== 'archived' ? '<button class="line-mem-pop-btn" type="button" data-act="set-mem-tier" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '" data-tier="archived">封存（保留不主動提）</button>' : '');
          return '<div class="line-mem-item-card' + (tier === 'archived' ? ' is-archived' : '') + '">' +
            '<div class="line-mem-item-body">' +
              '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
              '<div class="line-mem-who-tags">' +
                '<span class="line-mem-who-tag ' + esc(whoTagClass(rid)) + '">' + esc(rid === GROUP_ROOM_ID ? '群組' : roomShortLabel(rid)) + '</span>' +
                '<span class="line-mem-who-tag is-tier-' + tier + '">' + tierLabel + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="line-mem-more-wrap">' +
              '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
              (menuOpen
                ? '<div class="line-mem-popover">' +
                    '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-item" data-sec="sharedMemories" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '">編輯</button>' +
                    tierMenuHTML +
                    '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-item" data-sec="sharedMemories" data-room-id="' + esc(rid) + '" data-item-id="' + esc(item.id) + '">刪除</button>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>';
        }).join('');

        let allTierBtnHTML = '';
        let allTierHintHTML = '';
        let allTierStatusHTML = '';
        if (filter !== 'all_items') {
          const rtOne = getMemoryRuntime(filter);
          const remOne = getTierReminderInfo(filter);
          if (remOne.activeCount >= 2) {
            allTierBtnHTML = '<button class="line-mem-mini-btn" type="button" data-act="run-mem-tier" data-room-id="' + esc(filter) + '"' + (rtOne.isUpdating ? ' disabled' : '') + '>自動分層</button>';
          }
          if (remOne.show) allTierHintHTML = '<div class="line-mem-tier-hint">' + esc(remOne.reason) + '</div>';
          if (rtOne.statusText) allTierStatusHTML = '<div class="line-mem-status">' + esc(rtOne.statusText) + '</div>';
        } else {
          const dueRooms = ALL_MEM_ROOM_IDS.filter(function (rid) {
            return getTierReminderInfo(rid).show;
          }).map(function (rid) {
            return rid === GROUP_ROOM_ID ? '群組' : roomShortLabel(rid);
          });
          if (dueRooms.length) {
            allTierHintHTML = '<div class="line-mem-tier-hint">' + esc(dueRooms.join('、')) + ' 的共同回憶可進行分層，切換右上角篩選即可按「自動分層」（可略過）。</div>';
          }
        }

        activePanelHTML = '<section class="line-mem-group">' +
          '<div class="line-mem-group-head">' +
            '<div class="line-mem-group-sub">' + (filter === 'all_items' ? '' : memoryScopeBadge(false, filter === GROUP_ROOM_ID) + ' ') + '各聊天室獨立保存</div>' +
            (allTierBtnHTML ? '<div class="line-mem-head-actions">' + allTierBtnHTML + '</div>' : '') +
          '</div>' +
          allTierStatusHTML +
          allTierHintHTML +
          '<div class="line-mem-item-list">' + (itemsHTML || '<div class="line-mem-empty">無符合的回憶</div>') + '</div>' +
        '</section>';
      } else {
        const sec = MEMORY_SECTIONS.find(function (s) { return s.key === activeTab; }) || MEMORY_SECTIONS[0];
        const list = getFilteredShared(sec.key);
        const isAddingHere = ui.memEdit && ui.memEdit.isNew && ui.memEdit.section === sec.key;

        const itemsHTML = list.map(function (item) {
          const isEditingThis = ui.memEdit && !ui.memEdit.isNew && ui.memEdit.section === sec.key && ui.memEdit.id === item.id;
          if (isEditingThis) {
            return '<div class="line-mem-edit-card">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
              renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">儲存</button>' +
              '</div>' +
            '</div>';
          }
          const menuKey = 'all:' + sec.key + ':' + item.id;
          const menuOpen = ui.memMenuKey === menuKey;
          return '<div class="line-mem-item-card">' +
            '<div class="line-mem-item-body">' +
              '<div class="line-mem-item-text">' + esc(item.text) + '</div>' +
              renderWhoKnowsTagsHTML(item.whoKnows) +
            '</div>' +
            '<div class="line-mem-more-wrap">' +
              '<button class="line-mem-more-btn" type="button" data-act="toggle-mem-menu" data-key="' + esc(menuKey) + '" aria-label="更多選項">' + moreSvg + '</button>' +
              (menuOpen
                ? '<div class="line-mem-popover">' +
                    '<button class="line-mem-pop-btn" type="button" data-act="edit-mem-item" data-sec="' + esc(sec.key) + '" data-item-id="' + esc(item.id) + '">編輯與調整誰知道</button>' +
                    (sec.key === 'promises'
                      ? '<button class="line-mem-pop-btn" type="button" data-act="done-mem-promise" data-item-id="' + esc(item.id) + '">標記已完成</button>'
                      : '') +
                    '<button class="line-mem-pop-btn is-danger" type="button" data-act="del-mem-item" data-sec="' + esc(sec.key) + '" data-item-id="' + esc(item.id) + '">刪除</button>' +
                  '</div>'
                : '') +
            '</div>' +
          '</div>';
        }).join('');

        const addBoxHTML = isAddingHere
          ? '<div class="line-mem-edit-card">' +
              '<textarea class="line-drawer-textarea" rows="3" data-mem-edit-text="1" placeholder="' + esc(sec.placeholder) + '">' + esc(ui.memEdit.text || '') + '</textarea>' +
              renderWhoKnowsPickerHTML(ui.memEdit.whoKnows) +
              '<div class="line-mem-edit-actions">' +
                '<button class="line-mem-edit-btn" type="button" data-act="cancel-mem-edit">取消</button>' +
                '<button class="line-mem-edit-btn is-save" type="button" data-act="save-mem-edit">新增</button>' +
              '</div>' +
            '</div>'
          : '';

        activePanelHTML = '<section class="line-mem-group">' +
          '<div class="line-mem-group-head">' +
            '<div class="line-mem-group-sub">' + memoryScopeBadge(sec.shared) + ' 「⋮」可編輯內容與知情成員</div>' +
            '<button class="line-mem-mini-btn" type="button" data-act="add-mem-item" data-sec="' + esc(sec.key) + '">＋ 新增</button>' +
          '</div>' +
          '<div class="line-mem-item-list">' + addBoxHTML + (itemsHTML || (!isAddingHere ? '<div class="line-mem-empty">無符合的記錄</div>' : '')) + '</div>' +
        '</section>';
      }

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-from-all-mem" aria-label="返回">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">總記憶庫</h1>' +
          '</div>' +
          '<div class="line-topbar-right">' +
            filterSelectHTML +
          '</div>' +
        '</header>' +
        '<div class="line-mem-page-scroll">' +
          renderPendingAboutYouBlock(filter) +
          (filter !== 'all_items' && filter !== GROUP_ROOM_ID ? renderMemberImpressionCard(filter) : '') +
          tabsHTML +
          activePanelHTML +
        '</div>' +
      '</main>';
    }


    function isUsableAvatarSrc(src) {
      const s = String(src || '').trim();
      if (!s) return false;
      if (/^data:image\//i.test(s)) return true;
      if (/^https?:\/\//i.test(s)) return true;
      if (/\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(s)) return true;
      return false;
    }

    function playerAvatarHTML(cls) {
      const initial = (getPlayerProfile().name || '你').trim().charAt(0) || '你';
      const src = isUsableAvatarSrc(getPlayerProfile().avatar) ? getPlayerProfile().avatar.trim() : '';
      return '<div class="' + esc(cls || 'line-avatar') + '">' +
        (src
          ? '<img src="' + esc(src) + '" alt="" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'\';">' +
            '<span style="display:none">' + esc(initial) + '</span>'
          : '<span>' + esc(initial) + '</span>') +
      '</div>';
    }

    function renderProfileMenuPage() {
      const dmMode = getProactiveDmMode();
      const grpMode = getProactiveGroupMode();
      const group = groupConfig();
      const groupModeNotice = grpMode === 'full'
        ? '五人平常隨時會聊起來'
        : grpMode === 'reconnect'
          ? '上線時收到離開期間的群組對話'
          : '五人會在群組裡自己聊起來';
      const cfg = getProactiveConfig();
      const nowMs = Date.now();
      const todayCount = getTodayProactiveAttempts(nowMs).length;
      const limitText = '今日已自動發送 ' + todayCount + ' / ' + cfg.dailyLimit + ' 次（清晨 5 點重置，所有存檔共用）';
      const modeNotice = dmMode === 'full'
        ? '平常隨時會主動找你'
        : dmMode === 'reconnect'
          ? '上線時收到離開期間的私訊'
          : '成員會主動傳私訊給你';
      const notice = getProactiveError() || (getRoomsChangedElsewhere() ? '另一頁已更新聊天，請重新整理後再使用。' : modeNotice);
      const sv = getChatSavesState();
      const saveSub = sv.ready
        ? (sv.activeName + ' · 共 ' + sv.count + ' 份')
        : '管理平行世界線與備份';
      const profileName = getPlayerProfile().name.trim();
      const rwOn = getPlayerProfile().realWorldSync !== false;
      const st = getApiState();
      const profiles = Array.isArray(st.profiles) ? st.profiles.filter(function (p) {
        return p && String(p.baseUrl || '').trim() && String(p.apiKey || '').trim() && String(p.model || '').trim();
      }) : [];
      const overrideId = String(st.chatOverrideId || '');
      const active = st.active;
      const activeLabel = active ? ((active.name ? active.name + ' · ' : '') + active.model) : '';
      const apiSubText = !st.loaded
        ? '正在讀取 AI 設定…'
        : (!activeLabel
          ? '尚未設定，請到設定新增'
          : (overrideId ? ('獨立 · ' + activeLabel) : ('沿用主線 · ' + activeLabel)));
      const voiceOn = Boolean(window.MaydayChatVoice && window.MaydayChatVoice.enabled());
      const chevronSvg = '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

      function renderBgPushBlock(isGroupSection) {
        const bgSt = getBgPushState();
        const busyAttr = bgSt.busy ? ' disabled' : '';
        const isWebUnsupported = !bgSt.supported && (typeof location === 'undefined' || location.protocol !== 'file:');
        return '<div class="line-dm-overall-grid">' +
          '<div class="line-dm-config-group">' +
            '<div class="line-pd-hint">關掉網頁也能收到手機通知；會將 AI 設定加密暫存於雲端，關閉即刪除。（iPhone 需先加入主畫面）</div>' +
            (isWebUnsupported
              ? '<div class="line-bg-push-web-note" role="note">' +
                  '<div class="line-bg-push-web-note-title">目前為網頁版，無法接收鎖屏通知</div>' +
                  '<div class="line-bg-push-web-note-desc">請點瀏覽器「分享 → 加入主畫面」，改從主畫面打開就能開啟與測試通知。（LINE／IG 等內建瀏覽器請先改用 Safari 或 Chrome 開啟）</div>' +
                '</div>'
              : (bgSt.enabled
                ? '<div class="line-rel-pills">' +
                    '<button class="line-rel-pill' + (bgSt.hidePreview ? ' is-on' : '') + '" type="button" data-act="toggle-chat-bg-hide-preview"' + busyAttr + '>' + (bgSt.hidePreview ? '已隱藏鎖屏內容' : '鎖屏隱藏訊息內容') + '</button>' +
                    (isGroupSection
                      ? '<button class="line-rel-pill' + (bgSt.groupDigest !== false ? ' is-on' : '') + '" type="button" data-act="toggle-chat-bg-group-digest"' + busyAttr + '>' + (bgSt.groupDigest !== false ? '群聊合併 1 則通知' : '群聊逐條通知') + '</button>'
                      : '') +
                    '<button class="line-mem-edit-btn" type="button" data-act="test-chat-bg-push"' + busyAttr + '>測試通知</button>' +
                  '</div>'
                : '')) +
            (bgSt.status ? '<div class="line-pd-hint" role="status">' + esc(bgSt.status) + '</div>' : '') +
          '</div>' +
        '</div>';
      }

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-list" aria-label="返回聊天列表">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">聊天室設定</h1>' +
          '</div>' +
          '<div class="line-topbar-right">' +
            '<a class="line-mem-top-btn line-topbar-settings-btn" href="index.html#settings-from-chat" data-act="open-main-settings" aria-label="前往設定">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.67 4.61 L10.49 1.91 L13.51 1.91 L14.33 4.61 L15.58 5.13 L18.07 3.80 L20.20 5.93 L18.87 8.42 L19.39 9.67 L22.09 10.49 L22.09 13.51 L19.39 14.33 L18.87 15.58 L20.20 18.07 L18.07 20.20 L15.58 18.87 L14.33 19.39 L13.51 22.09 L10.49 22.09 L9.67 19.39 L8.42 18.87 L5.93 20.20 L3.80 18.07 L5.13 15.58 L4.61 14.33 L1.91 13.51 L1.91 10.49 L4.61 9.67 L5.13 8.42 L3.80 5.93 L5.93 3.80 L8.42 5.13 Z"/><circle cx="12" cy="12" r="3.4"/></svg>' +
              '<span>設定</span>' +
            '</a>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll line-profile-scroll--menu">' +
          '<section class="line-settings-group">' +
            '<div class="line-settings-group-head"><span>本存檔</span></div>' +
            '<div class="line-settings-card">' +
              '<button class="line-settings-profile-row" type="button" data-act="open-chat-saves">' +
                '<span class="line-settings-icon" aria-hidden="true">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>' +
                '</span>' +
                '<span class="line-settings-profile-body">' +
                  '<span class="line-settings-profile-title">聊天存檔</span>' +
                  '<span class="line-settings-profile-sub">' + esc(saveSub) + '</span>' +
                '</span>' +
                chevronSvg +
              '</button>' +
              '<button class="line-settings-profile-row" type="button" data-act="open-profile-detail">' +
                '<span class="line-settings-icon" aria-hidden="true">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.2" r="3.4"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg>' +
                '</span>' +
                '<span class="line-settings-profile-body">' +
                  '<span class="line-settings-profile-title">個人檔案</span>' +
                  '<span class="line-settings-profile-sub">' + esc(profileName || '設定暱稱、頭像與簡介') + '</span>' +
                '</span>' +
                chevronSvg +
              '</button>' +
              '<button class="line-settings-profile-row" type="button" data-act="open-all-memory" data-from="profile-menu">' +
                '<span class="line-settings-icon" aria-hidden="true">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7.5" x2="16" y2="7.5"/><line x1="9" y1="11.5" x2="14" y2="11.5"/></svg>' +
                '</span>' +
                '<span class="line-settings-profile-body">' +
                  '<span class="line-settings-profile-title">總記憶庫</span>' +
                  '<span class="line-settings-profile-sub">共同記憶與各聊天室筆記</span>' +
                '</span>' +
                chevronSvg +
              '</button>' +
              '<button class="line-settings-profile-row" type="button" data-act="open-calendar" data-from="profile-menu">' +
                '<span class="line-settings-icon" aria-hidden="true">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="2.2"/><line x1="16" y1="2.5" x2="16" y2="6.5"/><line x1="8" y1="2.5" x2="8" y2="6.5"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
                '</span>' +
                '<span class="line-settings-profile-body">' +
                  '<span class="line-settings-profile-title">行事曆</span>' +
                  '<span class="line-settings-profile-sub">行程與知情成員</span>' +
                '</span>' +
                chevronSvg +
              '</button>' +
              '<div class="line-settings-voice-row">' +
                '<button class="line-settings-profile-row" type="button" data-act="toggle-real-world-sync">' +
                  '<span class="line-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg></span>' +
                  '<span class="line-settings-profile-body">' +
                    '<span class="line-settings-profile-title">同步現實動態</span>' +
                    '<span class="line-settings-profile-sub" role="status">' + esc(rwOn ? (ui.realWorldNote || '已開啟 · 同步團員近期動態與行程') : '已關閉 · 平行架空線') + '</span>' +
                  '</span>' +
                '</button>' +
                (rwOn
                  ? '<button class="line-rw-refresh-btn' + (ui.realWorldBusy ? ' is-spinning' : '') + '" type="button" data-act="refresh-real-world-sync" aria-label="立即刷新現實動態"' + (ui.realWorldBusy ? ' disabled' : '') + '>' +
                      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><polyline points="21 3 21 8 16 8"/></svg>' +
                    '</button>'
                  : '') +
                '<button class="line-voice-switch-btn" type="button" role="switch" aria-checked="' + (rwOn ? 'true' : 'false') + '" aria-label="切換同步現實動態" data-act="toggle-real-world-sync">' +
                  '<span class="switch' + (rwOn ? ' on' : '') + '" aria-hidden="true"></span>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<section class="line-settings-group">' +
            '<div class="line-settings-group-head"><span>主動訊息</span><span class="line-settings-group-note">會消耗 AI 額度</span></div>' +
            '<div class="line-settings-card">' +
              '<div class="line-settings-item">' +
                '<div class="line-dm-heading">' +
                  '<button class="line-settings-profile-row line-proactive-dm" type="button" data-act="toggle-proactive-settings" aria-controls="dm-settings" aria-expanded="' + ui.proactiveSettingsOpen + '">' +
                    '<span class="line-settings-icon" aria-hidden="true">' +
                      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
                    '</span>' +
                    '<span class="line-settings-profile-body">' +
                      '<span class="line-settings-profile-title">主動私訊</span>' +
                      '<span class="line-settings-profile-sub">' + esc(notice) + '</span>' +
                    '</span>' +
                    chevronSvg +
                  '</button>' +
                '</div>' +
                '<div class="line-dm-mode-bar" role="group" aria-label="主動私訊模式">' +
                  '<button class="line-rel-pill' + (dmMode === 'off' ? ' is-on' : '') + '" type="button" data-act="set-proactive-dm-mode" data-val="off">關閉</button>' +
                  '<button class="line-rel-pill' + (dmMode === 'reconnect' ? ' is-on' : '') + '" type="button" data-act="set-proactive-dm-mode" data-val="reconnect">上線時接收</button>' +
                  '<button class="line-rel-pill' + (dmMode === 'full' ? ' is-on' : '') + '" type="button" data-act="set-proactive-dm-mode" data-val="full">他隨時能找你</button>' +
                '</div>' +
                '<div class="line-dm-inline" id="dm-settings"' + (ui.proactiveSettingsOpen ? '' : ' hidden') + '>' +
                  '<div class="line-dm-overall-grid">' +
                    '<div class="line-dm-config-group">' +
                      '<div class="line-pd-label">每日自動上限</div>' +
                      '<div class="line-dm-limit-row">' +
                        '<input class="line-dm-limit-input" type="number" min="' + initiative.DAILY_LIMIT_MIN + '" max="' + initiative.DAILY_LIMIT_MAX + '" step="1" inputmode="numeric" value="' + cfg.dailyLimit + '" data-proactive-limit-input="1" aria-label="每日自動上限（1到30次）" />' +
                        '<span class="line-pd-hint">次（' + initiative.DAILY_LIMIT_MIN + '～' + initiative.DAILY_LIMIT_MAX + '，預設 ' + initiative.DAILY_LIMIT_DEFAULT + '）</span>' +
                      '</div>' +
                      '<div class="line-pd-hint line-dm-overall-hint">' + esc(limitText) + '</div>' +
                    '</div>' +
                    '<div class="line-dm-config-group">' +
                      '<div class="line-pd-label">未回覆時再次傳訊</div>' +
                      '<div class="line-rel-pills">' +
                        initiative.FOLLOW_UP_MODES.map(function (m) {
                          return '<button class="line-rel-pill' + ((cfg.followUpMode || 'off') === m.key ? ' is-on' : '') + '" type="button" data-act="set-proactive-followup" data-val="' + esc(m.key) + '">' + esc(m.label) + '</button>';
                        }).join('') +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  (dmMode === 'full' ? renderBgPushBlock() : '') +
                  '<button class="line-dm-entry-row" type="button" data-act="open-proactive-dm">' +
                    '<span class="line-settings-profile-body">' +
                      '<span class="line-dm-entry-title">五人個別偏好</span>' +
                      '<span class="line-pd-hint">主動程度、互動方式、聯絡時段</span>' +
                    '</span>' +
                    chevronSvg +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="line-settings-item">' +
                '<div class="line-dm-heading">' +
                  '<button class="line-settings-profile-row line-proactive-dm" type="button" data-act="toggle-group-settings" aria-controls="group-settings" aria-expanded="' + ui.groupSettingsOpen + '">' +
                    '<span class="line-settings-icon" aria-hidden="true">' +
                      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 4h14v11H8l-5 4z"/><path d="M17 8h4v13l-4-3h-6v-3"/></svg>' +
                    '</span>' +
                    '<span class="line-settings-profile-body">' +
                      '<span class="line-settings-profile-title">主動群聊</span>' +
                      '<span class="line-settings-profile-sub">' + esc(getGroupError() || (getRoomsChangedElsewhere() ? '另一頁已更新聊天，請重新整理。' : groupModeNotice)) + '</span>' +
                    '</span>' +
                    chevronSvg +
                  '</button>' +
                '</div>' +
                '<div class="line-dm-mode-bar" role="group" aria-label="主動群聊模式">' +
                  '<button class="line-rel-pill' + (grpMode === 'off' ? ' is-on' : '') + '" type="button" data-act="set-proactive-group-mode" data-val="off">關閉</button>' +
                  '<button class="line-rel-pill' + (grpMode === 'reconnect' ? ' is-on' : '') + '" type="button" data-act="set-proactive-group-mode" data-val="reconnect">上線時接收</button>' +
                  '<button class="line-rel-pill' + (grpMode === 'full' ? ' is-on' : '') + '" type="button" data-act="set-proactive-group-mode" data-val="full">他們隨時能聊</button>' +
                '</div>' +
                '<div class="line-dm-inline" id="group-settings"' + (ui.groupSettingsOpen ? '' : ' hidden') + '>' +
                  '<div class="line-dm-overall-grid">' +
                    '<div class="line-dm-config-group">' +
                      '<div class="line-pd-label">每日自動上限（所有存檔共用）</div>' +
                      '<div class="line-dm-limit-row">' +
                        '<input class="line-dm-limit-input" type="number" min="1" max="20" step="1" inputmode="numeric" value="' + group.limit + '" data-group-limit="1" aria-label="群聊每日自動上限（1到20段）" />' +
                        '<span class="line-pd-hint">段（1～20，預設 3）</span>' +
                      '</div>' +
                    '</div>' +
                    '<div class="line-pd-hint line-dm-overall-hint" id="group-usage">' + groupUsage(group) + '</div>' +
                  '</div>' +
                  (grpMode === 'full' ? renderBgPushBlock(true) : '') +
                '</div>' +
              '</div>' +
              renderIncomingCallSettingsHTML(chevronSvg) +
            '</div>' +
          '</section>' +
          '<section class="line-settings-group">' +
            '<div class="line-settings-group-head"><span>AI 與語音</span></div>' +
            '<div class="line-settings-card">' +
              '<div class="line-settings-item">' +
                '<div class="line-dm-heading">' +
                  '<button class="line-settings-profile-row" type="button" data-act="toggle-chat-api-picker" aria-controls="chat-api-picker" aria-expanded="' + Boolean(ui.chatApiPickerOpen) + '">' +
                    '<span class="line-settings-icon" aria-hidden="true">' +
                      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M2 12h3m14 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12"/></svg>' +
                    '</span>' +
                    '<span class="line-settings-profile-body">' +
                      '<span class="line-settings-profile-title">AI 模型</span>' +
                      '<span class="line-settings-profile-sub">' + esc(apiSubText) + '</span>' +
                    '</span>' +
                    chevronSvg +
                  '</button>' +
                '</div>' +
                '<div class="line-dm-inline" id="chat-api-picker"' + (ui.chatApiPickerOpen ? '' : ' hidden') + '>' +
                  '<div class="line-api-pick-list">' +
                    '<button class="line-api-pick-item' + (!overrideId ? ' is-on' : '') + '" type="button" data-act="set-chat-api" data-val="">' +
                      '<span class="line-api-pick-main">' +
                        '<span class="line-api-pick-name-row"><span class="line-api-pick-name">沿用主線 AI</span>' + (!overrideId ? '<span class="line-api-pick-tag">使用中</span>' : '') + '</span>' +
                        '<span class="line-api-pick-model">' + esc(activeLabel || '跟隨主線設定') + '</span>' +
                      '</span>' +
                      (!overrideId ? '<svg class="line-api-pick-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : '') +
                    '</button>' +
                    profiles.map(function (p) {
                      const isOn = overrideId === p.id;
                      return '<button class="line-api-pick-item' + (isOn ? ' is-on' : '') + '" type="button" data-act="set-chat-api" data-val="' + esc(p.id) + '">' +
                        '<span class="line-api-pick-main">' +
                          '<span class="line-api-pick-name-row"><span class="line-api-pick-name">' + esc(p.name || '未命名 API 來源') + '</span>' + (isOn ? '<span class="line-api-pick-tag">使用中</span>' : '') + '</span>' +
                          '<span class="line-api-pick-model">' + esc(p.model || '未填寫模型') + '</span>' +
                        '</span>' +
                        (isOn ? '<svg class="line-api-pick-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : '') +
                      '</button>';
                    }).join('') +
                  '</div>' +
                  '<div class="line-api-manage-row">' +
                    '<button class="line-mem-top-btn" type="button" data-act="open-main-api">前往設定管理 API 金鑰 ›</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="line-settings-voice-row">' +
                '<button class="line-settings-profile-row" type="button" data-act="open-chat-voice">' +
                  '<span class="line-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></svg></span>' +
                  '<span class="line-settings-profile-body">' +
                    '<span class="line-settings-profile-title">語音合成</span>' +
                    '<span class="line-settings-profile-sub">Fish Audio · ' + (voiceOn ? '已開啟，點播放才生成' : '已關閉') + '</span>' +
                  '</span>' +
                  chevronSvg +
                '</button>' +
                '<button class="line-voice-switch-btn" type="button" role="switch" aria-checked="' + (voiceOn ? 'true' : 'false') + '" aria-label="切換語音合成開關" data-act="toggle-chat-voice">' +
                  '<span class="switch' + (voiceOn ? ' on' : '') + '" aria-hidden="true"></span>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</section>' +
          (ui.lightTheme ?
            '<section class="line-settings-group">' +
              '<div class="line-settings-group-head"><span>外觀</span></div>' +
              '<div class="line-settings-card">' +
                '<div class="line-settings-item">' +
                  '<div class="line-dm-heading">' +
                    '<button class="line-settings-profile-row" type="button" data-act="toggle-wallpaper-settings" aria-controls="wallpaper-settings" aria-expanded="' + Boolean(ui.wallpaperSettingsOpen) + '"' + (ui.wallpaperBusy ? ' disabled' : '') + '>' +
                      '<span class="line-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 18 5-5 4 4 5-6 4 5"/></svg></span>' +
                      '<span class="line-settings-profile-body"><span class="line-settings-profile-title">聊天壁紙</span>' +
                        '<span class="line-settings-profile-sub" role="status">' + esc(ui.wallpaperNote || (ui.customWallpaper ? '使用自訂壁紙' : '使用預設壁紙')) + '</span></span>' +
                      chevronSvg +
                    '</button>' +
                  '</div>' +
                  '<div class="line-dm-inline" id="wallpaper-settings"' + (ui.wallpaperSettingsOpen ? '' : ' hidden') + '>' +
                    '<div class="line-dm-overall-grid">' +
                      '<div class="line-rel-pills">' +
                        '<button class="line-mem-top-btn" type="button" data-act="choose-wallpaper"' + (ui.wallpaperBusy ? ' disabled' : '') + '>更換壁紙</button>' +
                        (ui.customWallpaper ? '<button class="line-mem-top-btn" type="button" data-act="reset-wallpaper"' + (ui.wallpaperBusy ? ' disabled' : '') + '>恢復預設</button>' : '') +
                        '<button type="button" class="line-mem-top-btn" data-act="reset-glass"' + (ui.glassChanged ? '' : ' hidden') + (ui.wallpaperBusy ? ' disabled' : '') + '>重設滑桿</button>' +
                      '</div>' +
                      '<input type="file" id="chat-wallpaper-file" accept="image/*" hidden>' +
                      '<fieldset class="line-glass-controls line-glass-controls--inline"' + (ui.wallpaperBusy ? ' disabled' : '') + '>' +
                        '<label>霧白程度<input type="range" data-chat-glass="white" min="0" max="80" value="' + ui.glass.white + '"><output>' + ui.glass.white + '%</output></label>' +
                        '<label>背景模糊<input type="range" data-chat-glass="blur" min="0" max="30" value="' + ui.glass.blur + '"><output>' + ui.glass.blur + 'px</output></label>' +
                      '</fieldset>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</section>' : (function () {
              const currentTheme = CHAT_THEMES.find(function (item) { return item.id === ui.darkTheme; }) || CHAT_THEMES[0];
              return '<section class="line-settings-group">' +
                '<div class="line-settings-group-head"><span>外觀</span></div>' +
                '<div class="line-settings-card">' +
                  '<div class="line-settings-item">' +
                    '<div class="line-dm-heading">' +
                      '<button class="line-settings-profile-row" type="button" data-act="toggle-theme-settings" aria-controls="theme-settings" aria-expanded="' + Boolean(ui.themeSettingsOpen) + '">' +
                        '<span class="line-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9z"/></svg></span>' +
                        '<span class="line-settings-profile-body"><span class="line-settings-profile-title">主題色</span>' +
                          '<span class="line-settings-profile-sub">' + esc(currentTheme.label) + '</span></span>' +
                        chevronSvg +
                      '</button>' +
                    '</div>' +
                    '<div class="line-dm-inline" id="theme-settings"' + (ui.themeSettingsOpen ? '' : ' hidden') + '>' +
                      '<div class="line-dm-overall-grid">' +
                        '<div class="line-theme-pills" role="group" aria-label="聊天室主題色">' +
                          CHAT_THEMES.map(function (item) {
                            const active = item.id === currentTheme.id;
                            return '<button class="line-rel-pill line-theme-pill' + (active ? ' is-on' : '') + '" type="button" data-act="set-chat-theme" data-theme="' + esc(item.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
                              '<span class="line-theme-dot is-' + esc(item.id) + '" aria-hidden="true"></span>' +
                              '<span>' + esc(item.label) + '</span>' +
                            '</button>';
                          }).join('') +
                        '</div>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</section>';
            })()) +
        '</div>' +
      '</main>';
    }

    function renderProactiveDmPage() {
      const activePrefId = MEMBERS[ui.proactivePrefTab] ? ui.proactivePrefTab : MEMBER_IDS[0];
      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-proactive-dm" aria-label="返回設定">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">五人個別偏好</h1>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll line-dm-page">' +
          '<section class="line-pd-section line-pd-block">' +
            '<div class="line-pd-block-head">' +
              '<span class="line-pd-hint">與各成員私訊側欄同步</span>' +
            '</div>' +
            '<div class="line-mem-tabs line-pd-rel-tabs" role="tablist">' +
              MEMBER_IDS.map(function (mid) {
                const mp = getMemberProactivePrefs(mid);
                const lvl = initiative.LEVELS.find(l => l.key === mp.level) || initiative.LEVELS[0];
                const tag = mp.level === 'follow' ? '跟隨' : lvl.label;
                const on = mid === activePrefId;
                return '<button class="line-mem-tab' + (on ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-act="proactive-pref-tab" data-id="' + esc(mid) + '">' +
                  '<span class="line-mem-tab-count line-pd-rel-tab-status">' + esc(tag) + '</span>' +
                  '<span class="line-mem-tab-label">' + esc(memberDisplayName(mid)) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
            '<div class="line-pd-rel-panel">' +
              renderMemberProactivePrefsHTML(activePrefId) +
            '</div>' +
          '</section>' +
        '</div>' +
      '</main>';
    }

    function renderVoiceSettingsPage() {
      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-profile-menu" aria-label="返回選單">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">語音合成</h1>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll" id="chat-voice-settings"></div>' +
      '</main>';
    }

    function renderProfileDetailPage() {
      const cameraSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="3.6"/></svg>';

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-profile-menu" aria-label="返回設定">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">個人檔案</h1>' +
          '</div>' +
          '<div class="line-topbar-right">' +
            (getChatSavesState().count > 1
              ? '<button class="line-theme-pill" type="button" data-act="open-save-carry" data-from="profile-detail">從其他存檔帶入</button>'
              : '') +
            '<button class="line-theme-pill" type="button" data-act="reset-profile">清空</button>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll">' +
          (ui.carryNotice ? '<div class="line-saves-notice" style="margin-bottom:10px" role="status">' + esc(ui.carryNotice) + '</div>' : '') +
          '<section class="line-pd-section">' +
            '<div class="line-pd-name-row">' +
              '<label class="line-pd-row">' +
                '<span class="line-pd-label">姓名</span>' +
                '<input class="line-pd-input" type="text" aria-label="姓名" data-profile-field="name" value="' + esc(getPlayerProfile().name) + '">' +
              '</label>' +
              '<label class="line-pd-avatar-wrap line-pd-avatar-wrap--inline" aria-label="更換個人頭像">' +
                playerAvatarHTML('line-pd-avatar') +
                '<span class="line-pd-cam line-pd-cam--avatar">' + cameraSvg + '</span>' +
                '<input type="file" accept="image/*" data-profile-upload="avatar" hidden>' +
              '</label>' +
            '</div>' +
            '<label class="line-pd-row">' +
              '<span class="line-pd-label">年齡</span>' +
              '<input class="line-pd-input" type="text" aria-label="年齡" data-profile-field="age" value="' + esc(getPlayerProfile().age) + '">' +
            '</label>' +
            '<label class="line-pd-row">' +
              '<span class="line-pd-label">生日</span>' +
              '<input class="line-pd-input" type="text" aria-label="生日" data-profile-field="birthday" value="' + esc(getPlayerProfile().birthday) + '" placeholder="支援 05/20、5月20日、May 20、1998-05-20 等">' +
              '<span class="line-pd-hint" data-birthday-hint>' + esc(formatBirthdayInputHint(getPlayerProfile().birthday)) + '</span>' +
            '</label>' +
            '<label class="line-pd-row">' +
              '<span class="line-pd-label">職業</span>' +
              '<input class="line-pd-input" type="text" aria-label="職業" data-profile-field="job" value="' + esc(getPlayerProfile().job) + '">' +
            '</label>' +
            '<label class="line-pd-row">' +
              '<span class="line-pd-label">簡短自介</span>' +
              '<textarea class="line-pd-textarea" rows="3" aria-label="簡短自介" data-profile-field="bio">' + esc(getPlayerProfile().bio) + '</textarea>' +
            '</label>' +
          '</section>' +
          (function () {
            const activeId = MEMBERS[ui.profileRelTab] ? ui.profileRelTab : MEMBER_IDS[0];
            const activeRel = (getPlayerProfile().relations && getPlayerProfile().relations[activeId]) || defaultMemberRelation();
            const activeStatus = String(activeRel.relation || '').trim() || DEFAULT_RELATION_STATUS;
            const activeMember = MEMBERS[activeId];
            return '<section class="line-pd-section line-pd-block">' +
              '<div class="line-pd-block-head">' +
                '<span class="line-pd-block-title">與五人的關係</span>' +
                '<span class="line-pd-hint">與各成員私訊及群組即時同步</span>' +
              '</div>' +
              '<div class="line-mem-tabs line-pd-rel-tabs" role="tablist">' +
                MEMBER_IDS.map(function (mid) {
                  const r = (getPlayerProfile().relations && getPlayerProfile().relations[mid]) || defaultMemberRelation();
                  const st = String(r.relation || '').trim() || DEFAULT_RELATION_STATUS;
                  const on = mid === activeId;
                  return '<button class="line-mem-tab' + (on ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-act="profile-rel-tab" data-id="' + esc(mid) + '">' +
                    '<span class="line-mem-tab-count line-pd-rel-tab-status" data-rel-tab-status="' + esc(mid) + '">' + esc(st) + '</span>' +
                    '<span class="line-mem-tab-label">' + esc(memberDisplayName(mid)) + '</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
              '<div class="line-pd-rel-panel">' +
                renderRelationEditorFieldsHTML(activeId, activeRel, '你與' + memberDisplayName(activeId) + '的關係') +
                '<div class="line-drawer-section">' +
                  '<label class="line-pd-label">他對你的稱呼（選填）</label>' +
                  '<input class="line-drawer-input" type="text" aria-label="他對你的稱呼（選填）" data-profile-rel="' + esc(activeId) + '.nickname" value="' + esc(activeRel.nickname || '') + '" placeholder="預設使用個人檔案姓名">' +
                '</div>' +
                '<div class="line-drawer-section">' +
                  '<label class="line-pd-label">備註名稱（選填）</label>' +
                  '<input class="line-drawer-input" type="text" aria-label="備註名稱（選填）" data-profile-rel="' + esc(activeId) + '.remark" value="' + esc(activeRel.remark || '') + '" placeholder="' + esc((activeMember && activeMember.name) || '') + '">' +
                '</div>' +
                '<div class="line-drawer-section">' +
                  '<label class="line-pd-label">聊天室補充設定（選填）</label>' +
                  '<textarea class="line-drawer-textarea" rows="3" aria-label="聊天室補充設定（選填）" data-profile-rel="' + esc(activeId) + '.note" placeholder="例：目前秘密交往中、最近剛一起去吃宵夜…">' + esc(activeRel.note || '') + '</textarea>' +
                '</div>' +
              '</div>' +
            '</section>';
          })() +
        '</div>' +
      '</main>';
    }

    function renderCalendarPage() {
      const todayStr = formatISODate(new Date());
      const selDate = ui.calSelectedDate || todayStr;
      const year = typeof ui.calYear === 'number' ? ui.calYear : new Date().getFullYear();
      const month = typeof ui.calMonth === 'number' ? ui.calMonth : new Date().getMonth();

      const firstDay = new Date(year, month, 1);
      const startWeekday = firstDay.getDay(); // 0=日
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const eventCountByDate = {};
      getCalendarEvents().forEach(function (ev) {
        const r = getEventDateRange(ev);
        if (!r) return;
        for (let i = 0; i < r.totalDays; i++) {
          const key = formatISODate(new Date(r.startMs + i * 86400000));
          eventCountByDate[key] = (eventCountByDate[key] || 0) + 1;
        }
      });

      const rwApi = (window.MaydayChatRealWorld && window.MaydayChatRealWorld.isEnabled())
        ? window.MaydayChatRealWorld
        : null;
      const rwDatesByMonth = rwApi && typeof rwApi.getEventDatesInMonth === 'function'
        ? rwApi.getEventDatesInMonth(year, month)
        : {};
      const rwNewsDatesByMonth = rwApi && typeof rwApi.getNewsDatesInMonth === 'function'
        ? rwApi.getNewsDatesInMonth(year, month)
        : {};

      const cellsHTML = [];
      for (let i = 0; i < startWeekday; i++) {
        cellsHTML.push('<div class="line-cal-cell is-empty" aria-hidden="true"></div>');
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const isToday = iso === todayStr;
        const isSel = iso === selDate;
        const count = eventCountByDate[iso] || 0;
        const hasBand = Boolean(getBandActivityForDate(iso));
        const hasBday = getBirthdaysForDate(iso).length > 0;
        const hasRw = Boolean(rwDatesByMonth[iso] || rwNewsDatesByMonth[iso]);
        const dotsHTML = (count > 0 || hasBand || hasBday || hasRw)
          ? '<span class="line-cal-dots" aria-hidden="true">' +
              (hasBday ? '<span class="line-cal-dot line-cal-dot--bday"></span>' : '') +
              (count > 0 ? '<span class="line-cal-dot"></span>' : '') +
              (hasRw ? '<span class="line-cal-dot line-cal-dot--rw"></span>' : '') +
              (hasBand ? '<span class="line-cal-dot line-cal-dot--band"></span>' : '') +
            '</span>'
          : '<span class="line-cal-dot-spacer" aria-hidden="true"></span>';
        cellsHTML.push(
          '<button class="line-cal-cell' + (isToday ? ' is-today' : '') + (isSel ? ' is-selected' : '') + '" type="button" data-act="cal-select-date" data-date="' + esc(iso) + '">' +
            '<span class="line-cal-day-num">' + d + '</span>' +
            dotsHTML +
          '</button>'
        );
      }

      const selDateObj = parseISODate(selDate);
      const selDateLabel = selDateObj
        ? ((selDateObj.getMonth() + 1) + '月' + selDateObj.getDate() + '日（' + SHORT_WEEKDAYS[selDateObj.getDay()] + '）')
        : selDate;

      const dayEvents = getCalendarEvents().filter(function (ev) {
        const r = getEventDateRange(ev);
        if (!r) return ev.date === selDate;
        return selDate >= r.startStr && selDate <= r.endStr;
      });
      const selBandAct = getBandActivityForDate(selDate);
      const selBirthdays = getBirthdaysForDate(selDate);
      const selRwEvents = (rwApi && typeof rwApi.getEventsForDate === 'function')
        ? rwApi.getEventsForDate(selDate)
        : [];
      const selRwNews = (rwApi && typeof rwApi.getNewsForDate === 'function')
        ? rwApi.getNewsForDate(selDate)
        : [];
      const RW_NAME_TO_ID = { '阿信': 'char_ashin', '怪獸': 'char_monster', '石頭': 'char_stone', '瑪莎': 'char_masa', '冠佑': 'char_ming' };
      function mapRwPeopleToKeys(list) {
        if (!Array.isArray(list) || !list.length || list.length >= 5 || list.indexOf('全員') >= 0) return ['all'];
        const keys = list.map(function (n) { return RW_NAME_TO_ID[n] || ''; }).filter(Boolean);
        return keys.length ? keys : ['all'];
      }
      function formatRwDateSpan(ev) {
        const s = String(ev.start || '');
        const e = String(ev.end || ev.start || '');
        const fmt = function (iso) { return iso.length >= 10 ? (Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10))) : iso; };
        return s === e ? fmt(s) : (fmt(s) + '～' + fmt(e));
      }
      function renderRwEventCardHTML(ev, showDateBadge, activeDateStr) {
        const sObj = parseISODate(ev.start);
        const eObj = parseISODate(ev.end || ev.start);
        let dayProgress = '';
        let totalDays = 1;
        if (sObj && eObj && eObj >= sObj) {
          totalDays = Math.round((eObj.getTime() - sObj.getTime()) / 86400000) + 1;
          if (totalDays > 1) {
            if (activeDateStr && activeDateStr >= ev.start && activeDateStr <= (ev.end || ev.start)) {
              const cObj = parseISODate(activeDateStr);
              if (cObj) {
                const idx = Math.round((cObj.getTime() - sObj.getTime()) / 86400000) + 1;
                dayProgress = '第 ' + idx + '/' + totalDays + ' 天';
              }
            } else {
              dayProgress = '共 ' + totalDays + ' 天';
            }
          }
        }
        const showSpan = showDateBadge || totalDays > 1;
        const peopleKeys = mapRwPeopleToKeys(ev.people);
        const knownKeys = mapRwPeopleToKeys(ev.known);
        const daySlots = (activeDateStr && Array.isArray(ev.timetable))
          ? ev.timetable.filter(function (sl) { return sl && sl.date === activeDateStr; })
          : [];
        const slotsHTML = daySlots.length
          ? '<div class="line-cal-rw-slots">' + daySlots.map(function (sl) {
              const t = (sl.from || sl.until) ? ((sl.from || '') + (sl.until ? '～' + sl.until : '')) : '';
              const whoTag = (Array.isArray(sl.people) && sl.people.length) ? ('（僅' + sl.people.join('、') + '）') : '';
              return '<div class="line-cal-rw-slot">' +
                (t ? '<span class="line-cal-rw-slot-time">' + esc(t) + '</span>' : '') +
                '<span class="line-cal-rw-slot-label">' + esc((sl.label || sl.short || '') + whoTag) + '</span>' +
              '</div>';
            }).join('') + '</div>'
          : '';
        return '<div class="line-cal-event-card is-rw">' +
          '<div class="line-cal-event-main">' +
            '<div class="line-cal-event-head">' +
              (showSpan ? '<span class="line-cal-event-date">' + esc(formatRwDateSpan(ev)) + '</span>' : '') +
              '<span class="line-cal-owner-badge is-rw">現實行程</span>' +
              renderOwnerBadgesHTML(peopleKeys) +
              '<span class="line-cal-event-title">' + esc(ev.kind || '行程') + '</span>' +
              (dayProgress ? '<span class="line-cal-day-pill">' + esc(dayProgress) + '</span>' : '') +
            '</div>' +
            (ev.text ? '<div class="line-cal-event-note">' + esc(ev.text) + '</div>' : '') +
            slotsHTML +
            '<div class="line-cal-event-tags">' +
              (knownKeys[0] === 'all'
                ? '<span class="line-cal-meta-label">現實同步・全員知情</span>'
                : '<span class="line-cal-meta-label">知情：</span>' + renderWhoKnowsTagsHTML(knownKeys)) +
            '</div>' +
          '</div>' +
        '</div>';
      }
      function renderRwNewsCardHTML(item, showDateBadge) {
        const peopleKeys = mapRwPeopleToKeys(item.people);
        const knownKeys = mapRwPeopleToKeys(item.known);
        const isFuture = Boolean(item.start && item.start > todayStr);
        const kwText = (Array.isArray(item.keywords) && item.keywords.length)
          ? '關鍵詞：' + item.keywords.join('、')
          : '';
        return '<div class="line-cal-event-card is-rw">' +
          '<div class="line-cal-event-main">' +
            '<div class="line-cal-event-head">' +
              (showDateBadge ? '<span class="line-cal-event-date">' + esc(formatRwDateSpan(item)) + '</span>' : '') +
              (item.from ? '<span class="line-cal-event-time">' + esc(item.from) + '</span>' : '') +
              '<span class="line-cal-owner-badge is-rw">現實動態</span>' +
              renderOwnerBadgesHTML(peopleKeys) +
              (isFuture ? '<span class="line-cal-day-pill">即將到來</span>' : '') +
            '</div>' +
            (item.text ? '<div class="line-cal-event-note">' + esc(item.text) + '</div>' : '') +
            '<div class="line-cal-event-tags">' +
              (knownKeys[0] === 'all'
                ? '<span class="line-cal-meta-label">現實同步・全員知情</span>'
                : '<span class="line-cal-meta-label">知情：</span>' + renderWhoKnowsTagsHTML(knownKeys)) +
              (kwText ? '<span class="line-cal-meta-label">' + esc(kwText) + '</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>';
      }
      function renderBirthdayCardHTML(bday, dateSpan) {
        const badgeCls = bday.isPlayer ? 'is-me' : whoTagClass(bday.ownerKey);
        return '<div class="line-cal-event-card is-bday">' +
          '<div class="line-cal-event-main">' +
            '<div class="line-cal-event-head">' +
              (dateSpan ? '<span class="line-cal-event-date">' + esc(dateSpan) + '</span>' : '') +
              '<span class="line-cal-owner-badge ' + esc(badgeCls) + '">' + esc(bday.name) + '</span>' +
              '<span class="line-cal-event-title">🎂 ' + esc(bday.title) + '</span>' +
            '</div>' +
            '<div class="line-cal-event-tags"><span class="line-cal-meta-label">每年固定・生日</span></div>' +
          '</div>' +
        '</div>';
      }
      const birthdayCardsHTML = selBirthdays.map(function (b) { return renderBirthdayCardHTML(b, ''); }).join('');
      const bandCardHTML = selBandAct
        ? '<div class="line-cal-event-card is-band">' +
            '<div class="line-cal-event-main">' +
              '<div class="line-cal-event-head">' +
                '<span class="line-cal-event-time">' + formatHourHM(selBandAct.start) + '–' + formatHourHM(selBandAct.end) + '</span>' +
                '<span class="line-cal-owner-badge is-band">五月天</span>' +
                '<span class="line-cal-event-title">' + esc(selBandAct.label) + '</span>' +
              '</div>' +
              '<div class="line-cal-event-tags"><span class="line-cal-meta-label">共同行程</span></div>' +
            '</div>' +
          '</div>'
        : '';

      function renderOwnerPickerHTML(selectedOwners) {
        const list = normalizeCalendarOwners(selectedOwners);
        const isAll = list.indexOf('all') >= 0;
        const opts = [
          { key: 'all', label: '全員', cls: 'is-all' },
          { key: 'me', label: '你', cls: 'is-me' }
        ].concat(MEMBER_IDS.map(function (id) {
          return { key: id, label: memberDisplayName(id), cls: whoTagClass(id) };
        }));
        return '<div class="line-mem-who-picker">' +
          '<span class="line-mem-who-label">誰的行程：</span>' +
          opts.map(function (opt) {
            const on = opt.key === 'all' ? isAll : (!isAll && list.indexOf(opt.key) >= 0);
            return '<button class="line-mem-who-opt ' + esc(opt.cls) + (on ? ' is-on' : '') + '" type="button" data-act="cal-set-owner" data-owner="' + esc(opt.key) + '">' + esc(opt.label) + '</button>';
          }).join('') +
        '</div>';
      }

      function renderOwnerBadgesHTML(rawOwners) {
        const list = normalizeCalendarOwners(rawOwners);
        return list.map(function (key) {
          if (key === 'all') return '<span class="line-cal-owner-badge is-all">全員</span>';
          if (key === 'me') return '<span class="line-cal-owner-badge is-me">你</span>';
          return '<span class="line-cal-owner-badge ' + esc(whoTagClass(key)) + '">' + esc(memberDisplayName(key)) + '</span>';
        }).join('');
      }

      function renderEventCardHTML(ev, showDateBadge, activeDateStr) {
        const r = getEventDateRange(ev);
        const span = formatEventDateSpan(ev);
        let dayProgress = '';
        if (r && r.totalDays > 1) {
          if (activeDateStr && activeDateStr >= r.startStr && activeDateStr <= r.endStr) {
            const curObj = parseISODate(activeDateStr);
            if (curObj) {
              const dayIdx = Math.round((curObj.getTime() - r.startMs) / 86400000) + 1;
              dayProgress = '第 ' + dayIdx + '/' + r.totalDays + ' 天';
            }
          } else {
            dayProgress = '共 ' + r.totalDays + ' 天';
          }
        }
        const showSpan = showDateBadge || (r && r.totalDays > 1);
        return '<div class="line-cal-event-card">' +
          '<div class="line-cal-event-main">' +
            '<div class="line-cal-event-head">' +
              (showSpan ? '<span class="line-cal-event-date">' + esc(span) + '</span>' : '') +
              (ev.time ? '<span class="line-cal-event-time">' + esc(ev.time) + '</span>' : '') +
              renderOwnerBadgesHTML(ev.owner) +
              '<span class="line-cal-event-title">' + esc(ev.title) + '</span>' +
              (dayProgress ? '<span class="line-cal-day-pill">' + esc(dayProgress) + '</span>' : '') +
            '</div>' +
            (ev.note ? '<div class="line-cal-event-note">' + esc(ev.note) + '</div>' : '') +
            '<div class="line-cal-event-tags">' +
              '<span class="line-cal-meta-label">知情：</span>' +
              renderWhoKnowsTagsHTML(ev.whoKnows) +
            '</div>' +
          '</div>' +
          '<div class="line-cal-event-actions">' +
            '<button class="line-cal-mini-btn" type="button" data-act="cal-edit" data-id="' + esc(ev.id) + '">編輯</button>' +
            '<button class="line-cal-mini-btn is-danger" type="button" data-act="cal-del" data-id="' + esc(ev.id) + '">刪除</button>' +
          '</div>' +
        '</div>';
      }

      const editCardHTML = ui.calEdit
        ? '<div class="line-mem-edit-card line-cal-edit-card">' +
            '<div class="line-cal-form-row">' +
              '<label class="line-cal-field"><span>開始日期</span><input class="line-cal-input" type="date" data-cal-edit="date" value="' + esc(ui.calEdit.date || selDate) + '"></label>' +
              '<label class="line-cal-field"><span>結束日期（多日才填）</span><input class="line-cal-input" type="date" data-cal-edit="endDate" value="' + esc(ui.calEdit.endDate || '') + '"></label>' +
            '</div>' +
            '<div class="line-cal-form-row">' +
              '<input class="line-cal-input line-cal-input--time" type="time" data-cal-edit="time" value="' + esc(ui.calEdit.time || '') + '" aria-label="時間（選填）">' +
              '<input class="line-cal-input" type="text" data-cal-edit="title" value="' + esc(ui.calEdit.title || '') + '" placeholder="行程名稱">' +
            '</div>' +
            '<input class="line-cal-input" type="text" data-cal-edit="note" value="' + esc(ui.calEdit.note || '') + '" placeholder="備註（選填）">' +
            renderOwnerPickerHTML(ui.calEdit.owner) +
            renderWhoKnowsPickerHTML(ui.calEdit.whoKnows) +
            '<div class="line-mem-edit-actions">' +
              '<button class="line-mem-edit-btn" type="button" data-act="cal-cancel">取消</button>' +
              '<button class="line-mem-edit-btn is-save" type="button" data-act="cal-save">儲存</button>' +
            '</div>' +
          '</div>'
        : '';

      const todayStart = startOfLocalDay(Date.now());
      const upcomingLimit = todayStart + 14 * 86400000;
      const pastCutoff = todayStart - 86400000;
      const upcomingEvents = getCalendarEvents().filter(function (ev) {
        const r = getEventDateRange(ev);
        if (!r) return false;
        return r.endMs >= todayStart && r.startMs <= upcomingLimit;
      });
      const upcomingBirthdays = [];
      for (let offset = 0; offset <= 14; offset++) {
        const d = new Date(todayStart + offset * 86400000);
        const bdays = getBirthdaysForDate(d);
        if (!bdays.length) continue;
        const span = (d.getMonth() + 1) + '/' + d.getDate() + '(' + SHORT_WEEKDAYS[d.getDay()] + ')';
        bdays.forEach(function (b) {
          upcomingBirthdays.push({ ts: d.getTime(), span: span, bday: b });
        });
      }
      const upcomingRwEvents = (rwApi && typeof rwApi.getEventsInRange === 'function')
        ? rwApi.getEventsInRange(todayStr, formatISODate(new Date(upcomingLimit)))
        : [];
      const upcomingRwNews = (rwApi && typeof rwApi.getNewsInRange === 'function')
        ? rwApi.getNewsInRange(todayStr, formatISODate(new Date(upcomingLimit)))
        : [];
      const upcomingTotalCount = upcomingEvents.length + upcomingBirthdays.length + upcomingRwEvents.length + upcomingRwNews.length;
      const pastCount = getCalendarEvents().filter(function (ev) {
        const r = getEventDateRange(ev);
        return r && r.endMs < pastCutoff;
      }).length;

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-from-calendar" aria-label="返回">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">行事曆</h1>' +
          '</div>' +
          '<div class="line-topbar-right">' +
            '<button class="line-theme-pill" type="button" data-act="cal-add">＋ 新增</button>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll line-cal-scroll">' +
          '<section class="line-cal-card">' +
            '<div class="line-cal-month-bar">' +
              '<button class="line-cal-nav-btn" type="button" data-act="cal-prev-month" aria-label="上個月">‹</button>' +
              '<div class="line-cal-month-title">' + year + ' 年 ' + (month + 1) + ' 月</div>' +
              '<div class="line-cal-month-right">' +
                '<button class="line-cal-today-btn" type="button" data-act="cal-today">今天</button>' +
                '<button class="line-cal-nav-btn" type="button" data-act="cal-next-month" aria-label="下個月">›</button>' +
              '</div>' +
            '</div>' +
            '<div class="line-cal-weekdays">' +
              '<span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>' +
            '</div>' +
            '<div class="line-cal-grid">' + cellsHTML.join('') + '</div>' +
          '</section>' +
          editCardHTML +
          '<section class="line-cal-section">' +
            '<div class="line-cal-sec-head">' +
              '<span class="line-cal-sec-title">' + esc(selDateLabel) + '</span>' +
              '<span class="line-cal-sec-count">' + (dayEvents.length + selBirthdays.length + selRwEvents.length + selRwNews.length + (selBandAct ? 1 : 0)) + ' 筆紀錄</span>' +
            '</div>' +
            ((dayEvents.length || selBirthdays.length || selRwEvents.length || selRwNews.length || selBandAct)
              ? '<div class="line-cal-event-list">' +
                  birthdayCardsHTML +
                  selRwEvents.map(function (ev) { return renderRwEventCardHTML(ev, false, selDate); }).join('') +
                  selRwNews.map(function (it) { return renderRwNewsCardHTML(it, false); }).join('') +
                  dayEvents.map(function (ev) { return renderEventCardHTML(ev, false, selDate); }).join('') +
                  bandCardHTML +
                '</div>'
              : '<div class="line-cal-empty">當日無紀錄</div>') +
          '</section>' +
          '<section class="line-cal-section">' +
            '<div class="line-cal-sec-head">' +
              '<span class="line-cal-sec-title">接下來 14 天</span>' +
              '<span class="line-cal-sec-count">' + upcomingTotalCount + ' 筆</span>' +
            '</div>' +
            (upcomingTotalCount
              ? '<div class="line-cal-event-list">' +
                  upcomingBirthdays.map(function (item) { return renderBirthdayCardHTML(item.bday, item.span); }).join('') +
                  upcomingRwEvents.map(function (ev) { return renderRwEventCardHTML(ev, true, ''); }).join('') +
                  upcomingRwNews.map(function (it) { return renderRwNewsCardHTML(it, true); }).join('') +
                  upcomingEvents.map(function (ev) { return renderEventCardHTML(ev, true); }).join('') +
                '</div>'
              : '<div class="line-cal-empty">近期無行程</div>') +
          '</section>' +
          (pastCount > 0
            ? '<div class="line-cal-footer">' +
                '<button class="line-cal-clear-btn" type="button" data-act="cal-clear-past">清除過期行程（' + pastCount + '）</button>' +
              '</div>'
            : '') +
        '</div>' +
      '</main>';
    }


    function renderChatSavesPage() {
      const sv = getChatSavesState();
      const saves = Array.isArray(sv.saves) ? sv.saves : [];
      const busyAttr = ui.savesBusy ? ' disabled' : '';
      const mode = ui.savesMode || '';
      const formHTML = (mode === 'duplicate' || mode === 'blank')
        ? '<div class="line-saves-form">' +
            '<div class="line-saves-form-title">' + (mode === 'duplicate' ? '另存目前進度（建立備份）' : '開一條全新空白線') + '</div>' +
            '<div class="line-pd-hint">' + (mode === 'duplicate'
              ? '把目前所有對話、記憶、行事曆與關係完整複製成一份新存檔，方便隨時回頭。'
              : '會先自動保存目前進度，再開一條全新乾淨的聊天世界線；不影響原本存檔。') + '</div>' +
            '<input class="line-saves-input" type="text" maxlength="32" data-chat-save-name="1" value="' + esc(ui.savesDraftName || '') + '" placeholder="輸入存檔名稱（例如：阿信交往線）" />' +
            (mode === 'blank' && saves.length >= 1
              ? '<label class="line-saves-check-row">' +
                  '<input type="checkbox" data-chat-save-blank-carry="1"' + (ui.savesBlankCarry ? ' checked' : '') + ' />' +
                  '<span>建立後從其他存檔匯入玩家設定</span>' +
                '</label>'
              : '') +
            '<div class="line-saves-form-actions">' +
              '<button class="line-settings-reset-btn" type="button" data-act="cancel-save-form"' + busyAttr + '>取消</button>' +
              '<button class="line-saves-primary-btn" type="button" data-act="' + (mode === 'duplicate' ? 'confirm-save-duplicate' : 'confirm-save-blank') + '"' + busyAttr + '>' + (mode === 'duplicate' ? '確定另存' : '建立並切換') + '</button>' +
            '</div>' +
          '</div>'
        : '';

      const plusSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
      const clockSvg = '<svg class="line-saves-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>';
      const loadSvg = '<svg class="line-saves-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><polyline points="21 3 21 8 16 8"/></svg>';
      const copySvg = '<svg class="line-saves-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
      const exportSvg = '<svg class="line-saves-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
      const dotsSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
      const chevronSvg = '<svg class="line-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

      function renderSaveEntry(item, isActive) {
        const isRenaming = ui.savesRenameId === item.id;
        const isDeleting = ui.savesDeleteId === item.id;
        const isMenuOpen = ui.savesMenuId === item.id;
        const isSwitchingPrompt = ui.savesSwitchPrompt && ui.savesSwitchPrompt.id === item.id;
        const updatedText = formatSaveTimestamp(item.updatedAt);
        const canDelete = saves.length > 1;
        const moreMenuHTML = (!isRenaming && !isDeleting && !isSwitchingPrompt)
          ? '<div class="line-mem-more-wrap">' +
              '<button class="line-mem-more-btn" type="button" data-act="toggle-save-menu" data-id="' + esc(item.id) + '" aria-label="更多操作" aria-expanded="' + (isMenuOpen ? 'true' : 'false') + '"' + busyAttr + '>' + dotsSvg + '</button>' +
              (isMenuOpen
                ? '<div class="line-mem-popover" role="menu">' +
                    '<button class="line-mem-pop-btn" type="button" role="menuitem" data-act="start-rename-chat-save" data-id="' + esc(item.id) + '"' + busyAttr + '>改名</button>' +
                    (canDelete
                      ? '<button class="line-mem-pop-btn is-danger" type="button" role="menuitem" data-act="ask-delete-chat-save" data-id="' + esc(item.id) + '"' + busyAttr + '>刪除</button>'
                      : '') +
                  '</div>'
                : '') +
            '</div>'
          : '';

        return '<div class="line-saves-entry' + (isActive ? ' is-active' : '') + (isMenuOpen ? ' is-menu-open' : '') + '">' +
          (isRenaming
            ? '<div class="line-saves-rename-box">' +
                '<input class="line-saves-input" type="text" maxlength="32" data-chat-save-rename="1" value="' + esc(ui.savesRenameText || '') + '" placeholder="輸入新名稱" />' +
                '<div class="line-saves-form-actions">' +
                  '<button class="line-saves-chip" type="button" data-act="cancel-rename-chat-save"' + busyAttr + '>取消</button>' +
                  '<button class="line-saves-chip line-saves-chip--primary" type="button" data-act="confirm-rename-chat-save" data-id="' + esc(item.id) + '"' + busyAttr + '>儲存名稱</button>' +
                '</div>' +
              '</div>'
            : '<div class="line-saves-card-head">' +
                '<div class="line-saves-entry-top">' +
                  (isActive
                    ? '<div class="line-saves-entry-meta">' +
                        '<span class="line-saves-active-pill">使用中</span>' +
                        (updatedText ? '<span class="line-saves-card-time">' + clockSvg + esc(updatedText) + '</span>' : '') +
                      '</div>'
                    : '<div class="line-saves-card-name">' + esc(item.name) + '</div>') +
                  moreMenuHTML +
                '</div>' +
                (isActive ? '<div class="line-saves-card-name">' + esc(item.name) + '</div>' : '') +
                (item.summaryText ? '<div class="line-saves-card-summary">' + esc(item.summaryText) + '</div>' : '') +
                (!isActive && updatedText ? '<div class="line-saves-card-time">' + clockSvg + esc(updatedText) + '</div>' : '') +
              '</div>') +
          (!isRenaming && !isDeleting && !isSwitchingPrompt
            ? '<div class="line-saves-row-actions">' +
                (isActive
                  ? '<button class="line-saves-chip" type="button" data-act="open-save-duplicate"' + busyAttr + '>' + copySvg + '另存備份</button>'
                  : '<button class="line-saves-chip line-saves-chip--primary" type="button" data-act="switch-chat-save" data-id="' + esc(item.id) + '"' + busyAttr + '>' + loadSvg + '讀取</button>') +
                '<button class="line-saves-chip" type="button" data-act="export-chat-save" data-id="' + esc(item.id) + '"' + busyAttr + '>' + exportSvg + '匯出</button>' +
              '</div>'
            : '') +
          (isSwitchingPrompt
            ? '<div class="line-saves-switch-prompt">' +
                '<div class="line-settings-reset-text">這份存檔已經約 ' + esc(String(ui.savesSwitchPrompt.days || 1)) + ' 天沒聊了，切回去要怎麼接續？</div>' +
                '<div class="line-pd-hint">選「自然接續」不會改動任何舊日期，只會讓成員當作平常一直有保持聯絡、之前那幾天的事都聊過了，直接順著你的話往下聊。</div>' +
                '<div class="line-saves-switch-actions">' +
                  '<button class="line-saves-chip line-saves-chip--primary" type="button" data-act="confirm-switch-chat-save" data-id="' + esc(item.id) + '" data-mode="seamless"' + busyAttr + '>當成平常有在聯絡（自然接續）</button>' +
                  '<button class="line-saves-chip" type="button" data-act="confirm-switch-chat-save" data-id="' + esc(item.id) + '" data-mode="realtime"' + busyAttr + '>照現實時間讀取</button>' +
                  '<button class="line-saves-chip" type="button" data-act="cancel-switch-chat-save"' + busyAttr + '>取消</button>' +
                '</div>' +
              '</div>'
            : '') +
          (isDeleting
            ? '<div class="line-saves-delete-confirm">' +
                '<div class="line-settings-reset-text">確定要刪除「' + esc(item.name) + '」嗎？這條世界線的對話、記憶及本機自動備份都會一起刪除，無法復原。</div>' +
                '<div class="line-settings-reset-actions">' +
                  '<button class="line-saves-chip" type="button" data-act="cancel-delete-chat-save"' + busyAttr + '>取消</button>' +
                  '<button class="line-saves-btn line-saves-btn--danger" type="button" data-act="confirm-delete-chat-save" data-id="' + esc(item.id) + '"' + busyAttr + '>確定刪除</button>' +
                '</div>' +
              '</div>'
            : '') +
        '</div>';
      }

      const activeSave = saves.find(function (s) { return s && s.id === sv.activeId; }) || saves[0] || null;
      const otherSaves = saves.filter(function (s) { return s && (!activeSave || s.id !== activeSave.id); });
      const activeMenuOpen = Boolean(activeSave && ui.savesMenuId === activeSave.id);
      const otherMenuOpen = otherSaves.some(function (s) { return ui.savesMenuId === s.id; });

      const listHTML = !sv.ready
        ? '<div class="line-cal-empty">正在讀取聊天存檔…</div>'
        : (activeSave
          ? '<section class="line-settings-group' + (activeMenuOpen ? ' is-menu-open' : '') + '">' +
              '<div class="line-settings-group-head"><span>目前使用中</span></div>' +
              '<div class="line-settings-card line-saves-group-card">' +
                renderSaveEntry(activeSave, true) +
              '</div>' +
            '</section>' +
            (otherSaves.length
              ? '<section class="line-settings-group' + (otherMenuOpen ? ' is-menu-open' : '') + '">' +
                  '<div class="line-settings-group-head"><span>其他存檔</span><span class="line-settings-group-note">共 ' + otherSaves.length + ' 份</span></div>' +
                  '<div class="line-settings-card line-saves-group-card">' +
                    otherSaves.map(function (item) { return renderSaveEntry(item, false); }).join('') +
                  '</div>' +
                '</section>'
              : '')
          : '<div class="line-cal-empty">目前沒有聊天存檔</div>');

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-profile-menu" aria-label="返回選單">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">聊天存檔</h1>' +
          '</div>' +
          '<div class="line-topbar-right">' +
            '<button class="line-mem-top-btn line-saves-top-new" type="button" data-act="open-save-blank"' + busyAttr + '>' + plusSvg + '<span>開新線</span></button>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll line-saves-page">' +
          (ui.savesNotice ? '<div class="line-saves-notice" role="status">' + esc(ui.savesNotice) + '</div>' : '') +
          formHTML +
          listHTML +
          '<section class="line-settings-group">' +
            '<div class="line-settings-group-head"><span>更多操作</span></div>' +
            '<div class="line-settings-card">' +
              (saves.length > 1
                ? '<button class="line-settings-profile-row" type="button" data-act="open-save-carry" data-from="chat-saves"' + busyAttr + '>' +
                    '<span class="line-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M16 11h6"/></svg></span>' +
                    '<span class="line-settings-profile-body">' +
                      '<span class="line-settings-profile-title">從其他存檔帶入設定</span>' +
                      '<span class="line-settings-profile-sub">帶入個人檔案或關於你的記憶</span>' +
                    '</span>' +
                    chevronSvg +
                  '</button>'
                : '') +
              '<button class="line-settings-profile-row" type="button" data-act="chat-backups"' + busyAttr + '>' +
                '<span class="line-settings-icon" aria-hidden="true">' + copySvg + '</span>' +
                '<span class="line-settings-profile-body"><span class="line-settings-profile-title">本機自動備份</span>' +
                  '<span class="line-settings-profile-sub">查看、匯出或還原各世界線的備份</span></span>' + chevronSvg +
              '</button>' +
              '<button class="line-settings-profile-row" type="button" data-act="import-chat-save"' + busyAttr + '>' +
                '<span class="line-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></span>' +
                '<span class="line-settings-profile-body">' +
                  '<span class="line-settings-profile-title">匯入存檔（JSON）</span>' +
                  '<span class="line-settings-profile-sub">從備份檔案新增一條世界線</span>' +
                '</span>' +
                chevronSvg +
              '</button>' +
            '</div>' +
            '<input type="file" id="chat-save-import-file" accept=".json,application/json" hidden />' +
          '</section>' +
          '<div class="line-pd-hint line-saves-intro">切換前會自動保存目前進度；API 與外觀為全存檔共用。</div>' +
        '</div>' +
      '</main>';
    }


    function renderChatSaveCarryPage() {
      const sv = getChatSavesState();
      const otherSaves = (Array.isArray(sv.saves) ? sv.saves : []).filter(function (s) {
        return s && s.id !== sv.activeId;
      });
      const carry = ui.carryState || {
        loading: false,
        sourceId: '',
        sourceName: '',
        profile: null,
        includeProfile: false,
        aboutItems: [],
        selectedIds: {},
        whoMode: 'keep'
      };
      const busyAttr = (ui.savesBusy || carry.loading) ? ' disabled' : '';
      const srcProf = carry.profile || {};
      const profPreviewParts = [];
      if (String(srcProf.name || '').trim()) profPreviewParts.push('名字：' + String(srcProf.name).trim());
      if (String(srcProf.birthday || '').trim()) profPreviewParts.push('生日：' + String(srcProf.birthday).trim());
      if (String(srcProf.age || '').trim()) profPreviewParts.push('年齡：' + String(srcProf.age).trim());
      if (String(srcProf.job || '').trim()) profPreviewParts.push('職業：' + String(srcProf.job).trim());
      if (String(srcProf.bio || '').trim()) profPreviewParts.push('簡介：' + String(srcProf.bio).trim().slice(0, 40) + (String(srcProf.bio).trim().length > 40 ? '…' : ''));
      if (String(srcProf.avatar || '').trim()) profPreviewParts.push('已設定頭像');
      const hasProfileContent = profPreviewParts.length > 0;

      const curAboutSet = new Set(
        (getSharedMemoryList('aboutYou') || []).map(function (it) {
          return String((it && it.text) || '').trim();
        }).filter(Boolean)
      );
      const aboutItems = Array.isArray(carry.aboutItems) ? carry.aboutItems : [];
      const selectedMap = carry.selectedIds || {};
      const selectedCount = aboutItems.filter(function (it) { return Boolean(selectedMap[it.id]); }).length;
      const canConfirm = Boolean((carry.includeProfile && hasProfileContent) || selectedCount > 0);

      return '<main class="main chat-page line-chat-shell line-chat-shell--profile" id="chat-main">' +
        '<header class="line-topbar line-topbar--room">' +
          '<div class="line-topbar-left">' +
            '<button class="line-room-back" type="button" data-act="back-from-carry" aria-label="返回">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
            '</button>' +
            '<h1 class="line-room-title">從其他存檔帶入</h1>' +
          '</div>' +
        '</header>' +
        '<div class="line-profile-scroll line-saves-page">' +
          '<div class="line-pd-hint line-saves-intro">只會把勾選的個人檔案與「關於你」舊知識複製進目前存檔「' + esc(sv.activeName || '主世界線') + '」，完全不會改動原本存檔，也不會帶入別條線的對話或共同回憶。</div>' +
          (!otherSaves.length
            ? '<div class="line-cal-empty">目前沒有其他可帶入的存檔</div>'
            : '<div class="line-saves-card">' +
                '<div class="line-pd-label">選擇來源存檔</div>' +
                '<div class="line-rel-pills">' +
                  otherSaves.map(function (s) {
                    const on = s.id === carry.sourceId;
                    return '<button class="line-rel-pill' + (on ? ' is-on' : '') + '" type="button" data-act="select-carry-source" data-id="' + esc(s.id) + '"' + busyAttr + '>' + esc(s.name) + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              (carry.loading
                ? '<div class="line-cal-empty">正在讀取來源存檔內容…</div>'
                : '<div class="line-saves-card">' +
                    '<div class="line-saves-sec-head">' +
                      '<span class="line-saves-form-title">1. 基本個人檔案</span>' +
                    '</div>' +
                    (hasProfileContent
                      ? '<label class="line-saves-check-row line-saves-check-row--box">' +
                          '<input type="checkbox" data-act="toggle-carry-profile"' + (carry.includeProfile ? ' checked' : '') + busyAttr + ' />' +
                          '<span class="line-saves-check-body">' +
                            '<span class="line-saves-check-main">帶入「' + esc(carry.sourceName || '') + '」的基本個人檔案</span>' +
                            '<span class="line-pd-hint">' + esc(profPreviewParts.join(' ・ ')) + '</span>' +
                          '</span>' +
                        '</label>'
                      : '<div class="line-pd-hint">來源存檔尚未填寫個人檔案。</div>') +
                  '</div>' +
                  '<div class="line-saves-card">' +
                    '<div class="line-saves-sec-head">' +
                      '<span class="line-saves-form-title">2. 「關於你」舊知識（已選 ' + selectedCount + ' / ' + aboutItems.length + ' 條）</span>' +
                      (aboutItems.length
                        ? '<div class="line-saves-mini-btns">' +
                            '<button class="line-mem-top-btn" type="button" data-act="carry-select-all"' + busyAttr + '>全選</button>' +
                            '<button class="line-mem-top-btn" type="button" data-act="carry-select-none"' + busyAttr + '>全不選</button>' +
                          '</div>'
                        : '') +
                    '</div>' +
                    (aboutItems.length
                      ? '<div class="line-saves-carry-list">' +
                          aboutItems.map(function (it) {
                            const checked = Boolean(selectedMap[it.id]);
                            const exists = curAboutSet.has(String(it.text || '').trim());
                            return '<label class="line-saves-check-row line-saves-check-row--box' + (checked ? ' is-checked' : '') + '">' +
                              '<input type="checkbox" data-act="toggle-carry-about" data-id="' + esc(it.id) + '"' + (checked ? ' checked' : '') + busyAttr + ' />' +
                              '<span class="line-saves-check-body">' +
                                '<span class="line-saves-check-main">' + esc(it.text) + (exists ? ' <span class="line-api-pick-tag">目前已有</span>' : '') + '</span>' +
                                renderWhoKnowsTagsHTML(it.whoKnows) +
                              '</span>' +
                            '</label>';
                          }).join('') +
                        '</div>' +
                        '<div class="line-saves-who-row">' +
                          '<span class="line-pd-hint">帶入後的「誰知道」：</span>' +
                          '<div class="line-rel-pills">' +
                            '<button class="line-rel-pill' + (carry.whoMode !== 'all' ? ' is-on' : '') + '" type="button" data-act="set-carry-who-mode" data-val="keep">保留原本設定</button>' +
                            '<button class="line-rel-pill' + (carry.whoMode === 'all' ? ' is-on' : '') + '" type="button" data-act="set-carry-who-mode" data-val="all">改為全員知道</button>' +
                          '</div>' +
                        '</div>'
                      : '<div class="line-pd-hint">來源存檔裡還沒有「關於你」的記憶條目。</div>') +
                  '</div>' +
                  '<div class="line-saves-carry-footer">' +
                    '<button class="line-saves-action-btn line-saves-action-btn--primary" type="button" data-act="confirm-carry-from-save"' + (canConfirm && !ui.savesBusy ? '' : ' disabled') + '>確認帶入目前存檔</button>' +
                  '</div>')) +
        '</div>' +
      '</main>';
    }


    return {
      whoTagClass,
      renderWhoKnowsTagsHTML,
      renderWhoKnowsPickerHTML,
      memoryScopeBadge,
      renderRoomMemoryPage,
      renderAllMemoryPage,
      isUsableAvatarSrc,
      playerAvatarHTML,
      renderProfileMenuPage,
      renderProactiveDmPage,
      renderProfileDetailPage,
      renderVoiceSettingsPage,
      renderCalendarPage,
      renderChatSavesPage,
      renderChatSaveCarryPage
    };
  }

  return { create };
})();
