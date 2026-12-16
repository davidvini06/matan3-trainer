/**
 * Точные ряды Лорана в точке: функции — произведения степеней «атомов»
 * (многочлены и суммы экспонент: sin, cos, sh, ch, e^{λz}, 1 − cos z, e^z − 1).
 * Отсюда — порядок нуля/полюса, тип особой точки, вычет как c₋₁. Коэффициенты — точные (Ex).
 */
import { CQ, Ex, NotNice, Q, q } from './exact';
import { C } from './numeric';

/** e^w для w = m + iθπ (m — целое, θ — доля π со знаменателем 1, 2, 3, 4, 6). */
export function expEx(w: Ex): Ex {
  let re = new Q(0), th = new Q(0);
  for (const t of w.terms) {
    if (t.e !== 0 || t.sq !== 1) throw new NotNice('exp: не тот показатель');
    if (t.pi === 0) {
      if (!t.c.im.isZero()) throw new NotNice('exp: мнимая часть без π');
      re = re.add(t.c.re);
    } else if (t.pi === 1) {
      if (!t.c.re.isZero()) throw new NotNice('exp: e^π');
      th = th.add(t.c.im);
    } else throw new NotNice('exp: π^k');
  }
  if (!re.isInt()) throw new NotNice('exp: дробный показатель');
  const d = th.d;
  if (![1, 2, 3, 4, 6].includes(d)) throw new NotNice('exp: угол');
  // cos θπ + i sin θπ
  const t2 = th.sub(new Q(Math.floor(th.value() / 2) * 2));
  const table: Record<string, [Ex, Ex]> = {
    '0': [Ex.of(1), Ex.of(0)], '1/6': [Ex.sqrt(3, q(1, 2)), Ex.of(q(1, 2))], '1/4': [Ex.sqrt(2, q(1, 2)), Ex.sqrt(2, q(1, 2))],
    '1/3': [Ex.of(q(1, 2)), Ex.sqrt(3, q(1, 2))], '1/2': [Ex.of(0), Ex.of(1)],
  };
  let t = t2, sc = 1, ss = 1;
  if (t.value() >= 1) { t = t.sub(1); sc = -1; ss = -1; }
  if (t.value() > 0.5) { t = new Q(1).sub(t); sc = -sc; }
  const [c, s] = table[t.toString()];
  return c.scale(sc).add(s.scale(ss).mul(Ex.i())).mul(Ex.e(1, re.n));
}

export interface Atom {
  /** TeX множителя (уже в скобках, если нужно): (z-1), \cos z. */
  tex: string;
  math: string;
  num: (z: C) => C;
  /** Коэффициенты Тейлора в точке a: c_0 … c_{n−1}. */
  taylor: (a: Ex, n: number) => Ex[];
  /** Нули в круге |z − center| < R (для поиска особых точек). */
  zeros: (center: C, R: number) => Ex[];
  /** Многочлен (а не трансцендентная функция). */
  poly?: CQ[];
}

/** Многочлен по коэффициентам (c[k] при z^k) и известным корням. */
export function polyAtom(coefs: (CQ | Q | number)[], roots: Ex[], tex: string): Atom {
  const c = coefs.map((x) => CQ.of(x));
  const num = (z: C) => c.reduceRight((acc, k) => acc.mul(z).add(new C(k.re.value(), k.im.value())), new C(0));
  return {
    tex, poly: c,
    math: c.map((k, i) => `${k.math()}*z^${i}`).join('+'),
    num,
    taylor: (a, n) => {
      // p(a + t): Горнер с рядами
      let s: Ex[] = Array.from({ length: n }, () => Ex.of(0));
      for (let i = c.length - 1; i >= 0; i--) {
        const out: Ex[] = Array.from({ length: n }, () => Ex.of(0));
        for (let k = 0; k < n; k++) {
          out[k] = out[k].add(s[k].mul(a));
          if (k + 1 < n) out[k + 1] = out[k + 1].add(s[k]);
        }
        out[0] = out[0].add(Ex.of(c[i]));
        s = out;
      }
      return s;
    },
    zeros: (center, R) => roots.filter((r) => exC(r).sub(center).abs() < R),
  };
}

/** z − b. */
export function linAtom(b: Ex): Atom {
  const bt = b.isZero() ? 'z' : `(z${b.tex().startsWith('-') ? '+' + b.neg().tex() : '-' + b.tex()})`;
  const a = polyAtom([0, 1], [], bt);
  const bc = exC(b);
  return {
    ...a, poly: undefined,
    math: `(z-(${b.math()}))`,
    num: (z) => z.sub(bc),
    taylor: (p, n) => [p.sub(b), Ex.of(1), ...Array.from({ length: Math.max(0, n - 2) }, () => Ex.of(0))].slice(0, n),
    zeros: (center, R) => (bc.sub(center).abs() < R ? [b] : []),
  };
}

export function exC(x: Ex): C {
  const [re, im] = x.value();
  return new C(re, im);
}

/** Σ k_j e^{λ_j z} + c0. */
function expSum(terms: [CQ, CQ][], c0: CQ, meta: { tex: string; math: string; zeros: (center: C, R: number) => Ex[] }): Atom {
  return {
    ...meta,
    num: (z) => terms.reduce((acc, [k, l]) => acc.add(new C(l.re.value(), l.im.value()).mul(z).exp().mul(new C(k.re.value(), k.im.value()))), new C(c0.re.value(), c0.im.value())),
    taylor: (a, n) => {
      const out: Ex[] = Array.from({ length: n }, () => Ex.of(0));
      for (const [k, l] of terms) {
        let cur = expEx(Ex.of(l).mul(a)).scale(k); // k·e^{λa}
        for (let m = 0; m < n; m++) {
          out[m] = out[m].add(cur);
          cur = cur.scale(l).scale(q(1, m + 1));
        }
      }
      out[0] = out[0].add(c0);
      return out;
    },
  };
}

const I1 = CQ.i, H = q(1, 2);
/** Нули вида base + k·step в круге. */
function lattice(base: Ex, step: Ex): (center: C, R: number) => Ex[] {
  return (center, R) => {
    const out: Ex[] = [];
    for (let k = -40; k <= 40; k++) {
      const z = base.add(step.scale(k));
      if (exC(z).sub(center).abs() < R) out.push(z);
    }
    return out;
  };
}

export const SIN = expSum([[new CQ(q(0), q(-1, 2)), I1], [new CQ(q(0), H), I1.neg()]], CQ.of(0), { tex: '\\sin z', math: 'sin(z)', zeros: lattice(Ex.of(0), Ex.pi()) });
export const COS = expSum([[CQ.of(H), I1], [CQ.of(H), I1.neg()]], CQ.of(0), { tex: '\\cos z', math: 'cos(z)', zeros: lattice(Ex.pi(H), Ex.pi()) });
export const SINH = expSum([[CQ.of(H), CQ.of(1)], [CQ.of(q(-1, 2)), CQ.of(-1)]], CQ.of(0), { tex: '\\operatorname{sh} z', math: 'sinh(z)', zeros: lattice(Ex.of(0), Ex.pi().mul(Ex.i())) });
export const COSH = expSum([[CQ.of(H), CQ.of(1)], [CQ.of(H), CQ.of(-1)]], CQ.of(0), { tex: '\\operatorname{ch} z', math: 'cosh(z)', zeros: lattice(Ex.pi(H).mul(Ex.i()), Ex.pi().mul(Ex.i())) });
export const ONE_MINUS_COS = expSum([[CQ.of(q(-1, 2)), I1], [CQ.of(q(-1, 2)), I1.neg()]], CQ.of(1), { tex: '(1-\\cos z)', math: '(1-cos(z))', zeros: lattice(Ex.of(0), Ex.pi(2)) });
export const EXP_MINUS_1 = expSum([[CQ.of(1), CQ.of(1)]], CQ.of(-1), { tex: '(e^z-1)', math: '(exp(z)-1)', zeros: lattice(Ex.of(0), Ex.pi(2).mul(Ex.i())) });
/** e^{λz}. */
export function expAtom(l: CQ): Atom {
  const lt = l.eq(1) ? 'z' : l.eq(-1) ? '-z' : l.eq(CQ.i) ? 'iz' : l.eq(CQ.i.neg()) ? '-iz' : `${l.tex()}z`;
  return expSum([[CQ.of(1), l]], CQ.of(0), { tex: `e^{${lt}}`, math: `exp(${l.math()}*z)`, zeros: () => [] });
}

// ---------- ряды ----------

export class Series {
  /** f = Σ c[k] (z − a)^{v + k}. */
  constructor(readonly v: number, readonly c: Ex[]) {}
  static fromTaylor(c: Ex[]): Series {
    let k = 0;
    while (k < c.length && c[k].isZero()) k++;
    if (k === c.length) throw new NotNice('нулевой ряд');
    return new Series(k, c.slice(k));
  }
  get n(): number { return this.c.length; }
  mul(o: Series): Series {
    const n = Math.min(this.n, o.n);
    const out: Ex[] = Array.from({ length: n }, () => Ex.of(0));
    for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) out[i + j] = out[i + j].add(this.c[i].mul(o.c[j]));
    return new Series(this.v + o.v, out);
  }
  inv(): Series {
    const b0 = this.c[0].inv();
    const out: Ex[] = [b0];
    for (let m = 1; m < this.n; m++) {
      let s = Ex.of(0);
      for (let k = 1; k <= m; k++) s = s.add(this.c[k].mul(out[m - k]));
      out.push(s.mul(b0).neg());
    }
    return new Series(-this.v, out);
  }
  pow(k: number): Series {
    let r = new Series(0, [Ex.of(1), ...Array.from({ length: this.n - 1 }, () => Ex.of(0))]);
    const b = k < 0 ? this.inv() : this;
    for (let i = 0; i < Math.abs(k); i++) r = r.mul(b);
    return r;
  }
  /** Коэффициент при (z − a)^p. */
  coef(p: number): Ex {
    const k = p - this.v;
    if (k < 0) return Ex.of(0);
    if (k >= this.n) throw new Error('мало членов ряда');
    return this.c[k];
  }
}

export interface Factor { atom: Atom; pow: number }

/** Функция — произведение степеней атомов (с постоянным множителем). */
export class Fn {
  constructor(readonly factors: Factor[], readonly k: Ex = Ex.of(1)) {}
  num(z: C): C {
    let r = exC(this.k);
    for (const f of this.factors) r = r.mul(f.atom.num(z).pow(f.pow));
    return r;
  }
  /** Ряд Лорана в точке a с n членами (начиная с младшего). */
  series(a: Ex, n = 10): Series {
    const extra = this.factors.reduce((s, f) => s + Math.abs(f.pow) * 3, 0);
    let s = new Series(0, [this.k, ...Array.from({ length: n + extra - 1 }, () => Ex.of(0))]);
    for (const f of this.factors) s = s.mul(Series.fromTaylor(f.atom.taylor(a, n + extra)).pow(f.pow));
    return new Series(s.v, s.c.slice(0, n));
  }
  /** Особые точки (нули знаменателя) в круге. */
  candidates(center: C, R: number): Ex[] {
    const out: Ex[] = [];
    for (const f of this.factors) if (f.pow < 0) for (const z of f.atom.zeros(center, R)) if (!out.some((w) => exC(w).sub(exC(z)).abs() < 1e-9)) out.push(z);
    return out;
  }
  tex(): string {
    // трансцендентные множители (\\cos z) — в конец, как в тетради: (z-1)^2\\cos z
    const ord = [...this.factors].sort((a, b) => Number(a.atom.tex.startsWith('\\')) - Number(b.atom.tex.startsWith('\\')));
    const num = ord.filter((f) => f.pow > 0).map((f) => (f.pow === 1 ? f.atom.tex : `${f.atom.tex}^{${f.pow}}`)).join('');
    const den = ord.filter((f) => f.pow < 0).map((f) => (f.pow === -1 ? f.atom.tex : `${f.atom.tex.startsWith('\\') ? `(${f.atom.tex})` : f.atom.tex}^{${-f.pow}}`)).join('');
    const k = this.k.tex();
    const numT = (k === '1' ? '' : k === '-1' ? '-' : k) + (num || (k === '1' || k === '-1' ? '1' : ''));
    return den ? `\\dfrac{${numT === '-' ? '-1' : numT}}{${den}}` : numT;
  }
  math(): string {
    return [`(${this.k.math()})`, ...this.factors.map((f) => `(${f.atom.math})^(${f.pow})`)].join('*');
  }
}

/** Тип изолированной особой точки по ряду: устранимая / полюс порядка k. */
export function classify(s: Series): { kind: 'removable' } | { kind: 'pole'; order: number } {
  return s.v >= 0 ? { kind: 'removable' } : { kind: 'pole', order: -s.v };
}
