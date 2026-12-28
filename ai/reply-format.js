/* 辨識 AI 回話的正文、視角、選項與角色資料 */
(window.MaydayFeatures ||= {}).replyFormat = function (appContext) {

/* 從尚未收完的串流原文中安全抽出「已寫出的正文與視角」，避免露出半截 XML 標籤或 <plan>/<meta> */
function extractStreamView(raw) {
  let text = String(raw || '');
  text = text.replace(/[＜﹤]/g, '<').replace(/[＞﹥]/g, '>');
  text = text.replace(/^\s*```(?:xml)?\s*\r?\n/i, '');
  text = stripTagBlocks(text, 'cast_adapt');
  const stillInPlan = /<plan(?:\s[^>]*)?>/i.test(text) && !/<\/plan>/i.test(text) && !/<\s*(?:meta|narrative)\b/i.test(text);
  text = extractPlanBlock(text).text;
  const choiceSection = extractStoryChoices(text);
  text = choiceSection.rest;

  let narrativeText = '';
  let narrativeClosed = false;
  const narOpen = /<narrative(?:\s[^>]*)?>/i.exec(text);
  if (narOpen) {
    let body = text.slice(narOpen.index + narOpen[0].length);
    const narClose = /<\/narrative>/i.exec(body);
    if (narClose) {
      body = body.slice(0, narClose.index);
      narrativeClosed = true;
    } else {
      const nextTop = /<\s*(?:pov|choices|now|char_now|meta|plan|cast_adapt)\b/i.exec(body);
      if (nextTop) {
        body = body.slice(0, nextTop.index);
        narrativeClosed = true;
      }
    }
    body = body.replace(/<[^>]*$/, '');
    const openChats = (body.match(/<chat\b[^>]*>/gi) || []).length;
    const closeChats = (body.match(/<\/chat>/gi) || []).length;
    if (openChats > closeChats) body += '</chat>';
    const openPosts = (body.match(/<post\b[^>]*>/gi) || []).length;
    const closePosts = (body.match(/<\/post>/gi) || []).length;
    if (openPosts > closePosts) body += '</post>';
    narrativeText = body.trim();
  } else {
    const trimmed = text.trim();
    if (trimmed && trimmed.charAt(0) !== '<') {
      narrativeText = trimmed.replace(/<[^>]*$/, '').trim();
    }
  }

  const povs = [];
  if (appContext.state.showPov && !stillInPlan) {
    const povRe = /<pov(?:\s+([^>]*))?>([\s\S]*?)(?:<\/pov>|$)/gi;
    let pm;
    while ((pm = povRe.exec(text)) !== null) {
      const attrs = pm[1] || '';
      let pBody = String(pm[2] || '');
      const nextTop = /<\s*(?:choices|now|char_now|meta|plan|narrative|cast_adapt)\b/i.exec(pBody);
      if (nextTop) pBody = pBody.slice(0, nextTop.index);
      pBody = pBody.replace(/<[^>]*$/, '').trim();
      if (!pBody) continue;
      const rawPovTitle = readAttr(attrs, 'title') || '';
      const rawPovCharId = readAttr(attrs, 'charId') || '';
      const povMemberId = appContext.getMember(rawPovCharId) ? rawPovCharId : (appContext.inferMemberIdFromTitle(rawPovTitle) || appContext.inferMemberIdFromTitle(rawPovCharId));
      const povMember = appContext.getMember(povMemberId);
      povs.push({
        title: povMember ? ('【' + povMember.shortName + '視角】') : (rawPovTitle || '【角色視角】'),
        paragraphs: pBody.split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean)
      });
    }
  }

  const inTailTags = narrativeClosed && (choiceSection.rows.length > 0 || /<\s*(?:choices|now|char_now)\b/i.test(text));
  return { narrativeText: narrativeText, narrativeClosed: narrativeClosed, povs: povs, inTailTags: inTailTags };
}

/* 依發送者名稱配對 state.characters（支援簡稱如「怪獸」「瑪莎」與「你」） */
function matchCharacterByName(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const pool = appContext.getScriptCharacters(appContext.getActiveScriptObj(), false);
  if (clean === '你' || clean === '我') {
    return pool.find(function (c) { return c.isPlayer; }) || null;
  }
  const exact = pool.find(function (c) { return c.name === clean; });
  if (exact) return exact;
  const cleanId = clean.replace(/^@/, '').toLowerCase();
  const member = appContext.MAYDAY_MEMBERS.find(function (m) {
    const realName = m.fullName ? m.fullName.replace(/[（(][^）)]*[）)]/g, '').trim() : '';
    return m.shortName === clean ||
      m.fullName === clean ||
      (realName && realName === clean) ||
      (m.socialId && m.socialId.toLowerCase() === cleanId) ||
      (m.nicknames && m.nicknames.some(function (n) {
        return n === clean || n.toLowerCase() === cleanId;
      }));
  });
  if (member) {
    return pool.find(function (c) { return c.id === member.id; }) || null;
  }
  if (clean.length < 2) return null;
  return pool.find(function (c) { return !c.isPlayer && c.name && c.name.indexOf(clean) >= 0; }) || null;
}

function parsePostCommentsText(raw) {
  const comments = [];
  String(raw || '').split(/\r?\n/).forEach(function (line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    const m = trimmed.match(/^([^:：\(（]{1,28})(?:[\(（]([^\)）]{1,16})[\)）])?\s*[:：]\s*(.+)$/);
    if (m) {
      comments.push({ user: m[1].trim(), time: (m[2] || '').trim(), text: m[3].trim() });
    } else if (comments.length) {
      comments[comments.length - 1].text += '\n' + trimmed;
    }
  });
  return comments;
}

/* 從一段標籤屬性文字裡讀出某個屬性的值（例：title="…"／charId="…"）
   解析 <pov>、<chat>、<post>、<cast_adapt> 都共用這一份（稽核 DUP-04） */
function readAttr(str, name) {
  const m = String(str || '').match(new RegExp(name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i'));
  return m ? (m[1] != null ? m[1] : m[2]).trim() : '';
}

function parseNarrativeBlocks(narrativeText) {
  const blocks = [];
  const tagRe = /<(chat|post)(?:\s+([^>]*))?>([\s\S]*?)<\/\1>/gi;
  let lastIdx = 0;
  let match;

  function pushParagraphs(chunk) {
    String(chunk || '').split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean)
      .forEach(function (p) { blocks.push({ type: 'text', content: p }); });
  }

  while ((match = tagRe.exec(narrativeText)) !== null) {
    pushParagraphs(narrativeText.slice(lastIdx, match.index));
    const kind = match[1].toLowerCase();
    const attrs = match[2] || '';
    const inner = match[3] || '';

    if (kind === 'chat') {
      const chName = readAttr(attrs, 'channel');
      const tmVal = readAttr(attrs, 'time');
      const messages = [];
      inner.split(/\r?\n/).forEach(function (line) {
        const trimmed = line.trim();
        if (!trimmed) return;
        const tsMatch = trimmed.match(/^\[?(\d{1,2}:\d{2})(?::\d{2})?\]?\s+(.+)$/);
        const leadingTs = tsMatch ? tsMatch[1] : '';
        const noTs = tsMatch ? tsMatch[2] : trimmed;
        // 姓名可自帶一組暱稱，例如「溫尚翊（怪獸）（22:08）：晚安」。
        const sep = noTs.match(/^([^:：\(（]{1,24}(?:[\(（][^\)）]{1,24}[\)）](?=\s*[\(（]))?)\s*(?:[\(（]([^\)）]{1,24})[\)）])?\s*[:：]\s*(.+)$/);
        if (sep) {
          let senderRaw = sep[1].trim();
          let metaRaw = leadingTs;
          const parenVal = (sep[2] || '').trim();
          if (parenVal) {
            if (/(?:\d{1,2}:\d{2}|已讀|未讀|Read|AM|PM|上午|下午|凌晨|晚上|早上)/i.test(parenVal)) {
              metaRaw = parenVal;
            } else {
              senderRaw += '（' + parenVal + '）';
            }
          }
          const metaNorm = metaRaw
            ? metaRaw.replace(/已讀\s+(\d+)/g, '已讀$1').replace(/^(\d{1,2}:\d{2})\s+(已讀\d*)$/, '$2 $1').trim()
            : '';
          const ch = matchCharacterByName(senderRaw);
          const msgObj = { characterId: ch ? ch.id : '', sender: ch ? ch.name : senderRaw, text: sep[3].trim() };
          if (metaNorm) msgObj.meta = metaNorm;
          messages.push(msgObj);
        } else if (messages.length) {
          messages[messages.length - 1].text += '\n' + trimmed;
        }
      });
      if (messages.length) {
        const chatBlock = { type: 'chat', channel: chName || '訊息紀錄', messages: messages };
        if (tmVal) chatBlock.timeLabel = tmVal;
        blocks.push(chatBlock);
      }
    } else if (kind === 'post') {
      const parts = inner.split(/\r?\n\s*---+\s*\r?\n/);
      const bodyText = String(parts[0] || '').trim();
      const comments = parts.length > 1 ? parsePostCommentsText(parts.slice(1).join('\n')) : [];
      const statsRaw = readAttr(attrs, 'stats');
      const stats = statsRaw ? statsRaw.split(/[,，]/).map(function (s) { return s.trim(); }) : [];
      const media = readAttr(attrs, 'media');
      if (bodyText || media) {
        blocks.push({
          type: 'post',
          app: readAttr(attrs, 'app') || 'X',
          author: readAttr(attrs, 'author') || '匿名',
          handle: readAttr(attrs, 'handle'),
          time: readAttr(attrs, 'time'),
          isPrivate: /^true|1|yes$/i.test(readAttr(attrs, 'private')),
          media: media,
          stats: stats,
          text: bodyText,
          comments: comments
        });
      }
    }
    lastIdx = tagRe.lastIndex;
  }

  pushParagraphs(narrativeText.slice(lastIdx));
  return blocks;
}

/* 解析 AI 回覆的 XML 標籤，若格式缺漏則安全降級為純正文 */
/* AI 回話的標籤清單（稽核 DUP-02：集中成一份）
   新增或改名標籤時要一起改：這裡、buildSystemPrompt 的【嚴格輸出格式】、
   buildDynamicContext 的【格式提醒】、buildMessages 的 formatGuard。
   解析時「剝除標籤」一律走 stripTagBlocks()，不要各處手寫清單。 */
const AI_TAGS = ['plan', 'meta', 'narrative', 'pov', 'choices', 'now', 'char_now', 'cast_adapt'];

/* 把指定標籤的整段內容（<tag ...>…</tag>）從文字裡剝掉 */
function stripTagBlocks(text, tags) {
  let out = String(text || '');
  (Array.isArray(tags) ? tags : [tags]).forEach(function (tag) {
    if (!tag) return;
    out = out.replace(new RegExp('<' + tag + '(?:\\s[^>]*)?>[\\s\\S]*?<\\/' + tag + '>', 'gi'), '');
  });
  return out;
}

/* 取出 <plan>…</plan> 並整段剝掉，確保它永遠不會混進正文。
   模型若漏寫 </plan>，就把 <plan> 之後、下一個已知標籤之前的內容當成計畫，
   這樣就算它忘了閉合，也不會把思考漏到玩家眼前。 */
function extractPlanBlock(text) {
  const src = String(text || '');
  const paired = /<plan(?:\s[^>]*)?>([\s\S]*?)<\/plan>/i.exec(src);
  let plan = paired ? paired[1].trim() : '';
  let rest = src.replace(/<plan(?:\s[^>]*)?>[\s\S]*?<\/plan>/gi, '');
  const open = /<plan(?:\s[^>]*)?>([\s\S]*)$/i.exec(rest);
  if (open) {
    const inner = open[1];
    const nextTag = /<\s*(meta|narrative|pov|choices|now|char_now|cast_adapt)\b/i.exec(inner);
    const head = nextTag ? inner.slice(0, nextTag.index) : inner;
    plan = (plan ? plan + '\n' : '') + head.trim();
    rest = rest.slice(0, open.index) + (nextTag ? inner.slice(nextTag.index) : '');
  }
  return { plan: plan.trim(), text: rest };
}

// 按行辨識，只有整組 A–D 或 1–4 齊全時才拆開擠在同一行的項目。
function readChoiceList(body, tagged) {
  const cleaned = body.replace(/\*\*/g, '').trim();
  const marker = /(?:^|\s)(?:[-•・*][ \t]*)?[【[(（]?[ \t]*([A-DＡ-Ｄ1-4１-４])[ \t]*(?:[】\])）][.．、:：]?|[.．、:：])/gi;
  const marks = Array.from(cleaned.matchAll(marker));
  if (marks.length === 4 && marks[0].index === 0) {
    const labels = marks.map(function (m) { return m[1].normalize('NFKC').toUpperCase(); }).join('');
    if (labels === 'ABCD' || (tagged && labels === '1234')) {
      const rows = marks.map(function (m, i) {
        const next = marks[i + 1];
        const text = cleaned.slice(m.index + m[0].length, next ? next.index : cleaned.length).trim();
        return { key: 'ABCD'[i], text: text };
      });
      if (rows.every(function (c) { return c.text && !/[\r\n]/.test(c.text); })) return rows;
    }
  }
  if (!tagged) return [];
  const rows = [];
  cleaned.split(/\r?\n/).forEach(function (line) {
    const m = line.trim().match(/^[-•・*]?\s*[【[(（]?([A-DＡ-Ｄ])[】\])）]?\s*[.．、:：]?\s*(.+)$/i);
    if (!m || /^[.．、:：】\])）\s]+$/.test(m[2])) return;
    const key = m[1].normalize('NFKC').toUpperCase();
    if (!rows.some(function (c) { return c.key === key; })) rows.push({ key: key, text: m[2].trim() });
  });
  return rows;
}

// 只在正式回覆找選項。漏掉結尾時停在下一個標籤，保留狀態更新。
function extractStoryChoices(text) {
  const sections = /<(chat|post|pov|now|char_now)\b[^>]*>[\s\S]*?<\/\1>|<choices(?:\s[^>]*)?>([^<]*)(<\/choices\s*>)?/gi;
  let section;
  while ((section = sections.exec(text))) {
    if (section[1]) continue;
    const rows = readChoiceList(section[2], true);
    if (section[3] || rows.length === 4) {
      return { rows: rows, rest: text.slice(0, section.index) + text.slice(sections.lastIndex) };
    }
  }
  // 沒有標籤時只接受正文或視角結束後的完整清單，避免將對話、貼文或狀態內的列舉當作按鈕。
  const tail = /(<\/(?:narrative|pov)>)([^<]+)(?=<(?:now|char_now)\b|$)/i.exec(text);
  if (tail) {
    const rows = readChoiceList(tail[2], false);
    if (rows.length === 4) {
      return { rows: rows, rest: text.slice(0, tail.index) + tail[1] + text.slice(tail.index + tail[0].length) };
    }
  }
  return { rows: [], rest: text };
}

function parseAIResponse(rawText) {
  let text = String(rawText || '').trim();
  // 有些模型會用全形角括號；先轉成半形，後面才抓得到標籤
  text = text.replace(/[＜﹤]/g, '<').replace(/[＞﹥]/g, '>');
  const fence = text.match(/^```(?:xml)?\s*\n([\s\S]*?)\n```\s*$/i);
  if (fence) text = fence[1].trim();
  text = stripTagBlocks(text, 'cast_adapt').trim();

  // <plan>：先抓出來再整段剝掉（含漏寫 </plan> 的容錯），確保它不會混進正文
  const planRes = extractPlanBlock(text);
  const choiceSection = extractStoryChoices(planRes.text.trim());
  text = choiceSection.rest.trim();
  try { window.__AIRP_LAST_PLAN = planRes.plan; } catch (e) { /* 除錯用，失敗不影響 */ }

  const out = {
    plan: planRes.plan,
    meta: {},
    blocks: [],
    povTitle: '',
    pov: [],
    povs: [],
    choices: choiceSection.rows,
    nowUpdates: {},
    charNowUpdates: {},
    newNpcs: []
  };

  // 1. <meta>
  const metaMatch = text.match(/<meta(?:\s[^>]*)?>([\s\S]*?)<\/meta>/i);
  if (metaMatch) {
    metaMatch[1].split(/\r?\n/).forEach(function (line) {
      const m = line.trim().match(/^(time|location|timeNote|時間|地點)\s*[:：]\s*(.+)$/i);
      if (!m) return;
      const k = m[1].toLowerCase();
      const v = m[2].trim();
      if (k === 'time' || k === '時間') out.meta.time = v;
      else if (k === 'location' || k === '地點') out.meta.location = v;
      else if (k === 'timenote') out.meta.timeNote = v;
    });
  }

  // 2. <pov>：可多個，每個角色一組
  const povRe = /<pov(?:\s+([^>]*))?>([\s\S]*?)<\/pov>/gi;
  let povMatch;
  while ((povMatch = povRe.exec(text))) {
    const attrs = povMatch[1] || '';
    const body = povMatch[2].trim();
    if (!body) continue;
    const rawCharId = readAttr(attrs, 'charId');
    const rawTitle = readAttr(attrs, 'title');
    const matchedId = appContext.getMember(rawCharId) ? rawCharId : (appContext.inferMemberIdFromTitle(rawTitle) || appContext.inferMemberIdFromTitle(rawCharId) || rawCharId);
    const matchedMember = appContext.getMember(matchedId);
    out.povs.push({
      charId: matchedId,
      title: matchedMember ? ('【' + matchedMember.shortName + '視角】') : (rawTitle || '【角色視角】'),
      paragraphs: body.split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean)
    });
  }
  if (out.povs.length) {
    out.povTitle = out.povs[0].title;
    out.pov = out.povs[0].paragraphs;
  }

  // 4. <now>
  const matchStatField = function (list, rawKey) {
    const k1 = String(rawKey || '').trim();
    if (!k1) return null;
    const exact = list.find(function (f) { return String(f.key || '').trim() === k1; });
    if (exact) return exact;
    const norm1 = k1.replace(/[（(][^）)]*[）)]\s*$/, '').replace(/\s+/g, '');
    if (!norm1) return null;
    return list.find(function (f) {
      return String(f.key || '').trim().replace(/\s+/g, '') === norm1;
    }) || null;
  };
  const parseFieldVal = function (fieldDef, rawVal) {
    if (fieldDef.type === 'number') {
      const arrowParts = String(rawVal || '').split(/(?:→|->|=>|變為|改為)/);
      const targetStr = arrowParts.length > 1 ? arrowParts[arrowParts.length - 1] : String(rawVal || '');
      const numMatch = targetStr.match(/-?\d+(?:\.\d+)?/) || String(rawVal || '').match(/-?\d+(?:\.\d+)?/);
      if (!numMatch) return { ok: false };
      let num = Number(numMatch[0]);
      if (!fieldDef.noEnd) {
        if (fieldDef.startVal !== '' && fieldDef.startVal != null && !isNaN(Number(fieldDef.startVal))) {
          num = Math.max(Number(fieldDef.startVal), num);
        }
        if (fieldDef.endVal !== '' && fieldDef.endVal != null && !isNaN(Number(fieldDef.endVal))) {
          num = Math.min(Number(fieldDef.endVal), num);
        }
      }
      return { ok: true, value: num };
    }
    return { ok: true, value: rawVal };
  };
  const nowMatch = text.match(/<now>([\s\S]*?)<\/now>/i);
  if (nowMatch) {
    const script = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
    const fields = appContext.getGlobalNowFields(script);
    const nonPlayerChars = appContext.getScriptCharacters(script, false).filter(function (c) { return !c.isPlayer; });
    const romanceChars = nonPlayerChars.filter(function (c) { return c.romanceable; });
    const fallbackChar = romanceChars.length === 1 ? romanceChars[0] : (nonPlayerChars.length === 1 ? nonPlayerChars[0] : null);
    const fallbackFields = fallbackChar ? appContext.getNpcCustomFields(script, fallbackChar) : [];
    nowMatch[1].split(/\r?\n/).forEach(function (line) {
      const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
      const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
      if (!m) return;
      const key = m[1].trim();
      const rawVal = m[2].trim();
      const fieldDef = matchStatField(fields, key);
      if (fieldDef) {
        const parsedVal = parseFieldVal(fieldDef, rawVal);
        if (parsedVal.ok) out.nowUpdates[String(fieldDef.key || '').trim()] = parsedVal.value;
        return;
      }
      // 防呆備援：若 AI 誤將單一攻略對象的個人數值寫進 <now>，自動歸回該角色
      if (fallbackChar && fallbackFields.length) {
        const cf = matchStatField(fallbackFields, key);
        if (cf) {
          const parsedVal = parseFieldVal(cf, rawVal);
          if (parsedVal.ok) {
            if (!out.charNowUpdates[fallbackChar.id]) out.charNowUpdates[fallbackChar.id] = {};
            out.charNowUpdates[fallbackChar.id][String(cf.key || '').trim()] = parsedVal.value;
          }
        }
      }
    });
  }

  // 4.5 <char_now name="...">
  const activeScript = appContext.ensureScriptSchema(appContext.getScript(appContext.state.activeScriptId));
  const ignoredNewNames = {
    '無': 1, '无': 1, '無變動': 1, '略': 1, '角色名稱': 1, '角色名': 1, '新角色名': 1,
    '旁白': 1, '系統': 1, '大家': 1, '眾人': 1, '路人': 1, '店員': 1, '司機': 1, '服務生': 1
  };
  const charNowRe = /<char_now\s+[^>]*name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/char_now>/gi;
  let cnMatch;
  while ((cnMatch = charNowRe.exec(text)) !== null) {
    const rawName = cnMatch[1].trim();
    if (!rawName) continue;
    const ch = matchCharacterByName(rawName);
    if (!ch) {
      // 未在名單裡的新角色：過濾無效佔位字、功能性／路人稱呼（如店員、司機、助理、陳老闆）與本劇本已停用的五月天成員
      const isGenericMinorNpc = function (n) {
        if (/^(?:某|陌生|神秘|不知名|男|女|年輕|中年|老)/.test(n) && n.length <= 5) return true;
        if (/(?:路人|陌生人|店員|司機|助理|秘書|工讀生|實習生|服務生|服務員|外送員|櫃檯|櫃姐|保全|警衛|工作人員|場務|音控|燈光師|攝影師|造型師|化妝師|記者|粉絲|歌迷|觀眾|群眾|乘客|顧客|客人|房東|鄰居|警員|警察|護理師|護士|醫生|醫師|藥師|廚師|酒保|調酒師|門衛)/.test(n)) return true;
        if (n.length <= 4 && /(?:老闆娘|老闆|經理|主管|主任|先生|小姐|女士|太太|阿姨|阿伯|大叔|大哥|大姊|大姐|師傅|總監|社長|部長|科長|組長)$/.test(n)) return true;
        return false;
      };
      if (rawName.length > 24 || ignoredNewNames[rawName] || isGenericMinorNpc(rawName)) continue;
      const cleanId = rawName.replace(/^@/, '').toLowerCase();
      const isMaydayMember = appContext.MAYDAY_MEMBERS.some(function (m) {
        return m.shortName === rawName || m.fullName === rawName ||
          (m.socialId && m.socialId.toLowerCase() === cleanId) ||
          (m.nicknames && m.nicknames.indexOf(rawName) >= 0);
      });
      if (isMaydayMember) continue;

      let draft = out.newNpcs.find(function (n) { return n.name === rawName; });
      if (!draft) {
        draft = { name: rawName, role: '', age: '', relation: '', appearance: '', personality: '', charNow: {} };
        out.newNpcs.push(draft);
      }
      cnMatch[2].split(/\r?\n/).forEach(function (line) {
        const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
        const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
        if (!m) return;
        const label = m[1].trim();
        const val = m[2].trim();
        if (!val) return;
        if (label === '身分' || label === '身份' || label === '職業' || label === '角色') {
          draft.role = val;
        } else if (label === '年齡') {
          draft.age = val;
        } else if (label.indexOf('外貌') >= 0 || label.indexOf('長相') >= 0) {
          draft.appearance = val;
        } else if (label.indexOf('性格') >= 0 || label.indexOf('個性') >= 0) {
          draft.personality = val;
        } else {
          const nf = appContext.OTHER_NPC_NOW_FIELDS.find(function (x) { return x.label === label || x.label.indexOf(label) >= 0; });
          if (nf) {
            draft.charNow[nf.key] = val;
            if (nf.key === 'relation' && !draft.relation) draft.relation = val;
          }
        }
      });
      continue;
    }
    if (ch.isPlayer) {
      const pUpdates = {};
      cnMatch[2].split(/\r?\n/).forEach(function (line) {
        const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
        const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
        if (m && m[1].indexOf('處境') >= 0) pUpdates.situation = m[2].trim();
      });
      if (Object.keys(pUpdates).length) {
        out.charNowUpdates[ch.id] = Object.assign(out.charNowUpdates[ch.id] || {}, pUpdates);
      }
      continue;
    }
    const customFields = appContext.getNpcCustomFields(activeScript, ch);
    const allowedNowFields = ch.tier === 'important' ? appContext.NPC_NOW_FIELDS : appContext.OTHER_NPC_NOW_FIELDS;
    const updates = {};
    cnMatch[2].split(/\r?\n/).forEach(function (line) {
      const clean = line.trim().replace(/^[・•\-\*]\s*/, '');
      const m = clean.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
      if (!m) return;
      const label = m[1].trim();
      const val = m[2].trim();
      const cf = matchStatField(customFields, label);
      if (cf) {
        const parsedVal = parseFieldVal(cf, val);
        if (parsedVal.ok) updates[String(cf.key || '').trim()] = parsedVal.value;
        return;
      }
      const nf = allowedNowFields.find(function (x) { return x.label === label || x.label.indexOf(label) >= 0; });
      if (nf) updates[nf.key] = val;
    });
    if (Object.keys(updates).length) {
      out.charNowUpdates[ch.id] = Object.assign(out.charNowUpdates[ch.id] || {}, updates);
    }
  }

  // 5. <narrative>（容忍開頭屬性與未閉合標籤；若模型漏掉標籤，剝除其他已知標籤後降級為純正文，不把原始 XML 漏進劇情）
  const narMatch = text.match(/<narrative(?:\s[^>]*)?>([\s\S]*?)<\/narrative>/i);
  if (narMatch) {
    out.blocks = parseNarrativeBlocks(narMatch[1]);
  } else {
    const unclosedNar = /<narrative(?:\s[^>]*)?>([\s\S]*)$/i.exec(text);
    if (unclosedNar) {
      const inner = unclosedNar[1];
      const nextTag = /<\s*(meta|pov|choices|now|char_now|cast_adapt|plan)\b/i.exec(inner);
      const narBody = (nextTag ? inner.slice(0, nextTag.index) : inner).trim();
      out.blocks = narBody ? parseNarrativeBlocks(narBody) : [];
    } else {
      const fallback = stripTagBlocks(text, AI_TAGS).trim();
      out.blocks = fallback ? parseNarrativeBlocks(fallback) : [];
    }
  }

  return out;
}

function parseWorldbookCheck(raw, candidateIds) {
  const text = String(raw || '');
  let jsonStr = '';
  const tagMatch = text.match(/<worldbook_check>([\s\S]*?)<\/worldbook_check>/i);
  if (tagMatch) {
    jsonStr = tagMatch[1].trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  } else {
    const keyMatch = text.match(/"worldbook_check"\s*:\s*(\[[\s\S]*?\])/i);
    if (keyMatch) jsonStr = keyMatch[1].trim();
  }
  if (!jsonStr) return { ok: false, map: {} };
  try {
    const arr = JSON.parse(jsonStr);
    if (!Array.isArray(arr)) return { ok: false, map: {} };
    const map = {};
    arr.forEach(function (item) {
      if (!item || typeof item !== 'object' || !item.id) return;
      const id = String(item.id).trim();
      if (Array.isArray(candidateIds) && candidateIds.length && candidateIds.indexOf(id) < 0) return;
      map[id] = {
        id: id,
        recommended_enabled: item.recommended_enabled !== false,
        reason: String(item.reason || '').trim()
      };
    });
    return { ok: Object.keys(map).length > 0, map: map };
  } catch (e) {
    return { ok: false, map: {} };
  }
}

function parseCastAdaptXml(raw) {
  const text = String(raw || '');
  const m = text.match(/<cast_adapt\s+([^>]*)>([\s\S]*?)<\/cast_adapt>/i);
  if (!m) return null;
  let verdict = readAttr(m[1], 'verdict').toLowerCase();
  if (verdict !== 'keep' && verdict !== 'adapt' && verdict !== 'translate') verdict = 'adapt';
  const reason = readAttr(m[1], 'reason') || '已完成世界觀角色適配';

  const allowedIds = appContext.MAYDAY_MEMBERS.map(function (x) { return x.id; });
  const chars = {};
  const charRe = /<char\s+([^>]*?)\/?>(?:<\/char>)?/gi;
  let cm;
  while ((cm = charRe.exec(m[2])) !== null) {
    const cid = readAttr(cm[1], 'id');
    if (allowedIds.indexOf(cid) < 0) continue; // 嚴禁新增第 6 位成員
    chars[cid] = {
      role: readAttr(cm[1], 'role'),
      age: readAttr(cm[1], 'age'),
      relation: readAttr(cm[1], 'relation'),
      appearance_add: readAttr(cm[1], 'appearance_add'),
      background: readAttr(cm[1], 'background')
    };
  }
  return { verdict: verdict, reason: reason, chars: chars };
}

function parsePlayerProfileXml(raw) {
  const text = String(raw || '');
  const m = text.match(/<player_profile\b[^>]*>([\s\S]*?)<\/player_profile>/i);
  if (!m) return null;
  const body = m[1];
  const emptyRe = /^(?:[（(]?(?:留空|無|無特別指定|未提及|未指定|未填|暫無|略|沒有)[）)]?|N\/A|-|—|－)$/i;
  function readField(tag) {
    const fm = body.match(new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
    if (!fm) return '';
    const v = fm[1].trim();
    return emptyRe.test(v) ? '' : v;
  }
  return {
    name: readField('name'),
    role: readField('role'),
    age: readField('age'),
    profile: {
      appearance: readField('appearance'),
      personality: readField('personality'),
      speech: readField('speech'),
      habits: readField('habits'),
      background: readField('background')
    }
  };
}

return {
  extractStreamView,
  matchCharacterByName,
  parseAIResponse,
  parseCastAdaptXml,
  parseNarrativeBlocks,
  parsePlayerProfileXml,
  parsePostCommentsText,
  parseWorldbookCheck
};
};
