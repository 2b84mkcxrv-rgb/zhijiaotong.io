import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Filter, PlayCircle, Bookmark, Search, RotateCcw } from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { practice } from '../services/sessionService';
import { Empty, Tag, toast, Highlight, SectionTitle } from '../components/ui';
import { DIFFICULTY_LABEL, TYPE_LABEL, shuffle, answerText } from '../utils/grading';
import { dateLabel } from '../utils/format';
import { isFav, toggleFavorite } from '../services/localService';

const PREFIX: Record<string, string> = {
  'q-vocational-law': 'VLAW', 'q-vocational-policy': 'VPOL',
  'q-education-theory': 'EDUT', 'q-psychology': 'PSYC',
  'q-current-affairs': 'CAFF', 'q-education-news': 'ENEW',
  'q-vocational-people': 'PEOP', 'q-leaders-speeches': 'SPCH', 'q-comprehensive': 'COMP',
};

export default function QuestionList() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, manifest } = useData();
  const local = useLocal();
  const [showFilter, setShowFilter] = useState(true);

  const f = {
    source: params.get('source') || 'all',
    category: params.get('category') || 'all',
    q: params.get('q') || '',
    type: params.get('type') || 'all',
    difficulty: params.get('difficulty') || 'all',
    importance: params.get('importance') || 'all',
    year: params.get('year') || 'all',
    policy: params.get('policy') || 'all',
    done: params.get('done') || 'all',
    wrong: params.get('wrong') || 'all',
    fav: params.get('fav') || 'all',
    star: params.get('star') || 'all',
    sub: params.get('sub') || 'all',
    classic: params.get('classic') || 'all',
    policyId: params.get('policyId') || 'all',
  };
  const setF = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v === 'all' || v === '') p.delete(k); else p.set(k, v);
    setParams(p, { replace: true });
  };

  const answeredIds = useMemo(() => new Set(local.answers.map((a) => a.questionId)), [local.answers]);
  const wrongIds = useMemo(() => new Set(local.wrong.filter((w) => !w.resolved).map((w) => w.questionId)), [local.wrong]);
  const favIds = useMemo(() => new Set(local.favorites.filter((x) => x.type === 'question').map((x) => x.refId)), [local.favorites]);
  const years = useMemo(() => [...new Set(data.questions.map((q) => q.publishDate.slice(0, 4)))].sort().reverse(), [data.questions]);
  const policies = useMemo(() => [...new Set(data.questions.map((q) => q.policyName || q.source))].sort(), [data.questions]);
  const categories = useMemo(() => [...new Set(data.questions.map((q) => q.category))], [data.questions]);
  const subCats = useMemo(() => [...new Set(data.questions.map((q) => q.subCategory || '').filter(Boolean))].sort(), [data.questions]);

  const list = useMemo(() => data.questions.filter((q) => {
    if (f.source !== 'all' && !q.id.startsWith(`${PREFIX[f.source] || '###'}-`)) return false;
    if (f.category !== 'all' && q.category !== f.category) return false;
    if (f.type !== 'all' && q.type !== f.type) return false;
    if (f.difficulty !== 'all' && q.difficulty !== f.difficulty) return false;
    if (f.importance !== 'all' && q.importance !== f.importance) return false;
    if (f.year !== 'all' && !q.publishDate.startsWith(f.year)) return false;
    if (f.policy !== 'all' && (q.policyName || q.source) !== f.policy) return false;
    if (f.done === 'done' && !answeredIds.has(q.id)) return false;
    if (f.done === 'undone' && answeredIds.has(q.id)) return false;
    if (f.wrong === 'yes' && !wrongIds.has(q.id)) return false;
    if (f.wrong === 'no' && wrongIds.has(q.id)) return false;
    if (f.fav === 'yes' && !favIds.has(q.id)) return false;
    if (f.star !== 'all' && (q.examFrequency || 3) < Number(f.star)) return false;
    if (f.sub !== 'all' && (q.subCategory || '') !== f.sub) return false;
    if (f.classic === 'yes' && q.classicQuestion !== true) return false;
    if (f.policyId !== 'all' && (q.policyId || '') !== f.policyId) return false;
    if (f.q.trim()) {
      const k = f.q.trim().toLowerCase();
      const blob = `${q.question} ${q.explanation} ${q.knowledgePoints.join(' ')} ${q.source} ${q.id} ${Object.values(q.options).join(' ')}`.toLowerCase();
      if (!k.split(/\s+/).every((t) => blob.includes(t))) return false;
    }
    return true;
  }), [data.questions, f, answeredIds, wrongIds, favIds]);

  const start = (mode: 'practice' | 'chapter' | 'random' = 'chapter') => {
    if (!list.length) { toast('当前筛选下没有题目'); return; }
    const ids = mode === 'random' ? shuffle(list.map((q) => q.id)) : list.map((q) => q.id);
    practice.save({ id: `PR-${Date.now()}`, title: mode === 'random' ? '随机抽题' : '连续答题', mode, ids, cursor: 0, results: {}, startedAt: new Date().toISOString() });
    nav('/practice');
  };
  const startOne = (id: string) => {
    practice.save({ id: `PR-${Date.now()}`, title: '单题练习', mode: 'practice', ids: [id], cursor: 0, results: {}, startedAt: new Date().toISOString() });
    nav('/practice');
  };

  const FilterRow = ({ label, value, options, onChange }: {
    label: string; value: string; options: [string, string][]; onChange: (v: string) => void;
  }) => (
    <div className="filter-line">
      <span className="flabel">{label}</span>
      <div className="chips grow" style={{ padding: 0 }}>
        {options.map(([v, t]) => <button key={v} className={`chip ${value === v ? 'active' : ''}`} onClick={() => onChange(v)}>{t}</button>)}
      </div>
    </div>
  );

  return (
    <div className="page wide">
      <div className="row between mb12">
        <div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>题目列表</b></div>
        <button className="btn sm ghost" onClick={() => setShowFilter(!showFilter)}><Filter size={14} />{showFilter ? '收起筛选' : '展开筛选'}</button>
      </div>

      {showFilter && <div className="filter-panel">
        <div className="searchbox mb12"><Search size={16} /><input placeholder="关键词 / 题目ID / 知识点 / 出处" value={f.q}
          onChange={(e) => setF('q', e.target.value)} /></div>
        <FilterRow label="题库" value={f.source} options={[['all', '全部'], ...(manifest?.sources || []).filter((s) => s.kind === 'questions').map((s) => [s.id, s.name.replace('题库', '')] as [string, string])]} onChange={(v) => setF('source', v)} />
        <FilterRow label="分类" value={f.category} options={[['all', '全部'], ...categories.map((c) => [c, c] as [string, string])]} onChange={(v) => setF('category', v)} />
        <FilterRow label="题型" value={f.type} options={[['all', '全部'], ['single', '单选'], ['multiple', '多选'], ['judge', '判断'], ['indefinite', '不定项']]} onChange={(v) => setF('type', v)} />
        <FilterRow label="难度" value={f.difficulty} options={[['all', '全部'], ['easy', '简单'], ['medium', '中等'], ['hard', '较难']]} onChange={(v) => setF('difficulty', v)} />
        <FilterRow label="重要度" value={f.importance} options={[['all', '全部'], ['high', '重点'], ['medium', '重要'], ['low', '一般']]} onChange={(v) => setF('importance', v)} />
        <FilterRow label="年份" value={f.year} options={[['all', '全部'], ...years.map((y) => [y, y] as [string, string])]} onChange={(v) => setF('year', v)} />
        <div className="field mt8">
          <label className="label">政策名称 / 出处</label>
          <select className="select" value={f.policy} onChange={(e) => setF('policy', e.target.value)}>
            <option value="all">全部出处</option>
            {policies.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <FilterRow label="是否已做" value={f.done} options={[['all', '全部'], ['done', '已做'], ['undone', '未做']]} onChange={(v) => setF('done', v)} />
        <FilterRow label="错题" value={f.wrong} options={[['all', '全部'], ['yes', '仅错题'], ['no', '排除错题']]} onChange={(v) => setF('wrong', v)} />
        <FilterRow label="收藏" value={f.fav} options={[['all', '全部'], ['yes', '仅收藏']]} onChange={(v) => setF('fav', v)} />
        <FilterRow label="常考星级" value={f.star} options={[['all', '全部'], ['5', '只练五星'], ['4', '四星及以上'], ['3', '三星及以上'], ['2', '二星及以上']]} onChange={(v) => setF('star', v)} />
        <FilterRow label="经典题" value={f.classic} options={[['all', '全部'], ['yes', '仅经典题']]} onChange={(v) => setF('classic', v)} />
        {subCats.length > 0 && <div className="field mt8">
          <label className="label">二级分类</label>
          <select className="select" value={f.sub} onChange={(e) => setF('sub', e.target.value)}>
            <option value="all">全部二级分类</option>
            {subCats.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>}
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm ghost" onClick={() => setParams(new URLSearchParams(), { replace: true })}><RotateCcw size={14} />重置</button>
          <span className="grow" />
          <span className="small muted">共 <b style={{ color: 'var(--orange)' }}>{list.length}</b> 题</span>
        </div>
      </div>}

      <div className="row mb12" style={{ gap: 8 }}>
        <button className="btn primary grow" onClick={() => start('chapter')}><PlayCircle size={15} />顺序连续答题</button>
        <button className="btn outline" onClick={() => start('random')}><Filter size={14} />随机抽题</button>
      </div>

      <SectionTitle title={`题目（${list.length}）`} />
      {list.length === 0 ? <Empty text="没有符合条件的题目" hint="尝试重置筛选条件" /> : list.map((q, i) => {
        const answered = answeredIds.has(q.id);
        const isWrong = wrongIds.has(q.id);
        return (
          <div className="card tight" key={q.id} style={{ marginBottom: 9 }}>
            <div className="row wrap mb8" style={{ gap: 6 }}>
              <Tag color="orange">{TYPE_LABEL[q.type]}</Tag>
              <Tag color="blue">{q.category}</Tag>
              <Tag>{DIFFICULTY_LABEL[q.difficulty]}</Tag>
              {q.importance === 'high' && <Tag color="red">重点</Tag>}
              <span className="stars" title={q.examFrequencyLabel}>{'★'.repeat(q.examFrequency || 3)}{'☆'.repeat(5 - (q.examFrequency || 3))}</span>
              {q.classicQuestion === true && <Tag color="green">经典题</Tag>}
              {q.subCategory && <Tag>{q.subCategory}</Tag>}
              <span className="grow" />
              <span className="tiny muted">#{i + 1} · {q.id}</span>
            </div>
            <div style={{ cursor: 'pointer' }} onClick={() => startOne(q.id)}>
              <div className="bold clamp3" style={{ lineHeight: 1.7 }}>{f.q ? <Highlight text={q.question} keyword={f.q} /> : q.question}</div>
              <div className="small muted mt8 clamp2">{answerText(q.answer)} · {q.knowledgePoints.join(' / ')}</div>
            </div>
            <div className="divider" />
            <div className="row between">
              <div className="row wrap" style={{ gap: 6 }}>
                {answered && <Tag color={isWrong ? 'red' : 'green'}>{isWrong ? '在错题本' : '已答对'}</Tag>}
                <span className="tiny muted ellipsis" style={{ maxWidth: 200 }}>{q.source} · {dateLabel(q.publishDate)}</span>
              </div>
              <button className="btn sm ghost" onClick={async () => {
                const on = await toggleFavorite('question', q.id, q.question.slice(0, 60));
                toast(on ? '已收藏' : '已取消收藏');
              }}>
                <Bookmark size={14} fill={isFav(local, 'question', q.id) ? 'currentColor' : 'none'} />
                {isFav(local, 'question', q.id) ? '已收藏' : '收藏'}
              </button>
            </div>
          </div>
        );
      })}
      {list.length > 0 && <button className="btn primary block mt12" onClick={() => start('chapter')}><PlayCircle size={15} />开始这 {list.length} 题的连续练习</button>}
    </div>
  );
}
