# -*- coding: utf-8 -*-
"""依据 ima 知识库核实后的官方政策原文，逐份生成独立题库题目。

命题原则（对应需求第八节 B 渠道、第九节挖空逻辑、第二十五节质量与去重）：
- 考查单元 = 原文中的一个条款/句子，一题只考一个明确考点，不把同一句改几个字凑多题；
- 挖空优先选重要数字、时间、责任主体、条件、固定表述、并列要点等常考成分；
- 干扰项一律取自**同一份政策原文**其他条款的同类真实表述（相近数字、相似概念、
  不同机构、不同责任主体、相似但不完全相同的原文内容），不编造荒谬选项；
- 每题解析引用原文句子，并逐项说明干扰项出自何处、为何不适用于本题；
- 所有题目 questionOrigin=policy_original_derivation、classicQuestion=False，
  不冒充公开真题；星级依据政策核心程度/重要数字/易混程度，不虚构考试频次。

输出：public/data/questions/ima/<目录ID>.json（由 build_catalog.py 登记进 manifest）。
"""
import os
import re
import json
import random
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'scripts', 'generated')
DATA = os.path.join(ROOT, 'public', 'data')
OUT = os.path.join(DATA, 'questions', 'ima')
TODAY = '2026-12-20'
STAR_LABEL = {5: '五星必考重点', 4: '四星高频考点', 3: '三星重要考点', 2: '二星一般考点', 1: '一星了解即可'}

with open(os.path.join(GEN, 'ima_meta.json'), encoding='utf-8') as f:
    META = json.load(f)
with open(os.path.join(GEN, 'ima_sections.json'), encoding='utf-8') as f:
    SECTIONS = json.load(f)
with open(os.path.join(DATA, 'policies_catalog.json'), encoding='utf-8') as f:
    CATALOG = {c['id']: c for c in json.load(f)}

# ---------------------------------------------------------------- 原文句子切分
BAD = ('此件公开发布', '扫一扫', '责任编辑', '各省、自治区、直辖市人民政府，国务院各部委',
       '目 录', '目　录', '重点任务分工', '序号', '责任单位', '信息来源', '附件：',
       '国务院办公厅', '教育部　　　', '2025年1月21日', '（此件', '版权所有',
       '各省、自治区、直辖市', '自治区、直辖市', '新疆生产建设兵团', '现将《', '印发给你们',
       '的通知', '联系人', '电子邮箱', '联系电话', '邮政编码', '邮编', '答记者问', '点击右上角',
       '扫描二维码', '关注我们', '来源：', '编辑：', '审核：', '发布：')
SENT_SPLIT = re.compile(r'(?<=[。！？；])')
CN = re.compile(r'[\u4e00-\u9fa5]')


def sentences(paras, section):
    out = []
    for p in paras:
        for s in SENT_SPLIT.split(p):
            s = s.strip().strip('　 ')
            n = len(CN.findall(s))
            if n < 14 or n > 190:
                continue
            if any(b in s for b in BAD):
                continue
            # 纯落款、纯标题、纯目录
            if not re.search(r'[。；，、：]', s) and n < 30:
                continue
            if re.match(r'^(第[一二三四五六七八九十百零〇\d]+[章条]|附件|[一二三四五六七八九十]+、)\s*$', s):
                continue
            out.append({'text': s, 'section': section})
    return out


def units(cid):
    seen, out = set(), []
    for sec in SECTIONS.get(cid, []):
        for u in sentences(sec['paragraphs'], sec['title']):
            key = re.sub(r'\s+', '', u['text'])
            if key in seen:
                continue
            seen.add(key)
            out.append(u)
    return out

# ---------------------------------------------------------------- 关键成分与干扰项池
NUM_RE = re.compile(
    r'(?:不少于|不低于|达到|超过|约|共|近|每年|至少)?\d+(?:\.\d+)?'
    r'(?:%|％|年|月|日|所|个|条|章|倍|万人|人次|亿元|万元|课时|以上|左右|家|项|类|万名|万|批)')
QUOTE_RE = re.compile(r'[「“《]([^」”》]{2,24})[」”》]')
ORG_WORDS = [
    '国务院教育行政部门', '人力资源社会保障行政部门', '国务院办公厅', '中共中央办公厅',
    '国家发展改革委', '教育部办公厅', '教育部', '财政部', '人力资源社会保障部',
    '县级以上地方人民政府', '县级以上人民政府', '省级人民政府', '地方各级人民政府',
    '各级人民政府', '行业主管部门', '行业组织', '产教融合型企业', '规模以上企业',
    '市域产教联合体', '行业产教融合共同体', '职业学校', '职业培训机构', '职业学校和职业培训机构',
    '普通高等学校', '高等职业学校', '中等职业学校', '企业', '事业单位', '中华职业教育社',
    '国务院', '全国人民代表大会常务委员会', '国家职业教育智慧教育平台',
    '职业教育国家学分银行', '国家级职业教育教师和校长培训基地',
]
LIST_SPLIT = re.compile(r'[、，,；;]|以及|和(?![谐平])')
KEY_HINT = ('应当', '不得', '必须', '可以', '由', '实行', '建立', '健全', '完善', '推进',
            '支持', '鼓励', '纳入', '按照', '负责', '明确', '规定', '原则', '目标', '任务')
# 只有含实质性政策词义的短语才可作为考点/选项，避免虚词、连接词、残句凑数
SUBSTANTIVE = re.compile(
    r'(性|化|制|度|体系|机制|建设|改革|培养|管理|评价|标准|计划|工程|行动|方案|能力|资源|'
    r'平台|基地|课程|教材|教师|学生|企业|学校|证书|学分|实习|实训|产教|校企|技能|人才|'
    r'质量|服务|监督|保障|试点|项目|任务|目标|原则|要求|措施|政策|制度|文件|规定|条例|'
    r'法律|责任|权利|义务|经费|投入|补助|奖励|资助|招聘|录用|就业|升学|发展|创新|合作|'
    r'融合|贯通|融通|认证|互认|转换|数字化|国际化|智能化|联合体|共同体|活动周|大赛|'
    r'本科|高职|中职|职业|教育|培训|岗位|工种|资格|学时|课时|比例|数据|监测|督导|'
    r'组织|部门|政府|机关|委员会|办公室|联盟|集团|工作室|中心|银行|证书|等级|学时)')
VAGUE = ('更重要的是', '同时', '因此', '进而', '为此', '此外', '另外', '也就是说', '总的来说',
         '一方面', '另一方面', '不仅', '而且', '但是', '并', '以及', '其中', '这些', '其', '该',
         '等等', '总负责', '综上', '目前', '当前', '未来', '下一步', '最终', '有效地', '更好地',
         '进一步', '尤其是', '特别是', '事实上', '换言之', '具体', '相关', '有关', '不同', '各类',
         '主要', '重点', '积极', '大力', '全面', '不断', '持续', '切实', '稳步', '有序')


def substantive(x):
    """判断短语是否为可作考点的实质性政策表述。"""
    if not x or len(x) < 3:
        return False
    if x in VAGUE or any(x.startswith(v) for v in VAGUE):
        return False
    if re.match(r'^第[一二三四五六七八九十百零〇\d]+[条章节]', x):
        return False
    if re.search(r'[〔〕：:”「」《》\d]{1}', x) and not NUM_RE.fullmatch(x):
        # 允许含书名号的固定文件名、含数字的比例，但不允许残句
        if re.search(r'[：:”「」〔〕]', x):
            return False
    if len(CN.findall(x)) < 2:
        return False
    return bool(SUBSTANTIVE.search(x))


BAD_END = ('等', '和', '与', '及', '的', '或', '在', '把', '将', '为', '是', '有', '对', '以',
           '并', '中', '上', '下', '纳入', '开展', '进行', '提出', '明确', '包括', '通过',
           '国家采取措施', '有关部门', '相关工作', '其他')


def balanced(x):
    """括号必须成对，避免把「直辖市教育厅(教委)」截成「直辖市教育厅(教委」。"""
    return x.count('（') + x.count('(') == x.count('）') + x.count(')')


def clean_option(x):
    """选项必须是完整、可作考点的政策短语，不能是被截断的残句。"""
    if not substantive(x):
        return False
    if '…' in x or not balanced(x):
        return False
    if len(x) < 4 or len(x) > 26 or x.endswith(BAD_END):
        return False
    if x.startswith(('进而', '从而', '因此', '并', '以及', '其中', '更重要的是')):
        return False
    # 结尾必须是名词性/完整表述的字，避免网页/句子切分产生的半截短语
    FULL_END = set('平况态势局式法术素益效路径群团队员长室院班卷念识验纲域区带圈链端网策措举排核查评聘录赛周')
    if x[-1] not in (NOUN_END | FULL_END) and not x[-1].isdigit():
        return False
    return True


def short_section(sec, name):
    """干净的条款标签，避免把长节标题截断后拼进题干与解析。"""
    s = (sec or '').strip()
    if not s or s == '全文':
        return '原文'
    if re.match(r'^第[一二三四五六七八九十百零〇\d]+[条章]', s):
        m = re.match(r'^(第[一二三四五六七八九十百零〇\d]+[条章])', s)
        return m.group(1)
    s = re.split(r'[、，,；;：:]', s)[0]
    if len(s) > 18:
        s = s[:18].rstrip('（( ') + '…'
    return s


def category_of(k):
    if NUM_RE.fullmatch(k or '') or re.match(r'^(?:不少于|不低于|达到|超过|约|共|近|每年|至少)?\d', k or ''):
        return 'num'
    if k in ORG_WORDS:
        return 'org'
    if k and (k.startswith('「') or k.startswith('“') or k.startswith('《')):
        return 'quote'
    return 'concept'


def phrase_candidates(s):
    """从一句话中抽取可做挖空/选项的真实短语（按考试常考成分优先级）。"""
    out = []

    def add(x, cat):
        x = (x or '').strip('　 ，,。；;：:、"“”「」《》（）()')
        if not x or len(x) < 2 or len(x) > 26:
            return
        if '…' in x or not balanced(x):
            return
        # 以介词/连词/副词性成分开头的切分残片不能作为选项或考点
        if x.startswith(('及时', '加快', '积极', '大力', '全面', '统筹', '协同', '共同', '进一步',
                         '持续', '不断', '切实', '有序', '稳步', '目标', '或者', '以及', '并且',
                         '同时', '从而', '因此')) or x[0] in '在对向为以把将由从于与和及或并而':
            return
        if cat == 'concept' and not clean_option(x):
            return
        if cat == 'quote' and not substantive(x):
            return
        if not CN.search(x):
            return
        if (x, cat) not in out:
            out.append((x, cat))

    for m in NUM_RE.finditer(s):
        add(m.group(0), 'num')
    for w in ORG_WORDS:
        if w in s:
            add(w, 'org')
    for m in QUOTE_RE.finditer(s):
        add('《' + m.group(1) + '》' if '《' in m.group(0) else m.group(1), 'quote')
    # 顿号/逗号切出的并列短语
    for part in LIST_SPLIT.split(s):
        part = part.strip()
        if 3 <= len(part) <= 20 and not re.search(r'[。；]', part):
            add(part, 'concept')
    # 「应当/不得/…」后的动宾短语：只取到下一个标点为止的完整片段，不按字数硬截断
    for h in KEY_HINT:
        i = s.find(h)
        if i >= 0:
            seg = re.split(r'[，,。；;：:！？]', s[i:])[0].strip()
            if 3 <= len(seg) <= 24:
                add(seg, 'concept')
    return out


def pick_key(s, skip=None):
    """挑一个最适合挖空的关键成分：优先数字/比例/时间、责任主体、固定表述。
    skip 用于同一条款再次命题时排除已考过的成分，保证考查角度不同。"""
    cands = phrase_candidates(s)
    if not cands:
        return None
    pri = {'num': 0, 'org': 1, 'quote': 2, 'concept': 3}
    scored = []
    for x, cat in cands:
        if skip and x in skip:
            continue
        if s.count(x) != 1:
            continue
        if len(x) >= len(s) * 0.6:
            continue
        # 太泛的片段不适合作为唯一考点
        if x in ('因此', '同时', '有关部门', '相关工作', '其他', '以上') or len(x) < 3:
            continue
        score = pri[cat] * 10 + (0 if cat == 'num' else min(8, abs(len(x) - 8)))
        scored.append((score, x, cat))
    if not scored:
        return None
    scored.sort(key=lambda t: (t[0], -len(t[1])))
    _, key, cat = scored[0]
    return key, cat


def build_pool(us):
    """同政策全文的同类真实表述池，按类别分组，供干扰项与多选选项使用。"""
    pool = {'num': [], 'org': [], 'quote': [], 'concept': [], 'items': []}
    for u in us:
        for x, cat in phrase_candidates(u['text']):
            if x not in pool[cat]:
                pool[cat].append(x)
        for x in list_items(u['text']):
            if x not in pool['items']:
                pool['items'].append(x)
    return pool


def distractors(key, cat, pool, rng, n=3):
    cands = [x for x in pool.get(cat, []) if x != key and abs(len(x) - len(key)) <= 12]
    if len(cands) < n:
        cands += [x for x in pool.get('concept', []) if x != key and x not in cands]
    # 与正确项字面过于接近的不作为干扰项（避免歧义答案）
    cands = [x for x in cands if not (x in key or key in x)]
    rng.shuffle(cands)
    picked = []
    for x in cands:
        if all(not (x in y or y in x) for y in picked):
            picked.append(x)
        if len(picked) == n:
            break
    return picked

# ---------------------------------------------------------------- 星级 / 难度 / 知识点
CORE_WORDS = ('职业教育是与普通教育具有同等重要地位', '立德树人', '产教融合', '校企合作',
              '双师型', '类型教育', '学分银行', '职业技能等级证书', '现代职业教育体系',
              '高质量', '技能型社会', '教育强国', '职业教育活动周', '实习实训')


def star_of(u, key, cat):
    s = u['text']
    score = 3
    if cat == 'num':
        score += 1
    if cat == 'org' and ('应当' in s or '负责' in s or '由' in s):
        score += 1
    if any(w in s for w in CORE_WORDS):
        score += 1
    if re.search(r'不得|必须|禁止|法律责任|处罚|罚款', s):
        score += 1
    if '可以' in s and '不得' not in s:
        score -= 1
    return max(2, min(5, score))


def star_reason(u, star, cat):
    bits = ['依据政策核心程度、重要数字/时间、责任主体与易混程度评定']
    if cat == 'num':
        bits.append('涉及原文明确的重要数字/时间/比例，属易混高频成分')
    if cat == 'org':
        bits.append('涉及责任主体或部门职责，易与其他条款主体混淆')
    if re.search(r'不得|必须|禁止|法律责任|处罚', u['text']):
        bits.append('含禁止性或责任性规定，属于辨析型考点')
    if star == 5:
        bits.append('所在条款为该文件核心制度表述')
    bits.append('暂无可靠公开考试频次证据，不声称历年考试出现次数')
    return '；'.join(bits) + '。'


def topic_of(s, key, sec=''):
    """题目主题短语：取句子前部；过长则用条款标签，避免截断成残句。"""
    t = s.split('，')[0].split('：')[-1].strip()
    if len(t) > 20:
        return f'{sec}所列内容' if sec != '原文' else '相关规定'
    if len(t) < 4:
        t = (key or s)[:16]
    return t


def overlap(a, b):
    A = {a[i:i + 2] for i in range(len(a) - 1)} or {a}
    B = {b[i:i + 2] for i in range(len(b) - 1)} or {b}
    return len(A & B) / len(A | B)


PREDICATE = re.compile(r'应当|必须|不得|可以|负责|明确|规定|提出|健全|建立|实行|推进|支持|鼓励|'
                       r'发展|建设|加强|设立|采取|开展|组织|推动|按照|纳入|委托|实施|接受|'
                       r'通过|为了|根据|由|对|将|把|是|有|为|并|或|以及|其中|分别|围绕|涉及')
NOUN_END = set('育学校师生业构织门府部委会系制度化性务作设施程目案划准则点项类所心地台站库证书分能力才养训践革合融通价管督导障费金贴励助额例数量期年月日家万名次元件种级岗位工题标%)％')
# 动词开头且长度很短的残片（如「成立政府」「构建教育」）不能作为并列要点
BAD_NOUN_START = ('成立', '构建', '包括', '推动', '加强', '完善', '建立', '健全', '推进', '深化',
                  '坚持', '实施', '开展', '支持', '鼓励', '引导', '落实', '强化', '优化', '扩大',
                  '提高', '提升', '打造', '形成', '激发', '增强', '发挥', '接纳', '吸引', '允许')
ALLOW_NOUN_START = ('促进就业', '促进创业', '产教融合', '校企合作', '工学结合', '育训结合', '德技并修')


def noun_phrase(p):
    """从一个原文片段中取完整的名词性政策短语（去掉谓词后缀与连词），不产生截断残句。"""
    x = p.strip('　 ，,。；;：:、"“”「」《》（）()')
    if '会同' in x or '印发' in x or '贯彻' in x or '落实' in x:
        return None
    m = PREDICATE.search(x)
    if m:
        if m.start() < 3:
            return None
        x = x[:m.start()]
    x = re.sub(r'(和|与|及|或|的|等|并|中|上|下|方面|时|后|前)$', '', x).strip()
    if not x or '…' in x or not balanced(x):
        return None
    if x[0] in '在对向为以把将由从于与和及或并而':
        return None
    if x.startswith(('及时', '加快', '积极', '大力', '全面', '统筹', '协同', '共同', '进一步', '持续',
                     '不断', '切实', '有序', '稳步', '目标', '或者', '以及', '并且', '同时', '从而', '因此')):
        return None
    if len(x) <= 6 and x not in ALLOW_NOUN_START and x.startswith(BAD_NOUN_START):
        return None
    if not (3 <= len(x) <= 18):
        return None
    if PREDICATE.search(x) or not substantive(x):
        return None
    if x[-1] not in NOUN_END and not x[-1].isdigit():
        return None
    return x


def list_items(s):
    """取原文并列结构中的名词性短语，作为多选正确项与同类干扰项。"""
    out = []
    parts = []
    for ch in re.split(r'[。；;]', s):
        parts += re.split(r'[、，,]', ch)
    for p in parts:
        for sub in re.split(r'和|与|以及|及', p):
            x = noun_phrase(sub)
            if x and x not in out and all(overlap(x, y) < 0.45 for y in out):
                out.append(x)
    return out


# ---------------------------------------------------------------- 题目生成
TPL_SINGLE = [
    '根据《{name}》，「{blanked}」空缺处应填入（　）。',
    '{sec}明确：「{blanked}」此处原文表述是（　）。',
    '依据《{name}》{sec}「{clue}」，下列关于{topic}的表述正确的是（　）。',
    '《{name}》{verb}：{blanked}横线处的内容应为（　）。',
]
TPL_JUDGE = [
    '判断：依据《{name}》{sec}，「{stmt}」这一表述是否正确？',
    '根据《{name}》，下列表述是否正确：{stmt}（　）',
]
TPL_MULTI = [
    '《{name}》{sec}原文：「{clue}」下列哪些表述出自该条款？（多选，须完整选对）',
    '根据《{name}》{sec}「{clue}」，下列属于该条款原文表述的有（　）。',
]
TPL_BLANK = [
    '根据《{name}》，{blanked}请在横线处填写原文表述。',
    '《{name}》{sec}原文：{blanked}请写出横线处内容。',
]


def make_question(cid, u, idx, pool, rng, force_type=None, skip=None):
    meta, cat = META[cid], CATALOG[cid]
    name = cat['name']
    sec_full = u['section'] if u['section'] != '全文' else ''
    sec = short_section(sec_full, cat['name'])
    s = u['text']
    picked = pick_key(s, skip)
    if not picked:
        return None
    key, kc = picked
    dis = distractors(key, kc, pool, rng, 3)
    if len(dis) < 3:
        return None
    opts_src = [key] + dis[:3]
    rng.shuffle(opts_src)
    letter = {v: chr(65 + i) for i, v in enumerate(opts_src)}

    # 题型：原文存在顿号并列的名词性要点时优先多选，其余按序号轮换
    uniq_list = list_items(s)
    t = force_type or (['single', 'judge', 'single', 'multiple', 'blank',
                        'single', 'judge', 'multiple', 'single', 'single'][idx % 10])
    if t == 'multiple' and len(uniq_list) < 2:
        t = 'single'
    if t == 'blank' and (kc not in ('num', 'org', 'quote') or len(key) > 16):
        t = 'single'

    blanked = s.replace(key, '________', 1)
    topic = topic_of(s, key, sec)
    clue = s[:70] + ('…' if len(s) > 70 else '')
    sub = {
        'name': name, 'sec': sec, 'blanked': blanked, 'clue': clue,
        'topic': topic, 'stmt': '',
        'verb': '指出' if meta.get('kind') == 'report' else '规定',
    }
    explanation = ''
    options = {}
    answer = []
    knowledge = [key, (sec or name)[:24]]

    if t in ('single',):
        # 选项为完整短语的原文挖空/固定表述题，不再生成「截取长句选正确项」的变体
        question = TPL_SINGLE[[0, 1, 3][idx % 3]].format(**sub)
        options = {chr(65 + i): v for i, v in enumerate(opts_src)}
        answer = [letter[key]]
        kind_label = '重要数字/时间' if kc == 'num' else '责任主体' if kc == 'org' else '固定表述'
        explanation = (
            f'本题考查《{name}》{sec or "原文"}中的{kind_label}。'
            f'原文表述为：「{s}」因此空缺处应为 "{key}"。'
            + '；'.join(f'"{x}" 见本文件其他条款' for x in dis[:3])
            + '，与本题所问位置不符，容易因记忆混淆而误选。'
        )
    elif t == 'judge':
        wrong = (idx % 3 == 1)
        # 错误项替换词不能是本句已出现的词，避免出现「财政部、财政部」式明显重复
        repl = next((x for x in dis if x not in s), dis[0])
        stmt = s if not wrong else s.replace(key, repl, 1)
        sub['stmt'] = stmt.rstrip('。；;，,：: ') + '。'
        question = TPL_JUDGE[idx % 2].format(**sub)
        options = {'A': '正确', 'B': '错误'}
        answer = ['B' if wrong else 'A']
        explanation = (
            f'判断题依据《{name}》{sec or "原文"}：「{s}」。'
            + ('本题表述与原文一致，故判"正确"。' if not wrong else
               f'本题把原文中的 "{key}" 替换成了 "{repl}"，与原文不符，故判"错误"；"{repl}" 确为本文件其他条款中的表述，属于常见的主体/数字混淆。')
            + f'该条款的核心考点是 {key}。'
        )
    elif t == 'multiple':
        # 正确项 = 本句并列要点；干扰项 = 同政策其他条款的同类短语
        corrects = uniq_list[:3]
        # 干扰项不能出现在本条款原文里（否则「属于该条款原文」的设问会产生歧义与错误解析）
        pool_c = [x for x in pool['items'] if x not in corrects and x not in s and x not in name
                  and all(overlap(x, y) < 0.45 for y in corrects)]
        rng.shuffle(pool_c)
        wrongs = pool_c[:max(2, 4 - len(corrects))]
        mix = corrects + wrongs
        rng.shuffle(mix)
        options = {chr(65 + i): v for i, v in enumerate(mix)}
        answer = sorted(k for k, v in options.items() if v in corrects)
        # 题干引文把正确项遮挡成横线：既保持题干唯一、可定位条款，又不泄露答案
        red = s
        for c in corrects:
            red = red.replace(c, '____')
        sub_m = {**sub, 'clue': red[:80] + ('…' if len(red) > 80 else '')}
        question = TPL_MULTI[idx % 2].format(**sub_m)
        explanation = (
            f'多选题须完整选对方可得分。依据《{name}》{sec or "原文"}：「{s}」，'
            f'原文中出现且属于该条款的表述包括 {"、".join(corrects)}。'
            + ('；'.join(f'"{x}" 出自本文件其他条款' for x in wrongs))
            + '，不属于本条款所列举的内容。漏选、错选、多选均按规则判错。'
        )
    else:  # blank
        question = TPL_BLANK[idx % 2].format(**sub)
        answer = [key]
        knowledge = [key, (sec or name)[:24]]
        explanation = (
            f'填空题依据《{name}》{sec or "原文"}：「{s}」。'
            f'横线处应填写 "{key}"；判分会忽略空白与常见标点，等价表述同样有效。'
            f'同文件中易混淆的近似表述有 {"、".join(dis[:2])}，分别见于其他条款。'
        )

    star = star_of(u, key, kc)
    difficulty = 'hard' if t in ('multiple',) or star == 5 else ('easy' if star <= 3 else 'medium')
    importance = 'high' if star >= 4 else ('medium' if star == 3 else 'low')
    return {
        'id': f'{cid}-Q{idx + 1:04d}',
        'category': cat['category'],
        'subject': cat['category'],
        'type': t,
        'question': question,
        'options': options,
        'answer': answer,
        'explanation': explanation,
        'knowledgePoints': knowledge,
        'difficulty': difficulty,
        'importance': importance,
        'source': f'{name}｜{sec}' if sec else name,
        'sourceUrl': meta['url'],
        'publishDate': meta['date'] or '2026-12-20',
        'verified': True,
        'status': 'current',
        'updatedAt': TODAY,
        'year': int((meta['date'] or '2026')[:4]),
        'policyName': name,
        'policyId': cid,
        'catalogId': cid,
        'attributionConfirmed': True,
        'subCategory': cat['subCategory'],
        'sourceDocument': name,
        'sourceArticle': f'{name} {sec}' if sec else name,
        'questionOrigin': 'policy_original_derivation',
        'classicQuestion': False,
        'examFrequency': star,
        'examFrequencyLabel': STAR_LABEL[star],
        'frequencyEvidence': [],
        'starReason': star_reason(u, star, kc),
        'star': star,
        '_key': key,
    }


# 题型兜底：少数政策原文并列结构零散，自动抽取的选项会出现残片；这些政策的多选题手工作成，
# 仍严格取自同一政策原文的并列要点，干扰项用同文件其他条款的真实表述或明显不符的表述。
FIXED_MULTI = {
    'P-01': [{
        'find': '通过个体咨询、团体辅导、电话咨询、网络咨询等多种形式',
        'stem': '根据《关于进一步加强和改进职业院校学生心理健康工作的通知》，职业院校要通过多种形式向学生提供经常、及时、有效的心理健康咨询与指导服务。下列属于通知所列咨询服务形式的有（　）。',
        'correct': ['个体咨询', '团体辅导', '电话咨询', '网络咨询'],
        'wrong': ['家庭走访'],
    }],
    'P-02': [{
        'find': '高技能人才制度政策更加健全、培养体系更加完善',
        'stem': '《关于加强新时代高技能人才队伍建设的意见》提出，到“十四五”时期末，高技能人才发展目标包括（　）。',
        'correct': ['培养体系更加完善', '岗位使用更加合理', '评价机制更加科学', '激励保障更加有力'],
        'wrong': ['高技能人才占技能人才的比例达到50%'],
    }],
    'P-05': [{
        'find': '长期践行精益求精、执着专注、一丝不苟、追求卓越的工匠精神',
        'stem': '根据《大国工匠人才培育工程实施办法（试行）》，培育对象要长期践行的工匠精神包括（　）。',
        'correct': ['精益求精', '执着专注', '一丝不苟', '追求卓越'],
        'wrong': ['团结协作'],
    }],
    'P-08': [{
        'find': '工程技术人员、企业管理骨干、技术能手、技能大师',
        'stem': '《全国职业教育教师企业实践基地管理办法（试行）》要求，国家级基地围绕企业核心业务配备的培训团队由哪些人员组成（　）。',
        'correct': ['工程技术人员', '企业管理骨干', '技术能手', '技能大师'],
        'wrong': ['行业评审专家'],
    }],
    'P-09': [{
        'find': '工作时间、工作方式、工作任务及要求、工作报酬、劳动保护',
        'stem': '《职业学校兼职教师管理办法》规定，职业学校与兼职教师依法签订的工作协议应明确双方的权利和义务。下列属于协议应包括内容的有（　）。',
        'correct': ['工作时间', '工作报酬', '劳动保护'],
        'wrong': ['职称评审', '学历提升'],
    }],
    'P-10': [{
        'find': '可复制推广的团队建设范式、团队教师能力提升、模块化教学模式运用、专业建设成果',
        'stem': '教育部办公厅《关于进一步加强全国职业院校教师教学创新团队建设的通知》要求，各地各校在创新团队建设过程中要突出哪些重点任务（　）。',
        'correct': ['可复制推广的团队建设范式', '团队教师能力提升', '模块化教学模式运用', '专业建设成果'],
        'wrong': ['招生规模扩大'],
    }],
    'P-39': [{
        'find': '“四开放”（开放企业、开放校园、开放院所、开放赛场）',
        'stem': '《教育部等九部门关于办好2026年职业教育活动周的通知》提出，各地要通过“四开放”加强“身边的职业教育”展示宣传。“四开放”包括（　）。',
        'correct': ['开放企业', '开放校园', '开放院所', '开放赛场'],
        'wrong': ['开放课堂'],
    }],
    'P-24': [{
        'find': '包括专业名称及代码、入学要求、修业年限、职业面向',
        'section': '二、主要内容及要求',
        'stem': '根据《教育部关于职业院校专业人才培养方案制订与实施工作的指导意见》，专业人才培养方案应当包括哪些内容（　）。',
        'correct': ['专业名称及代码', '入学要求', '修业年限', '课程设置'],
        'wrong': ['教师职称结构'],
    }, {
        'find': '三年制中职总学时数不低于3000',
        'section': '二、主要内容及要求',
        'quote': '（三）合理安排学时。三年制中职、高职每学年安排40周教学活动。三年制中职总学时数不低于3000，公共基础课程学时一般占总学时的1/3；三年制高职总学时数不低于2500，鼓励学生自主学习，公共基础课程学时应当不少于总学时的1/4。中、高职选修课教学时数占总学时的比例均应当不少于10%。一般以16—18学时计为1个学分。',
        'stem': '根据《教育部关于职业院校专业人才培养方案制订与实施工作的指导意见》关于学时安排的规定，下列说法正确的有（　）。',
        'correct': ['三年制中职总学时数不低于3000', '三年制高职总学时数不低于2500', '中、高职选修课教学时数占总学时的比例均应当不少于10%', '一般以16—18学时计为1个学分'],
        'wrong': ['三年制中职公共基础课程学时一般占总学时的1/4'],
    }, {
        'find': '学校应当根据本意见要求，统筹规划，制定专业人才培养方案',
        'section': '三、制订程序',
        'quote': '（一）规划与设计……（二）调研与分析……（三）起草与审定……（四）发布与更新……',
        'stem': '《教育部关于职业院校专业人才培养方案制订与实施工作的指导意见》规定，专业人才培养方案的制订程序包括哪些环节（　）。',
        'correct': ['规划与设计', '调研与分析', '起草与审定', '发布与更新'],
        'wrong': ['专家论证后即可直接发布实施'],
    }],
}


def make_fixed_multi(cid, us, spec, idx, pool, rng):
    meta, cat = META[cid], CATALOG[cid]
    u = next((x for x in us if spec['find'] in x['text']), None)
    if not u:
        return None
    s = u['text']
    sec_full = u['section'] if u['section'] != '全文' else ''
    sec = spec.get('section') or short_section(sec_full, cat['name'])
    quote = spec.get('quote') or s
    name = cat['name']
    corrects, wrongs = spec['correct'], spec['wrong']
    opts_src = corrects + wrongs
    rng.shuffle(opts_src)
    options = {chr(65 + i): v for i, v in enumerate(opts_src)}
    answer = sorted(k for k, v in options.items() if v in corrects)
    question = spec['stem']
    explanation = (
        f'多选题须完整选对方可得分。依据《{name}》{sec}：「{quote}」，'
        f'属于该条所列内容的是 {"、".join(corrects)}。'
        + ('；'.join(f'"{x}"' for x in wrongs))
        + ' 不属于该条款所列内容（或与原文表述不符），不选。漏选、错选、多选均按规则判错。'
    )
    star = star_of(u, corrects[0], 'quote')
    return {
        'id': f'{cid}-Q{idx + 1:04d}',
        'category': cat['category'],
        'subject': cat['category'],
        'type': 'multiple',
        'question': question,
        'options': options,
        'answer': answer,
        'explanation': explanation,
        'knowledgePoints': [corrects[0], (sec if sec != '原文' else name)[:24]],
        'difficulty': 'hard',
        'importance': 'high' if star >= 4 else 'medium',
        'source': f'{name}｜{sec}',
        'sourceUrl': meta['url'],
        'publishDate': meta['date'] or '2026-12-20',
        'verified': True,
        'status': 'current',
        'updatedAt': TODAY,
        'year': int((meta['date'] or '2026')[:4]),
        'policyName': name,
        'policyId': cid,
        'catalogId': cid,
        'attributionConfirmed': True,
        'subCategory': cat['subCategory'],
        'sourceDocument': name,
        'sourceArticle': f'{name} {sec}',
        'questionOrigin': 'policy_original_derivation',
        'classicQuestion': False,
        'examFrequency': star,
        'examFrequencyLabel': STAR_LABEL[star],
        'frequencyEvidence': [],
        'starReason': star_reason(u, star, 'quote'),
        'star': star,
    }


def main():
    os.makedirs(OUT, exist_ok=True)
    total, report = 0, []
    for cid in sorted(META):
        cat = CATALOG[cid]
        existing_path = os.path.join(DATA, 'questions', 'policies', cid + '.json')
        existing = json.load(open(existing_path, encoding='utf-8')) if os.path.exists(existing_path) else []
        # 只把「非本生成器产出」的题目算作原有题，保证重复运行生成器是幂等的
        own = re.compile(rf'^{re.escape(cid)}-Q\d{{4}}$')
        base_qs = [q for q in existing
                   if q.get('verified') and q.get('explanation') and not own.match(q['id'])]
        have = len({q['id'] for q in base_qs})
        have_types = {q['type'] for q in base_qs}
        need = max(0, cat['minQuestions'] - have)
        us = units(cid)
        pool = build_pool(us)
        pool['_units'] = us
        rng = random.Random(20261220 + sum(ord(c) for c in cid))
        rows, used, used_keys = [], set(), {}

        def accept(q, sig):
            if not q or q['question'] in {r['question'] for r in rows}:
                return False
            rows.append(q)
            used.add(sig)
            used_keys.setdefault(sig, set()).add(q.pop('_key'))
            return True

        # 第一轮：按原文顺序逐句命题，一句一题、考查一个明确成分
        for u in us:
            if len(rows) >= need:
                break
            sig = re.sub(r'\s+', '', u['text'])[:40]
            if sig in used:
                continue
            accept(make_question(cid, u, len(rows), pool, rng), sig)
        # 第二轮：同一条款换一个**不同的关键成分**再命题，考点不同，不复制同题
        target = {'single': .50, 'judge': .18, 'multiple': .22, 'blank': .10}
        for u in us:
            if len(rows) >= need:
                break
            sig = re.sub(r'\s+', '', u['text'])[:40]
            cnt = Counter(q['type'] for q in rows)
            order = sorted(target, key=lambda t: cnt[t] / max(1, len(rows)) - target[t])
            for t in order:
                q = make_question(cid, u, len(rows), pool, rng, force_type=t,
                                  skip=used_keys.get(sig, set()))
                if accept(q, sig):
                    break
        # 第三轮：仍不足时，允许同一条款不同题型但必须换未考过的成分
        for u in us:
            if len(rows) >= need:
                break
            sig = re.sub(r'\s+', '', u['text'])[:40]
            for step in range(3):
                q = make_question(cid, u, len(rows) + step * 3, pool, rng,
                                  skip=used_keys.get(sig, set()))
                if accept(q, sig):
                    break
        # 题型兜底：每份政策独立题库（原有题 + 本次生成题）必须同时有单选、多选、判断
        present = {q['type'] for q in rows} | have_types
        if cid in FIXED_MULTI:
            # 用人工校准的多选题替换自动生成的同类题，避免选项出现残片
            rows = [q for q in rows if q['type'] != 'multiple']
            for spec in FIXED_MULTI[cid]:
                q = make_fixed_multi(cid, us, spec, len(rows), pool, rng)
                if q and q['question'] not in {r['question'] for r in rows}:
                    rows.append(q)
            # 替换后若低于最低题量，用非多选原句补足（多选已由上面保证）
            if len(rows) < need:
                for u in us:
                    if len(rows) >= need:
                        break
                    sig = re.sub(r'\s+', '', u['text'])[:40]
                    for step in range(4):
                        q = make_question(cid, u, len(rows) + step * 3, pool, rng,
                                          skip=used_keys.get(sig, set()))
                        if q and q['type'] != 'multiple' and q['question'] not in {r['question'] for r in rows}:
                            rows.append(q)
                            break
            present = {q['type'] for q in rows} | have_types
        for need_type in ('single', 'multiple', 'judge'):
            if need_type in present:
                continue
            for u in us:
                sig = re.sub(r'\s+', '', u['text'])[:40]
                q = make_question(cid, u, len(rows), pool, rng, force_type=need_type,
                                  skip=used_keys.get(sig, set()))
                if q and q['type'] == need_type and q['question'] not in {r['question'] for r in rows}:
                    rows.append(q)
                    used_keys.setdefault(sig, set()).add(q.pop('_key'))
                    present.add(need_type)
                    break
        for i, q in enumerate(rows):
            q['id'] = f'{cid}-Q{i + 1:04d}'      # 统一按出题顺序重排，避免多轮候选产生重复编号
            q.pop('_key', None)
        with open(os.path.join(OUT, cid + '.json'), 'w', encoding='utf-8') as f:
            json.dump(rows, f, ensure_ascii=False, indent=1)
        total += len(rows)
        types = Counter(q['type'] for q in rows)
        stars = Counter(q['examFrequency'] for q in rows)
        report.append((cid, cat['name'][:20], cat['minQuestions'], have, len(rows), have + len(rows),
                       dict(types), dict(stars), len(us)))
        print(f'{cid} {cat["name"][:20]:22s} 需{cat["minQuestions"]:3d} 原有{have:3d} 新增{len(rows):3d} '
              f'合计{have + len(rows):3d} | 可用原句 {len(us):3d} | {dict(types)}')
    print(f'\n新增题目合计 {total} 道，写入 public/data/questions/ima/')
    with open(os.path.join(GEN, 'ima_question_report.json'), 'w', encoding='utf-8') as f:
        json.dump([{'cid': r[0], 'name': r[1], 'min': r[2], 'have': r[3], 'added': r[4],
                    'total': r[5], 'types': r[6], 'stars': r[7], 'units': r[8]} for r in report],
                  f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
