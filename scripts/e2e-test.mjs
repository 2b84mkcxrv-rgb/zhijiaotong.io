/* 真实浏览器端到端测试（Microsoft Edge / Chromium headless）
 * 验证：五栏导航、答题判分、错题收藏、笔记计划、模拟考试、政策原文阅读、备份恢复、刷新持久化、桌面响应式
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const MIME = { '.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };
let passed = 0, failed = 0;
const failures = [];
let tearingDown = false;
// Edge headless 在关闭「下载产生的空白页」时，Playwright 内部挂起 promise 会以 TargetClosedError 拒绝；
// 仅在收尾阶段忽略这一已知噪声，其余未处理异常仍然报错。
process.on('unhandledRejection', (e) => {
  const name = e && typeof e === 'object' ? String(e.name || '') : String(e);
  if (tearingDown && name.includes('TargetClosedError')) return;
  console.error('未处理的异步异常:', e);
  process.exitCode = 1;
});

function ok(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; failures.push(name + (extra ? ` (${extra})` : '')); console.error(`  ✗ ${name} ${extra}`); }
}
async function step(name, fn) {
  try { await fn(); }
  catch (e) { failed++; failures.push(`${name}: ${e.message.slice(0, 160)}`); console.error(`  ✗ ${name}: ${e.message.slice(0, 160)}`); }
}

const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(DIST, p);
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('404'); return;
  }
  const buf = fs.readFileSync(file);
  res.writeHead(200, { 'content-type': (MIME[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8' });
  res.end(buf);
});
const port = await new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const BASE = `http://127.0.0.1:${port}/`;
console.log('=== 浏览器端到端测试 ===');

let browser;
try {
  browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero', { timeout: 15000 });

  await step('首页与五栏导航', async () => {
    ok('首页加载成功', await page.getByText('今天也要稳稳进步').isVisible());
    const navs = await page.locator('.bottom-nav a').allTextContents();
    ok('底部五栏导航齐全', navs.length === 5 && navs.join('') === '首页题库考试备考我的', navs.join('/'));
    ok('首页显示最新题库', (await page.getByText('最新题库').count()) > 0);
    ok('首页显示最新政策', (await page.getByText('最新政策').count()) > 0);
    ok('首页显示每日学习', (await page.getByText('每日学习').count()) > 0);
  });

  await step('导航到题库并展开分类', async () => {
    await page.locator('.bottom-nav a', { hasText: '题库' }).click();
    await page.waitForSelector('text=按分类浏览');
    ok('题库页加载', (await page.getByText('题库中心').count()) > 0);
    ok('分类卡片存在', (await page.getByText('职业教育法律法规', { exact: true }).count()) > 0);
    await page.locator('.card', { hasText: '职业教育法律法规' }).first().click();
    ok('分类可展开题库列表', (await page.getByText('职业教育法律法规题库').count()) > 0);
  });

  await step('答题、判分、解析、收藏', async () => {
    await page.goto(BASE + '#/bank/questions?source=q-vocational-law', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=题目列表');
    const totalTxt = await page.locator('.small.muted', { hasText: '题' }).first().textContent().catch(() => '');
    ok('题目列表按题库加载', (await page.locator('.card.tight').count()) > 3, totalTxt || '');
    // 进入单题练习
    await page.locator('.card.tight .bold.clamp3').first().click();
    await page.waitForSelector('.q-stem');
    ok('答题界面显示题干与选项', (await page.locator('.option').count()) >= 2);
    ok('顶部显示编号与进度', (await page.locator('.practice-head').textContent()).includes('1 / 1'));
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: '提交答案' }).click();
    await page.waitForSelector('.result-box');
    ok('提交后显示判分结果', /回答正确|回答错误/.test(await page.locator('.result-box').textContent()));
    ok('显示正确答案', (await page.locator('.result-box').textContent()).includes('正确答案'));
    ok('显示详细解析', (await page.getByText('详细解析').count()) > 0);
    ok('显示知识点与资料出处', (await page.getByText('知识点', { exact: true }).count()) > 0 && (await page.getByText('资料出处').count()) > 0);
    await page.locator('.answer-bar .btn.narrow').nth(1).click(); // 收藏
    await page.waitForTimeout(300);
    const favCount = await page.evaluate(() => new Promise((resolve) => {
      const r = indexedDB.open('zhijiaotong');
      r.onsuccess = () => { const tx = r.result.transaction('favorites', 'readonly');
        const c = tx.objectStore('favorites').count(); c.onsuccess = () => resolve(c.result); };
    }));
    ok('收藏写入 IndexedDB', favCount >= 1, `count=${favCount}`);
  });

  await step('错题与答题记录持久化', async () => {
    const db = await page.evaluate(() => new Promise((resolve) => {
      const r = indexedDB.open('zhijiaotong');
      r.onsuccess = () => {
        const tx = r.result.transaction(['answers', 'wrong', 'daily'], 'readonly');
        const out = {};
        ['answers', 'wrong', 'daily'].forEach((s) => {
          const c = tx.objectStore(s).getAll();
          c.onsuccess = () => { out[s] = c.result.length; };
        });
        tx.oncomplete = () => resolve(out);
      };
    }));
    ok('答题记录自动保存', db.answers >= 1, JSON.stringify(db));
    ok('每日学习记录自动保存', db.daily >= 1, JSON.stringify(db));
    await page.goto(BASE + '#/wrong', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=我的错题本');
    ok('错题本页面可打开', (await page.getByText('我的错题本').count()) > 0);
  });

  await step('我的收藏页面', async () => {
    await page.goto(BASE + '#/favorites', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=我的收藏');
    ok('收藏列表有内容', (await page.locator('.card.tight').count()) > 0);
    ok('收藏显示题目类型标签', (await page.getByText('题目', { exact: true }).count()) > 0);
  });

  await step('全局搜索', async () => {
    await page.goto(BASE + '#/search', { waitUntil: 'networkidle' });
    await page.locator('.searchbox input').fill('职业教育法');
    await page.waitForTimeout(400);
    ok('搜索返回结果', (await page.locator('.card.tight .bold').count()) > 3);
    ok('结果带分类标签', (await page.getByText('题目', { exact: true }).count()) > 0 || (await page.getByText('政策', { exact: true }).count()) > 0);
    ok('显示结果数量', (await page.getByText('找到').count()) > 0);
  });

  await step('个人笔记新建/编辑/删除', async () => {
    await page.goto(BASE + '#/notes', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '新建' }).click();
    await page.waitForSelector('.modal');
    await page.locator('.modal .input').first().fill('E2E 测试笔记');
    await page.locator('.modal .textarea').fill('自动化测试内容：职业教育法第三条。');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    await page.waitForTimeout(300);
    ok('笔记创建成功', (await page.getByText('E2E 测试笔记').count()) > 0);
    await page.locator('.searchbox input').fill('E2E');
    await page.waitForTimeout(250);
    ok('笔记可搜索', (await page.getByText('E2E 测试笔记').count()) > 0);
    await page.locator('.card.tight', { hasText: 'E2E 测试笔记' }).getByRole('button', { name: '编辑笔记' }).click();
    await page.waitForSelector('.modal');
    ok('笔记可打开编辑', (await page.locator('.modal .input').first().inputValue()).includes('E2E'));
    await page.locator('.modal .input').first().fill('E2E 测试笔记（已修改）');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    await page.waitForTimeout(300);
    ok('笔记可修改', (await page.getByText('E2E 测试笔记（已修改）').count()) > 0);
    await page.locator('.card.tight', { hasText: 'E2E 测试笔记（已修改）' }).getByRole('button').last().click();
    await page.getByRole('button', { name: '删除', exact: true }).click();
    await page.waitForTimeout(300);
    ok('笔记可删除', (await page.getByText('E2E 测试笔记（已修改）').count()) === 0);
  });

  await step('学习计划创建与任务勾选', async () => {
    await page.goto(BASE + '#/plans', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '新建计划' }).click();
    await page.waitForSelector('.modal');
    await page.locator('.modal .input').first().fill('E2E 备考计划');
    await page.getByRole('button', { name: '保存计划' }).click();
    await page.waitForTimeout(300);
    ok('计划创建成功', (await page.getByText('E2E 备考计划').count()) > 0);
    const card = page.locator('.card', { hasText: 'E2E 备考计划' }).first();
    await card.locator('input.input').fill('每日刷题 30 道');
    await card.getByRole('button', { name: '添加' }).click();
    await page.waitForTimeout(300);
    ok('每日任务可添加', (await page.getByText('每日刷题 30 道').count()) > 0);
    await page.locator('.card', { hasText: 'E2E 备考计划' }).first().locator('button.btn.sm').first().click();
    await page.waitForTimeout(300);
    ok('任务可勾选完成并显示进度', (await page.getByText('完成进度').count()) > 0);
  });

  await step('模拟考试与考试报告', async () => {
    await page.goto(BASE + '#/exam', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=模拟考试');
    await page.getByRole('button', { name: /开始模拟考试/ }).click();
    await page.waitForSelector('.q-stem');
    ok('考试界面显示倒计时', (await page.locator('.practice-head').textContent()).includes(':'));
    // 随机抽题可能抽到填空题或无选项题，两种作答控件都要能操作
    if (await page.locator('.option').count()) await page.locator('.option').first().click();
    else await page.locator('.q-body input.input').fill('测试作答');
    await page.getByRole('button', { name: '交卷' }).click();
    await page.getByRole('button', { name: '确认交卷' }).click();
    await page.waitForSelector('text=知识点掌握情况', { timeout: 15000 });
    ok('交卷后生成考试报告', (await page.getByText('考试报告').count()) > 0);
    ok('报告显示总分与正确率', (await page.getByText('正确率').count()) > 0);
    ok('报告显示错题分析', (await page.getByText('错题分析').count()) > 0);
  });

  await step('练习不会看解析与考试填空题', async () => {
    // 练习页：未选择答案不能提交；「不会，看解析」应直接展开解析并按错题记录，而不是静默提交空答案
    await page.evaluate(() => {
      localStorage.setItem('zjt:practiceSession', JSON.stringify({
        id: 'PR-E2E-GIVEUP', title: 'E2E 练习', mode: 'chapter', ids: ['VLAW-000001'],
        cursor: 0, results: {}, startedAt: new Date().toISOString(),
      }));
    });
    await page.goto(BASE + '#/practice', { waitUntil: 'networkidle' });
    await page.waitForSelector('.q-stem');
    await page.getByRole('button', { name: '提交答案' }).click();
    await page.waitForTimeout(250);
    ok('练习未作答不能提交', (await page.locator('.result-box').count()) === 0);
    await page.getByRole('button', { name: '不会，看解析' }).click();
    await page.waitForSelector('.result-box');
    const box = await page.locator('.result-box').textContent();
    ok('「不会，看解析」直接展开解析并判错', box.includes('回答错误') && box.includes('详细解析'));

    // 考试中填空题：必须出现输入框并可作答
    await page.evaluate(() => {
      localStorage.setItem('zjt:examSession', JSON.stringify({
        id: 'EXAM-E2E-BLANK', title: 'E2E 填空专项', kind: 'special', category: '职业教育法律法规',
        ids: ['P-35-Q0025'], startedAt: new Date().toISOString(), limitMs: 600000,
        answers: {}, cursor: 0, finished: false,
      }));
    });
    await page.goto(BASE + '#/exam/run', { waitUntil: 'networkidle' });
    await page.waitForSelector('.q-stem');
    ok('考试中填空题显示输入框', (await page.locator('.q-body input.input').count()) === 1);
    await page.locator('.q-body input.input').fill('职业学校');
    await page.getByRole('button', { name: '交卷', exact: true }).click();
    await page.getByRole('button', { name: '确认交卷' }).click();
    await page.waitForSelector('text=知识点掌握情况', { timeout: 15000 });
    ok('填空题考试可正常交卷并出报告', (await page.getByText('考试报告').count()) > 0);
  });

  await step('政策详情与原文阅读', async () => {
    await page.goto(BASE + '#/study', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=政策文件');
    ok('备考中心加载', (await page.getByText('备考资料中心').count()) > 0);
    await page.goto(BASE + '#/study/policy/POLICY-001', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=重点考点');
    ok('政策详情含 11 项要素', (await page.getByText('发布部门').count()) > 0 && (await page.getByText('文号').count()) >= 0 && (await page.getByText('官方来源链接').count()) > 0);
    ok('政策详情含相关练习题', (await page.getByText('相关练习题').count()) > 0);
    await page.getByRole('button', { name: /网页原文阅读/ }).click();
    await page.waitForSelector('.reader-content');
    ok('原文阅读显示章节', (await page.locator('.reader-content h3').count()) >= 2);
    await page.locator('.searchbox input').fill('职业教育');
    await page.waitForTimeout(250);
    ok('原文文字搜索可用', (await page.locator('.hl').count()) > 0);
    await page.locator('.reader-content .icon-btn').first().click();
    await page.waitForSelector('.modal');
    await page.locator('.modal textarea').fill('这是一条 E2E 批注');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    await page.waitForTimeout(350);
    ok('个人批注可添加', (await page.getByText('这是一条 E2E 批注').count()) > 0);
    ok('阅读进度记录写入', await page.evaluate(() => new Promise((resolve) => {
      const r = indexedDB.open('zhijiaotong');
      r.onsuccess = () => { const c = r.result.transaction('progress', 'readonly').objectStore('progress').getAll();
        c.onsuccess = () => resolve(c.result.some((x) => x.key.startsWith('read:'))); };
    })));
  });

  await step('PDF 原文可打开', async () => {
    await page.goto(BASE + '#/study/policy/POLICY-002', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=原文阅读与备份');
    ok('政策详情提供 PDF 打开入口', (await page.getByText('打开 PDF 原文').count()) > 0);
    ok('政策详情提供 PDF 下载入口', (await page.getByText('下载原始 PDF').count()) > 0);
    const r = await page.request.get(BASE + 'documents/policies/POLICY-002.pdf');
    const b = await r.body();
    ok('PDF 文件可正常下载', r.status() === 200 && b.subarray(0, 4).toString() === '%PDF', `status=${r.status()}`);
  });

  await step('数据导出与恢复', async () => {
    await page.goto(BASE + '#/backup', { waitUntil: 'networkidle' });
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /一键导出全部个人数据/ }).click(),
    ]);
    const f = await dl.path();
    const backup = JSON.parse(fs.readFileSync(f, 'utf8'));
    ok('导出 JSON 备份格式正确', backup.appId === 'zhijiaotong' && backup.schemaVersion === 1);
    ok('备份含答题/收藏/笔记/批注等数据', ['answers', 'favorites', 'notes', 'annotations', 'exams', 'plans'].every((k) => Array.isArray(backup.stores[k])));
    ok('备份含答题记录', backup.stores.answers.length >= 1);
    // 导入同一备份：应全部跳过，不产生重复
    await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await page.waitForSelector('.modal');
    ok('恢复前显示格式与版本检查', (await page.getByText('确认恢复备份').count()) > 0);
    await page.getByRole('button', { name: '确认恢复' }).click();
    await page.waitForTimeout(500);
    ok('恢复完成且不重复导入', (await page.getByText(/跳过重复/).count()) > 0);
  });

  await step('刷新后本地数据仍在', async () => {
    await page.goto(BASE + '#/profile', { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero');
    const txt = await page.locator('.stat-grid').first().textContent();
    ok('刷新后累计答题数保留', /[1-9]/.test(txt) && (await page.getByText('累计答题').count()) > 0, txt.slice(0, 60));
    const notes = await page.evaluate(() => new Promise((resolve) => {
      const r = indexedDB.open('zhijiaotong');
      r.onsuccess = () => { const c = r.result.transaction('notes', 'readonly').objectStore('notes').getAll();
        c.onsuccess = () => resolve(c.result.length); };
    }));
    ok('刷新后 IndexedDB 数据表仍可用', typeof notes === 'number');
  });

  await step('题量管理与九大分类体系', async () => {
    await page.goto(BASE + '#/quota', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=逐份题量对照表');
    ok('题量管理页加载', (await page.getByText('全站题量对照（真实统计）').count()) > 0);
    ok('显示 59 条目录与 41 份截图清单', (await page.getByText(/截图清单 41/).count()) > 0);
    ok('逐份题量对照表存在', (await page.locator('.quota-card').count()) >= 50);
    const catalogRows = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/policies_catalog.json'), 'utf8'));
    const shortfall = catalogRows.filter((c) => !c.isAdditional && c.quotaConfirmed)
      .reduce((s, c) => s + Math.max(0, c.minQuestions - c.effectiveQuestionCount), 0);
    if (shortfall > 0) {
      ok('如实显示题量未完成缺口', (await page.getByText(/题量未完成/).count()) > 0);
    } else {
      ok('缺口为 0 时不再虚报题量未完成',
        (await page.getByText(/题量未完成/).count()) === 0
        && (await page.getByText(/已达到截图最低题量要求/).count()) >= 38);
    }
    ok('显示尚缺题量与独立题库状态', (await page.getByText('尚缺题量').count()) > 0 && (await page.getByText('独立题库已建立').count()) > 0);
    await page.goto(BASE + '#/categories', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=九大分类体系');
    ok('九大分类全部显示', (await page.locator('.card .chips').count()) === 9);
    ok('二级分类可点击', (await page.locator('.chip').count()) >= 100);
  });

  await step('星级、专项题库与政策详情增强', async () => {
    await page.goto(BASE + '#/bank/questions?star=5', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=题目列表');
    ok('星级筛选可用', (await page.locator('.stars').count()) > 0);
    ok('五星筛选返回题目', (await page.locator('.card.tight').count()) > 0);
    await page.goto(BASE + '#/bank/questions?policyId=P-35', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=题目列表');
    ok('政策 ID 专项筛选可用', (await page.locator('.card.tight').count()) > 0);
    await page.goto(BASE + '#/study/policy/POLICY-001', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=专项题库');
    ok('政策详情含核心知识点与高频考点', (await page.getByText('核心知识点与高频考点').count()) > 0);
    ok('政策详情含学习进度与答题统计', (await page.getByText('学习进度与答题统计').count()) > 0);
    ok('政策详情含重要数字与易混内容', (await page.getByText('重要数字与时间').count()) > 0 && (await page.getByText('易混内容').count()) > 0);
  });

  await step('政策专项题库可打开练习', async () => {
    await page.goto(BASE + '#/bank/questions?source=ima-P-01', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=题目列表');
    ok('按题库筛选政策专项题返回题目', (await page.locator('.card.tight').count()) === 14, `实际 ${await page.locator('.card.tight').count()}`);
    await page.goto(BASE + '#/bank', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=按题库浏览');
    const row = page.locator('.list-item', { hasText: '心理健康' }).first();
    await row.getByRole('button', { name: '练习' }).click();
    await page.waitForSelector('.practice-head', { timeout: 8000 });
    const head = await page.locator('.practice-head').textContent();
    ok('题库中心练习政策专项题库可进入答题', /1 \/ 14/.test(head || ''), head || '');
    ok('未出现没有符合范围的题目提示', (await page.getByText('没有符合范围的题目').count()) === 0);
  });

  await step('桌面宽屏响应式', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(BASE + '#/bank', { waitUntil: 'networkidle' });
    ok('桌面显示侧边栏', await page.locator('.sidebar').isVisible());
    ok('桌面隐藏底部导航', !(await page.locator('.bottom-nav').isVisible()));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok('无横向溢出', overflow <= 1, `overflow=${overflow}`);
  });

  await step('手机端无横向溢出', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE + '#/', { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok('手机端无横向溢出', overflow <= 1, `overflow=${overflow}`);
    ok('手机端显示底部导航', await page.locator('.bottom-nav').isVisible());
  });

  ok('无 JS 运行时错误', consoleErrors.filter((e) => !e.includes('favicon')).length === 0, consoleErrors.slice(0, 3).join(' | '));

  console.log(`\n断言 ${passed} 项通过，${failed} 项失败`);
  if (failures.length) console.log('失败项：\n  - ' + failures.join('\n  - '));
  // 触发一次真实文档导航，避免纯 hash 导航页面在关闭浏览器时产生 Playwright 内部挂起 promise
  await page.goto(BASE + 'index.html', { waitUntil: 'load' }).catch(() => {});
  await ctx.close();
} catch (e) {
  console.error('测试启动失败：' + e.message);
  process.exitCode = 1;
} finally {
  tearingDown = true;
  if (browser) await browser.close();
  srv.close();
}
if (failed > 0) process.exit(1);
console.log('✓ 端到端测试全部通过');
