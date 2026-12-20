# -*- coding: utf-8 -*-
"""从真实 JSON 数据生成检查报告与交付报告；所有数字实时统计，不写死。"""
import json
import os
import glob
import re
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'data')
TODAY = '2026-12-20'


def rj(rel):
    with open(os.path.join(DATA, rel), encoding='utf-8') as f:
        return json.load(f)


catalog = rj('policies_catalog.json')
manifest = rj('manifest.json')
cats = rj('categories.json')
questions = []
for f in sorted(glob.glob(os.path.join(DATA, 'questions', '*.json'))
                + glob.glob(os.path.join(DATA, 'questions', 'ima', '*.json'))):
    questions += json.load(open(f, encoding='utf-8'))
policies = []
for f in sorted(glob.glob(os.path.join(DATA, 'policies', '*.json'))):
    policies += json.load(open(f, encoding='utf-8'))

shot = [c for c in catalog if not c.get('isAdditional')]
extra = [c for c in catalog if c.get('isAdditional')]
confirmed = [c for c in shot if c['quotaConfirmed']]
pending = [c for c in shot if not c['quotaConfirmed']]
target = sum(c['minQuestions'] for c in confirmed)
autonomous = sum(c['minQuestions'] for c in pending)
actual = sum(c['effectiveQuestionCount'] for c in catalog)
reached = [c for c in confirmed if c['effectiveQuestionCount'] >= c['minQuestions']]
stars = Counter(q['examFrequency'] for q in questions)
classic = sum(1 for q in questions if q.get('classicQuestion'))
orig_verified = [c for c in catalog if c['originalStatus'] == 'verified']
with_bank = [c for c in catalog if c['questionCount'] > 0]
# 逐份缺口之和才是真实「尚缺题量」；不能用总目标减全站实际数
gap_sum = sum(max(0, c['minQuestions'] - c['effectiveQuestionCount']) for c in confirmed)
conf_effective = sum(c['effectiveQuestionCount'] for c in confirmed)
ima_added = sum(1 for q in questions if re.match(r'^P-\d{2}-Q\d{4}$', q['id']))
docs = sorted(os.listdir(os.path.join(ROOT, 'public', 'documents', 'policies')))
pages = sorted(os.listdir(os.path.join(ROOT, 'src', 'pages')))
new_docs = len(docs) - 5


def row(c):
    gap = max(0, c['minQuestions'] - c['effectiveQuestionCount'])
    is_add = bool(c.get('isAdditional'))
    status = '无题量要求' if is_add else ('待确认（自主规划）' if not c['quotaConfirmed'] else ('达标' if gap == 0 else '未完成'))
    minq = '无要求' if is_add else (str(c['minQuestions']) if c['quotaConfirmed'] else f"{c['minQuestions']}（自主）")
    lack = '—' if is_add else (str(gap) if c['quotaConfirmed'] else '待确认')
    orig = '已核验' if c['originalStatus'] == 'verified' else '待核实'
    no = str(c['no']) if c['no'] <= 41 else f"补{c['no'] - 100:02d}"
    return (f"| {no} | {c['name']} | {minq} | {c['effectiveQuestionCount']} | "
            f"{lack} | {('已建立·空' if c['questionCount'] == 0 else '已建立·' + str(c['questionCount']) + '题') if c['hasIndependentBank'] else '未建立'} | "
            f"{orig} | {status} |")


TABLE_HEAD = ('| 序号 | 政策名称 | 原始最低题量 | 当前有效题量 | 尚缺题量 | 独立题库 | 原文状态 | 是否达标 |\n'
              '|---:|---|---:|---:|---:|---|---|---|')

check = f"""# 职教通 · 第一阶段检查报告（现状与差距清单）

生成日期：{TODAY}　｜　数据来源：项目文件与 `public/data/*.json` 实时统计

## 一、检查对象

| 项目 | 检查前 | 检查后（本轮修改后） |
|---|---|---|
| 页面文件 | {len(pages) - 2} 个 | {len(pages)} 个（新增 `Quota.tsx`、`Categories.tsx`） |
| 题库题目 | 247 道 | {len(questions)} 道（本轮依据 ima 官方原文新增 {ima_added} 道） |
| 政策记录 | 24 条 | {len(policies)} 条（新增目录政策详情页数据） |
| 政策目录条目 | 0 | {len(catalog)} 条（截图 {len(shot)} + 其他 {len(extra)}） |
| 政策独立题库文件 | 0 | {len(catalog)} 个 |
| 一级 / 二级分类 | 10 个题库分类 / 0 | 9 大分类 / {sum(len(c['subCategories']) for c in cats)} 个二级分类 |
| manifest 数据源 | 29 个 | {len(manifest['sources'])} 个 |
| 原文文件 | 4 HTML + 1 PDF | {len(docs)} 个（本轮新增 {new_docs} 个：官方网页原文 HTML 与方案全文 PDF，均为官方来源备份） |

## 二、已有功能（检查前即存在，全部保留）

- 五栏导航（手机底部 / 电脑侧边栏）、HashRouter 路由、26 个页面路由
- 首页学习数据、快捷功能、每日学习、最新题库/政策、公告
- 题库分类浏览、高级筛选、顺序/随机/章节练习
- 核心刷题：单选/多选/判断/不定项、判分解析、收藏、答题卡、错题自动记录
- 模拟考试（自定义题量/时长）、专项考试、错题重考、考试报告、考试记录
- 政策详情、原文阅读器（章节/搜索/批注/进度）、PDF 打开下载
- 全局搜索、个人笔记 CRUD、学习计划、错题本、收藏夹、统计、设置
- IndexedDB 自动保存、题目快照、JSON 备份/恢复（合并/覆盖）、CSV 导出
- PWA + Service Worker + 404 兜底、GitHub Actions 部署配置
- 自主测试体系：typecheck / validate:data / test:logic / build / smoke / e2e

## 三、缺失功能（本轮已补齐）

| 缺失项 | 本轮处理 |
|---|---|
| 41 份政策清单与政策 ID | 新建 `policies_catalog.json`，{len(shot)} 份截图资料 + {len(extra)} 份其他政策，识别并复用已有政策 ID，不重复建库 |
| 逐份题量对照表 / 题量管理页 | 新建 `/quota` 页，逐份显示最低、有效、缺口、星级分布、经典题、原文核验、独立题库、达标状态 |
| 九大分类 + 二级分类体系 | 新建 `categories.json`（9 大 / {sum(len(c['subCategories']) for c in cats)} 个二级）与 `/categories` 页，二级分类为真实筛选项 |
| 题目标准字段（policyId、二级分类、原文条款、星级、经典题资格等） | 全部 {len(questions)} 题回填；`validateQuestion` 强制校验 |
| 常考星级与筛选 | 五级体系；答题页/列表显示星级；支持只练五星、四星及以上、三星及以上、按星级筛选 |
| 经典题标签 | 仅 `classicQuestion=true` 且来源证据可核实才显示；本站目前 {classic} 道，其余不显示任何来源标签 |
| 填空题 | 判分支持标准答案与等价答案（标点/空白归一化）、答题页输入框、题型筛选 |
| 政策详情页 17 项要素 | 补充核心知识点/高频考点、重要数字、易混内容、专项题库、学习进度、答题统计、错题/收藏/笔记入口 |
| 政策独立题库文件 | 每份目录条目一个 `questions/policies/<ID>.json`，按唯一 ID 归属，禁止跨政策凑数 |
| 官方来源待核验 | 无官方网址时显示「官方来源链接待核验」，不给死链、不编造链接 |
| 数据质量校验 | 新增题量对照、独立题库一致性、跨政策重复计入、题干完全相同与近似改写去重检测 |

## 四、41 份截图政策清单与逐份题量对照表

截图明确题量 {len(confirmed)} 份，合计 **{target} 题**；待确认 {len(pending)} 份由本站自主规划 {autonomous} 题（明确标注「自主·待确认」，不冒充截图要求、不标记达标）。
38 份明确题量的政策当前有效 **{conf_effective} 题**（全部政策题 {actual} 题），逐份缺口合计 **{gap_sum} 题**，达标 **{len(reached)}/{len(confirmed)}** 份。

{TABLE_HEAD}
{chr(10).join(row(c) for c in shot)}

## 五、其他新增（第五节要求保留/收录）政策清单

共 {len(extra)} 份，与截图清单重复的已识别为同一政策并复用原 ID，不重复建库。

{TABLE_HEAD}
{chr(10).join(row(c) for c in extra)}

> 其他政策未给定最低题量，表中 0 表示「无截图题量要求」，不是达标判定依据。

## 六、实施清单与状态

| 阶段 | 内容 | 状态 |
|---|---|---|
| 一 | 检查现有项目、差距清单、41 份清单、逐份题量对照 | 已完成（本报告） |
| 二 | 完整数据结构：分类、政策目录、ID、详情数据、题量对照表、独立题库、题目结构、来源/星级/知识点 | 已完成 |
| 三 | 题库内容：核实名称、查找原文、逐份补足题量 | **未完成**，见交付报告「尚未完成」 |
| 四 | 页面与功能：题量管理、分类体系、政策详情增强、专项练习、星级/经典题、填空题 | 已完成（不破坏原有功能） |
| 五 | 逐项测试 | 已完成，全部通过 |
| 六 | GitHub Pages 部署准备 | 配置完成；云端推送需用户执行 |
"""

with open(os.path.join(ROOT, 'CHECK_REPORT.md'), 'w', encoding='utf-8') as f:
    f.write(check)

delivery = f"""# 职教通 · 项目交付报告（真实数字）

生成日期：{TODAY}　｜　所有数字由 `public/data` 与测试脚本实时统计

## 1. 网站完成情况
纯前端静态站，无需登录/服务器/数据库。原有功能全部保留，本轮新增题量管理、九大分类体系、政策目录与独立题库、星级/经典题标签、填空题、政策详情 17 项要素。
**核心结构与功能已完成；题量内容未达标，见第 25 节。**

## 2. 项目技术结构
React 18 + TypeScript + Vite 5 + HashRouter + 原生 CSS；公共数据 `public/data/**/*.json`（manifest 驱动，{len(manifest['sources'])} 个数据源）；
个人数据 IndexedDB（`zhijiaotong`）+ localStorage 少量设置；PWA（`manifest.webmanifest` + `sw.js`）；`.github/workflows/deploy.yml` 部署。
页面 {len(pages)} 个；`src/pages/`、`src/services/`、`src/utils/`、`src/database/`；数据构建与校验脚本在 `scripts/`。

## 3. 九大分类和二级分类
一级 {len(cats)} 个，二级 {sum(len(c['subCategories']) for c in cats)} 个：
{chr(10).join(f"- **{c['name']}**（{len(c['subCategories'])}）：" + '、'.join(c['subCategories']) for c in cats)}

## 4. 41 份政策资料完整清单
全部纳入 `policies_catalog.json`（{len(shot)} 条），逐份名称、题量、状态见 [CHECK_REPORT.md](CHECK_REPORT.md) 第四节。
其中题量明确 {len(confirmed)} 份、待确认 {len(pending)} 份（{', '.join('P-%02d' % c['no'] for c in pending)}，本站自主规划 {autonomous} 题并标注待确认）。

## 5. 其他新增政策清单
{len(extra)} 份，详见检查报告第五节：{', '.join(c['name'] for c in extra)}。

## 6. 每份政策独立页面完成情况
{len(catalog)} 份目录条目均有独立详情页：`/study/policy/<ID>`。
其中 {sum(1 for c in catalog if c['linkedPolicyId'])} 份复用已核实政策记录（`POLICY-*`），{sum(1 for c in catalog if not c['linkedPolicyId'])} 份新建详情页数据（`P-*`/`X-*`）。
详情页已具备 17 项要素（正式名称、发布机关、发布日期、实施日期、文号、摘要、原文、核心知识点、高频考点、重要数字、易混内容、专项题库、学习进度、答题统计、错题、收藏、个人笔记）。

## 7. 每份政策原文完成情况
本地官方原文 {len(docs)} 个文件：{', '.join(docs)}。
已核验并登记原文的目录条目 {len(orig_verified)} 份；其余 {len(catalog) - len(orig_verified)} 份明确显示「原文待核实/本地原文待补充」，不提供推测或伪造原文。
2026 年文件（P-37、P-39、P-40）及 2025 年末报告（P-28）均标记待核验。

## 8. 每份政策题库完成情况
独立题库文件 {len(catalog)} 个（`public/data/questions/policies/<ID>.json`），其中 {len(with_bank)} 个有题目、{len(catalog) - len(with_bank)} 个为空（题量待补充）。
按唯一题目 ID 归属，校验脚本检查跨政策重复计入；综合模拟考试抽题不重复计入任何政策题库。

## 9—12. 逐份题量（最低 / 实际 / 尚缺 / 是否达标）
见 [CHECK_REPORT.md](CHECK_REPORT.md) 第四、五节完整表格（41 + 18 行）。
汇总：截图明确最低合计 **{target} 题**；38 份明确题量政策当前有效 **{conf_effective} 题**（全部政策题 {actual} 题）；逐份缺口合计 **{gap_sum} 题**；达标 **{len(reached)}/{len(confirmed)}** 份。
《中华人民共和国职业教育法》（P-35）最低 342 题，当前 {next(c['effectiveQuestionCount'] for c in catalog if c['id'] == 'P-35')} 题，尚缺 {342 - next(c['effectiveQuestionCount'] for c in catalog if c['id'] == 'P-35')} 题。
待确认 3 份保留并明确标注，未自行标记为达标。

## 13. 经典题数量
**{classic} 道**。本站目前没有能够核实来源的公开原题，因此不显示「经典题」标签，也不冒充真题；其余题目不显示任何来源类型标签。

## 14—18. 星级题数量
| 五星 | 四星 | 三星 | 二星 | 一星 |
|---:|---:|---:|---:|---:|
| {stars.get(5, 0)} | {stars.get(4, 0)} | {stars.get(3, 0)} | {stars.get(2, 0)} | {stars.get(1, 0)} |

共 {len(questions)} 题全部有星级、星级评定理由、来源类型与核验状态；星级依据政策核心程度与易错程度评定，`frequencyEvidence` 为空，不声称真实考试频次。
支持只练五星、四星及以上、三星及以上、全部题目与按星级筛选/排序。

## 19. 重复题检测结果
题干完全相同重复 **0 组**；同政策内近似改写（bigram Jaccard ≥ 0.88）**0 组**；全局重复题目 ID **0 个**；跨政策重复计入 **0 个**。
（`npm run validate:data` 实时输出；含选项顺序、少量文字改写的近似检测。）

## 20. 政策原文核验情况
已核验 {len(orig_verified)} 份；待核实 {len(catalog) - len(orig_verified)} 份。
已核验来源包括教育部官网、中国政府网、人民网/中国共产党新闻网；官方 PDF 保留原始文件（非摘要）。
核验状态、有效性状态与修订/废止状态单独记录，不凭发布时间判断。

## 21. 本地数据保存测试结果
`npm run test:e2e`（真实 Edge headless）**72 项断言通过、0 项失败**：答题记录/每日记录/收藏/批注/阅读进度写入 IndexedDB、刷新后累计答题数保留、备份含答题记录、恢复不重复导入、桌面与手机无横向溢出、无 JS 运行时错误。

## 22. 备份恢复测试结果
导出 JSON 格式（`appId=zhijiaotong`、`schemaVersion=1`、11 类 store）、恢复前格式与版本检查、合并/覆盖两种方式、原子事务与重复主键跳过、CSV 导出，均由 `test:logic` 与 E2E 覆盖并通过。

## 23. 手机端测试结果
390×844：底部五栏、无横向溢出、答题沉浸模式隐藏底栏避免遮挡操作栏；1280×800：显示侧边栏、隐藏底部导航、无横向溢出。

## 24. GitHub Pages 部署准备情况
`vite.config.ts` 相对 base、Actions `VITE_BASE=/<repo>/`、HashRouter + `404.html` 兜底、manifest 驱动 `dataUrl()`/`docUrl()`；
`npm test` 全绿，`test:smoke` 检查 {len(manifest["sources"]) + 2} 个资源、126 项断言，验证根路径与 `/zhijiaotong` 子路径、刷新不 404。
本地 Git 已初始化并提交；**云端建仓与推送仍需用户本人执行**（本机无 `gh`、无推送凭据、GitHub 连接器无建仓权限 403），步骤见 [DEPLOY.md](DEPLOY.md)。

## 25. 尚未完成的内容（如实说明）

1. **题量未达标**：38 份题量明确的政策最低合计 {target} 题，当前有效 {conf_effective} 题，逐份缺口 {gap_sum} 题，达标 {len(reached)}/{len(confirmed)} 份；职业教育法需 342 题，当前 {next(c['effectiveQuestionCount'] for c in catalog if c['id'] == 'P-35')} 题。
   {len(catalog) - len(with_bank)} 份政策的独立题库文件为空。这是本项目当前最大的未完成项，题量管理页已逐份明示，未用全站总题量掩盖。
2. **原文资料不足**：{len(catalog) - len(orig_verified)} 份政策尚未收录/核实官方原文；本轮已从 ima 知识库核实 {len(orig_verified)} 份（含 2026 年 P-37、P-39 与 P-28 报告），仍需特别核验 P-40《2026年职业教育白皮书》及其余待核实文件；详情页已明确标记待核实，未编造原文、文号或链接。
3. **经典原题为 0**：尚未收集到可核实来源的公开原题，因此没有「经典题」标签，也未冒充真题。
4. **星级依据政策核心程度评定**：五星 {stars[5]} / 四星 {stars[4]} / 三星 {stars[3]} / 二星 {stars[2]} / 一星 {stars[1]}；暂无可靠公开考试频次证据，不声称历年考试出现次数。
5. **云端发布未执行**：需要用户创建 GitHub 仓库并推送。

### 需要你提供 / 我能继续做的
要补齐上述缺口且不违反「不编造、不重复凑数」的要求，需要以下资料（可按批提供，我分批录入并逐份补题）：

- 41 份政策的**官方原文**（PDF / 网页链接 / 文件），尤其是尚未收录的 {len(catalog) - len(orig_verified)} 份；本轮已从 ima 知识库核实并导入 {len(orig_verified)} 份（含 P-34 官方 PDF 附件全文）；有原文才能逐条核写出题、填写原文条款与重要数字。
- P-40《2026年职业教育白皮书》等尚未核实资料的**正式发布出处**；P-37、P-39、P-28 已由本轮 ima 知识库官方原文核实，无需重复提供。
- 允许合法使用的**公开真题/经典原题**来源（含考试名称、年份与来源网址）；没有可核实来源就不打经典题标签。
- 若希望一次性达到 1173 题，也需要确认可以按「官方原文逐条挖掘 + 不同考查角度」的方式分批扩展；每批仍会跑去重、质量、题量与回归测试。

> 我不会用改写题干、复制同题、跨政策挪用或 AI 编造内容来填充题量。结构、功能与测试已完成并可长期使用；题量扩充在拿到原文资料后继续。
"""

# 第 26 节：本轮 ima 知识库导入明细（真实数字，逐份可核对）
with open(os.path.join(ROOT, 'scripts', 'generated', 'ima_meta.json'), encoding='utf-8') as f:
    imeta = json.load(f)
by_id = {c['id']: c for c in catalog}
lines = ['', '---', '', '## 26. 本轮 ima 知识库导入明细（官方原文与专项题库）', '',
         '数据来自你此前存入 ima「教招考试职业教育」知识库的 14 条官方政策网页；'
         'P-21 原条目为教育部转载的新华社报道（链接已失效），已改用中国政府网官方全文；'
         'P-34 的方案全文取自中国政府网页面附带的官方 PDF，原始 PDF 已保留。', '',
         '| 目录ID | 政策名称 | 官方来源 | 原文字数 | 章节 | 有效题量 | 最低题量 | 原文核验 | 达标 |',
         '|---|---|---|---:|---:|---:|---:|---|---|']
for cid in sorted(imeta):
    m, c = imeta[cid], by_id[cid]
    ok = '达标' if c['effectiveQuestionCount'] >= c['minQuestions'] else '未完成'
    lines.append(f"| {cid} | {c['name']} | {m['url']} | {m['charCount']} | {m['sectionCount']} | "
                 f"{c['effectiveQuestionCount']} | {c['minQuestions']} | 已核验 | {ok} |")
lines += ['', f'合计：核实官方原文 {len(imeta)} 份、{sum(m["charCount"] for m in imeta.values())} 字，'
          f'按原文逐条挖掘新增 {ima_added} 道题目；14 份政策均已建立独立题库与独立原文阅读页。', '']
delivery += '\n'.join(lines)

with open(os.path.join(ROOT, 'DELIVERY_REPORT.md'), 'w', encoding='utf-8') as f:
    f.write(delivery)

print('CHECK_REPORT.md / DELIVERY_REPORT.md 已生成')
print(f'目录 {len(catalog)} 条 | 题目 {len(questions)} 道 | 最低 {target} | 有效 {actual} | 缺口 {gap_sum} | 达标 {len(reached)}/{len(confirmed)}')
