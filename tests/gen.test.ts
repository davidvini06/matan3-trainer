import { describe, expect, it } from 'vitest';
import { GENERATORS, HIDDEN } from '../src/gen';
import { makeProblem, stats } from '../src/gen/runner';
import { checkAll, referenceInput } from '../src/lib/check';

const SEEDS = Number(process.env.SEEDS ?? 40);

describe('генераторы: самопроверка без расхождений', () => {
  for (const g of [...GENERATORS, ...HIDDEN]) {
    it(g.id, () => {
      const before = stats.mismatches;
      const seen = new Set<string>();
      for (let s = 1; s <= SEEDS; s++) {
        const p = makeProblem(g, s * 7919);
        expect(p.fields.length).toBeGreaterThan(0);
        expect(p.steps.length).toBeGreaterThan(0);
        // эталон принимается проверкой
        const res = checkAll(p.fields, p.fields.map(referenceInput));
        expect(res.map((r) => r.status)).toEqual(p.fields.map(() => 'correct'));
        seen.add(p.statement);
      }
      if (stats.mismatches !== before) console.error(stats.lastMismatch);
      expect(stats.mismatches - before).toBe(0);
      // генератор действительно даёт разные варианты
      expect(seen.size).toBeGreaterThan(Math.min(5, SEEDS / 4));
    });
  }
});
