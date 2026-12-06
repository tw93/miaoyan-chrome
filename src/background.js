/**
 * MiaoYan Markdown Viewer — MV3 Service Worker
 *
 * Injects heavy offline bundles (KaTeX, Mermaid, Markmap, Clean Typography)
 * into the content script's isolated world strictly on demand, so ordinary
 * Markdown files render immediately without paying a 3 MB parse cost.
 */

const BUNDLES = {
  katex: ['vendor/katex/katex.min.js', 'vendor/katex/mhchem.min.js'],
  mermaid: ['vendor/miaoyan-theme-config.js', 'vendor/mermaid.min.js'],
  markmap: ['vendor/miaoyan-theme-config.js', 'vendor/d3.min.js', 'vendor/markmap-view.min.js'],
  typography: ['vendor/typography-cleaner.js'],
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;

  if (msg.type === 'LOAD_BUNDLE') {
    const files = BUNDLES[msg.bundle];
    const tabId = sender && sender.tab && sender.tab.id;
    if (!files || typeof tabId !== 'number') {
      sendResponse({ ok: false, error: 'invalid_bundle_or_tab' });
      return false;
    }
    chrome.scripting
      .executeScript({ target: { tabId }, files })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg.type === 'OPEN_EXTENSION_SETTINGS') {
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
