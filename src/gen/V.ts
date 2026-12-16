/** Раздел В. Функции комплексной переменной: формы числа, Ln, a^b, уравнения, пределы, Коши–Риман, восстановление f по u или v. */
import { CQ, Ex, Q, q } from '../lib/exact';
import { C } from '../lib/numeric';
import { expEx } from '../lib/series';
import { angleMath, angleTex, cosSinPi } from '../lib/trig';
import type { Generator, MultiField } from '../lib/types';
import { Mismatch } from './runner';
import { compile } from '../lib/expr';
import { choiceField, exC, exprField, numField, numRaw, reject, Z_POINTS } from './common';

const ctex = (re: Ex, im: Ex): string => re.add(im.mul(Ex.i())).tex();

/** Главный аргумент a + bi (a, b — целые): TeX и mathjs. */
export function argOf(a: number, b: number): { tex: string; math: string; value: number } {
  const value = Math.atan2(b, a);
  const special: [number, string][] = [[0, '0'], [Math.PI, '\\pi'], [Math.PI / 2, '\\frac{\\pi}{2}'], [-Math.PI / 2, '-\\frac{\\pi}{2}'],
    [Math.PI / 4, '\\frac{\\pi}{4}'], [-Math.PI / 4, '-\\frac{\\pi}{4}'], [(3 * Math.PI) / 4, '\\frac{3\\pi}{4}'], [(-3 * Math.PI) / 4, '-\\frac{3\\pi}{4}']];
  const sp = special.find(([v]) => Math.abs(v - value) < 1e-12);
  if (sp) return { tex: sp[1], math: `(${value})`, value };
  const r = q(Math.abs(b), Math.abs(a));
  const at = `\\operatorname{arctg}${r.tex()}`;
  let tex: string;
  if (a > 0) tex = b > 0 ? at : `-${at}`;
  else tex = b > 0 ? `\\pi-${at}` : `-\\pi+${at}`;
  return { tex, math: `atan2(${b}, ${a})`, value };
}

/** ln|z| для |z|² = m: «\ln 5» или «\frac12\ln 13». */
function lnAbs(m: number): { tex: string; math: string } {
  const s = Math.round(Math.sqrt(m));
  if (s * s === m) return { tex: s === 1 ? '0' : `\\ln ${s}`, math: `log(${s})` };
  return { tex: `\\frac12\\ln ${m}`, math: `log(${m})/2` };
}

function multi(label: string, branches: string[], tex: string, check?: (z: C) => number, period?: number): MultiField {
  return { kind: 'multi', label, branches, tex, check, period };
}

// ---------- В1. Формы комплексного числа ----------

const V_FORMS: Generator = {
  id: 'v-forms',
  section: 'V',
  title: 'Комплексные числа: формы, степени, корни',
  blurb: 'Модуль, аргумент, тригонометрическая и показательная формы, формула Муавра, корни',
  tickets: [8],
  build: (rng) => {
    const th = rng.pick([q(1, 4), q(3, 4), q(-1, 4), q(-3, 4), q(1, 3), q(2, 3), q(-1, 3), q(-2, 3), q(1, 6), q(5, 6), q(-1, 6), q(-5, 6), q(1, 2), q(-1, 2), q(1)]);
    const k = rng.pick([1, 2]);
    const r = th.d === 4 ? Ex.sqrt(2).scale(k) : th.d === 1 || th.d === 2 ? Ex.of(rng.pick([1, 2, 3])) : Ex.of(2 * k);
    const [c, s] = cosSinPi(th);
    const re = r.mul(c), im = r.mul(s);
    const z = re.add(im.mul(Ex.i()));
    const n = rng.pick([3, 4, 6]);
    const zn = expEx(Ex.pi(th.mul(n)).mul(Ex.i())).mul(r.pow(n));
    const m = rng.pick([2, 3, 4]);
    const rv = r.value()[0];
    const R = rv ** (1 / m);
    const Rt = Math.abs(R - Math.round(R)) < 1e-12 ? String(Math.round(R)) : `\\sqrt[${m === 2 ? '' : m}]{${r.tex()}}`;
    const Rm = `(${r.math()})^(1/${m})`;
    const branch = `${Rm}*exp(i*(${angleMath(th)}+2*pi*k)/${m})`;
    const zc = exC(z);
    return {
      statement: `Дано $z=${z.tex()}$. Найти $|z|$, $\\arg z$ (главное значение), $z^{${n}}$ и все значения $\\sqrt[${m}]{z}$.`,
      fields: [
        numField('$|z|$', r, zc.abs()),
        numRaw('$\\arg z$', angleMath(th), angleTex(th), zc.arg()),
        numField(`$z^{${n}}$`, zn, zc.pow(n)),
        multi(`Все значения $\\sqrt[${m}]{z}$ (через $k$)`, [branch], `${Rt}\\,e^{i\\frac{${angleTex(th)}+2\\pi k}{${m}}},\\ k=0,\\dots,${m - 1}`, (w) => w.pow(m).sub(zc).abs() / Math.max(1, zc.abs()), m),
      ],
      hints: [
        '$|z|=\\sqrt{x^2+y^2}$, $\\arg z\\in(-\\pi;\\pi]$ — по четверти, в которой лежит точка.',
        '$z=|z|e^{i\\varphi}$, $z^n=|z|^ne^{in\\varphi}$ (формула Муавра).',
        `$\\sqrt[m]{z}=\\sqrt[m]{|z|}\\,e^{i\\frac{\\varphi+2\\pi k}{m}}$, $k=0,1,\\dots,m-1$ — ровно $m$ значений. Запишите ответ одной формулой с $k$.`,
      ],
      steps: [
        `$|z|=${r.tex()}$, $\\arg z=${angleTex(th)}$: $z=${r.tex()}\\big(\\cos ${angleTex(th)}+i\\sin ${angleTex(th)}\\big)=${r.tex()}e^{i${angleTex(th)}}$.`,
        `$z^{${n}}=${r.tex()}^{${n}}e^{i\\cdot${n}\\cdot${angleTex(th)}}=${zn.tex()}$.`,
        `$\\sqrt[${m}]{z}=${Rt}\\,e^{i\\frac{${angleTex(th)}+2\\pi k}{${m}}}$, $k=0,\\dots,${m - 1}$.`,
      ],
      figure: {
        view: { xmin: -rv * 1.3, xmax: rv * 1.3, ymin: -rv * 1.3, ymax: rv * 1.3 },
        axes: ['Re', 'Im'],
        curves: [{ pts: [[0, 0], [zc.re, zc.im]], width: 2 }],
        marks: [{ x: zc.re, y: zc.im, label: 'z' }, ...Array.from({ length: m }, (_, j) => { const w = C.polar(R, (th.value() * Math.PI + 2 * Math.PI * j) / m); return { x: w.re, y: w.im, color: 'accent2' as const, hollow: true }; })],
      },
    };
  },
};

// ---------- В2. Ln и степень ----------

const V_LN: Generator = {
  id: 'v-ln',
  section: 'V',
  title: 'Логарифм Ln z и степень $a^b$',
  blurb: '$\\operatorname{Ln}z=\\ln|z|+i(\\arg z+2\\pi k)$, $a^b=e^{b\\operatorname{Ln}a}$',
  tickets: [10],
  build: (rng) => {
    if (rng.next() < 0.6) {
      let a = rng.pick([-3, -2, -1, 1, 2, 3, 4]), b = rng.pick([-4, -3, -2, -1, 1, 2, 3]);
      if (rng.next() < 0.15) { b = 0; a = rng.pick([-1, -2, -3]); }
      const m = a * a + b * b;
      const ln = lnAbs(m), arg = argOf(a, b);
      const zc = new C(a, b);
      const zt = new CQ(Q.of(a), Q.of(b)).tex();
      const br = `${ln.math}+i*(${arg.math}+2*pi*k)`;
      const tex = `${ln.tex === '0' ? '' : `${ln.tex}+`}i\\left(${arg.tex}+2\\pi k\\right),\\ k\\in\\mathbb Z`;
      return {
        statement: `Вычислить $\\operatorname{Ln}(${zt})$ и его главное значение $\\ln(${zt})$.`,
        fields: [
          multi('$\\operatorname{Ln}z$ (все значения, через $k$)', [br], tex, (w) => w.exp().sub(zc).abs()),
          numRaw('Главное значение $\\ln z$', `${ln.math}+i*${arg.math}`, `${ln.tex === '0' ? '' : `${ln.tex}+`}i\\cdot${arg.tex.startsWith('-') ? `(${arg.tex})` : arg.tex}`, zc.log()),
        ],
        hints: [
          '$\\operatorname{Ln}z=\\ln|z|+i\\operatorname{Arg}z=\\ln|z|+i(\\arg z+2\\pi k)$, $k\\in\\mathbb Z$.',
          `$|z|=\\sqrt{${m}}$. Точка $(${a};${b})$ лежит в ${a > 0 ? (b >= 0 ? 'I' : 'IV') : b >= 0 ? 'II' : 'III'} четверти — учтите это в аргументе.`,
        ],
        steps: [
          `$|z|=\\sqrt{${a * a}+${b * b}}=\\sqrt{${m}}$, $\\ln|z|=${ln.tex}$.`,
          `$\\arg z=${arg.tex}$ ${a < 0 ? '(для $x<0$ к арктангенсу добавляется $\\pm\\pi$)' : ''}.`,
          `$\\operatorname{Ln}z=${tex}$. Главное значение — при $k=0$.`,
        ],
      };
    }
    // a^b
    const base = rng.pick([[0, 1], [0, -1], [-1, 0], [1, 1], [1, -1], [2, 0], [-2, 0]] as [number, number][]);
    const mm = rng.pick([1, 2, -1]);
    const ac = new C(base[0], base[1]), r2 = base[0] ** 2 + base[1] ** 2;
    const ln = lnAbs(r2), arg = argOf(base[0], base[1]);
    const br = `exp(${mm}*i*(${ln.math}+i*(${arg.math}+2*pi*k)))`;
    const at = new CQ(Q.of(base[0]), Q.of(base[1])).tex();
    const bt = mm === 1 ? 'i' : mm === -1 ? '-i' : `${mm}i`;
    const expo = `${-mm === 1 ? '' : -mm === -1 ? '-' : -mm}\\left(${arg.tex}+2\\pi k\\right)`;
    const tex = ln.tex === '0' ? `e^{${expo}}` : `e^{${expo}}\\big(\\cos(${mm === 1 ? '' : mm}${ln.tex})+i\\sin(${mm === 1 ? '' : mm}${ln.tex})\\big)`;
    return {
      statement: `Найти все значения $(${at})^{${bt}}$.`,
      fields: [multi(`$(${at})^{${bt}}$ (через $k$)`, [br], `${tex},\\ k\\in\\mathbb Z`, (w) => {
        let best = Infinity;
        for (let k = -12; k <= 12; k++) best = Math.min(best, w.sub(new C(0, mm).mul(ac.log().add(new C(0, 2 * Math.PI * k))).exp()).abs() / Math.max(1e-300, w.abs()));
        return best;
      })],
      hints: ['$a^b=e^{b\\operatorname{Ln}a}$.', `$\\operatorname{Ln}(${at})=${ln.tex === '0' ? '' : `${ln.tex}+`}i(${arg.tex}+2\\pi k)$.`, 'Умножьте на показатель и раскройте: $e^{x+iy}=e^x(\\cos y+i\\sin y)$.'],
      steps: [
        `$\\operatorname{Ln}(${at})=${ln.tex === '0' ? '' : `${ln.tex}+`}i(${arg.tex}+2\\pi k)$.`,
        `$(${at})^{${bt}}=e^{${bt}\\operatorname{Ln}(${at})}=${tex}$, $k\\in\\mathbb Z$.`,
      ],
    };
  },
};

// ---------- В3. Уравнения ----------

function eqLn(val: Q, s: Ex): { tex: string; math: string } {
  // ln(val + s), где s — √(val² − 1) как Ex
  const sum = Ex.of(val).add(s);
  const sq = sum.asQ();
  if (sq) {
    if (sq.isInt()) return { tex: `\\ln ${sq.tex()}`, math: `log(${sq.math()})` };
    return { tex: `\\ln ${sq.tex()}`, math: `log(${sq.math()})` };
  }
  return { tex: `\\ln\\left(${sum.tex()}\\right)`, math: `log(${sum.math()})` };
}

const V_EQ: Generator = {
  id: 'v-eq',
  section: 'V',
  title: 'Уравнения $\\cos z=a$, $\\sin z=a$, $e^z=a$, $\\operatorname{ch}z=a$',
  blurb: 'Решение через логарифм, все корни с параметром $k$',
  tickets: [10],
  build: (rng) => {
    const kind = rng.pick(['cos', 'cos', 'sin', 'ch', 'exp', 'sh']);
    if (kind === 'exp') {
      const a = rng.pick([-1, -2, 2, 3, 1]), b = rng.pick([0, 1, -1, 2]);
      reject(a === 0 && b === 0);
      const ln = lnAbs(a * a + b * b), arg = argOf(a, b);
      const ac = new C(a, b), at = new CQ(Q.of(a), Q.of(b)).tex();
      return {
        statement: `Решить уравнение $e^z=${at}$.`,
        fields: [multi('Все корни (через $k$)', [`${ln.math}+i*(${arg.math}+2*pi*k)`], `z=${ln.tex === '0' ? '' : `${ln.tex}+`}i(${arg.tex}+2\\pi k),\\ k\\in\\mathbb Z`, (z) => z.exp().sub(ac).abs())],
        hints: ['$e^z=a\\iff z=\\operatorname{Ln}a$.'],
        steps: [`$z=\\operatorname{Ln}(${at})=${ln.tex === '0' ? '' : `${ln.tex}+`}i(${arg.tex}+2\\pi k)$, $k\\in\\mathbb Z$.`],
      };
    }
    // |a| > 1 (или для sh — любое): параметры с рациональным корнем
    const opts: [Q, Ex][] = kind === 'sh'
      ? [[q(3, 4), Ex.of(q(5, 4))], [q(4, 3), Ex.of(q(5, 3))], [q(12, 5), Ex.of(q(13, 5))], [q(-3, 4), Ex.of(q(5, 4))], [q(1), Ex.sqrt(2)]]
      : [[q(2), Ex.sqrt(3)], [q(3), Ex.sqrt(8)], [q(5, 4), Ex.of(q(3, 4))], [q(5, 3), Ex.of(q(4, 3))], [q(17, 8), Ex.of(q(15, 8))], [q(-2), Ex.sqrt(3)], [q(-5, 4), Ex.of(q(3, 4))], [q(-3), Ex.sqrt(8)], [q(-5, 3), Ex.of(q(4, 3))]];
    const [a, s] = rng.pick(opts);
    const av = a.value();
    const L = eqLn(a.abs(), s); // ln(|a| + √(a² ∓ 1))
    let branches: string[], tex: string, check: (z: C) => number, steps: string[];
    const fn = kind === 'cos' ? '\\cos' : kind === 'sin' ? '\\sin' : kind === 'ch' ? '\\operatorname{ch}' : '\\operatorname{sh}';
    if (kind === 'cos') {
      const base = av > 0 ? '' : '\\pi+';
      const bm = av > 0 ? '0' : 'pi';
      branches = [`${bm}+2*pi*k+i*${L.math}`, `${bm}+2*pi*k-i*${L.math}`];
      tex = `z=${base}2\\pi k\\pm i${L.tex},\\ k\\in\\mathbb Z`;
      check = (z) => z.cos().sub(av).abs();
      steps = [
        '$\\cos z=\\dfrac{e^{iz}+e^{-iz}}{2}=a$. Замена $w=e^{iz}$: $w^2-2aw+1=0$, $w=a\\pm\\sqrt{a^2-1}$.',
        `$w=${a.tex()}\\pm ${s.tex()}$ — ${av > 0 ? 'оба корня положительны' : 'оба корня отрицательны'}; $iz=\\operatorname{Ln}w$.`,
        `$\\operatorname{Ln}w=\\pm ${L.tex}+i(${av > 0 ? '0' : '\\pi'}+2\\pi k)$ (так как $(|a|+\\sqrt{a^2-1})(|a|-\\sqrt{a^2-1})=1$).`,
        `$z=-i\\operatorname{Ln}w=${tex.slice(2)}$.`,
      ];
    } else if (kind === 'sin') {
      const base = av > 0 ? '\\frac{\\pi}{2}+' : '-\\frac{\\pi}{2}+';
      const bm = av > 0 ? 'pi/2' : '-pi/2';
      branches = [`${bm}+2*pi*k+i*${L.math}`, `${bm}+2*pi*k-i*${L.math}`];
      tex = `z=${base}2\\pi k\\pm i${L.tex},\\ k\\in\\mathbb Z`;
      check = (z) => z.sin().sub(av).abs();
      steps = [
        '$\\sin z=\\dfrac{e^{iz}-e^{-iz}}{2i}=a$. Замена $w=e^{iz}$: $w^2-2iaw-1=0$, $w=i\\big(a\\pm\\sqrt{a^2-1}\\big)$.',
        `$|w|=|a|\\pm\\sqrt{a^2-1}$, $\\arg w=${av > 0 ? '\\frac{\\pi}{2}' : '-\\frac{\\pi}{2}'}$; $iz=\\operatorname{Ln}w$.`,
        `$z=${tex.slice(2)}$.`,
      ];
    } else if (kind === 'ch') {
      const base = av > 0 ? '' : 'i\\pi+';
      const bm = av > 0 ? '0' : 'i*pi';
      branches = [`${L.math}+${bm}+2*pi*i*k`, `-${L.math}+${bm}+2*pi*i*k`];
      tex = `z=\\pm ${L.tex}+${base}2\\pi ik,\\ k\\in\\mathbb Z`;
      check = (z) => z.cosh().sub(av).abs();
      steps = [
        '$\\operatorname{ch}z=\\dfrac{e^z+e^{-z}}{2}=a$. Замена $w=e^z$: $w^2-2aw+1=0$, $w=a\\pm\\sqrt{a^2-1}$.',
        `$z=\\operatorname{Ln}w=\\pm ${L.tex}+i(${av > 0 ? '0' : '\\pi'}+2\\pi k)$.`,
      ];
    } else {
      // sh z = a: e^z = a ± √(a²+1)
      const plus = Ex.of(a).add(s), minus = Ex.of(a).sub(s); // minus < 0
      const Lp = eqLn(q(1), Ex.of(0));
      void Lp;
      const lnPlus = plus.asQ() ? { tex: `\\ln ${plus.asQ()!.tex()}`, math: `log(${plus.math()})` } : { tex: `\\ln\\left(${plus.tex()}\\right)`, math: `log(${plus.math()})` };
      const mAbs = minus.neg();
      const lnMinus = mAbs.asQ() ? { tex: `\\ln ${mAbs.asQ()!.tex()}`, math: `log(${mAbs.math()})` } : { tex: `\\ln\\left(${mAbs.tex()}\\right)`, math: `log(${mAbs.math()})` };
      branches = [`${lnPlus.math}+2*pi*i*k`, `${lnMinus.math}+i*pi+2*pi*i*k`];
      tex = `z=${lnPlus.tex}+2\\pi ik;\\quad z=${lnMinus.tex}+i\\pi+2\\pi ik,\\ k\\in\\mathbb Z`;
      check = (z) => z.sinh().sub(av).abs();
      steps = [
        '$\\operatorname{sh}z=\\dfrac{e^z-e^{-z}}{2}=a$. Замена $w=e^z$: $w^2-2aw-1=0$, $w=a\\pm\\sqrt{a^2+1}$.',
        `$w_1=${plus.tex()}>0$, $w_2=${minus.tex()}<0$.`,
        `$z=\\operatorname{Ln}w$: $${tex.slice(2)}$.`,
      ];
    }
    return {
      statement: `Решить уравнение $${fn} z=${a.tex()}$.`,
      fields: [multi('Все корни (через $k$; можно «±» и несколько серий через «;»)', branches, tex, check)],
      hints: [
        `Выразите $${fn} z$ через экспоненты и сделайте замену $w=e^{${kind === 'ch' || kind === 'sh' ? '' : 'i'}z}$ — получится квадратное уравнение.`,
        'Корни квадратного уравнения — числа $w$; затем $z$ находится через $\\operatorname{Ln}w$ — не забудьте $2\\pi k$.',
      ],
      steps,
    };
  },
};

// ---------- В4. Пределы ----------

const V_LIM: Generator = {
  id: 'v-limits',
  section: 'V',
  title: 'Пределы, непрерывность, точка ∞',
  blurb: 'Пределы последовательностей и функций комплексного переменного',
  tickets: [8, 9, 10],
  build: (rng) => {
    const kind = rng.int(0, 4);
    const g = () => new CQ(Q.of(rng.int(-3, 3)), Q.of(rng.int(-3, 3)));
    const special: ('inf' | 'none')[] = ['inf', 'none'];
    if (kind === 0) {
      let A = g(), Cc = g();
      if (A.isZero()) A = CQ.of(1);
      if (Cc.isZero()) Cc = CQ.i;
      const B = g(), D = g();
      const v = A.div(Cc);
      return {
        statement: `Найти $\\displaystyle\\lim_{n\\to\\infty}\\frac{(${A.tex()})n${B.isZero() ? '' : `+(${B.tex()})`}}{(${Cc.tex()})n${D.isZero() ? '' : `+(${D.tex()})`}}$.`,
        fields: [numField('Предел (число, ∞ или «нет»)', v, exC(Ex.of(v)), special)],
        hints: ['Разделите числитель и знаменатель на $n$.', 'Деление комплексных чисел: домножьте на сопряжённое к знаменателю.'],
        steps: [`Предел равен $\\dfrac{${A.tex()}}{${Cc.tex()}}=${v.tex()}$.`],
      };
    }
    if (kind === 1) {
      const w = rng.pick([Ex.pi().mul(Ex.i()), Ex.pi(q(1, 2)).mul(Ex.i()), Ex.of(1).add(Ex.pi().mul(Ex.i())), Ex.pi(q(-1, 2)).mul(Ex.i()), Ex.of(2).add(Ex.pi(q(1, 2)).mul(Ex.i()))]);
      const v = expEx(w);
      return {
        statement: `Найти $\\displaystyle\\lim_{n\\to\\infty}\\left(1+\\frac{${w.tex()}}{n}\\right)^n$.`,
        fields: [numField('Предел (число, ∞ или «нет»)', v, exC(w).exp(), special)],
        hints: ['Второй замечательный предел верен и для комплексных $w$: $\\left(1+\\frac wn\\right)^n\\to e^w$.', '$e^{x+iy}=e^x(\\cos y+i\\sin y)$.'],
        steps: [`Предел равен $e^{${w.tex()}}=${v.tex()}$.`],
      };
    }
    if (kind === 2) {
      const opts: [string, string, string, 'inf' | 'none' | '0'][] = [
        ['\\left(\\frac{1+i}{2}\\right)^n', '|q|=\\frac{\\sqrt2}{2}<1', '0', '0'],
        ['\\left(\\frac{1+i}{\\sqrt2}\\right)^n', '|q|=1, а \\arg q^n=\\frac{\\pi n}{4} не стабилизируется: точки бегают по окружности', 'не существует', 'none'],
        ['(1+i)^n', '|q|=\\sqrt2>1: |z_n|\\to\\infty', '\\infty', 'inf'],
        ['i^n', '|i^n|=1, значения циклически повторяются: i,-1,-i,1', 'не существует', 'none'],
        ['\\frac{i^n}{n}', '|z_n|=\\frac1n\\to0', '0', '0'],
        ['\\frac{n^2}{n+i}', '|z_n|\\to\\infty', '\\infty', 'inf'],
      ];
      const [zt, why, at, val] = rng.pick(opts);
      return {
        statement: `Найти $\\displaystyle\\lim_{n\\to\\infty}${zt}$ (в расширенной комплексной плоскости). Если предела нет — напишите «нет».`,
        fields: [numRaw('Предел (число, ∞ или «нет»)', val, at, undefined, special)],
        hints: ['Посмотрите на модуль $|z_n|$: $\\to0$ ⇒ предел 0; $\\to\\infty$ ⇒ предел $\\infty$; модуль ограничен — смотрите на аргумент.'],
        steps: [`$${why}$. Ответ: ${at === 'не существует' ? 'предела нет' : `$${at}$`}.`],
      };
    }
    if (kind === 3) {
      const a = new CQ(Q.of(rng.int(-2, 2)), Q.of(rng.pick([-2, -1, 1, 2])));
      const k = rng.pick([1, 2, 3]);
      const t = rng.pick(['sq', 'sin', 'exp', 'cube']);
      if (t === 'sq') {
        const v = a.mul(2);
        return {
          statement: `Найти $\\displaystyle\\lim_{z\\to ${a.tex()}}\\frac{z^2-(${a.mul(a).tex()})}{z-(${a.tex()})}$.`,
          fields: [numField('Предел', v, exC(Ex.of(v)), special)],
          hints: ['Неопределённость $\\frac00$: разложите числитель как разность квадратов.'],
          steps: [`$z^2-a^2=(z-a)(z+a)$, предел $=2a=${v.tex()}$.`],
        };
      }
      if (t === 'cube') {
        const v = a.mul(a).mul(3);
        return {
          statement: `Найти $\\displaystyle\\lim_{z\\to ${a.tex()}}\\frac{z^3-(${a.pow(3).tex()})}{z-(${a.tex()})}$.`,
          fields: [numField('Предел', v, exC(Ex.of(v)), special)],
          hints: ['$z^3-a^3=(z-a)(z^2+az+a^2)$.'],
          steps: [`Предел $=3a^2=${v.tex()}$.`],
        };
      }
      const v = CQ.of(k);
      return {
        statement: t === 'sin' ? `Найти $\\displaystyle\\lim_{z\\to0}\\frac{\\sin ${k === 1 ? '' : k}z}{z}$.` : `Найти $\\displaystyle\\lim_{z\\to0}\\frac{e^{${k === 1 ? '' : k}z}-1}{z}$.`,
        fields: [numField('Предел', v, k, special)],
        hints: ['Замечательные пределы верны и в $\\mathbb C$: $\\sin z\\sim z$, $e^z-1\\sim z$ при $z\\to0$.'],
        steps: [`Предел равен ${k}.`],
      };
    }
    let A = g(), Cc = g();
    if (A.isZero()) A = CQ.of(2);
    if (Cc.isZero()) Cc = CQ.i;
    const higher = rng.next() < 0.3;
    return {
      statement: `Найти $\\displaystyle\\lim_{z\\to\\infty}\\frac{(${A.tex()})z^{${higher ? 3 : 2}}+z}{(${Cc.tex()})z^2+1}$.`,
      fields: higher ? [numRaw('Предел (число, ∞ или «нет»)', 'inf', '\\infty', undefined, special)] : [numField('Предел (число, ∞ или «нет»)', A.div(Cc), exC(Ex.of(A.div(Cc))), special)],
      hints: ['Окрестность $\\infty$ — это $|z|>R$. Разделите на старшую степень $z$.'],
      steps: [higher ? 'Степень числителя больше: $|f(z)|\\to\\infty$, предел $\\infty$.' : `Предел — отношение старших коэффициентов: $${A.div(Cc).tex()}$.`],
    };
  },
};

// ---------- В5. Условия Коши–Римана ----------

interface CrTemplate { f: string; uT: string; vT: string; ux: string; uy: string; vx: string; vy: string; set: string; z0: [number, number] | null; d: CQ | null; why: string }

const SETS: Record<string, string> = {
  all: 'во всей плоскости $\\mathbb C$',
  none: 'нигде',
  zero: 'только в точке $z=0$',
  real: 'только на вещественной оси $y=0$',
  imag: 'только на мнимой оси $x=0$',
  i: 'только в точке $z=i$',
};

const V_CR: Generator = {
  id: 'v-cr',
  section: 'V',
  title: 'Дифференцируемость, условия Коши–Римана',
  blurb: 'Где функция дифференцируема и чему равна производная',
  tickets: [11],
  build: (rng) => {
    const a = rng.pick([2, 3]);
    const T: CrTemplate[] = [
      { f: `x^2+${a}iy^2`, uT: 'x^2', vT: `${a}y^2`, ux: '2x', uy: '0', vx: '0', vy: `${2 * a}y`, set: `line${a}`, z0: [a, 1], d: CQ.of(2 * a), why: `$2x=${2 * a}y\\iff x=${a}y$; второе условие $0=0$ выполнено всегда.` },
      { f: '|z|^2', uT: 'x^2+y^2', vT: '0', ux: '2x', uy: '2y', vx: '0', vy: '0', set: 'zero', z0: [0, 0], d: CQ.of(0), why: '$2x=0$ и $2y=0$ — только $z=0$.' },
      { f: 'z\\operatorname{Re}z', uT: 'x^2', vT: 'xy', ux: '2x', uy: '0', vx: 'y', vy: 'x', set: 'zero', z0: [0, 0], d: CQ.of(0), why: '$2x=x\\Rightarrow x=0$; $0=-y\\Rightarrow y=0$.' },
      { f: '\\bar z', uT: 'x', vT: '-y', ux: '1', uy: '0', vx: '0', vy: '-1', set: 'none', z0: null, d: null, why: '$u_x=1\\ne v_y=-1$ ни в одной точке.' },
      { f: 'x^2-y^2+2ixy', uT: 'x^2-y^2', vT: '2xy', ux: '2x', uy: '-2y', vx: '2y', vy: '2x', set: 'all', z0: [1, a], d: new CQ(q(2), q(2 * a)), why: 'Оба условия выполнены везде ($f=z^2$).' },
      { f: 'x^2+y^2+2ixy', uT: 'x^2+y^2', vT: '2xy', ux: '2x', uy: '2y', vx: '2y', vy: '2x', set: 'real', z0: [a, 0], d: CQ.of(2 * a), why: '$u_x=v_y$ всегда; $u_y=-v_x\\iff 2y=-2y\\iff y=0$.' },
      { f: 'x+2iy', uT: 'x', vT: '2y', ux: '1', uy: '0', vx: '0', vy: '2', set: 'none', z0: null, d: null, why: '$u_x=1\\ne v_y=2$.' },
      { f: 'xy+iy', uT: 'xy', vT: 'y', ux: 'y', uy: 'x', vx: '0', vy: '1', set: 'i', z0: [0, 1], d: CQ.of(1), why: '$y=1$ и $x=0$ — только $z=i$.' },
      { f: 'e^x(\\cos y+i\\sin y)', uT: 'e^x\\cos y', vT: 'e^x\\sin y', ux: 'e^x\\cos y', uy: '-e^x\\sin y', vx: 'e^x\\sin y', vy: 'e^x\\cos y', set: 'all', z0: [0, 0], d: CQ.of(1), why: 'Условия выполнены везде ($f=e^z$).' },
    ];
    const t = rng.pick(T);
    const lineLabel = `только на прямой $x=${a}y$`;
    const opts: [string, string][] = Object.entries(SETS);
    opts.push([`line${a}`, lineLabel]);
    const d = t.d;
    const z0t = t.z0 ? new CQ(Q.of(t.z0[0]), Q.of(t.z0[1])).tex() : '';
    return {
      statement: `Найти, в каких точках дифференцируема функция $f(z)=${t.f}$ (где $z=x+iy$), и вычислить $f'(${t.z0 ? z0t : '1+i'})$ (если производной нет — напишите «нет»).`,
      fields: [
        choiceField('Функция дифференцируема', opts, t.set),
        d ? numField(`$f'(${z0t})$`, d, exC(Ex.of(d)), ['none']) : numRaw("$f'(1+i)$", 'none', '\\text{не существует}', undefined, ['none']),
      ],
      hints: [
        `$u=${t.uT}$, $v=${t.vT}$. Условия Коши–Римана: $u_x=v_y$, $u_y=-v_x$.`,
        `$u_x=${t.ux},\\ v_y=${t.vy},\\ u_y=${t.uy},\\ v_x=${t.vx}$.`,
        'Там, где условия выполнены (и частные производные непрерывны), $f\'=u_x+iv_x$.',
      ],
      steps: [
        `$u=${t.uT}$, $v=${t.vT}$; $u_x=${t.ux}$, $v_y=${t.vy}$, $u_y=${t.uy}$, $v_x=${t.vx}$.`,
        `${t.why} Значит, $f$ дифференцируема ${(opts.find(([id]) => id === t.set) ?? ['', ''])[1]}.`,
        d ? `$f'(${z0t})=u_x+iv_x=${d.tex()}$.` : 'Производной нет ни в одной точке.',
      ],
    };
  },
};

// ---------- В6. Гармонические функции, восстановление f ----------

interface HBlock { re: string; reT: string; im: string; imT: string; f: string; fT: string; d2: string; d2T: string; d1: string; d1T: string; at: (z0: Ex) => Ex; c: (z: C) => C; reD: [string, string]; imD: [string, string] }

/** Блоки голоморфных функций с известными Re, Im (u_x, u_y — для шагов). */
const HB: Record<string, HBlock> = {
  z: { re: 'x', reT: 'x', im: 'y', imT: 'y', f: 'z', fT: 'z', d1: '1', d1T: '1', d2: '0', d2T: '0', at: (z) => z, c: (z) => z, reD: ['1', '0'], imD: ['0', '1'] },
  iz: { re: '-y', reT: '-y', im: 'x', imT: 'x', f: 'i*z', fT: 'iz', d1: 'i', d1T: 'i', d2: '0', d2T: '0', at: (z) => z.mul(Ex.i()), c: (z) => z.mul(C.I), reD: ['0', '-1'], imD: ['1', '0'] },
  z2: { re: 'x^2-y^2', reT: 'x^2-y^2', im: '2*x*y', imT: '2xy', f: 'z^2', fT: 'z^2', d1: '2*z', d1T: '2z', d2: '2', d2T: '2', at: (z) => z.mul(z), c: (z) => z.mul(z), reD: ['2x', '-2y'], imD: ['2y', '2x'] },
  z3: { re: 'x^3-3*x*y^2', reT: 'x^3-3xy^2', im: '3*x^2*y-y^3', imT: '3x^2y-y^3', f: 'z^3', fT: 'z^3', d1: '3*z^2', d1T: '3z^2', d2: '6*z', d2T: '6z', at: (z) => z.pow(3), c: (z) => z.pow(3), reD: ['3x^2-3y^2', '-6xy'], imD: ['6xy', '3x^2-3y^2'] },
  ez: { re: 'e^x*cos(y)', reT: 'e^x\\cos y', im: 'e^x*sin(y)', imT: 'e^x\\sin y', f: 'exp(z)', fT: 'e^z', d1: 'exp(z)', d1T: 'e^z', d2: 'exp(z)', d2T: 'e^z', at: (z) => expEx(z), c: (z) => z.exp(), reD: ['e^x\\cos y', '-e^x\\sin y'], imD: ['e^x\\sin y', 'e^x\\cos y'] },
  eiz: { re: 'e^(-y)*cos(x)', reT: 'e^{-y}\\cos x', im: 'e^(-y)*sin(x)', imT: 'e^{-y}\\sin x', f: 'exp(i*z)', fT: 'e^{iz}', d1: 'i*exp(i*z)', d1T: 'ie^{iz}', d2: '-exp(i*z)', d2T: '-e^{iz}', at: (z) => expEx(z.mul(Ex.i())), c: (z) => z.mul(C.I).exp(), reD: ['-e^{-y}\\sin x', '-e^{-y}\\cos x'], imD: ['e^{-y}\\cos x', '-e^{-y}\\sin x'] },
  sin: { re: 'sin(x)*cosh(y)', reT: '\\sin x\\operatorname{ch}y', im: 'cos(x)*sinh(y)', imT: '\\cos x\\operatorname{sh}y', f: 'sin(z)', fT: '\\sin z', d1: 'cos(z)', d1T: '\\cos z', d2: '-sin(z)', d2T: '-\\sin z', at: (z) => expEx(z.mul(Ex.i())).sub(expEx(z.mul(Ex.i()).neg())).div(Ex.i().scale(2)), c: (z) => z.sin(), reD: ['\\cos x\\operatorname{ch}y', '\\sin x\\operatorname{sh}y'], imD: ['-\\sin x\\operatorname{sh}y', '\\cos x\\operatorname{ch}y'] },
  cos: { re: 'cos(x)*cosh(y)', reT: '\\cos x\\operatorname{ch}y', im: '-sin(x)*sinh(y)', imT: '-\\sin x\\operatorname{sh}y', f: 'cos(z)', fT: '\\cos z', d1: '-sin(z)', d1T: '-\\sin z', d2: '-cos(z)', d2T: '-\\cos z', at: (z) => expEx(z.mul(Ex.i())).add(expEx(z.mul(Ex.i()).neg())).scale(q(1, 2)), c: (z) => z.cos(), reD: ['-\\sin x\\operatorname{ch}y', '\\cos x\\operatorname{sh}y'], imD: ['-\\cos x\\operatorname{sh}y', '-\\sin x\\operatorname{ch}y'] },
};

const combTex = (parts: [number, string][]): string => {
  const out: string[] = [];
  for (let [k, t] of parts) {
    if (k === 0 || t === '0') continue;
    // «-sin z» с коэффициентом k → «-k sin z»
    if (t.startsWith('-') && !/[+-]/.test(t.slice(1))) { k = -k; t = t.slice(1); }
    let term: string;
    if (t === '1') term = String(k);
    else {
      const needP = /[+-]/.test(t.slice(1));
      const coef = k === 1 ? '' : k === -1 ? '-' : String(k);
      const body = needP && coef ? `(${t})` : t;
      term = coef && /^\d/.test(body) ? `${coef === '-' ? '-' : `${coef}\\cdot `}${body}` : `${coef}${body}`;
    }
    out.push(out.length === 0 || term.startsWith('-') ? term : `+${term}`);
  }
  return out.length ? out.join('') : '0';
};
const combMath = (parts: [number, string][]) => parts.filter(([k]) => k !== 0).map(([k, t]) => `(${k})*(${t})`).join('+') || '0';

const V_HARM: Generator = {
  id: 'v-harmonic',
  section: 'V',
  title: 'Гармоничность, восстановление $f(z)$ по $u$ или $v$',
  blurb: 'Проверка $\\Delta u=0$, Коши–Риман, условие $f(z_0)=w_0$, $f\'$ и $f\'\'$',
  tickets: [11, 12],
  build: (rng) => {
    const combos: [string[], Ex][] = [
      [['eiz', 'z'], Ex.pi(q(1, 2))], [['ez', 'z2'], Ex.of(0)], [['z2', 'iz'], Ex.of(1)], [['sin', 'z'], Ex.of(0)], [['cos', 'z2'], Ex.of(0)],
      [['z3', 'z'], Ex.i()], [['ez', 'iz'], Ex.of(0)], [['eiz', 'z2'], Ex.of(0)], [['z2', 'z'], Ex.of(1).add(Ex.i())], [['sin', 'iz'], Ex.pi(q(1, 2))],
    ];
    const [names, z0] = rng.pick(combos);
    const ks = names.map(() => rng.pick([1, 1, 2, -1, 3]));
    const blocks = names.map((n) => HB[n]);
    const givenV = rng.next() < 0.6;
    // константа: при данном v — вещественная, при данном u — чисто мнимая
    const cst = rng.int(-3, 3);
    const Cc = givenV ? Ex.of(cst) : Ex.i(cst);
    const fz0 = blocks.reduce((s, b, i) => s.add(b.at(z0).scale(ks[i])), Ex.of(0)).add(Cc);
    const fT = combTex(blocks.map((b, i) => [ks[i], b.fT])) + (Cc.isZero() ? '' : Cc.tex().startsWith('-') ? Cc.tex() : `+${Cc.tex()}`);
    const fM = `${combMath(blocks.map((b, i) => [ks[i], b.f]))}+(${Cc.math()})`;
    const d2T = combTex(blocks.map((b, i) => [ks[i], b.d2T]));
    const d2M = combMath(blocks.map((b, i) => [ks[i], b.d2]));
    const d1T = combTex(blocks.map((b, i) => [ks[i], b.d1T]));
    const given = givenV ? combTex(blocks.map((b, i) => [ks[i], b.imT])) : combTex(blocks.map((b, i) => [ks[i], b.reT]));
    const fc = (z: C) => blocks.reduce((s, b, i) => s.add(b.c(z).scale(ks[i])), exC(Cc));
    // самопроверка: Im f (или Re f) совпадает с данной функцией, f(z0) — с условием
    const givenFn = compile(givenV ? combMath(blocks.map((b, i) => [ks[i], b.im])) : combMath(blocks.map((b, i) => [ks[i], b.re])), ['x', 'y']);
    if (!givenFn.ok) throw new Mismatch('v не разобралась');
    for (const [p] of Z_POINTS) {
      const [x, y] = p as [number, number];
      const w = fc(new C(x, y));
      if (Math.abs((givenV ? w.im : w.re) - givenFn.at([x, y]).re) > 1e-9 * Math.max(1, w.abs())) throw new Mismatch('Im f ≠ v');
    }
    if (fc(exC(z0)).sub(exC(fz0)).abs() > 1e-9 * Math.max(1, exC(fz0).abs())) throw new Mismatch('f(z0)');
    const vx = combTex(blocks.map((b, i) => [ks[i], givenV ? b.imD[0] : b.reD[0]]));
    const vy = combTex(blocks.map((b, i) => [ks[i], givenV ? b.imD[1] : b.reD[1]]));
    const name = givenV ? 'v' : 'u';
    return {
      statement: `Проверить, что $${name}(x,y)=${given}$ — ${givenV ? 'мнимая' : 'действительная'} часть аналитической функции переменной $z=x+iy$. Найти аналитическую функцию $f(z)$, у которой $\\operatorname{${givenV ? 'Im' : 'Re'}}f=${name}$ и $f(${z0.tex()})=${fz0.tex()}$. Вычислить $f''(z)$.`,
      fields: [
        exprField('$f(z)$', ['z'], fM, fT, Z_POINTS, { prefix: 'f(z)=', check: ([z]) => fc(C.of(z as [number, number])) }),
        exprField("$f''(z)$", ['z'], d2M, d2T, Z_POINTS, { prefix: "f''(z)=" }),
      ],
      hints: [
        `Гармоничность: $${name}_{xx}+${name}_{yy}=0$.`,
        givenV ? '$f\'(z)=u_x+iv_x=v_y+iv_x$ (Коши–Риман). Найдите $v_x$, $v_y$ и запишите $f\'$ через $z$: положите $y=0$, $x=z$.' : '$f\'(z)=u_x+iv_x=u_x-iu_y$. Найдите $u_x$, $u_y$ и запишите $f\'$ через $z$: положите $y=0$, $x=z$.',
        `Проинтегрируйте $f'$ по $z$ и найдите константу из условия $f(${z0.tex()})=${fz0.tex()}$.`,
      ],
      steps: [
        `$${name}_x=${vx}$, $${name}_y=${vy}$; вторые производные дают $\\Delta ${name}=0$ — функция гармоническая.`,
        givenV ? `$f'(z)=v_y+iv_x=${vy}+i\\big(${vx}\\big)$; при $y=0,\\ x=z$ получаем $f'(z)=${d1T}$.` : `$f'(z)=u_x-iu_y=${vx}-i\\big(${vy}\\big)$; при $y=0,\\ x=z$: $f'(z)=${d1T}$.`,
        `$f(z)=${combTex(blocks.map((b, i) => [ks[i], b.fT]))}+C$. Из $f(${z0.tex()})=${fz0.tex()}$: $C=${Cc.tex()}$.`,
        `$f(z)=${fT}$, $f''(z)=${d2T}$.`,
      ],
    };
  },
};

export const SECTION_V: Generator[] = [V_FORMS, V_LN, V_EQ, V_LIM, V_CR, V_HARM];
export { ctex };
