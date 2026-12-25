const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const raw = fs.readFileSync(path.join(root, 'data/itinerary.json'), 'utf8');
const data = JSON.parse(raw);

test('itinerary contains exactly five Busan dates and Korean timezone', () => {
  assert.equal(data.meta.title, '釜山冬戀 5 日');
  assert.equal(data.meta.timezone, '+09:00');
  assert.equal(data.meta.clockName, '韓國');
  assert.deepEqual(data.days.map(d => d.date), ['2027-01-29','2027-01-30','2027-01-31','2027-02-01','2027-02-02']);
  assert.deepEqual(data.days.map(d => d.weekday), ['五','六','日','一','二']);
  assert.deepEqual(data.days.map(d => d.day), [1,2,3,4,5]);
  assert.equal(data.meta.people, undefined);
});

test('Busan itinerary excludes private details and old destination content', () => {
  for (const text of ['上海','亞朵','滴滴','分房表','沖繩','那霸','Okinawa','京王','e-Arrival']) {
    assert.ok(!raw.includes(text), 'Unexpected content: '+text);
  }
  assert.doesNotMatch(raw, /\b09\d{2}[- ]?\d{6}\b|\b010[- ]?\d{4}[- ]?\d{4}\b/);
  for (const day of data.days) {
    for (const item of day.items) {
      if (item.image) assert.match(item.image, /^images\/busan\//);
      assert.match(item.time, /^(?:[01]\d|2[0-3]):[0-5]\d$/);
    }
  }
});

test('flight times are fixed on the Korean clock with Taiwan times labelled', () => {
  const fixed = data.days.map(day => day.items.filter(item => !item.timeEstimated).map(item => item.time));
  assert.deepEqual(fixed, [['14:25','17:00'], [], [], [], ['15:00','17:40']]);
  const d1 = data.days[0].items, d5 = data.days[4].items;
  assert.match(d1[1].timeLabel, /台灣 13:25（韓國 14:25）/);
  assert.match(d1[1].name, /BX572/);
  assert.match(d1[2].timeLabel, /韓國 17:00/);
  assert.match(d5.at(-2).name, /BX575/);
  assert.match(d5.at(-2).timeLabel, /韓國 15:00（台灣 14:00）/);
  assert.match(d5.at(-1).timeLabel, /台灣 16:40（韓國 17:40）/);
});

test('every other card is an explicitly labelled estimate and days stay chronological', () => {
  for (const day of data.days) {
    for (const item of day.items.filter(i => i.timeEstimated)) {
      assert.match(item.timeLabel, /預估/);
      assert.match(item.timeLabel, /時間僅供參考/);
    }
    const times = day.items.map(item => item.time);
    assert.deepEqual(times, [...times].sort(), `Day ${day.day} stays chronological`);
  }
  assert.match(data.days[0].items[0].timeLabel, /預估台灣 11:25（韓國 12:25/);
});

test('each day keeps the tour principal stops and meal prices in the source order', () => {
  const expected = [
    [/桃園/, /BX572/, /金海/, /豬肉湯飯（₩10,000）/, /西面/],
    [/採草莓/, /豬骨湯（₩12,000）/, /伊甸園滑雪/, /Club D Oasis/, /豬肋排（₩20,000）/, /海雲台廣場.*小吃街/],
    [/天空膠囊/, /濱海列車/, /青沙浦踏石觀景台/, /人蔘雞（₩14,000）/, /Luge/, /Outlet.*₩8,000/],
    [/彩妝店/, /甘川洞/, /明倫進士.*₩20,000/, /松島海上纜車/, /龍宮雲橋/, /國際市場/, /海鮮鍋（₩20,000）/],
    [/白淺灘/, /涓豆腐鍋.*₩11,000/, /金海/, /BX575/, /桃園/]
  ];
  expected.forEach((patterns, i) => {
    let from = 0;
    for (const pattern of patterns) {
      const at = data.days[i].items.findIndex((item, n) => n >= from && pattern.test(item.name));
      assert.ok(at >= 0, `Day ${i + 1} missing or out of order: ${pattern}`);
      from = at + 1;
    }
  });
});

test('nothing from the replaced tour survives anywhere on the public site', () => {
  const files = ['index.html', 'photo-credits.html', 'offline-assets.json', 'README.md', 'CLAUDE.md', 'js/app.js', 'js/now.js', 'js/trip-tools.js',
    'data/itinerary.json', 'data/travel-guide.json', 'data/photo-sources.json'];
  const old = /東南旅遊|settour|GFG0000037023|台中|清泉崗|真航空|jinair|LJ ?58|1\/2[5-8]|01-2[5-8]|GNB|CENTRAL7|SONOMOON|RAMADA|梵魚|SPA ?LAND|長腳蟹|安東|燉雞|5GB/i;
  for (const file of files) {
    const hit = fs.readFileSync(path.join(root, file), 'utf8').match(old);
    assert.equal(hit && hit[0], null, file);
  }
  assert.doesNotMatch(raw, /候補|席次|額滿/);
});

test('hotels are marked as pending the briefing and the info tab carries fees', () => {
  assert.match(data.meta.hotel, /說明會確認/);
  const names = data.info.hotels.map(h => h.name).join(' ');
  for (const n of [/Arban City/, /Cotice/, /Busan City/, /Archive4H/, /Tower Hill/]) assert.match(names, n);
  assert.ok(data.info.hotels.every(h => /說明會確認/.test(h.status)));
  const cotice = data.info.hotels.find(h => h.key === 'cotice');
  assert.equal(cotice.address, undefined); // 分不出分館，不猜地址
  assert.equal(cotice.phone, undefined);
  const costs = JSON.stringify(data.info.costs);
  for (const n of [/26,900/, /25,900/, /10,000/, /7,000/, /小費.*依說明會/]) assert.match(costs, n);
});

test('safety, luggage and weather warnings appear in the day guide', () => {
  const guide = JSON.parse(fs.readFileSync(path.join(root, 'data/travel-guide.json'), 'utf8'));
  const day = n => guide.days[n - 1].reminders.join(' ');
  for (const n of [/23 公斤/, /10 公斤/, /行動電源.*2 個.*禁充電/, /不供機上餐/]) assert.match(day(1), n);
  for (const n of [/當季水果/, /手套、護目鏡/, /請向雄獅確認/, /5、6 樓/, /不含 4 樓水上樂園/]) assert.match(day(2), n);
  for (const n of [/天空步道.*關閉/, /85–110 公分/, /孕婦/, /兩次纜車＋兩次滑車/]) assert.match(day(3), n);
  for (const n of [/現場退費/, /第一、三個週一公休/]) assert.match(day(4), n);
  assert.ok(guide.official.some(x => /k-eta\.go\.kr/.test(x.url)));
  assert.ok(guide.official.some(x => /airbusan\.com/.test(x.url)));
  for (const d of guide.days) {
    assert.match(d.meals, /早餐/);
    assert.match(d.reminders.join(' '), /韓國時間/);
  }
});
