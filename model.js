(function(global){
 'use strict';
 function searchText(level,categories){if (level.searchIndex) return level.searchIndex; return [level.number,level.displayCode,'Level '+level.number,level.name,level.title,level.summary,...level.visual,...(level.dossier?.overview || []),...(level.dossier?.sections || []).flatMap(chapter => [chapter.title, ...chapter.paragraphs]),...(level.aliases||[]),level.note,categories[level.category]?.name].join(' ').toLocaleLowerCase()}
 const numberQuery = /^(?:level\s*|l\s*)?(\d+(?:\.\d+)?)$/i;
 function filterLevels(levels,options={},categories={},images={}){
  const {query='',category='all',range='all',community='all',savedOnly=false,favorites=[],withImages=false,sort='asc'}=options;
  const trimmed=query.trim(),numeric=trimmed.match(numberQuery),saved=new Set(favorites);
  let bounds=null;if(range!=='all'){const values=range.split(':').map(Number);if(values.length===2&&values.every(Number.isFinite))bounds=values}
  const matches=levels.filter(level=>(category==='all'||category===level.category)&&(community==='all'||(level.community||'英文 Wikidot')===community)&&(!bounds||(typeof level.number==='number'&&level.number>=bounds[0]&&level.number<=bounds[1]))&&(range!=='community'||!!level.community)&&(range!=='historical'||!!level.archived)&&(!['main','sublevel','room','unnumbered'].includes(range)||(level.entryType||'main')===range)&&(!savedOnly||saved.has(level.number))&&(!withImages||!!images[level.number])&&(!trimmed||(numeric?(typeof level.number==='number'?level.number===Number(numeric[1])&&!numeric[1].includes('.'):level.entryType==='sublevel'&&((level.displayCode||'').match(/\d+\.\d+$/)?.[0]===numeric[1]||level.number==='level-'+numeric[1].replace('.','-'))):searchText(level,categories).includes(trimmed.toLocaleLowerCase()))));
  return matches.sort((a,b)=>{
   const group=Number(typeof a.number!=='number')-Number(typeof b.number!=='number');
   const order=(a.indexOrder??a.number)-(b.indexOrder??b.number);
   if(sort==='images')return Number(!!images[b.number])-Number(!!images[a.number])||group||order;
   return group||(sort==='desc'?-order:order);
  });
 }
 function paginate(items,page=1,size=24){const pages=Math.max(1,Math.ceil(items.length/size)),current=Math.max(1,Math.min(pages,Number.isFinite(page)?Math.floor(page):1));return{items:items.slice((current-1)*size,current*size),page:current,pages,total:items.length}}
 function hashNumber(hash){const match=String(hash).match(/^#level-(\d+)$/);return match?Number(match[1]):null}
 function safeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
 function validateBackup(raw,levels){
  if(!raw||raw.format!=='backrooms-level-atlas'||raw.version!==1||!Array.isArray(raw.favorites)||!raw.notes||typeof raw.notes!=='object'||Array.isArray(raw.notes))throw Error('invalid backup');
  if(raw.favorites.length>5000||Object.keys(raw.notes).length>5000)throw Error('backup too large');
  const ids=new Set(levels.map(x=>x.number));
  const favorites=[...new Set(raw.favorites.filter(n=>Number.isInteger(n)&&ids.has(n)))];
  const notes=Object.fromEntries(Object.entries(raw.notes).filter(([key,value])=>/^\d+$/.test(key)&&ids.has(Number(key))&&typeof value==='string').map(([key,value])=>[String(Number(key)),value.slice(0,20000)]));
  return{format:'backrooms-level-atlas',version:1,favorites,notes};
 }
 function mergeBackup(current,incoming){const notes={...current.notes};for(const [key,value] of Object.entries(incoming.notes)){if(!notes[key])notes[key]=value;else if(value&&notes[key]!==value&&!notes[key].endsWith('\n\n[导入笔记]\n'+value))notes[key]+='\n\n[导入笔记]\n'+value}return{format:'backrooms-level-atlas',version:1,favorites:[...new Set([...current.favorites,...incoming.favorites])],notes}}
 global.AtlasModel={isNumberQuery:value=>numberQuery.test(value),searchText,filterLevels,paginate,hashNumber,safeUrl,validateBackup,mergeBackup};
})(globalThis);
