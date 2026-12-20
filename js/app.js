// 釜山冬戀 — 主程式：載入資料、tab 切換、時間軸渲染、參考行程高亮

const APP = { data: null, state: null, activeDay: 0, refreshTimer: null };

const MODE_ICON = { walk: '🚶', taxi: '🚕', metro: '🚇', maglev: '🚄' };
const MODE_LABEL = { walk: '步行', taxi: '打車', metro: '地鐵', maglev: '磁浮' };

// 霜晶主題：六角雪花（stroke 用 currentColor，配色交給 CSS）
const FLAKE_ARM = '<path d="M12 2v20M9.2 4.6 12 7.4l2.8-2.8M9.2 19.4 12 16.6l2.8 2.8"/>';
function flakeSVG(cls) {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g>${FLAKE_ARM}</g><g transform="rotate(60 12 12)">${FLAKE_ARM}</g><g transform="rotate(120 12 12)">${FLAKE_ARM}</g></svg>`;
}
function hexFlakeSVG(cls) {
  return `<svg class="${cls}" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path class="hex" d="M14 1.5 25 7.8v12.4L14 26.5 3 20.2V7.8Z"/><g transform="translate(5.5 5.5) scale(.71)"><g>${FLAKE_ARM}</g><g transform="rotate(60 12 12)">${FLAKE_ARM}</g><g transform="rotate(120 12 12)">${FLAKE_ARM}</g></g></svg>`;
}

document.addEventListener('DOMContentLoaded', init);
// Capture lazy-image failures too; no inline handlers or broken-image icons.
document.addEventListener('error', (event) => {
  const image = event.target;
  if (image && image.matches && image.matches('.media-img')) {
    image.outerHTML = mediaHTML({ name: image.dataset.spotName || image.alt, image: null });
  }
}, true);

async function init() {
  fillIntroClock(); // 資料尚未載入時預設韓國 UTC+9
  if (await checkFreshVersion()) return; // 偵測到新版 → 已觸發強制重載，停止後續初始化
  try {
    const res = await fetch('data/itinerary.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    APP.data = await res.json();
    fillIntroClock(); // 讀取 meta.timezone 後重新同步入場時鐘
  } catch (e) {
    document.getElementById('content').innerHTML =
      `<p class="load-error">行程資料載入失敗：${e.message}<br>請確認 data/itinerary.json 存在且為合法 JSON。</p>`;
    hideIntro();
    return;
  }
  recompute();
  renderHeader();
  renderUpdatedAt();
  syncTopbarHeight();
  renderTabs();
  APP.activeDay = APP.state.dayIndex; // 預設開「今天」
  selectTab(APP.activeDay, { scroll: false });
  bindNowButton();

  bindHeaderCollapse();
  scrollToCurrent();
  playIntro(); // 一次性：時間軸依序浮現 → 翻牌時鐘淡出
  // 每分鐘更新一次高亮（覆寫模式下不自動跳動）
  APP.refreshTimer = setInterval(() => {
    if (APP.state && APP.state.today && APP.state.today.isOverride) return;
    recompute();
    if (typeof APP.activeDay === 'number') selectTab(APP.activeDay, { scroll: false, keep: true });
  }, 60 * 1000);
}

// ---- 入場：翻牌時鐘 ----
const PREFERS_REDUCED = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 依旅程當地時間填入翻牌四位數（HH:mm）
function fillIntroClock() {
  const loader = document.getElementById('deco-loader');
  if (!loader) return;
  const now = tripNow(APP.data ? APP.data.meta.timezone : undefined);
  const [h10, h1, , m10, m1] = now.label; // "HH:mm" → 取四位數字（跳過冒號）
  const set = (sel, ch) => { const el = loader.querySelector(sel); if (el) el.textContent = ch; };
  set('[data-h10]', h10);
  set('[data-h1]', h1);
  set('[data-m10]', m10);
  set('[data-m1]', m1);
}

// 一次性入場：時間軸卡片依序浮現，再淡出翻牌時鐘
function playIntro() {
  if (APP.introDone) return;
  APP.introDone = true;
  if (PREFERS_REDUCED()) { hideIntro(); return; }
  const loader = document.getElementById('deco-loader');
  if (loader) loader.classList.add('is-ready');
  const tl = document.querySelector('.timeline');
  if (tl) {
    tl.classList.add('is-entering');
    tl.querySelectorAll('.tl-item').forEach((el, i) => { el.style.animationDelay = (i * 0.07) + 's'; });
  }
  setTimeout(hideIntro, 1900);
}

function hideIntro() {
  const loader = document.getElementById('deco-loader');
  if (loader) loader.classList.add('is-hidden');
}

function recompute() {
  const now = tripNow(APP.data.meta.timezone);
  APP.state = resolveState(APP.data, now);
  APP.state.today = now;
}

function renderHeader() {
  const m = APP.data.meta;
  document.getElementById('app-title').textContent = m.title;
  document.title = m.title;
  const n = APP.data.days.length;
  const span = n > 1 ? `${n} 天 ${n - 1} 夜` : '';
  const range = String(m.dateRange || '').replace(/\s*–\s*/, ' – ');
  const rest = [span, m.people ? `${m.people}人` : '', m.hotel].filter(Boolean).join(' · ');
  // 手機把日期與其餘資訊拆兩行（CSS 控制）
  document.getElementById('app-sub').innerHTML =
    esc(range) + (rest ? `<span class="sub-sep"> · </span><span class="sub-rest">${esc(rest)}</span>` : '');
}

// sessionStorage 安全存取（隱私模式下存取可能 throw）
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } }
function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (_) {} }

// 版本檢查：build-info.json 一律 no-store 抓最新版本號，與本頁載入時的 window.__BUILD__ 比對；
// 不同代表使用者拿到的是被快取的舊頁 → 帶 cache-bust 參數強制重載一次（繞過 GitHub Pages 的 max-age=600）。
// 重載發生在入場 loader 仍覆蓋畫面時，使用者不會看到舊內容閃現。
async function checkFreshVersion() {
  const built = window.__BUILD__;
  if (!built || built === '__BUILD_VERSION__') return false; // 本機預覽／未經 CI 注入 → 略過
  try {
    const res = await fetch('build-info.json', { cache: 'no-store' });
    if (!res.ok) return false;
    const info = await res.json();
    APP.buildInfo = info; // 供 renderUpdatedAt 重用，免重複請求
    if (info.version && info.version !== built) {
      if (ssGet('cb-version') === info.version) return false; // 本 session 已為此版本重載過 → 防迴圈
      ssSet('cb-version', info.version);
      const url = new URL(location.href);
      url.searchParams.set('_', info.version); // 唯一 query → CDN/瀏覽器快取 miss → 抓回最新 HTML
      location.replace(url.toString());
      return true;
    }
  } catch (_) {
    /* 無此檔（本機預覽）或網路問題 → 不處理 */
  }
  return false;
}

// 最後更新時間（由 CI 部署時產生的 build-info.json，韓國 UTC+9）
async function renderUpdatedAt() {
  const el = document.getElementById('app-updated');
  if (!el) return;
  try {
    let info = APP.buildInfo;
    if (!info) {
      const res = await fetch('build-info.json', { cache: 'no-store' });
      if (!res.ok) return;
      info = await res.json();
    }
    if (!info.builtAt) return;
    el.textContent = `最後更新：${info.builtAt}`;
    el.hidden = false;
    syncTopbarHeight(); // 此行非同步出現會墊高標題 → 重新量測
  } catch (_) {
    /* 本地預覽無此檔 → 不顯示 */
  }
}

// 量測標題列實際高度寫回 --topbar-h，讓 tabbar 的 sticky top 與收合位移永遠對齊
// （標題字數／「最後更新」行／螢幕寬度都會改變高度，不能寫死）
function syncTopbarHeight() {
  const tb = document.querySelector('.topbar');
  if (!tb) return;
  const h = Math.round(tb.getBoundingClientRect().height);
  if (h > 0) document.documentElement.style.setProperty('--topbar-h', h + 'px');
}

// ---- Tabs ----
function renderTabs() {
  const nav = document.getElementById('tabs');
  nav.innerHTML = '';
  APP.data.days.forEach((d, i) => {
    const btn = document.createElement('button');
    btn.className = 'tab';
    btn.setAttribute('role', 'tab');
    btn.dataset.idx = i;
    const isToday = APP.state.mode === 'during' && APP.state.dayIndex === i;
    btn.innerHTML = `<span class="tab-day">D${d.day}${isToday ? flakeSVG('tab-flake') + '<span class="sr-only">（今天）</span>' : ''}</span><span class="tab-date">${d.date.slice(5).replace('-', '/')}</span>`;
    btn.addEventListener('click', () => selectTab(i, { scroll: true }));
    nav.appendChild(btn);
  });
  const info = document.createElement('button');
  info.className = 'tab tab--info';
  info.setAttribute('role', 'tab');
  info.dataset.idx = 'info';
  info.innerHTML = `<span class="tab-day">資訊</span><span class="tab-date">Info</span>`;
  info.addEventListener('click', () => selectTab('info', { scroll: true }));
  nav.appendChild(info);
  // 窄螢幕分頁列可橫向捲動：捲到最右時拿掉右側淡出提示
  if (!nav.classList || !nav.dataset) return;
  const syncFade = () => nav.classList.toggle('is-scroll-end', nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2);
  if (!nav.dataset.fadeBound) {
    nav.dataset.fadeBound = '1';
    nav.addEventListener('scroll', syncFade, { passive: true });
    window.addEventListener('resize', syncFade, { passive: true });
  }
  syncFade();
}

function selectTab(idx, opts = {}) {
  document.querySelectorAll('.tab').forEach((t) => {
    const active = t.dataset.idx === String(idx);
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  if (idx === 'info') {
    APP.activeDay = 'info';
    renderInfo();
  } else {
    APP.activeDay = idx;
    renderDay(idx);
  }
  if (opts.scroll) window.scrollTo({ top: 0, behavior: PREFERS_REDUCED() ? 'auto' : 'smooth' });
  // 顯示/隱藏「回到現在」
  const nowBtn = document.getElementById('now-btn');
  nowBtn.hidden = !(APP.state.mode === 'during');
}

// ---- 狀態橫幅（旅程前/後）----
function bannerHTML() {
  const s = APP.state;
  if (s.mode === 'before') {
    const start = APP.data.days[0].date;
    return `<div class="banner banner--before">🧳 旅程尚未開始（${start} 出發）。先看看每天的安排吧！</div>`;
  }
  if (s.mode === 'after') {
    return `<div class="banner banner--after">✈️ 旅程已結束，感謝這趟美好的回憶 ♥</div>`;
  }
  if (s.mode === 'during') {
    const d = APP.data.days[s.dayIndex];
    if (!d) return '';
    const cur = d.items[s.currentItemIndex];
    const nxt = d.items[s.nextItemIndex];
    const what = cur ? `正在：${cur.name}` : nxt ? `下一站：${nxt.name}` : '';
    const short = cur ? cur.name : nxt ? `下一站 ${nxt.name}` : '';
    const clock = s.today && s.today.label ? s.today.label : '';
    return `<div class="live" role="status">${flakeSVG('live-flake')}<span class="live-pill">旅程中</span>
      <span class="live-text"><span class="live-full">${esc([`Day ${d.day}`, `${clockName()}時間 ${clock}`, what].filter(Boolean).join(' ・ '))}</span><span class="live-short">${esc([clock, short].filter(Boolean).join(' ・ '))}</span></span></div>`;
  }
  return '';
}

// ---- 單日時間軸 ----
function renderDay(dayIndex) {
  const day = APP.data.days[dayIndex];
  const isToday = APP.state.mode === 'during' && APP.state.dayIndex === dayIndex;
  const curIdx = isToday ? APP.state.currentItemIndex : -1;
  const nextIdx = isToday ? APP.state.nextItemIndex : -1;

  const itemState = (i, type) => {
    if (!isToday) return '';
    if (type === 'spot') {
      if (i === curIdx) return 'state-current';
      if (i === nextIdx) return 'state-next';
      return i < curIdx ? 'state-past' : 'state-upcoming';
    }
    // transit：依位置歸屬
    if (curIdx === -1) return 'state-upcoming';
    return i <= curIdx ? 'state-past' : 'state-upcoming';
  };

  const rows = day.items.map((it, i) => {
    return it.type === 'spot'
      ? spotRow(it, timeToMinutes(it.time) === null ? '' : itemState(i, 'spot'))
      : transitRow(it, itemState(i, 'transit'));
  }).join('');

  const html = `
    ${bannerHTML()}
    <header class="day-head">
      <div class="day-kicker">Day ${day.day} · ${day.date.slice(5).replace('-', '/')}（${day.weekday}）</div>
      <h2 class="day-title">${esc(day.title)}</h2>
    </header>
    <p class="note">${esc(clockName())}時間 · 時間僅供參考；「預估」為概略安排，實際依領隊、交通與天候調整。高亮只代表參考時段，不是實際位置；自由活動可自行取捨。</p>
    <ol class="timeline">${rows}</ol>
    ${notesHTML(day)}
  `;
  document.getElementById('content').innerHTML = html;
}

function spotRow(it, state) {
  const label = it.timeLabel || (it.time ? `${clockName()} ${fmt12(it.time)}` : '時間依現場通知');
  const hasClock = /^\d{1,2}:\d{2}$/.test(String(it.time || ''));
  const clock = hasClock ? it.time : '';
  const sub = it.timeEstimated ? '預估' : hasClock ? otherZone(it.timeLabel, clock) : label;
  const mapUrl = googleDirectionsUrl(it.map, 'taxi');
  const nav = mapUrl
    ? `<a class="btn-nav" href="${esc(mapUrl)}" target="_blank" rel="noopener">導航 ↗</a>`
    : '';
  const chip = state === 'state-current'
    ? '<span class="chip chip--now">● 現在</span>'
    : state === 'state-next' ? '<span class="chip chip--next">下一站</span>' : '';
  const imageKind = it.image && it.imageRepresentative
    ? '<span class="image-kind">示意／周邊</span>' : '';
  const node = state === 'state-current' ? hexFlakeSVG('tl-node tl-node--now') : flakeSVG('tl-node');
  return `
    <li class="tl-item tl-spot ${state}">
      <div class="tl-time" title="${esc(label)}">
        <span class="sr-only">${esc(label)}</span>
        ${clock ? `<span class="tl-clock" aria-hidden="true">${esc(clock)}</span>` : ''}
        <span class="tl-time-sub" aria-hidden="true">${esc(sub)}</span>
        ${chip ? `<span class="tl-time-chip" aria-hidden="true">${chip}</span>` : ''}
      </div>
      <div class="tl-rail" aria-hidden="true">${node}</div>
      <article class="card">
        <div class="card-media">${mediaHTML(it)}${imageKind}</div>
        <div class="card-body">
          <div class="card-head">
            <h3 class="card-title">${esc(it.name)}</h3>
            ${nav}
          </div>
          ${chip ? `<p class="card-chip">${chip}</p>` : ''}
          ${it.stay ? `<p class="spot-stay">⏱ 預計停留 <b>${esc(it.stay)}</b></p>` : ''}
          ${it.intro ? `<p class="card-intro">${esc(it.intro)}</p>` : ''}
        </div>
      </article>
    </li>`;
}

// 非預估時刻：大字已顯示當地時間，小字只留另一地時間（例「台灣 16:15」）；沒有另一地就寫當地時鐘名稱
function otherZone(timeLabel, clock) {
  const zones = String(timeLabel || '').match(/[^\s（）()]+\s*\d{1,2}:\d{2}/g) || [];
  const other = zones.find((z) => !z.endsWith(clock));
  return other ? other.replace(/\s+/, ' ') : `${clockName()}時間`;
}

function transitRow(it, state) {
  const url = googleDirectionsUrl(it.to, it.mode);
  const icon = MODE_ICON[it.mode] || '➡️';
  const dest = it.to && it.to.keyword
    ? `<span class="transit-dest">▸ 即將前往 ${esc(it.to.keyword)}</span>` : '';
  const inner = `
      <span class="transit-icon" aria-hidden="true">${icon}</span>
      <span class="transit-text">
        <span class="transit-desc">${esc(it.desc || MODE_LABEL[it.mode] || '移動')}</span>
        ${dest}
      </span>
      ${url ? '<span class="transit-go">開地圖 ↗</span>' : ''}`;
  const body = url
    ? `<a class="transit-chip" href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>`
    : `<div class="transit-chip transit-chip--static">${inner}</div>`;
  return `
    <li class="tl-item tl-transit ${state}">
      <div class="tl-rail tl-rail--dashed" aria-hidden="true"></div>
      ${body}
    </li>`;
}

function mediaHTML(it) {
  if (it.image) {
    return `<img class="media-img" src="${esc(it.image)}" alt="${esc(it.imageAlt || it.name)}" data-spot-name="${esc(it.name)}" loading="lazy">`;
  }
  // 抽象海岸紋理不是景點照片；配色由 CSS 統一管理。
  return `<div class="media-ph coastal-texture">
      <span class="media-ph-hint">旅程筆記${tripYear() ? ` · ${tripYear()}` : ''}</span>
      <span class="media-ph-name">${esc(it.name)}</span>
      <svg class="coastal-wave" viewBox="0 0 400 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 16 Q50 0 100 16 T200 16 T300 16 T400 16" /></svg>
    </div>`;
}

function notesHTML(day) {
  const parts = [];
  if (day.tips) parts.push(`<div class="note note--tip"><span class="note-ico" aria-hidden="true">💡</span><div><strong>小提醒</strong><p>${esc(day.tips)}</p></div></div>`);
  if (day.transport) parts.push(`<div class="note note--car"><span class="note-ico" aria-hidden="true">🚗</span><div><strong>交通</strong><p>${esc(day.transport)}</p></div></div>`);
  return parts.length ? `<section class="notes">${parts.join('')}</section>` : '';
}

// ---- 資訊分頁 ----
function renderInfo() {
  const info = APP.data.info;
  const tableRows = info.transportTable.map(
    (r) => `<tr><td data-label="路段">${esc(r.from)}</td><td data-label="方式">${esc(r.method)}</td><td data-label="費用">${esc(r.cost)}</td><td data-label="備註">${esc(r.note)}</td></tr>`
  ).join('');
  const budgetRows = info.budget.map(
    (r) => `<tr><td data-label="項目">${esc(r.item)}</td><td class="num" data-label="安排">${esc(r.perPerson)}</td><td data-label="備註">${esc(r.note)}</td></tr>`
  ).join('');
  const checklist = info.checklist.map((c) => `<li><label><input type="checkbox"> ${esc(c)}</label></li>`).join('');
  const didi = info.didiGuide.map((c) => `<li>${esc(c)}</li>`).join('');
  const notes = info.notes.map((c) => `<li>${esc(c)}</li>`).join('');
  const apps = info.apps.map((a) => `<li><strong>${esc(a.name)}</strong> — ${esc(a.use)}</li>`).join('');

  const hotels = (info.hotels || []).map((h) => `
      <li class="hotel-item">
        ${h.image ? `<img class="hotel-img" src="${esc(h.image)}" alt="${esc(h.imageAlt || h.name)}" loading="lazy">` : ''}
        <strong>${esc(h.nights)}｜${esc(h.name)}</strong>
        ${h.status ? `<span class="hotel-status">${esc(h.status)}</span>` : ''}
        ${h.address ? `<p>地址：${esc(h.address)}</p>` : ''}
        ${h.phone ? `<p>電話：<a href="tel:${esc(h.phone.replace(/[^+\d]/g, ''))}">${esc(h.phone)}</a></p>` : ''}
        ${h.note ? `<p class="hotel-note">${esc(h.note)}</p>` : ''}
        ${h.address ? `<a class="btn-nav" href="${esc(googleDirectionsUrl({ keyword: h.address }, 'taxi'))}" target="_blank" rel="noopener">導航 ↗</a>` : ''}
      </li>`).join('');
  const costRows = (info.costs || []).map(
    (r) => `<tr><td data-label="項目">${esc(r.item)}</td><td class="num" data-label="金額">${esc(r.amount)}</td><td data-label="說明">${esc(r.note)}</td></tr>`
  ).join('');

  document.getElementById('content').innerHTML = `
    <header class="day-head"><h2 class="day-title">實用資訊</h2></header>
    ${hotels ? `<section class="info-block">
      <h3 class="info-h">🏨 ${esc(info.hotelsTitle || '飯店資訊')}</h3>
      <ul class="hotel-list">${hotels}</ul>
    </section>` : ''}
    ${costRows ? `<section class="info-block">
      <h3 class="info-h">💰 ${esc(info.costsTitle || '費用與小費')}</h3>
      <div class="table-wrap"><table class="info-table">
        <thead><tr><th>項目</th><th>金額</th><th>說明</th></tr></thead>
        <tbody>${costRows}</tbody>
      </table></div>
    </section>` : ''}
    <section class="info-block">
      <h3 class="info-h">🚌 交通總覽・每天怎麼移動</h3>
      <div class="table-wrap"><table class="info-table">
        <thead><tr><th>路段</th><th>方式</th><th>費用</th><th>備註</th></tr></thead>
        <tbody>${tableRows}</tbody>
      </table></div>
    </section>
    <section class="info-block">
      <h3 class="info-h">🍽️ ${esc(info.budgetTitle || '餐食安排・自理項目')}</h3>
      <div class="table-wrap"><table class="info-table">
        <thead><tr><th>項目</th><th>安排</th><th>備註</th></tr></thead>
        <tbody>${budgetRows}</tbody>
      </table></div>
    </section>
    <section class="info-block">
      <h3 class="info-h">🧳 行李清單</h3>
      <ul class="checklist">${checklist}</ul>
    </section>
    <section class="info-block">
      <h3 class="info-h">🚕 ${esc(info.transportGuideTitle || '自由活動・返店交通提醒')}</h3>
      <ul class="bullet">${didi}</ul>
    </section>
    <section class="info-block">
      <h3 class="info-h">❄️ ${esc(info.notesTitle || '旅遊注意事項')}</h3>
      <ul class="bullet">${notes}</ul>
    </section>
    <section class="info-block">
      <h3 class="info-h">📱 實用 App</h3>
      <ul class="bullet">${apps}</ul>
    </section>
    ${info.source ? `<p class="note">資料來源：${esc(info.source)}</p>` : ''}`;
}

// ---- 回到現在 ----
function bindNowButton() {
  const btn = document.getElementById('now-btn');
  btn.addEventListener('click', () => {
    recompute();
    if (APP.state.mode === 'during') {
      selectTab(APP.state.dayIndex, { scroll: false });
      scrollToCurrent();
    }
  });
}

// 上滑捲過門檻 → 收合海水標頭（Day 分頁維持至頂）；捲回頂端再展開。
// 用 transform 收合（不觸發 reflow，門檻不會抖動）；加 hysteresis 防臨界閃動。
function bindHeaderCollapse() {
  const COLLAPSE_AT = 72; // 捲過此距離（px）收合
  const EXPAND_AT = 16;   // 捲回此距離內展開
  let collapsed = false;
  let ticking = false;
  const update = () => {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    if (!collapsed && y > COLLAPSE_AT) {
      collapsed = true;
      document.body.classList.add('head-collapsed');
    } else if (collapsed && y < EXPAND_AT) {
      collapsed = false;
      document.body.classList.remove('head-collapsed');
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  // 轉向／改變視窗寬度會改變標題列高度 → 重新量測對齊
  window.addEventListener('resize', () => requestAnimationFrame(syncTopbarHeight), { passive: true });
  update();
}

function scrollToCurrent() {
  if (APP.state.mode !== 'during' || APP.activeDay !== APP.state.dayIndex) return;
  requestAnimationFrame(() => {
    const el = document.querySelector('.state-current') || document.querySelector('.state-next');
    if (el) el.scrollIntoView({ behavior: PREFERS_REDUCED() ? 'auto' : 'smooth', block: 'center' });
  });
}

// "HH:mm"(24h) → 中文時段 12 小時制，如 13:00→「下午 1:00」、20:30→「晚上 8:30」、04:30→「凌晨 4:30」
// 內部判斷一律用原始 24h 字串，這裡只負責顯示轉換；非 HH:mm 格式原樣回傳。
function fmt12(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
  if (!m) return t;
  const h = +m[1];
  const period = h < 6 ? '凌晨' : h < 12 ? '上午' : h === 12 ? '中午' : h < 18 ? '下午' : '晚上';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${h12}:${m[2]}`;
}

// ---- utils ----
// 旅程當地時鐘名稱（例：「韓國」），用於時間標籤與說明。
function clockName() {
  return (APP.data && APP.data.meta && APP.data.meta.clockName) || '當地';
}

function tripYear() {
  return APP.data && APP.data.days && APP.data.days[0] ? APP.data.days[0].date.slice(0, 4) : '';
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
