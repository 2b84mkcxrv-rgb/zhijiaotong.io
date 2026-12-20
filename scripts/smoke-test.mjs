/* 构建产物 HTTP 冒烟测试：启动本地静态服务器，模拟 GitHub Pages 根路径与子路径部署 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PREFIX = '/zhijiaotong'; // 模拟 GitHub Pages 项目站点
const MIME = { '.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };
let passed = 0, failed = 0;
const checked = [];

function server(prefix = '') {
  return http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (prefix) {
      if (!p.startsWith(prefix)) { res.writeHead(404); res.end('not found'); return; }
      p = p.slice(prefix.length) || '/';
    }
    if (p === '/') p = '/index.html';
    const file = path.join(DIST, p);
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain' }); res.end('404'); return;
    }
    const buf = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': (MIME[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8',
      'content-length': buf.length });
    res.end(buf);
  });
}
async function listen(srv) {
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(srv.address().port)));
}
async function get(port, p, label) {
  const r = await fetch(`http://127.0.0.1:${port}${p}`);
  const ok = r.status === 200;
  if (ok) passed++; else { failed++; console.error(`  ✗ ${label || p} -> HTTP ${r.status}`); }
  return { ok, res: r, text: ok ? await r.text() : '' };
}
function expect(label, cond) {
  if (cond) { passed++; } else { failed++; console.error(`  ✗ ${label}`); }
}

const rootSrv = server();
const subSrv = server(PREFIX);
const rootPort = await listen(rootSrv);
const subPort = await listen(subSrv);
console.log('=== 构建产物 HTTP 冒烟测试 ===');

try {
  const idx = await get(rootPort, '/index.html', '首页 index.html');
  expect('首页包含 <div id="root">', idx.text.includes('id="root"'));
  expect('首页标题为职教通', idx.text.includes('职教通'));
  const assets = [...idx.text.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
  expect('首页引用了构建后的 JS/CSS', assets.length >= 2);
  for (const a of assets) { checked.push(a); await get(rootPort, '/' + a.replace(/^\.\//, ''), `资源 ${a}`); }

  const mf = await get(rootPort, '/data/manifest.json', 'manifest.json');
  const manifest = mf.ok ? JSON.parse(mf.text) : null;
  expect('manifest 结构合法', manifest && Array.isArray(manifest.sources) && Array.isArray(manifest.categories));
  if (manifest) {
    console.log(`  manifest: ${manifest.sources.length} 个数据集 / ${manifest.categories.length} 个分类 / v${manifest.dataVersion}`);
    for (const s of manifest.sources) {
      const r = await get(rootPort, `/data/${s.path}`, `数据 ${s.path}`);
      if (r.ok) {
        try {
          const arr = JSON.parse(r.text);
          expect(`${s.path} 为数组且数量 ${s.count}`, Array.isArray(arr) && arr.length === s.count);
          checked.push('/data/' + s.path);
        } catch { expect(`${s.path} JSON 合法`, false); }
      }
    }
  }
  // 政策文件与原文
  for (const [f, kind] of [['policies/national_policies.json', 'policies'], ['policies/laws.json', 'policies']]) {
    const r = await get(rootPort, `/data/${f}`, `${f} 二次读取`);
    if (!r.ok) continue;
    for (const p of JSON.parse(r.text)) {
      for (const doc of [p.originalFile, p.originalHtml].filter(Boolean)) {
        const d = await get(rootPort, '/' + doc, `原文 ${doc}`);
        if (d.ok && doc.endsWith('.pdf')) {
          const buf = Buffer.from(await (await fetch(`http://127.0.0.1:${rootPort}/${doc}`)).arrayBuffer());
          expect(`${doc} 是有效 PDF`, buf.subarray(0, 4).toString() === '%PDF');
        }
      }
    }
  }
  for (const p of ['/sw.js', '/manifest.webmanifest', '/favicon.svg', '/icon-192.svg', '/icon-512.svg', '/404.html']) {
    await get(rootPort, p, `PWA ${p}`);
  }
  const sw = await get(rootPort, '/sw.js', 'sw.js 内容');
  expect('Service Worker 含缓存策略', sw.text.includes('caches.open') && sw.text.includes('fetch'));

  // 模拟 GitHub Pages 子路径部署（VITE_BASE=/<repo>/）
  const sIdx = await get(subPort, `${PREFIX}/index.html`, `${PREFIX}/index.html`);
  expect('子路径首页包含 root 节点', sIdx.text.includes('id="root"'));
  const sAssets = [...sIdx.text.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
  for (const a of sAssets) await get(subPort, `${PREFIX}/` + a.replace(/^\.\//, ''), `子路径资源 ${a}`);
  const sMf = await get(subPort, `${PREFIX}/data/manifest.json`, `${PREFIX}/data/manifest.json`);
  expect('子路径 manifest 可读取', sMf.text.includes('职教通'));
  await get(subPort, `${PREFIX}/data/questions/vocational_law.json`, '子路径题库 JSON');
  await get(subPort, `${PREFIX}/sw.js`, '子路径 sw.js');
  // HashRouter：hash 不发送到服务器，刷新始终请求 index.html
  const hashPage = await get(rootPort, '/index.html', '刷新带 hash 的页面（hash 不进入 HTTP 请求）');
  expect('刷新不产生 404', hashPage.ok);

  console.log(`\n检查资源 ${checked.length} 个（JSON / 原文 / 资产），断言 ${passed} 项通过，${failed} 项失败`);
  if (failed) process.exit(1);
  console.log('✓ 全部通过：根路径与 GitHub Pages 子路径均可正常访问');
} finally {
  rootSrv.close(); subSrv.close();
}
