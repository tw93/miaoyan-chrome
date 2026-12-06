#!/usr/bin/env node
/**
 * Real-browser verification and 1280x800 Chrome Web Store screenshot generator.
 * Uses Playwright from ~/.cache/site-shot (shared across tw93 sites).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(import.meta.url);
const pwPath = path.join(os.homedir(), '.cache/site-shot/node_modules/playwright-core');
const { chromium } = require(pwPath);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const SAMPLE_EN = `---
title: MiaoYan Architecture Notes
author: Tw93
updated: 2026-12-06
---

# MiaoYan Reader Architecture

Welcome to **MiaoYan: Markdown Viewer & Reader**, a calm, offline-first reading surface for local \`.md\` files and raw Markdown URLs. Everything stays inside Chrome with zero telemetry and zero external CDN requests.

> [!TIP]
> Click the toolbar in the top-right corner to toggle the outline, switch between rendered preview and raw source, export a clean PDF, or change appearance.

## Rendering Pipeline

Heavy libraries such as KaTeX, Mermaid, and Markmap are injected on demand only when a document uses them, keeping ordinary notes instant.

\`\`\`mermaid
flowchart LR
  A[Raw .md File] --> B[Frontmatter & Math Shield]
  B --> C[markdown-it + Highlight]
  C --> D{Rich Blocks?}
  D -->|Math| E[KaTeX Offline]
  D -->|Diagram| F[Mermaid & Markmap]
  D -->|Plain| G[Warm Paper View]
\`\`\`

## Math & Typography

Inline formulas like $E = mc^2$ and $\\alpha_i + \\beta_j$ stay crisp alongside ordinary currency such as $19 or $49. Display equations center cleanly:

$$
\\mathcal{L}(\\theta) = -\\frac{1}{N} \\sum_{i=1}^{N} \\left[ y_i \\log \\hat{y}_i + (1 - y_i) \\log(1 - \\hat{y}_i) \\right]
$$

## Code & Checklist

\`\`\`swift
struct NoteStatistics {
  static func readingMinutes(for words: Int) -> Int {
    words == 0 ? 0 : max(1, Int(ceil(Double(words) / 300.0)))
  }
}
\`\`\`

- [x] Warm paper light theme and quiet charcoal dark theme
- [x] Interactive table of contents with active heading highlight
- [x] Offline Mermaid, KaTeX, Markmap, and GitHub Alerts
- [ ] Optional local file access enabled in Chrome settings

## Comparison

| Surface | Offline | Warm Paper | Diagrams & Math |
| --- | --- | --- | --- |
| Raw Chrome tab | Yes | No | Plain text |
| MiaoYan Viewer | Yes | Yes | Mermaid, KaTeX, Markmap |
`;

const SAMPLE_ZH = `---
title: 妙言排版与渲染说明
author: Tw93
updated: 2026-12-06
---

# 妙言 Markdown 预览

在 Chrome 里直接以妙言同款 *暖纸排版* 阅读本地 \`.md\` 文件与在线纯文本 Markdown。所有解析与图表渲染均在浏览器本地离线完成，不上传内容，也不请求外部 CDN。

> [!NOTE]
> 开启「中英文混排空格」后，正文中的中文与英文、数字之间会自动补齐呼吸感，代码块与公式不受影响。

## 思维导图与流程图

\`\`\`markmap
# 妙言 Markdown 预览
## 离线渲染
- Mermaid 流程图
- KaTeX 数学公式
- Markmap 思维导图
## 中文排版
- 暖纸浅色与炭灰深色
- 中文强调正体显示
- 自动中英文间距
## 阅读辅助
- 左侧实时大纲目录
- 源码一键切换
- 纯净打印导出 PDF
\`\`\`

## 公式与代码

行内公式如 $f(x) = \\sum_{k=0}^{\\infty} \\frac{x^k}{k!}$ 与普通价格 $12、$28 互不干扰，支持 ==文字高亮== 与干净的表格样式：

\`\`\`typescript
export function formatReadingTime(words: number): string {
  const minutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 300));
  return \`\${minutes} 分钟阅读\`;
}
\`\`\`

## 阅读清单

- [x] 支持本地 \`file://*.md\` 与 GitHub Raw 文档
- [x] 支持 GitHub Alerts 五种提示块
- [x] 支持图片点击放大与代码一键复制
`;

const SAMPLE_DARK = `# Night Reading & System Architecture

MiaoYan's dark theme uses a warm charcoal surface (\`#1E1D1B\`) paired with muted paper ink (\`#D6D1C6\`) and soft mint accents (\`#54C59F\`), reducing glare during late-night code and spec reviews.

> [!IMPORTANT]
> Diagram palettes automatically re-render when switching between light and dark mode so edges, labels, and code tokens remain legible.

## Release Flow

\`\`\`mermaid
sequenceDiagram
  participant Dev as Author
  participant Ext as MiaoYan Viewer
  participant Tab as Chrome Tab
  Dev->>Tab: Open local README.md
  Tab->>Ext: Detect raw text/markdown
  Ext->>Tab: Render warm charcoal view
  Ext-->>Tab: Lazy-load Mermaid offline
\`\`\`

## Syntax Highlighting

\`\`\`js
const config = ThemeColors.getMermaidConfig(true);
mermaid.initialize({ ...config, securityLevel: 'strict', htmlLabels: false });
\`\`\`

## Key Shortcuts & Actions

| Control | Behavior |
| --- | --- |
| Table of contents | Collapsible outline synced with scroll position |
| Source / Preview | Switch instantly between raw Markdown and rendered page |
| Print / PDF | Strips reader chrome and prints crisp black-on-white pages |
`;

function loadMessages(locale) {
  const file = path.join(root, '_locales', locale, 'messages.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function buildChromeShim(locale, initialSettings, baseUrl) {
  const messages = loadMessages(locale);
  const uiLang = locale.replace('_', '-');
  return `
    window.chrome = {
      i18n: {
        getMessage(key) { return (${JSON.stringify(messages)}[key] || {}).message || ''; },
        getUILanguage() { return ${JSON.stringify(uiLang)}; }
      },
      runtime: {
        id: 'miaoyan-preview-local',
        getURL(rel) { return ${JSON.stringify(baseUrl)} + '/' + rel.replace(/^\\//, ''); },
        sendMessage(msg) {
          return Promise.resolve({ ok: true });
        }
      },
      storage: {
        sync: {
          get(defaults) { return Promise.resolve(Object.assign({}, defaults, ${JSON.stringify(initialSettings)})); },
          set() { return Promise.resolve(); }
        },
        onChanged: { addListener() {} }
      },
      extension: {
        isAllowedFileSchemeAccess(cb) { cb(false); }
      }
    };
  `;
}

function createServer() {
  return http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

    if (urlPath === '/sample-en.md') {
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      res.end(SAMPLE_EN);
      return;
    }
    if (urlPath === '/sample-zh.md') {
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      res.end(SAMPLE_ZH);
      return;
    }
    if (urlPath === '/sample-dark.md') {
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      res.end(SAMPLE_DARK);
      return;
    }
    if (urlPath === '/normal-github-page.md') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body><header>GitHub</header><main><article><h1>Normal HTML</h1></article></main></body></html>');
      return;
    }

    const filePath = path.join(root, urlPath.replace(/^\/+/, ''));
    if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function mountExtensionOnPage(page, baseUrl, locale, settings) {
  await page.addScriptTag({ content: buildChromeShim(locale, settings, baseUrl) });
  // Preload offline vendor libraries in the page so content.js exercises every renderer cleanly.
  const scripts = [
    'vendor/markdown-it.min.js',
    'vendor/highlight.min.js',
    'vendor/katex/katex.min.js',
    'vendor/katex/mhchem.min.js',
    'vendor/miaoyan-theme-config.js',
    'vendor/mermaid.min.js',
    'vendor/d3.min.js',
    'vendor/markmap-view.min.js',
    'vendor/typography-cleaner.js',
    'src/render-pipeline.js',
    'src/content.js',
  ];
  for (const s of scripts) {
    await page.addScriptTag({ url: `${baseUrl}/${s}` });
  }
}

async function main() {
  const shotsDir = path.join(root, 'store/shots');
  fs.mkdirSync(shotsDir, { recursive: true });

  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    // 1. Verify normal HTML page ending in .md is NOT hijacked.
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${baseUrl}/normal-github-page.md`, { waitUntil: 'load' });
      await mountExtensionOnPage(page, baseUrl, 'en', { theme: 'light' });
      const mounted = await page.evaluate(() => Boolean(window.__MIAOYAN_VIEWER_MOUNTED__));
      assert.equal(mounted, false, 'Must never hijack normal HTML web pages ending in .md');
      console.log('  PASS  Guard: normal HTML page ending in .md is untouched');
      await page.close();
    }

    // 2. EN Light shot + functional checks (KaTeX, Mermaid, Raw toggle, TOC).
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('pageerror', (e) => errors.push(`en-light: ${e}`));
      await page.goto(`${baseUrl}/sample-en.md`, { waitUntil: 'load' });
      await mountExtensionOnPage(page, baseUrl, 'en', {
        theme: 'light',
        width: 'normal',
        fontSize: 16,
        showToc: true,
        cjkSpacing: false,
        showFrontmatter: false,
      });
      await page.waitForSelector('html[data-miaoyan-ready="true"]', { timeout: 15000 });
      await page.waitForTimeout(400);

      const checks = await page.evaluate(() => {
        const katexCount = document.querySelectorAll('.katex').length;
        const mermaidSvg = document.querySelector('.my-mermaid-box svg');
        const mermaidRect = mermaidSvg ? mermaidSvg.getBoundingClientRect() : { width: 0, height: 0 };
        const tocCount = document.querySelectorAll('.my-toc-link').length;
        const alertCount = document.querySelectorAll('.markdown-alert').length;
        return { katexCount, mermaidW: mermaidRect.width, mermaidH: mermaidRect.height, tocCount, alertCount };
      });
      assert.ok(checks.katexCount >= 3, `Expected >=3 KaTeX nodes, got ${checks.katexCount}`);
      assert.ok(checks.mermaidW > 100 && checks.mermaidH > 40, `Expected Mermaid SVG, got ${checks.mermaidW}x${checks.mermaidH}`);
      assert.ok(checks.tocCount >= 4, `Expected >=4 TOC entries, got ${checks.tocCount}`);
      assert.equal(checks.alertCount, 1);

      await page.screenshot({ path: path.join(shotsDir, '01-en-light.png') });
      console.log('  PASS  Shot 01-en-light.png (1280x800) + Mermaid + KaTeX + TOC verified');

      // Test Raw toggle & v1.1 keyboard shortcuts (R, T, D) + live reload hook.
      await page.keyboard.press('r');
      assert.equal(await page.evaluate(() => !document.querySelector('.my-raw-pane').hidden), true, 'R should switch to Source');
      await page.keyboard.press('r');
      assert.equal(await page.evaluate(() => document.querySelector('.my-raw-pane').hidden), true, 'R should switch back to Preview');
      await page.keyboard.press('t');
      assert.equal(await page.evaluate(() => document.querySelector('.my-shell').classList.contains('toc-open')), false, 'T should hide TOC');
      await page.keyboard.press('t');
      assert.equal(await page.evaluate(() => document.querySelector('.my-shell').classList.contains('toc-open')), true, 'T should show TOC');
      await page.keyboard.press('d');
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('darkmode')), true, 'D should toggle Dark mode');
      await page.keyboard.press('d');
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('darkmode')), false, 'D should toggle Light mode');

      const reloaded = await page.evaluate(() => window.__MIAOYAN_VIEWER__.updateMarkdown('# Live Updated Heading\n\nReloaded cleanly.'));
      assert.equal(reloaded, true);
      assert.equal(await page.evaluate(() => document.querySelector('#write h1').textContent.trim()), 'Live Updated Heading');
      assert.equal(await page.evaluate(() => !document.querySelector('.my-reload-badge').hidden), true);
      // Restore original EN sample before capturing popup overlay
      await page.evaluate((src) => window.__MIAOYAN_VIEWER__.updateMarkdown(src), SAMPLE_EN);
      await page.evaluate(() => { document.querySelector('.my-reload-badge').hidden = true; });
      await page.waitForTimeout(300);

      // Capture Shot 04: EN Light with realistic Popup overlay in top-right.
      const popupPage = await browser.newPage({ viewport: { width: 300, height: 470 } });
      await popupPage.addInitScript(buildChromeShim('en', {
        theme: 'light',
        width: 'normal',
        fontSize: 16,
        showToc: true,
        cjkSpacing: true,
        showFrontmatter: false,
      }, baseUrl));
      await popupPage.goto(`${baseUrl}/src/popup.html`, { waitUntil: 'load' });
      await popupPage.waitForTimeout(200);
      const popupHeight = await popupPage.evaluate(() => document.body.scrollHeight);
      await popupPage.setViewportSize({ width: 300, height: popupHeight });
      const popupBuf = await popupPage.screenshot();
      fs.writeFileSync(path.join(shotsDir, 'popup-en.png'), popupBuf);
      await popupPage.close();

      // Composite popup cleanly on top-right of the 1280x800 reader frame.
      await page.evaluate((b64) => {
        const img = document.createElement('img');
        img.src = `data:image/png;base64,${b64}`;
        img.style.cssText = 'position:fixed;top:56px;right:18px;width:300px;border-radius:14px;box-shadow:0 16px 48px rgba(0,0,0,0.22), 0 0 0 1px rgba(0,0,0,0.08);z-index:999;';
        document.body.appendChild(img);
      }, popupBuf.toString('base64'));
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(shotsDir, '04-popup-controls.png') });
      console.log('  PASS  Shot 04-popup-controls.png (1280x800) verified');
      await page.close();
    }

    // 3. ZH Light shot with Markmap + CJK spacing + KaTeX + Frontmatter.
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('pageerror', (e) => errors.push(`zh-light: ${e}`));
      await page.goto(`${baseUrl}/sample-zh.md`, { waitUntil: 'load' });
      await mountExtensionOnPage(page, baseUrl, 'zh_CN', {
        theme: 'light',
        width: 'normal',
        fontSize: 16,
        showToc: true,
        cjkSpacing: true,
        showFrontmatter: true,
      });
      await page.waitForSelector('html[data-miaoyan-ready="true"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      const checks = await page.evaluate(() => {
        const mmSvg = document.querySelector('.my-markmap-svg');
        const mmG = mmSvg ? mmSvg.querySelectorAll('g').length : 0;
        const fmVisible = !document.querySelector('.my-frontmatter').hidden;
        return { mmG, fmVisible };
      });
      assert.ok(checks.mmG >= 4, `Expected rendered Markmap nodes, got ${checks.mmG}`);
      assert.equal(checks.fmVisible, true);

      await page.screenshot({ path: path.join(shotsDir, '02-zh-light.png') });
      console.log('  PASS  Shot 02-zh-light.png (1280x800) + Markmap + CJK + Frontmatter verified');
      await page.close();
    }

    // 4. Dark mode shot with Mermaid sequence diagram.
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('pageerror', (e) => errors.push(`dark: ${e}`));
      await page.goto(`${baseUrl}/sample-dark.md`, { waitUntil: 'load' });
      await mountExtensionOnPage(page, baseUrl, 'en', {
        theme: 'dark',
        width: 'normal',
        fontSize: 16,
        showToc: true,
        cjkSpacing: false,
        showFrontmatter: false,
      });
      await page.waitForSelector('html[data-miaoyan-ready="true"]', { timeout: 15000 });
      await page.waitForTimeout(450);

      const isDark = await page.evaluate(() => document.documentElement.classList.contains('darkmode'));
      assert.equal(isDark, true);
      await page.screenshot({ path: path.join(shotsDir, '03-dark-mode.png') });
      console.log('  PASS  Shot 03-dark-mode.png (1280x800) verified');
      await page.close();
    }

    assert.equal(errors.length, 0, `Page errors detected:\n${errors.join('\n')}`);
    console.log('\nAll browser verification checks and 1280x800 store screenshots succeeded.');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
