(() => {
  const panel = document.getElementById('onsiteReader');
  const frame = document.getElementById('readerFrame');
  const back = document.getElementById('returnFromReader');
  const title = document.getElementById('readerTitle');
  const levels = new Map(ATLAS_DATA.levels.map(level => [String(level.number), level]));
  const catalogue = [...document.querySelectorAll('body > main, body > header, body > footer, body > .skip')];
  let trigger;
  const catalogueTitle = '后室层级图鉴 · The Backrooms';
  let activeNumber;

  function restoreCatalogue() {
    if (panel.hidden) return;
    panel.hidden = true;
    document.body.classList.remove('reading');
    catalogue.forEach(element => { element.inert = false; });
    frame.removeAttribute('src');
    activeNumber = undefined;
    document.title = catalogueTitle;
    if (trigger?.isConnected) trigger.focus({preventScroll: true});
  }

  function showLevel(number) {
    const level = levels.get(number);
    if (!level) return;
    if (panel.hidden) {
      trigger = document.activeElement;
    }
    if (activeNumber !== number) {
      frame.src = 'levels/level-' + number + '.html?reader=1&lang=' + AtlasTranslation.language;
      activeNumber = number;
    }
    const name = (level.displayCode || ('Level ' + number)) + ' · ' + level.name;
    title.textContent = name;
    frame.title = name;
    document.title = name + ' | 后室层级图鉴';
    document.body.classList.add('reading');
    panel.hidden = false;
    catalogue.forEach(element => { element.inert = true; });
    back.focus({preventScroll: true});
  }

  function syncReaderLanguage() {
    if (activeNumber) frame.contentWindow.postMessage({atlas: 'language', lang: AtlasTranslation.language}, '*');
  }
  frame.addEventListener('load', syncReaderLanguage);
  window.addEventListener('atlas-language', syncReaderLanguage);

  function applyRoute() {
    const route = /^#read-([a-z0-9._-]+)$/.exec(location.hash);
    if (route && levels.has(route[1])) showLevel(route[1]);
    else restoreCatalogue();
  }

  function openLevel(number) {
    if (levels.has(number)) location.hash = 'read-' + number;
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    const match = /^levels\/level-([a-z0-9._-]+)\.html$/.exec((link?.getAttribute('href') || '').split('?')[0]);
    if (match && levels.has(match[1])) {
      event.preventDefault();
      openLevel(match[1]);
    }
  });

  function closeReader() {
    restoreCatalogue();
    history.replaceState(null, '', location.pathname + location.search + '#levels');
    if (!trigger?.isConnected || trigger === document.body) document.getElementById('levels').scrollIntoView();
  }

  back.addEventListener('click', closeReader);
  window.addEventListener('hashchange', applyRoute);
  window.addEventListener('message', event => {
    if (panel.hidden || event.source !== frame.contentWindow) return;
    const request = event.data;
    if (request?.atlas === 'level') openLevel(String(request.number));
    if (request?.atlas === 'close') closeReader();
    if (request?.atlas === 'source' && ATLAS_DATA.levels.some(level => level.community === request.source)) {
      closeReader();
      document.getElementById('reset').click();
      const source = document.getElementById('community');
      source.value = request.source;
      source.dispatchEvent(new Event('change'));
      document.getElementById('levels').scrollIntoView();
    }
    if (request?.atlas === 'category' && Object.hasOwn(ATLAS_DATA.categories, request.category)) {
      closeReader();
      document.getElementById('reset').click();
      document.querySelector('[data-category="' + request.category + '"]').click();
      document.getElementById('levels').scrollIntoView();
    }
  });
  applyRoute();
})();
