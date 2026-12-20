import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight, Search, Shuffle, LibraryBig, Layers3, Star, Filter, PlayCircle,
  Clock3, Bookmark,
} from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { practice } from '../services/sessionService';
import { Empty, SectionTitle, Tag, toast } from '../components/ui';
import { dateLabel, pct } from '../utils/format';
import { shuffle } from '../utils/grading';

export default function Bank() {
  const nav = useNavigate();
  const { manifest, data } = useData();
  const local = useLocal();
  const [open, setOpen] = useState<string | null>(null);
  const qSources = (manifest?.sources || []).filter((s) => s.kind === 'questions' && s.enabled);

  const countOf = (sid: string) => {
    const s = manifest?.sources.find((x) => x.id === sid);
    return s ? s.count : 0;
  };
  const answerStat = (sid: string) => {
    const prefix: Record<string, string> = {
      'q-vocational-law': 'VLAW', 'q-vocational-policy': 'VPOL',
      'q-education-theory': 'EDUT', 'q-psychology': 'PSYC',
      'q-current-affairs': 'CAFF', 'q-education-news': 'ENEW',
      'q-vocational-people': 'PEOP', 'q-leaders-speeches': 'SPCH', 'q-comprehensive': 'COMP',
    };
    const p = `${prefix[sid] || '###'}-`;
    const ans = local.answers.filter((a) => a.questionId.startsWith(p));
    return { done: ans.length, acc: pct(ans.filter((a) => a.correct).length, ans.length) };
  };

  const startIds = (ids: string[], mode: 'random' | 'chapter' | 'practice', title: string) => {
    if (!ids.length) { toast('没有符合范围的题目'); return; }
    practice.save({ id: `PR-${Date.now()}`, title, mode, ids, cursor: 0, results: {}, startedAt: new Date().toISOString() });
    nav('/practice');
  };
  const startSource = (sid: string, name: string) => {
    const prefix: Record<string, string> = {
      'q-vocational-law': 'VLAW', 'q-vocational-policy': 'VPOL',
      'q-education-theory': 'EDUT', 'q-psychology': 'PSYC',
      'q-current-affairs': 'CAFF', 'q-education-news': 'ENEW',
      'q-vocational-people': 'PEOP', 'q-leaders-speeches': 'SPCH', 'q-comprehensive': 'COMP',
    };
    startIds(data.questions.filter((q) => q.id.startsWith(`${prefix[sid]}-`)).map((q) => q.id), 'chapter', `${name} · 章节练习`);
  };

  return (
    <div className="page wide">
      <div className="card">
        <div className="row between mb12"><div className="bold" style={{ fontSize: 16 }}>题库中心</div><Tag color="orange">{data.questions.length} 题</Tag></div>
        <div className="small muted mb12">按分类、题库、年份、政策名称、关键词、难度、重要程度、已做、错题、收藏多维检索；支持顺序练习、章节练习、随机抽题与连续答题。</div>
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn sm outline" onClick={() => nav('/bank/questions')}><Filter size={14} />高级筛选</button>
          <button className="btn sm ghost" onClick={() => nav('/search')}><Search size={14} />题目搜索</button>
          <button className="btn sm ghost" onClick={() => startIds(shuffle(data.questions.map((q) => q.id)).slice(0, 20), 'random', '随机抽题 · 20题')}><Shuffle size={14} />随机抽题</button>
          <button className="btn sm ghost" onClick={() => startIds(data.questions.map((q) => q.id), 'chapter', '顺序练习 · 全部题目')}><PlayCircle size={14} />顺序练习</button>
          <button className="btn sm ghost" onClick={() => nav('/wrong')}><Layers3 size={14} />错题本</button>
          <button className="btn sm ghost" onClick={() => nav('/favorites')}><Bookmark size={14} />收藏</button>
        </div>
      </div>

      <SectionTitle title="按分类浏览" />
      {(manifest?.categories || []).map((c) => {
        const related = qSources.filter((s) => s.category === c.name || (
          (c.id === 'theory' && ['q-education-theory', 'q-psychology'].includes(s.id)) ||
          (c.id === 'docs' && s.id === 'q-vocational-policy') ||
          (c.id === 'keypoints' && s.id === 'q-comprehensive') ||
          (c.id === 'mock' && s.id === 'q-comprehensive')
        ));
        const total = related.reduce((n, s) => n + countOf(s.id), 0);
        const isOpen = open === c.id;
        return (
          <div className="card tight" key={c.id} style={{ marginBottom: 9 }}>
            <div className="row" style={{ cursor: 'pointer' }} onClick={() => setOpen(isOpen ? null : c.id)}>
              <span className="brand-mark" style={{ width: 34, height: 34, background: isOpen ? 'var(--orange)' : 'var(--blue-soft)', color: isOpen ? '#fff' : 'var(--blue)' }}><LibraryBig size={17} /></span>
              <div className="grow"><div className="bold">{c.name}</div><div className="small muted">{c.description}</div></div>
              <Tag>{total} 题</Tag><ChevronRight size={17} color="var(--muted)" style={{ transform: isOpen ? 'rotate(90deg)' : '' }} />
            </div>
            {isOpen && (
              <div className="mt12" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                {related.length ? related.map((s) => (
                  <div className="row between mb12" key={s.id}>
                    <div className="grow"><div className="small bold">{s.name}</div><div className="tiny muted">{s.count} 题 · {dateLabel(s.updatedAt)}</div></div>
                    <button className="btn sm outline" onClick={() => nav(`/bank/questions?source=${s.id}`)}>浏览</button>
                    <button className="btn sm primary" onClick={() => startSource(s.id, s.name)}>练习</button>
                  </div>
                )) : <div className="small muted">该分类下暂无独立题库，可通过上方「高级筛选」按分类查看题目。</div>}
                <button className="btn sm ghost block" onClick={() => nav(`/bank/questions?category=${encodeURIComponent(c.name)}`)}>查看「{c.name}」全部题目</button>
              </div>
            )}
          </div>
        );
      })}

      <SectionTitle title="按题库浏览" />
      {qSources.length ? qSources.map((s) => {
        const st = answerStat(s.id);
        return (
          <div className="list-item" key={s.id}>
            <span className="brand-mark" style={{ width: 34, height: 34 }}><LibraryBig size={16} /></span>
            <div className="grow" style={{ cursor: 'pointer' }} onClick={() => nav(`/bank/questions?source=${s.id}`)}>
              <div className="bold">{s.name}</div>
              <div className="small muted mt8 clamp2">{s.description}</div>
              <div className="row wrap mt8" style={{ gap: 6 }}>
                <Tag color="blue">{s.category}</Tag><Tag>{s.count} 题</Tag>
                <Tag color="orange"><Clock3 size={11} />{dateLabel(s.updatedAt)}</Tag>
                <Tag color="green">已答 {st.done} · {st.acc}%</Tag>
              </div>
            </div>
            <button className="btn sm primary" onClick={() => startSource(s.id, s.name)}>练习</button>
          </div>
        );
      }) : <Empty text="暂无题库" />}

      <SectionTitle title="按年份 / 政策名称 / 重要程度" />
      <div className="card">
        <div className="small muted mb12">进入高级筛选后，可按发布年份、政策名称、题型、难度、重要程度、是否已做、错题、收藏组合过滤，并可直接开始连续答题。</div>
        <button className="btn primary block" onClick={() => nav('/bank/questions')}><Filter size={15} />打开高级筛选与题目列表</button>
      </div>
      <div className="card tight" style={{ background: 'var(--orange-soft)' }}>
        <div className="row small" style={{ gap: 8 }}><Star size={16} color="var(--orange-deep)" /><span>共 {manifest?.sources.length || 0} 个独立数据集，新增 JSON 后只需在 manifest.json 中登记即可生效。</span></div>
      </div>
    </div>
  );
}
