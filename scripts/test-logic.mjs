/* 核心逻辑测试：直接加载生产代码中的 TS 模块，验证判分、校验、备份与全量题库 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import {
  normalizeAnswer, sameAnswer, isCorrect, gradeQuestion, validateQuestion,
  makeSnapshot, shuffle, calcScore, answerText,
} from '../src/utils/grading.ts';
import { checkBackup } from '../src/services/backupService.ts';
import { toCSV, todayKey, clockLabel, durationLabel, pct } from '../src/utils/format.ts';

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
  };
  assert.equal(validateQuestion(base).length, 0);
  assert.ok(validateQuestion({ ...base, answer: ['Z'] }).length);
  assert.ok(validateQuestion({ ...base, type: 'multiple' }).length);
  assert.ok(validateQuestion({ ...base, type: 'judge', options: { A: '甲', B: '乙' } }).length);
  assert.ok(validateQuestion({ ...base, difficulty: 'impossible' }).length);
  assert.ok(validateQuestion({ ...base, explanation: '' }).length);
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
if (process.exitCode) {
  console.error(`\n测试未全部通过`);
  process.exit(1);
}
console.log(`✓ 全部通过（${passed} 项断言组）`);
