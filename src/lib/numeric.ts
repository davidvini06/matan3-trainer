/** Численные методы для самопроверки генераторов: комплексные числа, квадратуры, контурные интегралы. */

export class C {
  constructor(readonly re: number, readonly im = 0) {}
  static of(x: number | C | [number, number]): C {
    if (x instanceof C) return x;
    if (Array.isArray(x)) return new C(x[0], x[1]);
    return new C(x, 0);
  }
  static polar(r: number, t: number): C { return new C(r * Math.cos(t), r * Math.sin(t)); }
  static I = new C(0, 1);
  add(o: C | number): C { const b = C.of(o); return new C(this.re + b.re, this.im + b.im); }
  sub(o: C | number): C { const b = C.of(o); return new C(this.re - b.re, this.im - b.im); }
  mul(o: C | number): C { const b = C.of(o); return new C(this.re * b.re - this.im * b.im, this.re * b.im + this.im * b.re); }
  div(o: C | number): C {
    const b = C.of(o);
    const d = b.re * b.re + b.im * b.im;
    return new C((this.re * b.re + this.im * b.im) / d, (this.im * b.re - this.re * b.im) / d);
  }
  neg(): C { return new C(-this.re, -this.im); }
  conj(): C { return new C(this.re, -this.im); }
  abs(): number { return Math.hypot(this.re, this.im); }
  arg(): number { return Math.atan2(this.im, this.re); }
  exp(): C { return C.polar(Math.exp(this.re), this.im); }
  log(): C { return new C(Math.log(this.abs()), this.arg()); }
  sin(): C { return new C(Math.sin(this.re) * Math.cosh(this.im), Math.cos(this.re) * Math.sinh(this.im)); }
  cos(): C { return new C(Math.cos(this.re) * Math.cosh(this.im), -Math.sin(this.re) * Math.sinh(this.im)); }
  sinh(): C { return new C(Math.sinh(this.re) * Math.cos(this.im), Math.cosh(this.re) * Math.sin(this.im)); }
  cosh(): C { return new C(Math.cosh(this.re) * Math.cos(this.im), Math.sinh(this.re) * Math.sin(this.im)); }
  pow(k: number): C {
    let r = new C(1);
    const b = k < 0 ? new C(1).div(this) : this;
    for (let j = 0; j < Math.abs(k); j++) r = r.mul(b);
    return r;
  }
  sqrt(): C { return C.polar(Math.sqrt(this.abs()), this.arg() / 2); }
  scale(k: number): C { return new C(this.re * k, this.im * k); }
  isFinite(): boolean { return Number.isFinite(this.re) && Number.isFinite(this.im); }
}

export function near(a: C | number | [number, number], b: C | number | [number, number], tol = 1e-6): boolean {
  const x = C.of(a), y = C.of(b);
  if (!x.isFinite() || !y.isFinite()) return false;
  return x.sub(y).abs() <= tol * Math.max(1, y.abs());
}

// ---------- квадратуры ----------

/** Узлы и веса Гаусса–Лежандра на [-1, 1] (метод Ньютона). */
function gaussLegendre(n: number): [number[], number[]] {
  const x: number[] = [], w: number[] = [];
  for (let i = 1; i <= n; i++) {
    let z = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5));
    let pp = 0;
    for (let it = 0; it < 100; it++) {
      let p1 = 1, p2 = 0;
      for (let j = 1; j <= n; j++) {
        const p3 = p2;
        p2 = p1;
        p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1);
      const z1 = z;
      z = z1 - p1 / pp;
      if (Math.abs(z - z1) < 1e-15) break;
    }
    x.push(z);
    w.push(2 / ((1 - z * z) * pp * pp));
  }
  return [x, w];
}

const GL = gaussLegendre(20);

/** ∫_a^b f — составная квадратура Гаусса (pieces кусков по 20 узлов). Для гладких функций точность ~1e-12. */
export function integrate(f: (x: number) => number, a: number, b: number, pieces = 16): number {
  if (a === b) return 0;
  const [xs, ws] = GL;
  const h = (b - a) / pieces;
  let s = 0;
  for (let k = 0; k < pieces; k++) {
    const m = a + h * (k + 0.5);
    for (let j = 0; j < xs.length; j++) s += ws[j] * f(m + (h / 2) * xs[j]);
  }
  return (s * h) / 2;
}

/** То же для комплекснозначной функции. */
export function integrateC(f: (t: number) => C, a: number, b: number, pieces = 16): C {
  const re = integrate((t) => f(t).re, a, b, pieces);
  const im = integrate((t) => f(t).im, a, b, pieces);
  return new C(re, im);
}

/**
 * Интеграл с особенностью вида √ на концах: замена x = a + (b−a)(1 − cos θ)/2 убирает корневые особенности.
 */
export function integrateSqrtEnds(f: (x: number) => number, a: number, b: number, pieces = 32): number {
  const L = b - a;
  return integrate((th) => f(a + (L * (1 - Math.cos(th))) / 2) * (L / 2) * Math.sin(th), 0, Math.PI, pieces);
}

/** ∬ f по области a ≤ t ≤ b, lo(t) ≤ s ≤ hi(t); f(t, s) в порядке (внешняя, внутренняя). */
export function integrate2(f: (t: number, s: number) => number, a: number, b: number, lo: (t: number) => number, hi: (t: number) => number, pieces = 24): number {
  return integrateSqrtEnds((t) => {
    const l = lo(t), h = hi(t);
    return integrate((s) => f(t, s), l, h, 4);
  }, a, b, pieces);
}

/** ∮ f dz по окружности |z − c| = r против часовой стрелки (формула трапеций — спектральная точность). */
export function contour(f: (z: C) => C, c: C | number, r: number, n = 2048): C {
  const cc = C.of(c);
  let s = new C(0);
  for (let k = 0; k < n; k++) {
    const t = (2 * Math.PI * k) / n;
    const e = C.polar(1, t);
    const z = cc.add(e.scale(r));
    const dz = e.mul(C.I).scale(r);
    s = s.add(f(z).mul(dz));
  }
  return s.scale((2 * Math.PI) / n);
}

/** Вычет численно: (1/2πi) ∮ по маленькой окружности. */
export function residueNum(f: (z: C) => C, a: C | number, r = 0.05): C {
  return contour(f, a, r).div(new C(0, 2 * Math.PI));
}

/** ∫_L f(z) dz по параметризации z(t), t ∈ [a, b]. */
export function pathIntegral(f: (z: C) => C, z: (t: number) => C, dz: (t: number) => C, a: number, b: number, pieces = 32): C {
  return integrateC((t) => f(z(t)).mul(dz(t)), a, b, pieces);
}
