const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const data=JSON.parse(fs.readFileSync(path.join(root,'data/itinerary.json'),'utf8'));
const cards=data.days.flatMap(day=>day.items.filter(item=>item.type==='spot'));
test('every card has a verified local photo with attribution',()=>{
 assert.equal(cards.length,28);
 for(const card of cards){
  assert.equal(typeof card.image,'string',card.name+' missing photo');
  assert.match(card.image,/^images\/busan\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i);
  const file=path.resolve(root,card.image);
  assert.ok(fs.existsSync(file),card.name+' absent file');
  assert.ok(fs.statSync(file).size>1000,card.name+' invalid photo file');
  assert.match(card.imageSourceUrl,/^https:\/\//);
  assert.ok(card.imageCredit && card.imageLicense && card.imageCaption && card.imageAlt,card.name+' missing image provenance');
  assert.doesNotMatch(card.imageLicense,/NC|ND/);
 }
});
test('photo licensing is consolidated behind one footer link and remains available offline',()=>{
 const file=path.join(root,'photo-credits.html');assert.ok(fs.existsSync(file),'missing consolidated credits page');
 const html=fs.readFileSync(file,'utf8'), index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(index,/<a[^>]*href="photo-credits\.html"[^>]*>圖片授權<\/a>/);
 assert.equal((index.match(/href="photo-credits\.html"/g)||[]).length,1);
 const sources=JSON.parse(fs.readFileSync(path.join(root,'data/photo-sources.json'),'utf8'));
 for(const r of sources){assert.ok(html.includes(r.pageUrl.replace(/&/g,'&amp;')));assert.ok(html.includes(r.licenseUrl));}
 assert.doesNotMatch(html,/沖繩|那覇|Okinawa/);
 const assets=JSON.parse(fs.readFileSync(path.join(root,'offline-assets.json'),'utf8')).assets;
 assert.ok(assets.includes('photo-credits.html'));
 for(const card of cards)assert.ok(assets.includes(card.image),card.image+' not offline');
 for(const a of assets)assert.ok(fs.existsSync(path.join(root,a==='./'?'index.html':a)),a+' missing');
});
test('representative photos are truthfully captioned rather than claimed as venue photos',()=>{
 for(const card of cards.filter(card=>card.imageRepresentative)){
  assert.match(card.imageCaption,/示意|周邊/,card.name+' misleading photo caption');
 }
});
