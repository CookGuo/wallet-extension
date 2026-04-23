(function initSesBootstrap() {
  if (typeof lockdown === 'function') {
    lockdown();
    window.__SES_LOCKDOWN_APPLIED__ = true;
    return;
  }

  window.__SES_LOCKDOWN_APPLIED__ = false;
  console.warn('[EVM Wallet] SES runtime not available; lockdown() skipped.');
})();
