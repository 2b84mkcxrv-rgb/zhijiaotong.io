import { useNavigate } from 'react-router-dom';
import {
  BookOpenCheck, Bookmark, Search, RefreshCcw, CalendarDays, Bell, ChevronRight,
  FileText, Layers3, Flame, ShieldCheck,
} from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { computeStats } from '../services/localService';
import { practice } from '../services/sessionService';
import { SectionTitle, ProgressBar, Tag, toast } from '../components/ui';
import { weekdayLabel, todayKey, dateLabel, pct } from '../utils/format';
import { shuffle } from '../utils/grading';

export default function Home() {
  const nav = useNavigate();
  const { manifest, data } = useData();
  const local = useLocal();
  const stats = computeStats(local);
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日 · ${weekdayLabel(today)}`;

  const qSources = (manifest?.sources || []).filter((s) => s.kind === 'questions' && s.enabled)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const answersBySource = (sid: string) => {
    const ids = new Set((data.questions || []).filter((q) => {
      const s = manifest?.sources.find((x) => x.id === sid);
      return s && qBelongs(q.id, s.id);
    }).map((q) => q.id));
    const ans = local.answers.filter((a) => ids.has(a.questionId));
    return { done: ans.length, accuracy: pct(ans.filter((a) => a.correct).length, ans.length) };
  };
  // 依据题目 ID 前缀判定所属题库
  const qBelongs = (qid: string, sid: string) => {
    const prefix: Record<string, string> = {
      'q-vocational-law': 'VLAW', 'q-vocational-policy': 'VPOL',
      'q-education-theory': 'EDUT', 'q-psychology': 'PSYC',
      'q-current-affairs': 'CAFF', 'q-education-news': 'ENEW',
      'q-vocational-people': 'PEOP', 'q-leaders-speeches': 'SPCH',
      'q-comprehensive': 'COMP',
    };
    return qid.startsWith(`${prefix[sid] || '###'}-`);
  };

  const todayTasks = local.plans.flatMap((p) => p.dailyTasks
    .filter((t) => t.date === todayKey() || !t.date)
    .map((t) => ({ ...t, plan: p.name })));
  const doneTasks = todayTasks.filter((t) => t.done).length;

  const startRandom = (n = 10, title = '每日推荐练习') => {
    const ids = shuffle(data.questions.map((q) => q.id)).slice(0, Math.min(n, data.questions.length));
    if (!ids.length) { toast('题库尚未加载'); return; }
    practice.save({ id: `PR-${Date.now()}`, title, mode: 'random', ids, cursor: 0, results: {}, startedAt: new Date().toISOString() });
    nav('/practice');
  };

  return (
    <div className="page wide">
      <div className="row between mb12">
        <div className="row" style={{ gap: 7 }}><CalendarDays size={16} color="var(--orange)" /><span className="small muted">{dateStr} · 学习日</span></div>
        <button className="btn sm ghost" onClick={() => nav('/announcements')}><Bell size={14} />公告</button>
      </div>

      <div className="hero">
        <div className="row between">
          <div><h1 style={{ fontSize: 19 }}>今天也要稳稳进步</h1><div className="hero-sub mt8">职教通 · 职业教育考试刷题与备考平台</div></div>
          <Flame size={30} opacity={.85} />
        </div>
        <div className="hero-stats">
          <div><b>{stats.todayAnswered}</b><span>今日答题</span></div>
          <div><b>{stats.totalAnswered}</b><span>累计答题</span></div>
          <div><b>{stats.accuracy}%</b><span>累计正确率</span></div>
        </div>
      </div>

      <div className="stat-grid mt12">
        <div className="stat"><div className="num" style={{ color: 'var(--red)' }}>{stats.wrongCount}</div><div className="lab">错题数量</div></div>
        <div className="stat"><div className="num" style={{ color: '#e9a100' }}>{stats.favoriteCount}</div><div className="lab">收藏数量</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--orange)' }}>{stats.streak}</div><div className="lab">连续学习天数</div></div>
      </div>

      <SectionTitle title="快捷功能" />
      <div className="quick-grid">
        <button className="quick" onClick={() => nav('/bank')}><span className="qi"><BookOpenCheck size={20} /></span>章节练习</button>
        <button className="quick" onClick={() => nav('/wrong')}><span className="qi"><Layers3 size={20} /></span>我的错题</button>
        <button className="quick" onClick={() => nav('/favorites')}><span className="qi"><Bookmark size={20} /></span>我的收藏</button>
        <button className="quick" onClick={() => nav('/search')}><span className="qi"><Search size={20} /></span>题目搜索</button>
      </div>

      <SectionTitle title="九大分类" more="分类体系" onMore={() => nav('/categories')} />
      <div className="chips mb12">
        {data.categories.map((c) => (
          <button key={c.id} className="chip" onClick={() => nav(`/bank/questions?category=${encodeURIComponent(c.name)}`)}>
            {c.name} <span className="tiny muted">{data.questions.filter((q) => q.category === c.name).length}</span>
          </button>
        ))}
      </div>

      <SectionTitle title="专项练习与考试" more="题量管理" onMore={() => nav('/quota')} />
      <div className="quick-grid">
        <button className="quick" onClick={() => nav('/bank/questions?star=5')}><span className="qi"><Flame size={20} /></span>五星重点题</button>
        <button className="quick" onClick={() => nav('/bank/questions?classic=yes')}><span className="qi"><FileText size={20} /></span>经典题</button>
        <button className="quick" onClick={() => nav('/study')}><span className="qi"><Layers3 size={20} /></span>政策专项</button>
        <button className="quick" onClick={() => nav('/exam')}><span className="qi"><BookOpenCheck size={20} /></span>综合模拟考试</button>
        <button className="quick" onClick={() => nav('/notes')}><span className="qi"><Search size={20} /></span>我的笔记本</button>
        <button className="quick" onClick={() => nav('/stats')}><span className="qi"><ShieldCheck size={20} /></span>学习统计</button>
        <button className="quick" onClick={() => nav('/quota')}><span className="qi"><Layers3 size={20} /></span>题量管理</button>
        <button className="quick" onClick={() => nav('/categories')}><span className="qi"><Bookmark size={20} /></span>分类体系</button>
      </div>

      {local.answers.length > 0 && <>
        <SectionTitle title="最近学习" more="答题统计" onMore={() => nav('/stats')} />
        <div className="card tight mb12">
          {local.answers.slice(-3).reverse().map((a) => (
            <div className="row small mb8" key={a.id} style={{ gap: 8 }}>
              <Tag color={a.correct ? 'green' : 'red'}>{a.correct ? '答对' : '答错'}</Tag>
              <span className="grow ellipsis">{a.snapshot?.question || a.questionId}</span>
              <button className="btn sm ghost" onClick={() => nav(`/bank/questions?q=${a.questionId}`)}>查看</button>
            </div>
          ))}
        </div>
      </>}

      <SectionTitle title="每日学习" more="学习计划" onMore={() => nav('/plans')} />
      <div className="card">
        <div className="row between mb8">
          <div><div className="bold">今日学习计划</div><div className="small muted mt8">已完成 {doneTasks}/{todayTasks.length} 项任务 · 今日答题 {stats.todayAnswered}/{stats.todayGoal} 题</div></div>
          <Tag color="orange">每日目标</Tag>
        </div>
        <ProgressBar value={stats.todayGoal > 0 ? (stats.todayAnswered / stats.todayGoal) * 100 : 0} />
        {todayTasks.length > 0 ? (
          <div className="mt12">
            {todayTasks.slice(0, 5).map((t) => (
              <div className="row small mb8" key={t.id}><span className={`badge-dot`} style={{ background: t.done ? 'var(--green)' : 'var(--line)' }} /><span className="grow ellipsis">{t.text}</span><span className="muted tiny">{t.plan}</span></div>
            ))}
          </div>
        ) : <div className="small muted mt12">还没有今日任务，去「我的 → 我的学习计划」创建吧。</div>}
        <button className="btn primary block mt12" onClick={() => startRandom(10)}><RefreshCcw size={15} />开始每日推荐练习（10题）</button>
      </div>

      <SectionTitle title="最新题库" more="全部题库" onMore={() => nav('/bank')} />
      {qSources.slice(0, 5).map((s) => {
        const st = answersBySource(s.id);
        return (
          <div className="list-item" key={s.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/bank/questions?source=${s.id}`)}>
            <span className="brand-mark" style={{ width: 34, height: 34, fontSize: 13 }}>题</span>
            <div className="grow">
              <div className="bold clamp2">{s.name}</div>
              <div className="small muted mt8">{s.category} · {s.count} 题 · 更新 {dateLabel(s.updatedAt)}</div>
              <div className="row wrap mt8" style={{ gap: 6 }}>
                <Tag color="blue">已答 {st.done}</Tag><Tag color={st.accuracy >= 60 ? 'green' : 'orange'}>正确率 {st.accuracy}%</Tag>
              </div>
            </div>
            <ChevronRight size={17} color="var(--muted)" />
          </div>
        );
      })}

      <SectionTitle title="最新政策" more="备考中心" onMore={() => nav('/study')} />
      {(data.catalog.length ? data.catalog.filter((c) => !c.isAdditional).slice(0, 5) : []).map((c) => (
        <div className="list-item" key={c.id} style={{ cursor: 'pointer' }} onClick={() => nav(c.detailPath)}>
          <span className="brand-mark" style={{ width: 34, height: 34, background: 'var(--blue)' }}><FileText size={16} /></span>
          <div className="grow">
            <div className="bold clamp2">{c.name}</div>
            <div className="small muted mt8">{c.issuingDepartment} · {dateLabel(c.date)}</div>
            <div className="row wrap mt8" style={{ gap: 6 }}>
              <Tag color="orange">{c.category}</Tag>
              <Tag color="blue">题库 {c.effectiveQuestionCount} / {c.quotaConfirmed ? c.minQuestions : '待确认'} 题</Tag>
              {c.originalStatus === 'verified' ? <Tag color="green">已收录原文</Tag> : <Tag color="orange">原文待核实</Tag>}
              {c.quotaConfirmed && c.effectiveQuestionCount < c.minQuestions && <Tag color="red">题量未完成</Tag>}
            </div>
          </div>
          <ChevronRight size={17} color="var(--muted)" />
        </div>
      ))}

      <div className="card tight mt16" style={{ background: 'var(--blue-soft)' }}>
        <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
          <ShieldCheck size={18} color="var(--blue)" style={{ flex: 'none', marginTop: 2 }} />
          <div className="small" style={{ color: 'var(--text-2)', lineHeight: 1.7 }}>
            所有答题记录、笔记与计划仅保存在您自己的浏览器中，不会上传。<b>清理浏览器数据可能导致丢失</b>，请定期到「我的 → 数据备份与恢复」导出备份。
          </div>
        </div>
      </div>
    </div>
  );
}
