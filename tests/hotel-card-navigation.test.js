const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('the confirmed-night hotel card navigates to the RAMADA ENCORE address; undecided nights have no guessed map',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(root,'data/itinerary.json'),'utf8'));
 const guide=JSON.parse(fs.readFileSync(path.join(root,'data/travel-guide.json'),'utf8'));
 const ramada=guide.hotels.find(h=>/RAMADA/i.test(h.name));
 const card=data.days[3].items.find(i=>/RAMADA ENCORE/.test(i.name));
 assert.equal(card.map.keyword,ramada.address);
 const ctx={URLSearchParams};vm.runInNewContext(fs.readFileSync(path.join(root,'js/maps.js'),'utf8'),ctx);
 const url=new URL(ctx.googleDirectionsUrl(card.map,'taxi'));
 assert.equal(url.searchParams.get('destination'),ramada.address);
 const launch=require('../js/maps-launch.js').buildLaunch(url.href,{userAgent:'iPhone'});
 assert.equal(new URL(launch.appUrl).searchParams.get('daddr'),ramada.address);
 for(const item of data.days.flatMap(d=>d.items).filter(i=>/四選一|返回飯店/.test(i.name)))assert.equal(item.map,undefined,item.name);
});
