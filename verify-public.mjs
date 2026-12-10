import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const data=JSON.parse(read('collection.json'));
const base = JSON.parse(read('catalogue-coverage.json'));
const cross = JSON.parse(read('community-coverage.json'));
const additions = new Map(cross.entries.map(entry=>[entry.number, entry]));
assert.deepEqual([...additions.keys()].sort((a,b)=>a-b), base.unlistedNumbers);
const expected = [...base.published.filter(e=>Number.isInteger(e.key)).map(e=>e.key), ...additions.keys()].sort((a,b)=>a-b)
 .concat(base.published.filter(e=>!Number.isInteger(e.key)).map(e=>e.key));
assert.deepEqual(data.levels.map(level=>level.number),expected);
assert.equal(new Set(expected).size,expected.length);
for(let n=0;n<100;n++)assert(data.levels.some(level=>level.number===n),'Missing Level '+n);
for(const level of data.levels){
 assert(data.categories[level.category]);assert(level.summary.trim().length>0);
 assert(level.setting.length>0);assert(Array.isArray(level.visual));
 if(additions.has(level.number)){
  const item=additions.get(level.number);
  assert.equal(item.community,level.community);
  assert.equal(item.url,level.source);
  assert.equal(item.revisionUrl,level.revisionUrl);
  assert(['backrooms-freewriting.fandom.com','backrooms.fandom.com'].includes(new URL(level.source).hostname));
  assert(level.dossier.overview.every(p=>p.length>=10) && level.dossier.sections.length>0);
  assert(level.sourceCredit && level.editionNote && level.textLicense && level.historyUrl);
  assert(read('levels/level-'+level.number+'.html').includes(level.community));
 }else assert.equal(new URL(level.source).hostname,'backrooms-wiki.wikidot.com');
 const page=read('levels/level-'+level.number+'.html');
 assert(/<h1>[^<]+<\/h1>/.test(page),'Missing static introduction');
 assert(!page.includes('id="levelDialog"'),'Level introduction still uses a modal');
 const images=data.gallery[level.number];assert(images.length>=2&&images.length<=3);
 assert.equal(new Set(images.map(image=>image.file)).size,images.length);
 for(const image of images){assert(fs.existsSync(path.join(root,image.file)));assert(['original','reference'].includes(image.kind));for(const key of ['author','license','source','caption','page'])assert(image[key]);assert(!/原页配图|^场景参考：/.test(image.caption));if(image.kind==='reference')assert(image.note)}
}
const images = Object.values(data.gallery).flat();
assert(images.every(image=>!/[未需]|不明/.test(image.license) && !image.author.includes('未明确')), 'Unresolved public image credit');
const searchContext=vm.createContext({});
vm.runInContext(read('atlas-data.js'),searchContext);
const compact=searchContext.ATLAS_DATA;
assert(compact.levels.every(level=>!Object.hasOwn(level,'searchIndex')));
assert(!read('index.html').includes('src="atlas-search.js"'));
vm.runInContext(read(compact.fullTextFile),searchContext);
assert.equal(searchContext.ATLAS_SEARCH.length,compact.levels.length);
compact.levels.forEach((level,i)=>assert(searchContext.ATLAS_SEARCH[i].includes(level.name.toLowerCase())));

assert.equal(data.meta.uniqueGalleryFiles,new Set(images.map(image=>image.file)).size);
assert.equal(data.meta.galleryPlacements,images.length);
const context=vm.createContext({URL});vm.runInContext(read('model.js'),context);const model=context.AtlasModel;
assert.equal(model.filterLevels(data.levels,{query:'37'},data.categories,data.images)[0].number,37);
assert.equal(model.filterLevels(data.levels,{query:'Level 0'},data.categories,data.images)[0].number,0);
assert.equal(model.filterLevels(data.levels,{query:'1000'},data.categories,data.images).length,0);
assert(model.filterLevels(data.levels,{query:'泳池'},data.categories,data.images).some(x=>x.number===37));
assert(model.filterLevels(data.levels,{query:'梦核'},data.categories,data.images).some(x=>x.number===18));
const filtered=model.filterLevels(data.levels,{category:'water',range:'0:99'},data.categories,data.images);assert(filtered.length>0&&filtered.every(x=>x.category==='water'&&x.number<100));
assert.equal(model.filterLevels(data.levels,{sort:'desc'},data.categories,data.images)[0].number,999);
for(const range of ['main','sublevel','room','unnumbered']){
 const filtered=model.filterLevels(data.levels,{range},data.categories);
 assert.equal(filtered.length,base.counts[range]+(range==='main'?additions.size:0));
}
assert.equal(model.filterLevels(data.levels,{query:'Level 0.1'},data.categories)[0].number,'0.1');
assert.equal(model.filterLevels(data.levels,{range:'community'},data.categories).length, additions.size);
assert.equal(model.filterLevels(data.levels,{range:'historical'},data.categories).length,cross.historicalEditionCount);
for(const [community,count] of Object.entries(cross.byCommunity)){
 assert.equal(model.filterLevels(data.levels,{community},data.categories).length,count);
}
for(let n=0;n<1000;n++){const hits=model.filterLevels(data.levels,{query:String(n)},data.categories);assert.equal(hits.length,1);assert.equal(hits[0].number,n);}
const hub=data.levels.find(l=>l.source.endsWith('/the-hub'));
assert(hub?.entryType==='unnumbered');
assert(model.filterLevels(data.levels,{query:hub.name,range:'unnumbered'},data.categories).some(l=>l.number===hub.number));
const index=read('index.html');assert(!index.includes('id="comparison"'));assert(!index.includes('exhibition.js'));assert(index.includes('levels/level-0.html'));assert(!index.includes('风格灵感库'));assert(!index.includes('id="savedOnly"'));assert(!index.includes('<dialog'));
console.log('PASS: '+expected.length+' standalone pages; 0–999 exact-number coverage; 2–3 credited images per Level; image credits; exact and keyword search; combined filters; public-facing navigation.');
console.log(JSON.stringify({pages:data.levels.length,placements:data.meta.galleryPlacements,uniqueImages:data.meta.uniqueGalleryFiles,referenceOnly:data.meta.referenceOnlyLevels},null,2));
