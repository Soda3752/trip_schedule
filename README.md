# 釜山冬戀 5 日

手機優先的單頁靜態行程網站，旅程為 **2027/01/25（一）–01/29（五）**，台中出發、真航空 LJ586／LJ585。保留每日時間軸、資訊分頁、翻牌時鐘、「回到現在」與版本更新提示；無框架、無 npm 依賴、無建置需求。

## 資料來源與限制

行程依 **東南旅遊 GFG0000037023《台中真航【釜山冬戀伊甸滑雪】天空膠囊列車、甘川文化村、長腳蟹吃到飽五日》**商品頁整理（1/25 出發團）。正確行程、順序、班機與住宿以行前說明會或最後確認資料為準。

- 航班：去程 1/25 LJ586 台中 RMQ 16:15（台灣）→ 釜山 PUS 19:35（韓國）；回程 1/29 LJ585 PUS 14:00（韓國）→ RMQ 15:15（台灣）。
- 住宿：前三晚釜山 GNB／釜山 CONNECT／西面 CENTRAL7／海雲台 SONOMOON 四選一或同級；第四晚升等釜山站 RAMADA ENCORE。網站一律標「說明會確認」。
- 除航班外，景點時刻都是依航班推估的「預估」時間（`timeEstimated: true`），僅供參考。
- 飯店地址與電話：RAMADA ENCORE 取自飯店官網，其餘四間取自公開旅遊資訊網站，出發前需以說明會資料或撥打確認。
- 不收錄旅客姓名、私人電話、分房名單；韓國 e-Arrival 與購物站提醒不在範圍。

## 改行程

編輯 `data/itinerary.json`（行程、資訊分頁）與 `data/travel-guide.json`（每日餐食、提醒、頁首飯店區、緊急資訊）。資訊分頁支援 `hotels`（飯店清單）與 `costs`（費用與小費）兩個區塊，其餘沿用 `transportTable`、`budget`、`checklist`、`didiGuide`、`notes`、`apps`。

### 時間規則

- `meta.timezone` 為 **`+09:00`（韓國）**、`meta.clockName` 為「韓國」，時間判斷不依賴裝置時區。
- 台灣端時間以韓國等值存進 `time`，`timeLabel` 標明台灣原時刻：起飛台灣 16:15 → 韓國 `17:15`；抵達台中台灣 15:15 → 韓國 `16:15`。
- 預估時刻的 `timeLabel` 一律含「預估」與「時間僅供參考」。
- 測試覆寫：`?now=2027-01-26T13:00`（韓國當地時間）。

### 地圖與圖片

導航採 Google Maps **HTTPS `api=1` 關鍵字搜尋**。景點使用韓文名稱搜尋；餐廳分店與前三晚未定的飯店不放猜測的導航。照片全部來自 Wikimedia Commons（CC0／公有領域／CC BY／CC BY-SA），代表性照片在說明寫「示意」；作者與授權集中在頁尾 `photo-credits.html`。

## 冬季主題

| Token | 色碼 | 用途 |
| --- | --- | --- |
| `--sand` | `#f4f7fb` | 雪白頁面 |
| `--surface` | `#ffffff` | 卡片與時間標籤 |
| `--ink` | `#14284b` | 深藍主文字 |
| `--muted` | `#4b5b74` | 次要文字 |
| `--ocean` | `#1f5a9e` | 標頭與節點 |
| `--ocean-deep` | `#173a6b` | 分頁選取、導航文字 |
| `--seafoam` | `#e4edf8` | 冰藍輔助面板 |
| `--coral` | `#b23a48` | 現在參考狀態、焦點與 FAB |

## 開發與驗證

```bash
python3 -m http.server 8000
python3 -m json.tool data/itinerary.json > /dev/null
for file in js/*.js sw.js; do node --check "$file"; done
node --test tests/*.test.js
```

## 部署

`main` 推送觸發 `.github/workflows/deploy.yml`，網站為 `https://soda3752.github.io/trip_schedule/`（repo 已改名為 `Soda3752/trip_schedule`，舊網址 okinawa_trip 不會轉址）。改之前的沖繩版標在 tag `okinawa-final`。
