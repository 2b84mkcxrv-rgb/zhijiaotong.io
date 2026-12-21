import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Timer, ChevronLeft, ChevronRight, ListChecks, Send, AlertTriangle } from 'lucide-react';
import { useData } from '../hooks/useAppData';
import { examSession, type ExamSession } from '../services/sessionService';
import { questionById } from '../services/dataService';
import { recordAnswer, saveExam } from '../services/localService';
import { TYPE_LABEL, makeSnapshot, gradeQuestion } from '../utils/grading';
import { Empty, Tag, Modal, ProgressBar, Confirm, toast } from '../components/ui';
import { clockLabel } from '../utils/format';
import type { ExamRecord } from '../types';

export default function ExamRun() {
  const nav = useNavigate();
  useData(); // 确保数据已加载
  const [s, setS] = useState<ExamSession | null>(() => examSession.get());
  const [now, setNow] = useState(Date.now());
  const [showCard, setShowCard] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    document.body.classList.add('immersive');
    return () => document.body.classList.remove('immersive');
  }, []);

  const left = useMemo(() => {
    if (!s) return 0;
    return s.limitMs - (now - new Date(s.startedAt).getTime());
  }, [s, now]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const doSubmit = async () => {
    if (!s || submitting.current) return;
    submitting.current = true;
    const answers: ExamRecord['answers'] = [];
    let correctCount = 0;
    for (const id of s.ids) {
      const q = questionById(id);
      if (!q) continue;
      const selected = s.answers[id] || [];
      const correct = gradeQuestion(q, selected);
      if (correct) correctCount++;
      answers.push({ questionId: id, selected, correct, snapshot: makeSnapshot(q) });
      await recordAnswer(q, selected, 'exam', 0, s.id);
    }
    const finishedAt = new Date().toISOString();
    const rec: ExamRecord = {
      id: s.id, title: s.title, kind: s.kind, category: s.category,
      startedAt: s.startedAt, finishedAt,
      durationMs: Math.min(s.limitMs, new Date(finishedAt).getTime() - new Date(s.startedAt).getTime()),
      limitMs: s.limitMs, total: answers.length, correctCount,
      score: answers.length ? Math.round((correctCount / answers.length) * 1000) / 10 : 0,
      answers,
    };
    await saveExam(rec);
    examSession.clear();
    toast('交卷成功，已生成考试报告');
    nav(`/exam/report/${rec.id}`, { replace: true });
  };

  useEffect(() => {
    if (s && left <= 0 && !s.finished) {
      toast('考试时间到，已自动交卷');
      void doSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, s]);

  if (!s) return <div className="page"><Empty text="没有进行中的考试" /><button className="btn primary block" onClick={() => nav('/exam')}>返回考试中心</button></div>;
  const q = questionById(s.ids[s.cursor]);
  if (!q) return <div className="page"><Empty text="题目数据异常" /><button className="btn primary block" onClick={() => nav('/exam')}>返回</button></div>;

  const update = (next: ExamSession) => { setS(next); examSession.save(next); };
  const goto = (n: number) => {
    if (n < 0 || n >= s.ids.length) return;
    update({ ...s, cursor: n });
    window.scrollTo({ top: 0 });
  };
  const choose = (k: string) => {
    const cur = s.answers[q.id] || [];
    const multi = q.type === 'multiple' || q.type === 'indefinite';
    const next = multi ? (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k].sort()) : [k];
    update({ ...s, answers: { ...s.answers, [q.id]: next } });
  };
  const answered = Object.keys(s.answers).filter((id) => (s.answers[id] || []).length).length;

  return (
    <div className="page" style={{ maxWidth: 860, paddingBottom: 'calc(100px + var(--safe-bottom))' }}>
      <div className="practice-head">
        <button className="icon-btn" onClick={() => { examSession.save(s); nav('/exam'); }} aria-label="暂存退出"><ChevronLeft size={20} /></button>
        <div className="grow">
          <div className="row between">
            <span className="bold small">{s.title}</span>
            <span className="row" style={{ gap: 5, color: left < 60000 ? 'var(--red)' : 'var(--orange-deep)' }}><Timer size={15} /><b className="small">{clockLabel(left)}</b></span>
          </div>
          <div className="mt8"><ProgressBar value={(answered / s.ids.length) * 100} /></div>
        </div>
        <button className="icon-btn" onClick={() => setShowCard(true)} aria-label="答题卡"><ListChecks size={19} /></button>
      </div>

      <div className="q-body">
        <div className="q-meta"><Tag color="orange">{TYPE_LABEL[q.type]}</Tag><span className="small muted">第 {s.cursor + 1} / {s.ids.length} 题</span><span className="tiny muted">{q.id}</span></div>
        <div className="q-stem">{q.question}</div>
        {q.type === 'blank' ? (
          <div className="field mt8">
            <label className="label">填写答案（交卷后统一判分，忽略空白与常见标点）</label>
            <input className="input" placeholder="在此输入答案"
              value={(s.answers[q.id] || [''])[0] || ''}
              onChange={(e) => update({ ...s, answers: { ...s.answers, [q.id]: e.target.value ? [e.target.value] : [] } })} />
          </div>
        ) : Object.entries(q.options).map(([k, v]) => {
          const sel = (s.answers[q.id] || []).includes(k);
          return <button key={k} className={`option ${sel ? 'selected' : ''}`} onClick={() => choose(k)}>
            <span className="okey">{k}</span><span className="grow">{v}</span>
          </button>;
        })}
        {(q.type === 'multiple' || q.type === 'indefinite') && <div className="small muted mt8">多选/不定项须完整选对才得分。</div>}
        <div className="card tight mt16" style={{ background: 'var(--blue-soft)' }}>
          <div className="row small" style={{ gap: 8 }}><AlertTriangle size={16} color="var(--blue)" /><span>考试中不显示答案与解析；交卷后统一评分并生成报告。已作答 {answered}/{s.ids.length} 题。</span></div>
        </div>
      </div>

      <div className="answer-bar">
        <button className="btn narrow" onClick={() => goto(s.cursor - 1)} disabled={s.cursor === 0} aria-label="上一题"><ChevronLeft size={18} /></button>
        <button className="btn ghost" onClick={() => setConfirmSubmit(true)}><Send size={14} />交卷</button>
        <button className="btn primary grow" onClick={() => s.cursor === s.ids.length - 1 ? setShowCard(true) : goto(s.cursor + 1)}>
          {s.cursor === s.ids.length - 1 ? '检查并交卷' : <>下一题<ChevronRight size={16} /></>}
        </button>
      </div>

      {showCard && <Modal title="答题卡" onClose={() => setShowCard(false)}>
        <div className="small muted mb12">已作答 {answered}/{s.ids.length} 题，未作答题目交卷时按错误计分。</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
          {s.ids.map((id, i) => {
            const done = (s.answers[id] || []).length > 0;
            return <button key={id} onClick={() => { goto(i); setShowCard(false); }}
              style={{ background: done ? '#e9f9ef' : i === s.cursor ? 'var(--orange)' : 'var(--bg)', color: done ? 'var(--green)' : i === s.cursor ? '#fff' : 'var(--text-2)', borderRadius: 9, padding: '10px 0', fontWeight: 600 }}>{i + 1}</button>;
          })}
        </div>
        <button className="btn primary block mt16" onClick={() => { setShowCard(false); setConfirmSubmit(true); }}>交卷并查看报告</button>
      </Modal>}

      {confirmSubmit && <Confirm title="确认交卷" danger={answered < s.ids.length}
        message={answered < s.ids.length ? `还有 ${s.ids.length - answered} 题未作答，交卷后按错误计分，且不能修改答案。确认交卷吗？` : '交卷后将自动评分并生成考试报告，确认交卷吗？'}
        confirmText="确认交卷" onCancel={() => setConfirmSubmit(false)} onConfirm={() => { setConfirmSubmit(false); void doSubmit(); }} />}
    </div>
  );
}
