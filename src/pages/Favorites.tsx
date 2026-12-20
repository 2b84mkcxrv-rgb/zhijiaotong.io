import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Trash2, PlayCircle, BookOpen } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { practice } from '../services/sessionService';
import { Empty, Tag, toast } from '../components/ui';
import { toggleFavorite } from '../services/localService';
import { dateTimeLabel } from '../utils/format';

const TYPE_TEXT = { question: '题目', policy: '政策', article: '资料' } as const;

export default function Favorites() {
  const nav = useNavigate();
  const local = useLocal();
  const [filter, setFilter] = useState<'all' | 'question' | 'policy' | 'article'>('all');
  const list = local.favorites.filter((f) => filter === 'all' || f.type === filter).slice().reverse();
  const qFavs = local.favorites.filter((f) => f.type === 'question');

  return (
    <div className="page wide">
      <div className="row between mb12"><div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>我的收藏</b></div>
        <span className="small muted">{local.favorites.length} 项</span></div>
      <div className="chips">
        {([['all', '全部'], ['question', '题目'], ['policy', '政策'], ['article', '资料']] as const).map(([v, t]) => <button key={v} className={`chip ${filter === v ? 'active' : ''}`} onClick={() => setFilter(v)}>{t}</button>)}
      </div>
      {qFavs.length > 0 && <button className="btn primary block mb12" onClick={() => {
        practice.save({ id: `PR-${Date.now()}`, title: '收藏题练习', mode: 'chapter', ids: qFavs.map((f) => f.refId), cursor: 0, results: {}, startedAt: new Date().toISOString() });
        nav('/practice');
      }}><PlayCircle size={15} />练习全部收藏题（{qFavs.length}）</button>}
      {list.length ? list.map((f) => (
        <div className="card tight" key={f.key} style={{ marginBottom: 9 }}>
          <div className="row wrap mb8" style={{ gap: 6 }}><Tag color="orange">{TYPE_TEXT[f.type]}</Tag><span className="grow" /><span className="tiny muted">{dateTimeLabel(f.at)}</span></div>
          <div className="bold clamp3" style={{ lineHeight: 1.7, cursor: 'pointer' }}
            onClick={() => f.type === 'question' ? nav(`/bank/questions?q=${encodeURIComponent(f.refId)}`) : f.type === 'policy' ? nav(`/study/policy/${f.refId}`) : nav('/study')}>{f.title}</div>
          <div className="row between mt8">
            <span className="tiny muted">{f.refId}</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm ghost" onClick={() => f.type === 'question' ? nav(`/bank/questions?q=${encodeURIComponent(f.refId)}`) : f.type === 'policy' ? nav(`/study/policy/${f.refId}`) : nav('/study')}><BookOpen size={13} />查看</button>
              <button className="btn sm danger" onClick={async () => { await toggleFavorite(f.type, f.refId, f.title); toast('已取消收藏'); }}><Trash2 size={13} /></button>
            </div>
          </div>
        </div>
      )) : <Empty text="暂无收藏" hint="在答题、政策或资料详情页可以收藏" />}
      <div className="card tight mt12"><div className="row small" style={{ gap: 8 }}><Bookmark size={15} color="var(--orange)" />收藏记录保存在本机，题库更新不会影响收藏条目。</div></div>
    </div>
  );
}
