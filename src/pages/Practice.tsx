import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X, ChevronLeft, ChevronRight, Bookmark, CheckCircle2, XCircle, ListChecks,
  ExternalLink, RotateCcw, Home, FileText, Lightbulb, Tag as TagIcon,
} from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { practice, type PracticeSession } from '../services/sessionService';
import { questionById, policyById } from '../services/dataService';
import { recordAnswer, toggleFavorite, isFav, saveProgress } from '../services/localService';
import { TYPE_LABEL, DIFFICULTY_LABEL, answerText, makeSnapshot } from '../utils/grading';
import { Empty, Tag, Modal, ProgressBar, toast } from '../components/ui';
import { dateLabel, pct } from '../utils/format';

export default function Practice() {
  const nav = useNavigate();
  const { data } = useData();
  const local = useLocal();
  const [session, setSession] = useState<PracticeSession | null>(() => practice.get());
  const [selected, setSelected] = useState<string[]>([]);
  const [showCard, setShowCard] = useState(false);
  const [showFinish, setShowFinish] = useState(false);

  useEffect(() => {
    document.body.classList.add('immersive');
    return () => document.body.classList.remove('immersive');
  }, []);

  const q = useMemo(() => {
    if (!session) return undefined;
    const id = session.ids[session.cursor];
    return questionById(id) || (local.answers.find((a) => a.questionId === id)?.snapshot as never) || undefined;
  }, [session, local.answers]);
  const result = session && q ? session.results[q.id] : undefined;
  const submitted = !!result;

  if (!session) return <div className="page"><Empty text="没有进行中的练习" hint="请从题库或首页选择练习" /><button className="btn primary block" onClick={() => nav('/bank')}>去题库</button></div>;

  const update = (s: PracticeSession) => { setSession(s); practice.save(s); };
  const goto = (n: number) => {
    if (!session) return;
    if (n < 0 || n >= session.ids.length) return;
    const next = { ...session, cursor: n };
    update(next);
    setSelected(next.results[next.ids[n]]?.selected || []);
    void saveProgress(`practice:${next.id}`, Object.keys(next.results), n);
    window.scrollTo({ top: 0 });
  };

  const submit = async (overrideSelected?: string[], asWrong = false) => {
    if (!session || !q || submitted) return;
    const ans = asWrong ? [] : (overrideSelected ?? selected);
    if (!asWrong && !ans.some((x) => x.trim())) {
      toast(q.type === 'blank' ? '请先填写答案' : '请先选择答案');
      return;
    }
    const real = questionById(q.id);
    if (!real) { toast('题目数据已更新，无法判分'); return; }
    const correct = await recordAnswer(real, ans, session.mode, 0);
    const next: PracticeSession = {
      ...session,
      results: { ...session.results, [q.id]: { selected: [...ans], correct } },
    };
    update(next);
    void saveProgress(`practice:${next.id}`, Object.keys(next.results), next.cursor);
    toast(asWrong ? '已按答错记入错题本，请对照解析复习' : correct ? '回答正确' : '回答错误，已加入错题本');
  };

  const doFav = async () => {
    if (!q) return;
    const snap = questionById(q.id) ? makeSnapshot(questionById(q.id)!) : ('snapshot' in q ? (q as unknown as { snapshot: never }).snapshot : undefined);
    const on = await toggleFavorite('question', q.id, q.question.slice(0, 60), snap);
    toast(on ? '已加入收藏' : '已取消收藏');
  };

  const finish = () => {
    const ids = session.ids;
    const done = ids.filter((id) => session.results[id]).length;
    if (done < ids.length) {
      toast(`还有 ${ids.length - done} 题未作答`);
      return;
    }
    setShowFinish(true);
  };

  if (showFinish) {
    const correct = session.ids.filter((id) => session.results[id]?.correct).length;
    const wrongIds = session.ids.filter((id) => !session.results[id]?.correct);
    return (
      <div className="page">
        <div className="card" style={{ textAlign: 'center', padding: '28px 18px' }}>
          <CheckCircle2 size={44} color="var(--green)" />
          <h2 className="mt12">练习完成</h2>
          <div className="muted small mt8">{session.title}</div>
          <div className="row mt16" style={{ justifyContent: 'center', gap: 30 }}>
            <div><div className="bold" style={{ fontSize: 26 }}>{session.ids.length}</div><div className="tiny muted">总题数</div></div>
            <div><div className="bold" style={{ fontSize: 26, color: 'var(--green)' }}>{correct}</div><div className="tiny muted">正确</div></div>
            <div><div className="bold" style={{ fontSize: 26, color: 'var(--orange)' }}>{pct(correct, session.ids.length)}%</div><div className="tiny muted">正确率</div></div>
          </div>
        </div>
        <button className="btn primary block mb12" onClick={() => {
          practice.save({ ...session!, ids: wrongIds.length ? wrongIds : session!.ids, cursor: 0, results: {}, startedAt: new Date().toISOString() });
          setShowFinish(false); setSession(practice.get()); setSelected([]);
        }}><RotateCcw size={15} />{wrongIds.length ? `重练 ${wrongIds.length} 道错题` : '再练一次'}</button>
        <button className="btn ghost block mb12" onClick={() => nav('/wrong')}>查看我的错题本</button>
        <button className="btn ghost block" onClick={() => { practice.clear(); nav('/bank'); }}><Home size={15} />完成，返回题库</button>
      </div>
    );
  }

  if (!q) return <div className="page"><Empty text="题目不存在或已被题库移除" /><button className="btn primary block" onClick={() => nav('/bank')}>返回题库</button></div>;

  const opts = Object.entries(q.options);
  const multi = q.type === 'multiple' || q.type === 'indefinite';
  const correctSet = new Set(q.answer);
  const relatedPolicy = policyById((q as { policyName?: string }).policyName || '') ||
    data.policies.find((p) => q.source.includes(p.title.slice(0, 8)) || p.title.includes(q.source.slice(0, 8)));

  return (
    <div className="page" style={{ paddingBottom: 'calc(100px + var(--safe-bottom))', maxWidth: 860 }}>
      <div className="practice-head">
        <button className="icon-btn" onClick={() => nav('/bank')} aria-label="退出"><X size={20} /></button>
        <div className="grow">
          <div className="row between"><span className="bold small">{session.cursor + 1} / {session.ids.length}</span>
            <button className="btn sm ghost" onClick={() => setShowCard(true)}><ListChecks size={14} />答题卡</button></div>
          <div className="mt8"><ProgressBar value={(Object.keys(session.results).length / session.ids.length) * 100} /></div>
        </div>
      </div>

      <div className="q-body">
        <div className="q-meta">
          <Tag color="orange">{TYPE_LABEL[q.type]}</Tag>
          <Tag color="blue">{q.category}</Tag>
          <Tag>{DIFFICULTY_LABEL[(q as { difficulty?: string }).difficulty || 'medium']}</Tag>
          <span className="stars" title={(q as { examFrequencyLabel?: string }).examFrequencyLabel || ''} aria-label={(q as { examFrequencyLabel?: string }).examFrequencyLabel || '常考星级'}>
            {'★'.repeat((q as { examFrequency?: number }).examFrequency || 3)}{'☆'.repeat(5 - ((q as { examFrequency?: number }).examFrequency || 3))}
          </span>
          {(q as { classicQuestion?: boolean }).classicQuestion === true && <Tag color="green">经典题</Tag>}
          <span className="tiny muted">{q.id}</span>
        </div>
        <div className="q-stem">{q.question}</div>
        {q.type === 'blank' ? (
          <div className="field mt8">
            <label className="label">填写答案（支持标准答案与等价表述）</label>
            <input className="input" placeholder="在此输入答案" disabled={submitted}
              value={selected[0] || ''} onChange={(e) => setSelected(e.target.value ? [e.target.value] : [])} />
          </div>
        ) : opts.map(([k, v]) => {
          const isSel = selected.includes(k);
          const cls = submitted
            ? correctSet.has(k) ? 'correct' : isSel ? 'wrong' : ''
            : isSel ? 'selected' : '';
          return (
            <button key={k} className={`option ${cls}`} disabled={submitted}
              onClick={() => setSelected(multi ? (isSel ? selected.filter((x) => x !== k) : [...selected, k].sort()) : [k])}>
              <span className="okey">{k}</span><span className="grow">{v}</span>
            </button>
          );
        })}
        {multi && !submitted && <div className="small muted mt8">多选题：须选出全部正确选项才判正确，漏选、错选均判错。</div>}

        {submitted && result && (
          <div className={`result-box ${result.correct ? 'ok' : 'no'}`}>
            <div className="row bold" style={{ gap: 8 }}>
              {result.correct ? <CheckCircle2 size={19} color="var(--green)" /> : <XCircle size={19} color="var(--red)" />}
              {result.correct ? '回答正确' : '回答错误'}
            </div>
            <div className="row wrap mt8" style={{ gap: 14 }}>
              <span className="small">正确答案：<b style={{ color: 'var(--green)' }}>{answerText(q.answer)}</b></span>
              <span className="small">你的答案：<b style={{ color: result.correct ? 'var(--green)' : 'var(--red)' }}>{answerText(result.selected) || '未作答'}</b></span>
            </div>
            <div className="explain">
              <h4><Lightbulb size={14} style={{ verticalAlign: -2 }} /> 详细解析</h4>
              <p>{q.explanation}</p>
              <h4><TagIcon size={14} style={{ verticalAlign: -2 }} /> 知识点</h4>
              <p>{q.knowledgePoints.join('、')}</p>
              <h4><FileText size={14} style={{ verticalAlign: -2 }} /> 资料出处</h4>
              <p>{q.source}{dateLabel((q as { publishDate?: string }).publishDate) !== '—' ? ` · 发布 ${dateLabel((q as { publishDate?: string }).publishDate)}` : ''}</p>
              <div className="row wrap mt8" style={{ gap: 8 }}>
                <button className="btn sm ghost" onClick={() => nav(`/search?kw=${encodeURIComponent(q.knowledgePoints[0] || q.source)}`)}>搜索相关知识点</button>
                {relatedPolicy && <button className="btn sm outline" onClick={() => nav(`/study/policy/${relatedPolicy.id}`)}>查看政策详情</button>}
                {(q as { sourceUrl?: string }).sourceUrl && <a className="btn sm ghost" href={(q as { sourceUrl: string }).sourceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />官方来源</a>}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="answer-bar">
        <button className="btn narrow" onClick={() => goto(session.cursor - 1)} disabled={session.cursor === 0} aria-label="上一题"><ChevronLeft size={18} /></button>
        <button className="btn narrow" onClick={doFav} aria-label="收藏"><Bookmark size={17} fill={isFav(local, 'question', q.id) ? 'var(--orange)' : 'none'} color={isFav(local, 'question', q.id) ? 'var(--orange)' : undefined} /></button>
        {!submitted ? (
          <>
            <button className="btn ghost" onClick={() => { setSelected([]); }}>清空</button>
            <button className="btn primary" onClick={() => void submit()}>提交答案</button>
            <button className="btn outline" onClick={() => void submit([], true)}>不会，看解析</button>
          </>
        ) : session.cursor === session.ids.length - 1 ? (
          <button className="btn primary grow" onClick={finish}>完成练习</button>
        ) : (
          <button className="btn primary grow" onClick={() => goto(session.cursor + 1)}>下一题<ChevronRight size={16} /></button>
        )}
      </div>

      {showCard && <Modal title="答题卡" onClose={() => setShowCard(false)}>
        <div className="small muted mb12">点击题号跳转；绿色=正确，红色=错误，橙色=当前题</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
          {session.ids.map((id, i) => {
            const r = session.results[id];
            const bg = r ? (r.correct ? '#e9f9ef' : '#fff0f0') : i === session.cursor ? 'var(--orange)' : 'var(--bg)';
            const color = r ? (r.correct ? 'var(--green)' : 'var(--red)') : i === session.cursor ? '#fff' : 'var(--text-2)';
            return <button key={id} onClick={() => { goto(i); setShowCard(false); }}
              style={{ background: bg, color, borderRadius: 9, padding: '10px 0', fontWeight: 600 }}>{i + 1}</button>;
          })}
        </div>
        <button className="btn primary block mt16" onClick={() => { setShowCard(false); finish(); }}>完成练习并查看小结</button>
      </Modal>}
    </div>
  );
}
