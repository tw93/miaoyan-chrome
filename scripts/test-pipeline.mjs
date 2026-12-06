#!/usr/bin/env node
/**
 * Unit & packaging integrity tests for MiaoYan Markdown Viewer.
 * Runs in plain Node without external dependencies.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const markdownit = require(path.join(root, 'vendor/markdown-it.min.js'));
const hljs = require(path.join(root, 'vendor/highlight.min.js'));
const pipeline = require(path.join(root, 'src/render-pipeline.js'));
const typography = require(path.join(root, 'vendor/typography-cleaner.js'));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log('Running MiaoYan Chrome Extension tests...');

test('Frontmatter: splits LF YAML frontmatter cleanly', () => {
  const res = pipeline.splitFrontmatter('---\ntitle: Hello\ntags:\n  - mac\n---\n# Heading\nBody');
  assert.equal(res.frontmatter, 'title: Hello\ntags:\n  - mac');
  assert.equal(res.body, '# Heading\nBody');
});

test('Frontmatter: splits CRLF YAML frontmatter cleanly', () => {
  const res = pipeline.splitFrontmatter('---\r\ntitle: Win\r\n---\r\n# Title');
  assert.equal(res.frontmatter, 'title: Win');
  assert.equal(res.body, '# Title');
});

test('Frontmatter: preserves non-YAML slide deck starting with ---', () => {
  const md = '---\n# Slide 1\n---\n# Slide 2\n';
  const res = pipeline.splitFrontmatter(md);
  assert.equal(res.frontmatter, null);
  assert.equal(res.body, md);
});

test('Math shielding: protects inline & block formulas without breaking currency', () => {
  const md = 'Cost is $5 and $10 today. Formula $E = mc^2$ and $a_i + b_j$.\n\n$$\n\\int_0^1 x^2 dx\n$$\n';
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  assert.equal(res.features.hasMath, true);
  assert.match(res.html, /Cost is \$5 and \$10 today\./);
  assert.match(res.html, /data-tex="E = mc\^2"/);
  assert.match(res.html, /data-tex="a_i \+ b_j"/);
  assert.match(res.html, /class="my-math my-math-block"/);
});

test('Math shielding: never touches math delimiters inside fenced or inline code', () => {
  const md = 'Inline `$a + b$`.\n\n```bash\necho $HOME\n$$\n```\n';
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  assert.equal(res.features.hasMath, false);
  assert.match(res.html, /<code>\$a \+ b\$<\/code>/);
});

test('CJK emphasis: adds lang="zh" for Han emphasis and skips Latin emphasis', () => {
  const res = pipeline.renderMarkdown('这是 *中文强调* 与 *English italic*。', { markdownit, hljs });
  assert.match(res.html, /<em lang="zh">中文强调<\/em>/);
  assert.match(res.html, /<em>English italic<\/em>/);
});

test('GitHub Alerts: transforms all 5 callout types', () => {
  const md = [
    '> [!NOTE]\n> Helpful note',
    '> [!TIP]\n> Quick tip',
    '> [!IMPORTANT]\n> Key point',
    '> [!WARNING]\n> Watch out',
    '> [!CAUTION]\n> Dangerous',
  ].join('\n\n');
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  for (const kind of ['note', 'tip', 'important', 'warning', 'caution']) {
    assert.match(res.html, new RegExp(`markdown-alert-${kind}`));
  }
});

test('Task lists: renders checkboxes and cb-plain for mixed lists', () => {
  const md = '- [x] Done\n- [ ] Todo\n- Plain item\n';
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  assert.match(res.html, /class="cb"/);
  assert.match(res.html, /type="checkbox" class="task-list-item-checkbox" disabled checked/);
  assert.match(res.html, /class="cb-plain"/);
});

test('Highlight marks: renders ==mark== outside code spans', () => {
  const md = 'Keep ==warm paper== and `==literal==`.';
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  assert.match(res.html, /<mark>warm paper<\/mark>/);
  assert.match(res.html, /<code>==literal==<\/code>/);
});

test('Security: escapes raw HTML and blocks javascript: links', () => {
  const md = '<script>alert(1)</script>\n\n[Click](javascript:alert(1))\n\n[Safe](https://miaoyan.app/)';
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  assert.doesNotMatch(res.html, /<script>/i);
  assert.doesNotMatch(res.html, /href="javascript:/i);
  assert.match(res.html, /href="https:\/\/miaoyan\.app\/"/);
});

test('Features & TOC: detects mermaid, markmap, decoded heading text, duplicate slugs, and stats', () => {
  const md = '# Title & Intro\n\n## Overview\n\n## Overview\n\n```mermaid\ngraph TD; A-->B;\n```\n\n```markmap\n# Root\n## Child\n```\n\n你好 world 2026\n';
  const res = pipeline.renderMarkdown(md, { markdownit, hljs });
  assert.equal(res.features.hasMermaid, true);
  assert.equal(res.features.hasMarkmap, true);
  assert.equal(res.toc.length, 3);
  assert.equal(res.toc[0].text, 'Title & Intro');
  assert.equal(res.toc[1].id, 'overview');
  assert.equal(res.toc[2].id, 'overview-1');
  assert.ok(res.stats.words >= 7);
  assert.ok(res.stats.readingMinutes >= 1);
});

test('Typography cleaner: adds CJK-Latin spacing without breaking fenced code', () => {
  const out = typography.clean('使用MiaoYan写作2026年\n\n```js\nconst s = "使用MiaoYan";\n```\n');
  assert.match(out, /使用 MiaoYan 写作 2026 年/);
  assert.match(out, /const s = "使用MiaoYan";/);
});

test('Manifest & Locales: valid JSON, all 8 locales have complete keys, referenced files exist', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(!manifest.host_permissions.includes('<all_urls>'), 'Must not request <all_urls>');

  // Verify icons and scripts exist.
  for (const rel of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing icon ${rel}`);
  }
  for (const cs of manifest.content_scripts) {
    for (const rel of cs.js) {
      assert.ok(fs.existsSync(path.join(root, rel)), `Missing content script ${rel}`);
    }
  }
  assert.ok(fs.existsSync(path.join(root, manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.join(root, manifest.action.default_popup)));

  // Verify locale parity.
  const localesDir = path.join(root, '_locales');
  const langs = fs.readdirSync(localesDir).sort();
  assert.deepEqual(langs, ['de', 'en', 'es', 'fr', 'ja', 'ko', 'zh_CN', 'zh_TW']);
  const enKeys = Object.keys(JSON.parse(fs.readFileSync(path.join(localesDir, 'en/messages.json'), 'utf8'))).sort();
  for (const lang of langs) {
    const data = JSON.parse(fs.readFileSync(path.join(localesDir, lang, 'messages.json'), 'utf8'));
    assert.deepEqual(Object.keys(data).sort(), enKeys, `Locale key mismatch in ${lang}`);
    for (const key of enKeys) {
      assert.ok(typeof data[key].message === 'string' && data[key].message.length > 0, `Empty message ${lang}.${key}`);
    }
  }
});

test('Offline guarantee: no external CDN script/font requests in src/', () => {
  const srcFiles = fs.readdirSync(path.join(root, 'src')).map((f) => path.join(root, 'src', f));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const urls = content.match(/https?:\/\/[^\s"'`)]+/g) || [];
    for (const u of urls) {
      const allowed = u.startsWith('https://miaoyan.app/') || u === 'http://www.w3.org/2000/svg';
      assert.ok(allowed, `Unexpected external URL ${u} in ${file}`);
    }
  }
});

console.log(`\nAll ${passed} tests passed.`);
