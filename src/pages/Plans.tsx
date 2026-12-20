import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, Check, CalendarRange, CircleCheck } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { Empty, Tag, Modal, Confirm, ProgressBar, toast } from '../components/ui';
import { savePlan, deletePlan } from '../services/localService';
import { uid, todayKey, dateLabel, pct } from '../utils/format';
import type { PlanRecord } from '../types';

export default function Plans() {
  const nav = useNavigate();
  const local = useLocal();
  const [edit, setEdit] = useState<PlanRecord | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const [taskText, setTaskText] = useState<Record<string, string>>({});

  const fresh = (): PlanRecord => ({
    id: uid('PLAN'), name: '', startDate: todayKey(), endDate: todayKey(new Date(Date.now() + 14 * 86400000)),
    goal: '', dailyTasks: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const patch = async (p: PlanRecord) => { await savePlan({ ...p, updatedAt: new Date().toISOString() }); };

  return (
    <div className="page wide">
      <div className="row between mb12"><div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>我的学习计划</b></div>
        <button className="btn sm primary" onClick={() => setEdit(fresh())}><Plus size={14} />新建计划</button></div>
      <div className="card tight mb12"><div className="row small" style={{ gap: 8 }}><CalendarRange size={16} color="var(--orange)" />设置计划名称、起止日期、学习目标和每日任务，勾选完成即可自动统计进度。</div></div>
      {local.plans.length ? local.plans.slice().reverse().map((p) => {
        const done = p.dailyTasks.filter((t) => t.done).length;
        const progress = pct(done, p.dailyTasks.length);
        return (
          <div className="card" key={p.id}>
            <div className="row between mb8">
              <div className="grow"><div className="bold">{p.name || '未命名计划'}</div><div className="small muted mt8">{dateLabel(p.startDate)} — {dateLabel(p.endDate)}</div></div>
              <div className="row" style={{ gap: 5 }}>
                <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => setEdit(p)}><Pencil size={15} /></button>
                <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => setDel(p.id)}><Trash2 size={15} color="var(--red)" /></button>
              </div>
            </div>
            {p.goal && <div className="small mb12" style={{ lineHeight: 1.7 }}>目标：{p.goal}</div>}
            <div className="row between small mb8"><span className="muted">完成进度 {done}/{p.dailyTasks.length}</span><b style={{ color: 'var(--orange)' }}>{progress}%</b></div>
            <ProgressBar value={progress} />
            <div className="mt12">
              {p.dailyTasks.map((t) => (
                <div className="row small mb8" key={t.id} style={{ gap: 9 }}>
                  <button className="btn sm" style={{ padding: '2px 7px', background: t.done ? '#e9f9ef' : 'var(--bg)', color: t.done ? 'var(--green)' : 'var(--muted)' }}
                    onClick={() => void patch({ ...p, dailyTasks: p.dailyTasks.map((x) => x.id === t.id ? { ...x, done: !x.done } : x) })}><Check size={14} /></button>
                  <span className="grow" style={{ textDecoration: t.done ? 'line-through' : '', color: t.done ? 'var(--muted)' : '' }}>{t.text}</span>
                  <span className="tiny muted">{dateLabel(t.date)}</span>
                  <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => void patch({ ...p, dailyTasks: p.dailyTasks.filter((x) => x.id !== t.id) })}><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
            <div className="row mt8" style={{ gap: 8 }}>
              <input className="input grow" placeholder="添加每日任务，如：刷题 30 道" value={taskText[p.id] || ''}
                onChange={(e) => setTaskText({ ...taskText, [p.id]: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (taskText[p.id] || '').trim()) {
                    void patch({ ...p, dailyTasks: [...p.dailyTasks, { id: uid('TASK'), text: taskText[p.id].trim(), done: false, date: todayKey() }] });
                    setTaskText({ ...taskText, [p.id]: '' });
                  }
                }} />
              <button className="btn sm primary" onClick={() => {
                const v = (taskText[p.id] || '').trim();
                if (!v) { toast('请输入任务内容'); return; }
                void patch({ ...p, dailyTasks: [...p.dailyTasks, { id: uid('TASK'), text: v, done: false, date: todayKey() }] });
                setTaskText({ ...taskText, [p.id]: '' }); toast('任务已添加');
              }}><Plus size={14} />添加</button>
            </div>
            {progress === 100 && p.dailyTasks.length > 0 && <div className="card tight mt12" style={{ background: '#f0fbf4' }}><div className="row small" style={{ gap: 7 }}><CircleCheck size={15} color="var(--green)" />计划已全部完成！</div></div>}
          </div>
        );
      }) : <Empty text="还没有学习计划" hint="点击右上角「新建计划」开始规划备考" />}

      {edit && <PlanEditor plan={edit} onClose={() => setEdit(null)} onSave={async (p) => { await savePlan({ ...p, updatedAt: new Date().toISOString() }); setEdit(null); toast('计划已自动保存'); }} />}
      {del && <Confirm title="删除计划" message="确定删除该学习计划及其全部每日任务吗？" danger confirmText="删除"
        onCancel={() => setDel(null)} onConfirm={async () => { await deletePlan(del); setDel(null); toast('已删除'); }} />}
    </div>
  );
}

function PlanEditor({ plan, onClose, onSave }: { plan: PlanRecord; onClose: () => void; onSave: (p: PlanRecord) => void }) {
  const [p, setP] = useState(plan);
  const set = (k: keyof PlanRecord, v: unknown) => setP({ ...p, [k]: v } as PlanRecord);
  return (
    <Modal title={p.name ? '编辑计划' : '新建计划'}
      onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>取消</button>
        <button className="btn primary" onClick={() => { if (!p.name.trim()) { toast('请填写计划名称'); return; } onSave(p); }}>保存计划</button></>}>
      <div className="field"><label className="label">计划名称</label><input className="input" value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="如：职业教育法专项突破" /></div>
      <div className="row" style={{ gap: 10 }}>
        <div className="field grow"><label className="label">开始日期</label><input className="input" type="date" value={p.startDate} onChange={(e) => set('startDate', e.target.value)} /></div>
        <div className="field grow"><label className="label">截止日期</label><input className="input" type="date" value={p.endDate} onChange={(e) => set('endDate', e.target.value)} /></div>
      </div>
      <div className="field"><label className="label">学习目标</label><textarea className="textarea" style={{ minHeight: 90 }} value={p.goal} onChange={(e) => set('goal', e.target.value)} placeholder="如：两周内完成职业教育法题库并整理错题" /></div>
      <div className="small muted"><Tag>已有 {p.dailyTasks.length} 项每日任务</Tag></div>
    </Modal>
  );
}
