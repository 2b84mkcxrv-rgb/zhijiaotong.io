import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Settings2, Trash2, Type, Target, DatabaseBackup } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { Confirm, Tag, toast } from '../components/ui';
import { setSetting, getSetting } from '../services/localService';
import * as db from '../database/db';
import { reloadAfterRestore } from '../services/localService';

export default function Settings() {
  const nav = useNavigate();
  const local = useLocal();
  const [goal, setGoal] = useState<number>(() => getSetting('dailyGoal', 30));
  const [scale, setScale] = useState<number>(() => getSetting('fontScale', 1));
  const [showDone, setShowDone] = useState<boolean>(() => getSetting('showDoneInBank', true));
  const [askClear, setAskClear] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', String(scale));
  }, [scale]);

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>网站设置</b></div>
      <div className="card">
        <div className="row mb12" style={{ gap: 8 }}><Settings2 size={18} color="var(--orange)" /><b>学习偏好</b><span className="grow" /><Tag color="green">自动保存</Tag></div>
        <div className="field">
          <label className="label"><Target size={14} style={{ verticalAlign: -2 }} /> 每日答题目标（题）</label>
          <input className="input" type="number" min={1} max={500} value={goal} onChange={(e) => {
            const v = Math.max(1, Math.min(500, Number(e.target.value) || 30)); setGoal(v); void setSetting('dailyGoal', v);
          }} />
          <div className="tiny muted mt8">首页与"我的"中的每日任务进度按此目标计算。</div>
        </div>
        <div className="field">
          <label className="label"><Type size={14} style={{ verticalAlign: -2 }} /> 字体大小</label>
          <div className="row" style={{ gap: 8 }}>
            {[['标准', 1], ['大', 1.1], ['特大', 1.2]].map(([t, v]) => <button key={String(t)} className={`btn sm grow ${scale === Number(v) ? 'primary' : 'ghost'}`}
              onClick={() => { setScale(Number(v)); void setSetting('fontScale', Number(v)); }}>{t}</button>)}
          </div>
        </div>
        <label className="row small" style={{ gap: 9, padding: '8px 0' }}>
          <input type="checkbox" checked={showDone} onChange={(e) => { setShowDone(e.target.checked); void setSetting('showDoneInBank', e.target.checked); }} />
          题库列表中显示"已做/未做"状态标签
          <span className="grow" /><span className="tiny muted">（当前始终显示）</span>
        </label>
      </div>

      <div className="card">
        <div className="bold mb8">本地数据</div>
        <div className="small muted mb12">当前本机共保存 {local.answers.length} 条答题记录、{local.notes.length} 篇笔记、{local.exams.length} 场考试。设置与数据均保存在本机浏览器，不上传。</div>
        <button className="btn ghost block mb12" onClick={() => nav('/backup')}><DatabaseBackup size={15} />前往数据备份与恢复</button>
        <button className="btn danger block" onClick={() => setAskClear(true)}><Trash2 size={15} />清空本机全部学习数据</button>
      </div>

      {askClear && <Confirm title="清空全部本地数据" danger confirmText="确认清空"
        message="此操作会删除本机全部答题记录、错题、收藏、考试、笔记、计划、批注与设置，且不可恢复。强烈建议先导出备份。确定继续吗？"
        onCancel={() => setAskClear(false)} onConfirm={async () => {
          try {
            for (const s of db.BACKUP_STORES) await db.clearStore(s);
            await reloadAfterRestore();
            setAskClear(false);
            toast('本机学习数据已清空');
          } catch (e) { toast(`清空失败：${e instanceof Error ? e.message : String(e)}`); }
        }} />}
    </div>
  );
}
