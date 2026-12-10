'use strict';
const $=selector=>document.querySelector(selector),$$=selector=>[...document.querySelectorAll(selector)];
const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DATA=globalThis.ATLAS_DATA,LEVELS=DATA.levels,CATEGORIES=DATA.categories;
const params=new URLSearchParams(location.search);
let category=Object.hasOwn(CATEGORIES,params.get('cat'))?params.get('cat'):'all';
const pageSize = 24;
const legacyPage = Math.ceil(Number(params.get('shown')) / pageSize);
let page = Number(params.get('page')) || legacyPage || 1;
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
function saveRoute() {
  const p = new URLSearchParams();
  const lang = new URLSearchParams(location.search).get('lang');
  if (lang) p.set('lang',lang);
  if (category !== 'all') p.set('cat',category);
  const query = $('#search').value.trim();
  if (query) p.set('q',query);
  for (const [id, fallback] of [['range','all'], ['community','all'], ['sort','asc']]) {
    const value = $('#'+id).value;
    if (value !== fallback) p.set(id === 'community' ? 'source' : id,value);
  }
  if (page > 1) p.set('page',String(page));
  const search = p.size ? '?' + p.toString() : '';
  try {
    history.replaceState(null,'',location.pathname+search+location.hash);
    sessionStorage.setItem('backrooms-public-catalogue',search);
  } catch {}
  return p;
}

function renderPagination(pages, route) {
  const nav = $('#pagination');
  const shortcuts = $('#pageShortcuts');
  nav.replaceChildren();
  shortcuts.replaceChildren();
  shortcuts.hidden = pages < 2;
  nav.hidden = pages < 2;
  if (nav.hidden) return;
  function addLink(target, label, direction) {
    const link = document.createElement('a');
    const query = new URLSearchParams(route);
    if (target === 1) query.delete('page');
    else query.set('page', String(target));
    link.href = 'index.html' + (query.size ? '?' + query : '') + '#levels';
    link.textContent = label;
    if (direction) link.rel = direction;
    if (target === page) link.setAttribute('aria-current','page');
    nav.append(link);
  }
  if (page > 1) addLink(page - 1,'上一页','prev');
  const start = Math.max(1, Math.min(page - 1, pages - 3));
  let previous = 0;
  for (let n = 1; n <= pages; n++) {
    if (n !== 1 && n !== pages && (n < start || n > start + 3)) continue;
    if (n > previous + 1) {
      const gap = document.createElement('span');
      gap.textContent = '…';
      gap.setAttribute('aria-hidden','true');
      nav.append(gap);
    }
    addLink(n,String(n));
    previous = n;
  }
  if (page < pages) addLink(page + 1,'下一页','next');
  const counter = document.createElement('span');
  counter.textContent = page + ' / ' + pages;
  const prev = nav.querySelector('[rel=prev]');
  const next = nav.querySelector('[rel=next]');
  if (prev) shortcuts.append(prev.cloneNode(true));
  shortcuts.append(counter);
  if (next) shortcuts.append(next.cloneNode(true));
}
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
  const result = AtlasModel.paginate(matches, page, pageSize);
  if (!needsText) page = result.page;
  $('#levelCards').innerHTML = result.items.map(card).join('');
  $('#resultCount').textContent = needsText ? '' : `${matches.length} 个层级${category!=='all'?' · '+CATEGORIES[category].name:''}`;
  $('#empty').hidden = !!needsText || matches.length>0;
  $$('[data-category]').forEach(button=>{const active=button.dataset.category===category;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});
  const options = [category !== 'all', $('#range').value !== 'all', $('#community').value !== 'all', $('#sort').value !== 'asc'].filter(Boolean).length;
  $('#filterLabel').textContent = options ? '筛选与排序 · ' + options : '筛选与排序';
  $('#resetRow').hidden = !options && !$('#search').value.trim();
  renderPagination(needsText ? 0 : result.pages, saveRoute());
}
function reset(){category='all';page=1;$('#search').value='';$('#range').value='all';$('#community').value='all';$('#sort').value='asc';render()}
$('#searchStatus button').onclick=()=>{searchState='idle';render()};
$('#search').addEventListener('input',()=>{page=1;render()});['#range','#community','#sort'].forEach(selector=>$(selector).addEventListener('change',()=>{page=1;render()}));$('#reset').onclick=reset;$('#emptyReset').onclick=reset;
$('#categories').addEventListener('click',event=>{const button=event.target.closest('[data-category]');if(button){category=button.dataset.category;page=1;render()}});
document.addEventListener('keydown',event=>{if(event.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){event.preventDefault();$('#search').focus();$('#levels').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}});
render();
