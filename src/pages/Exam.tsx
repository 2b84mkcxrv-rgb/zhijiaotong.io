import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Timer, ClipboardCheck, Layers3, History, PlayCircle, FileText, Settings2 } from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { examSession } from '../services/sessionService';
import { Empty, SectionTitle, Tag, toast } from '../components/ui';
import { shuffle } from '../utils/grading';
import { uid, dateTimeLabel } from '../utils/format';

const SPECIALS = [
  { name: '职业教育政策', cat: '国家职业教育政策' },
  { name: '教育法律法规', cat: '职业教育法律法规' },
  { name: '教育学理论', cat: '教育学理论' },
  { name: '时事政治', cat: '时事政治' },
  { name: '教育时政', cat: '教育相关时政' },
  { name: '职教人物', cat: '职业教育重要人物' },
  { name: '领导人讲话', cat: '领导人关于教育的重要讲话' },
  { name: '综合知识', cat: '综合模拟题' },
];

export default function Exam() {
  const nav = useNavigate();
  const { data } = useData();
  const local = useLocal();
  const [count, setCount] = useState(20);
  const [minutes, setMinutes] = useState(30);
  const [scope, setScope] = useState('all');

  const start = (title: string, kind: 'mock' | 'special' | 'wrong', category: string, ids: string[], limitMin: number, limit?: number) => {
    const pool = ids.filter((id) => data.questions.some((q) => q.id === id));
    if (!pool.length) { toast('没有可用题目'); return; }
    const s = {
      id: uid('EXAM'), title, kind, category,
      ids: kind === 'mock' ? shuffle(pool).slice(0, count) : pool.slice(0, Math.max(1, limit ?? count)),
      startedAt: new Date().toISOString(), limitMs: limitMin * 60000,
      answers: {}, cursor: 0, finished: false,
    };
    examSession.save(s);
    nav('/exam/run');
  };
  const scopeQuestions = () => data.questions.filter((q) => scope === 'all' || q.category === scope).map((q) => q.id);

  const running = examSession.get();

  return (
    <div className="page wide">
      <div className="hero" style={{ background: 'linear-gradient(135deg,#3b8cff,#2f6fe4)' }}>
        <div className="row between"><div><h1 style={{ fontSize: 19 }}>考试中心</h1><div className="hero-sub mt8">模拟考试 · 专项考试 · 错题重考</div></div><ClipboardCheck size={30} opacity={.85} /></div>
        <div className="hero-stats">
          <div><b>{local.exams.length}</b><span>考试次数</span></div>
          <div><b>{data.questions.length}</b><span>可用题目</span></div>
          <div><b>{local.wrong.filter((w) => !w.resolved).length}</b><span>待重考错题</span></div>
        </div>
      </div>

      {running && <div className="card tight mt12" style={{ background: 'var(--orange-soft)' }}>
        <div className="row between"><div className="small"><b>有一场未完成的考试</b><div className="tiny muted">{running.title} · {running.ids.length} 题</div></div>
          <button className="btn sm primary" onClick={() => nav('/exam/run')}>继续考试</button></div>
      </div>}

      <SectionTitle title="模拟考试" />
      <div className="card">
        <div className="row mb12" style={{ gap: 8 }}><Settings2 size={17} color="var(--orange)" /><b>自定义考试</b></div>
        <div className="field">
          <label className="label">抽题范围</label>
          <select className="select" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">全部题库随机抽题</option>
            {[...new Set(data.questions.map((q) => q.category))].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="row" style={{ gap: 12 }}>
          <div className="field grow"><label className="label">题量（5—50）</label>
            <input className="input" type="number" min={5} max={50} value={count} onChange={(e) => setCount(Math.max(5, Math.min(50, Number(e.target.value) || 5)))} /></div>
          <div className="field grow"><label className="label">时间（分钟）</label>
            <input className="input" type="number" min={5} max={180} value={minutes} onChange={(e) => setMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 5)))} /></div>
        </div>
        <div className="small muted mb12"><Timer size={13} style={{ verticalAlign: -2 }} /> 自动随机抽题、倒计时、交卷自动评分，考试记录保存在本地。</div>
        <button className="btn primary block" onClick={() => start('自定义模拟考试', 'mock', scope === 'all' ? '综合知识' : scope, scopeQuestions(), minutes)}>
          <PlayCircle size={15} />开始模拟考试（{Math.min(count, scopeQuestions().length)} 题 / {minutes} 分钟）
        </button>
      </div>

      <SectionTitle title="专项考试" />
      <div className="row wrap" style={{ gap: 9 }}>
        {SPECIALS.map((s) => {
          const n = data.questions.filter((q) => q.category === s.cat).length;
          return <button key={s.name} className="btn ghost" style={{ flex: '1 1 45%', justifyContent: 'space-between' }}
            onClick={() => start(`${s.name}专项考试`, 'special', s.cat, shuffle(data.questions.filter((q) => q.category === s.cat).map((q) => q.id)), 30)}>
            <span>{s.name}</span><Tag color="blue">{n} 题</Tag>
          </button>;
        })}
      </div>

      <SectionTitle title="错题重考" />
      <div className="card">
        <div className="row between">
          <div><div className="bold">从错题本抽题练习</div><div className="small muted mt8">自动抽取未掌握的错题，限时 30 分钟</div></div>
          <Layers3 size={24} color="var(--orange)" />
        </div>
        <button className="btn outline block mt12" disabled={!local.wrong.filter((w) => !w.resolved).length}
          onClick={() => start('错题重考', 'wrong', '错题本', shuffle(local.wrong.filter((w) => !w.resolved).map((w) => w.questionId)), 30)}>
          开始错题重考
        </button>
      </div>

      <SectionTitle title="试卷模板" />
      {data.exams.length ? data.exams.map((t) => (
        <div className="list-item" key={t.id}>
          <span className="brand-mark" style={{ width: 34, height: 34, background: 'var(--blue)' }}><FileText size={16} /></span>
          <div className="grow"><div className="bold">{t.title}</div><div className="small muted mt8 clamp2">{t.description}</div>
            <div className="row wrap mt8" style={{ gap: 6 }}><Tag color="orange">{t.questionIds.length} 题</Tag><Tag>{t.durationMinutes} 分钟</Tag><Tag color="blue">{t.category}</Tag></div></div>
          <button className="btn sm primary" onClick={() => start(t.title, 'special', t.category, t.questionIds, t.durationMinutes, t.questionIds.length)}>开始</button>
        </div>
      )) : <Empty text="暂无试卷模板" />}

      <SectionTitle title="考试记录" more="查看全部" onMore={() => nav('/records')} />
      {local.exams.length ? local.exams.slice(-3).reverse().map((e) => (
        <div className="list-item" key={e.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/exam/report/${e.id}`)}>
          <span className="brand-mark" style={{ width: 34, height: 34 }}><History size={16} /></span>
          <div className="grow"><div className="bold">{e.title}</div><div className="small muted mt8">{dateTimeLabel(e.startedAt)} · {e.total} 题 · {e.score} 分</div></div>
          <Tag color={e.score >= 60 ? 'green' : 'red'}>{e.score >= 60 ? '合格' : '待提高'}</Tag>
        </div>
      )) : <div className="card small muted">还没有考试记录，先来一场模拟考试吧。</div>}
    </div>
  );
}
