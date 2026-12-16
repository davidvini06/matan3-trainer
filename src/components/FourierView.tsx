import { useMemo, useState } from 'react';
import { compile } from '../lib/expr';
import type { Figure, Pt } from '../lib/figures';
import type { FourierPlot } from '../lib/types';
import { FigureView } from './FigureView';
import { RichText } from './RichText';

type Seg = [number, number, number, number]; // (u, v, α, β): αx+β на (u, v)

/** Куски продолжения на одном периоде [−L, L). */
function baseSegments(p: FourierPlot): Seg[] {
  if (p.ext === 'none') return p.pieces;
  const mirrored: Seg[] = p.pieces.map(([u, v, a, b]) => (p.ext === 'even' ? [-v, -u, -a, b] : [-v, -u, a, -b]));
  return [...mirrored.reverse(), ...p.pieces];
}

function coefFn(expr: string): (n: number) => number {
  const c = compile(expr, ['n']);
  if (!c.ok) return () => 0;
  return (n) => c.at([n]).re;
}

/**
 * Интерактивный график ряда Фурье: периодическое продолжение f, частичная сумма S_N (ползунок N),
 * точки разрыва со значением суммы ряда по Дирихле. При больших N виден выброс Гиббса.
 */
export function FourierView({ plot }: { plot: FourierPlot }) {
  const [N, setN] = useState(5);
  const L = plot.L;
  const T = 2 * L;
  const segs = useMemo(() => baseSegments(plot), [plot]);
  const coefs = useMemo(() => {
    const an = coefFn(plot.an), bn = coefFn(plot.bn);
    return Array.from({ length: 201 }, (_, n) => (n === 0 ? [0, 0] : [an(n), bn(n)]));
  }, [plot]);

  const center = plot.ext === 'none' ? plot.start + L : 0;
  const x0 = center - 2 * L, x1 = center + 2 * L;

  const fig = useMemo<Figure>(() => {
    // продолжение f — отрезками по периодам
    const curves: Figure['curves'] = [];
    const lims: { x: number; l: number; r: number }[] = [];
    let ymin = Infinity, ymax = -Infinity;
    for (let k = -3; k <= 3; k++) {
      for (const [u, v, a, b] of segs) {
        const shift = k * T;
        const uu = u + shift, vv = v + shift;
        if (vv < x0 - 1e-9 || uu > x1 + 1e-9) continue;
        const cu = Math.max(uu, x0), cv = Math.min(vv, x1);
        const ya = a * (cu - shift) + b, yb = a * (cv - shift) + b;
        curves.push({ pts: [[cu, ya], [cv, yb]], color: 'muted', width: 3.5 });
        ymin = Math.min(ymin, ya, yb); ymax = Math.max(ymax, ya, yb);
        lims.push({ x: uu, l: NaN, r: a * u + b }, { x: vv, l: a * v + b, r: NaN });
      }
    }
    // точки стыка: среднее односторонних пределов
    const byX = new Map<string, { x: number; l: number; r: number }>();
    for (const e of lims) {
      const key = e.x.toFixed(6);
      const cur = byX.get(key) ?? { x: e.x, l: NaN, r: NaN };
      if (!Number.isNaN(e.l)) cur.l = e.l;
      if (!Number.isNaN(e.r)) cur.r = e.r;
      byX.set(key, cur);
    }
    const marks: Figure['marks'] = [];
    for (const { x, l, r } of byX.values()) {
      if (x < x0 - 1e-9 || x > x1 + 1e-9 || Number.isNaN(l) || Number.isNaN(r)) continue;
      if (Math.abs(l - r) > 1e-9) {
        marks.push({ x, y: l, hollow: true, color: 'muted' }, { x, y: r, hollow: true, color: 'muted' }, { x, y: (l + r) / 2, color: 'warn' });
      }
    }
    // частичная сумма
    const pts: Pt[] = [];
    const M = 900;
    for (let i = 0; i <= M; i++) {
      const x = x0 + ((x1 - x0) * i) / M;
      let s = plot.a0 / 2;
      for (let n = 1; n <= N; n++) {
        const w = (Math.PI * n * x) / L;
        s += coefs[n][0] * Math.cos(w) + coefs[n][1] * Math.sin(w);
      }
      pts.push([x, s]);
      ymin = Math.min(ymin, s); ymax = Math.max(ymax, s);
    }
    curves.push({ pts, color: 'accent', width: 2 });
    const pad = Math.max(0.5, (ymax - ymin) * 0.12);
    return {
      view: { xmin: x0, xmax: x1, ymin: Math.min(0, ymin) - pad, ymax: Math.max(0, ymax) + pad },
      curves,
      marks,
      caption: 'Серым — периодическое продолжение f, синим — частичная сумма S_N, жёлтые точки — сумма ряда в точках разрыва.',
    };
  }, [segs, coefs, N, plot, L, T, x0, x1]);

  return (
    <div className="fourier">
      <FigureView fig={fig} />
      <div className="slider-row">
        <label htmlFor="fourier-n">Число гармоник <b>N = {N}</b></label>
        <input id="fourier-n" type="range" min={1} max={200} value={N} onChange={(e) => setN(Number(e.target.value))} />
      </div>
      <RichText className="muted small" block text="Увеличивайте $N$: в точках непрерывности $S_N\to f$, в точках разрыва — к среднему значению. Около разрыва остаётся «горб» высотой около 9% скачка — явление Гиббса." />
    </div>
  );
}
