# MiaoYan Chrome Extension Guide (`tw93/miaoyan-chrome`)

## Product & Store Coordinates

- **Name**: `MiaoYan: Markdown Viewer & Reader` (Chinese: `妙言 Markdown 预览`)
- **License**: MIT, public repo `https://github.com/tw93/miaoyan-chrome`
- **Chrome Web Store ID**: `jfbhohfabjdpiinkigocnlgkhaopnaee`
- **Store URL** (live once review clears): `https://chromewebstore.google.com/detail/jfbhohfabjdpiinkigocnlgkhaopnaee`
- **Developer Dashboard**: `https://chrome.google.com/webstore/devconsole/52fa1d16-8da6-4065-9335-4692e9c7a78f/jfbhohfabjdpiinkigocnlgkhaopnaee/edit/status`
- **Official Website (verified)**: `miaoyan.app` | **Privacy Policy**: `https://miaoyan.app/privacy.html`

## Architecture & Invariants

- **MV3 100% Offline**: Zero remote CDN requests, zero telemetry, zero `<all_urls>`.
  - Narrow host permissions: `file://`, `http://`, `https://` for `*.md`, `*.markdown`, `*.mdown`, `*.mkd`.
  - `content.js` guards with `isRawMarkdownDocument()` so normal HTML pages ending in `.md` (e.g. `github.com/.../blob/main/README.md`) are NEVER hijacked.
  - Heavy offline bundles (`katex`, `mermaid`, `markmap`, `typography`) live in `vendor/` and are injected strictly on demand via `src/background.js` (`chrome.scripting.executeScript`).
- **MiaoYan Visual & Core Parity**:
  - `vendor/preview/*.css` and `vendor/miaoyan-theme-config.js` come directly from `tw93/MiaoYan` (`Resources/DownView.bundle`) and `miaoyan-site`.
  - `src/render-pipeline.js` is a UMD module mirrored from `MiaoYanCore` (YAML frontmatter LF/CRLF & slide-deck safe, Pandoc math shielding, CJK upright emphasis `<em lang="zh">`, GitHub Alerts, `ul.cb` + `cb-plain` task lists, decoded TOC heading text, `isSafeHref`, `html: false`).
  - Mermaid uses `securityLevel: 'strict'`, `htmlLabels: false`, and `edgeLabelBackground` matched to `--diagram-bg`.
  - Markmap scales up to `1.65x` via custom `d3.zoomIdentity` fit so compact outlines fill the diagram box cleanly.
- **8 Locales**: `_locales/{en,zh_CN,zh_TW,ja,ko,de,fr,es}/messages.json` (key parity enforced by `scripts/test-pipeline.mjs`).

## Verification & Release Commands

```bash
node scripts/test-pipeline.mjs          # 14 unit + manifest + locale + offline checks
node scripts/capture-store-shots.mjs    # real Chromium render check + 1280x800 shots
bash scripts/pack.sh                    # builds dist/miaoyan-markdown-viewer-vX.Y.Z.zip
```

## Chrome Web Store Upload Gotchas

- **Screenshots & Promo Tiles**: CWS rejects 32-bit RGBA PNGs with alpha channel; always convert Playwright screenshots (`store/shots/*.png`) to **24-bit RGB PNG (no alpha)** (`Image.open(...).convert('RGB')`) before uploading.
- **Broad Host Permissions Advisory**: CWS shows a second confirmation dialog ("Publishing will be delayed" because of `http://*/*.md` / `https://*/*.md`). Click `Submit for review` on that second dialog as well and verify `Status: Pending review`.
- **Store Icon**: `icons/icon-128.png` (generated from `tw93/MiaoYan/Resources/app.icon/Assets/43.png` on `#F7F2EC` warm paper squircle via `scripts/build-icons.py`).

## Next Steps (After v1.0.0 Approval)

1. Add the live Chrome Web Store install badge/link to `README.md`, `miaoyan-site` (`/tools/` + `/tools/markdown-viewer/`), and `tw93/MiaoYan` README.
2. **v1.1 Candidates**:
   - Auto-reload local `file://*.md` on save (polling file mtime/content when tab is visible) for live preview alongside external editors.
   - Keyboard shortcuts inside reader (`t` toggle TOC, `r` toggle Raw source, `d` toggle Dark mode).
   - Optional **"Open in MiaoYan"** (`miaoyan://new?title=&txt=`) action on macOS.
   - Optional v1.2 web-to-Markdown clipper via `activeTab` (keeps zero `<all_urls>`).
