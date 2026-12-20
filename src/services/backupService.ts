import * as db from '../database/db';
import type { AnswerRecord, NoteRecord, WrongRecord } from '../types';
import { toCSV, downloadFile, todayKey } from '../utils/format';
import { answerText } from '../utils/grading';
import { reloadAfterRestore } from './localService';

export interface BackupFile {
  app: string;
  appId: string;
  schemaVersion: number;
  exportedAt: string;
  stores: Record<string, unknown[]>;
}

export interface ImportCheck {
  ok: boolean;
  errors: string[];
  warnings: string[];
  counts: Record<string, number>;
  data?: BackupFile;
}

export function buildBackup(): Promise<BackupFile> {
  return (async () => {
    const stores: Record<string, unknown[]> = {};
    for (const name of db.BACKUP_STORES) stores[name] = await db.getAll(name);
    return {
      app: '职教通',
      appId: 'zhijiaotong',
      schemaVersion: db.DATA_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      stores,
    };
  })();
}

export async function exportBackup(): Promise<void> {
  const b = await buildBackup();
  downloadFile(`职教通-个人数据备份-${todayKey()}.json`, JSON.stringify(b, null, 2));
}

/** 恢复前完整校验：格式 / 版本 / 主键 / 类型 */
export function checkBackup(raw: string): ImportCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts: Record<string, number> = {};
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ['不是合法的 JSON 文件'], warnings, counts };
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return { ok: false, errors: ['备份文件顶层必须是对象'], warnings, counts };
  }
  const o = json as Record<string, unknown>;
  if (o.appId !== 'zhijiaotong') errors.push('不是职教通的备份文件（appId 不匹配）');
  const version = Number(o.schemaVersion);
  if (!Number.isInteger(version) || version < 1) errors.push('缺少有效的 schemaVersion');
  else if (version > db.DATA_SCHEMA_VERSION) errors.push(`备份版本 v${version} 高于当前支持的 v${db.DATA_SCHEMA_VERSION}，请先升级网站`);
  else if (version < db.DATA_SCHEMA_VERSION) warnings.push(`备份版本 v${version} 将兼容升级到 v${db.DATA_SCHEMA_VERSION}`);
  if (!o.stores || typeof o.stores !== 'object' || Array.isArray(o.stores)) {
    errors.push('缺少 stores 数据');
    return { ok: false, errors, warnings, counts };
  }
  const stores = o.stores as Record<string, unknown>;
  for (const name of db.BACKUP_STORES) {
    const rows = stores[name];
    if (rows === undefined) { warnings.push(`备份中缺少 ${name} 数据，恢复时保留本机现有数据`); continue; }
    if (!Array.isArray(rows)) { errors.push(`${name} 必须是数组`); continue; }
    counts[name] = rows.length;
    const keyPath = db.STORE_KEYS[name];
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      if (!r || typeof r !== 'object' || Array.isArray(r)) {
        errors.push(`${name}[${i}] 不是对象`); return;
      }
      const k = (r as Record<string, unknown>)[keyPath];
      if (k === undefined || k === null || k === '') errors.push(`${name}[${i}] 缺少主键 ${keyPath}`);
      else if (seen.has(String(k))) errors.push(`${name} 内重复主键 ${String(k)}`);
      else seen.add(String(k));
    });
  }
  for (const k of Object.keys(stores)) {
    if (!db.BACKUP_STORES.includes(k as db.StoreName)) warnings.push(`忽略未知数据表 ${k}`);
  }
  return {
    ok: errors.length === 0, errors, warnings, counts,
    data: errors.length === 0 ? (o as unknown as BackupFile) : undefined,
  };
}

export type RestoreMode = 'merge' | 'replace';

/** 恢复：merge 按主键去重合并，replace 原子替换；失败不破坏原数据 */
export async function restoreBackup(data: BackupFile, mode: RestoreMode = 'merge'): Promise<{ added: number; skipped: number }> {
  const finalStores: Record<string, unknown[]> = {};
  let added = 0;
  let skipped = 0;
  for (const name of db.BACKUP_STORES) {
    const incoming = Array.isArray(data.stores[name]) ? data.stores[name] : null;
    if (!incoming) continue; // 缺失的表保留本机数据
    if (mode === 'replace') {
      finalStores[name] = incoming;
      added += incoming.length;
    } else {
      const existing = await db.getAll<Record<string, unknown>>(name);
      const keys = new Set(existing.map((r) => String(r[db.STORE_KEYS[name]])));
      const merged = [...existing];
      for (const r of incoming) {
        const k = String((r as Record<string, unknown>)[db.STORE_KEYS[name]]);
        if (keys.has(k)) { skipped++; continue; }
        keys.add(k); merged.push(r as Record<string, unknown>); added++;
      }
      finalStores[name] = merged;
    }
  }
  await db.replaceAllStores(finalStores); // 单事务，异常自动回滚
  await reloadAfterRestore();
  return { added, skipped };
}

export async function exportAnswersCSV(answers: AnswerRecord[], wrong: WrongRecord[]) {
  const rows = answers.map((a) => [
    a.at, a.questionId, a.snapshot.category, a.snapshot.subject, a.snapshot.type,
    a.snapshot.question, answerText(a.snapshot.answer), answerText(a.selected),
    a.correct ? '正确' : '错误', a.mode, a.snapshot.source,
    wrong.some((w) => w.questionId === a.questionId) ? '是' : '否',
  ]);
  downloadFile(
    `职教通-答题记录-${todayKey()}.csv`,
    toCSV(['时间', '题目ID', '分类', '科目', '题型', '题干', '正确答案', '我的答案', '结果', '模式', '出处', '在错题本'], rows),
    'text/csv',
  );
}

export async function exportNotesCSV(notes: NoteRecord[]) {
  downloadFile(
    `职教通-学习笔记-${todayKey()}.csv`,
    toCSV(['标题', '类型', '分类', '标签', '正文', '关联资料', '创建时间', '修改时间'],
      notes.map((n) => [n.title, n.kind, n.category, n.tags.join(' / '), n.content, n.linkedId, n.createdAt, n.updatedAt])),
    'text/csv',
  );
}
