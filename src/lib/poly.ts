/** Многочлены с рациональными коэффициентами: от одной переменной (Poly) и от двух (Poly2). Точное интегрирование. */
import { Q } from './exact';

/** Сумма членов «коэффициент · одночлен» в TeX: 2x^2 - x + \frac{1}{2}. */
export function sumTex(terms: { c: Q; m: string }[], zero = '0'): string {
  const ts = terms.filter((t) => !t.c.isZero());
  if (ts.length === 0) return zero;
  return ts.map((t, i) => {
    const neg = t.c.sign() < 0;
    const a = t.c.abs();
    let body: string;
    if (t.m === '') body = a.tex();
    else if (a.eq(1)) body = t.m;
    else if (a.isInt()) body = `${a.n}${t.m}`;
    else body = `\\frac{${a.n}}{${a.d}}${t.m}`;
    return (neg ? '-' : i === 0 ? '' : '+') + body;
  }).join('');
}

/** То же для mathjs. */
export function sumMath(terms: { c: Q; m: string }[]): string {
  const ts = terms.filter((t) => !t.c.isZero());
  if (ts.length === 0) return '0';
  return ts.map((t) => (t.m === '' ? t.c.math() : `${t.c.math()}*${t.m}`)).join('+');
}

const pw = (v: string, k: number, tex: boolean) => (k === 0 ? '' : k === 1 ? v : tex ? `${v}^{${k}}` : `${v}^${k}`);

export class Poly {
  readonly c: Q[];
  constructor(c: (Q | number)[]) {
    const a = c.map((x) => Q.of(x));
    while (a.length > 1 && a[a.length - 1].isZero()) a.pop();
    this.c = a.length ? a : [new Q(0)];
  }
  static x = new Poly([0, 1]);
  static const(v: Q | number) { return new Poly([v]); }
  /** a·t + b */
  static lin(a: Q | number, b: Q | number) { return new Poly([b, a]); }
  deg(): number { return this.c.length === 1 && this.c[0].isZero() ? -1 : this.c.length - 1; }
  at(i: number): Q { return this.c[i] ?? new Q(0); }
  add(o: Poly | Q | number): Poly {
    const b = o instanceof Poly ? o : Poly.const(o);
    const n = Math.max(this.c.length, b.c.length);
    return new Poly(Array.from({ length: n }, (_, i) => this.at(i).add(b.at(i))));
  }
  sub(o: Poly | Q | number): Poly { const b = o instanceof Poly ? o : Poly.const(o); return this.add(b.scale(-1)); }
  scale(k: Q | number): Poly { return new Poly(this.c.map((x) => x.mul(k))); }
  mul(o: Poly | Q | number): Poly {
    const b = o instanceof Poly ? o : Poly.const(o);
    const out: Q[] = Array.from({ length: this.c.length + b.c.length - 1 }, () => new Q(0));
    this.c.forEach((x, i) => b.c.forEach((y, j) => { out[i + j] = out[i + j].add(x.mul(y)); }));
    return new Poly(out);
  }
  pow(k: number): Poly { let r = Poly.const(1); for (let i = 0; i < k; i++) r = r.mul(this); return r; }
  /** Первообразная с нулевой константой. */
  antideriv(): Poly { return new Poly([0, ...this.c.map((x, i) => x.div(i + 1))]); }
  deriv(): Poly { return new Poly(this.c.slice(1).map((x, i) => x.mul(i + 1))); }
  evalQ(t: Q | number): Q {
    const v = Q.of(t);
    let r = new Q(0);
    for (let i = this.c.length - 1; i >= 0; i--) r = r.mul(v).add(this.c[i]);
    return r;
  }
  eval(t: number): number {
    let r = 0;
    for (let i = this.c.length - 1; i >= 0; i--) r = r * t + this.c[i].value();
    return r;
  }
  /** ∫_a^b. */
  integrate(a: Q | number, b: Q | number): Q { const F = this.antideriv(); return F.evalQ(b).sub(F.evalQ(a)); }
  /** Подстановка t → p(t). */
  compose(p: Poly): Poly {
    let r = Poly.const(0);
    for (let i = this.c.length - 1; i >= 0; i--) r = r.mul(p).add(this.c[i]);
    return r;
  }
  terms(v: string, tex = true): { c: Q; m: string }[] {
    const out: { c: Q; m: string }[] = [];
    for (let i = this.c.length - 1; i >= 0; i--) out.push({ c: this.c[i], m: pw(v, i, tex) });
    return out;
  }
  tex(v = 'x'): string { return sumTex(this.terms(v)); }
  math(v = 'x'): string { return sumMath(this.terms(v, false)); }
  /** TeX в скобках, если это сумма. */
  texP(v = 'x'): string { return this.c.filter((x) => !x.isZero()).length > 1 ? `(${this.tex(v)})` : this.tex(v); }
}

/** Многочлен от x, y: ключ «i,j» → коэффициент при x^i y^j. */
export class Poly2 {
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
  static x = new Poly2([[1, 0, 1]]);
  static y = new Poly2([[0, 1, 1]]);
  static const(c: Q | number) { return new Poly2([[0, 0, c]]); }
  entries(): [number, number, Q][] {
    return [...this.m.entries()].map(([k, v]) => {
      const [i, j] = k.split(',').map(Number);
      return [i, j, v] as [number, number, Q];
    }).sort((a, b) => b[0] + b[1] - (a[0] + a[1]) || b[0] - a[0]);
  }
  add(o: Poly2 | Q | number): Poly2 {
    const b = o instanceof Poly2 ? o : Poly2.const(o);
    return new Poly2([...this.entries(), ...b.entries()]);
  }
  sub(o: Poly2): Poly2 { return this.add(o.scale(-1)); }
  scale(k: Q | number): Poly2 { return new Poly2(this.entries().map(([i, j, c]) => [i, j, c.mul(k)])); }
  mul(o: Poly2): Poly2 {
    const out: [number, number, Q][] = [];
    for (const [i, j, c] of this.entries()) for (const [k, l, d] of o.entries()) out.push([i + k, j + l, c.mul(d)]);
    return new Poly2(out);
  }
  pow(k: number): Poly2 { let r = Poly2.const(1); for (let i = 0; i < k; i++) r = r.mul(this); return r; }
  dx(): Poly2 { return new Poly2(this.entries().filter(([i]) => i > 0).map(([i, j, c]) => [i - 1, j, c.mul(i)])); }
  dy(): Poly2 { return new Poly2(this.entries().filter(([, j]) => j > 0).map(([i, j, c]) => [i, j - 1, c.mul(j)])); }
  /** ∫ dy (константа 0). */
  intY(): Poly2 { return new Poly2(this.entries().map(([i, j, c]) => [i, j + 1, c.div(j + 1)])); }
  intX(): Poly2 { return new Poly2(this.entries().map(([i, j, c]) => [i + 1, j, c.div(i + 1)])); }
  /** Подстановка x = px(t), y = py(t). */
  sub2(px: Poly, py: Poly): Poly {
    let r = Poly.const(0);
    for (const [i, j, c] of this.entries()) r = r.add(px.pow(i).mul(py.pow(j)).scale(c));
    return r;
  }
  eval(x: number, y: number): number {
    let s = 0;
    for (const [i, j, c] of this.entries()) s += c.value() * x ** i * y ** j;
    return s;
  }
  evalQ(x: Q | number, y: Q | number): Q {
    let s = new Q(0);
    for (const [i, j, c] of this.entries()) s = s.add(c.mul(Q.of(x).pow(i)).mul(Q.of(y).pow(j)));
    return s;
  }
  isZero(): boolean { return this.m.size === 0; }
  terms(vx = 'x', vy = 'y', tex = true): { c: Q; m: string }[] {
    return this.entries().map(([i, j, c]) => ({ c, m: pw(vx, i, tex) + (tex ? '' : i && j ? '*' : '') + pw(vy, j, tex) }));
  }
  tex(vx = 'x', vy = 'y'): string { return sumTex(this.terms(vx, vy)); }
  texP(vx = 'x', vy = 'y'): string { return this.m.size > 1 ? `(${this.tex(vx, vy)})` : this.tex(vx, vy); }
  math(vx = 'x', vy = 'y'): string { return sumMath(this.terms(vx, vy, false)); }
}
