/**
 * 题目数据源归属判断。
 * 旧题库（9 个）的题目 ID 前缀沿用历史编码；政策专项题库（数据源 ID 形如 ima-P-01）
 * 的题目 ID 为 `<政策ID>-Q0001` 形式。所有页面必须共用此判断，避免只认旧前缀导致筛出 0 题。
 */
const LEGACY_PREFIX: Record<string, string> = {
  'q-vocational-law': 'VLAW', 'q-vocational-policy': 'VPOL',
  'q-education-theory': 'EDUT', 'q-psychology': 'PSYC',
  'q-current-affairs': 'CAFF', 'q-education-news': 'ENEW',
  'q-vocational-people': 'PEOP', 'q-leaders-speeches': 'SPCH', 'q-comprehensive': 'COMP',
};

/** 某个题目 ID 是否属于指定数据源 */
export function questionInSource(questionId: string, sourceId: string): boolean {
  const legacy = LEGACY_PREFIX[sourceId];
  if (legacy) return questionId.startsWith(`${legacy}-`);
  if (sourceId.startsWith('ima-')) return questionId.startsWith(`${sourceId.slice(4)}-Q`);
  return false;
}

/** 从题目列表里筛出某个数据源的题目 */
export function filterBySource<T extends { id: string }>(questions: T[], sourceId: string): T[] {
  return questions.filter((q) => questionInSource(q.id, sourceId));
}
