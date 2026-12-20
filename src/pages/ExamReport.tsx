import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trophy, Target, Clock3, XCircle, RotateCcw, BookOpen } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { examSession } from '../services/sessionService';
import { Empty, SectionTitle, Tag, ProgressBar, toast } from '../components/ui';
import { dateTimeLabel, durationLabel, pct } from '../utils/format';
import { answerText } from '../utils/grading';

export default function ExamReport() {
  const { id } = useParams();
  const nav = useNavigate();
  const local = useLocal();
  const exam = local.exams.find((e) => e.id === id);

  const byKnowledge = useMemo(() => {
    if (!exam) return [];
    const m = new Map<string, { total: number; correct: number }>();
    exam.answers.forEach((a) => {
      for (const k of a.snapshot.knowledgePoints) {
        const v = m.get(k) || { total: 0, correct: 0 };
        v.total++; if (a.correct) v.correct++;
        m.set(k, v);
      }
    });
    return [...m.entries()].map(([k, v]) => ({ k, ...v, p: pct(v.correct, v.total) })).sort((a, b) => a.p - b.p);
  }, [exam]);

  if (!exam) return <div className="page"><Empty text="考试报告不存在" hint="可能数据已被清理" /><button className="btn primary block" onClick={() => nav('/exam')}>返回考试中心</button></div>;
  const wrongs = exam.answers.filter((a) => !a.correct);

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav('/records')}><ArrowLeft size={19} /></button><b>考试报告</b></div>
      <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
        <Trophy size={38} color={exam.score >= 60 ? 'var(--orange)' : 'var(--blue)'} />
        <h2 className="mt8" style={{ fontSize: 24, color: exam.score >= 60 ? 'var(--orange-deep)' : 'var(--blue)' }}>{exam.score} 分</h2>
        <div className="small muted">{exam.title}</div>
        <div className="tiny muted mt8">{dateTimeLabel(exam.startedAt)} · 限时 {Math.round(exam.limitMs / 60000)} 分钟</div>
        <div className="stat-grid mt16">
          <div className="stat"><div className="num">{exam.total}</div><div className="lab">总题数</div></div>
          <div className="stat"><div className="num" style={{ color: 'var(--green)' }}>{exam.correctCount}</div><div className="lab">正确数</div></div>
          <div className="stat"><div className="num" style={{ color: 'var(--red)' }}>{wrongs.length}</div><div className="lab">错误数</div></div>
        </div>
        <div className="row mt16 small muted" style={{ justifyContent: 'center', gap: 20 }}>
          <span><Target size={14} style={{ verticalAlign: -2 }} /> 正确率 {pct(exam.correctCount, exam.total)}%</span>
          <span><Clock3 size={14} style={{ verticalAlign: -2 }} /> 用时 {durationLabel(exam.durationMs)}</span>
        </div>
      </div>

      <SectionTitle title="知识点掌握情况" />
      <div className="card">
        {byKnowledge.length ? byKnowledge.slice(0, 12).map((k) => (
          <div className="mb12" key={k.k}>
            <div className="row between small mb8"><span className="bold">{k.k}</span><span className={k.p >= 60 ? 'muted' : ''} style={{ color: k.p >= 60 ? 'var(--green)' : 'var(--red)' }}>{k.correct}/{k.total} · {k.p}%</span></div>
            <ProgressBar value={k.p} />
          </div>
        )) : <div className="small muted">暂无知识点数据</div>}
      </div>

      <SectionTitle title={`错题分析（${wrongs.length}）`} />
      {wrongs.length ? wrongs.map((a, i) => (
        <div className="card tight" key={a.questionId}>
          <div className="row wrap mb8" style={{ gap: 6 }}><Tag color="red">错题 {i + 1}</Tag><Tag>{a.snapshot.category}</Tag><span className="tiny muted">{a.questionId}</span></div>
          <div className="bold" style={{ lineHeight: 1.7 }}>{a.snapshot.question}</div>
          <div className="row wrap small mt8" style={{ gap: 14 }}>
            <span>正确答案 <b style={{ color: 'var(--green)' }}>{answerText(a.snapshot.answer)}</b></span>
            <span>你的答案 <b style={{ color: 'var(--red)' }}>{answerText(a.selected) || '未作答'}</b></span>
          </div>
          <div className="small mt8" style={{ color: 'var(--text-2)', lineHeight: 1.75 }}>{a.snapshot.explanation}</div>
          <div className="tiny muted mt8">知识点：{a.snapshot.knowledgePoints.join('、')} · 出处：{a.snapshot.source}</div>
        </div>
      )) : <div className="card"><div className="row small" style={{ gap: 8 }}><XCircle size={16} color="var(--green)" />全部答对，太棒了！</div></div>}

      <div className="row mt16" style={{ gap: 8 }}>
        <button className="btn outline grow" onClick={() => {
          if (!wrongs.length) { toast('本场考试没有错题'); return; }
          examSession.save({
            id: `EXAM-${Date.now()}`, title: '错题重考（来自考试报告）', kind: 'wrong', category: '错题本',
            ids: wrongs.map((w) => w.questionId), startedAt: new Date().toISOString(),
            limitMs: 30 * 60000, answers: {}, cursor: 0, finished: false,
          });
          nav('/exam/run');
        }}><RotateCcw size={15} />重考错题</button>
        <button className="btn primary grow" onClick={() => nav('/exam')}><BookOpen size={15} />返回考试中心</button>
      </div>
    </div>
  );
}
