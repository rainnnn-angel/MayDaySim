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
  return { fields, story, chat, select };
})();
