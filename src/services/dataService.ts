import type {
  DataBundle, Manifest, ManifestSource, Question, Policy, Article, Person,
  InfoItem, Announcement, MockExamTemplate,
} from '../types';
import { validateQuestion } from '../utils/grading';

/** 资源根路径：兼容 GitHub Pages 子路径部署 */
export const BASE = import.meta.env.BASE_URL || './';
export function dataUrl(rel: string): string {
  return new URL(rel.replace(/^\/+/, ''), new URL(BASE, location.href)).href;
}
export function docUrl(rel: string): string {
  return new URL(rel.replace(/^\/+/, ''), new URL(BASE, location.href)).href;
}

export interface DataState {
  loading: boolean;
  loaded: boolean;
  error: string;
  manifest: Manifest | null;
  data: DataBundle;
  /** 校验警告（不阻断加载） */
  warnings: string[];
}

const emptyBundle = (): DataBundle => ({
  questions: [], policies: [], theory: [], people: [], current_affairs: [],
  speeches: [], knowledge: [], exams: [], news: [], categories: [], catalog: [],
});

let state: DataState = {
  loading: false, loaded: false, error: '', manifest: null, data: emptyBundle(), warnings: [],
};
const listeners = new Set<() => void>();
const sourceCache = new Map<string, unknown[]>();

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function emit() {
  listeners.forEach((f) => f());
}
export function getState(): DataState {
  return state;
}
export function getBundle(): DataBundle {
  return state.data;
}
export function getManifest(): Manifest | null {
  return state.manifest;
}

/** 通用必填字段校验 */
function validateRecord(kind: string, r: unknown): string[] {
  const errs: string[] = [];
  if (!r || typeof r !== 'object') return ['不是对象'];
  const o = r as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id) errs.push('缺少 id');
  if (kind === 'categories') {
    if (typeof o.name !== 'string' || !o.name) errs.push('缺少 name');
    if (!Array.isArray(o.subCategories)) errs.push('缺少 subCategories 数组');
    return errs;
  }
  if (kind === 'catalog') {
    if (typeof o.name !== 'string' || !o.name) errs.push('缺少 name');
    if (typeof o.minQuestions !== 'number') errs.push('缺少 minQuestions');
    if (typeof o.quotaConfirmed !== 'boolean') errs.push('缺少 quotaConfirmed');
    if (typeof o.bankPath !== 'string' || !o.bankPath) errs.push('缺少 bankPath');
    return errs;
  }
  const titleField = kind === 'people' ? 'name' : 'title';
  if (typeof o[titleField] !== 'string' || !o[titleField]) errs.push(`缺少 ${titleField}`);
  if (typeof o.category !== 'string' || !o.category) errs.push('缺少 category');
  if (kind === 'policies') {
    for (const k of ['issuingDepartment', 'publishDate', 'sourceUrl', 'summary', 'status']) {
      // 未核验政策允许缺少发布日期/官方链接，但必须标记 unverified，不允许伪造
      if ((o[k] === undefined || o[k] === null || o[k] === '') &&
          (k === 'publishDate' || k === 'sourceUrl') && o.status === 'unverified' && o.verified === false) continue;
      if (o[k] === undefined || o[k] === null || o[k] === '') errs.push(`缺少 ${k}`);
    }
    if (o.verified === false && o.status !== 'unverified') errs.push('未核实政策应标记 status: unverified');
    // 原文可以是 PDF（originalFile），也可以是官方网页正文备份（originalHtml），二者有其一即可
    if (o.originalAvailable === true && !o.originalFile && !o.originalHtml) {
      errs.push('已收录原文但缺少 originalFile / originalHtml');
    }
  }
  return errs;
}

export async function loadSource(src: ManifestSource): Promise<unknown[]> {
  if (sourceCache.has(src.path)) return sourceCache.get(src.path)!;
  const res = await fetch(dataUrl(`data/${src.path}`), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`加载 ${src.path} 失败 (HTTP ${res.status})`);
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new Error(`${src.path} 不是合法 JSON`);
  }
  if (!Array.isArray(json)) throw new Error(`${src.path} 顶层必须是数组`);
  sourceCache.set(src.path, json);
  return json;
}

let loadPromise: Promise<DataState> | null = null;

export function loadAll(): Promise<DataState> {
  if (loadPromise) return loadPromise;
  state = { ...state, loading: true, error: '' };
  emit();
  loadPromise = (async () => {
    const warnings: string[] = [];
    try {
      const res = await fetch(dataUrl('data/manifest.json'), { cache: 'no-cache' });
      if (!res.ok) throw new Error(`manifest.json 加载失败 (HTTP ${res.status})`);
      const manifest = (await res.json()) as Manifest;
      if (!manifest || !Array.isArray(manifest.sources) || !Array.isArray(manifest.categories)) {
        throw new Error('manifest.json 结构不合法');
      }
      state = { ...state, manifest };
      emit();

      const data = emptyBundle();
      const enabled = manifest.sources.filter((s) => s.enabled);
      const results = await Promise.allSettled(enabled.map((s) => loadSource(s)));
      const seenIds = new Set<string>();
      results.forEach((r, i) => {
        const src = enabled[i];
        if (r.status === 'rejected') {
          warnings.push(`${src.path}: ${String(r.reason)}`);
          return;
        }
        const rows = r.value;
        if (rows.length !== src.count) {
          warnings.push(`${src.path}: manifest 登记 ${src.count} 条，实际 ${rows.length} 条`);
        }
        const target = src.kind;
        for (const row of rows) {
          const errs = target === 'questions' ? validateQuestion(row) : validateRecord(target, row);
          if (errs.length) {
            warnings.push(`${src.path} [${(row as { id?: string })?.id ?? '?'}] ${errs.join('; ')}`);
            continue;
          }
          const id = (row as { id: string }).id;
          if (seenIds.has(`${target}:${id}`)) {
            warnings.push(`${src.path} 重复 ID: ${id}`);
            continue;
          }
          seenIds.add(`${target}:${id}`);
          (data[target] as unknown[]).push(row);
        }
      });
      // 政策关联题目有效性检查（仅提示）
      for (const p of data.policies) {
        const qids = new Set(data.questions.map((q) => q.id));
        for (const qid of p.relatedQuestionIds || []) {
          if (!qids.has(qid)) warnings.push(`政策 ${p.id} 关联了不存在的题目 ${qid}`);
        }
      }
      state = { loading: false, loaded: true, error: '', manifest, data, warnings };
    } catch (e) {
      state = { ...state, loading: false, loaded: true, error: e instanceof Error ? e.message : String(e), warnings };
      loadPromise = null; // 允许加载失败后再次重试
    }
    emit();
    return state;
  })();
  return loadPromise;
}

/* ---------- 便捷索引 ---------- */
export function allQuestions(): Question[] { return state.data.questions; }
export function questionById(id: string): Question | undefined {
  return state.data.questions.find((q) => q.id === id);
}
export function policyById(id: string): Policy | undefined {
  return state.data.policies.find((p) => p.id === id);
}
export function sourceById(id: string): ManifestSource | undefined {
  return state.manifest?.sources.find((s) => s.id === id);
}
export function questionSources(): ManifestSource[] {
  return (state.manifest?.sources || []).filter((s) => s.kind === 'questions' && s.enabled);
}
export function articleById(kind: 'theory' | 'people' | 'current_affairs' | 'speeches' | 'knowledge', id: string) {
  return (state.data[kind] as unknown[]).find((x) => (x as { id: string }).id === id) as
    | Article | Person | InfoItem | undefined;
}
export function mockTemplates(): MockExamTemplate[] { return state.data.exams; }
export function announcements(): Announcement[] { return state.data.news; }
export function categoryTree() { return state.data.categories; }
export function catalogEntries(): import('../types').PolicyCatalogEntry[] { return state.data.catalog; }
export function catalogById(id: string) { return state.data.catalog.find((c) => c.id === id); }
/** 政策目录条目对应的独立详情页 ID */
export function detailPolicyId(c: import('../types').PolicyCatalogEntry): string {
  return c.linkedPolicyId || c.id;
}

/** 按需加载某份政策的独立题库文件（不进入全站题目索引，避免同 ID 重复计数） */
export async function loadPolicyBank(id: string): Promise<Question[]> {
  const c = catalogById(id);
  if (!c) return [];
  const res = await fetch(dataUrl(`data/${c.bankPath}`), { cache: 'no-cache' });
  if (!res.ok) return [];
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

/** 搜索用的可序列化文本 */
export function recordText(r: unknown): string {
  if (!r || typeof r !== 'object') return '';
  const parts: string[] = [];
  const walk = (v: unknown, depth = 0) => {
    if (depth > 4) return;
    if (typeof v === 'string') parts.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(r);
  return parts.join(' ');
}
