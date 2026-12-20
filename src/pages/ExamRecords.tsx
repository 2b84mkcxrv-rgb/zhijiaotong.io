import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, History, Trash2, ChevronRight } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { Empty, Tag, Confirm, toast } from '../components/ui';
import { dateTimeLabel, durationLabel, pct } from '../utils/format';
import { deleteExam } from '../services/localService';

export default function ExamRecords() {
  const nav = useNavigate();
  const local = useLocal();
  const [del, setDel] = useState<string | null>(null);
  const list = local.exams.slice().reverse();
  const avg = list.length ? Math.round(list.reduce((n, e) => n + e.score, 0) / list.length * 10) / 10 : 0;

  return (
    <div className="page wide">
      <div className="row between mb12"><div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>我的考试记录</b></div>
        <span className="small muted">{list.length} 场</span></div>
      <div className="stat-grid mb12">
        <div className="stat"><div className="num">{list.length}</div><div className="lab">考试次数</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--orange)' }}>{avg}</div><div className="lab">平均分</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--green)' }}>{list.filter((e) => e.score >= 60).length}</div><div className="lab">合格场次</div></div>
      </div>
      {list.length ? list.map((e) => (
        <div className="card tight" key={e.id} style={{ marginBottom: 9 }}>
          <div className="row between mb8">
            <div className="row wrap" style={{ gap: 6 }}><Tag color="blue">{e.kind === 'mock' ? '模拟考试' : e.kind === 'wrong' ? '错题重考' : '专项考试'}</Tag><Tag>{e.category}</Tag></div>
            <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setDel(e.id)}><Trash2 size={15} color="var(--red)" /></button>
          </div>
          <div className="bold">{e.title}</div>
          <div className="row between mt8"><span className="small muted">{dateTimeLabel(e.startedAt)} · 用时 {durationLabel(e.durationMs)}</span><Tag color={e.score >= 60 ? 'green' : 'red'}>{e.score} 分</Tag></div>
          <div className="small muted mt8">{e.total} 题 · 正确 {e.correctCount} · 正确率 {pct(e.correctCount, e.total)}%</div>
          <button className="btn sm outline block mt12" onClick={() => nav(`/exam/report/${e.id}`)}>查看考试报告<ChevronRight size={14} /></button>
        </div>
      )) : <Empty text="还没有考试记录" hint="到「考试」栏目开始一场模拟考试" />}
      <div className="card tight mt12"><div className="row small" style={{ gap: 8 }}><History size={15} color="var(--blue)" />考试记录含每题作答快照，题库更新后仍可回看原题。</div></div>
      {del && <Confirm title="删除考试记录" message="确定删除这条考试记录吗？相关答题明细仍保留在答题记录中。" danger confirmText="删除"
        onCancel={() => setDel(null)} onConfirm={async () => { await deleteExam(del); setDel(null); toast('已删除'); }} />}
    </div>
  );
}
