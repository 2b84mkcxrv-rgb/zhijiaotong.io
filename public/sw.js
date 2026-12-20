/* 职教通 PWA Service Worker
 * 缓存策略：
 *  - 页面导航：network-first，失败回退缓存的 index.html（保证已加载页面可离线打开）
 *  - 静态资源（assets / icons）：cache-first
 *  - 公共数据 JSON：network-first + 缓存兜底（新题库/新政策需联网获取，断网时用已缓存版本）
 *  - 政策原文 HTML/PDF：cache-first（访问过即离线可读，不承诺自动缓存全部 PDF）
 * 不缓存跨域请求；不接触、不上传任何用户个人数据。
 */
const CACHE = 'zhijiaotong-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icon-192.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!isSameOrigin(url)) return;

  const path = url.pathname;
  const isData = path.includes('/data/') && path.endsWith('.json');
  const isDoc = path.includes('/documents/');
  const isAsset = path.includes('/assets/') || path.endsWith('.svg') || path.endsWith('.webmanifest');

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  if (isData) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  if (isAsset || isDoc) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
