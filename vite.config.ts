import { defineConfig, transformWithEsbuild } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

// 老 iPad（iPad Air 2 / iPadOS 15.8.5 / Safari 15.6）兼容构建配置：
// - plugin-legacy 额外产出 legacy 包 + polyfill，兼容老版本 iOS Safari；
// - server.host = true 方便局域网内老 iPad 直接访问开发预览。
export default defineConfig({
  // 在本地 HTTP 环境下让 Dexie 用原生 Promise 初始化，不执行可选的摘要探测。
  resolve: { alias: [{ find: /^dexie$/, replacement: 'dexie/dist/dexie.mjs' }] },
  optimizeDeps: { exclude: ['dexie', 'dexie/dist/dexie.mjs'] },
  plugins: [
    {
      name: 'dexie-local-promise',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/dexie/dist/dexie.mjs') && !id.endsWith('/dexie/dist/modern/dexie.mjs')) return;
        return transformWithEsbuild(code, id, {
          loader: 'js',
          target: 'esnext',
          define: { crypto: 'undefined' },
          minifySyntax: true,
        });
      },
    },
    react(),
    legacy({
      targets: ['ios >= 12', 'safari >= 12', 'defaults'],
    }),
  ],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    // legacy 插件需要 terser 压缩 legacy 分块
    minify: 'terser',
    sourcemap: false,
  },
});


