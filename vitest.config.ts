import { defineConfig } from 'vitest/config';

/**
 * 与 vite.config.ts 保持一致的路径别名解析（见该文件同名函数）。
 * 默认使用 node 环境，UI 测试文件通过顶部 `@vitest-environment jsdom` 注解切换。
 */
function resolveFromConfigDir(relativePath: string): string {
  return decodeURIComponent(new URL(relativePath, import.meta.url).pathname).replace(
    /^\/([A-Za-z]:)/,
    '$1',
  );
}

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
  resolve: {
    alias: {
      '@': resolveFromConfigDir('./src'),
    },
  },
});
