import React, { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createBgApi, createUiApi } from '../ses/apiForUiSes';
import { setupSesHostConnection } from '../ses/setupConnection';
import type { SesHostConnection } from '../ses/setupConnection';

const SAFE_ROUTES = [
  '/create-wallet',
  '/import-wallet',
  '/import-private-key',
  '/export',
];

function isSafeRoute(pathname: string) {
  return SAFE_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export default function IframeRoute() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const connectionRef = useRef<SesHostConnection | null>(null);
  const routeContextRef = useRef({
    pathname: '/',
    search: '',
    hash: '',
  });
  const location = useLocation();
  const navigate = useNavigate();

  const routeContext = useMemo(() => ({
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
  }), [location.pathname, location.search, location.hash]);

  routeContextRef.current = routeContext;

  const uiApi = useMemo(
    () => createUiApi(navigate, () => routeContextRef.current),
    [navigate],
  );
  const bgApi = useMemo(() => createBgApi(), []);
  const uiApiRef = useRef(uiApi);

  uiApiRef.current = uiApi;

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      connectionRef.current?.destroy();
      connectionRef.current = setupSesHostConnection(
        iframe,
        uiApiRef.current,
        bgApi,
      );

      void uiApiRef.current.getInitialSyncData().then((data) => {
        void connectionRef.current?.iframeConnection.syncData(data);
      });
    };

    iframe.addEventListener('load', handleLoad);
    return () => {
      iframe.removeEventListener('load', handleLoad);
      connectionRef.current?.destroy();
      connectionRef.current = null;
    };
  }, [bgApi]);



  // 每次路由变化后，同步最新数据给 iframe
  useEffect(() => {
    if (!connectionRef.current) return;
    void uiApiRef.current.getInitialSyncData()
      .then((data) => {
        return connectionRef.current?.iframeConnection.syncData(data);
      })
      .catch(() => {});
  }, [routeContext]);

  const visible = isSafeRoute(location.pathname);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: visible ? 2000 : -2000,
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <iframe
        ref={iframeRef}
        title="SES Secure Flow"
        src={chrome.runtime.getURL('ses.html')}
        className="h-full w-full border-0"
      />
      {/* 最小方案里 sandbox.html 仅作为隐藏运行时预留，不参与当前业务链路。
      <iframe
        title="SES Sandbox Runtime"
        src={chrome.runtime.getURL('sandbox.html')}
        style={{ display: 'none' }}
      /> */}
    </div>
  );
}
