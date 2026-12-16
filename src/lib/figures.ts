/** Описание рисунков (сериализуемое): кривые и области заранее разбиты на точки, SVG рисует компонент Figure. */

export type Pt = [number, number];

export interface Curve {
  pts: Pt[];
  label?: string;
  /** Где поставить подпись (по умолчанию — середина кривой). */
  labelAt?: Pt;
  dashed?: boolean;
  /** Стрелки направления обхода вдоль кривой. */
  arrows?: boolean;
  color?: 'accent' | 'accent2' | 'ok' | 'bad' | 'warn' | 'muted';
  width?: number;
}

export interface Mark { x: number; y: number; label?: string; hollow?: boolean; color?: Curve['color'] }

export interface Figure {
  view: { xmin: number; xmax: number; ymin: number; ymax: number };
  /** Подписи осей: x/y или Re/Im. */
  axes?: [string, string];
  /** Залитые области: набор контуров (правило even-odd — для колец). */
  fills?: { rings: Pt[][]; color?: Curve['color']; opacity?: number }[];
  curves: Curve[];
  marks?: Mark[];
  caption?: string;
}

export function sample(f: (x: number) => number, a: number, b: number, n = 80): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, f(x)] as Pt;
  });
}

export function param(fx: (t: number) => number, fy: (t: number) => number, a: number, b: number, n = 120): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n;
    return [fx(t), fy(t)] as Pt;
  });
}

export function circlePts(cx: number, cy: number, r: number, a = 0, b = 2 * Math.PI, n = 120): Pt[] {
  return param((t) => cx + r * Math.cos(t), (t) => cy + r * Math.sin(t), a, b, n);
}

/** Контур области a ≤ t ≤ b, lo(t) ≤ s ≤ hi(t) (outer — какая переменная внешняя). */
export function regionPolygon(a: number, b: number, lo: (t: number) => number, hi: (t: number) => number, outer: 'x' | 'y' = 'x', n = 120): Pt[] {
  const top = sample(hi, a, b, n);
  const bot = sample(lo, a, b, n).reverse();
  const pts = [...top, ...bot];
  return outer === 'x' ? pts : pts.map(([t, s]) => [s, t] as Pt);
}

/** Поле зрения с запасом вокруг точек. */
export function fitView(pts: Pt[], pad = 0.15, square = true): Figure['view'] {
  let xmin = Math.min(...pts.map((p) => p[0])), xmax = Math.max(...pts.map((p) => p[0]));
  let ymin = Math.min(...pts.map((p) => p[1])), ymax = Math.max(...pts.map((p) => p[1]));
  xmin = Math.min(xmin, 0); ymin = Math.min(ymin, 0); xmax = Math.max(xmax, 0); ymax = Math.max(ymax, 0);
  const dx = (xmax - xmin) || 1, dy = (ymax - ymin) || 1;
  let v = { xmin: xmin - pad * dx, xmax: xmax + pad * dx, ymin: ymin - pad * dy, ymax: ymax + pad * dy };
  if (square) {
    const w = v.xmax - v.xmin, h = v.ymax - v.ymin;
    if (w > h) { const c = (v.ymin + v.ymax) / 2; v = { ...v, ymin: c - w / 2, ymax: c + w / 2 }; }
    else { const c = (v.xmin + v.xmax) / 2; v = { ...v, xmin: c - h / 2, xmax: c + h / 2 }; }
  }
  return v;
}
