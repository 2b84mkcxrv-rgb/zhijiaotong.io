import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, X, Clock3, Trash2, ArrowLeft } from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { buildIndex, search, KIND_LABEL, type ResultKind } from '../services/searchService';
import { addSearchHistory, clearSearchHistory } from '../services/localService';
import { Empty, Tag, Highlight, Confirm } from '../components/ui';
import { dateTimeLabel } from '../utils/format';

export default function SearchPage() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data } = useData();
  const local = useLocal();
  const [kw, setKw] = useState(params.get('kw') || '');
  const [kind, setKind] = useState<ResultKind | 'all'>('all');
  const [category, setCategory] = useState('all');
  const [clearAsk, setClearAsk] = useState(false);

  const index = useMemo(() => buildIndex(data, local), [data, local]);
  const results = useMemo(() => search(index, kw, kind, category), [index, kw, kind, category]);
  const categories = useMemo(() => ['all', ...new Set(index.map((i) => i.category))], [index]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    search(index, kw).forEach((r) => m.set(r.kind, (m.get(r.kind) || 0) + 1));
    return m;
  }, [index, kw]);

  const doSearch = (k: string) => {
    setKw(k);
    if (k.trim()) void addSearchHistory(k.trim());
  };

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>全局搜索</b></div>
      <div className="card tight">
        <div className="searchbox"><SearchIcon size={16} /><input autoFocus placeholder="题目、政策正文/文号、人物、理论、时政、讲话、笔记…"
          value={kw} onChange={(e) => { doSearch(e.target.value); setParams(e.target.value ? { kw: e.target.value } : {}, { replace: true }); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && kw.trim()) void addSearchHistory(kw.trim()); }} />
          {kw && <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => { setKw(''); setParams({}, { replace: true }); }}><X size={15} /></button>}</div>
        <div className="small muted mt8">检索范围：整个公共资料库（{index.length} 条索引）+ 个人笔记，不限于当前页面。</div>
      </div>

      {!kw.trim() && <div className="card">
        <div className="row between mb12"><div className="row small bold" style={{ gap: 6 }}><Clock3 size={15} />搜索历史</div>
          {local.searchHistory.length > 0 && <button className="btn sm ghost" onClick={() => setClearAsk(true)}><Trash2 size={13} />清空</button>}</div>
        {local.searchHistory.length ? <div className="row wrap" style={{ gap: 8 }}>
          {[...local.searchHistory].reverse().slice(0, 20).map((h) => <button key={h.id} className="chip" onClick={() => doSearch(h.keyword)}>{h.keyword}</button>)}
        </div> : <div className="small muted">暂无搜索历史</div>}
        <div className="divider" />
        <div className="small muted mb8">热门检索</div>
        <div className="row wrap" style={{ gap: 8 }}>
          {['职业教育法', '产教融合', '1+X', '黄炎培', '职教高考', '教育强国', '岗课赛证', '最近发展区'].map((s) => <button className="chip" key={s} onClick={() => doSearch(s)}>{s}</button>)}
        </div>
      </div>}

      {kw.trim() && <>
        <div className="chips">
          {([['all', `全部 ${results.length}`], ...Object.entries(KIND_LABEL).map(([k, t]) => [k, `${t} ${counts.get(k as ResultKind) || 0}`] as string[])] as [string, string][])
            .map(([k, t]) => <button key={k} className={`chip ${kind === k ? 'active' : ''}`} onClick={() => setKind(k as ResultKind | 'all')}>{t}</button>)}
        </div>
        <div className="chips">
          {categories.map((c) => <button key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c === 'all' ? '全部分类' : c}</button>)}
        </div>
        <div className="small muted mb12">找到 <b style={{ color: 'var(--orange)' }}>{results.length}</b> 条结果</div>
        {results.length ? results.map((r) => (
          <div className="card tight" key={r.key} style={{ cursor: 'pointer', marginBottom: 9 }} onClick={() => nav(r.route)}>
            <div className="row wrap mb8" style={{ gap: 6 }}>
              <Tag color={r.kind === 'note' ? 'orange' : 'blue'}>{KIND_LABEL[r.kind]}</Tag>
              <Tag>{r.category}</Tag><span className="grow" /><span className="tiny muted">{r.id}</span>
            </div>
            <div className="bold clamp2" style={{ lineHeight: 1.6 }}><Highlight text={r.title} keyword={kw} /></div>
            <div className="small muted mt8 clamp2"><Highlight text={r.snippet} keyword={kw} /></div>
            {r.subtitle && <div className="tiny muted mt8">{r.subtitle}</div>}
          </div>
        )) : <Empty text="没有找到匹配结果" hint="换个关键词，或切换分类筛选" />}
      </>}
      {local.searchHistory.length > 0 && !kw.trim() && <div className="tiny muted mt12">最近搜索：{dateTimeLabel([...local.searchHistory].reverse()[0].at)}</div>}
      {clearAsk && <Confirm title="清空搜索历史" message="确定清空全部搜索历史吗？" danger confirmText="清空"
        onCancel={() => setClearAsk(false)} onConfirm={() => { void clearSearchHistory(); setClearAsk(false); }} />}
    </div>
  );
}
