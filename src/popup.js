/**
 * MiaoYan Markdown Viewer — Popup Controller
 */
(function () {
  'use strict';

  const DEFAULT_SETTINGS = {
    theme: 'system',
    width: 'normal',
    fontSize: 16,
    showToc: true,
    cjkSpacing: false,
    showFrontmatter: false,
    autoReload: true,
  };

  const hasChromeI18n = typeof chrome !== 'undefined' && chrome.i18n && typeof chrome.i18n.getMessage === 'function';
  const hasChromeStorage = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;

  function localize() {
    if (!hasChromeI18n) return;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = chrome.i18n.getMessage(key);
      if (val) el.textContent = val;
    });
    const uiLang = (chrome.i18n.getUILanguage() || 'en').toLowerCase();
    const appLink = document.getElementById('app-link');
    if (appLink && uiLang.startsWith('zh')) {
      appLink.href = 'https://miaoyan.app/zh/';
    }
  }

  function applyPopupTheme(theme) {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    document.documentElement.classList.toggle('darkmode', isDark);
  }

  let state = { ...DEFAULT_SETTINGS };

  const fontVal = document.getElementById('font-val');
  const optToc = document.getElementById('opt-toc');
  const optCjk = document.getElementById('opt-cjk');
  const optFm = document.getElementById('opt-fm');
  const optReload = document.getElementById('opt-reload');
  const notice = document.getElementById('file-notice');
  const openSettingsBtn = document.getElementById('open-settings-btn');

  function syncUI() {
    applyPopupTheme(state.theme);
    document.querySelectorAll('.seg[data-setting]').forEach((group) => {
      const key = group.getAttribute('data-setting');
      group.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.getAttribute('data-value') === state[key]);
      });
    });
    fontVal.textContent = `${state.fontSize}px`;
    optToc.checked = Boolean(state.showToc);
    optCjk.checked = Boolean(state.cjkSpacing);
    optFm.checked = Boolean(state.showFrontmatter);
    optReload.checked = Boolean(state.autoReload);
  }

  function save(patch) {
    state = { ...state, ...patch };
    syncUI();
    if (hasChromeStorage) {
      try {
        chrome.storage.sync.set(patch);
      } catch (_) {
        // Ignore storage write error.
      }
    }
  }

  document.querySelectorAll('.seg[data-setting]').forEach((group) => {
    const key = group.getAttribute('data-setting');
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      save({ [key]: btn.getAttribute('data-value') });
    });
  });

  document.getElementById('font-dec').addEventListener('click', () => {
    save({ fontSize: Math.max(13, Number(state.fontSize) - 1) });
  });

  document.getElementById('font-inc').addEventListener('click', () => {
    save({ fontSize: Math.min(22, Number(state.fontSize) + 1) });
  });

  optToc.addEventListener('change', () => save({ showToc: optToc.checked }));
  optCjk.addEventListener('change', () => save({ cjkSpacing: optCjk.checked }));
  optFm.addEventListener('change', () => save({ showFrontmatter: optFm.checked }));
  optReload.addEventListener('change', () => save({ autoReload: optReload.checked }));

  if (openSettingsBtn) {
    openSettingsBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'OPEN_EXTENSION_SETTINGS' });
      }
    });
  }

  function checkFileAccess() {
    if (typeof chrome !== 'undefined' && chrome.extension && typeof chrome.extension.isAllowedFileSchemeAccess === 'function') {
      chrome.extension.isAllowedFileSchemeAccess((allowed) => {
        notice.hidden = Boolean(allowed);
      });
    }
  }

  async function init() {
    localize();
    checkFileAccess();
    if (hasChromeStorage) {
      try {
        const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
        state = { ...DEFAULT_SETTINGS, ...stored };
      } catch (_) {
        state = { ...DEFAULT_SETTINGS };
      }
    }
    syncUI();
  }

  init();
})();
