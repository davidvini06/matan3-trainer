/** Все формулы (билеты, условия, подсказки, решения, эталоны) должны разбираться KaTeX без ошибок. */
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { CARDS, TICKETS } from '../src/data/tickets';
import { GENERATORS, HIDDEN } from '../src/gen';
import { makeProblem } from '../src/gen/runner';

const TEX_RE = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;

function texErrors(text: string): string[] {
  const errs: string[] = [];
  for (const m of text.matchAll(TEX_RE)) {
    const src = m[1] ?? m[2];
    try {
      katex.renderToString(src, { throwOnError: true, displayMode: m[1] !== undefined });
    } catch (e) {
      errs.push(`${src.slice(0, 120)} → ${(e as Error).message.slice(0, 120)}`);
    }
  }
  // непарный доллар
  const stripped = text.replace(TEX_RE, '');
  if (stripped.includes('$')) errs.push(`непарный $: ${text.slice(0, 120)}`);
  return errs;
}

function rawTex(src: string): string[] {
  try { katex.renderToString(src, { throwOnError: true, displayMode: true }); return []; } catch (e) { return [`${src.slice(0, 120)} → ${(e as Error).message.slice(0, 100)}`]; }
}

describe('билеты', () => {
  it('35 билетов по порядку', () => {
    expect(TICKETS.map((t) => t.n)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
  });
  for (const t of TICKETS) {
    it(`билет ${t.n}`, () => {
      const errs = [t.title, t.theory, t.proof ?? '', ...t.know, ...t.can, ...t.questions.flatMap((q) => [q.q, q.a])].flatMap(texErrors);
      errs.push(...t.formulas.flatMap((f) => rawTex(f.tex)));
      expect(errs).toEqual([]);
      expect(t.questions.length).toBeGreaterThanOrEqual(2);
      expect(t.formulas.length).toBeGreaterThanOrEqual(1);
    });
  }
  it('карточки', () => {
    expect(CARDS.length).toBeGreaterThan(100);
    expect(CARDS.flatMap((c) => [...texErrors(c.front), ...texErrors(c.back)])).toEqual([]);
  });
});

describe('тексты задач', () => {
  for (const g of [...GENERATORS, ...HIDDEN]) {
    it(g.id, () => {
      const errs: string[] = [...texErrors(g.title), ...texErrors(g.blurb)];
      for (let s = 1; s <= 25; s++) {
        const p = makeProblem(g, s * 104729);
        for (const t of [p.statement, ...p.hints, ...p.steps]) errs.push(...texErrors(t).map((e) => `[${s}] ${e}`));
        for (const f of p.fields) {
          errs.push(...texErrors(f.label));
          if (f.kind !== 'choice' && f.kind !== 'self' && f.tex) errs.push(...rawTex(f.tex));
          if (f.kind === 'choice') for (const o of f.options) errs.push(...texErrors(o.label));
          if (f.kind === 'expr' && f.prefix) errs.push(...rawTex(f.prefix));
        }
      }
      expect(errs.slice(0, 8)).toEqual([]);
    });
  }
});
