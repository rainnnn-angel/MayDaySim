// 僅限台灣時間 2027 元旦。網頁和雲端共用同一份文案、分句與時刻。
globalThis.MaydayNewYear = (() => {
  const start = Date.parse('2027-01-01T00:00:00+08:00');
  const end = start + 3 * 86400000;
  const prefix = 'ny2027-';
  const scripts = {
    char_ashin: [
      ['新年快樂啊！！🥳', '今年也要常常傳一些有的沒的給我看'],
      ['新年快樂啊～～', '今年也要繼續一起講幹話喔😆'],
      ['新年快樂：）', '剛剛在想', '你現在在幹嘛🫣'],
      ['@ 新年快樂！❤️', '好想抱妳一下喔🥺', '（一下就好嗎）']
    ],
    char_monster: [
      ['新年快樂啦！！ 身體顧好啊'],
      ['新年快樂啦！！', '今年也一起多玩點有的沒的哈哈'],
      ['新年快樂啦！', '本來想說等忙完再傳', '啊我就想現在跟你講啊'],
      ['新年快樂啦@', '平常好像很少跟你講', '我真的很愛你']
    ],
    char_stone: [
      ['新年快樂。祝你今年有很多時間，做自己喜歡的事。'],
      ['新年快樂！', '今年要是又想到什麼瘋狂的事，記得跟我說。', '我應該會贊成。'],
      ['新年快樂。', '剛剛倒數的時候，我在想你。', '後來想想，這句也可以讓你知道。'],
      ['新年快樂，@。', '又可以跟你一起過一年了。', '真好。']
    ],
    char_masa: [
      ['新年快樂！！', '今年也要聽很多好聽的歌', '然後做自己喜歡的事'],
      ['新年快樂！！', '本來想祝你今年心想事成', '後來想想還是先問一下', '你最近在想什麼'],
      ['新年快樂', '是說我剛剛本來打了滿長一串的', '刪到最後只剩新年快樂', '好像反而比較緊張'],
      ['@新年快樂', '是說新年快樂這四個字我自己看了半天', '怎麼前面加個@我就那麼開心']
    ],
    char_ming: [
      ['新年快樂呀！', '祝你今年身體健康，做什麼都順順利利的喔！', '還有，放假的時候就好好休息，這個也很重要'],
      ['新年快樂喔！', '今年也要健健康康的，有空多傳個訊息來呀'],
      ['新年快樂呀！', '本來想早一點傳給你的', '又覺得還是要等十二點'],
      ['@新年快樂！', '還有一句忘了打', '我愛你呀']
    ]
  };
  const ranges = {
    char_ashin: [[60,360],[0,0],[0,0]], char_monster: [[120,480],[0,180],[0,120]],
    char_stone: [[120,600],[60,300],[0,180]], char_masa: [[60,480],[60,240],[0,180]],
    char_ming: [[60,360],[0,30],[0,30]]
  };
  const ids = Object.keys(scripts);
  const relations = ['好朋友','損友','曖昧中','交往中'];
  function clean(input) {
    return Object.fromEntries(ids.map(id => {
      const r = input?.[id];
      const relation = relations.includes(r?.relation) ? r.relation : relations[0];
      const nickname = relation === '交往中' && typeof r?.nickname === 'string'
        ? r.nickname.trim().replace(/[\r\n]/g, ' ').slice(0, 40) : '';
      return [id, { relation, nickname, movie: ['watching','done'].includes(r?.movie) ? r.movie : '',
        countdown: r?.countdown === true, greeted: r?.greeted === true }];
    }));
  }
  function lines(id, r, info) {
    const a = scripts[id][r].slice();
    const nick = info.nickname;
    if (r === 3 && !nick) {
      if (id === 'char_stone') a[0] = '新年快樂。';
      if (id === 'char_masa') a.splice(1, 2, '是說光是想到今年也有你我就滿開心的');
    }
    if (id === 'char_ashin' && r === 2 && info.countdown && info.movie)
      return ['新年快樂！！','今天算不算有一起跨年啊','我覺得算🫣'];
    if (info.movie === 'done') {
      if (id === 'char_ashin' && r === 1) a.push('欸 好看嗎？');
      if (id === 'char_monster' && r === 1) a.push('欸 看完覺得怎樣？');
      if (id === 'char_masa' && r === 0) a.push('是說 電影好看嗎？');
    } else if (info.movie === 'watching') {
      if (id === 'char_ashin' && r === 3) a.push('看完電影跟我說喔 換本人陪妳：）');
      if (id === 'char_monster' && r === 2) a[1] = '本來想說等你看完再傳';
      if (id === 'char_monster' && r === 3) a.push('看完再回我就好啦');
      if (id === 'char_stone' && r === 2) a.push('你慢慢看，晚點聊。');
      if (id === 'char_masa' && r === 2) a.push('你先看電影 我剛好可以緊張久一點');
      if (id === 'char_ming' && r === 2) a.push('你慢慢看，散場再回就好喔');
      if (id === 'char_ming' && r === 3) a.push('散場回到家跟我說一聲喔');
    }
    return a.map(t => t.replace('@', () => nick).trim());
  }
  // 用世界線編號分散秒數。重開、離線與雲端排程都得到同一時間。
  function plan(saveId, input) {
    const profiles = clean(input);
    return ids.map(roomId => {
      const info = profiles[roomId];
      const r = relations.indexOf(info.relation);
      const [lo, hi] = ranges[roomId][Math.max(0, r-1)];
      let seed = 17;
      for (const ch of roomId + '/' + saveId) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
      const ts = start + 1000 * (lo + seed % (hi - lo + 1));
      let at = ts;
      const bubbles = lines(roomId, r, info).map((text, i) => {
        if (i) at += 1000 * (i === 1 && r > 1 ? 8 : 3 + ((seed >>> (i*3)) % 4));
        return { text, ts: at };
      });
      return { id: prefix + roomId, roomId, saveId, ts, bubbles, proactive:false, fromCallback:false };
    }).sort((a,b) => a.ts - b.ts);
  }
  return {start, end, prefix, ids, plan, clean};
})();
