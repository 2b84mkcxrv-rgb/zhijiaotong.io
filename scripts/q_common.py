# -*- coding: utf-8 -*-
"""题目登记的简写工具"""
from data_registry import add

PREFIX = {
    'vocational_law': 'VLAW',
    'vocational_policy': 'VPOL',
    'education_theory': 'EDUT',
    'psychology': 'PSYC',
    'current_affairs': 'CAFF',
    'education_news': 'ENEW',
    'vocational_people': 'PEOP',
    'leaders_speeches': 'SPCH',
    'comprehensive': 'COMP',
}
_COUNTER = {}


def O(*values):
    """把位置参数转成 {'A':..,'B':..} 选项对象"""
    return {chr(65 + i): v for i, v in enumerate(values)}


def Q(bank, stem, opts, ans, exp, kps, **kw):
    """登记题目并自动生成稳定 ID"""
    _COUNTER[bank] = _COUNTER.get(bank, 0) + 1
    qid = f'{PREFIX[bank]}-{_COUNTER[bank]:06d}'
    add(bank, qid, stem, O(*opts) if isinstance(opts, (list, tuple)) else opts, ans, exp, kps, **kw)
    return qid
