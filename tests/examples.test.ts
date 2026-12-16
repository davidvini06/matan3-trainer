/** Эталонные ответы примеров КР1–КР4 (из задания) — через те же движки, что и генераторы. */
import { describe, expect, it } from 'vitest';
import { closedIntegral } from '../src/gen/B';
import { fourier, KR4_PIECES, numericCoef, sumAt } from '../src/gen/E';
import { polarIntegral } from '../src/gen/A';
import { checkField } from '../src/lib/check';
import { Ex, q } from '../src/lib/exact';
import { compile } from '../src/lib/expr';
import { C, contour, integrate, integrate2, pathIntegral } from '../src/lib/numeric';
import { Poly, Poly2 } from '../src/lib/poly';
import { COS, expAtom, Fn, linAtom, polyAtom } from '../src/lib/series';
import { CQ } from '../src/lib/exact';
import type { MultiField, NumField, RegionField } from '../src/lib/types';

const num = (value: string): NumField => ({ kind: 'num', label: '', tex: '', value });
const ok = (f: Parameters<typeof checkField>[0], input: string) => checkField(f, [input]).status;

describe('КР №1', () => {
  it('№1: ∬(x+y−1) = −4/3', () => {
    const v = integrate2((x, y) => x + y - 1, 0, 2, (x) => x - 2, (x) => Math.sqrt(Math.max(0, 2 * x - x * x)));
    expect(v).toBeCloseTo(-4 / 3, 7);
    expect(ok(num('-4/3'), '-4/3')).toBe('correct');
  });

  it('№2: смена порядка — ∫_0^1 dy ∫_{y²}^{2−y²}', () => {
    const f: RegionField = {
      kind: 'region', label: '', tex: '', outer: 'y', refOuter: 'x', maxPieces: 2,
      ref: [{ from: '0', to: '1', lo: '0', hi: 'sqrt(x)' }, { from: '1', to: '2', lo: '0', hi: 'sqrt(2-x)' }],
      answer: [{ from: '0', to: '1', lo: 'y^2', hi: '2-y^2' }],
    };
    expect(checkField(f, ['1', '0', '1', 'y^2', '2-y^2', '', '', '', '']).status).toBe('correct');
    expect(checkField(f, ['1', '0', '1', 'y²', '2 - y²', '', '', '', '']).status).toBe('correct');
    // типичные ошибки
    expect(checkField(f, ['1', '0', '1', 'y^2', '2-y', '', '', '', '']).status).toBe('wrong');
    expect(checkField(f, ['1', '0', '2', 'y^2', '2-y^2', '', '', '', '']).status).toBe('wrong');
    // то же самое, но разбитое на два куска по y — тоже верно
    expect(checkField(f, ['2', '0', '0.5', 'y^2', '2-y^2', '0.5', '1', 'y^2', '2-y^2']).status).toBe('correct');
  });

  it('№3: объём 3π/2', () => {
    const r = polarIntegral({ kind: 'sector', R1: q(0), R2: q(2), al: q(1, 4), be: q(1, 2) }, [{ c: q(1), p: 2, m: 0, n: 0 }, { c: q(1), p: 0, m: 0, n: 0 }]);
    expect(r.value.tex()).toBe('\\frac{3\\pi}{2}');
    expect(ok(num(r.value.math()), '3pi/2')).toBe('correct');
  });

  it('№4–5: эллипс по часовой: −6π (параметризация = Грин)', () => {
    const P = new Poly2([[0, 2, 1]]), Qp = new Poly2([[1, 1, 1], [1, 0, 1], [0, 1, -1]]);
    const r = closedIntegral(P, Qp, { kind: 'ellipse', cx: 0, cy: 0, a: 2, b: 3 });
    expect(r.D.tex()).toBe('-y+1');
    expect(r.param.tex()).toBe('6\\pi');
    expect(r.green.tex()).toBe('6\\pi');
    expect(r.num).toBeCloseTo(6 * Math.PI, 8);
    expect(ok(num(r.param.neg().math()), '-6pi')).toBe('correct');
  });
});

describe('КР №2', () => {
  const lnField: MultiField = { kind: 'multi', label: '', tex: '', branches: ['log(13)/2+i*(atan2(-3, 2)+2*pi*k)'] };
  it('№1: Ln(2−3i)', () => {
    expect(ok(lnField, '1/2 ln 13 + i(-arctg(3/2) + 2pik)')).toBe('correct');
    expect(ok(lnField, 'ln(sqrt(13)) - i*arctg(1.5) + 2*pi*i*k')).toBe('correct');
    // без 2πk — неполный ответ
    expect(ok(lnField, 'ln(sqrt(13)) - i*arctg(1.5)')).toBe('wrong');
    // неверная четверть
    expect(ok(lnField, 'ln(sqrt(13)) + i*(pi - arctg(1.5) + 2pik)')).toBe('wrong');
  });

  it('№2: cos z = −2', () => {
    const f: MultiField = { kind: 'multi', label: '', tex: '', branches: ['pi+2*pi*k+i*log(2+sqrt(3))', 'pi+2*pi*k-i*log(2+sqrt(3))'] };
    expect(ok(f, 'pi + 2pik ± i ln(2+√3)')).toBe('correct');
    expect(ok(f, 'pi+2pik+i*ln(2+sqrt3); pi+2pik-i*ln(2+sqrt3)')).toBe('correct');
    expect(ok(f, 'pi + 2pik + i ln(2+√3)')).toBe('wrong');
    for (const k of [-1, 0, 2]) {
      const z = new C(Math.PI + 2 * Math.PI * k, Math.log(2 + Math.sqrt(3)));
      expect(z.cos().sub(-2).abs()).toBeLessThan(1e-12);
    }
  });

  it('№3: f(z) = e^{iz} + z + 2 − π/2, f″ = −e^{iz}', () => {
    const f = compile('exp(i*z)+z+2-pi/2', ['z']);
    expect(f.ok).toBe(true);
    if (!f.ok) return;
    // Im f = e^{−y} sin x + y, f(π/2) = 2 + i
    for (const [x, y] of [[0.3, 0.2], [1.2, -0.7], [-0.5, 1.1]]) {
      expect(f.at([[x, y]]).im).toBeCloseTo(Math.exp(-y) * Math.sin(x) + y, 12);
    }
    const v = f.at([[Math.PI / 2, 0]]);
    expect(v.re).toBeCloseTo(2, 12);
    expect(v.im).toBeCloseTo(1, 12);
    const pts = [[[0.3, 0.2]], [[1.1, -0.4]], [[-0.7, 0.9]]] as [number, number][][];
    const field = { kind: 'expr' as const, label: '', tex: '', vars: ['z'], value: '-exp(i*z)', points: pts };
    expect(ok(field, '-e^(iz)')).toBe('correct');
    expect(ok(field, 'e^(iz)')).toBe('wrong');
  });

  it('№4: ∫ e^{|z|²} Im z dz = (−1+i)(e²−1)/4', () => {
    const w = new C(-1, 1);
    const v = pathIntegral((z) => new C(Math.exp(z.abs() ** 2) * z.im), (t) => w.scale(t), () => w, 0, 1);
    const ref = w.scale((Math.E ** 2 - 1) / 4);
    expect(v.sub(ref).abs()).toBeLessThan(1e-10);
    expect(ok(num('(-1+i)*(e^2-1)/4'), '(-1+i)(e^2-1)/4')).toBe('correct');
  });
});

describe('КР №3', () => {
  it('№1: вычеты z²/(z²−3z−4): −1/5, 16/5, ∞ → −3', () => {
    const f = new Fn([{ atom: polyAtom([0, 0, 1], [], 'z^2'), pow: 1 }, { atom: linAtom(Ex.of(4)), pow: -1 }, { atom: linAtom(Ex.of(-1)), pow: -1 }]);
    const r1 = f.series(Ex.of(-1)).coef(-1), r4 = f.series(Ex.of(4)).coef(-1);
    expect(r1.tex()).toBe('-\\frac{1}{5}');
    expect(r4.tex()).toBe('\\frac{16}{5}');
    expect(r1.add(r4).neg().tex()).toBe('-3');
    const big = contour((z) => f.num(z), 0, 10).div(new C(0, 2 * Math.PI)).neg();
    expect(big.re).toBeCloseTo(-3, 9);
  });

  it('№2: cos z/(z²(z−π/2)²): 16/π³ и −4/π²', () => {
    const f = new Fn([{ atom: COS, pow: 1 }, { atom: linAtom(Ex.of(0)), pow: -2 }, { atom: linAtom(Ex.pi(q(1, 2))), pow: -2 }]);
    const s0 = f.series(Ex.of(0)), s1 = f.series(Ex.pi(q(1, 2)));
    expect(s0.v).toBe(-2);
    expect(s1.v).toBe(-1);
    expect(s0.coef(-1).tex()).toBe('\\frac{16}{\\pi^{3}}');
    expect(s1.coef(-1).tex()).toBe('-\\frac{4}{\\pi^{2}}');
    expect(ok(num(s0.coef(-1).math()), '16/pi^3')).toBe('correct');
  });

  it('№3: ∮ dz/((z−1)² cos z) по |z| = 2', () => {
    const v = contour((z) => new C(1).div(z.sub(1).pow(2).mul(z.cos())), 0, 2, 8192);
    const ref = new C(0, 2 * Math.PI).scale(Math.sin(1) / Math.cos(1) ** 2 - (32 * Math.PI) / (Math.PI ** 2 - 4) ** 2);
    expect(v.sub(ref).abs()).toBeLessThan(1e-9);
    expect(ok(num('2*pi*i*(sin(1)/cos(1)^2-32*pi/(pi^2-4)^2)'), '2πi(sin1/cos²1 − 32π/(π²−4)²)')).toBe('correct');
  });

  it('№4: ∫₀^∞ x sin x/(x²+1)² = π/(4e)', () => {
    const f = new Fn([{ atom: expAtom(CQ.i), pow: 1 }, { atom: polyAtom([0, 1], [], 'z'), pow: 1 }, { atom: linAtom(Ex.i()), pow: -2 }, { atom: linAtom(Ex.i(-1)), pow: -2 }]);
    const res = f.series(Ex.i()).coef(-1);
    const val = res.mul(Ex.pi(2)).mul(Ex.i()).im().scale(q(1, 2));
    expect(val.tex()).toBe('\\frac{\\pi}{4e}');
    expect(ok(num(val.math()), 'pi/(4e)')).toBe('correct');
    expect(ok(num(val.math()), 'π/(4е)')).toBe('correct');
  });
});

describe('КР №4', () => {
  const d = fourier('cos', q(2), KR4_PIECES);
  it('a₀ = 7/2, aₙ = (4 − 4cos(πn/2) − 6πn sin(πn/2))/(π²n²)', () => {
    expect(d.a0!.tex()).toBe('\\frac{7}{2}');
    for (let n = 1; n <= 20; n++) {
      const ref = (4 - 4 * Math.cos((Math.PI * n) / 2) - 6 * Math.PI * n * Math.sin((Math.PI * n) / 2)) / (Math.PI ** 2 * n * n);
      expect(d.an!.at(n)).toBeCloseTo(ref, 12);
      expect(numericCoef(d, 'a', n)).toBeCloseTo(ref, 9);
    }
    expect(d.an!.tex()).toBe('\\frac{4-4\\cos\\frac{\\pi n}{2}-6\\pi n\\sin\\frac{\\pi n}{2}}{\\pi^{2}n^{2}}');
    const field = { kind: 'expr' as const, label: '', tex: '', vars: ['n'], value: d.an!.math(), points: Array.from({ length: 12 }, (_, i) => [i + 1]) };
    expect(ok(field, '(4 - 4cos(pi n/2) - 6 pi n sin(pi n/2))/(pi^2 n^2)')).toBe('correct');
    expect(ok(field, '(4 - 4cos(pi n/2))/(pi^2 n^2)')).toBe('wrong');
  });

  it('S(1) = 3/2, S(2) = 3', () => {
    expect(sumAt(d, q(1)).tex()).toBe('\\frac{3}{2}');
    expect(sumAt(d, q(2)).tex()).toBe('3');
  });

  it('Парсеваль: a₀²/2 + Σaₙ² = 28/3', () => {
    const rhs = KR4_PIECES.reduce((s, p) => s.add(Poly.lin(p.al, p.be).pow(2).integrate(p.u, p.v)), q(0));
    expect(rhs.tex()).toBe('\\frac{28}{3}');
    // и численно через коэффициенты (ряд сходится медленно — допуск грубый)
    let s = d.a0!.value() ** 2 / 2;
    for (let n = 1; n <= 20000; n++) s += d.an!.at(n) ** 2;
    expect(Math.abs(s - 28 / 3)).toBeLessThan(1e-3);
    expect(integrate((x) => (x < 1 ? (1 - x) ** 2 : 9), 0, 2, 64)).toBeCloseTo(28 / 3, 3);
  });
});

describe('график Фурье', () => {
  it('частичная сумма по строке aₙ сходится к f (КР4) и к среднему в разрыве', async () => {
    const { plotOf } = await import('../src/gen/E');
    const p = plotOf(fourier('cos', q(2), KR4_PIECES));
    const an = compile(p.an, ['n']);
    if (!an.ok) throw new Error('an');
    const S = (x: number, N: number) => { let s = p.a0 / 2; for (let n = 1; n <= N; n++) s += an.at([n]).re * Math.cos((Math.PI * n * x) / p.L); return s; };
    expect(S(0.5, 3000)).toBeCloseTo(0.5, 2);
    expect(S(1.5, 3000)).toBeCloseTo(3, 2);
    expect(S(1, 3000)).toBeCloseTo(1.5, 2);
  });
});

describe('числа в 3D-моделях', () => {
  it('объёмы под поверхностями и вычеты контура', async () => {
    const { RS_FUNCS, riemann } = await import('../src/three/modelsIntegrals');
    for (const k of Object.keys(RS_FUNCS) as (keyof typeof RS_FUNCS)[]) expect(riemann(k, 400, 'mid')).toBeCloseTo(RS_FUNCS[k].exact, 4);
    const { CF } = await import('../src/three/modelsComplex');
    const { residueNum } = await import('../src/lib/numeric');
    for (const F of Object.values(CF)) for (const p of F.poles) {
      const r = residueNum(F.f, p.z, 0.05);
      expect(r.sub(p.res).abs()).toBeLessThan(1e-6);
    }
  });
});
