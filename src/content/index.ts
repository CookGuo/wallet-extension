import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import { PortStream } from '../shared/utils/PortStream';
import { WindowPostMessageStream } from '../shared/utils/WindowPostMessageStream';
import { MUX_PROVIDER_CHANNEL, MUX_CONTROL_CHANNEL, PORT_NAME_CONTENT } from '../shared/constants';

// 将 inpage 脚本注入到页面中
function injectScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('inpage.js');
  (document.head ?? document.documentElement).appendChild(script);
  script.onload = () => script.remove();
}

injectScript();

// ── 页面侧多路复用器（通过 postMessage 与 inpage 通信） ──────────
const pageStream = new WindowPostMessageStream('content', 'inpage');
const pageMux = new ObjectMultiplex();
pump(pageMux, pageStream, pageMux, (err) => {
  if (err) console.warn('[EVM Wallet] page stream error:', err.message);
});

const pageProviderStream = pageMux.createStream(MUX_PROVIDER_CHANNEL);
const pageControlStream  = pageMux.createStream(MUX_CONTROL_CHANNEL);

// ── 后台侧多路复用器（通过 chrome port 与后台通信） ───────
let bgMux: InstanceType<typeof ObjectMultiplex> | null = null;
let bgProviderStream: ReturnType<InstanceType<typeof ObjectMultiplex>['createStream']> | null = null;
let bgControlStream:  ReturnType<InstanceType<typeof ObjectMultiplex>['createStream']> | null = null;

function connectToBackground() {
  if (!chrome?.runtime?.connect) return;

  const port = chrome.runtime.connect({ name: PORT_NAME_CONTENT });
  const portStream = new PortStream(port);

  bgMux = new ObjectMultiplex();
  pump(bgMux, portStream, bgMux, (err) => {
    if (err) console.warn('[EVM Wallet] bg stream error:', err.message);
    // 当 service worker 重启后，延迟一会儿再重连
    setTimeout(connectToBackground, 1000);
  });

  bgProviderStream = bgMux.createStream(MUX_PROVIDER_CHANNEL);
  bgControlStream  = bgMux.createStream(MUX_CONTROL_CHANNEL);

  // 连接 provider 通道：页面 ↔ 后台（双向）
  pump(pageProviderStream, bgProviderStream, pageProviderStream, (err) => {
    if (err) console.warn('[EVM Wallet] provider pipe error:', err?.message);
  });

  // 连接 control 通道：后台 → 页面（仅事件，单向）
  bgControlStream.on('data', (data: unknown) => {
    pageControlStream.write(data);
  });
}

connectToBackground();
