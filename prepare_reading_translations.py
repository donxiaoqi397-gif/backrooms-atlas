"""Refresh missing reading translations before building the static atlas."""
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from html import escape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from lxml import html

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / 'reading-translations'
LANGUAGES = ('en', 'fr', 'ja', 'ko')
FULL_ARTICLES = {*range(12), 37, 188}
HAN = re.compile(r'[\u3400-\u9fff]')


def reading_sources(levels):
    texts = []
    for level in levels:
        dossier = level['dossier']
        texts.extend((level['name'], dossier['overview'][0]))
        if level['number'] in FULL_ARTICLES:
            texts.extend(dossier['overview'][1:])
            for section in dossier['sections']:
                texts.append(section['title'])
                texts.extend(section['paragraphs'])
    return list(dict.fromkeys(text.strip() for text in texts if HAN.search(text)))


def batches(texts):
    group = []
    length = 0
    for text in texts:
        if group and (length + len(text) > 2100 or len(group) >= 42):
            yield group
            group = []
            length = 0
        group.append(text)
        length += len(text)
    if group:
        yield group


def translate(group, language):
    paragraphs = ''.join(f'<p id="t{i}">{escape(text)}</p>' for i, text in enumerate(group))
    request = Request(
        f'https://cxserver.wikimedia.org/v2/translate/zh/{language}/MinT',
        data=urlencode({'html': f'<div>{paragraphs}</div>'}).encode(),
        headers={'User-Agent': 'BackroomsAtlasStaticBuilder/1.0'},
    )
    for attempt in range(4):
        try:
            with urlopen(request, timeout=90) as response:
                contents = json.load(response)['contents']
            tree = html.fragment_fromstring(contents, create_parent=True)
            segments = {node.get('id'): node.text_content().strip() for node in tree.xpath('.//*[@id]')}
            values = [segments[f't{i}'] for i in range(len(group))]
            if not all(values):
                raise ValueError('The service returned an empty translation.')
            return dict(zip(group, values))
        except HTTPError as error:
            if attempt == 3 or (error.code < 500 and error.code != 429):
                raise
            retry_after = error.headers.get('Retry-After', '')
            time.sleep(int(retry_after) if retry_after.isdigit() else 3 * (attempt + 1))
        except (URLError, TimeoutError):
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


def update(language, texts):
    path = OUTPUT / f'{language}.json'
    saved = json.loads(path.read_text()) if path.exists() else {}
    for group in batches(text for text in texts if text not in saved):
        saved.update(translate(group, language))
        temporary = path.with_suffix('.tmp')
        temporary.write_text(json.dumps(saved, ensure_ascii=False, indent=1) + '\n')
        temporary.replace(path)
        time.sleep(.25)


if __name__ == '__main__':
    OUTPUT.mkdir(exist_ok=True)
    sources = reading_sources(json.loads((ROOT / 'collection.json').read_text())['levels'])
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks = [pool.submit(update, language, sources) for language in LANGUAGES]
        for task in tasks:
            task.result()
