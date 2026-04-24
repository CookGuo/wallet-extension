import * as bip39 from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { HDKey } from '@scure/bip32';
import { ethers } from 'ethers';
import { HD_PATH_BASE } from '@shared/constants';
import type { CryptoCompartmentApi } from '@background/ses/cryptoTypes';
import { cryptoCompartmentSource } from '@background/ses/cryptoCompartmentSource';
import { setupConnection } from './setupConnection';

type SesGlobal = typeof globalThis & {
  harden?: <T>(value: T) => T;
  Compartment?: new (options?: Record<string, unknown>) => {
    evaluate: <T = unknown>(source: string) => T;
  };
};

const sesGlobal = globalThis as SesGlobal;

if (!sesGlobal.Compartment || !sesGlobal.harden) {
  throw new Error('SES runtime is not available in sandbox page');
}

const compartment = new sesGlobal.Compartment({
  globals: sesGlobal.harden({
    bip39,
    wordlist,
    HDKey,
    ethers,
    HD_PATH_BASE,
  }),
  __options__: true,
});

const cryptoApi = compartment.evaluate<CryptoCompartmentApi>(cryptoCompartmentSource);
const connection = setupConnection(cryptoApi);

window.addEventListener('unload', () => connection.destroy());
