/* 五位成員的本體欄位。玩家與劇本配角沿用各自的表單。 */
window.MaydayMemberProfile = (function () {
  const fields = [
    { key: 'personality', label: '核心性格', placeholder: '性格、價值觀、在意的事與底線…' },
    { key: 'speech', label: '說話方式', placeholder: '話多或話少、口頭禪、語氣與用字…' },
    { key: 'reactions', label: '人際反應', placeholder: '如何關心人、面對衝突、和熟人相處…' },
    { key: 'habits', label: '生活習慣', placeholder: '作息、飲食偏好、興趣、討厭的事…' },
    { key: 'background', label: '個人背景', placeholder: '職業、經歷、目前生活重心…' },
    { key: 'appearance', label: '外貌與氣質', scope: 'story', placeholder: '長相、身形、穿搭風格、第一印象…' },
    { key: 'gestures', label: '動作與神態', scope: 'story', placeholder: '表情、眼神、緊張時的小動作…' },
    { key: 'messageStyle', label: '打字習慣', storyLabel: '打字習慣（僅限手機私訊與群聊）', placeholder: '訊息長度、分句、標點、表情符號、私訊與群聊的語氣…' },
    // 沿用舊版獨立聊天的欄位，讓玩家原本的私訊設定繼續只在聊天室使用。
    { key: 'typing', label: '聊天互動', scope: 'chat', placeholder: '主動找人、等回覆、親疏變化、結束話題、群聊時怎麼接話…' }
  ];
  const story = fields.filter(f => f.scope !== 'chat');
  const chat = fields.filter(f => f.scope !== 'story');

  // 舊卡的自訂原文留在原欄，缺少的新欄先留白。刻意清空的欄位也要保留。
  function select(profile, defaults, list) {
    const result = {};
    for (const { key } of list) {
      const value = profile?.[key] ?? (key === 'background' ? defaults?.background : '');
      result[key] = typeof value === 'string' ? value : '';
    }
    return result;
  }
  // 尚在撰寫的個人書暫不供主線、私訊或群聊使用。保留角色卡與玩家編輯資料。
  function isBookAvailable(book) {
    return !!book && !/^wb_(masa|ming|stone)_(char|romance)$/.test(book.id);
  }
  // 舊版阿信角色書各有兩條共用 102、103。先拆開，避免同步開關或聊天補條目時互相覆蓋。
  function migrateAshinLoreIds(book) {
    if (!book || book.id !== 'wb_ashin_char' || !Array.isArray(book.entries)) return false;
    const entries = book.entries;
    let changed = false;
    function move(oldId, newId, title, order, keepTitle, keepOrder) {
      if (entries.some(e => e && e.id === newId)) return;
      const pair = entries.filter(e => e && e.id === oldId);
      const other = pair.find(e => e.title === keepTitle) || pair.find(e => e.order === keepOrder);
      // 兩條都改過名稱和順序值時，沿用舊版資料的先後次序。
      const target = pair.find(e => e.title === title) ||
        pair.find(e => e.order === order && e.title !== keepTitle) ||
        (pair.length === 2 && pair.find(e => e !== other));
      if (target) {
        target.id = newId;
        changed = true;
      }
    }
    move('be_102', 'be_127', '「我不發呆的，我要想事情」', 974, '活網與長文', 1110);
    move('be_103', 'be_128', '寫詞習慣｜報喜不報憂', 976, '對粉絲', 1120);
    return changed;
  }
  return { fields, story, chat, select, isBookAvailable, migrateAshinLoreIds };
})();
