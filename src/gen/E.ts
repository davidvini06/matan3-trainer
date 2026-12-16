/** Раздел Е. Ряды Фурье: коэффициенты кусочно-линейных функций, сумма ряда (Дирихле), Парсеваль, числовые ряды, теория. */
import { Ex, Q, q } from '../lib/exact';
import { integrate } from '../lib/numeric';
import { Poly } from '../lib/poly';
import type { Rng } from '../lib/random';
import type { FourierPlot, Generator } from '../lib/types';
import { choiceField, exprField, N_POINTS, numField, reject } from './common';
import { C } from '../lib/numeric';

/** Кусок: f = αx + β на (u, v). */
export interface Piece { u: Q; v: Q; al: Q; be: Q }
export type FType = 'cos' | 'sin' | 'full';

// ---------- коэффициент как функция n ----------

/** c · trig(πn·r) / n^p, c ∈ Ex (может содержать π). */
interface FTerm { c: Ex; p: number; t: 'cos' | 'sin'; r: Q }

/** Сумма FTerm с упрощением: sin(πn·k) = 0, cos(πn·k) = (−1)^{nk}. */
class Coef {
  readonly terms: FTerm[];
  constructor(terms: FTerm[]) {
    const m = new Map<string, FTerm>();
    for (let t of terms) {
      if (t.c.isZero()) continue;
      // r → [0, 2); cos(2πn − x) = cos x, sin(2πn − x) = −sin x
      let r = t.r.sub(new Q(Math.floor(t.r.value() / 2) * 2));
      if (r.value() > 1) { r = new Q(2).sub(r); if (t.t === 'sin') t = { ...t, c: t.c.neg() }; }
      if (t.t === 'sin' && r.isInt()) continue;
      const k = `${t.p}|${t.t}|${r}`;
      const prev = m.get(k);
      m.set(k, prev ? { ...prev, c: prev.c.add(t.c) } : { ...t, r });
    }
    this.terms = [...m.values()].filter((t) => !t.c.isZero());
  }
  add(o: Coef): Coef { return new Coef([...this.terms, ...o.terms]); }
  scale(k: Q | Ex): Coef { return new Coef(this.terms.map((t) => ({ ...t, c: t.c.mul(k) }))); }
  isZero(): boolean { return this.terms.length === 0; }
  at(n: number): number {
    return this.terms.reduce((s, t) => s + t.c.num() / n ** t.p * (t.t === 'cos' ? Math.cos(Math.PI * n * t.r.value()) : Math.sin(Math.PI * n * t.r.value())), 0);
  }
  math(): string {
    if (this.isZero()) return '0';
    return this.terms.map((t) => `(${t.c.math()})/n^${t.p}*${t.t}(pi*n*${t.r.math()})`).join('+');
  }
  /** Одна дробь: \frac{4-4\cos\frac{\pi n}{2}-6\pi n\sin\frac{\pi n}{2}}{\pi^2n^2}. */
  tex(): string {
    if (this.isZero()) return '0';
    const P = Math.max(...this.terms.map((t) => t.p));
    // наибольшая отрицательная степень π среди коэффициентов
    let piDen = 0;
    for (const t of this.terms) for (const term of t.c.terms) piDen = Math.max(piDen, -term.pi);
    // общий целый знаменатель
    let den = 1n;
    for (const t of this.terms) for (const term of t.c.terms) den = lcm(den, term.c.re.D);
    const parts: string[] = [];
    // порядок: без тригонометрии, (−1)^n, cos, sin
    const order = (t: FTerm) => (t.t === 'cos' && t.r.isZero() ? 0 : t.t === 'cos' && t.r.eq(1) ? 1 : t.t === 'cos' ? 2 : 3);
    for (const t of [...this.terms].sort((a, b) => order(a) - order(b) || a.r.value() - b.r.value())) {
      const c = t.c.mul(Ex.pi(1, piDen)).scale(new Q(den));
      const nPow = P - t.p;
      const nT = nPow === 0 ? '' : nPow === 1 ? 'n' : `n^{${nPow}}`;
      const trig = t.t === 'cos' && t.r.isZero() ? '' : t.t === 'cos' && t.r.eq(1) ? '(-1)^n' : `\\${t.t}${argTex(t.r)}`;
      let ct = c.tex();
      const multi = c.terms.length > 1 || (c.terms[0] && !c.terms[0].c.im.isZero() && !c.terms[0].c.re.isZero());
      if (multi && (nT || trig)) ct = `(${ct})`;
      else if (ct === '1' && (nT || trig)) ct = '';
      else if (ct === '-1' && (nT || trig)) ct = '-';
      const piece = `${ct}${ct && ct !== '-' && nT ? ' ' : ''}${nT}${trig}` || '1';
      parts.push(parts.length && !piece.startsWith('-') ? `+${piece}` : piece);
    }
    const num = parts.join('');
    const denT = `${den === 1n ? '' : den}${piDen ? (piDen === 1 ? '\\pi ' : `\\pi^{${piDen}}`) : ''}${P === 1 ? 'n' : `n^{${P}}`}`;
    return `\\frac{${num}}{${denT}}`;
  }
}

function lcm(a: bigint, b: bigint): bigint {
  let x = a, y = b;
  while (y) [x, y] = [y, x % y];
  return (a / x) * b;
}

/** TeX аргумента πn·r: \frac{\pi n}{2}, \frac{2\pi n}{3}, \pi n. */
function argTex(r: Q): string {
  const a = r.abs();
  const num = a.N === 1n ? '\\pi n' : `${a.N}\\pi n`;
  return a.D === 1n ? ` ${num}` : `\\frac{${num}}{${a.D}}`;
}

/** ∫_u^v (αx+β)·trig(πnx/L) dx как Coef (L рационально). */
function pieceCoef(pc: Piece, L: Q, kind: 'cos' | 'sin'): Coef {
  const terms: FTerm[] = [];
  const val = (x: Q) => pc.al.mul(x).add(pc.be);
  for (const [x, sgn] of [[pc.v, 1], [pc.u, -1]] as [Q, number][]) {
    const r = x.div(L);
    if (kind === 'cos') {
      // (αx+β) sin(ωx)/ω + α cos(ωx)/ω², 1/ω = L/(πn)
      terms.push({ c: Ex.pi(val(x).mul(L).mul(sgn), -1), p: 1, t: 'sin', r });
      terms.push({ c: Ex.pi(pc.al.mul(L).mul(L).mul(sgn), -2), p: 2, t: 'cos', r });
    } else {
      // −(αx+β) cos(ωx)/ω + α sin(ωx)/ω²
      terms.push({ c: Ex.pi(val(x).mul(L).mul(-sgn), -1), p: 1, t: 'cos', r });
      terms.push({ c: Ex.pi(pc.al.mul(L).mul(L).mul(sgn), -2), p: 2, t: 'sin', r });
    }
  }
  return new Coef(terms);
}

export interface FourierData {
  type: FType;
  L: Q;
  pieces: Piece[];
  a0: Q | null;
  an: Coef | null;
  bn: Coef | null;
  f: (x: number) => number;
  /** Функция с продолжением на (−L, L). */
  g: (x: number) => number;
}

export function fourier(type: FType, L: Q, pieces: Piece[]): FourierData {
  const f = (x: number) => { const pc = pieces.find((p) => x >= p.u.value() && x <= p.v.value()); return pc ? pc.al.value() * x + pc.be.value() : NaN; };
  const g = (x: number) => (type === 'full' ? f(x) : type === 'cos' ? f(Math.abs(x)) : Math.sign(x) * f(Math.abs(x)));
  const K = type === 'full' ? L.inv() : L.inv().mul(2);
  let a0: Q | null = null, an: Coef | null = null, bn: Coef | null = null;
  if (type !== 'sin') {
    a0 = pieces.reduce((s, p) => s.add(Poly.lin(p.al, p.be).integrate(p.u, p.v)), q(0)).mul(K);
    an = pieces.reduce((s, p) => s.add(pieceCoef(p, L, 'cos')), new Coef([])).scale(K);
  }
  if (type !== 'cos') bn = pieces.reduce((s, p) => s.add(pieceCoef(p, L, 'sin')), new Coef([])).scale(K);
  return { type, L, pieces, a0, an, bn, f, g };
}

/** Численно: коэффициент по определению. */
export function numericCoef(d: FourierData, kind: 'a' | 'b', n: number): number {
  const Lv = d.L.value();
  const w = (x: number) => (kind === 'a' ? Math.cos((Math.PI * n * x) / Lv) : Math.sin((Math.PI * n * x) / Lv));
  let s = 0;
  const lo = d.type === 'full' ? -Lv : 0;
  // интегрируем по кускам, чтобы разрывы не портили квадратуру
  const cuts = [...new Set([lo, ...d.pieces.flatMap((p) => [p.u.value(), p.v.value()]), Lv])].filter((x) => x >= lo && x <= Lv).sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1];
    const mid = (a + b) / 2;
    const pc = d.pieces.find((p) => mid > p.u.value() && mid < p.v.value());
    if (!pc) continue;
    s += integrate((x) => (pc.al.value() * x + pc.be.value()) * w(x), a, b, 8);
  }
  return s * (d.type === 'full' ? 1 / Lv : 2 / Lv);
}

// ---------- случайная функция ----------

function linTex(p: Piece): string {
  return Poly.lin(p.al, p.be).tex('x');
}

export function pieceTex(pieces: Piece[], open = true): string {
  const rows = pieces.map((p, i) => {
    const right = i === pieces.length - 1 ? ')' : ']';
    const left = i === 0 && open ? '(' : '(';
    return `${linTex(p)}, & x\\in${left}${p.u.tex()};\\,${p.v.tex()}${right}`;
  });
  return `\\begin{cases}${rows.join('\\\\ ')}\\end{cases}`;
}

function randomPieces(rng: Rng, type: FType): { L: Q; pieces: Piece[] } {
  const L = q(rng.pick([1, 2, 2, 3, 4]));
  const lo = type === 'full' ? L.neg() : q(0);
  const three = rng.next() < 0.25;
  const cuts: Q[] = [lo];
  const span = L.sub(lo);
  if (three) cuts.push(lo.add(span.div(3)), lo.add(span.mul(2).div(3)));
  else cuts.push(lo.add(span.mul(rng.pick([q(1, 2), q(1, 2), q(1, 4), q(3, 4)]))));
  // точки стыка — целые или половинки, как в КР
  for (const c of cuts) reject(!c.mul(2).isInt());
  cuts.push(L);
  const pieces: Piece[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const lin = rng.next() < 0.45;
    const al = lin ? q(rng.pick([1, -1, 2, -2])) : q(0);
    const be = q(rng.int(-2, 3));
    pieces.push({ u: cuts[i], v: cuts[i + 1], al, be });
  }
  reject(pieces.every((p) => p.al.isZero() && p.be.isZero()));
  // соседние одинаковые куски — не кусочная функция
  for (let i = 0; i + 1 < pieces.length; i++) reject(pieces[i].al.eq(pieces[i + 1].al) && pieces[i].be.eq(pieces[i + 1].be));
  // не берём «красивую» чётную/нечётную для полного ряда слишком часто — ок как есть
  return { L, pieces };
}

const TYPE_TEXT: Record<FType, string> = {
  cos: 'по косинусам',
  sin: 'по синусам',
  full: '',
};

export function plotOf(d: FourierData): FourierPlot {
  return {
    pieces: d.pieces.map((p) => [p.u.value(), p.v.value(), p.al.value(), p.be.value()]),
    ext: d.type === 'cos' ? 'even' : d.type === 'sin' ? 'odd' : 'none',
    L: d.L.value(),
    start: d.type === 'full' ? -d.L.value() : 0,
    a0: d.a0?.value() ?? 0,
    an: d.an?.math() ?? '0',
    bn: d.bn?.math() ?? '0',
  };
}

/** Пример КР4 — для тестов и «варианта из КР». */
export const KR4_PIECES: Piece[] = [{ u: q(0), v: q(1), al: q(-1), be: q(1) }, { u: q(1), v: q(2), al: q(0), be: q(3) }];

function seriesStatement(d: FourierData): string {
  const period = d.L.mul(2);
  const interval = d.type === 'full' ? `(${d.L.neg().tex()};${d.L.tex()})` : `(0;${d.L.tex()})`;
  return `Разложить функцию $f(x)=${pieceTex(d.pieces)}$ в ряд Фурье ${TYPE_TEXT[d.type]} на интервале $${interval}$${d.type === 'full' ? '' : ` с периодом ${period.tex()}`}.`;
}

function seriesSteps(d: FourierData): string[] {
  const Lt = d.L.tex();
  const w = d.L.eq(1) ? '\\pi n x' : `\\frac{\\pi n x}{${Lt}}`;
  const K = d.type === 'full' ? `\\frac{1}{${Lt}}\\int_{-${Lt}}^{${Lt}}` : `\\frac{2}{${Lt}}\\int_{0}^{${Lt}}`;
  const ext = d.type === 'cos' ? `Продолжаем $f$ на $(-${Lt};0)$ чётно; период $T=${d.L.mul(2).tex()}$, $b_n=0$.` : d.type === 'sin' ? `Продолжаем $f$ на $(-${Lt};0)$ нечётно; период $T=${d.L.mul(2).tex()}$, $a_n=0$.` : `Функция задана на $(-${Lt};${Lt})$, период $T=${d.L.mul(2).tex()}$, $l=${Lt}$.`;
  const steps = [ext];
  if (d.a0) steps.push(`$a_0=${K} f(x)\\,dx=${d.a0.tex()}$ (в записи $\\frac{a_0}{2}+\\sum a_n\\cos${w}$).`);
  if (d.an) steps.push(`$a_n=${K} f(x)\\cos${w}\\,dx$. По частям: $\\int(\\alpha x+\\beta)\\cos\\omega x\\,dx=\\frac{(\\alpha x+\\beta)\\sin\\omega x}{\\omega}+\\frac{\\alpha\\cos\\omega x}{\\omega^2}$, $\\omega=\\frac{\\pi n}{${Lt}}$. Подставляя пределы по каждому куску: $$a_n=${d.an.tex()}.$$`);
  if (d.bn) steps.push(`$b_n=${K} f(x)\\sin${w}\\,dx$; $\\int(\\alpha x+\\beta)\\sin\\omega x\\,dx=-\\frac{(\\alpha x+\\beta)\\cos\\omega x}{\\omega}+\\frac{\\alpha\\sin\\omega x}{\\omega^2}$. $$b_n=${d.bn.tex()}.$$`);
  steps.push(`При подстановке пределов: $\\sin\\pi n=0$, $\\cos\\pi n=(-1)^n$; значения в точках стыка дают $\\cos\\frac{\\pi n}{2}$, $\\sin\\frac{\\pi n}{2}$ и т.п.`);
  const series = `${d.a0 ? d.a0.div(2).tex() : ''}${d.an ? `+\\sum_{n=1}^{\\infty}a_n\\cos${w}` : ''}${d.bn ? `+\\sum_{n=1}^{\\infty}b_n\\sin${w}` : ''}`.replace(/^\+/, '');
  steps.push(`$f(x)\\sim ${series}$.`);
  return steps;
}

function coefFields(d: FourierData) {
  const fields = [];
  const npts = N_POINTS;
  if (d.a0) fields.push(numField('$a_0$', d.a0, numericCoef(d, 'a', 0)));
  if (d.an) fields.push(exprField('$a_n$ (можно с $\\cos\\frac{\\pi n}{2}$, $(-1)^n$, …)', ['n'], d.an.math(), d.an.tex(), npts, { prefix: 'a_n=', check: ([n]) => new C(numericCoef(d, 'a', n as number)) }));
  if (d.bn) fields.push(exprField('$b_n$', ['n'], d.bn.math(), d.bn.tex(), npts, { prefix: 'b_n=', check: ([n]) => new C(numericCoef(d, 'b', n as number)) }));
  return fields;
}

const E_SERIES: Generator = {
  id: 'e-series',
  section: 'E',
  title: 'Разложение в ряд Фурье',
  blurb: 'По косинусам, по синусам, полный ряд; произвольный период; интерактивный график',
  tickets: [27, 28, 30],
  build: (rng) => {
    const type = rng.pick(['cos', 'cos', 'sin', 'full'] as FType[]);
    const { L, pieces } = randomPieces(rng, type);
    const d = fourier(type, L, pieces);
    reject((d.an?.isZero() ?? true) && (d.bn?.isZero() ?? true));
    if (d.a0) {
      const num = numericCoef(d, 'a', 0);
      if (Math.abs(num - d.a0.value()) > 1e-8) throw new Error('a0');
    }
    return {
      statement: seriesStatement(d),
      fields: coefFields(d),
      hints: [
        type === 'cos' ? 'Ряд по косинусам — чётное продолжение: $a_n=\\frac{2}{l}\\int_0^l f(x)\\cos\\frac{\\pi nx}{l}dx$, $b_n=0$.' : type === 'sin' ? 'Ряд по синусам — нечётное продолжение: $b_n=\\frac{2}{l}\\int_0^l f(x)\\sin\\frac{\\pi nx}{l}dx$.' : 'Период $2l$: $a_n=\\frac1l\\int_{-l}^{l}f(x)\\cos\\frac{\\pi nx}{l}dx$, $b_n=\\frac1l\\int_{-l}^{l}f(x)\\sin\\frac{\\pi nx}{l}dx$.',
        'Интеграл разбейте по кускам функции; линейные куски — интегрированием по частям.',
        'После подстановки пределов: $\\sin\\pi n=0$, $\\cos\\pi n=(-1)^n$, остальное оставьте как $\\cos\\frac{\\pi n}{2}$ и т.п.',
      ],
      steps: seriesSteps(d),
      fourier: plotOf(d),
    };
  },
};

// ---------- сумма ряда в точке ----------

/** Предел продолженной периодической функции слева/справа. */
export function sideLimit(d: FourierData, x: Q, side: 1 | -1): Q {
  const L = d.L, T = L.mul(2);
  // сдвигаем в [−L, L): для левого предела — в (−L, L]
  let y = x.sub(T.mul(Math.floor(x.add(L).div(T).value())));
  if (side === -1 && y.eq(L.neg())) y = L;
  const evalBase = (t: Q, s: 1 | -1): Q => {
    // t ∈ [0, L], предел с стороны s
    const pc = d.pieces.find((p) => (s === 1 ? t.value() >= p.u.value() && t.value() < p.v.value() : t.value() > p.u.value() && t.value() <= p.v.value()));
    if (!pc) throw new Error(`нет куска для ${t}`);
    return pc.al.mul(t).add(pc.be);
  };
  if (d.type === 'full') {
    // y ∈ [−L, L]
    if (side === 1 && y.eq(L)) y = L.neg();
    return evalBase(y, side);
  }
  if (y.sign() > 0 || (y.isZero() && side === 1)) return evalBase(y, side);
  // y < 0 или (y = 0, слева): отражение
  const t = y.neg();
  const v = evalBase(t, side === 1 ? -1 : 1);
  return d.type === 'cos' ? v : v.neg();
}

export function sumAt(d: FourierData, x: Q): Q {
  return sideLimit(d, x, -1).add(sideLimit(d, x, 1)).div(2);
}

/** Численно: среднее значений продолжения чуть левее и чуть правее точки. */
function numericSum(d: FourierData, x: number): number {
  const L = d.L.value(), T = 2 * L;
  const at = (t: number) => { let y = t - T * Math.floor((t + L) / T); if (y >= L) y -= T; return d.g(y); };
  return (at(x - 1e-9) + at(x + 1e-9)) / 2;
}

const E_SUM: Generator = {
  id: 'e-sum',
  section: 'E',
  title: 'Сумма ряда Фурье в точке (признак Дирихле)',
  blurb: 'Точки разрыва, концы отрезка, точки стыка продолжения',
  tickets: [29, 30],
  build: (rng) => {
    const type = rng.pick(['cos', 'sin', 'full'] as FType[]);
    const { L, pieces } = randomPieces(rng, type);
    const d = fourier(type, L, pieces);
    const cands = [...new Set([...pieces.flatMap((p) => [p.u, p.v]), q(0), L, L.neg()].map((x) => x.toString()))].map((s) => { const [n, dd] = s.split('/'); return new Q(Number(n), Number(dd ?? 1)); });
    const outside = [L.add(pieces[0].v.sub(pieces[0].u).div(2)), L.mul(3).neg().div(2), L.mul(2)];
    const jump = (x: Q) => !sideLimit(d, x, -1).eq(sideLimit(d, x, 1));
    const sorted = rng.shuffle(cands).sort((a, b) => Number(jump(b)) - Number(jump(a)));
    reject(!jump(sorted[0]));
    const pts = rng.shuffle([...sorted.slice(0, 2), rng.pick(outside)]);
    const fields = pts.map((x) => {
      const s = sumAt(d, x);
      return numField(`$S(${x.tex()})$`, s, numericSum(d, x.value()));
    });
    const steps = pts.map((x) => {
      const l = sideLimit(d, x, -1), r = sideLimit(d, x, 1);
      return l.eq(r) ? `$x=${x.tex()}$: продолжение непрерывно, $S=${l.tex()}$.` : `$x=${x.tex()}$: разрыв, $f(x-0)=${l.tex()}$, $f(x+0)=${r.tex()}$, $S=\\frac{${l.tex()}+${r.tex().startsWith('-') ? `(${r.tex()})` : r.tex()}}{2}=${sumAt(d, x).tex()}$.`;
    });
    return {
      statement: `Функцию $f(x)=${pieceTex(pieces)}$ разложили в ряд Фурье ${type === 'full' ? `на $(${L.neg().tex()};${L.tex()})$ (период ${L.mul(2).tex()})` : `${TYPE_TEXT[type]} на $(0;${L.tex()})$ (период ${L.mul(2).tex()})`}. Чему равна сумма ряда $S(x)$ в точках ${pts.map((x) => `$x=${x.tex()}$`).join(', ')}?`,
      fields,
      hints: [
        'Признак Дирихле: для кусочно-гладкой функции $S(x)=\\frac{f(x-0)+f(x+0)}{2}$, где $f$ — периодическое продолжение.',
        type === 'cos' ? 'Чётное продолжение: $f(-x)=f(x)$; в точках $0$ и $\\pm l$ разрыва от продолжения нет.' : type === 'sin' ? 'Нечётное продолжение: $f(-x)=-f(x)$; в точках $0$ и $\\pm l$ — как правило, разрыв, сумма — среднее.' : 'Точки $\\pm l$ склеиваются при периодическом продолжении: там среднее $f(-l+0)$ и $f(l-0)$.',
        'Точку вне основного интервала сначала сдвиньте на целое число периодов.',
      ],
      steps,
      fourier: plotOf(d),
    };
  },
};

// ---------- Парсеваль ----------

function sq(p: Poly): string {
  const t = p.tex('x');
  return /^\d+$/.test(t) || t === 'x' ? `${t}^2` : `(${t})^2`;
}

const PARS_OPTS: [string, string][] = [
  ['ok', '$\\dfrac{a_0^2}{2}+\\sum(a_n^2+b_n^2)=\\dfrac1l\\int_{-l}^{l}f^2dx$'],
  ['no2', '$a_0^2+\\sum(a_n^2+b_n^2)=\\dfrac1l\\int_{-l}^{l}f^2dx$'],
  ['no4', '$\\dfrac{a_0^2}{4}+\\sum(a_n^2+b_n^2)=\\dfrac1l\\int_{-l}^{l}f^2dx$'],
  ['nol', '$\\dfrac{a_0^2}{2}+\\sum(a_n^2+b_n^2)=\\int_{-l}^{l}f^2dx$'],
];

const E_PARS: Generator = {
  id: 'e-parseval',
  section: 'E',
  title: 'Равенство Парсеваля',
  blurb: 'Правильный нормирующий множитель и значение правой части',
  tickets: [32, 33, 34],
  build: (rng) => {
    const type = rng.pick(['cos', 'sin', 'full'] as FType[]);
    const { L, pieces } = randomPieces(rng, type);
    const d = fourier(type, L, pieces);
    // ∫ f² по основному интервалу
    const int2 = pieces.reduce((s, p) => s.add(Poly.lin(p.al, p.be).pow(2).integrate(p.u, p.v)), q(0));
    const rhs = int2.mul(type === 'full' ? L.inv() : L.inv().mul(2));
    const num = pieces.reduce((s, p) => s + integrate((x) => (p.al.value() * x + p.be.value()) ** 2, p.u.value(), p.v.value()), 0) * (type === 'full' ? 1 / L.value() : 2 / L.value());
    const lhs = type === 'cos' ? '\\frac{a_0^2}{2}+\\sum_{n=1}^\\infty a_n^2' : type === 'sin' ? '\\sum_{n=1}^\\infty b_n^2' : '\\frac{a_0^2}{2}+\\sum_{n=1}^\\infty (a_n^2+b_n^2)';
    return {
      statement: `Для разложения функции $f(x)=${pieceTex(pieces)}$ в ряд Фурье ${type === 'full' ? `на $(${L.neg().tex()};${L.tex()})$` : `${TYPE_TEXT[type]} на $(0;${L.tex()})$`} выпишите равенство Парсеваля (в записи ряда $\\frac{a_0}{2}+\\sum(a_n\\cos\\frac{\\pi nx}{l}+b_n\\sin\\frac{\\pi nx}{l})$) и найдите сумму $${lhs}$.`,
      fields: [choiceField('Равенство Парсеваля для периода $2l$', PARS_OPTS, 'ok'), numField(`$${lhs}$`, rhs, num)],
      hints: [
        'Для периода $2l$: $\\frac{a_0^2}{2}+\\sum(a_n^2+b_n^2)=\\frac1l\\int_{-l}^{l}f^2(x)\\,dx$.',
        type === 'full' ? 'Интегрируйте $f^2$ по каждому куску.' : `Продолжение ${type === 'cos' ? 'чётное' : 'нечётное'}, $f^2$ — чётная: $\\frac1l\\int_{-l}^{l}f^2=\\frac2l\\int_0^lf^2$.`,
      ],
      steps: [
        `Равенство Парсеваля: $${lhs}=${type === 'full' ? `\\frac{1}{${L.tex()}}\\int_{-${L.tex()}}^{${L.tex()}}` : `\\frac{2}{${L.tex()}}\\int_0^{${L.tex()}}`}f^2(x)\\,dx$.`,
        `$\\int f^2dx=${pieces.map((p) => `\\int_{${p.u.tex()}}^{${p.v.tex()}}${sq(Poly.lin(p.al, p.be))}dx`).join('+')}=${int2.tex()}$.`,
        `Ответ: $${lhs}=${rhs.tex()}$.`,
      ],
      fourier: plotOf(d),
    };
  },
};

// ---------- числовые ряды ----------

interface NumSeries { f: string; interval: string; expansion: string; question: string; value: Ex; how: string }
const NUMSER: NumSeries[] = [
  { f: 'x^2', interval: '(-\\pi;\\pi)', expansion: 'x^2=\\frac{\\pi^2}{3}+4\\sum_{n=1}^\\infty\\frac{(-1)^n}{n^2}\\cos nx', question: '\\sum_{n=1}^\\infty\\frac{1}{n^2}', value: Ex.pi(q(1, 6), 2), how: 'Подставьте $x=\\pi$ (функция непрерывна при продолжении): $\\pi^2=\\frac{\\pi^2}{3}+4\\sum\\frac1{n^2}$.' },
  { f: 'x^2', interval: '(-\\pi;\\pi)', expansion: 'x^2=\\frac{\\pi^2}{3}+4\\sum_{n=1}^\\infty\\frac{(-1)^n}{n^2}\\cos nx', question: '\\sum_{n=1}^\\infty\\frac{(-1)^{n+1}}{n^2}', value: Ex.pi(q(1, 12), 2), how: 'Подставьте $x=0$: $0=\\frac{\\pi^2}{3}-4\\sum\\frac{(-1)^{n+1}}{n^2}$.' },
  { f: 'x^2', interval: '(-\\pi;\\pi)', expansion: 'x^2=\\frac{\\pi^2}{3}+4\\sum_{n=1}^\\infty\\frac{(-1)^n}{n^2}\\cos nx', question: '\\sum_{n=1}^\\infty\\frac{1}{n^4}', value: Ex.pi(q(1, 90), 4), how: 'Парсеваль: $\\frac{a_0^2}{2}+\\sum a_n^2=\\frac1\\pi\\int_{-\\pi}^{\\pi}x^4dx=\\frac{2\\pi^4}{5}$, где $a_0=\\frac{2\\pi^2}{3}$, $a_n=\\frac{4(-1)^n}{n^2}$.' },
  { f: '|x|', interval: '(-\\pi;\\pi)', expansion: '|x|=\\frac{\\pi}{2}-\\frac4\\pi\\sum_{k=1}^\\infty\\frac{\\cos(2k-1)x}{(2k-1)^2}', question: '\\sum_{k=1}^\\infty\\frac{1}{(2k-1)^2}', value: Ex.pi(q(1, 8), 2), how: 'Подставьте $x=0$: $0=\\frac\\pi2-\\frac4\\pi\\sum\\frac{1}{(2k-1)^2}$.' },
  { f: '|x|', interval: '(-\\pi;\\pi)', expansion: '|x|=\\frac{\\pi}{2}-\\frac4\\pi\\sum_{k=1}^\\infty\\frac{\\cos(2k-1)x}{(2k-1)^2}', question: '\\sum_{k=1}^\\infty\\frac{1}{(2k-1)^4}', value: Ex.pi(q(1, 96), 4), how: 'Парсеваль: $\\frac{\\pi^2}{2}+\\frac{16}{\\pi^2}\\sum\\frac{1}{(2k-1)^4}=\\frac1\\pi\\int_{-\\pi}^{\\pi}x^2dx=\\frac{2\\pi^2}{3}$.' },
  { f: 'x', interval: '(-\\pi;\\pi)', expansion: 'x=2\\sum_{n=1}^\\infty\\frac{(-1)^{n+1}}{n}\\sin nx', question: '\\sum_{k=0}^\\infty\\frac{(-1)^k}{2k+1}', value: Ex.pi(q(1, 4)), how: 'Подставьте $x=\\frac\\pi2$: $\\sin\\frac{\\pi n}{2}$ отличен от нуля только при нечётных $n$.' },
  { f: 'x', interval: '(-\\pi;\\pi)', expansion: 'x=2\\sum_{n=1}^\\infty\\frac{(-1)^{n+1}}{n}\\sin nx', question: '\\sum_{n=1}^\\infty\\frac{1}{n^2}', value: Ex.pi(q(1, 6), 2), how: 'Парсеваль: $\\sum b_n^2=\\sum\\frac4{n^2}=\\frac1\\pi\\int_{-\\pi}^{\\pi}x^2dx=\\frac{2\\pi^2}{3}$.' },
];

const E_NUMSER: Generator = {
  id: 'e-numseries',
  section: 'E',
  title: 'Сумма числового ряда через ряд Фурье',
  blurb: 'Значение ряда в точке или равенство Парсеваля',
  tickets: [29, 32],
  build: (rng) => {
    const t = rng.pick(NUMSER);
    const v = t.value.value()[0];
    return {
      statement: `Известно разложение на $${t.interval}$: $$${t.expansion}.$$ Найти сумму $\\displaystyle ${t.question}$.`,
      fields: [numField('Сумма ряда', t.value, v)],
      hints: ['Либо подставьте подходящую точку $x$ (где ряд сходится к $f(x)$), либо примените равенство Парсеваля.', t.how],
      steps: [t.how, `Ответ: $${t.value.tex()}$.`],
    };
  },
};

// ---------- теория в задачах ----------

const E_THEORY: Generator = {
  id: 'e-theory',
  section: 'E',
  title: 'Ортогональность, Бессель, равномерная сходимость',
  blurb: 'Мини-задачи по теории рядов Фурье',
  tickets: [25, 26, 31, 32, 35],
  build: (rng) => {
    const kind = rng.int(0, 4);
    if (kind <= 1) {
      const m = rng.int(1, 4), n = rng.int(1, 4);
      const l = rng.pick([1, 2, 3]);
      const fns = rng.pick([['cos', 'cos'], ['sin', 'sin'], ['cos', 'sin']]);
      const val = fns[0] !== fns[1] || m !== n ? q(0) : q(l);
      const arg = (k: number) => `\\frac{${k === 1 ? '' : k}\\pi x}{${l}}`.replace('\\frac{\\pi x}{1}', '\\pi x').replace(/\\frac\{(\d)\\pi x\}\{1\}/, '$1\\pi x');
      return {
        statement: `Вычислить $\\displaystyle\\int_{-${l}}^{${l}}\\${fns[0]}${arg(m)}\\,\\${fns[1]}${arg(n)}\\,dx$.`,
        fields: [numField('Значение', val, integrate((x) => (fns[0] === 'cos' ? Math.cos : Math.sin)((m * Math.PI * x) / l) * (fns[1] === 'cos' ? Math.cos : Math.sin)((n * Math.PI * x) / l), -l, l, 32))],
        hints: ['Тригонометрическая система $1,\\cos\\frac{\\pi nx}{l},\\sin\\frac{\\pi nx}{l}$ ортогональна на $[-l;l]$.', '$\\int_{-l}^{l}\\cos^2\\frac{\\pi nx}{l}dx=\\int_{-l}^{l}\\sin^2\\frac{\\pi nx}{l}dx=l$.'],
        steps: [val.isZero() ? 'Разные функции системы ортогональны — интеграл равен 0 (произведение в сумму: $\\cos\\alpha\\cos\\beta=\\frac12(\\cos(\\alpha-\\beta)+\\cos(\\alpha+\\beta))$ и т.д.).' : `Квадрат нормы: $\\int_{-${l}}^{${l}}\\${fns[0]}^2(\\dots)dx=${l}$.`],
      };
    }
    const quiz: [string, [string, string][], string, string][] = [
      ['Какое условие гарантирует равномерную сходимость ряда Фурье $2\\pi$-периодической функции к ней на всей оси?', [['a', '$f$ непрерывна и кусочно-гладкая на всей оси (с учётом периодичности: $f(-\\pi)=f(\\pi)$)'], ['b', '$f$ кусочно-непрерывна'], ['c', '$f$ ограничена'], ['d', '$f$ интегрируема с квадратом']], 'a', 'Достаточное условие: $f$ непрерывна, $f(-\\pi)=f(\\pi)$, $f\'$ кусочно-непрерывна. Тогда $\\sum(|a_n|+|b_n|)<\\infty$.'],
      ['Неравенство Бесселя для коэффициентов Фурье функции $f$ на $[-\\pi;\\pi]$:', [['a', '$\\frac{a_0^2}{2}+\\sum(a_n^2+b_n^2)\\le\\frac1\\pi\\int_{-\\pi}^{\\pi}f^2dx$'], ['b', '$\\frac{a_0^2}{2}+\\sum(a_n^2+b_n^2)\\ge\\frac1\\pi\\int_{-\\pi}^{\\pi}f^2dx$'], ['c', '$\\sum(|a_n|+|b_n|)\\le\\int|f|dx$'], ['d', '$a_n\\to\\infty$']], 'a', 'Бессель — «≤», из него $a_n,b_n\\to0$. Полнота системы превращает его в равенство Парсеваля.'],
      ['Явление Гиббса: вблизи точки разрыва со скачком $h$ частичные суммы $S_N$…', [['a', 'перескакивают значение функции примерно на $0{,}09h$ при любом большом $N$'], ['b', 'сходятся равномерно'], ['c', 'обращаются в ноль'], ['d', 'выброс исчезает при $N\\to\\infty$']], 'a', 'Выброс около 8,95% скачка не уменьшается с ростом $N$, он только сужается к точке разрыва. Поэтому сходимость не равномерная.'],
      ['Ряд Фурье функции, интегрируемой с квадратом, сходится к ней…', [['a', 'в среднем квадратичном'], ['b', 'всегда равномерно'], ['c', 'всегда поточечно'], ['d', 'никак, нужно $f\\in C^1$']], 'a', 'Из полноты тригонометрической системы: $\\|f-S_N\\|\\to0$ в $L_2$ (среднее квадратичное).'],
      ['Скалярное произведение в пространстве функций, интегрируемых по Риману на $[-\\pi;\\pi]$:', [['a', '$(f,g)=\\int_{-\\pi}^{\\pi}f(x)g(x)\\,dx$'], ['b', '$(f,g)=\\max|f-g|$'], ['c', '$(f,g)=\\int f\\,dx\\cdot\\int g\\,dx$'], ['d', '$(f,g)=f(0)g(0)$']], 'a', 'Норма $\\|f\\|=\\sqrt{(f,f)}$; ортогональность — $(f,g)=0$.'],
    ];
    const [qq, opts, ans, why] = rng.pick(quiz);
    return {
      statement: qq,
      fields: [choiceField('Ответ', rng.shuffle(opts), ans)],
      hints: [why.split('.')[0] + '.'],
      steps: [why],
    };
  },
};

/** КР №4 целиком: одна функция — коэффициенты, сумма ряда в двух точках, Парсеваль. */
export const E_KR4: Generator = {
  id: 'e-kr4',
  section: 'E',
  title: 'Вариант КР №4: разложение, сумма ряда, Парсеваль',
  blurb: 'Одна функция и три пункта, как в контрольной',
  tickets: [27, 28, 29, 30, 32],
  build: (rng) => {
    const type = rng.pick(['cos', 'cos', 'sin', 'full'] as FType[]);
    const { L, pieces } = randomPieces(rng, type);
    const d = fourier(type, L, pieces);
    reject((d.an?.isZero() ?? true) && (d.bn?.isZero() ?? true));
    // точки: стык кусков и конец интервала (как S(1), S(2) в КР)
    const pts = [pieces[0].v, type === 'full' ? L.neg() : L];
    if (type !== 'full' && rng.next() < 0.3) pts[1] = q(0);
    const int2 = pieces.reduce((acc, p) => acc.add(Poly.lin(p.al, p.be).pow(2).integrate(p.u, p.v)), q(0));
    const rhs = int2.mul(type === 'full' ? L.inv() : L.inv().mul(2));
    const lhs = type === 'cos' ? '\\frac{a_0^2}{2}+\\sum_{n=1}^\\infty a_n^2' : type === 'sin' ? '\\sum_{n=1}^\\infty b_n^2' : '\\frac{a_0^2}{2}+\\sum_{n=1}^\\infty (a_n^2+b_n^2)';
    const sumSteps = pts.map((x) => {
      const l = sideLimit(d, x, -1), rr = sideLimit(d, x, 1);
      return l.eq(rr) ? `$S(${x.tex()})=${l.tex()}$ — продолжение непрерывно.` : `$S(${x.tex()})=\\frac{f(${x.tex()}-0)+f(${x.tex()}+0)}{2}=\\frac{${l.tex()}+${rr.tex().startsWith('-') ? `(${rr.tex()})` : rr.tex()}}{2}=${sumAt(d, x).tex()}$.`;
    });
    return {
      statement: `${seriesStatement(d)} Построить график суммы ряда. Найти $S(${pts[0].tex()})$ и $S(${pts[1].tex()})$. Записать равенство Парсеваля и найти $${lhs}$.`,
      fields: [
        ...coefFields(d),
        ...pts.map((x) => numField(`$S(${x.tex()})$`, sumAt(d, x), numericSum(d, x.value()))),
        numField(`$${lhs}$`, rhs),
      ],
      hints: [
        type === 'cos' ? 'Чётное продолжение: $a_n=\\frac2l\\int_0^lf\\cos\\frac{\\pi nx}{l}dx$.' : type === 'sin' ? 'Нечётное продолжение: $b_n=\\frac2l\\int_0^lf\\sin\\frac{\\pi nx}{l}dx$.' : '$a_n=\\frac1l\\int_{-l}^lf\\cos\\frac{\\pi nx}{l}dx$, $b_n=\\frac1l\\int_{-l}^lf\\sin\\frac{\\pi nx}{l}dx$.',
        'Сумма ряда по Дирихле: $S(x)=\\frac{f(x-0)+f(x+0)}{2}$ для периодического продолжения.',
        'Парсеваль для периода $2l$: $\\frac{a_0^2}2+\\sum(a_n^2+b_n^2)=\\frac1l\\int_{-l}^lf^2dx$.',
      ],
      steps: [
        ...seriesSteps(d),
        ...sumSteps,
        `Парсеваль: $${lhs}=${type === 'full' ? `\\frac{1}{${L.tex()}}\\int_{-${L.tex()}}^{${L.tex()}}` : `\\frac{2}{${L.tex()}}\\int_0^{${L.tex()}}`}f^2dx=${rhs.tex()}$.`,
      ],
      fourier: plotOf(d),
    };
  },
};

export const SECTION_E: Generator[] = [E_SERIES, E_SUM, E_PARS, E_NUMSER, E_THEORY];
