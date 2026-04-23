// 最小方案：sandbox.html 当前只验证 sandbox/runtime 已就绪。
// 后续如果要接入真正的 Compartment、代码字符串求值或更强隔离能力，再从这里扩展。
window.parent.postMessage(
  {
    channel: 'evm-wallet-sandbox',
    type: 'sandbox-ready',
    lockdownApplied: (window as Window & { __SES_LOCKDOWN_APPLIED__?: boolean }).__SES_LOCKDOWN_APPLIED__ === true,
  },
  '*',
);
