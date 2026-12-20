import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, FileText, Download, ExternalLink, BookOpen, Bookmark, PenLine,
  CheckCircle2, AlertTriangle, CalendarDays, Hash, Building2, Tags, Sparkles,
} from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { policyById, catalogEntries, loadPolicyBank } from '../services/dataService';
import { Empty, Tag, SectionTitle, toast } from '../components/ui';
import { dateLabel, dateTimeLabel, downloadFile } from '../utils/format';
import { docUrl } from '../services/dataService';
import { toggleFavorite, isFav, saveNote } from '../services/localService';
import { uid } from '../utils/format';
import { practice } from '../services/sessionService';
import { exportNotesCSV } from '../services/backupService';

const STATUS: Record<string, { text: string; color: string }> = {
  current: { text: '现行有效', color: 'green' },
  amended: { text: '已修订', color: 'orange' },
  abolished: { text: '已废止', color: 'red' },
  unverified: { text: '待核实', color: 'red' },
};

export default function PolicyDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data } = useData();
  const local = useLocal();
  const p = policyById(id || '');

  if (!p) return <div className="page"><Empty text="政策文件不存在" /><button className="btn primary block" onClick={() => nav('/study')}>返回备考中心</button></div>;

  const status = STATUS[p.status] || STATUS.unverified;
  const progress = local.progress.find((x) => x.key === `read:${p.id}`);
  const anns = local.annotations.filter((a) => a.policyId === p.id);
  const related = data.questions.filter((q) => p.relatedQuestionIds.includes(q.id));
  const htmlUrl = p.originalHtml ? docUrl(p.originalHtml) : '';
  const pdfUrl = p.originalFile.endsWith('.pdf') ? docUrl(p.originalFile) : '';
  // 目录条目：题量、原文核验、专项题库与学习统计均基于真实数据
  const entry = catalogEntries().find((c) => c.linkedPolicyId === p.id || c.id === p.id);
  const bankIds = new Set(data.questions.filter((q) => (q.policyId || '') === (entry?.id || '')).map((q) => q.id));
  const myAnswers = local.answers.filter((a) => bankIds.has(a.questionId));
  const myCorrect = myAnswers.filter((a) => a.correct).length;
  const myWrong = local.wrong.filter((w) => bankIds.has(w.questionId) && !w.resolved);
  const myFavs = local.favorites.filter((f) => f.type === 'question' && bankIds.has(f.refId));
  const myNotes = local.notes.filter((n) => n.linkedId === p.id || n.linkedId === entry?.id);
  const catalogPolicy = p as unknown as { importantNumbers?: string[]; confusable?: string[]; catalogNote?: string };

  const exportAnnotations = () => {
    const text = anns.map((a) => `【${a.section}】${a.highlight ? '重点标记：' : ''}${a.quote}\n批注：${a.comment}\n时间：${dateTimeLabel(a.createdAt)}`).join('\n\n');
    downloadFile(`${p.title.slice(0, 20)}-个人标注-${dateLabel(new Date().toISOString())}.txt`, text || '暂无个人标注', 'text/plain');
    toast('个人标注已导出');
  };

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>政策文件详情</b></div>
      <div className="card">
        <div className="row mb8" style={{ gap: 8, alignItems: 'flex-start' }}><FileText size={20} color="var(--orange)" style={{ flex: 'none', marginTop: 3 }} /><h1 style={{ fontSize: 18, lineHeight: 1.55 }}>{p.title}</h1></div>
        <div className="row wrap mb12" style={{ gap: 6 }}>
          <Tag color={status.color}>{status.text}</Tag>
          <Tag color="blue">{p.category}</Tag>
          {!p.verified && <Tag color="red">待核实</Tag>}
          {p.originalAvailable && <Tag color="green">已收录原文</Tag>}
          {p.keywords.slice(0, 3).map((k) => <Tag key={k}>{k}</Tag>)}
        </div>
        <div className="divider" />
        <InfoRow icon={<Building2 size={15} />} label="发布部门" value={p.issuingDepartment} />
        <InfoRow icon={<CalendarDays size={15} />} label="发布时间" value={dateLabel(p.publishDate)} extra={p.effectiveDate ? `施行/生效 ${dateLabel(p.effectiveDate)}` : ''} />
        {p.documentNumber && <InfoRow icon={<Hash size={15} />} label="文号" value={p.documentNumber} />}
        <InfoRow icon={<Tags size={15} />} label="政策关键词" value={p.keywords.join('、')} />
        <div className="small muted mt8">资料更新时间：{dateLabel(p.updatedAt)}</div>
      </div>

      <SectionTitle title="文件主要内容摘要" />
      <div className="card"><p style={{ lineHeight: 1.9, color: 'var(--text-2)' }}>{p.summary}</p></div>

      <SectionTitle title="重点考点" />
      <div className="card">
        {p.keyPoints.map((k, i) => <div className="row mb12" key={i} style={{ gap: 9, alignItems: 'flex-start' }}>
          <span className="badge-dot" style={{ marginTop: 8 }} /><span style={{ lineHeight: 1.75 }}>{k}</span></div>)}
      </div>

      <SectionTitle title="核心知识点与高频考点" />
      <div className="card">
        <div className="small muted mb8">以下要点来自公共资料登记内容；未核验文件不提供推测性考点。</div>
        {(p.keyPoints || []).map((k, i) => <div className="row mb8" key={i} style={{ gap: 8 }}>
          <span className="badge-dot" style={{ marginTop: 8 }} /><span className="small" style={{ lineHeight: 1.75 }}>{k}</span></div>)}
        {!(p.keyPoints || []).length && <div className="small muted">核心知识点待原文核实后补充。</div>}
        <div className="divider" />
        <div className="small mb8"><b>重要数字与时间</b></div>
        <div className="row wrap" style={{ gap: 6 }}>
          {(catalogPolicy.importantNumbers || []).length
            ? catalogPolicy.importantNumbers!.map((n) => <Tag key={n} color="blue">{n}</Tag>)
            : <span className="small muted">暂无核实的重要数字。</span>}
        </div>
        <div className="small mt12 mb8"><b>易混内容</b></div>
        <div className="row wrap" style={{ gap: 6 }}>
          {(catalogPolicy.confusable || []).length
            ? catalogPolicy.confusable!.map((n) => <Tag key={n} color="orange">{n}</Tag>)
            : <span className="small muted">暂无登记的易混辨析内容。</span>}
        </div>
        {catalogPolicy.catalogNote && <div className="tiny muted mt12">{catalogPolicy.catalogNote}</div>}
      </div>

      <SectionTitle title="专项题库" />
      <div className="card">
        <div className="row wrap mb8" style={{ gap: 6 }}>
          <Tag color="blue">独立题库 {entry?.questionCount ?? 0} 题</Tag>
          <Tag color={entry?.quotaConfirmed && (entry?.effectiveQuestionCount || 0) >= entry.minQuestions ? 'green' : 'orange'}>
            {entry ? (entry.quotaConfirmed ? `最低要求 ${entry.minQuestions} 题 · 尚缺 ${Math.max(0, entry.minQuestions - entry.effectiveQuestionCount)} 题` : '题量待确认（自主规划）') : '题量待登记'}
          </Tag>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={async () => {
            const e = entry;
            if (!e) { toast('该政策尚未登记专项题库'); return; }
            const rows = await loadPolicyBank(e.id);
            if (!rows.length) { toast('该政策独立题库暂无题目，题量待补充'); return; }
            practice.save({ id: `PR-${Date.now()}`, title: `${p.title.slice(0, 18)} · 专项练习`, mode: 'chapter',
              ids: rows.map((q) => q.id), cursor: 0, results: {}, startedAt: new Date().toISOString() });
            nav('/practice');
          }}><BookOpen size={15} />开始专项练习</button>
          {entry && <button className="btn ghost" onClick={() => nav(`/bank/questions?policyId=${entry.id}`)}>查看专项题目</button>}
          <button className="btn ghost" onClick={() => nav('/quota')}>题量管理</button>
        </div>
        <div className="tiny muted mt8">专项练习只抽取本政策自己的题目，不与其它政策混用；综合模拟考试可跨政策抽题，但每题保留原始政策归属。</div>
      </div>

      <SectionTitle title="学习进度与答题统计" />
      <div className="card">
        <div className="stat-grid">
          <Cell v={myAnswers.length} t="本政策答题" />
          <Cell v={myCorrect} t="答对" />
          <Cell v={myAnswers.length ? `${Math.round(myCorrect / myAnswers.length * 100)}%` : '0%'} t="正确率" />
          <Cell v={progress ? `${progress.percent}%` : '0%'} t="阅读进度" />
          <Cell v={myWrong.length} t="错题" />
          <Cell v={myFavs.length} t="收藏题目" />
        </div>
        <div className="row wrap mt12" style={{ gap: 8 }}>
          <button className="btn sm ghost" onClick={() => nav('/wrong')}>错题本（{myWrong.length}）</button>
          <button className="btn sm ghost" onClick={() => nav('/favorites')}>收藏夹（{myFavs.length}）</button>
          <button className="btn sm ghost" onClick={() => nav(`/notes?linked=${p.id}`)}>个人笔记（{myNotes.length}）</button>
          <button className="btn sm ghost" onClick={() => nav('/stats')}>学习统计</button>
        </div>
        {myNotes.length > 0 && <div className="mt12">
          {myNotes.slice(0, 5).map((n) => <div className="row small mb8" key={n.id} style={{ gap: 8 }}>
            <FileText size={13} color="var(--blue)" /><span className="grow ellipsis">{n.title || '无标题笔记'}</span>
            <button className="btn sm ghost" onClick={() => nav(`/notes?edit=${n.id}`)}>编辑</button>
          </div>)}
        </div>}
      </div>

      <SectionTitle title="原文阅读与备份" />
      <div className="card">
        {p.originalAvailable ? (
          <>
            <button className="btn primary block mb12" onClick={() => nav(`/study/reader/${p.id}`)}><BookOpen size={15} />网页原文阅读 / 章节跳转 / 批注</button>
            <div className="row wrap" style={{ gap: 8 }}>
              {pdfUrl && <>
                <a className="btn ghost" href={pdfUrl} target="_blank" rel="noopener noreferrer"><FileText size={14} />打开 PDF 原文</a>
                <button className="btn ghost" onClick={() => { const a = document.createElement('a'); a.href = pdfUrl; a.download = p.title.slice(0, 24) + '.pdf'; a.click(); }}><Download size={14} />下载原始 PDF</button>
              </>}
              {htmlUrl && <>
                <a className="btn ghost" href={htmlUrl} target="_blank" rel="noopener noreferrer">打开网页原文备份</a>
                <button className="btn ghost" onClick={() => { const a = document.createElement('a'); a.href = htmlUrl; a.download = p.title.slice(0, 24) + '.html'; a.click(); }}><Download size={14} />下载政策文本</button>
              </>}
              <button className="btn ghost" onClick={exportAnnotations}><Download size={14} />导出个人标注</button>
              <button className="btn ghost" onClick={() => { void exportNotesCSV(local.notes); toast('笔记 CSV 已导出'); }}><Download size={14} />导出笔记</button>
            </div>
            {progress && <div className="small muted mt12">阅读进度：{progress.percent}% · 最近阅读 {dateTimeLabel(progress.updatedAt)}</div>}
            {anns.length > 0 && <div className="small muted mt8">已有 {anns.length} 条个人标注</div>}
          </>
        ) : (
          <div className="card tight" style={{ background: 'var(--orange-soft)' }}>
            <div className="row small" style={{ gap: 8, alignItems: 'flex-start' }}><AlertTriangle size={16} color="var(--orange-deep)" style={{ flex: 'none', marginTop: 2 }} />
              <span><b>本地原文待补充（待核实）</b><br />本站尚未收录该文件的本地原文，不提供推测或伪造的原文内容。请通过下方官方来源链接查阅权威原文；取得官方 PDF 后可放入 <code>public/documents/policies/</code> 并在对应政策 JSON 中登记 <code>originalFile</code> 即自动启用站内阅读与下载。</span></div>
          </div>
        )}
        {p.sourceUrl ? <>
          <a className="btn blue block mt12" href={p.sourceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />官方来源链接</a>
          <div className="tiny muted mt8" style={{ wordBreak: 'break-all' }}>{p.sourceUrl}</div>
        </> : <div className="card tight mt12" style={{ background: 'var(--orange-soft)' }}>
          <div className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
            <AlertTriangle size={16} color="var(--orange-deep)" style={{ flex: 'none', marginTop: 2 }} />
            <span><b>官方来源链接待核验</b><br />本站尚未核实到该文件的官方原文网址，不提供推测或伪造的链接。请通过教育部 / 中国政府网政策检索查阅，核实后把网址写入对应政策 JSON 即自动启用。</span>
          </div>
        </div>}
      </div>

      <SectionTitle title="相关练习题" />
      <div className="card">
        {related.length ? <>
          <div className="small muted mb12">共 {related.length} 道与该文件相关的题目</div>
          <button className="btn primary block mb12" onClick={() => {
            practice.save({ id: `PR-${Date.now()}`, title: `${p.title.slice(0, 18)} · 相关练习`, mode: 'chapter', ids: related.map((q) => q.id), cursor: 0, results: {}, startedAt: new Date().toISOString() });
            nav('/practice');
          }}>开始相关练习</button>
          {related.slice(0, 6).map((q) => (
            <div className="row small mb12" key={q.id} style={{ gap: 7, cursor: 'pointer' }} onClick={() => nav(`/bank/questions?q=${encodeURIComponent(q.id)}`)}>
              <CheckCircle2 size={14} color="var(--blue)" style={{ flex: 'none' }} /><span className="clamp2 grow">{q.question}</span>
            </div>
          ))}
        </> : <div className="small muted">暂无关联题目，可在政策 JSON 的 relatedQuestionIds 中登记。</div>}
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button className="btn outline grow" onClick={async () => {
          const on = await toggleFavorite('policy', p.id, p.title.slice(0, 60));
          toast(on ? '政策已收藏' : '已取消收藏');
        }}><Bookmark size={15} fill={isFav(local, 'policy', p.id) ? 'currentColor' : 'none'} />{isFav(local, 'policy', p.id) ? '已收藏' : '收藏文件'}</button>
        <button className="btn primary grow" onClick={async () => {
          const now = new Date().toISOString();
          await saveNote({ id: uid('NOTE'), kind: 'thought', title: `学习《${p.title.slice(0, 20)}》的心得`, content: '', category: '政策理解', tags: [p.category], linkedId: p.id, favorite: false, createdAt: now, updatedAt: now });
          toast('已创建关联笔记，可到「我的笔记」编辑');
          nav('/notes');
        }}><PenLine size={15} />添加学习心得</button>
      </div>
      {progress?.percent === 100 && <div className="card tight mt12" style={{ background: '#f0fbf4' }}><div className="row small" style={{ gap: 8 }}><Sparkles size={15} color="var(--green)" />已读完该文件</div></div>}
      <div className="tiny muted mt12" style={{ textAlign: 'center' }}>公共政策文件均记录来源与发布时间；有效性状态单独标注，不凭发布时间判断。</div>
    </div>
  );
}

function Cell({ v, t }: { v: string | number; t: string }) {
  return <div className="stat-cell"><div className="bold" style={{ fontSize: 17 }}>{v}</div><div className="tiny muted">{t}</div></div>;
}

function InfoRow({ icon, label, value, extra }: { icon: ReactNode; label: string; value: string; extra?: string }) {
  return <div className="row small mt8" style={{ gap: 9, alignItems: 'flex-start' }}>
    <span className="muted" style={{ width: 82, flex: 'none', display: 'flex', gap: 5, alignItems: 'center' }}>{icon}{label}</span>
    <span className="grow" style={{ lineHeight: 1.7 }}>{value}{extra && <span className="muted"> · {extra}</span>}</span>
  </div>;
}
