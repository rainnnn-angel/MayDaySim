五月天模擬器｜圖片資料夾說明（頭像與淺色背景）
================================================

把圖片丟進對應資料夾，模擬器就會自動吃到，不需要改程式。

----------------------------------------
一、頭像圖片（Avatar）
----------------------------------------
檔名用「角色短名」或「角色 ID」都可以：
  ashin.png        或  char_ashin.png      → 阿信
  monster.png      或  char_monster.png    → 怪獸
  stone.png / masa.png / ming.png          → 石頭／瑪莎／冠佑
  player.png                               → 玩家（你）

五個位置（有放才蓋掉，沒放自動往上退）：
1. 主要     assets/ashin.png          或 assets/common/ashin.png
            （左側角色卡、「選男主 P2」那一頁都用這張）
2. 聊天     assets/chat/ashin.png
3. X        assets/social/x/ashin.png
4. IG       assets/social/ig/ashin.png
5. Threads  assets/social/threads/ashin.png

副檔名會依序嘗試：png → jpg → jpeg → webp → gif
全部都找不到，才會退回「姓名第一個字」的色塊。

優先順序（由高到低）：
1. 角色編輯頁「上傳頭像」上傳的圖（存在存檔裡）
2. 上面列出的資料夾路徑
3. 姓名首字色塊

頭像建議：正方形、至少 256×256，畫面會自動裁成圓形。

----------------------------------------
二、淺色模式背景圖（assets/bg/）
----------------------------------------
遊戲內附的圖片依用途放在 home/、chat/ 和 sidebar/。
自訂角色背景請直接放在 assets/bg/ 這一層，淺色模式會依目前畫面與攻略角色自動切換：
  assets/bg/mayday.png   → 預設背景（主頁、設定頁、多人或未指定對象時使用）
  assets/bg/ashin.png    → 阿信單人路線主題背景
  assets/bg/monster.png  → 怪獸單人路線主題背景
  assets/bg/stone.png    → 石頭單人路線主題背景
  assets/bg/masa.png     → 瑪莎單人路線主題背景
  assets/bg/ming.png     → 冠佑單人路線主題背景

（角色背景也可用 char_stone.png 等完整 ID 命名；
  副檔名會依序嘗試：png → jpg → jpeg → webp）

規則與退回機制：
・如果該角色還沒放專屬背景，會自動退回使用 assets/bg/mayday.png（不會報錯）。
・背景圖會自動等比例滿版裁切（center / cover），建議使用直式高解析度圖片。

----------------------------------------
共同注意事項
----------------------------------------
・資料夾或圖片不存在沒關係，會自動退回預設值，不會報錯。
・檔名大小寫要一致（Windows 不分大小寫，但換到 Mac / 手機網頁會分）。
