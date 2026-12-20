import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, RotateCcw, CheckCircle2, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { practice } from '../services/sessionService';
import { Empty, Tag, toast } from '../components/ui';
import { answerText, TYPE_LABEL } from '../utils/grading';
import { dateTimeLabel } from '../utils/format';
import { resolveWrong, removeWrong } from '../services/localService';

export default function Wrong() {
  const nav = useNavigate();
  const local = useLocal();
  const [filter, setFilter] = useState<'todo' | 'resolved' | 'all'>('todo');
  const [open, setOpen] = useState<string | null>(null);
  const list = local.wrong.filter((w) => filter === 'all' || (filter === 'todo' ? !w.resolved : w.resolved))
    .slice().sort((a, b) => b.lastWrongAt.localeCompare(a.lastWrongAt));

  return (
    <div className="page wide">
      <div className="row between mb12"><div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>我的错题本</b></div>
        <span className="small muted">{local.wrong.length} 条记录</span></div>
      <div className="chips">
        {([['todo', '待掌握'], ['resolved', '已掌握'], ['all', '全部']] as const).map(([v, t]) => <button key={v} className={`chip ${filter === v ? 'active' : ''}`} onClick={() => setFilter(v)}>{t}</button>)}
      </div>
      <div className="row mb12" style={{ gap: 8 }}>
        <button className="btn primary grow" onClick={() => {
          const ids = local.wrong.filter((w) => !w.resolved).map((w) => w.questionId);
          if (!ids.length) { toast('暂无待掌握错题'); return; }
          practice.save({ id: `PR-${Date.now()}`, title: '错题重练', mode: 'wrong', ids, cursor: 0, results: {}, startedAt: new Date().toISOString() });
          nav('/practice');
        }}><RotateCcw size={15} />重练全部待掌握错题</button>
        <button className="btn outline" onClick={() => nav('/exam')}>错题重考</button>
      </div>
      {list.length ? list.map((w) => (
        <div className="card tight" key={w.questionId} style={{ marginBottom: 9 }}>
          <div className="row wrap mb8" style={{ gap: 6 }}>
            <Tag color="red">错 {w.wrongCount} 次</Tag><Tag color="blue">{TYPE_LABEL[w.snapshot.type]}</Tag>
            <Tag>{w.snapshot.category}</Tag>{w.resolved && <Tag color="green">已掌握</Tag>}
            <span className="grow" /><span className="tiny muted">{w.questionId}</span>
          </div>
          <div className="bold" style={{ lineHeight: 1.7 }}>{w.snapshot.question}</div>
          <div className="row between mt8">
            <span className="tiny muted">最近答错 {dateTimeLabel(w.lastWrongAt)}</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm ghost" onClick={() => setOpen(open === w.questionId ? null : w.questionId)}>
                {open === w.questionId ? <ChevronUp size={13} /> : <ChevronDown size={13} />}解析</button>
              {!w.resolved && <button className="btn sm outline" onClick={() => { void resolveWrong(w.questionId); toast('已标记为掌握'); }}><CheckCircle2 size={13} />已掌握</button>}
              <button className="btn sm danger" onClick={() => { void removeWrong(w.questionId); toast('已从错题本移除'); }}><Trash2 size={13} /></button>
            </div>
          </div>
          {open === w.questionId && <div className="mt12" style={{ background: 'var(--bg)', borderRadius: 10, padding: 12 }}>
            <div className="small mb8">正确答案 <b style={{ color: 'var(--green)' }}>{answerText(w.snapshot.answer)}</b></div>
            <div className="small mb8">选项：{Object.entries(w.snapshot.options).map(([k, v]) => `${k}. ${v}`).join('  ')}</div>
            <div className="small" style={{ lineHeight: 1.8 }}>{w.snapshot.explanation}</div>
            <div className="tiny muted mt8">知识点：{w.snapshot.knowledgePoints.join('、')} · 出处：{w.snapshot.source}</div>
          </div>}
        </div>
      )) : <Empty text={filter === 'todo' ? '太棒了，暂无待掌握错题' : '暂无记录'} />}
    </div>
  );
}
