"""Assemble checked Chinese introductions and package a self-contained local atlas."""
from pathlib import Path
from lxml import html as lxhtml
import base64, json, re

ROOT=Path(__file__).resolve().parent
CATEGORIES={
 'office':{'name':'办公与走廊','english':'OFFICE / HALLWAYS','color':'#a39b53','background':'#e6e1b9','ink':'#929157','heading':'走廊的尽头，还是走廊。'},
 'industrial':{'name':'工业与地下','english':'INDUSTRIAL / UNDERGROUND','color':'#7f8772','background':'#d9ddd0','ink':'#7d8c71','heading':'日常运转，留下了什么？'},
 'residential':{'name':'住宅与城市','english':'HOMES / CITY','color':'#b78a79','background':'#e9d9cb','ink':'#ab8a77','heading':'像是家，却回不去。'},
 'commercial':{'name':'商业与公共建筑','english':'SHOPS / PUBLIC SPACES','color':'#9e8f73','background':'#e6dfcc','ink':'#9d8b6b','heading':'热闹退去之后。'},
 'water':{'name':'水域与池房','english':'WATER / POOLROOMS','color':'#67968c','background':'#d3e4dd','ink':'#6c9d93','heading':'平静的水面，藏着深处。'},
 'nature':{'name':'自然与荒野','english':'NATURE / WILDERNESS','color':'#8c9d67','background':'#dce4cc','ink':'#8c9f71','heading':'天空之下，也会迷路。'},
 'surreal':{'name':'超现实与认知','english':'SURREAL / PERCEPTION','color':'#9a8caa','background':'#e1dce8','ink':'#9c8aab','heading':'现实的规律，开始松动。'},
 'transit':{'name':'交通与航行','english':'TRANSIT / VOYAGES','color':'#7c98a2','background':'#d8e3e5','ink':'#7895a0','heading':'正在前往，无法抵达。'},
 'entertainment':{'name':'童年与娱乐','english':'PLAY / MEMORY','color':'#b29668','background':'#eae0c9','ink':'#aa8f62','heading':'记忆里的声音，还在响。'}
}
levels=json.loads((ROOT/'known-levels.json').read_text())+json.loads((ROOT/'additional-levels.json').read_text())
cross_entries=json.loads((ROOT/'community-levels.json').read_text())
levels.extend(cross_entries)
levels.sort(key=lambda x:(isinstance(x['number'],str),x.get('indexOrder',x['number'])))
previous_collection=ROOT/'collection.json'
previous_levels={level['number']:level for level in json.loads(previous_collection.read_text()).get('levels',[])} if previous_collection.exists() else {}
assert len(levels) == len({x['number'] for x in levels})
assert set(range(100)).issubset({x['number'] for x in levels})
old_briefs={}
for file in ['/tmp/level-briefs/briefs.json','/tmp/level-more/briefs.json','/tmp/level-new/briefs.json']:
 p=Path(file)
 if p.exists():
  obj=json.loads(p.read_text())
  for item in obj if isinstance(obj,list) else []:
   if isinstance(item,dict) and 'number' in item:old_briefs[item['number']]=item
for level in levels:
 assert level['category'] in CATEGORIES
 n=level['number'];raw=None
 level.setdefault('aliases',[])
 if n in [27,37,58,119,233]:level['aliases']+=['池核','poolcore','poolrooms','水池','泳池','游泳池']
 if n in [18,24,30,31,37,48,53,57,63,74,94,98,135,187,199,221,974,999]:level['aliases']+=['梦核','dreamcore']
 if n in [0,1,2,3,4,6]:level['aliases']+=['经典后室']
 for directory in ['/tmp/level-new','/tmp/level-briefs','/tmp/level-more']:
  p=Path(directory)/f'{n}.html'
  if p.exists():raw=p;break
 credit=level.get('sourceCredit') or previous_levels.get(n,{}).get('sourceCredit','原文作者与协作修订者见原页署名区。')
 excerpt=level.get('sourceExcerpt',previous_levels.get(n,{}).get('sourceExcerpt',''))
 if raw and not level.get('textMode'):
  tree=lxhtml.fromstring(raw.read_bytes())
  try:main=tree.get_element_by_id('page-content')
  except KeyError:main=tree
  text=' '.join(main.text_content().split())
  match=re.search(r'by (.{1,230}?), from the Backrooms Wiki',text[-22000:])
  if match:credit=match[1]
  candidates=old_briefs.get(n,{})
  intro=candidates.get('intro','')
  if intro.startswith(('Description','DESCRIPTION')):excerpt=intro[:1700]
 level['sourceCredit']=credit
 level['sourceExcerpt']=excerpt
 if level['title']=='Untitled':level['title']=f'Level {n}'
 if n==38:level['note']='跨页引用可能更新不同步；本层提及的其他层级异常，不自动等于对方当前页面的设定。'
images=json.loads((ROOT/'images.json').read_text())
data={'meta':{'title':'现实之外 · 后室逐层图鉴','checkedAt':'2026-12-09','scope':'英文 Wikidot 主层级索引（0–999）、索引内子层与地点、无编号层级目录，以及其他社区同编号补录作品','count':len(levels),'sourceUniverse':'英文 Wikidot 及各补录条目标明的创作社区','textLicense':'逐篇列出原站文本许可，图片单独署名','imageCount':len(images)},'categories':CATEGORIES,'images':images,'levels':levels}
from build_site import build_site
build_site(data)
