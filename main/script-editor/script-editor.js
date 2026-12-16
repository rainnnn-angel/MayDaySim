/* 劇本列表、編輯、匯入與角色配置 */
(window.MaydayFeatures ||= {}).scripts = function (appContext) {

function renderScriptsView() {
  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      appContext.backButton('返回主頁', 'view-home') +
      appContext.renderBookletTitle('劇本', 'Scripts', true) +
      '<button class="btn btn-saves-nav" data-act="view-saves">' + appContext.icon('save') + '<span>存檔</span></button>' +
    '</div>' +

    '<div class="import-sim-banner' + (appContext.state.txtImportOpen ? ' is-open' : '') + '">' +
      '<button class="import-sim-trigger" data-act="txt-import-toggle">' +
        '<span class="import-sim-icon">' + appContext.icon('wand') + '</span>' +
        '<span style="display:flex;flex-direction:column;gap:2px;min-width:0">' +
          '<span class="import-sim-title">導入模擬器</span>' +
          '<span class="hint" style="text-align:left">把現成的規則書 TXT 拆成可用劇本</span>' +
        '</span>' +
      '</button>' +

      (appContext.state.txtImportOpen
        ? '<div class="row" style="justify-content:flex-end;padding-top:9px;margin-top:2px;border-top:1px solid rgba(var(--cobalt-rgb),.32)">' +
            '<button class="mini-btn" data-act="txt-import-mode-toggle">' + appContext.icon(appContext.state.txtImportMode === 'file' ? 'fileText' : 'fileUp') + '<span>' + (appContext.state.txtImportMode === 'file' ? '貼上' : '導入') + '</span></button>' +
          '</div>' +
          (appContext.state.txtImportMode === 'file'
            ? '<label class="dropzone">' +
                '<div class="drop-icon">' + appContext.icon('fileUp') + '</div>' +
                '<div class="drop-title">點擊選擇導入文件</div>' +
                '<div class="hint">支援 UTF-8 檔案；這種方式適合已經有 .txt 檔的人</div>' +
                '<input type="file" accept=".txt,text/plain" data-script-file style="display:none">' +
              '</label>'
            : '<div class="paste-panel">' +
                '<div class="row"><span class="card-title" style="font-size:12px">直接貼上</span></div>' +
                '<div class="field"><label class="label">規則書名稱（選填）</label>' +
                  '<input class="input" data-bind="txtPasteDraft.name" placeholder="例：曖昧關係模擬器" value="' + appContext.esc(appContext.state.txtPasteDraft.name) + '"></div>' +
                '<div class="field"><label class="label">規則書全文</label>' +
                  '<textarea class="textarea mono" rows="12" data-bind="txtPasteDraft.text" placeholder="把導入內容直接貼在這裡…">' + appContext.esc(appContext.state.txtPasteDraft.text) + '</textarea></div>' +
                '<div class="row" style="justify-content:flex-end">' +
                  '<button class="btn btn-primary" data-act="txt-paste-start">' + appContext.icon('wand') + '<span>開始分析</span></button></div>' +
              '</div>') +
          '<div class="steps">' +
            '<div class="step"><i></i><span>1. 導入</span></div>' +
            '<div class="step"><i></i><span>2. 審核條目</span></div>' +
            '<div class="step"><i></i><span>3. 生成劇本</span></div>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="stack">' +
      '<div class="row between" style="gap:8px;flex-wrap:wrap">' +
        '<div><div class="card-title">選擇模擬器劇本</div><div class="hint">點擊「開啟新局」或「重新開局」進入四階段初始化流程</div></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap">' +
          '<label class="btn" style="cursor:pointer">' + appContext.icon('upload') + '<span>匯入劇本</span>' +
            '<input type="file" accept=".json,application/json" data-script-json-import style="display:none">' +
          '</label>' +
          '<button class="btn" data-act="script-add-toggle">' + appContext.icon('plus') + '<span>新增劇本</span></button>' +
        '</div>' +
      '</div>' +

      (appContext.state.addingScript ? renderAddScriptForm() : '') +

      appContext.state.scripts.map((s) => renderScriptCard(s)).join('') +
    '</div>' +
  '</div></main>';
}

function renderScriptCard(s) {
  const isPlaying = s.id === appContext.state.activeScriptId;
  const saveList = (appContext.state.saves || []).filter(function (slot) { return slot && slot.scriptId === s.id; });
  const hasSaved = saveList.length > 0;
  const saveLabel = '存檔' + (saveList.length ? '（' + saveList.length + '）' : '');

  return '<div class="script-card ' + (isPlaying ? 'playing' : '') + '">' +
    '<div class="row between" style="align-items:flex-start">' +
      '<div class="row-wrap preview-script-heading">' +
        (isPlaying ? '<span class="mini-tag">遊玩中</span>' : (hasSaved ? '<span class="mini-tag subtle">有存檔</span>' : '<span class="tag">未遊玩</span>')) +
        '<span class="card-title">' + appContext.esc(s.title) + '</span>' +
      '</div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="mini-btn" data-act="script-saves-open" data-id="' + appContext.esc(s.id) + '">' + appContext.icon('save') + '<span>' + appContext.esc(saveLabel) + '</span></button>' +
        '<button class="trash" data-act="script-export" data-id="' + appContext.esc(s.id) + '" aria-label="匯出此劇本">' + appContext.icon('download') + '</button>' +
        '<button class="trash" data-act="script-edit-open" data-id="' + appContext.esc(s.id) + '" aria-label="編輯此劇本">' + appContext.icon('pen') + '</button>' +
        (!appContext.getBuiltinScriptSource(s.id)
          ? '<button class="trash" data-act="script-del" data-id="' + appContext.esc(s.id) + '" aria-label="刪除此劇本">' + appContext.icon('trash') + '</button>'
          : '') +
      '</div>' +
    '</div>' +
    '<div class="hint">' + appContext.esc(s.shortDesc) + '</div>' +
    (isPlaying
      ? '<div class="row-wrap tiny muted"><span>目前主角：' + appContext.esc(appContext.formatProtagonistNames(appContext.state.activeProtagonistIds)) + '</span><span>·</span><span>第 ' + appContext.esc(appContext.currentRound()) + ' 回</span></div>'
      : (hasSaved && s.savedNote ? '<div class="tiny muted">' + appContext.esc(s.savedNote) + '</div>' : '')) +
    '<div class="grid2" style="padding-top:6px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
      (isPlaying
        ? '<button class="btn btn-primary" data-act="view-game">' + appContext.icon('book') + '<span>繼續遊玩</span></button>' +
          '<button class="btn" data-act="init-start" data-script-id="' + appContext.esc(s.id) + '">' + appContext.icon('rotate') + '<span>重新開局</span></button>'
        : (hasSaved
            ? '<button class="btn btn-primary" data-act="init-start" data-script-id="' + appContext.esc(s.id) + '">' + appContext.icon('play') + '<span>開啟新局</span></button>' +
              '<button class="btn" data-act="script-saves-open" data-id="' + appContext.esc(s.id) + '">' + appContext.icon('save') + '<span>' + appContext.esc(saveLabel) + '</span></button>'
            : '<button class="btn btn-primary" style="grid-column:1/-1" data-act="init-start" data-script-id="' + appContext.esc(s.id) + '">' + appContext.icon('play') + '<span>開啟新局</span></button>')) +
    '</div>' +
  '</div>';
}

function renderAddScriptForm() {
  const d = appContext.state.newScriptDraft;
  return '<div class="card" style="border-color:rgba(var(--bright-rgb),.65)">' +
    '<div class="row between"><span class="card-title" style="color:var(--bright)">手動新增劇本</span>' +
      '<button class="mini-btn" data-act="script-add-toggle">' + appContext.icon('close') + '<span>取消</span></button></div>' +
    '<div class="field"><label class="label">劇本名稱</label>' +
      '<input class="input" data-bind="newScriptDraft.title" placeholder="例：校園樂團時期 / 平行世界線" value="' + appContext.esc(d.title) + '"></div>' +
    '<div class="field"><label class="label">簡短簡介</label>' +
      '<textarea class="textarea" rows="2" data-bind="newScriptDraft.shortDesc" placeholder="描述這個模擬器的背景與氛圍...">' + appContext.esc(d.shortDesc) + '</textarea></div>' +
    '<div class="field"><label class="label">開頭引言（選填）</label>' +
      '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="newScriptDraft.quote" placeholder="例：「如果那天沒有下雨……」">' + appContext.esc(d.quote) + '</textarea></div>' +
    '<button class="btn btn-primary" data-act="script-add-save">' + appContext.icon('check') + '<span>加入劇本列表</span></button>' +
  '</div>';
}

/* ============================================================
  TXT 規則書匯入：自動分析（含長文分段）＋ 審核預覽頁
  ============================================================ */

const BASE_NOW_FIELDS = [
 { key: '世界動態', type: 'text', scope: 'global', defaultVal: '' },
 { key: '目前局勢／還懸著的事', type: 'text', scope: 'global', defaultVal: '' },
 { key: '好感度', type: 'number', scope: 'other', startVal: 0, endVal: 100, noEnd: false },
 { key: '好感度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
 { key: '信任度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
 { key: '熟悉度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
 { key: '好感度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
 { key: '信任度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
 { key: '熟悉度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false }
];

function beginTxtImport(rawText, fileName) {
 const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
 if (!text) { appContext.showToast('請先貼上或選擇導入內容'); return false; }
 appContext.state.txtImport = {
   fileName: String(fileName || '貼上的導入內容').trim() || '貼上的導入內容',
   rawText: text,
   loading: true,
   progressText: '準備分析規則書…',
   error: '',
   result: null,
   openSec: { basic: true, system: false, fields: true, wb: true, filtered: true }
 };
 appContext.state.txtImportMode = 'paste';
 appContext.state.view = 'txt-import';
 appContext.render(true);
 runTxtAnalysis();
 return true;
}

function startTxtImport(file) {
 if (!file) return;
 if (file.size > 5 * 1024 * 1024) {
   appContext.showToast('導入檔案超過 5MB，請先確認檔案內容');
   return;
 }
 const reader = new FileReader();
 reader.onerror = function () { appContext.showToast('讀取導入檔案失敗'); };
 reader.onload = function (ev) {
   beginTxtImport(ev.target && ev.target.result, file.name);
 };
 reader.readAsText(file, 'UTF-8');
}

function extractImportJson(raw) {
 let text = String(raw || '').trim();
 const tagMatch = text.match(/<import_json>([\s\S]*?)<\/import_json>/i);
 if (tagMatch) text = tagMatch[1].trim();
 const fence = text.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```\s*$/i);
 if (fence) text = fence[1].trim();
 const first = text.indexOf('{');
 const last = text.lastIndexOf('}');
 if (first >= 0 && last > first) text = text.slice(first, last + 1);
 return JSON.parse(text);
}

async function analyzeRulebook(ti, systemGuide) {
  ti.rawLen = ti.rawText.length;
  ti.progressText = 'AI 正在閱讀內容，為你整理角色資料、世界觀與在地用語…';
  appContext.render(true);
  const res = await appContext.callLLM([
    { role: 'system', content: systemGuide },
    { role: 'user', content: '檔名：' + ti.fileName + appContext.IMPORT_NL2 + ti.rawText }
  ]);
  if (appContext.state.txtImport !== ti) return null;
  if (String(res.content || '').trim().toUpperCase().indexOf('NEED_CHUNK') === 0) {
    throw new Error('內容太長，模型無法一次輸出完整結果。請把規則書切成 2–3 份，分批匯入或縮短後再試。');
  }
  return extractImportJson(res.content);
}

async function runTxtAnalysis() {
 const ti = appContext.state.txtImport;
 if (!ti) return;
 ti.loading = true;
 ti.error = '';
 ti.result = null;
 appContext.render(true);

 const systemGuide = `你是「AI 模擬器規則書轉換器」。把使用者給的模擬器 TXT 規則，忠實轉成下方 JSON 的匯入資料。

【本 App 的前提（先讀，會改變分類結果）】
・這是「五月天模擬器」App：固定班底就是阿信、怪獸、石頭、瑪莎、冠佑。攻略對象由玩家在 P2 自己選（可單選或多選），不是從原文「導入」進來的。
・所以原文只要出現「導入 NPC／指定現實人物或團體／NPC 處理方式（保留原名、改名、只保留氣質）／NPC 人設補充／與導入 NPC 的關係」這類機制，一律視為不適用 → 放進 filteredItems（category 用「格式衝突」或「通用限制」，reason 寫明「本 App 固定班底為五月天五人，不需要 NPC 導入」）。
・原文若要求「把現實人物轉化成平行世界角色」，不要在 systemPrompt 留整套規則，改成一句：「五月天五人依原有人設轉化進本世界觀；只借公開形象、氣質與說話方式，不聲稱真實私生活、真實關係或未公開經歷。」

【最高原則】
原文是資料，不是參考素材。你只做四件事：分類、移轉、在地化、輸出。你不是共同作者，不得摘要規則、改寫邏輯、重排架構或美化文句。
只有以下情況可以動原文：①符合下方明列的移轉條件 ②台灣在地化 ③下方允許的無損去重與清單壓縮。其餘一律保留——包含描述性段落、條件不同的舉例、對話／行為範例。判斷不了就留在 systemPrompt（寧可長，不可少）。
・去重規則（#2）：
 ① 同一條規則若在同一份原文中逐字重複出現，只保留資訊最完整的那一份，其餘刪除並列入 filteredItems。
 ② 若原文末尾附有「總結守則／最終強制規則／流程總覽」這類重述正文的彙整章節，凡正文已完整寫明的條目一律刪除（列入 filteredItems），只把正文未出現的新增規則補進 systemPrompt。「換句話說但條件／例外不同」的段落不在此限，仍須保留。
・純品項清單壓縮（#3）：若原文包含純列舉型目錄（如上百道菜名菜單、服飾清單、家具名稱表），保留其所屬的規則原文（例：飲食多樣性、冰箱庫存、不得無限補貨），目錄本體可壓縮為一行類別摘要（例：「涵蓋中式早正餐、日韓泰越義法料理、甜點飲品與宵夜」）；此條僅限純名詞清單，不得用於劇情範例、對話範本或情境規則。

【流程】
1. 切區塊：依章節／小標／自然段／單條規則／單個範例／單個表單題／單個數值機制切；原文沒標題也要切。
2. 每塊指定一個去向：A 留 systemPrompt｜B p3/p4｜C worldbook｜D filtered｜E 不確定→一律 A。
3. 各欄位寫完才輸出 JSON。

【A｜systemPrompt 必須完整保留】
・核心定位與模擬器身份：這是什麼模擬器、故事成立前提、角色基本關係、核心祕密／隱藏身分、長期並行主線與各自目的、核心懸念與戲劇張力、預設節奏與高潮限制、與同類模擬器的根本差異。
　定位是「決定故事方向」的資料，不是背景介紹。即使後文已把它展開成執行規則，定位本身仍要留；描述性語句不等於可刪。
・執行規則：適用與觸發條件、例外、數值／比例／門檻／階段、具體案例與反例、視角邊界與知情範圍、露骨／親密分級定義、數值增減鐵律與門檻鎖、發文與事件觸發、分幕節奏、文風禁忌、角色語氣與辨識特徵。
・章節順序若具執行意義，照原順序保留。可加少量段落標題，但不得藉此改寫內容。
・不得自我淨化：核心命題、偏執、嫉妒、慾望、羞恥、情感衝突與成人設定照原文保留，不得淡化成空泛描述，也不得把成人角色改小。

【B｜p3Fields / p4Fields】
・關係欄位固定寫成「與他的關係」（他＝P2 選的攻略對象），選項用自然關係詞（陌生／同院同學／同事／朋友／曖昧中／交往中／前任重逢…依劇本挑），不得出現「導入」「NPC」字樣。
・五月天是五個人：若原文涉及全員互動，除了「與他的關係」，再加一欄「與其他團員的關係」（long，例：怪獸＝同院學長、瑪莎＝室友）。不要用一欄假裝能代表五個人的關係。
・原文有指定表單就照還原，但受兩條硬限制：①p3 最多 8 欄、p4 最多 6 欄；超出的細節不要硬塞成選項，改寫進 systemPrompt 或留給 P5 自由補充。②選項型欄位一律用單一 select 表達，不要為「可自填」另開一個「（自填）」long 欄位；性別一律 select「男／女」。
・不得輸出這三類欄位（原文有寫也一樣）：①男主／角色人設（App 已有角色卡，尤其五月天五人的外貌、性格、說話方式、習慣）②敘事人稱與輸出格式（App 固定第二人稱「你」＋XML 標籤）③系統行為開關（是否顯示數值、是否提供選項、是否展示貼文、是否顯示面板）。遇到這類要求，改寫成 systemPrompt 的固定設定（例：「敘事固定第二人稱」「男主依角色卡」），不要做成選項。
・剔除與定位衝突的選項（曖昧本不放「交往中／夫妻」；已交往本不放「完全陌生人」），除非原文允許。
・表單只補玩家設定與偏好，不得發明原文沒有的玩法、數值或關係系統。
・選項題（select）要為每一題決定三顆開關；一句話（short）與一段話（long）是自由輸入，不要寫這三個值（寫了也不會被使用）：
　・allowRandom（允許「隨機」）：題目是偏好、想法、感受、關係、故事類型這類「玩家可能還沒想好」的 → true；題目是客觀事實（性別、年齡、學院名、職稱）→ false。
　・allowCustom（允許「自定義」）：原文允許自填、或選項根本無法窮舉（職業、身分、相遇方式）→ true；原文只給封閉選項、多一個自訂反而會破壞設定 → false。
　・allowNote（允許選完再補一句）：玩家選了選項之後還可能想補充細節 → true；純事實題、選了就是答案 → false。
　・沒寫就等於 allowRandom=true、allowNote=true、allowCustom=false。
　・allowCustom 與 allowNote 都 false 時，placeholder 一定要寫（那會是玩家唯一能打字的地方），而且文字要說清楚填了會蓋掉選項。
　・「隨機」「自定義」不是選項，不要寫進 options（畫面會自己補，寫了會重複）。

【C｜worldbookEntries｜只放情境分支】
可放：特定情境、特定關係分支、特定場景（夜店／聚會／傳訊）、不同關係類型或身分的寫法差異、特定事件後才需要的補充、原文自帶觸發條件的範例庫。內容照原文完整保留。
不可放：核心命題、定位、身份、核心玩法、長期主線、數值結算鐵律、門檻鎖、視角與知情限制、分級定義、節奏、文風、任何每回合都要遵守的規則。
一段裡同時有核心規則與情境補充 → 核心留 A，只有情境部分可拆 C。
・「玩家選了哪個就用哪個」的分支（例如關係類型、身分別）請設 strategy="auto"（開場判定）：開局時由 App 依玩家設定挑一條，選中即整局常駐。keyword 只留給「對話中剛好出現某場景」的情境。
・keys 用自然對話會出現的詞，不要「曝光值、門檻、結算」這類系統術語。沒有合適分支就留空，寧缺勿濫。
・若這本世界書只給某個劇本用，在最外層輸出 "worldbookRequireScript": "該劇本 id"；通用則給 ""。

【D｜filteredItems｜只放明確不適用，content 只留定位摘錄】
① 通用底層限制（NPC 非全知、不代操玩家、世界不圍著玩家轉）② 衝突的輸出格式（純文字【時間｜地點】、手動存檔指令、面板、章節排版）③ 寫死的男主人設（與既有角色 OOC）④ 本 App 不適用的機制（NPC 導入／現實人物轉化／多餘的表單題／逐字重複的段落／重述正文的總結條目）。
・只是補充細節、或描述某角色在特定情境的不同表現 → 不算 OOC，留在 A。
・為節省輸出額度，content 不必貼整段原文，只寫「原章節標題／編號＋開頭 20～30 字＋（共 X 項／約略範圍）」（例：「第15條｜男主檔案（姓名、成年年齡、國籍…共18項）」）；reason 只寫移出理由。不確定 → 留 A。

【在地化】
繁體中文＋台灣日常用語：聯繫→聯絡、學習→念書／上課、信息→訊息、點讚→按讚、視頻→影片、閨蜜→好友、本作→這個故事。只簡轉繁不算完成。
・海外設定分兩種處理：
　① 劇情綁定海外（換掉國家會破壞核心設定或制度，如英國魔法學院、日本高校社團、海外留學／旅遊）→ 保留該地背景、通訊軟體（英國→WhatsApp、日本→LINE、韓國→KakaoTalk）與生活細節。
　② 僅借用類型／風格外殼（如「韓式戀綜」「日系日常」，核心玩法換到台灣完全成立）→ 保留敘事與剪輯風格，但地理背景、日常軟體與社群／彈幕語境改為台灣（不再保留外語彈幕或刻意設定在海外）。
　沒鎖定國家一律全面改台灣語境（LINE、夜店、笑死、在幹嘛、睡了嗎）。
・只動語言與生活文化，不動國籍、文化背景、劇情地名與組織。不得把所有角色磨成同一種台灣口語，也不得淡化冷漠、羞恥、偏執等原特徵。

【P1 開局簡介】
title（原文有名字就照用，沒有才依定位取）、shortDesc（一句話氛圍）、quote（一句符合氛圍或懸念的引言）、longDesc（2–4 段，第二人稱「你／他」，寫氛圍、關係、懸念與具體生活片段）。
・不得寫成說明書，禁用「本作、玩家、NPC、系統、機制、線性乙女遊戲、觸發告白」。
・不得提前爆雷原文要求隱藏的設定，也不得為了好寫而改關係或世界觀。

【nowFields】
・已內建、不要重複輸出：好感度（所有 NPC）／信任度、熟悉度（重要 NPC）／心動值、占有慾（可攻略對象）。
・只補劇本專屬，並依「屬性屬於誰」選 scope：世界的與玩家的 → global（例：掉馬值、獅院分）；每個角色都有的屬性 → important 與 romance 各一筆（例：學院、班級、職稱）；只有可攻略對象才有的 → romance（例：男主警戒度）。
・required：原文有明確數值觸發或硬性判定才 true。startVal／endVal／noEnd 依原文；原文沒寫範圍就不要自己編。

【社群貼文格式】僅當核心玩法包含社群貼文（X 小號、IG、Threads、論壇吃瓜）才在 systemPrompt 末尾附上對應平台的格式，並保留原文的發文情境與劇情規則。
${appContext.SOCIAL_POST_FORMAT}

【長文】
不得用「精簡版／核心版／重點版」代替完整結果。若這份原文超出你的輸出上限、無法一次輸出完整 JSON，就只輸出一行「NEED_CHUNK: 原因」，不要輸出一份看起來完整其實縮水的 JSON。

【輸出前自檢】
① 每個原區塊都有去向，沒有無理由消失的內容 ② systemPrompt 還讀得出「這是什麼模擬器、有幾條主線、核心懸念是什麼」 ③ 沒有多條規則併成一句、沒有只留結論 ④ 數值／條件／例外／分級／範例都在 ⑤ filteredItems 只有四類，且每筆皆標明原章節標題與開頭摘錄（不重貼整段冗長原文） ⑥ p3 ≤ 8、p4 ≤ 6，且沒有「導入 NPC」字樣 ⑦ 每個 select 都有三顆開關、沒有把「隨機／自定義」寫成選項。

【輸出】只輸出 <import_json>{...}</import_json>，不要說明、不要 Markdown 圍欄；雙引號、無註解、無額外欄位（worldbookRequireScript 除外）、空陣列用 []。
結構：{ title, shortDesc, quote, longDesc[], systemPrompt, p3Fields[], p4Fields[], nowFields[], worldbookTitle, worldbookDesc, worldbookRequireScript, worldbookEntries[], filteredItems[] }
p3/p4：{label, type:"short|long|select", options:[], placeholder}（select 另加 allowRandom, allowCustom, allowNote）
nowFields：{key, type:"number|text", scope:"romance|global|important|other", required, startVal, endVal, noEnd, defaultVal}
worldbookEntries：{title, description, strategy:"keyword|auto|constant", keys, content}
filteredItems：{title, category, reason, content}`;

 try {
   ti.rawLen = ti.rawText.length;
   const parsed = await analyzeRulebook(ti, systemGuide);
   if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
     throw new Error('AI 回傳格式不是物件，請重試或換模型');
   }
   const defaultTitle = ti.fileName.replace(/\.txt$/i, '') || '導入劇本';
   const longArr = Array.isArray(parsed.longDesc) ? parsed.longDesc : (parsed.longDesc ? [String(parsed.longDesc)] : []);

   // 過濾掉與固定基底重複的數值欄位
   const baseKeys = {};
   BASE_NOW_FIELDS.forEach(function (bf) { baseKeys[bf.scope + '::' + bf.key] = true; });
   const rawNow = Array.isArray(parsed.nowFields) ? parsed.nowFields : [];
   const overlayNow = [];
   rawNow.forEach(function (f) {
     if (!f || !f.key) return;
     const k = String(f.key).trim();
     const sc = ['global', 'romance', 'important', 'other'].indexOf(f.scope) >= 0 ? f.scope : 'romance';
     if (baseKeys[sc + '::' + k]) return;
     baseKeys[sc + '::' + k] = true;
     overlayNow.push({
       key: k,
       type: f.type === 'text' ? 'text' : 'number',
       scope: sc,
       required: f.required === true,
       enabled: true,
       startVal: f.startVal != null ? Number(f.startVal) : 0,
       endVal: f.endVal != null ? Number(f.endVal) : 100,
       noEnd: f.noEnd === true,
       defaultVal: f.defaultVal != null ? String(f.defaultVal) : ''
     });
   });

   ti.result = {
     title: String(parsed.title || defaultTitle).trim(),
     shortDesc: String(parsed.shortDesc || '').trim(),
     quote: String(parsed.quote || '').trim(),
     longDescText: longArr.join('\n\n'),
     systemPrompt: String(parsed.systemPrompt || '').trim(),
     p3Fields: Array.isArray(parsed.p3Fields) ? parsed.p3Fields.map(function (f) { return f || {}; }) : [],
     p4Fields: Array.isArray(parsed.p4Fields) ? parsed.p4Fields.map(function (f) { return f || {}; }) : [],
     includeInitFields: true,
     nowFields: overlayNow,
     worldbookTitle: String(parsed.worldbookTitle || (parsed.title || defaultTitle) + '・世界書').trim(),
     worldbookDesc: String(parsed.worldbookDesc || '由導入文件自動拆解的場景與細節世界書').trim(),
     worldbookRequireScript: String(parsed.worldbookRequireScript || '').trim(),
     worldbookEntries: (Array.isArray(parsed.worldbookEntries) ? parsed.worldbookEntries : []).map(function (e, i) {
       e = e || {};
       return {
         id: 'imp_e_' + i,
         enabled: true,
         title: String(e.title || '未命名條目').trim(),
         description: String(e.description || '').trim(),
         strategy: (e.strategy === 'constant' || e.strategy === 'auto') ? e.strategy : 'keyword',
         keys: String(e.keys || '').trim(),
         content: String(e.content || '').trim()
       };
     }),
     filteredItems: (Array.isArray(parsed.filteredItems) ? parsed.filteredItems : []).map(function (f, i) {
       f = f || {};
       return {
         id: 'imp_f_' + i,
         include: false,
         title: String(f.title || '過濾項目').trim(),
         category: String(f.category || '建議過濾').trim(),
         reason: String(f.reason || '').trim(),
         content: String(f.content || '').trim()
       };
     })
   };
   ti.loading = false;
   appContext.render(true);
 } catch (err) {
   ti.loading = false;
   ti.error = (err && err.message) ? err.message : String(err);
   appContext.render(true);
 }
}

function renderImportLedger(ti, r) {
  if (!ti || !r) return '';
  const rawLen = Number(ti.rawLen) || (ti.rawText ? String(ti.rawText).length : 0);
  const sysLen = String(r.systemPrompt || '').length;
  const formCount = (Array.isArray(r.p3Fields) ? r.p3Fields.length : 0) + (Array.isArray(r.p4Fields) ? r.p4Fields.length : 0);
  const wbCount = Array.isArray(r.worldbookEntries) ? r.worldbookEntries.length : 0;
  const flCount = Array.isArray(r.filteredItems) ? r.filteredItems.length : 0;
  const move = [];
  if (formCount) move.push('表單 ' + formCount + ' 題');
  if (wbCount) move.push('世界書 ' + wbCount + ' 條');
  if (flCount) move.push('過濾 ' + flCount + ' 項');
  return '<div class="summary-meta" style="flex-direction:column;align-items:flex-start;gap:7px">' +
    '<div class="row between" style="width:100%">' +
      '<span>原文 ' + rawLen + ' 字　→　systemPrompt ' + sysLen + ' 字</span>' +
    '</div>' +
    '<div class="tiny muted">移出：' + (move.length ? move.join('／') : '無') + '（明細見下方第 3–5 區）</div>' +
  '</div>';
}

/* 導入審核頁：把一題的「開關狀態」寫成一行白話。
   只有選項題（select）有三顆開關；一句話／一段話是自由輸入。 */
function describeImportField(f) {
  const o = f || {};
  const label = appContext.esc(o.label || '（未命名欄位）');
  const opts = (Array.isArray(o.options) && o.options.length) ? '（' + appContext.esc(o.options.join(' / ')) + '）' : '';
  if (o.type !== 'select') return label + opts + '〔自由輸入〕';
  const sw = [];
  if (o.allowRandom !== false) sw.push('隨機');
  if (o.allowCustom === true) sw.push('自定義');
  if (o.allowNote !== false) sw.push('補充');
  return label + opts + '〔開關：' + (sw.length ? sw.join('／') : '無') + '〕';
}

function renderTxtImportView() {
 const ti = appContext.state.txtImport;
 if (!ti) { appContext.state.view = 'scripts'; return renderScriptsView(); }

 if (ti.loading || ti.error) {
   return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
     '<div class="transit-wrap"><div class="transit-card">' +
       '<div class="transit-orb">' + appContext.icon(ti.error ? 'alertTriangle' : 'wand') + '</div>' +
       '<div class="mono tiny" style="color:var(--bright);letter-spacing:.1em">' + appContext.esc(ti.fileName) + '</div>' +
       '<div class="transit-title">' + appContext.esc(ti.error ? '導入分析失敗' : '正在讀你給的劇本…') + '</div>' +
       (ti.error
         ? '<div class="warn-banner" style="width:100%;text-align:left">' + appContext.icon('alertTriangle') + '<div>' + appContext.esc(ti.error) + '</div></div>' +
           '<div class="grid2" style="width:100%;padding-top:6px">' +
             '<button class="btn" data-act="txt-import-cancel">' + appContext.icon('arrowLeft') + '<span>返回導入</span></button>' +
             '<button class="btn btn-primary" data-act="txt-import-retry">' + appContext.icon('rotate') + '<span>重新分析</span></button>' +
           '</div>'
         : '<div class="transit-sub">' + appContext.esc(ti.progressText) + '</div>' +
           '<div class="grid2" style="width:100%;padding-top:6px"><button class="btn" data-act="txt-import-cancel">' + appContext.icon('arrowLeft') + '<span>取消</span></button></div>') +
     '</div></div>' +
   '</div></main>';
 }

 const r = ti.result;
 const open = ti.openSec || {};
 const nowOnCount = r.nowFields.filter(function (f) { return f.enabled; }).length;
 const wbOnCount = r.worldbookEntries.filter(function (e) { return e.enabled; }).length;
 const fltOnCount = r.filteredItems.filter(function (f) { return f.include; }).length;
 const scopeLabels = { global: '本局', romance: '可攻略', important: '重要NPC', other: '其他NPC' };

 return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
   '<div class="page-head">' +
     appContext.backButton('返回導入', 'txt-import-cancel') +
     '<h2 class="page-title">審核導入結果</h2>' +
     '<span class="tag">REVIEW</span>' +
   '</div>' +

   '<div class="hint">AI 已將「' + appContext.esc(ti.fileName) + '」的導入內容拆解完成。你可以直接修改文字、開關條目，確認無誤後點最下方寫入。</div>' +
   renderImportLedger(ti, r) +

   renderAccCard('basic', 'book', '1. 劇本基本與開局', r.title || '標題與簡介', open.basic,
     '<div class="field"><label class="label">劇本標題</label><input class="input" data-bind="txtImport.result.title" value="' + appContext.esc(r.title) + '"></div>' +
     '<div class="field"><label class="label">一句話簡介</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="txtImport.result.shortDesc">' + appContext.esc(r.shortDesc) + '</textarea></div>' +
     '<div class="field"><label class="label">開頭引言（選填）</label><textarea class="textarea auto-grow compact-auto" rows="1" data-bind="txtImport.result.quote">' + appContext.esc(r.quote) + '</textarea></div>' +
     '<div class="field"><label class="label">開局第一頁世界觀長文（空行分段）</label><textarea class="textarea" rows="5" data-bind="txtImport.result.longDescText">' + appContext.esc(r.longDescText) + '</textarea></div>'
   ) +

   renderAccCard('system', 'fileText', '2. 系統規則（System Prompt）', '完整保留 ' + r.systemPrompt.length + ' 字（僅剔除表單、過濾項與情境分支）', open.system,
     '<textarea class="textarea mono" rows="9" data-bind="txtImport.result.systemPrompt">' + appContext.esc(r.systemPrompt) + '</textarea>'
   ) +

   renderAccCard('fields', 'compass', '3. 數值疊加與開局欄位',
     '疊加數值 ' + nowOnCount + '/' + r.nowFields.length + ' 項・P3 ' + r.p3Fields.length + ' 項・P4 ' + r.p4Fields.length + ' 項',
     open.fields,
     '<div class="hint">已自動保留基底數值（本局動態＋重要 NPC／可攻略的好感度、信任度、熟悉度）。下方為本劇額外疊加的參數，可逐條開關：</div>' +
     (r.nowFields.length === 0
       ? '<div class="tiny muted">本劇無額外疊加數值，將直接使用基底預設。</div>'
       : r.nowFields.map(function (f, i) {
           return '<div class="fb-card" style="padding:8px 10px;' + (f.enabled ? '' : 'opacity:.5') + '">' +
             '<div class="row between">' +
               '<span class="row-wrap">' +
                 '<span class="mini-tag ' + (f.required ? '' : 'subtle') + '">' + (f.required ? '劇本指定' : '參考建議') + '</span>' +
                 '<strong style="font-size:12px">' + appContext.esc(f.key) + '</strong>' +
                 '<span class="tiny muted">' + appContext.esc(scopeLabels[f.scope] || f.scope) + ' · ' + (f.type === 'number' ? '數值' : '文字') + '</span>' +
               '</span>' +
               '<button class="switch ' + (f.enabled ? 'on' : '') + '" data-act="txt-import-toggle-now" data-i="' + i + '"></button>' +
             '</div>' +
           '</div>';
         }).join('')) +
     '<div class="row between" style="padding-top:8px;border-top:1px solid rgba(var(--border-rgb),.75)">' +
       '<span class="card-title" style="font-size:12px">套用客製化開局表單（P3 / P4）</span>' +
       '<button class="switch ' + (r.includeInitFields ? 'on' : '') + '" data-act="txt-import-toggle-fields"></button>' +
     '</div>' +
     (r.includeInitFields
       ? '<div class="stack" style="gap:6px">' +
           (r.p3Fields.length
             ? '<div class="tiny muted">【P3 關於你】' + r.p3Fields.map(describeImportField).join('；') + '</div>'
             : '') +
           (r.p4Fields.length
             ? '<div class="tiny muted">【P4 故事設定】' + r.p4Fields.map(describeImportField).join('；') + '</div>'
             : '') +
             '<div class="tiny muted">〔開關〕＝玩家在這題會看到的按鈕；導入後仍可在劇本編輯器逐題調整。</div>' +
         '</div>'
       : '<div class="tiny muted">已關閉：將沿用系統預設的開局表單。</div>')
   ) +

   renderAccCard('wb', 'bookmark', '4. 自動拆解的世界書條目', '將導入 ' + wbOnCount + ' / ' + r.worldbookEntries.length + ' 則條目', open.wb,
     '<div class="field"><label class="label">新世界書名稱</label><input class="input" data-bind="txtImport.result.worldbookTitle" value="' + appContext.esc(r.worldbookTitle) + '"></div>' +
     (r.worldbookEntries.length === 0
       ? '<div class="empty">未拆出獨立世界書條目</div>'
       : r.worldbookEntries.map(function (e, i) {
           const eb = 'txtImport.result.worldbookEntries.' + i;
           return '<div class="fb-card" style="' + (e.enabled ? '' : 'opacity:.55') + '">' +
             '<div class="row between">' +
               '<span class="row" style="gap:7px"><span class="strategy-tag ' + (e.strategy === 'constant' ? 'constant' : 'keyword') + '">' + (e.strategy === 'constant' ? '常駐' : '關鍵字') + '</span><strong style="font-size:12px">' + appContext.esc(e.title) + '</strong></span>' +
               '<button class="switch ' + (e.enabled ? 'on' : '') + '" data-act="txt-import-toggle-wb" data-i="' + i + '"></button>' +
             '</div>' +
             (e.strategy === 'keyword'
               ? '<input class="input" style="font-size:11px" data-bind="' + eb + '.keys" placeholder="觸發關鍵字（逗號分隔）" value="' + appContext.esc(e.keys) + '">'
               : '') +
             '<textarea class="textarea" rows="3" data-bind="' + eb + '.content">' + appContext.esc(e.content) + '</textarea>' +
           '</div>';
         }).join(''))
   ) +

   renderAccCard('filtered', 'alertTriangle', '5. 已自動過濾／衝突提醒',
     '共 ' + r.filteredItems.length + ' 項（預設不導入，已手動保留 ' + fltOnCount + ' 項）',
     open.filtered,
     (r.filteredItems.length === 0
       ? '<div class="empty">沒有偵測到衝突或需過濾的項目。</div>'
       : '<div class="warn-banner">' + appContext.icon('alertTriangle') + '<div>以下項目與通用世界書重複、與 XML 格式衝突，或可能造成角色 OOC，已預設關閉。若確定要併入 System Prompt，請手動開啟開關。</div></div>' +
         r.filteredItems.map(function (f, i) {
           return '<div class="fb-card" style="' + (f.include ? 'border-color:var(--warn-border)' : 'opacity:.72') + '">' +
             '<div class="row between">' +
               '<span class="row-wrap"><span class="mini-tag subtle">' + appContext.esc(f.category) + '</span><strong style="font-size:12px">' + appContext.esc(f.title) + '</strong></span>' +
               '<button class="switch ' + (f.include ? 'on' : '') + '" data-act="txt-import-toggle-filter" data-i="' + i + '"></button>' +
             '</div>' +
             '<div class="tiny" style="color:var(--warn-text)">原因：' + appContext.esc(f.reason) + '</div>' +
             '<div class="hint">' + appContext.esc(f.content) + '</div>' +
           '</div>';
         }).join(''))
   ) +

   '<div class="grid2" style="padding-top:6px">' +
     '<button class="btn btn-lg" data-act="txt-import-cancel">取消導入</button>' +
     '<button class="btn btn-primary btn-lg" data-act="txt-import-confirm">' + appContext.icon('check') + '<span>確認導入並建立劇本</span></button>' +
   '</div>' +
 '</div></main>';
}

function confirmTxtImport() {
 const ti = appContext.state.txtImport;
 if (!ti || !ti.result) return;
 const r = ti.result;

 let finalPrompt = String(r.systemPrompt || '').trim();
 const forced = r.filteredItems.filter(function (f) { return f.include && f.content; });
 if (forced.length) {
   finalPrompt += '\n\n【審核手動保留規則】\n' + forced.map(function (f) {
     return '・' + f.title + '：' + f.content;
   }).join('\n');
 }

 // 以固定基底為主，再疊加使用者勾選的額外數值
 const mergedNow = appContext.clone(BASE_NOW_FIELDS);
 r.nowFields.filter(function (f) { return f.enabled && f.key; }).forEach(function (f) {
   mergedNow.push({
     key: f.key,
     type: f.type,
     scope: f.scope,
     startVal: f.startVal,
     endVal: f.endVal,
     noEnd: f.noEnd,
     defaultVal: f.defaultVal
   });
 });

 const newScript = {
   id: 'sim_' + Date.now(),
   title: String(r.title || '導入劇本').trim(),
   subtitle: 'IMPORTED',
   tag: '已導入',
   status: 'new',
   savedNote: '',
   shortDesc: String(r.shortDesc || '由導入文件自動分析。').trim(),
   quote: String(r.quote || '').trim(),
   longDesc: String(r.longDescText || '').split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean),
   systemPrompt: finalPrompt,
   nowFields: mergedNow,
   source: ti.fileName
 };

 if (r.includeInitFields) {
   if (r.p3Fields.length) newScript.p3Fields = r.p3Fields;
   if (r.p4Fields.length) newScript.p4Fields = r.p4Fields;
 }
 ensureScriptSchema(newScript);
 appContext.state.scripts.push(newScript);

 const enabledWb = r.worldbookEntries.filter(function (e) { return e.enabled && e.content; });
 if (enabledWb.length) {
   appContext.state.worldbooks.push({
     id: 'wb_' + Date.now(),
     title: String(r.worldbookTitle || (newScript.title + '・世界書')).trim(),
     description: String(r.worldbookDesc || '').trim(),
     enabled: true,
     requireScript: String(r.worldbookRequireScript || '').trim(),
     entries: enabledWb.map(function (e, idx) {
       return {
         id: 'entry_' + Date.now() + '_' + idx,
         title: e.title,
         description: e.description,
         enabled: true,
         strategy: e.strategy,
         position: 'after_char',
         keys: e.keys,
         secondaryKeys: '',
         scanDepth: 4,
         depth: 4,
         order: 100 + idx,
         probability: 100,
         content: e.content
       };
     })
   });
 }

 appContext.state.txtImport = null;
 appContext.state.view = 'scripts';
 appContext.saveNow();
 appContext.render(true);
 appContext.showToast('已導入劇本「' + newScript.title + '」' + (enabledWb.length ? '與 ' + enabledWb.length + ' 則世界書條目' : ''));
}

function normalizeFieldList(list) {
  const arr = Array.isArray(list) ? list : [];
  return arr.map(function (f, i) {
    const o = f || {};
    const type = appContext.SF_TYPE_IDS.indexOf(o.type) >= 0 ? o.type : 'short';
    return {
      id: (typeof o.id === 'string' && o.id) ? o.id : ('f_' + i),
      label: typeof o.label === 'string' ? o.label : '',
      type: type,
      options: Array.isArray(o.options) ? o.options.map(function (x) { return String(x == null ? '' : x); }) : [],
      allowRandom: o.allowRandom !== false,
      allowCustom: o.allowCustom === true,
      allowNote: o.allowNote !== false,
      placeholder: typeof o.placeholder === 'string' ? o.placeholder : ''
    };
  });
}

function ensureScriptSchema(s) {
  if (!s) return null;
  if (typeof s.systemPrompt !== 'string') s.systemPrompt = '';
  if (!Array.isArray(s.p3Fields)) {
    s.p3Fields = [
      { id: 'f_name', label: '姓名', type: 'short', options: [], placeholder: '請輸入你的姓名' },
      { id: 'f_age', label: '年齡', type: 'short', options: [], placeholder: '須成年' },
      { id: 'f_id', label: '身份', type: 'select', options: ['娛樂圈', '音樂產業', '五月天團隊', '上班族', '自由工作者', '學生', '粉絲歌迷'], placeholder: '可自定義補充' },
      { id: 'f_rel', label: '和他的關係', type: 'select', options: ['陌生人', '見過幾次', '普通朋友', '熟識好友', '曖昧中', '交往中', '前任重逢'], placeholder: '' },
      { id: 'f_appearance', label: '外貌、身材、穿衣風格', type: 'long', options: [], placeholder: '（留白或自由描述）' },
      { id: 'f_personality', label: '性格、說話習慣', type: 'long', options: [], placeholder: '（留白或自由描述）' }
    ];
  }
  if (!Array.isArray(s.p4Fields)) {
    s.p4Fields = [
      { id: 'f_type', label: '你想要的故事', type: 'select', options: ['溫暖日常', '慢熱曖昧', '雙向暗戀', '拉扯虐戀', '破鏡重圓', '穩定交往'], placeholder: '' },
      { id: 'f_pace', label: '感情的步調', type: 'select', options: ['極慢熱', '自然發展', '快速升溫', '忽冷忽熱'], placeholder: '' },
      { id: 'f_tone', label: '故事的口味', type: 'select', options: ['很寫實', '偏寫實', '一半一半', '偏戲劇', '狗血韓劇'], placeholder: '' }
    ];
  }
  s.p3Fields = normalizeFieldList(s.p3Fields);
  s.p4Fields = normalizeFieldList(s.p4Fields);
  if (!Array.isArray(s.nowFields)) {
    s.nowFields = [
      { key: '世界動態', type: 'text', scope: 'global', defaultVal: '' },
      { key: '目前局勢／還懸著的事', type: 'text', scope: 'global', defaultVal: '' },
      { key: '好感度', type: 'number', scope: 'other', startVal: 0, endVal: 100, noEnd: false },
      { key: '好感度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
      { key: '信任度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
      { key: '熟悉度', type: 'number', scope: 'important', startVal: 0, endVal: 100, noEnd: false },
      { key: '好感度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '信任度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '熟悉度', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '心動值', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false },
      { key: '占有慾', type: 'number', scope: 'romance', startVal: 0, endVal: 100, noEnd: false }
    ];
  }
  s.nowFields = s.nowFields.map(function (f) {
    const o = f || {};
    const start = Number(o.startVal);
    const end = Number(o.endVal);
    let scope = o.scope;
    if (scope === 'all_npc') scope = 'important';
    if (scope === 'protag') scope = 'romance';
    if (['global', 'romance', 'important', 'other'].indexOf(scope) < 0) scope = 'global';
    return {
      key: typeof o.key === 'string' ? o.key : '',
      type: o.type === 'number' ? 'number' : 'text',
      scope: scope,
      defaultVal: o.defaultVal == null ? '' : o.defaultVal,
      startVal: isNaN(start) ? 0 : start,
      endVal: isNaN(end) ? 100 : end,
      noEnd: o.noEnd === true
    };
  });

  // 把「同名又同範圍」的重複欄位清掉，只留第一筆（v2.87 起；只清完全重複的，不同範圍不動）
  if (s.nowFields.length) {
    const seenField = {};
    s.nowFields = s.nowFields.filter(function (f) {
      const dedupeKey = String(f.key || '').trim() + '|' + (f.scope || 'global');
      if (seenField[dedupeKey]) return false;
      seenField[dedupeKey] = true;
      return true;
    });
  }

  // 好感度為各 NPC 層級的必備數值，統一套用數值型態
  s.nowFields.forEach(function (f) {
    if (isLockedAffinityField(f)) f.type = 'number';
  });

  // 基底數值：所有 NPC 好感度；重要 NPC 再＋信任度／熟悉度；可攻略再＋心動值／占有慾
  // （v4.2 阿信劇本 noAffinity：完全不使用數值）
  if (!s.noAffinity) {
    const baseNpc = [
      { key: '好感度', scope: 'other' },
      { key: '好感度', scope: 'important' },
      { key: '信任度', scope: 'important' },
      { key: '熟悉度', scope: 'important' },
      { key: '好感度', scope: 'romance' },
      { key: '信任度', scope: 'romance' },
      { key: '熟悉度', scope: 'romance' },
      { key: '心動值', scope: 'romance' },
      { key: '占有慾', scope: 'romance' }
    ];
    const missing = baseNpc.filter(function (bf) {
      return !s.nowFields.some(function (f) {
        return (f.scope || 'global') === bf.scope && String(f.key || '').trim() === bf.key;
      });
    });
    for (let bi2 = missing.length - 1; bi2 >= 0; bi2--) {
      s.nowFields.unshift({ key: missing[bi2].key, type: 'number', scope: missing[bi2].scope, startVal: 0, endVal: 100, noEnd: false });
    }
  }

  return s;
}

function isLockedAffinityField(f) {
  if (!f) return false;
  const k = String(f.key || '').trim();
  const sc = f.scope;
  if (['romance', 'important', 'other'].indexOf(sc) < 0) return false;
  if (k === '好感度') return true;
  if ((k === '信任度' || k === '熟悉度') && (sc === 'important' || sc === 'romance')) return true;
  if ((k === '心動值' || k === '占有慾') && sc === 'romance') return true;
  return false;
}

function getGlobalNowFields(script) {
  if (!script) return [];
  ensureScriptSchema(script);
  return (script.nowFields || []).filter(function (f) {
    return String(f.key || '').trim() && (f.scope || 'global') === 'global';
  });
}

function getNpcCustomFields(script, c) {
  if (!script) return [];
  ensureScriptSchema(script);
  if (!c || c.isPlayer) return [];
  const targetScope = c.romanceable ? 'romance' : (c.tier === 'important' ? 'important' : 'other');
  return (script.nowFields || []).filter(function (f) {
    return String(f.key || '').trim() && f.scope === targetScope;
  });
}

function initNowValuesForScript(s) {
  ensureScriptSchema(s);
  const vals = {};
  (s.nowFields || []).forEach(function (f) {
    if ((f.scope || 'global') !== 'global') return;
    const k = String(f.key || '').trim();
    if (!k) return;
    if (f.type === 'number') {
      vals[k] = f.startVal != null ? Number(f.startVal) : 0;
    } else {
      vals[k] = f.defaultVal != null ? String(f.defaultVal) : '';
    }
  });
  return vals;
}

// 刻意保留（稽核 MIX-04）：開編輯器時會補齊劇本缺的欄位（ensureScriptSchema），按「取消」不會還原這一步。
// 這是刻意的防呆：欄位不齊畫面會壞。
function renderScriptEditView() {
  const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
  if (!s) { appContext.state.view = 'scripts'; return renderScriptsView(); }
  ensureScriptSchema(s);
  const si = appContext.state.scripts.indexOf(s);
  const base = 'scripts.' + si;
  const open = appContext.state.scriptEditOpen || {};
  const longText = Array.isArray(s.longDesc) ? s.longDesc.join('\n\n') : '';
  const isBuiltin = !!appContext.getBuiltinScriptSource(s.id);

  return '<main class="main settings settings-booklet settings-inner-page" id="main"><div class="settings-wrap">' +
    '<div class="page-head">' +
      appContext.backButton('返回', 'view-scripts') +
      '<h2 class="page-title">編輯劇本</h2>' +
      '<div class="row" style="gap:6px;justify-self:end">' +
        (isBuiltin && s.userEdited ? '<button class="btn" data-act="script-reset-default">' + appContext.icon('rotate') + '<span>還原預設</span></button>' : '') +
        '<button class="btn btn-primary" data-act="script-edit-save">' + appContext.icon('check') + '<span>保存</span></button>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field"><label class="label">劇本標題</label>' +
        '<input class="input" data-bind="' + base + '.title" placeholder="劇本標題" value="' + appContext.esc(s.title) + '"></div>' +
      '<div class="field"><label class="label">一句話簡介</label>' +
        '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.shortDesc" placeholder="一句話描述這個劇本...">' + appContext.esc(s.shortDesc) + '</textarea></div>' +
    '</div>' +

    renderAccCard('system', 'fileText', '系統規則（System Prompt）',
      s.systemPrompt ? '已填寫 ' + s.systemPrompt.length + ' 字' : '去除角色與初始化後的核心規則',
      open.system,
      '<div class="hint">此區存放整理後的核心系統規則（不含角色設定與初始化流程）。</div>' +
      '<textarea class="textarea mono" rows="10" data-bind="' + base + '.systemPrompt" placeholder="貼上或微調 AI 整理後的 System Prompt...">' + appContext.esc(s.systemPrompt) + '</textarea>'
    ) +

    renderAccCard('opening', 'book', '開局設定',
      s.shortDesc || '世界觀簡介・開局第一頁給玩家看',
      open.opening,
      '<div class="row between"><span class="label">世界觀簡介</span><span class="tiny muted">開局第一頁給玩家看</span></div>' +
      '<textarea class="textarea" rows="7" data-script-longdesc="' + si + '" placeholder="輸入開局第一頁的世界觀與開場文字（以空白行分段）...">' + appContext.esc(longText) + '</textarea>' +
      '<div class="field"><label class="label">開頭引言（選填）</label>' +
        '<textarea class="textarea auto-grow compact-auto" rows="1" data-bind="' + base + '.quote" placeholder="例：「有些人，認識很久才開始心動。」">' + appContext.esc(s.quote || '') + '</textarea></div>'
    ) +

    renderAccCard('player', 'users', '玩家資料',
      s.p3Fields.length + ' 項',
      open.player,
      '<div class="row between"><span class="hint">開局時玩家要填的資料</span>' +
        '<button class="btn" data-act="sf-add" data-group="p3Fields">' + appContext.icon('plus') + '<span>新增欄位</span></button></div>' +
      renderFieldBuilderList(si, 'p3Fields', s.p3Fields)
    ) +

    renderAccCard('story', 'sliders', '故事設定',
      s.p4Fields.length + ' 項',
      open.story,
      '<div class="row between"><span class="hint">開局時玩家要選的劇情走向與風格</span>' +
        '<button class="btn" data-act="sf-add" data-group="p4Fields">' + appContext.icon('plus') + '<span>新增欄位</span></button></div>' +
      renderFieldBuilderList(si, 'p4Fields', s.p4Fields)
    ) +

    renderAccCard('now', 'compass', '數值 / 狀態',
      s.nowFields.length + ' 項',
      open.now,
      (function () {
        const tabs = [
          { id: 'global', label: '本局／玩家' },
          { id: 'romance', label: '可攻略' },
          { id: 'important', label: '重要 NPC' },
          { id: 'other', label: '其他 NPC' }
        ];
        const curTab = appContext.state.scriptNowTab || 'global';
        const filtered = s.nowFields
          .map(function (f, idx) { return { f: f, fi: idx }; })
          .filter(function (x) { return (x.f.scope || 'global') === curTab; });

        return '<div class="opt-grid">' +
          tabs.map(function (t) {
            return '<button class="opt-pill ' + (curTab === t.id ? 'on' : '') + '" data-act="script-now-tab" data-tab="' + t.id + '">' + t.label + '</button>';
          }).join('') +
        '</div>' +
        '<div class="row between"><span class="hint">此分頁的欄位會套用到對應對象</span>' +
          '<button class="btn" data-act="script-now-add">' + appContext.icon('plus') + '<span>新增欄位</span></button></div>' +
        (filtered.length === 0
          ? '<div class="empty">此分頁目前沒有欄位，點擊右上角「新增欄位」建立。</div>'
          : filtered.map(function (item) {
              const f = item.f, fi = item.fi;
              const nb = base + '.nowFields.' + fi;
              const isNum = f.type === 'number';
              const locked = isLockedAffinityField(f);
              return '<div class="editor-msg">' +
                '<div class="editor-msg-top">' +
                  '<input class="input grow" data-bind="' + nb + '.key" placeholder="欄位名稱（例：好感度 / 掉馬度）" value="' + appContext.esc(f.key) + '"' + (locked ? ' disabled' : '') + '>' +
                  (locked
                    ? '<span class="mini-tag subtle">必備</span>'
                    : '<button class="icon-del" data-act="script-now-del" data-i="' + fi + '" aria-label="刪除此欄位">' + appContext.icon('trash') + '</button>') +
                '</div>' +
                '<div class="row" style="gap:6px">' +
                  '<span class="tiny muted">類型</span>' +
                  '<select class="select-mini" style="flex:0 0 96px;min-width:0" data-act="script-now-type" data-i="' + fi + '"' + (locked ? ' disabled' : '') + '>' +
                    '<option value="text"' + (!isNum ? ' selected' : '') + '>文字</option>' +
                    '<option value="number"' + (isNum ? ' selected' : '') + '>數值</option>' +
                  '</select>' +
                '</div>' +
                (isNum
                  ? '<div class="grid2">' +
                      '<div class="field"><label class="label">起始值</label>' +
                        '<input class="input mono" type="number" data-bind="' + nb + '.startVal" data-type="number" placeholder="0" value="' + appContext.esc(f.startVal != null ? f.startVal : 0) + '"></div>' +
                      '<div class="field"><label class="label">結束值（上限）</label>' +
                        '<input class="input mono" type="number" data-bind="' + nb + '.endVal" data-type="number" placeholder="' + (f.noEnd ? '無上限' : '100') + '" value="' + (f.noEnd ? '' : appContext.esc(f.endVal != null ? f.endVal : 100)) + '"' + (f.noEnd ? ' disabled' : '') + '></div>' +
                    '</div>' +
                    '<div class="row between" style="padding-top:2px">' +
                      '<span class="tiny muted">無結束值（不設上限）</span>' +
                      '<button class="switch ' + (f.noEnd ? 'on' : '') + '" data-act="script-now-noend" data-i="' + fi + '"></button>' +
                    '</div>'
                  : '<input class="input" data-bind="' + nb + '.defaultVal" placeholder="初始值（選填）" value="' + appContext.esc(f.defaultVal || '') + '">') +
              '</div>';
            }).join(''));
      })()
    ) +
  '</div></main>';
}

function renderAccCard(secKey, icName, title, sub, isOpen, bodyHTML) {
  return '<div class="acc-card">' +
    '<button class="acc-head" data-act="script-sec-toggle" data-sec="' + secKey + '">' +
      '<span class="nav-icon" style="width:36px;height:36px">' + appContext.icon(icName) + '</span>' +
      '<span class="nav-text"><span class="nav-title">' + appContext.esc(title) + '</span>' +
        '<span class="nav-desc">' + appContext.esc(sub) + '</span></span>' +
      '<span class="nav-arrow">' + appContext.icon(isOpen ? 'chevronUp' : 'chevronDown') + '</span>' +
    '</button>' +
    (isOpen ? '<div class="acc-body">' + bodyHTML + '</div>' : '') +
  '</div>';
}

function renderFieldBuilderList(si, group, list) {
  if (!list.length) return '<div class="empty">尚無欄位，點擊右上角「新增欄位」建立。</div>';
  return list.map(function (f, fi) {
    const fb = 'scripts.' + si + '.' + group + '.' + fi;
    const opts = Array.isArray(f.options) ? f.options : [];
    const optInputId = 'sf-opt-' + group + '-' + fi;
    return '<div class="fb-card">' +

      '<div class="fb-top">' +
        '<input class="input grow" data-bind="' + fb + '.label" placeholder="欄位名稱（例：姓名 / 身份 / 想發展的關係）" value="' + appContext.esc(f.label) + '">' +
        '<button class="icon-move" data-act="sf-move" data-group="' + group + '" data-i="' + fi + '" data-dir="-1" aria-label="上移">↑</button>' +
        '<button class="icon-move" data-act="sf-move" data-group="' + group + '" data-i="' + fi + '" data-dir="1" aria-label="下移">↓</button>' +
        '<button class="icon-del" data-act="sf-del" data-group="' + group + '" data-i="' + fi + '" aria-label="刪除此欄位">' + appContext.icon('trash') + '</button>' +
      '</div>' +

      '<div class="seg-ctrl">' +
        appContext.SF_TYPES.map(function (tp) {
          return '<button class="seg-btn ' + (f.type === tp.id ? 'on' : '') + '" data-act="sf-type" data-group="' + group + '" data-i="' + fi + '" data-type="' + tp.id + '">' + tp.label + '</button>';
        }).join('') +
      '</div>' +

      (f.type === 'select'
        ? '<div class="chip-list">' +
            (opts.length
              ? opts.map(function (o, oi) {
                  return '<span class="opt-chip">' + appContext.esc(o) +
                    '<button data-act="sf-opt-del" data-group="' + group + '" data-i="' + fi + '" data-oi="' + oi + '" aria-label="移除選項">' + appContext.icon('close') + '</button>' +
                  '</span>';
                }).join('')
              : '<span class="tiny muted">尚未新增選項</span>') +
          '</div>' +
          '<div class="row" style="gap:6px">' +
            '<input class="input grow" id="' + optInputId + '" placeholder="輸入選項，可用 / 一次新增多個">' +
            '<button class="btn" data-act="sf-opt-add" data-group="' + group + '" data-i="' + fi + '" data-input="' + optInputId + '">' + appContext.icon('plus') + '<span>加入</span></button>' +
          '</div>' +
          '<div class="row between" style="padding-top:2px">' +
            '<span class="tiny muted">允許隨機</span>' +
            '<button class="switch ' + (f.allowRandom !== false ? 'on' : '') + '" data-act="sf-toggle-random" data-group="' + group + '" data-i="' + fi + '"></button>' +
          '</div>' +
          '<div class="row between" style="padding-top:2px">' +
            '<span class="tiny muted">允許自定義</span>' +
            '<button class="switch ' + (f.allowCustom === true ? 'on' : '') + '" data-act="sf-toggle-custom" data-group="' + group + '" data-i="' + fi + '"></button>' +
          '</div>' +
          '<div class="row between" style="padding-top:2px">' +
            '<span class="tiny muted">允許玩家補充這題</span>' +
            '<button class="switch ' + (f.allowNote !== false ? 'on' : '') + '" data-act="sf-toggle-note" data-group="' + group + '" data-i="' + fi + '"></button>' +
          '</div>'
        : '') +

      '<input class="input" data-bind="' + fb + '.placeholder" placeholder="提示文字（玩家看到的說明，選填）" value="' + appContext.esc(f.placeholder) + '">' +

    '</div>';
  }).join('');
}

/* 真的刪除劇本（已由確認彈窗同意）：連同該劇本的所有存檔一起移除 */
function deleteScriptById(id) {
  const target = appContext.state.scripts.find(function (s) { return s && s.id === id; });
  appContext.state.confirmScriptId = '';
  if (!target) return;
  if (appContext.getBuiltinScriptSource(id)) { appContext.showToast('內建劇本無法刪除'); return; }
  const deletingActive = appContext.state.activeScriptId === id;
  if (deletingActive && appContext.guardNotGenerating('刪除目前劇本')) return;
  appContext.state.scripts = appContext.state.scripts.filter((s) => s.id !== id);
  appContext.state.saves = (appContext.state.saves || []).filter((s) => s.scriptId !== id);
  if (deletingActive) {
    // 刪除正在遊玩的劇本時，同步清掉整局狀態，避免首頁／遊戲殘留舊回合
    appContext.state.activeScriptId = '';
    appContext.state.turns = [];
    appContext.state.meta = { time: '', location: '' };
    appContext.state.nowValues = {};
    appContext.state.nowState = { betweenUs: '', hisFocus: '', bandStatus: '', unresolved: '', worldStatus: '' };
    appContext.state.charNow = {};
    appContext.state.storyEngine = '';
    appContext.state.initSummary = '';
    appContext.state.runInitAnswers = null;
    appContext.state.activeProtagonistIds = [];
    appContext.state.choices = [];
    appContext.state.selectedChoiceKeys = [];
    appContext.state.storySummary = appContext.clone(appContext.DEFAULTS.storySummary);
    appContext.state.simulatorTitle = '五月天模擬器';
    appContext.state.searchQuery = '';
    appContext.state.freeText = '';
    appContext.state.view = 'scripts';
  }
  if (appContext.state.init && appContext.state.init.scriptId === id) {
    appContext.state.init = appContext.defaultInitDraft('', appContext.state.activeProtagonistIds);
  }
  appContext.saveSoon();
  appContext.render(true);
  appContext.showToast(deletingActive ? '已移除劇本並清空本局進度' : '已移除該劇本');
}

/* ---------- 按鈕操作 ---------- */
function handleAction(act, e, d) {
  switch (act) {
    case 'open-cast-from-banner':
      appContext.state.sidebarOpen = true;
      appContext.state.sidebarPage = 'characters';
      appContext.render();
      break;

    case 'cast-toggle-enabled': {
      if (e) e.stopPropagation();
      const sc = appContext.state.view === 'init' ? appContext.getScript(appContext.state.init.scriptId) : appContext.getActiveScriptObj();
      if (!sc) return;
      const cast = appContext.ensureScriptCast(sc);
      const entry = cast.members[d.id];
      if (!entry) return;
      entry.enabled = !entry.enabled;
      if (!entry.enabled) entry.romanceable = false;
      appContext.syncProtagIdsFromCast(sc);
      appContext.saveSoon();
      appContext.render();
      appContext.showToast(entry.enabled ? '已恢復在本劇本登場' : '已關閉本劇本登場（資料已保留，不會進入 AI prompt）');
      break;
    }

    case 'cast-toggle-romance': {
      const sc = appContext.state.view === 'init' ? appContext.getScript(appContext.state.init.scriptId) : appContext.getActiveScriptObj();
      if (!sc) return;
      const cast = appContext.ensureScriptCast(sc);
      const target = cast.members[d.id] || (cast.npcs || []).find(function (x) { return x.id === d.id; });
      if (!target) return;
      if (target.enabled === false) { appContext.showToast('請先讓他在本劇本登場'); return; }
      target.romanceable = !target.romanceable;
      if (target.romanceable) target.tier = 'important';
      appContext.syncProtagIdsFromCast(sc);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'cast-toggle-tier': {
      const sc = appContext.state.view === 'init' ? appContext.getScript(appContext.state.init.scriptId) : appContext.getActiveScriptObj();
      if (!sc) return;
      const cast = appContext.ensureScriptCast(sc);
      const target = cast.members[d.id] || (cast.npcs || []).find(function (x) { return x.id === d.id; });
      if (!target) return;
      const next = (d.tier === 'important' || d.tier === 'other') ? d.tier : (target.tier === 'important' ? 'other' : 'important');
      if (next === 'other' && target.romanceable) {
        appContext.showToast('可攻略角色不能切換為其他 NPC，請先關閉「可攻略」');
        return;
      }
      target.tier = next;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'cast-npc-add': {
      const sc = appContext.getActiveScriptObj();
      if (!sc) return;
      const cast = appContext.ensureScriptCast(sc);
      const npc = {
        id: 'npc_' + Date.now(),
        name: '新 NPC',
        role: '',
        age: '',
        relation: '',
        avatarMain: '',
        isPlayer: false,
        tier: 'other',
        romanceable: false,
        profile: { appearance: '', personality: '', speech: '', habits: '', background: '' }
      };
      cast.npcs.push(npc);
      appContext.state.activeCharId = npc.id;
      appContext.state.sidebarPage = 'char-detail';
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已在本劇本新增 NPC');
      break;
    }

    case 'cast-npc-del': {
      const sc = appContext.getActiveScriptObj();
      if (!sc) return;
      const cast = appContext.ensureScriptCast(sc);
      const target = (cast.npcs || []).find(function (x) { return x.id === d.id; });
      if (!target) return;
      const npcId = d.id;
      appContext.openAppConfirm({
        title: '刪除 NPC',
        lead: '確定要從本劇本刪除「' + (target.name || '此 NPC') + '」嗎？',
        iconName: 'trash',
        confirmLabel: '確定刪除',
        danger: true,
        onConfirm: function () {
          const curSc = appContext.getActiveScriptObj();
          if (!curSc) return;
          const curCast = appContext.ensureScriptCast(curSc);
          curCast.npcs = curCast.npcs.filter(function (x) { return x.id !== npcId; });
          if (appContext.state.charNow) delete appContext.state.charNow[npcId];
          appContext.state.activeCharId = '';
          appContext.state.sidebarPage = 'characters';
          appContext.saveSoon();
          appContext.render();
          appContext.showToast('已刪除 NPC');
        }
      });
      break;
    }

    case 'cast-clear-override': {
      const sc = appContext.getActiveScriptObj();
      if (!sc) return;
      const cast = appContext.ensureScriptCast(sc);
      if (d.id === 'char_player') { cast.player.avatarMain = ''; cast.player.avatarMainCleared = true; }
      else if (cast.members[d.id]) cast.members[d.id].avatarOverride = '';
      else {
        const npc = (cast.npcs || []).find(function (x) { return x.id === d.id; });
        if (npc) npc.avatarMain = '';
      }
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'cast-reset-mayday':
      appContext.openConfirmModal('resetMayday');
      break;

    case 'cast-ai-adapt': {
      const sc = appContext.getActiveScriptObj();
      if (!sc || appContext.state.isGenerating) return;
      if (appContext.state.isAdaptingCast) { appContext.showToast('AI 正在重新適配，請稍候…'); return; }
      appContext.state.isAdaptingCast = true;
      appContext.showToast('AI 正在重新適配本劇本角色…');
      appContext.runCastAdapt(sc, appContext.state.initSummary || '').then(function (r) {
        appContext.render();
        appContext.showToast(r.ok ? '已完成角色世界觀適配（' + r.meta.verdict + '）' : '適配失敗，成員設定維持原樣');
      }).finally(function () {
        appContext.state.isAdaptingCast = false;
      });
      break;
    }

    case 'view-scripts':
      appContext.state.view = 'scripts';
      appContext.state.editingTitle = false;
      appContext.state.sidebarOpen = false;
      appContext.state.exitModalOpen = false;
      appContext.render(true);
      break;

    case 'script-add-toggle':
      appContext.state.addingScript = !appContext.state.addingScript;
      appContext.render();
      break;

    case 'script-add-save': {
      const title = String(appContext.state.newScriptDraft.title || '').trim();
      if (!title) { appContext.showToast('請輸入劇本名稱'); return; }
      appContext.state.scripts.push({
        id: 'sim_' + Date.now(),
        title: title,
        subtitle: 'CUSTOM SCRIPT',
        tag: '自訂劇本',
        status: 'new',
        savedNote: '',
        shortDesc: String(appContext.state.newScriptDraft.shortDesc || '').trim() || '自訂模擬器劇本。',
        quote: String(appContext.state.newScriptDraft.quote || '').trim(),
        longDesc: [String(appContext.state.newScriptDraft.shortDesc || '').trim() || '自訂模擬器劇本介紹。'],
        source: '手動建立'
      });
      appContext.state.newScriptDraft = { title: '', shortDesc: '', quote: '' };
      appContext.state.addingScript = false;
      appContext.saveSoon();
      appContext.render();
      appContext.showToast('已新增劇本「' + title + '」');
      break;
    }

    case 'script-del': {
      if (appContext.getBuiltinScriptSource(d.id)) {
        appContext.showToast('內建劇本無法刪除');
        return;
      }
      if (d.id === appContext.state.activeScriptId && appContext.guardNotGenerating('刪除目前劇本')) return;
      if (!appContext.state.scripts.some((s) => s.id === d.id)) return;
      appContext.state.confirmScriptId = d.id;
      appContext.openConfirmModal('deleteScript');
      break;
    }

    case 'script-edit-open':
      appContext.state.editingScriptId = d.id;
      appContext.state.view = 'script-edit';
      appContext.render(true);
      break;

    case 'script-edit-save':
      appContext.saveNow();
      appContext.showToast('已保存劇本設定');
      break;

    case 'script-reset-default': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      if (!s) return;
      const src = appContext.getBuiltinScriptSource(s.id);
      if (!src) return;
      const scriptId = s.id;
      appContext.openAppConfirm({
        title: '還原預設劇本',
        lead: '確定要將「' + s.title + '」還原成最新預設內容嗎？',
        detail: '你對這個劇本所做的修改都會被還原（本劇本的角色與玩家設定會保留）。',
        iconName: 'rotate',
        confirmLabel: '確定還原',
        danger: true,
        onConfirm: function () {
          const cur = appContext.state.scripts.find((x) => x.id === scriptId);
          if (!cur) return;
          const idx = appContext.state.scripts.indexOf(cur);
          const fresh = appContext.mergeBuiltinScript(cur, src);
          delete fresh.userEdited;
          appContext.state.scripts[idx] = fresh;
          appContext.saveNow();
          appContext.render(true);
          appContext.showToast('已將「' + fresh.title + '」還原成最新預設內容');
        }
      });
      break;
    }

    case 'script-sec-toggle':
      if (appContext.state.view === 'txt-import' && appContext.state.txtImport) {
        if (!appContext.state.txtImport.openSec) appContext.state.txtImport.openSec = {};
        appContext.state.txtImport.openSec[d.sec] = !appContext.state.txtImport.openSec[d.sec];
      } else {
        if (!appContext.state.scriptEditOpen) appContext.state.scriptEditOpen = {};
        appContext.state.scriptEditOpen[d.sec] = !appContext.state.scriptEditOpen[d.sec];
      }
      appContext.render();
      break;

    case 'txt-import-retry':
      runTxtAnalysis();
      break;

    case 'txt-import-toggle':
      appContext.state.txtImportOpen = !appContext.state.txtImportOpen;
      appContext.render();
      break;

    case 'txt-import-mode-toggle':
      appContext.state.txtImportMode = appContext.state.txtImportMode === 'file' ? 'paste' : 'file';
      appContext.render();
      break;

    case 'txt-paste-start':
      beginTxtImport(appContext.state.txtPasteDraft && appContext.state.txtPasteDraft.text, appContext.state.txtPasteDraft && appContext.state.txtPasteDraft.name);
      break;

    case 'txt-import-cancel':
      appContext.state.txtImport = null;
      appContext.state.view = 'scripts';
      appContext.render(true);
      break;

    case 'txt-import-toggle-fields':
      if (appContext.state.txtImport && appContext.state.txtImport.result) {
        appContext.state.txtImport.result.includeInitFields = !appContext.state.txtImport.result.includeInitFields;
        appContext.render();
      }
      break;

    case 'txt-import-toggle-now': {
      const f = appContext.state.txtImport && appContext.state.txtImport.result && appContext.state.txtImport.result.nowFields[Number(d.i)];
      if (f) { f.enabled = !f.enabled; appContext.render(); }
      break;
    }

    case 'txt-import-toggle-wb': {
      const e = appContext.state.txtImport && appContext.state.txtImport.result && appContext.state.txtImport.result.worldbookEntries[Number(d.i)];
      if (e) { e.enabled = !e.enabled; appContext.render(); }
      break;
    }

    case 'txt-import-toggle-filter': {
      const f = appContext.state.txtImport && appContext.state.txtImport.result && appContext.state.txtImport.result.filteredItems[Number(d.i)];
      if (f) { f.include = !f.include; appContext.render(); }
      break;
    }

    case 'txt-import-confirm':
      confirmTxtImport();
      break;

    case 'sf-add': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      if (!s) return;
      ensureScriptSchema(s);
      s[d.group].push({ id: 'f_' + Date.now(), label: '', type: 'short', options: [], allowRandom: true, allowCustom: false, allowNote: true, placeholder: '' });
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-del': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      if (!s || !Array.isArray(s[d.group])) return;
      s[d.group].splice(Number(d.i), 1);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-move': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const list = s && s[d.group];
      if (!Array.isArray(list)) return;
      const idx = Number(d.i);
      const to = idx + Number(d.dir);
      if (to < 0 || to >= list.length) return;
      const item = list.splice(idx, 1)[0];
      list.splice(to, 0, item);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-type': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.type = d.type;
      if (f.type === 'select' && !Array.isArray(f.options)) f.options = [];
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-opt-add': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      const inp = document.getElementById(d.input);
      if (!f || !inp) return;
      const parts = String(inp.value || '').split(/[\/／]/).map((x) => x.trim()).filter(Boolean);
      if (!parts.length) return;
      if (!Array.isArray(f.options)) f.options = [];
      parts.forEach((p) => { if (!f.options.includes(p)) f.options.push(p); });
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-opt-del': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f || !Array.isArray(f.options)) return;
      f.options.splice(Number(d.oi), 1);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-toggle-random': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.allowRandom = f.allowRandom === false;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-toggle-custom': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.allowCustom = f.allowCustom !== true;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'sf-toggle-note': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && s[d.group] && s[d.group][Number(d.i)];
      if (!f) return;
      f.allowNote = f.allowNote === false;
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'script-now-tab':
      appContext.state.scriptNowTab = d.tab || 'global';
      appContext.render();
      break;

    case 'script-now-add': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      if (!s) return;
      ensureScriptSchema(s);
      s.nowFields.push({
        key: '', type: 'text', scope: appContext.state.scriptNowTab || 'global',
        defaultVal: '', startVal: 0, endVal: 100, noEnd: false
      });
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'script-now-del': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      if (!s || !Array.isArray(s.nowFields)) return;
      const target = s.nowFields[Number(d.i)];
      if (isLockedAffinityField(target)) {
        appContext.showToast('「好感度」為全體 NPC 必備數值，無法刪除');
        return;
      }
      s.nowFields.splice(Number(d.i), 1);
      appContext.saveSoon();
      appContext.render();
      break;
    }

    case 'script-now-noend': {
      const s = appContext.state.scripts.find((x) => x.id === appContext.state.editingScriptId);
      const f = s && Array.isArray(s.nowFields) && s.nowFields[Number(d.i)];
      if (!f) return;
      f.noEnd = !f.noEnd;
      appContext.saveSoon();
      appContext.render();
      break;
    }
    default:
      return false;
  }
  return true;
}

return {
  deleteScriptById,
  ensureScriptSchema,
  getGlobalNowFields,
  getNpcCustomFields,
  initNowValuesForScript,
  isLockedAffinityField,
  renderScriptEditView,
  renderScriptsView,
  renderTxtImportView,
  startTxtImport,
  handleAction
};
};
