import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Search, Bookmark, FileText, Download, PenLine, Highlighter,
  Trash2, CheckCircle2, AlertTriangle, ListTree,
} from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { policyById, docUrl } from '../services/dataService';
import { Empty, Tag, Modal, Highlight, toast, Confirm } from '../components/ui';
import { toggleFavorite, isFav, saveAnnotation, deleteAnnotation, saveReadProgress } from '../services/localService';
import { uid, dateTimeLabel } from '../utils/format';

export default function Reader() {
  const { id } = useParams();
  const nav = useNavigate();
  useData();
  const local = useLocal();
  const p = policyById(id || '');
  const [kw, setKw] = useState('');
  const [mode, setMode] = useState<'web' | 'pdf'>('web');
  const [activeSec, setActiveSec] = useState(0);
  const [annoTarget, setAnnoTarget] = useState<{ section: string; quote: string } | null>(null);
  const [annoText, setAnnoText] = useState('');
  const [annoHighlight, setAnnoHighlight] = useState(false);
  const [delId, setDelId] = useState<string | null>(null);
  const [percent, setPercent] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastSave = useRef(0);

  const sections = p?.sections || [];
  const pdfUrl = p?.originalFile.endsWith('.pdf') ? docUrl(p.originalFile) : '';
  const htmlUrl = p?.originalHtml ? docUrl(p.originalHtml) : '';
  const anns = (local.annotations || []).filter((a) => a.policyId === id);
  const progress = (local.progress || []).find((x) => x.key === `read:${id}`);

  useEffect(() => { if (progress) setPercent(progress.percent); }, [progress?.percent]);

  const hits = useMemo(() => {
    if (!kw.trim()) return 0;
    const k = kw.trim().toLowerCase();
    return sections.reduce((n, s) => n + [s.title, ...s.paragraphs].filter((t) => t.toLowerCase().includes(k)).length, 0);
  }, [kw, sections]);

  useEffect(() => {
    const onScroll = () => {
      const el = contentRef.current;
      if (!el || !p) return;
      const top = window.scrollY;
      const total = Math.max(1, el.scrollHeight - window.innerHeight + 200);
      const pctv = Math.min(100, Math.round((top / total) * 100));
      setPercent((old) => Math.max(old, pctv));
      const now = Date.now();
      if (now - lastSave.current > 4000 && pctv > 0) {
        lastSave.current = now;
        void saveReadProgress(p.id, String(activeSec), Math.max(progress?.percent || 0, pctv));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [p, activeSec, progress?.percent]);

  if (!p) return <div className="page"><Empty text="文件不存在" /><button className="btn primary block" onClick={() => nav('/study')}>返回</button></div>;
  if (!p.originalAvailable) return <div className="page">
    <Empty text="本地尚未收录该文件的原文" hint="本站不提供推测或伪造原文，请从官方来源链接查阅" />
    <a className="btn primary block" href={p.sourceUrl} target="_blank" rel="noopener noreferrer">前往官方来源</a>
  </div>;

  const saveAnno = async () => {
    if (!annoTarget || !p) return;
    const now = new Date().toISOString();
    await saveAnnotation({
      id: uid('ANN'), policyId: p.id, section: annoTarget.section, quote: annoTarget.quote,
      comment: annoText.trim() || (annoHighlight ? '重点标记' : ''), highlight: annoHighlight,
      createdAt: now, updatedAt: now,
    });
    toast('批注已保存到本地');
    setAnnoTarget(null); setAnnoText(''); setAnnoHighlight(false);
  };

  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}>
        <button className="icon-btn" onClick={() => nav(`/study/policy/${p.id}`)}><ArrowLeft size={19} /></button>
        <div className="grow"><b className="clamp2" style={{ lineHeight: 1.4 }}>{p.title}</b><div className="tiny muted">政策原文阅读中心</div></div>
        <button className="icon-btn" onClick={async () => { const on = await toggleFavorite('policy', p.id, p.title.slice(0, 60)); toast(on ? '已收藏' : '已取消收藏'); }}>
          <Bookmark size={18} fill={isFav(local, 'policy', p.id) ? 'var(--orange)' : 'none'} color={isFav(local, 'policy', p.id) ? 'var(--orange)' : undefined} /></button>
      </div>

      <div className="card tight">
        <div className="row wrap mb8" style={{ gap: 8 }}>
          <button className={`btn sm ${mode === 'web' ? 'primary' : 'ghost'}`} onClick={() => setMode('web')}>网页原文</button>
          {pdfUrl && <button className={`btn sm ${mode === 'pdf' ? 'primary' : 'ghost'}`} onClick={() => setMode('pdf')}><FileText size={14} />PDF 原文</button>}
          {pdfUrl && <a className="btn sm ghost" href={pdfUrl} download><Download size={14} />下载 PDF</a>}
          {htmlUrl && <a className="btn sm ghost" href={htmlUrl} download><Download size={14} />下载文本</a>}
          <span className="grow" /><Tag color="green">阅读 {percent}%</Tag>
        </div>
        {mode === 'web' && <div className="searchbox"><Search size={16} /><input placeholder="在原文中搜索文字" value={kw} onChange={(e) => setKw(e.target.value)} />
          {kw && <span className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{hits} 处</span>}</div>}
      </div>

      {mode === 'pdf' && pdfUrl ? (
        <div className="card">
          <div className="small muted mb12">以下为本站收录的官方 PDF 原文，可直接在网页内翻阅、缩放与下载。</div>
          <iframe className="pdf-frame" src={pdfUrl} title={`${p.title} PDF 原文`} />
          <div className="row mt12" style={{ gap: 8 }}>
            <a className="btn ghost grow" href={pdfUrl} target="_blank" rel="noopener noreferrer">新窗口打开</a>
            <a className="btn primary grow" href={pdfUrl} download><Download size={14} />下载原始 PDF</a>
          </div>
        </div>
      ) : sections.length === 0 ? (
        <div className="card"><Empty text="暂无可分章阅读的原文内容" hint="可切换 PDF 原文或点击官方来源链接" /></div>
      ) : (
        <div className="reader-layout">
          <div className="reader-toc desktop-only">
            <div className="row small bold mb8" style={{ gap: 6 }}><ListTree size={15} />章节目录</div>
            {sections.map((s, i) => <a key={i} href={`#sec-${i}`} onClick={() => setActiveSec(i)} style={{ background: activeSec === i ? 'var(--orange-soft)' : '', color: activeSec === i ? 'var(--orange-deep)' : '' }} className="clamp2">{i + 1}. {s.title}</a>)}
          </div>
          <div>
            <div className="chips">
              {sections.map((s, i) => <button key={i} className={`chip ${activeSec === i ? 'active' : ''}`} onClick={() => {
                setActiveSec(i);
                document.getElementById(`sec-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}>{i + 1}. {s.title.slice(0, 14)}</button>)}
            </div>
            <div className="reader-content" ref={contentRef}>
              <div className="small muted mb12" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
                来源：{p.sourceUrl} ｜ 发布 {p.publishDate} ｜ 本地原文备份（仅去导航页脚，保留官方正文）
              </div>
              {sections.map((s, si) => (
                <div key={si} id={`sec-${si}`}>
                  <h3>{kw ? <Highlight text={s.title} keyword={kw} /> : s.title}</h3>
                  {s.paragraphs.map((para, pi) => {
                    const marked = anns.find((a) => a.highlight && a.quote === para);
                    return <div className="row" key={pi} style={{ gap: 8, alignItems: 'flex-start' }}>
                      <p className="grow" style={marked ? { background: '#fff2c2', borderRadius: 6, padding: '2px 6px' } : {}}>
                        {kw ? <Highlight text={para} keyword={kw} /> : para}
                      </p>
                      <button className="icon-btn" style={{ width: 28, height: 28, flex: 'none' }} title="添加批注或重点标记"
                        onClick={() => { setAnnoTarget({ section: s.title, quote: para }); setAnnoText(''); setAnnoHighlight(false); }}>
                        <PenLine size={14} /></button>
                    </div>;
                  })}
                </div>
              ))}
              <div className="card tight mt16" style={{ background: '#f0fbf4' }}>
                <div className="row between"><div className="row small" style={{ gap: 7 }}><CheckCircle2 size={15} color="var(--green)" />已读到文末</div>
                  <button className="btn sm outline" onClick={() => { void saveReadProgress(p.id, '全文', 100); setPercent(100); toast('已标记为读完'); }}>标记读完</button></div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card mt12">
        <div className="row between mb12"><div className="bold"><Highlighter size={16} style={{ verticalAlign: -3, marginRight: 5 }} />我的批注与重点标记（{anns.length}）</div>
          <Tag color="blue">本地保存</Tag></div>
        {anns.length ? anns.map((a) => (
          <div className="list-item" key={a.id} style={{ marginBottom: 8, boxShadow: 'none', background: 'var(--bg)' }}>
            <div className="grow"><div className="row wrap mb8" style={{ gap: 6 }}>{a.highlight && <Tag color="orange">重点标记</Tag>}<Tag>{a.section.slice(0, 18)}</Tag></div>
              <div className="small muted clamp2">「{a.quote}」</div>
              {a.comment && <div className="small mt8" style={{ lineHeight: 1.7 }}>{a.comment}</div>}
              <div className="tiny muted mt8">{dateTimeLabel(a.createdAt)}</div></div>
            <button className="icon-btn" onClick={() => setDelId(a.id)}><Trash2 size={16} color="var(--red)" /></button>
          </div>
        )) : <div className="small muted">点击正文段落右侧的笔形图标，可添加批注或重点标记。</div>}
      </div>

      <div className="card tight" style={{ background: 'var(--blue-soft)' }}>
        <div className="row small" style={{ gap: 8 }}><AlertTriangle size={15} color="var(--blue)" /><span>阅读进度、批注、收藏均保存在您自己的浏览器中，请定期导出备份。</span></div>
      </div>

      {annoTarget && <Modal title="添加批注 / 重点标记" onClose={() => setAnnoTarget(null)} footer={<>
        <button className="btn ghost" onClick={() => setAnnoTarget(null)}>取消</button>
        <button className="btn primary" onClick={() => void saveAnno()}>保存</button>
      </>}>
        <div className="small muted mb12" style={{ lineHeight: 1.7, background: 'var(--bg)', padding: 10, borderRadius: 8 }}>「{annoTarget.quote.slice(0, 160)}{annoTarget.quote.length > 160 ? '…' : ''}」</div>
        <label className="label">我的批注</label>
        <textarea className="textarea" placeholder="记录理解、疑问或联想到的考点…" value={annoText} onChange={(e) => setAnnoText(e.target.value)} />
        <label className="row small mt12" style={{ gap: 8 }}><input type="checkbox" checked={annoHighlight} onChange={(e) => setAnnoHighlight(e.target.checked)} />同时标记为重点内容</label>
      </Modal>}
      {delId && <Confirm title="删除批注" message="确定删除这条批注吗？删除后不可恢复。" danger confirmText="删除"
        onCancel={() => setDelId(null)} onConfirm={() => { void deleteAnnotation(delId); setDelId(null); toast('已删除'); }} />}
    </div>
  );
}
