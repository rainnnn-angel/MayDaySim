五月天模擬器｜圖片資料夾說明（頭像與淺色背景）
================================================

先看你想換的是主線頭像、獨立聊天室頭像，還是秋日背景。換圖前保留原圖，換好後重新整理頁面。

內附檔案位置
・home-balls/　保留五球原圖。深色首頁聊天室卡片改用 main/home/home.js 內的五球線稿，順序跟隨聊天室近況列，不影響聊天室本人頭像。
・app-icon-192.png、app-icon-512.png　瀏覽器與主畫面圖示。
・common/、chat/、social/x/、social/ig/、social/threads/　每處都有五位成員的 JPG。部分圖片相同，仍可分平台換圖。
・bg/home/　秋日首頁背景、紋理及便條紙。photos/ 內 home-polaroid 開頭的是照片，memory 開頭的是相框。windchime/ 放風鈴各部分與雨滴。
・bg/chat/background.jpg　獨立聊天室的淺色背景。parchment.jpg 是主線使用的紙張底圖。
・bg/sidebar/background.webp　淺色側欄背景。

----------------------------------------
一、主線頭像（含故事裡的聊天和社群）
----------------------------------------
檔名用「角色短名」或「角色 ID」都可以：
  ashin.png        或  char_ashin.png      → 阿信
  monster.png      或  char_monster.png    → 怪獸
  stone.png / masa.png / ming.png          → 石頭／瑪莎／冠佑
  player.png                               → 玩家（你）

五個位置。聊天和各平台找不到專用圖片時，會再找主要頭像。
1. 主要     assets/common/ashin.png   或 assets/ashin.png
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

獨立聊天室（chat.html）直接讀取 assets/chat/ 裡的 ashin.jpg、monster.jpg、stone.jpg、masa.jpg、ming.jpg。
想讓兩邊一起換，請保留原本的小寫 .jpg 檔名。上面自動嘗試其他副檔名的規則只適用於主線。
群組與玩家自己在聊天室設定的頭像另存於瀏覽器。

頭像建議：正方形、至少 256×256，畫面會自動裁成圓形。

----------------------------------------
二、淺色模式背景圖（assets/bg/）
----------------------------------------
以下六張是選配範例，這份遊戲沒有附上。上述內附圖片有各自的固定位置，換角色背景不會替換首頁的照片或風鈴。
自訂角色背景請直接放在 assets/bg/ 這一層，淺色模式會依目前畫面與攻略角色自動切換：
  assets/bg/mayday.png   → 可選的共用底圖（用在支援自訂底圖的區域）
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
・選配角色背景可以留空。請保留內附圖片原本的路徑和副檔名。
・檔名大小寫要一致（Windows 不分大小寫，但換到 Mac / 手機網頁會分）。
