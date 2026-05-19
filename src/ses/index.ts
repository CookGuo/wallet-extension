import React from 'react';
import { createRoot } from 'react-dom/client';
import type { SesInitialSyncData } from '@shared/types/ses';
import App from './App';
import { createApiForParent } from './apiForParent';
import { initializeSESEnvironment } from './iframeEnvInit';
import { getUiConnection } from './runtime';
import { setupConnection } from './setupConnection';
import { useSesWalletStore } from './store/walletStore';
import '@popup/styles/global.css';

async function bootstrap() {
  // 最小方案：ses.html 直接承载敏感 React 页面。
  // sandbox.html 当前仅作为隐藏运行时预留，不参与这条展示链路。
  initializeSESEnvironment();


  // 处理 UI 调用 iframe 的方法
  const connection = setupConnection(createApiForParent());
  const initialData = await getUiConnection<{
    getInitialSyncData: () => Promise<SesInitialSyncData>;
  }>().getInitialSyncData();

  useSesWalletStore.getState().syncFromParentData(initialData);

  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error('SES root element not found');
  }

  createRoot(rootElement).render(
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(App),
    ),
  );

  window.addEventListener('unload', () => connection.destroy());
}

void bootstrap();
