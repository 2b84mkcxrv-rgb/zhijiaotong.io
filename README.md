# 职教通 · 职业教育考试刷题与备考学习平台

一个**纯前端静态网站**：电脑、手机浏览器直接打开即可使用，不需要注册登录，不需要后端服务器，不需要云数据库，不需要付费 API。公共题库与政策资料独立存放在仓库的 JSON / HTML / PDF 文件中；所有个人学习记录只保存在您自己浏览器的 IndexedDB 里。

---

## 一、快速开始

```bash
npm ci          # 安装依赖（首次）
npm run dev     # 本地开发预览，打开终端提示的地址（默认 http://localhost:5173）
npm run build   # 生成 dist/ 静态站点
npm run preview # 本地预览构建产物
```

测试：

```bash
npm test        # 类型检查 + 数据校验 + 核心逻辑 + 构建 + HTTP 冒烟测试
npm run test:e2e  # 真实浏览器端到端测试（需本机安装 Microsoft Edge）
```

> `npm run test:e2e` 使用 `playwright-core` 驱动本机 Edge（默认路径 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`），仅在本地开发机运行；GitHub Actions 不跑这一项。

### 技术栈

| 层次 | 技术 |
| --- | --- |
| 界面 | React 18 + TypeScript + Vite 5，原生 CSS（移动优先 + 桌面宽屏） |
| 路由 | `HashRouter`（保证 GitHub Pages 刷新不 404） |
| 公共数据 | `public/data/**/*.json`，由 `public/data/manifest.json` 统一登记 |
| 官方原文 | `public/documents/policies/*.html` / `*.pdf` |
| 个人数据 | IndexedDB（数据库 `zhijiaotong`）+ localStorage（少量设置与进行中的会话） |
| 离线能力 | PWA：`manifest.webmanifest` + `sw.js` Service Worker |
| 部署 | GitHub Actions → GitHub Pages（见 [DEPLOY.md](DEPLOY.md)） |

---

## 二、网站功能

### 五个主导航
手机端为底部五栏，电脑端为左侧侧边栏：**首页 / 题库 / 考试 / 备考 / 我的**。

| 页面 | 主要功能 |
| --- | --- |
| 首页 | 今日/累计答题、正确率、错题数、收藏数、连续学习天数；快捷入口；每日学习计划与推荐练习；最新题库、最新政策、公告 |
| 题库 | 10 个一级分类浏览、题库浏览、高级筛选（分类/题库/年份/政策名称/关键词/难度/重要程度/是否已做/错题/收藏）、顺序练习、随机抽题、章节练习 |
| 刷题 | 单选/多选/判断/不定项统一判分；题号进度、答题卡、上一题/下一题、收藏、提交答案、查看解析（正确答案、用户答案、详细解析、知识点、政策出处、发布日期、相关知识点）；答题后自动写入本地 |
| 考试 | 自定义题量/时长/范围的模拟考试、专项考试、错题重考、试卷模板、倒计时与自动交卷、考试报告（总分/正确率/错题分析/知识点掌握）、考试记录 |
| 备考 | 政策文件、教育理论、职教人物、时政资料、重要讲话、考点速记六个栏目；政策详情页 11 项要素；网页原文阅读器（章节跳转、文字搜索、阅读进度、重点标记、个人批注、下载原文、收藏） |
| 我的 | 学习统计、错题本、我的收藏、个人笔记本、学习计划、考试记录、数据备份与恢复、网站设置、关于、公告 |

其他：全局搜索（题目、政策名称/正文/文号、理论、人物、时政、讲话、考点、个人笔记）、CSV 导出、一键导出/恢复全部个人数据、PWA 添加到主屏、已加载资源离线续用。

### 判分规则
答案统一为字符串数组，比较前做去空白、大写、去重、排序。**多选题必须完整选对**才判正确；漏选、错选、多选一律判错。答题记录同时保存题目必要快照（`QuestionSnapshot`），即使日后题库修改或删除该题，历史记录仍可回看原题。

### 隐私与数据边界
- 不登录、不上传、不收集、不接入第三方统计或追踪。
- 公共题库资料来自仓库静态文件；个人记录只写入本机浏览器 IndexedDB。
- 不同浏览器、不同设备之间**不会自动同步**；清理浏览器数据会丢失记录，请定期到「我的 → 数据备份与恢复」导出 JSON 备份。
- 网站版本更新只替换静态文件，不会操作 IndexedDB 中的个人数据。

---

## 三、目录结构

```
.
├── index.html                    # 入口，含 PWA meta 与 Pages 刷新兜底
├── vite.config.ts                # base 默认 './'，CI 用 VITE_BASE 覆盖
├── public/
│   ├── data/
│   │   ├── manifest.json         # 数据总目录（版本、分类、来源、路径、数量、启用状态）
│   │   ├── questions/            # 9 个题库 JSON，共 247 题
│   │   ├── policies/             # 6 组政策 JSON，共 24 份文件
│   │   ├── theory/ people/ current_affairs/ speeches/ knowledge/
│   │   ├── exams/mock_exams.json # 6 套模拟试卷模板
│   │   └── news/announcements.json
│   ├── documents/policies/       # 官方原文 HTML 备份与 PDF
│   ├── manifest.webmanifest / sw.js / 404.html / 图标
├── src/
│   ├── types/                    # 公共数据与本地记录类型
│   ├── database/db.ts            # IndexedDB 封装、store 定义、原子替换
│   ├── services/                 # data / local / backup / session / search
│   ├── hooks/useAppData.ts       # useSyncExternalStore 订阅
│   ├── utils/                    # grading（判分与校验）、format
│   ├── components/               # Layout 与通用 UI
│   ├── pages/                    # 26 个页面
│   └── styles/global.css
├── scripts/
│   ├── build_data.py             # 公共数据构建器（生成 JSON + manifest）
│   ├── data_registry.py / q_common.py / q_data_*.py / content_def.py / questions_def.py
│   ├── extract_docs.py           # 官方网页正文提取（只提取排版，不改写不杜撰）
│   ├── validate-data.mjs         # 公共数据完整校验
│   ├── test-logic.mjs            # 判分/校验/快照/备份逻辑测试
│   ├── smoke-test.mjs            # 构建产物 HTTP 冒烟测试
│   ├── e2e-test.mjs              # 真实浏览器端到端测试
│   └── ts-loader.mjs             # Node 加载无扩展名 TS 导入
└── .github/workflows/deploy.yml  # GitHub Actions 构建 + Pages 部署
```

---

## 四、持续增加题库与政策资料（最重要的用法）

**网页代码不需要改动。** 启动时先读 `public/data/manifest.json`，再按 `sources[].path` 动态 `fetch` 各独立 JSON；新增数据集只需在 manifest 登记。

### 方式 A：直接新增 JSON（推荐给手工维护）

1. 在 `public/data/questions/` 下新建例如 `new_bank.json`，顶层为数组，每题至少包含：
   ```json
   {
     "id": "NEW-000001",
     "category": "职业教育法律法规",
     "subject": "职业教育法律法规",
     "type": "single",
     "question": "题干……",
     "options": { "A": "……", "B": "……", "C": "……", "D": "……" },
     "answer": ["B"],
     "explanation": "解析……",
     "knowledgePoints": ["知识点"],
     "difficulty": "medium",
     "importance": "high",
     "source": "资料出处（政策/文件名称）",
     "sourceUrl": "https://官方来源",
     "publishDate": "2022-04-20",
     "verified": true,
     "status": "current",
     "updatedAt": "2026-12-20"
   }
   ```
   `type` 支持 `single` / `multiple` / `judge` / `indeterminate`；`answer` 恒为数组；判断题选项使用 `A: 正确`、`B: 错误`。`verified: false` 或 `status: unverified` 的内容会标注为待核实，不作为正式考试题。
2. 在 `public/data/manifest.json` 的 `sources` 追加一条（字段含义见下方示例），`enabled` 设为 `true`，`count` 填实际题目数。
   ```json
   {
     "id": "q-new-bank", "kind": "questions", "category": "职业教育法律法规",
     "name": "新增题库名称", "path": "questions/new_bank.json", "count": 1,
     "updatedAt": "2026-12-20", "description": "题库简介", "enabled": true
   }
   ```
3. 运行 `npm run validate:data` 校验；通过后直接可用（分类、筛选、抽题、考试、搜索自动纳入）。

`kind` 可选值：`questions`、`policies`、`theory`、`people`、`current_affairs`、`speeches`、`knowledge`、`exams`、`news`，对应 `src/types` 中的不同记录结构。`policies` 记录必须含 `id / title / category / issuingDepartment / documentNumber / publishDate / effectiveDate / summary / keyPoints / sourceUrl / originalFile / relatedQuestionIds / verified / status / updatedAt`；可选 `originalHtml`、`sections`。

### 方式 B：用构建脚本维护（推荐给批量维护）

题库与资料的定义集中在 `scripts/q_data_*.py`、`scripts/content_def.py`，通过 `scripts/data_registry.py` 统一登记。修改后执行：

```bash
python scripts/build_data.py    # 重新生成 public/data/**/*.json 与 manifest.json
npm run validate:data
npm test
```

构建器会自动关联政策与题目、为模拟试卷模板填充题目 ID、把 `scripts/generated/doc_sections.json` 的原文章节注入对应政策。

### 新增政策原文 PDF / 网页备份

1. 把官方原始 PDF 放到 `public/documents/policies/<ID>.pdf`（**保留原始 PDF，不要只放摘要**）；
2. 若需站内网页阅读，可用 `python scripts/extract_docs.py` 从官方网页备份生成 `<ID>.html`（脚本只做正文提取与排版，绝不改写或杜撰官方文件内容）；
3. 在该政策 JSON 中登记 `originalFile: "documents/policies/<ID>.pdf"` 和/或 `originalHtml: "documents/policies/<ID>.html"`，并把 `originalAvailable` 设为 `true`；
4. `npm run validate:data` 会检查文件存在性与 PDF 文件头。

**尚未找到官方原文的文件**：把 `originalAvailable` 设为 `false`、`verified` 设为 `false`、`status` 设为 `unverified`，详情页会明确显示「本地原文待补充（待核实）」并给出官方来源链接，绝不显示推测或伪造的原文。

### 数据校验涵盖
manifest 结构与数量、JSON 顶层数组、必填字段、ID 唯一性、答案集合与选项键合法性、判断题选项、核实状态一致性、政策关联题目、试卷模板题目引用、原文文件存在性、PDF 文件头。运行时 `dataService.ts` 同样校验并生成 `warnings`，单条数据出错不会导致整站崩溃。

---

## 五、个人数据备份与恢复

「我的 → 数据备份与恢复」：
- 一键导出全部个人数据 JSON（`appId: zhijiaotong`、`schemaVersion: 1`、11 个 store）；
- 恢复前检查格式、版本、主键、重复主键，可选择「合并（按主键去重）」或「覆盖（单事务原子替换，失败自动回滚）」；
- 支持导出答题记录 CSV 与笔记 CSV；
- 失败不会破坏原有数据。

---

## 六、部署

见 [DEPLOY.md](DEPLOY.md)：GitHub Actions 自动构建并以 `VITE_BASE=/<仓库名>/` 发布到 GitHub Pages，无需购买域名、无需付费服务器。

## 七、资料准确性原则

题目质量、政策准确性与真实出处优先于题目数量。公共政策均记录来源与发布时间，有效性 / 修订 / 废止状态单独标注，不凭发布时间判断；未核实内容明确标注「待核实」，不作为正式考试题；不编造政策文件、领导人讲话或官方原文。

## 八、第二轮需求：完整目录与题量管理

- `public/data/categories.json`：九大一级分类 + 108 个二级分类（`/categories` 页可浏览、点击即筛题）。
- `public/data/policies_catalog.json`：41 份截图资料 + 18 份其他重要政策，含政策 ID、发布机关、日期、文号、原文状态、核验状态、最低题量、有效题量、星级分布、独立题库路径。重复的同一政策复用已有 `POLICY-*` ID，不重复建库。
- `public/data/policies/catalog_policies.json`：为目录中尚无政策记录的条目生成独立详情页数据；无法核实的标 `unverified`，不编造文号与链接。
- `public/data/questions/policies/<ID>.json`：每份政策一个独立题库文件，按唯一题目 ID 归属，禁止跨政策凑数；综合模拟考试抽题不重复计入。
- 题目标准字段：`policyId`、`subCategory`、`sourceDocument`、`sourceArticle`、`questionOrigin`、`classicQuestion`、`examFrequency`(1—5)、`examFrequencyLabel`、`frequencyEvidence`、`starReason`、`verified`。经典题标签仅在有可核实原题来源证据时显示，其余题目不显示任何来源标签。
- 填空题：支持标准答案与等价答案（空白/标点归一化），答题页可输入。
- `/quota` 题量管理页：逐份显示最低题量、当前有效题量、尚缺、经典题、五星至一星数量、知识点覆盖、原文核验状态、独立题库与达标状态；未达标明确显示「未完成」，不以全站总题量掩盖。
- `/study/policy/<ID>` 政策详情页扩展至 17 项要素（核心知识点、高频考点、重要数字、易混内容、专项题库、学习进度、答题统计、错题、收藏、个人笔记等）。

检查报告见 [CHECK_REPORT.md](CHECK_REPORT.md)（含 41 份清单与逐份题量对照表），真实数字交付报告见 [DELIVERY_REPORT.md](DELIVERY_REPORT.md)（含尚未完成项与所需资料）。

## 九、从 ima 知识库与官方网站持续补充原文与题目

已核实导入 41 份政策原文：其中 14 份来自 ima「教招考试职业教育」知识库，另有 27 份是知识库中尚未收录、经教育部/中国政府网/人社部等官方来源联网核实后补充的（含 3 份官方 PDF：P-05、P-40 为 PDF 直读，P-34 为通知页 + PDF 附件）。后续继续补充资料时按此顺序执行（都在项目根目录）：

```bash
# 1. 在 scripts/import_ima_docs.py 的 DOCS 中登记新条目（目录ID、正式名称、发布机关、文号、日期、官方网址/PDF）
#    PDF 类条目加 pdf_only=True 与 pdf/pdf_url；需要只截取某一部分时用 start_marker / end_marker
python scripts/import_ima_docs.py      # 抓官方原文 → public/documents/policies/<ID>.html + scripts/generated/ima_*.json
python scripts/build_ima_questions.py  # 按原文逐条挖掘 → public/data/questions/ima/<ID>.json
python scripts/build_data.py           # 重建全部 JSON、回填字段、生成独立题库并登记 manifest
python scripts/gen_reports.py          # 重新生成检查报告与交付报告（真实数字）
npm test && npm run test:e2e           # 全量回归
```

要点：
- 原始网页备份放在 `scripts/source_docs/ima/`，阅读用原文备份放在 `public/documents/policies/`；官方 PDF 附件原样保留（PDF 条目会剔除水印、页眉页脚与目录引导点，不修改正文文字）。
- 无法在官方渠道核实的文件不编造；清单与官方表述不一致时按官方原文建档并在目录备注。当前 41 份截图政策全部核到官方原文：P-24 为《教育部关于职业院校专业人才培养方案制订与实施工作的指导意见》（教职成〔2019〕13号）；P-15 官方为「九部门」（截图写「十部门」）；P-40 官方名称为《中国职业教育白皮书（2026年10月）》；P-36 政策名后括注「职教二十条」。
- `scripts/build_ima_questions.py` 一题只考原文一个明确成分，干扰项全部取自**同一份政策**其他条款的真实表述，解析引用原文句子；会过滤公文标题、主送机关、联系人等非考点句子；重复运行幂等，不会把已有题目重复计入。少数原文并列要点较零散的政策（P-01、P-02、P-05、P-08、P-09、P-10、P-39、P-24）的多选题在脚本中按原文逐道校准，避免选项出现残片。
- 生成器按 `questions/policies/<ID>.json` 中的非自有题目数计算缺口，只补到目录登记的最低题量，并强制每份政策同时具备单选、多选、判断三种题型；所有题目按出题顺序统一重排 ID，避免多轮候选产生重复编号。`validate:data` 同样会检查每份有题量要求的政策不少于最低题量且三种题型齐全。
- 新增题目一律 `classicQuestion=false`，只有能核实的公开原题才允许打「经典题」标签。

## 十、测试

见 [TEST_REPORT.md](TEST_REPORT.md)，含原 26 条最终验收标准逐项对照。
