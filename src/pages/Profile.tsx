import { useNavigate } from 'react-router-dom';
import {
  Layers3, Bookmark, NotebookPen, CalendarRange, History, BarChart3, BookOpenCheck,
  DatabaseBackup, Settings2, Info, ChevronRight, ShieldCheck, UserRound, BookOpen,
} from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { computeStats } from '../services/localService';
import { SectionTitle, Tag } from '../components/ui';
import { dateTimeLabel, pct } from '../utils/format';
import { policyById } from '../services/dataService';

const LINKS = [
  { to: '/wrong', icon: Layers3, name: '我的错题', desc: '错题重练与移除' },
  { to: '/favorites', icon: Bookmark, name: '我的收藏', desc: '题目、政策与资料' },
  { to: '/notes', icon: NotebookPen, name: '我的笔记', desc: '自由笔记、学习思考、知识点笔记' },
  { to: '/plans', icon: CalendarRange, name: '我的学习计划', desc: '每日任务与完成进度' },
  { to: '/records', icon: History, name: '我的考试记录', desc: '历史考试与报告' },
  { to: '/stats', icon: BarChart3, name: '我的学习统计', desc: '每日学习记录与掌握情况' },
  { to: '/backup', icon: DatabaseBackup, name: '数据备份与恢复', desc: 'JSON / CSV 导入导出' },
  { to: '/settings', icon: Settings2, name: '网站设置', desc: '每日目标、字体大小' },
  { to: '/quota', icon: BarChart3, name: '题量管理', desc: '逐份政策题量对照与达标状态' },
  { to: '/categories', icon: Layers3, name: '九大分类体系', desc: '一级分类与二级分类浏览' },
  { to: '/about', icon: Info, name: '关于网站', desc: '架构、数据与隐私说明' },
];

export default function Profile() {
  const nav = useNavigate();
  const local = useLocal();
  const { manifest } = useData();
  const s = computeStats(local);
  const readRecords = local.progress.filter((p) => p.key.startsWith('read:'));

  return (
    <div className="page wide">
      <div className="hero">
        <div className="row" style={{ gap: 12 }}>
          <div style={{ width: 46, height: 46, borderRadius: 14, background: 'rgba(255,255,255,.22)', display: 'grid', placeItems: 'center' }}><UserRound size={26} /></div>
          <div className="grow"><h1 style={{ fontSize: 18 }}>我的学习中心</h1><div className="hero-sub mt8">无需登录 · 数据仅存本机浏览器</div></div>
        </div>
        <div className="hero-stats">
          <div><b>{s.totalAnswered}</b><span>累计答题</span></div>
          <div><b>{s.accuracy}%</b><span>正确率</span></div>
          <div><b>{s.studyDays}</b><span>学习天数</span></div>
        </div>
      </div>

      <div className="stat-grid mt12">
        <div className="stat"><div className="num" style={{ color: 'var(--red)' }}>{s.wrongCount}</div><div className="lab">错题数量</div></div>
        <div className="stat"><div className="num" style={{ color: '#e9a100' }}>{s.favoriteCount}</div><div className="lab">收藏数量</div></div>
        <div className="stat"><div className="num" style={{ color: 'var(--blue)' }}>{s.examCount}</div><div className="lab">模拟考试次数</div></div>
      </div>
      <div className="card tight mt12">
        <div className="row between small"><span className="muted">最近学习时间</span><span>{s.lastStudyAt ? dateTimeLabel(s.lastStudyAt) : '暂无记录'}</span></div>
        <div className="row between small mt8"><span className="muted">今日答题 / 目标</span><span>{s.todayAnswered} / {s.todayGoal} 题（{pct(s.todayAnswered, s.todayGoal)}%）</span></div>
        <div className="row between small mt8"><span className="muted">数据版本</span><span>{manifest?.dataVersion || '—'} · 本地库 v1</span></div>
      </div>

      <SectionTitle title="我的功能" />
      <div className="link-group">
        {LINKS.map((l) => <div className="link-row" key={l.to} style={{ cursor: 'pointer' }} onClick={() => nav(l.to)}>
          <span className="licon"><l.icon size={18} /></span>
          <div className="grow"><div className="bold small">{l.name}</div><div className="tiny muted">{l.desc}</div></div>
          <ChevronRight size={17} color="var(--muted)" />
        </div>)}
      </div>

      <SectionTitle title="我的政策阅读记录" />
      <div className="card">
        {readRecords.length ? readRecords.slice().reverse().map((p) => {
          const pol = policyById(p.key.replace('read:', ''));
          return <div className="row between mb12" key={p.key} style={{ cursor: 'pointer' }} onClick={() => pol && nav(`/study/reader/${pol.id}`)}>
            <div className="row grow" style={{ gap: 9 }}><BookOpen size={16} color="var(--blue)" style={{ flex: 'none' }} />
              <div className="grow"><div className="small bold clamp2">{pol?.title || p.key}</div><div className="tiny muted">{dateTimeLabel(p.updatedAt)}</div></div></div>
            <Tag color={p.percent >= 100 ? 'green' : 'orange'}>{p.percent}%</Tag>
          </div>;
        }) : <div className="small muted">还没有阅读记录，去「备考 → 政策文件」打开一份原文吧。</div>}
        <div className="divider" />
        <div className="small muted">个人批注 {local.annotations.length} 条 · 个人笔记 {local.notes.length} 篇 · 学习计划 {local.plans.length} 个</div>
      </div>

      <div className="card tight" style={{ background: 'var(--orange-soft)' }}>
        <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
          <ShieldCheck size={18} color="var(--orange-deep)" style={{ flex: 'none', marginTop: 2 }} />
          <div className="small" style={{ lineHeight: 1.75 }}><b>隐私与备份提醒</b><br />本站不要求登录、不上传个人数据、不使用第三方追踪。清理浏览器数据或更换设备可能导致学习记录丢失，请定期导出备份文件。</div>
        </div>
        <button className="btn outline block mt12" onClick={() => nav('/backup')}><BookOpenCheck size={15} />立即备份个人数据</button>
      </div>
    </div>
  );
}
