import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import { PortStream } from '../shared/utils/PortStream';
import { WindowPostMessageStream } from '../shared/utils/WindowPostMessageStream';
import { MUX_PROVIDER_CHANNEL, MUX_CONTROL_CHANNEL, PORT_NAME_CONTENT } from '../shared/constants';

// Inject inpage script into the page
function injectScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('inpage.js');
  (document.head ?? document.documentElement).appendChild(script);
  script.onload = () => script.remove();
}

injectScript();

// ── Page-side mux (communicates with inpage via postMessage stream) ──────────
const pageStream = new WindowPostMessageStream('content', 'inpage');
const pageMux = new ObjectMultiplex();
pump(pageMux, pageStream, pageMux, (err) => {
  if (err) console.warn('[EVM Wallet] page stream error:', err.message);
});

const pageProviderStream = pageMux.createStream(MUX_PROVIDER_CHANNEL);
const pageControlStream  = pageMux.createStream(MUX_CONTROL_CHANNEL);

// ── Background-side mux (communicates with background via chrome port) ───────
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
    // Reconnect after a short delay when the SW restarts
    setTimeout(connectToBackground, 1000);
  });

  bgProviderStream = bgMux.createStream(MUX_PROVIDER_CHANNEL);
  bgControlStream  = bgMux.createStream(MUX_CONTROL_CHANNEL);

  // Pipe provider channel: page ↔ background (bidirectional)
  pump(pageProviderStream, bgProviderStream, pageProviderStream, (err) => {
    if (err) console.warn('[EVM Wallet] provider pipe error:', err?.message);
  });

  // Pipe control channel: background → page (events only, one-way)
  bgControlStream.on('data', (data: unknown) => {
    pageControlStream.write(data);
  });
}

connectToBackground();
