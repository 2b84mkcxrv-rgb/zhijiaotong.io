import * as db from '../database/db';
import type {
  AnswerRecord, WrongRecord, FavoriteRecord, ExamRecord, ProgressRecord,
  NoteRecord, PlanRecord, AnnotationRecord, DailyRecord, SearchHistoryRecord,
  Question, QuestionSnapshot,
} from '../types';
import { makeSnapshot, gradeQuestion } from '../utils/grading';
import { todayKey, uid, pct, localDateKey } from '../utils/format';

export interface LocalSnapshot {
  answers: AnswerRecord[];
  wrong: WrongRecord[];
  favorites: FavoriteRecord[];
  exams: ExamRecord[];
  progress: ProgressRecord[];
  notes: NoteRecord[];
  plans: PlanRecord[];
  annotations: AnnotationRecord[];
  daily: DailyRecord[];
  settings: Record<string, unknown>;
  searchHistory: SearchHistoryRecord[];
}

const empty = (): LocalSnapshot => ({
  answers: [], wrong: [], favorites: [], exams: [], progress: [], notes: [],
  plans: [], annotations: [], daily: [], settings: {}, searchHistory: [],
});

let snapshot: LocalSnapshot = empty();
let ready = false;
const listeners = new Set<() => void>();
let loadPromise: Promise<void> | null = null;

function emit() { listeners.forEach((f) => f()); }
export function subscribeLocal(cb: () => void): () => void { listeners.add(cb); return () => listeners.delete(cb); }
export function getLocalSnapshot(): LocalSnapshot { return snapshot; }
export function isLocalReady(): boolean { return ready; }

async function refreshStore(name: db.StoreName): Promise<void> {
  const rows = await db.getAll<Record<string, unknown>>(name);
  if (name === 'settings') {
    const m: Record<string, unknown> = {};
    for (const r of rows) m[String(r.key)] = r.value;
    snapshot = { ...snapshot, settings: m };
  } else {
    snapshot = { ...snapshot, [name]: rows } as LocalSnapshot;
  }
}

export function loadLocal(): Promise<void> {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    for (const name of db.BACKUP_STORES) await refreshStore(name);
    ready = true;
    emit();
  })().catch((e) => {
    loadPromise = null;
    throw e;
  });
  return loadPromise;
}

/** 所有写操作统一走这里：写库 → 刷新快照 → 通知界面，实现自动保存 */
export async function commit(name: db.StoreName, fn: () => Promise<void>): Promise<void> {
  await fn();
  await refreshStore(name);
  emit();
}

/* ---------------- 答题 ---------------- */
export async function recordAnswer(
  q: Question, selected: string[], mode: AnswerRecord['mode'], durationMs = 0, examId?: string,
): Promise<boolean> {
  const correct = gradeQuestion(q, selected);
  const at = new Date().toISOString();
  const snap = makeSnapshot(q);
  const rec: AnswerRecord = {
    id: uid('ANS'), questionId: q.id, snapshot: snap, selected, correct,
    mode, examId, at, durationMs,
  };
  await db.put('answers', rec);
  if (correct) {
    const w = await db.getOne<WrongRecord>('wrong', q.id);
    if (w && !w.resolved) await db.put('wrong', { ...w, resolved: true });
  } else {
    const w = await db.getOne<WrongRecord>('wrong', q.id);
    await db.put('wrong', {
      questionId: q.id, snapshot: snap, wrongCount: (w?.wrongCount || 0) + 1,
      lastWrongAt: at, resolved: false,
    });
  }
  await bumpDaily({ answered: 1, correct: correct ? 1 : 0, minutes: Math.round(durationMs / 60000) });
  await refreshStore('answers');
  await refreshStore('wrong');
  await refreshStore('daily');
  emit();
  return correct;
}

export async function submitExamAnswer(
  q: Question, selected: string[], examId: string,
): Promise<boolean> {
  return recordAnswer(q, selected, 'exam', 0, examId);
}

export async function bumpDaily(delta: Partial<Pick<DailyRecord, 'answered' | 'correct' | 'exams' | 'minutes'>>) {
  const date = todayKey();
  const cur = (await db.getOne<DailyRecord>('daily', date)) || {
    date, answered: 0, correct: 0, exams: 0, minutes: 0, updatedAt: new Date().toISOString(),
  };
  const next: DailyRecord = {
    ...cur,
    answered: cur.answered + (delta.answered || 0),
    correct: cur.correct + (delta.correct || 0),
    exams: cur.exams + (delta.exams || 0),
    minutes: cur.minutes + (delta.minutes || 0),
    updatedAt: new Date().toISOString(),
  };
  await db.put('daily', next);
}

/* ---------------- 收藏 ---------------- */
export function favKey(type: FavoriteRecord['type'], id: string) {
  return `${type === 'question' ? 'q' : type === 'policy' ? 'p' : 'a'}:${id}`;
}
export async function toggleFavorite(
  type: FavoriteRecord['type'], id: string, title: string, snapshot?: QuestionSnapshot,
): Promise<boolean> {
  const key = favKey(type, id);
  const cur = await db.getOne<FavoriteRecord>('favorites', key);
  if (cur) await db.remove('favorites', key);
  else await db.put('favorites', { key, type, refId: id, title, at: new Date().toISOString(), snapshot });
  await refreshStore('favorites');
  emit();
  return !cur;
}
export function isFav(s: LocalSnapshot, type: FavoriteRecord['type'], id: string): boolean {
  return s.favorites.some((f) => f.key === favKey(type, id));
}

/* ---------------- 进度 ---------------- */
export async function saveProgress(key: string, doneIds: string[], cursor: number, percent?: number) {
  await commit('progress', () => db.put('progress', {
    key, doneIds, cursor,
    percent: percent ?? (doneIds.length ? 100 : 0),
    updatedAt: new Date().toISOString(),
  }));
}
export async function saveReadProgress(policyId: string, section: string, percent: number) {
  const key = `read:${policyId}`;
  await saveProgress(key, [section], 0, percent);
}

/* ---------------- 笔记 ---------------- */
export async function saveNote(n: NoteRecord) {
  await commit('notes', () => db.put('notes', n));
}
export async function deleteNote(id: string) {
  await commit('notes', () => db.remove('notes', id));
}

/* ---------------- 计划 ---------------- */
export async function savePlan(p: PlanRecord) {
  await commit('plans', () => db.put('plans', p));
}
export async function deletePlan(id: string) {
  await commit('plans', () => db.remove('plans', id));
}

/* ---------------- 批注 ---------------- */
export async function saveAnnotation(a: AnnotationRecord) {
  await commit('annotations', () => db.put('annotations', a));
}
export async function deleteAnnotation(id: string) {
  await commit('annotations', () => db.remove('annotations', id));
}

/* ---------------- 考试 ---------------- */
export async function saveExam(r: ExamRecord) {
  await db.put('exams', r);
  await bumpDaily({ exams: 1 });
  await refreshStore('exams');
  await refreshStore('daily');
  emit();
}
export async function deleteExam(id: string) {
  await commit('exams', () => db.remove('exams', id));
}

/* ---------------- 设置与搜索历史 ---------------- */
export async function setSetting<T>(key: string, value: T) {
  await commit('settings', () => db.put('settings', { key, value }));
  db.localSettings.set(key, value);
}
export function getSetting<T>(key: string, fallback: T): T {
  const v = snapshot.settings[key];
  return (v === undefined ? db.localSettings.get(key, fallback) : v) as T;
}
export async function addSearchHistory(keyword: string) {
  const k = keyword.trim();
  if (!k) return;
  const dup = snapshot.searchHistory.find((h) => h.keyword === k);
  if (dup) await db.remove('searchHistory', dup.id);
  await commit('searchHistory', () => db.put('searchHistory', { id: uid('SH'), keyword: k, at: new Date().toISOString() }));
}
export async function clearSearchHistory() {
  await commit('searchHistory', () => db.clearStore('searchHistory'));
}

/* ---------------- 错题操作 ---------------- */
export async function resolveWrong(questionId: string) {
  const w = await db.getOne<WrongRecord>('wrong', questionId);
  if (w) await commit('wrong', () => db.put('wrong', { ...w, resolved: true }));
}
export async function removeWrong(questionId: string) {
  await commit('wrong', () => db.remove('wrong', questionId));
}

/* ---------------- 统计 ---------------- */
export interface Stats {
  totalAnswered: number;
  totalCorrect: number;
  accuracy: number;
  wrongCount: number;
  favoriteCount: number;
  examCount: number;
  studyDays: number;
  todayAnswered: number;
  todayCorrect: number;
  streak: number;
  lastStudyAt: string;
  todayGoal: number;
}

export function computeStats(s: LocalSnapshot): Stats {
  const answers = s.answers;
  const totalAnswered = answers.length;
  const totalCorrect = answers.filter((a) => a.correct).length;
  const today = todayKey();
  const todayAnswers = answers.filter((a) => localDateKey(a.at) === today);
  const studySet = new Set<string>(answers.map((a) => localDateKey(a.at)));
  s.daily.forEach((d) => { if (d.answered > 0 || d.exams > 0) studySet.add(d.date); });
  s.exams.forEach((e) => studySet.add(localDateKey(e.startedAt)));
  const days = [...studySet].sort();
  let streak = 0;
  let cursor = new Date();
  for (;;) {
    const k = todayKey(cursor);
    if (studySet.has(k)) { streak++; cursor = new Date(cursor.getTime() - 86400000); }
    else break;
  }
  // 今日尚未学习时，从昨天开始计算连续天数
  if (streak === 0 && studySet.has(todayKey(new Date(Date.now() - 86400000)))) {
    cursor = new Date(Date.now() - 86400000);
    for (;;) {
      const k = todayKey(cursor);
      if (studySet.has(k)) { streak++; cursor = new Date(cursor.getTime() - 86400000); }
      else break;
    }
  }
  return {
    totalAnswered,
    totalCorrect,
    accuracy: pct(totalCorrect, totalAnswered),
    wrongCount: s.wrong.filter((w) => !w.resolved).length,
    favoriteCount: s.favorites.length,
    examCount: s.exams.length,
    studyDays: days.length,
    todayAnswered: todayAnswers.length,
    todayCorrect: todayAnswers.filter((a) => a.correct).length,
    streak,
    lastStudyAt: answers.length ? answers.map((a) => a.at).sort().at(-1)! : '',
    todayGoal: getSetting<number>('dailyGoal', 30),
  };
}

/** 供备份恢复后调用 */
export async function reloadAfterRestore() {
  snapshot = empty();
  for (const name of db.BACKUP_STORES) await refreshStore(name);
  emit();
}
