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
    groupEvent: [10, 20]
  },

  // 平日與週末的分類抽中權重（剛醒與睡前由作息時段自動觸發）
  weights: {
    weekday: { work: 45, daily: 22, moment: 13, fun: 20 },
    weekend: { work: 15, daily: 50, moment: 13, fun: 22 }
  },

  // 五位成員各自作息與六大類詞庫
  // 條目可以是純文字，也可以是 { text: '顯示字', ai: '給AI看的真實狀態', time: '時段限制' }
  // 可用的 time 限制：'morning'(06-11) | 'noon'(11-14) | 'day'(08-18) | 'evening'(18-23) | 'night'(21-05)
  //                  | 'weekday' | 'weekdayDay'(平日09-18) | 'weekdayEvening'(平日17-20) | 'weekendBias' | 'winddown'
  members: {
    char_ashin: {
      schedule: { sleepStart: 5, sleepEnd: 12, wakeEnd: 13, windDownStart: 4 },
      hints: {
        sleeping: '平常這段時間多半還在睡，如果現在回訊會偏迷糊、話短，帶一點剛醒或沒睡飽的倦意。',
        waking: '剛起床不久或慢慢開機中，步調還偏慢、有點懶洋洋的。',
        active: '清醒活動中，深夜是你最清醒活躍的時段，常在寫詞、錄音、處理公事、滑手機或自己待著。',
        winddown: '準備收工去睡了，語氣會帶點夜深後的放鬆與睏意。'
      },
      pools: {
        waking: ['剛醒開機中', '賴床中', '發呆醒腦中', '跟棉被談判中', '被陽光叫醒中', '緩慢開機中'],
        daily: [
          '放空中', '喝茶看窗外', '拼樂高中', '看漫畫中', '整理公仔中', '畫圖中',
          { text: '逛美術館中', time: 'day' },
          '衝浪中',
          { text: '開船中', time: 'night', ai: '正在開 KKBOX 一起聽跟大家放歌聊天' }
        ],
        work: [
          '在錄音室', '處理公事中',
          { text: '深夜寫詞中', time: 'night' },
          '反覆改詞中', '盯 STAYREAL 設計', '寫文案中',
          { text: '進公司開會中', time: 'weekdayDay' },
          '聽 demo 中'
        ],
        moment: [
          '滑手機中',
          { text: '找宵夜中', time: 'night' },
          '泡麵中', '衝浪中'
        ],
        winddown: ['準備去睡了', '準備收電腦', '睡前聽歌中', '終於要去睡了'],
        fun: [
          { text: '假裝在寫詞', ai: '寫詞卡關中' },
          { text: '靈感逃跑中', ai: '反覆改詞中' },
          '海綿寶寶馬拉松',
          '自動回覆模式',
          '沒有在發呆在想事情',
          '拯救地球中',
          { text: '逃避紫外線中', time: 'day' },
          { text: '假裝沒遲到', time: 'noon' }
        ]
      }
    },

    char_monster: {
      schedule: { sleepStart: 3, sleepEnd: 10, wakeEnd: 11, windDownStart: 2 },
      hints: {
        sleeping: '平常這段時間多半在睡覺補眠，如果現在回訊會帶點剛醒、簡短的語氣。',
        waking: '剛醒不久、找咖啡開機中，步調比較隨興。',
        active: '醒著活動中，可能在練吉他、調器材、處理團務、跟貓玩或跟人閒聊。',
        winddown: '準備收琴休息，語氣放鬆隨興。'
      },
      pools: {
        waking: ['剛醒開機中', '找咖啡醒腦中', '暖機中', '陽台吹風醒腦'],
        daily: [
          '跟貓玩', '看球賽中', '整理吉他牆', '餵流浪貓中', '開車兜風中', '看棒球轉播',
          { text: '出門辦事中', time: 'day' }
        ],
        work: ['練吉他中', '寫曲中', '處理團務', '在錄音室', '修編曲中', '練 solo 中', '調效果器中'],
        moment: [
          '泡咖啡中',
          { text: '找宵夜中', time: 'night' },
          '買飲料中', '陽台透氣中', '買貓罐頭中', '逛便利商店', '買便當中'
        ],
        winddown: ['收琴準備休息', '擦琴收工中', '關音箱準備睡', '陽台吹風收尾'],
        fun: [
          { text: '被貓踩鍵盤中', ai: '在家工作／滑電腦' },
          { text: '尋找遺失的 pick', ai: '練吉他／調器材' },
          '揪團打撞球',
          '遊戲卡關中',
          { text: '揪吃宵夜中', time: 'night' }
        ]
      }
    },

    char_stone: {
      schedule: { sleepStart: 1, sleepEnd: 8, wakeEnd: 9, windDownStart: 22 },
      hints: {
        sleeping: '平常這段時間多半在休息睡覺，如果現在回訊會安靜簡短、帶點睡意。',
        waking: '剛起床不久，早晨步調從容安靜。',
        active: '白天到晚上正常活動中，可能在散步、看書、練吉他、聽黑膠或忙自己的事。',
        winddown: '晚間準備收心休息，語氣比平常更沉靜柔和。'
      },
      pools: {
        waking: ['剛醒喝水中', '早起看窗外', '等天亮中', '伸懶腰醒腦'],
        daily: [
          { text: '晨間散步', time: 'morning' },
          '散步中', '看書中', '看書放空', '看電影中',
          { text: '度假中', time: 'weekendBias' },
          '翻攝影集中',
          { text: '走步道中', time: 'day' },
          { text: '曬太陽發呆', time: 'day' },
          '聽黑膠放空'
        ],
        work: ['練吉他中', '寫曲中', '在錄音室', '試新效果器', '編吉他聲部'],
        moment: [
          '手沖咖啡中', '泡茶中',
          { text: '幫植物澆水', time: 'day' },
          '整理書桌中',
          { text: '倒杯小酒', time: 'evening' }
        ],
        winddown: ['準備休息', '聽音樂放鬆', '小酌收尾中', '看完這章就睡', '把琴放回架上'],
        fun: [
          { text: '跟植物講話中', ai: '幫植物澆水／在家放空' },
          { text: '思考宇宙中', ai: '放空中' },
          '假裝很有空',
          { text: '默念再一遍中', ai: '練吉他中' },
          '安靜看戲中',
          '已讀先不講話'
        ]
      }
    },

    char_masa: {
      schedule: { sleepStart: 2, sleepEnd: 10, wakeEnd: 11, windDownStart: 1 },
      hints: {
        sleeping: '平常這段時間多半還在睡，如果現在回訊會比較簡短、帶點沒睡飽的懶散。',
        waking: '剛醒不久、慢節奏開機中，還在等咖啡生效。',
        active: '醒著活動中，晚上到深夜頭腦最清醒、反應最快，適合聊天或互虧。',
        winddown: '準備關燈收工休息，語氣懶洋洋的。'
      },
      pools: {
        waking: ['慢速開機中', '瑪莎尚未開機', '起床嘆氣中', '等咖啡生效中'],
        daily: [
          '聽黑膠中',
          { text: '泡咖啡店', time: 'day' },
          '看書中', '聽音樂中', '撸菜頭粿中', '打電動中',
          { text: '逛唱片行中', time: 'day' },
          '看電影中', '寫東西放空',
          { text: '開船中', time: 'night', ai: '正在開 KKBOX 一起聽放歌聊天' }
        ],
        work: ['寫編曲中', '練貝斯中', '在錄音室', '幫人配唱製作', '試貝斯音色', '混音聽細節', '寫稿中'],
        moment: [
          '喝咖啡醒腦', '滑手機中', '陽台放空中',
          { text: '小酌一杯中', time: 'evening' },
          '癱在椅子上',
          { text: '出門買咖啡', time: 'day' }
        ],
        winddown: ['準備關燈', '收唱片準備睡', '準備收工下線', '深夜還在醒'],
        fun: [
          '準備吐槽中',
          '已讀亂回預備',
          { text: '今天不想努力', ai: '在工作但有點懶' },
          '吃瓜看戲中',
          '保持神祕中',
          '行程保密中',
          { text: '世界很吵先靜音', ai: '戴耳機聽音樂／放空' },
          '瑪莎覺得有點累',
          { text: '上班嘆氣中', time: 'weekdayDay', ai: '工作中' },
          { text: '倒數下班中', time: 'weekdayEvening', ai: '快收工了' },
          { text: '逃避做造型中', ai: '準備通告／拍東西' },
          '收納放棄中'
        ]
      }
    },

    char_ming: {
      schedule: { sleepStart: 0.5, sleepEnd: 7.5, wakeEnd: 8.5, windDownStart: 21.5 },
      hints: {
        sleeping: '平常作息規律，這段時間已經睡了，若現在回訊會安靜簡短、帶點睡意。',
        waking: '早起伸懶腰泡茶中，已經開始整理一天的事。',
        active: '作息規律，白天到晚上正常活動中，可能在整理團務、練鼓、處理家務或陪伴家人。',
        winddown: '晚間準備收尾休息，語氣溫和家常。'
      },
      pools: {
        waking: ['早起伸懶腰', '早起泡茶中', '晨間整理中', '最早起床中'],
        daily: [
          '日常忙碌中', '忙家常事', '看財經新聞中', '彈鋼琴放鬆', '整理家裡中',
          { text: '出門採買中', time: 'day' },
          '對今天行程'
        ],
        work: ['整理團務', '練鼓中', '在錄音室', '調鼓皮中', '挑鼓棒中', '寫節奏譜中', '核對通告表'],
        moment: [
          { text: '吃早餐中', time: 'morning' },
          '泡茶中',
          { text: '買菜中', time: 'day' },
          '喝熱茶休息', '記帳中', '清點冰箱庫存'
        ],
        winddown: ['準備休息', '收尾放鬆中', '準時準備睡了', '收好鼓棒休息', '今日收尾中'],
        fun: [
          '數錢中',
          { text: '算帳中', ai: '整理團務／記帳' },
          '把錢藏鼓裡中',
          { text: '今天有乖乖早睡', time: 'winddown' },
          { text: '團費催繳中', ai: '整理團務' },
          { text: '檢查鼓棒中', ai: '練鼓／準備器材' }
        ]
      }
    }
  },

  // 五人共通詞庫（會跟個人詞庫混在一起抽）
  shared: {
    moment: ['滑手機中', '買飲料中', '吃飯中', '喝茶中', '聽歌中', '開車中'],
    fun: [
      { text: '群組潛水中', ai: '在看群組訊息但沒回' },
      '已讀先思考',
      { text: '想吃宵夜中', time: 'night' },
      { text: '今天不想出門', time: 'weekendBias' },
      '假裝很忙中',
      '腦袋當機中',
      { text: '偷懶五分鐘', ai: '工作中途摸魚' },
      { text: '想放假中', time: 'weekday' },
      '尋找團員中'
    ]
  },

  // 多人／全員同步玩梗與點名／雙人彩蛋（偶發觸發，維持 10～20 分鐘）
  groupEvents: {
    // 全員／多人同步掛一樣
    sync: [
      { text: '投票決定吃什麼中', ai: '大家正在群組討論要吃什麼' },
      { text: '猜拳決定誰買宵夜', time: 'night', ai: '大家正在起鬨誰去買宵夜' },
      { text: '練團摸魚中', time: 'bandGap', ai: '練團空檔大家聚在一起摸魚打屁' },
      { text: '群組刷屏中', ai: '大家正在群組裡瘋狂互回刷屏' },
      { text: '今天不想開會', time: 'weekday', ai: '要開會但大家都有點懶洋洋的' },
      { text: '講垃圾話中', ai: '五個人正在互講垃圾話' },
      { text: '互相嘲笑中', ai: '團員們正在互虧開玩笑' },
      { text: '翻舊帳中', ai: '團員們又在翻以前的舊事互虧' },
      { text: '群組互虧中', ai: '大家正在群組裡互相吐槽' }
    ],

    // 通用隨機點名（對象 {name} 隨機抽當下醒著的任一位成員）
    randomCallout: [
      { others: '正在拆{name}台', target: ['裝沒事中', '裝沒看到中'], ai: '團員們正在群組裡互相拆台開玩笑' },
      { others: '正在笑{name}', target: ['群組靜音中', '假裝沒看到'], ai: '團員們正在拿小事笑對方' },
      { others: '正在虧{name}', target: ['緊急轉移話題中', '已讀不回中'], ai: '團員們正在互虧鬧著玩' },
      { others: '正在找{name}', target: ['假裝剛看到訊息', '群組潛水中'], ai: '大家正在群組裡喊人找他' }
    ],

    // 專屬點名彩蛋
    memberCallout: [
      {
        targetId: 'char_ashin',
        time: 'noon',
        others: ['等阿信起床中'],
        target: ['跟棉被談判中', '賴床中'],
        aiOthers: '中午前後大家在等阿信醒來',
        aiTarget: '賴床還沒完全醒，慢慢開機中'
      },
      {
        targetId: 'char_ashin',
        others: ['錄音室打電動', '錄音室看電視中', '錄音室吃東西中'],
        target: ['努力改詞中', '反覆改詞中'],
        aiOthers: '在錄音室默默等阿信改詞，假裝沒事打電動吃東西不催他',
        aiTarget: '在錄音室專心反覆修改歌詞，團員在外面默默等著'
      },
      {
        targetId: 'char_ashin',
        others: ['幫阿信收尾中'],
        target: ['製造混亂中'],
        aiOthers: '正在幫阿信收拾剛才鬧出來的小混亂',
        aiTarget: '剛講了什麼或出了什麼點子把大家搞得手忙腳亂'
      },
      {
        targetId: 'char_stone',
        others: ['群組吵成一團'],
        target: ['安靜看戲中', '默默調弦中'],
        aiOthers: '大家正在群組裡鬧成一團',
        aiTarget: '看大家吵成一團，自己安靜在旁邊看著或調弦'
      },
      {
        targetId: 'char_masa',
        others: ['正在起鬨中'],
        target: ['吃瓜看戲中'],
        aiOthers: '團員們正在起鬨鬧著玩',
        aiTarget: '在旁邊看熱鬧吃瓜'
      },
      {
        targetId: 'char_ming',
        others: ['等冠佑請客中'],
        target: ['裝沒看到中', '算帳中'],
        aiOthers: '大家正在起鬨拱冠佑請客',
        aiTarget: '被大家拱請客，正在裝沒看到或默默算帳'
      }
    ],

    // 雙人短暫彩蛋（兩人同時醒著時偶發，維持 10～20 分鐘）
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
      }
    ]
  },

  // 五人彈性團日班表
  bandDays: {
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
      { label: '試音調器材中', state: 'busy', hint: '五個人正在現場試音調整樂器與器材。' }
    ],

    // 輕鬆聚會詞庫（週末與宵夜時段偏好）
    normalHangout: [
      { label: '聚餐吃飯中', state: 'awake', hint: '五個人正聚在一起吃飯聊天，氣氛輕鬆。' },
      { label: '約吃火鍋中', state: 'awake', hint: '五個人約在一起吃火鍋打屁，氣氛熱鬧。' },
      { label: '收工吃宵夜中', state: 'awake', hint: '忙完之後五個人一起去吃宵夜聊天。' },
      { label: '聚在一起打屁', state: 'awake', hint: '五個人沒特別要忙什麼，聚在一起講垃圾話放鬆。' }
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
