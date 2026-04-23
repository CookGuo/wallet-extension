/**
 * After each successful compilation in dev mode, writes dist/hot-reload.json
 * with a new timestamp. The background service worker polls this file and
 * calls chrome.runtime.reload() when the timestamp changes.
 */
class HotReloadPlugin {
  apply(compiler) {
    compiler.hooks.afterEmit.tap('HotReloadPlugin', (compilation) => {
      if (compilation.errors.length > 0) return;
      const fs = require('fs');
      const path = require('path');
      const file = path.join(compiler.outputPath, 'hot-reload.json');
      fs.writeFileSync(file, JSON.stringify({ t: Date.now() }));
    });
  }
}

module.exports = HotReloadPlugin;
