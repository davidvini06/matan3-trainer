import { expect, it } from 'vitest';
import { COS, Fn, linAtom } from '../src/lib/series';
import { Ex, q } from '../src/lib/exact';
import { residueNum, C } from '../src/lib/numeric';
it('кр3 №2', () => {
  const f = new Fn([{ atom: COS, pow: 1 }, { atom: linAtom(Ex.of(0)), pow: -2 }, { atom: linAtom(Ex.pi(q(1, 2))), pow: -2 }]);
  const s0 = f.series(Ex.of(0));
  console.log(s0.v, s0.coef(-1).tex(), f.tex());
  const s1 = f.series(Ex.pi(q(1, 2)));
  console.log(s1.v, s1.coef(-1).tex());
  console.log(residueNum((z: C) => f.num(z), 0).re, 16 / Math.PI ** 3);
  expect(s0.coef(-1).value()[0]).toBeCloseTo(16 / Math.PI ** 3, 10);
});
