/**
 * Точная арифметика для эталонных ответов.
 *  Q  — рациональное число;
 *  CQ — комплексное рациональное (a + bi);
 *  Ex — сумма членов  c · π^p · e^r · √s  (c ∈ CQ, p, r — целые, s — бесквадратное натуральное).
 * Этого хватает почти на все ответы курса: −4/3, 3π/2, 16/π³, π/(4e), 2πi·(…), √2/2 …
 * Деление возможно только на одночлен; иначе бросается NotNice — генератор отбрасывает вариант.
 */

/** Вариант задачи «некрасивый» или не выражается точно — генератор берёт другой. */
export class NotNice extends Error {
  constructor(msg = 'not nice') {
    super(msg);
  }
}

function gcdB(a: bigint, b: bigint): bigint {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b) [a, b] = [b, a % b];
  return a;
}

const LIMIT = 10n ** 60n;
const toB = (x: number | bigint) => (typeof x === 'bigint' ? x : BigInt(x));

/** Рациональное число на BigInt (факториалы и степени π в рядах быстро растут). */
export class Q {
  readonly N: bigint;
  readonly D: bigint;
  constructor(n: number | bigint, d: number | bigint = 1) {
    if (typeof n === 'number' && !Number.isInteger(n)) throw new Error(`Q: не целое ${n}`);
    if (typeof d === 'number' && !Number.isInteger(d)) throw new Error(`Q: не целое ${d}`);
    let N = toB(n), D = toB(d);
    if (D === 0n) throw new NotNice('division by zero');
    if (D < 0n) { N = -N; D = -D; }
    const g = gcdB(N, D) || 1n;
    N /= g; D /= g;
    if (N > LIMIT || -N > LIMIT || D > LIMIT) throw new NotNice('overflow');
    this.N = N;
    this.D = D;
  }
  /** Числитель и знаменатель как обычные числа (для небольших значений). */
  get n(): number { return Number(this.N); }
  get d(): number { return Number(this.D); }
  static of(x: number | Q): Q {
    if (x instanceof Q) return x;
    if (Number.isInteger(x)) return new Q(x);
    for (const den of [2, 3, 4, 5, 6, 8, 9, 10, 12, 16, 20, 25, 100, 1000]) {
      const n = Math.round(x * den);
      if (Math.abs(n / den - x) < 1e-12) return new Q(n, den);
    }
    throw new Error(`Q.of: ${x}`);
  }
  add(o: Q | number): Q { const b = Q.of(o); return new Q(this.N * b.D + b.N * this.D, this.D * b.D); }
  sub(o: Q | number): Q { const b = Q.of(o); return new Q(this.N * b.D - b.N * this.D, this.D * b.D); }
  mul(o: Q | number): Q { const b = Q.of(o); return new Q(this.N * b.N, this.D * b.D); }
  div(o: Q | number): Q { const b = Q.of(o); return new Q(this.N * b.D, this.D * b.N); }
  neg(): Q { return new Q(-this.N, this.D); }
  inv(): Q { return new Q(this.D, this.N); }
  pow(k: number): Q {
    let r = new Q(1);
    const b = k < 0 ? this.inv() : this;
    for (let i = 0; i < Math.abs(k); i++) r = r.mul(b);
    return r;
  }
  isZero(): boolean { return this.N === 0n; }
  isInt(): boolean { return this.D === 1n; }
  eq(o: Q | number): boolean { const b = Q.of(o); return this.N === b.N && this.D === b.D; }
  sign(): number { return this.N > 0n ? 1 : this.N < 0n ? -1 : 0; }
  abs(): Q { return new Q(this.N < 0n ? -this.N : this.N, this.D); }
  value(): number { return Number(this.N) / Number(this.D); }
  tex(): string {
    if (this.D === 1n) return this.N.toString();
    const a = this.N < 0n ? -this.N : this.N;
    return `${this.N < 0n ? '-' : ''}\\frac{${a}}{${this.D}}`;
  }
  math(): string {
    return this.D === 1n ? (this.N < 0n ? `(${this.N})` : this.N.toString()) : `(${this.N}/${this.D})`;
  }
  toString(): string { return this.D === 1n ? this.N.toString() : `${this.N}/${this.D}`; }
}

export const q = (n: number, d = 1) => new Q(n, d);

export class CQ {
  constructor(readonly re: Q, readonly im: Q = new Q(0)) {}
  static of(x: number | Q | CQ): CQ {
    if (x instanceof CQ) return x;
    return new CQ(Q.of(x));
  }
  static i = new CQ(new Q(0), new Q(1));
  add(o: CQ | Q | number): CQ { const b = CQ.of(o); return new CQ(this.re.add(b.re), this.im.add(b.im)); }
  sub(o: CQ | Q | number): CQ { const b = CQ.of(o); return new CQ(this.re.sub(b.re), this.im.sub(b.im)); }
  mul(o: CQ | Q | number): CQ {
    const b = CQ.of(o);
    return new CQ(this.re.mul(b.re).sub(this.im.mul(b.im)), this.re.mul(b.im).add(this.im.mul(b.re)));
  }
  neg(): CQ { return new CQ(this.re.neg(), this.im.neg()); }
  conj(): CQ { return new CQ(this.re, this.im.neg()); }
  abs2(): Q { return this.re.mul(this.re).add(this.im.mul(this.im)); }
  inv(): CQ {
    const m = this.abs2();
    if (m.isZero()) throw new NotNice('1/0');
    return new CQ(this.re.div(m), this.im.neg().div(m));
  }
  div(o: CQ | Q | number): CQ { return this.mul(CQ.of(o).inv()); }
  pow(k: number): CQ {
    let r = CQ.of(1);
    const b = k < 0 ? this.inv() : this;
    for (let j = 0; j < Math.abs(k); j++) r = r.mul(b);
    return r;
  }
  isZero(): boolean { return this.re.isZero() && this.im.isZero(); }
  isReal(): boolean { return this.im.isZero(); }
  eq(o: CQ | Q | number): boolean { const b = CQ.of(o); return this.re.eq(b.re) && this.im.eq(b.im); }
  value(): [number, number] { return [this.re.value(), this.im.value()]; }
  /** TeX: 2-3i, -i, \frac{1}{2}i. */
  tex(): string {
    const re = this.re, im = this.im;
    if (im.isZero()) return re.tex();
    const imPart = im.eq(1) ? 'i' : im.eq(-1) ? '-i' : `${im.tex()}i`;
    if (re.isZero()) return imPart;
    return `${re.tex()}${imPart.startsWith('-') ? '' : '+'}${imPart}`;
  }
  math(): string {
    if (this.im.isZero()) return this.re.math();
    if (this.re.isZero()) return `(${this.im.math()}*i)`;
    return `(${this.re.math()}+${this.im.math()}*i)`;
  }
}

/** Разложение на множители: s = k²·m, m бесквадратное. */
function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function sqrtSplit(s: number): [number, number] {
  if (!Number.isInteger(s) || s < 0) throw new Error(`sqrt(${s})`);
  if (s === 0) return [0, 1];
  let k = 1, m = s;
  for (let p = 2; p * p <= m; p++) {
    while (m % (p * p) === 0) { m /= p * p; k *= p; }
  }
  return [k, m];
}

interface Term { c: CQ; pi: number; e: number; sq: number }
const key = (t: { pi: number; e: number; sq: number }) => `${t.pi}|${t.e}|${t.sq}`;

export class Ex {
  readonly terms: Term[];
  constructor(terms: Term[] = []) {
    const m = new Map<string, Term>();
    for (const t of terms) {
      if (t.c.isZero()) continue;
      const k = key(t);
      const prev = m.get(k);
      m.set(k, prev ? { ...t, c: prev.c.add(t.c) } : t);
    }
    this.terms = [...m.values()].filter((t) => !t.c.isZero())
      .sort((a, b) => a.sq - b.sq || b.pi - a.pi || b.e - a.e);
  }
  static zero = new Ex();
  static of(x: number | Q | CQ | Ex): Ex {
    if (x instanceof Ex) return x;
    return new Ex([{ c: CQ.of(x), pi: 0, e: 0, sq: 1 }]);
  }
  static pi(c: number | Q | CQ = 1, p = 1): Ex { return new Ex([{ c: CQ.of(c), pi: p, e: 0, sq: 1 }]); }
  static e(c: number | Q | CQ = 1, r = 1): Ex { return new Ex([{ c: CQ.of(c), pi: 0, e: r, sq: 1 }]); }
  static i(c: number | Q = 1): Ex { return Ex.of(new CQ(new Q(0), Q.of(c))); }
  /** c·√s с упрощением. */
  static sqrt(s: number, c: number | Q | CQ = 1): Ex {
    const [k, m] = sqrtSplit(s);
    return new Ex([{ c: CQ.of(c).mul(k), pi: 0, e: 0, sq: m }]);
  }
  static term(c: number | Q | CQ, pi = 0, e = 0, sq = 1): Ex { return new Ex([{ c: CQ.of(c), pi, e, sq }]); }

  add(o: Ex | number | Q | CQ): Ex { return new Ex([...this.terms, ...Ex.of(o).terms]); }
  sub(o: Ex | number | Q | CQ): Ex { return this.add(Ex.of(o).neg()); }
  neg(): Ex { return new Ex(this.terms.map((t) => ({ ...t, c: t.c.neg() }))); }
  mul(o: Ex | number | Q | CQ): Ex {
    const b = Ex.of(o);
    const out: Term[] = [];
    for (const s of this.terms) {
      for (const t of b.terms) {
        const [k, m] = sqrtSplit(s.sq * t.sq / gcd(s.sq, t.sq) ** 2);
        out.push({ c: s.c.mul(t.c).mul(k * gcd(s.sq, t.sq)), pi: s.pi + t.pi, e: s.e + t.e, sq: m });
      }
    }
    return new Ex(out);
  }
  /** Обратное только к одночлену. */
  inv(): Ex {
    if (this.terms.length !== 1) throw new NotNice('inverse of sum');
    const t = this.terms[0];
    // 1/√s = √s / s
    return new Ex([{ c: t.c.inv().div(t.sq), pi: -t.pi, e: -t.e, sq: t.sq }]);
  }
  div(o: Ex | number | Q | CQ): Ex {
    const b = Ex.of(o);
    // деление на сумму с общими множителями: (a+b)/(c) — ок; (x)/(a+b) — только если делится нацело как скаляр
    if (b.terms.length === 1) return this.mul(b.inv());
    const ratio = this.ratioTo(b);
    if (ratio) return Ex.of(ratio);
    throw new NotNice('division by sum');
  }
  /** Если this = c·o для скаляра c ∈ CQ — вернуть c. */
  ratioTo(o: Ex): CQ | null {
    if (this.isZero()) return CQ.of(0);
    if (o.terms.length !== this.terms.length) return null;
    const first = o.terms.find((t) => key(t) === key(this.terms[0]));
    if (!first) return null;
    const c = this.terms[0].c.div(first.c);
    for (const t of this.terms) {
      const u = o.terms.find((x) => key(x) === key(t));
      if (!u || !u.c.mul(c).eq(t.c)) return null;
    }
    return c;
  }
  pow(k: number): Ex {
    let r = Ex.of(1);
    const b = k < 0 ? this.inv() : this;
    for (let j = 0; j < Math.abs(k); j++) r = r.mul(b);
    return r;
  }
  scale(c: number | Q | CQ): Ex { return this.mul(Ex.of(c)); }
  isZero(): boolean { return this.terms.length === 0; }
  /** Чисто рациональное число (или null). */
  asQ(): Q | null {
    if (this.isZero()) return new Q(0);
    if (this.terms.length !== 1) return null;
    const t = this.terms[0];
    return t.pi === 0 && t.e === 0 && t.sq === 1 && t.c.isReal() ? t.c.re : null;
  }
  asCQ(): CQ | null {
    if (this.isZero()) return CQ.of(0);
    if (this.terms.length !== 1) return null;
    const t = this.terms[0];
    return t.pi === 0 && t.e === 0 && t.sq === 1 ? t.c : null;
  }
  re(): Ex { return new Ex(this.terms.map((t) => ({ ...t, c: new CQ(t.c.re) }))); }
  im(): Ex { return new Ex(this.terms.map((t) => ({ ...t, c: new CQ(t.c.im) }))); }
  conj(): Ex { return new Ex(this.terms.map((t) => ({ ...t, c: t.c.conj() }))); }
  isReal(): boolean { return this.terms.every((t) => t.c.isReal()); }

  value(): [number, number] {
    let re = 0, im = 0;
    for (const t of this.terms) {
      const f = Math.PI ** t.pi * Math.E ** t.e * Math.sqrt(t.sq);
      re += t.c.re.value() * f;
      im += t.c.im.value() * f;
    }
    return [re, im];
  }
  num(): number {
    const [re, im] = this.value();
    if (Math.abs(im) > 1e-9 * Math.max(1, Math.abs(re))) throw new Error('Ex.num: не вещественное');
    return re;
  }

  /** Вещественные «одночлены»: коэффициент Q и признак мнимой единицы. */
  private realParts(): { c: Q; i: boolean; pi: number; e: number; sq: number }[] {
    const out: { c: Q; i: boolean; pi: number; e: number; sq: number }[] = [];
    for (const t of this.terms) if (!t.c.re.isZero()) out.push({ c: t.c.re, i: false, pi: t.pi, e: t.e, sq: t.sq });
    for (const t of this.terms) if (!t.c.im.isZero()) out.push({ c: t.c.im, i: true, pi: t.pi, e: t.e, sq: t.sq });
    return out;
  }

  tex(): string {
    const parts = this.realParts();
    if (parts.length === 0) return '0';
    let s = '';
    parts.forEach((p, idx) => {
      const neg = p.c.sign() < 0;
      const a = p.c.abs();
      const num: string[] = [];
      const den: string[] = [];
      const pw = (b: string, k: number) => (k === 1 ? b : `${b}^{${k}}`);
      if (p.sq !== 1) num.push(`\\sqrt{${p.sq}}`);
      if (p.pi > 0) num.push(pw('\\pi', p.pi));
      if (p.pi < 0) den.push(pw('\\pi', -p.pi));
      if (p.e > 0) num.push(pw('e', p.e));
      if (p.e < 0) den.push(pw('e', -p.e));
      if (p.i) num.push('i');
      const nn = a.N === 1n && num.length ? num.join(' ') : `${a.N}${num.join(' ')}`;
      const dd = (a.D === 1n ? '' : String(a.D)) + den.join(' ');
      const body = dd ? `\\frac{${nn}}{${dd}}` : nn;
      if (idx === 0) s += (neg ? '-' : '') + body;
      else s += (neg ? '-' : '+') + body;
    });
    return s;
  }

  math(): string {
    const parts = this.realParts();
    if (parts.length === 0) return '0';
    return parts.map((p) => {
      const f = [p.c.math()];
      if (p.sq !== 1) f.push(`sqrt(${p.sq})`);
      if (p.pi) f.push(`pi^(${p.pi})`);
      if (p.e) f.push(`e^(${p.e})`);
      if (p.i) f.push('i');
      return f.join('*');
    }).join('+');
  }
}

/** Удобные конструкторы. */
export const ex = (n: number, d = 1) => Ex.of(new Q(n, d));
export const PI = Ex.pi();
export const I = Ex.i();
