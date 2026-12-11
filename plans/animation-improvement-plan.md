# Mayday Sim v3.1.80 — 動效體檢與實作計畫（Animation Improvement Plan）

- **專案版本**：`v3.1.80`（無 git repository，無 commit hash）
- **狀態**：`TODO`（本文件僅為體檢紀錄與實作藍圖，尚未改動任何正式程式碼）
- **評估基準**：Emil Kowalski 動效設計原則（克制、有目的、可中斷、對齊物理起點、優先使用 `transform`/`opacity`、尊重減少動態設定）
- **修改範圍約束**：所有實際修改僅涉及 `styles.css` 與 `app.js`，不新增任何套件或框架，不改動 `data.js` 存檔結構。

---

## 一、前置盤點與整體觀察（Recon & Observations）

### 1. 技術與動效現況
- **架構**：純原生 HTML（`index.html`）+ CSS（`styles.css`，3,873 行）+ JS（`app.js`，14,758 行），無建置工具、無外部動畫套件，同時支援手機 PWA 模式。
- **動效分布**：所有 `transition`、`@keyframes`、`@media (prefers-reduced-motion: reduce)` 集中在 `styles.css`；`app.js` 透過替換 `innerHTML` 切換頁面／掛載側邊欄與彈窗、切換 `.hidden`/`.active`/`.collapsed`/`.on` 類別，以及一處 `scrollIntoView({ behavior: 'smooth' })`。
- **變數慣例**：`styles.css:9-53` 的 `:root` 已建立完整色彩、字體與圓角變數（`--r-xs`～`--r-xl`），但**完全沒有動效變數**（無 `--ease-*` 或 `--dur-*`）。
- **產品氣質**：深色玻璃質感的沉浸式文字戀愛模擬器——沉靜、細膩、有文學氛圍，不適合彈跳誇張的卡通感，也不該冷硬生硬。

### 2. 操作頻率分層
- **高頻（每天數十到上百次）**：A–D 選項按鈕、送出按鈕、回合操作列、角色視角收合、開關滑塊、清單懸停。
- **中頻（偶爾觸發）**：側邊欄抽屜、彈窗（確認／搜尋／存檔／數值）、提示條（Toast）、「告訴 AI」浮動面板、模型選單、存檔篩選選單。
- **低頻（稀有／初次時刻）**：首頁封面進場、五步驟開局問答、開局轉場畫面、進入第 1 回合。

### 3. 做得已經很好的地方（不需要動）
- 全站**沒有任何 `ease-in`**，也沒有不自然的 `scale(0)`。
- 高頻清單與選項（`.choice-btn`、`.sidebar-row`、`.wb-item`、`.model-row`）只有變色與邊框回饋，沒有多餘位移動畫。
- 鍵盤快捷鍵（`Escape` / `Enter`）沒有多餘動畫干擾。
- 模糊效果（`blur(10px)`、`blur(16px)`、`backdrop-filter: blur(1px)`）都在效能安全範圍內（< 20px）。

---

## 二、體檢問題總表與遺漏動效機會

### 修正項目（依「體感提升 ÷ 修改成本」排序）

| # | Severity | Category | Location | 問題觀察 | 修正方向 | 對應計畫 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **HIGH** | Performance | `styles.css` 共 15 處（L297, L925, L1135, L1558, L1745, L1788, L1954, L2078, L2103, L2695, L2795, L2806, L3303, L3422, L3573） | 簡寫 `transition: .15s`／`.2s` 等同 `transition: all`，會把非預期屬性（含排版寬高）都納入動畫。 | 逐一明確列出實際變化的屬性（顏色、邊框、透明度、位移）。 | Plan 002 |
| 2 | **HIGH** | Purpose & frequency / Easing & duration | `styles.css:1414-1434`、`app.js:3444-3455` | 每次回到首頁都重播 1.5s 氛圍淡入＋1.10s 依序浮現，主要操作卡片被延遲 320–460ms，且 640ms 超出一般 UI 300ms 上限。 | 改為「同一次工作階段只播一次封面開場」，壓短互動元件進場（≤ 280ms）與錯開間隔（≤ 60ms）。 | Plan 003 |
| 3 | **HIGH** | Physicality & origin | `styles.css:274-346, 973-1019, 1089-1098, 1541-1564, 1919-1961, 2454, 2790-2808` | 全站按鈕按下時完全沒有輕微下壓縮放回饋，手機觸控手感偏平。 | 為按鈕加上 `:active { transform: scale(0.97); }` 與 `160ms var(--ease-out)`。 | Plan 004 |
| 4 | **MEDIUM** | Interruptibility / Easing | `styles.css:3470-3484, 3531`、`app.js:3001-3008` | Toast 使用 `@keyframes`＋每次重寫 `innerHTML`，連發時從頭跳動、結束瞬間切斷，且用預設 `ease`。 | 改為保留單一 Toast 節點，用狀態 class + `transition` 控制滑順淡入淡出。 | Plan 005 |
| 5 | **MEDIUM** | Interruptibility / Easing | `styles.css:2759-2774, 3528-3529`、`app.js:7311-7321` | 側邊欄關閉直接清空 DOM 瞬間消失；遮罩用預設 `ease`，抽屜曲線未用標準抽屜曲線。 | 改為 `transition` 開合狀態，抽屜套用 `--ease-drawer`，關閉時滑順收合且可中途反悔。 | Plan 006 |
| 6 | **MEDIUM** | Accessibility | `styles.css:3862-3873`、`app.js:12536-12537` | `prefers-reduced-motion: reduce` 把全站所有過渡砍成 `0.01ms`（連淡入與變色都沒了）；但 JS `scrollIntoView({ behavior: 'smooth' })` 卻沒遵守減少動態。 | 減少動態時改為只取消位移／縮放、保留淡入變色；JS 捲動前檢查 `matchMedia`。 | Plan 007 |
| 7 | **MEDIUM** | Accessibility | `styles.css:1529-1530, 1560-1564` | 首頁按鈕與箭頭的 `:hover` 位移沒有加滑鼠裝置條件，手機觸控點擊後容易卡在懸停位移狀態。 | 包進 `@media (hover: hover) and (pointer: fine)`。 | Plan 008 |
| 8 | **MEDIUM** | Performance / Easing | `styles.css:2980-2985`、`app.js:7362` | 數值進度條 `.stat-fill` 直接動畫改變 `width`（觸發版面重算）且用預設 `ease`。 | 改用 `transform: scaleX(...)`（`transform-origin: left`）＋ `--ease-in-out`。 | Plan 009 |
| 9 | **MEDIUM** | Physicality & origin / Interruptibility | `styles.css:1140-1156, 3081-3090, 3356-3366`、`app.js:6105-6106` | 「告訴 AI」浮動面板、模型選單、存檔篩選選單缺少對準按鈕的 `transform-origin`，開關時硬切。 | 依按鈕位置設定 `transform-origin`，補上 `scale(0.96)` + 透明度過渡。 | Plan 010 |
| 10 | **LOW** | Cohesion & tokens | `styles.css:9-53, 2360-2372, 3351-3355` | `:root` 無動效變數，時間寫死成 6 種零散數值，開關滑塊與箭頭落回偏軟的預設 `ease`。 | 建立 `--ease-out`、`--ease-in-out`、`--ease-drawer` 與 `--dur-*` 變數並統一元件曲線。 | Plan 001 |

### 遺漏的動效機會（加分項目）

| # | 位置 | 觀察 | 對應計畫 |
| --- | --- | --- | --- |
| M1 | `styles.css:3161-3178, 3530`、`app.js:3365-3366` | `@keyframes modal-in` 已經寫在 CSS 裡、`app.js` 註解也以為它有播，但 `.modal-backdrop` 與 `.modal-box` 實際沒掛任何動畫，彈窗瞬間跳出。 | Plan 011 |
| M2 | `styles.css:1140-1156, 3081-3090, 3356-3366` | 觸發式面板與下拉選單缺少從按鈕方向長出來的空間連結。 | Plan 010（與 #9 合併） |
| M3 | `styles.css:756-787, 930-972`、`app.js:5683-5695, 5977-5981` | 底部選項列收合、生成中選項變淡（`.footer.is-busy .choices`）、【角色視角】收合時畫面直接跳動。 | Plan 012 |
| M4 | `styles.css:3487-3507`、`app.js:4873-4920, 5322-5341` | 開局完成進入第 1 回合的「拉開序幕」瞬間直接硬切，缺少克制柔和的進場過渡。 | Plan 012 |

---

## 三、建議執行順序與相依關係

| 順序 | 計畫編號 | 標題 | 嚴重度 | 相依性 | 狀態 |
| --- | --- | --- | --- | --- | --- |
| 1 | **Plan 001** | 建立共用動效變數並統一開關／箭頭曲線 | LOW（地基） | 無（其他計畫皆使用這裡定義的變數） | TODO |
| 2 | **Plan 002** | 移除 15 處隱性 `transition: all` 簡寫 | HIGH | Plan 001 | TODO |
| 3 | **Plan 003** | 首頁封面進場改為單次演出並收斂時長 | HIGH | Plan 001 | TODO |
| 4 | **Plan 004** | 為全站按鈕加上微幅按下回饋（`:active`） | HIGH | Plan 001, Plan 002 | TODO |
| 5 | **Plan 007** | 修正減少動態規則與 JS 平滑捲動 | MEDIUM | Plan 001 | TODO |
| 6 | **Plan 008** | 限制懸停位移只在滑鼠裝置觸發 | MEDIUM | Plan 002 | TODO |
| 7 | **Plan 005** | 讓提示條（Toast）改為可中斷的滑順進出 | MEDIUM | Plan 001 | TODO |
| 8 | **Plan 006** | 讓側邊欄抽屜與遮罩改為可中斷的滑順開合 | MEDIUM | Plan 001 | TODO |
| 9 | **Plan 009** | 數值進度條改用 `scaleX()` 取代 `width` 動畫 | MEDIUM | Plan 001 | TODO |
| 10 | **Plan 010** | 浮動面板與下拉選單補上對齊按鈕的縮放起點與過渡 | MEDIUM | Plan 001 | TODO |
| 11 | **Plan 011** | 補上彈窗的滑順進場與關閉過渡 | LOW（加分） | Plan 001 | TODO |
| 12 | **Plan 012** | 閱讀區摺疊／忙碌淡出與第 1 回合輕柔進場 | LOW（加分） | Plan 001 | TODO |

---

## 四、詳細實作計畫（每份皆獨立完整，可直接交給執行端）

---

### Plan 001 — 建立共用動效變數並統一開關與箭頭曲線

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: LOW（但為後續 11 份計畫的共用基礎）
- **Category**: Cohesion & tokens / Easing & duration
- **Estimated scope**: 1 檔（`styles.css`），約 25 行

#### Problem
`styles.css:9-53` 的 `:root` 定義了色彩、字體與圓角變數，但沒有任何動效曲線或時長變數。全站散落 `.12s / .15s / .16s / .18s / .2s / .25s` 六種手打時間，且螢幕上的位移動作（開關滑塊、下拉箭頭旋轉）省略了緩動曲線，退回瀏覽器偏軟的預設 `ease`。

```css
/* styles.css:45-49 — current */
  --r-xs: 4px;
  --r-sm: 6px;
  --r-md: 8px;
  --r-lg: 10px;
  --r-xl: 12px;

/* styles.css:2353-2372 — current */
.switch {
  ...
  transition: background .2s;
}
.switch::after {
  ...
  transition: transform .2s;
}

/* styles.css:3351-3355 — current */
.save-filter-chevron {
  display: inline-flex; color: var(--muted);
  transition: transform .16s;
}
```

#### Target
在 `:root` 定義三條標準緩動曲線與三段共用時長，並套用到 `.switch` 與 `.save-filter-chevron`：

```css
/* styles.css — target inside :root */
  /* 動效曲線與時長（全站共用） */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --dur-fast: 150ms;
  --dur-ui: 180ms;
  --dur-panel: 240ms;
```

```css
/* styles.css:2360, 2370 — target */
.switch {
  ...
  transition: background-color var(--dur-ui) ease;
}
.switch::after {
  ...
  transition: transform var(--dur-ui) var(--ease-in-out);
}

/* styles.css:3351-3354 — target */
.save-filter-chevron {
  display: inline-flex; color: var(--muted);
  transition: transform var(--dur-ui) var(--ease-in-out);
}
```

#### Repo conventions to follow
- 全站共用設計變數統一放在 `styles.css:9-53` 的 `:root` 區塊，不可覆寫於各角色主題 `:root[data-theme="..."]` 中（動效不分主題）。
- 參考範本：`styles.css:45-49` 的 `--r-xs`～`--r-xl` 命名與註解風格。

#### Steps
1. 在 `styles.css:49`（`--r-xl: 12px;` 之後）加入上述 6 個動效變數（`--ease-out`、`--ease-in-out`、`--ease-drawer`、`--dur-fast`、`--dur-ui`、`--dur-panel`）。
2. 修改 `styles.css:2360`（`.switch`）為 `transition: background-color var(--dur-ui) ease;`。
3. 修改 `styles.css:2370`（`.switch::after`）為 `transition: transform var(--dur-ui) var(--ease-in-out);`。
4. 修改 `styles.css:3353`（`.save-filter-chevron`）為 `transition: transform var(--dur-ui) var(--ease-in-out);`。

#### Boundaries
- Do NOT touch `app.js`、`data.js`、`index.html`。
- Do NOT 改動任何顏色或版面尺寸變數。
- 若行號已偏移，以選擇器名稱定位；若選擇器已不存在則停下回報。

#### Verification
- **Mechanical**：打開 `index.html`，開啟 DevTools Console 確認無 CSS 解析錯誤，檢查 `getComputedStyle(document.documentElement).getPropertyValue('--ease-out')` 回傳 `cubic-bezier(0.23, 1, 0.32, 1)`。
- **Feel check**：
  - 到設定中心切換世界書開關 `.switch`，確認圓點滑動更俐落不拖泥帶水。
  - 在 DevTools Animations 面板將速度調到 10%，確認開關滑塊與存檔篩選箭頭皆呈現平滑加減速。
- **Done when**：6 個變數存在於 `:root`，`.switch` 與 `.save-filter-chevron` 均已使用變數且無視覺異常。

---

### Plan 002 — 移除 15 處隱性 `transition: all` 簡寫

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 1 檔（`styles.css`），15 處單行修改

#### Problem
CSS 中只寫 `transition: .15s;` 或 `transition: .2s;` 而省略屬性名稱時，等同於 `transition: all .15s ease;`。這會讓瀏覽器在視窗縮放、內容更新或樣式重算時連帶對寬度、高度、padding 等排版屬性做動畫，造成不必要的重排與重繪。以下 15 處皆有此問題：

```css
/* styles.css:297 */  .title-btn .ic { opacity: 0; color: var(--muted); transition: .2s; }
/* styles.css:925 */  .icon-del { ... transition: .15s; }
/* styles.css:1135 */ .ai-note-dot { ... transition: .15s; }
/* styles.css:1558 */ .home-cta { ... transition: .2s; }
/* styles.css:1745 */ .stage-pill { ... transition: .15s; }
/* styles.css:1788 */ .step-tab { ... transition: .15s; }
/* styles.css:1954 */ .opt-row { ... transition: .15s; }
/* styles.css:2078 */ .acc-head { ... transition: .15s; }
/* styles.css:2103 */ .icon-move { ... transition: .15s; }
/* styles.css:2695 */ .wb-step-btn { ... transition: .15s; }
/* styles.css:2795 */ .drawer-icon-btn { ... transition: .15s; }
/* styles.css:2806 */ .drawer-back-btn { ... transition: .15s; }
/* styles.css:3303 */ .char-avatar-clear { ... transition: .15s; }
/* styles.css:3422 */ .save-slot-del { ... transition: .15s; }
/* styles.css:3573 */ .adapt-banner { ... transition: .15s; }
```

#### Target
每一處都明確列出該元件在 `:hover` / `.on` / `.active` / `.done` / `:disabled` 真正會變化的屬性，hover 色彩變化使用 `ease`，位移使用 `var(--ease-out)`：

```css
/* styles.css:297 */  .title-btn .ic { opacity: 0; color: var(--muted); transition: opacity var(--dur-ui) ease; }
/* styles.css:925 */  .icon-del { ... transition: color var(--dur-fast) ease, border-color var(--dur-fast) ease, background-color var(--dur-fast) ease; }
/* styles.css:1135 */ .ai-note-dot { ... transition: background-color var(--dur-fast) ease; }
/* styles.css:1558 */ .home-cta { ... transition: background var(--dur-ui) ease, border-color var(--dur-ui) ease, transform var(--dur-ui) var(--ease-out); }
/* styles.css:1745 */ .stage-pill { ... transition: color var(--dur-fast) ease, border-color var(--dur-fast) ease, background-color var(--dur-fast) ease; }
/* styles.css:1788 */ .step-tab { ... transition: color var(--dur-fast) ease, background-color var(--dur-fast) ease, border-color var(--dur-fast) ease; }
/* styles.css:1954 */ .opt-row { ... transition: background-color var(--dur-fast) ease, border-color var(--dur-fast) ease, color var(--dur-fast) ease; }
/* styles.css:2078 */ .acc-head { ... transition: background-color var(--dur-fast) ease; }
/* styles.css:2103 */ .icon-move { ... transition: color var(--dur-fast) ease, border-color var(--dur-fast) ease; }
/* styles.css:2695 */ .wb-step-btn { ... transition: border-color var(--dur-fast) ease, color var(--dur-fast) ease, opacity var(--dur-fast) ease; }
/* styles.css:2795 */ .drawer-icon-btn { ... transition: background-color var(--dur-fast) ease, color var(--dur-fast) ease; }
/* styles.css:2806 */ .drawer-back-btn { ... transition: background-color var(--dur-fast) ease, color var(--dur-fast) ease; }
/* styles.css:3303 */ .char-avatar-clear { ... transition: color var(--dur-fast) ease, background-color var(--dur-fast) ease; }
/* styles.css:3422 */ .save-slot-del { ... transition: background-color var(--dur-fast) ease, border-color var(--dur-fast) ease, color var(--dur-fast) ease; }
/* styles.css:3573 */ .adapt-banner { ... transition: background-color var(--dur-fast) ease, border-color var(--dur-fast) ease; }
```

#### Repo conventions to follow
- 專案多數元件已採用明確屬性清單，參考範本：`styles.css:281`（`transition: background-color .18s, border-color .18s, color .18s;`）與 `styles.css:322`。

#### Steps
1. 依上述清單逐一替換 `styles.css` 中全部 15 處省略屬性名的 `transition:` 規則。
2. 全檔搜尋確認沒有殘留 `transition:\s*\.?\d` 或 `transition:\s*all`。

#### Boundaries
- Do NOT touch `app.js`、`data.js`、`index.html`。
- Do NOT 更改任何按鈕原本的 hover 顏色、邊框或尺寸。

#### Verification
- **Mechanical**：在 PowerShell 執行 `Select-String -Path styles.css -Pattern 'transition:\s*(all|\.\d|\d)'`，預期回傳 0 筆結果。
- **Feel check**：
  - 滑過首頁 `.home-cta`、側邊欄圖示按鈕、開局步驟頁籤、世界書加減按鈕，確認 hover 顏色變化與原本一致，且縮放瀏覽器視窗寬度時不再出現按鈕寬度緩慢拖曳變形的現象。
- **Done when**：0 處 `transition: all` 或無屬性簡寫，所有 15 個元件 hover 正常。

---

### Plan 003 — 首頁封面進場改為同次開啟只播一次，並收斂時長與錯開節奏

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: HIGH
- **Category**: Purpose & frequency / Easing & duration / Cohesion
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 30 行

#### Problem
1. 每次玩家從設定、劇本、角色頁或遊戲主線切回首頁時，`app.js:3455` 會重建 `#app.innerHTML`，導致首頁整套 1.5 秒氛圍淡入與 1.10 秒文字依序浮現每次都從頭重播。
2. 主要操作元素（`.session-card`、`.home-empty-action`、`.home-api-hint`、`.home-bottom`）動畫時長高達 `640ms`，且透過 `animation-delay: .32s`～`.46s` 搭配 `both` 隱藏，導致每次回首頁都要等將近 1 秒才看清楚按鈕。

```css
/* styles.css:1414-1434 — current */
@media (prefers-reduced-motion: no-preference) {
 .home-atmos { animation: atmosIn 1.5s cubic-bezier(.16, 1, .3, 1) both; }
 .home-emblem,
.home-kicker,
.home-title,
.home-quote,
.home-stage > .session-card,
.home-stage > .home-empty-action,
.home-stage > .home-api-hint,
.home-bottom {
   animation: homeIn .64s cubic-bezier(.16, 1, .3, 1) both;
 }
 .home-emblem { animation-name: emblemIn; }
 .home-kicker { animation-delay: .09s; }
 .home-title { animation-delay: .16s; }
 .home-quote { animation-delay: .24s; }
 .home-stage > .session-card,
.home-stage > .home-empty-action { animation-delay: .32s; }
 .home-stage > .home-api-hint { animation-delay: .40s; }
 .home-bottom { animation-delay: .46s; }
}
```

#### Target
1. 在 `app.js` 加一個記憶體旗標（例如 `let homeIntroPlayed = false;`）：只有本次開啟頁面**第一次**畫出首頁時，在 `.home-page`（或首頁外層容器）加上 `is-intro` class；之後從其他頁返回首頁直接瞬間呈現，不再重播開場動畫。
2. 第一次進場時，改用 `var(--ease-out)`，互動元件時長壓在 `280ms` 內、錯開間隔控制在 `45–55ms`（每階皆在 30–80ms 範圍內），讓主要操作卡片在 450ms 內就完全落定且不阻擋點擊：

```css
/* styles.css:1414-1434 — target */
@media (prefers-reduced-motion: no-preference) {
 .home-page.is-intro .home-atmos { animation: atmosIn 700ms var(--ease-out) both; }
 .home-page.is-intro .home-emblem,
 .home-page.is-intro .home-kicker,
 .home-page.is-intro .home-title,
 .home-page.is-intro .home-quote {
   animation: homeIn 360ms var(--ease-out) both;
 }
 .home-page.is-intro .home-stage > .session-card,
 .home-page.is-intro .home-stage > .home-empty-action,
 .home-page.is-intro .home-stage > .home-api-hint,
 .home-page.is-intro .home-bottom {
   animation: homeIn 260ms var(--ease-out) both;
 }
 .home-page.is-intro .home-emblem { animation-name: emblemIn; }
 .home-page.is-intro .home-kicker { animation-delay: 45ms; }
 .home-page.is-intro .home-title { animation-delay: 90ms; }
 .home-page.is-intro .home-quote { animation-delay: 135ms; }
 .home-page.is-intro .home-stage > .session-card,
 .home-page.is-intro .home-stage > .home-empty-action { animation-delay: 180ms; }
 .home-page.is-intro .home-stage > .home-api-hint { animation-delay: 225ms; }
 .home-page.is-intro .home-bottom { animation-delay: 260ms; }
}
```

#### Repo conventions to follow
- `app.js` 已有同類純畫面記憶體旗標（不寫進存檔），參考範本：`app.js:3387-3388`（`let gameScrollMemory = -1; let pendingGameScrollRestore = false;`）。
- 先在 `app.js` 確認 `renderHome()` 最外層容器的 class 名稱（若不是 `.home-page`，請以實際最外層 class 加上 `is-intro`）。

#### Steps
1. 在 `app.js` 的 `renderHome()` 上方新增 `let homeIntroPlayed = false;`。
2. 在 `renderHome()` 裡讀取 `const shouldIntro = !homeIntroPlayed;` 並立刻設為 `homeIntroPlayed = true;`，將 `shouldIntro ? ' is-intro' : ''` 加在首頁最外層容器 class 上。
3. 更新 `styles.css:1414-1434`，將原本無條件播出的選擇器改為加上首頁外層 `.is-intro` 限定，並套用上方 Target 的時長、延遲與 `var(--ease-out)`。

#### Boundaries
- Do NOT 將 `homeIntroPlayed` 存進 `state` 或 IndexedDB（重新整理瀏覽器時應該能再次看到初次進場）。
- Do NOT 改動首頁排版、文字、按鈕功能或主題配色。

#### Verification
- **Mechanical**：確認首頁最外層容器在首次載入時有 `is-intro` class，切到設定頁再回首頁後不再有 `is-intro`。
- **Feel check**：
  - 重新整理頁面進入首頁：氛圍光與文字仍有儀式感地依序落定，但整體乾淨俐落不拖沓（半秒內可開始操作）。
  - 點「設定」再按返回「首頁」：首頁立即呈現，不再重複淡入閃爍。
  - DevTools Animations 面板調至 10%：確認各元素依 45ms 左右節奏平順進場。
- **Done when**：首頁開場只在初次開啟時播放一次，且互動區塊進場時長 ≤ 280ms。

---

### Plan 004 — 為全站可點擊按鈕加上細微按下回饋（`:active`）

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: HIGH
- **Category**: Physicality & origin
- **Estimated scope**: 1 檔（`styles.css`），約 25 行

#### Problem
全站高頻與主要按鈕（`.btn`、`.icon-btn`、`.choice-btn`、`.free-send`、`.home-cta`、`.opt-pill`、`.opt-row`、`.api-use-btn`、`.drawer-icon-btn`、`.drawer-back-btn`、`.wb-step-btn`）在 `:active` 按下瞬間都沒有任何形變回饋，且 `styles.css:2454` 甚至寫了 `.wb-item:active { transform: none; }`。這讓桌面點擊與手機觸控缺乏即時觸覺確認。

```css
/* styles.css:313-324 — current */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  ...
  transition: background-color .18s, border-color .18s, color .18s;
}

/* styles.css:973-983 — current */
.choice-btn {
  ...
  transition: background-color .15s, border-color .15s;
}
```

#### Target
為主要可按元件補上 `transform 160ms var(--ease-out)` 過渡，並在 `:active:not(:disabled)` 狀態套用細微縮放 `transform: scale(0.97)`（寬幅卡片型按鈕如 `.choice-btn`、`.opt-row` 使用更收斂的 `scale(0.985)`，避免長條按鈕縮太明顯）：

```css
/* styles.css — target (新增於按鈕基礎規則附近或統一收在共用區塊) */
.btn,
.icon-btn,
.free-send,
.home-cta,
.opt-pill,
.api-use-btn,
.drawer-icon-btn,
.drawer-back-btn,
.wb-step-btn {
  transition-property: background-color, border-color, color, opacity, transform;
  transition-duration: var(--dur-fast), var(--dur-fast), var(--dur-fast), var(--dur-fast), 160ms;
  transition-timing-function: ease, ease, ease, ease, var(--ease-out);
}

.btn:active:not(:disabled),
.icon-btn:active:not(:disabled),
.free-send:active:not(:disabled),
.home-cta:active:not(:disabled),
.opt-pill:active:not(:disabled),
.api-use-btn:active:not(:disabled),
.drawer-icon-btn:active:not(:disabled),
.drawer-back-btn:active:not(:disabled),
.wb-step-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.choice-btn,
.opt-row {
  transition: background-color var(--dur-fast) ease, border-color var(--dur-fast) ease, color var(--dur-fast) ease, transform 160ms var(--ease-out);
}
.choice-btn:active:not(:disabled),
.opt-row:active:not(:disabled) {
  transform: scale(0.985);
}
```

#### Repo conventions to follow
- 遵守 `AGENTS.md` 版面紀律：只用 `transform` 做回饋，絕不改動 `padding`、`margin`、`height` 以免版面跳動。
- 保留 `.wb-item:active { transform: none; }`（或僅在確認它不是刻意防跳動前先不動整列清單項）。

#### Steps
1. 確認 Plan 001 與 Plan 002 已完成。
2. 為 `.btn`、`.icon-btn`、`.free-send`、`.home-cta`、`.opt-pill`、`.api-use-btn`、`.drawer-icon-btn`、`.drawer-back-btn`、`.wb-step-btn` 加入 `transform 160ms var(--ease-out)` 與 `:active:not(:disabled) { transform: scale(0.97); }`。
3. 為 `.choice-btn`、`.opt-row` 加入 `transform 160ms var(--ease-out)` 與 `:active:not(:disabled) { transform: scale(0.985); }`。

#### Boundaries
- Do NOT 對停用按鈕（`:disabled`）觸發縮放。
- Do NOT 改動 `app.js` 或 HTML 結構。
- Do NOT 把縮放設得比 `0.95` 更小（避免顯得卡通化）。

#### Verification
- **Mechanical**：DevTools 強制套用 `:active` 狀態於 `.btn` 與 `.choice-btn`，確認計算後 `transform` 為 `matrix(0.97, ...)` / `matrix(0.985, ...)`。
- **Feel check**：
  - 按住並放開 A–D 選項、送出按鈕、首頁主按鈕，確認有輕巧踏實的「按下去」手感，放開時乾脆回彈，且周圍文字與卡片完全不抖動。
  - 在手機觸控模擬（DevTools Device Toolbar）測試點擊回饋。
- **Done when**：所有列出的按鈕均有細微按下縮放，停用狀態不縮放。

---

### Plan 005 — 提示條（Toast）改為可中斷的滑順進出

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: MEDIUM
- **Category**: Interruptibility / Easing & duration
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 35 行

#### Problem
`app.js:3002-3008` 每次呼叫 `showToast(msg)` 都會用 `host.innerHTML = ...` 銷毀重建 `.toast`，導致連續觸發提示時 `@keyframes toast-in` 從頭跳動重播；2.4 秒後直接 `host.innerHTML = ''` 瞬間消失；且 `toast-in` 使用偏軟的預設 `ease`。

```css
/* styles.css:3470-3484, 3531 — current */
.toast {
  position: fixed; top: 88px; left: 50%;
  transform: translateX(-50%);
  ...
  animation: toast-in .2s ease;
}
@keyframes toast-in { from { opacity: 0; transform: translate(-50%, -6px); } }
```

```js
/* app.js:3001-3008 — current */
let toastTimer = null;
function showToast(msg) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  host.innerHTML = '<div class="toast">' + icon('info') + '<span>' + esc(msg) + '</span></div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { host.innerHTML = ''; }, 2400);
}
```

#### Target
保留 `#toast-host` 內的單一 `.toast` 節點，透過 `.is-open` class 與 `transition` 控制進出（`opacity` + `transform`，`200ms var(--ease-out)`）。連續呼叫 `showToast()` 時只更新文字並重設計時器，不重建節點、不從頭重播；時間到時移除 `.is-open` 滑順淡出：

```css
/* styles.css:3470-3485 — target */
.toast {
  position: fixed; top: 88px; left: 50%;
  transform: translate(-50%, -6px) scale(0.97);
  opacity: 0;
  pointer-events: none;
  display: flex; align-items: center; gap: 7px;
  max-width: 90vw;
  padding: 9px 15px;
  background: var(--surface);
  border: 1px solid var(--border-light);
  border-radius: var(--r-sm);
  color: var(--text);
  font-size: 12px;
  overflow-wrap: anywhere;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .5);
  transition: opacity 200ms var(--ease-out), transform 200ms var(--ease-out);
}
.toast.is-open {
  opacity: 1;
  transform: translate(-50%, 0) scale(1);
}
```

```js
/* app.js:3001-3008 — target */
let toastTimer = null;
function showToast(msg) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  let el = host.querySelector('.toast');
  if (!el) {
    host.innerHTML = '<div class="toast" role="status" aria-live="polite">' + icon('info') + '<span class="toast-msg"></span></div>';
    el = host.querySelector('.toast');
    if (el) void el.offsetWidth; // 觸發初始狀態以啟用初次進場 transition
  }
  const span = el && el.querySelector('.toast-msg');
  if (span) span.textContent = String(msg == null ? '' : msg);
  if (el) el.classList.add('is-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (el) el.classList.remove('is-open');
  }, 2400);
}
```

#### Repo conventions to follow
- 保留 `#toast-host` 掛載點結構（`index.html` 不動），沿用 `icon('info')` 與 `showToast(msg)` 函式簽名。
- 刪除不再使用的 `@keyframes toast-in`（`styles.css:3531`）。

#### Steps
1. 更新 `styles.css:3470-3484` 的 `.toast` 樣式並新增 `.toast.is-open`，移除 `animation: toast-in .2s ease;` 與 `styles.css:3531` 的 `@keyframes toast-in`。
2. 更新 `app.js:3001-3008` 的 `showToast` 函式，改為重用既有 `.toast` 節點與切換 `.is-open`。

#### Boundaries
- Do NOT 改變提示條顯示位置（`top: 88px; left: 50%`）、顏色、字級或 2400ms 顯示時間。
- Do NOT 改動任何呼叫 `showToast(...)` 的地方。

#### Verification
- **Mechanical**：在 Console 連叫三次 `showToast('一')`、`showToast('二')`、`showToast('三')`（或快速點擊會觸發提示的按鈕），確認 `#toast-host` 內始終只有 1 個 `.toast` 節點且無報錯。
- **Feel check**：
  - 單次觸發：提示條輕盈從上方 6px 淡入落定，2.4 秒後柔和上收淡出，不再突然消失。
  - 快速連點觸發：文字即時更新，不會閃一下從頭重播。
  - 淡出途中再次觸發：立刻從當前透明度平滑接回顯示狀態。
- **Done when**：連發無跳動、消失有淡出、無殘留 `@keyframes toast-in`。

---

### Plan 006 — 側邊欄抽屜與遮罩改為可中斷的滑順開合

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: MEDIUM
- **Category**: Interruptibility / Easing & duration
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 45 行

#### Problem
1. `.overlay` 使用預設 `ease`（`animation: fade .18s ease;`），`.drawer` 使用零散曲線 `cubic-bezier(.22, 1, .36, 1)` 而非標準抽屜曲線 `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`。
2. 關閉側邊欄時，`app.js:7315-7317` 直接執行 `host.innerHTML = ''`，導致遮罩與抽屜瞬間消失，完全沒有收合過渡；快速連續開關時 `@keyframes slide` 也只能從頭重播。

```css
/* styles.css:2759-2774 — current */
.overlay {
  position: fixed; inset: 0; z-index: 40;
  background: rgba(var(--obsidian-rgb), .48);
  backdrop-filter: blur(1px);
  animation: fade .18s ease;
}
.drawer {
 position: fixed; top: 0; right: 0; bottom: 0; z-index: 50;
 ...
 animation: slide .25s cubic-bezier(.22, 1, .36, 1);
}
```

```js
/* app.js:7311-7321 — current */
function renderSidebarHost() {
  const host = document.getElementById('sidebar-host');
  if (!host) return;

  if (!state.sidebarOpen) {
    if (host.firstChild) host.innerHTML = '';
    return;
  }

  const drawer = host.querySelector('.drawer');
  if (!drawer) { host.innerHTML = renderSidebar(); autoGrowAllTextareas(host); return; }
```

#### Target
以 `.is-open` 類別搭配 CSS `transition` 控制 `.overlay`（`opacity 200ms var(--ease-out)`）與 `.drawer`（`transform 260ms var(--ease-drawer)`）。關閉時移除 `.is-open` 並關閉 `pointer-events`，等過渡結束（或計時器 280ms，若中途又開啟則取消清空）再清理 DOM，讓開啟與關閉皆平滑且可中途反轉：

```css
/* styles.css:2759-2774 — target */
.overlay {
  position: fixed; inset: 0; z-index: 40;
  background: rgba(var(--obsidian-rgb), .48);
  backdrop-filter: blur(1px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 200ms var(--ease-out);
}
.overlay.is-open {
  opacity: 1;
  pointer-events: auto;
}
.drawer {
  position: fixed; top: 0; right: 0; bottom: 0; z-index: 50;
  display: flex; flex-direction: column;
  width: min(340px, 86vw);
  background: var(--obsidian);
  border-left: 1px solid var(--border);
  box-shadow: -16px 0 40px rgba(0, 0, 0, .7);
  transform: translateX(100%);
  pointer-events: none;
  transition: transform 260ms var(--ease-drawer);
}
.drawer.is-open {
  transform: translateX(0);
  pointer-events: auto;
}
```

```js
/* app.js:7311-7325 — target */
let sidebarCloseTimer = null;
function renderSidebarHost() {
  const host = document.getElementById('sidebar-host');
  if (!host) return;

  if (!state.sidebarOpen) {
    const overlay = host.querySelector('.overlay');
    const drawer = host.querySelector('.drawer');
    if (!overlay && !drawer) return;
    if (overlay) overlay.classList.remove('is-open');
    if (drawer) drawer.classList.remove('is-open');
    clearTimeout(sidebarCloseTimer);
    sidebarCloseTimer = setTimeout(() => {
      if (!state.sidebarOpen) host.innerHTML = '';
    }, 280);
    return;
  }

  clearTimeout(sidebarCloseTimer);
  let drawer = host.querySelector('.drawer');
  if (!drawer) {
    host.innerHTML = renderSidebar();
    autoGrowAllTextareas(host);
    const overlay = host.querySelector('.overlay');
    drawer = host.querySelector('.drawer');
    if (drawer) void drawer.offsetWidth;
    if (overlay) overlay.classList.add('is-open');
    if (drawer) drawer.classList.add('is-open');
    return;
  }
  const overlay = host.querySelector('.overlay');
  if (overlay) overlay.classList.add('is-open');
  drawer.classList.add('is-open');
  /* 接著維持原本只更新 drawer-head / drawer-body / drawer-foot 內容的邏輯 */
```

#### Repo conventions to follow
- 保留 `app.js:7309-7335` 原本「已開啟時只更新 head/body/foot 內容，不重建外框」的持久化設計，避免切換側邊欄子頁時閃爍。
- 若 `@keyframes slide`（`styles.css:3529`）與 `@keyframes fade`（`styles.css:3528`）已無其他地方引用，一併清理（先全域搜尋確認）。

#### Steps
1. 更新 `styles.css:2759-2774` 的 `.overlay` 與 `.drawer`，改為預設收起＋`.is-open` 展開的 `transition`。
2. 更新 `app.js:7311-7325` 的 `renderSidebarHost()`，加入 `sidebarCloseTimer` 與 `.is-open` 切換。
3. 確認原本 `drawer-head`/`drawer-body`/`drawer-foot` 的捲動位置保存與 `autoGrowAllTextareas` 行為完全不變。

#### Boundaries
- Do NOT 改動側邊欄寬度、內部排版、任何子頁內容或關閉按鈕的 `data-act`。
- Do NOT 改動鍵盤 `Escape` 關閉流程（它只會把 `state.sidebarOpen = false` 並呼叫 `renderSidebarHost()`，會自動吃到新收合動畫）。

#### Verification
- **Mechanical**：打開側邊欄、切換數個側邊欄分頁、再關閉側邊欄，等待 350ms 後確認 `#sidebar-host` 已清空且不阻擋後方點擊。
- **Feel check**：
  - 打開側邊欄：抽屜像 iOS 抽屜一樣起步快、落定柔和。
  - 關閉側邊欄：抽屜平滑向右滑出、遮罩同步淡出，不再突然消失。
  - 在抽屜滑出到一半時立刻再按側邊欄按鈕：抽屜從當下位置順滑折返，不從最右側重來。
- **Done when**：開合皆滑順可中斷，關閉後不留殘留遮罩擋點擊。

---

### Plan 007 — 精細化 `prefers-reduced-motion` 並讓 JS 平滑捲動遵守偏好

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 30 行

#### Problem
1. `styles.css:3862-3873` 在 `@media (prefers-reduced-motion: reduce)` 裡對 `*` 套用 `transition-duration: .01ms !important` 與 `animation-duration: .01ms !important`，把所有無害的透明度淡入與顏色回饋一併消滅（減少動態應該是「去掉位移與縮放、保留幫助理解的輕柔淡入與變色」，而不是全部歸零）。
2. `app.js:12537` 的搜尋跳轉呼叫 `target.scrollIntoView({ behavior: 'smooth', block: 'start' })`，CSS 的 `scroll-behavior: auto !important` 無法覆寫 JS 明確傳入的 `behavior: 'smooth'`。

```css
/* styles.css:3862-3873 — current */
@media (prefers-reduced-motion: reduce) {
  *,
*::before,
*::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
  /* 不跳動時三點固定亮著，才不會看不到 */
  .gen-dots i { opacity: .7; animation: none; }
}
```

```js
/* app.js:12536-12537 — current */
const target = document.querySelector('article.turn[data-turn-idx="' + ti + '"]');
if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
```

#### Target
1. CSS 中保留色彩與透明度過渡，僅停用空間位移／縮放動畫與無限脈動，並將抽屜、彈窗、提示條、浮動面板改為純透明度淡入淡出（無位移）：

```css
/* styles.css:3862-3873 — target */
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto !important; }
  /* 保留顏色與透明度回饋，移除會造成暈眩的位移、縮放與循環跳動 */
  .home-atmos,
  .home-emblem,
  .home-kicker,
  .home-title,
  .home-quote,
  .home-stage > *,
  .home-bottom,
  .transit-orb {
    animation: none !important;
  }
  .gen-dots i { opacity: .7; animation: none; }
  .drawer,
  .toast,
  .modal-box,
  .card.ai-note-popover,
  .model-menu,
  .save-filter-menu {
    transform: none !important;
    transition: opacity 150ms ease !important;
  }
  .drawer:not(.is-open) { opacity: 0; }
  .drawer.is-open { opacity: 1; }
  .btn:active,
  .icon-btn:active,
  .choice-btn:active,
  .opt-row:active,
  .home-cta:hover,
  .home-cta:active,
  .home-api-hint:hover .home-api-hint-arrow {
    transform: none !important;
  }
}
```

2. `app.js:12537` 捲動前檢查系統偏好：

```js
/* app.js:12536-12538 — target */
const target = document.querySelector('article.turn[data-turn-idx="' + ti + '"]');
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
if (target && target.scrollIntoView) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
```

#### Repo conventions to follow
- 保留註解語氣清楚說明為什麼這樣做（如原本 `/* 不跳動時三點固定亮著，才不會看不到 */`）。

#### Steps
1. 替換 `styles.css:3862-3873` 的 `@media (prefers-reduced-motion: reduce)` 區塊。
2. 修改 `app.js:12536-12537`，加入 `matchMedia('(prefers-reduced-motion: reduce)')` 判斷。

#### Boundaries
- Do NOT 拿掉 `.gen-dots i { opacity: .7; animation: none; }`（避免生成中三點看不見）。
- Do NOT 影響未開啟減少動態的一般使用者體驗。

#### Verification
- **Mechanical**：在 DevTools Rendering 面板開啟 `Emulate CSS media feature prefers-reduced-motion: reduce`，確認無 Console 錯誤。
- **Feel check**：
  - 開啟減少動態後：開側邊欄、彈窗、提示條皆為輕柔淡入淡出（150ms）且完全不滑動／不縮放；按鈕 hover 仍有柔和變色。
  - 在搜尋彈窗點擊搜尋結果跳轉回合：直接定位到該回合，不再長距離平滑捲動。
- **Done when**：減少動態下無位移與捲動暈眩，同時保有柔和透明度與顏色回饋。

---

### Plan 008 — 限制懸停位移動畫只在滑鼠裝置觸發

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 檔（`styles.css`），約 15 行

#### Problem
`styles.css:1529-1530` 與 `styles.css:1560-1564` 的 `:hover` 位移（箭頭右移 `2px`、首頁主按鈕上浮 `-1px`）沒有包在 `@media (hover: hover) and (pointer: fine)` 裡。本作品支援手機 PWA，觸控點擊後瀏覽器會把 `:hover` 黏住，導致按鈕停在浮起狀態。

```css
/* styles.css:1529-1530 — current */
.home-api-hint-arrow { display: inline-block; transition: transform .2s; }
.home-api-hint:hover .home-api-hint-arrow { transform: translateX(2px); }

/* styles.css:1560-1564 — current */
.home-cta:hover {
 background: linear-gradient(180deg, rgba(var(--cobalt-rgb), .36) 0%, rgba(var(--deep-rgb), .48) 100%);
 border-color: rgba(var(--bright-rgb), .68);
 transform: translateY(-1px);
}
```

#### Target
將帶 `transform` 位移的 hover 規則限制在精準指標裝置，並統一使用 `var(--ease-out)`：

```css
/* styles.css:1529-1530 — target */
.home-api-hint-arrow { display: inline-block; transition: transform var(--dur-ui) var(--ease-out); }
@media (hover: hover) and (pointer: fine) {
  .home-api-hint:hover .home-api-hint-arrow { transform: translateX(2px); }
}

/* styles.css:1560-1566 — target */
@media (hover: hover) and (pointer: fine) {
  .home-cta:hover {
    background: linear-gradient(180deg, rgba(var(--cobalt-rgb), .36) 0%, rgba(var(--deep-rgb), .48) 100%);
    border-color: rgba(var(--bright-rgb), .68);
    transform: translateY(-1px);
  }
}
```

#### Repo conventions to follow
- 僅把帶有位移或易卡住的 hover 樣式包進 `@media (hover: hover) and (pointer: fine)`，不改變元件原本的版面結構。

#### Steps
1. 修改 `styles.css:1529-1530`，更新 `.home-api-hint-arrow` 過渡曲線，並將 `:hover` 位移包進 `@media (hover: hover) and (pointer: fine)`。
2. 修改 `styles.css:1560-1564`，將 `.home-cta:hover` 包進 `@media (hover: hover) and (pointer: fine)`。

#### Boundaries
- Do NOT 改動 `app.js`。
- Do NOT 影響桌面版滑鼠移過去時的視覺效果。

#### Verification
- **Mechanical**：於桌面瀏覽器確認滑鼠移上 `.home-cta` 與 `.home-api-hint` 仍有上浮／箭頭微移；切換 DevTools 行動裝置觸控模擬後點擊，確認不再卡在 `translateY(-1px)` 或 `translateX(2px)`。
- **Feel check**：手機觸控點擊首頁按鈕乾脆俐落，沒有「點完按鈕飄著沒下來」的怪異感。
- **Done when**：桌面保留 hover 位移，觸控裝置不再出現黏住的 hover 位移。

---

### Plan 009 — 數值進度條改用 `transform: scaleX()` 取代 `width` 動畫

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: MEDIUM
- **Category**: Performance / Easing & duration
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 10 行

#### Problem
`.stat-fill` 在 `styles.css:2984` 使用 `transition: width .25s ease;`，並由 `app.js:7362` 設定 `style="width:XX%"`。動畫改變 `width` 每一格都會觸發版面重新計算與繪製，且使用偏軟的預設 `ease`。

```css
/* styles.css:2980-2985 — current */
.stat-fill {
  height: 100%;
  background: var(--bright);
  border-radius: 999px;
  transition: width .25s ease;
}
```

```js
/* app.js:7362 — current */
'<div class="stat-track"><div class="stat-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
```

#### Target
固定 `.stat-fill` 寬度為 `100%`，將縮放起點設在左緣（`transform-origin: left center`），改用 `transform: scaleX(...)` 搭配 `var(--ease-in-out)`：

```css
/* styles.css:2980-2987 — target */
.stat-fill {
  width: 100%;
  height: 100%;
  background: var(--bright);
  border-radius: 999px;
  transform-origin: left center;
  transition: transform 250ms var(--ease-in-out);
}
```

```js
/* app.js:7362 — target */
'<div class="stat-track"><div class="stat-fill" style="transform:scaleX(' + (pct / 100).toFixed(4) + ')"></div></div>' +
```

#### Repo conventions to follow
- `.stat-track`（`styles.css:2973-2979`）已經有 `border-radius: 999px; overflow: hidden;`，所以 `scaleX()` 滿版縮放時外緣圓角會由父層完美裁切。

#### Steps
1. 更新 `styles.css:2980-2985`，為 `.stat-fill` 加上 `width: 100%`、`transform-origin: left center`，將 `transition` 改為 `transform 250ms var(--ease-in-out)`。
2. 更新 `app.js:7362`，將 `style="width:..."` 改為 `style="transform:scaleX(...)"`。
3. 搜尋全站 `stat-fill` 確認沒有其他地方在寫 `style="width:..."`。

#### Boundaries
- Do NOT 改動數值計算公式（`pct` 的計算維持 `app.js:7352-7356` 原樣）。
- Do NOT 改動進度條高度、顏色或外框。

#### Verification
- **Mechanical**：檢查 0%、50%、100% 三種數值下的進度條渲染，確認視覺寬度與原本一致、無溢出或跑版。
- **Feel check**：開啟數值面板觀察數值變化時，進度條從左側滑順伸縮且不觸發版面重排。
- **Done when**：`.stat-fill` 不再動畫 `width`，視覺比例完全正確。

---

### Plan 010 — 浮動面板與下拉選單補上對齊按鈕的縮放起點與過渡

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: MEDIUM（含遺漏機會 M2）
- **Category**: Physicality & origin / Interruptibility / Missed opportunities
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 45 行

#### Problem
三個緊貼按鈕展開的浮動選單完全沒有設定對齊觸發按鈕的 `transform-origin`（預設為正中央），且開關直接瞬間閃現：
1. **「告訴 AI」浮動面板**（`styles.css:1140-1156`、`app.js:6105-6106`）：長在左下角按鈕上方，目前用 `.hidden { display: none; }` 硬切。
2. **模型下拉選單**（`styles.css:3081-3090`）：長在輸入框下方，目前瞬間出現。
3. **存檔篩選下拉選單**（`styles.css:3356-3366`）：長在右上角按鈕下方，箭頭有旋轉過渡，但選單本身瞬間閃出。

```css
/* styles.css:1140-1156 — current */
.card.ai-note-popover {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 0;
  z-index: 200;
  ...
}
.ai-note-popover.hidden { display: none; }

/* styles.css:3082-3090 — current */
.model-menu {
  position: absolute; top: calc(100% + 6px); left: 0; right: 0;
  z-index: 30;
  ...
}

/* styles.css:3356-3366 — current */
.save-filter-menu {
  position: absolute; top: calc(100% + 5px); right: 0;
  width: 218px; max-height: 260px;
  ...
}
```

#### Target
依各選單與按鈕的相對位置設定 `transform-origin`，並補上細微縮放（`scale(0.96)`）與透明度過渡（`160ms var(--ease-out)`）：
- `.card.ai-note-popover`：`transform-origin: bottom left;`（不用 `display: none`，改用 `opacity: 0; transform: translateY(4px) scale(0.96); visibility: hidden; pointer-events: none;`，移除 `.hidden` 時平滑展開，支援中途反悔）。
- `.model-menu`：`transform-origin: top center;`，使用 `@starting-style`（搭配一般進場過渡 `160ms var(--ease-out)`，不支援 `@starting-style` 的舊瀏覽器自然退回無痛直接顯示）。
- `.save-filter-menu`：`transform-origin: top right;`，同上從右上角按鈕處展開。

```css
/* styles.css:1140-1160 — target */
.card.ai-note-popover {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 0;
  z-index: 200;
  ...
  transform-origin: bottom left;
  opacity: 1;
  transform: translateY(0) scale(1);
  visibility: visible;
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out), visibility 0s linear 0s;
}
.card.ai-note-popover.hidden {
  opacity: 0;
  transform: translateY(4px) scale(0.96);
  visibility: hidden;
  pointer-events: none;
  transition: opacity 140ms var(--ease-out), transform 140ms var(--ease-out), visibility 0s linear 140ms;
}

/* styles.css:3082-3095 — target */
.model-menu {
  position: absolute; top: calc(100% + 6px); left: 0; right: 0;
  z-index: 30;
  ...
  transform-origin: top center;
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);
}
@starting-style {
  .model-menu {
    opacity: 0;
    transform: translateY(-4px) scale(0.97);
  }
}

/* styles.css:3356-3370 — target */
.save-filter-menu {
  position: absolute; top: calc(100% + 5px); right: 0;
  width: 218px; max-height: 260px;
  ...
  transform-origin: top right;
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);
}
@starting-style {
  .save-filter-menu {
    opacity: 0;
    transform: translateY(-4px) scale(0.96);
  }
}
```

#### Repo conventions to follow
- 不改動 `app.js:6105-6106` 的 `popover.classList.toggle('hidden', !aiNoteState.open);`，完全相容現有 JS 邏輯！
- 確認 `.ai-note-popover.hidden` 的選擇器權重高於 `.card.ai-note-popover`（寫成 `.card.ai-note-popover.hidden`）。

#### Steps
1. 更新 `styles.css:1140-1156` 的 `.card.ai-note-popover` 與 `.card.ai-note-popover.hidden`（移除 `display: none;`，改用 `visibility` + `opacity` + `transform` + `pointer-events`）。
2. 更新 `styles.css:3082-3090` 的 `.model-menu`，加上 `transform-origin: top center`、`transition` 與 `@starting-style`。
3. 更新 `styles.css:3356-3366` 的 `.save-filter-menu`，加上 `transform-origin: top right`、`transition` 與 `@starting-style`。

#### Boundaries
- Do NOT 改動 `app.js` 裡的事件綁定或 `<details class="save-filter-wrap">` 結構。
- Do NOT 把縮放設成 `scale(0)`，必須維持 `0.96`～`0.97`。

#### Verification
- **Mechanical**：確認「告訴 AI」面板關閉時無法被滑鼠點到（`pointer-events: none`）也不會被鍵盤 Tab 聚焦進去（`visibility: hidden`）。
- **Feel check**：
  - 在 DevTools Animations 面板將速度設為 10%：
    - 點擊「告訴 AI」按鈕，確認面板是從左下角按鈕位置輕微放大浮出，快速連點開關不會從頭跳動。
    - 點擊存檔篩選按鈕，確認選單從右上角按鈕處展開，與箭頭旋轉節奏呼應。
    - 點開 API 設定的模型清單，確認清單從輸入框正下方滑順展開。
- **Done when**：三個選單皆從各自按鈕方向展開，收合後不擋互動。

---

### Plan 011 — 補上彈窗的滑順進場與關閉過渡

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: LOW（遺漏機會 M1）
- **Category**: Missed opportunities / Interruptibility / Easing
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 35 行

#### Problem
`styles.css:3530` 已經寫好 `@keyframes modal-in`，`app.js:3365-3366` 的註解也寫著「避免每次點擊彈窗內按鈕都重播 fade / modal-in 動畫而閃爍」，但 `styles.css:3161-3178` 的 `.modal-backdrop` 與 `.modal-box` 實際上**沒有掛上任何動畫或過渡**，導致存檔窗、確認窗、搜尋窗、角色狀態窗都瞬間跳出與瞬間消失。

```css
/* styles.css:3161-3178 — current */
.modal-backdrop {
  position: fixed; inset: 0; z-index: 60;
  display: flex; align-items: flex-start; justify-content: center;
  padding: 64px 16px 24px;
  background: rgba(var(--obsidian-rgb), .82);
}
.modal-box {
  width: 100%; max-width: 520px;
  ...
}
```

#### Target
為 `.modal-backdrop` 與 `.modal-box` 補上 `@starting-style` 進場過渡（置中彈窗 `transform-origin: center` 是正確的，使用 `220ms var(--ease-out)` 搭配 `translateY(-6px) scale(0.97)` 與淡入），保留 `app.js:3365-3380` 既有的「同彈窗內更新不重建外框」防閃爍邏輯，並清理未使用的 `@keyframes modal-in`：

```css
/* styles.css:3161-3182 — target */
.modal-backdrop {
  position: fixed; inset: 0; z-index: 60;
  display: flex; align-items: flex-start; justify-content: center;
  padding: 64px 16px 24px;
  background: rgba(var(--obsidian-rgb), .82);
  opacity: 1;
  transition: opacity 200ms var(--ease-out);
}
.modal-box {
  width: 100%; max-width: 520px;
  max-height: calc(100vh - 96px);
  max-height: calc(100dvh - 96px);
  display: flex; flex-direction: column;
  background: var(--midnight);
  border: 1px solid var(--border-light);
  border-radius: var(--r-xl);
  box-shadow: 0 24px 64px rgba(0, 0, 0, .85);
  overflow: hidden;
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 220ms var(--ease-out), transform 220ms var(--ease-out);
}
@starting-style {
  .modal-backdrop { opacity: 0; }
  .modal-box { opacity: 0; transform: translateY(-6px) scale(0.97); }
}
```

#### Repo conventions to follow
- 全站彈窗分成兩處掛載：`#modal-host`（由 `renderModalHost()` 管理）以及 `#app` 內的搜尋／離開確認彈窗（`renderSearchModal()` / `renderExitModal()`）。使用純 CSS `@starting-style` 可以讓兩邊所有彈窗一次受益，且不需改動複雜的 `app.js` 狀態機。

#### Steps
1. 更新 `styles.css:3161-3178`，為 `.modal-backdrop` 與 `.modal-box` 加上 `transition` 與 `@starting-style` 區塊。
2. 移除 `styles.css:3530` 不再使用的 `@keyframes modal-in`。
3. 確認 `app.js:3365-3380` 不必更動（點擊彈窗內篩選或按鈕只更新 `currentBox.innerHTML`，不會重播進場動畫）。

#### Boundaries
- Do NOT 改動 `renderModalHost()` 的內部更新判斷，避免破壞「點彈窗內按鈕不閃爍」的既有保護。
- Do NOT 改動彈窗寬度、陰影、層級（`z-index: 60`）。

#### Verification
- **Mechanical**：依序開啟「確認彈窗」、「存檔管理」、「搜尋」、「數值狀態」，確認無報錯、按鈕操作正常。
- **Feel check**：
  - 打開任一彈窗：背景柔和變暗、彈窗輕盈縮放淡入（220ms），與側邊欄抽屜手感一致。
  - 在存檔管理彈窗內切換劇本／男主篩選：彈窗外框穩固不閃爍。
  - DevTools Animations 面板 10% 慢動作檢查：確認無雙重殘影或跳動。
- **Done when**：所有彈窗都有克制一致的進場過渡，且彈窗內互動不重播動畫。

---

### Plan 012 — 閱讀區狀態切換淡化與第 1 回合「拉開序幕」輕柔進場

- **Status**: TODO
- **Version**: `v3.1.80`（無 git repo）
- **Severity**: LOW（遺漏機會 M3 + M4）
- **Category**: Missed opportunities / Cohesion
- **Estimated scope**: 2 檔（`styles.css`、`app.js`），約 30 行

#### Problem
1. **底部操作列與角色視角狀態切換生硬**（`styles.css:965-972, 778-787`）：AI 生成中時 `.footer.is-busy .choices` 變成 `opacity: .42`、`.free-row` 變成 `opacity: .55` 是瞬間硬切；展開【角色視角】`.pov-body` 或底部 `.choices` 時內容瞬間出現。
2. **開局完成進入第 1 回合的「拉開序幕」時刻無進場過渡**（`styles.css:3497-3507`、`app.js:5322-5341`）：從開局等待畫面（`.transit-card`）進到正式故事第 1 回合是整個遊戲最稀有的高張力時刻，目前直接硬切替換。

```css
/* styles.css:965-972 — current */
.footer.is-busy .choices {
  opacity: .42;
  pointer-events: none;
}
.footer.is-busy .free-row {
  opacity: .55;
}
.choices { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px 4px; }
```

#### Target
1. 為 `.choices`、`.free-row` 補上 `opacity 180ms var(--ease-out)`，讓進入／結束生成時鎖定淡化柔和過渡；為 `.choices`、`.pov-body`、`.transit-card` 補上極克制的 `@starting-style` 淡入（180–220ms，無大幅位移，不影響閱讀定位）。
2. 在 `app.js` 進入第 1 回合完成瞬間（僅限剛完成開局的初次進入，加一個一次性旗標如 `justLaunchedFirstTurn`），為該回合卡片加上 `.turn-curtain-in` class，呈現柔和的 `320ms var(--ease-out)` 淡入與 `translateY(8px)` 落定。

```css
/* styles.css — target additions */
.choices {
  display: flex; flex-direction: column; gap: 8px; padding: 10px 12px 4px;
  opacity: 1;
  transition: opacity 180ms var(--ease-out);
}
.free-row {
  transition: opacity 180ms var(--ease-out);
}
.pov-body {
  opacity: 1;
  transition: opacity 180ms var(--ease-out);
}
.transit-card {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 240ms var(--ease-out), transform 240ms var(--ease-out);
}
@starting-style {
  .choices,
  .pov-body { opacity: 0; }
  .transit-card { opacity: 0; transform: translateY(6px); }
}

@media (prefers-reduced-motion: no-preference) {
  .turn.turn-curtain-in {
    animation: homeIn 320ms var(--ease-out) both;
  }
}
```

#### Repo conventions to follow
- 重用已有的 `@keyframes homeIn`（`opacity: 0; transform: translateY(10px)` → `opacity: 1; transform: none`），不額外發明新 keyframe。
- 一次性旗標做法同 Plan 003（存在記憶體變數，不寫進存檔）。

#### Steps
1. 在 `styles.css:972` 附近為 `.choices` 與 `.free-row` 加上 `transition: opacity 180ms var(--ease-out);`。
2. 在 `styles.css:778`（`.pov-body`）與 `styles.css:3497`（`.transit-card`）補上上述 `transition` 與 `@starting-style`。
3. 在 `styles.css` 新增 `.turn.turn-curtain-in` 規則（包在 `@media (prefers-reduced-motion: no-preference)` 內）。
4. 在 `app.js` 的 `launchFirstTurn` 完成切入 `state.view = 'game'` 前設一次性旗標 `justLaunchedFirstTurn = true;`，於 `renderGame()` 畫出第 1 回合時附加 `turn-curtain-in` 並立刻把旗標歸 `false`。

#### Boundaries
- Do NOT 對一般後續回合串流（`stream`）加整張卡片重播動畫，避免每次收字時閃爍。
- Do NOT 改動 `syncFooterPadding()` 的捲動補償邏輯。

#### Verification
- **Mechanical**：檢查生成中 `.footer.is-busy .choices` 仍正確鎖定 `pointer-events: none`，且第 2 回合起不再套用 `turn-curtain-in`。
- **Feel check**：
  - 送出行動進入生成：底部選項區柔和變暗，生成結束後柔和亮回。
  - 點擊展開【角色視角】或底部選項列：內容柔和淡現，不再刺眼突兀。
  - 跑完開局進入第 1 回合：故事序幕輕柔浮現落定，既有儀式感又不拖時間。
- **Done when**：四處過渡柔和自然，無串流閃爍或版面跳動。
