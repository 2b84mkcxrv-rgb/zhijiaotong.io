import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Download, Upload, FileJson, FileSpreadsheet, ShieldCheck,
  AlertTriangle, CheckCircle2, DatabaseBackup,
} from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { Tag, Modal, toast } from '../components/ui';
import { exportBackup, checkBackup, restoreBackup, exportAnswersCSV, exportNotesCSV, type ImportCheck, type RestoreMode } from '../services/backupService';
import { dateTimeLabel } from '../utils/format';

export default function Backup() {
  const nav = useNavigate();
  const local = useLocal();
  const fileRef = useRef<HTMLInputElement>(null);
  const [check, setCheck] = useState<ImportCheck | null>(null);
  const [mode, setMode] = useState<RestoreMode>('merge');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null);

  const onFile = async (f: File) => {
    const text = await f.text();
    const c = checkBackup(text);
    setCheck(c);
    setResult(null);
    if (!c.ok) toast('备份文件校验未通过，请查看错误提示');
  };
  const doRestore = async () => {
    if (!check?.data) return;
    setBusy(true);
    try {
      const r = await restoreBackup(check.data, mode);
      setResult(r);
      setCheck(null);
      toast(`恢复完成：新增 ${r.added} 条，跳过重复 ${r.skipped} 条`);
    } catch (e) {
      toast(`恢复失败：${e instanceof Error ? e.message : String(e)}（原数据未改动）`);
    } finally { setBusy(false); }
  };

  const total = local.answers.length + local.exams.length + local.notes.length + local.plans.length +
    local.annotations.length + local.favorites.length + local.wrong.length + local.progress.length + local.daily.length;

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>数据备份与恢复</b></div>
      <div className="card">
        <div className="row between mb8"><div className="row" style={{ gap: 8 }}><DatabaseBackup size={19} color="var(--orange)" /><b>本机数据概览</b></div><Tag color="blue">v1</Tag></div>
        <div className="small muted">当前约有 <b style={{ color: 'var(--orange)' }}>{total}</b> 条个人记录保存在本机 IndexedDB 中，包括答题记录、错题、收藏、考试、笔记、计划、批注、阅读进度、每日记录与设置。</div>
        <div className="row wrap mt12" style={{ gap: 6 }}>
          <Tag>答题 {local.answers.length}</Tag><Tag>错题 {local.wrong.length}</Tag><Tag>收藏 {local.favorites.length}</Tag>
          <Tag>考试 {local.exams.length}</Tag><Tag>笔记 {local.notes.length}</Tag><Tag>计划 {local.plans.length}</Tag>
          <Tag>批注 {local.annotations.length}</Tag><Tag>进度 {local.progress.length}</Tag>
        </div>
      </div>

      <div className="card">
        <div className="bold mb8"><Download size={16} style={{ verticalAlign: -3, marginRight: 5 }} />导出</div>
        <button className="btn primary block mb12" onClick={async () => { await exportBackup(); toast('完整 JSON 备份已导出'); }}><FileJson size={15} />一键导出全部个人数据（JSON）</button>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn ghost grow" onClick={() => { void exportAnswersCSV(local.answers, local.wrong); toast('答题记录 CSV 已导出'); }}><FileSpreadsheet size={14} />答题记录 CSV</button>
          <button className="btn ghost grow" onClick={() => { void exportNotesCSV(local.notes); toast('笔记 CSV 已导出'); }}><FileSpreadsheet size={14} />笔记 CSV</button>
        </div>
      </div>

      <div className="card">
        <div className="bold mb8"><Upload size={16} style={{ verticalAlign: -3, marginRight: 5 }} />导入恢复</div>
        <div className="small muted mb12">恢复前会检查文件格式、版本与主键；默认按主键去重合并，不会重复导入；失败时原数据不受影响。</div>
        <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = ''; }} />
        <button className="btn outline block" onClick={() => fileRef.current?.click()}><Upload size={15} />选择备份文件并检查</button>
        {result && <div className="card tight mt12" style={{ background: '#f0fbf4' }}>
          <div className="row small" style={{ gap: 8 }}><CheckCircle2 size={16} color="var(--green)" />恢复完成：新增 {result.added} 条，跳过重复 {result.skipped} 条 · {dateTimeLabel(new Date().toISOString())}</div>
        </div>}
      </div>

      <div className="card tight" style={{ background: 'var(--orange-soft)' }}>
        <div className="row small" style={{ gap: 8, alignItems: 'flex-start' }}><AlertTriangle size={16} color="var(--orange-deep)" style={{ flex: 'none', marginTop: 2 }} />
          <span><b>重要提醒</b><br />清理浏览器数据、更换浏览器或设备会导致本地数据丢失。建议定期导出 JSON 备份并妥善保存。本站不上传、不收集任何个人学习记录。</span></div>
      </div>
      <div className="card tight"><div className="row small" style={{ gap: 8 }}><ShieldCheck size={16} color="var(--green)" />备份文件仅保存在您自己的设备上，导入导出全程在本地完成，无任何网络请求。</div></div>

      {check && <Modal title={check.ok ? '确认恢复备份' : '备份文件校验失败'} onClose={() => setCheck(null)} footer={
        check.ok ? <><button className="btn ghost" onClick={() => setCheck(null)}>取消</button>
          <button className="btn primary" disabled={busy} onClick={() => void doRestore()}>{busy ? '恢复中…' : '确认恢复'}</button></>
          : <button className="btn ghost" onClick={() => setCheck(null)}>关闭</button>
      }>
        {check.ok ? <>
          <div className="small muted mb12">文件：{check.data?.exportedAt ? dateTimeLabel(check.data.exportedAt) : '—'} 导出 · 数据版本 v{check.data?.schemaVersion}</div>
          <div className="row wrap mb12" style={{ gap: 6 }}>
            {Object.entries(check.counts).map(([k, v]) => <Tag key={k} color={v ? 'blue' : ''}>{k}: {v}</Tag>)}
          </div>
          {check.warnings.map((w, i) => <div className="small mt8" key={i} style={{ color: 'var(--orange-deep)' }}>· {w}</div>)}
          <div className="divider" />
          <label className="label">恢复方式</label>
          <div className="row" style={{ gap: 8 }}>
            <button className={`btn sm grow ${mode === 'merge' ? 'primary' : 'ghost'}`} onClick={() => setMode('merge')}>合并（按 ID 去重）</button>
            <button className={`btn sm grow ${mode === 'replace' ? 'danger' : 'ghost'}`} onClick={() => setMode('replace')}>覆盖本机数据</button>
          </div>
          <div className="small muted mt12" style={{ lineHeight: 1.75 }}>
            {mode === 'merge' ? '只导入本机不存在的记录，原有数据保留，不会产生重复记录。' : '将用备份内容替换本机对应数据表，请谨慎选择；此操作在单个事务中完成，失败会自动回滚。'}
          </div>
        </> : <>
          <div className="card tight" style={{ background: '#fff5f5' }}>
            {check.errors.map((e, i) => <div className="small mb8" key={i} style={{ color: 'var(--red)' }}>· {e}</div>)}
          </div>
          <div className="small muted mt12">原数据未做任何改动，请重新选择有效的备份文件。</div>
        </>}
      </Modal>}
    </div>
  );
}
