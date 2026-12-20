import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base 使用相对路径 './'，配合 HashRouter 可同时满足：
//   本地开发 / GitHub Pages 项目站点 (/<repo>/) / 自定义子目录 / 独立域名
// 也可通过 VITE_BASE 显式覆盖，例如 VITE_BASE=/zhijiaotong/
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  server: {
    host: true,
    port: 5173,
  },
});
