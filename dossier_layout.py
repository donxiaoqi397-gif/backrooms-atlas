"""Render each article's own chapter sequence and the classification it received on Wikidot."""
import json
from html import escape


def load_dossiers(root, numbers):
    dossiers = {}
    for name in ('early', 'middle', 'later', 'final'):
        batch = json.loads((root / f'dossiers-{name}.json').read_text(encoding='utf-8'))
        if dossiers.keys() & batch.keys():
            raise ValueError(f'Duplicate level in {name}')
        dossiers.update(batch)
    if set(dossiers) != {str(n) for n in numbers}:
        raise ValueError('Dossier numbers must match the catalogue')
    return dossiers


def classification(meta, number):
    labels = {
        'pending': '待定', 'unknown': '未知', 'habitable': '宜居',
        'environmental': '环境风险', 'deadzone': '死区',
        '2e - Environmental': '2e（环境）', 'n/a': '不适用',
    }
    metric_names = {'Exit': '离开难度', 'Environment': '环境风险', 'Resources': '资源匮乏', 'Entities': '实体威胁'}
    grades = []
    for rating in meta['ratings']:
        grade = rating['grade'].removeprefix('Class ')
        grades.append(escape(labels.get(grade, grade)))
    if number == 97 and len(grades) == 2:
        label = f'事故前 {grades[0]} ／ 事故后 {grades[1]}'
    else:
        label = ' → '.join(grades)
    parts = []
    if grades:
        name = '原文分段评级' if len(grades) > 1 else '原页生存难度'
        parts.append(f'<span>{name} <b>{label}</b></span>')
    for rating in meta['ratings']:
        parts.extend(f'<span>{escape(trait)}</span>' for trait in rating.get('traits', []))
        for key, score in rating['metrics'].items():
            parts.append(f'<span>{metric_names[key]} <b>{score}/5</b></span>')
    if meta['revision']:
        parts.append(f'<span>{escape(meta["revision"])}</span>')
    return '<div class="dossier-meta">' + ''.join(parts) + '</div>' if parts else ''


def dossier_fields(dossier, meta, number):
    overview = ''.join(f'<p>{escape(p)}</p>' for p in dossier['overview'])
    sections = []
    links = []
    for i, chapter in enumerate(dossier['sections'], start=1):
        anchor = f'chapter-{i}'
        title = escape(chapter['title'])
        paragraphs = ''.join(f'<p>{escape(p)}</p>' for p in chapter['paragraphs'])
        sections.append(f'<section class="dossier-chapter" id="{anchor}"><h2>{title}</h2>{paragraphs}</section>')
        links.append(f'<a href="#{anchor}">{title}</a>')
    return {
        'OVERVIEW': overview,
        'CLASSIFICATION': classification(meta, number),
        'CHAPTERS': '\n'.join(sections),
        'CHAPTER_LINKS': '\n'.join(links),
    }
