import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * 将以当前配置文件为基准的相对路径解析为本地绝对路径。
 * 使用 file: URL 而非 node:path，既兼容 Windows 盘符（去掉前导斜杠），
 * 又不需要额外安装 @types/node 即可通过 tsc 类型检查。
 */
function resolveFromConfigDir(relativePath: string): string {
  return decodeURIComponent(new URL(relativePath, import.meta.url).pathname).replace(
    /^\/([A-Za-z]:)/,
    '$1',
  );
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': resolveFromConfigDir('./src'),
    },
  },
  worker: {
    format: 'es',
  },
});
