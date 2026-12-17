import katex from 'katex';
import MarkdownIt from 'markdown-it';

/** Keep in step with the `katex` version in package.json so the stylesheet matches the markup. */
export const KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css';

const CODE = /(`{3,}[^\n]*\n[\s\S]*?(?:\n`{3,}(?=\n|$)|$)|~{3,}[^\n]*\n[\s\S]*?(?:\n~{3,}(?=\n|$)|$)|`+[^`\n]*`+)/g;
/** $$…$$, \[…\], \(…\), or $…$ with no space just inside the dollars (so "$5 and $10" stays money). */
const MATH = /(?<!\\)\$\$([\s\S]+?)\$\$|(?<!\\)\\\[([\s\S]+?)\\\]|(?<!\\)\\\(([^\n]+?)\\\)|(?<![\\$])\$(?![\s$])((?:\\.|[^$\\\n])+?)(?<!\s)\$(?![\d$])/g;

type Formula = { tex: string; display: boolean };

/** Takes formulas out of the text (leaving code untouched) so markdown cannot mangle `_` or `\`. */
export function extractMath(source: string): { text: string; formulas: Formula[] } {
  const formulas: Formula[] = [];
  const text = source.replace(/[\u0002\u0003]/g, '').split(CODE).map((part, i) => (i % 2 ? part : part.replace(MATH, (_m, dd?: string, bracket?: string, paren?: string, single?: string) => {
    const display = dd !== undefined || bracket !== undefined;
    formulas.push({ tex: (dd ?? bracket ?? paren ?? single ?? '').trim(), display });
    return `\u0002${formulas.length - 1}\u0003`;
  }))).join('');
  return { text, formulas };
}

export const hasMath = (source: string): boolean => extractMath(source).formulas.length > 0;

const markdown = new MarkdownIt({ html: false, linkify: true });
markdown.renderer.rules.image = (tokens, i) => markdown.utils.escapeHtml(tokens[i].content || 'Image');

export function renderMathBody(source: string): string {
  const { text, formulas } = extractMath(source);
  return markdown.render(text).replace(/\u0002(\d+)\u0003/g, (_m, n: string) => {
    const f = formulas[Number(n)];
    return f ? katex.renderToString(f.tex, { displayMode: f.display, throwOnError: false, trust: false, strict: 'ignore', maxExpand: 1000 }) : '';
  });
}

export type MathTheme = { text: string; link: string; heading: string; muted: string; border: string };

export function mathDocument(source: string, t: MathTheme): string {
  const body = renderMathBody(source).replace(/<(p|ul|ol|li|h[1-6]|td|th|blockquote)(?=[\s>])/g, '<$1 dir="auto"');
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' https://cdn.jsdelivr.net; font-src https://cdn.jsdelivr.net">
<link rel="stylesheet" href="${KATEX_CSS}">
<style>
html,body{margin:0;padding:0;background:transparent}
body{color:${t.text};font:15px/1.55 sans-serif;overflow-wrap:break-word}
#root{display:flow-root}#root>:first-child{margin-top:0}#root>:last-child{margin-bottom:0}
h1,h2,h3{color:${t.heading};line-height:1.3}h1{font-size:22px}h2{font-size:19px}h3{font-size:16px}
a{color:${t.link}}
pre,code{font-family:monospace;background:${t.muted};border-radius:6px}code{padding:1px 4px}pre{padding:12px;overflow-x:auto}pre code{padding:0}
table{border-collapse:collapse;display:block;overflow-x:auto}td,th{border:1px solid ${t.border};padding:6px}
blockquote{margin-inline:0;padding-inline:10px;border-inline-start:3px solid ${t.link}}
.katex{direction:ltr;unicode-bidi:isolate}
ul,ol{padding-inline-start:22px}li[dir]:dir(rtl){list-style-position:inside}
.katex-display{overflow-x:auto;overflow-y:hidden;padding:2px 0}
</style></head><body><div id="root">${body}</div></body></html>`;
}
