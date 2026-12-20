import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Search, Pencil, Trash2, Star, BookOpen, Lightbulb, Tag as TagIcon } from 'lucide-react';
import { useLocal } from '../hooks/useAppData';
import { Empty, Tag, Modal, Confirm, toast } from '../components/ui';
import { saveNote, deleteNote } from '../services/localService';
import { uid, dateTimeLabel, todayKey } from '../utils/format';
import { catalogEntries } from '../services/dataService';
import type { NoteKind, NoteRecord } from '../types';

const KINDS: { id: NoteKind | 'all'; name: string }[] = [
  { id: 'all', name: '全部' }, { id: 'note', name: '自由笔记' },
  { id: 'thought', name: '学习思考' }, { id: 'point', name: '知识点笔记' },
];
const KIND_LABEL: Record<NoteKind, string> = { note: '自由笔记', thought: '学习思考', point: '知识点笔记' };

export default function Notes() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const local = useLocal();
  const [kind, setKind] = useState<NoteKind | 'all'>('all');
  const [kw, setKw] = useState('');
  const [cat, setCat] = useState('all');
  const linked = params.get('linked') || '';
  const linkedCatalogId = useMemo(() => catalogEntries().find((x) => x.linkedPolicyId === linked)?.id || '', [linked]);
  const [edit, setEdit] = useState<NoteRecord | null>(null);
  const [del, setDel] = useState<string | null>(null);

  const cats = useMemo(() => ['all', ...new Set(local.notes.map((n) => n.category).filter(Boolean))], [local.notes]);
  const list = useMemo(() => local.notes.filter((n) =>
    (kind === 'all' || n.kind === kind) && (cat === 'all' || n.category === cat) &&
    (!kw.trim() || `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase().includes(kw.trim().toLowerCase())) &&
    (!linked || n.linkedId === linked || (!!linkedCatalogId && n.linkedId === linkedCatalogId))
  ).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [local.notes, kind, cat, kw, linked, linkedCatalogId]);

  useEffect(() => {
    const id = params.get('edit');
    if (id) {
      const n = local.notes.find((x) => x.id === id);
      if (n) { setEdit(n); setParams({}, { replace: true }); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, local.notes]);

  const fresh = (): NoteRecord => ({
    id: uid('NOTE'), kind: kind === 'all' ? 'note' : kind, title: '', content: '',
    category: kind === 'thought' ? '备考心得' : kind === 'point' ? '知识点' : '未分类',
    tags: [], linkedId: '', favorite: false,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });

  return (
    <div className="page wide">
      <div className="row between mb12"><div className="row" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>个人笔记本</b></div>
        <button className="btn sm primary" onClick={() => setEdit(fresh())}><Plus size={14} />新建</button></div>
      <div className="card tight mb12">
        <div className="small muted mb8">记录政策理解、教育理论思考、职教发展看法、备考心得与自总结知识点；全部数据仅保存在本机。</div>
        <div className="searchbox"><Search size={16} /><input placeholder="搜索笔记标题、正文或标签" value={kw} onChange={(e) => setKw(e.target.value)} /></div>
      </div>
      <div className="chips">{KINDS.map((k) => <button key={k.id} className={`chip ${kind === k.id ? 'active' : ''}`} onClick={() => setKind(k.id)}>{k.name} {k.id === 'all' ? local.notes.length : local.notes.filter((n) => n.kind === k.id).length}</button>)}</div>
      <div className="chips">{cats.map((c) => <button key={c} className={`chip ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c === 'all' ? '全部分类' : c}</button>)}</div>

      {list.length ? list.map((n) => (
        <div className="card tight" key={n.id} style={{ marginBottom: 9 }}>
          <div className="row between mb8">
            <div className="row wrap" style={{ gap: 6 }}><Tag color={n.kind === 'thought' ? 'orange' : n.kind === 'point' ? 'blue' : ''}>{KIND_LABEL[n.kind]}</Tag><Tag>{n.category}</Tag>{n.favorite && <Tag color="orange"><Star size={10} />已收藏</Tag>}</div>
            <div className="row" style={{ gap: 4 }}>
              <button className="icon-btn" style={{ width: 30, height: 30 }} aria-label="收藏"
                onClick={async () => { await saveNote({ ...n, favorite: !n.favorite, updatedAt: new Date().toISOString() }); toast(n.favorite ? '已取消收藏' : '已收藏笔记'); }}>
                <Star size={15} fill={n.favorite ? 'var(--orange)' : 'none'} color={n.favorite ? 'var(--orange)' : undefined} /></button>
              <button className="icon-btn" style={{ width: 30, height: 30 }} aria-label="编辑笔记" onClick={() => setEdit(n)}><Pencil size={15} /></button>
              <button className="icon-btn" style={{ width: 30, height: 30 }} aria-label="删除笔记" onClick={() => setDel(n.id)}><Trash2 size={15} color="var(--red)" /></button>
            </div>
          </div>
          <div className="bold" style={{ lineHeight: 1.6, cursor: 'pointer' }} onClick={() => setEdit(n)}>{n.title || '无标题笔记'}</div>
          {n.content && <div className="small mt8 muted clamp3" style={{ lineHeight: 1.75, whiteSpace: 'pre-wrap' }}>{n.content}</div>}
          <div className="row wrap mt8" style={{ gap: 6 }}>
            {n.tags.map((t) => <Tag key={t}><TagIcon size={10} />{t}</Tag>)}
            {n.linkedId && <Tag color="blue"><BookOpen size={10} />关联 {n.linkedId}</Tag>}
          </div>
          <div className="tiny muted mt8">创建 {dateTimeLabel(n.createdAt)} · 修改 {dateTimeLabel(n.updatedAt)}</div>
        </div>
      )) : <Empty text="暂无笔记" hint="点击右上角「新建」开始记录" />}

      <div className="card tight mt12" style={{ background: 'var(--blue-soft)' }}>
        <div className="row small" style={{ gap: 8 }}><Lightbulb size={15} color="var(--blue)" />小提示：在政策原文、人物资料详情页可直接创建关联笔记；笔记支持标题、正文、列表与简单格式。</div>
      </div>

      {edit && <NoteEditor note={edit} onClose={() => setEdit(null)} onSave={async (n) => {
        await saveNote({ ...n, updatedAt: new Date().toISOString() });
        setEdit(null); toast('笔记已自动保存');
      }} />}
      {del && <Confirm title="删除笔记" message="确定删除这篇笔记吗？此操作不可恢复。" danger confirmText="删除"
        onCancel={() => setDel(null)} onConfirm={async () => { await deleteNote(del); setDel(null); toast('已删除'); }} />}
    </div>
  );
}

function NoteEditor({ note, onClose, onSave }: { note: NoteRecord; onClose: () => void; onSave: (n: NoteRecord) => void }) {
  const [n, setN] = useState<NoteRecord>(note);
  const set = (k: keyof NoteRecord, v: unknown) => setN({ ...n, [k]: v } as NoteRecord);
  return (
    <Modal title={n.title ? '编辑笔记' : '新建笔记'} onClose={onClose} footer={<>
      <button className="btn ghost" onClick={onClose}>取消</button>
      <button className="btn primary" onClick={() => { if (!n.title.trim() && !n.content.trim()) { toast('请填写标题或正文'); return; } onSave(n); }}>保存</button>
    </>}>
      <div className="field"><label className="label">标题</label><input className="input" value={n.title} onChange={(e) => set('title', e.target.value)} placeholder="给笔记起个名字" /></div>
      <div className="row" style={{ gap: 10 }}>
        <div className="field grow"><label className="label">类型</label><select className="select" value={n.kind} onChange={(e) => set('kind', e.target.value)}>
          <option value="note">自由笔记</option><option value="thought">学习思考</option><option value="point">知识点笔记</option></select></div>
        <div className="field grow"><label className="label">分类</label><input className="input" value={n.category} onChange={(e) => set('category', e.target.value)} placeholder="如：政策理解" /></div>
      </div>
      <div className="field"><label className="label">正文（支持换行、列表等简单格式）</label>
        <textarea className="textarea" style={{ minHeight: 190 }} value={n.content} onChange={(e) => set('content', e.target.value)} placeholder={'例如：\n一、政策要点\n· 职业教育是与普通教育具有同等重要地位的教育类型\n二、我的理解\n……'} /></div>
      <div className="field"><label className="label">标签（逗号分隔）</label><input className="input" value={n.tags.join(', ')} onChange={(e) => set('tags', e.target.value.split(/[,，]/).map((x) => x.trim()).filter(Boolean))} /></div>
      <div className="field"><label className="label">关联资料 ID（可选）</label><input className="input" value={n.linkedId} onChange={(e) => set('linkedId', e.target.value)} placeholder="政策 ID / 题目 ID / 人物 ID" /></div>
      <label className="row small" style={{ gap: 8 }}><input type="checkbox" checked={n.favorite} onChange={(e) => set('favorite', e.target.checked)} />收藏这篇笔记</label>
      <div className="tiny muted mt12">创建于 {dateTimeLabel(n.createdAt)} · 今日 {todayKey()}</div>
    </Modal>
  );
}
