# Chrome Web Store Listing (English)

## Name
MiaoYan: Markdown Viewer & Reader

## Short Description (132 chars max)
Read local and remote Markdown files in warm paper typography with offline Mermaid, KaTeX math, Markmap, and TOC.

## Category
Productivity

## Detailed Description
MiaoYan: Markdown Viewer & Reader turns local `.md` files and raw Markdown URLs (such as GitHub raw files) into a calm, book-like reading view modeled after MiaoYan for Mac, iPhone, and iPad.

Everything runs 100% locally inside your browser. No files are uploaded, no analytics are collected, and no external CDN scripts are loaded.

Key features:
- Warm paper light mode and quiet charcoal dark mode, following your system or your manual preference
- Offline Mermaid flowcharts, sequence diagrams, Gantt charts, and pie charts
- Offline KaTeX math formulas (`$...$` and `$$...$$`, including chemistry via `mhchem`)
- Offline Markmap mind maps rendered from Markdown outlines
- Collapsible table of contents with active heading highlight
- Full GitHub Flavored Markdown: tables, task lists, syntax-highlighted code blocks with copy button, and GitHub Alerts (Note, Tip, Important, Warning, Caution)
- Optional YAML frontmatter viewer, CJK-Latin spacing polish, source toggle, image zoom lightbox, and clean Print / Save as PDF layout
- Instant customization from the toolbar popup: appearance, reading width, font size, outline, spacing, and frontmatter

How to preview local Markdown files:
1. Install the extension.
2. Open Chrome's extension details page (or click "Open extension settings" inside the popup).
3. Turn on "Allow access to file URLs".
4. Open any local `.md` file in Chrome.

Open source under the MIT license. Looking for a native Markdown editor? Try MiaoYan at https://miaoyan.app/

## Privacy & Permission Justifications (CWS Dashboard)

### Single Purpose
Render local and raw remote Markdown files into a formatted, offline reading view inside Chrome.

### `storage` Permission Justification
Used solely to save the user's reader preferences (appearance, reading width, font size, table of contents toggle, CJK spacing toggle, and frontmatter visibility) via `chrome.storage.sync`.

### `scripting` Permission Justification
Used solely to inject bundled offline libraries (KaTeX, Mermaid, Markmap, and CJK typography spacing) into the active Markdown tab on demand when the document actually contains math or diagrams, avoiding unnecessary memory overhead on plain Markdown files.

### Host Permissions Justification
Scoped strictly to `.md`, `.markdown`, `.mdown`, and `.mkd` URLs (`file://`, `http://`, `https://`) so the extension can detect and render raw Markdown documents without accessing general web pages.

### Remote Code
No remote code is used. All libraries and fonts are bundled inside the extension package.

### Data Usage
This extension does not collect, store, transmit, or sell any user data.
