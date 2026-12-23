#!/usr/bin/env node
// 把 dist/ 构建产物发布到 AtomGit Pages。
// 用法：
//   node scripts/deploy-atomgit.mjs --user <AtomGit用户名> [--repo zhijiaotong] [--branch main]
//        [--skip-build] [--dry-run]
// 说明：
//   - 默认先执行 `npm run build`，再把 dist/ 内容作为一次独立提交推送到 AtomGit 仓库指定分支；
//   - 该仓库只存放构建后的静态站点（源码仍留在 GitHub），首次需在 AtomGit 仓库设置里开启 Pages；
//   - 推送时若提示登录：用户名填 AtomGit 用户名，密码处填个人访问令牌（PAT）。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

function parseArgs(argv) {
  const out = { user: '', repo: 'zhijiaotong', branch: 'main', build: true, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--user' || a === '-u') out.user = argv[++i] || '';
    else if (a === '--repo' || a === '-r') out.repo = argv[++i] || out.repo;
    else if (a === '--branch' || a === '-b') out.branch = argv[++i] || out.branch;
    else if (a === '--skip-build') out.build = false;
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.status !== 0) {
    const code = r.status === null ? (r.error ? r.error.message : 'unknown') : r.status;
    throw new Error(`命令执行失败（${code}）：${cmd} ${args.join(' ')}`);
  }
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.user) {
  console.log([
    '用法：node scripts/deploy-atomgit.mjs --user <AtomGit用户名> [选项]',
    '',
    '选项：',
    '  --user, -u      AtomGit 用户名（必填）',
    '  --repo, -r      仓库名，默认 zhijiaotong',
    '  --branch, -b    发布分支，默认 main',
    '  --skip-build    跳过 npm run build，直接发布现有 dist/',
    '  --dry-run       只演练（不真正 git push）',
    '',
    '示例：node scripts/deploy-atomgit.mjs --user zhangsan',
  ].join('\n'));
  process.exit(args.help ? 0 : 1);
}

const root = process.cwd();
const distDir = path.join(root, 'dist');
const repoUrl = `https://atomgit.com/${args.user}/${args.repo}.git`;
const siteUrl = `https://${args.user}.atomgit.net/${args.repo}/`;

if (args.build) {
  console.log('▶ 构建站点：npm run build');
  run('npm', ['run', 'build'], { cwd: root, shell: process.platform === 'win32' });
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('✗ 找不到 dist/index.html，请先执行 npm run build 或去掉 --skip-build');
  process.exit(1);
}

// 用独立的临时 Git 目录 + work-tree 指向 dist，不复制、不改动 dist 与项目仓库。
const gitDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zjt-atomgit-'));
const git = (gitArgs) =>
  run(
    'git',
    ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '--git-dir', gitDir, '--work-tree', distDir, ...gitArgs],
    { cwd: root }
  );

try {
  console.log('▶ 准备发布提交（源目录：dist/）');
  git(['init', '-q']);
  git(['symbolic-ref', 'HEAD', `refs/heads/${args.branch}`]);
  git(['add', '-A']);
  git([
    '-c', 'user.name=zhijiaotong-deploy',
    '-c', 'user.email=deploy@users.noreply.github.com',
    'commit', '-q', '-m', `deploy: ${new Date().toISOString().slice(0, 10)} 静态站点构建产物`,
  ]);
  git(['remote', 'add', 'origin', repoUrl]);

  if (args.dryRun) {
    console.log(`▶ [dry-run] 将执行：git push --force origin HEAD:${args.branch} → ${repoUrl}`);
    console.log(`▶ [dry-run] 发布后访问：${siteUrl}`);
  } else {
    console.log(`▶ 推送到 AtomGit：${repoUrl}（分支 ${args.branch}）`);
    console.log('  若提示登录：用户名填 AtomGit 用户名，密码处填个人访问令牌（PAT）。');
    git(['push', '--force', 'origin', `HEAD:${args.branch}`]);

    // 在 *.atomgit.net 能解析的前提下顺手检查线上状态，失败不影响发布结果。
    const probe = spawnSync('curl', ['-s', '-o', '/dev/null', '-m', '12', '-w', '%{http_code}', siteUrl], {
      encoding: 'utf8',
    });
    const code = (probe.stdout || '').trim();
    if (probe.status === 0 && code && code !== '000') {
      console.log(`↳ 线上探测：${siteUrl} 返回 HTTP ${code}`);
    }
  }
  console.log(`✔ 完成。访问地址：${siteUrl}`);
  console.log('  首次使用需在 AtomGit 仓库「设置 → Pages」安装 Pages 应用并开启，分支选 ' + args.branch + '。');
} finally {
  fs.rmSync(gitDir, { recursive: true, force: true });
}
