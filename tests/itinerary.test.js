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
  assert.deepEqual(data.days.map(d => d.date), ['2027-01-25','2027-01-26','2027-01-27','2027-01-28','2027-01-29']);
  assert.deepEqual(data.days.map(d => d.weekday), ['一','二','三','四','五']);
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
  assert.deepEqual(fixed, [['17:15','19:35'], [], [], [], ['14:00','16:15']]);
  const d1 = data.days[0].items, d5 = data.days[4].items;
  assert.match(d1[1].timeLabel, /台灣 16:15（韓國 17:15）/);
  assert.match(d1[1].name, /LJ586/);
  assert.match(d1[2].timeLabel, /韓國 19:35/);
  assert.match(d5.at(-2).name, /LJ585/);
  assert.match(d5.at(-2).timeLabel, /韓國 14:00（台灣 13:00）/);
  assert.match(d5.at(-1).timeLabel, /台灣 15:15（韓國 16:15）/);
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
  assert.match(data.days[0].items[0].timeLabel, /預估台灣 14:15（韓國 15:15/);
});

test('each day keeps the tour principal stops and meal prices', () => {
  const expected = [
    [/台中/, /LJ586/, /金海/, /炸雞/],
    [/天空膠囊/, /海岸列車/, /青沙浦/, /伊甸園/, /樂天世界/, /西面/, /明倫進士/, /21,900/],
    [/梵魚寺/, /12,000/, /SPA LAND/, /7 歲以下/, /樂天 Outlet/, /長腳蟹/, /39,000/],
    [/甘川洞/, /彩妝/, /1～1\.5 小時/, /安東/, /12,000/, /超市/, /國際市場/, /南浦洞/, /光復洞/, /BIFF/, /自理/, /RAMADA ENCORE/],
    [/白淺灘/, /金海/, /LJ585/, /台中/]
  ];
  expected.forEach((patterns, i) => patterns.forEach(pattern => assert.match(JSON.stringify(data.days[i]), pattern)));
});

test('hotels are marked as pending the briefing and the info tab carries fees', () => {
  assert.match(data.meta.hotel, /說明會確認/);
  const names = data.info.hotels.map(h => h.name).join(' ');
  for (const n of [/GNB/, /CONNECT/, /CENTRAL7/i, /SONOMOON|Sono Moon/i, /RAMADA ENCORE/i]) assert.match(names, n);
  assert.ok(data.info.hotels.every(h => /說明會確認/.test(h.status)));
  const costs = JSON.stringify(data.info.costs);
  for (const n of [/10,000/, /21,888/, /小費/, /5GB/, /轉接插頭/]) assert.match(costs, n);
});

test('ski, spa and sky capsule warnings appear in the day guide', () => {
  const guide = JSON.parse(fs.readFileSync(path.join(root, 'data/travel-guide.json'), 'utf8'));
  const d2 = guide.days[1].reminders.join(' '), d3 = guide.days[2].reminders.join(' ');
  for (const n of [/禦寒/, /球鞋/, /雪橇.*雪杖.*雪鞋/, /25,000/, /15,000/, /手套.*只.*購買|手套.*僅.*購買|手套.*不可租借/, /樂天世界/, /海岸列車/]) assert.match(d2, n);
  assert.match(d3, /7 歲以下.*不可進入/);
  for (const day of guide.days) {
    assert.match(day.meals, /早餐/);
    assert.match(day.reminders.join(' '), /韓國時間/);
  }
});
