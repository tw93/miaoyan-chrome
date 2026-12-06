/**
 * MiaoYan Markdown Viewer — Content Script
 *
 * Activates only on raw Markdown documents (local file://*.md, raw text/plain
 * or text/markdown HTTP responses), never hijacking HTML web apps such as
 * github.com/owner/repo/blob/main/README.md.
 */
(function () {
  'use strict';

  if (window.__MIAOYAN_VIEWER_MOUNTED__) return;

  const DEFAULT_SETTINGS = {
    theme: 'system', // 'system' | 'light' | 'dark'
    width: 'normal', // 'narrow' | 'normal' | 'wide'
    fontSize: 16, // 14..20
    showToc: true,
    cjkSpacing: false,
    showFrontmatter: false,
    autoReload: true,
  };

  function isRawMarkdownDocument() {
    if (!document || !document.body) return false;
    const ct = String(document.contentType || '').toLowerCase().split(';')[0].trim();
    if (ct === 'text/markdown' || ct === 'text/x-markdown' || ct === 'text/plain') {
      return true;
    }
    // Some local file servers serve .md as application/octet-stream or empty,
    // which Chrome wraps in a single <pre> inside <body>.
    if (ct === 'text/html') {
      const children = Array.from(document.body.children).filter(
        (el) => el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE'
      );
      return children.length === 1 && children[0].tagName === 'PRE';
    }
    return false;
  }

  function extractRawSource() {
    const pre = document.body.querySelector('pre');
    if (pre && document.body.children.length <= 2) {
      return pre.textContent || '';
    }
    return document.body.textContent || '';
  }

  if (!isRawMarkdownDocument()) return;
  window.__MIAOYAN_VIEWER_MOUNTED__ = true;

  let rawMarkdown = extractRawSource();
  const hasChromeRuntime = typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function';
  const hasChromeStorage = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;

  function msg(key, fallback) {
    if (typeof chrome !== 'undefined' && chrome.i18n && typeof chrome.i18n.getMessage === 'function') {
      const val = chrome.i18n.getMessage(key);
      if (val) return val;
    }
    return fallback;
  }

  function assetUrl(relPath) {
    return hasChromeRuntime ? chrome.runtime.getURL(relPath) : relPath;
  }

  const loadedBundles = new Set();
  async function loadBundle(bundleName) {
    if (loadedBundles.has(bundleName)) return true;
    // Allow test harness to pre-load libraries directly on window.
    if (bundleName === 'katex' && typeof window.katex !== 'undefined') {
      loadedBundles.add(bundleName);
      return true;
    }
    if (bundleName === 'mermaid' && typeof window.mermaid !== 'undefined' && typeof window.ThemeColors !== 'undefined') {
      loadedBundles.add(bundleName);
      return true;
    }
    if (bundleName === 'markmap' && typeof window.markmap !== 'undefined' && typeof window.d3 !== 'undefined' && typeof window.ThemeColors !== 'undefined') {
      loadedBundles.add(bundleName);
      return true;
    }
    if (bundleName === 'typography' && typeof window.MiaoYanTypography !== 'undefined') {
      loadedBundles.add(bundleName);
      return true;
    }
    if (!hasChromeRuntime || typeof chrome.runtime.sendMessage !== 'function') return false;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'LOAD_BUNDLE', bundle: bundleName });
      if (res && res.ok) {
        loadedBundles.add(bundleName);
        return true;
      }
    } catch (_) {
      // Ignore bundle load failure and fall back to source code display.
    }
    return false;
  }

  function injectStylesheet(id, relPath) {
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = assetUrl(relPath);
    document.head.appendChild(link);
  }

  function resolveIsDark(theme) {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function guessPageTitle(toc) {
    if (toc && toc.length > 0 && toc[0].text) return toc[0].text;
    try {
      const decoded = decodeURIComponent(window.location.pathname || '');
      const base = decoded.split('/').filter(Boolean).pop();
      if (base) return base;
    } catch (_) {
      // Ignore malformed URI.
    }
    return 'MiaoYan';
  }

  function detectHanLang() {
    const ui = typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage
      ? chrome.i18n.getUILanguage().toLowerCase()
      : (navigator.language || 'en').toLowerCase();
    if (ui.startsWith('ja')) return 'ja';
    if (ui.startsWith('zh-tw') || ui.startsWith('zh-hk')) return 'zh-Hant';
    return 'zh';
  }

  function isZhLocale() {
    const ui = typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage
      ? chrome.i18n.getUILanguage().toLowerCase()
      : (navigator.language || 'en').toLowerCase();
    return ui.startsWith('zh');
  }

  // Inject base MiaoYan stylesheets before replacing DOM so paper paint is immediate.
  if (!document.head) {
    document.documentElement.insertBefore(document.createElement('head'), document.body);
  }
  if (!document.querySelector('meta[name="viewport"]')) {
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1';
    document.head.appendChild(meta);
  }
  injectStylesheet('my-css-theme-light', 'vendor/preview/theme-light.css');
  injectStylesheet('my-css-theme-dark', 'vendor/preview/theme-dark.css');
  injectStylesheet('my-css-base', 'vendor/preview/base.css');
  injectStylesheet('my-css-typography', 'vendor/preview/typography.css');
  injectStylesheet('my-css-diagrams', 'vendor/preview/diagrams.css');
  injectStylesheet('my-css-reader', 'src/reader.css');

  // Set page favicon to MiaoYan icon.
  if (!document.querySelector('link[rel="icon"]')) {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.type = 'image/png';
    icon.href = assetUrl('icons/icon-32.png');
    document.head.appendChild(icon);
  }

  let currentSettings = { ...DEFAULT_SETTINGS };
  let isRawView = false;
  let lastRendered = null;
  let tocObserver = null;
  let markmapInstances = [];
  let diagramCounter = 0;

  // Build reader DOM shell.
  document.documentElement.classList.add('my-reader-html');
  document.body.className = 'my-reader-body';
  document.body.textContent = '';

  const shell = document.createElement('div');
  shell.className = 'my-shell width-normal';

  const tocAside = document.createElement('aside');
  tocAside.className = 'my-toc-aside';
  tocAside.setAttribute('aria-label', msg('outline', 'Table of contents'));

  const tocHeader = document.createElement('div');
  tocHeader.className = 'my-toc-header';
  const tocIcon = document.createElement('img');
  tocIcon.className = 'my-toc-brand-icon';
  tocIcon.src = assetUrl('icons/icon-32.png');
  tocIcon.alt = 'MiaoYan';
  const tocTitle = document.createElement('span');
  tocTitle.className = 'my-toc-title';
  tocTitle.textContent = msg('outline', 'Table of contents');
  tocHeader.append(tocIcon, tocTitle);

  const tocList = document.createElement('ul');
  tocList.className = 'my-toc-list';
  tocAside.append(tocHeader, tocList);

  const main = document.createElement('main');
  main.className = 'my-main';

  const paper = document.createElement('div');
  paper.className = 'my-paper';

  const fmDetails = document.createElement('details');
  fmDetails.className = 'my-frontmatter';
  fmDetails.hidden = true;
  const fmSummary = document.createElement('summary');
  fmSummary.textContent = msg('frontmatterLabel', 'Frontmatter');
  const fmPre = document.createElement('pre');
  fmDetails.append(fmSummary, fmPre);

  const article = document.createElement('article');
  article.id = 'write';
  article.className = 'markdown-body heti';

  const rawPane = document.createElement('pre');
  rawPane.className = 'my-raw-pane';
  rawPane.hidden = true;
  rawPane.textContent = rawMarkdown;

  const footer = document.createElement('footer');
  footer.className = 'my-footer';
  const footerStats = document.createElement('div');
  footerStats.className = 'my-footer-stats';
  const footerBrand = document.createElement('a');
  footerBrand.className = 'my-footer-brand';
  footerBrand.href = isZhLocale() ? 'https://miaoyan.app/zh/' : 'https://miaoyan.app/';
  footerBrand.target = '_blank';
  footerBrand.rel = 'noopener noreferrer';
  const footerIcon = document.createElement('img');
  footerIcon.src = assetUrl('icons/icon-32.png');
  footerIcon.alt = '';
  const footerText = document.createElement('span');
  footerText.textContent = msg('footerApp', 'MiaoYan for Mac, iPhone & iPad');
  footerBrand.append(footerIcon, footerText);
  footer.append(footerStats, footerBrand);

  paper.append(fmDetails, article, rawPane, footer);
  main.append(paper);

  // Floating quiet toolbar (top-right).
  const toolbar = document.createElement('nav');
  toolbar.className = 'my-toolbar';
  toolbar.setAttribute('aria-label', 'Reader controls');

  function makeSvg(paths) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach((d) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    return svg;
  }

  function makeToolButton(iconPaths, label, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'my-tool-btn';
    btn.appendChild(makeSvg(iconPaths));
    const span = document.createElement('span');
    span.textContent = label;
    btn.appendChild(span);
    btn.addEventListener('click', onClick);
    return { btn, span };
  }

  const tocBtn = makeToolButton(
    ['M2.5 4h11', 'M2.5 8h7.5', 'M2.5 12h9.5'],
    msg('outline', 'TOC'),
    () => {
      currentSettings.showToc = !currentSettings.showToc;
      applyLayoutClasses();
      persistSetting({ showToc: currentSettings.showToc });
    }
  );
  tocBtn.btn.title = `${msg('outline', 'Table of contents')} (T)`;

  const rawBtn = makeToolButton(
    ['M5.5 4.5L2 8l3.5 3.5', 'M10.5 4.5L14 8l-3.5 3.5'],
    msg('rawSource', 'Source'),
    () => {
      isRawView = !isRawView;
      updateViewMode();
    }
  );
  rawBtn.btn.title = `${msg('rawSource', 'Source')} (R)`;

  const themeBtn = makeToolButton(
    ['M8 2.2v1.3', 'M8 12.5v1.3', 'M2.2 8h1.3', 'M12.5 8h1.3', 'M3.9 3.9l.9.9', 'M11.2 11.2l.9.9', 'M12.1 3.9l-.9.9', 'M4.8 11.2l-.9.9', 'M8 5.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 0 0 0-5.6z'],
    '',
    () => {
      const next = resolveIsDark(currentSettings.theme) ? 'light' : 'dark';
      currentSettings.theme = next;
      applyTheme(true);
      persistSetting({ theme: next });
    }
  );
  themeBtn.span.remove();
  themeBtn.btn.setAttribute('aria-label', msg('theme', 'Appearance'));
  themeBtn.btn.title = `${msg('theme', 'Appearance')} (D)`;

  const printBtn = makeToolButton(
    ['M4 5.5V2.5h8v3', 'M4 11H2.8A1.3 1.3 0 0 1 1.5 9.7V7.3A1.3 1.3 0 0 1 2.8 6h10.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3H12', 'M4 9.5h8v4H4z'],
    msg('printPdf', 'Print / PDF'),
    () => window.print()
  );

  const isMacDesktop = /Macintosh|Mac OS X/i.test(navigator.userAgent || '') && !(navigator.maxTouchPoints > 1);
  const openAppBtn = isMacDesktop
    ? makeToolButton(
        ['M3 13V3h6.5L13 6.5V13z', 'M9 3v4h4'],
        msg('openInMiaoYan', 'Open in MiaoYan'),
        () => {
          const title = guessPageTitle(lastRendered && lastRendered.toc);
          const url = `miaoyan://new?title=${encodeURIComponent(title)}&txt=${encodeURIComponent(rawMarkdown)}`;
          if (url.length > 2000000) return;
          window.location.href = url;
        }
      )
    : null;

  const reloadNotice = document.createElement('span');
  reloadNotice.className = 'my-reload-badge';
  reloadNotice.textContent = msg('reloadedNotice', 'Updated');
  reloadNotice.hidden = true;

  const sep1 = document.createElement('span');
  sep1.className = 'my-toolbar-sep';
  const sep2 = document.createElement('span');
  sep2.className = 'my-toolbar-sep';

  toolbar.append(reloadNotice, tocBtn.btn, sep1, rawBtn.btn, printBtn.btn);
  if (openAppBtn) toolbar.append(openAppBtn.btn);
  toolbar.append(sep2, themeBtn.btn);

  // Image lightbox overlay & single-key reader shortcuts (T, R, D, Esc).
  const lightbox = document.createElement('div');
  lightbox.className = 'my-lightbox';
  const lightboxImg = document.createElement('img');
  lightbox.appendChild(lightboxImg);
  lightbox.addEventListener('click', () => lightbox.classList.remove('is-open'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      lightbox.classList.remove('is-open');
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (key === 't') {
      e.preventDefault();
      tocBtn.btn.click();
    } else if (key === 'r') {
      e.preventDefault();
      rawBtn.btn.click();
    } else if (key === 'd') {
      e.preventDefault();
      themeBtn.btn.click();
    }
  });

  shell.append(tocAside, main);
  document.body.append(toolbar, shell, lightbox);

  function persistSetting(patch) {
    if (!hasChromeStorage) return;
    try {
      chrome.storage.sync.set(patch);
    } catch (_) {
      // Ignore storage quota / permission issues.
    }
  }

  function applyLayoutClasses() {
    shell.classList.remove('width-narrow', 'width-normal', 'width-wide');
    shell.classList.add(`width-${currentSettings.width || 'normal'}`);

    const hasHeadings = lastRendered && lastRendered.toc && lastRendered.toc.length > 0;
    const tocVisible = Boolean(currentSettings.showToc) && !isRawView && hasHeadings;
    shell.classList.toggle('toc-open', tocVisible);
    tocBtn.btn.classList.toggle('is-active', tocVisible);

    const fontSize = Math.min(22, Math.max(13, Number(currentSettings.fontSize) || 16));
    paper.style.setProperty('--my-font-size', `${fontSize}px`);

    const showFm = Boolean(currentSettings.showFrontmatter && lastRendered && lastRendered.frontmatter && !isRawView);
    fmDetails.hidden = !showFm;
  }

  function updateViewMode() {
    article.hidden = isRawView;
    rawPane.hidden = !isRawView;
    rawBtn.btn.classList.toggle('is-active', isRawView);
    rawBtn.span.textContent = isRawView ? msg('renderedView', 'Preview') : msg('rawSource', 'Source');
    applyLayoutClasses();
  }

  function applyTheme(rerenderDiagrams) {
    const isDark = resolveIsDark(currentSettings.theme);
    document.documentElement.classList.toggle('darkmode', isDark);
    document.body.classList.toggle('darkmode', isDark);

    // Swap Sun/Moon glyph.
    themeBtn.btn.textContent = '';
    themeBtn.btn.appendChild(
      isDark
        ? makeSvg(['M8 2.2v1.3', 'M8 12.5v1.3', 'M2.2 8h1.3', 'M12.5 8h1.3', 'M3.9 3.9l.9.9', 'M11.2 11.2l.9.9', 'M12.1 3.9l-.9.9', 'M4.8 11.2l-.9.9', 'M8 5.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 0 0 0-5.6z'])
        : makeSvg(['M12.8 10.1A5.2 5.2 0 0 1 5.9 3.2a5.5 5.5 0 1 0 6.9 6.9z'])
    );

    if (rerenderDiagrams && lastRendered) {
      if (lastRendered.features.hasMermaid) renderMermaidBlocks();
      if (lastRendered.features.hasMarkmap) renderMarkmapBlocks();
    }
  }

  function buildToc(toc) {
    tocList.textContent = '';
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }

    if (!toc || toc.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'my-toc-empty';
      empty.textContent = msg('noHeadings', 'No headings');
      tocList.appendChild(empty);
      return;
    }

    const linkById = new Map();
    toc.forEach((item) => {
      const li = document.createElement('li');
      li.className = `my-toc-item level-${item.level}`;
      const a = document.createElement('a');
      a.className = 'my-toc-link';
      a.href = `#${item.id}`;
      a.textContent = item.text;
      a.title = item.text;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(item.id);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          history.replaceState(null, '', `#${item.id}`);
          setActiveToc(item.id);
        }
      });
      li.appendChild(a);
      tocList.appendChild(li);
      linkById.set(item.id, a);
    });

    function setActiveToc(activeId) {
      linkById.forEach((el, id) => {
        el.classList.toggle('is-active', id === activeId);
      });
    }

    setActiveToc(toc[0].id);

    if (typeof IntersectionObserver !== 'undefined') {
      const headings = toc.map((t) => document.getElementById(t.id)).filter(Boolean);
      tocObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible.length > 0) {
            setActiveToc(visible[0].target.id);
          }
        },
        { rootMargin: '-8% 0px -75% 0px', threshold: 0 }
      );
      headings.forEach((h) => tocObserver.observe(h));
    }
  }

  function enhanceCodeBlocks() {
    const pres = Array.from(article.querySelectorAll('pre'));
    pres.forEach((pre) => {
      const code = pre.querySelector('code');
      if (!code) return;
      const langClass = Array.from(code.classList).find((c) => c.startsWith('language-'));
      const lang = langClass ? langClass.replace('language-', '') : '';
      if (lang === 'mermaid' || lang === 'markmap') return;

      const wrap = document.createElement('div');
      wrap.className = 'my-code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);

      const actions = document.createElement('div');
      actions.className = 'my-code-actions';

      if (lang) {
        const badge = document.createElement('span');
        badge.className = 'my-code-lang';
        badge.textContent = lang;
        actions.appendChild(badge);
      }

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'my-code-copy';
      copyBtn.textContent = msg('copyCode', 'Copy');
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code.textContent || '');
          copyBtn.textContent = msg('copied', 'Copied');
          copyBtn.classList.add('is-copied');
          actions.classList.add('is-copied');
          setTimeout(() => {
            copyBtn.textContent = msg('copyCode', 'Copy');
            copyBtn.classList.remove('is-copied');
            actions.classList.remove('is-copied');
          }, 1400);
        } catch (_) {
          // Clipboard may be restricted in headless contexts.
        }
      });

      actions.appendChild(copyBtn);
      wrap.appendChild(actions);
    });
  }

  function enhanceImagesAndLinks() {
    article.querySelectorAll('img').forEach((img) => {
      img.loading = 'lazy';
      img.addEventListener('click', () => {
        lightboxImg.src = img.currentSrc || img.src;
        lightboxImg.alt = img.alt || '';
        lightbox.classList.add('is-open');
      });
    });

    article.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (/^https?:/i.test(href)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
    });
  }

  async function renderMathElements() {
    const ok = await loadBundle('katex');
    if (!ok || typeof window.katex === 'undefined') return;
    injectStylesheet('my-css-katex', 'vendor/katex/katex.min.css');

    article.querySelectorAll('.my-math[data-tex]').forEach((el) => {
      const tex = el.getAttribute('data-tex') || '';
      const displayMode = el.classList.contains('my-math-block');
      try {
        window.katex.render(tex, el, {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch (_) {
        el.textContent = tex;
      }
    });
  }

  async function renderMermaidBlocks() {
    const ok = await loadBundle('mermaid');
    if (!ok || typeof window.mermaid === 'undefined') return;

    const isDark = resolveIsDark(currentSettings.theme);
    const config = window.ThemeColors && window.ThemeColors.getMermaidConfig
      ? window.ThemeColors.getMermaidConfig(isDark)
      : { startOnLoad: false, theme: isDark ? 'dark' : 'neutral' };

    const diagramBg = isDark ? '#282724' : '#F5F4ED';
    window.mermaid.initialize({
      ...config,
      themeVariables: {
        ...(config.themeVariables || {}),
        edgeLabelBackground: diagramBg,
      },
      startOnLoad: false,
      securityLevel: 'strict',
      htmlLabels: false,
      flowchart: { ...(config.flowchart || {}), htmlLabels: false },
    });

    // Collect either initial <pre><code class="language-mermaid"> or already-mounted boxes.
    const initialNodes = Array.from(article.querySelectorAll('pre > code.language-mermaid'));
    initialNodes.forEach((codeEl) => {
      const pre = codeEl.parentElement;
      const box = document.createElement('div');
      box.className = 'my-diagram-box my-mermaid-box';
      box.dataset.mermaidSrc = codeEl.textContent || '';
      pre.replaceWith(box);
    });

    const boxes = Array.from(article.querySelectorAll('.my-mermaid-box[data-mermaid-src]'));
    for (const box of boxes) {
      const src = box.dataset.mermaidSrc || '';
      diagramCounter += 1;
      try {
        const { svg } = await window.mermaid.render(`my-mermaid-${diagramCounter}`, src);
        box.innerHTML = svg;
      } catch (_) {
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = src;
        pre.appendChild(code);
        box.textContent = '';
        box.appendChild(pre);
      }
    }
  }

  async function renderMarkmapBlocks() {
    const ok = await loadBundle('markmap');
    if (!ok || typeof window.markmap === 'undefined' || typeof window.d3 === 'undefined') return;

    const isDark = resolveIsDark(currentSettings.theme);
    const palette = window.ThemeColors && window.ThemeColors.getMarkmapColors
      ? window.ThemeColors.getMarkmapColors(isDark)
      : ['#1C5D33', '#5E3DB3', '#24837B', '#9A7400', '#7A7872'];

    const initialNodes = Array.from(article.querySelectorAll('pre > code.language-markmap'));
    initialNodes.forEach((codeEl) => {
      const pre = codeEl.parentElement;
      const box = document.createElement('div');
      box.className = 'my-diagram-box my-markmap-box';
      box.dataset.markmapSrc = codeEl.textContent || '';
      pre.replaceWith(box);
    });

    markmapInstances = [];
    const lib = window.markmap;
    const plugins = (lib.builtInPlugins || []).filter((p) => p.name !== 'prism');
    plugins.forEach((p) => {
      if (!p.config) return;
      ['preloadScripts', 'scripts', 'styles'].forEach((k) => {
        if (Array.isArray(p.config[k])) p.config[k].length = 0;
      });
    });
    const transformer = new lib.Transformer(plugins);
    if (transformer.md) transformer.md.set({ html: false });

    const boxes = Array.from(article.querySelectorAll('.my-markmap-box[data-markmap-src]'));
    boxes.forEach((box) => {
      const src = box.dataset.markmapSrc || '';
      box.textContent = '';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'my-markmap-svg');
      box.appendChild(svg);
      try {
        const { root } = transformer.transform(src);
        const mm = lib.Markmap.create(svg, {
          autoFit: false,
          duration: 0,
          paddingX: 16,
          spacingVertical: 14,
          spacingHorizontal: 24,
          fitRatio: 0.92,
          color: (node) => palette[node.depth % palette.length],
        }, root);
        // Scale up to 1.65x (matching miaoyan-site markmap-editor) so compact mind maps fill the frame crisply.
        const fitMarkmap = () => {
          const rect = svg.getBoundingClientRect();
          const st = mm.state;
          if (!st || !(rect.width > 0 && rect.height > 0)) {
            mm.fit();
            return;
          }
          const w = st.maxY - st.minY;
          const h = st.maxX - st.minX;
          if (!(w > 0 && h > 0)) {
            mm.fit();
            return;
          }
          const k = Math.min((rect.width / w) * 0.90, (rect.height / h) * 0.90, 1.65);
          const t = window.d3.zoomIdentity
            .translate((rect.width - w * k) / 2 - st.minY * k, (rect.height - h * k) / 2 - st.minX * k)
            .scale(k);
          mm.svg.call(mm.zoom.transform, t);
        };
        requestAnimationFrame(fitMarkmap);
        // Let normal vertical wheel scroll the page instead of trapping scroll.
        if (mm.svg) mm.svg.on('wheel', null);
        if (mm.zoom) {
          mm.zoom.filter((e) => {
            if (e.type === 'wheel') return e.ctrlKey || e.metaKey;
            return !e.button;
          });
        }
        markmapInstances.push(mm);
      } catch (_) {
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = src;
        pre.appendChild(code);
        box.textContent = '';
        box.appendChild(pre);
      }
    });
  }

  async function renderDocument() {
    let source = rawMarkdown;
    if (currentSettings.cjkSpacing) {
      const ok = await loadBundle('typography');
      if (ok && window.MiaoYanTypography && typeof window.MiaoYanTypography.clean === 'function') {
        source = window.MiaoYanTypography.clean(source);
      }
    }

    const result = window.MiaoYanPipeline.renderMarkdown(source, {
      hanLanguage: detectHanLang(),
    });
    lastRendered = result;

    if (result.frontmatter) {
      fmPre.textContent = result.frontmatter;
    }
    article.innerHTML = result.html;
    document.title = guessPageTitle(result.toc);

    buildToc(result.toc);
    enhanceCodeBlocks();
    enhanceImagesAndLinks();

    // Populate quiet reading stats in footer.
    const wordText = `${result.stats.words.toLocaleString()} ${msg('wordsUnit', 'words')}`;
    const minText = `${result.stats.readingMinutes} ${msg('minRead', 'min read')}`;
    footerStats.textContent = '';
    const wSpan = document.createElement('span');
    wSpan.textContent = wordText;
    const dot = document.createElement('span');
    dot.className = 'my-footer-dot';
    dot.textContent = '·';
    const mSpan = document.createElement('span');
    mSpan.textContent = minText;
    footerStats.append(wSpan, dot, mSpan);

    applyLayoutClasses();
    updateViewMode();

    const tasks = [];
    if (result.features.hasMath) tasks.push(renderMathElements());
    if (result.features.hasMermaid) tasks.push(renderMermaidBlocks());
    if (result.features.hasMarkmap) tasks.push(renderMarkmapBlocks());
    if (tasks.length > 0) await Promise.all(tasks);

    document.documentElement.dataset.miaoyanReady = 'true';
  }

  // Listen for OS dark-mode changes when theme === 'system'.
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (currentSettings.theme === 'system') applyTheme(true);
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
  }

  // Auto-reload local file:// Markdown files on save while tab is visible.
  let pollTimer = null;
  let badgeTimer = null;
  let polling = false;

  function flashReloaded() {
    reloadNotice.hidden = false;
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => {
      reloadNotice.hidden = true;
    }, 1600);
  }

  async function applyUpdatedSource(nextText) {
    if (typeof nextText !== 'string' || nextText === rawMarkdown) return false;
    const savedY = window.scrollY;
    rawMarkdown = nextText;
    rawPane.textContent = rawMarkdown;
    await renderDocument();
    window.scrollTo(0, savedY);
    flashReloaded();
    return true;
  }

  async function pollLocalFile() {
    if (polling || document.visibilityState !== 'visible' || !currentSettings.autoReload) return;
    polling = true;
    try {
      const res = await fetch(window.location.href, { cache: 'no-store' });
      if (res && res.ok) {
        const nextText = await res.text();
        await applyUpdatedSource(nextText);
      }
    } catch (_) {
      // Ignore transient file read errors while an editor is writing.
    } finally {
      polling = false;
    }
  }

  function syncAutoReload() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (window.location.protocol === 'file:' && currentSettings.autoReload) {
      pollTimer = setInterval(pollLocalFile, 1500);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && window.location.protocol === 'file:' && currentSettings.autoReload) {
      pollLocalFile();
    }
  });

  // Live updates from popup without page reload.
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'sync') return;
      let needsRerender = false;
      let themeChanged = false;
      let reloadChanged = false;
      Object.keys(changes).forEach((k) => {
        if (!(k in DEFAULT_SETTINGS)) return;
        currentSettings[k] = changes[k].newValue;
        if (k === 'cjkSpacing') needsRerender = true;
        if (k === 'theme') themeChanged = true;
        if (k === 'autoReload') reloadChanged = true;
      });
      if (themeChanged) applyTheme(!needsRerender);
      if (reloadChanged) syncAutoReload();
      if (needsRerender) {
        renderDocument();
      } else {
        applyLayoutClasses();
      }
    });
  }

  // Expose minimal hook for automated verification / screenshots.
  window.__MIAOYAN_VIEWER__ = {
    applySettings(patch) {
      const needsRerender = 'cjkSpacing' in patch && patch.cjkSpacing !== currentSettings.cjkSpacing;
      const themeChanged = 'theme' in patch && patch.theme !== currentSettings.theme;
      currentSettings = { ...currentSettings, ...patch };
      if (themeChanged) applyTheme(!needsRerender);
      if ('autoReload' in patch) syncAutoReload();
      if (needsRerender) return renderDocument();
      applyLayoutClasses();
      return Promise.resolve();
    },
    setRaw(flag) {
      isRawView = Boolean(flag);
      updateViewMode();
    },
    updateMarkdown(nextText) {
      return applyUpdatedSource(nextText);
    },
  };

  async function init() {
    if (hasChromeStorage) {
      try {
        const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
        currentSettings = { ...DEFAULT_SETTINGS, ...stored };
      } catch (_) {
        currentSettings = { ...DEFAULT_SETTINGS };
      }
    }
    applyTheme(false);
    await renderDocument();
    syncAutoReload();
  }

  init();
})();
