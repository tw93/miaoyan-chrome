/**
 * Pure Markdown -> MiaoYan HTML pipeline shared by the Chrome content script
 * and Node unit tests. Mirrors MiaoYanCore's Frontmatter, CJK Emphasis,
 * NoteStatistics, GitHub Alerts, and Pandoc-style math shielding rules.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MiaoYanPipeline = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function looksLikeYAML(block) {
    let keys = 0;
    const lines = block.split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      const first = line[0];
      if (first === ' ' || first === '\t' || line === '-' || line.startsWith('- ') || first === '#') {
        continue;
      }
      const colon = line.indexOf(':');
      if (colon <= 0) return false;
      const after = line[colon + 1];
      if (after !== undefined && after !== ' ' && after !== '\t') return false;
      keys += 1;
    }
    return keys > 0;
  }

  /**
   * Splits leading YAML frontmatter from Markdown body using the exact rules
   * from MiaoYanCore.Frontmatter (handles LF, CRLF, and mixed line endings,
   * never strips non-YAML slide decks opening with `---`).
   */
  function splitFrontmatter(markdown) {
    const src = String(markdown || '');
    let openLen = 0;
    if (src.startsWith('---\n')) openLen = 4;
    else if (src.startsWith('---\r\n')) openLen = 5;
    else return { frontmatter: null, body: src };

    let searchFrom = openLen;
    while (searchFrom < src.length) {
      const lf = src.indexOf('\n---', searchFrom);
      const crlf = src.indexOf('\r\n---', searchFrom);
      let idx = -1;
      let matchLen = 0;
      if (lf !== -1 && (crlf === -1 || lf < crlf)) {
        idx = lf;
        matchLen = 4;
      } else if (crlf !== -1) {
        idx = crlf;
        matchLen = 5;
      } else {
        return { frontmatter: null, body: src };
      }

      const afterClose = idx + matchLen;
      const next = src[afterClose];
      if (afterClose === src.length || next === '\n' || next === '\r') {
        const yamlText = src.slice(openLen, idx);
        if (!looksLikeYAML(yamlText)) {
          return { frontmatter: null, body: src };
        }
        let bodyStart = afterClose;
        if (src.startsWith('\r\n', bodyStart)) bodyStart += 2;
        else if (src[bodyStart] === '\n' || src[bodyStart] === '\r') bodyStart += 1;
        return { frontmatter: yamlText.trim(), body: src.slice(bodyStart) };
      }
      searchFrom = afterClose;
    }
    return { frontmatter: null, body: src };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Masks fenced code blocks and inline code spans, then extracts Pandoc-style
   * `$...$` and `$$...$$` math formulas into safe placeholders so markdown-it
   * never corrupts subscripts (`_`), escapes, or backslashes.
   */
  function shieldMath(markdown) {
    const formulas = [];
    const lines = markdown.split(/\r?\n/);
    const out = [];
    let inFence = false;
    let fenceChar = '';
    let fenceLen = 0;

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*$/.test(line.slice(fenceMatch[0].length))) {
          inFence = false;
        }
        out.push(line);
        i += 1;
        continue;
      }

      if (inFence) {
        out.push(line);
        i += 1;
        continue;
      }

      // Multi-line display math: line starts with $$ (not closing on same line)
      if (/^\s*\$\$\s*$/.test(line)) {
        let j = i + 1;
        let found = -1;
        while (j < lines.length) {
          if (lines[j].trim() === '') break;
          if (/^\s*\$\$\s*$/.test(lines[j])) {
            found = j;
            break;
          }
          j += 1;
        }
        if (found !== -1) {
          const tex = lines.slice(i + 1, found).join('\n').trim();
          const id = formulas.length;
          formulas.push({ display: true, tex });
          out.push(`\nMIAOYANMATHBLOCK${id}END\n`);
          i = found + 1;
          continue;
        }
      }

      out.push(shieldInlineMath(line, formulas));
      i += 1;
    }

    return { text: out.join('\n'), formulas };
  }

  function shieldInlineMath(line, formulas) {
    let result = '';
    let i = 0;
    const n = line.length;

    while (i < n) {
      // Skip inline code spans with matching backtick runs.
      if (line[i] === '`') {
        let ticks = 0;
        while (i + ticks < n && line[i + ticks] === '`') ticks += 1;
        const close = line.indexOf('`'.repeat(ticks), i + ticks);
        if (close !== -1) {
          result += line.slice(i, close + ticks);
          i = close + ticks;
          continue;
        }
        result += line.slice(i, i + ticks);
        i += ticks;
        continue;
      }

      // Escaped dollar
      if (line[i] === '\\' && line[i + 1] === '$') {
        result += '\\$';
        i += 2;
        continue;
      }

      // Single-line $$...$$
      if (line[i] === '$' && line[i + 1] === '$') {
        const close = line.indexOf('$$', i + 2);
        if (close !== -1 && close > i + 2) {
          const tex = line.slice(i + 2, close).trim();
          if (tex && !tex.includes('`')) {
            const id = formulas.length;
            formulas.push({ display: true, tex });
            result += `MIAOYANMATHINLINE${id}END`;
            i = close + 2;
            continue;
          }
        }
      }

      // Pandoc inline $...$: opening $ not followed by space; closing $ not preceded by space and not followed by digit
      if (line[i] === '$' && line[i + 1] && !/\s/.test(line[i + 1]) && line[i + 1] !== '$') {
        let j = i + 1;
        let closed = -1;
        while (j < n) {
          if (line[j] === '\\') {
            j += 2;
            continue;
          }
          if (line[j] === '`') break;
          if (line[j] === '$') {
            const prev = line[j - 1];
            const next = line[j + 1];
            if (!/\s/.test(prev) && !(next && /\d/.test(next))) {
              closed = j;
            }
            break;
          }
          j += 1;
        }
        if (closed !== -1) {
          const tex = line.slice(i + 1, closed);
          // Skip obvious currency like $100
          if (tex && !/^\d[\d,.\s]*$/.test(tex)) {
            const id = formulas.length;
            formulas.push({ display: false, tex });
            result += `MIAOYANMATHINLINE${id}END`;
            i = closed + 1;
            continue;
          }
        }
      }

      result += line[i];
      i += 1;
    }
    return result;
  }

  function restoreMath(html, formulas) {
    if (!formulas.length) return html;
    return html
      .replace(/<p>MIAOYANMATHBLOCK(\d+)END<\/p>/g, (_, idx) => {
        const f = formulas[Number(idx)];
        return `<div class="my-math my-math-block" data-tex="${escapeHtml(f.tex)}">$$${escapeHtml(f.tex)}$$</div>`;
      })
      .replace(/MIAOYANMATHBLOCK(\d+)END/g, (_, idx) => {
        const f = formulas[Number(idx)];
        return `<div class="my-math my-math-block" data-tex="${escapeHtml(f.tex)}">$$${escapeHtml(f.tex)}$$</div>`;
      })
      .replace(/MIAOYANMATHINLINE(\d+)END/g, (_, idx) => {
        const f = formulas[Number(idx)];
        const cls = f.display ? 'my-math my-math-block' : 'my-math my-math-inline';
        const tag = f.display ? 'div' : 'span';
        const delim = f.display ? '$$' : '$';
        return `<${tag} class="${cls}" data-tex="${escapeHtml(f.tex)}">${delim}${escapeHtml(f.tex)}${delim}</${tag}>`;
      });
  }

  /**
   * Marks CJK `<em>` spans with `lang="zh"|"ja"|"ko"` so stylesheets keep CJK
   * emphasis upright instead of synthetically slanting ideographs
   * (exact parity with MiaoYanCore.Emphasis.markCJK).
   */
  function markCJKEmphasis(html, hanLanguage = 'zh') {
    if (!html.includes('<em>')) return html;
    return html.replace(/<em>([\s\S]*?)<\/em>/g, (full, inner) => {
      const plain = inner.replace(/<[^>]*>/g, '');
      let hasHan = false;
      for (const ch of plain) {
        const cp = ch.codePointAt(0);
        if ((cp >= 0x3040 && cp <= 0x30ff) || (cp >= 0x31f0 && cp <= 0x31ff)) {
          return `<em lang="ja">${inner}</em>`;
        }
        if ((cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0x1100 && cp <= 0x11ff)) {
          return `<em lang="ko">${inner}</em>`;
        }
        if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf)) {
          hasHan = true;
        }
      }
      if (hasHan) return `<em lang="${hanLanguage}">${inner}</em>`;
      return full;
    });
  }

  /**
   * Support ==highlight== outside code blocks/tags.
   */
  function applyHighlightMarks(html) {
    if (!html.includes('==')) return html;
    const parts = html.split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|<[^>]+>)/g);
    return parts
      .map((part) => {
        if (!part || part.startsWith('<')) return part;
        return part.replace(/==([^=\n]+?)==/g, '<mark>$1</mark>');
      })
      .join('');
  }

  /**
   * Transform GitHub-style alerts (> [!NOTE], > [!TIP], > [!IMPORTANT],
   * > [!WARNING], > [!CAUTION]) into MiaoYan's `.markdown-alert` blocks.
   */
  const ALERT_TITLES = {
    NOTE: 'Note',
    TIP: 'Tip',
    IMPORTANT: 'Important',
    WARNING: 'Warning',
    CAUTION: 'Caution',
  };

  function transformGitHubAlerts(html) {
    return html.replace(
      /<blockquote>\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:<br\s*\/?>|\n)?([\s\S]*?)<\/blockquote>/gi,
      (_, rawType, rest) => {
        const key = rawType.toUpperCase();
        const kind = key.toLowerCase();
        const title = ALERT_TITLES[key] || key;
        const cleaned = rest.replace(/^\s*<\/p>\s*/, '');
        const body = cleaned.startsWith('<p>') || cleaned.startsWith('<') ? cleaned : `<p>${cleaned}`;
        return `<div class="markdown-alert markdown-alert-${kind}"><p class="markdown-alert-title">${title}</p>${body}</div>`;
      }
    );
  }

  /**
   * Transform `- [ ]` and `- [x]` list items into MiaoYan's `ul.cb` task list
   * while tagging ordinary sibling items with `cb-plain` (MiaoYan I-155).
   */
  function transformTaskLists(html) {
    return html.replace(/<ul>([\s\S]*?)<\/ul>/g, (full, inner) => {
      if (!/<li>(?:\s*<p>)?\[[ xX]\] /.test(inner)) return full;
      const updated = inner.replace(/<li>(\s*(?:<p>)?)(\[[ xX]\]) /g, (_, pTag, box) => {
        const checked = box[1].toLowerCase() === 'x';
        const attr = checked ? ' checked' : '';
        return `<li class="task-list-item">${pTag}<input type="checkbox" class="task-list-item-checkbox" disabled${attr}> `;
      });
      // Mark plain items inside a task list with cb-plain so they keep bullets.
      const withPlain = updated.replace(/<li>(?!\s*(?:<p>)?<input )/g, '<li class="cb-plain">');
      return `<ul class="cb">${withPlain}</ul>`;
    });
  }

  function slugify(text, seen) {
    const base =
      String(text)
        .toLowerCase()
        .trim()
        .replace(/<[^>]+>/g, '')
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-') || 'section';
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  }

  function decodeHtmlEntities(str) {
    return String(str)
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
  }

  /**
   * Adds deterministic heading IDs and extracts TOC items (h1..h4).
   */
  function addHeadingAnchorsAndTOC(html) {
    const seen = new Map();
    const toc = [];
    const updated = html.replace(/<h([1-6])>([\s\S]*?)<\/h\1>/g, (_, levelStr, inner) => {
      const level = Number(levelStr);
      const plain = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '')).trim();
      const id = slugify(plain, seen);
      if (level <= 4 && plain) {
        toc.push({ level, id, text: plain });
      }
      return `<h${level} id="${id}">${inner}</h${level}>`;
    });
    return { html: updated, toc };
  }

  /**
   * Wraps tables in `.table-scroll` for clean horizontal scrolling.
   */
  function wrapTables(html) {
    return html.replace(/<table>([\s\S]*?)<\/table>/g, '<div class="table-scroll"><table>$1</table></div>');
  }

  /**
   * Counts words/characters/reading time matching MiaoYanCore.NoteStatistics:
   * each CJK ideograph counts as 1 word, each contiguous Latin/digit run counts
   * as 1 word, frontmatter excluded.
   */
  function measureStats(markdown) {
    const { body } = splitFrontmatter(markdown);
    const cleaned = body.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ');
    const cjk = (cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
    const latin = (cleaned.replace(/[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[A-Za-z0-9_'-]+/g) || []).length;
    const words = cjk + latin;
    const characters = body.replace(/[\r\n]/g, '').length;
    const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 300));
    return { words, cjk, latin, characters, readingMinutes };
  }

  function isSafeHref(url) {
    const trimmed = String(url || '').trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
      return true;
    }
    return /^(?:https?|mailto|file):/i.test(trimmed);
  }

  function renderMarkdown(markdown, options = {}) {
    const mdLib = options.markdownit || (typeof markdownit !== 'undefined' ? markdownit : null);
    const hljsLib = options.hljs || (typeof hljs !== 'undefined' ? hljs : null);
    if (!mdLib) throw new Error('markdown-it is required');

    const { frontmatter, body } = splitFrontmatter(markdown);
    const { text: mathShielded, formulas } = shieldMath(body);

    const md = mdLib({
      html: false,
      linkify: true,
      typographer: false,
      breaks: Boolean(options.breaks),
      highlight(str, lang) {
        const cleanLang = (lang || '').trim().toLowerCase();
        if (cleanLang === 'mermaid' || cleanLang === 'markmap') {
          return escapeHtml(str);
        }
        if (hljsLib && cleanLang && hljsLib.getLanguage(cleanLang)) {
          try {
            return hljsLib.highlight(str, { language: cleanLang, ignoreIllegals: true }).value;
          } catch (_) {
            // Fall through to plain escaped code.
          }
        }
        return escapeHtml(str);
      },
    });

    // Strict link protocol guard (blocks javascript:, vbscript:, data:text/html).
    md.validateLink = (url) => isSafeHref(url);

    let html = md.render(mathShielded);
    html = restoreMath(html, formulas);
    html = applyHighlightMarks(html);
    html = transformGitHubAlerts(html);
    html = transformTaskLists(html);
    html = markCJKEmphasis(html, options.hanLanguage || 'zh');
    html = wrapTables(html);
    const { html: finalHtml, toc } = addHeadingAnchorsAndTOC(html);

    const hasMath = formulas.length > 0;
    const hasMermaid = /<code class="language-mermaid">/.test(finalHtml);
    const hasMarkmap = /<code class="language-markmap">/.test(finalHtml);
    const stats = measureStats(markdown);

    return {
      frontmatter,
      html: finalHtml,
      toc,
      stats,
      features: { hasMath, hasMermaid, hasMarkmap },
    };
  }

  return {
    splitFrontmatter,
    shieldMath,
    markCJKEmphasis,
    transformGitHubAlerts,
    transformTaskLists,
    measureStats,
    isSafeHref,
    renderMarkdown,
  };
});
