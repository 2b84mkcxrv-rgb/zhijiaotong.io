# GitHub Pages 部署说明（职教通）

本站为纯前端静态站，使用 **GitHub Actions 构建 + GitHub Pages 免费托管**，不需要域名、服务器、云数据库或 WorkBuddy 运行环境。

---

## 一、准备 GitHub 仓库

**当前项目已完成本地 Git 初始化与首次提交**（分支 `main`，提交 `0cdf6a9`），并已预设远程仓库 `https://github.com/2b84mkcxrv-rgb/zhijiaotong.git`。因此只剩两步：

1. 在 GitHub 网页上新建**公开**仓库，名称填 `zhijiaotong`，**不要**勾选 README / .gitignore / license 初始化（避免冲突）。若你的账号不是 `2b84mkcxrv-rgb` 或想换仓库名，先改远程地址：
   ```bash
   git remote set-url origin https://github.com/<你的用户名>/<仓库名>.git
   ```
2. 在项目目录执行推送：
   ```bash
   git push -u origin main
   ```

> 若使用 SSH：`git remote set-url origin git@github.com:<你的用户名>/zhijiaotong.git`。
> GitHub 自 2021 年起不再接受账号密码推送 HTTPS，需使用 **Personal Access Token (classic, repo 权限)** 或 SSH Key；推送时凭据由 Windows 凭据管理器 / Git Credential Manager 保存。
>
> 说明：本机环境未安装 `gh`、未配置 GitHub 推送凭据，当前已授权的 GitHub 连接器也没有「创建仓库」权限（返回 403），因此自动建仓/推送这一步需要你本人完成；代码本身已完整提交、随时可推。

3. 推送后打开仓库 **Settings → Pages**，把 **Build and deployment → Source** 选为 **GitHub Actions**。
4. 打开 **Actions** 页签，等待 `Deploy to GitHub Pages` 工作流完成（首次约 1–3 分钟）。
5. 访问 `https://<你的用户名>.github.io/<仓库名>/`（注意末尾斜杠），手机与电脑浏览器均可直接使用。

之后每次 `git push` 到 `main`，或手动在 Actions 里点 `Run workflow`（`workflow_dispatch`），都会自动重新构建部署。

---

## 二、工作流做了什么

`.github/workflows/deploy.yml`：

| 步骤 | 内容 |
| --- | --- |
| Checkout / Setup Node | `actions/checkout@v4`、`actions/setup-node@v4`（Node 20，npm 缓存） |
| `npm ci` | 按 `package-lock.json` 安装依赖 |
| `npm run validate:data` | 部署前校验全部公共 JSON、关联关系与原文文件，数据不合法直接失败 |
| `npm run build` | `tsc -b && vite build`，环境变量 `VITE_BASE: /${{ github.event.repository.name }}/` |
| `configure-pages@v5` / `upload-pages-artifact@v3` | 上传 `dist` 产物 |
| `deploy-pages@v4` | 发布到 Pages 环境 |

`permissions` 为 `contents: read`、`pages: write`、`id-token: write`，`concurrency` 组为 `pages`。

---

## 三、路径与刷新为什么不会 404

- `vite.config.ts`：`base: process.env.VITE_BASE || './'`。本地与自定义子目录用相对路径 `./`，CI 用 `/<仓库名>/`。
- 路由使用 `HashRouter`，URL 形如 `https://<用户名>.github.io/<仓库名>/#/study/policy/POLICY-001`，服务器只请求根路径，天然不会因前端路由 404。
- 额外兜底 `public/404.html`：把原路径写入 `sessionStorage` 后跳回站点根，`index.html` 内联脚本还原 hash 路由。
- `dataService.ts` 的 `dataUrl()` / `docUrl()` 以 `import.meta.env.BASE_URL` 为基准解析，因此 JSON、HTML、PDF 在根路径和 `/<仓库名>/` 子路径下都能正确加载。
- `scripts/smoke-test.mjs` 同时验证根路径与 `/zhijiaotong` 子路径下 31 个资源可访问、刷新不 404。

---

## 四、本地验证部署产物

```bash
npm ci
npm test            # 类型检查 / 数据校验 / 逻辑测试 / 构建 / HTTP 冒烟（含子路径）
npm run preview     # 本地预览 dist
```

如需按 Pages 子路径 base 本地构建：

```bash
VITE_BASE=/zhijiaotong/ npm run build
```

---

## 五、更新题库 / 政策资料后如何上线

1. 按 [README.md](README.md#四持续增加题库与政策资料最重要的用法) 修改 `public/data/**` 与 `public/documents/policies/**`；
2. `npm run validate:data && npm test`；
3. `git add . && git commit -m "data: 新增/修订题库与政策资料" && git push`；
4. Actions 自动部署，用户刷新即可看到新资料。

**用户个人学习数据不会因此被清除**：公共数据与 IndexedDB 个人数据完全分离，站点更新只替换静态文件。

---

## 六、PWA 与离线说明

- `public/manifest.webmanifest` + 图标支持「添加到主屏」；`public/sw.js` 对导航用 network-first、静态资源与原文用 cache-first、JSON 用 network-first 并带缓存兜底；不缓存跨域请求，不接触用户个人数据。
- 已加载/已缓存的页面与资料可离线续用；**不承诺首次打开完全离线**，也**不承诺所有 PDF 自动离线**。新政策、新题库需要联网获取；本地学习记录本身不依赖联网。
- Service Worker 仅在 `https:` 或 `localhost` 下注册，Pages 的 HTTPS 环境满足要求。

---

## 七、常见问题

| 现象 | 处理 |
| --- | --- |
| 页面空白、控制台提示 `manifest.json 加载失败` | 检查仓库 Settings → Pages 是否为 GitHub Actions；检查 Actions 构建日志；确认 `VITE_BASE` 与仓库名一致（大小写敏感） |
| 部署成功但链接 404 | 访问地址需带仓库名与末尾 `/`；等待 Pages 环境首次配置完成 |
| Actions 中 `npm ci` 失败 | 提交 `package-lock.json`；不要忽略它 |
| 本机 Windows 构建报 Rollup 原生模块被策略拦截 | `package.json` 已用 `overrides` 指向 `@rollup/wasm-node`，`npm ci` 即可 |
| 手机端样式异常 | 确认 `index.html` 的 viewport meta 未被改动，且浏览器已刷新掉旧 Service Worker 缓存 |
| 新题库没出现 | 检查 manifest 的 `enabled`、`path`、`count`，并跑 `npm run validate:data` |
