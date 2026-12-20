import type { Question, QuestionSnapshot, QuestionType } from '../types';

/** 规范化答案：去空白、大写、去重、排序 */
export function normalizeAnswer(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const set = new Set<string>();
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const v = raw.trim().toUpperCase();
    if (/^[A-Z]$/.test(v)) set.add(v);
  }
  return [...set].sort();
}

export function sameAnswer(a: string[], b: string[]): boolean {
  const x = normalizeAnswer(a);
  const y = normalizeAnswer(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

/** 填空题：规范化文本答案，支持等价答案（去空白、标点、大小写、全角引号） */
export function normalizeTextAnswer(input: unknown): string[] {
  const arr = Array.isArray(input) ? input : [input];
  const norm = (v: string) => v.trim().toLowerCase()
    .replace(/[\s，,。.；;：:、"'“”‘’（）()《》<>]/g, '');
  return [...new Set(arr.filter((v): v is string => typeof v === 'string').map(norm).filter(Boolean))].sort();
}

/** 判分核心：多选/不定项必须完整匹配，部分选对也判错 */
export function isCorrect(_type: QuestionType, answer: string[], selected: unknown): boolean {
  return sameAnswer(answer, normalizeAnswer(selected));
}

export function gradeQuestion(q: Pick<Question, 'type' | 'answer'>, selected: unknown): boolean {
  if (q.type === 'blank') {
    const want = normalizeTextAnswer(q.answer);
    const got = normalizeTextAnswer(selected);
    return got.length === 1 && want.includes(got[0]);
  }
  return isCorrect(q.type, q.answer, selected);
}

/** 数据校验：返回错误信息数组，空数组代表通过 */
export function validateQuestion(q: unknown): string[] {
  const errs: string[] = [];
  if (!q || typeof q !== 'object') return ['不是对象'];
  const o = q as Record<string, unknown>;
  const required = [
    'id', 'category', 'subject', 'type', 'question', 'answer',
    'explanation', 'knowledgePoints', 'difficulty', 'importance', 'source',
    'sourceUrl', 'publishDate', 'verified', 'updatedAt',
  ];
  for (const k of required) {
    if (o[k] === undefined || o[k] === null || o[k] === '') errs.push(`缺少字段 ${k}`);
  }
  if (typeof o.id !== 'string' || !/^[A-Z0-9_-]+$/.test(o.id)) errs.push('id 格式不合法');
  const types: QuestionType[] = ['single', 'multiple', 'judge', 'indefinite', 'blank'];
  if (!types.includes(o.type as QuestionType)) errs.push(`type 不合法: ${String(o.type)}`);
  if (!['easy', 'medium', 'hard'].includes(o.difficulty as string)) errs.push('difficulty 不合法');
  if (!['low', 'medium', 'high'].includes(o.importance as string)) errs.push('importance 不合法');
  if (typeof o.question !== 'string' || o.question.trim().length < 5) errs.push('题干过短');
  if (typeof o.explanation !== 'string' || o.explanation.trim().length < 4) errs.push('解析过短');
  if (!Array.isArray(o.knowledgePoints)) errs.push('knowledgePoints 应为数组');
  const t0 = o.type as QuestionType;
  if (t0 === 'blank') {
    if (!normalizeTextAnswer(o.answer).length) errs.push('blank 题缺少标准答案/等价答案');
    if (o.options && typeof o.options === 'object' && Object.keys(o.options as object).length) {
      errs.push('blank 题不应提供选项');
    }
  } else if (!o.options || typeof o.options !== 'object' || Array.isArray(o.options)) {
    errs.push('options 应为对象');
  } else {
    const opts = o.options as Record<string, unknown>;
    const keys = Object.keys(opts);
    if (keys.length < 2) errs.push('选项少于 2 个');
    for (const k of keys) {
      if (!/^[A-Z]$/.test(k)) errs.push(`选项键不合法: ${k}`);
      if (typeof opts[k] !== 'string' || !String(opts[k]).trim()) errs.push(`选项 ${k} 为空`);
    }
    const ans = normalizeAnswer(o.answer);
    if (ans.length === 0) errs.push('answer 为空');
    for (const a of ans) if (!keys.includes(a)) errs.push(`答案 ${a} 不在选项中`);
    const t = o.type as QuestionType;
    if ((t === 'single' || t === 'judge') && ans.length !== 1) errs.push(`${t} 题答案必须恰好 1 项`);
    if (t === 'multiple' && ans.length < 2) errs.push('multiple 题答案必须 >= 2 项');
    if (t === 'judge') {
      const values = keys.map((k) => String(opts[k]));
      if (!values.some((v) => v.includes('正确')) || !values.some((v) => v.includes('错误'))) {
        errs.push('判断题选项应包含 正确 / 错误');
      }
    }
  }
  if (o.verified === false && !String(o.explanation ?? '').includes('待核实')) {
    errs.push('未核实题目解析中应包含"待核实"说明');
  }
  /* 题目标准结构（第十二节）：星级、来源类型、经典题资格、政策归属 */
  if (typeof o.examFrequency !== 'number' || o.examFrequency < 1 || o.examFrequency > 5) {
    errs.push('缺少合法的常考星级 examFrequency(1-5)');
  }
  if (typeof o.examFrequencyLabel !== 'string' || !o.examFrequencyLabel) errs.push('缺少 examFrequencyLabel');
  if (typeof o.starReason !== 'string' || !o.starReason) errs.push('缺少 starReason 星级评定理由');
  if (!Array.isArray(o.frequencyEvidence)) errs.push('frequencyEvidence 应为数组');
  if (typeof o.classicQuestion !== 'boolean') errs.push('缺少 classicQuestion');
  if (o.classicQuestion === true && (!o.questionOrigin || !o.sourceUrl || !Array.isArray(o.frequencyEvidence) || !(o.frequencyEvidence as unknown[]).length)) {
    errs.push('经典题必须有可核实的来源信息与来源证据');
  }
  if (typeof o.questionOrigin !== 'string' || !o.questionOrigin) errs.push('缺少 questionOrigin');
  if (typeof o.policyId !== 'string') errs.push('缺少 policyId（分类题应为空串）');
  if (typeof o.subCategory !== 'string') errs.push('缺少 subCategory');
  if (typeof o.sourceDocument !== 'string') errs.push('缺少 sourceDocument');
  if (typeof o.sourceArticle !== 'string') errs.push('缺少 sourceArticle');
  return errs;
}

export function makeSnapshot(q: Question): QuestionSnapshot {
  return {
    id: q.id,
    question: q.question,
    options: { ...q.options },
    answer: [...q.answer],
    type: q.type,
    explanation: q.explanation,
    knowledgePoints: [...q.knowledgePoints],
    source: q.source,
    category: q.category,
    subject: q.subject,
  };
}

export const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  indefinite: '不定项',
  blank: '填空题',
};

export const DIFFICULTY_LABEL: Record<string, string> = {
  easy: '简单', medium: '中等', hard: '较难',
};

export const IMPORTANCE_LABEL: Record<string, string> = {
  low: '一般', medium: '重要', high: '重点',
};

export function answerText(ans: string[]): string {
  const letters = normalizeAnswer(ans);
  // 填空题的答案是文本（含等价答案），不能按选项字母处理
  return letters.length ? letters.join('') : (Array.isArray(ans) ? ans.join(' / ') : '');
}

export function shuffle<T>(arr: T[], seed?: number): T[] {
  const a = [...arr];
  let s = seed ?? Date.now();
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function calcScore(correct: number, total: number, full = 100): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * full * 10) / 10;
}
