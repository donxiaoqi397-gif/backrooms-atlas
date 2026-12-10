from pathlib import Path
from urllib.parse import urlparse,unquote
from lxml import html
from PIL import Image
import json,hashlib,zipfile
from functools import lru_cache
root=Path(__file__).resolve().parent
data=json.loads((root/'collection.json').read_text())
pages=[root/'index.html']+[root/'levels'/f'level-{level["number"]}.html' for level in data['levels']]
@lru_cache(maxsize=None)
def anchor_ids(path):
 return set(html.fromstring(path.read_bytes()).xpath('//@id'))

for page in pages:
 tree=html.fromstring(page.read_text())
 assert not tree.xpath('//a[starts-with(@href,"https:") or starts-with(@href,"http:") or @target="_blank"]'), ('External navigation',page)
 if page.parent.name=='levels':
  level = next(level for level in data['levels'] if page.stem == f"level-{level['number']}")
  dossier = level['dossier']
  assert tree.xpath('//section[@id="overview"]/p/text()') == dossier['overview'] and dossier['overview']
  assert tree.xpath('//h1/text()') == [level['name']]
  chapters = tree.xpath('//section[@class="dossier-chapter"]')
  assert len(chapters) == len(dossier['sections'])
  assert chapters or len(''.join(dossier['overview'])) >= 30
  for section, chapter in zip(chapters, dossier['sections']):
   assert section.xpath('./h2/text()') == [chapter['title']]
   assert section.xpath('./p/text()') == chapter['paragraphs']
   assert len(tree.xpath('//nav/a[@href=$anchor]', anchor='#'+section.get('id'))) == 2
 for selector in tree.xpath('//label[@class="language-picker"]/select'):
  assert selector.xpath('option/@value') == ['zh-CN','en','fr','ja','ko']
 assert tree.xpath('//script[contains(@src,"translation.js")]')
 ids=tree.xpath('//@id')
 assert len(ids)==len(set(ids)),('Duplicate IDs',page)
 for target in tree.xpath('//a/@href|//img/@src|//script[@src]/@src|//link[@rel="stylesheet"]/@href'):
  parts=urlparse(target)
  if parts.scheme in ['http','https','mailto']:continue
  assert not parts.scheme,('Unexpected URL',target)
  destination=(page.parent/unquote(parts.path)).resolve() if parts.path else page
  assert destination.exists(),('Broken file link',page,target)
  if parts.fragment and destination.suffix=='.html':
   assert parts.fragment in anchor_ids(destination),('Broken anchor',page,target)
 if page.parent.name=='levels':
  payload=json.loads(tree.xpath('//script[@id="pageData"]/text()')[0]);assert len(payload['gallery'])>=2
  first = dossier['overview'][0].strip()
  assert len(payload['reading'][first]) == 4 and all(payload['reading'][first]), ('Missing bundled opening', page)
  assert len(tree.xpath('//*[@id="gallery"]//figure'))==len(payload['gallery'])
hashes={}
for images in data['gallery'].values():
 for image in images:
  p=root/image['file']
  if p not in hashes:Image.open(p).verify();hashes[p]=hashlib.sha256(p.read_bytes()).hexdigest()
 assert len({hashes[root/image['file']] for image in images})>=2,'A Level repeats the same picture'
archive=root/'后室层级图鉴-完整网站.zip'
with zipfile.ZipFile(archive) as z:
 names=z.namelist();assert '后室层级图鉴/index.html' in names
 assert len([name for name in names if '/levels/level-' in name and name.endswith('.html')])==len(data['levels'])
 assert not any('/archive/' in name for name in names)
 for file in ('pixel.css','assets/pixel/title-serif.woff2','assets/pixel/Title-OFL.txt','assets/pixel/skull.png','assets/pixel/gate.png','assets/pixel/moth.png','assets/pixel/candles.png','assets/pixel/archive-hall.webp','assets/pixel/phosphor-grain.png','assets/pixel/archive-type.woff2','assets/pixel/Cubic-OFL.txt','dream.css','reader.js','translation.js','languages.js','level-names.js','levels/level-7.html','levels/level-652.html','community-coverage.json','atlas-data.js','atlas-search.js','collection.json','index.html'):
  assert z.read('后室层级图鉴/'+file)==(root/file).read_bytes(), ('Missing or stale',file)
 assert z.read('后室层级图鉴/site.css')==(root/'site.css').read_bytes(),'Archive contains stale stylesheet'
print(f'PASS: {len(pages)} pages checked; relative links/anchors; static gallery markup; {len(hashes)} valid images; distinct images per Level; complete ZIP package.')
