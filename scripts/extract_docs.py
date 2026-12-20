# -*- coding: utf-8 -*-
"""从官方公开网页备份（scripts/source_docs/*.html）提取政策正文。
生成：
  public/documents/policies/<ID>.html  可在网页内阅读 / 下载的原文备份
  scripts/generated/doc_sections.json   供 build_data.py 合并进政策 JSON 的章节数据
说明：只做正文提取与排版，绝不改写、杜撰官方文件内容；文件头明确记录来源与抓取日期。
"""
import re
import json
import html
import glob
import os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'scripts', 'source_docs')
OUT_HTML = os.path.join(ROOT, 'public', 'documents', 'policies')
OUT_JSON = os.path.join(ROOT, 'scripts', 'generated', 'doc_sections.json')

META = {
    'POLICY-001': {
        'title': '中华人民共和国职业教育法（2022年修订）',
        'url': 'https://www.moe.gov.cn/jyb_sjzl/sjzl_zcfg/zcfg_jyfl/202204/t20220421_620064.html',
        'issuer': '全国人民代表大会常务委员会',
        'date': '2022-04-20',
    },
    'POLICY-002': {
        'title': '国务院关于印发国家职业教育改革实施方案的通知（国发〔2019〕4号）',
        'url': 'https://www.gov.cn/zhengce/zhengceku/2019-02/13/content_5365341.htm',
        'issuer': '国务院',
        'date': '2019-01-24',
    },
    'POLICY-003': {
        'title': '中共中央办公厅 国务院办公厅印发《关于推动现代职业教育高质量发展的意见》',
        'url': 'https://www.moe.gov.cn/jyb_xxgk/moe_1777/moe_1778/202110/t20211012_571737.html',
        'issuer': '中共中央办公厅、国务院办公厅',
        'date': '2021-10-12',
    },
    'POLICY-004': {
        'title': '中办国办印发《关于深化现代职业教育体系建设改革的意见》',
        'url': 'https://cpc.people.com.cn/n1/2022/1222/c64387-32591448.html',
        'issuer': '中共中央办公厅、国务院办公厅',
        'date': '2022-12-21',
    },
}

NOISE = ('ICP备', '公网安备', '网站标识码', '版权所有', 'Copyright', '登录人民网',
         '立即注册', '责任编辑', '扫一扫', '分享到', '打印', '关闭窗口', '上一篇', '下一篇',
         '京ICP', '人 民 网', '来源：', '相关链接', '相关稿件')

HEAD_RE = re.compile(
    r'^(第[一二三四五六七八九十百]+[章节]\s*|'
    r'[一二三四五六七八九十]+、|'
    r'[（(][一二三四五六七八九十]+[)）]|'
    r'\d+[\.、]\s*\S|'
    r'总体要求与目标|具体指标)'
)


def read(path):
    b = open(path, 'rb').read()
    for enc in ('utf-8', 'gb18030'):
        try:
            return b.decode(enc)
        except UnicodeDecodeError:
            continue
    return b.decode('utf-8', 'ignore')


def paragraphs(text):
    body = re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>', ' ', text, flags=re.I)
    ps = re.findall(r'<p[^>]*>([\s\S]*?)</p>', body, re.I)
    out = []
    for p in ps:
        s = html.unescape(re.sub(r'<[^>]+>', '', p))
        s = re.sub(r'[\u00a0\u3000\s]+', ' ', s).strip()
        if len(s) < 6:
            continue
        if any(n in s for n in NOISE) and len(s) < 120:
            continue
        if len(s) > 1200:
            continue
        out.append(s)
    # 去掉重复的导航段落
    seen = set()
    uniq = []
    for s in out:
        if s in seen:
            continue
        seen.add(s)
        uniq.append(s)
    return uniq


def to_sections(paras):
    sections = []
    cur = {'title': '全文', 'paragraphs': []}
    for s in paras:
        if HEAD_RE.match(s) and len(s) < 60 and len(cur['paragraphs']) > 0:
            sections.append(cur)
            cur = {'title': s, 'paragraphs': []}
        else:
            cur['paragraphs'].append(s)
    sections.append(cur)
    # 合并过短章节
    merged = []
    for sec in sections:
        if len(sec['paragraphs']) <= 1 and merged:
            merged[-1]['paragraphs'].append(sec['title'])
            merged[-1]['paragraphs'].extend(sec['paragraphs'])
        else:
            merged.append(sec)
    return merged


def write_html(pid, meta, sections):
    parts = [f'<h2 id="sec-{i}">{html.escape(s["title"])}</h2>'
             + ''.join(f'<p>{html.escape(p)}</p>' for p in s['paragraphs'])
             for i, s in enumerate(sections)]
    nav = ''.join(f'<a href="#sec-{i}">{html.escape(s["title"])}</a>' for i, s in enumerate(sections))
    doc = f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(meta['title'])} · 原文备份</title>
<style>body{{max-width:820px;margin:0 auto;padding:24px 18px 60px;font:16px/1.9 -apple-system,"Microsoft YaHei",sans-serif;color:#222}}
h1{{font-size:22px;line-height:1.5}}h2{{font-size:18px;margin:28px 0 12px;color:#c85a00;border-left:4px solid #ff7a1a;padding-left:10px}}
p{{margin:10px 0;text-align:justify}}.meta{{background:#fff7f0;border:1px solid #ffd9b8;border-radius:10px;padding:12px 14px;font-size:13px;color:#7a4a1a}}
nav{{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}}nav a{{font-size:13px;color:#2563eb;text-decoration:none;background:#f1f6ff;padding:4px 10px;border-radius:20px}}
a{{word-break:break-all}}</style></head><body>
<div class="meta"><strong>说明：</strong>本页为官方公开网页正文的本地备份，仅去除导航与页脚并保留原文文字，用于离线阅读与备考检索；不改动、不补充官方内容。<br>
发布机关：{html.escape(meta['issuer'])} ｜ 发布/成文日期：{meta['date']}<br>
官方来源：<a href="{meta['url']}" target="_blank" rel="noopener">{html.escape(meta['url'])}</a><br>
本地备份抓取日期：{date.today().isoformat()} ｜ 如有修订，以官方发布为准。</div>
<h1>{html.escape(meta['title'])}</h1><nav>{nav}</nav>
{''.join(parts)}
</body></html>'''
    with open(os.path.join(OUT_HTML, f'{pid}.html'), 'w', encoding='utf-8') as f:
        f.write(doc)


def main():
    os.makedirs(OUT_HTML, exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    result = {}
    for f in sorted(glob.glob(os.path.join(SRC, '*.html'))):
        pid = os.path.basename(f).replace('.html', '')
        if pid not in META:
            continue
        secs = to_sections(paragraphs(read(f)))
        chars = sum(len(p) for s in secs for p in s['paragraphs'])
        write_html(pid, META[pid], secs)
        result[pid] = {
            'title': META[pid]['title'], 'sourceUrl': META[pid]['url'],
            'retrievedAt': date.today().isoformat(), 'sections': secs,
            'charCount': chars,
        }
        print(f'{pid}: {len(secs)} 章节, {chars} 字 -> public/documents/policies/{pid}.html')
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    print('已生成', OUT_JSON)


if __name__ == '__main__':
    main()
