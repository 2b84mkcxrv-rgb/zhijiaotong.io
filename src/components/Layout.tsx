import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Home, LibraryBig, ClipboardCheck, BookOpenText, UserRound, Search, Bell, CalendarDays } from 'lucide-react';
import { useData } from '../hooks/useAppData';
import { weekdayLabel } from '../utils/format';

const NAV = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/bank', label: '题库', icon: LibraryBig, end: false },
  { to: '/exam', label: '考试', icon: ClipboardCheck, end: false },
  { to: '/study', label: '备考', icon: BookOpenText, end: false },
  { to: '/profile', label: '我的', icon: UserRound, end: false },
];

export default function Layout() {
  const nav = useNavigate();
  const loc = useLocation();
  const { manifest } = useData();
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日 ${weekdayLabel(today)}`;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">职</span>职教通</div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <n.icon size={19} />{n.label}
          </NavLink>
        ))}
        <div className="side-foot">
          职业教育考试刷题与备考平台<br />
          数据版本 {manifest?.dataVersion || '—'} · 本地保存<br />
          <span className="tiny">无需登录 · 不上传个人数据</span>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="brand mobile-only"><span className="brand-mark">职</span>职教通</div>
          <div className="searchbox" onClick={() => nav('/search')} style={{ cursor: 'pointer' }}>
            <Search size={16} />
            <span className="small ellipsis">{loc.pathname === '/search' ? '搜索题目、政策、人物、笔记…' : '搜索题目 / 政策 / 人物 / 笔记'}</span>
          </div>
          <div className="desktop-only small muted" style={{ whiteSpace: 'nowrap' }}>
            <CalendarDays size={14} style={{ verticalAlign: -2, marginRight: 5 }} />{dateStr}
          </div>
          <button className="icon-btn" onClick={() => nav('/announcements')} aria-label="公告"><Bell size={19} /></button>
        </header>
        <Outlet />
      </div>

      <nav className="bottom-nav">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            <n.icon size={21} /><span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
