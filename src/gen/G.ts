/** Раздел Г. Интеграл ФКП: параметризация, первообразная, теорема и интегральная формула Коши. */
import { CQ, Ex, Q, q } from '../lib/exact';
import { circlePts, fitView, type Figure } from '../lib/figures';
import { C, contour, pathIntegral } from '../lib/numeric';
import type { Rng } from '../lib/random';
import { COS, COSH, expAtom, expEx, Fn, linAtom, polyAtom, SIN, SINH, type Atom } from '../lib/series';
import { angleTex, trigInt } from '../lib/trig';
import type { Generator } from '../lib/types';
import { Poly } from '../lib/poly';
import { exC, niceEx, numField, reject } from './common';

const gi = (rng: Rng, lo = -2, hi = 2) => {
  let w = new CQ(Q.of(rng.int(lo, hi)), Q.of(rng.int(lo, hi)));
  if (w.isZero()) w = new CQ(q(1), q(1));
  return w;
};
const cc = (w: CQ) => new C(w.re.value(), w.im.value());

// ---------- Г1. По параметризации ----------

interface ParamCase { fT: string; f: (z: C) => C; value: Ex; steps: string[]; hint: string }

const G_PARAM: Generator = {
  id: 'g-param',
  section: 'G',
  title: 'Интеграл по кривой через параметризацию',
  blurb: 'Неголоморфные $\\bar z$, $|z|$, $\\operatorname{Re}z$, $\\operatorname{Im}z$: отрезок, дуга',
  tickets: [13],
  build: (rng) => {
    if (rng.next() < 0.65) {
      // отрезок от z1 до z2
      const fromZero = rng.next() < 0.6;
      const z1 = fromZero ? CQ.of(0) : gi(rng, -1, 1);
      let z2 = gi(rng);
      if (z2.eq(z1)) z2 = z1.add(new CQ(q(1), q(1)));
      const d = z2.sub(z1);
      const kind = rng.pick(fromZero ? ['re', 'im', 'conj', 'abs2', 'expabs', 'conj2', 'expabs'] : ['re', 'im', 'conj']);
      const dz = d, D2 = d.abs2();
      let c: ParamCase;
      const zt = `${z1.isZero() ? '' : `${z1.tex()}+`}${d.eq(1) ? '' : `(${d.tex()})`}t`;
      if (kind === 're' || kind === 'im') {
        const a0 = kind === 're' ? z1.re : z1.im, a1 = kind === 're' ? d.re : d.im;
        const value = Ex.of(dz.mul(CQ.of(a0.add(a1.div(2)))));
        c = { fT: kind === 're' ? '\\operatorname{Re}z' : '\\operatorname{Im}z', f: (z) => new C(kind === 're' ? z.re : z.im), value,
          hint: `На отрезке $${kind === 're' ? '\\operatorname{Re}' : '\\operatorname{Im}'}z=${Poly.lin(a1, a0).tex('t')}$.`,
          steps: [`$${kind === 're' ? '\\operatorname{Re}' : '\\operatorname{Im}'} z=${Poly.lin(a1, a0).tex('t')}$; $\\int_0^1\\big(${Poly.lin(a1, a0).tex('t')}\\big)dt=${a0.add(a1.div(2)).tex()}$, умножаем на $${dz.tex()}$: $${value.tex()}$.`] };
      } else if (kind === 'conj') {
        const value = Ex.of(dz.mul(z1.conj().add(d.conj().div(2))));
        c = { fT: '\\bar z', f: (z) => z.conj(), value, hint: `$\\bar z=${z1.conj().isZero() ? '' : `${z1.conj().tex()}+`}(${d.conj().tex()})t$.`,
          steps: [`$\\bar z=${z1.conj().isZero() ? '' : `${z1.conj().tex()}+`}(${d.conj().tex()})t$; $\\int_0^1\\bar z\\,(${dz.tex()})dt=${value.tex()}$.`] };
      } else if (kind === 'abs2') {
        const value = Ex.of(dz.mul(D2).div(3));
        c = { fT: '|z|^2', f: (z) => new C(z.abs() ** 2), value, hint: `$|z|^2=${D2.tex()}t^2$.`, steps: [`$|z|^2=|${d.tex()}|^2t^2=${D2.tex()}t^2$; $\\int_0^1 ${D2.tex()}t^2(${dz.tex()})dt=${value.tex()}$.`] };
      } else if (kind === 'conj2') {
        const value = Ex.of(dz.mul(d.conj().mul(d.conj())).div(3));
        c = { fT: '\\bar z^{\\,2}', f: (z) => z.conj().mul(z.conj()), value, hint: `$\\bar z^2=(${d.conj().tex()})^2t^2$.`, steps: [`$\\bar z^2=(${d.conj().tex()})^2t^2$, интеграл $=\\frac{(${d.conj().tex()})^2(${dz.tex()})}{3}=${value.tex()}$.`] };
      } else {
        // e^{|z|²} Im z (пример КР2 №4)
        const m = D2.n;
        const value = Ex.of(dz.mul(d.im)).mul(Ex.e(1, m).sub(1)).scale(q(1, 2 * m));
        c = { fT: 'e^{|z|^2}\\operatorname{Im}z', f: (z) => new C(Math.exp(z.abs() ** 2) * z.im), value,
          hint: `$|z|^2=${m}t^2$, $\\operatorname{Im}z=${d.im.tex()}t$; замена $s=${m}t^2$.`,
          steps: [`$|z|^2=${m}t^2$, $\\operatorname{Im}z=${d.im.tex()}t$, $dz=(${dz.tex()})dt$.`, `$\\int_0^1 e^{${m}t^2}\\cdot${d.im.tex()}t\\,(${dz.tex()})\\,dt=${d.im.tex()}(${dz.tex()})\\cdot\\frac{e^{${m}}-1}{${2 * m}}=${value.tex()}$.`] };
        reject(d.im.isZero());
      }
      reject(c.value.isZero() || !niceEx(c.value));
      const check = pathIntegral(c.f, (t) => cc(z1).add(cc(d).scale(t)), () => cc(d), 0, 1);
      return {
        statement: `Вычислить $\\displaystyle\\int_L ${c.fT}\\,dz$, где $L$ — отрезок прямой от $z_1=${z1.tex()}$ до $z_2=${z2.tex()}$.`,
        fields: [numField('Значение интеграла', c.value, check)],
        hints: [`Параметризация отрезка: $z=z_1+(z_2-z_1)t=${zt}$, $t\\in[0;1]$, $dz=(${dz.tex()})\\,dt$.`, c.hint, '$\\int_L f\\,dz=\\int_0^1 f(z(t))\\,z\'(t)\\,dt$.'],
        steps: [`$z=${zt}$, $t\\in[0;1]$, $dz=(${dz.tex()})dt$.`, ...c.steps],
        figure: segFigure(cc(z1), cc(z2)),
      };
    }
    // дуга окружности |z| = R
    const R = rng.pick([1, 2, 3]);
    const [al, be] = rng.pick([[q(0), q(1, 2)], [q(0), q(1)], [q(-1, 2), q(1, 2)], [q(0), q(2)], [q(1, 2), q(1)]] as [Q, Q][]);
    const kind = rng.pick(['conj', 'abs', 'inv', 're']);
    const eA = expEx(Ex.pi(al).mul(Ex.i())), eB = expEx(Ex.pi(be).mul(Ex.i()));
    const dt = be.sub(al);
    let value: Ex, fT: string, f: (z: C) => C, step: string;
    if (kind === 'conj') { value = Ex.pi(dt).mul(Ex.i()).scale(R * R); fT = '\\bar z'; f = (z) => z.conj(); step = `$\\bar z\\,dz=Re^{-it}\\cdot iRe^{it}dt=i${R * R}\\,dt$, интеграл $=${value.tex()}$.`; }
    else if (kind === 'abs') { value = eB.sub(eA).scale(R * R); fT = '|z|'; f = (z) => new C(z.abs()); step = `$|z|=${R}$, интеграл $=${R}\\int dz=${R}(z_2-z_1)=${value.tex()}$.`; }
    else if (kind === 'inv') { value = Ex.pi(dt).mul(Ex.i()); fT = '\\dfrac{1}{z}'; f = (z) => new C(1).div(z); step = `$\\frac{dz}{z}=\\frac{iRe^{it}dt}{Re^{it}}=i\\,dt$, интеграл $=${value.tex()}$.`; }
    else {
      // Re z dz = R cos t · iR e^{it} dt = iR²(cos²t + i cos t sin t) dt
      const c2 = trigQuarter(2, 0, al, be), cs = trigQuarter(1, 1, al, be);
      value = c2.mul(Ex.i()).sub(cs).scale(R * R);
      fT = '\\operatorname{Re}z'; f = (z) => new C(z.re);
      step = `$\\operatorname{Re}z\\,dz=${R}\\cos t\\cdot i${R}e^{it}dt=${R * R}\\big(i\\cos^2t-\\cos t\\sin t\\big)dt$, интеграл $=${value.tex()}$.`;
    }
    reject(value.isZero() || !niceEx(value));
    const check = pathIntegral(f, (t) => C.polar(R, t), (t) => C.polar(R, t).mul(C.I), al.value() * Math.PI, be.value() * Math.PI, 64);
    const z1 = Ex.of(R).mul(eA), z2 = Ex.of(R).mul(eB);
    const full = dt.eq(2);
    return {
      statement: full
        ? `Вычислить $\\displaystyle\\oint_{|z|=${R}} ${fT}\\,dz$ (обход против часовой стрелки).`
        : `Вычислить $\\displaystyle\\int_L ${fT}\\,dz$, где $L$ — дуга окружности $|z|=${R}$ от $z_1=${z1.tex()}$ до $z_2=${z2.tex()}$ против часовой стрелки.`,
      fields: [numField('Значение интеграла', value, check)],
      hints: [`$z=${R}e^{it}$, $dz=${R}ie^{it}dt$, $t$ от $${angleTex(al)}$ до $${angleTex(be)}$.`, kind === 'inv' ? 'Функция $1/z$ не голоморфна в нуле, поэтому теорема Коши к окружности вокруг нуля не применима.' : 'Функция не голоморфна — первообразной нет, нужна параметризация.'],
      steps: [`$z=${R}e^{it}$, $t\\in[${angleTex(al)};${angleTex(be)}]$, $dz=${R}ie^{it}dt$.`, step],
      figure: { view: fitView(circlePts(0, 0, R), 0.25), axes: ['Re', 'Im'], curves: [{ pts: circlePts(0, 0, R), color: 'muted', dashed: true }, { pts: circlePts(0, 0, R, al.value() * Math.PI, be.value() * Math.PI, 80), arrows: true, width: 2.5 }] },
    };
  },
};

function trigQuarter(m: number, n: number, a: Q, b: Q): Ex {
  return trigInt(m, n, a, b);
}

function segFigure(a: C, b: C): Figure {
  return {
    view: fitView([[a.re, a.im], [b.re, b.im]], 0.4), axes: ['Re', 'Im'],
    curves: [{ pts: [[a.re, a.im], [b.re, b.im]], arrows: true, width: 2.5 }],
    marks: [{ x: a.re, y: a.im, label: 'z₁' }, { x: b.re, y: b.im, label: 'z₂' }],
  };
}

// ---------- Г2. Через первообразную ----------

interface Anti { fT: string; FT: string; F: (z: Ex) => Ex; f: (z: C) => C; pts: Ex[] }
const P = (re: number, piIm: Q | null = null) => (piIm ? Ex.of(re).add(Ex.pi(piIm).mul(Ex.i())) : Ex.of(re));

const ANTIS: Anti[] = [
  { fT: 'z^2', FT: '\\frac{z^3}{3}', F: (z) => z.pow(3).scale(q(1, 3)), f: (z) => z.mul(z), pts: [Ex.of(0), Ex.of(1), Ex.i(), Ex.of(1).add(Ex.i()), Ex.i(-1), Ex.of(2).add(Ex.i())] },
  { fT: '(2z+1)', FT: 'z^2+z', F: (z) => z.mul(z).add(z), f: (z) => z.scale(2).add(1), pts: [Ex.of(0), Ex.of(1), Ex.i(), Ex.of(1).add(Ex.i()), Ex.i(2), Ex.of(-1).add(Ex.i())] },
  { fT: 'e^z', FT: 'e^z', F: (z) => expEx(z), f: (z) => z.exp(), pts: [P(0), P(1), P(0, q(1, 2)), P(0, q(1)), P(1, q(1)), P(1, q(1, 2))] },
  { fT: 'ze^z', FT: '(z-1)e^z', F: (z) => z.sub(1).mul(expEx(z)), f: (z) => z.mul(z.exp()), pts: [P(0), P(1), P(0, q(1, 2)), P(0, q(1))] },
  { fT: '\\cos z', FT: '\\sin z', F: (z) => expEx(z.mul(Ex.i())).sub(expEx(z.mul(Ex.i()).neg())).div(Ex.i().scale(2)), f: (z) => z.cos(), pts: [Ex.of(0), Ex.pi(q(1, 2)), Ex.pi(), Ex.i(), Ex.pi(q(1, 2)).add(Ex.i())] },
  { fT: '\\sin z', FT: '-\\cos z', F: (z) => expEx(z.mul(Ex.i())).add(expEx(z.mul(Ex.i()).neg())).scale(q(-1, 2)), f: (z) => z.sin(), pts: [Ex.of(0), Ex.pi(q(1, 2)), Ex.pi(), Ex.i(), Ex.pi().add(Ex.i())] },
];

const G_ANTI: Generator = {
  id: 'g-antider',
  section: 'G',
  title: 'Интеграл от голоморфной функции через первообразную',
  blurb: 'Не зависит от пути: $\\int_{z_1}^{z_2}f\\,dz=F(z_2)-F(z_1)$',
  tickets: [13, 14],
  build: (rng) => {
    const a = rng.pick(ANTIS);
    const [z1, z2] = rng.shuffle(a.pts).slice(0, 2);
    const value = a.F(z2).sub(a.F(z1));
    reject(value.isZero() || !niceEx(value));
    const c1 = exC(z1), c2 = exC(z2);
    const pathKind = rng.pick(['segment', 'broken', 'any']);
    const corner = z2.re().add(z1.im().mul(Ex.i()));
    const pathTxt = pathKind === 'segment' ? 'по отрезку' : pathKind === 'broken' && exC(corner).sub(c2).abs() > 1e-9 && exC(corner).sub(c1).abs() > 1e-9 ? `по ломаной $z_1\\to ${corner.tex()}\\to z_2$` : 'по любой кривой';
    const check = pathIntegral(a.f, (t) => c1.add(c2.sub(c1).scale(t)), () => c2.sub(c1), 0, 1);
    return {
      statement: `Вычислить $\\displaystyle\\int_L ${a.fT}\\,dz$, где $L$ — путь ${pathTxt} от $z_1=${z1.tex()}$ до $z_2=${z2.tex()}$.`,
      fields: [numField('Значение интеграла', value, check)],
      hints: ['Функция голоморфна во всей плоскости — интеграл не зависит от пути и равен разности значений первообразной.', `$F(z)=${a.FT}$.`, '$e^{x+iy}=e^x(\\cos y+i\\sin y)$, $\\cos(iy)=\\operatorname{ch}y$, $\\sin(iy)=i\\operatorname{sh}y$.'],
      steps: [`$${a.fT}$ голоморфна в $\\mathbb C$, первообразная $F(z)=${a.FT}$.`, `$\\int_L=F(${z2.tex()})-F(${z1.tex()})=${a.F(z2).tex()}-\\big(${a.F(z1).tex()}\\big)=${value.tex()}$.`],
      figure: segFigure(c1, c2),
    };
  },
};

// ---------- Г3. Интегральная формула Коши ----------

interface Num { atom: Atom | null; tex: string; deriv: string }
const NUMS: Num[] = [
  { atom: expAtom(CQ.of(1)), tex: 'e^z', deriv: '(e^z)^{(n)}=e^z' },
  { atom: expAtom(CQ.of(2)), tex: 'e^{2z}', deriv: '(e^{2z})^{(n)}=2^ne^{2z}' },
  { atom: SIN, tex: '\\sin z', deriv: '' },
  { atom: COS, tex: '\\cos z', deriv: '' },
  { atom: SINH, tex: '\\operatorname{sh} z', deriv: '' },
  { atom: COSH, tex: '\\operatorname{ch} z', deriv: '' },
  { atom: polyAtom([1, 0, 1], [], '(z^2+1)'), tex: '(z^2+1)', deriv: '' },
  { atom: polyAtom([0, 0, 0, 1], [], 'z^3'), tex: 'z^3', deriv: '' },
];
const POINTS: Ex[] = [Ex.of(0), Ex.of(1), Ex.of(-1), Ex.of(2), Ex.i(), Ex.i(-1), Ex.i(2), Ex.pi(q(1, 2)).mul(Ex.i()), Ex.pi().mul(Ex.i()), Ex.pi(q(1, 2)), Ex.pi(), Ex.pi(q(-1, 2))];

export function residuesInside(f: Fn, center: C, R: number): { pts: Ex[]; res: Ex[] } {
  const pts = f.candidates(center, R + 1e-9);
  for (const z of pts) reject(Math.abs(exC(z).sub(center).abs() - R) < 0.25, 'особая точка у контура');
  // особые точки рядом снаружи тоже не должны лежать на контуре
  for (const z of f.candidates(center, R + 0.3)) reject(Math.abs(exC(z).sub(center).abs() - R) < 0.25, 'на контуре');
  const res = pts.map((z) => f.series(z, 8).coef(-1));
  return { pts, res };
}

const G_CAUCHY: Generator = {
  id: 'g-cauchy',
  section: 'G',
  title: 'Теорема Коши и интегральная формула Коши',
  blurb: '$\\oint\\frac{f(z)}{(z-a)^{n+1}}dz=\\frac{2\\pi i}{n!}f^{(n)}(a)$',
  tickets: [14, 15],
  build: (rng) => {
    const N = rng.pick(NUMS);
    const a = rng.pick(POINTS);
    const two = rng.next() < 0.45;
    let b = rng.pick(POINTS);
    reject(two && exC(a).sub(exC(b)).abs() < 1.2);
    const n = two ? 0 : rng.pick([0, 1, 1, 2, 3]);
    const factors = [{ atom: N.atom!, pow: 1 }, { atom: linAtom(a), pow: -(n + 1) }];
    if (two) factors.push({ atom: linAtom(b), pow: -1 });
    else b = a;
    const f = new Fn(factors);
    // контур: окружность с центром в целой точке, захватывает a (и, может быть, b)
    const center = new C(rng.int(-1, 1), rng.int(-1, 1));
    const R = rng.pick([1, 1.5, 2, 3]);
    const { pts, res } = residuesInside(f, center, R);
    const total = res.reduce((s, r) => s.add(r), Ex.of(0));
    const value = total.mul(Ex.pi(2)).mul(Ex.i());
    reject(!niceEx(value, 400, 50000) || (pts.length > 0 && value.isZero()));
    reject(rng.next() < 0.7 && pts.length === 0, 'пусть чаще внутри что-то есть');
    const check = contour((z) => f.num(z), center, R);
    const negC = new CQ(Q.of(-center.re), Q.of(-center.im)).tex();
    const cT = center.re === 0 && center.im === 0 ? '|z|' : `|z${negC.startsWith('-') ? negC : `+${negC}`}|`;
    const fig: Figure = {
      view: fitView([...circlePts(center.re, center.im, R), [exC(a).re, exC(a).im], [exC(b).re, exC(b).im]], 0.2),
      axes: ['Re', 'Im'],
      curves: [{ pts: circlePts(center.re, center.im, R), arrows: true, width: 2 }],
      marks: (two ? [a, b] : [a]).map((z) => ({ x: exC(z).re, y: exC(z).im, label: `z=${z.tex().replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2').replace(/\\pi/g, 'π')}`, color: pts.some((p) => exC(p).sub(exC(z)).abs() < 1e-9) ? 'bad' as const : 'muted' as const })),
    };
    const insideTxt = pts.length === 0 ? 'Внутри контура особых точек нет — по теореме Коши интеграл равен нулю.' : `Внутри контура: ${pts.map((z) => `$z=${z.tex()}$`).join(', ')}.`;
    return {
      statement: `Вычислить $\\displaystyle\\oint_{${cT}=${Q.of(R).tex()}} ${f.tex()}\\,dz$ (обход против часовой стрелки).`,
      fields: [numField('Значение интеграла', value, check)],
      hints: [
        'Отметьте особые точки (нули знаменателя) и определите, какие из них лежат внутри окружности.',
        insideTxt,
        two ? 'Если внутри одна точка $a$, запишите подынтегральную функцию как $\\frac{g(z)}{z-a}$, где $g$ голоморфна внутри: интеграл равен $2\\pi i\\,g(a)$. Если обе — разложите на дроби или сложите вклады.' : `Формула Коши для производных: $\\oint\\frac{f(z)}{(z-a)^{n+1}}dz=\\frac{2\\pi i}{n!}f^{(n)}(a)$, здесь $n=${n}$.`,
      ],
      steps: [
        insideTxt,
        ...pts.map((z, i) => `Вклад точки $z=${z.tex()}$ (вычет): ${two ? '$g(a)$, где $g$ — оставшаяся часть дроби,' : `$\\dfrac{f^{(${n})}(${z.tex()})}{${n}!}$`} $=${res[i].tex()}$.`),
        `$\\oint=2\\pi i\\cdot\\big(${total.tex()}\\big)=${value.tex()}$.`,
      ],
      figure: fig,
    };
  },
};

export const SECTION_G: Generator[] = [G_PARAM, G_ANTI, G_CAUCHY];
