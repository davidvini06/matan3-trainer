/** Раздел Д. Ряды Тейлора и Лорана, особые точки, вычеты, контурные и несобственные интегралы. */
import { CQ, Ex, Q, q } from '../lib/exact';
import { circlePts, fitView, type Figure, type Pt } from '../lib/figures';
import { C, contour, integrate, residueNum } from '../lib/numeric';
import { Poly } from '../lib/poly';
import type { Rng } from '../lib/random';
import { COS, expAtom, expEx, Fn, linAtom, ONE_MINUS_COS, polyAtom, SIN, SINH, EXP_MINUS_1, type Atom, type Factor } from '../lib/series';
import type { Generator, NumField } from '../lib/types';
import { choiceField, exC, exprField, N_POINTS, niceEx, numField, numRaw, reject } from './common';
import { residuesInside } from './G';
import { Mismatch } from './runner';

const zMinus = (a: Ex | number) => {
  const e = Ex.of(a);
  if (e.isZero()) return 'z';
  const t = e.neg().tex();
  return `z${t.startsWith('-') ? t : `+${t}`}`;
};

// ---------- Д1. Тейлор ----------

const D_TAYLOR: Generator = {
  id: 'd-taylor',
  section: 'D',
  title: 'Ряд Тейлора и радиус сходимости',
  blurb: 'Разложение по степеням $(z-a)$, формула $c_n$, радиус $R$ = расстояние до ближайшей особой точки',
  tickets: [16],
  build: (rng) => {
    const kind = rng.pick(['inv', 'inv2', 'exp', 'quad', 'frac']);
    const a = rng.pick([0, 0, 1, -1, 2]);
    const special: NumField['special'] = ['inf'];
    if (kind === 'exp') {
      const k = rng.pick([1, 2, 3, -1, -2]);
      const pre = expEx(Ex.of(k * a));
      const cn = `${pre.math()}*(${k})^n/factorial(n)`;
      const kT = k === 1 ? '' : k === -1 ? '-' : `${k}`;
      return {
        statement: `Разложить $f(z)=e^{${kT}z}$ в ряд Тейлора по степеням $${zMinus(a) === 'z' ? 'z' : `(${zMinus(a)})`}$. Найти общий коэффициент $c_n$ и радиус сходимости.`,
        fields: [
          exprField('$c_n$ (при $(z-a)^n$, $n\\ge0$)', ['n'], cn, `\\frac{${pre.tex()}\\cdot(${k})^n}{n!}`, N_POINTS.map(([n]) => [(n as number) - 1]), { prefix: 'c_n=', check: ([n]) => new C(Math.exp(k * a) * k ** (n as number) / fact(n as number)) }),
          numRaw('Радиус сходимости $R$', 'inf', '\\infty', undefined, special),
        ],
        hints: [`$e^{${kT}z}=e^{${k * a}}\\cdot e^{${kT}(z-${a})}$ при $a=${a}$, и $e^w=\\sum\\frac{w^n}{n!}$.`, '$e^z$ — целая функция: особых точек нет, $R=\\infty$.'],
        steps: [`$e^{${kT}z}=e^{${k * a}}\\sum_{n=0}^{\\infty}\\frac{(${k})^n(z-${a})^n}{n!}$, $c_n=${'\\frac{'}${pre.tex()}(${k})^n}{n!}$, $R=\\infty$.`],
      };
    }
    let b = rng.pick([1, 2, 3, -1, -2, -3]) + a;
    if (b === a) b = a + 2;
    const d = b - a; // b − a
    if (kind === 'inv' || kind === 'frac') {
      // 1/(b − z) = 1/(d − w) = Σ w^n / d^{n+1}
      const isFrac = kind === 'frac';
      // frac: z/(z − b) = 1 + b/(z − b) = 1 − b/(d − w)
      const cn = isFrac ? `-(${b})/(${d})^(n+1)` : `1/(${d})^(n+1)`;
      const cnT = isFrac ? `-\\frac{${b}}{(${d})^{n+1}}` : `\\frac{1}{(${d})^{n+1}}`;
      reject(isFrac && b === 0);
      const f = isFrac ? `\\dfrac{z}{${zMinus(b)}}` : `\\dfrac{1}{${b}-z}`.replace('{0-z}', '{-z}');
      return {
        statement: `Разложить $f(z)=${f}$ в ряд Тейлора по степеням $${a === 0 ? 'z' : `(${zMinus(a)})`}$. Найти $c_n$ ${isFrac ? 'при $n\\ge1$ ' : ''}и радиус сходимости.`,
        fields: [
          exprField(`$c_n$${isFrac ? ', $n\\ge1$' : ''}`, ['n'], cn, cnT, isFrac ? N_POINTS : N_POINTS.map(([n]) => [(n as number) - 1]), { prefix: 'c_n=', check: ([n]) => new C((isFrac ? -b : 1) / d ** ((n as number) + 1)) }),
          numField('Радиус сходимости $R$', Ex.of(Math.abs(d)), Math.abs(d), special),
        ],
        hints: [`Положите $w=z-${a}$, тогда $z=w+${a}$ и ${isFrac ? `$\\frac{z}{z-${b}}=1+\\frac{${b}}{w-${d}}$` : `$\\frac{1}{${b}-z}=\\frac{1}{${d}-w}$`}.`, `$\\frac{1}{${d}-w}=\\frac{1}{${d}}\\cdot\\frac{1}{1-w/${d}}=\\sum_{n\\ge0}\\frac{w^n}{(${d})^{n+1}}$ при $|w|<${Math.abs(d)}$.`, `Радиус — расстояние от центра $${a}$ до особой точки $${b}$.`],
        steps: [isFrac ? `$\\frac{z}{z-${b}}=1-\\frac{${b}}{${d}-w}=1-${b}\\sum_{n\\ge0}\\frac{w^n}{(${d})^{n+1}}$, при $n\\ge1$: $c_n=${cnT}$.` : `$\\frac{1}{${d}-w}=\\sum_{n\\ge0}\\frac{w^n}{(${d})^{n+1}}$, $c_n=${cnT}$.`, `$R=|${b}-${a}|=${Math.abs(d)}$.`],
      };
    }
    if (kind === 'inv2') {
      const cn = `(n+1)/(${d})^(n+2)`;
      return {
        statement: `Разложить $f(z)=\\dfrac{1}{(${zMinus(b)})^2}$ в ряд Тейлора по степеням $${a === 0 ? 'z' : `(${zMinus(a)})`}$. Найти $c_n$ и радиус сходимости.`,
        fields: [
          exprField('$c_n$', ['n'], cn, `\\frac{n+1}{(${d})^{n+2}}`, N_POINTS.map(([n]) => [(n as number) - 1]), { prefix: 'c_n=', check: ([n]) => new C(((n as number) + 1) / d ** ((n as number) + 2)) }),
          numField('Радиус сходимости $R$', Ex.of(Math.abs(d)), Math.abs(d), special),
        ],
        hints: ['$\\frac{1}{(z-b)^2}=\\frac{d}{dz}\\Big(\\frac{1}{b-z}\\Big)$ — продифференцируйте ряд для $\\frac{1}{b-z}$ почленно.'],
        steps: [`$\\frac{1}{${d}-w}=\\sum\\frac{w^n}{(${d})^{n+1}}$; производная по $w$: $\\frac{1}{(${d}-w)^2}=\\sum_{n\\ge0}\\frac{(n+1)w^n}{(${d})^{n+2}}$.`, `$R=${Math.abs(d)}$.`],
      };
    }
    // 1/(z² + b²) по степеням z: c_n = cos(πn/2)/b^{n+2}
    const bb = rng.pick([1, 2, 3]);
    return {
      statement: `Разложить $f(z)=\\dfrac{1}{z^2+${bb * bb}}$ в ряд Тейлора по степеням $z$. Найти $c_n$ (можно через $\\cos\\frac{\\pi n}{2}$) и радиус сходимости.`,
      fields: [
        exprField('$c_n$', ['n'], `cos(pi*n/2)/${bb}^(n+2)`, `\\frac{\\cos\\frac{\\pi n}{2}}{${bb}^{n+2}}`, N_POINTS.map(([n]) => [(n as number) - 1]), { prefix: 'c_n=', check: ([n]) => new C((n as number) % 2 ? 0 : (-1) ** ((n as number) / 2) / bb ** ((n as number) + 2)) }),
        numField('Радиус сходимости $R$', Ex.of(bb), bb, special),
      ],
      hints: [`$\\frac{1}{z^2+${bb * bb}}=\\frac{1}{${bb * bb}}\\cdot\\frac{1}{1+z^2/${bb * bb}}=\\sum_{m\\ge0}\\frac{(-1)^m z^{2m}}{${bb}^{2m+2}}$.`, `Особые точки $\\pm ${bb === 1 ? '' : bb}i$, расстояние до них ${bb}.`],
      steps: [`$c_{2m}=\\frac{(-1)^m}{${bb}^{2m+2}}$, $c_{2m+1}=0$, т.е. $c_n=\\frac{\\cos(\\pi n/2)}{${bb}^{n+2}}$.`, `$R=${bb}$.`],
    };
  },
};

/** K/den одной дробью: -\frac{4}{7(z-4)}. */
function fracOver(K: Q, den: string): string {
  const sign = K.sign() < 0 ? '-' : '';
  const a = K.abs();
  return `${sign}\\frac{${a.N}}{${a.D === 1n ? '' : a.D}${den}}`;
}

function fact(n: number): number { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }

// ---------- Д2. Лоран ----------


const D_LAURENT: Generator = {
  id: 'd-laurent',
  section: 'D',
  title: 'Ряд Лорана: все разложения',
  blurb: 'Рациональная функция с двумя полюсами, кольца, вычеты в точке и в $\\infty$',
  tickets: [17, 19, 20, 21],
  build: (rng) => {
    const p1 = rng.int(-3, 3);
    let p2 = rng.int(-3, 4);
    reject(p1 === p2);
    const atPole = rng.next() < 0.65;
    const a = atPole ? p1 : rng.int(-2, 2);
    reject(!atPole && (a === p1 || a === p2));
    const d1 = p1 - a, d2 = p2 - a;
    reject(Math.abs(d1) === Math.abs(d2));
    // упорядочим: ближний полюс — p1
    const [n1, n2] = Math.abs(d1) <= Math.abs(d2) ? [p1, p2] : [p2, p1];
    const D1 = n1 - a, D2 = n2 - a;
    // числитель: z² (как в КР), z, константа или z + c
    const num = rng.pick([new Poly([0, 0, 1]), new Poly([0, 1]), new Poly([rng.pick([1, 2, 3, -1])]), new Poly([rng.int(-2, 2), 1])]);
    const lead = num.deg() === 2 ? num.at(2) : q(0);
    const A = num.evalQ(n1).div(n1 - n2), B = num.evalQ(n2).div(n2 - n1);
    reject(A.isZero() || B.isZero());
    const den = new Poly([n1 * n2, -(n1 + n2), 1]);
    const fT = `\\dfrac{${num.tex('z')}}{${den.tex('z')}}`;
    const fz = (z: C) => {
      let s = new C(0);
      for (let k = num.c.length - 1; k >= 0; k--) s = s.mul(z).add(num.c[k].value());
      return s.div(z.sub(n1).mul(z.sub(n2)));
    };
    const r1 = Math.abs(D1), r2 = Math.abs(D2);
    const radii = (D1 === 0 ? [r2] : [r1, r2]);
    const wT = a === 0 ? 'z' : `(${zMinus(a)})`;
    // коэффициент c_n (n ≥ 1) в первой области (проколотый круг или кольцо r1 < |w| < r2): от дальнего полюса −B/D2^{n+1}
    const cn = `-(${B.math()})/(${D2})^(n+1)`;
    const Kc = B.neg();
    const cnT = `${Kc.sign() < 0 ? '-' : ''}\\frac{${Kc.abs().N}}{${Kc.D === 1n ? '' : `${Kc.D}\\cdot `}${D2 < 0 ? `(${D2})` : D2}^{n+1}}`;
    const midR = D1 === 0 ? r2 / 2 : (r1 + r2) / 2;
    const resA = D1 === 0 ? A : q(0);
    const resInf = A.add(B).neg();
    // проверки контурными интегралами
    const resAnum = residueNum(fz, a, Math.min(0.3, r2 / 3)).re;
    const resInfNum = contour(fz, a, r2 + 3).div(new C(0, 2 * Math.PI)).neg().re;
    // разложения по областям
    const dp = (d: number) => (d < 0 ? `(${d})` : `${d}`);
    const geomIn = (K: Q, d: number) => `${K.neg().div(d).tex()}\\sum_{n=0}^{\\infty}\\frac{W^n}{${dp(d)}^n}`; // |w|<|d|
    const geomOut = (K: Q, d: number) => `${K.tex()}\\sum_{n=0}^{\\infty}\\frac{${dp(d)}^n}{W^{n+1}}`; // |w|>|d|
    const regions: string[] = [];
    const pre = lead.isZero() ? '' : `${lead.tex()}+`;
    if (D1 === 0) {
      regions.push(`$0<|${zMinus(a)}|<${r2}$: $f=${pre}${fracOver(A, 'W')}+${geomIn(B, D2)}$`.replace(/W/g, wT));
      regions.push(`$|${zMinus(a)}|>${r2}$: $f=${pre}${fracOver(A, 'W')}+${geomOut(B, D2)}$`.replace(/W/g, wT));
    } else {
      regions.push(`$|${zMinus(a)}|<${r1}$: $f=${pre}${geomIn(A, D1)}+${geomIn(B, D2)}$ (ряд Тейлора)`.replace(/W/g, wT));
      regions.push(`$${r1}<|${zMinus(a)}|<${r2}$: $f=${pre}${geomOut(A, D1)}+${geomIn(B, D2)}$`.replace(/W/g, wT));
      regions.push(`$|${zMinus(a)}|>${r2}$: $f=${pre}${geomOut(A, D1)}+${geomOut(B, D2)}$`.replace(/W/g, wT));
    }
    const ringFig = laurentFigure(a, [n1, n2], radii);
    const fields = [
      { kind: 'set' as const, label: 'Радиусы границ областей (через «;»)', values: radii.map(String), tex: radii.join(';\\ ') },
      exprField(`$c_n$ при $n\\ge1$ в области ${D1 === 0 ? `$0<|${zMinus(a)}|<${r2}$` : `$${r1}<|${zMinus(a)}|<${r2}$`}`, ['n'], cn, cnT, N_POINTS, {
        prefix: 'c_n=',
        check: ([n]) => contour((z) => fz(z).div(z.sub(a).pow((n as number) + 1)), a, midR).div(new C(0, 2 * Math.PI)),
      }),
      ...(atPole ? [numField(`$\\operatorname{res}_{z=${a}}f$`, resA, resAnum)] : []),
      numField('$\\operatorname{res}_{z=\\infty}f$', resInf, resInfNum),
    ];
    return {
      statement: `Найти все разложения функции $f(z)=${fT}$ в ряд Лорана по степеням $${wT === 'z' ? 'z' : wT.slice(1, -1)}$. ${atPole ? `Используя их, вычислить вычеты $f$ в точках $z_0=${a}$ и $\\infty$.` : 'Вычислить вычет в $\\infty$.'}`,
      fields,
      hints: [
        `Особые точки: $z=${n1}$, $z=${n2}$. Расстояния от центра $${a}$: ${r1} и ${r2} — это и есть границы колец.`,
        `Разложите на простейшие дроби: $f=${`${pre}${fracOver(A, `(${zMinus(n1)})`)}+${fracOver(B, `(${zMinus(n2)})`)}`.replace(/\+-/g, '-')}$.`,
        'Каждую дробь $\\frac{K}{w-d}$ раскладываем: при $|w|<|d|$ — $-\\frac Kd\\sum\\frac{w^n}{d^n}$, при $|w|>|d|$ — $\\frac Kw\\sum\\frac{d^n}{w^n}$.',
        '$\\operatorname{res}_{z_0}f=c_{-1}$ в проколотой окрестности $z_0$; $\\operatorname{res}_\\infty f=-c_{-1}$ в окрестности $\\infty$ (внешняя область).',
      ],
      steps: [
        `${num.deg() === 2 ? `Выделяем целую часть: степень числителя равна степени знаменателя. ` : ''}$f=${`${pre}${fracOver(A, `(${zMinus(n1)})`)}+${fracOver(B, `(${zMinus(n2)})`)}`.replace(/\+-/g, '-')}$; $w=${wT === 'z' ? 'z' : wT.slice(1, -1)}$, полюса в точках $w=${D1}$ и $w=${D2}$.`,
        `Области: ${D1 === 0 ? `$0<|w|<${r2}$ и $|w|>${r2}$` : `$|w|<${r1}$, $${r1}<|w|<${r2}$, $|w|>${r2}$`}.`,
        ...regions.map((r) => `${r.replace(/\+-/g, '-')}.`),
        `В области ${D1 === 0 ? `$0<|w|<${r2}$` : `$${r1}<|w|<${r2}$`} при $n\\ge1$: $c_n=${cnT}$.`,
        ...(atPole ? [`$\\operatorname{res}_{z=${a}}f=c_{-1}=${resA.tex()}$ (из разложения в $0<|w|<${r2}$).`] : []),
        `Во внешней области $c_{-1}=${A.tex()}+${B.tex().startsWith('-') ? `(${B.tex()})` : B.tex()}=${A.add(B).tex()}$, значит $\\operatorname{res}_\\infty f=-c_{-1}=${resInf.tex()}$. Проверка: сумма всех вычетов равна нулю.`,
      ],
      figure: ringFig,
    };
  },
};

function laurentFigure(center: number, poles: number[], radii: number[]): Figure {
  const R = Math.max(...radii) * 1.5;
  const rings: Pt[][] = radii.map((r) => circlePts(center, 0, r, 0, 2 * Math.PI, 120));
  const fills = radii.map((r, i) => ({ rings: i === 0 ? [circlePts(center, 0, r)] : [circlePts(center, 0, r), circlePts(center, 0, radii[i - 1])], color: (i % 2 ? 'accent2' : 'accent') as 'accent' | 'accent2', opacity: 0.12 }));
  return {
    view: fitView([[center - R, -R], [center + R, R]], 0.05),
    axes: ['Re', 'Im'],
    fills,
    curves: rings.map((pts) => ({ pts, dashed: true, color: 'muted' as const })),
    marks: [{ x: center, y: 0, label: `центр ${center}`, hollow: true }, ...poles.map((p) => ({ x: p, y: 0, label: `${p}`, color: 'bad' as const }))],
  };
}

// ---------- Д3. Особые точки ----------

const TYPE_OPTS: [string, string][] = [
  ['rem', 'устранимая'], ['p1', 'полюс 1-го порядка'], ['p2', 'полюс 2-го порядка'], ['p3', 'полюс 3-го порядка'], ['p4', 'полюс 4-го порядка'], ['ess', 'существенно особая'],
];

interface NumAtom { atom: Atom | null; pts: Ex[] }

const D_SING: Generator = {
  id: 'd-singular',
  section: 'D',
  title: 'Особые точки и вычеты',
  blurb: 'Устранимая / полюс порядка $k$ / существенно особая; вычет по формуле',
  tickets: [18, 19, 20, 22],
  build: (rng) => {
    if (rng.next() < 0.25) return essential(rng);
    const nums: NumAtom[] = [
      { atom: COS, pts: [Ex.of(0), Ex.pi(q(1, 2)), Ex.pi(q(-1, 2)), Ex.pi()] },
      { atom: SIN, pts: [Ex.of(0), Ex.pi(), Ex.pi(q(1, 2)), Ex.pi(-1)] },
      { atom: ONE_MINUS_COS, pts: [Ex.of(0), Ex.pi(), Ex.pi(q(1, 2))] },
      { atom: EXP_MINUS_1, pts: [Ex.of(0), Ex.of(1), Ex.of(-1), Ex.of(2)] },
      { atom: SINH, pts: [Ex.of(0), Ex.of(1), Ex.of(-1)] },
      { atom: null, pts: [Ex.of(0), Ex.of(1), Ex.of(-1), Ex.of(2), Ex.i(), Ex.i(-1)] },
    ];
    const N = rng.pick(nums);
    const [z1, z2] = rng.shuffle(N.pts).slice(0, 2);
    const k1 = rng.pick([1, 2, 2, 3]), k2 = rng.pick([1, 1, 2]);
    const factors: Factor[] = [{ atom: linAtom(z1), pow: -k1 }, { atom: linAtom(z2), pow: -k2 }];
    if (N.atom) factors.unshift({ atom: N.atom, pow: 1 });
    else {
      const pn = new Poly([rng.pick([1, 2, -1]), rng.pick([0, 1])]);
      factors.unshift({ atom: polyAtom(pn.c, [], pn.deg() > 0 ? `(${pn.tex('z')})` : pn.tex('z')), pow: 1 });
    }
    const f = new Fn(factors);
    const fields = [];
    const steps: string[] = [];
    for (const z of [z1, z2]) {
      const s = f.series(z, 8);
      const v = s.v;
      const type = v >= 0 ? 'rem' : `p${-v}`;
      reject(-v > 4);
      const res = s.coef(-1);
      reject(!niceEx(res, 2000, 100000));
      const zc = exC(z);
      const resNum = residueNum((w) => f.num(w), zc, 0.2);
      fields.push(choiceField(`Тип точки $z=${z.tex()}$`, TYPE_OPTS, type));
      fields.push(numField(`$\\operatorname{res}_{z=${z.tex()}}f$`, res, resNum));
      const zeroN = N.atom ? Series0(N.atom, z) : 0;
      const kk = z === z1 ? k1 : k2;
      steps.push(`$z=${z.tex()}$: знаменатель имеет ноль порядка ${kk}${zeroN ? `, числитель — ноль порядка ${zeroN}` : ''} ⇒ ${v >= 0 ? 'устранимая особая точка, вычет 0' : `полюс порядка ${-v}`}. $\\operatorname{res}=${res.tex()}$.`);
    }
    return {
      statement: `Найти все конечные особые точки функции $f(z)=${f.tex()}$, определить их тип и вычислить вычеты в этих точках.`,
      fields,
      hints: [
        'Особые точки — нули знаменателя. Порядок полюса = порядок нуля знаменателя минус порядок нуля числителя в этой точке.',
        'Простой полюс: $\\operatorname{res}=\\lim(z-a)f(z)$ или $\\frac{\\varphi(a)}{\\psi\'(a)}$. Полюс порядка $m$: $\\operatorname{res}=\\frac{1}{(m-1)!}\\lim\\frac{d^{m-1}}{dz^{m-1}}\\big[(z-a)^mf(z)\\big]$.',
        'Устранимая особая точка — вычет 0.',
      ],
      steps,
    };
  },
};

/** Порядок нуля атома в точке. */
function Series0(atom: Atom, z: Ex): number {
  const t = atom.taylor(z, 6);
  let k = 0;
  while (k < t.length && t[k].isZero()) k++;
  return k;
}

/** z^m · g(k/z), g ∈ {exp, sin, cos}: существенно особая точка 0. */
function essential(rng: Rng) {
  const g = rng.pick(['exp', 'sin', 'cos']);
  const k = rng.pick([1, 1, 2, -1]);
  let m = rng.int(0, 3);
  if (rng.next() < 0.8) m = g === 'exp' ? m : g === 'sin' ? rng.pick([0, 2]) : rng.pick([1, 3]);
  let res: Q;
  if (g === 'exp') res = Q.of(k).pow(m + 1).div(fact(m + 1));
  else if (g === 'sin') res = m % 2 === 0 ? Q.of(k).pow(m + 1).div(fact(m + 1)).mul((-1) ** (m / 2)) : q(0);
  else res = m % 2 === 1 ? Q.of(k).pow(m + 1).div(fact(m + 1)).mul((-1) ** ((m + 1) / 2)) : q(0);
  const kT = k === 1 ? '' : k === -1 ? '-' : `${k}`;
  const gT = g === 'exp' ? `e^{${kT === '-' ? '-' : ''}\\frac{${Math.abs(k)}}{z}}` : `\\${g}\\frac{${kT === '-' ? '-1' : Math.abs(k)}}{z}`;
  const fT = `${m === 0 ? '' : m === 1 ? 'z' : `z^{${m}}`}${gT}`;
  const fn = (z: C) => {
    const w = new C(k).div(z);
    const gv = g === 'exp' ? w.exp() : g === 'sin' ? w.sin() : w.cos();
    return z.pow(m).mul(gv);
  };
  const resNum = residueNum(fn, 0, 1);
  const w = `\\left(\\frac{${k}}{z}\\right)`;
  const series = g === 'exp' ? `\\sum_{j\\ge0}\\frac{1}{j!}${w}^j` : g === 'sin' ? `\\sum_{j\\ge0}\\frac{(-1)^j}{(2j+1)!}${w}^{2j+1}` : `\\sum_{j\\ge0}\\frac{(-1)^j}{(2j)!}${w}^{2j}`;
  const zm = m === 0 ? '' : m === 1 ? 'z' : `z^{${m}}`;
  return {
    statement: `Определить тип особой точки $z=0$ функции $f(z)=${fT}$ и найти $\\operatorname{res}_{z=0}f$ и $\\operatorname{res}_{z=\\infty}f$.`,
    fields: [
      choiceField('Тип точки $z=0$', TYPE_OPTS, 'ess'),
      numField('$\\operatorname{res}_{z=0}f$', res, resNum),
      numField('$\\operatorname{res}_{z=\\infty}f$', res.neg(), resNum.neg()),
    ],
    hints: [`Разложите: ${g === 'exp' ? '$e^w=\\sum\\frac{w^j}{j!}$' : g === 'sin' ? '$\\sin w=\\sum\\frac{(-1)^jw^{2j+1}}{(2j+1)!}$' : '$\\cos w=\\sum\\frac{(-1)^jw^{2j}}{(2j)!}$'} при $w=\\frac{${k}}{z}$. Бесконечно много отрицательных степеней ⇒ существенно особая.`, `Вычет — коэффициент при $\\frac1z$ после умножения на $z^{${m}}$.`, 'Других особых точек нет, поэтому $\\operatorname{res}_\\infty=-\\operatorname{res}_0$.'],
    steps: [`$f=${zm}${series}$ — главная часть бесконечна, $z=0$ — существенно особая точка.`, `Коэффициент при $z^{-1}$: $${res.tex()}$.`, `$\\operatorname{res}_\\infty f=-\\operatorname{res}_0f=${res.neg().tex()}$.`],
  };
}

// ---------- Д4. Контурный интеграл ----------

const D_CONTOUR: Generator = {
  id: 'd-contour',
  section: 'D',
  title: 'Интеграл по замкнутому контуру через вычеты',
  blurb: 'Особые точки внутри окружности, сумма вычетов; случай «удобнее через ∞»',
  tickets: [21, 23],
  build: (rng) => {
    const viaInf = rng.next() < 0.2;
    let f: Fn, R: number, center = new C(0, 0);
    if (viaInf) {
      // z^{n−1}/(z^n − c): все полюса внутри
      const n = rng.pick([3, 4, 4, 6]), m = rng.pick([n - 1, n - 2, n + 1]);
      const roots = n === 4 ? [Ex.of(1), Ex.of(-1), Ex.i(), Ex.i(-1)] : n === 3 ? [Ex.of(1), Ex.of(q(-1, 2)).add(Ex.sqrt(3, q(1, 2)).mul(Ex.i())), Ex.of(q(-1, 2)).sub(Ex.sqrt(3, q(1, 2)).mul(Ex.i()))] : [];
      reject(roots.length === 0);
      const coefs: (CQ | number)[] = [-1, ...Array(n - 1).fill(0), 1];
      const den = polyAtom(coefs, roots, `(z^{${n}}-1)`);
      const numA = polyAtom([...Array(m).fill(0), 1], [], m === 1 ? 'z' : `z^{${m}}`);
      f = new Fn([{ atom: numA, pow: 1 }, { atom: den, pow: -1 }]);
      R = rng.pick([2, 3]);
    } else {
      const kind = rng.pick(['trig', 'rat', 'rat']);
      if (kind === 'trig') {
        const T = rng.pick([COS, SIN]);
        const a = rng.pick(T === COS ? [Ex.of(0), Ex.pi()] : [Ex.pi(q(1, 2)), Ex.pi(q(-1, 2))]);
        const k = rng.pick([1, 2]);
        f = new Fn([{ atom: T, pow: -1 }, { atom: linAtom(a), pow: -k }]);
        R = rng.pick([1, 2, 4]);
      } else {
        const pts = rng.shuffle([Ex.of(0), Ex.of(1), Ex.of(-1), Ex.i(), Ex.i(-1), Ex.of(2), Ex.i(2), Ex.of(-2), Ex.of(3)]).slice(0, rng.pick([2, 3]));
        const ks = pts.map(() => rng.pick([1, 1, 2]));
        const numer = rng.pick([polyAtom([1], [], '1'), polyAtom([0, 1], [], 'z'), polyAtom([0, 0, 1], [], 'z^2'), expAtom(CQ.of(1))]);
        f = new Fn([{ atom: numer, pow: 1 }, ...pts.map((p, i) => ({ atom: linAtom(p), pow: -ks[i] }))]);
        R = rng.pick([1.5, 2, 2.5]);
        center = new C(rng.int(-1, 1), rng.int(-1, 0));
      }
    }
    const { pts, res } = residuesInside(f, center, R);
    reject(pts.length === 0);
    const total = res.reduce((s, r) => s.add(r), Ex.of(0));
    const value = total.mul(Ex.pi(2)).mul(Ex.i());
    reject(!niceEx(value, 2000, 200000) || (!viaInf && value.isZero() && rng.next() < 0.8));
    const check = contour((z) => f.num(z), center, R, 4096);
    const negC = new CQ(Q.of(-center.re), Q.of(-center.im)).tex();
    const cT = center.re === 0 && center.im === 0 ? '|z|' : `|z${negC.startsWith('-') ? negC : `+${negC}`}|`;
    const all = f.candidates(center, R + 4);
    const fig: Figure = {
      view: fitView(circlePts(center.re, center.im, R + 0.6), 0.1), axes: ['Re', 'Im'],
      curves: [{ pts: circlePts(center.re, center.im, R), arrows: true, width: 2 }],
      marks: all.map((z) => ({ x: exC(z).re, y: exC(z).im, color: pts.some((p) => exC(p).sub(exC(z)).abs() < 1e-9) ? 'bad' as const : 'muted' as const, label: z.tex().replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2').replace(/\\pi/g, 'π').replace(/\\sqrt\{(\d+)\}/g, '√$1').replace(/ /g, '') })),
    };
    const steps = viaInf
      ? [
        `Все ${pts.length} полюса лежат внутри окружности. Удобнее воспользоваться второй теоремой о вычетах: $\\oint=-2\\pi i\\operatorname{res}_\\infty f$.`,
        `Разложим $f$ в окрестности $\\infty$ (поделив числитель на знаменатель): коэффициент при $\\frac1z$ равен $${total.tex()}$, значит $\\operatorname{res}_\\infty f=${total.neg().tex()}$ — и это минус сумма вычетов во всех конечных точках.`,
        `$\\oint=2\\pi i\\cdot${total.tex().startsWith('-') ? `(${total.tex()})` : total.tex()}=${value.tex()}$.`,
      ]
      : [
        `Особые точки внутри контура: ${pts.map((z) => `$z=${z.tex()}$`).join(', ')}.`,
        ...pts.map((z, i) => { const s = f.series(z, 6); return `$z=${z.tex()}$ — ${s.v >= 0 ? 'устранимая' : `полюс порядка ${-s.v}`}, $\\operatorname{res}=${res[i].tex()}$.`; }),
        `$\\oint=2\\pi i\\sum\\operatorname{res}=2\\pi i\\cdot\\big(${total.tex()}\\big)=${value.tex()}$.`,
      ];
    return {
      statement: `Вычислить $\\displaystyle\\oint_\\gamma ${f.tex()}\\,dz$, где $\\gamma$ — окружность $${cT}=${Q.of(R).tex()}$, проходимая против часовой стрелки.`,
      fields: [numField('Значение интеграла', value, check)],
      hints: [
        'Первая теорема о вычетах: $\\oint_\\gamma f\\,dz=2\\pi i\\sum\\operatorname{res}_{z_k}f$ по особым точкам внутри $\\gamma$.',
        `Найдите нули знаменателя и проверьте, какие из них лежат в круге $${cT}<${Q.of(R).tex()}$.`,
        viaInf ? 'Если внутри много особых точек, а снаружи — только $\\infty$: $\\oint=-2\\pi i\\operatorname{res}_\\infty f$.' : 'Порядок полюса — по порядку нуля знаменателя (с учётом нулей числителя).',
      ],
      steps,
      figure: fig,
    };
  },
};

// ---------- Д5. Несобственные интегралы ----------

const D_IMPROPER: Generator = {
  id: 'd-improper',
  section: 'D',
  title: 'Несобственные интегралы через вычеты',
  blurb: '$\\int R(x)\\,dx$, $\\int R(x)\\cos ax\\,dx$, $\\int R(x)\\sin ax\\,dx$ (лемма Жордана)',
  tickets: [24],
  build: (rng) => {
    const kind = rng.pick(['rat', 'cos', 'sin', 'rat2']);
    const a = rng.pick([1, 2]);
    let b = rng.pick([1, 2, 3]);
    const k = rng.pick([1, 2]);
    // знаменатель: (x² + a²)(x² + b²) или (x² + a²)²
    const square = kind === 'rat2' || (kind === 'sin' && rng.next() < 0.6) || (kind === 'cos' && rng.next() < 0.3);
    if (!square && b === a) b = a + 1;
    const ia = Ex.i(a), ib = Ex.i(b);
    const factors: Factor[] = square
      ? [{ atom: linAtom(ia), pow: -2 }, { atom: linAtom(ia.neg()), pow: -2 }]
      : [{ atom: linAtom(ia), pow: -1 }, { atom: linAtom(ia.neg()), pow: -1 }, { atom: linAtom(ib), pow: -1 }, { atom: linAtom(ib.neg()), pow: -1 }];
    const denT = square ? `(x^2+${a * a})^2` : `(x^2+${a * a})(x^2+${b * b})`;
    const numPow = kind === 'sin' ? 1 : kind === 'rat' && rng.next() < 0.4 ? 2 : 0;
    if (numPow) factors.unshift({ atom: polyAtom([...Array(numPow).fill(0), 1], [], numPow === 1 ? 'z' : 'z^2'), pow: 1 });
    const osc = kind === 'cos' || kind === 'sin';
    if (osc) factors.unshift({ atom: expAtom(new CQ(q(0), q(k))), pow: 1 });
    const f = new Fn(factors);
    const upper = square ? [ia] : [ia, ib];
    const res = upper.map((z) => f.series(z, 8).coef(-1));
    const sum = res.reduce((s, r) => s.add(r), Ex.of(0)).mul(Ex.pi(2)).mul(Ex.i());
    // ∫_{-∞}^{∞}: для cos — Re, для sin — Im
    const full = kind === 'sin' ? sum.im() : sum.re();
    if (!sum.im().isZero() && kind !== 'sin' && kind !== 'cos') throw new Mismatch('у рационального интеграла мнимая часть');
    const half = rng.next() < 0.5 || kind === 'sin';
    const value = half ? full.scale(q(1, 2)) : full;
    reject(value.isZero() || !niceEx(value));
    const numT = numPow === 0 ? '1' : numPow === 1 ? 'x' : 'x^2';
    const trig = kind === 'cos' ? `\\cos ${k === 1 ? '' : k}x` : kind === 'sin' ? `\\sin ${k === 1 ? '' : k}x` : '';
    const integrand = `\\dfrac{${numT === '1' && trig ? '' : numT === '1' ? '1' : numT}${trig}}{${denT}}`.replace('{x\\', '{x\\,\\');
    // численная проверка: вычеты контуром + (для неосциллирующих) квадратура по прямой
    const resNum = upper.reduce((s, z) => s.add(residueNum((w) => f.num(w), exC(z), 0.3)), new C(0)).mul(new C(0, 2 * Math.PI));
    let check = (kind === 'sin' ? resNum.im : resNum.re) * (half ? 0.5 : 1);
    if (!osc) {
      const g = (x: number) => (x ** numPow) / (square ? (x * x + a * a) ** 2 : (x * x + a * a) * (x * x + b * b));
      const quad = 2 * integrate((t) => g(t / (1 - t)) / (1 - t) ** 2, 0, 1 - 1e-12, 64) * (half ? 0.5 : 1);
      if (Math.abs(quad - check) > 1e-6 * Math.max(1, Math.abs(check))) throw new Mismatch(`квадратура ${quad} ≠ ${check}`);
      check = quad;
    }
    const lower = half ? '0' : '-\\infty';
    const upperRes = upper.map((z, i) => `$\\operatorname{res}_{z=${z.tex()}}=${res[i].tex()}$`).join(', ');
    return {
      statement: `Вычислить $\\displaystyle\\int_{${lower}}^{+\\infty}${integrand}\\,dx$.`,
      fields: [numField('Значение интеграла', value, check)],
      hints: [
        half ? 'Подынтегральная функция чётная: $\\int_0^{\\infty}=\\frac12\\int_{-\\infty}^{\\infty}$.' : 'Степень знаменателя больше степени числителя хотя бы на 2 — интеграл сходится, и $\\int_{-\\infty}^{\\infty}R(x)\\,dx=2\\pi i\\sum_{\\operatorname{Im}z_k>0}\\operatorname{res}R$.',
        osc ? `Рассмотрите $f(z)=R(z)e^{i${k === 1 ? '' : k}z}$ (лемма Жордана): $\\int R(x)e^{i${k === 1 ? '' : k}x}dx=2\\pi i\\sum_{\\operatorname{Im}z_k>0}\\operatorname{res}f$; ${kind === 'cos' ? 'нужный интеграл — действительная часть' : 'нужный интеграл — мнимая часть'}.` : 'Возьмите вычеты в полюсах верхней полуплоскости.',
        `Полюса в верхней полуплоскости: ${upper.map((z) => `$${z.tex()}$`).join(', ')}${square ? ' (второго порядка)' : ''}.`,
      ],
      steps: [
        `$f(z)=${f.tex()}$; в верхней полуплоскости: ${upper.map((z) => `$z=${z.tex()}$`).join(', ')}.`,
        `${upperRes}.`,
        `$2\\pi i\\sum\\operatorname{res}=${sum.tex()}$${osc ? ` ⇒ $\\int_{-\\infty}^{\\infty}=${kind === 'cos' ? '\\operatorname{Re}' : '\\operatorname{Im}'}(\\dots)=${full.tex()}$` : ''}.`,
        half ? `$\\int_0^{\\infty}=\\frac12\\cdot${full.tex()}=${value.tex()}$.` : `Ответ: $${value.tex()}$.`,
      ],
    };
  },
};

export const SECTION_D: Generator[] = [D_TAYLOR, D_LAURENT, D_SING, D_CONTOUR, D_IMPROPER];
