/** Раздел Б. Криволинейные интегралы 1-го и 2-го рода, формула Грина, потенциальные поля. */
import { Ex, NotNice, Q, q } from '../lib/exact';
import { circlePts, fitView, param, sample, type Figure, type Pt } from '../lib/figures';
import { C, integrate } from '../lib/numeric';
import { Poly, Poly2 } from '../lib/poly';
import type { Rng } from '../lib/random';
import { angleTex } from '../lib/trig';
import { TrigPoly, poly2OnEllipse } from '../lib/trigpoly';
import type { Generator } from '../lib/types';
import { exprField, niceEx, niceQ, numField, reject, XY_POINTS } from './common';
import { Mismatch } from './runner';

const pt = (x: number | Q, y: number | Q) => `(${Q.of(x).tex()};\\,${Q.of(y).tex()})`;

/** Сдвиг многочлена: P(x + cx, y + cy). */
function shift(P: Poly2, cx: number, cy: number): Poly2 {
  let r = new Poly2();
  const X = new Poly2([[1, 0, 1], [0, 0, cx]]), Y = new Poly2([[0, 1, 1], [0, 0, cy]]);
  for (const [i, j, c] of P.entries()) r = r.add(X.pow(i).mul(Y.pow(j)).scale(c));
  return r;
}

/** Случайное поле (P, Q) с небольшими целыми коэффициентами. */
function randomField(rng: Rng): [Poly2, Poly2] {
  const c = () => rng.pick([-2, -1, 1, 1, 2]);
  const forms: (() => [Poly2, Poly2])[] = [
    () => [new Poly2([[0, 2, 1]]), new Poly2([[1, 1, 1], [1, 0, c()], [0, 1, -1]])], // как в КР: y² dx + (xy + x − y) dy
    () => [new Poly2([[0, 1, c()], [1, 1, c()]]), new Poly2([[1, 0, c()], [2, 0, rng.pick([0, 1])]])],
    () => [new Poly2([[0, 1, -1]]), new Poly2([[1, 0, 1]])],
    () => [new Poly2([[1, 0, c()], [0, 2, c()]]), new Poly2([[1, 1, c()], [0, 0, rng.int(0, 2)]])],
    () => [new Poly2([[0, 1, c()], [0, 0, rng.int(-1, 1)]]), new Poly2([[1, 0, c()], [2, 1, rng.pick([0, 1])]])],
    () => [new Poly2([[1, 1, c()]]), new Poly2([[2, 0, c()], [0, 1, c()]])],
  ];
  return rng.pick(forms)();
}

const formTex = (P: Poly2, Qp: Poly2) => {
  const p = P.isZero() ? '' : `${P.texP()}\\,dx`;
  const qq = Qp.isZero() ? '' : `${Qp.texP()}\\,dy`;
  return p && qq ? `${p}+${qq}` : p || qq;
};

// ---------- замкнутые контуры ----------

export type Contour =
  | { kind: 'ellipse'; cx: number; cy: number; a: number; b: number }
  | { kind: 'rect'; x1: number; x2: number; y1: number; y2: number }
  | { kind: 'tri'; a: number; b: number };

function contourText(c: Contour): string {
  if (c.kind === 'ellipse') {
    const X = c.cx ? `(x${c.cx > 0 ? '-' : '+'}${Math.abs(c.cx)})` : 'x';
    const Y = c.cy ? `(y${c.cy > 0 ? '-' : '+'}${Math.abs(c.cy)})` : 'y';
    if (c.a === c.b) return `окружность $${X}^2+${Y}^2=${c.a * c.a}$`;
    const fr = (v: string, k: number) => (k === 1 ? `${v}^2` : `\\dfrac{${v}^2}{${k * k}}`);
    return `эллипс $${fr(X, c.a)}+${fr(Y, c.b)}=1$`;
  }
  if (c.kind === 'rect') return `граница прямоугольника $${c.x1}\\le x\\le ${c.x2},\\ ${c.y1}\\le y\\le ${c.y2}$`;
  return `контур треугольника с вершинами $(0;0)$, $(${c.a};0)$, $(0;${c.b})$`;
}

function polygonVerts(c: Contour): [number, number][] {
  if (c.kind === 'rect') return [[c.x1, c.y1], [c.x2, c.y1], [c.x2, c.y2], [c.x1, c.y2]];
  if (c.kind === 'tri') return [[0, 0], [c.a, 0], [0, c.b]];
  return [];
}

/** ∫ по отрезку (x1,y1)→(x2,y2) формы P dx + Q dy: многочлен по t ∈ [0, 1]. */
function segmentForm(P: Poly2, Qp: Poly2, p1: [number, number], p2: [number, number]): { poly: Poly; value: Q } {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  const X = Poly.lin(dx, p1[0]), Y = Poly.lin(dy, p1[1]);
  const poly = P.sub2(X, Y).scale(dx).add(Qp.sub2(X, Y).scale(dy));
  return { poly, value: poly.integrate(0, 1) };
}

interface ClosedResult { param: Ex; green: Ex; D: Poly2; paramSteps: string[]; greenSteps: string[]; num: number }

/** ∮ против часовой стрелки двумя способами. */
export function closedIntegral(P: Poly2, Qp: Poly2, c: Contour): ClosedResult {
  const D = Qp.dx().sub(P.dy());
  const paramSteps: string[] = [];
  const greenSteps: string[] = [];
  let param = Ex.of(0), green = Ex.of(0);
  let num = 0;
  if (c.kind === 'ellipse') {
    const Pt = poly2OnEllipse(P, c.cx, c.cy, c.a, c.b), Qt = poly2OnEllipse(Qp, c.cx, c.cy, c.a, c.b);
    const integrand = Pt.mul(TrigPoly.sin.scale(-c.a)).add(Qt.mul(TrigPoly.cos.scale(c.b)));
    param = integrand.integrate(q(0), q(2));
    const xs = `${c.cx ? `${c.cx}+` : ''}${c.a === 1 ? '' : c.a}\\cos t`, ys = `${c.cy ? `${c.cy}+` : ''}${c.b === 1 ? '' : c.b}\\sin t`;
    paramSteps.push(`Параметризация: $x=${xs},\\ y=${ys}$, $dx=-${c.a === 1 ? '' : c.a}\\sin t\\,dt$, $dy=${c.b === 1 ? '' : c.b}\\cos t\\,dt$; против часовой стрелки $t$ растёт от $0$ до $2\\pi$.`);
    paramSteps.push(`Подынтегральное выражение: $P\\,dx+Q\\,dy=\\big(${integrand.tex()}\\big)\\,dt$.`);
    paramSteps.push(`Интегралы $\\int_0^{2\\pi}\\cos^m t\\sin^n t\\,dt$ с нечётной степенью равны нулю; $\\int_0^{2\\pi}\\cos^2t\\,dt=\\int_0^{2\\pi}\\sin^2t\\,dt=\\pi$. Получаем $\\int_0^{2\\pi}(\\dots)dt=${param.tex()}$.`);
    // Грин: x = cx + a r cos φ, y = cy + b r sin φ, якобиан ab·r
    const Ds = shift(D, c.cx, c.cy);
    for (const [i, j, k] of Ds.entries()) {
      const ang = new TrigPoly([[i, j, 1]]).integrate(q(0), q(2));
      green = green.add(ang.scale(k.mul(Q.of(c.a ** (i + 1) * c.b ** (j + 1))).div(i + j + 2)));
    }
    greenSteps.push(`$\\dfrac{\\partial Q}{\\partial x}-\\dfrac{\\partial P}{\\partial y}=${D.tex()}$.`);
    greenSteps.push(`Обобщённые полярные координаты: $x=${xs.replace('t', 'r\\varphi').replace('\\cos r\\varphi', 'r\\cos\\varphi')},\\ y=${ys.replace('\\sin t', 'r\\sin\\varphi')}$, якобиан $${c.a * c.b === 1 ? '' : c.a * c.b}r$, $0\\le r\\le1$, $0\\le\\varphi\\le2\\pi$. ${D.entries().length === 1 && D.entries()[0][0] === 0 && D.entries()[0][1] === 0 ? `Интеграл от константы — это константа, умноженная на площадь $\\pi\\cdot${c.a}\\cdot${c.b}$.` : 'Слагаемые с нечётной степенью $\\cos\\varphi$ или $\\sin\\varphi$ дают ноль.'}`);
    greenSteps.push(`$\\iint_D\\big(${D.tex()}\\big)dx\\,dy=${green.tex()}$.`);
    num = integrate((t) => {
      const x = c.cx + c.a * Math.cos(t), y = c.cy + c.b * Math.sin(t);
      return P.eval(x, y) * (-c.a * Math.sin(t)) + Qp.eval(x, y) * (c.b * Math.cos(t));
    }, 0, 2 * Math.PI, 32);
  } else {
    const V = polygonVerts(c);
    const parts: string[] = [];
    for (let k = 0; k < V.length; k++) {
      const p1 = V[k], p2 = V[(k + 1) % V.length];
      const s = segmentForm(P, Qp, p1, p2);
      param = param.add(s.value);
      parts.push(`$${pt(p1[0], p1[1])}\\to${pt(p2[0], p2[1])}$: $\\int_0^1\\big(${s.poly.tex('t')}\\big)dt=${s.value.tex()}$`);
      num += integrate((t) => {
        const x = p1[0] + t * (p2[0] - p1[0]), y = p1[1] + t * (p2[1] - p1[1]);
        return P.eval(x, y) * (p2[0] - p1[0]) + Qp.eval(x, y) * (p2[1] - p1[1]);
      }, 0, 1);
    }
    paramSteps.push('Контур — ломаная: каждую сторону параметризуем отрезком $x=x_1+t\\,\\Delta x,\\ y=y_1+t\\,\\Delta y,\\ t\\in[0;1]$ (против часовой стрелки).');
    paramSteps.push(parts.join('; ') + '.');
    paramSteps.push(`Сумма: $${param.tex()}$.`);
    // Грин по области
    const it = c.kind === 'rect'
      ? { a: q(c.x1), b: q(c.x2), lo: Poly.const(c.y1), hi: Poly.const(c.y2) }
      : { a: q(0), b: q(c.a), lo: Poly.const(0), hi: Poly.lin(q(-c.b, c.a), c.b) };
    const G = D.intY();
    const inner = G.sub2(Poly.x, it.hi).sub(G.sub2(Poly.x, it.lo));
    const gq = inner.integrate(it.a, it.b);
    green = Ex.of(gq);
    greenSteps.push(`$\\dfrac{\\partial Q}{\\partial x}-\\dfrac{\\partial P}{\\partial y}=${D.tex()}$.`);
    greenSteps.push(`$$\\iint_D (${D.tex()})\\,dx\\,dy=\\int_{${it.a.tex()}}^{${it.b.tex()}}dx\\int_{${it.lo.tex()}}^{${it.hi.tex()}}(${D.tex()})\\,dy=\\int_{${it.a.tex()}}^{${it.b.tex()}}\\big(${inner.tex()}\\big)dx=${gq.tex()}.$$`);
  }
  const [pv] = param.value(), [gv] = green.value();
  if (Math.abs(pv - gv) > 1e-9 * Math.max(1, Math.abs(gv)) || Math.abs(pv - num) > 1e-6 * Math.max(1, Math.abs(num))) {
    throw new Mismatch(`Грин ≠ параметризация: ${pv} / ${gv} / ${num}`);
  }
  return { param, green, D, paramSteps, greenSteps, num };
}

function contourFigure(c: Contour, cw: boolean): Figure {
  let pts: Pt[];
  if (c.kind === 'ellipse') pts = param((t) => c.cx + c.a * Math.cos(t), (t) => c.cy + c.b * Math.sin(t), 0, 2 * Math.PI, 160);
  else { const V = polygonVerts(c); pts = [...V, V[0]] as Pt[]; }
  if (cw) pts = [...pts].reverse();
  return {
    view: fitView(pts, 0.25),
    fills: [{ rings: [pts], opacity: 0.12 }],
    curves: [{ pts, arrows: true, width: 2 }],
    caption: cw ? 'Обход по часовой стрелке' : 'Обход против часовой стрелки',
  };
}

function randomContour(rng: Rng, polygons: boolean): Contour {
  const k = polygons ? rng.int(0, 3) : rng.int(0, 1);
  if (k === 0) { const a = rng.int(1, 3); let b = rng.int(1, 3); if (b === a) b = a + 1; return { kind: 'ellipse', cx: 0, cy: 0, a, b }; }
  if (k === 1) { const R = rng.int(1, 3); return { kind: 'ellipse', cx: rng.int(-1, 1), cy: rng.int(-1, 1), a: R, b: R }; }
  if (k === 2) { const x1 = rng.int(-1, 1), y1 = rng.int(-1, 1); return { kind: 'rect', x1, x2: x1 + rng.int(1, 3), y1, y2: y1 + rng.int(1, 2) }; }
  return { kind: 'tri', a: rng.int(1, 3), b: rng.int(1, 3) };
}

/** Общая часть задач 4–5 КР1: один и тот же интеграл. */
function closedCore(rng: Rng, polygons: boolean) {
  const c = randomContour(rng, polygons);
  const [P, Qp] = randomField(rng);
  const cw = rng.next() < 0.6;
  const r = closedIntegral(P, Qp, c);
  const sign = cw ? -1 : 1;
  const I = r.param.scale(sign);
  reject(!niceEx(I) || I.isZero());
  const fem = c.kind === 'rect' || (c.kind === 'ellipse' && c.a === c.b);
  const dirTxt = `проходим${fem ? 'ая' : 'ый'} ${cw ? 'по' : 'против'} часовой стрелк${cw ? 'е' : 'и'}`;
  return { c, P, Qp, cw, r, I, sign, check: r.num * sign, integral: `I=\\displaystyle\\oint_\\gamma ${formTex(P, Qp)}`, where: `где $\\gamma$ — ${contourText(c)}, ${dirTxt}` };
}

const B_ELLIPSE: Generator = {
  id: 'b-closed',
  section: 'B',
  title: 'КРИ-2 по замкнутому контуру (параметризация)',
  blurb: 'Эллипс или окружность, обход по/против часовой стрелки',
  tickets: [5],
  build: (rng) => {
    const k = closedCore(rng, false);
    return {
      statement: `Используя подходящую параметризацию контура, вычислить интеграл $${k.integral}$, ${k.where}.`,
      fields: [numField('$I$', k.I, k.check)],
      hints: [
        'Эллипс $\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=1$: $x=a\\cos t,\\ y=b\\sin t$. Против часовой стрелки $t$ растёт от $0$ до $2\\pi$.',
        k.cw ? 'Обход по часовой стрелке — $t$ убывает от $2\\pi$ до $0$: ответ меняет знак.' : 'Обход против часовой стрелки — положительное направление.',
        ...k.r.paramSteps.slice(1, 2),
      ],
      steps: [...k.r.paramSteps, k.cw ? `Обход по часовой стрелке — меняем знак: $I=${k.I.tex()}$.` : `$I=${k.I.tex()}$.`],
      figure: contourFigure(k.c, k.cw),
    };
  },
};

function greenBuild(polygons: boolean): Generator['build'] {
  return (rng) => {
    const k = closedCore(rng, polygons);
    const D = k.r.D;
    return {
      statement: `Вычислить по формуле Грина интеграл $${k.integral}$, ${k.where}.`,
      fields: [
        exprField('$\\dfrac{\\partial Q}{\\partial x}-\\dfrac{\\partial P}{\\partial y}$', ['x', 'y'], D.math(), D.tex(), XY_POINTS, { prefix: 'Q_x-P_y=', check: ([x, y]) => new C(D.eval(x as number, y as number), 0) }),
        numField('$I$', k.I, k.check),
      ],
      hints: [
        'Формула Грина: $\\oint_{\\partial D^+}P\\,dx+Q\\,dy=\\iint_D\\Big(\\dfrac{\\partial Q}{\\partial x}-\\dfrac{\\partial P}{\\partial y}\\Big)dx\\,dy$ — для обхода против часовой стрелки.',
        `$Q_x-P_y=${D.tex()}$.`,
        k.cw ? 'Обход по часовой стрелке — перед двойным интегралом знак минус.' : 'Обход положительный — знак не меняется.',
      ],
      steps: [...k.r.greenSteps, k.cw ? `Обход по часовой стрелке: $I=-${k.r.green.tex().startsWith('-') ? `(${k.r.green.tex()})` : k.r.green.tex()}=${k.I.tex()}$.` : `$I=${k.I.tex()}$.`, 'Проверка: параметризация контура даёт то же значение.'],
      figure: contourFigure(k.c, k.cw),
    };
  };
}

const B_GREEN: Generator = {
  id: 'b-green', section: 'B', title: 'Формула Грина', blurb: 'Тот же интеграл через двойной: эллипс, круг, прямоугольник, треугольник', tickets: [6],
  build: greenBuild(true),
};
/** Для пробной КР: задача 5 — тот же интеграл, что в задаче 4 (тот же seed). */
export const B_GREEN_LINKED: Generator = { ...B_GREEN, id: 'b-green-kr', title: 'Формула Грина (к задаче 4)', build: greenBuild(false) };

// ---------- КРИ-1 ----------

const B_KRI1: Generator = {
  id: 'b-kri1',
  section: 'B',
  title: 'КРИ 1-го рода, масса кривой',
  blurb: 'По отрезку, дуге окружности, графику: $ds=\\sqrt{x\'^2+y\'^2}\\,dt$',
  tickets: [4],
  build: (rng) => {
    const kind = rng.pick(['seg', 'arc', 'arc', 'graph']);
    const F = rng.pick([new Poly2([[1, 0, 1], [0, 1, 1]]), new Poly2([[1, 1, 1]]), new Poly2([[1, 0, 1]]), new Poly2([[0, 1, 1]]), new Poly2([[2, 0, 1], [0, 2, 1]]), new Poly2([[2, 1, 1]]), new Poly2([[1, 0, 2], [0, 1, -1]])]);
    if (kind === 'seg') {
      const x1 = rng.int(-2, 1), y1 = rng.int(-1, 2), dx = rng.int(1, 3), dy = rng.pick([-2, -1, 1, 2, 3]);
      const L2 = dx * dx + dy * dy;
      const X = Poly.lin(dx, x1), Y = Poly.lin(dy, y1);
      const f = F.sub2(X, Y);
      const iv = f.integrate(0, 1);
      const value = Ex.sqrt(L2).scale(iv);
      reject(iv.isZero() || !niceEx(value));
      const check = integrate((t) => F.eval(x1 + dx * t, y1 + dy * t), 0, 1) * Math.sqrt(L2);
      const A: Pt = [x1, y1], Bp: Pt = [x1 + dx, y1 + dy];
      return {
        statement: `Вычислить $\\displaystyle\\int_L ${F.texP()}\\,ds$, где $L$ — отрезок от точки $${pt(x1, y1)}$ до точки $${pt(x1 + dx, y1 + dy)}$.`,
        fields: [numField('Значение интеграла', value, check)],
        hints: ['Параметризуйте отрезок: $x=x_A+t\\,\\Delta x,\\ y=y_A+t\\,\\Delta y,\\ t\\in[0;1]$.', `$ds=\\sqrt{\\Delta x^2+\\Delta y^2}\\,dt=\\sqrt{${L2}}\\,dt$. Для КРИ-1 направление не важно.`],
        steps: [
          `$x=${X.tex('t')},\\ y=${Y.tex('t')},\\ t\\in[0;1]$; $ds=\\sqrt{${dx}^2+${dy < 0 ? `(${dy})` : dy}^2}\\,dt=${Ex.sqrt(L2).tex()}\\,dt$.`,
          `$${F.tex()}=${f.tex('t')}$ на отрезке.`,
          `$\\int_0^1\\big(${f.tex('t')}\\big)dt=${iv.tex()}$, итого $${value.tex()}$.`,
        ],
        figure: { view: fitView([A, Bp], 0.3), curves: [{ pts: [A, Bp], width: 2 }], marks: [{ x: A[0], y: A[1], label: 'A' }, { x: Bp[0], y: Bp[1], label: 'B' }] },
      };
    }
    if (kind === 'arc') {
      const R = rng.pick([1, 2, 3]);
      const [al, be] = rng.pick([[q(0), q(1, 2)], [q(0), q(1)], [q(1, 2), q(1)], [q(-1, 2), q(1, 2)], [q(0), q(2)]] as [Q, Q][]);
      const Ft = poly2OnEllipse(F, 0, 0, R, R);
      const value = Ft.integrate(al, be).scale(R);
      reject(value.isZero() || !niceEx(value));
      const check = integrate((t) => F.eval(R * Math.cos(t), R * Math.sin(t)) * R, al.value() * Math.PI, be.value() * Math.PI, 32);
      const where = be.sub(al).eq(2) ? `окружность $x^2+y^2=${R * R}$` : `дуга окружности $x^2+y^2=${R * R}$, где ${al.isZero() && be.eq(q(1, 2)) ? '$x\\ge0,\\ y\\ge0$' : al.isZero() && be.eq(1) ? '$y\\ge0$' : al.eq(q(1, 2)) ? '$x\\le0,\\ y\\ge0$' : '$x\\ge0$'}`;
      const pts = circlePts(0, 0, R, al.value() * Math.PI, be.value() * Math.PI, 100);
      return {
        statement: `Найти массу кривой $L$ с линейной плотностью $\\rho=${F.tex()}$, где $L$ — ${where}.`,
        fields: [numField('Масса $m$', value, check)],
        hints: ['$m=\\int_L\\rho\\,ds$.', `$x=${R}\\cos t,\\ y=${R}\\sin t$, $ds=${R}\\,dt$, $t\\in[${angleTex(al)};${angleTex(be)}]$.`],
        steps: [
          `$x=${R}\\cos t,\\ y=${R}\\sin t$, $ds=\\sqrt{x'^2+y'^2}\\,dt=${R}\\,dt$, $${angleTex(al)}\\le t\\le${angleTex(be)}$.`,
          `$\\rho=${Ft.tex()}$.`,
          `$m=${R}\\int_{${angleTex(al)}}^{${angleTex(be)}}\\big(${Ft.tex()}\\big)dt=${value.tex()}$.`,
        ],
        figure: { view: fitView(circlePts(0, 0, R), 0.2), curves: [{ pts: circlePts(0, 0, R), color: 'muted', dashed: true }, { pts, width: 2.5 }] },
      };
    }
    // y = x²/2, ρ = x: ∫ x√(1+x²) dx = ((1+a²)^{3/2} − 1)/3
    const a = rng.pick([q(3, 4), q(4, 3), q(5, 12), q(12, 5)]);
    const s = a.mul(a).add(1); // полный квадрат
    const rt = Q.of(Math.round(Math.sqrt(s.n))).div(Math.round(Math.sqrt(s.d)));
    reject(!rt.mul(rt).eq(s));
    const value = rt.pow(3).sub(1).div(3);
    const check = integrate((x) => x * Math.sqrt(1 + x * x), 0, a.value());
    return {
      statement: `Найти массу дуги параболы $y=\\dfrac{x^2}{2}$, $0\\le x\\le ${a.tex()}$, с плотностью $\\rho=x$.`,
      fields: [numField('Масса $m$', value, check)],
      hints: ['Для графика $y=y(x)$: $ds=\\sqrt{1+y\'^2}\\,dx$.', '$y\'=x$, $ds=\\sqrt{1+x^2}\\,dx$; замена $u=1+x^2$.'],
      steps: [
        '$ds=\\sqrt{1+x^2}\\,dx$, $m=\\int_0^{a}x\\sqrt{1+x^2}\\,dx=\\frac13(1+x^2)^{3/2}\\Big|_0^{a}$.',
        `$1+${a.tex()}^2=${s.tex()}$, $(${s.tex()})^{3/2}=${rt.pow(3).tex()}$; $m=\\frac{${rt.pow(3).tex()}-1}{3}=${value.tex()}$.`,
      ],
      figure: { view: fitView(sample((x) => x * x / 2, 0, a.value()), 0.4), curves: [{ pts: sample((x) => x * x / 2, 0, a.value()), width: 2.5, label: 'y = x²/2' }] },
    };
  },
};

// ---------- КРИ-2 по незамкнутой кривой ----------

const B_KRI2: Generator = {
  id: 'b-kri2',
  section: 'B',
  title: 'КРИ 2-го рода, работа поля',
  blurb: 'Отрезок, ломаная, парабола, дуга окружности — с учётом направления',
  tickets: [5],
  build: (rng) => {
    const [P, Qp] = randomField(rng);
    const kind = rng.pick(['seg', 'broken', 'parab', 'arc']);
    const work = rng.next() < 0.4;
    const head = work ? `Найти работу поля $\\vec F=\\big(${P.tex()};\\ ${Qp.tex()}\\big)$` : `Вычислить $\\displaystyle\\int_L ${formTex(P, Qp)}$`;
    if (kind === 'seg' || kind === 'broken') {
      const A: [number, number] = [rng.int(-1, 1), rng.int(-1, 1)];
      const Bp: [number, number] = [A[0] + rng.int(1, 2), A[1] + rng.pick([-1, 1, 2])];
      const Cp: [number, number] = kind === 'broken' ? [Bp[0] + rng.pick([-2, -1, 1]), Bp[1] + rng.pick([1, 2])] : Bp;
      const segs = kind === 'broken' ? [[A, Bp], [Bp, Cp]] : [[A, Bp]];
      let value = q(0);
      const lines: string[] = [];
      let check = 0;
      for (const [p1, p2] of segs) {
        const s = segmentForm(P, Qp, p1, p2);
        value = value.add(s.value);
        lines.push(`$${pt(p1[0], p1[1])}\\to${pt(p2[0], p2[1])}$: $x=${Poly.lin(p2[0] - p1[0], p1[0]).tex('t')},\\ y=${Poly.lin(p2[1] - p1[1], p1[1]).tex('t')}$, $\\int_0^1\\big(${s.poly.tex('t')}\\big)dt=${s.value.tex()}$`);
        check += integrate((t) => {
          const x = p1[0] + t * (p2[0] - p1[0]), y = p1[1] + t * (p2[1] - p1[1]);
          return P.eval(x, y) * (p2[0] - p1[0]) + Qp.eval(x, y) * (p2[1] - p1[1]);
        }, 0, 1);
      }
      reject(!niceQ(value));
      const path = kind === 'broken' ? `ломаная $ABC$, $A${pt(...A)}$, $B${pt(...Bp)}$, $C${pt(...Cp)}$` : `отрезок от $A${pt(...A)}$ до $B${pt(...Bp)}$`;
      const pts: Pt[] = kind === 'broken' ? [A, Bp, Cp] : [A, Bp];
      return {
        statement: `${head} вдоль кривой $L$ — ${path}${work ? '' : ''}.`,
        fields: [numField(work ? 'Работа $A$' : 'Значение интеграла', value, check)],
        hints: ['$\\int_L P\\,dx+Q\\,dy=\\int_{t_0}^{t_1}\\big(P\\,x\'(t)+Q\\,y\'(t)\\big)dt$; на отрезке $x=x_1+t\\Delta x,\\ y=y_1+t\\Delta y$, $t$ от 0 до 1 — в направлении движения.', ...(kind === 'broken' ? ['Ломаную разбейте на два отрезка и сложите интегралы.'] : [])],
        steps: [...lines.map((l) => `${l}.`), `Итого: $${value.tex()}$.`],
        figure: { view: fitView(pts, 0.3), curves: [{ pts, arrows: true, width: 2 }], marks: pts.map((p, i) => ({ x: p[0], y: p[1], label: 'ABC'[i] })) },
      };
    }
    if (kind === 'parab') {
      const k = rng.pick([1, 2]), x0 = 0, x1 = rng.pick([1, 2]);
      const rev = rng.next() < 0.3;
      const X = Poly.x, Y = new Poly([0, 0, k]);
      const poly = P.sub2(X, Y).add(Qp.sub2(X, Y).mul(Y.deriv()));
      let value = poly.integrate(x0, x1);
      if (rev) value = value.neg();
      reject(!niceQ(value));
      const check = (rev ? -1 : 1) * integrate((x) => P.eval(x, k * x * x) + Qp.eval(x, k * x * x) * 2 * k * x, x0, x1);
      const A = pt(0, 0), B2 = pt(x1, k * x1 * x1);
      return {
        statement: `${head} вдоль дуги параболы $y=${Y.tex()}$ от точки $${rev ? B2 : A}$ до точки $${rev ? A : B2}$.`,
        fields: [numField(work ? 'Работа $A$' : 'Значение интеграла', value, check)],
        hints: [`Параметр — сам $x$: $y=${Y.tex()},\\ dy=${Y.deriv().tex()}\\,dx$.`, rev ? `Движение от $x=${x1}$ к $x=0$: нижний предел ${x1}, верхний 0.` : `$x$ меняется от 0 до ${x1}.`],
        steps: [
          `$y=${Y.tex()}$, $dy=${Y.deriv().tex()}\\,dx$; $P\\,dx+Q\\,dy=\\big(${poly.tex()}\\big)dx$.`,
          `$\\int_{${rev ? x1 : 0}}^{${rev ? 0 : x1}}\\big(${poly.tex()}\\big)dx=${value.tex()}$.`,
        ],
        figure: { view: fitView(sample((x) => k * x * x, 0, x1), 0.3), curves: [{ pts: rev ? sample((x) => k * x * x, x1, 0) : sample((x) => k * x * x, 0, x1), arrows: true, width: 2 }] },
      };
    }
    const R = rng.pick([1, 2]);
    const [al, be] = rng.pick([[q(0), q(1, 2)], [q(0), q(1)], [q(1, 2), q(0)], [q(1), q(0)], [q(-1, 2), q(1, 2)]] as [Q, Q][]);
    const Pt2 = poly2OnEllipse(P, 0, 0, R, R), Qt = poly2OnEllipse(Qp, 0, 0, R, R);
    const integrand = Pt2.mul(TrigPoly.sin.scale(-R)).add(Qt.mul(TrigPoly.cos.scale(R)));
    const value = integrand.integrate(al, be);
    reject(!niceEx(value));
    const check = integrate((t) => P.eval(R * Math.cos(t), R * Math.sin(t)) * (-R * Math.sin(t)) + Qp.eval(R * Math.cos(t), R * Math.sin(t)) * R * Math.cos(t), al.value() * Math.PI, be.value() * Math.PI, 32);
    const ptOf = (th: Q) => { const t = th.value() * Math.PI; return pt(Math.round(R * Math.cos(t)), Math.round(R * Math.sin(t))); };
    const ccw = be.value() > al.value();
    return {
      statement: `${head} вдоль дуги окружности $x^2+y^2=${R * R}$ от точки $${ptOf(al)}$ до точки $${ptOf(be)}$ ${ccw ? 'против' : 'по'} часовой стрелке.`,
      fields: [numField(work ? 'Работа $A$' : 'Значение интеграла', value, check)],
      hints: [`$x=${R}\\cos t,\\ y=${R}\\sin t$. Начальной точке соответствует $t=${angleTex(al)}$, конечной — $t=${angleTex(be)}$.`, 'Пределы берутся по направлению движения, даже если нижний больше верхнего.'],
      steps: [
        `$x=${R}\\cos t,\\ y=${R}\\sin t$, $t$ от $${angleTex(al)}$ до $${angleTex(be)}$; $dx=-${R === 1 ? '' : R}\\sin t\\,dt,\\ dy=${R === 1 ? '' : R}\\cos t\\,dt$.`,
        `$P\\,dx+Q\\,dy=\\big(${integrand.tex()}\\big)dt$.`,
        `$\\int_{${angleTex(al)}}^{${angleTex(be)}}(\\dots)\\,dt=${value.tex()}$.`,
      ],
      figure: { view: fitView(circlePts(0, 0, R), 0.25), curves: [{ pts: circlePts(0, 0, R), color: 'muted', dashed: true }, { pts: circlePts(0, 0, R, al.value() * Math.PI, be.value() * Math.PI, 80), arrows: true, width: 2.5 }] },
    };
  },
};

// ---------- площадь через КРИ ----------

const B_AREA: Generator = {
  id: 'b-area',
  section: 'B',
  title: 'Площадь через криволинейный интеграл',
  blurb: '$S=\\frac12\\oint x\\,dy-y\\,dx$: эллипс, астроида',
  tickets: [6],
  build: (rng) => {
    const a = rng.pick([1, 2, 3]);
    if (rng.next() < 0.5) {
      // астроида x = a cos³t, y = a sin³t
      const X = TrigPoly.cos.pow(3).scale(a), Y = TrigPoly.sin.pow(3).scale(a);
      const dX = TrigPoly.cos.pow(2).mul(TrigPoly.sin).scale(-3 * a), dY = TrigPoly.sin.pow(2).mul(TrigPoly.cos).scale(3 * a);
      const integrand = X.mul(dY).add(Y.mul(dX).scale(-1)).scale(q(1, 2));
      const S = integrand.integrate(q(0), q(2));
      const check = integrate((t) => 0.5 * (a * Math.cos(t) ** 3 * 3 * a * Math.sin(t) ** 2 * Math.cos(t) + a * Math.sin(t) ** 3 * 3 * a * Math.cos(t) ** 2 * Math.sin(t)), 0, 2 * Math.PI, 32);
      const pts = param((t) => a * Math.cos(t) ** 3, (t) => a * Math.sin(t) ** 3, 0, 2 * Math.PI, 200);
      return {
        statement: `С помощью криволинейного интеграла найти площадь, ограниченную астроидой $x=${a === 1 ? '' : a}\\cos^3t,\\ y=${a === 1 ? '' : a}\\sin^3t$.`,
        fields: [numField('Площадь $S$', S, check)],
        hints: ['$S=\\frac12\\oint_{\\partial D^+}x\\,dy-y\\,dx$ (следствие формулы Грина: $Q_x-P_y=1$).', '$x\\,y\'-y\\,x\'=3a^2\\cos^2t\\sin^2t$.'],
        steps: [
          `$x\\,dy-y\\,dx=\\big(${integrand.scale(2).tex()}\\big)dt$.`,
          `$S=\\frac12\\int_0^{2\\pi}(\\dots)dt=${S.tex()}$ (используйте $\\cos^2t\\sin^2t=\\frac18(1-\\cos4t)$).`,
        ],
        figure: { view: fitView(pts, 0.2), fills: [{ rings: [pts] }], curves: [{ pts, arrows: true, width: 2 }] },
      };
    }
    let b = rng.pick([1, 2, 3, 4]);
    if (b === a) b += 1;
    const S = Ex.pi(a * b);
    const pts = param((t) => a * Math.cos(t), (t) => b * Math.sin(t), 0, 2 * Math.PI, 160);
    return {
      statement: `С помощью криволинейного интеграла найти площадь эллипса $\\dfrac{x^2}{${a * a}}+\\dfrac{y^2}{${b * b}}=1$.`,
      fields: [numField('Площадь $S$', S, Math.PI * a * b)],
      hints: ['$S=\\frac12\\oint x\\,dy-y\\,dx$.', `$x=${a}\\cos t,\\ y=${b}\\sin t$: $x\\,dy-y\\,dx=${a * b}(\\cos^2t+\\sin^2t)dt=${a * b}\\,dt$.`],
      steps: [`$x\\,dy-y\\,dx=${a * b}\\,dt$, $S=\\frac12\\int_0^{2\\pi}${a * b}\\,dt=${S.tex()}$.`],
      figure: { view: fitView(pts, 0.2), fills: [{ rings: [pts] }], curves: [{ pts, arrows: true, width: 2 }] },
    };
  },
};

// ---------- потенциальные поля ----------

/** Слагаемое потенциала: многочлен или «трансцендентный» блок с известными производными. */
interface Block {
  u: string; uT: string; px: string; pxT: string; qy: string; qyT: string;
  /** ∂²U/∂x∂y — для проверки P_y = Q_x. */
  mix: string;
  /** Значение в точке (x, y) — точное, если возможно. */
  at: (x: Ex, y: Ex) => Ex;
  /** Обычная функция — для численной проверки. */
  f: (x: number, y: number) => number;
}

const intOf = (x: Ex): number => { const v = x.asQ(); if (!v || !v.isInt()) throw new NotNice('не целое'); return v.n; };

const BLOCKS: Block[] = [
  { u: 'e^x*y', uT: 'ye^x', px: 'e^x*y', pxT: 'ye^x', qy: 'e^x', qyT: 'e^x', mix: 'e^x', at: (x, y) => Ex.e(1, intOf(x)).mul(y), f: (x, y) => Math.exp(x) * y },
  { u: 'x*e^y', uT: 'xe^y', px: 'e^y', pxT: 'e^y', qy: 'x*e^y', qyT: 'xe^y', mix: 'e^y', at: (x, y) => x.mul(Ex.e(1, intOf(y))), f: (x, y) => x * Math.exp(y) },
  { u: 'e^(x*y)', uT: 'e^{xy}', px: 'y*e^(x*y)', pxT: 'ye^{xy}', qy: 'x*e^(x*y)', qyT: 'xe^{xy}', mix: 'e^(x*y)*(1+x*y)', at: (x, y) => Ex.e(1, intOf(x.mul(y))), f: (x, y) => Math.exp(x * y) },
];

const B_POT: Generator = {
  id: 'b-potential',
  section: 'B',
  title: 'Потенциальное поле, потенциал',
  blurb: 'Проверка $P_y=Q_x$, поиск $U$, интеграл, не зависящий от пути',
  tickets: [7],
  build: (rng) => {
    const c = () => rng.pick([-2, -1, 1, 2, 3]);
    const polyU = rng.pick([
      new Poly2([[2, 1, c()], [0, 2, c()]]), new Poly2([[1, 2, c()], [1, 0, c()]]), new Poly2([[2, 2, 1], [1, 0, c()]]),
      new Poly2([[3, 0, 1], [1, 1, c()], [0, 1, c()]]), new Poly2([[1, 1, c()], [0, 3, 1]]), new Poly2([[2, 1, 1], [1, 2, -1], [0, 0, 0]]),
    ]);
    const blk = rng.next() < 0.45 ? rng.pick(BLOCKS) : null;
    const P = polyU.dx(), Qp = polyU.dy();
    const plus = (a: string, b2: string) => (a === '0' ? b2 : `${a}+${b2}`);
    const PT = blk ? plus(P.tex(), blk.pxT) : P.tex(), QT = blk ? plus(Qp.tex(), blk.qyT) : Qp.tex();
    const UT = blk ? plus(polyU.tex(), blk.uT) : polyU.tex();
    const Um = blk ? `${polyU.math()}+${blk.u}` : polyU.math();
    const Uf = (x: number, y: number) => polyU.eval(x, y) + (blk ? blk.f(x, y) : 0);
    const Pf = (x: number, y: number) => P.eval(x, y) + (blk ? (blk.f(x + 1e-6, y) - blk.f(x - 1e-6, y)) / 2e-6 : 0);
    const Qf = (x: number, y: number) => Qp.eval(x, y) + (blk ? (blk.f(x, y + 1e-6) - blk.f(x, y - 1e-6)) / 2e-6 : 0);
    const A: [number, number] = [rng.int(-1, 1), rng.int(0, 1)], Bp: [number, number] = [rng.int(1, 2), rng.int(-1, 2)];
    reject(A[0] === Bp[0] && A[1] === Bp[1]);
    const evalU = (p: [number, number]) => Ex.of(polyU.evalQ(p[0], p[1])).add(blk ? blk.at(Ex.of(p[0]), Ex.of(p[1])) : Ex.of(0));
    const value = evalU(Bp).sub(evalU(A));
    // работа по отрезку AB численно — независимая проверка
    const dx = Bp[0] - A[0], dy = Bp[1] - A[1];
    const check = integrate((t) => Pf(A[0] + dx * t, A[1] + dy * t) * dx + Qf(A[0] + dx * t, A[1] + dy * t) * dy, 0, 1);
    const Py = P.dy(), Qx = Qp.dx();
    const PyT = blk ? plus(Py.tex(), `(${blk.mix})`.replace(/\*/g, '')) : Py.tex();
    const mixed = blk ? blk.mix.replace(/\*/g, '').replace('e^(xy)', 'e^{xy}').replace('e^x', 'e^x') : '';
    const inPm = PT.includes('+') || PT.includes('-') ? `(${PT})` : PT;
    const inQm = QT.includes('+') || QT.includes('-') ? `(${QT})` : QT;
    return {
      statement: `Убедиться, что выражение $${inPm}\\,dx+${inQm}\\,dy$ — полный дифференциал некоторой функции $U(x,y)$, найти $U$ и вычислить $\\displaystyle\\int_{${pt(...A)}}^{${pt(...Bp)}}${inPm}\\,dx+${inQm}\\,dy$.`,
      fields: [
        exprField('Потенциал $U(x,y)$ (с точностью до константы)', ['x', 'y'], Um, `${UT}+C`, XY_POINTS, { upToConst: true, prefix: 'U=', check: ([x, y]) => new C(Uf(x as number, y as number), 0) }),
        numField('Значение интеграла', value, check),
      ],
      hints: [
        'Условие потенциальности в односвязной области: $\\dfrac{\\partial P}{\\partial y}=\\dfrac{\\partial Q}{\\partial x}$.',
        `$U=\\int P\\,dx+\\varphi(y)$, затем $\\varphi'(y)$ находится из условия $U_y=Q$.`,
        'Интеграл не зависит от пути: $\\int_A^B=U(B)-U(A)$.',
      ],
      steps: [
        `$P_y=${blk ? plus(Py.tex(), mixed) : PyT}$, $Q_x=${blk ? plus(Qx.tex(), mixed) : Qx.tex()}$ — совпадают, поле потенциально.`,
        `$U=\\int\\big(${PT}\\big)dx+\\varphi(y)$; подставляя в $U_y=Q$, находим $\\varphi$. Итог: $U=${UT}+C$.`,
        `$\\int_A^B=U${pt(...Bp)}-U${pt(...A)}=${evalU(Bp).tex()}-\\big(${evalU(A).tex()}\\big)=${value.tex()}$.`,
      ],
    };
  },
};

export const SECTION_B: Generator[] = [B_KRI1, B_KRI2, B_ELLIPSE, B_GREEN, B_AREA, B_POT];
