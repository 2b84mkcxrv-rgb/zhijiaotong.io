# -*- coding: utf-8 -*-
"""职教通 · 公共数据构建器
把 scripts/questions_def.py、scripts/content_def.py 中维护的内容，
输出为 public/data/ 下彼此独立的 JSON 文件，并自动生成 manifest.json。
新增资料：在 content/questions 定义中增加条目（或新增 JSON 后登记 manifest），无需改网页代码。
用法： python scripts/build_data.py
"""
import json
import os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'data')
TODAY = date.today().isoformat()
VERSION = '1.0.0'

# 一级分类（题库页分类树）
CATEGORIES = [
    {'id': 'law', 'name': '职业教育法律法规', 'icon': 'Scale', 'description': '职业教育法、教育法、教师法等法律法规'},
    {'id': 'policy', 'name': '国家职业教育政策', 'icon': 'Landmark', 'description': '国家职教改革、高质量发展、体系建设改革等政策'},
    {'id': 'docs', 'name': '职业教育重要文件', 'icon': 'FileText', 'description': '按文件名称、发布时间、发布部门梳理的重要文件'},
    {'id': 'theory', 'name': '教育学理论', 'icon': 'BookOpen', 'description': '教育学、教育心理学、职业教育学与课程教学论'},
    {'id': 'people', 'name': '职业教育重要人物', 'icon': 'Users', 'description': '中外教育家、职业教育代表人物与教育心理学家'},
    {'id': 'speeches', 'name': '领导人关于教育的重要讲话', 'icon': 'Mic2', 'description': '关于教育、职业教育、教师队伍、教育强国的重要论述'},
    {'id': 'affairs', 'name': '时事政治', 'icon': 'Globe2', 'description': '国家重要会议、规划、科技与人才发展等时政'},
    {'id': 'edunews', 'name': '教育相关时政', 'icon': 'Newspaper', 'description': '教育部政策、教育强国建设、教育数字化等教育时政'},
    {'id': 'keypoints', 'name': '职教考试重点', 'icon': 'Star', 'description': '高频考点、必背知识点、易混淆知识点、重要数字'},
    {'id': 'mock', 'name': '综合模拟题', 'icon': 'ClipboardCheck', 'description': '跨分类综合练习与模拟试题'},
]

# 数据集登记：id / kind / category / name / path / description
SOURCES = [
    ('q-vocational-law', 'questions', '职业教育法律法规', '职业教育法律法规题库', 'questions/vocational_law.json', '以职业教育法、教育法、高等教育法、教师法、民办教育促进法等为依据的题目'),
    ('q-vocational-policy', 'questions', '国家职业教育政策', '国家职业教育政策题库', 'questions/vocational_policy.json', '职教20条、高质量发展意见、体系建设改革意见、双师型队伍、产教融合等政策题目'),
    ('q-education-theory', 'questions', '教育学理论', '教育学理论题库', 'questions/education_theory.json', '教育学基本理论、教学原则与方法、德育、课程与职业教育学'),
    ('q-psychology', 'questions', '教育学理论', '教育心理学题库', 'questions/psychology.json', '教育心理学、学习理论、学生心理发展与教师专业发展'),
    ('q-current-affairs', 'questions', '时事政治', '时事政治题库', 'questions/current_affairs.json', '国家重要会议、重大规划、科技创新与人才发展时政'),
    ('q-education-news', 'questions', '教育相关时政', '教育时政题库', 'questions/education_news.json', '教育部最新政策、教育强国建设、教育数字化、职业院校发展'),
    ('q-vocational-people', 'questions', '职业教育重要人物', '职教人物与教育家题库', 'questions/vocational_people.json', '中外教育家、职业教育代表人物及其理论著作'),
    ('q-leaders-speeches', 'questions', '领导人关于教育的重要讲话', '领导人重要讲话题库', 'questions/leaders_speeches.json', '关于教育、职业教育、教师队伍、技能人才与教育强国的重要论述'),
    ('q-comprehensive', 'questions', '综合模拟题', '职教考试重点与综合题库', 'questions/comprehensive.json', '高频考点、易混淆知识点、重要数字与跨分类综合练习'),

    ('p-laws', 'policies', '职业教育法律法规', '法律法规原文', 'policies/laws.json', '法律全文与法规文件'),
    ('p-national', 'policies', '国家职业教育政策', '国家职业教育政策', 'policies/national_policies.json', '党中央国务院印发的职教重大政策'),
    ('p-moe', 'policies', '职业教育重要文件', '教育部文件', 'policies/education_department.json', '教育部等部门发布的重要文件'),
    ('p-teacher', 'policies', '职业教育重要文件', '教师队伍建设文件', 'policies/teacher_development.json', '双师型教师队伍与教师发展文件'),
    ('p-industry', 'policies', '职业教育重要文件', '产教融合文件', 'policies/industry_education.json', '产教融合、校企合作、现场工程师等文件'),
    ('p-reform', 'policies', '职业教育重要文件', '职业教育教学改革文件', 'policies/education_reform.json', '教学改革、评价改革与教育强国相关文件'),

    ('t-education', 'theory', '教育学理论', '教育学理论知识', 'theory/education.json', '教育学基本理论、教学原则、德育与课程论'),
    ('t-psychology', 'theory', '教育学理论', '教育心理学知识', 'theory/psychology.json', '学习理论、认知发展、学习动机'),
    ('t-vocational', 'theory', '教育学理论', '职业教育学知识', 'theory/vocational_education.json', '职业教育学、职教教学理论、产教融合理论'),

    ('pe-chinese', 'people', '职业教育重要人物', '中国近现代教育家', 'people/chinese_educators.json', '黄炎培、陶行知、蔡元培、陈鹤琴等'),
    ('pe-foreign', 'people', '职业教育重要人物', '国外教育学家与心理学家', 'people/foreign_educators.json', '夸美纽斯、赫尔巴特、杜威、皮亚杰等'),
    ('pe-vocational', 'people', '职业教育重要人物', '国内职业教育代表人物', 'people/vocational_experts.json', '中华职业教育社与职业教育实践人物'),

    ('ca-national', 'current_affairs', '时事政治', '国家重要时政', 'current_affairs/national.json', '国家重要会议与重大规划'),
    ('ca-education', 'current_affairs', '教育相关时政', '教育时政要闻', 'current_affairs/education.json', '教育部政策与教育强国建设进展'),
    ('ca-vocational', 'current_affairs', '教育相关时政', '职业教育时政', 'current_affairs/vocational_education.json', '职业院校发展、技能人才培养、世界职教发展'),

    ('s-education', 'speeches', '领导人关于教育的重要讲话', '关于教育的重要论述', 'speeches/education_speeches.json', '全国教育大会、教育强国、教师队伍建设相关论述'),
    ('s-vocational', 'speeches', '领导人关于教育的重要讲话', '关于职业教育的重要论述', 'speeches/vocational_education_speeches.json', '职业教育、技能人才、产教融合相关重要指示'),

    ('k-points', 'knowledge', '职教考试重点', '考试重点知识卡', 'knowledge/exam_points.json', '高频考点、必背数字、易混概念、重要时间节点'),
    ('e-mock', 'exams', '综合模拟题', '模拟试卷模板', 'exams/mock_exams.json', '可自定义题量与时间的专项/综合试卷'),
    ('n-news', 'news', '首页', '网站公告', 'news/announcements.json', '版本更新与数据更新公告'),
]

# 数据容器统一由 data_registry 提供（避免 __main__ 与 import 产生双实例）
from data_registry import QUESTIONS, CONTENT, add, content, TODAY  # noqa: E402


# 同一题库内题目顺序：全部单选 → 全部多选 → 全部判断 → 填空（组内保持登记顺序）
QUESTION_TYPE_ORDER = {'single': 0, 'multiple': 1, 'judge': 2, 'blank': 3}


def sort_by_type(rows):
    return sorted(rows, key=lambda q: QUESTION_TYPE_ORDER.get(q.get('type'), 9))


def write_json(rel, rows):
    path = os.path.join(DATA, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    print(f'{rel:52s} {len(rows):4d} 条/字段')


def main():
    import questions_def  # noqa: F401  （内部调用 add/content 登记数据）
    import content_def    # noqa: F401

    # 政策原文章节注入
    doc_sections_path = os.path.join(ROOT, 'scripts', 'generated', 'doc_sections.json')
    if os.path.exists(doc_sections_path):
        ds = json.load(open(doc_sections_path, encoding='utf-8'))
        for key, rows in CONTENT.items():
            for r in rows:
                if r.get('id') in ds and 'sections' in r:
                    r['sections'] = ds[r['id']]['sections']

    # 自动关联：政策 → 相关题目（按政策名称/出处匹配），避免手工维护出错
    all_q = [q for rows in QUESTIONS.values() for q in rows]
    title_keys = {
        'POLICY-001': '职业教育法', 'POLICY-002': '国家职业教育改革实施方案',
        'POLICY-003': '关于推动现代职业教育高质量发展的意见',
        'POLICY-004': '关于深化现代职业教育体系建设改革的意见',
        'POLICY-M01': '现场工程师', 'POLICY-M02': '11项', 'POLICY-N04': '教育强国建设规划纲要',
    }
    for path, rows in CONTENT.items():
        if not path.startswith('policies/'):
            continue
        for p in rows:
            keys = [k for k in (title_keys.get(p['id']), p.get('documentNumber')) if k and k != '无']
            keys.append(p['title'][:8])
            hit = set()
            for q in all_q:
                blob = f"{q.get('policyName','')}|{q.get('source','')}|{q.get('explanation','')}"
                if any(k in blob for k in keys):
                    hit.add(q['id'])
            p['relatedQuestionIds'] = sorted(hit)[:40]

    # 自动填充模拟试卷题目：按分类抽题，全真卷跨分类抽题
    for tpl in CONTENT.get('exams/mock_exams.json', []):
        cat = tpl['category']
        if cat == '综合模拟题':
            pool = all_q
        else:
            pool = [q for q in all_q if q['category'] == cat]
        if len(pool) < tpl['questionCount']:
            pool = all_q
        step = max(1, len(pool) // tpl['questionCount'])
        tpl['questionIds'] = [q['id'] for q in pool[::step]][:tpl['questionCount']]

    path_to_key = {
        'questions/vocational_law.json': 'vocational_law',
        'questions/vocational_policy.json': 'vocational_policy',
        'questions/education_theory.json': 'education_theory',
        'questions/psychology.json': 'psychology',
        'questions/current_affairs.json': 'current_affairs',
        'questions/education_news.json': 'education_news',
        'questions/vocational_people.json': 'vocational_people',
        'questions/leaders_speeches.json': 'leaders_speeches',
        'questions/comprehensive.json': 'comprehensive',
    }
    for s in SOURCES:
        sid, kind, cat, name, path, desc = s
        rows = QUESTIONS[path_to_key[path]] if path in path_to_key else CONTENT.get(path, [])
        if path in path_to_key:
            rows = sort_by_type(rows)
        write_json(path, rows)

    manifest = {
        'app': '职教通',
        'dataVersion': VERSION,
        'generatedAt': TODAY,
        'categories': CATEGORIES,
        'sources': [
            {'id': s[0], 'kind': s[1], 'category': s[2], 'name': s[3], 'path': s[4],
             'count': len(QUESTIONS[path_to_key[s[4]]]) if s[4] in path_to_key else len(CONTENT.get(s[4], [])),
             'updatedAt': TODAY, 'description': s[5], 'enabled': True}
            for s in SOURCES
        ],
    }
    write_json('manifest.json', manifest)  # manifest 为对象
    print(f'\n题目总数: {sum(len(v) for v in QUESTIONS.values())}')
    print(f'资料总数: {sum(len(v) for v in CONTENT.values())}')
    print(f'数据集: {len(manifest["sources"])} 个 | 数据版本 {VERSION}')

    # 完整目录（分类 / 41 份政策 / 题量对照 / 政策独立题库 / 题目标准字段回填）
    import build_catalog
    build_catalog.build()


if __name__ == '__main__':
    main()
