import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// 项目 tsconfig 未引入 vite/client 类型，CSS 副作用导入由 Vite 处理，这里局部豁免类型检查。
// @ts-expect-error CSS side-effect import is handled by Vite at build time.
import './styles/neobrutalism.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
