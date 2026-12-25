const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('undecided hotels have no guessed map on day cards; known addresses navigate from the info tab',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(root,'data/itinerary.json'),'utf8'));
 const guide=JSON.parse(fs.readFileSync(path.join(root,'data/travel-guide.json'),'utf8'));
 assert.deepEqual(guide.hotels,data.info.hotels);
 const cards=data.days.flatMap(d=>d.items).filter(i=>/入住飯店|返回飯店/.test(i.name));
 assert.equal(cards.length,4);
 for(const item of cards)assert.equal(item.map,undefined,item.name);
 const ctx={URLSearchParams};vm.runInNewContext(fs.readFileSync(path.join(root,'js/maps.js'),'utf8'),ctx);
 const known=guide.hotels.filter(h=>h.address);assert.equal(known.length,4);
 for(const hotel of known){
  assert.match(hotel.address,/^부산광역시 /);
  const url=new URL(ctx.googleDirectionsUrl({keyword:hotel.address},'taxi'));
  const launch=require('../js/maps-launch.js').buildLaunch(url.href,{userAgent:'iPhone'});
  assert.equal(new URL(launch.appUrl).searchParams.get('daddr'),hotel.address);
 }
});
test('Korean sights navigate with Korean keywords',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(root,'data/itinerary.json'),'utf8'));
 const maps=data.days.flatMap(d=>d.items).filter(i=>i.map);
 for(const item of maps.filter(i=>i.map.city!=='桃園'))assert.match(item.map.keyword,/[가-힣]/,item.name);
});
