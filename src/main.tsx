import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// PWA Service Worker：仅在 https 或 localhost 下注册
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    const url = new URL('sw.js', import.meta.env.BASE_URL || './').href;
    navigator.serviceWorker.register(url).catch(() => { /* 离线能力不可用时不影响正常使用 */ });
  });
}
