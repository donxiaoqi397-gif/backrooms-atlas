"""Build the public catalogue and one static HTML page for every collected Level."""
from pathlib import Path
from html import escape
from urllib.parse import urlparse, urlencode
from dossier_layout import dossier_fields, load_dossiers
import json, re, zipfile, copy

ROOT=Path(__file__).resolve().parent
def e(value):return escape(str(value),quote=True)
def url(value):return str(value) if urlparse(str(value)).scheme in ['http','https'] else ''
def render(template,values):
 template=template.replace('{{LANGUAGE_PICKER}}', language_picker())
 for key,value in values.items():template=template.replace('{{'+key+'}}',str(value))
 if re.search(r'\{\{[A-Z_]+\}\}',template):raise ValueError('Unfilled template field')
 return template

def has_public_credit(image):
 return bool(image.get('source') and image.get('author') and image.get('license')
             and not re.search(r'未|需|不明',image['license']) and '未明确' not in image['author'])

def assemble_gallery(data):
 gallery={**json.loads((ROOT/'gallery-0-49.json').read_text()),**json.loads((ROOT/'gallery-50-plus.json').read_text())}
 # Existing verified page image. Keep it clearly identified as an edited room picture.
 kitty=copy.deepcopy(data['images']['974']);kitty.update(id='level-974-existing',kind='original')
 gallery['974']=[kitty]
 gallery.update(json.loads((ROOT/'community-images.json').read_text()))
 excluded={image['file'] for items in gallery.values() for image in items if not has_public_credit(image)}
 gallery={key:[image for image in items if image['file'] not in excluded] for key,items in gallery.items()}
 originals={key:[image for image in items if image['kind']=='original'] for key,items in gallery.items()}
 data['images']={key:image for key,image in data['images'].items() if has_public_credit(image) and image['file'] not in excluded}
 preferred={
  4:[13],6:[2],7:[41],12:[0],14:[39],17:[83],18:[26,31],21:[13],25:[31],27:[37],32:[39],34:[2],35:[22],40:[31],43:[58],44:[33],45:[11],46:[24],47:[39],51:[28],52:[50],53:[13],54:[13],56:[93],62:[39],63:[30],64:[19],67:[55],68:[74],69:[50,52],71:[19],72:[8,56],74:[68],78:[83],80:[23],81:[4],84:[39],86:[11],87:[13],88:[41],89:[39,84],90:[13],91:[96],92:[3],93:[56],95:[15],98:[55],99:[46],100:[48],111:[94],119:[58],187:[10],188:[13],228:[122],974:[13]
 }
 by_category={}
 for level in data['levels']:by_category.setdefault(level['category'],[]).append(level['number'])
 levels_by_id={level['number']:level for level in data['levels']}
 for level in data['levels']:
  n=level['number'];items=gallery.setdefault(str(n),[])
  # Do not present a reference image as an original Level illustration.
  candidates=level.get('referenceLevels',preferred.get(n,[]))+by_category[level['category']]+[4,39,11]
  for reference in candidates:
   if len(items)>=2:break
   if reference==n:continue
   source_items=originals.get(str(reference),[])
   # Avoid spreading unknown reuse permissions to additional reference placements.
   choices=[item for item in source_items if '未明确' not in item.get('license','') and '需' not in item.get('license','')]
   if level.get('community'):
    choices=[image for image in choices if re.match(r'^(CC[ -]|CC0|公有领域|Public Domain|Unsplash License|Pexels License)',image['license'],re.I) and '单独' not in image['license']]
   if n==18 and reference==26:choices=sorted(choices,key=lambda image:'Birthday' not in image.get('caption',''))
   if (n==18 and reference==31) or (n==974 and reference==13):choices=choices[1:]+choices[:1]
   for image in choices:
    if len(items)>=2:break
    if any(item['file']==image['file'] for item in items):continue
    borrowed=copy.deepcopy(image)
    borrowed['id']=f'reference-{n}-{reference}-{len(items)+1}'
    borrowed['kind']='reference';borrowed['referenceLevel']=reference
    borrowed['originalCaption']=image.get('caption','')
    reference_name=f'Level {reference}' if isinstance(reference,int) else levels_by_id[reference]['displayCode']
    borrowed['caption']=f'取自 {reference_name}「{levels_by_id[reference]["name"]}」'
    borrowed['note']=f'该图取自 {reference_name}，用于同类空间对照。'+image.get('note','')
    items.append(borrowed)
    break
  assert len(items)>=2,f'Insufficient gallery images for {n}'
  assert len({item['file'] for item in items})==len(items)
  for i,image in enumerate(items):
   image['originalCaption']=image.get('originalCaption',image.get('caption',''))
   caption = image.get('caption','').strip()
   if caption.startswith('原页图注：') or not re.search(r'[一-鿿]',caption):
    caption = level['name']
   image['caption'] = caption.replace('原页配图','').removeprefix('场景参考：').strip() or level['name']
   note = re.sub(r'，与 Level \d+ 的原页配图分开标注', '', image.get('note',''))
   image['note'] = note.replace('原页配图，','').replace('原页配图','作品中的图像')
   assert (ROOT/image['file']).exists(),image['file']
 return gallery

def entry_label(level):
 if isinstance(level['number'], int):
  return f"LEVEL {level['number']:03}"
 return level['displayCode']

def card(level,data,base=''):
 image=data['gallery'][str(level['number'])][0];n=level['number'];href=f'{base}levels/level-{n}.html';src=base+image['file']
 community = f'<small class="card-kind">{e(level["community"])}</small>' if level.get('community') else ''
 return f'''<article class="public-card">
  <a class="card-image" href="{href}" aria-label="阅读 {e(entry_label(level))} · {e(level['name'])}"><img src="{e(src)}" alt="{e(image['caption'])}" loading="lazy" decoding="async"></a>
  <div class="card-info"><p class="card-meta"><span class="card-number">{e(entry_label(level))}</span><span>{e(data['categories'][level['category']]['name'])}</span></p>
  <h3><a href="{href}">{e(level['name'])}</a></h3>{community}</div>
 </article>'''


def language_picker():
 options = [('zh-CN','简体中文'), ('en','English'), ('fr','Français'), ('ja','日本語'), ('ko','한국어')]
 return '<label class="language-picker" translate="no"><span aria-hidden="true">文/A</span><select aria-label="语言 / Language">'+''.join(f'<option value="{code}" lang="{code}">{name}</option>' for code,name in options)+'</select></label>'

READING_LANGUAGES = ('en','fr','ja','ko')

def reading_phrases(source_texts, translations):
 phrases = {}
 for text in source_texts:
  key = text.strip()
  # Match source text exactly. Edited or new paragraphs use the live translator.
  if key and all(key in translations[lang] for lang in READING_LANGUAGES):
   phrases[key] = [translations[lang][key] for lang in READING_LANGUAGES]
 return phrases

def build_site(data):
 data=copy.deepcopy(data);data['gallery']=assemble_gallery(data)
 data['meta']['title']='后室层级图鉴';data['meta']['galleryPlacements']=sum(len(items) for items in data['gallery'].values());data['meta']['uniqueGalleryFiles']=len({image['file'] for items in data['gallery'].values() for image in items});data['meta']['imageCount']=data['meta']['uniqueGalleryFiles'];data['meta']['referenceOnlyLevels']=[level['number'] for level in data['levels'] if not any(image['kind']=='original' for image in data['gallery'][str(level['number'])])]
 dossiers = load_dossiers(ROOT, [level['number'] for level in data['levels'] if not level.get('community')])
 classifications = json.loads((ROOT/'wikidot-classifications.json').read_text(encoding='utf-8'))
 for level in data['levels']:
  key = str(level['number'])
  if level['number'] == 97:
   level['summary'] = '一份求救电文把调查员引向永夜小岛的白色灯塔。事故前，光束扫过的物件会被毁坏；事故后，岛上只剩灯塔残骸和十七座长着花的墓碑。' 
  if not level.get('community'):
   level['dossier'] = dossiers[key]
   level['classification'] = classifications[key]
  level['checkedAt'] = '2026-12-10'
 data['meta']['checkedAt'] = '2026-12-10'
 coverage = json.loads((ROOT/'catalogue-coverage.json').read_text())
 cross = json.loads((ROOT/'community-coverage.json').read_text())
 data['meta']['coverageSummary'] = cross['summary']
 alternate_editions = {item['number']:item['otherVerifiedEditions'] for item in cross['entries']}
 translations = {lang:json.loads((ROOT/'reading-translations'/f'{lang}.json').read_text()) for lang in READING_LANGUAGES}
 names = reading_phrases((level['name'] for level in data['levels']), translations)
 (ROOT/'level-names.js').write_text('window.AtlasLevelNames='+json.dumps(names,ensure_ascii=False,separators=(',',':'))+';\n')
 levels=data['levels'];categories=data['categories'];count=len(levels);day=data['meta']['checkedAt']
 category_html=f'<button class="active" data-category="all" aria-pressed="true">全部<small>{count}</small></button>'
 category_html+=''.join(f'<button data-category="{key}" aria-pressed="false">{e(value["name"])}<small>{sum(level["category"]==key for level in levels)}</small></button>' for key,value in categories.items())
 catalogue=render((ROOT/'templates/catalogue.html').read_text(),{'COUNT':count,'SOURCES':''.join(f'<option value="{e(v)}">{e(v)}</option>' for v in dict.fromkeys(l.get('community','英文 Wikidot') for l in levels)),'COVERAGE':e(data['meta']['coverageSummary']),'DATE':day,'CATEGORIES':category_html,'CARDS':''.join(card(level,data) for level in levels[:24])})
 (ROOT/'index.html').write_text(catalogue)
 (ROOT/'后室层级图鉴.html').write_text(catalogue)
 (ROOT/'现实之外-后室逐层图鉴.html').write_text(catalogue)
 (ROOT/'collection.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
 # Independent articles carry full dossiers and attributions. The listing needs only covers and searchable text.
 full_text = []
 catalogue_levels = []
 covers = {}
 for item in levels:
  compact = {k:item[k] for k in ('number','name','title','category','entryType','displayCode','indexOrder','community','archived') if k in item}
  chapters = item['dossier']['sections']
  pieces = [str(item['number']),item.get('displayCode',''),item['name'],item['title'],item['summary'],
            item.get('community','英文 Wikidot'),*item['visual'],*item.get('aliases',[]),item.get('note',''),categories[item['category']]['name'],
            *item['dossier']['overview'],*(v for chapter in chapters for v in [chapter['title'],*chapter['paragraphs']])]
  full_text.append(' '.join(dict.fromkeys(pieces)).lower())
  catalogue_levels.append(compact)
  cover = data['gallery'][str(item['number'])][0]
  covers[item['number']] = [{k:cover[k] for k in ('file','caption','kind')}]
 catalogue_data = {'levels':catalogue_levels,'categories':categories,'gallery':covers,'fullTextFile':'atlas-search.js'}
 (ROOT/'atlas-search.js').write_text('globalThis.ATLAS_SEARCH='+json.dumps(full_text,ensure_ascii=False,separators=(',',':'))+';\n')
 (ROOT/'atlas-data.js').write_text('globalThis.ATLAS_DATA='+json.dumps(catalogue_data,ensure_ascii=False,separators=(',',':')).replace('</script','<\\/script')+';\n')
 (ROOT/'gallery.json').write_text(json.dumps(data['gallery'],ensure_ascii=False,indent=2))
 template=(ROOT/'templates/level.html').read_text();directory=ROOT/'levels';directory.mkdir(exist_ok=True)
 order = {level['number']:i for i,level in enumerate(levels)}
 by_key = {level['number']:level for level in levels}
 routing = {item['url']:item['key'] for item in coverage['published']}
 parents = {item['key']:routing[item['parentUrl']] for item in coverage['published'] if item.get('parentUrl') in routing}
 children = {}
 for child,parent in parents.items():children.setdefault(parent,[]).append(child)
 for index,level in enumerate(levels):
  n=level['number'];images=data['gallery'][str(n)];hero=images[0];cat=categories[level['category']]
  gallery_html=''.join(f'''<figure><a class="gallery-open" href="../{e(image['file'])}" data-image-index="{i}"><img src="../{e(image['file'])}" alt="{e(image['caption'])}" loading="lazy" decoding="async"><span class="image-expand">查看大图</span></a><figcaption><span>{e(image['caption'])}</span></figcaption></figure>''' for i,image in enumerate(images))
  credit_html=''
  for i,image in enumerate(images):
   addresses = dict.fromkeys(filter(None, (image.get('source'), image.get('page'), image.get('licenseUrl'))))
   citations = ''.join(f'<div class="source-address">{e(address)}</div>' for address in addresses)
   credit_html += f'<div class="credit-item"><b>图 {i+1} · {e(image["caption"])}</b><p>{e(image["author"])} · {e(image["license"])}</p><p>{e(image.get("note",""))}</p>{citations}</div>'
  def adjacent(other,label):return f'<a href="level-{other["number"]}.html"><small>{label}收录条目</small><b>{e(other["name"])}</b><span>{e(entry_label(other))}</span></a>'
  previous=adjacent(levels[index-1],'上一') if index>0 else '<div class="adjacent-empty"></div>'
  next_link=adjacent(levels[index+1],'下一') if index+1<count else '<div class="adjacent-empty"></div>'
  related=sorted([other for other in levels if other['category']==level['category'] and other['number']!=n],key=lambda other:abs(order[other['number']]-index))[:3]
  excerpt=f'<details><summary>部分英文原文</summary><div class="source-excerpt" lang="en">{e(level["sourceExcerpt"])}</div><p class="fine-print">摘录未包含完整附录与后续修改，请以原始条目为准。</p></details>' if level.get('sourceExcerpt') else ''
  dossier = level['dossier']
  reading_text = [*dossier['overview'], *(text for section in dossier['sections'] for text in [section['title'], *section['paragraphs']])]
  reading = reading_phrases(reading_text, translations)
  values={'DESCRIPTION':e(level['summary']),'NUMBER':n,'ENTRY_LABEL':e(entry_label(level)),'NAME':e(level['name']),'TITLE':e(level['title']),'CATEGORY':level['category'],'CATEGORY_NAME':e(cat['name']),'COUNT':count,'HERO_FILE':'../'+e(hero['file']),'HERO_CAPTION':e(hero['caption']),'GALLERY_COUNT':len(images),'GALLERY':gallery_html,'VISUAL':''.join('<span>'+e(item)+'</span>' for item in level['visual']),'SOURCE_CREDIT':e(level.get('sourceCredit','原文作者与修订者见原页。')),'CHECKED_AT':e(level['checkedAt']),'SOURCE':e(url(level['source'])),'SOURCE_EXCERPT':excerpt,'IMAGE_CREDITS':credit_html,'PREVIOUS':previous,'NEXT':next_link,'RELATED':''.join(card(other,data,'../') for other in related),'PAGE_DATA':json.dumps({'number':n,'gallery':images,'reading':reading},ensure_ascii=False).replace('<','\\u003c')}
  community = level.get('community', '英文 Wikidot')
  values['COMMUNITY'] = e(community + (' · 历史版本' if level.get('archived') else ''))
  values['COMMUNITY_MARK'] = '<a class="source-filter-link" href="../index.html?'+e(urlencode({'source':community}))+'#levels">'+e(community+(' · 历史版本' if level.get('archived') else ''))+'</a>' if level.get('community') else ''
  values['LICENSE'] = e(level.get('textLicense', '文本采用 CC BY-SA 3.0 及所引页面的特别声明。'))
  source_details = []
  for label,address in [('所据版本',level.get('revisionUrl')),('修订历史',level.get('historyUrl')),('最初发表',level.get('originalWork')),('许可条款',level.get('licenseUrl','https://creativecommons.org/licenses/by-sa/3.0/'))]:
   if address:source_details.append(('<p>'+label+'</p>' if level.get('community') else '')+'<div class="source-address">'+e(address)+'</div>')
  values['SOURCE_DETAILS'] = ''.join(source_details)
  alternates=alternate_editions.get(n,[])
  values['OTHER_EDITIONS'] = ('<details><summary>同编号的其他版本（'+str(len(alternates))+'）</summary>'+''.join('<p>'+e(a['community'])+' · '+e(a['title'])+'</p><div class="source-address">'+e(a['url'])+'</div>' for a in alternates)+'</details>') if alternates else ''
  original_title = level['title']
  if level.get('community'):
   original_title = re.sub(r'^(?:Level\s+'+str(n)+r'\b[ .:·“”"—-]*)+', '', original_title,flags=re.I).strip(' “”.\"')
   original_title = original_title.removesuffix('!Italic')+'!' if original_title.endswith('!Italic') else original_title
  values['ORIGINAL_TITLE_LINE'] = ('<p>'+e(original_title)+'</p>') if original_title and original_title!=level['name'] else ''
  translation = level.get('translationSource')
  values['TRANSLATION_LINK'] = ('<p>中文分部译文</p><div class="source-address">'+e(translation)+'</div>') if translation else ''
  for source_part in level.get('continuationSources',[]):
   values['TRANSLATION_LINK'] += '<div class="source-address">'+e(source_part)+'</div>'
  values['TEXT_EDITION'] = e({'zh-source':'本页按中文分部对应版本节选，章节与段落有所删节。','editorial-translation':'本页据英文原作整理，中文节译。','manual-summary':'本页据英文原文编译。'}.get(level.get('textMode'),'本页按英文原文编译。'))
  if level.get('community'):values['TEXT_EDITION'] = e(level['editionNote'])
  def internal_link(key):
   target = by_key[key]
   return f'<a href="level-{key}.html">{e(entry_label(target))} · {e(target["name"])}</a>'
  nav = ''
  if level.get('originalWork') in routing:
   nav += '<p>同作的 Wikidot 编号　'+internal_link(routing[level['originalWork']])+'</p>'
  if n in parents:nav += '<p>所属条目　'+internal_link(parents[n])+'</p>'
  if n in children:nav += f'<details><summary>附属条目（{len(children[n])}）</summary><div>'+''.join(internal_link(k) for k in children[n])+'</div></details>'
  values['FAMILY_NAV'] = '<nav class="level-family" aria-label="所属及附属条目">'+nav+'</nav>' if nav else ''
  if level.get('translationEdited'):values['TEXT_EDITION'] = '本页参考英文原作与中文分部译文节编。'
  values['THUMBNAILS'] = ''.join(
   f'<button type="button" data-cover="{index}" aria-label="显示图 {index + 1}，{e(image["caption"])}" aria-pressed="{str(index == 0).lower()}">'
   f'<img src="../{e(image["file"])}" alt=""><span>{index + 1:02}</span></button>'
   for index, image in enumerate(images)
  )
  values.update(dossier_fields(level['dossier'], level['classification'], n))
  page=render(template,values);(directory/f'level-{n}.html').write_text(page)
 # A portable static site; original research files and the private prototype stay outside this archive.
 archive=ROOT/'后室层级图鉴-完整网站.zip'
 files=[ROOT/name for name in ['index.html','后室层级图鉴.html','使用说明.md','site.css','dream.css','pixel.css','languages.js','level-names.js','translation.js','reader.js','atlas-data.js','atlas-search.js','model.js','catalogue.js','level-page.js','collection.json','catalogue-coverage.json','community-coverage.json']]
 files+=list(directory.glob('level-*.html'))
 used_assets={ROOT/image['file'] for items in data['gallery'].values() for image in items}
 files+=sorted(used_assets)
 files += [ROOT/'assets/pixel'/name for name in ('0.png','9.png','16.png','37.png','94.png','188.png','tile.woff2','plan.png','title-serif.woff2','Title-OFL.txt','skull.png','gate.png','moth.png','candles.png','archive-hall.webp','archive-type.woff2','phosphor-grain.png','Cubic-OFL.txt')]
 with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
  for file in files:z.write(file,'后室层级图鉴/'+str(file.relative_to(ROOT)))
 print(f'Public site: {count} level pages; {data["meta"]["galleryPlacements"]} gallery placements; {data["meta"]["uniqueGalleryFiles"]} image files.\n{ROOT/"index.html"}\n{archive} ({archive.stat().st_size/1024/1024:.2f} MB)')
 return data

if __name__=='__main__':build_site(json.loads((ROOT/'collection.json').read_text()))
