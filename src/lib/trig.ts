/** Точные тригонометрические интегралы и значения: углы — рациональные доли π. */
import { Ex, NotNice, Q, q } from './exact';

/** cos(θπ), sin(θπ) для θ со знаменателем 1, 2, 3, 4, 6. */
export function cosSinPi(theta: Q): [Ex, Ex] {
  // приводим к [0, 2)
  let t = theta.sub(new Q(Math.floor(theta.value() / 2) * 2));
  const d = t.d;
  if (![1, 2, 3, 4, 6].includes(d)) throw new NotNice(`угол ${theta}π`);
  const table: Record<string, [Ex, Ex]> = {
    '0': [Ex.of(1), Ex.of(0)],
    '1/6': [Ex.sqrt(3, q(1, 2)), Ex.of(q(1, 2))],
    '1/4': [Ex.sqrt(2, q(1, 2)), Ex.sqrt(2, q(1, 2))],
    '1/3': [Ex.of(q(1, 2)), Ex.sqrt(3, q(1, 2))],
    '1/2': [Ex.of(0), Ex.of(1)],
  };
  // сводим к первой четверти
  let sc = 1, ss = 1, swap = false;
  if (t.value() >= 1) { t = t.sub(1); sc = -1; ss = -1; }
  if (t.value() > 0.5) { t = new Q(1).sub(t); sc = -sc; }
  void swap;
  const base = table[t.toString()];
  if (!base) throw new NotNice(`угол ${theta}π`);
  return [base[0].scale(sc), base[1].scale(ss)];
}

/** ∫_0^{π/2} cos^m t · sin^n t dt. */
export function quarterInt(m: number, n: number): Ex {
  if (m >= 2) return quarterInt(m - 2, n).scale(q(m - 1, m + n));
  if (n >= 2) return quarterInt(m, n - 2).scale(q(n - 1, m + n));
  if (m === 0 && n === 0) return Ex.pi(q(1, 2));
  if (m === 1 && n === 1) return Ex.of(q(1, 2));
  return Ex.of(1);
}

/** ∫ по четверти [kπ/2, (k+1)π/2]. */
function quarterK(m: number, n: number, k: number): Ex {
  const kk = ((k % 4) + 4) % 4;
  if (kk === 0) return quarterInt(m, n);
  if (kk === 1) return quarterInt(n, m).scale((-1) ** m);
  if (kk === 2) return quarterInt(m, n).scale((-1) ** (m + n));
  return quarterInt(n, m).scale((-1) ** n);
}

/** Первообразные для m + n ≤ 2 в точке θπ. */
function antideriv(m: number, n: number, th: Q): Ex {
  const [c, s] = cosSinPi(th);
  const [c2, s2] = cosSinPi(th.mul(2));
  const t = Ex.pi(th);
  const key = `${m},${n}`;
  switch (key) {
    case '0,0': return t;
    case '1,0': return s;
    case '0,1': return c.neg();
    case '2,0': return t.scale(q(1, 2)).add(s2.scale(q(1, 4)));
    case '0,2': return t.scale(q(1, 2)).sub(s2.scale(q(1, 4)));
    case '1,1': return s.mul(s).scale(q(1, 2));
    default: void c2; throw new NotNice(`∫cos^${m} sin^${n}`);
  }
}

/** ∫_{απ}^{βπ} cos^m t sin^n t dt — точно. */
export function trigInt(m: number, n: number, alpha: Q, beta: Q): Ex {
  const a2 = alpha.mul(2), b2 = beta.mul(2);
  if (a2.isInt() && b2.isInt()) {
    let s = Ex.of(0);
    const lo = Math.min(a2.n, b2.n), hi = Math.max(a2.n, b2.n);
    for (let k = lo; k < hi; k++) s = s.add(quarterK(m, n, k));
    return beta.value() >= alpha.value() ? s : s.neg();
  }
  if (m + n <= 2) return antideriv(m, n, beta).sub(antideriv(m, n, alpha));
  throw new NotNice('trigInt');
}

/** TeX угла θπ: \frac{\pi}{4}, -\frac{\pi}{2}, 2\pi. */
export function angleTex(th: Q): string {
  if (th.isZero()) return '0';
  const neg = th.sign() < 0 ? '-' : '';
  const a = th.abs();
  const num = a.n === 1 ? '\\pi' : `${a.n}\\pi`;
  return a.d === 1 ? `${neg}${num}` : `${neg}\\frac{${num}}{${a.d}}`;
}
export function angleMath(th: Q): string {
  return `(${th.n}*pi/${th.d})`;
}
