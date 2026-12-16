// 主動私訊的試玩數值。這裡只算意願與機率，不讀寫存檔，也不呼叫 AI。
window.MaydayInitiative = (function () {
  const minute = 60000;
  const interval = 10 * minute;
  const base = { char_ashin: 15, char_monster: 20, char_stone: 10, char_masa: 20, char_ming: 15 };
  const relationships = new Map([['好朋友', 5], ['損友', 10], ['曖昧中', 20], ['交往中', 30]]);

  function activityPoints(live) {
    const label = live.label || '';
    if (/錄音|練團|彩排/.test(label)) return -20;
    if (/開會|會議/.test(label) || live.state === 'busy') return -15;
    if (/滑手機|放空|無聊|收工/.test(label)) return 20;
    if (/吃飯|聚餐|早餐|午餐|晚餐|宵夜/.test(label)) return 10;
    if (live.bandActivity) return -10;
    if (live.state === 'winding_down' || live.rhythm?.state === 'waking') return 10;
    if (live.category === 'work' || /打電動|寫詞/.test(label)) return -5;
    return live.category === 'moment' || live.state === 'fun' ? 5 : 0;
  }

  function gapPoints(minutes) {
    if (minutes === null) return 0;
    if (minutes < 30) return -20;
    if (minutes < 60) return -10;
    if (minutes < 180) return 5;
    if (minutes < 360) return 10;
    if (minutes < 720) return 15;
    return minutes < 1440 ? 20 : 25;
  }

  function evaluate({ id, relation, live, lastContact, unansweredAt, blocked, now, preference = 1 }) {
    const minutes = lastContact ? (now - lastContact) / minute : null;
    if (!blocked && (live.state === 'sleeping' || live.rhythm?.state === 'sleeping')) blocked = '休息中';
    if (!blocked && minutes !== null && minutes < 10) blocked = '剛聊過';
    if (!blocked && unansweredAt && now - unansweredAt < 1440 * minute) blocked = '等你回覆';
    const points = {
      個性: base[id], 關係: relationships.get(relation) ?? 5,
      活動: activityPoints(live), 間隔: gapPoints(minutes)
    };
    const score = Math.max(0, Object.values(points).reduce((sum, n) => sum + n, 0));
    const factor = unansweredAt ? 0.25 : 1;
    const chance = blocked ? 0 : Math.min(1, score / 1500 * factor * preference);
    return { id, points, score, factor, chance, blocked, label: live.label };
  }

  function draw(rows, random = Math.random) {
    // 每人各抽一次。只有同時想開口時，才隨機決定這輪由誰傳。
    const hits = rows.filter(row => row.chance > 0 && random() < row.chance);
    const winner = hits.length > 1 ? hits[Math.floor(random() * hits.length)] : hits[0];
    return { hits, winner };
  }

  function nextAllowed(attempts, now) {
    const recent = attempts.filter(t => t > now - 60 * minute);
    if (!recent.length) return now;
    return Math.max(now, recent[recent.length - 1] + interval,
      recent.length >= 2 ? recent[recent.length - 2] + 60 * minute : now);
  }

  return { interval, evaluate, draw, nextAllowed };
})();
