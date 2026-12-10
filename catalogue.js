'use strict';
const $=selector=>document.querySelector(selector),$$=selector=>[...document.querySelectorAll(selector)];
const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DATA=globalThis.ATLAS_DATA,LEVELS=DATA.levels,CATEGORIES=DATA.categories;
const params=new URLSearchParams(location.search);
let category=Object.hasOwn(CATEGORIES,params.get('cat'))?params.get('cat'):'all';
let shown=Math.max(12,Math.min(LEVELS.length,Number(params.get('shown'))||12));
$('#search').value=(params.get('q')||'').slice(0,200);
$('#range').value=[...document.querySelectorAll('#range option')].some(option=>option.getAttribute('value')===params.get('range'))?params.get('range'):'all';
const sources = new Set(LEVELS.map(level => level.community || '英文 Wikidot'));
$('#community').value = sources.has(params.get('source')) ? params.get('source') : 'all';
$('#sort').value=params.get('sort')==='desc'?'desc':'asc';
function card(level) {
  const image = DATA.gallery[level.number][0];
  const href = 'levels/level-' + level.number + '.html';
  const name = escapeText(level.name);
  const label = escapeText(level.displayCode || ('LEVEL ' + String(level.number).padStart(3, '0')));
  return `<article class="public-card">
    <a class="card-image" href="${href}" aria-label="阅读 ${label} · ${name}"><img src="${escapeText(image.file)}" alt="${escapeText(image.caption)}" loading="lazy" decoding="async"></a>
    <div class="card-info"><p class="card-meta"><span class="card-number">${label}</span><span>${escapeText(CATEGORIES[level.category].name)}</span></p>
    <h3><a href="${href}">${name}</a></h3>${level.community ? `<small class="card-kind">${escapeText(level.community)}</small>` : ''}</div>
  </article>`;
}
function saveRoute(){const p=new URLSearchParams();const lang=new URLSearchParams(location.search).get('lang');if(lang)p.set('lang',lang);if(category!=='all')p.set('cat',category);if($('#search').value.trim())p.set('q',$('#search').value.trim());if($('#range').value!=='all')p.set('range',$('#range').value);if($('#community').value!=='all')p.set('source',$('#community').value);if($('#sort').value!=='asc')p.set('sort',$('#sort').value);if(shown>12)p.set('shown',String(shown));const query=p.toString()?'?'+p.toString():'';try{history.replaceState(null,'',location.pathname+query+location.hash);sessionStorage.setItem('backrooms-public-catalogue',query)}catch{}}
let searchState = DATA.fullTextFile ? 'idle' : 'ready';
function loadFullText() {
  searchState = 'loading';
  const script = document.createElement('script');
  script.src = DATA.fullTextFile;
  function finish(success) {
    searchState = success ? 'ready' : 'error';
    script.remove();
    render();
  }
  script.onload = () => {
    const texts = globalThis.ATLAS_SEARCH;
    if (!Array.isArray(texts) || texts.length !== LEVELS.length) return finish(false);
    LEVELS.forEach((level, i) => { level.searchIndex = texts[i]; });
    delete globalThis.ATLAS_SEARCH;
    finish(true);
  };
  script.onerror = () => finish(false);
  document.head.append(script);
}

function render(){
  const query = $('#search').value.trim();
  const needsText = query && !AtlasModel.isNumberQuery(query) && searchState !== 'ready';
  if (needsText && searchState === 'idle') loadFullText();
  const failed = needsText && searchState === 'error';
  $('#searchStatus').hidden = !needsText;
  $('#searchStatus span').textContent = failed ? '检索文件未能载入。' : needsText ? '正在载入全文检索…' : '';
  $('#searchStatus button').hidden = !failed;
  const matches = needsText ? [] : AtlasModel.filterLevels(LEVELS,{query,category,range:$('#range').value,community:$('#community').value,sort:$('#sort').value},CATEGORIES,DATA.images);
  $('#levelCards').innerHTML = matches.slice(0,shown).map(card).join('');
  $('#resultCount').textContent = needsText ? '' : `${matches.length} 个层级${category!=='all'?' · '+CATEGORIES[category].name:''}`;
  $('#visibleCount').textContent = `已显示 ${Math.min(shown,matches.length)} / ${matches.length}`;
  $('#empty').hidden = !!needsText || matches.length>0;
  $('.load-row').hidden = matches.length===0;
  $('#loadMore').hidden = shown>=matches.length;
  $$('[data-category]').forEach(button=>{const active=button.dataset.category===category;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});
  const options = [category !== 'all', $('#range').value !== 'all', $('#community').value !== 'all', $('#sort').value !== 'asc'].filter(Boolean).length;
  $('#filterLabel').textContent = options ? '筛选与排序 · ' + options : '筛选与排序';
  $('#resetRow').hidden = !options && !$('#search').value.trim();
  saveRoute();
}
function reset(){category='all';shown=12;$('#search').value='';$('#range').value='all';$('#community').value='all';$('#sort').value='asc';render()}
$('#searchStatus button').onclick=()=>{searchState='idle';render()};
$('#search').addEventListener('input',()=>{shown=12;render()});['#range','#community','#sort'].forEach(selector=>$(selector).addEventListener('change',()=>{shown=12;render()}));$('#reset').onclick=reset;$('#emptyReset').onclick=reset;$('#loadMore').onclick=()=>{shown+=12;render()};
$('#categories').addEventListener('click',event=>{const button=event.target.closest('[data-category]');if(button){category=button.dataset.category;shown=12;render()}});
document.addEventListener('keydown',event=>{if(event.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){event.preventDefault();$('#search').focus();$('#levels').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}});
render();
