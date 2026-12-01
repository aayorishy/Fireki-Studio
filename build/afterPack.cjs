const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(context) {
  const appOut = context.appOutDir;
  const resources = path.join(appOut, 'resources');

  // Remove the large Chromium license file and unused Electron default app.
  for (const file of ['LICENSES.chromium.html']) {
    const target = path.join(appOut, file);
    try { if (fs.existsSync(target)) fs.unlinkSync(target); } catch (e) {}
  }
  try {
    const defaultApp = path.join(resources, 'default_app.asar');
    if (fs.existsSync(defaultApp)) fs.unlinkSync(defaultApp);
  } catch (e) {}

  // Keep only Chinese and English UI locales.
  const locales = path.join(appOut, 'locales');
  if (fs.existsSync(locales)) {
    const keep = new Set(['zh-CN.pak', 'en-US.pak']);
    for (const file of fs.readdirSync(locales)) {
      if (!keep.has(file)) {
        try { fs.unlinkSync(path.join(locales, file)); } catch (e) {}
      }
    }
  }
};
