五月天模擬器｜頭像資料夾說明
========================================

把圖片丟進這個資料夾，模擬器就會自動吃到，不需要改程式。
檔名用「角色短名」或「角色 ID」都可以：
  ashin.png        或  char_ashin.png      → 阿信
  monster.png      或  char_monster.png    → 怪獸
  stone.png / masa.png / ming.png          → 石頭／瑪莎／冠佑
  player.png                               → 女主（玩家）

五個位置（有放才蓋掉，沒放自動往上退）
----------------------------------------
1. 主要     assets/ashin.png          或 assets/common/ashin.png
            （左側角色卡、「選男主 P2」那一頁都用這張）
2. 聊天     assets/chat/ashin.png
3. X        assets/social/x/ashin.png
4. IG       assets/social/ig/ashin.png
5. Threads  assets/social/threads/ashin.png

副檔名會依序嘗試：png → jpg → jpeg → webp → gif
全部都找不到，才會退回「姓名第一個字」的色塊。

優先順序（由高到低）
--------------------
1. 角色編輯頁「上傳頭像」上傳的圖（存在存檔裡）
2. 上面列出的資料夾路徑
3. 姓名首字色塊

注意
----
・資料夾不存在沒關係，只是該位置不會有圖，不會報錯。
・檔名大小寫要一致（Windows 不分大小寫，但換到 Mac 會分）。
・建議正方形、至少 256×256，畫面會自動裁成圓形。
