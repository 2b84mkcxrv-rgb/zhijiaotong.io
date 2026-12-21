import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BarChart3, CalendarDays } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { computeStats } from '../services/localService';
import { Empty, SectionTitle, Tag, ProgressBar } from '../components/ui';
import { dateLabel, todayKey, localDateKey } from '../utils/format';

export default function Stats() {
  const nav = useNavigate();
  const local = useLocal();
  const s = computeStats(local);

  const daily = useMemo(() => {
    const m = new Map<string, { answered: number; correct: number; exams: number }>();
    local.answers.forEach((a) => {
      const d = localDateKey(a.at);
      const v = m.get(d) || { answered: 0, correct: 0, exams: 0 };
      v.answered++; if (a.correct) v.correct++;
      m.set(d, v);
    });
    local.daily.forEach((r) => {
      const v = m.get(r.date) || { answered: 0, correct: 0, exams: 0 };
      v.exams += r.exams;
      m.set(r.date, v);
    });
    local.exams.forEach((e) => {
      const d = localDateKey(e.startedAt);
      const v = m.get(d) || { answered: 0, correct: 0, exams: 0 };
      v.exams++;
      m.set(d, v);
    });
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 60);
  }, [local]);

  const byCategory = useMemo(() => {
    const m = new Map<string, { total: number; correct: number }>();
    local.answers.forEach((a) => {
      const c = a.snapshot.category || '其他';
      const v = m.get(c) || { total: 0, correct: 0 };
      v.total++; if (a.correct) v.correct++;
      m.set(c, v);
    });
    return [...m.entries()].map(([k, v]) => ({ k, ...v, p: v.total ? Math.round(v.correct / v.total * 100) : 0 })).sort((a, b) => b.total - a.total);
  }, [local.answers]);

  const last14 = useMemo(() => {
    const out: { date: string; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = todayKey(new Date(Date.now() - i * 86400000));
      out.push({ date: d, count: local.answers.filter((a) => localDateKey(a.at) === d).length });
    }
    return out;
  }, [local.answers]);
  const max = Math.max(1, ...last14.map((x) => x.count));

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>我的学习统计</b></div>
      <div className="stat-grid">
        <div className="stat"><div className="num">{s.totalAnswered}</div><div className="lab">累计答题</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--green)' }}>{s.accuracy}%</div><div className="lab">正确率</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--orange)' }}>{s.studyDays}</div><div className="lab">学习天数</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--red)' }}>{s.wrongCount}</div><div className="lab">待掌握错题</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--blue)' }}>{s.examCount}</div><div className="lab">考试次数</div></div>
        <div className="stat"><div className="num">{s.streak}</div><div className="lab">连续学习</div></div>
      </div>

      <SectionTitle title="近 14 日答题趋势" />
      <div className="card">
        <div className="row" style={{ alignItems: 'flex-end', gap: 5, height: 110 }}>
          {last14.map((d) => <div key={d.date} title={`${d.date}: ${d.count} 题`} style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ height: `${Math.max(3, (d.count / max) * 88)}px`, background: d.count ? 'var(--orange)' : 'var(--line)', borderRadius: '5px 5px 2px 2px' }} />
          </div>)}
        </div>
        <div className="row between tiny muted mt8"><span>{last14[0]?.date.slice(5)}</span><span>今日 {last14.at(-1)?.count || 0} 题</span><span>{last14.at(-1)?.date.slice(5)}</span></div>
      </div>

      <SectionTitle title="分类掌握情况" />
      <div className="card">
        {byCategory.length ? byCategory.map((c) => (
          <div className="mb12" key={c.k}>
            <div className="row between small mb8"><span className="bold">{c.k}</span><span className="muted">{c.correct}/{c.total} · {c.p}%</span></div>
            <ProgressBar value={c.p} />
          </div>
        )) : <div className="small muted">暂无答题数据</div>}
      </div>

      <SectionTitle title="每日学习记录" />
      <div className="card">
        {daily.length ? <>
          <div className="row small muted mb8" style={{ gap: 8 }}><CalendarDays size={15} />共 {daily.length} 个学习日期（最近 60 天）</div>
          {daily.map(([d, v]) => <div className="row between small mb12" key={d}>
            <span>{dateLabel(d)} {d === todayKey() && <Tag color="orange">今天</Tag>}</span>
            <span className="muted">答题 {v.answered} · 正确 {v.correct} · 考试 {v.exams}</span>
          </div>)}
        </> : <Empty text="暂无学习记录" />}
      </div>
      <div className="card tight"><div className="row small" style={{ gap: 8 }}><BarChart3 size={15} color="var(--blue)" />统计基于本机 IndexedDB 中的答题记录、考试记录与每日记录自动生成。</div></div>
    </div>
  );
}
