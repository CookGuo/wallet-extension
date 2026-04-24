export const cryptoCompartmentSource = `
  harden({
    generateMnemonic(strength = 128) {
      return bip39.generateMnemonic(wordlist, strength);
    },

    deriveHdAccount(mnemonic, index, accountName) {
      if (!bip39.validateMnemonic(mnemonic, wordlist)) {
        throw new Error('Invalid mnemonic');
      }

      const seed = bip39.mnemonicToSeedSync(mnemonic);
      const hdKey = HDKey.fromMasterSeed(seed);
      const path = \`\${HD_PATH_BASE}/\${index}\`;
      const child = hdKey.derive(path);

      if (!child.privateKey) {
        throw new Error('Cannot derive key');
      }

      const privateKey = ethers.hexlify(child.privateKey);
      const wallet = new ethers.Wallet(privateKey);

      return harden({
        account: {
          address: wallet.address,
          index,
          name: accountName ?? \`Account \${index + 1}\`,
          type: 'hd',
          hdPath: path,
        },
        privateKey,
      });
    },

    importPrivateKey(privateKey, accountIndex, accountName) {
      const normalized = privateKey.startsWith('0x') ? privateKey : \`0x\${privateKey}\`;
      const wallet = new ethers.Wallet(normalized);

      return harden({
        account: {
          address: wallet.address,
          index: accountIndex,
          name: accountName ?? \`Imported \${accountIndex + 1}\`,
          type: 'imported',
        },
        privateKey: normalized,
      });
    },
  })
`;
