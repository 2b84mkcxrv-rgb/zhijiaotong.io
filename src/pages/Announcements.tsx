import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell } from 'lucide-react';
import { useData } from '../hooks/useAppData';
import { Empty, Tag } from '../components/ui';
import { dateLabel } from '../utils/format';

export default function Announcements() {
  const nav = useNavigate();
  const { data } = useData();
  return (
    <div className="page">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>网站公告</b></div>
      {data.news.length ? data.news.slice().reverse().map((n) => (
        <div className="card" key={n.id}>
          <div className="row between mb8"><div className="row" style={{ gap: 8 }}><Bell size={16} color="var(--orange)" /><b>{n.title}</b></div><Tag color="orange">{n.tag}</Tag></div>
          <div className="tiny muted mb8">{dateLabel(n.date)}</div>
          <p className="small" style={{ lineHeight: 1.9, color: 'var(--text-2)' }}>{n.content}</p>
        </div>
      )) : <Empty text="暂无公告" />}
    </div>
  );
}
