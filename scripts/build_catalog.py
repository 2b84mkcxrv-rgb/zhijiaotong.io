# -*- coding: utf-8 -*-
"""构建完整目录：九大分类、41 份政策目录、政策独立详情页数据、政策独立题库、题目标准字段回填。

在 build_data.py 之后运行（其 main() 末尾会自动调用本模块 build()）。
所有统计来自真实题目 JSON 的唯一 ID，不写死题量。
"""
import json
import os
import sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_def import CATEGORIES, POLICY_LIST, ADDITIONAL, ALL, TODAY  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'data')
QDIR = os.path.join(DATA, 'questions')
BANK_DIR = os.path.join(QDIR, 'policies')

# 题目的政策归属：依据题目自身 policyName / source 精确匹配，不做跨政策凑数
POLICY_HINTS = [
    ('中华人民共和国职业教育法', 'P-35'),
    ('国家职业教育改革实施方案', 'P-36'),
    ('关于推动现代职业教育高质量发展的意见', 'P-22'),
    ('关于深化现代职业教育体系建设改革的意见', 'P-38'),
    ('现场工程师', 'P-03'),
    ('重点任务', 'P-31'),
]
# 题库默认归属（仅在来源明确命中该文件主题时使用）
BANK_DEFAULT = {
    'vocational_law': ('中华人民共和国职业教育法（2022年修订）', 'P-35'),
    'vocational_policy': ('国家职业教育改革实施方案（国发〔2019〕4号）', 'P-36'),
}
# 九大分类默认二级分类（分类题不归入政策题库，但仍要有二级分类）
CATEGORY_SUB = {
    '职业教育法律法规': '职业教育相关法规',
    '国家职业教育政策': '国家职业教育改革',
    '教育学理论': '教育基本理论',
    '教育心理学': '学习理论',
    '职业教育重要人物': '中国职业教育代表人物',
    '领导人关于教育的重要讲话': '立德树人',
    '时事政治': '国家重要政策',
    '教育相关时政': '职业教育改革',
    '综合模拟题': '全科综合考试',
    '综合模拟考试': '全科综合考试',
}
STAR_LABEL = {5: '五星必考重点', 4: '四星高频考点', 3: '三星重要考点', 2: '二星一般考点', 1: '一星了解即可'}

# ima 知识库核实后的官方原文与元数据（由 scripts/import_ima_docs.py 生成）
GEN = os.path.join(ROOT, 'scripts', 'generated')
IMA_META = {}
IMA_SECTIONS = {}
if os.path.exists(os.path.join(GEN, 'ima_meta.json')):
    with open(os.path.join(GEN, 'ima_meta.json'), encoding='utf-8') as _f:
        IMA_META = json.load(_f)
if os.path.exists(os.path.join(GEN, 'ima_sections.json')):
    with open(os.path.join(GEN, 'ima_sections.json'), encoding='utf-8') as _f:
        IMA_SECTIONS = json.load(_f)


def apply_ima_metadata():
    """把知识库核实的官方原文信息回填到目录定义与已有政策详情页记录。"""
    for p in ALL:
        m = IMA_META.get(p['id'])
        if not m:
            continue
        p['issuingDepartment'] = m['dept'] or p['issuingDepartment']
        p['documentNumber'] = m['docno'] or p['documentNumber']
        p['date'] = m['date'] or p['date']
        p['sourceUrl'] = m['url']
        p['originalHtml'] = m['originalHtml']
        p['originalFile'] = m.get('originalFile') or p['originalFile']
        p['originalStatus'] = 'verified'
        p['verified'] = True
        p['status'] = 'current' if m['kind'] != 'report' else 'unverified'
        p['imaMediaId'] = m['media']
        p['originalCharCount'] = m['charCount']
        if m.get('sourceNote'):
            p['sourceNote'] = m['sourceNote']
        secs = IMA_SECTIONS.get(p['id'], [])
        heads = [s['title'] for s in secs if s['title'] != '全文' and len(s['title']) <= 40]
        p['keyPoints'] = p['keyPoints'] or heads[:8]
        if not p['summary']:
            first = next((x['paragraphs'][0] for x in secs if x['paragraphs']), '')
            p['summary'] = (first[:180] + '…') if len(first) > 180 else first
    # 目录里 linkedPolicyId 指向已有政策记录的，同步更新那份 Policy 记录
    linked = {p['linkedPolicyId']: p for p in ALL if p['linkedPolicyId'] and p['id'] in IMA_META}
    if not linked:
        return
    for fn in sorted(os.listdir(os.path.join(DATA, 'policies'))):
        if not fn.endswith('.json') or fn == 'catalog_policies.json':
            continue
        rel = 'policies/' + fn
        rows = read_json(rel)
        changed = False
        for r in rows:
            p = linked.get(r.get('id'))
            if not p:
                continue
            r['catalogId'] = p['id']
            r['documentNumber'] = r.get('documentNumber') or p['documentNumber']
            r['sourceUrl'] = p['sourceUrl']
            r['originalHtml'] = p['originalHtml']
            r['originalAvailable'] = True
            r['verified'] = True
            r['status'] = 'current'
            r['imaMediaId'] = p['imaMediaId']
            secs = IMA_SECTIONS.get(p['id'], [])
            if secs:
                r['sections'] = secs
            heads = [s['title'] for s in secs if s['title'] != '全文' and len(s['title']) <= 40]
            r['keyPoints'] = r.get('keyPoints') or heads[:8]
            if p.get('sourceNote'):
                r['catalogNote'] = p['sourceNote']
            changed = True
        if changed:
            write_json(rel, rows)


# 同一题库内题目顺序：全部单选 → 全部多选 → 全部判断 → 填空（组内保持原有顺序）
QUESTION_TYPE_ORDER = {'single': 0, 'multiple': 1, 'judge': 2, 'blank': 3}


def sort_by_type(rows):
    return sorted(rows, key=lambda q: QUESTION_TYPE_ORDER.get(q.get('type'), 9))


def write_json(rel, rows):
    p = os.path.join(DATA, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)


def read_json(rel):
    with open(os.path.join(DATA, rel), encoding='utf-8') as f:
        return json.load(f)


CORE_DOCS = ('职业教育法', '国家职业教育改革实施方案',
             '关于推动现代职业教育高质量发展的意见', '关于深化现代职业教育体系建设改革的意见')


def star_of(q):
    """星级：依据政策核心程度、重要数字、易错程度评定；不虚构公开考试频次。"""
    if q.get('verified') is False:
        return 1
    imp, diff = q.get('importance'), q.get('difficulty')
    core = any(h in (q.get('source') or '') for h in CORE_DOCS)
    if imp == 'high' and (diff == 'hard' or core):
        return 5   # 核心政策的重点条款：按政策本身核心程度评定，不声称考试频次
    if imp == 'high':
        return 4
    if imp == 'medium':
        return 3
    return 2


def star_reason(q, star):
    bits = ['依据政策核心程度、重要数字/时间与易混程度评定']
    if q.get('importance') == 'high':
        bits.append('该知识点为政策核心表述')
    if star == 5 and any(h in (q.get('source') or '') for h in CORE_DOCS):
        bits.append('所属文件为职业教育核心法律/政策，条款本身属必考重点')
    if q.get('difficulty') == 'hard':
        bits.append('属于易混淆或综合应用考点')
    if q.get('verified') is False:
        bits.append('资料待核实，仅作了解')
    bits.append('暂无可靠公开考试频次证据，不声称历年考试出现次数')
    return '；'.join(bits) + '。'


def attribute(q, bank_key):
    """返回 (catalogId, 归属是否明确)。归属不明确则不进入任何政策题库。"""
    blob = f"{q.get('policyName', '')}|{q.get('source', '')}"
    for hint, cid in POLICY_HINTS:
        if hint in blob:
            return cid, True
    default = BANK_DEFAULT.get(bank_key)
    if default and default[0] == q.get('source', ''):
        return default[1], True
    return '', False


def question_files():
    """主题库文件 + ima 知识库原文衍生的政策专项题库（按文件名即目录 ID 归属）。"""
    out = []
    for f in sorted(os.listdir(QDIR)):
        if f.endswith('.json'):
            out.append(('questions/' + f, f[:-5], ''))
    sub = os.path.join(QDIR, 'ima')
    if os.path.isdir(sub):
        for f in sorted(os.listdir(sub)):
            if f.endswith('.json'):
                out.append(('questions/ima/' + f, 'ima_' + f[:-5], f[:-5]))
    return out


def enrich_questions():
    """回填题目标准字段并写回原题库文件；返回全部题目与政策归属映射。"""
    all_q, buckets = [], {}
    for rel, bank, forced in question_files():
        rows = read_json(rel)
        for q in rows:
            cid, confirmed = (forced, True) if forced else attribute(q, bank)
            q['policyId'] = cid
            q['catalogId'] = cid
            q['attributionConfirmed'] = confirmed
            cat = q.get('category', '')
            if cid:
                entry = next((p for p in ALL if p['id'] == cid), None)
                q['subCategory'] = entry['subCategory'] if entry else CATEGORY_SUB.get(cat, '')
                q['sourceDocument'] = entry['name'] if entry else q.get('source', '')
            else:
                q['subCategory'] = CATEGORY_SUB.get(cat, '')
                q['sourceDocument'] = q.get('source', '')
            q['sourceArticle'] = q.get('source', '') or '原文条款待核实'
            q['questionOrigin'] = 'original_derivation'
            q['classicQuestion'] = False           # 无可核实公开原题来源，一律不显示经典题标签
            star = star_of(q)
            q['examFrequency'] = star
            q['examFrequencyLabel'] = STAR_LABEL[star]
            q['frequencyEvidence'] = []
            q['starReason'] = star_reason(q, star)
            q['star'] = star
            all_q.append(q)
            if cid:
                buckets.setdefault(cid, []).append(q)
        write_json(rel, sort_by_type(rows))
    return all_q, buckets


def catalog_policies():
    """目录中没有现有政策记录的条目，生成标准 Policy 记录，供独立详情页使用。"""
    rows = []
    for p in ALL:
        if p['linkedPolicyId']:
            continue
        status = p['status']
        rows.append({
            'id': p['id'],
            'title': p['name'],
            'category': p['category'],
            'issuingDepartment': p['issuingDepartment'],
            'documentNumber': p['documentNumber'],
            'publishDate': p['date'],
            'effectiveDate': '',
            'summary': p['summary'] or '本站尚未核实该文件的正式原文，暂不提供摘要与原文内容；请通过官方来源链接查阅。',
            'keyPoints': p['keyPoints'],
            'keywords': [p['subCategory']] if p['subCategory'] else [],
            'sourceUrl': p['sourceUrl'],
            'originalFile': p['originalFile'],
            'originalHtml': p['originalHtml'] or '',
            'originalAvailable': p['originalStatus'] == 'verified',
            'relatedQuestionIds': [],
            'verified': p['verified'],
            'status': status,
            'updatedAt': TODAY,
            'importantNumbers': p['importantNumbers'],
            'confusable': p['confusable'],
            'catalogNote': p['note'],
            'quotaNote': '' if p['quotaConfirmed'] else '题量待确认（本站自主规划，不冒充截图原始要求）',
        })
        if p['id'] in IMA_META:
            m = IMA_META[p['id']]
            rows[-1].update({
                'imaMediaId': m['media'],
                'originalCharCount': m['charCount'],
                'sourceNote': m.get('sourceNote', ''),
                'sections': IMA_SECTIONS.get(p['id'], []),
            })
    return rows


def build():
    apply_ima_metadata()
    all_q, buckets = enrich_questions()
    cat_rows = [dict(c) for c in CATEGORIES]
    write_json('categories.json', cat_rows)

    # 政策独立题库文件：每份目录条目一个文件，题目 ID 全局唯一且不跨政策复用
    os.makedirs(BANK_DIR, exist_ok=True)
    seen = {}
    for p in ALL:
        cid = p['id']
        qs = sort_by_type(buckets.get(cid, []))
        for q in qs:
            if q['id'] in seen and seen[q['id']] != cid:
                raise RuntimeError(f"题目 {q['id']} 被计入多个政策题库: {seen[q['id']]} / {cid}")
            seen[q['id']] = cid
        write_json(f'questions/policies/{cid}.json', qs)

    cat_entries = []
    for p in ALL:
        qs = buckets.get(p['id'], [])
        stars = Counter(q['examFrequency'] for q in qs)
        d = dict(p)
        d.update({
            'bankPath': f'questions/policies/{p["id"]}.json',
            'detailPath': f'/study/policy/{p["linkedPolicyId"] or p["id"]}',
            'questionCount': len(qs),
            'effectiveQuestionCount': len({q['id'] for q in qs if q.get('verified') and q.get('explanation')}),
            'classicCount': sum(1 for q in qs if q.get('classicQuestion')),
            'starCounts': {str(k): stars.get(k, 0) for k in range(5, 0, -1)},
            'knowledgeCoverage': sorted({kp for q in qs for kp in q.get('knowledgePoints', [])}),
            'hasIndependentBank': True,
            'lastChecked': TODAY,
        })
        cat_entries.append(d)
    write_json('policies_catalog.json', cat_entries)
    write_json('policies/catalog_policies.json', catalog_policies())

    # manifest 追加数据源（政策题库文件按目录按需加载，不登记为 questions 源，避免同 ID 重复计数）
    m = read_json('manifest.json')
    m['categoryTree'] = [{'id': c['id'], 'name': c['name'], 'subCategories': c['subCategories']} for c in CATEGORIES]
    m['quotaSummary'] = {
        'policyTotal': len(POLICY_LIST),
        'quotaConfirmedCount': sum(1 for p in POLICY_LIST if p['quotaConfirmed']),
        'quotaPendingCount': sum(1 for p in POLICY_LIST if not p['quotaConfirmed']),
        'minQuestionsTotal': sum(p['minQuestions'] for p in POLICY_LIST if p['quotaConfirmed']),
        'autonomousQuestionsTotal': sum(p['minQuestions'] for p in POLICY_LIST if not p['quotaConfirmed']),
        'effectiveQuestionsTotal': len(all_q),
    }
    extra = [
        {'id': 'cat-nine', 'kind': 'categories', 'category': '全站分类', 'name': '九大分类与二级分类',
         'path': 'categories.json', 'count': len(cat_rows), 'updatedAt': TODAY,
         'description': '九大一级分类及全部二级分类', 'enabled': True},
        {'id': 'catalog-41', 'kind': 'catalog', 'category': '政策目录', 'name': '政策资料完整目录与题量对照',
         'path': 'policies_catalog.json', 'count': len(cat_entries), 'updatedAt': TODAY,
         'description': '41 份截图资料 + 其他重要政策，含最低题量、有效题量、达标状态', 'enabled': True},
        {'id': 'p-catalog', 'kind': 'policies', 'category': '政策文件', 'name': '目录新增政策详情页数据',
         'path': 'policies/catalog_policies.json', 'count': len(catalog_policies()), 'updatedAt': TODAY,
         'description': '尚未在原有政策库中登记的文件，状态一律按核验结果标注', 'enabled': True},
    ]
    # ima 知识库官方原文衍生的政策专项题库：每份政策一个独立文件，启动即按 manifest 加载
    for rel, _bank, forced in question_files():
        if not forced:
            continue
        entry = next((p for p in ALL if p['id'] == forced), None)
        extra.append({
            'id': f'ima-{forced}', 'kind': 'questions',
            'category': entry['category'] if entry else '国家职业教育政策',
            'name': f'{entry["name"][:24] if entry else forced} 政策专项题库（官方原文衍生）',
            'path': rel, 'count': len(read_json(rel)), 'updatedAt': TODAY,
            'description': '依据 ima 知识库核实的官方政策原文逐条挖掘考点，含原文条款出处与详细解析',
            'enabled': True,
        })
    m['sources'] = [s for s in m['sources'] if s['id'] not in {e['id'] for e in extra}] + extra
    write_json('manifest.json', m)

    print(f'九大分类 {len(cat_rows)} 个，二级分类 {sum(len(c["subCategories"]) for c in cat_rows)} 个')
    print(f'政策目录 {len(cat_entries)} 条（截图 {len(POLICY_LIST)} + 其他 {len(ADDITIONAL)}）')
    print(f'政策独立题库 {len(cat_entries)} 个文件；已归属政策题目 {len(seen)} 道 / 全部题目 {len(all_q)} 道')
    print(f'截图明确最低题量合计 {m["quotaSummary"]["minQuestionsTotal"]} 题；自主规划 {m["quotaSummary"]["autonomousQuestionsTotal"]} 题')
    return cat_entries


if __name__ == '__main__':
    build()
