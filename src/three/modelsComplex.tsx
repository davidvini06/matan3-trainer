/** 3D-модели к билетам 8–35: сфера Римана, рельеф |f(z)|, контур и вычеты, ряды Фурье. */
import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { C, contour } from '../lib/numeric';
import { RichText } from '../components/RichText';
import { argColor, ball, circle, heightColor, type P3, Surface, Tube } from './kit';
import { fmt, Readout, SimFrame, Slider, Toggle, useLatest } from './SimFrame';
import { COLORS, makeAxes, makeLabel, Rod, v3, type Stage } from './stage';

const Note = ({ text }: { text: string }) => <RichText className="sim-note" block text={text} />;

function onChange<T>(ref: { current: T }, rebuild: (p: T) => void) {
  let last = '';
  return () => {
    const key = JSON.stringify(ref.current);
    if (key !== last) { last = key; rebuild(ref.current); }
  };
}

const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
const fmtC = (z: C) => `${fmt(clean(z.re), 4)} ${clean(z.im) < 0 ? '−' : '+'} ${fmt(Math.abs(clean(z.im)), 4)}i`;

// ---------- 8. Сфера Римана ----------

export function RiemannSphereModel() {
  const [rho, setRho] = useState(1);
  const [phi, setPhi] = useState(45);
  const [circles, setCircles] = useState(true);
  const p = useLatest({ rho, phi, circles });
  // сфера диаметра 1 касается плоскости в нуле, N = (0, 0, 1); образ z: (x, y, |z|²)/(1 + |z|²)
  const proj = (x: number, y: number): P3 => { const m = x * x + y * y; return [x / (1 + m), y / (1 + m), m / (1 + m)]; };
  const x = rho * Math.cos((phi * Math.PI) / 180), y = rho * Math.sin((phi * Math.PI) / 180);
  const P = proj(x, y);
  const chord = Math.hypot(P[0], P[1], P[2] - 1);

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(3));
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), new THREE.MeshStandardMaterial({ color: 0x6ea8fe, transparent: true, opacity: 0.25, depthWrite: false }));
    sphere.position.copy(v3([0, 0, 0.5]));
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(0.5, 16, 12)), new THREE.LineBasicMaterial({ color: 0x6ea8fe, transparent: true, opacity: 0.25 }));
    wire.position.copy(sphere.position);
    const N = ball(COLORS.red, 0.05);
    N.position.copy(v3([0, 0, 1]));
    const nl = makeLabel('N = ∞', '#ff6b6b', 0.3);
    nl.position.copy(v3([0.15, 0, 1.15]));
    const ray = new Rod(COLORS.yellow, 0.012);
    const zp = ball(COLORS.yellow, 0.06), sp = ball(COLORS.green, 0.05);
    const zl = makeLabel('z', '#f5b942', 0.3);
    const rings: Tube[] = [0.5, 1, 2, 4].flatMap(() => [new Tube(0x8f7cff, 0.012), new Tube(0x8f7cff, 0.008)]);
    st.scene.add(sphere, wire, N, nl, ray, zp, sp, zl, ...rings);
    const rebuild = onChange(p, ({ rho, phi, circles }) => {
      const x = rho * Math.cos((phi * Math.PI) / 180), y = rho * Math.sin((phi * Math.PI) / 180);
      const Pz = proj(x, y);
      zp.position.copy(v3([x, y, 0]));
      zl.position.copy(v3([x + 0.15, y, 0.15]));
      sp.position.copy(v3(Pz));
      ray.set(v3([0, 0, 1]), v3([x, y, 0]));
      [0.5, 1, 2, 4].forEach((R, i) => {
        const c = circle(0, 0, R, 96);
        rings[2 * i].setPoints(c.map(([a, b]) => [a, b, 0.005] as P3), true);
        rings[2 * i + 1].setPoints(c.map(([a, b]) => proj(a, b)), true);
        rings[2 * i].visible = rings[2 * i + 1].visible = circles;
      });
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Сфера Римана: стереографическая проекция"
      stage={{ cameraPosition: [2.1, 1.7, 2.5], target: [0, 0.4, 0] }}
      setup={setup}
      controls={<>
        <Slider label="|z|" value={rho} min={0} max={30} step={0.05} onChange={setRho} />
        <Slider label="arg z, градусы" value={phi} min={-180} max={180} step={1} onChange={setPhi} />
        <Toggle value={circles ? 'on' : 'off'} onChange={(v) => setCircles(v === 'on')} options={[{ value: 'on', label: 'окружности |z| = R' }, { value: 'off', label: 'скрыть' }]} />
      </>}
      readouts={<>
        <Readout label="Точка на сфере" value={`(${fmt(P[0], 3)}; ${fmt(P[1], 3)}; ${fmt(P[2], 3)})`} />
        <Readout label="Хордальное расстояние до N" value={fmt(chord, 4)} />
      </>}
      below={<Note text={'Луч из «северного полюса» $N$ в точку $z$ плоскости пересекает сферу в образе $z$. Окружности $|z|=R$ переходят в параллели; чем больше $|z|$, тем ближе образ к $N$. Поэтому окрестность бесконечности $\\{|z|>R\\}$ — это шапочка вокруг $N$, а $z_n\\to\\infty$ значит «образы подходят к полюсу». Самой точке $N$ отвечает $\\infty$.'} />}
    />
  );
}

// ---------- 10–12, 16, 18, 22. Рельеф функции ----------

const LAND: Record<string, { label: string; f: (z: C) => C; note: string }> = {
  z2: { label: 'z²', f: (z) => z.mul(z), note: 'Ноль 2-го порядка в $z=0$: аргумент обходит круг цветов дважды. $\\operatorname{Re}z^2=x^2-y^2$ — седло: гармоническая функция не имеет максимумов внутри области.' },
  ez: { label: 'eᶻ', f: (z) => z.exp(), note: '$|e^z|=e^x$ — растёт вправо, цвет (аргумент $=y$) повторяется с периодом $2\\pi$ по вертикали. Нулей нет.' },
  sin: { label: 'sin z', f: (z) => z.sin(), note: 'Нули в $z=\\pi k$ — ямки; вдоль мнимой оси $|\\sin iy|=\\operatorname{sh}|y|$ растёт: синус в $\\mathbb C$ неограничен.' },
  inv: { label: '1/z', f: (z) => new C(1).div(z), note: 'Полюс 1-го порядка — «башня» в нуле, цвета обходят её один раз (в обратную сторону, чем у нуля). Вычет $1$.' },
  pole2: { label: '1/((z−1)²(z+1))', f: (z) => new C(1).div(z.sub(1).mul(z.sub(1)).mul(z.add(1))), note: 'Два полюса: в $z=1$ порядка 2 (цвета обходят дважды), в $z=-1$ порядка 1.' },
  sinc: { label: 'sin z / z', f: (z) => (z.abs() < 1e-9 ? new C(1) : z.sin().div(z)), note: 'Устранимая особенность в нуле: рельеф гладкий, никакой башни — $\\lim_{z\\to0}\\frac{\\sin z}{z}=1$.' },
  ess: { label: 'e^{1/z}', f: (z) => new C(1).div(z).exp(), note: 'Существенно особая точка: справа от нуля значения улетают вверх, слева — прижимаются к нулю, цвета мелькают бесконечно часто (теорема Сохоцкого).' },
};

export function LandscapeModel({ initial = 'inv', initialMode = 'abs' }: { initial?: string; initialMode?: 'abs' | 're' | 'im' }) {
  const [fn, setFn] = useState(initial);
  const [mode, setMode] = useState<'abs' | 're' | 'im'>(initialMode);
  const [cap, setCap] = useState(3);
  const p = useLatest({ fn, mode, cap });

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.8));
    const surf = new Surface(150, 150, { opacity: 1 });
    st.scene.add(surf);
    const rebuild = onChange(p, ({ fn, mode, cap }) => {
      const f = LAND[fn].f;
      const L = 2.5;
      surf.set((u, v) => {
        const x = -L + 2 * L * u, y = -L + 2 * L * v;
        const w = f(new C(x, y));
        let h = mode === 'abs' ? w.abs() : mode === 're' ? w.re : w.im;
        if (!Number.isFinite(h)) h = cap;
        h = Math.max(-cap, Math.min(cap, h));
        return [x, y, h * 0.6];
      }, (_q, u, v) => {
        const w = f(new C(-L + 2 * L * u, -L + 2 * L * v));
        return mode === 'abs' ? argColor(Math.atan2(w.im, w.re)) : heightColor(0.5 + _q[2] / (2 * cap * 0.6));
      });
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Рельеф функции комплексного переменного"
      stage={{ cameraPosition: [4.5, 4.5, 5], target: [0, 0.6, 0] }}
      setup={setup}
      height={400}
      controls={<>
        <Toggle value={fn} onChange={setFn} options={Object.entries(LAND).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Toggle value={mode} onChange={(v) => setMode(v as 'abs' | 're' | 'im')} options={[{ value: 'abs', label: '|f|, цвет — arg f' }, { value: 're', label: 'Re f' }, { value: 'im', label: 'Im f' }]} />
        <Slider label="Обрезать высоту на" value={cap} min={1} max={8} step={0.5} onChange={setCap} />
      </>}
      below={<Note text={`${mode === 'abs' ? 'Высота — $|f(z)|$, цвет — $\\arg f(z)$ (красный $=0$, далее жёлтый, зелёный, синий). Нули — ямки, полюсы — башни; порядок виден по тому, сколько раз цвета обходят точку. ' : 'Высота — $' + (mode === 're' ? '\\operatorname{Re}' : '\\operatorname{Im}') + 'f$. У голоморфной функции это гармоническая функция ($\\Delta u=0$): поверхность — как мыльная плёнка, без горбов и впадин внутри области (только сёдла). '}${LAND[fn].note}`} />}
    />
  );
}

// ---------- 13–15, 17, 19–21, 23, 24. Контур и вычеты ----------

export const CF: Record<string, { label: string; f: (z: C) => C; poles: { z: C; res: C; ord: number }[] }> = {
  three: {
    label: '1/((z−1)(z+1)(z−i))',
    f: (z) => new C(1).div(z.sub(1).mul(z.add(1)).mul(z.sub(new C(0, 1)))),
    poles: [
      { z: new C(1), res: new C(1).div(new C(2).mul(new C(1, -1))), ord: 1 },
      { z: new C(-1), res: new C(1).div(new C(-2).mul(new C(-1, -1))), ord: 1 },
      { z: new C(0, 1), res: new C(1).div(new C(0, 1).sub(1).mul(new C(0, 1).add(1))), ord: 1 },
    ],
  },
  rat: {
    label: '1/(z² + 1)',
    f: (z) => new C(1).div(z.mul(z).add(1)),
    poles: [{ z: new C(0, 1), res: new C(0, -0.5), ord: 1 }, { z: new C(0, -1), res: new C(0, 0.5), ord: 1 }],
  },
  cos: {
    label: 'eᶻ/(z − 0,5)²',
    f: (z) => z.exp().div(z.sub(0.5).mul(z.sub(0.5))),
    poles: [{ z: new C(0.5), res: new C(Math.exp(0.5)), ord: 2 }],
  },
};

export function ContourModel({ initialShape = 'circle' }: { initialShape?: 'circle' | 'half' | 'rings' }) {
  const [fn, setFn] = useState(initialShape === 'half' ? 'rat' : 'three');
  const [shape, setShape] = useState<'circle' | 'half' | 'rings'>(initialShape);
  const [cx, setCx] = useState(0.3);
  const [cy, setCy] = useState(0.2);
  const [R, setR] = useState(initialShape === 'half' ? 1.5 : 1);
  const p = useLatest({ fn, shape, cx, cy, R });
  const F = CF[fn];

  const res = useMemo(() => {
    if (shape === 'rings') return null;
    const inside = F.poles.filter((q) => (shape === 'circle' ? Math.hypot(q.z.re - cx, q.z.im - cy) < R : q.z.im > 0 && q.z.abs() < R));
    const onEdge = F.poles.some((q) => (shape === 'circle' ? Math.abs(Math.hypot(q.z.re - cx, q.z.im - cy) - R) < 0.04 : Math.abs(q.z.abs() - R) < 0.04 || Math.abs(q.z.im) < 0.04));
    let num: C;
    if (shape === 'circle') num = contour(F.f, new C(cx, cy), R, 4096);
    else {
      // отрезок [−R, R] + верхняя полуокружность
      let s = new C(0);
      const n = 4000;
      for (let k = 0; k < n; k++) { const x = -R + (2 * R * (k + 0.5)) / n; s = s.add(F.f(new C(x, 0)).mul(new C((2 * R) / n))); }
      for (let k = 0; k < n; k++) { const t = (Math.PI * (k + 0.5)) / n; const z = new C(R * Math.cos(t), R * Math.sin(t)); s = s.add(F.f(z).mul(new C(-R * Math.sin(t), R * Math.cos(t))).mul(new C(Math.PI / n))); }
      num = s;
    }
    const sumRes = inside.reduce((a, q) => a.add(q.res), new C(0)).mul(new C(0, 2 * Math.PI));
    return { inside, onEdge, num, sumRes };
  }, [F, shape, cx, cy, R]);

  const setup = (st: Stage) => {
    st.scene.add(makeAxes(2.8));
    const surf = new Surface(140, 140, { opacity: 0.85 });
    const path = new Tube(COLORS.yellow, 0.03);
    const lifted = new Tube(0xffffff, 0.015);
    const rings: Tube[] = Array.from({ length: 4 }, () => new Tube(0x8f7cff, 0.02));
    const center = ball(COLORS.yellow, 0.05);
    st.scene.add(surf, path, lifted, center, ...rings);
    const h = (z: C) => Math.min(3, Math.log1p(z.abs()) * 1.2);
    const rebuild = onChange(p, ({ fn, shape, cx, cy, R }) => {
      const f = CF[fn].f;
      const L = 2.5;
      surf.set((u, v) => { const z = new C(-L + 2 * L * u, -L + 2 * L * v); return [z.re, z.im, h(f(z))]; }, (_q, u, v) => { const w = f(new C(-L + 2 * L * u, -L + 2 * L * v)); return argColor(Math.atan2(w.im, w.re), 0.5); });
      let pts: [number, number][] = [];
      if (shape === 'circle') pts = circle(cx, cy, R, 200);
      if (shape === 'half') pts = [...Array.from({ length: 50 }, (_, k) => [-R + (2 * R * k) / 49, 0] as [number, number]), ...circle(0, 0, R, 150, 0, Math.PI)];
      path.setPoints(pts.map(([x, y]) => [x, y, 0.01] as P3), shape === 'circle');
      lifted.setPoints(pts.map(([x, y]) => [x, y, h(f(new C(x, y))) + 0.03] as P3), shape === 'circle');
      path.visible = lifted.visible = shape !== 'rings';
      center.position.copy(v3([cx, cy, 0]));
      center.visible = shape !== 'half';
      // кольца Лорана: границы проходят через особые точки
      const radii = [...new Set(CF[fn].poles.map((q) => Math.hypot(q.z.re - cx, q.z.im - cy)).map((r) => r.toFixed(4)))].map(Number).filter((r) => r > 1e-3).sort((a, b) => a - b);
      rings.forEach((t, i) => {
        t.visible = shape === 'rings' && i < radii.length;
        if (t.visible) t.setPoints(circle(cx, cy, radii[i], 160).map(([x, y]) => [x, y, 0.02] as P3), true);
      });
    });
    return { frame: rebuild };
  };

  const radii = [...new Set(F.poles.map((q) => Math.hypot(q.z.re - cx, q.z.im - cy)).map((r) => Number(r.toFixed(3))))].filter((r) => r > 1e-3).sort((a, b) => a - b);
  return (
    <SimFrame
      title={shape === 'rings' ? 'Кольца сходимости ряда Лорана' : 'Интеграл по контуру и вычеты'}
      stage={{ cameraPosition: [3.8, 5, 4.6], target: [0, 0.4, 0] }}
      setup={setup}
      height={400}
      controls={<>
        <Toggle value={fn} onChange={setFn} options={Object.entries(CF).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Toggle value={shape} onChange={(v) => setShape(v as typeof shape)} options={[{ value: 'circle', label: 'окружность' }, { value: 'half', label: 'полукруг' }, { value: 'rings', label: 'кольца Лорана' }]} />
        {shape !== 'half' && <Slider label="Центр: Re" value={cx} min={-2} max={2} step={0.05} onChange={setCx} />}
        {shape !== 'half' && <Slider label="Центр: Im" value={cy} min={-2} max={2} step={0.05} onChange={setCy} />}
        {shape !== 'rings' && <Slider label="Радиус R" value={R} min={0.2} max={2.4} step={0.02} onChange={setR} />}
      </>}
      readouts={res ? <>
        <Readout label="Полюсы внутри" value={res.inside.length ? res.inside.map((q) => fmtC(q.z)).join('; ') : 'нет'} />
        <Readout label="∮ f dz численно" value={res.onEdge ? 'полюс на контуре!' : fmtC(res.num)} />
        <Readout label="2πi · Σ res" value={fmtC(res.sumRes)} />
      </> : <>
        <Readout label="Границы колец, |z − a| =" value={radii.map((r) => fmt(r, 3)).join(', ') || '—'} />
        <Readout label="Разных разложений" value={String(radii.length + 1)} />
      </>}
      below={<Note text={shape === 'rings'
        ? 'Особые точки (башни) делят плоскость на кольца с центром $a$ (жёлтая точка). В каждом кольце $f$ голоморфна и раскладывается в свой ряд Лорана; границы колец проходят через особые точки. Двигайте центр — меняются и кольца, и разложения.'
        : shape === 'half'
          ? 'Для $\\int_{-\\infty}^{\\infty}$ (полюсов на действительной оси быть не должно) берут отрезок $[-R,R]$ и верхнюю полуокружность. Когда $R$ растёт, внутрь попадают полюсы верхней полуплоскости, а интеграл по дуге стремится к нулю (если $f$ убывает быстрее $1/|z|$). В пределе $\\int_{-\\infty}^{\\infty}f\\,dx=2\\pi i\\sum_{\\operatorname{Im}a_k>0}\\operatorname{res}$.'
          : 'Рельеф $\\ln(1+|f|)$, цвет — $\\arg f$. Контур (жёлтый) можно двигать: пока полюсы (башни) снаружи, интеграл равен нулю — теорема Коши. Как только башня попадает внутрь, интеграл скачком становится $2\\pi i\\cdot\\operatorname{res}$. Внутри контур можно деформировать как угодно, лишь бы не задевать башни.'} />}
    />
  );
}

// ---------- 25–35. Ряды Фурье ----------

const FF: Record<string, { label: string; f: (x: number) => number; a: (n: number) => number; b: (n: number) => number; a0: number; norm2: number }> = {
  sq: { label: 'меандр sign x', f: (x) => Math.sign(x), a: () => 0, b: (n) => (n % 2 ? 4 / (Math.PI * n) : 0), a0: 0, norm2: 2 },
  saw: { label: 'пила x', f: (x) => x, a: () => 0, b: (n) => (2 * (n % 2 ? 1 : -1)) / n, a0: 0, norm2: (2 * Math.PI * Math.PI) / 3 },
  abs: { label: '|x|', f: (x) => Math.abs(x), a: (n) => (n % 2 ? -4 / (Math.PI * n * n) : 0), b: () => 0, a0: Math.PI, norm2: (2 * Math.PI * Math.PI) / 3 },
  par: { label: 'x²', f: (x) => x * x, a: (n) => (4 * (n % 2 ? -1 : 1)) / (n * n), b: () => 0, a0: (2 * Math.PI * Math.PI) / 3, norm2: (2 * Math.PI ** 4) / 5 },
};

export function FourierStackModel() {
  const [fn, setFn] = useState('sq');
  const [N, setN] = useState(5);
  const p = useLatest({ fn, N });
  const F = FF[fn];
  const xs = Array.from({ length: 2001 }, (_, i) => -Math.PI + (2 * Math.PI * i) / 2000);
  const S = (x: number) => { let s = F.a0 / 2; for (let n = 1; n <= N; n++) s += F.a(n) * Math.cos(n * x) + F.b(n) * Math.sin(n * x); return s; };
  const maxS = Math.max(...xs.map(S));
  const maxF = Math.max(...xs.map(F.f));
  let pars = F.a0 ** 2 / 2;
  for (let n = 1; n <= N; n++) pars += F.a(n) ** 2 + F.b(n) ** 2;

  const setup = (st: Stage) => {
    const sx = 0.6; // масштаб по x: [−π, π] → [−1,9; 1,9]
    const axis = new Rod(0x5b6884, 0.01);
    axis.set(v3([-2.1, 0, 0]), v3([2.1, 0, 0]));
    st.scene.add(axis);
    const fTube = new Tube(0x8d98b3, 0.02);
    const sTube = new Tube(COLORS.accent, 0.03);
    const harm: Tube[] = Array.from({ length: 30 }, () => new Tube(0x8f7cff, 0.012));
    const labels: THREE.Sprite[] = [];
    st.scene.add(fTube, sTube, ...harm);
    const rebuild = onChange(p, ({ fn, N }) => {
      const F = FF[fn];
      const scale = 1 / Math.max(1, Math.max(...xs.filter((_, i) => i % 20 === 0).map((x) => Math.abs(F.f(x)))) / 1.5);
      const pts = (g: (x: number) => number, depth: number) => xs.filter((_, i) => i % 4 === 0).map((x) => [x * sx, depth, g(x) * scale] as P3);
      fTube.setPoints(pts(F.f, 0));
      sTube.setPoints(pts((x) => { let s = F.a0 / 2; for (let n = 1; n <= N; n++) s += F.a(n) * Math.cos(n * x) + F.b(n) * Math.sin(n * x); return s; }, 0));
      let row = 1;
      harm.forEach((t) => { t.visible = false; });
      labels.forEach((l) => st.scene.remove(l));
      labels.length = 0;
      for (let n = 1; n <= N && row <= harm.length; n++) {
        if (Math.abs(F.a(n)) + Math.abs(F.b(n)) < 1e-12) continue;
        const t = harm[row - 1];
        t.visible = true;
        t.setPoints(pts((x) => F.a(n) * Math.cos(n * x) + F.b(n) * Math.sin(n * x), row * 0.45));
        const l = makeLabel(`n=${n}`, '#8f7cff', 0.22);
        l.position.copy(v3([-2.3, row * 0.45, 0]));
        st.scene.add(l);
        labels.push(l);
        row++;
      }
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Ряд Фурье: сумма гармоник"
      stage={{ cameraPosition: [3, 3.2, 5.5], target: [0, 0.2, -1.6] }}
      setup={setup}
      height={400}
      controls={<>
        <Toggle value={fn} onChange={setFn} options={Object.entries(FF).map(([k, o]) => ({ value: k, label: o.label }))} />
        <Slider label="Число гармоник N" value={N} min={1} max={30} step={1} onChange={setN} />
      </>}
      readouts={<>
        <Readout label="max S_N / max f" value={`${fmt(maxS, 4)} / ${fmt(maxF, 4)}`} />
        <Readout label="Парсеваль: a₀²/2 + Σ(aₙ² + bₙ²)" value={fmt(pars, 5)} />
        <Readout label="(1/π)∫f²" value={fmt(F.norm2, 5)} />
      </>}
      below={<Note text={'На переднем плане — функция на $[-\\pi;\\pi]$ (серая) и частичная сумма $S_N$ (синяя). За ними, «в глубину», — отдельные гармоники $a_n\\cos nx+b_n\\sin nx$: складываясь, они дают $S_N$. У меандра и пилы (разрывы при продолжении) коэффициенты убывают как $\\frac1n$ и у скачка остаётся выброс около 9% — явление Гиббса (сравните $\\max S_N$ и $\\max f$). У $|x|$ и $x^2$ продолжение непрерывно, $a_n\\sim\\frac1{n^2}$, сходимость равномерная. Сумма квадратов коэффициентов растёт к $\\frac1\\pi\\int f^2$ — равенство Парсеваля.'} />}
    />
  );
}

export function OrthogonalityModel() {
  const [n, setN] = useState(2);
  const [m, setM] = useState(3);
  const [kind, setKind] = useState<'cc' | 'ss' | 'cs'>('cc');
  const p = useLatest({ n, m, kind });
  const f1 = (x: number) => (kind === 'ss' ? Math.sin(n * x) : Math.cos(n * x));
  const f2 = (x: number) => (kind === 'cc' ? Math.cos(m * x) : Math.sin(m * x));
  let I = 0;
  const K = 4000;
  for (let k = 0; k < K; k++) { const x = -Math.PI + (2 * Math.PI * (k + 0.5)) / K; I += f1(x) * f2(x) * ((2 * Math.PI) / K); }

  const setup = (st: Stage) => {
    const sx = 0.6;
    const axis = new Rod(0x5b6884, 0.01);
    axis.set(v3([-2.1, 0, 0]), v3([2.1, 0, 0]));
    st.scene.add(axis);
    const t1 = new Tube(COLORS.accent, 0.018), t2 = new Tube(COLORS.violet, 0.018), t3 = new Tube(COLORS.yellow, 0.025);
    const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    st.scene.add(t1, t2, t3, fill);
    const rebuild = onChange(p, ({ n, m, kind }) => {
      const g1 = (x: number) => (kind === 'ss' ? Math.sin(n * x) : Math.cos(n * x));
      const g2 = (x: number) => (kind === 'cc' ? Math.cos(m * x) : Math.sin(m * x));
      const xs = Array.from({ length: 400 }, (_, i) => -Math.PI + (2 * Math.PI * i) / 399);
      t1.setPoints(xs.map((x) => [x * sx, 1.4, g1(x)] as P3));
      t2.setPoints(xs.map((x) => [x * sx, 0.7, g2(x)] as P3));
      t3.setPoints(xs.map((x) => [x * sx, 0, g1(x) * g2(x)] as P3));
      const pos: number[] = [], col: number[] = [];
      for (let i = 0; i + 1 < xs.length; i++) {
        const a = xs[i], b = xs[i + 1], ya = g1(a) * g2(a), yb = g1(b) * g2(b);
        const c = new THREE.Color((ya + yb) / 2 >= 0 ? COLORS.green : COLORS.red);
        for (const q of [[a, 0], [b, 0], [b, yb], [a, 0], [b, yb], [a, ya]]) { const s = v3([q[0] * sx, 0, q[1]]); pos.push(s.x, s.y, s.z); col.push(c.r, c.g, c.b); }
      }
      fill.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      fill.geometry = g;
    });
    return { frame: rebuild };
  };

  return (
    <SimFrame
      title="Ортогональность тригонометрической системы"
      stage={{ cameraPosition: [1.6, 2.4, 4.6], target: [0, 0, -0.7] }}
      setup={setup}
      controls={<>
        <Toggle value={kind} onChange={(v) => setKind(v as typeof kind)} options={[{ value: 'cc', label: 'cos·cos' }, { value: 'ss', label: 'sin·sin' }, { value: 'cs', label: 'cos·sin' }]} />
        <Slider label="n" value={n} min={0} max={6} step={1} onChange={setN} />
        <Slider label="m" value={m} min={0} max={6} step={1} onChange={setM} />
      </>}
      readouts={<Readout label="∫ произведения по [−π, π]" value={fmt(Math.abs(I) < 1e-9 ? 0 : I, 5)} />}
      below={<Note text={'Сзади — две функции системы, спереди — их произведение (жёлтое) и площадь под ним: зелёная — плюс, красная — минус. При $n\\ne m$ (или для пары $\\cos\\cdot\\sin$) площади взаимно гасятся — скалярное произведение $(f,g)=\\int_{-\\pi}^{\\pi}fg\\,dx$ равно нулю. При $n=m\\ge1$ произведение — квадрат, всё зелёное, интеграл $\\pi$ (квадрат нормы).'} />}
    />
  );
}
