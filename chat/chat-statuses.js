/* 五月天模擬器｜獨立聊天室狀態欄詞庫與排程素材（純資料檔，可自由增刪改字） */
window.MAYDAY_CHAT_STATUSES = {
  // 各分類維持時間（分鐘：[最短, 最長]）
  durations: {
    waking: [15, 35],
    daily: [25, 60],
    work: [35, 65],
    moment: [10, 25],
    winddown: [20, 45],
    fun: [10, 20],
    groupEvent: [5, 10]
  },

  // 台北時間。先按時段選分類，再套用個人作息與當天心情。
  weights: {
    weekday: {
      morning:   { work: 45, daily: 30, moment: 15, fun: 10 },
      lunch:     { work: 35, daily: 30, moment: 25, fun: 10 },
      afternoon: { work: 70, daily: 10, moment: 10, fun: 10 },
      dinner:    { work: 35, daily: 30, moment: 25, fun: 10 },
      evening:   { work: 30, daily: 40, moment: 10, fun: 20 },
      lateNight: { work: 15, daily: 50, moment: 15, fun: 20 }
    },
    weekend: {
      morning:   { work: 10, daily: 55, moment: 20, fun: 15 },
      afternoon: { work: 20, daily: 50, moment: 15, fun: 15 },
      evening:   { work: 15, daily: 50, moment: 15, fun: 20 },
      lateNight: { work: 10, daily: 50, moment: 15, fun: 25 }
    }
  },

  // 同一分類內，符合時段的活動有三倍機會。夜間工作倍率只影響仍在活動的人。
  preferences: {
    char_ashin: {
      workFactor: { lateNight: 4 },
      day: ['進公司開會中', '處理公事中', '看設計稿中', '逛美術館中', '研究新玩具中'],
      evening: ['在錄音室', '聽 demo 中', '寫文案中'],
      lateNight: ['深夜寫詞中', '反覆改詞中', '改一個字中', '寫長文中'],
      night: ['拼樂高中', '看漫畫中', '整理公仔中', '上網亂逛中']
    },
    char_monster: {
      workFactor: { evening: 1.5, lateNight: 2 },
      day: ['處理團務', '開製作會議中', '逛樂器行中', '出門辦事中'],
      night: ['跟貓玩', '看棒球轉播', '練吉他中', '錄吉他中', '改編曲中', '調效果器中']
    },
    char_stone: {
      workFactor: { evening: 0.6, lateNight: 0.5 },
      day: ['錄吉他中', '編吉他聲部', '散步中', '爬山中'],
      night: ['看書中', '看電影中', '翻攝影集中', '聽黑膠中', '寫散文中']
    },
    char_masa: {
      day: ['配唱製作中', '開製作會議中', '錄貝斯中', '泡咖啡店', '逛唱片行中'],
      night: ['聽黑膠中', '寫東西中', '在家耍廢', '寫稿中', '編曲中']
    },
    char_ming: {
      workFactor: { evening: 0.5, lateNight: 0.5 },
      morning: ['看財經新聞中'],
      afternoon: ['出門採買中', '出門辦事中'],
      night: ['看電視中', '整理家裡中']
    }
  },

  // 冠佑看盤用的離線休市表，依各交易所當地日期，週末另行排除。
  marketCalendar: {
    twClosed: [
      '2026-01-01', '2026-02-12', '2026-02-13', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20',
      '2026-02-27', '2026-04-03', '2026-04-06', '2026-05-01', '2026-06-19', '2026-09-25', '2026-09-28', '2026-10-09', '2026-10-26', '2026-12-25',
      '2027-01-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-08', '2027-02-09', '2027-02-10',
      '2027-03-01', '2027-04-05', '2027-04-06', '2027-04-30', '2027-06-09', '2027-09-15', '2027-09-28', '2027-10-11', '2027-10-25', '2027-12-24', '2027-12-31'
    ],
    nyClosed: [
      '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
      '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
      '2028-01-17', '2028-02-21', '2028-04-14', '2028-05-29', '2028-06-19', '2028-07-04', '2028-09-04', '2028-11-23', '2028-12-25'
    ],
    nyEarlyClose: ['2026-11-27', '2026-12-24', '2027-11-26', '2028-07-03', '2028-11-24']
  },

  // 前一個狀態結束後，有機會接續同一件事。下一句的時段和維持時間沿用個人詞庫。
  followChance: 0.4,
  followUps: {
    char_ashin: {
      '翻留言中': ['回留言中', '偷看大家留言'],
      '深夜寫詞中': ['反覆改詞中'],
      '反覆改詞中': ['改一個字中']
    },
    char_monster: { '被貓叫醒': ['找咖啡中'] },
    char_stone: { '逛書店中': ['看書中'] },
    char_masa: { '上班嘆氣中': ['倒數下班中'], '倒數下班中': ['靈魂已下班'] },
    char_ming: { '看財經新聞中': ['看盤中'] }
  },

  // 五位成員各自作息與六大類詞庫。chance 是列入候選的機率，未填表示一定列入。
  // 條目可以是純文字，也可以是 { text: '顯示字', ai: '給AI看的真實狀態', time: '時段限制' }
  // 可用的 time 限制：'morning'(06-11) | 'noon'(11-14) | 'day'(08-18) | 'dayEvening'(09-22) | 'meal'(11-14:30或17:30-21)
  //                  | 'evening'(18-23) | 'supper'(21-23:30) | 'night'(21-05) | 'dawn'(05-08)
  //                  | 'weekday' | 'weekdayDay'(平日09-18) | 'weekdayEvening'(平日17-20) | 'weekendBias' | 'winddown' | 'market'(台股或美股交易時段) | 'nyMarket'(美股正常交易時段)
  members: {
    char_ashin: {
      schedule: { sleepStart: 5, sleepEnd: 12, wakeEnd: 13, windDownStart: 4.5, driftMaxMin: 60, maxLateHours: 1.5 },
      hints: {
        sleeping: '平常這段時間多半還在睡，如果現在回訊會偏迷糊、話短，帶一點剛醒或沒睡飽的倦意。',
        waking: '剛起床不久或慢慢開機中，步調還偏慢、有點懶洋洋的。',
        active: '清醒活動中，深夜是你最清醒活躍的時段，常在寫詞、錄音、處理公事、滑手機或自己待著。',
        winddown: '夜深了差不多準備去睡，語氣帶點放鬆與睏意。'
      },
      pools: {
        waking: ['剛醒開機中', '賴床中', '發呆中', '跟棉被談判中', '重新連線中'],
        daily: [
          '放空中',
          '喝茶中',
          '拼樂高中',
          '看漫畫中',
          '整理公仔中',
          '畫圖中',
          { text: '逛美術館中', time: 'day' },
          { text: '衝浪中', ai: '在網路上瀏覽資訊' },
          { text: '開船中', time: 'night', ai: '正在開 KKBOX 一起聽跟大家放歌聊天', chance: 0.1 },
          '上網亂逛中',
          '看書中',
          '研究新玩具中'
        ],
        work: [
          '在錄音室',
          '處理公事中',
          { text: '深夜寫詞中', time: 'night' },
          '反覆改詞中',
          '看設計稿中',
          '寫文案中',
          { text: '進公司開會中', time: 'weekdayDay' },
          '聽 demo 中',
          '寫長文中',
          '改一個字中'
        ],
        moment: [
          '滑手機中',
          { text: '找宵夜中', time: 'night' },
          '泡泡麵中',
          '翻留言中',
          '回留言中'
        ],
        winddown: [
          { text: '天亮收工', time: 'dawn' },
          '跟睡意拉扯',
          '放空中',
          '準備休息',
          '日出前下線',
          '還捨不得睡'
        ],
        fun: [
          { text: '假裝在寫詞', ai: '寫詞卡關中' },
          { text: '靈感逃跑中', ai: '反覆改詞中' },
          { text: '海綿寶寶馬拉松', chance: 0.1 },
          '沒有在發呆在想事情',
          { text: '拯救地球中', chance: 0.1 },
          { text: '逃避紫外線中', time: 'day' },
          { text: '假裝沒遲到', time: 'noon' },
          '跟截稿日搏鬥中',
          '尋找消失的靈感',
          { text: '研究地球人', chance: 0.1 },
          '偷看大家留言'
        ]
      }
    },

    char_monster: {
      schedule: { sleepStart: 3, sleepEnd: 10, wakeEnd: 11, windDownStart: 2.5, driftMaxMin: 45, maxLateHours: 1 },
      hints: {
        sleeping: '平常這段時間多半在睡覺補眠，如果現在回訊會帶點剛醒、簡短的語氣。',
        waking: '剛醒不久、找咖啡開機中，步調比較隨興。',
        active: '醒著活動中，可能在練吉他、調器材、處理團務、跟貓玩或跟人閒聊。',
        winddown: '夜深了差不多準備休息，語氣放鬆隨興。'
      },
      pools: {
        waking: ['剛醒開機中', '找咖啡中', '暖機中', '被貓叫醒'],
        daily: [
          '跟貓玩',
          '整理吉他中',
          { text: '餵流浪貓中', time: 'dayEvening' },
          { text: '開車兜風中', time: 'dayEvening' },
          { text: '看棒球轉播', time: 'dayEvening' },
          { text: '出門辦事中', time: 'day' },
          '逛樂器行中'
        ],
        work: ['練吉他中', '寫曲中', '處理團務', '在錄音室', '改編曲中', '練 solo 中', '調效果器中', '錄吉他中', '開製作會議中', '試新吉他中'],
        moment: [
          { text: '泡咖啡中', time: 'day' },
          { text: '找宵夜中', time: 'night' },
          { text: '買飲料中', time: 'dayEvening' },
          '陽台透氣中',
          { text: '買貓罐頭中', time: 'dayEvening' },
          '逛便利商店',
          { text: '買便當中', time: 'meal' }
        ],
        winddown: ['準備休息', '快睡著了', '放空省電中', '睡前摸貓'],
        fun: [
          { text: '被貓踩鍵盤中', ai: '在家工作／滑電腦' },
          { text: '又在找 pick', ai: '練吉他／調器材' },
          { text: '揪團打撞球', time: 'evening', chance: 0.1 },
          '遊戲卡關中',
          { text: '揪人吃宵夜', time: 'supper' },
          { text: '追韓團中', ai: '在關注韓國男團 BIGBANG', chance: 0.05 }
        ]
      }
    },

    char_stone: {
      schedule: { sleepStart: 0.5, sleepEnd: 8, wakeEnd: 9, windDownStart: 0, driftMaxMin: 30, maxLateHours: 0.5 },
      hints: {
        sleeping: '平常這段時間多半在休息睡覺，如果現在回訊會安靜簡短、帶點睡意。',
        waking: '剛起床不久，早晨步調從容安靜。',
        active: '白天到晚上正常活動中，可能在散步、看書、練吉他、聽黑膠或忙自己的事。',
        winddown: '晚間差不多準備休息，語氣比平常更沉靜柔和。'
      },
      pools: {
        waking: ['剛起床', '泡咖啡中', '晨間散步', '賴床中'],
        daily: [
          { text: '散步中', time: 'dayEvening' },
          '看書中',
          '看電影中',
          { text: '度假中', time: 'weekendBias', chance: 0.1 },
          '翻攝影集中',
          { text: '爬山中', time: 'day' },
          '聽黑膠中',
          '寫散文中'
        ],
        work: ['練吉他中', '寫曲中', '在錄音室', '試新效果器', '編吉他聲部', '聽 demo 中', '錄吉他中'],
        moment: [
          { text: '手沖咖啡中', time: 'day' },
          '泡茶中',
          '整理書桌中',
          { text: '小酌中', time: 'evening' },
          '拍照中',
          { text: '逛書店中', time: 'day' }
        ],
        winddown: ['準備休息', '睡前閱讀中', '放空中'],
        fun: [
          { text: '跟植物講話中', time: 'day', ai: '幫植物澆水／在家放空' },
          { text: '思考宇宙中', ai: '放空中' },
          '假裝很有空',
          { text: '默念再一遍中', ai: '練吉他中' },
          { text: '安靜看戲中', time: 'dayEvening' },
          { text: '已讀先不講話', time: 'dayEvening' }
        ]
      }
    },

    char_masa: {
      schedule: { sleepStart: 2, sleepEnd: 10, wakeEnd: 11, windDownStart: 1.5, driftMaxMin: 45, maxLateHours: 1 },
      hints: {
        sleeping: '平常這段時間多半還在睡，如果現在回訊會比較簡短、帶點沒睡飽的懶散。',
        waking: '剛醒不久、慢節奏開機中，還在等咖啡生效。',
        active: '醒著活動中，晚上到深夜頭腦最清醒、反應最快，適合聊天或互虧。',
        winddown: '夜深了差不多準備休息，語氣懶洋洋的。'
      },
      pools: {
        waking: ['懷疑人生中', '尚未開機中', '起床嘆氣中', '等咖啡生效中'],
        daily: [
          '聽黑膠中',
          { text: '泡咖啡店', time: 'day' },
          '看書中',
          '聽音樂中',
          '打電動中',
          { text: '逛唱片行中', time: 'day' },
          '看電影中',
          '寫東西中',
          '在家耍廢',
          { text: '開船中', time: 'night', ai: '正在開 KKBOX 一起聽放歌聊天', chance: 0.1 }
        ],
        work: ['編曲中', '練貝斯中', '在錄音室', '配唱製作中', '試貝斯音色', '聽混音中', '寫稿中', '開製作會議中', '錄貝斯中'],
        moment: [
          { text: '喝咖啡中', time: 'day' },
          '滑手機中',
          '陽台放空中',
          { text: '小酌中', time: 'evening' },
          '癱在椅子上',
          { text: '出門買咖啡', time: 'day' },
          '找東西中'
        ],
        winddown: ['省電模式中', '腦袋關機中', '準備休息'],
        fun: [
          { text: '準備吐槽中', time: 'dayEvening' },
          { text: '今天不想努力', time: 'dayEvening', ai: '在工作但有點懶' },
          { text: '吃瓜看戲中', time: 'dayEvening' },
          '行程保密中',
          { text: '世界靜音中', ai: '戴耳機聽音樂／放空' },
          { text: '上班嘆氣中', time: 'weekdayDay', ai: '工作中' },
          { text: '倒數下班中', time: 'weekdayEvening', ai: '快收工了' },
          { text: '逃避做造型中', time: 'day', ai: '準備通告／拍東西' },
          '收納放棄中',
          '靈魂已下班',
          '對世界有意見',
          '今天也不想上班'
        ]
      }
    },

    char_ming: {
      schedule: { sleepStart: 0, sleepEnd: 7.5, wakeEnd: 8.5, windDownStart: 23.5, driftMaxMin: 25, maxLateHours: 0.5 },
      hints: {
        sleeping: '平常作息規律，這段時間已經睡了，若現在回訊會安靜簡短、帶點睡意。',
        waking: '剛起床，可能在吃早餐、看早間新聞或出門散步。',
        active: '作息規律，白天到晚上可能在練鼓、聽 demo、看財經新聞或出門辦事。',
        winddown: '晚間差不多準備休息，語氣溫和家常。'
      },
      pools: {
        waking: ['吃早餐中', '剛起床', '看早間新聞', '晨間散步中'],
        daily: [
          { text: '看財經新聞中', time: 'day', ai: '平常有投資股票的習慣，團員會笑稱他是「財神爺」' },
          '整理家裡中',
          { text: '出門採買中', time: 'day' },
          { text: '確認行程中', time: 'morning' },
          '看電視中',
          { text: '出門辦事中', time: 'day' }
        ],
        work: ['練鼓中', '在錄音室', '調鼓皮中', '試鼓棒中', '編鼓中', '聽 demo 中'],
        moment: [
          '泡茶中', '記帳中',
          { text: '看盤中', time: 'market' },
          '吃水果中'
        ],
        winddown: [
          '準備休息',
          '準備睡了',
          { text: '看美股中', time: 'nyMarket', chance: 0.25 }
        ],
        fun: [
          '數錢中',
          { text: '在大鼓裏藏錢中', chance: 0.1 },
          { text: '團費催繳中', time: 'dayEvening', ai: '整理團務' },
          '又被點名了',
          '無辜被牽連',
          '還沒搞清楚狀況',
          '小聲碎念中'
        ]
      }
    }
  },

  // 五人共通詞庫（會跟個人詞庫混在一起抽）
  shared: {
    moment: [
      '滑手機中',
      { text: '買飲料中', time: 'dayEvening' },
      { text: '吃飯中', time: 'meal' },
      '喝茶中',
      '聽歌中',
      { text: '在路上', time: 'dayEvening' },
      { text: '吃宵夜中', time: 'night' }
    ],
    fun: [
      { text: '群組潛水中', time: 'dayEvening', ai: '在看群組訊息但沒回' },
      { text: '想吃宵夜中', time: 'night' },
      { text: '今天不想出門', time: 'weekendBias' },
      { text: '假裝很忙中', time: 'dayEvening' },
      '腦袋當機中',
      { text: '偷懶五分鐘', time: 'dayEvening', ai: '工作中途摸魚' },
      { text: '想放假中', time: 'weekday' },
      { text: '找人中', time: 'dayEvening' },
      '今天先這樣'
    ]
  },

  // 多人／全員同步玩梗與點名／雙人彩蛋（偶發觸發，僅在白天到晚間非靜音時段出現）
  groupEvents: {
    // 全員／多人同步掛一樣
    sync: [
      { text: '討論吃什麼中', time: 'meal', allAwake: true, ai: '大家正在群組討論要吃什麼' },
      { text: '猜拳決定誰買宵夜', time: 'supper', allAwake: true, ai: '大家正在起鬨誰去買宵夜' },
      { text: '練團摸魚中', time: 'bandGap', bandOnly: true, ai: '練團空檔大家聚在一起摸魚打屁' },
      { text: '群組洗版中', allAwake: true, ai: '大家正在群組裡瘋狂互回洗版' },
      { text: '今天不想開會', time: 'weekdayDay', allAwake: true, ai: '要開會但大家都有點懶洋洋的' },
      { text: '講垃圾話中', allAwake: true, ai: '五個人正在互講垃圾話' },
      { text: '互相嘲笑中', allAwake: true, ai: '團員們正在互虧開玩笑' },
      { text: '翻舊帳中', allAwake: true, ai: '團員們又在翻以前的舊事互虧' },
      { text: '群組互虧中', allAwake: true, ai: '大家正在群組裡互相吐槽' },
      { text: '等外送中', allAwake: true, ai: '大家在等外送送到' },
      { text: '互相爆料中', allAwake: true, ai: '大家互相爆料，拿彼此的糗事開玩笑' },
      { text: '選晚餐比編曲還認真', allAwake: true, ai: '大家正認真討論晚餐要吃什麼' }
    ],

    // 通用隨機點名（對象 {name} 隨機抽當下醒著的任一位成員，需全員清醒）
    randomCallout: [
      { others: '正在拆{name}台', target: ['裝沒事中', '裝沒看到中'], allAwake: true, ai: '團員們正在群組裡互相拆台開玩笑' },
      { others: '正在笑{name}', target: ['群組靜音中', '假裝沒看到'], allAwake: true, ai: '團員們正在拿小事笑對方' },
      { others: '正在虧{name}', target: ['緊急轉移話題中', '已讀不回中'], allAwake: true, ai: '團員們正在互虧鬧著玩' },
      { others: '正在找{name}', target: ['假裝剛看到訊息', '群組潛水中'], allAwake: true, ai: '大家正在群組裡喊人找他' },
      { others: '等{name}中', target: ['在路上', '快到了'], allAwake: true, ai: '大家在等最後一個人到齊' },
      { others: '拱{name}請客', target: ['突然失聯'], allAwake: true, ai: '大家在起鬨拱人請客' },
      { others: '正在爆{name}的料', target: ['試圖阻止中'], allAwake: true, ai: '大家正笑著講某位團員的糗事' },
      { others: '一致通過由{name}負責', target: ['完全不知情'], allAwake: true, ai: '四個人開玩笑把事情推給還不知情的那一位' }
    ],

    // 專屬點名彩蛋
    memberCallout: [
      {
        targetId: 'char_ashin',
        time: 'noon',
        allowTargetWaking: true,
        others: ['等阿信起床中'],
        target: ['跟棉被談判中', '賴床中'],
        aiOthers: '中午前後大家在等阿信醒來',
        aiTarget: '賴床還沒完全醒，慢慢開機中'
      },
      {
        targetId: 'char_ashin',
        bandOnly: true,
        others: ['錄音室打電動', '錄音室看電視中', '錄音室吃東西中'],
        target: ['努力改詞中', '反覆改詞中'],
        aiOthers: '在錄音室默默等阿信改詞，假裝沒事打電動吃東西不催他',
        aiTarget: '在錄音室專心反覆修改歌詞，團員在外面默默等著'
      },
      {
        targetId: 'char_masa',
        allAwake: true,
        others: ['正在起鬨中'],
        target: ['吃瓜看戲中'],
        aiOthers: '團員們正在起鬨鬧著玩',
        aiTarget: '在旁邊看熱鬧吃瓜'
      },
      {
        targetId: 'char_ming',
        allAwake: true,
        others: ['等冠佑請客中'],
        target: ['裝沒看到中', '算帳中'],
        aiOthers: '大家正在起鬨拱冠佑請客',
        aiTarget: '被大家拱請客，正在裝沒看到或默默算帳'
      },
      {
        targetId: 'char_ming',
        allAwake: true,
        others: ['集體欺負冠佑'],
        target: ['又是我'],
        aiOthers: '四個人又一起逗冠佑玩',
        aiTarget: '大家又拿你開玩笑，無奈地笑著碎念兩句'
      }
    ],

    // 雙人短暫彩蛋（兩人同時醒著時偶發，維持 5～10 分鐘）
    duo: [
      {
        aId: 'char_masa',
        bId: 'char_stone',
        aText: '看石頭不順眼中',
        bText: '看瑪莎不順眼中',
        ai: '兩人短暫互相鬥嘴看不順眼（〈任意門〉舊梗，過一下子就沒事了）'
      },
      {
        aId: 'char_monster',
        bId: 'char_stone',
        aText: '跟石頭爭論和弦中',
        bText: '跟怪獸爭論和弦中',
        ai: '吉他組為了某個和弦認真爭論中，吵完照樣一起休息'
      },
      {
        aId: 'char_ming',
        bId: 'char_masa',
        aText: '講冷笑話中',
        bText: '覺得不好笑',
        ai: '冠佑剛講了個冷笑話，瑪莎覺得不好笑'
      }
    ]
  },

  // 五人彈性團日班表
  bandDays: {
    recordingFollowChance: 0.4, // 前一天錄音衝刺，今天也有團體工作時，優先延續錄音的機率
    // 每日抽到哪種團日的權重（各自生活日／一般聚會練團日／全員大忙日）
    weights: {
      weekday: { solo: 40, normal: 35, busy: 25 },
      weekend: { solo: 70, normal: 20, busy: 10 }
    },

    // 一般日可用時段 [startHour, endHour]
    normalSlots: [
      { start: 14, end: 17 },
      { start: 18, end: 21 },
      { start: 21, end: 23.5 }
    ],

    // 工作／練團詞庫（平日偏好）
    normalWork: [
      { label: '練團中', state: 'busy', hint: '五個人現在正在練團室一起練團，空檔滑一下手機。' },
      { label: '錄音中', state: 'busy', hint: '五個人現在正在錄音室一起錄音，趁換檔空檔看手機。' },
      { label: '開會討論中', state: 'busy', hint: '五個人現在正聚在一起開會，討論巡演或新歌的事。' },
      { label: '大雞腿練團中', state: 'busy', hint: '五個人現在正在大雞腿練團室一起練團，休息空檔看手機。' },
      { label: '演唱會彩排中', state: 'busy', hint: '五個人正在為演唱會彩排走位與對曲目，中場休息滑手機。' },
      { label: '聽 demo 討論中', state: 'busy', hint: '五個人聚在一起聽新歌 demo 討論編曲方向。' },
      { label: '拍通告中', state: 'busy', hint: '五個人今天一起跑通告拍攝，趁換景空檔看手機。' },
      { label: '試音調器材中', state: 'busy', hint: '五個人正在現場試音調整樂器與器材。' },
      { label: '大雞腿開會中', state: 'busy', hint: '五個人在大雞腿練團室開會討論團務。' },
      {
        label: '演唱會企劃會議', state: 'busy', hint: '五個人一起討論演唱會企劃和歌單。',
        phases: [
          { label: '討論演唱會企劃', hint: '五個人一起討論演唱會主題和整場演出的安排。' },
          { label: '確認歌單中', hint: '企劃討論完了，五個人正在確認演出的曲目和順序。' }
        ]
      }
    ],

    // 輕鬆聚會詞庫（週末與宵夜時段偏好）
    normalHangout: [
      { label: '聚餐吃飯中', state: 'awake', hint: '五個人正聚在一起吃飯聊天，氣氛輕鬆。' },
      { label: '約吃火鍋中', state: 'awake', hint: '五個人約在一起吃火鍋打屁，氣氛熱鬧。' },
      { label: '收工吃宵夜中', state: 'awake', hint: '忙完之後五個人一起去吃宵夜聊天。' },
      { label: '聚在一起打屁', state: 'awake', hint: '五個人沒特別要忙什麼，聚在一起講垃圾話放鬆。' },
      { label: '吃燒肉中', state: 'awake', hint: '五個人一起吃燒肉聊天。' },
      { label: '打電動中', state: 'awake', hint: '五個人聚在一起打電動，輪流上場互虧。' }
    ],

    // 全員大忙日（多階段切換，夜貓子這天也可能配合通告早起）
    busyTemplates: [
      {
        title: '錄音衝刺日',
        stages: [
          { start: 13, end: 15, label: '聽 demo 討論中', state: 'busy', hint: '今天全員大忙日，下午先聚在一起聽 demo 確認錄音方向。' },
          { start: 15, end: 18, label: '錄音中', state: 'busy', hint: '五個人正在錄音室趕進度錄音，趁換檔空檔看手機。' },
          { start: 18, end: 19, label: '聚餐吃飯中', state: 'awake', hint: '錄音中場休息，五個人一起叫外送吃飯喘口氣。', isGap: true },
          { start: 19, end: 22.5, label: '錄音中', state: 'busy', hint: '晚間繼續在錄音室衝刺收尾。' },
          { start: 22.5, end: 24, label: '收工吃宵夜中', state: 'awake', hint: '終於錄完收工，五個人一起吃宵夜放鬆。' }
        ]
      },
      {
        title: '演唱會彩排日',
        stages: [
          { start: 13.5, end: 15.5, label: '試音調器材中', state: 'busy', hint: '今天全員大忙日，先到場館試音調整器材。' },
          { start: 15.5, end: 18.5, label: '演唱會彩排中', state: 'busy', hint: '五個人正在進行演唱會彩排，休息空檔看手機。' },
          { start: 18.5, end: 19.5, label: '聚餐吃飯中', state: 'awake', hint: '彩排中場吃便當休息一下。', isGap: true },
          { start: 19.5, end: 22, label: '演唱會彩排中', state: 'busy', hint: '晚間繼續總彩排順歌單。' },
          { start: 22, end: 23.5, label: '收工吃宵夜中', state: 'awake', hint: '彩排結束，五個人一起吃宵夜聊天。' }
        ]
      },
      {
        title: '通告拍攝日',
        stages: [
          { start: 11, end: 13, label: '拍通告中', state: 'busy', hint: '今天全員早起跑通告拍攝，大家正在妝髮與拍第一場。', forceAwake: true },
          { start: 13, end: 14, label: '聚餐吃飯中', state: 'awake', hint: '拍攝午休空檔一起吃飯放空。', isGap: true, forceAwake: true },
          { start: 14, end: 18, label: '拍通告中', state: 'busy', hint: '下午繼續拍通告／MV，趁換景空檔滑手機。' },
          { start: 18, end: 20, label: '約吃火鍋中', state: 'awake', hint: '通告收工，五個人直接去吃火鍋慶祝收工。' }
        ]
      }
    ]
  },

  // 個人每日作息浮動與特殊日氛圍
  dailyMoods: {
    // 一般作息自然浮動範圍（分鐘，每 5 分鐘一格）
    driftMin: -60,
    driftMax: 60,
    // 當日氛圍機率權重
    weights: {
      normal: 65,
      inspired: 15,
      low_battery: 10,
      lazy: 10
    },
    meta: {
      normal: {
        label: '一般日',
        hint: ''
      },
      inspired: {
        label: '靈感爆發／專注日',
        sleepDelayHours: 1.5,
        hint: '今天特別有靈感或很專注在工作與創作上，容易一路忙到比較晚才睡。'
      },
      low_battery: {
        label: '沒電／提早睡覺日',
        sleepEarlyHours: 1.5,
        hint: '今天電量偏低、比較想安靜放空，會比平常早一點收尾休息。'
      },
      lazy: {
        label: '放空／偷懶日',
        wakeDelayHours: 1.5,
        hint: '今天是放空偷懶日，比平常晚起一點，幾乎不想碰工作，以日常興趣與閒晃為主。'
      }
    }
  }
};
