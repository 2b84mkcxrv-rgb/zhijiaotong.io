/* 公共数据完整校验：manifest / JSON 格式 / 字段 / 重复 ID / 答案合法性 / 原文文件存在性 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateQuestion } from '../src/utils/grading.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'public', 'data');
const errors = [];
const warns = [];
const stats = { sources: 0, questions: 0, records: 0, documents: 0, files: 0 };

function readJson(rel) {
  const p = path.join(DATA, rel);
  if (!fs.existsSync(p)) { errors.push(`缺少文件: ${rel}`); return null; }
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { errors.push(`${rel} JSON 解析失败: ${e.message}`); return null; }
}

const manifest = readJson('manifest.json');
if (!manifest) { console.error(errors.join('\n')); process.exit(1); }
if (manifest.app !== '职教通' || !manifest.dataVersion) errors.push('manifest 缺少 app / dataVersion');
if (!Array.isArray(manifest.categories) || !manifest.categories.length) errors.push('manifest.categories 为空');
if (!Array.isArray(manifest.sources)) errors.push('manifest.sources 不是数组');

const KINDS = new Set(['questions', 'policies', 'theory', 'people', 'current_affairs', 'speeches',
  'knowledge', 'exams', 'news', 'categories', 'catalog']);
const seenIds = new Set();
const policyIds = new Map();
const allQuestionIds = new Set();
const questionMap = new Map();

for (const s of manifest.sources || []) {
  stats.sources++;
  stats.files++;
  for (const k of ['id', 'kind', 'category', 'name', 'path', 'count', 'updatedAt', 'description', 'enabled']) {
    if (s[k] === undefined) errors.push(`manifest 源 ${s.id || '?'} 缺字段 ${k}`);
  }
  if (!KINDS.has(s.kind)) errors.push(`${s.id}: kind 不合法 ${s.kind}`);
  if (seenIds.has(s.id)) errors.push(`manifest 重复数据源 id: ${s.id}`);
  seenIds.add(s.id);
  const rows = readJson(s.path);
  if (rows === null) continue;
  if (!Array.isArray(rows)) { errors.push(`${s.path} 顶层必须是数组`); continue; }
  if (rows.length !== s.count) errors.push(`${s.path} count=${s.count} 实际=${rows.length}`);
  stats.records += rows.length;
  const localIds = new Set();
  rows.forEach((r, i) => {
    const label = `${s.path}[${i}]`;
    if (!r || typeof r !== 'object' || Array.isArray(r)) { errors.push(`${label} 不是对象`); return; }
    if (s.kind === 'questions') {
      stats.questions++;
      const errs = validateQuestion(r);
      errs.forEach((e) => errors.push(`${label} (${r.id}) ${e}`));
      if (r.id) {
        if (allQuestionIds.has(r.id)) errors.push(`全局重复题目 ID: ${r.id}`);
        allQuestionIds.add(r.id);
        questionMap.set(r.id, r);
      }
      if (r.verified === false) warns.push(`${r.id} 为待核实题目`);
    } else if (s.kind === 'categories') {
      if (typeof r.name !== 'string' || !r.name) errors.push(`${label} 分类缺少 name`);
      if (!Array.isArray(r.subCategories) || !r.subCategories.length) errors.push(`${label} 分类缺少 subCategories`);
    } else if (s.kind === 'catalog') {
      if (typeof r.name !== 'string' || !r.name) errors.push(`${label} 目录缺少 name`);
      if (typeof r.minQuestions !== 'number') errors.push(`${label} 目录缺少 minQuestions`);
      if (typeof r.quotaConfirmed !== 'boolean') errors.push(`${label} 目录缺少 quotaConfirmed`);
      if (typeof r.bankPath !== 'string' || !r.bankPath) errors.push(`${label} 目录缺少 bankPath`);
      if (r.originalStatus === 'verified') {
        for (const f of [r.originalFile, r.originalHtml].filter(Boolean)) {
          if (!fs.existsSync(path.join(ROOT, 'public', f))) errors.push(`${r.id} 登记的原文不存在: ${f}`);
        }
      }
    } else {
      if (typeof r.id !== 'string' || !r.id) errors.push(`${label} 缺少 id`);
      if (typeof r.title !== 'string' && !(s.kind === 'people' && typeof r.name === 'string')) errors.push(`${label} 缺少标题/姓名`);
      if (typeof r.category !== 'string' || !r.category) errors.push(`${label} 缺少 category`);
      if (localIds.has(r.id)) errors.push(`${s.path} 内重复 ID: ${r.id}`);
      localIds.add(r.id);
      if (s.kind === 'policies') {
        policyIds.set(r.id, r);
        for (const k of ['issuingDepartment', 'publishDate', 'sourceUrl', 'summary', 'status']) {
          // 未核验政策允许缺少发布日期/官方链接，但必须明确标为待核验，不允许伪造
          if (!r[k] && (k === 'publishDate' || k === 'sourceUrl') && r.status === 'unverified' && r.verified === false) {
            warns.push(`${r.id} ${k} 待核实`);
          } else if (!r[k]) errors.push(`${label} 政策缺少 ${k}`);
        }
        if (!['current', 'amended', 'abolished', 'unverified'].includes(r.status)) errors.push(`${label} status 不合法`);
        if (r.originalAvailable) {
          for (const f of [r.originalFile, r.originalHtml].filter(Boolean)) {
            const fp = path.join(ROOT, 'public', f);
            if (!fs.existsSync(fp)) errors.push(`${r.id} 登记的原文件不存在: ${f}`);
            else stats.documents++;
          }
        }
        if (!Array.isArray(r.relatedQuestionIds)) errors.push(`${label} relatedQuestionIds 应为数组`);
        if (Array.isArray(r.sections)) {
          r.sections.forEach((sec, j) => {
            if (!sec.title || !Array.isArray(sec.paragraphs)) errors.push(`${r.id} sections[${j}] 结构不合法`);
          });
        }
      }
      if (s.kind === 'exams') {
        if (!Array.isArray(r.questionIds)) errors.push(`${r.id} questionIds 应为数组`);
        else r.questionIds.forEach((qid) => { if (!allQuestionIds.has(qid)) errors.push(`试卷 ${r.id} 引用了不存在的题目 ${qid}`); });
      }
    }
  });
  // 同一题库内题目必须按「全部单选 → 全部多选 → 全部判断」分组排列
  if (s.kind === 'questions') {
    const order = { single: 0, multiple: 1, judge: 2, blank: 3 };
    let lastOrder = -1;
    let lastType = '';
    for (const r of rows) {
      const cur = order[r.type] ?? 9;
      if (cur < lastOrder) {
        errors.push(`${s.path} 题目顺序未按单选/多选/判断分组: ${r.id}(${r.type}) 排在 ${lastType} 之后`);
        break;
      }
      lastOrder = cur;
      lastType = r.type;
    }
  }
}

// 政策关联题目二次校验（题目可能分布在多个文件，故统一在末尾检查）
for (const [pid, p] of policyIds) {
  for (const qid of p.relatedQuestionIds || []) {
    if (!allQuestionIds.has(qid)) errors.push(`政策 ${pid} 关联了不存在的题目 ${qid}`);
  }
}
// 原文文件清单
const docDir = path.join(ROOT, 'public', 'documents', 'policies');
if (fs.existsSync(docDir)) {
  for (const f of fs.readdirSync(docDir)) {
    if (f.endsWith('.pdf')) {
      const buf = fs.readFileSync(path.join(docDir, f));
      if (buf.subarray(0, 4).toString() !== '%PDF') errors.push(`${f} 不是有效 PDF`);
    }
  }
}

/* ---- 政策独立题库：一致性、唯一 ID、跨政策凑数、题量对照 ---- */
const catalog = readJson('policies_catalog.json');
const quota = { target: 0, autonomous: 0, actual: 0, gap: 0, reached: 0, pending: 0, banks: 0, emptyBanks: 0 };
const bankOwner = new Map();
if (Array.isArray(catalog)) {
  for (const c of catalog) {
    const rows = readJson(c.bankPath);
    if (!Array.isArray(rows)) { errors.push(`${c.id} 独立题库格式不合法`); continue; }
    quota.banks++;
    if (!rows.length) quota.emptyBanks++;
    if (rows.length !== c.questionCount) errors.push(`${c.id} 目录登记 ${c.questionCount} 题，独立题库实际 ${rows.length} 题`);
    const ids = new Set();
    for (const q of rows) {
      if (q.policyId !== c.id) errors.push(`${c.id} 题库含归属不符题目 ${q.id} (${q.policyId})`);
      if (!allQuestionIds.has(q.id)) errors.push(`${c.id} 题库含主题库不存在的题目 ${q.id}`);
      if (ids.has(q.id)) errors.push(`${c.id} 题库内重复题目 ID: ${q.id}`);
      ids.add(q.id);
      if (bankOwner.has(q.id) && bankOwner.get(q.id) !== c.id) {
        errors.push(`题目 ${q.id} 被多份政策题库重复计入（跨政策凑数）`);
      }
      bankOwner.set(q.id, c.id);
      const main = questionMap.get(q.id);
      if (main && JSON.stringify(main) !== JSON.stringify(q)) errors.push(`${c.id} 题库题目 ${q.id} 与主题库内容不一致`);
    }
    if (c.minQuestions > 0) {
      if (rows.length < c.minQuestions) errors.push(`${c.id} 独立题库 ${rows.length} 题，低于最低要求 ${c.minQuestions} 题`);
      const typeSet = new Set(rows.map((q) => q.type));
      for (const [t, label] of [['single', '单选题'], ['multiple', '多选题'], ['judge', '判断题']]) {
        if (!typeSet.has(t)) errors.push(`${c.id} 独立题库缺少${label}（单选/多选/判断须同时具备）`);
      }
    }
    if (c.quotaConfirmed) {
      quota.target += c.minQuestions;
      quota.gap += Math.max(0, c.minQuestions - c.effectiveQuestionCount);
      if (c.effectiveQuestionCount >= c.minQuestions) quota.reached++;
    } else quota.pending++;
    quota.actual += c.effectiveQuestionCount;
    if (c.quotaSource === 'autonomous') quota.autonomous += c.minQuestions;
  }
}

/* ---- 重复题检测：完全相同题干 + 近似改写（bigram Jaccard） ---- */
const normStem = (s) => String(s || '').toLowerCase().replace(/[\s，,。.；;：:、"'“”‘’（）()《》<>？?、]/g, '');
const stemMap = new Map();
const stems = [];
for (const [qid, q] of questionMap) {
  const key = normStem(q.question);
  if (stemMap.has(key)) errors.push(`题干完全重复: ${qid} 与 ${stemMap.get(key)}`);
  else stemMap.set(key, qid);
  stems.push({ qid, key, pid: q.policyId || '' });
}
const bigrams = (s) => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };
let nearDup = 0;
for (let i = 0; i < stems.length; i++) {
  const a = bigrams(stems[i].key);
  if (!a.size) continue;
  for (let j = i + 1; j < stems.length; j++) {
    if (stems[i].pid !== stems[j].pid) continue; // 同一政策内才做近似检测
    const b = bigrams(stems[j].key);
    let inter = 0;
    for (const g of a) if (b.has(g)) inter++;
    const ratio = inter / (a.size + b.size - inter);
    if (ratio >= 0.88) { nearDup++; warns.push(`近似重复题干: ${stems[i].qid} / ${stems[j].qid} (${ratio.toFixed(2)})`); }
  }
}

console.log('=== 公共数据校验 ===');
console.log(`数据源 ${stats.sources} 个 | JSON 文件 ${stats.files} 个 | 记录 ${stats.records} 条 | 题目 ${stats.questions} 道 | 原文引用 ${stats.documents} 处`);
console.log(`题库分类 ${manifest.categories?.length || 0} 个 | 数据版本 ${manifest.dataVersion}`);
console.log(`政策目录 ${catalog?.length || 0} 条 | 独立题库 ${quota.banks} 个（空 ${quota.emptyBanks} 个）| 题量待确认 ${quota.pending} 条`);
console.log(`题量对照：截图明确最低合计 ${quota.target} 题 | 自主规划 ${quota.autonomous} 题 | 全部政策题 ${quota.actual} 题 | 达标 ${quota.reached} 份 | 逐份缺口合计 ${quota.gap} 题`);
console.log(`去重检测：题干完全重复 ${errors.filter((e) => e.startsWith('题干完全重复')).length} 组 | 近似改写 ${nearDup} 组`);
if (warns.length) console.log(`提示 ${warns.length} 条：` + warns.slice(0, 5).join('; '));
if (errors.length) {
  console.error(`\n校验失败，共 ${errors.length} 个错误：`);
  errors.slice(0, 40).forEach((e) => console.error('  ✗ ' + e));
  process.exit(1);
}
console.log('✓ 全部通过：格式、字段、ID 唯一性、答案合法性、关联关系、原文文件');
