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

const KINDS = new Set(['questions', 'policies', 'theory', 'people', 'current_affairs', 'speeches', 'knowledge', 'exams', 'news']);
const seenIds = new Set();
const policyIds = new Map();
const allQuestionIds = new Set();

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
      }
      if (r.verified === false) warns.push(`${r.id} 为待核实题目`);
    } else {
      if (typeof r.id !== 'string' || !r.id) errors.push(`${label} 缺少 id`);
      if (typeof r.title !== 'string' && !(s.kind === 'people' && typeof r.name === 'string')) errors.push(`${label} 缺少标题/姓名`);
      if (typeof r.category !== 'string' || !r.category) errors.push(`${label} 缺少 category`);
      if (localIds.has(r.id)) errors.push(`${s.path} 内重复 ID: ${r.id}`);
      localIds.add(r.id);
      if (s.kind === 'policies') {
        policyIds.set(r.id, r);
        for (const k of ['issuingDepartment', 'publishDate', 'sourceUrl', 'summary', 'status']) {
          if (!r[k]) errors.push(`${label} 政策缺少 ${k}`);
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

console.log('=== 公共数据校验 ===');
console.log(`数据源 ${stats.sources} 个 | JSON 文件 ${stats.files} 个 | 记录 ${stats.records} 条 | 题目 ${stats.questions} 道 | 原文引用 ${stats.documents} 处`);
console.log(`题库分类 ${manifest.categories?.length || 0} 个 | 数据版本 ${manifest.dataVersion}`);
if (warns.length) console.log(`提示 ${warns.length} 条：` + warns.slice(0, 5).join('; '));
if (errors.length) {
  console.error(`\n校验失败，共 ${errors.length} 个错误：`);
  errors.slice(0, 40).forEach((e) => console.error('  ✗ ' + e));
  process.exit(1);
}
console.log('✓ 全部通过：格式、字段、ID 唯一性、答案合法性、关联关系、原文文件');
