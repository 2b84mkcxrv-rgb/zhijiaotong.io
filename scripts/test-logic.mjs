/* 核心逻辑测试：直接加载生产代码中的 TS 模块，验证判分、校验、备份与全量题库 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import {
  normalizeAnswer, sameAnswer, isCorrect, gradeQuestion, validateQuestion,
  makeSnapshot, shuffle, calcScore, answerText, normalizeTextAnswer,
} from '../src/utils/grading.ts';
import { checkBackup } from '../src/services/backupService.ts';
import { toCSV, todayKey, clockLabel, durationLabel, pct, localDateKey } from '../src/utils/format.ts';
import { questionInSource, filterBySource } from '../src/utils/questionSource.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
function t(name, fn) {
  try { fn(); passed++; }
  catch (e) { console.error(`  ✗ ${name}: ${e.message}`); process.exitCode = 1; }
}

console.log('=== 核心逻辑测试 ===');

t('normalizeAnswer 去重/排序/大写', () => {
  assert.deepEqual(normalizeAnswer(['c', 'A', 'a', ' B ']), ['A', 'B', 'C']);
  assert.deepEqual(normalizeAnswer(null), []);
  assert.deepEqual(normalizeAnswer(['1', '?', 'D']), ['D']);
});
t('sameAnswer 顺序无关', () => {
  assert.equal(sameAnswer(['A', 'C'], ['c', 'a']), true);
  assert.equal(sameAnswer(['A', 'C'], ['A']), false);
});
t('单选题判分', () => {
  assert.equal(isCorrect('single', ['B'], ['B']), true);
  assert.equal(isCorrect('single', ['B'], ['C']), false);
  assert.equal(isCorrect('single', ['B'], []), false);
});
t('多选题必须完整匹配（漏选/错选均判错）', () => {
  assert.equal(isCorrect('multiple', ['A', 'B', 'C'], ['C', 'A', 'B']), true);
  assert.equal(isCorrect('multiple', ['A', 'B', 'C'], ['A', 'B']), false, '漏选应为错');
  assert.equal(isCorrect('multiple', ['A', 'B', 'C'], ['A', 'B', 'C', 'D']), false, '多选应为错');
  assert.equal(isCorrect('multiple', ['A', 'B'], ['A', 'C']), false);
});
t('判断题判分', () => {
  assert.equal(isCorrect('judge', ['A'], ['A']), true);
  assert.equal(isCorrect('judge', ['A'], ['B']), false);
});
t('gradeQuestion 与 answerText', () => {
  assert.equal(gradeQuestion({ type: 'single', answer: ['D'] }, ['D']), true);
  assert.equal(answerText(['C', 'A']), 'AC');
});
t('validateQuestion 拒绝非法题目', () => {
  const base = {
    id: 'TEST-000001', category: '测试', subject: '测试', type: 'single', question: '这是一道测试题目',
    options: { A: '甲', B: '乙' }, answer: ['A'], explanation: '解析内容足够长',
    knowledgePoints: ['考点'], difficulty: 'medium', importance: 'high', source: '测试',
    sourceUrl: 'https://example.com', publishDate: '2026-01-01', verified: true, updatedAt: '2026-01-01',
    policyId: 'P-35', subCategory: '国家法律', sourceDocument: '测试政策', sourceArticle: '第一条',
    questionOrigin: 'original_derivation', classicQuestion: false,
    examFrequency: 4, examFrequencyLabel: '四星高频考点', frequencyEvidence: [], starReason: '依据政策核心程度评定',
  };
  assert.equal(validateQuestion(base).length, 0);
  assert.ok(validateQuestion({ ...base, answer: ['Z'] }).length);
  assert.ok(validateQuestion({ ...base, type: 'multiple' }).length);
  assert.ok(validateQuestion({ ...base, type: 'judge', options: { A: '甲', B: '乙' } }).length);
  assert.ok(validateQuestion({ ...base, difficulty: 'impossible' }).length);
  assert.ok(validateQuestion({ ...base, explanation: '' }).length);
});
t('填空题：标准答案与等价答案判分', () => {
  const q = { type: 'blank', answer: ['职业教育法', '中华人民共和国职业教育法'] };
  assert.equal(gradeQuestion(q, ['职业教育法']), true);
  assert.equal(gradeQuestion(q, '中华人民共和国职业教育法'), true);
  assert.equal(gradeQuestion(q, ['职业教育法。']), true, '允许标点差异');
  assert.equal(gradeQuestion(q, ['教育法']), false, '不等价答案应判错');
  assert.equal(gradeQuestion(q, ''), false, '空答案应判错');
  assert.equal(answerText(['职业教育法', '中华人民共和国职业教育法']), '职业教育法 / 中华人民共和国职业教育法');
  const valid = { ...{ id: 'BLANK-1', category: 'C', subject: 'S', type: 'blank', question: '填写本法名称',
    answer: ['职业教育法'], explanation: '依据第一条填写本法名称', knowledgePoints: ['名称'],
    difficulty: 'medium', importance: 'high', source: 'S', sourceUrl: 'https://example.com',
    publishDate: '2026-01-01', verified: true, updatedAt: '2026-01-01', policyId: '', subCategory: 'C',
    sourceDocument: 'S', sourceArticle: 'S', questionOrigin: 'original_derivation', classicQuestion: false,
    examFrequency: 3, examFrequencyLabel: '三星重要考点', frequencyEvidence: [], starReason: '依据原文核心程度评定' } };
  assert.equal(validateQuestion(valid).length, 0);
  assert.ok(validateQuestion({ ...valid, options: { A: '甲', B: '乙' } }).length, '填空题不应有选项');
  assert.ok(validateQuestion({ ...valid, answer: [] }).length, '填空题必须有答案');
  assert.deepEqual(normalizeTextAnswer(['  职业教育法。', '职业教育法']), ['职业教育法']);
});
t('经典题标签资格与星级字段校验', () => {
  const base = {
    id: 'CLASSIC-1', category: 'C', subject: 'S', type: 'single', question: '题干内容足够长',
    options: { A: '甲', B: '乙' }, answer: ['A'], explanation: '详细解析内容',
    knowledgePoints: ['k'], difficulty: 'medium', importance: 'high', source: 'S',
    sourceUrl: 'https://example.com', publishDate: '2026-01-01', verified: true, updatedAt: '2026-01-01',
    policyId: '', subCategory: 'C', sourceDocument: 'S', sourceArticle: 'S',
    questionOrigin: 'public_original', starReason: '依据政策核心程度评定', frequencyEvidence: [],
  };
  assert.ok(validateQuestion({ ...base, classicQuestion: true, examFrequency: 5, examFrequencyLabel: '五星必考重点' }).length,
    '无可核实来源证据不得标记经典题');
  assert.ok(validateQuestion({ ...base, classicQuestion: false, examFrequency: 6, examFrequencyLabel: 'x' }).length,
    '星级必须在 1-5');
  assert.equal(validateQuestion({ ...base, classicQuestion: false, examFrequency: 5,
    examFrequencyLabel: '五星必考重点' }).length, 0, '原创题可以有五星，与经典题标签相互独立');
});
t('makeSnapshot 生成独立快照', () => {
  const q = { id: 'X', question: '题干', options: { A: '1', B: '2' }, answer: ['A'], type: 'single',
    explanation: '解析', knowledgePoints: ['k'], source: 's', category: 'c', subject: 'u' };
  const s = makeSnapshot(q);
  s.options.A = 'changed'; s.answer.push('B');
  assert.equal(q.options.A, '1'); assert.equal(q.answer.length, 1);
});
t('shuffle 不改变原数组且元素不丢失', () => {
  const a = Array.from({ length: 50 }, (_, i) => i);
  const b = shuffle(a, 123);
  assert.equal(a.length, 50); assert.equal(b.length, 50);
  assert.deepEqual([...a].sort((x, y) => x - y), [...b].sort((x, y) => x - y));
  assert.equal(a[0], 0);
});
t('calcScore / pct / 时间格式', () => {
  assert.equal(calcScore(7, 10), 70);
  assert.equal(calcScore(1, 3), 33.3);
  assert.equal(calcScore(0, 0), 0);
  assert.equal(pct(3, 4), 75);
  assert.equal(clockLabel(3661000), '01:01:01');
  assert.equal(durationLabel(65000), '1分5秒');
  assert.match(todayKey(), /^\d{4}-\d{2}-\d{2}$/);
});
t('toCSV 正确转义', () => {
  const csv = toCSV(['列A', '列B'], [['a,b', '含"引号"'], ['换行\n测试', 'ok']]);
  assert.ok(csv.startsWith('\ufeff'));
  assert.ok(csv.includes('"a,b"'));
  assert.ok(csv.includes('"含""引号"""'));
  assert.ok(csv.includes('"换行\n测试"'));
});
t('checkBackup 格式/版本/主键校验', () => {
  const good = { app: '职教通', appId: 'zhijiaotong', schemaVersion: 1, exportedAt: new Date().toISOString(),
    stores: { answers: [{ id: 'a1', at: '2026-01-01' }], notes: [] } };
  assert.equal(checkBackup(JSON.stringify(good)).ok, true);
  assert.equal(checkBackup('not json').ok, false);
  assert.equal(checkBackup(JSON.stringify({ ...good, appId: 'other' })).ok, false);
  assert.equal(checkBackup(JSON.stringify({ ...good, schemaVersion: 99 })).ok, false);
  assert.equal(checkBackup(JSON.stringify({ ...good, stores: { answers: [{}] } })).ok, false);
  assert.equal(checkBackup(JSON.stringify({ ...good, stores: { answers: [{ id: 'x' }, { id: 'x' }] } })).ok, false);
  const v0 = checkBackup(JSON.stringify({ ...good, schemaVersion: undefined }));
  assert.equal(v0.ok, false);
});

// ---- 全量题库端到端判分与格式校验 ----
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/manifest.json'), 'utf8'));
const qSources = manifest.sources.filter((s) => s.kind === 'questions');
const questions = qSources.flatMap((s) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', s.path), 'utf8')));
const typeCount = {};
let wrongCaseCount = 0;
// 题量管理/题库中心按数据源筛题：每个题库（含 41 个政策专项题库）必须能筛出自己的全部题目
t('每个题库数据源都能筛出全部题目', () => {
  for (const s of qSources) {
    const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', s.path), 'utf8'));
    const own = filterBySource(questions, s.id).map((q) => q.id);
    assert.equal(rows.length, s.count, `${s.id} 文件题数 ${rows.length} 与 manifest ${s.count} 不一致`);
    assert.equal(own.length, rows.length, `${s.id} 只能筛出 ${own.length}/${rows.length} 题`);
    for (const q of rows) assert.ok(questionInSource(q.id, s.id), `${s.id} 未识别题目 ${q.id}`);
  }
});
for (const q of questions) {
  typeCount[q.type] = (typeCount[q.type] || 0) + 1;
  t(`题目 ${q.id} 格式`, () => assert.deepEqual(validateQuestion(q), []));
  t(`题目 ${q.id} 用标准答案自测`, () => assert.equal(gradeQuestion(q, q.answer), true));
  const keys = Object.keys(q.options);
  const other = keys.filter((k) => !q.answer.includes(k));
  if (q.answer.length > 1) {
    t(`题目 ${q.id} 漏选判错`, () => assert.equal(gradeQuestion(q, q.answer.slice(0, -1)), false));
    wrongCaseCount++;
  }
  if (other.length) {
    t(`题目 ${q.id} 错误选项判错`, () => assert.equal(gradeQuestion(q, [other[0]]), false));
    wrongCaseCount++;
  }
  t(`题目 ${q.id} 空选判错`, () => assert.equal(gradeQuestion(q, []), false));
}

console.log(`题目 ${questions.length} 道，题型分布: ${JSON.stringify(typeCount)}，漏选/错选反例 ${wrongCaseCount} 组`);

t('localDateKey 按本地日期归类（避免 UTC 凌晨日期错位）', () => {
  const early = new Date(2026, 11, 21, 0, 30, 0); // 本地时间 00:30
  assert.equal(localDateKey(early.toISOString()), '2026-12-21');
  const late = new Date(2026, 11, 21, 23, 50, 0);
  assert.equal(localDateKey(late.toISOString()), '2026-12-21');
});

if (process.exitCode) {
  console.error(`\n测试未全部通过`);
  process.exit(1);
}
console.log(`✓ 全部通过（${passed} 项断言组）`);
