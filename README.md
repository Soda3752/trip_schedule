# 釜山冬戀 5 日

手機優先的單頁靜態行程網站，旅程為 **2027/01/29（五）–02/02（二）**，桃園出發、釜山航空 BX572／BX575。保留每日時間軸、資訊分頁、翻牌時鐘、「回到現在」與版本更新提示；無框架、無 npm 依賴、無建置需求。

## 資料來源與限制

行程依 **雄獅旅遊 27JK129BXS-T《釜山｜冬季滑雪趣.海雲台雙列車體驗.五星海景汗蒸幕.LUGE斜坡滑車五日》**商品頁整理（1/29 出發團）。正確行程、順序、班機與住宿以行前說明會或最後確認資料為準。

- 航班：去程 1/29 BX572 桃園 TPE 13:25（台灣）→ 釜山 PUS 17:00（韓國）；回程 2/2 BX575 PUS 15:00（韓國）→ TPE 16:40（台灣）。不供機上餐。
- 住宿：四晚為 Arban City／Cotice／Busan City／Allzip Archive4H／Tower Hill 五選一或同級，網站一律標「說明會確認」。
- 除航班外，景點時刻都是依航班推估的「預估」時間（`timeEstimated: true`），僅供參考。
- 飯店地址與電話：Tower Hill 取自飯店官網，Busan City 取自釜山觀光協會名冊，Arban City 與 Archive4H 取自公開訂房資訊網站；Cotice 在釜山有多間分館，行程頁沒寫是哪一間，不列地址。
- 不收錄旅客姓名、私人電話、分房名單；韓國 e-Arrival 與購物站提醒不在範圍。

## 改行程

編輯 `data/itinerary.json`（行程、資訊分頁）與 `data/travel-guide.json`（每日餐食、提醒、頁首飯店區、緊急資訊）。資訊分頁支援 `hotels`（飯店清單）與 `costs`（費用與小費）兩個區塊，其餘沿用 `transportTable`、`budget`、`checklist`、`didiGuide`、`notes`、`apps`。

### 時間規則

- `meta.timezone` 為 **`+09:00`（韓國）**、`meta.clockName` 為「韓國」，時間判斷不依賴裝置時區。
- 台灣端時間以韓國等值存進 `time`，`timeLabel` 標明台灣原時刻：起飛台灣 13:25 → 韓國 `14:25`；抵達桃園台灣 16:40 → 韓國 `17:40`。
- 預估時刻的 `timeLabel` 一律含「預估」與「時間僅供參考」。
- 測試覆寫：`?now=2027-01-30T13:00`（韓國當地時間）。

### 地圖與圖片

導航採 Google Maps **HTTPS `api=1` 關鍵字搜尋**。景點使用韓文名稱搜尋；餐廳分店、草莓園與未定的飯店不放猜測的導航，未定的飯店卡也不放照片。照片來自 Wikimedia Commons、韓國觀光公社、NOL World 等公開頁面與 Soda 提供，代表性照片在說明寫「示意」；作者、來源與授權集中在頁尾 `photo-credits.html`。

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

`main` 推送觸發 `.github/workflows/deploy.yml`，網站為 `https://soda3752.github.io/trip_schedule/`（repo 已改名為 `Soda3752/trip_schedule`，舊網址 okinawa_trip 不會轉址）。改之前的沖繩版標在 tag `okinawa-final`，改團前的釜山版標在本機 tag `busan-tset-final`。
