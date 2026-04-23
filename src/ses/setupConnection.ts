import PostMessageStream from 'post-message-stream';
import nodeify from '@shared/utils/nodeify';
import createAsyncRPCClient from '@shared/utils/createAsyncRPCClient';
import createMetaRPCHandler from '@shared/utils/createMetaRPCHandler';
import { setupMultiplex } from '@shared/utils/stream-utils';
import { setBgConnection, setUiConnection } from './runtime';

function bindApi(api: Record<string, (...args: any[]) => any>) {
  return Object.fromEntries(
    Object.entries(api).map(([method, fn]) => [method, nodeify(fn, null)]),
  );
}

export function setupConnection(apiForParent: Record<string, (...args: any[]) => any>) {
  const postMessageStream = new PostMessageStream({
    name: 'ui-ses',
    target: 'ui-ses-iframe',
    targetWindow: window.parent,
  });

  const mux = setupMultiplex(postMessageStream);

  const uiHostStream = mux.createStream('ui-host');
  setUiConnection(createAsyncRPCClient(uiHostStream));

  const bgHostStream = mux.createStream('bg-host');
  setBgConnection(createAsyncRPCClient(bgHostStream));

  const iframeHostStream = mux.createStream('iframe-host');
  iframeHostStream.on('data', createMetaRPCHandler(bindApi(apiForParent), iframeHostStream));

  return {
    destroy() {
      postMessageStream.destroy();
    },
  };
}
