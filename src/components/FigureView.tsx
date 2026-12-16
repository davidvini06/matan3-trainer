import { useId } from 'react';
import type { Curve, Figure, Pt } from '../lib/figures';

const COLORS: Record<NonNullable<Curve['color']>, string> = {
  accent: 'var(--accent)',
  accent2: 'var(--accent-2)',
  ok: 'var(--ok)',
  bad: 'var(--bad)',
  warn: 'var(--warn)',
  muted: 'var(--muted)',
};

const W = 420;

/** «Красивый» шаг сетки. */
function niceStep(span: number): number {
  const raw = span / 8;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

function fmt(v: number): string {
  return Number(v.toFixed(6)).toString().replace('.', ',').replace('-', '−');
}

/** Точки вдоль кривой для стрелок (по длине дуги). */
function arrowSpots(pts: Pt[], count: number): { p: Pt; angle: number }[] {
  const seg: number[] = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = seg[seg.length - 1];
  if (total === 0) return [];
  const out: { p: Pt; angle: number }[] = [];
  for (let k = 0; k < count; k++) {
    const target = (total * (k + 0.5)) / count;
    let i = seg.findIndex((s) => s >= target);
    if (i <= 0) i = 1;
    const a = pts[i - 1], b = pts[i];
    const t = (target - seg[i - 1]) / Math.max(1e-12, seg[i] - seg[i - 1]);
    out.push({ p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) });
  }
  return out;
}

/** SVG-рисунок: области, кривые со стрелками направления обхода, точки, оси с делениями. */
export function FigureView({ fig }: { fig: Figure }) {
  const uid = useId().replace(/:/g, '');
  const { xmin, xmax, ymin, ymax } = fig.view;
  const H = Math.max(160, Math.min(520, (W * (ymax - ymin)) / (xmax - xmin)));
  const sx = (x: number) => ((x - xmin) / (xmax - xmin)) * W;
  const sy = (y: number) => H - ((y - ymin) / (ymax - ymin)) * H;
  const path = (pts: Pt[]) => pts.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join('');
  const stepX = niceStep(xmax - xmin), stepY = niceStep(ymax - ymin);
  const ticksX: number[] = [], ticksY: number[] = [];
  for (let v = Math.ceil(xmin / stepX) * stepX; v <= xmax; v += stepX) if (Math.abs(v) > 1e-9) ticksX.push(v);
  for (let v = Math.ceil(ymin / stepY) * stepY; v <= ymax; v += stepY) if (Math.abs(v) > 1e-9) ticksY.push(v);
  const ax0 = Math.min(Math.max(sy(0), 0), H), ay0 = Math.min(Math.max(sx(0), 0), W);
  const [lx, ly] = fig.axes ?? ['x', 'y'];

  return (
    <figure className="figure">
      <svg viewBox={`-14 -14 ${W + 28} ${H + 28}`} role="img" aria-label={fig.caption ?? 'Рисунок'}>
        <defs>
          <marker id={`ah${uid}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
          </marker>
        </defs>
        {/* сетка */}
        {ticksX.map((v) => <line key={`gx${v}`} x1={sx(v)} x2={sx(v)} y1={0} y2={H} className="grid-line" />)}
        {ticksY.map((v) => <line key={`gy${v}`} x1={0} x2={W} y1={sy(v)} y2={sy(v)} className="grid-line" />)}
        {/* области */}
        {fig.fills?.map((f, i) => (
          <path key={`f${i}`} d={f.rings.map((r) => `${path(r)}Z`).join('')} fill={COLORS[f.color ?? 'accent']} fillOpacity={f.opacity ?? 0.18} fillRule="evenodd" stroke="none" />
        ))}
        {/* оси */}
        <line x1={0} x2={W} y1={ax0} y2={ax0} className="axis" markerEnd={`url(#ah${uid})`} />
        <line x1={ay0} x2={ay0} y1={H} y2={0} className="axis" markerEnd={`url(#ah${uid})`} />
        <text x={W - 4} y={ax0 - 6} className="axis-label" textAnchor="end">{lx}</text>
        <text x={ay0 + 6} y={10} className="axis-label">{ly}</text>
        {ticksX.map((v) => <text key={`tx${v}`} x={sx(v)} y={Math.min(H - 2, ax0 + 13)} className="tick" textAnchor="middle">{fmt(v)}</text>)}
        {ticksY.map((v) => <text key={`ty${v}`} x={Math.max(2, ay0 - 4)} y={sy(v) + 4} className="tick" textAnchor="end">{fmt(v)}</text>)}
        {/* кривые */}
        {fig.curves.map((c, i) => {
          const color = COLORS[c.color ?? 'accent'];
          const spots = c.arrows ? arrowSpots(c.pts, c.pts.length > 60 ? 3 : 1) : [];
          const mid = c.labelAt ?? c.pts[Math.floor(c.pts.length / 2)];
          return (
            <g key={`c${i}`}>
              <path d={path(c.pts)} fill="none" stroke={color} strokeWidth={c.width ?? 2.2} strokeDasharray={c.dashed ? '6 5' : undefined} strokeLinejoin="round" />
              {spots.map((s, k) => (
                <path key={k} d="M-7,-5 L4,0 L-7,5 z" fill={color} transform={`translate(${sx(s.p[0])},${sy(s.p[1])}) rotate(${(-s.angle * 180) / Math.PI})`} />
              ))}
              {c.label && mid && <text x={sx(mid[0]) + 6} y={sy(mid[1]) - 6} className="curve-label" fill={color}>{c.label}</text>}
            </g>
          );
        })}
        {fig.marks?.map((m, i) => (
          <g key={`m${i}`}>
            <circle cx={sx(m.x)} cy={sy(m.y)} r={4} fill={m.hollow ? 'var(--bg)' : COLORS[m.color ?? 'bad']} stroke={COLORS[m.color ?? 'bad']} strokeWidth={2} />
            {m.label && <text x={sx(m.x) + 7} y={sy(m.y) - 7} className="mark-label">{m.label}</text>}
          </g>
        ))}
      </svg>
      {fig.caption && <figcaption className="muted small">{fig.caption}</figcaption>}
    </figure>
  );
}
