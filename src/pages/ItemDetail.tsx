import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, PenLine, ExternalLink, Search, PlayCircle, BookOpen } from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { articleById } from '../services/dataService';
import { Empty, Tag, SectionTitle, toast } from '../components/ui';
import { dateLabel, uid } from '../utils/format';
import { toggleFavorite, isFav, saveNote } from '../services/localService';
import { practice } from '../services/sessionService';

type Kind = 'theory' | 'people' | 'current_affairs' | 'speeches' | 'knowledge';

export default function ItemDetail() {
  const { kind, id } = useParams();
  const nav = useNavigate();
  const { data } = useData();
  const local = useLocal();
  const k = (kind || 'theory') as Kind;
  const item = articleById(k, id || '');
  const collection = (k === 'theory' ? data.theory : k === 'people' ? data.people : data[k]) as unknown[];
  const valid = collection.some((x) => (x as { id: string }).id === id);

  if (!valid || !item) return <div className="page"><Empty text="资料不存在" /><button className="btn primary block" onClick={() => nav('/study')}>返回备考中心</button></div>;

  const o = item as unknown as Record<string, unknown>;
  const title = k === 'people' ? `${o.name} · ${o.title}` : String(o.title);
  const category = String(o.category || '');
  const tags = (o.tags || o.theories || []) as string[];
  const relatedIds = (o.relatedQuestionIds || []) as string[];
  const related = data.questions.filter((q) => relatedIds.includes(q.id));
  // 人物/资料与题目的知识关联：按名称出现在知识点、出处中做附加匹配
  const extraRelated = k === 'people'
    ? data.questions.filter((q) => q.knowledgePoints.some((p) => String(o.name).includes(p) || p.includes(String(o.name).slice(0, 2)))).slice(0, 8)
    : [];
  const allRelated = [...new Map([...related, ...extraRelated].map((q) => [q.id, q])).values()];

  const Blocks = ({ title, items }: { title: string; items: string[] }) => (
    <><SectionTitle title={title} /><div className="card">{items.length ? items.map((t, i) => (
      <div className="row mb12" key={i} style={{ gap: 9, alignItems: 'flex-start' }}><span className="badge-dot" style={{ marginTop: 9 }} /><span style={{ lineHeight: 1.8 }}>{t}</span></div>
    )) : <div className="small muted">暂无内容</div>}</div></>
  );

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>资料详情</b></div>
      <div className="card">
        <div className="row mb8" style={{ gap: 8, alignItems: 'flex-start' }}><BookOpen size={20} color="var(--blue)" style={{ flex: 'none', marginTop: 3 }} /><h1 style={{ fontSize: 18, lineHeight: 1.55 }}>{title}</h1></div>
        <div className="row wrap" style={{ gap: 6 }}>
          <Tag color="blue">{category}</Tag>
          {tags.slice(0, 5).map((t) => <Tag key={String(t)}>{String(t)}</Tag>)}
          {o.date || o.publishDate ? <Tag color="orange">{dateLabel(String(o.date || o.publishDate))}</Tag> : null}
          {o.era ? <Tag>{String(o.era)}</Tag> : null}
        </div>
        {!!o.bio && <p className="mt12" style={{ lineHeight: 1.9, color: 'var(--text-2)' }}>{String(o.bio)}</p>}
        {!!o.summary && <p className="mt12" style={{ lineHeight: 1.9, color: 'var(--text-2)' }}>{String(o.summary)}</p>}
        <div className="divider" />
        <div className="small muted">资料来源：{String(o.source || '—')} · 更新 {dateLabel(String(o.updatedAt || ''))}</div>
        {!!o.sourceUrl && <a className="btn sm ghost mt8" href={String(o.sourceUrl)} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />查看来源</a>}
      </div>

      {k === 'theory' && (o.content as { title: string; paragraphs: string[] }[] || []).map((c, i) => (
        <div className="card" key={i}><div className="bold mb8" style={{ color: 'var(--orange-deep)' }}>{c.title}</div>
          {c.paragraphs.map((p, j) => <p key={j} style={{ lineHeight: 1.9, color: 'var(--text-2)', marginBottom: 8 }}>{p}</p>)}</div>
      ))}
      {k === 'people' && <>
        <Blocks title="主要理论" items={(o.theories as string[]) || []} />
        <Blocks title="代表著作" items={(o.works as string[]) || []} />
        <Blocks title="核心观点" items={(o.coreViews as string[]) || []} />
        <Blocks title="常考知识点" items={(o.examPoints as string[]) || []} />
      </>}
      {(k === 'current_affairs' || k === 'speeches' || k === 'knowledge') && <Blocks title="要点" items={(o.points as string[]) || []} />}

      <SectionTitle title={`相关题目（${allRelated.length}）`} />
      <div className="card">
        {allRelated.length ? <>
          <button className="btn primary block mb12" onClick={() => {
            practice.save({ id: `PR-${Date.now()}`, title: `${title.slice(0, 18)} · 专项练习`, mode: 'chapter', ids: allRelated.map((q) => q.id), cursor: 0, results: {}, startedAt: new Date().toISOString() });
            nav('/practice');
          }}><PlayCircle size={15} />开始专项练习</button>
          {allRelated.slice(0, 8).map((q) => <div className="small mb12 clamp2" key={q.id} style={{ cursor: 'pointer', lineHeight: 1.7 }} onClick={() => nav(`/bank/questions?q=${encodeURIComponent(q.id)}`)}>· {q.question}</div>)}
        </> : <div className="small muted">暂无直接关联题目，可用下方搜索查找相关题目。</div>}
        <button className="btn ghost block mt8" onClick={() => nav(`/search?kw=${encodeURIComponent(k === 'people' ? String(o.name) : String(o.title).slice(0, 10))}`)}><Search size={14} />全局搜索相关资料与题目</button>
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button className="btn outline grow" onClick={async () => {
          const on = await toggleFavorite('article', id || '', title.slice(0, 60));
          toast(on ? '已加入收藏' : '已取消收藏');
        }}><Bookmark size={15} fill={isFav(local, 'article', id || '') ? 'currentColor' : 'none'} />{isFav(local, 'article', id || '') ? '已收藏' : '收藏资料'}</button>
        <button className="btn primary grow" onClick={async () => {
          const now = new Date().toISOString();
          await saveNote({ id: uid('NOTE'), kind: 'point', title: `关于「${title.slice(0, 20)}」的笔记`, content: '', category, tags: tags.slice(0, 3).map(String), linkedId: id || '', favorite: false, createdAt: now, updatedAt: now });
          toast('已创建关联笔记');
          nav('/notes');
        }}><PenLine size={15} />写知识点笔记</button>
      </div>
    </div>
  );
}
