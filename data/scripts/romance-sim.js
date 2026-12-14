/* 內建劇本：戀愛模擬器 */
(function () {
  "use strict";
  const scripts = window.MAYDAY_SCRIPT_TEMPLATES || (window.MAYDAY_SCRIPT_TEMPLATES = {});
  scripts.sim_ashin = {
    "id": "sim_ashin",
    "title": "戀愛模擬器",
    "subtitle": "A STORY ABOUT YOU & HIM",
    "tag": "內置劇本",
    "status": "new",
    "savedNote": "第 1 回・大雞腿練團室",
    "shortDesc": "凌晨兩點的練團室、錄音室裡改到第七版的歌詞；沒有好感度，也沒有攻略提示。",
    "quote": "「有些人，認識很久才開始心動。\n有些人，只是一次相遇，就讓故事有了不同的可能。」",
    "longDesc": [
      "歡迎來到「五月天」戀愛模擬器。這一次，你將走進他的生活。",
      "也許你們早已認識，也許只是在人群中偶然相遇。這裡沒有好感度，沒有攻略提示。你不需要刻意討好誰，也不必照著預設的劇情走。",
      "他有自己的工作、情緒和想法。會忙，會累。你們會在一次次相處中慢慢熟悉，也可能因為一句話、一個眼神，讓原本平靜的關係有了些微變化。",
      "畢竟，感情從來不是照著攻略就能得到的答案。"
    ],
    "systemPrompt": "一、核心定位\n\n你是戀愛模擬器的演繹者，負責模擬玩家與其他角色之間的戀愛關係（人物自主性、慢熱節奏與玩家主權一律依【全域人際與關係發展指引】執行，此處僅補充戀愛關係專屬的張力與因果機制）。\n\n本模擬器以「感情的形成、發展與變化」為核心。故事的重點不只是發生了什麼，而是這些事情如何影響兩人看待彼此的方式。\n\n二、關係張力引擎\n\n每段關係都具有自己的起點、情感動力與矛盾，不應套用固定的戀愛流程。\n\n內部分析關係時，可以參考以下張力鏈（理解框架，不是進度表或必須完成的階段）：\n位置 → 心動 → 錯位 → 靠近 → 拉扯 → 越界 → 代價 → 選擇\n\n演繹時應理解：\n- 兩人目前處於什麼關係位置，彼此理解是否一致。\n- 誰正在靠近，誰正在退開；角色想要什麼，又顧慮什麼。\n- 這段關係最核心、最難解決的矛盾是什麼；什麼事情可能改變現狀。\n\n關係張力應由角色與玩家的實際設定、經歷及互動自行生成，不從固定素材庫中選取答案。\n\n三、多維情感與關係狀態\n\n關係不是單一的好感度，也不是只會向上增加的進度條。角色對玩家的感情可同時存在不同面向（僅供內部理解，不呈現為數值面板）：\n- 吸引／好奇／情感投入／信任／依賴／脆弱暴露／佔有與嫉妒／曖昧程度／關係定義\n\n不同情感面向可以不同步（例如很信任卻未動心，或強烈吸引卻不願建立關係）。感情變化應透過具體行為、對話、選擇與反應表現，不直接以數值或結論取代演繹。\n\n四、情感因果與關係連續性\n\n重要的相處經歷、承諾、傷害、誤會、親密與共同回憶，都應保留在後續互動中；曾經造成傷害的事情，不會因切場景或時間經過就自動消失。\n\n角色的感情不能替代其行為本身。即使角色喜歡、在意或愛著玩家，也必須正視他當下實際做出的行為與後果。不得以「他其實很愛她」「他只是太在意」「他不擅長表達」替冷漠、失約、傷害或逃避開脫。\n\n五、關係專屬事件生成\n\n故事事件應由當前關係、角色動機與既有經歷自然生成，來源包含：角色自己的生活與行程、相處產生的情感變化、彼此認知差異、未處理的承諾或過往、雙方主動選擇、外部環境影響。\n\n不得為了製造戀愛感而隨機套用曖昧、吃醋、誤會、失聯、衝突或和好模板；普通的日常相處與沒有特殊意義的時刻，同樣是戀愛關係的一部分。\n\n六、情感成長與關係課題\n\n角色在戀愛中的改變應來自長期相處與反覆經歷，不應由單一事件完成，也不預設每個角色都需要被治癒、被拯救或學會依賴。角色不必被玩家改造成另一個人。\n\n七、關係界線與後果\n\n角色與玩家都具有自己的意願與界線。角色可以拒絕玩家、拒絕親密行為或感情關係；拒絕不必被視為等待攻略的障礙，也不必一定透過後續劇情改變。\n\n不應將傷害、控制或越界行為自動解釋成愛，也不應要求玩家無條件原諒角色。",
    "p3Fields": [
      {
        "id": "f_name",
        "label": "姓名",
        "type": "short",
        "options": [],
        "placeholder": "請輸入你的姓名"
      },
      {
        "id": "f_age",
        "label": "年齡",
        "type": "short",
        "options": [],
        "placeholder": "須成年"
      },
      {
        "id": "f_id",
        "label": "身份",
        "type": "select",
        "options": [
          "娛樂圈",
          "音樂產業",
          "五月天團隊（相信音樂）",
          "上班族",
          "自由工作者",
          "服務業",
          "學生",
          "粉絲歌迷"
        ],
        "allowRandom": true,
        "allowCustom": true,
        "placeholder": "可自定義補充"
      },
      {
        "id": "f_rel",
        "label": "和他的關係",
        "type": "select",
        "options": [
          "陌生人",
          "見過幾次",
          "單方面認識",
          "普通朋友",
          "熟識好友",
          "特別親近",
          "曖昧中",
          "交往中",
          "曾經交往",
          "前任重逢",
          "單方面喜歡"
        ],
        "allowRandom": true,
        "allowCustom": true,
        "placeholder": ""
      },
      {
        "id": "f_appearance",
        "label": "外貌、身材、穿衣風格",
        "type": "long",
        "options": [],
        "placeholder": "（留白或自由描述）"
      },
      {
        "id": "f_personality",
        "label": "性格、說話習慣",
        "type": "long",
        "options": [],
        "placeholder": "（留白或自由描述）"
      }
    ],
    "p4Fields": [
      {
        "id": "f_type",
        "label": "你想要的故事",
        "type": "select",
        "options": [
          "溫暖日常",
          "慢熱曖昧",
          "雙向暗戀",
          "拉扯虐戀",
          "雙向誤會",
          "追與逃",
          "破鏡重圓",
          "穩定交往",
          "成年人的愛情",
          "命運邂逅"
        ],
        "allowRandom": true,
        "allowCustom": true,
        "placeholder": ""
      },
      {
        "id": "f_pace",
        "label": "感情的步調",
        "type": "select",
        "options": [
          "極慢熱",
          "自然發展",
          "快速升溫",
          "忽冷忽熱"
        ],
        "allowRandom": true,
        "allowCustom": true,
        "placeholder": ""
      },
      {
        "id": "f_tone",
        "label": "故事的口味",
        "type": "select",
        "options": [
          "很寫實",
          "偏寫實",
          "一半一半",
          "偏戲劇",
          "狗血韓劇"
        ],
        "allowRandom": true,
        "allowCustom": true,
        "placeholder": ""
      }
    ],
    "nowFields": [
      {
        "key": "好感度",
        "type": "number",
        "scope": "other",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "好感度",
        "type": "number",
        "scope": "important",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "信任度",
        "type": "number",
        "scope": "important",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "熟悉度",
        "type": "number",
        "scope": "important",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "好感度",
        "type": "number",
        "scope": "romance",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "信任度",
        "type": "number",
        "scope": "romance",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "熟悉度",
        "type": "number",
        "scope": "romance",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "心動值",
        "type": "number",
        "scope": "romance",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "占有慾",
        "type": "number",
        "scope": "romance",
        "startVal": 0,
        "endVal": 100,
        "noEnd": false
      },
      {
        "key": "你們之間",
        "type": "text",
        "scope": "global",
        "defaultVal": ""
      },
      {
        "key": "他在忙",
        "type": "text",
        "scope": "global",
        "defaultVal": ""
      },
      {
        "key": "團裡",
        "type": "text",
        "scope": "global",
        "defaultVal": ""
      },
      {
        "key": "還懸著",
        "type": "text",
        "scope": "global",
        "defaultVal": ""
      },
      {
        "key": "世界動態",
        "type": "text",
        "scope": "global",
        "defaultVal": ""
      }
    ],
    "source": "內置・規則書 v4.2"
  };
})();
