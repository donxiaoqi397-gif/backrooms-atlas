(() => {
  'use strict';
  const codes = ['en', 'fr', 'ja', 'ko'];
  const original = 'zh-CN';
  const supported = value => value === original || codes.includes(value);
  const pageData = document.getElementById('pageData');
  const articleText = pageData ? JSON.parse(pageData.textContent).reading : null;
  const selectors = [...document.querySelectorAll('.language-picker select')];
  const embedded = window.parent !== window && new URLSearchParams(location.search).get('reader') === '1';
  const notices = {
    en: ['Translating…', 'Some text is still in Chinese. Check your connection.', 'Retry'],
    fr: ['Traduction en cours…', 'Une partie du texte reste en chinois. Vérifiez votre connexion.', 'Réessayer'],
    ja: ['翻訳中…', '一部は中国語のままです。接続を確認してください。', '再試行'],
    ko: ['번역 중…', '일부 내용은 중국어로 표시됩니다. 인터넷 연결을 확인하세요.', '다시 시도']
  };
  const notice = document.createElement('div');
  notice.className = 'translation-notice';
  notice.setAttribute('translate','no');
  notice.hidden = true;
  const message = document.createElement('span');
  message.setAttribute('role','status');
  const retry = document.createElement('button');
  retry.type = 'button';
  notice.append(message, retry);
  document.body.append(notice);

  let language = original, revision = 0, busy = false, failed = false, timer, controller;
  const records = new WeakMap();
  let saved = new Map();
  function readPref() {
    try { return localStorage.getItem('atlas-language'); } catch { return null; }
  }
  function cacheKey() { return 'atlas-mt-v1:' + language + ':' + location.pathname; }
  function status(state) {
    notice.hidden = !state;
    if (!state) return;
    message.textContent = notices[language][state === 'error' ? 1 : 0];
    retry.textContent = notices[language][2];
    retry.hidden = state !== 'error';
  }
  function phrase(key) {
    const entries = window.AtlasPhrases[key] || window.AtlasLevelNames?.[key] || articleText?.[key];
    return entries?.[codes.indexOf(language)];
  }
  function known(text) {
    if (language === original) return text;
    const bundled = phrase(text);
    if (bundled) return bundled;
    // Reader, tab and card titles reuse the exact translation of the entry name.
    const title = text.match(/^(.+? · )(.+?)( \| 后室层级图鉴)?$/);
    if (title && window.AtlasLevelNames?.[title[2]] && !/[\u3400-\u9fff]/u.test(title[1])) {
      return title[1] + phrase(title[2]) + (title[3] ? ' | ' + phrase('后室层级图鉴') : '');
    }
    let ref = text.match(/^放大：(.+)$/);
    if (ref && phrase(ref[1])) return phrase('放大：{{name}}').replace('{{name}}', () => phrase(ref[1]));
    ref = text.match(/^显示图 (\d+)，(.+)$/);
    if (ref && phrase(ref[2])) return phrase('显示图 {{n}}，{{name}}').replace('{{n}}',ref[1]).replace('{{name}}', () => phrase(ref[2]));
    ref = text.match(/^阅读 ([^·]+ · )(.+)$/);
    if (ref && phrase(ref[2])) return phrase('阅读 {{name}}').replace('{{name}}', () => ref[1] + phrase(ref[2]));
    let m = text.match(/^(\d+) 个层级(?: · (.+))?$/);
    if (m) return phrase('{{n}} 个层级').replace('{{n}}',m[1]) + (m[2] ? ' · ' + (phrase(m[2]) || m[2]) : '');
    m = text.match(/^已显示 (\d+) \/ (\d+)$/);
    if (m) return phrase('已显示 {{a}} / {{b}}').replace('{{a}}',m[1]).replace('{{b}}',m[2]);
    m = text.match(/^浏览 (\d+) 篇档案$/);
    if (m) return phrase('浏览 {{n}} 篇档案').replace('{{n}}',m[1]);
    m = text.match(/^(\d+) 张图片$/);
    if (m) return phrase('{{n}} 张图片').replace('{{n}}',m[1]);
    m = text.match(/^筛选与排序 · (\d+)$/);
    if (m) return phrase('筛选与排序') + ' · ' + m[1];
    return saved.get(text);
  }
  function collect() {
    const story = new Set(), other = new Set();
    function update(node, attr, current) {
      const slots = records.get(node) || new Map();
      let slot = slots.get(attr);
      if (!slot || slot.last !== current) {
        if (!/[\u3400-\u9fff]/u.test(current)) { slots.delete(attr); return; }
        slot = {source:current, last:current};
        slots.set(attr,slot);
        records.set(node,slots);
      }
      const key = slot.source.trim();
      const found = known(key);
      if (found === undefined) {
        const isStory = !attr && node.parentElement?.matches('#levelTitle h1, #overview > p, .dossier-chapter > h2, .dossier-chapter > p');
        (isStory ? story : other).add(key);
      }
      const next = found === undefined ? slot.source : slot.source.replace(key, () => found);
      if (next === current) return;
      if (attr) node.setAttribute(attr,next);
      else node.data = next;
      slot.last = next;
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        if (n.matches('script,style,[translate="no"],.source-address,.source-excerpt,svg')) return NodeFilter.FILTER_REJECT;
        if (language !== original && (n.hidden || n.inert || (embedded && n.matches('body > .site-header, body > .site-footer')) || n.matches('dialog:not([open]),details:not([open]) > :not(summary)'))) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) update(n,'',n.data);
      else for (const attr of ['alt','aria-label','placeholder','title']) {
        if (n.hasAttribute(attr)) update(n,attr,n.getAttribute(attr));
      }
    }
    const title = document.querySelector('title')?.firstChild;
    if (title) update(title,'',title.data);
    return {story,other};
  }

  async function translateBatch(batch, signal) {
    const wrapper = document.createElement('div');
    batch.forEach((source, i) => {
      const p = document.createElement('p');
      p.id = 't' + i;
      p.textContent = source;
      wrapper.append(p);
    });
    const response = await fetch('https://cxserver.wikimedia.org/v2/translate/zh/' + language + '/MinT', {
      method:'POST', body:new URLSearchParams({html:wrapper.outerHTML}), credentials:'omit', referrerPolicy:'no-referrer', signal
    });
    if (!response.ok) throw Error('Translation unavailable');
    const {contents} = await response.json();
    const template = document.createElement('template');
    template.innerHTML = contents || '';
    return batch.map((_, i) => {
      const text = template.content.querySelector('#t' + i)?.textContent.trim();
      if (!text) throw Error('Incomplete translation');
      return text;
    });
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(refresh, 20); }
  async function refresh() {
    const {story,other} = collect();
    const missing = story.size ? story : other;
    updateLinks();
    observer.takeRecords(); // Ignore our own text and attribute writes.
    if (!missing.size || language === original) { status(null); return; }
    if (busy || failed || document.readyState === 'loading') return;
    const batch = [];
    let chars = 0;
    for (const source of missing) {
      if (batch.length && (batch.length >= 32 || chars + source.length > 2300)) break;
      batch.push(source);
      chars += source.length;
    }
    const requestRevision = revision;
    busy = true;
    status(articleText && !story.size ? null : 'loading');
    const request = new AbortController();
    controller = request;
    const timeout = setTimeout(() => request.abort(), 45000);
    try {
      const translations = await translateBatch(batch, request.signal);
      if (requestRevision !== revision) return;
      batch.forEach((source,i) => saved.set(source,translations[i]));
      try { localStorage.setItem(cacheKey(), JSON.stringify([...saved])); } catch {}
    } catch {
      if (requestRevision !== revision) return;
      failed = true;
      status('error');
    } finally {
      clearTimeout(timeout);
      if (requestRevision === revision) {
        busy = false;
        if (!failed) schedule();
      }
    }
  }
  function updateLinks() {
    document.querySelectorAll('a[href]').forEach(link => {
      const href = link.getAttribute('href');
      if (!/^(?:\.\.\/)?(?:levels\/)?(?:index|level-[\w.-]+)\.html(?:[?#]|$)/.test(href)) return;
      const url = new URL(href,location.href);
      if ((url.searchParams.get('lang') || original) === language) return;
      if (language === original) url.searchParams.delete('lang');
      else url.searchParams.set('lang',language);
      link.setAttribute('href',href.split(/[?#]/)[0] + url.search + url.hash);
    });
  }
  function select(lang) {
    if (!supported(lang)) lang = original;
    revision++;
    controller?.abort();
    busy = failed = false;
    language = lang;
    saved = new Map();
    if (language !== original) {
      try { saved = new Map(JSON.parse(localStorage.getItem(cacheKey()) || '[]')); } catch {}
    }
    try { localStorage.setItem('atlas-language',language); } catch {}
    const url = new URL(location.href);
    if (language === original) url.searchParams.delete('lang');
    else url.searchParams.set('lang',language);
    try { history.replaceState(history.state,'',url); } catch {}
    document.documentElement.lang = language;
    selectors.forEach(menu => { menu.value = language; });
    status(null);
    refresh();
    window.dispatchEvent(new Event('atlas-language'));
  }
  const observer = new MutationObserver(changes => {
    if (language !== original && changes.some(c => !notice.contains(c.target))) schedule();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,
    attributeFilter:['open','inert','hidden','alt','title','aria-label','placeholder']});
  document.addEventListener('DOMContentLoaded', schedule, {once:true});
  selectors.forEach(menu => menu.addEventListener('change', () => select(menu.value)));
  retry.addEventListener('click', () => { failed = false; schedule(); });
  window.addEventListener('online', () => { if (failed) { failed = false; schedule(); } });
  window.addEventListener('message', event => {
    if (embedded && event.source === parent && event.data?.atlas === 'language' && supported(event.data.lang) && event.data.lang !== language) select(event.data.lang);
  });
  window.AtlasTranslation = {get language() { return language; }};
  select(new URLSearchParams(location.search).get('lang') || readPref() || original);
})();
