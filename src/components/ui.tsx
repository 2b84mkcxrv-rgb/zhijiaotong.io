import { useEffect, useState, type ReactNode } from 'react';
import { Inbox, X, ChevronRight } from 'lucide-react';

/* ---------- Toast ---------- */
let toastHandler: ((m: string) => void) | null = null;
export function toast(msg: string) {
  if (toastHandler) toastHandler(msg);
  else console.log('[toast]', msg);
}
export function ToastHost() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    toastHandler = (m: string) => {
      setMsg(m);
      window.clearTimeout((window as unknown as { __zjtToast?: number }).__zjtToast);
      (window as unknown as { __zjtToast?: number }).__zjtToast = window.setTimeout(() => setMsg(''), 2200);
    };
    return () => { toastHandler = null; };
  }, []);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

/* ---------- 通用小组件 ---------- */
export function SectionTitle({ title, more, onMore }: { title: string; more?: string; onMore?: () => void }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {more && <button className="more" onClick={onMore}>{more}<ChevronRight size={14} /></button>}
    </div>
  );
}
export function Empty({ text = '暂无数据', hint }: { text?: string; hint?: string }) {
  return (
    <div className="empty">
      <Inbox size={38} strokeWidth={1.4} />
      <div>{text}</div>
      {hint && <div className="small mt8" style={{ color: 'var(--muted)' }}>{hint}</div>}
    </div>
  );
}
export function ProgressBar({ value }: { value: number }) {
  return <div className="progress"><div style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}
export function Tag({ children, color = '' }: { children: ReactNode; color?: string }) {
  return <span className={`tag ${color}`}>{children}</span>;
}
export function Modal({ title, children, onClose, footer }: {
  title: string; children: ReactNode; onClose: () => void; footer?: ReactNode;
}) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', fn);
    return () => document.removeEventListener('keydown', fn);
  }, [onClose]);
  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><span>{title}</span><button className="icon-btn" onClick={onClose} aria-label="关闭"><X size={18} /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
export function Confirm({ title, message, onConfirm, onCancel, confirmText = '确定', danger = false }: {
  title: string; message: string; onConfirm: () => void; onCancel: () => void;
  confirmText?: string; danger?: boolean;
}) {
  return (
    <Modal title={title} onClose={onCancel} footer={<>
      <button className="btn ghost" onClick={onCancel}>取消</button>
      <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm}>{confirmText}</button>
    </>}>
      <p style={{ lineHeight: 1.8, color: 'var(--text-2)' }}>{message}</p>
    </Modal>
  );
}
export function Highlight({ text, keyword }: { text: string; keyword: string }) {
  if (!keyword.trim()) return <>{text}</>;
  const k = keyword.trim();
  const parts: ReactNode[] = [];
  let i = 0;
  const lower = text.toLowerCase(), kl = k.toLowerCase();
  let pos = lower.indexOf(kl);
  while (pos >= 0) {
    if (pos > i) parts.push(text.slice(i, pos));
    parts.push(<span className="hl" key={pos}>{text.slice(pos, pos + k.length)}</span>);
    i = pos + k.length;
    pos = lower.indexOf(kl, i);
  }
  parts.push(text.slice(i));
  return <>{parts}</>;
}
