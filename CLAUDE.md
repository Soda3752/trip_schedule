# CLAUDE.md

## 專案本質

手機優先的釜山冬季 5 日靜態行程網站，日期 **2027-01-25 至 2027-01-29**（台中出發，真航空 LJ586／LJ585）。純 HTML、CSS、原生 JavaScript，無框架、無 npm 依賴。沿用原沖繩站的時間軸、分頁、翻牌時鐘、「回到現在」、版本更新及 GitHub Pages 部署，主題改為冬季冷色（深藍／雪白）。改之前的沖繩版在 tag `okinawa-final`。

## 內容與來源

`data/itinerary.json` 是公開內容的唯一權威資料檔，依東南旅遊 GFG0000037023 商品頁（1/25 出發團）整理；實際行程以行前說明會、領隊、天候與航空公司通知為準。

- 不加入旅客姓名、私人電話、房間分配；韓國 e-Arrival、購物站提醒不在範圍。
- 前三晚飯店四選一（GNB／CONNECT／西面 CENTRAL7／海雲台 SONOMOON 或同級），第四晚升等釜山站 RAMADA ENCORE，全部標「說明會確認」。前三晚未定，行程卡不放猜測的飯店導航。
- 除航班外的時刻都是推估：`timeEstimated: true`，`timeLabel` 含「預估」與「時間僅供參考」。
- 餐廳分店未指定，餐食卡不放導航；價格寫原文參考價（韓元）。
- 韓國 UTC+9：`meta.timezone: "+09:00"`、`meta.clockName: "韓國"`；台灣端時刻存韓國等值並在 `timeLabel` 標台灣時間。
- 照片只用 Wikimedia Commons 可授權來源，代表性照片 caption 寫「示意」；`data/photo-sources.json` 與 `photo-credits.html` 同步。

## 資料契約補充

- `info.hotels[]`：`nights`、`name`、`status`、`address`、`phone`、`taxi`（韓文）、`source`、`note`；`info.costs[]`：`item`、`amount`、`note`。
- `travel-guide.json` 的 `hotels[]` 供頁首飯店區（多間）使用；舊的單一 `hotel` 仍相容。

## 主題與可及性

- 主要介面為 Explore 每日行程瀏覽，不做大型宣傳 hero；精簡海水標頭、橫向日期膠囊、圓形節點與抽象波浪。
- CSS tokens（冬季冷色）：`--sand #f4f7fb`、`--surface #ffffff`、`--ink #14284b`、`--muted #4b5b74`、`--ocean #1f5a9e`、`--ocean-deep #173a6b`、`--seafoam #e4edf8`、`--coral #b23a48`、`--coral-soft #fbeef0`、`--line #cfdbea`；卡片 `--radius: 22px`。
- 字體僅 DM Sans 與 Noto Sans TC，sans-serif 替代；不恢復 Cinzel、襯線、墨綠鎏金或菱形軌道。
- 時間標籤保留正常文流並換行；控制項至少 44px，鍵盤焦點明顯，過去卡片不降低文字透明度。320px／390px 檢查長標籤、資訊表格及頁面無水平溢出。
- 收合沿用 `.head-collapsed` 與 JavaScript 量測的 `--topbar-h`；不可寫死標頭高度。保留 loader／hide／FAB／tab IDs 與行為 hooks。
- loader 預設不顯示，只有資料成功初始化後加入 `.is-ready`；`.is-hidden`、無 JavaScript、載入失敗與減少動態偏好都不得遮住內容。減少動態時同時停用程式化平滑捲動。
- 裝飾 SVG 與時間軸軌道使用 `aria-hidden="true"`；照片有替代文字，出處在本文下方，不蓋住時間或影像。

## 程式責任

- 時間工具：讀取旅程時區，提供與裝置時區無關的當前韓國時間、`?now=` 韓國當地覆寫、旅程前／中／後解析；未定時項目不當作精確時間安排。
- 地圖工具：`maps.js` 產生 Google Maps HTTPS 備援網址；`maps-launch.js` 在手機的直接點擊中優先喚起 App，並提供網頁 fallback。保留桌面與修飾鍵點擊行為；無實機時不得宣稱已驗證 OS 喚起。
- 卡片不展開照片作者、來源與長備註，必要授權集中於頁尾 `photo-credits.html`；示意／周邊標示與完整 alt 保留。
- `js/app.js`：載入資料、分頁、卡片／交通渲染、`timeLabel`、可缺省人數、資訊頁、翻牌時鐘與版本更新。
- 未定時與預計標籤需可在手機上換行；禁止用虛構時間來修排版或高亮。

## 開發與驗證

```bash
python3 -m http.server 8000
python3 -m json.tool data/itinerary.json > /dev/null
for file in js/*.js; do node --check "$file"; done
node --test tests/*.test.js
```

覆寫範例：`http://localhost:8000/?now=2027-01-26T13:00`。測試使用 Node 內建 `assert`／`vm`，無需 npm。驗證五個日期、UTC+9 跨午夜、台灣／韓國航班換算、旅程前中後，以及預估與自由日自選標籤。另檢查 390px 五天與資訊分頁、無水平溢出或 console 例外、全部地圖為 Google HTTPS 搜尋、無未知人數顯示及無敏感內容。

## 部署與變更範圍

`main` 推送觸發 `.github/workflows/deploy.yml`，網站為 `https://soda3752.github.io/trip_schedule/`。`build-info.json` 由 CI 產生，不手動提交。保留冬季主題與全域函式載入方式，改內容優先只改 JSON；需改時間或地圖契約時同步更新測試。多人協作遵守檔案所有權，不修改他人負責檔案；提交或推送前需經授權並完成驗證。
