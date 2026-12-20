# -*- coding: utf-8 -*-
"""数据登记中心：所有题目/资料定义模块与构建器共用同一份实例"""
import os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = date.today().isoformat()

BANK_DEFAULTS = {
    'vocational_law': dict(category='职业教育法律法规', subject='职业教育法律法规', source='中华人民共和国职业教育法（2022年修订）',
                           source_url='https://www.moe.gov.cn/jyb_sjzl/sjzl_zcfg/zcfg_jyfl/202204/t20220421_620064.html', date='2022-04-20'),
    'vocational_policy': dict(category='国家职业教育政策', subject='国家职业教育政策', source='国家职业教育改革实施方案（国发〔2019〕4号）',
                              source_url='https://www.gov.cn/zhengce/zhengceku/2019-02/13/content_5365341.htm', date='2019-01-24'),
    'education_theory': dict(category='教育学理论', subject='教育学', source='教育学基本理论（通行教材知识）',
                             source_url='https://www.moe.gov.cn/', date=''),
    'psychology': dict(category='教育学理论', subject='教育心理学', source='教育心理学（通行教材知识）',
                       source_url='https://www.moe.gov.cn/', date=''),
    'current_affairs': dict(category='时事政治', subject='时事政治', source='国家公开文件与权威媒体报道',
                            source_url='https://www.gov.cn/', date=''),
    'education_news': dict(category='教育相关时政', subject='教育时政', source='教育部公开发布信息',
                           source_url='https://www.moe.gov.cn/', date=''),
    'vocational_people': dict(category='职业教育重要人物', subject='教育人物', source='教育史与职业教育史通行资料',
                              source_url='https://www.moe.gov.cn/', date=''),
    'leaders_speeches': dict(category='领导人关于教育的重要讲话', subject='重要论述', source='新华社公开报道',
                             source_url='https://www.gov.cn/', date=''),
    'comprehensive': dict(category='综合模拟题', subject='综合知识', source='职业教育考试综合知识',
                          source_url='https://www.moe.gov.cn/', date=''),
}

QUESTIONS = {k: [] for k in BANK_DEFAULTS}
CONTENT = {}


def add(bank, qid, question, options, answer, explanation, kps, **kw):
    """登记一道题。answer 为字符串（如 'A' / 'ACD'）或列表。"""
    d = BANK_DEFAULTS[bank]
    ans = list(answer) if isinstance(answer, str) else list(answer)
    vals = list(options.values())
    is_judge = kw.get('type') == 'judge' or (len(options) == 2 and any('正确' in str(v) for v in vals) and any('错误' in str(v) for v in vals))
    qtype = kw.get('type') or ('multiple' if len(ans) > 1 else 'judge' if is_judge else 'single')
    rec = {
        'id': qid,
        'category': kw.get('category', d['category']),
        'subject': kw.get('subject', d['subject']),
        'type': qtype,
        'question': question,
        'options': options,
        'answer': ans,
        'explanation': explanation,
        'knowledgePoints': kps if isinstance(kps, list) else kps.split('|'),
        'difficulty': kw.get('diff', 'medium'),
        'importance': kw.get('imp', 'high'),
        'source': kw.get('source', d['source']),
        'sourceUrl': kw.get('source_url', d['source_url']),
        'publishDate': kw.get('date') or d['date'] or TODAY,
        'verified': kw.get('verified', True),
        'status': kw.get('status', 'current' if kw.get('verified', True) else 'unverified'),
        'updatedAt': TODAY,
    }
    for k in ('year', 'policyName', 'chapter'):
        if k in kw:
            rec[k] = kw[k]
    QUESTIONS[bank].append(rec)


def content(key, rows):
    """登记一组资料内容（政策/理论/人物/时政/讲话/考点/试卷/公告）。"""
    CONTENT[key] = rows
    for r in rows:
        r.setdefault('updatedAt', TODAY)
        r.setdefault('verified', True)
