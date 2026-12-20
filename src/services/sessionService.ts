import type { AnswerRecord } from '../types';

export interface PracticeSession {
  id: string;
  title: string;
  mode: AnswerRecord['mode'];
  ids: string[];
  cursor: number;
  /** 已提交题目的选择与结果，key 为题目 ID */
  results: Record<string, { selected: string[]; correct: boolean }>;
  startedAt: string;
}
export interface ExamSession {
  id: string;
  title: string;
  kind: 'mock' | 'special' | 'wrong';
  category: string;
  ids: string[];
  startedAt: string;
  limitMs: number;
  answers: Record<string, string[]>;
  cursor: number;
  finished: boolean;
}

const P_KEY = 'zjt:practiceSession';
const E_KEY = 'zjt:examSession';

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch { return null; }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 忽略 */ }
}
function drop(key: string) { try { localStorage.removeItem(key); } catch { /* 忽略 */ } }

export const practice = {
  get: () => read<PracticeSession>(P_KEY),
  save: (s: PracticeSession) => write(P_KEY, s),
  clear: () => drop(P_KEY),
};
export const examSession = {
  get: () => read<ExamSession>(E_KEY),
  save: (s: ExamSession) => write(E_KEY, s),
  clear: () => drop(E_KEY),
};
