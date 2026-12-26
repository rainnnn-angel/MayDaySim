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

  // 個別活動的維持時間微調（未列出的沿用上方分類時間）
  durationOverrides: {
    short: {
      range: [5, 12],
      labels: [
        '又在找 pick', '找一塊零件中', '找耳機中', '找工具中',
        '逛便利商店', '買飲料中', '買咖啡中', '買早餐中',
        '泡泡麵中', '睡前保養中', '設定鬧鐘中'
      ]
    },
    long: {
      range: [60, 110],
      labels: [
        '爬山中', '看電影中', '重看老電影', '重看星際大戰',
        '看紀錄片中', '看展覽中', '逛美術館中',
        '拼樂高中', '不看說明書挑戰中'
      ]
    },
    ashinMeal: {
      charId: 'char_ashin',
      range: [25, 50],
      labels: ['吃飯中', '吃泡麵中', '邊吃邊想事情', '還在吃']
    }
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
      lateNight: ['深夜寫詞中', '反覆改詞中', '改一個字中', '寫東西中'],
      night: ['拼樂高中', '看漫畫中', '整理公仔中', '上網亂逛中']
    },
    char_monster: {
      workFactor: { evening: 1.5, lateNight: 2 },
      day: ['處理團務', '開製作會議中', '逛樂器行中', '出門辦事中'],
      night: ['跟貓玩', '看棒球精華', '練吉他中', '錄吉他中', '改編曲中', '調效果器中']
    },
    char_stone: {
      workFactor: { evening: 0.6, lateNight: 0.5 },
      day: ['錄吉他中', '編吉他聲部', '散步中', '看書中', '寫散文中'],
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
      '反覆改詞中': ['改一個字中'],
      '拆樂高中': ['拼樂高中'], '拼樂高中': ['找一塊零件中'], '找一塊零件中': ['拆掉重拼中'],
      '不看說明書挑戰中': ['拆掉重拼中'],
      '整理收藏中': ['整理收藏結果開始玩'],
      '看設計稿中': ['畫草稿中'], '畫草稿中': ['修改設計稿'],
      '畫圖中': ['挑顏色中'],
      '寫旋律中': ['試唱中'], '試唱中': ['修改副歌中'],
      '找宵夜中': ['泡泡麵中'], '泡泡麵中': ['吃泡麵中'],
      '打電動中': ['假裝很會玩']
    },
    char_monster: {
      '被貓叫醒': ['找咖啡中'], '找咖啡中': ['喝黑咖啡中'],
      '練吉他中': ['調效果器中'], '調效果器中': ['在找那個聲音'],
      '錄吉他中': ['重聽剛剛那段'], '重聽剛剛那段': ['重錄 solo 中'],
      '看演出回放': ['修改吉他段落'], '修改吉他段落': ['練吉他中'],
      '跟貓玩': ['拍貓中'],
      '運動中': ['拉筋中'], '拉筋中': ['滾滾筒中'],
      '打電動中': ['遊戲卡關中'], '遊戲卡關中': ['不服輸中']
    },
    char_stone: {
      '逛書店中': ['看書中'], '逛二手書店': ['看書中'],
      '爬山中': ['下山中'], '游泳中': ['剛游完泳'], '剛游完泳': ['找東西吃'],
      '散步中': ['散步走太遠了'], '背著相機散步': ['拍照中'], '拍照中': ['整理照片中'],
      '修東西中': ['找工具中'], '拆東西研究中': ['少了一顆螺絲'],
      '翻旅行照片': ['寫遊記中'], '寫遊記中': ['長文施工中'],
      '整理生活筆記': ['寫散文中'], '寫散文中': ['修改文章中'],
      '練吉他中': ['試不同的彈法'], '試不同的彈法': ['錄 demo 中'],
      '準備使壞': ['偷偷觀察中'], '偷偷觀察中': ['憋笑中']
    },
    char_masa: {
      '上班嘆氣中': ['倒數下班中'], '倒數下班中': ['靈魂已下班'],
      '寫東西中': ['本來只想寫兩句'], '本來只想寫兩句': ['不小心寫太長'],
      '逛唱片行中': ['翻唱片中'], '翻唱片中': ['聽黑膠中'],
      '編曲中': ['比較兩個版本'], '比較兩個版本': ['調整編曲中'],
      '聽混音中': ['反覆聽同一段'], '反覆聽同一段': ['耳朵休息中'],
      '看書中': ['查資料中'], '查資料中': ['整理思緒中'],
      '一個人散步': ['戴耳機亂走'], '戴耳機亂走': ['買宵夜中'],
      '泡澡中': ['關燈聽歌'], '關燈聽歌': ['準備休息'],
      '研究樂高中': ['收納放棄中']
    },
    char_ming: {
      '看財經新聞中': ['看盤中'],
      '研究菜單中': ['飯還是麵'], '飯還是麵': ['吃水餃中'],
      '運動中': ['做伸展中'], '做伸展中': ['吃水果中'],
      '調鼓皮中': ['試鼓的聲音'], '試鼓的聲音': ['練鼓中'],
      '買水果中': ['吃水果中'],
      '挑衣服中': ['整理頭髮中'], '整理頭髮中': ['準備出門'],
      '睡前保養中': ['設定鬧鐘中'], '設定鬧鐘中': ['準備休息'],
      '又被點名了': ['努力解釋中'], '努力解釋中': ['申請換人中']
    }
  },

  // 五位成員各自作息與六大類詞庫。chance 是列入候選的機率，未填表示一定列入。
  // 條目可以是純文字，也可以是 { text: '顯示字', ai: '給AI看的真實狀態', time: '時段限制' }
  // 可用的 time 限制：'morning'(06-11) | 'noon'(11-14) | 'day'(08-18) | 'dayEvening'(09-22) | 'meal'(11-14:30或17:30-21)
  //                  | 'evening'(18-23) | 'supper'(21-23:30) | 'night'(21-05) | 'dawn'(05-08)
  //                  | 'dinnerPlan'(16:30-19:30) | 'museum'(10-18) | 'hike'(07-15) | 'musicShop'(11-21)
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
        waking: ['剛醒開機中', '賴床中', '發呆中', '跟棉被談判中', '重新連線中', '還沒睡醒', '躺著看手機', '補眠中'],
        daily: [
          '放空中',
          '喝茶中',
          '拼樂高中',
          '看漫畫中',
          '整理公仔中',
          '畫圖中',
          { text: '逛美術館中', time: 'museum' },
          { text: '看展覽中', time: 'museum' },
          '拆樂高中', { text: '不看說明書挑戰中', ai: '不看說明書拼樂高' }, '拆掉重拼中',
          '玩新玩具中', '研究公仔怎麼擺', '整理收藏中',
          '追漫畫中', '重看老漫畫', '看動畫中', '打電動中', '窩在沙發上',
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
          '寫東西中', '畫草稿中', '修改設計稿', '挑顏色中', '研究字體中',
          '找一個字', '翻以前的筆記', '戴著眼鏡改詞中', '重新整理思緒中', '修改副歌中',
          '寫旋律中', '試唱中', '聽昨天錄的東西', '看演出回放',
          '改一個字中'
        ],
        moment: [
          { text: '找一塊零件中', ai: '拼樂高時在找零件' }, '喝黑咖啡中', '洗澡中', '翻冰箱中',
          '吃泡麵中', '邊吃邊想事情', '還在吃',
          { text: '找宵夜中', time: 'night' },
          '泡泡麵中',
          '翻留言中',
          '回留言中'
        ],
        winddown: [
          { text: '天亮收工', time: 'dawn' },
          '跟睡意拉扯',
          '準備休息',
          '日出前下線',
          '還捨不得睡'
        ],
        fun: [
          { text: '假裝在寫詞', ai: '寫詞卡關中' },
          { text: '靈感逃跑中', ai: '反覆改詞中' },
          { text: '海綿寶寶馬拉松', chance: 0.1 },
          '沒有在發呆在想事情',
          { text: '拯救地球中', chance: 0.1, ai: '放空時給自己取的玩笑狀態' },
          { text: '逃避紫外線中', time: 'day' },
          { text: '假裝沒遲到', time: 'noon' },
          '跟截稿日搏鬥中',
          '忘記時間中', '咖啡又涼了', '假裝很會玩', '整理收藏結果開始玩',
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
        waking: ['剛起床', '找咖啡中', '暖機中', '被貓叫醒', '還在床上', '喝黑咖啡中', '看手機中'],
        daily: [
          '跟貓玩',
          '整理吉他中', '換弦中', '保養吉他中',
          '摸貓中', '餵貓中', '看 NBA 精華', '看網球精華',
          { text: '運動中', time: 'dayEvening' },
          '打電動中', '補動畫中', '看漫畫中', '窩在沙發上',
          { text: '夾娃娃中', time: 'dayEvening', chance: 0.1 },
          { text: '打撞球中', time: 'evening', chance: 0.1 },
          { text: '吃義大利麵', time: 'meal' },
          { text: '吃宵夜配電視', time: 'night' },
          { text: '餵流浪貓中', time: 'dayEvening' },
          { text: '開車兜風中', time: 'dayEvening' },
          { text: '看棒球精華', time: 'dayEvening' },
          { text: '出門辦事中', time: 'day' },
          { text: '逛樂器行中', time: 'musicShop' }
        ],
        work: [
          '調音色中', { text: '在找那個聲音', ai: '在試吉他音色' },
          { text: '重聽剛剛那段', ai: '回聽剛錄的吉他' }, '重錄 solo 中', '研究破音',
          '看演出回放', '聽昨天的錄音', '修改吉他段落', '確認歌單中',
          { text: '討論演出細節', time: 'dayEvening' }, '研究現場編曲',
          '練吉他中', '寫曲中', { text: '處理團務', ai: '以團長身分跟團員和工作團隊確認演出、排練或音樂製作方向' }, '在錄音室', '改編曲中', '練 solo 中', '調效果器中', '錄吉他中', { text: '開製作會議中', time: 'dayEvening' }, '試新吉他中'
        ],
        moment: [
          { text: '泡咖啡中', time: 'day' },
          { text: '找宵夜中', time: 'night' },
          { text: '買咖啡中', time: 'day' }, { text: '買宵夜中', time: 'night' },
          '拉筋中', '滾滾筒中', '拍貓中', '找東西吃', '洗澡中', '整理東西中', '翻冰箱中',
          '陽台透氣中',
          { text: '買貓罐頭中', time: 'dayEvening' },
          '逛便利商店',
          { text: '買便當中', time: 'meal' }
        ],
        winddown: ['準備休息', '快睡著了', '放空省電中', '睡前摸貓', '躺著滑手機', '準備關燈', '還沒睡意'],
        fun: [
          { text: '被貓踩鍵盤中', ai: '在家工作／滑電腦' },
          { text: '又在找 pick', ai: '練吉他／調器材' },
          '被貓佔位置', '臭屁中', '不服輸中', '又輸了',
          '遊戲卡關中',
          { text: '研究宵夜吃什麼', time: 'supper' }
        ]
      }
    },

    char_stone: {
      vacation: {
        label: '度假中', chance: 0.1, lazyChance: 0.45,
        hint: '今天整天放假出去玩，行程輕鬆自由，有空就看看手機。',
        pools: {
          waking: ['剛起床', '找早餐中', '晨間散步'],
          morning: ['度假中', '研究旅行路線', '手沖咖啡中'],
          afternoon: ['度假中', '在巷子裡亂走', '背著相機散步', '拍照中', '逛二手書店'],
          dusk: ['走累了休息一下', '找東西吃', '散步中'],
          evening: ['整理照片中', '看書中', '寫遊記中', '小酌中'],
          winddown: ['準備休息', '睡前閱讀中']
        }
      },
      schedule: { sleepStart: 0.5, sleepEnd: 8, wakeEnd: 9, windDownStart: 0, driftMaxMin: 30, maxLateHours: 0.5 },
      hints: {
        sleeping: '平常這段時間多半在休息睡覺，如果現在回訊會安靜簡短、帶點睡意。',
        waking: '剛起床不久，早晨步調從容安靜。',
        active: '白天到晚上正常活動中，可能在散步、看書、練吉他、聽黑膠或忙自己的事。',
        winddown: '晚間差不多準備休息，語氣比平常更沉靜柔和。'
      },
      pools: {
        waking: [
          '剛起床', '泡咖啡中', '晨間散步', { text: '賴床中', chance: 0.25 },
          '磨咖啡豆中', '找早餐中', '晨間閱讀', '晨運中'
        ],
        daily: [
          { text: '散步中', time: 'dayEvening' },
          '看書中',
          '看電影中',
          '翻攝影集中',
          { text: '爬山中', time: 'hike', chance: 0.25 },
          '聽黑膠中',
          '寫散文中',
          { text: '游泳中', time: 'dayEvening' }, { text: '運動中', time: 'dayEvening' },
          { text: '整理登山裝備', chance: 0.2 }, { text: '研究登山路線', chance: 0.25 },
          { text: '修東西中', time: 'dayEvening', chance: 0.2 },
          { text: '拆東西研究中', time: 'dayEvening', chance: 0.15 },
          '翻科普書中', '讀詩中', { text: '逛二手書店', time: 'day' }, '看紀錄片中',
          '整理照片中', '翻旅行照片', { text: '背著相機散步', time: 'day' },
          { text: '在巷子裡亂走', time: 'dayEvening' }, '研究旅行路線',
          '長文施工中', '寫遊記中', '寫隨筆中', '整理生活筆記', '修改文章中'
        ],
        work: [
          '練吉他中', '寫曲中', '在錄音室', '試新效果器', '編吉他聲部', '聽 demo 中', '錄吉他中',
          '研究和弦進行', '試不同的彈法', '練指法中', '整理效果器', '研究器材中', '錄 demo 中'
        ],
        moment: [
          { text: '手沖咖啡中', time: 'day' },
          '泡茶中',
          '整理書桌中',
          { text: '小酌中', time: 'evening' },
          '拍照中',
          { text: '逛書店中', time: 'day' },
          { text: '挑咖啡豆中', time: 'day' }, { text: '澆花中', time: 'day' },
          '整理背包中', '窗邊放空中', '找東西吃',
          '剛游完泳', '下山中', '找工具中'
        ],
        winddown: ['準備休息', '睡前閱讀中', '放空中', '睡前伸展中', '整理明天的東西', '準備關燈'],
        fun: [
          { text: '跟植物講話中', time: 'day', ai: '幫植物澆水／在家放空' },
          { text: '思考宇宙中', ai: '放空中' },
          '假裝很有空',
          { text: '默念再一遍中', ai: '練吉他中' },
          { text: '安靜看戲中', time: 'dayEvening' },
          { text: '已讀先不講話', time: 'dayEvening' },
          '散步走太遠了', { text: '少了一顆螺絲', ai: '拆東西研究時發現少了螺絲' },
          { text: '準備使壞', chance: 0.2 }, { text: '偷偷觀察中', chance: 0.3 },
          { text: '憋笑中', chance: 0.3 }, { text: '默默補刀中', chance: 0.2 },
          '跟自己較勁中', '跟自己討價還價中', '今日步數超標'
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
        waking: [
          { text: '懷疑人生中', chance: 0.25 }, '尚未開機中', '等咖啡生效中',
          '剛醒', '還在床上', '煮咖啡中', '看手機中', '找早餐中', '思考要不要起床'
        ],
        daily: [
          '聽黑膠中',
          { text: '泡咖啡店', time: 'day' },
          '看書中',
          '打電動中',
          { text: '逛唱片行中', time: 'day' },
          '看電影中',
          '寫東西中',
          '在家耍廢',
          '一個人散步', '戴耳機亂走', { text: '半夜出去走走', time: 'lateWalk' },
          '追劇中', '重看老電影', '一個人聽歌', '翻舊照片中', '享受安靜中',
          '翻以前買的唱片', '找一首老歌', '聽完整張專輯', '翻唱片中',
          '重看星際大戰',
          '整理思緒中', '翻以前寫的東西', '查資料中', '寫心得中',
          { text: '研究樂高中', chance: 0.05 }
        ],
        work: [
          '編曲中', '練貝斯中', '在錄音室', '配唱製作中', '試貝斯音色', '聽混音中', '寫稿中',
          { text: '開製作會議中', time: 'dayEvening' }, '錄貝斯中',
          '比較兩個版本', '重聽人聲中', '重聽昨天的錄音',
          '聽到耳朵累了', '研究鼓跟貝斯', '改編曲改到懷疑人生', '反覆聽同一段',
          '調整人聲中', '研究低頻中', '調整編曲中', '修改文章中'
        ],
        moment: [
          { text: '喝咖啡中', time: 'day' },
          '滑手機中',
          '陽台放空中',
          { text: '小酌中', time: 'evening' },
          '癱在椅子上',
          { text: '出門買咖啡', time: 'day' },
          '找耳機中', '翻冰箱中',
          '吃點東西', '耳朵休息中', '換張唱片', { text: '買宵夜中', time: 'night' }
        ],
        winddown: ['腦袋關機中', '準備休息', '泡澡中', '睡前追劇中', '關燈聽歌'],
        fun: [
          { text: '準備吐槽中', time: 'dayEvening' },
          { text: '吃瓜看戲中', time: 'dayEvening' },
          { text: '行程保密中', chance: 0.25 },
          { text: '世界靜音中', ai: '戴耳機聽音樂／放空' },
          { text: '上班嘆氣中', time: 'weekdayDay', ai: '把錄音、製作或通告叫作上班，開工前照例嘆口氣' },
          { text: '倒數下班中', time: 'weekdayEvening', ai: '今天的音樂工作或通告快收工了' },
          { text: '逃避做造型中', time: 'day', ai: '準備通告／拍東西' },
          { text: '收納放棄中', ai: '研究完樂高，還沒想好要擺在哪裡' },
          { text: '靈魂已下班', ai: '嘴上說心已經回家，手邊的音樂工作還在收尾' },
          '對世界有意見',
          '本來只想寫兩句', '不小心寫太長', '跟文字搏鬥中', '翻資料翻到忘記時間',
          '試圖講道理', '垃圾話輸出中', '申請上訴中',
          '暫停營業中', '社交電量不足', '放空但有在聽'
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
        waking: [
          '吃早餐中', '剛起床', '看早間新聞', '晨間散步中',
          '買早餐中', '晨運中', '整理頭髮中', '準備出門',
          { text: '研究今天穿什麼', chance: 0.3 }, { text: '挑衣服中', chance: 0.4 }
        ],
        daily: [
          { text: '看財經新聞中', time: 'day', ai: '平常有投資股票的習慣，團員會笑稱他是「財神爺」' },
          '整理家裡中',
          { text: '出門採買中', time: 'day' },
          { text: '確認行程中', time: 'morning' },
          '看電視中',
          { text: '出門辦事中', time: 'day' },
          { text: '運動中', time: 'dayEvening' }, { text: '整理行李中', chance: 0.2 },
          '看新聞中', { text: '逛超市中', time: 'dayEvening' },
          '整理東西中', '研究新功能中', '看影片中'
        ],
        work: [
          '練鼓中', '在錄音室', '調鼓皮中', '試鼓棒中', '編鼓中', '聽 demo 中',
          '練基本功中', '跟節拍器奮戰中', '練腳踏中', '試鼓的聲音', '調整鼓組中',
          '研究鼓點中', '確認進歌的位置', '重聽錄音中', '跟技師討論中'
        ],
        moment: [
          '泡茶中', { text: '記帳中', ai: '整理自己的日常開銷' },
          { text: '看盤中', time: 'market' },
          '吃水果中', '敲桌子打拍子', '做伸展中', '剛運動完', '運動後休息中',
          { text: '擦乳液中', chance: 0.25 }, { text: '保養中', chance: 0.2 },
          { text: '整理儀容中', chance: 0.25 },
          { text: '研究菜單中', time: 'meal' }, { text: '飯還是麵', time: 'meal' },
          { text: '吃水餃中', time: 'meal' }, { text: '想喝熱湯', time: 'meal' },
          { text: '找飯吃', time: 'meal' }, { text: '買水果中', time: 'dayEvening' },
          '喝熱茶中', '找東西中', '補充水分', '研究手機中',
          { text: '確認明天的行程', time: 'evening' }
        ],
        winddown: [
          '準備休息',
          { text: '睡前保養中', chance: 0.35 }, '設定鬧鐘中', '睡前滑手機', '躺平中',
          { text: '看美股中', time: 'nyMarket', chance: 0.25 }
        ],
        fun: [
          { text: '數錢中', chance: 0.1, ai: '拿自己愛看投資資訊的習慣開玩笑' },
          { text: '在大鼓裏藏錢中', chance: 0.1, ai: '整理鼓組時借用歌迷的藏錢老梗自嘲' },
          '又被點名了',
          '無辜被牽連',
          { text: '還沒搞清楚狀況', chance: 0.2 },
          '小聲碎念中', { text: '選擇困難中', time: 'meal' },
          '等人稱讚中', '努力解釋中', { text: '準備反擊', chance: 0.25 },
          { text: '偷偷告狀中', chance: 0.2 }, { text: '研究下一個受害者', chance: 0.15, ai: '團員在互虧，想著下一輪要點誰來玩' },
          '申請換人中', '自我感覺良好', '認真考慮中'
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
    // 全員／多人同步掛一樣（部分共同行程場次可切換成五人各自反應）
    sync: [
      {
        text: '討論吃什麼中', time: 'meal', bandOnly: true, allAwake: true,
        alternate: {
          char_ashin: '還在看菜單',
          char_monster: '問大家要吃什麼',
          char_stone: '都可以',
          char_masa: '最討厭都可以',
          char_ming: '飯還是麵'
        },
        ai: '五個人聚在一起討論等一下要吃什麼，各自意見不同'
      },
      { text: '猜拳決定誰買宵夜', time: 'supper', allAwake: true, ai: '大家拿猜拳決定誰買宵夜開玩笑' },
      {
        text: '練團摸魚中', time: 'bandGap', bandOnly: true,
        alternate: {
          char_ashin: '滑手機中',
          char_monster: '還在彈',
          char_stone: '研究剛剛那段',
          char_masa: '休息時間到了',
          char_ming: '跟技師聊天中'
        },
        ai: '練團空檔大家聚在一起摸魚休息，各自忙手邊的小事'
      },
      {
        scene: 'shoot', bandOnly: true, allAwake: true,
        reactions: {
          char_ashin: '還沒完全醒',
          char_monster: '等大家弄好',
          char_stone: '已經準備好了',
          char_masa: '逃避做造型中',
          char_ming: '確認一下頭髮'
        },
        ai: '五個人一起在後台準備拍通告，各有各的狀態'
      },
      {
        scene: 'gaming', bandOnly: true, allAwake: true,
        reactions: {
          char_ashin: '剛剛那場不算',
          char_monster: '又輸了',
          char_stone: '換我試試看',
          char_masa: '我要上訴',
          char_ming: '哪一個按鈕'
        },
        ai: '五個人聚在一起打電動，輪流上場吵成一團'
      },
      { text: '今天不想開會', time: 'weekdayDay', allAwake: true, ai: '要開會但大家都有點懶洋洋的' },
      { text: '講垃圾話中', allAwake: true, ai: '五個人正在互講垃圾話' },
      { text: '互相嘲笑中', allAwake: true, ai: '團員們正在互虧開玩笑' },
      { text: '翻舊帳中', allAwake: true, ai: '團員們又在翻以前的舊事互虧' },
      { text: '群組互虧中', allAwake: true, ai: '大家正在群組裡互相吐槽' },
      { text: '等外送中', time: 'meal', bandOnly: true, allAwake: true, ai: '大家聚在一起等外送送到' },
      { text: '互相爆料中', allAwake: true, ai: '大家互相爆料，拿彼此的糗事開玩笑' },
      { text: '選晚餐比編曲還認真', time: 'dinnerPlan', allAwake: true, ai: '大家正認真討論晚餐要吃什麼' }
    ],

    // 隨機點名：先選情境和主角，再一次決定四人是否各自反應。
    randomCallout: [
      {
        others: '正在拆{name}台', allAwake: true, ai: '{name}剛說完就被其他四人當場拆台，大家在開玩笑',
        target: {
          char_ashin: ['試圖圓回來', '假裝沒說過'],
          char_monster: ['急著澄清中', '準備反擊'],
          char_stone: ['默默記仇中', '等一下換我'],
          char_masa: ['容我解釋', '開始舉例反駁'],
          char_ming: ['不是這樣啦', '尋找支持者']
        }
      },
      {
        others: '正在笑{name}', allAwake: true, ai: '{name}剛出了個小糗，大家笑成一團',
        target: {
          char_ashin: ['自己也在笑', '假裝不認識他們'],
          char_monster: ['笑到講不出話', '笑到肚子痛'],
          char_stone: ['跟著笑中', '裝無辜中'],
          char_masa: ['笑夠了沒', '拒絕參與'],
          char_ming: ['有這麼好笑嗎', '還沒搞清楚笑點']
        },
        alternate: {
          char_ashin: '笑到趴桌',
          char_monster: '笑到講不出話',
          char_stone: '努力憋笑中',
          char_masa: '要求再來一次',
          char_ming: '笑到流眼淚'
        }
      },
      {
        others: '正在虧{name}', allAwake: true, ai: '{name}被團員開玩笑調侃，彼此熟到可以隨口反擊',
        target: {
          char_ashin: ['默默挖坑中', '緊急轉移話題中'],
          char_monster: ['來啊', '準備找人算帳'],
          char_stone: ['等他們講完', '準備補一刀'],
          char_masa: ['你們確定？', '反擊中'],
          char_ming: ['又來了', '申請換人']
        }
      },
      {
        others: '正在找{name}', allAwake: true, scene: 'search', ai: '{name}正忙自己的事，另外四人在群組裡找他',
        target: {
          char_ashin: ['拼樂高中', '活在自己的世界'],
          char_monster: ['戴著耳機中', '跟貓玩'],
          char_stone: ['散步中', '手機不在身邊'],
          char_masa: ['世界靜音中', '已讀先不回'],
          char_ming: ['剛看到訊息', '找手機中']
        },
        alternate: {
          char_ashin: '傳訊息找{name}',
          char_monster: '找{name}中',
          char_stone: '研究{name}的行蹤',
          char_masa: '呼叫{name}',
          char_ming: '等{name}回訊息'
        }
      },
      {
        others: '等{name}中', allAwake: true, followBand: true, ai: '{name}正在趕來會合',
        target: {
          char_ashin: ['在路上', '快到了'],
          char_monster: ['趕過去中', '在路上'],
          char_stone: ['快到了', '附近了'],
          char_masa: ['在路上', '正在趕路'],
          char_ming: ['快到了', '已經到樓下了']
        }
      },
      {
        others: '拱{name}請客', allAwake: true, scene: 'treat', ai: '{name}被其他四人起鬨請客，是否真的答應看本人反應和對話',
        target: {
          char_ashin: ['好啊吃什麼', '研究請什麼中'],
          char_monster: ['已經在看菜單', '要吃什麼啦'],
          char_stone: ['可以啊', '確認人數中'],
          char_masa: ['誰決定的', '請問表決過了嗎'],
          char_ming: ['突然失聯', '我有說好嗎', '好啦我請']
        },
        alternate: {
          char_ashin: '拱{name}請客',
          char_monster: '開始點餐',
          char_stone: '研究菜單中',
          char_masa: '研究吃什麼好',
          char_ming: '舉雙手贊成'
        }
      },
      {
        others: '正在爆{name}的料', allAwake: true, ai: '{name}被團員笑著爆料，說到具體往事以已知素材和聊天紀錄為準，其他細節留白',
        target: {
          char_ashin: ['試圖改寫歷史', '緊急消音中'],
          char_monster: ['準備反爆料', '試圖阻止中'],
          char_stone: ['補充一下細節', '等一下還有下集'],
          char_masa: ['要講就講完整', '我要更正'],
          char_ming: ['等一下我解釋', '不是那一次啦']
        },
        alternate: {
          char_ashin: '正在爆{name}的料',
          char_monster: '笑到講不出話',
          char_stone: '補充細節中',
          char_masa: '還有一件事',
          char_ming: '我也記得'
        }
      },
      {
        others: '一致通過由{name}負責', allAwake: true, ai: '{name}被四人鬧著推派去決定吃什麼、選遊戲這類生活小事',
        target: {
          char_ashin: ['完全不知情', '剛被通知'],
          char_monster: ['怎麼又是我', '已經開始處理'],
          char_stone: ['被安排好了', '接受挑戰'],
          char_masa: ['我有投票嗎', '申請重新表決'],
          char_ming: ['我有答應嗎', '申請迴避']
        }
      }
    ],

    // 專屬點名：reactions 固定分工；有 alternate 時整組一起抽一次。
    memberCallout: [
      {
        targetId: 'char_ashin', scene: 'waking', others: '等阿信起床中',
        target: ['跟棉被談判中', '賴床中'], ai: '中午前後，大家在等還沒完全醒的阿信'
      },
      {
        targetId: 'char_ashin', scene: 'studio', target: ['努力改詞中', '反覆改詞中'],
        reactions: { char_monster: '打電動中', char_stone: '看書中', char_masa: '吃東西中', char_ming: '看電視中' },
        ai: '阿信專心改詞，其他人在錄音室各忙各的，默默陪他，不催他'
      },
      {
        targetId: 'char_ashin', scene: 'chat', target: ['自稱很帥中'], others: '假裝沒聽見',
        reactions: { char_masa: '夠了沒啊' }, ai: '阿信自誇很帥，瑪莎忍不住吐槽，另外三人裝沒聽見'
      },
      {
        targetId: 'char_monster', scene: 'wrap', target: ['最後再錄一次'], others: '等團長收工',
        ai: '錄音快收尾，怪獸還想把吉他那段再錄一次'
      },
      {
        targetId: 'char_monster', scene: 'sound', target: ['認真解釋中'], others: '假裝聽不出差別',
        ai: '四人故意逗怪獸，怪獸正認真解釋兩種吉他音色的差別'
      },
      {
        targetId: 'char_monster', scene: 'gaming', target: ['遊戲卡關中'], others: '等怪獸過關',
        alternate: { char_ashin: '在旁邊指揮中', char_stone: '躍躍欲試', char_masa: '看不下去了', char_ming: '幫忙加油中' },
        ai: '五人一起打電動，輪到怪獸玩，大家在旁邊等他過關'
      },
      {
        targetId: 'char_stone', scene: 'chat', target: ['裝無辜中'], others: '被石頭擺了一道',
        alternate: { char_ashin: '研究哪裡上當了', char_monster: '準備報仇', char_masa: '要求重新解釋', char_ming: '還沒反應過來' },
        ai: '石頭剛捉弄完團員，自己倒是一臉無辜，大家鬧著玩'
      },
      {
        targetId: 'char_stone', scene: 'outing', target: ['還在構圖'], others: '等石頭拍完',
        ai: '大家一起外出，石頭還在找拍照角度'
      },
      {
        targetId: 'char_stone', scene: 'chat', target: ['等答案中'], others: '研究石頭的問題',
        ai: '石頭隨口出了道題給大家猜，等著看誰先答出來'
      },
      {
        targetId: 'char_masa', scene: 'chat', target: ['吃瓜看戲中'], others: '正在起鬨中',
        ai: '其他四人正起鬨，瑪莎在旁邊看熱鬧'
      },
      {
        targetId: 'char_masa', scene: 'chat', target: ['我補充一下'], others: '等瑪莎講完',
        ai: '大家聊得正熱鬧，瑪莎又想起一段要補充'
      },
      {
        targetId: 'char_masa', scene: 'together', target: ['我哪有這樣'], others: '集體模仿瑪莎',
        alternate: { char_ashin: '模仿瑪莎講話中', char_monster: '笑到講不出話', char_stone: '模仿瑪莎的表情', char_ming: '跟著學中' },
        ai: '團員當著瑪莎的面模仿他，瑪莎笑著抗議'
      },
      {
        targetId: 'char_ming', scene: 'order', target: ['飯還是麵'], others: '等冠佑點餐',
        ai: '大家正在點餐，冠佑還在飯和麵之間猶豫'
      },
      {
        targetId: 'char_ming', scene: 'chat', target: ['又是我'], others: '集體欺負冠佑',
        alternate: { char_ashin: '偷偷挖坑中', char_monster: '笑到不行', char_stone: '默默補一刀', char_masa: '火上加油中' },
        ai: '四人又一起逗冠佑，冠佑也笑著接招'
      },
      {
        targetId: 'char_ming', scene: 'together', target: ['我明明有聽到'], others: '集體否認中',
        ai: '冠佑聽見團員小聲虧他，一回頭四人全都裝傻'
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
      },
      {
        aId: 'char_ashin',
        bId: 'char_monster',
        aText: '拉怪獸熬夜中',
        bText: '先來杯黑咖啡',
        time: 'lateWalk',
        allowQuiet: true,
        ai: '夜深了阿信還在忙或聊興正濃、拉著怪獸一起熬夜，怪獸先去倒杯黑咖啡奉陪'
      },
      {
        aId: 'char_ashin',
        bId: 'char_stone',
        aText: '看窗外發呆中',
        bText: '跟著看窗外中',
        ai: '阿信對著窗外看久了，石頭也沒多問，默默跟著看外面在看什麼'
      },
      {
        aId: 'char_ashin',
        bId: 'char_masa',
        aText: '拉瑪莎拼樂高',
        bText: '先問要擺哪裡',
        casualOnly: true,
        ai: '阿信興致勃勃拉瑪莎一起拼樂高，瑪莎先冷靜煩惱拼完要收在哪裡、怎麼擦灰塵'
      },
      {
        aId: 'char_ashin',
        bId: 'char_ming',
        aText: '拱冠佑唱歌中',
        bText: '認真開嗓中',
        ai: '阿信起鬨拱冠佑唱兩句，冠佑嘴上抗議卻已經認真開嗓準備接招'
      },
      {
        aId: 'char_monster',
        bId: 'char_masa',
        aText: '炫耀新吉他中',
        bText: '敷衍鼓掌中',
        ai: '怪獸得意地拿吉他跟瑪莎炫耀討誇，瑪莎表面敷衍鼓掌心裡吐槽他又在臭屁'
      },
      {
        aId: 'char_monster',
        bId: 'char_ming',
        aText: '揪冠佑吃宵夜',
        bText: '想吃但要早睡',
        time: 'supper',
        noMeal: true,
        ai: '怪獸晚上嘴饞揪冠佑去吃宵夜，冠佑心動想吃又掙扎著想早點睡'
      },
      {
        aId: 'char_stone',
        bId: 'char_ming',
        aText: '早起偶遇冠佑',
        bText: '早起偶遇石頭',
        time: 'morning',
        allowQuiet: true,
        soloOnly: true,
        ai: '其他三人還在睡，全團唯二早起的石頭跟冠佑一早剛好碰上（或在群裡發現只有彼此醒著）'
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
  },

  // 外地公開活動／演唱會空檔（在飯店或場館外空檔時使用，避免誤抽台北錄音室與在家詞庫）
  tourIdlePools: {
    shared: {
      waking: ['在飯店剛醒', '賴床補眠中', '叫飯店早餐中', '飯店喝咖啡中'],
      morning: ['吃飯店早餐中', '飯店喝咖啡中', '在飯店放空', '整理演出東西', '滑手機中'],
      afternoon: ['在飯店放空', '順演出歌單中', '準備出門去場館', '滑手機中', '飯店喝咖啡中'],
      evening: ['回飯店放空中', '剛洗完澡', '翻歌迷心得中', '飯店休息中', '吃宵夜中'],
      winddown: ['剛洗完澡', '飯店滑手機中', '回味剛剛那場', '準備睡覺了', '在飯店放空']
    },
    members: {
      char_ashin: {
        morning: ['飯店喝黑咖啡中', '偷看大家留言'],
        afternoon: ['開嗓暖身中', '順演出歌單中', '偷看大家留言'],
        evening: ['偷看歌迷心得中', '吃宵夜中', '在飯店寫點東西'],
        winddown: ['翻大家心得中', '還沒睡在滑手機']
      },
      char_monster: {
        morning: ['飯店喝黑咖啡中', '做伸展拉筋中'],
        afternoon: ['熱手練指法中', '看演出歌單中'],
        evening: ['看演出回放中', '回飯店小酌休息'],
        winddown: ['看演出回放中', '滾滾筒放鬆中']
      },
      char_stone: {
        morning: ['飯店手沖咖啡中', '飯店看書中'],
        afternoon: ['飯店附近散步中', '飯店看書中'],
        evening: ['飯店看書中', '回飯店休息中'],
        winddown: ['飯店看書中', '安靜聽歌中']
      },
      char_masa: {
        morning: ['飯店喝咖啡發呆', '戴耳機聽歌中'],
        afternoon: ['戴耳機聽歌中', '在飯店耍廢中'],
        evening: ['回飯店放空中', '滑手機看留言中'],
        winddown: ['關燈聽歌中', '回飯店休息中']
      },
      char_ming: {
        morning: ['吃飯店早餐中', '看財經新聞中'],
        afternoon: ['飯店伸展暖身中', '整理演出東西'],
        evening: ['飯店拉筋放鬆中', '早點回房休息'],
        winddown: ['睡前保養中', '設定鬧鐘中']
      }
    }
  }
};
