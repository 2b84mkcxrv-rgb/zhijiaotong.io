import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChevronRight, Layers } from 'lucide-react';
import { useData } from '../hooks/useAppData';
import { Tag, Empty } from '../components/ui';

/** 九大分类与二级分类体系；点击任一分类进入题目列表并自动带上筛选 */
export default function Categories() {
  const nav = useNavigate();
  const { data } = useData();
  const cats = data.categories;
  const qcount = (cat: string) => data.questions.filter((q) => q.category === cat).length;
  const subcount = (sub: string) => data.questions.filter((q) => q.subCategory === sub).length;

  return (
    <div className="page wide">
      <div className="row between mb12">
        <div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>九大分类体系</b></div>
        <button className="btn sm ghost" onClick={() => nav('/quota')}><Layers size={14} />题量管理</button>
      </div>
      <div className="card tight mb12">
        <div className="small muted">一级分类 {cats.length} 个 · 二级分类 {cats.reduce((s, c) => s + c.subCategories.length, 0)} 个。
          二级分类是真实筛选项；显示的数字为当前题库中已归属题目的真实数量，没有题目时显示 0。</div>
      </div>
      {!cats.length ? <Empty text="分类数据未加载" /> : cats.map((c) => (
        <div className="card mb12" key={c.id}>
          <div className="row between mb8" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 8 }}><BookOpen size={17} color="var(--orange)" /><b>{c.name}</b></div>
            <Tag color="blue">{qcount(c.name)} 题</Tag>
          </div>
          <div className="small muted mb8">{c.description}</div>
          <div className="chips">
            {c.subCategories.map((s) => (
              <button key={s} className="chip" onClick={() => nav(`/bank/questions?sub=${encodeURIComponent(s)}`)}>
                {s} <span className="tiny muted">{subcount(s)}</span>
              </button>
            ))}
          </div>
          <button className="btn sm ghost mt8" onClick={() => nav(`/bank/questions?category=${encodeURIComponent(c.name)}`)}>
            浏览本类全部题目 <ChevronRight size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
