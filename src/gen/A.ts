/** Раздел А. Двойной интеграл: по области, смена порядка, полярные координаты, объёмы, приложения. */
import { compile, evalC } from '../lib/expr';
import { Ex, Q, q } from '../lib/exact';
import { circlePts, fitView, regionPolygon, sample, type Curve, type Figure, type Pt } from '../lib/figures';
import { integrate, integrate2 } from '../lib/numeric';
import { Poly, Poly2 } from '../lib/poly';
import type { Rng } from '../lib/random';
import { angleMath, angleTex, cosSinPi, trigInt } from '../lib/trig';
import type { Generator, Piece, RegionField } from '../lib/types';
import { choiceField, coefTex, niceEx, niceQ, numField, plain, reject } from './common';

// ---------- повторный интеграл с многочленами ----------

export interface Iter {
  outer: 'x' | 'y';
  a: Q;
  b: Q;
  lo: Poly;
  hi: Poly;
}

/** ∫_a^b d(outer) ∫_lo^hi F d(inner) — точно, с шагами решения. */
export function iterated(F: Poly2, it: Iter): { value: Q; steps: string[]; setup: string } {
  const o = it.outer, i = o === 'x' ? 'y' : 'x';
  const G = o === 'x' ? F.intY() : F.intX();
  const sub = (p: Poly) => (o === 'x' ? G.sub2(Poly.x, p) : G.sub2(p, Poly.x));
  const P = sub(it.hi).sub(sub(it.lo));
  const A = P.antideriv();
  const value = P.integrate(it.a, it.b);
  const setup = `\\int_{${it.a.tex()}}^{${it.b.tex()}} d${o}\\int_{${it.lo.tex(o)}}^{${it.hi.tex(o)}} ${F.texP()}\\,d${i}`;
  const steps = [
    `Внутренний интеграл (по $${i}$, $${o}$ — постоянная): $$\\int_{${it.lo.tex(o)}}^{${it.hi.tex(o)}} ${F.texP()}\\,d${i} = \\Big[${G.tex()}\\Big]_{${i}=${it.lo.tex(o)}}^{${i}=${it.hi.tex(o)}} = ${P.tex(o)}.$$`,
    `Внешний интеграл: $$\\int_{${it.a.tex()}}^{${it.b.tex()}} ${P.texP(o)}\\,d${o} = \\Big[${A.tex(o)}\\Big]_{${it.a.tex()}}^{${it.b.tex()}} = ${value.tex()}.$$`,
  ];
  return { value, steps, setup };
}

function iterNumeric(f: (x: number, y: number) => number, it: Iter): number {
  return integrate2((t, s) => (it.outer === 'x' ? f(t, s) : f(s, t)), it.a.value(), it.b.value(), (t) => it.lo.eval(t), (t) => it.hi.eval(t));
}

function iterPolygon(it: Iter): Pt[] {
  return regionPolygon(it.a.value(), it.b.value(), (t) => it.lo.eval(t), (t) => it.hi.eval(t), it.outer);
}

/** Прямая через две точки: TeX уравнения и многочлены y(x) / x(y). */
function line(p1: [number, number], p2: [number, number]): { tex: string; yOfX: Poly | null; xOfY: Poly | null } {
  const [x1, y1] = p1, [x2, y2] = p2;
  if (x1 === x2) return { tex: `x=${x1}`, yOfX: null, xOfY: Poly.const(x1) };
  const k = q(y2 - y1, x2 - x1);
  const yOfX = Poly.lin(k, Q.of(y1).sub(k.mul(x1)));
  const xOfY = y1 === y2 ? null : Poly.lin(k.inv(), Q.of(x1).sub(k.inv().mul(y1)));
  return { tex: `y=${yOfX.tex('x')}`, yOfX, xOfY };
}

/** Случайная подынтегральная функция — многочлен невысокой степени. */
function randomIntegrand(rng: Rng): Poly2 {
  const kind = rng.int(0, 5);
  const c = () => rng.pick([-2, -1, 1, 2]);
  switch (kind) {
    case 0: return new Poly2([[1, 0, c()], [0, 1, c()], [0, 0, rng.int(-2, 2)]]);
    case 1: return new Poly2([[1, 1, 1]]);
    case 2: return new Poly2([[1, 0, 1]]);
    case 3: return new Poly2([[0, 1, rng.pick([1, 2])]]);
    case 4: return new Poly2([[2, 0, 1], [0, 1, c()]]);
    default: return new Poly2([[1, 0, c()], [0, 0, rng.pick([1, 2, 3])]]);
  }
}

const ORDER_OPTS: [string, string][] = [
  ['x', 'одним повторным интегралом — только с внешним интегралом по x'],
  ['y', 'одним повторным интегралом — только с внешним интегралом по y'],
  ['both', 'одним повторным интегралом в любом порядке'],
];

interface PolyRegion {
  it: Iter;
  bounds: string[];
  corners: { x: number; y: number }[];
  order: 'x' | 'y' | 'both';
  curves: Curve[];
  descr: string;
}

/** Области, ограниченные прямыми и параболами (многочлены — значит, ответ рациональный). */
function polyRegion(rng: Rng): PolyRegion {
  const kind = rng.pick(['parab', 'xparab', 'tri']);
  if (kind === 'parab') {
    const a = rng.pick([1, 1, 2]);
    let x1 = rng.int(-2, 1), x2 = rng.int(x1 + 1, 3);
    if (x2 - x1 > 3) x2 = x1 + 3;
    const par = new Poly([0, 0, a]);
    const ln = Poly.lin(a * (x1 + x2), -a * x1 * x2);
    const order = x1 >= 0 || x2 <= 0 ? 'both' : 'x';
    const it: Iter = { outer: 'x', a: Q.of(x1), b: Q.of(x2), lo: par, hi: ln };
    return {
      it, order,
      bounds: [`y=${par.tex()}`, `y=${ln.tex()}`],
      corners: [{ x: x1, y: a * x1 * x1 }, { x: x2, y: a * x2 * x2 }],
      curves: [
        { pts: sample((x) => par.eval(x), x1 - 0.8, x2 + 0.8), label: `y = ${plain(par.tex())}` },
        { pts: sample((x) => ln.eval(x), x1 - 0.8, x2 + 0.8), label: `y = ${plain(ln.tex())}`, color: 'accent2' },
      ],
      descr: `Парабола $y=${par.tex()}$ ниже прямой $y=${ln.tex()}$ при $${x1}\\le x\\le ${x2}$: точки пересечения — корни уравнения $${par.tex()}=${ln.tex()}$.`,
    };
  }
  if (kind === 'xparab') {
    const a = 1;
    const y1 = rng.int(-2, 0), y2 = rng.int(Math.max(y1 + 1, 1), 3);
    const par = new Poly([0, 0, a]);
    const ln = Poly.lin(a * (y1 + y2), -a * y1 * y2);
    const order = y1 >= 0 || y2 <= 0 ? 'both' : 'y';
    const it: Iter = { outer: 'y', a: Q.of(y1), b: Q.of(y2), lo: par, hi: ln };
    const lnx = line([ln.eval(0), 0], [ln.eval(1), 1]);
    return {
      it, order,
      bounds: [`x=${par.tex('y')}`, lnx.tex],
      corners: [{ x: y1 * y1, y: y1 }, { x: y2 * y2, y: y2 }],
      curves: [
        { pts: sample((y) => par.eval(y), y1 - 0.8, y2 + 0.8).map(([y, x]) => [x, y] as Pt), label: `x = ${plain(par.tex('y'))}` },
        { pts: sample((y) => ln.eval(y), y1 - 0.8, y2 + 0.8).map(([y, x]) => [x, y] as Pt), label: plain(lnx.tex), color: 'accent2' },
      ],
      descr: `Парабола $x=${par.tex('y')}$ левее прямой $x=${ln.tex('y')}$ при $${y1}\\le y\\le ${y2}$.`,
    };
  }
  // треугольник: основание на оси Ox от x1 до x2, вершина (x3, h)
  const x1 = rng.int(-2, 1), x2 = x1 + rng.pick([2, 3, 4]), h = rng.pick([1, 2, 3]) * rng.pick([1, -1]);
  const x3 = rng.pick([x1, x2, x1 + 1, x2 - 1]);
  const L = line([x1, 0], [x3, h]), R = line([x2, 0], [x3, h]);
  const lo = h > 0 ? L.xOfY! : R.xOfY!;
  const hi = h > 0 ? R.xOfY! : L.xOfY!;
  // при h < 0 «левая» и «правая» стороны те же, но y убывает: интегрируем по y от h до 0
  const it: Iter = h > 0 ? { outer: 'y', a: q(0), b: Q.of(h), lo: L.xOfY!, hi: R.xOfY! } : { outer: 'y', a: Q.of(h), b: q(0), lo: L.xOfY!, hi: R.xOfY! };
  void lo; void hi;
  const order = x3 === x1 || x3 === x2 ? 'both' : 'y';
  return {
    it, order,
    bounds: [L.tex, R.tex, 'y=0'],
    corners: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x3, y: h }],
    curves: [
      { pts: [[x1, 0], [x3, h]], label: plain(L.tex) },
      { pts: [[x2, 0], [x3, h]], label: plain(R.tex), color: 'accent2' },
      { pts: [[x1, 0], [x2, 0]], label: 'y = 0', color: 'muted' },
    ],
    descr: `Треугольник с вершинами $(${x1};0)$, $(${x2};0)$, $(${x3};${h})$. При фиксированном $y$ точка идёт от левой стороны до правой: обе стороны удобно записать как $x(y)$.`,
  };
}

function regionFigure(pr: PolyRegion): Figure {
  const poly = iterPolygon(pr.it);
  return {
    view: fitView([...poly, ...pr.corners.map((c) => [c.x, c.y] as Pt)], 0.25),
    fills: [{ rings: [poly] }],
    curves: pr.curves,
    marks: pr.corners.map((c) => ({ x: c.x, y: c.y, label: `(${c.x}; ${c.y})` })),
  };
}

const orderText = (it: Iter) => (it.outer === 'x'
  ? `$D:\\ ${it.a.tex()}\\le x\\le ${it.b.tex()},\\ ${it.lo.tex('x')}\\le y\\le ${it.hi.tex('x')}$`
  : `$D:\\ ${it.a.tex()}\\le y\\le ${it.b.tex()},\\ ${it.lo.tex('y')}\\le x\\le ${it.hi.tex('y')}$`);

// ---------- А1. Двойной интеграл по области ----------

/** Пример из КР: полукруг y = √(2Rx − x²) сверху, прямая y = m(x − 2R) снизу, x = 0. */
function semicircleProblem(rng: Rng) {
  const R = rng.pick([1, 1, 2]), m = rng.pick([q(1), q(1), q(1, 2), q(2)]);
  const al = rng.pick([1, 2, -1]), be = rng.pick([1, -1, 2]), ga = rng.int(-2, 2);
  const F = new Poly2([[1, 0, al], [0, 1, be], [0, 0, ga]]);
  // ∫_0^{2R} √(2Rx − x²) dx = πR²/2,  ∫ x√(…) dx = πR³/2
  const J0 = Ex.pi(q(R * R, 2)), J1 = Ex.pi(q(R ** 3, 2));
  const lower = Poly.lin(m, m.mul(-2 * R));
  // (αx + γ)(√ − lower) + β/2 (2Rx − x² − lower²)
  const linPart = Poly.lin(al, ga);
  const polyPart = linPart.mul(lower).scale(-1).add(new Poly([0, 2 * R, -1]).sub(lower.pow(2)).scale(q(be, 2)));
  const pv = polyPart.integrate(0, 2 * R);
  const value = J1.scale(al).add(J0.scale(ga)).add(pv);
  const f = (x: number, y: number) => al * x + be * y + ga;
  const check = integrate2((x, y) => f(x, y), 0, 2 * R, (x) => lower.eval(x), (x) => Math.sqrt(Math.max(0, 2 * R * x - x * x)));
  const lnEq = line([0, lower.eval(0)], [2 * R, 0]);
  const statement = `Вычислить $\\displaystyle\\iint_D ${F.texP()}\\,dx\\,dy$, где $D$ ограничена кривыми $y=\\sqrt{${2 * R}x-x^2}$, $x=0$, $${lnEq.tex}$.`;
  const arc = (x: number) => Math.sqrt(Math.max(0, 2 * R * x - x * x));
  const poly = regionPolygon(0, 2 * R, (x) => lower.eval(x), arc, 'x', 160);
  const fig: Figure = {
    view: fitView(poly, 0.25),
    fills: [{ rings: [poly] }],
    curves: [
      { pts: sample(arc, 0, 2 * R, 120), label: `y = √(${2 * R}x − x²)` },
      { pts: sample((x) => lower.eval(x), -0.3, 2 * R + 0.3), label: plain(lnEq.tex), color: 'accent2' },
      { pts: [[0, lower.eval(0) - 0.5], [0, R + 0.5]], label: 'x = 0', color: 'muted', dashed: true },
    ],
    marks: [{ x: 0, y: lower.eval(0), label: `(0; ${lower.evalQ(0).toString()})` }, { x: 2 * R, y: 0, label: `(${2 * R}; 0)` }, { x: 0, y: 0 }],
  };
  return {
    statement,
    fields: [numField('Значение интеграла', value, check)],
    hints: [
      `Кривая $y=\\sqrt{${2 * R}x-x^2}$ — верхняя половина окружности $(x-${R})^2+y^2=${R * R}$. Нарисуйте область: где прямая пересекает ось $Ox$ и прямую $x=0$?`,
      `$D:\\ 0\\le x\\le ${2 * R},\\ ${lower.tex()}\\le y\\le\\sqrt{${2 * R}x-x^2}$. Интегрируйте сначала по $y$.`,
      `Понадобятся $\\int_0^{${2 * R}}\\sqrt{${2 * R}x-x^2}\\,dx=${J0.tex()}$ (площадь полукруга) и $\\int_0^{${2 * R}}x\\sqrt{${2 * R}x-x^2}\\,dx=${J1.tex()}$ (центр полукруга при $x=${R}$).`,
    ],
    steps: [
      `Область: сверху полуокружность $(x-${R})^2+y^2=${R * R},\\ y\\ge0$, снизу прямая $y=${lower.tex()}$, слева $x=0$. Прямая проходит через $(0;${lower.evalQ(0).tex()})$ и $(${2 * R};0)$.`,
      `$D:\\ 0\\le x\\le ${2 * R},\\ ${lower.tex()}\\le y\\le \\sqrt{${2 * R}x-x^2}$.`,
      `Внутренний интеграл: $$\\int_{${lower.tex()}}^{\\sqrt{${2 * R}x-x^2}}${F.texP()}\\,dy = ${linPart.texP()}\\Big(\\sqrt{${2 * R}x-x^2}-${lower.texP()}\\Big)${signedQ(q(be, 2))}\\Big(${2 * R}x-x^2-${lower.texP()}^2\\Big).$$`,
      `Слагаемые с корнем: $\\int_0^{${2 * R}}\\sqrt{${2 * R}x-x^2}\\,dx=${J0.tex()}$ (площадь полукруга радиуса ${R}), $\\int_0^{${2 * R}}x\\sqrt{${2 * R}x-x^2}\\,dx=${J1.tex()}$. Их вклад: $${J1.scale(al).add(J0.scale(ga)).tex()}$.`,
      `Остальное — многочлен: $$\\int_0^{${2 * R}}\\Big(${polyPart.tex()}\\Big)dx=${pv.tex()}.$$`,
      `Итого: $\\iint_D = ${value.tex()}$.`,
    ],
    figure: fig,
  };
}

const A1: Generator = {
  id: 'a-region',
  section: 'A',
  title: 'Двойной интеграл по области',
  blurb: 'Область из прямых, парабол и дуг окружностей: расставить пределы и вычислить',
  tickets: [1],
  build: (rng) => {
    if (rng.next() < 0.3) return semicircleProblem(rng);
    const pr = polyRegion(rng);
    const F = randomIntegrand(rng);
    const r = iterated(F, pr.it);
    reject(r.value.isZero() || !niceQ(r.value, 60, 3000));
    const check = iterNumeric((x, y) => F.eval(x, y), pr.it);
    return {
      statement: `Вычислить $\\displaystyle\\iint_D ${F.texP()}\\,dx\\,dy$, где $D$ ограничена линиями ${pr.bounds.map((b) => `$${b}$`).join(', ')}. Как удобнее задать область?`,
      fields: [
        choiceField('Область $D$ записывается', ORDER_OPTS, pr.order),
        numField('Значение интеграла', r.value, check),
      ],
      hints: [
        `Нарисуйте область и найдите точки пересечения границ. ${pr.descr}`,
        `Если при фиксированном $x$ (или $y$) нижняя и верхняя границы — одни и те же кривые на всём отрезке, область задаётся одним повторным интегралом. ${orderText(pr.it)}.`,
        `$$\\iint_D = ${r.setup}$$`,
        ...r.steps.slice(0, 1),
      ],
      steps: [
        `Точки пересечения границ: ${pr.corners.map((c) => `$(${c.x};${c.y})$`).join(', ')}. ${pr.descr}`,
        `${orderText(pr.it)}. ${pr.order === 'both' ? 'В другом порядке область тоже задаётся одним интегралом.' : `В другом порядке пришлось бы разбивать область на части (меняется одна из границ).`}`,
        `$$\\iint_D ${F.texP()}\\,dx\\,dy = ${r.setup}.$$`,
        ...r.steps,
      ],
      figure: regionFigure(pr),
    };
  },
};

// ---------- А2. Смена порядка интегрирования ----------

interface B { m: string; t: string }
const b = (m: string, t: string = m): B => ({ m, t });
interface OrderTemplate { x: [B, B, B, B][]; y: [B, B, B, B][]; why: string }

function orderTemplates(rng: Rng): OrderTemplate {
  const k = rng.int(0, 9);
  switch (k) {
    case 0: {
      const c = rng.pick([1, 4]), s = Math.sqrt(c);
      return {
        x: [[b('0'), b(`${c}`), b('0'), b('sqrt(x)', '\\sqrt{x}')], [b(`${c}`), b(`${2 * c}`), b('0'), b(`sqrt(${2 * c}-x)`, `\\sqrt{${2 * c}-x}`)]],
        y: [[b('0'), b(`${s}`), b('y^2', 'y^2'), b(`${2 * c}-y^2`)]],
        why: `Кривые $y=\\sqrt{x}$ ($x=y^2$) и $y=\\sqrt{${2 * c}-x}$ ($x=${2 * c}-y^2$) пересекаются в точке $(${c};${s})$. При фиксированном $y\\in[0;${s}]$ точка идёт от параболы $x=y^2$ до параболы $x=${2 * c}-y^2$.`,
      };
    }
    case 1: {
      const a = rng.pick([1, 2, 3]);
      return {
        x: [[b('0'), b(`${a}`), b('0'), b('x')], [b(`${a}`), b(`${2 * a}`), b('0'), b(`${2 * a}-x`)]],
        y: [[b('0'), b(`${a}`), b('y'), b(`${2 * a}-y`)]],
        why: `Область — треугольник с вершинами $(0;0)$, $(${a};${a})$, $(${2 * a};0)$. При фиксированном $y$ точка идёт от прямой $x=y$ до прямой $x=${2 * a}-y$.`,
      };
    }
    case 2: {
      const a = rng.pick([1, 2]);
      return {
        x: [[b('0'), b(`${a}`), b('x'), b(`${2 * a}-x`)]],
        y: [[b('0'), b(`${a}`), b('0'), b('y')], [b(`${a}`), b(`${2 * a}`), b('0'), b(`${2 * a}-y`)]],
        why: `Область — треугольник $(0;0)$, $(0;${2 * a})$, $(${a};${a})$. Правая граница меняется в точке $y=${a}$: при $y\\le ${a}$ это прямая $x=y$, при $y\\ge ${a}$ — прямая $x=${2 * a}-y$. Поэтому интеграл распадается на два.`,
      };
    }
    case 3: {
      const a = rng.pick([1, 2, 3]);
      return {
        x: [[b('0'), b(`${a}`), b('0'), b(`sqrt(${a * a}-x^2)`, `\\sqrt{${a * a}-x^2}`)]],
        y: [[b('0'), b(`${a}`), b('0'), b(`sqrt(${a * a}-y^2)`, `\\sqrt{${a * a}-y^2}`)]],
        why: `Область — четверть круга $x^2+y^2\\le ${a * a}$ в первой четверти. Правая граница при фиксированном $y$ — дуга $x=\\sqrt{${a * a}-y^2}$.`,
      };
    }
    case 4: {
      const c = rng.pick([1, 2, 3]);
      return {
        x: [[b('0'), b(`${c}`), b('x^2'), b(`${c}*x`, `${c === 1 ? '' : c}x`)]],
        y: [[b('0'), b(`${c * c}`), b(`y/${c}`, c === 1 ? 'y' : `\\frac{y}{${c}}`), b('sqrt(y)', '\\sqrt{y}')]],
        why: `Парабола $y=x^2$ и прямая $y=${c === 1 ? '' : c}x$ пересекаются в $(0;0)$ и $(${c};${c * c})$. При фиксированном $y$ точка идёт от прямой $x=${c === 1 ? 'y' : `\\frac{y}{${c}}`}$ до параболы $x=\\sqrt{y}$.`,
      };
    }
    case 5: {
      const a = rng.pick([1, 2]);
      return {
        x: [[b(`${-a}`), b(`${a}`), b('x^2'), b(`${a * a}`)]],
        y: [[b('0'), b(`${a * a}`), b('-sqrt(y)', '-\\sqrt{y}'), b('sqrt(y)', '\\sqrt{y}')]],
        why: `Область между параболой $y=x^2$ и прямой $y=${a * a}$. При фиксированном $y\\in[0;${a * a}]$: $-\\sqrt{y}\\le x\\le\\sqrt{y}$.`,
      };
    }
    case 6:
      return {
        x: [[b('1'), b('e'), b('0'), b('log(x)', '\\ln x')]],
        y: [[b('0'), b('1'), b('e^y', 'e^y'), b('e')]],
        why: 'Под кривой $y=\\ln x$ при $1\\le x\\le e$. Обратная функция $x=e^y$; при фиксированном $y\\in[0;1]$ точка идёт от кривой $x=e^y$ до прямой $x=e$.',
      };
    case 7:
      return {
        x: [[b('0'), b('pi/2', '\\frac{\\pi}{2}'), b('0'), b('sin(x)', '\\sin x')]],
        y: [[b('0'), b('1'), b('asin(y)', '\\arcsin y'), b('pi/2', '\\frac{\\pi}{2}')]],
        why: 'Под кривой $y=\\sin x$ при $0\\le x\\le\\frac{\\pi}{2}$. Обратная функция на этом участке — $x=\\arcsin y$.',
      };
    case 8: {
      const a = rng.pick([1, 2]);
      return {
        x: [[b('0'), b(`${2 * a}`), b('0'), b(`sqrt(${2 * a}*x-x^2)`, `\\sqrt{${2 * a}x-x^2}`)]],
        y: [[b('0'), b(`${a}`), b(`${a}-sqrt(${a * a}-y^2)`, `${a}-\\sqrt{${a * a}-y^2}`), b(`${a}+sqrt(${a * a}-y^2)`, `${a}+\\sqrt{${a * a}-y^2}`)]],
        why: `Это верхний полукруг $(x-${a})^2+y^2\\le ${a * a}$. Решая уравнение окружности относительно $x$: $x=${a}\\pm\\sqrt{${a * a}-y^2}$.`,
      };
    }
    default: {
      const a = rng.pick([1, 2]);
      return {
        x: [[b('0'), b(`${a}`), b('0'), b(`x^2/${a}`, a === 1 ? 'x^2' : `\\frac{x^2}{${a}}`)], [b(`${a}`), b(`${2 * a}`), b('0'), b(`${2 * a}-x`)]],
        y: [[b('0'), b(`${a}`), b(`sqrt(${a}*y)`, a === 1 ? '\\sqrt{y}' : `\\sqrt{${a}y}`), b(`${2 * a}-y`)]],
        why: `Парабола $y=${a === 1 ? 'x^2' : `\\frac{x^2}{${a}}`}$ и прямая $y=${2 * a}-x$ пересекаются в $(${a};${a})$. При фиксированном $y\\in[0;${a}]$: от параболы $x=${a === 1 ? '\\sqrt{y}' : `\\sqrt{${a}y}`}$ до прямой $x=${2 * a}-y$.`,
      };
    }
  }
}

function piecesTex(ps: [B, B, B, B][], outer: 'x' | 'y'): string {
  const inner = outer === 'x' ? 'y' : 'x';
  return ps.map(([a, bb, lo, hi]) => `\\int_{${a.t}}^{${bb.t}} d${outer}\\int_{${lo.t}}^{${hi.t}} f(x,y)\\,d${inner}`).join(' + ');
}

const toPieces = (ps: [B, B, B, B][]): Piece[] => ps.map(([a, bb, lo, hi]) => ({ from: a.m, to: bb.m, lo: lo.m, hi: hi.m }));

function piecesPolygons(ps: Piece[], outer: 'x' | 'y'): Pt[][] {
  return ps.map((p) => {
    const a = evalC(p.from)?.re ?? 0;
    const bb = evalC(p.to)?.re ?? 0;
    const lo = compile(p.lo, [outer]), hi = compile(p.hi, [outer]);
    if (!lo.ok || !hi.ok) return [];
    return regionPolygon(a, bb, (t) => lo.at([t]).re, (t) => hi.at([t]).re, outer, 100);
  });
}

const A2: Generator = {
  id: 'a-order',
  section: 'A',
  title: 'Смена порядка интегрирования',
  blurb: 'Сумма двух интегралов → один и наоборот; ответ — пределы',
  tickets: [1],
  build: (rng) => {
    const t = orderTemplates(rng);
    const givenX = rng.next() < 0.7;
    const given = givenX ? t.x : t.y, ans = givenX ? t.y : t.x;
    const go: 'x' | 'y' = givenX ? 'x' : 'y', ao: 'x' | 'y' = givenX ? 'y' : 'x';
    const field: RegionField = {
      kind: 'region', label: 'Повторный интеграл в другом порядке', outer: ao,
      ref: toPieces(given), refOuter: go, answer: toPieces(ans), maxPieces: 2,
      tex: piecesTex(ans, ao),
    };
    const polys = piecesPolygons(field.ref, go);
    const all = polys.flat();
    const fig: Figure = {
      view: fitView(all, 0.25),
      fills: polys.map((p) => ({ rings: [p] })),
      curves: polys.map((p) => ({ pts: [...p, p[0]], color: 'accent' as const, width: 1.5 })),
    };
    return {
      statement: `Изменить порядок интегрирования: $$${piecesTex(given, go)}.$$`,
      fields: [field],
      hints: [
        `Запишите область неравенствами по каждому слагаемому и нарисуйте её (объедините части).`,
        `Теперь внешняя переменная — $${ao}$. Найдите её наименьшее и наибольшее значение на области и выразите границы через $${ao}$ (обратные функции).`,
        t.why,
      ],
      steps: [
        `Область по данным пределам: ${given.map(([a, bb, lo, hi]) => `$${a.t}\\le ${go}\\le ${bb.t},\\ ${lo.t}\\le ${ao}\\le ${hi.t}$`).join(' и ')}.`,
        t.why,
        `Ответ: $$${piecesTex(ans, ao)}.$$`,
      ],
      figure: fig,
    };
  },
};

// ---------- полярные координаты ----------

type PolarRegion = { kind: 'sector'; R1: Q; R2: Q; al: Q; be: Q } | { kind: 'shiftx'; a: Q } | { kind: 'shifty'; a: Q };
/** c · r^p · cos^m φ · sin^n φ (без якобиана r). */
interface PTerm { c: Q; p: number; m: number; n: number }

const powTex = (v: string, k: number) => (k === 0 ? '' : k === 1 ? v : `${v}^{${k}}`);
const signedQ = (c: Q) => (c.sign() < 0 ? c.tex() : `+${c.tex()}`);
const paren = (t: string) => (/[+-]/.test(t.slice(1)) ? `\\left(${t}\\right)` : t);
function ptermTex(t: PTerm): string {
  const body = `${powTex('r', t.p)}${powTex('\\cos', t.m)}${t.m ? '\\varphi' : ''}${powTex('\\sin', t.n)}${t.n ? '\\varphi' : ''}`.replace(/\\cos\^\{(\d+)\}/, '\\cos^{$1}');
  if (body === '') return t.c.tex();
  return `${t.c.eq(1) ? '' : t.c.eq(-1) ? '-' : t.c.tex()}${body}`;
}
function ptermsTex(ts: PTerm[]): string {
  return ts.map((t, i) => { const s = ptermTex(t); return i && !s.startsWith('-') ? `+${s}` : s; }).join('');
}

/** ∬ в полярных: точное значение и шаги. */
export function polarIntegral(region: PolarRegion, terms: PTerm[], expR2 = false): { value: Ex; steps: string[]; setup: string } {
  let value = Ex.of(0);
  const steps: string[] = [];
  const withJ = terms.map((t) => ({ ...t, p: t.p + 1 }));
  const integrandTex = expR2 ? 'e^{r^2}\\,r' : `\\left(${ptermsTex(terms)}\\right) r`;
  if (region.kind === 'sector') {
    const { R1, R2, al, be } = region;
    const setup = `\\int_{${angleTex(al)}}^{${angleTex(be)}} d\\varphi \\int_{${R1.tex()}}^{${R2.tex()}} ${integrandTex}\\,dr`;
    if (expR2) {
      const rad = Ex.e(q(1, 2), R2.mul(R2).n).sub(R1.isZero() ? Ex.of(q(1, 2)) : Ex.e(q(1, 2), R1.mul(R1).n));
      reject(!R2.mul(R2).isInt() || !R1.mul(R1).isInt());
      const ang = Ex.pi(be.sub(al));
      value = rad.mul(ang);
      steps.push(`Интеграл распадается в произведение: $\\int ${integrandTex}\\,dr = \\Big[\\tfrac12 e^{r^2}\\Big]_{${R1.tex()}}^{${R2.tex()}} = ${rad.tex()}$, а $\\int d\\varphi = ${ang.tex()}$.`);
      return { value, steps, setup };
    }
    const parts: string[] = [];
    for (const t of withJ) {
      const rad = new Poly([...Array(t.p).fill(0), 1]).integrate(R1, R2).mul(t.c);
      const ang = trigInt(t.m, t.n, al, be);
      value = value.add(ang.scale(rad));
      parts.push(`${coefTex(t.c)}\\int_{${R1.tex()}}^{${R2.tex()}} ${powTex('r', t.p) || '1'}\\,dr\\cdot\\int_{${angleTex(al)}}^{${angleTex(be)}} ${powTex('\\cos', t.m)}${t.m ? '\\varphi' : ''}${powTex('\\sin', t.n)}${t.n ? '\\varphi' : ''}${t.m || t.n ? '' : '1'}\\,d\\varphi = ${rad.tex()}\\cdot\\left(${ang.tex()}\\right)`);
    }
    steps.push(`Пределы постоянные — интеграл распадается в произведение: $$${parts.join(',\\quad ')}.$$`);
    steps.push(`Итого: $${value.tex()}$.`);
    return { value, steps, setup };
  }
  const a = region.a;
  const isX = region.kind === 'shiftx';
  const trig = isX ? '\\cos' : '\\sin';
  const [lo, hi] = isX ? [q(-1, 2), q(1, 2)] : [q(0), q(1)];
  const setup = `\\int_{${angleTex(lo)}}^{${angleTex(hi)}} d\\varphi \\int_{0}^{${a.mul(2).tex()}${trig}\\varphi} ${integrandTex}\\,dr`;
  const inner: string[] = [];
  for (const t of withJ) {
    const k = Q.of(a.mul(2).value() ** (t.p + 1)).div(t.p + 1).mul(t.c);
    const m = isX ? t.m + t.p + 1 : t.m, n = isX ? t.n : t.n + t.p + 1;
    const ang = trigInt(m, n, lo, hi);
    value = value.add(ang.scale(k));
    inner.push(`${k.tex()}${powTex('\\cos', m)}${m ? '\\varphi' : ''}${powTex('\\sin', n)}${n ? '\\varphi' : ''}`);
  }
  steps.push(`Внутренний интеграл: $\\int_0^{${a.mul(2).tex()}${trig}\\varphi} ${integrandTex}\\,dr = ${inner.join('+').replace(/\+-/g, '-')}$.`);
  steps.push(`Внешний — по формуле Валлиса / понижением степени: итог $${value.tex()}$.`);
  return { value, steps, setup };
}

interface Integrand { tex: string; terms: PTerm[]; f: (x: number, y: number) => number; exp?: boolean }
const INTEGRANDS: Integrand[] = [
  { tex: 'x^2+y^2', terms: [{ c: q(1), p: 2, m: 0, n: 0 }], f: (x, y) => x * x + y * y },
  { tex: '\\sqrt{x^2+y^2}', terms: [{ c: q(1), p: 1, m: 0, n: 0 }], f: (x, y) => Math.hypot(x, y) },
  { tex: 'x', terms: [{ c: q(1), p: 1, m: 1, n: 0 }], f: (x) => x },
  { tex: 'y', terms: [{ c: q(1), p: 1, m: 0, n: 1 }], f: (_x, y) => y },
  { tex: 'xy', terms: [{ c: q(1), p: 2, m: 1, n: 1 }], f: (x, y) => x * y },
  { tex: 'y^2', terms: [{ c: q(1), p: 2, m: 0, n: 2 }], f: (_x, y) => y * y },
  { tex: '1+x^2+y^2', terms: [{ c: q(1), p: 0, m: 0, n: 0 }, { c: q(1), p: 2, m: 0, n: 0 }], f: (x, y) => 1 + x * x + y * y },
  { tex: '\\frac{1}{\\sqrt{x^2+y^2}}', terms: [{ c: q(1), p: -1, m: 0, n: 0 }], f: (x, y) => 1 / Math.hypot(x, y) },
  { tex: 'e^{x^2+y^2}', terms: [], f: (x, y) => Math.exp(x * x + y * y), exp: true },
];

const RAY: Record<string, string> = {
  '0': 'y=0\\ (x\\ge0)', '1/6': 'y=\\frac{x}{\\sqrt3}', '1/4': 'y=x', '1/3': 'y=\\sqrt3\\,x', '1/2': 'x=0\\ (y\\ge0)',
  '2/3': 'y=-\\sqrt3\\,x', '3/4': 'y=-x', '5/6': 'y=-\\frac{x}{\\sqrt3}', '1': 'y=0\\ (x\\le0)',
};

function polarNumeric(region: PolarRegion, f: (x: number, y: number) => number): number {
  const F = (r: number, ph: number) => f(r * Math.cos(ph), r * Math.sin(ph)) * r;
  if (region.kind === 'sector') return integrate2((ph, r) => F(r, ph), region.al.value() * Math.PI, region.be.value() * Math.PI, () => region.R1.value(), () => region.R2.value());
  const a = region.a.value();
  if (region.kind === 'shiftx') return integrate2((ph, r) => F(r, ph), -Math.PI / 2, Math.PI / 2, () => 0, (ph) => 2 * a * Math.cos(ph));
  return integrate2((ph, r) => F(r, ph), 0, Math.PI, () => 0, (ph) => 2 * a * Math.sin(ph));
}

function polarRegionText(rg: PolarRegion): string {
  if (rg.kind === 'shiftx') return `$x^2+y^2\\le ${rg.a.mul(2).tex()}x$`;
  if (rg.kind === 'shifty') return `$x^2+y^2\\le ${rg.a.mul(2).tex()}y$`;
  const full = rg.al.isZero() && rg.be.eq(2);
  const ring = rg.R1.isZero() ? `$x^2+y^2\\le ${rg.R2.mul(rg.R2).tex()}$` : `$${rg.R1.mul(rg.R1).tex()}\\le x^2+y^2\\le ${rg.R2.mul(rg.R2).tex()}$`;
  if (full) return ring;
  const r1 = RAY[rg.al.toString()], r2 = RAY[rg.be.toString()];
  return `часть ${rg.R1.isZero() ? 'круга' : 'кольца'} ${ring} между лучами $${r1}$ и $${r2}$`;
}

function polarFigure(rg: PolarRegion): Figure {
  let rings: Pt[][];
  if (rg.kind === 'sector') {
    const a = rg.al.value() * Math.PI, bb = rg.be.value() * Math.PI;
    const outer = circlePts(0, 0, rg.R2.value(), a, bb, 100);
    const inner = rg.R1.isZero() ? [[0, 0] as Pt] : circlePts(0, 0, rg.R1.value(), a, bb, 100).reverse();
    rings = rg.al.isZero() && rg.be.eq(2) && !rg.R1.isZero() ? [circlePts(0, 0, rg.R2.value()), circlePts(0, 0, rg.R1.value())] : [[...outer, ...inner]];
  } else {
    const a = rg.a.value();
    rings = [rg.kind === 'shiftx' ? circlePts(a, 0, a) : circlePts(0, a, a)];
  }
  const all = rings.flat();
  return { view: fitView(all, 0.2), fills: [{ rings }], curves: rings.map((r) => ({ pts: [...r, r[0]], width: 1.5 })) };
}

function randomSector(rng: Rng): PolarRegion {
  const kind = rng.int(0, 3);
  const R2 = rng.pick([1, 2, 3]);
  if (kind === 0) return { kind: 'sector', R1: q(0), R2: q(R2), al: q(0), be: q(2) };
  if (kind === 1) return { kind: 'sector', R1: q(1), R2: q(R2 + 1), al: q(0), be: q(2) };
  const [al, be] = rng.pick([[q(0), q(1, 2)], [q(0), q(1)], [q(1, 4), q(1, 2)], [q(0), q(1, 4)], [q(1, 6), q(1, 3)], [q(1, 2), q(1)], [q(1, 4), q(3, 4)]] as [Q, Q][]);
  return { kind: 'sector', R1: kind === 3 ? q(1) : q(0), R2: q(kind === 3 ? R2 + 1 : R2), al, be };
}

const A3: Generator = {
  id: 'a-polar',
  section: 'A',
  title: 'Полярные координаты',
  blurb: 'Круги, кольца, секторы, смещённые круги $x^2+y^2=2ax$',
  tickets: [2],
  build: (rng) => {
    const shifted = rng.next() < 0.3;
    const rg: PolarRegion = shifted ? { kind: rng.pick(['shiftx', 'shifty'] as const), a: q(rng.pick([1, 1, 2])) } : randomSector(rng);
    let ig = rng.pick(INTEGRANDS);
    if (shifted && (ig.exp || ig.tex === 'xy')) ig = INTEGRANDS[0];
    if (rg.kind === 'sector' && ig.exp && !rg.R1.isZero() && !rg.R1.eq(1)) ig = INTEGRANDS[1];
    const r = polarIntegral(rg, ig.terms, ig.exp);
    reject(r.value.isZero() || !niceEx(r.value));
    const check = polarNumeric(rg, ig.f);
    const regionTxt = polarRegionText(rg);
    const rangeTxt = rg.kind === 'sector'
      ? `$${angleTex(rg.al)}\\le\\varphi\\le ${angleTex(rg.be)},\\ ${rg.R1.tex()}\\le r\\le ${rg.R2.tex()}$`
      : rg.kind === 'shiftx' ? `$-\\frac{\\pi}{2}\\le\\varphi\\le\\frac{\\pi}{2},\\ 0\\le r\\le ${rg.a.mul(2).tex()}\\cos\\varphi$`
        : `$0\\le\\varphi\\le\\pi,\\ 0\\le r\\le ${rg.a.mul(2).tex()}\\sin\\varphi$`;
    return {
      statement: `Перейдя к полярным координатам, вычислить $\\displaystyle\\iint_D ${paren(ig.tex)}\\,dx\\,dy$, где $D$ — ${regionTxt}.`,
      fields: [numField('Значение интеграла', r.value, check)],
      hints: [
        '$x=r\\cos\\varphi,\\ y=r\\sin\\varphi,\\ dx\\,dy=r\\,dr\\,d\\varphi$ (не забудьте якобиан $r$).',
        rg.kind === 'sector' ? `Область в полярных: ${rangeTxt}.` : `Подставьте $x=r\\cos\\varphi$, $y=r\\sin\\varphi$ в уравнение окружности: $r^2=${rg.a.mul(2).tex()}r${rg.kind === 'shiftx' ? '\\cos' : '\\sin'}\\varphi$. Отсюда ${rangeTxt}.`,
        `$$\\iint_D = ${r.setup}$$`,
      ],
      steps: [
        `Полярные координаты: $x=r\\cos\\varphi$, $y=r\\sin\\varphi$, $dx\\,dy=r\\,dr\\,d\\varphi$. Подынтегральная функция: $${ig.exp ? 'e^{r^2}' : ptermsTex(ig.terms)}$.`,
        `Область: ${rangeTxt}.`,
        `$$\\iint_D = ${r.setup}.$$`,
        ...r.steps,
      ],
      figure: polarFigure(rg),
    };
  },
};

// ---------- А4. Объём тела ----------

const A4: Generator = {
  id: 'a-volume',
  section: 'A',
  title: 'Объём тела',
  blurb: 'Тело между поверхностями: $V=\\iint_D (z_{верх}-z_{низ})\\,dx\\,dy$',
  tickets: [2, 3],
  build: (rng) => {
    const kind = rng.int(0, 4);
    let rg: PolarRegion, terms: PTerm[], statement: string, top: string, bottom: string, why: string;
    let f: (x: number, y: number) => number;
    if (kind === 0) {
      // пример КР: x = 0, y = x, z = 0, x² + y² = R², z = k(x² + y²) + c
      const R = rng.pick([1, 2, 3]), k = rng.pick([1, 1, 2]), c = rng.pick([0, 1, 2]);
      const rays = rng.pick([
        [q(1, 4), q(1, 2), 'x=0,\\ y=x'], [q(0), q(1, 4), 'y=0,\\ y=x'], [q(0), q(1, 2), 'x=0,\\ y=0'],
        [q(0), q(1, 3), 'y=0,\\ y=\\sqrt3\\,x'], [q(1, 6), q(1, 2), 'x=0,\\ y=\\frac{x}{\\sqrt3}'],
      ] as [Q, Q, string][]);
      rg = { kind: 'sector', R1: q(0), R2: q(R), al: rays[0], be: rays[1] };
      terms = [{ c: q(k), p: 2, m: 0, n: 0 }, ...(c ? [{ c: q(c), p: 0, m: 0, n: 0 }] : [])];
      top = `${k === 1 ? '' : k}(x^2+y^2)${c ? `+${c}` : ''}`.replace(/^\(x\^2\+y\^2\)/, 'x^2+y^2');
      bottom = '0';
      statement = `Найти объём тела, ограниченного поверхностями $${rays[2]},\\ z=0,\\ x^2+y^2=${R * R},\\ z=${top}$ $(x\\ge0,\\ y\\ge0)$.`;
      why = `Тело стоит на секторе круга радиуса ${R} между лучами; сверху — параболоид $z=${top}$, снизу — плоскость $z=0$.`;
      f = (x, y) => k * (x * x + y * y) + c;
    } else if (kind === 1) {
      const h = rng.pick([1, 4, 9]);
      rg = { kind: 'sector', R1: q(0), R2: Ex.sqrt(h).asQ() ?? q(0), al: q(0), be: q(2) };
      reject(rg.R2.isZero());
      terms = [{ c: q(h), p: 0, m: 0, n: 0 }, { c: q(-1), p: 2, m: 0, n: 0 }];
      top = `${h}-x^2-y^2`; bottom = '0';
      statement = `Найти объём тела, ограниченного параболоидом $z=${h}-x^2-y^2$ и плоскостью $z=0$.`;
      why = `Проекция тела на $Oxy$ — круг $x^2+y^2\\le ${h}$ (там, где $z\\ge0$).`;
      f = (x, y) => h - x * x - y * y;
    } else if (kind === 2) {
      const a = rng.pick([1, 2]);
      const isX = rng.next() < 0.5;
      rg = { kind: isX ? 'shiftx' : 'shifty', a: q(a) };
      terms = [{ c: q(2 * a), p: 1, m: isX ? 1 : 0, n: isX ? 0 : 1 }, { c: q(-1), p: 2, m: 0, n: 0 }];
      const v = isX ? 'x' : 'y';
      top = `${2 * a}${v}`; bottom = 'x^2+y^2';
      statement = `Найти объём тела, ограниченного параболоидом $z=x^2+y^2$ и плоскостью $z=${2 * a}${v}$.`;
      why = `Поверхности пересекаются над окружностью $x^2+y^2=${2 * a}${v}$ — это проекция тела. Внутри неё плоскость выше параболоида.`;
      f = isX ? (x, y) => 2 * a * x - x * x - y * y : (x, y) => 2 * a * y - x * x - y * y;
    } else if (kind === 3) {
      const a = rng.pick([1, 2]);
      rg = { kind: 'shiftx', a: q(a) };
      terms = [{ c: q(1), p: 2, m: 0, n: 0 }];
      top = 'x^2+y^2'; bottom = '0';
      statement = `Найти объём тела, ограниченного цилиндром $x^2+y^2=${2 * a}x$ и поверхностями $z=0$, $z=x^2+y^2$.`;
      why = `Проекция — круг $x^2+y^2\\le ${2 * a}x$ (в полярных $r\\le ${2 * a}\\cos\\varphi$).`;
      f = (x, y) => x * x + y * y;
    } else {
      const R = rng.pick([1, 2]);
      rg = { kind: 'sector', R1: q(0), R2: q(R), al: q(0), be: q(2) };
      terms = [{ c: q(R), p: 0, m: 0, n: 0 }, { c: q(-1), p: 1, m: 0, n: 0 }];
      top = `${R}`; bottom = '\\sqrt{x^2+y^2}';
      statement = `Найти объём тела, ограниченного конусом $z=\\sqrt{x^2+y^2}$ и плоскостью $z=${R}$.`;
      why = `Конус и плоскость пересекаются по окружности $x^2+y^2=${R * R}$; над кругом плоскость выше конуса.`;
      f = (x, y) => R - Math.hypot(x, y);
    }
    const r = polarIntegral(rg, terms);
    reject(r.value.isZero() || !niceEx(r.value));
    const check = polarNumeric(rg, f);
    return {
      statement,
      fields: [numField('Объём $V$', r.value, check)],
      hints: [
        `$V=\\iint_D (z_{\\text{верх}}-z_{\\text{низ}})\\,dx\\,dy$, где $D$ — проекция тела на плоскость $Oxy$. ${why}`,
        `В полярных: $z_{\\text{верх}}-z_{\\text{низ}} = ${ptermsTex(terms)}$, не забудьте множитель $r$.`,
        `$$V=${r.setup}$$`,
      ],
      steps: [
        why,
        `$V=\\iint_D\\big(${top}-${bottom === '0' ? '0' : `(${bottom})`}\\big)\\,dx\\,dy$; в полярных подынтегральная функция $${ptermsTex(terms)}$.`,
        `$$V=${r.setup}.$$`,
        ...r.steps,
      ],
      figure: { ...polarFigure(rg), caption: 'Проекция тела на плоскость Oxy' },
    };
  },
};

// ---------- А5. Приложения ----------

const A5: Generator = {
  id: 'a-apps',
  section: 'A',
  title: 'Площадь, масса, центр масс, момент инерции',
  blurb: 'Механические и геометрические приложения двойного интеграла',
  tickets: [3],
  build: (rng) => {
    const kind = rng.pick(['area', 'mass', 'center', 'inertia']);
    if (kind === 'inertia') {
      const rg = randomSector(rng);
      reject(rg.kind !== 'sector' || !(rg.al.isZero()));
      const dens = rng.next() < 0.5;
      const terms: PTerm[] = [{ c: q(1), p: dens ? 3 : 2, m: 0, n: 0 }];
      const r = polarIntegral(rg, terms);
      const check = polarNumeric(rg, (x, y) => (x * x + y * y) * (dens ? Math.hypot(x, y) : 1));
      return {
        statement: `Найти момент инерции относительно начала координат пластины $D$ — ${polarRegionText(rg)} — с плотностью $\\rho=${dens ? '\\sqrt{x^2+y^2}' : '1'}$.`,
        fields: [numField('$I_0$', r.value, check)],
        hints: ['$I_0=\\iint_D (x^2+y^2)\\rho(x,y)\\,dx\\,dy$.', `В полярных $x^2+y^2=r^2$: подынтегральное выражение $${ptermsTex(terms)}\\cdot r$.`],
        steps: [`$I_0=\\iint_D (x^2+y^2)\\rho\\,dx\\,dy = ${r.setup}$.`, ...r.steps],
        figure: polarFigure(rg),
      };
    }
    const pr = polyRegion(rng);
    if (kind === 'center') {
      const m = iterated(Poly2.const(1), pr.it), mx = iterated(Poly2.y, pr.it), my = iterated(Poly2.x, pr.it);
      const xc = my.value.div(m.value), yc = mx.value.div(m.value);
      reject(!niceQ(xc, 30) || !niceQ(yc, 30));
      const S = iterNumeric(() => 1, pr.it);
      return {
        statement: `Найти координаты центра масс однородной пластины, ограниченной линиями ${pr.bounds.map((x) => `$${x}$`).join(', ')}.`,
        fields: [numField('$x_c$', xc, iterNumeric((x) => x, pr.it) / S), numField('$y_c$', yc, iterNumeric((_x, y) => y, pr.it) / S)],
        hints: [
          '$x_c=\\dfrac{M_y}{m},\\ y_c=\\dfrac{M_x}{m}$, где $m=\\iint_D dx\\,dy$, $M_y=\\iint_D x\\,dx\\,dy$, $M_x=\\iint_D y\\,dx\\,dy$.',
          `${orderText(pr.it)}.`,
        ],
        steps: [
          `${orderText(pr.it)}.`,
          `$m=${m.setup}=${m.value.tex()}$.`,
          `$M_y=${my.setup}=${my.value.tex()}$.`,
          `$M_x=${mx.setup}=${mx.value.tex()}$.`,
          `$x_c=${my.value.tex()}:${m.value.tex()}=${xc.tex()}$, $y_c=${mx.value.tex()}:${m.value.tex()}=${yc.tex()}$.`,
        ],
        figure: regionFigure(pr),
      };
    }
    const rho = kind === 'area' ? Poly2.const(1) : rng.pick([new Poly2([[1, 0, 1], [0, 0, 3]]), new Poly2([[0, 0, 1], [0, 1, 1], [1, 0, 1]]), new Poly2([[0, 2, 1], [0, 0, 1]]), new Poly2([[2, 0, 1], [0, 0, 1]])]);
    const r = iterated(rho, pr.it);
    reject(!niceQ(r.value, 60) || r.value.sign() <= 0);
    const check = iterNumeric((x, y) => rho.eval(x, y), pr.it);
    return {
      statement: kind === 'area'
        ? `С помощью двойного интеграла найти площадь фигуры, ограниченной линиями ${pr.bounds.map((x) => `$${x}$`).join(', ')}.`
        : `Найти массу пластины, ограниченной линиями ${pr.bounds.map((x) => `$${x}$`).join(', ')}, с плотностью $\\rho(x,y)=${rho.tex()}$.`,
      fields: [numField(kind === 'area' ? 'Площадь $S$' : 'Масса $m$', r.value, check)],
      hints: [
        kind === 'area' ? '$S=\\iint_D dx\\,dy$.' : '$m=\\iint_D \\rho(x,y)\\,dx\\,dy$.',
        `${orderText(pr.it)}.`,
        `$$${r.setup}$$`,
      ],
      steps: [`${orderText(pr.it)}.`, `$$${kind === 'area' ? 'S' : 'm'} = ${r.setup}.$$`, ...r.steps],
      figure: regionFigure(pr),
    };
  },
};

export const SECTION_A: Generator[] = [A1, A2, A3, A4, A5];
export { angleMath, cosSinPi, integrate };
