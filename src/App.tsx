import { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import { ToastHost } from './components/ui';
import { loadAll } from './services/dataService';
import { loadLocal } from './services/localService';
import { useData } from './hooks/useAppData';

import Home from './pages/Home';
import Bank from './pages/Bank';
import QuestionList from './pages/QuestionList';
import Practice from './pages/Practice';
import Exam from './pages/Exam';
import ExamRun from './pages/ExamRun';
import ExamReport from './pages/ExamReport';
import Study from './pages/Study';
import PolicyDetail from './pages/PolicyDetail';
import Reader from './pages/Reader';
import ItemDetail from './pages/ItemDetail';
import SearchPage from './pages/Search';
import Profile from './pages/Profile';
import Wrong from './pages/Wrong';
import Favorites from './pages/Favorites';
import Notes from './pages/Notes';
import Plans from './pages/Plans';
import ExamRecords from './pages/ExamRecords';
import Stats from './pages/Stats';
import Backup from './pages/Backup';
import Settings from './pages/Settings';
import About from './pages/About';
import Announcements from './pages/Announcements';
import Quota from './pages/Quota';
import Categories from './pages/Categories';

function Shell() {
  const { loading, loaded, error } = useData();
  useEffect(() => {
    loadAll().catch(() => {});
    loadLocal().catch(() => {});
  }, []);
  if (loading && !loaded) {
    return <div className="loading"><div className="spinner" /><p className="mt12">正在加载题库与资料…</p></div>;
  }
  if (error) {
    return <div className="loading"><p style={{ color: 'var(--red)' }}>数据加载失败：{error}</p>
      <p className="small mt8">请检查网络或 public/data/manifest.json 是否存在，然后重试。</p>
      <button className="btn primary mt12" onClick={() => { void loadAll().catch(() => {}); }}>重新加载</button></div>;
  }
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/bank" element={<Bank />} />
          <Route path="/bank/questions" element={<QuestionList />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/exam" element={<Exam />} />
          <Route path="/exam/run" element={<ExamRun />} />
          <Route path="/exam/report/:id" element={<ExamReport />} />
          <Route path="/study" element={<Study />} />
          <Route path="/study/policy/:id" element={<PolicyDetail />} />
          <Route path="/study/reader/:id" element={<Reader />} />
          <Route path="/study/item/:kind/:id" element={<ItemDetail />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/wrong" element={<Wrong />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/plans" element={<Plans />} />
          <Route path="/records" element={<ExamRecords />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/backup" element={<Backup />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/about" element={<About />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/quota" element={<Quota />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ToastHost />
    </HashRouter>
  );
}

export default function App() {
  return <Shell />;
}
