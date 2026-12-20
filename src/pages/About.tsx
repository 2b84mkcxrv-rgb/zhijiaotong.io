import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Database, Github, BookOpen, FileJson, Layers3 } from 'lucide-react';
import { useData, useLocal } from '../hooks/useAppData';
import { Tag } from '../components/ui';

export default function About() {
  const nav = useNavigate();
  const { manifest, data, warnings } = useData();
  const local = useLocal();
  return (
    <div className="page wide">
      <div className="row mb12" style={{ gap: 8 }}><button className="icon-btn" onClick={() => nav(-1)}><ArrowLeft size={19} /></button><b>关于网站</b></div>
      <div className="hero">
        <div className="row" style={{ gap: 12 }}><span className="brand-mark" style={{ width: 42, height: 42, background: 'rgba(255,255,255,.24)' }}>职</span>
          <div><h1 style={{ fontSize: 19 }}>职教通</h1><div className="hero-sub">职业教育考试刷题与备考学习平台</div></div></div>
        <div className="hero-sub mt12" style={{ lineHeight: 1.8 }}>面向职业教育相关考试、职业院校教师招聘与教师资格备考人群。纯前端静态网站，可部署在 GitHub Pages，无需后端、无需登录、无需付费服务。</div>
      </div>

      <div className="card mt12">
        <div className="bold mb8"><Layers3 size={16} style={{ verticalAlign: -3, marginRight: 5 }} />当前数据</div>
        <div className="row wrap" style={{ gap: 6 }}>
          <Tag color="orange">数据版本 {manifest?.dataVersion || '—'}</Tag>
          <Tag>数据集 {manifest?.sources.length || 0}</Tag>
          <Tag color="blue">题目 {data.questions.length}</Tag>
          <Tag>政策 {data.policies.length}</Tag>
          <Tag>理论 {data.theory.length}</Tag>
          <Tag>人物 {data.people.length}</Tag>
          <Tag>时政 {data.current_affairs.length}</Tag>
          <Tag>讲话 {data.speeches.length}</Tag>
          <Tag>考点 {data.knowledge.length}</Tag>
          <Tag color={warnings.length ? 'red' : 'green'}>校验提示 {warnings.length}</Tag>
        </div>
        <div className="small muted mt12">本地记录：{local.answers.length} 条答题 · {local.exams.length} 场考试 · {local.notes.length} 篇笔记</div>
      </div>

      <div className="card">
        <div className="bold mb8"><FileJson size={16} style={{ verticalAlign: -3, marginRight: 5 }} />技术架构</div>
        {[
          'React + TypeScript + Vite 构建的纯前端静态网站，HashRouter 保证刷新不出现 404',
          '公共题库与资料以独立 JSON 文件管理，由 public/data/manifest.json 统一登记，网页启动后按需加载',
          '个人数据使用浏览器 IndexedDB 保存，少量简单设置可用 localStorage',
          '无注册登录、无后端服务器、无云数据库、无付费 API、无第三方用户追踪',
          'PWA Service Worker 缓存已加载页面与资料，支持添加到手机主屏幕与离线续用',
          'GitHub Actions 自动构建并发布到 GitHub Pages',
        ].map((t, i) => <div className="row small mb12" key={i} style={{ gap: 8, alignItems: 'flex-start' }}><span className="badge-dot" style={{ marginTop: 8 }} /><span style={{ lineHeight: 1.75 }}>{t}</span></div>)}
      </div>

      <div className="card">
        <div className="bold mb8"><ShieldCheck size={16} style={{ verticalAlign: -3, marginRight: 5 }} />隐私与数据说明</div>
        <p className="small" style={{ lineHeight: 1.9, color: 'var(--text-2)' }}>
          个人答题记录、错题、收藏、考试、笔记、学习计划、批注、阅读进度等全部保存在您自己的浏览器本地，不同浏览器、不同设备之间默认不共享，也不会上传到 GitHub 或任何云服务器。
          清理浏览器数据可能导致本地数据丢失，请定期在「我的 → 数据备份与恢复」导出 JSON 备份。
        </p>
      </div>

      <div className="card">
        <div className="bold mb8"><BookOpen size={16} style={{ verticalAlign: -3, marginRight: 5 }} />资料准确性原则</div>
        <p className="small" style={{ lineHeight: 1.9, color: 'var(--text-2)' }}>
          题目与政策资料依据官方公开文件与通行教材知识整理，每条记录均标注出处、发布时间与核实状态。尚未收录本地原文的文件明确标记"原文待补充（待核实）"，不提供推测或伪造的原文；政策有效性、修订与废止状态单独记录，不凭发布时间判断。
        </p>
      </div>

      <div className="card tight" style={{ background: 'var(--blue-soft)' }}>
        <div className="row small" style={{ gap: 8 }}><Github size={16} color="var(--blue)" />项目源码与部署配置见仓库 README.md、DEPLOY.md 与 .github/workflows/deploy.yml。</div>
      </div>
      <div className="card tight"><div className="row small" style={{ gap: 8 }}><Database size={15} color="var(--green)" />本地数据库：zhijiaotong（IndexedDB v1）</div></div>
    </div>
  );
}
