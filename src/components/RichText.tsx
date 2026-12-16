import katex from 'katex';
import { useMemo } from 'react';

const TEX_RE = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Текст с формулами: $…$ — в строке, $$…$$ — отдельной строкой.
 * Разметка: **жирный** (может содержать формулы), `код`, пустая строка — новый абзац,
 * строка «- …» — пункт списка, «1. …» — нумерованный пункт.
 */
export function renderRich(text: string): string {
  let bold = false;
  const plain = (s: string, beforeDisplay: boolean, afterDisplay: boolean): string => {
    let t = s;
    if (afterDisplay) t = t.replace(/^[ \t]*\n/, '');
    if (beforeDisplay) t = t.replace(/\n[ \t]*$/, '');
    const parts = escapeHtml(t).split('**');
    let out = '';
    parts.forEach((p, i) => {
      if (i > 0) { out += bold ? '</strong>' : '<strong>'; bold = !bold; }
      out += p
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\n\n+/g, '<span class="para"></span>')
        .replace(/(^|\n)- /g, '$1• ')
        .replace(/\n/g, '<br>');
    });
    return out;
  };
  let html = '';
  let last = 0;
  let prevDisplay = false;
  for (const m of text.matchAll(TEX_RE)) {
    const display = m[1] !== undefined;
    html += plain(text.slice(last, m.index), display, prevDisplay);
    const tex = katex.renderToString(display ? m[1] : m[2], { throwOnError: false, displayMode: display });
    html += tex;
    last = m.index! + m[0].length;
    prevDisplay = display;
  }
  html += plain(text.slice(last), false, prevDisplay);
  if (bold) html += '</strong>';
  return html;
}

export function RichText({ text, className, block = false }: { text: string; className?: string; block?: boolean }) {
  const html = useMemo(() => renderRich(text), [text]);
  const Tag = block ? 'div' : 'span';
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Formula({ tex, display = true }: { tex: string; display?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { throwOnError: false, displayMode: display }), [tex, display]);
  return <div className="formula" dangerouslySetInnerHTML={{ __html: html }} />;
}
