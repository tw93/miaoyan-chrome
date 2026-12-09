# MiaoYan: Markdown Viewer & Reader (妙言 Markdown 预览)

A calm, offline-first Chrome extension that renders local `.md` files and raw Markdown URLs in [MiaoYan](https://miaoyan.app/)'s warm paper typography, with built-in Mermaid diagrams, KaTeX math, Markmap mind maps, GitHub Alerts, CJK typography polish, and an interactive table of contents.

100% local inside your browser. Zero telemetry, zero external CDN requests, and zero `<all_urls>` host permission.

![MiaoYan Markdown Viewer in warm paper light mode](store/shots/01-en-light.png)

<details>
<summary>More previews: Chinese typography + Markmap, Dark Mode, and Popup Controls</summary>

![Chinese warm paper view with Markmap and CJK spacing](store/shots/02-zh-light.png)

![Quiet charcoal dark mode with Mermaid sequence diagram](store/shots/03-dark-mode.png)

![Sumi popup controls for appearance, width, font size, and spacing](store/shots/04-popup-controls.png)

</details>

## Features

- **Warm Paper & Charcoal Dark Themes**: Uses the exact light (`#FDFCF9`) and dark (`#1E1D1B`) reading palettes from [MiaoYan for Mac, iPhone & iPad](https://miaoyan.app/), following your OS appearance or manual selection.
- **On-Demand Offline Rendering**: Bundled Mermaid (`11.14`), KaTeX (`0.16`, including `mhchem` chemistry), and Markmap (`0.14`) are injected only on pages that actually contain diagrams or formulas, keeping plain Markdown instant.
- **Complete Markdown & GFM Support**: Tables, task lists, `==highlight==`, YAML frontmatter disclosure, GitHub Alerts (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), syntax-highlighted code blocks with one-click copy, and click-to-zoom image lightbox.
- **Built for CJK + Latin Reading**: Optional MiaoYan Clean Typography spacing between Chinese and Latin characters without altering code blocks or math, plus upright CJK emphasis.
- **Strict Minimal Scope**: Activates only on raw `.md`, `.markdown`, `.mdown`, and `.mkd` documents (`file://` and raw HTTP/HTTPS responses such as `raw.githubusercontent.com`). Never alters standard HTML web pages like GitHub's repository UI.
- **Live Local Reload & Reader Shortcuts**: Automatically reloads local `file://` `.md` files when saved in an external editor; press `T` for Table of Contents, `R` for raw source, `D` for dark mode, or click **Open in MiaoYan** on macOS.
- **Clean Print / PDF Export**: Strips toolbar and sidebar chrome automatically when printing or saving as PDF.
- **8 Languages Built In**: English, Simplified Chinese, Traditional Chinese, Japanese, Korean, German, French, and Spanish.

## Install

### Option 1: Chrome Web Store (Recommended)

Install directly from the [Chrome Web Store](https://chromewebstore.google.com/detail/miaoyan-markdown-viewer-r/jfbhohfabjdpiinkigocnlgkhaopnaee) (works on Chrome, Edge, Arc, Brave, and other Chromium browsers).

To preview local `file://` `.md` files, open `chrome://extensions`, click **Details** on MiaoYan, and enable **Allow access to file URLs**.

### Option 2: From GitHub Releases

1. Download `miaoyan-markdown-viewer-v1.1.0.zip` from [Releases](https://github.com/tw93/miaoyan-chrome/releases) and unzip it.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.
4. Open **Details** and enable **Allow access to file URLs** to preview local `.md` files.

### Option 3: Build from Source

```bash
git clone https://github.com/tw93/miaoyan-chrome.git
cd miaoyan-chrome
node scripts/test-pipeline.mjs
bash scripts/pack.sh
```

## 中文简介

**妙言 Markdown 预览** 是 [妙言 MiaoYan](https://miaoyan.app/zh/) 开源出品的轻量 Chrome 扩展，将浏览器打开的本地 `.md` 文件及在线纯文本 Markdown 即时渲染为妙言同款暖纸阅读体验。现已上架 [Chrome 应用商店](https://chromewebstore.google.com/detail/miaoyan-markdown-viewer-r/jfbhohfabjdpiinkigocnlgkhaopnaee)（Chrome、Edge、Arc、Brave 均可直接安装；预览本地文件需在扩展详情中开启「允许访问文件网址」）。

- **100% 本地离线**：内置 Mermaid 流程图、KaTeX 数学与化学公式、Markmap 思维导图、代码高亮与 GitHub Alerts，按需注入，不上传任何文档，不请求外部 CDN。
- **贴合中文阅读**：支持暖纸浅色与炭灰深色双主题、中英文自动加空格、中文正体强调、左侧实时大纲目录、源码一键切换与纯净打印导出 PDF。
- **本地实时刷新与快捷键**：保存本地 `.md` 自动刷新预览，阅读页支持 `T`（目录）、`R`（源码）、`D`（深色）单键切换，macOS 上可一键在妙言桌面端打开。
- **严格最小权限**：仅作用于纯文本 Markdown 文档，不申请 `<all_urls>`，不会干扰 GitHub 正常网页界面。

### 相关项目

- [MiaoYan（Mac 开源版）](https://github.com/tw93/MiaoYan)：原生轻灵的 Markdown 笔记本
- [妙言官网与在线 Markdown 工具箱](https://miaoyan.app/)：免费在线 Markdown 预览、转 PDF、公众号排版、字数统计、Mermaid 与 Markmap 工具

## License

MIT
