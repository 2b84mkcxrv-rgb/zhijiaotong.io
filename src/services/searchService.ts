import type { DataBundle } from '../types';
import type { LocalSnapshot } from './localService';

export type ResultKind = 'question' | 'policy' | 'theory' | 'people' | 'info' | 'note';
export interface SearchItem {
  key: string;
  kind: ResultKind;
  id: string;
  title: string;
  subtitle: string;
  category: string;
  text: string;
  route: string;
}
export interface SearchResult extends SearchItem { snippet: string; score: number; }

export const KIND_LABEL: Record<ResultKind, string> = {
  question: '题目', policy: '政策', theory: '理论', people: '人物', info: '资料', note: '笔记',
};

function flat(v: unknown, out: string[]) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => flat(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => flat(x, out));
}
function textOf(o: unknown): string {
  const out: string[] = [];
  flat(o, out);
  return out.join(' ');
}

export function buildIndex(data: DataBundle, local: LocalSnapshot): SearchItem[] {
  const items: SearchItem[] = [];
  data.questions.forEach((q) => items.push({
    key: `q:${q.id}`, kind: 'question', id: q.id, title: q.question,
    subtitle: `${q.subject} · ${q.subCategory || ''} · ${q.examFrequencyLabel || ''} · ${q.source}`, category: q.category,
    text: textOf(q), route: `/bank/questions?q=${encodeURIComponent(q.id)}`,
  }));
  data.policies.forEach((p) => items.push({
    key: `p:${p.id}`, kind: 'policy', id: p.id, title: p.title,
    subtitle: `${p.issuingDepartment} · ${p.publishDate} ${p.documentNumber || ''}`, category: p.category,
    text: textOf(p), route: `/study/policy/${p.id}`,
  }));
  data.theory.forEach((a) => items.push({
    key: `t:${a.id}`, kind: 'theory', id: a.id, title: a.title,
    subtitle: a.category, category: a.category, text: textOf(a),
    route: `/study/item/theory/${a.id}`,
  }));
  data.people.forEach((p) => items.push({
    key: `pe:${p.id}`, kind: 'people', id: p.id, title: `${p.name} · ${p.title}`,
    subtitle: p.category, category: p.category, text: textOf(p),
    route: `/study/item/people/${p.id}`,
  }));
  (['current_affairs', 'speeches', 'knowledge'] as const).forEach((kind) => {
    data[kind].forEach((it) => items.push({
      key: `i:${it.id}`, kind: 'info', id: it.id, title: it.title,
      subtitle: `${it.category} · ${it.date}`, category: it.category,
      text: textOf(it), route: `/study/item/${kind}/${it.id}`,
    }));
  });
  // 九大分类与二级分类也可被搜到，点击后直接进入对应分类的题目列表
  data.categories.forEach((c) => items.push({
    key: `c:${c.id}`, kind: 'info', id: c.id, title: `${c.name} · 分类体系`,
    subtitle: `${c.description} · 二级分类 ${c.subCategories.length} 个`, category: c.name,
    text: `${c.name} ${c.description} ${c.subCategories.join(' ')}`,
    route: `/bank/questions?category=${encodeURIComponent(c.name)}`,
  }));
  local.notes.forEach((n) => items.push({
    key: `n:${n.id}`, kind: 'note', id: n.id, title: n.title || '无标题笔记',
    subtitle: `${n.kind === 'thought' ? '学习思考' : n.kind === 'point' ? '知识点笔记' : '自由笔记'} · ${n.category}`,
    category: '个人笔记', text: `${n.title} ${n.content} ${n.tags.join(' ')}`,
    route: `/notes?edit=${encodeURIComponent(n.id)}`,
  }));
  return items;
}

function snippetOf(text: string, k: string): string {
  const pos = text.toLowerCase().indexOf(k.toLowerCase());
  if (pos < 0) return text.slice(0, 90);
  return (pos > 28 ? '…' : '') + text.slice(Math.max(0, pos - 28), pos + k.length + 70) + '…';
}

export function search(index: SearchItem[], keyword: string, kind?: ResultKind | 'all', category?: string): SearchResult[] {
  const k = keyword.trim().toLowerCase();
  if (!k) return [];
  const terms = k.split(/\s+/).filter(Boolean);
  const res: SearchResult[] = [];
  for (const it of index) {
    if (kind && kind !== 'all' && it.kind !== kind) continue;
    if (category && category !== 'all' && it.category !== category) continue;
    const tl = it.text.toLowerCase(), hl = it.title.toLowerCase();
    if (!terms.every((t) => tl.includes(t))) continue;
    let score = 0;
    for (const t of terms) {
      if (hl.includes(t)) score += 12;
      if (it.title.toLowerCase().startsWith(t)) score += 6;
      score += Math.min(4, tl.split(t).length - 1);
    }
    res.push({ ...it, score, snippet: snippetOf(it.text, terms[0]) });
  }
  return res.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'zh')).slice(0, 300);
}
