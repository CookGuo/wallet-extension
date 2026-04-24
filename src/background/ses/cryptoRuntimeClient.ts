import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import createAsyncRPCClient from '@shared/utils/createAsyncRPCClient';
import { PortStream } from '@shared/utils/PortStream';
import {
  OFFSCREEN_DOCUMENT_PATH,
  PORT_NAME_SANDBOX_BG,
  MUX_SANDBOX_CONTROLLER_CHANNEL,
} from '@shared/constants';
import type { CryptoCompartmentApi } from './cryptoTypes';

let creatingOffscreen: Promise<void> | null = null;
let clientPromise: Promise<CryptoCompartmentApi> | null = null;

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const serviceWorkerClients = (globalThis as any).clients as {
    matchAll: () => Promise<Array<{ url: string }>>;
  };

  const matchedClients = await serviceWorkerClients.matchAll();
  if (matchedClients.some((client) => client.url === offscreenUrl)) return;

  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen.createDocument({
      url: OFFSCREEN_DOCUMENT_PATH,
      reasons: ['IFRAME_SCRIPTING'],
      justification: 'Host sandbox runtime for SES crypto evaluation',
    }).finally(() => {
      creatingOffscreen = null;
    });
  }

  await creatingOffscreen;
}

async function connectClient(): Promise<CryptoCompartmentApi> {
  await ensureOffscreenDocument();

  const port = chrome.runtime.connect({ name: PORT_NAME_SANDBOX_BG });
  const portStream = new PortStream(port);
  const mux = new ObjectMultiplex();
  pump(mux, portStream, mux);

  port.onDisconnect.addListener(() => {
    clientPromise = null;
  });

  const controllerStream = mux.createStream(MUX_SANDBOX_CONTROLLER_CHANNEL);
  return createAsyncRPCClient<CryptoCompartmentApi>(controllerStream);
}

export async function getCryptoRuntimeClient(): Promise<CryptoCompartmentApi> {
  if (!clientPromise) {
    clientPromise = connectClient().catch((error) => {
      clientPromise = null;
      throw error;
    });
  }

  return clientPromise;
}
