# MiaoYan: Markdown Viewer & Reader (妙言 Markdown 预览)

Read local `.md` files and raw Markdown URLs directly in Chrome with MiaoYan's warm paper typography, offline Mermaid diagrams, KaTeX math, Markmap mind maps, GitHub Alerts, CJK typography polish, and an interactive table of contents.

100% local, zero telemetry, zero remote CDN requests. Built by the maker of [MiaoYan](https://miaoyan.app/) for Mac, iPhone, and iPad.

## Highlights

- **Warm Paper Reading Surface**: Uses MiaoYan's native light (`#FDFCF9`) and dark (`#1E1D1B`) themes with comfortable reading width, upright CJK emphasis, and clean print-to-PDF layout.
- **Offline Diagrams & Math**: Lazy-loads bundled Mermaid, KaTeX (with `mhchem`), and Markmap only on pages that actually contain diagrams or formulas.
- **Full GFM & MiaoYan Syntax**: Tables, task lists, `==highlight==`, YAML frontmatter disclosure, GitHub Alerts (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), code highlighting with one-click copy, and image lightbox.
- **Smart CJK Spacing**: Optional MiaoYan Clean Typography spacing between Chinese and Latin characters without altering code blocks or math.
- **Safe & Narrow Scope**: Activates only on raw `.md` / `.markdown` / `.mdown` / `.mkd` documents. Never hijacks GitHub's normal web UI or collects any user data.

## Local Development & Verification

```bash
node scripts/test-pipeline.mjs
bash scripts/pack.sh
```

To test unpacked in Chrome:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this repository folder.
3. Open **Details** and enable **Allow access to file URLs** to preview local `.md` files.

## 中文简介

**妙言 Markdown 预览** 是 [妙言](https://miaoyan.app/zh/) 出品的开源 Chrome 扩展，将本地 `.md` 文件与在线纯文本 Markdown 直接渲染为妙言同款暖纸排版。

- 完整离线支持：内置 Mermaid 流程图、KaTeX 数学公式、Markmap 思维导图、GitHub Alerts、YAML Frontmatter 与语法高亮，按需加载且不请求任何第三方 CDN。
- 贴合中文阅读习惯：支持中英文自动加空格、中文斜体转正体强调、左侧实时大纲目录、源码一键切换与纯净打印导出 PDF。
- 严格遵循最小权限：仅作用于纯文本 Markdown 文档，不修改普通网页，零数据上报。

## License

MIT
