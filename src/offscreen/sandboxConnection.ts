import PostMessageStream from 'post-message-stream';
import nodeify from '@shared/utils/nodeify';
import createAsyncRPCClient from '@shared/utils/createAsyncRPCClient';
import createMetaRPCHandler from '@shared/utils/createMetaRPCHandler';
import { setupMultiplex } from '@shared/utils/stream-utils';
import type { CryptoCompartmentApi } from '@background/ses/cryptoTypes';

function bindApi(api: Record<string, (...args: any[]) => any>) {
  return Object.fromEntries(
    Object.entries(api).map(([method, fn]) => [method, nodeify(fn, null)]),
  );
}

export type SandboxIframeConnection = CryptoCompartmentApi;

export type SandboxHostConnection = {
  iframeConnection: SandboxIframeConnection;
  destroy: () => void;
};

export function setupSandboxHostConnection(
  iframe: HTMLIFrameElement,
  apiForHost: Record<string, (...args: any[]) => any>,
): SandboxHostConnection {
  const postMessageStream = new PostMessageStream({
    name: 'offscreen-sandbox-host',
    target: 'offscreen-sandbox',
    targetWindow: iframe.contentWindow,
  });

  const mux = setupMultiplex(postMessageStream);

  const hostApiStream = mux.createStream('host-api');
  hostApiStream.on('data', createMetaRPCHandler(bindApi(apiForHost), hostApiStream));

  const sandboxApiStream = mux.createStream('sandbox-api');
  const iframeConnection: SandboxIframeConnection = createAsyncRPCClient(sandboxApiStream);

  return {
    iframeConnection,
    destroy() {
      postMessageStream.destroy();
    },
  };
}
