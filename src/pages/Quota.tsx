import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, CheckCircle2, FileText, BarChart3, BookOpen } from 'lucide-react';
import { useData } from '../hooks/useAppData';
import { Empty, Tag, ProgressBar, SectionTitle, toast } from '../components/ui';
import { practice } from '../services/sessionService';
import { loadPolicyBank } from '../services/dataService';
import type { PolicyCatalogEntry } from '../types';

/** 题量管理：按唯一题目 ID 统计，综合模拟考试抽题不重复计入任何政策题量 */
export default function Quota() {
  const nav = useNavigate();
  const { data, manifest } = useData();
  const [tab, setTab] = useState<'all' | 'screenshot' | 'additional' | 'unreached' | 'pending'>('all');
  const catalog = data.catalog;

  const stats = useMemo(() => {
    const shot = catalog.filter((c) => !c.isAdditional);
    const confirmed = shot.filter((c) => c.quotaConfirmed);
    const shortfall = confirmed.reduce((s, c) => s + Math.max(0, c.minQuestions - c.effectiveQuestionCount), 0);
    return {
      shot: shot.length,
      confirmed: confirmed.length,
      pending: shot.filter((c) => !c.quotaConfirmed).length,
      additional: catalog.filter((c) => c.isAdditional).length,
      target: confirmed.reduce((s, c) => s + c.minQuestions, 0),
      autonomous: shot.filter((c) => !c.quotaConfirmed).reduce((s, c) => s + c.minQuestions, 0),
      actual: catalog.reduce((s, c) => s + c.effectiveQuestionCount, 0),
      // 逐份缺口之和：超额完成的政策不能抵扣未达标政策的缺口
      confirmedEffective: confirmed.reduce((s, c) => s + c.effectiveQuestionCount, 0),
      shortfall,
      reached: confirmed.filter((c) => c.effectiveQuestionCount >= c.minQuestions).length,
      banks: catalog.filter((c) => c.hasIndependentBank).length,
      classic: catalog.reduce((s, c) => s + c.classicCount, 0),
      verifiedOriginal: catalog.filter((c) => c.originalStatus === 'verified').length,
      starTotal: [5, 4, 3, 2, 1].map((k) => catalog.reduce((s, c) => s + (c.starCounts?.[String(k)] || 0), 0)),
    };
  }, [catalog]);

  const list = useMemo(() => catalog.filter((c) =>
    tab === 'all' || (tab === 'screenshot' && !c.isAdditional) ||
    (tab === 'additional' && !!c.isAdditional) ||
    (tab === 'unreached' && !c.isAdditional && c.quotaConfirmed && c.effectiveQuestionCount < c.minQuestions) ||
    (tab === 'pending' && !c.quotaConfirmed)
  ), [catalog, tab]);

  const startBank = async (c: PolicyCatalogEntry) => {
    if (!c.questionCount) { toast('该政策独立题库暂无题目'); return; }
    const rows = await loadPolicyBank(c.id);
    if (!rows.length) { toast('该政策独立题库暂无题目'); return; }
    practice.save({ id: `PR-${Date.now()}`, title: `${c.name.slice(0, 18)} · 专项练习`, mode: 'chapter',
      ids: rows.map((q) => q.id), cursor: 0, results: {}, startedAt: new Date().toISOString() });
    nav('/practice');
  };

  return (
    <div className="page wide">
      <div className="row between mb12">
        <div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>题量管理</b></div>
        <button className="btn sm ghost" onClick={() => nav('/categories')}><BookOpen size={14} />分类体系</button>
      </div>

      <div className="card mb12">
        <div className="row mb8" style={{ gap: 8 }}><BarChart3 size={18} color="var(--orange)" /><b>全站题量对照（真实统计）</b></div>
        <div className="stat-grid">
          <Stat v={stats.shot} t="截图政策/资料" />
          <Stat v={stats.confirmed} t="题量明确" />
          <Stat v={stats.pending} t="待确认（自主规划）" />
          <Stat v={stats.additional} t="其他重要政策" />
          <Stat v={stats.target} t="截图最低合计" c="var(--orange)" />
          <Stat v={stats.autonomous} t="自主规划合计" />
          <Stat v={stats.confirmedEffective} t="明确政策已满足题量" c="var(--blue)" />
          <Stat v={stats.shortfall} t="尚缺题量（逐份缺口之和）" c="var(--red)" />
          <Stat v={`${stats.reached}/${stats.confirmed}`} t="达标份数" />
          <Stat v={stats.banks} t="独立题库" />
          <Stat v={stats.verifiedOriginal} t="原文已核验" />
          <Stat v={stats.classic} t="经典题" />
        </div>
        <div className="mt12"><ProgressBar value={stats.target ? ((stats.target - stats.shortfall) / stats.target) * 100 : 0} /></div>
        <div className="tiny muted mt8">
          星级分布（按唯一题目 ID）：五星 {stats.starTotal[0]} / 四星 {stats.starTotal[1]} / 三星 {stats.starTotal[2]} / 二星 {stats.starTotal[3]} / 一星 {stats.starTotal[4]}。
          全部政策有效题量合计 {stats.actual} 题（含题量待确认与补充政策）。题量依据唯一题目 ID 统计，综合模拟考试抽题不重复计入任何政策题库。
        </div>
        {stats.shortfall > 0 && <div className="card tight mt12" style={{ background: 'var(--orange-soft)' }}>
          <div className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
            <AlertTriangle size={16} color="var(--orange-deep)" style={{ flex: 'none', marginTop: 2 }} />
            <span><b>题量未完成，不用全站总题量掩盖单份政策缺口。</b><br />
              38 份题量明确政策中，当前已满足题量 {stats.confirmedEffective} / {stats.target} 题，尚缺 {stats.shortfall} 题（逐份缺口之和，超额政策不抵扣其他政策缺口）；
              {stats.reached} / {stats.confirmed} 份达标。逐份缺口见下表。补充题目需依据政策官方原文逐份核写出题，本站不以改写、复制或跨政策凑数填充。</span>
          </div>
        </div>}
      </div>

      <div className="chips mb12">
        {([['all', `全部 ${catalog.length}`], ['screenshot', `截图清单 ${stats.shot}`],
          ['additional', `其他政策 ${stats.additional}`], ['unreached', '未达标'], ['pending', '题量待确认']] as const)
          .map(([k, t]) => <button key={k} className={`chip ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{t}</button>)}
      </div>

      <SectionTitle title={`逐份题量对照表（${list.length}）`} />
      {!list.length ? <Empty text="暂无符合条件的政策" /> : list.map((c) => {
        const gap = Math.max(0, c.minQuestions - c.effectiveQuestionCount);
        const reached = c.quotaConfirmed && c.effectiveQuestionCount >= c.minQuestions;
        return (
          <div className="card tight quota-card" key={c.id} style={{ marginBottom: 9 }}>
            <div className="row between mb8" style={{ gap: 8, alignItems: 'flex-start' }}>
              <div className="bold grow" style={{ lineHeight: 1.55 }}>{c.no <= 41 ? `${c.no}. ` : ''}{c.name}</div>
              <Tag color={!c.quotaConfirmed ? 'orange' : reached ? 'green' : 'red'}>
                {!c.quotaConfirmed ? '题量待确认' : reached ? '达标' : '未完成'}
              </Tag>
            </div>
            <div className="row wrap mb8" style={{ gap: 6 }}>
              <Tag color="blue">{c.category}</Tag>
              {c.subCategory && <Tag>{c.subCategory}</Tag>}
              <Tag color={c.originalStatus === 'verified' ? 'green' : 'orange'}>
                {c.originalStatus === 'verified' ? '原文已核验' : '原文待核实'}
              </Tag>
              <Tag color={c.hasIndependentBank ? 'green' : 'red'}>{c.hasIndependentBank ? '独立题库已建立' : '独立题库未建立'}</Tag>
              {c.verified ? <Tag color="green">资料已核验</Tag> : <Tag color="orange">资料待核验</Tag>}
            </div>
            <div className="quota-grid">
              <KV k="原始最低题量" v={c.quotaConfirmed ? String(c.minQuestions) : `${c.minQuestions}（自主规划·待确认）`} />
              <KV k="当前有效题量" v={String(c.effectiveQuestionCount)} highlight />
              <KV k="尚缺题量" v={c.quotaConfirmed ? String(gap) : '待确认'} danger={gap > 0 && c.quotaConfirmed} />
              <KV k="经典题" v={String(c.classicCount)} />
              <KV k="五星题" v={String(c.starCounts?.['5'] || 0)} />
              <KV k="四星题" v={String(c.starCounts?.['4'] || 0)} />
              <KV k="三星题" v={String(c.starCounts?.['3'] || 0)} />
              <KV k="二星题" v={String(c.starCounts?.['2'] || 0)} />
              <KV k="一星题" v={String(c.starCounts?.['1'] || 0)} />
              <KV k="知识点覆盖" v={`${c.knowledgeCoverage?.length || 0} 个`} />
            </div>
            {c.note && <div className="tiny muted mt8">{c.note}</div>}
            <div className="row mt8" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn sm outline" onClick={() => nav(c.detailPath)}><FileText size={13} />政策详情页</button>
              <button className="btn sm ghost" onClick={() => nav(`/bank/questions?policyId=${c.id}`)}>查看专项题目</button>
              <button className="btn sm primary" onClick={() => void startBank(c)}>开始专项练习</button>
            </div>
            {reached && <div className="tiny mt8" style={{ color: 'var(--green)' }}><CheckCircle2 size={12} /> 已达到截图最低题量要求</div>}
          </div>
        );
      })}
      {!!manifest?.quotaSummary && <div className="tiny muted mt12" style={{ textAlign: 'center' }}>
        manifest 登记：明确最低 {manifest.quotaSummary.minQuestionsTotal} 题 / 自主规划 {manifest.quotaSummary.autonomousQuestionsTotal} 题 / 全站题目 {manifest.quotaSummary.effectiveQuestionsTotal} 题
      </div>}
    </div>
  );
}

function Stat({ v, t, c }: { v: string | number; t: string; c?: string }) {
  return <div className="stat-cell"><div className="bold" style={{ fontSize: 17, color: c }}>{v}</div><div className="tiny muted">{t}</div></div>;
}
function KV({ k, v, highlight, danger }: { k: string; v: string; highlight?: boolean; danger?: boolean }) {
  return <div className="quota-kv"><span className="tiny muted">{k}</span>
    <b className="small" style={{ color: danger ? 'var(--red)' : highlight ? 'var(--blue)' : undefined }}>{v}</b></div>;
}
