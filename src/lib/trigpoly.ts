/** Многочлены от cos t, sin t: ключ «m,n» → коэффициент при cos^m t · sin^n t. Для параметризаций окружностей и эллипсов. */
import { Ex, Q } from './exact';
import { Poly2 } from './poly';
import { trigInt } from './trig';

export class TrigPoly {
  readonly m: Map<string, Q>;
  constructor(entries: [number, number, Q | number][] = []) {
    this.m = new Map();
    for (const [i, j, c] of entries) {
      const k = `${i},${j}`;
      const v = (this.m.get(k) ?? new Q(0)).add(Q.of(c));
      if (v.isZero()) this.m.delete(k);
      else this.m.set(k, v);
    }
  }
  static cos = new TrigPoly([[1, 0, 1]]);
  static sin = new TrigPoly([[0, 1, 1]]);
  static const(c: Q | number) { return new TrigPoly([[0, 0, c]]); }
  entries(): [number, number, Q][] {
    return [...this.m.entries()].map(([k, v]) => { const [i, j] = k.split(',').map(Number); return [i, j, v] as [number, number, Q]; });
  }
  add(o: TrigPoly): TrigPoly { return new TrigPoly([...this.entries(), ...o.entries()]); }
  scale(k: Q | number): TrigPoly { return new TrigPoly(this.entries().map(([i, j, c]) => [i, j, c.mul(k)])); }
  mul(o: TrigPoly): TrigPoly {
    const out: [number, number, Q][] = [];
    for (const [i, j, c] of this.entries()) for (const [k, l, d] of o.entries()) out.push([i + k, j + l, c.mul(d)]);
    return new TrigPoly(out);
  }
  pow(k: number): TrigPoly { let r = TrigPoly.const(1); for (let i = 0; i < k; i++) r = r.mul(this); return r; }
  /** ∫_{απ}^{βπ}. */
  integrate(alpha: Q, beta: Q): Ex {
    let s = Ex.of(0);
    for (const [i, j, c] of this.entries()) s = s.add(trigInt(i, j, alpha, beta).scale(c));
    return s;
  }
  eval(t: number): number {
    let s = 0;
    for (const [i, j, c] of this.entries()) s += c.value() * Math.cos(t) ** i * Math.sin(t) ** j;
    return s;
  }
  tex(v = 't'): string {
    const es = this.entries().sort((a, b) => b[0] + b[1] - a[0] - a[1]);
    if (es.length === 0) return '0';
    return es.map(([i, j, c], idx) => {
      const mon = `${i ? `\\cos${i > 1 ? `^{${i}}` : ''} ${v}` : ''}${i && j ? '\\,' : ''}${j ? `\\sin${j > 1 ? `^{${j}}` : ''} ${v}` : ''}`;
      const neg = c.sign() < 0;
      const a = c.abs();
      const coef = mon && a.eq(1) ? '' : a.tex();
      return `${neg ? '-' : idx ? '+' : ''}${coef}${mon}`;
    }).join('');
  }
}

/** P(x, y) при x = cx + a·cos t, y = cy + b·sin t. */
export function poly2OnEllipse(P: Poly2, cx: Q | number, cy: Q | number, a: Q | number, b: Q | number): TrigPoly {
  const X = TrigPoly.const(cx).add(TrigPoly.cos.scale(a));
  const Y = TrigPoly.const(cy).add(TrigPoly.sin.scale(b));
  let r = new TrigPoly();
  for (const [i, j, c] of P.entries()) r = r.add(X.pow(i).mul(Y.pow(j)).scale(c));
  return r;
}
