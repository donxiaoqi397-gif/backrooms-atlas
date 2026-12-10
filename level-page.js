'use strict';
const $=selector=>document.querySelector(selector),$$=selector=>[...document.querySelectorAll(selector)];
const PAGE=JSON.parse($('#pageData').textContent),images=PAGE.gallery,viewer=$('#imageViewer');let currentImage=0,previousFocus=null;
try{const stored=sessionStorage.getItem('backrooms-public-catalogue');if(stored&&/^\?[a-zA-Z0-9%+_=&:.-]*$/.test(stored))$$('.catalogue-back').forEach(link=>link.href='../index.html'+stored+'#levels')}catch{}
function showImage(index){currentImage=(index+images.length)%images.length;const image=images[currentImage];$('#viewerImage').src='../'+image.file;$('#viewerImage').alt=image.caption;$('#viewerCaption').textContent=`${image.caption} · ${image.author}`;$('#imageCounter').textContent=`${currentImage+1} / ${images.length}`;if(!viewer.open){previousFocus=document.activeElement;viewer.showModal()}}
document.addEventListener('click',event=>{const link=event.target.closest('[data-image-index]');if(link){event.preventDefault();showImage(Number(link.dataset.imageIndex))}});
$('#imagePrevious').onclick=()=>showImage(currentImage-1);$('#imageNext').onclick=()=>showImage(currentImage+1);$('#imageClose').onclick=()=>viewer.close();
viewer.addEventListener('close',()=>{if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})});viewer.addEventListener('click',event=>{if(event.target===viewer){const box=viewer.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)viewer.close()}});
document.addEventListener('keydown',event=>{if(viewer.open&&event.key==='ArrowRight'){event.preventDefault();showImage(currentImage+1)}else if(viewer.open&&event.key==='ArrowLeft'){event.preventDefault();showImage(currentImage-1)}});
const chapterMenu = $('.compact-chapters');
const sectionLinks = $$('.article-aside nav a, .compact-chapters nav a');
const sections = $$('.article-content > section');
let activeSection;
let scrollPending = false;
function updateChapter() {
  scrollPending = false;
  const readingLine = chapterMenu.offsetHeight && !chapterMenu.open ? chapterMenu.offsetHeight + 28 : 70;
  let current = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top > readingLine) break;
    current = section;
  }
  if (current === activeSection) return;
  activeSection = current;
  for (const link of sectionLinks) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function scheduleChapterUpdate() {
  if (scrollPending) return;
  scrollPending = true;
  requestAnimationFrame(updateChapter);
}
window.addEventListener('scroll', scheduleChapterUpdate, {passive: true});
window.addEventListener('resize', scheduleChapterUpdate);
if ('ResizeObserver' in window) new ResizeObserver(scheduleChapterUpdate).observe($('.article-content'));
updateChapter();
chapterMenu.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link) return;
  chapterMenu.open = false;
  const section = document.getElementById(link.hash.slice(1));
  section.tabIndex = -1;
  section.focus({preventScroll: true});
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && chapterMenu.open && !viewer.open) {
    event.preventDefault();
    chapterMenu.open = false;
    chapterMenu.querySelector('summary').focus({preventScroll: true});
  }
});

if (window.parent !== window && new URLSearchParams(location.search).get('reader') === '1') {
  document.body.classList.add('embedded');
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = link.getAttribute('href');
    const adjacent = /^(?:\.\.\/levels\/)?level-([a-z0-9._-]+)\.html$/.exec(href.split('?')[0]);
    let request;
    if (adjacent) request = {atlas: 'level', number: adjacent[1]};
    if (href.startsWith('../index.html')) {
      const params = new URL(href, location.href).searchParams;
      const category = params.get('cat');
      request = category && !link.classList.contains('catalogue-back') ? {atlas: 'category', category} : {atlas: 'close'};
      if (link.classList.contains('source-filter-link')) request = {atlas: 'source', source: params.get('source')};
    }
    if (request) {
      event.preventDefault();
      window.parent.postMessage(request, '*');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !viewer.open) window.parent.postMessage({atlas: 'close'}, '*');
  });
}
document.querySelector('a[href="#imageCredits"]')?.addEventListener('click', () => {
  document.getElementById('imageCredits').open = true;
});

const coverStrip = document.querySelector('.cover-strip');
if (coverStrip) {
  coverStrip.addEventListener('click', event => {
    const button = event.target.closest('[data-cover]');
    if (!button) return;
    const index = Number(button.dataset.cover);
    const selected = images[index];
    const link = document.querySelector('.level-hero > a');
    const photo = link.querySelector('img');
    photo.src = '../' + selected.file;
    photo.alt = selected.caption;
    link.href = '../' + selected.file;
    link.dataset.imageIndex = String(index);
    link.setAttribute('aria-label', '放大：' + selected.caption);
    document.getElementById('coverCredit').textContent = selected.caption;
    for (const option of coverStrip.querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
  });
}
