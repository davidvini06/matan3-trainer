/** 3D-модели к билетам 1–7: двойной интеграл как объём, полярное разбиение, тело между поверхностями, КРИ-1, работа, Грин, потенциал. */
import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { integrate } from '../lib/numeric';
import { RichText } from '../components/RichText';
import { ball, circle, Columns, Curtain, floorRegion, heightColor, type P3, Surface, Tube } from './kit';
import { fmt, Readout, SimFrame, Slider, Toggle, useLatest } from './SimFrame';
import { Arrow, COLORS, makeAxes, v3, type Stage } from './stage';

const Note = ({ text }: { text: string }) => <RichText className="sim-note" block text={text} />;

/** Перестройка сцены, когда меняются параметры (сравниваем по JSON). */
function onChange<T>(ref: { current: T }, rebuild: (p: T) => void) {
  let last = '';
  return () => {
    const key = JSON.stringify(ref.current);
    if (key !== last) { last = key; rebuild(ref.current); }
  };
}

// ---------- 1. Интегральные суммы как объём ----------

export const RS_FUNCS = {
  plane: { label: '3 − x/2 − y/2', f: (x: number, y: number) => 3 - x / 2 - y / 2, exact: 8 },
  dome: { label: '4 − x² − y²/2', f: (x: number, y: number) => 4 - x * x - (y * y) / 2, exact: 8 },
  wave: { label: '1,5 + sin x·cos 2y', f: (x: number, y: number) => 1.5 + Math.sin(x) * Math.cos(2 * y), exact: 6 + ((1 - Math.cos(2)) * Math.sin(4)) / 2 },
} as const;
type RSKey = keyof typeof RS_FUNCS;

export function riemann(key: RSKey, n: number, at: 'mid' | 'corner'): number {
  const { f } = RS_FUNCS[key];
  const h = 2 / n;
  let s = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i + (at === 'mid' ? 0.5 : 0)) * h, y = (j + (at === 'mid' ? 0.5 : 0)) * h;
    s += f(x, y) * h * h;
  }
  return s;
}

export function RiemannVolumeModel() {
  const [fn, setFn] = useState<RSKey>('dome');
  const [n, setN] = useState(6);
  const [at, setAt] = useState<'mid' | 'corner'>('mid');
  const [surf, setSurf] = useState(true);
  const p = useLatest({ fn, n, at, surf });
  const sum = riemann(fn, n, at);
  const exact = RS_FUNCS[fn].exact;

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(3));
    st.scene.add(floorRegion(COLORS.accent, [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], 0.3));
    const surface = new Surface(40, 40, { opacity: 0.55 });
    const cols = new Columns(0.85);
    st.scene.add(surface, cols);
    const rebuild = onChange(p, ({ fn, n, at, surf }) => {
      const { f } = RS_FUNCS[fn];
      surface.set((u, v) => [2 * u, 2 * v, f(2 * u, 2 * v)], (q) => heightColor(q[2] / 4.5).offsetHSL(0, 0, 0.1));
      surface.visible = surf;
      const h = 2 / n;
      const list = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x0 = i * h, y0 = j * h;
        const z = f(x0 + (at === 'mid' ? h / 2 : 0), y0 + (at === 'mid' ? h / 2 : 0));
        list.push({ base: [[x0, y0], [x0 + h, y0], [x0 + h, y0 + h], [x0, y0 + h]] as [number, number][], h: z, color: heightColor(z / 4.5) });
      }
      cols.set(list);
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Двойной интеграл — объём под поверхностью"
      stage={{ cameraPosition: [-2.2, 5.2, 6.4], target: [1, 1.1, -1] }}
      setup={setup}
      controls={<>
        <Toggle value={fn} onChange={(v) => setFn(v as RSKey)} options={Object.entries(RS_FUNCS).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Slider label="Разбиение n × n" value={n} min={1} max={30} step={1} onChange={setN} format={(v) => `${v} × ${v}`} />
        <Toggle value={at} onChange={(v) => setAt(v as 'mid' | 'corner')} options={[{ value: 'mid', label: 'точки — центры' }, { value: 'corner', label: 'углы' }]} />
        <Toggle value={surf ? 'on' : 'off'} onChange={(v) => setSurf(v === 'on')} options={[{ value: 'on', label: 'поверхность' }, { value: 'off', label: 'только столбики' }]} />
      </>}
      readouts={<>
        <Readout label="Сумма Σ f(ξ,η)ΔS" value={fmt(sum, 5)} />
        <Readout label="∬ f dS" value={fmt(exact, 5)} />
        <Readout label="Погрешность" value={fmt(Math.abs(sum - exact), 2)} />
      </>}
      below={<Note text={'Каждый столбик — слагаемое интегральной суммы $f(\\xi_i,\\eta_i)\\Delta S_i$: основание — клетка разбиения квадрата $[0;2]^2$, высота — значение функции. При измельчении сумма объёмов стремится к объёму под поверхностью: $\\iint_D f\\,dS$. Если $f$ — плотность пластинки, тот же интеграл — её масса.'} />}
    />
  );
}

// ---------- 2. Полярное разбиение ----------

export function PolarCellsModel() {
  const [R, setR] = useState(1.8);
  const [nr, setNr] = useState(5);
  const [nphi, setNphi] = useState(12);
  const p = useLatest({ R, nr, nphi });
  const f = (r: number) => 3 * Math.exp(-r * r);
  const dr = R / nr, dphi = (2 * Math.PI) / nphi;
  let sum = 0;
  for (let i = 0; i < nr; i++) sum += f((i + 0.5) * dr) * (i + 0.5) * dr * dr * dphi * nphi;
  const exact = 3 * Math.PI * (1 - Math.exp(-R * R));

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.6));
    const surface = new Surface(30, 60, { opacity: 0.45 });
    const cols = new Columns(0.85);
    st.scene.add(surface, cols);
    const rebuild = onChange(p, ({ R, nr, nphi }) => {
      surface.set((u, v) => { const r = u * R, t = v * 2 * Math.PI; return [r * Math.cos(t), r * Math.sin(t), f(r)]; }, () => new THREE.Color(0x8fb8ff));
      const dr = R / nr, dphi = (2 * Math.PI) / nphi, maxArea = (nr - 0.5) * dr * dr * dphi;
      const list = [];
      for (let i = 0; i < nr; i++) for (let j = 0; j < nphi; j++) {
        const r1 = i * dr, r2 = r1 + dr, a1 = j * dphi, a2 = a1 + dphi;
        const area = (i + 0.5) * dr * dr * dphi;
        const pt = (r: number, a: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
        list.push({ base: [pt(r1, a1), pt(r2, a1), pt(r2, a2), pt(r1, a2)], h: f((i + 0.5) * dr), color: heightColor(area / maxArea) });
      }
      cols.set(list);
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Полярные координаты: клетка площади r·Δr·Δφ"
      stage={{ cameraPosition: [4.5, 4.5, 4.5], target: [0, 1, 0] }}
      setup={setup}
      controls={<>
        <Slider label="Радиус круга R" value={R} min={0.5} max={2.4} step={0.1} onChange={setR} />
        <Slider label="Колец по r" value={nr} min={1} max={16} step={1} onChange={setNr} />
        <Slider label="Секторов по φ" value={nphi} min={4} max={48} step={1} onChange={setNphi} />
      </>}
      readouts={<>
        <Readout label="Σ f·r·Δr·Δφ" value={fmt(sum, 5)} />
        <Readout label="∬ 3e^{−(x²+y²)} = 3π(1−e^{−R²})" value={fmt(exact, 5)} />
        <Readout label="Клетка у центра / у края" value={`${fmt(0.5 * dr * dr * dphi, 2)} / ${fmt((nr - 0.5) * dr * dr * dphi, 2)}`} />
      </>}
      below={<Note text={'Круг разбит на «кольцевые секторы». Цвет столбика — площадь его основания: у края клетки крупнее, у центра мельче. Площадь клетки $\\approx r\\,\\Delta r\\,\\Delta\\varphi$ — отсюда множитель $r$ (якобиан) в $\\iint f\\,dx\\,dy=\\iint f\\,r\\,dr\\,d\\varphi$.'} />}
    />
  );
}

// ---------- 3. Тело между параболоидом и плоскостью ----------

export function BodyVolumeModel() {
  const [h, setH] = useState(3);
  const [rr, setRr] = useState(0.5);
  const r = Math.min(rr, Math.sqrt(h) * 0.98);
  const p = useLatest({ h, r });

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(3));
    const para = new Surface(30, 64, { opacity: 0.55 });
    const cap = new Surface(12, 64, { opacity: 0.4 });
    const shell = new Surface(16, 64, { opacity: 0.85, wire: false });
    const disk = new Surface(10, 64, { opacity: 0.35, wire: false });
    st.scene.add(para, cap, shell, disk);
    const rebuild = onChange(p, ({ h, r }) => {
      const R = Math.sqrt(h);
      para.set((u, v) => { const s = u * R, t = v * 2 * Math.PI; return [s * Math.cos(t), s * Math.sin(t), s * s]; }, (q) => heightColor(q[2] / 4.5));
      cap.set((u, v) => { const s = u * R, t = v * 2 * Math.PI; return [s * Math.cos(t), s * Math.sin(t), h]; }, () => new THREE.Color(0xb7a6ff));
      shell.set((u, v) => { const z = r * r + u * (h - r * r), t = v * 2 * Math.PI; return [r * Math.cos(t), r * Math.sin(t), z]; }, () => new THREE.Color(0xf5b942));
      disk.set((u, v) => { const s = u * R, t = v * 2 * Math.PI; return [s * Math.cos(t), s * Math.sin(t), 0]; }, () => new THREE.Color(0x6ea8fe));
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Объём тела между z = x² + y² и z = h"
      stage={{ cameraPosition: [5, 4, 5], target: [0, 1.4, 0] }}
      setup={setup}
      controls={<>
        <Slider label="Высота плоскости h" value={h} min={0.5} max={4} step={0.1} onChange={setH} />
        <Slider label="Радиус «трубки» r" value={rr} min={0.05} max={2} step={0.05} onChange={setRr} />
      </>}
      readouts={<>
        <Readout label="Проекция: круг радиуса √h" value={fmt(Math.sqrt(h), 4)} />
        <Readout label="V = ∬(h − x² − y²) = πh²/2" value={fmt((Math.PI * h * h) / 2, 5)} />
        <Readout label="Высота трубки h − r²" value={fmt(h - r * r, 3)} />
      </>}
      below={<Note text={'Синий круг внизу — проекция $D$ тела на плоскость $Oxy$: её граница — линия пересечения поверхностей $x^2+y^2=h$. Объём $V=\\iint_D(h-x^2-y^2)\\,dx\\,dy$. В полярных координатах тело собирается из тонких цилиндрических трубок (жёлтая): радиус $r$, высота $h-r^2$, объём $2\\pi r(h-r^2)\\,dr$ — это и есть $\\int_0^{2\\pi}d\\varphi\\int_0^{\\sqrt h}(h-r^2)\\,r\\,dr=\\frac{\\pi h^2}{2}$.'} />}
    />
  );
}

// ---------- 4. КРИ-1: занавеска над кривой ----------

type Path = { label: string; r: (t: number) => [number, number]; t0: number; t1: number; closed?: boolean };
const KRI1_PATHS: Record<string, Path> = {
  arc: { label: 'дуга окружности', r: (t) => [2 * Math.cos(t), 2 * Math.sin(t)], t0: 0, t1: Math.PI / 2 },
  parab: { label: 'парабола y = x²/2', r: (t) => [t, (t * t) / 2], t0: 0, t1: 2 },
  seg: { label: 'отрезок', r: (t) => [2 * t, t], t0: 0, t1: 1 },
};

function sampleLength(path: Path, f: (x: number, y: number) => number) {
  const d = (t: number) => { const e = 1e-5; const a = path.r(t - e), b = path.r(t + e); return Math.hypot(b[0] - a[0], b[1] - a[1]) / (2 * e); };
  const L = integrate(d, path.t0, path.t1, 8);
  const I = integrate((t) => { const [x, y] = path.r(t); return f(x, y) * d(t); }, path.t0, path.t1, 8);
  return { L, I };
}

export function CurtainModel() {
  const [path, setPath] = useState('arc');
  const p = useLatest({ path });
  const f = (x: number, y: number) => 1 + (x * y) / 2;
  const { L, I } = useMemo(() => sampleLength(KRI1_PATHS[path], f), [path]);

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.8));
    const surf = new Surface(30, 30, { opacity: 0.25 });
    surf.set((u, v) => [2.4 * u, 2.4 * v, f(2.4 * u, 2.4 * v)], () => new THREE.Color(0x8f7cff));
    const curtain = new Curtain(0.7);
    const base = new Tube(COLORS.accent, 0.035);
    const top = new Tube(COLORS.yellow, 0.025);
    st.scene.add(surf, curtain, base, top);
    const rebuild = onChange(p, ({ path }) => {
      const P = KRI1_PATHS[path];
      const pts = Array.from({ length: 120 }, (_, i) => P.r(P.t0 + ((P.t1 - P.t0) * i) / 119));
      curtain.set(pts.map(([x, y]) => ({ x, y, z0: 0, z1: f(x, y), color: heightColor(f(x, y) / 3) })));
      base.setPoints(pts.map(([x, y]) => [x, y, 0] as P3));
      top.setPoints(pts.map(([x, y]) => [x, y, f(x, y)] as P3));
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="КРИ 1-го рода — площадь «занавески» над кривой"
      stage={{ cameraPosition: [5, 4, 5], target: [1, 1, -1] }}
      setup={setup}
      controls={<Toggle value={path} onChange={setPath} options={Object.entries(KRI1_PATHS).map(([k, o]) => ({ value: k, label: o.label }))} />}
      readouts={<>
        <Readout label="Длина кривой ∫dl" value={fmt(L, 5)} />
        <Readout label="∫ f dl, f = 1 + xy/2" value={fmt(I, 5)} />
      </>}
      below={<Note text={'Над каждой точкой кривой поднимаем отрезок высотой $f(x,y)$ — получается занавеска. Её площадь и есть $\\int_L f\\,dl$: кусочек длины $dl$ даёт полоску площади $f\\,dl$. Если $f$ — линейная плотность проволоки, это масса. Направление обхода не важно: площадь занавески от него не зависит.'} />}
    />
  );
}

// ---------- 5. КРИ-2: работа поля ----------

type Field = { label: string; F: (x: number, y: number) => [number, number] };
const FIELDS: Record<string, Field> = {
  rot: { label: 'F = (−y, x)', F: (x, y) => [-y, x] },
  rad: { label: 'F = (x, y)', F: (x, y) => [x, y] },
  shear: { label: 'F = (y, 0)', F: (_x, y) => [y, 0] },
};
const WORK_PATHS: Record<string, Path> = {
  circle: { label: 'окружность', r: (t) => [1.5 * Math.cos(t), 1.5 * Math.sin(t)], t0: 0, t1: 2 * Math.PI, closed: true },
  seg: { label: 'отрезок', r: (t) => [-1.5 + 3 * t, -1 + 2 * t], t0: 0, t1: 1 },
  parab: { label: 'парабола', r: (t) => [t, (t * t) / 2 - 1], t0: -1.6, t1: 1.6 },
};

function workAlong(field: Field, path: Path, reverse: boolean, upto = 1): number {
  const dr = (t: number) => { const e = 1e-5; const a = path.r(t - e), b = path.r(t + e); return [(b[0] - a[0]) / (2 * e), (b[1] - a[1]) / (2 * e)]; };
  const tEnd = path.t0 + (path.t1 - path.t0) * upto;
  const w = integrate((t) => { const [x, y] = path.r(t); const [P, Q] = field.F(x, y); const [dx, dy] = dr(t); return P * dx + Q * dy; }, path.t0, tEnd, 8);
  return reverse ? -w : w;
}

export function WorkModel() {
  const [field, setField] = useState('rot');
  const [path, setPath] = useState('circle');
  const [reverse, setReverse] = useState(false);
  const p = useLatest({ field, path, reverse });
  const W = workAlong(FIELDS[field], WORK_PATHS[path], reverse);

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.4));
    const arrows: { a: Arrow; x: number; y: number }[] = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const a = new Arrow(0x5b6884, 0.012);
      a.position.copy(v3([i * 0.8, j * 0.8, 0]));
      arrows.push({ a, x: i * 0.8, y: j * 0.8 });
      st.scene.add(a);
    }
    const tube = new Tube(COLORS.accent, 0.03);
    const fence = new Curtain(0.6);
    const bead = ball(COLORS.yellow, 0.08);
    const force = new Arrow(COLORS.red, 0.022);
    const tangent = new Arrow(COLORS.green, 0.018);
    st.scene.add(tube, fence, bead, force, tangent);
    let s = 0;
    const rebuild = onChange(p, ({ field, path, reverse }) => {
      const F = FIELDS[field].F, P = WORK_PATHS[path];
      for (const { a, x, y } of arrows) { const [fx, fy] = F(x, y); a.setVector(v3([fx * 0.35, fy * 0.35, 0])); }
      const pts = Array.from({ length: 160 }, (_, i) => P.r(P.t0 + ((P.t1 - P.t0) * i) / 159));
      tube.setPoints(pts.map(([x, y]) => [x, y, 0] as P3), P.closed);
      fence.set(pts.map(([x, y], i) => {
        const k = Math.min(i, pts.length - 2), sgn = reverse ? -1 : 1;
        const tx = (pts[k + 1][0] - pts[k][0]) * sgn, ty = (pts[k + 1][1] - pts[k][1]) * sgn, n = Math.hypot(tx, ty) || 1;
        const [fx, fy] = F(x, y);
        const ft = (fx * tx + fy * ty) / n;
        return { x, y, z0: 0, z1: ft * 0.6, color: new THREE.Color(ft >= 0 ? COLORS.green : COLORS.red) };
      }));
      s = 0;
    });
    return {
      frame: (dt: number) => {
        rebuild();
        const { field, path, reverse } = p.current;
        const F = FIELDS[field].F, P = WORK_PATHS[path];
        s = (s + dt * 0.12) % 1;
        const u = reverse ? 1 - s : s;
        const t = P.t0 + (P.t1 - P.t0) * u;
        const [x, y] = P.r(t);
        const e = 1e-3 * (reverse ? -1 : 1);
        const [x2, y2] = P.r(t + e * (P.t1 - P.t0));
        const tl = Math.hypot(x2 - x, y2 - y) || 1;
        bead.position.copy(v3([x, y, 0]));
        const [fx, fy] = F(x, y);
        force.position.copy(bead.position); force.setVector(v3([fx * 0.4, fy * 0.4, 0]));
        tangent.position.copy(bead.position); tangent.setVector(v3([((x2 - x) / tl) * 0.5, ((y2 - y) / tl) * 0.5, 0]));
      },
    };
  };

  return (
    <SimFrame
      title="КРИ 2-го рода — работа силы вдоль пути"
      animated
      stage={{ cameraPosition: [3.5, 5, 5], target: [0, 0, 0] }}
      setup={setup}
      controls={<>
        <Toggle value={field} onChange={setField} options={Object.entries(FIELDS).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Toggle value={path} onChange={setPath} options={Object.entries(WORK_PATHS).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Toggle value={reverse ? 'r' : 'f'} onChange={(v) => setReverse(v === 'r')} options={[{ value: 'f', label: 'прямой обход' }, { value: 'r', label: 'обратный' }]} />
      </>}
      readouts={<>
        <Readout label="Работа A = ∫P dx + Q dy" value={fmt(W, 5)} />
      </>}
      below={<Note text={'Красная стрелка — сила $\\vec F$ в точке, зелёная — направление движения. Над путём стоит «забор» высотой $\\vec F\\cdot\\vec\\tau$ (проекция силы на касательную): зелёный — сила помогает, красный — мешает. Площадь забора со знаком — работа $\\int_L P\\,dx+Q\\,dy$. Смените обход — забор перевернётся, работа сменит знак.'} />}
    />
  );
}

// ---------- 6. Формула Грина ----------

const GREEN_FIELDS: Record<string, { label: string; F: (x: number, y: number) => [number, number]; curl: (x: number, y: number) => number }> = {
  rot: { label: '(−y, x)', F: (x, y) => [-y, x], curl: () => 2 },
  cubic: { label: '(−y³, x³)', F: (x, y) => [-(y ** 3), x ** 3], curl: (x, y) => 3 * x * x + 3 * y * y },
  tilt: { label: '(−y², x)', F: (_x, y) => [-(y * y), _x], curl: (_x, y) => 1 + 2 * y },
};

export function GreenModel() {
  const [field, setField] = useState('tilt');
  const [R, setR] = useState(1.3);
  const p = useLatest({ field, R });
  const G = GREEN_FIELDS[field];
  const circ = integrate((t) => { const x = R * Math.cos(t), y = R * Math.sin(t); const [P, Q] = G.F(x, y); return P * -R * Math.sin(t) + Q * R * Math.cos(t); }, 0, 2 * Math.PI, 8);
  const dbl = integrate((r) => integrate((t) => G.curl(r * Math.cos(t), r * Math.sin(t)) * r, 0, 2 * Math.PI, 4), 0, R, 4);

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.4));
    const surf = new Surface(24, 64, { opacity: 0.6 });
    const fence = new Curtain(0.5);
    const rim = new Tube(COLORS.accent, 0.03);
    st.scene.add(surf, fence, rim);
    // вертушки: крестики, крутятся со скоростью rot/2
    const wheels: { g: THREE.Group; x: number; y: number }[] = [];
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0xe6eaf2, emissive: 0x445, roughness: 0.5 });
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const g = new THREE.Group();
      for (let k = 0; k < 2; k++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.04), wheelMat);
        blade.rotation.y = (k * Math.PI) / 2;
        g.add(blade);
      }
      g.position.copy(v3([i * 0.45, j * 0.45, 0.02]));
      wheels.push({ g, x: i * 0.45, y: j * 0.45 });
      st.scene.add(g);
    }
    const rebuild = onChange(p, ({ field, R }) => {
      const G = GREEN_FIELDS[field];
      surf.set((u, v) => { const r = u * R, t = v * 2 * Math.PI; const x = r * Math.cos(t), y = r * Math.sin(t); return [x, y, G.curl(x, y) * 0.3]; }, (q) => new THREE.Color(q[2] >= 0 ? 0x3ecf8e : 0xff6b6b).lerp(new THREE.Color(0xffffff), 0.15));
      const pts = circle(0, 0, R, 160);
      rim.setPoints(pts.map(([x, y]) => [x, y, 0] as P3), true);
      fence.set(pts.map(([x, y]) => { const [P, Q] = G.F(x, y); const ft = (P * -y + Q * x) / R; return { x, y, z0: 0, z1: ft * 0.3, color: new THREE.Color(ft >= 0 ? 0x6ea8fe : 0xff9f5a) }; }));
      for (const w of wheels) w.g.visible = Math.hypot(w.x, w.y) < R - 0.1;
    });
    return {
      frame: (dt: number) => {
        rebuild();
        const G = GREEN_FIELDS[p.current.field];
        for (const w of wheels) if (w.g.visible) w.g.rotation.y += (G.curl(w.x, w.y) / 2) * dt;
      },
    };
  };

  return (
    <SimFrame
      title="Формула Грина: циркуляция = сумма вихрей внутри"
      animated
      stage={{ cameraPosition: [3.5, 4, 4.5], target: [0, 0.2, 0] }}
      setup={setup}
      controls={<>
        <Toggle value={field} onChange={setField} options={Object.entries(GREEN_FIELDS).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Slider label="Радиус круга R" value={R} min={0.4} max={1.8} step={0.05} onChange={setR} />
      </>}
      readouts={<>
        <Readout label="∮ P dx + Q dy (по границе)" value={fmt(circ, 5)} />
        <Readout label="∬ (Qx − Py) dx dy" value={fmt(dbl, 5)} />
      </>}
      below={<Note text={'Поверхность над кругом — плотность вихря $Q_x-P_y$ (зелёная — против часовой, красная — по часовой). Вертушки в узлах крутятся с угловой скоростью $\\frac12(Q_x-P_y)$. Синий «забор» по границе — $\\vec F\\cdot\\vec\\tau$. Формула Грина: площадь забора (циркуляция по границе) равна объёму под поверхностью вихрей — внутренние вращения соседних клеток гасятся, остаётся только граница.'} />}
    />
  );
}

// ---------- 7. Потенциал ----------

export function PotentialModel() {
  const [kind, setKind] = useState<'grad' | 'vortex'>('grad');
  const p = useLatest({ kind });
  const U = (x: number, y: number) => (x * x - y * y) / 4 + (x * y) / 3;
  const A: [number, number] = [-1.5, 1.2], B: [number, number] = [1.6, 1.0];
  const gradU = (x: number, y: number): [number, number] => [x / 2 + y / 3, -y / 2 + x / 3];
  const straightP = (t: number): [number, number] => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
  const curvedP = (t: number): [number, number] => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 2.2 * Math.sin(Math.PI * t)];
  const lineInt = (r: (t: number) => [number, number]) => integrate((t) => { const e = 1e-5; const a = r(t - e), b = r(t + e); const [x, y] = r(t); const [P, Q] = gradU(x, y); return (P * (b[0] - a[0]) + Q * (b[1] - a[1])) / (2 * e); }, 0, 1, 8);

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.4));
    const surf = new Surface(60, 60, { opacity: 0.75 });
    const path1 = new Tube(COLORS.yellow, 0.035);
    const path2 = new Tube(COLORS.red, 0.035);
    const floor1 = new Tube(0x8d98b3, 0.015);
    const floor2 = new Tube(0x8d98b3, 0.015);
    const a = ball(COLORS.green), b = ball(COLORS.green);
    st.scene.add(surf, path1, path2, floor1, floor2, a, b);
    const rebuild = onChange(p, ({ kind }) => {
      if (kind === 'grad') {
        surf.set((u, v) => { const x = -2 + 4 * u, y = -2 + 4 * v; return [x, y, U(x, y)]; }, (q) => heightColor((q[2] + 1.5) / 3));
        const straight = Array.from({ length: 60 }, (_, i) => straightP(i / 59));
        const curved = Array.from({ length: 80 }, (_, i) => curvedP(i / 79));
        path1.setPoints(straight.map(([x, y]) => [x, y, U(x, y) + 0.02] as P3));
        path2.setPoints(curved.map(([x, y]) => [x, y, U(x, y) + 0.02] as P3));
        floor1.setPoints(straight.map(([x, y]) => [x, y, -1.6] as P3));
        floor2.setPoints(curved.map(([x, y]) => [x, y, -1.6] as P3));
        a.visible = b.visible = true;
        a.position.copy(v3([A[0], A[1], U(...A)])); b.position.copy(v3([B[0], B[1], U(...B)]));
      } else {
        // «потенциал» вихря (−y, x)/(x²+y²) — угол θ: винтовая поверхность, на каждом обороте поднимаемся на 2π
        const k = 0.25;
        surf.set((u, v) => { const r = 0.3 + 1.7 * u, t = -Math.PI + 4 * Math.PI * v; return [r * Math.cos(t), r * Math.sin(t), k * t]; }, (_q, _u, v) => heightColor(v));
        const helix = Array.from({ length: 200 }, (_, i) => { const t = -Math.PI + (2 * Math.PI * i) / 199; return [1.2 * Math.cos(t), 1.2 * Math.sin(t), k * t + 0.03] as P3; });
        path1.setPoints(helix);
        path2.setPoints([]);
        floor1.setPoints(circle(0, 0, 1.2, 120).map(([x, y]) => [x, y, -1.6] as P3));
        floor2.setPoints([]);
        a.position.copy(v3(helix[0])); b.position.copy(v3(helix[helix.length - 1]));
      }
    });
    return { frame: rebuild };
  };

  const I = kind === 'grad' ? U(...B) - U(...A) : 2 * Math.PI;
  const I1 = useMemo(() => lineInt(straightP), []); // eslint-disable-line react-hooks/exhaustive-deps
  const I2 = useMemo(() => lineInt(curvedP), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SimFrame
      title="Потенциал: интеграл = разность высот"
      stage={{ cameraPosition: [4, 4, 5], target: [0, 0, 0] }}
      setup={setup}
      controls={<Toggle value={kind} onChange={(v) => setKind(v as 'grad' | 'vortex')} options={[{ value: 'grad', label: 'потенциальное поле' }, { value: 'vortex', label: 'вихрь (−y, x)/(x²+y²)' }]} />}
      readouts={kind === 'grad' ? <>
        <Readout label="По прямой (жёлтый)" value={fmt(I1, 5)} />
        <Readout label="По дуге (красный)" value={fmt(I2, 5)} />
        <Readout label="U(B) − U(A)" value={fmt(I, 5)} />
      </> : <>
        <Readout label="∮ по окружности вокруг 0" value={`2π ≈ ${fmt(I, 5)}`} />
        <Readout label="Qx − Py" value="0 везде, кроме 0" />
      </>}
      below={<Note text={kind === 'grad'
        ? 'Поверхность — потенциал $U(x,y)$, поле $\\vec F=\\nabla U$. Интеграл $\\int_{AB}P\\,dx+Q\\,dy$ — подъём по поверхности от $A$ до $B$: какой дорогой ни иди, разность высот одна — $U(B)-U(A)$. По замкнутому пути вернёшься на ту же высоту: интеграл 0.'
        : 'Для вихря $\\frac{-y\\,dx+x\\,dy}{x^2+y^2}$ условие $Q_x=P_y$ выполнено, но область (плоскость без нуля) не односвязна. «Потенциал» — угол $\\theta$, и он многозначен: поверхность — винтовая лестница. Обойдя ноль, поднимаешься на $2\\pi$ и не возвращаешься в исходную точку поверхности — поэтому $\\oint=2\\pi\\ne0$.'} />}
    />
  );
}
