import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, BookOpen, Users, Globe2, Mic2, Star, Search, FileCheck2, ChevronRight } from 'lucide-react';
import { useData } from '../hooks/useAppData';
import { Empty, Tag, SectionTitle } from '../components/ui';
import { dateLabel } from '../utils/format';

type Tab = 'policy' | 'theory' | 'people' | 'info' | 'speech' | 'knowledge';
const TABS: { id: Tab; name: string; icon: typeof FileText }[] = [
  { id: 'policy', name: '政策文件', icon: FileText },
  { id: 'theory', name: '教育理论', icon: BookOpen },
  { id: 'people', name: '职教人物', icon: Users },
  { id: 'info', name: '时政资料', icon: Globe2 },
  { id: 'speech', name: '重要讲话', icon: Mic2 },
  { id: 'knowledge', name: '考点速记', icon: Star },
];

export default function Study() {
  const nav = useNavigate();
  const { data } = useData();
  const [tab, setTab] = useState<Tab>('policy');
  const [cat, setCat] = useState('all');
  const [kw, setKw] = useState('');

  const categories = useMemo(() => {
    const pool = tab === 'policy' ? data.policies : tab === 'theory' ? data.theory
      : tab === 'people' ? data.people : tab === 'info' ? [...data.current_affairs]
        : tab === 'speech' ? data.speeches : data.knowledge;
    return ['all', ...new Set(pool.map((x) => (x as { category: string }).category))];
  }, [tab, data]);

  const items = useMemo(() => {
    const pool: { id: string; title: string; category: string; sub: string; tags: string[]; route: string; verified: boolean; hasOriginal?: boolean }[] = [];
    if (tab === 'policy') data.policies.forEach((p) => pool.push({
      id: p.id, title: p.title, category: p.category,
      sub: `${p.issuingDepartment} · ${dateLabel(p.publishDate)}${p.documentNumber ? ' · ' + p.documentNumber : ''}`,
      tags: p.keywords.slice(0, 3), route: `/study/policy/${p.id}`, verified: p.verified, hasOriginal: p.originalAvailable,
    }));
    if (tab === 'theory') data.theory.forEach((a) => pool.push({
      id: a.id, title: a.title, category: a.category, sub: a.summary.slice(0, 60),
      tags: a.tags, route: `/study/item/theory/${a.id}`, verified: a.verified,
    }));
    if (tab === 'people') data.people.forEach((p) => pool.push({
      id: p.id, title: `${p.name} · ${p.title}`, category: p.category, sub: p.bio.slice(0, 56),
      tags: p.theories.slice(0, 2), route: `/study/item/people/${p.id}`, verified: p.verified,
    }));
    if (tab === 'info') data.current_affairs.forEach((it) => pool.push({
      id: it.id, title: it.title, category: it.category, sub: it.summary.slice(0, 60),
      tags: it.tags.slice(0, 3), route: `/study/item/current_affairs/${it.id}`, verified: it.verified,
    }));
    if (tab === 'speech') data.speeches.forEach((it) => pool.push({
      id: it.id, title: it.title, category: it.category, sub: it.summary.slice(0, 60),
      tags: it.tags.slice(0, 3), route: `/study/item/speeches/${it.id}`, verified: it.verified,
    }));
    if (tab === 'knowledge') data.knowledge.forEach((it) => pool.push({
      id: it.id, title: it.title, category: it.category, sub: it.summary.slice(0, 60),
      tags: it.tags.slice(0, 3), route: `/study/item/knowledge/${it.id}`, verified: it.verified,
    }));
    const k = kw.trim().toLowerCase();
    return pool.filter((x) => (cat === 'all' || x.category === cat) &&
      (!k || `${x.title} ${x.sub} ${x.tags.join(' ')}`.toLowerCase().includes(k)));
  }, [tab, cat, kw, data]);

  return (
    <div className="page wide">
      <div className="card">
        <div className="row between mb12"><b style={{ fontSize: 16 }}>备考资料中心</b><Tag color="orange">{data.policies.length + data.theory.length + data.people.length + data.current_affairs.length + data.speeches.length + data.knowledge.length} 条资料</Tag></div>
        <div className="searchbox" onClick={() => nav('/search')} style={{ cursor: 'pointer' }}><Search size={16} /><span className="small">全局搜索：题目、政策正文、文号、人物、理论、笔记</span></div>
      </div>

      <div className="chips" style={{ gap: 8 }}>
        {TABS.map((t) => <button key={t.id} className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => { setTab(t.id); setCat('all'); setKw(''); }}><t.icon size={14} style={{ verticalAlign: -3, marginRight: 4 }} />{t.name}</button>)}
      </div>
      <div className="chips">
        {categories.map((c) => <button key={c} className={`chip ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c === 'all' ? '全部分类' : c}</button>)}
      </div>
      <div className="searchbox mb12"><Search size={16} /><input placeholder="在当前栏目内筛选" value={kw} onChange={(e) => setKw(e.target.value)} /></div>

      {tab === 'policy' && <div className="card tight" style={{ background: 'var(--blue-soft)' }}>
        <div className="row small" style={{ gap: 8 }}><FileCheck2 size={16} color="var(--blue)" /><span>标注"已收录原文"的文件可网页内阅读原文、搜索文字、添加批注、记录进度并下载；未收录的明确标记待补充，不作伪造。</span></div>
      </div>}

      <SectionTitle title={`${TABS.find((t) => t.id === tab)?.name}（${items.length}）`} />
      {items.length ? items.map((it) => (
        <div className="list-item" key={it.id} style={{ cursor: 'pointer' }} onClick={() => nav(it.route)}>
          <span className="brand-mark" style={{ width: 34, height: 34, background: tab === 'policy' ? 'var(--orange)' : 'var(--blue)' }}>
            {tab === 'policy' ? <FileText size={16} /> : tab === 'people' ? <Users size={16} /> : <BookOpen size={16} />}
          </span>
          <div className="grow">
            <div className="bold clamp2" style={{ lineHeight: 1.55 }}>{it.title}</div>
            <div className="small muted mt8 clamp2">{it.sub}</div>
            <div className="row wrap mt8" style={{ gap: 6 }}>
              <Tag color="blue">{it.category}</Tag>
              {it.tags.slice(0, 2).map((t) => <Tag key={t}>{t}</Tag>)}
              {it.hasOriginal && <Tag color="green">已收录原文</Tag>}
              {!it.verified && <Tag color="red">待核实</Tag>}
            </div>
          </div>
          <ChevronRight size={17} color="var(--muted)" />
        </div>
      )) : <Empty text="没有符合条件的资料" />}
    </div>
  );
}
