/** Общие детали 3D-моделей: поверхности, кривые-трубки, столбики, цвет по аргументу. Координаты задачи: z вверх. */
import * as THREE from 'three';
import { v3 } from './stage';

export type P3 = [number, number, number];

/** Поверхность по параметрам (u, v) ∈ [0,1]²; точку и цвет задаёт set. */
export class Surface extends THREE.Mesh {
  readonly nu: number;
  readonly nv: number;
  private pos: THREE.BufferAttribute;
  private col: THREE.BufferAttribute;
  private wire: THREE.LineSegments;

  constructor(nu = 80, nv = 80, opts: { opacity?: number; wire?: boolean } = {}) {
    const geo = new THREE.BufferGeometry();
    const n = (nu + 1) * (nv + 1);
    const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const col = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute('position', pos);
    geo.setAttribute('color', col);
    const idx: number[] = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    geo.setIndex(idx);
    const opacity = opts.opacity ?? 0.92;
    super(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.05, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
    this.nu = nu; this.nv = nv; this.pos = pos; this.col = col;
    // редкая сетка поверх — чтобы читалась форма
    const wg = new THREE.BufferGeometry();
    const step = Math.max(1, Math.round(nu / 16));
    const wi: number[] = [];
    for (let i = 0; i <= nu; i += step) for (let j = 0; j < nv; j++) wi.push(i * (nv + 1) + j, i * (nv + 1) + j + 1);
    for (let j = 0; j <= nv; j += step) for (let i = 0; i < nu; i++) wi.push(i * (nv + 1) + j, (i + 1) * (nv + 1) + j);
    wg.setAttribute('position', pos);
    wg.setIndex(wi);
    this.wire = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x0b0f18, transparent: true, opacity: 0.25 }));
    this.wire.visible = opts.wire !== false;
    this.add(this.wire);
  }

  /** point(u, v) — точка задачи или null (дыра: точка прячется в соседнюю). */
  set(point: (u: number, v: number) => P3 | null, color: (p: P3, u: number, v: number) => THREE.Color) {
    let lastGood: P3 = [0, 0, 0];
    for (let i = 0; i <= this.nu; i++) for (let j = 0; j <= this.nv; j++) {
      const u = i / this.nu, v = j / this.nv;
      const p = point(u, v);
      const q = p && p.every(Number.isFinite) ? p : lastGood;
      lastGood = q;
      const s = v3(q);
      const k = i * (this.nv + 1) + j;
      this.pos.setXYZ(k, s.x, s.y, s.z);
      const c = color(q, u, v);
      this.col.setXYZ(k, c.r, c.g, c.b);
    }
    this.pos.needsUpdate = true;
    this.col.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
    this.wire.geometry.computeBoundingSphere();
  }
}

/** Цвет по высоте: от синего к жёлтому. */
export function heightColor(t: number): THREE.Color {
  const c = new THREE.Color();
  c.setHSL(0.62 - 0.5 * Math.max(0, Math.min(1, t)), 0.7, 0.55);
  return c;
}

/** Цвет по аргументу комплексного числа (раскраска областей): красный — arg 0, по кругу через жёлтый, зелёный, синий. */
export function argColor(arg: number, light = 0.55): THREE.Color {
  const c = new THREE.Color();
  c.setHSL((((arg / (2 * Math.PI)) % 1) + 1) % 1, 0.75, light);
  return c;
}

/** Кривая-трубка, которую можно перестраивать. */
export class Tube extends THREE.Mesh {
  private radius: number;
  constructor(color: number, radius = 0.03, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
    super(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.4, ...opts }));
    this.radius = radius;
  }
  setPoints(pts: P3[], closed = false) {
    this.geometry.dispose();
    const good = pts.filter((p) => p.every(Number.isFinite));
    if (good.length < 2) { this.geometry = new THREE.BufferGeometry(); return; }
    const curve = new THREE.CatmullRomCurve3(good.map((p) => v3(p)), closed, 'catmullrom', 0);
    this.geometry = new THREE.TubeGeometry(curve, Math.min(600, good.length * 2), this.radius, 8, closed);
  }
}

/** Набор вертикальных столбиков (прямоугольных или произвольных призм по 4 углам основания). */
export class Columns extends THREE.Mesh {
  private edges: THREE.LineSegments;
  constructor(opacity = 0.75) {
    super(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity, roughness: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    this.edges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x0b0f18, transparent: true, opacity: 0.45 }));
    this.add(this.edges);
  }
  /** Каждая колонка: 4 угла основания (по кругу) и высота h (может быть отрицательной), цвет. */
  set(cols: { base: [number, number][]; z0?: number; h: number; color: THREE.Color }[]) {
    const pos: number[] = [], col: number[] = [], ep: number[] = [];
    const push = (p: P3, c: THREE.Color) => { const s = v3(p); pos.push(s.x, s.y, s.z); col.push(c.r, c.g, c.b); };
    const tri = (a: P3, b: P3, c: P3, color: THREE.Color) => { push(a, color); push(b, color); push(c, color); };
    const quad = (a: P3, b: P3, c: P3, d: P3, color: THREE.Color) => { tri(a, b, c, color); tri(a, c, d, color); };
    const edge = (a: P3, b: P3) => { const s = v3(a), t = v3(b); ep.push(s.x, s.y, s.z, t.x, t.y, t.z); };
    for (const k of cols) {
      const z0 = k.z0 ?? 0, z1 = z0 + k.h;
      const lo = k.base.map(([x, y]) => [x, y, z0] as P3), hi = k.base.map(([x, y]) => [x, y, z1] as P3);
      const n = k.base.length;
      quad(hi[0], hi[1], hi[2], hi[3] ?? hi[2], k.color);
      quad(lo[0], lo[1], lo[2], lo[3] ?? lo[2], k.color);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quad(lo[i], lo[j], hi[j], hi[i], k.color.clone().multiplyScalar(0.8));
        edge(hi[i], hi[j]); edge(lo[i], hi[i]);
      }
    }
    this.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.geometry = g;
    this.edges.geometry.dispose();
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
    this.edges.geometry = eg;
  }
}

/** Вертикальная «занавеска» над кривой: от z0(t) до z1(t). */
export class Curtain extends THREE.Mesh {
  constructor(opacity = 0.55) {
    super(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, roughness: 0.7 }));
  }
  set(pts: { x: number; y: number; z0: number; z1: number; color: THREE.Color }[]) {
    const pos: number[] = [], col: number[] = [];
    const push = (p: P3, c: THREE.Color) => { const s = v3(p); pos.push(s.x, s.y, s.z); col.push(c.r, c.g, c.b); };
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      const A0: P3 = [a.x, a.y, a.z0], A1: P3 = [a.x, a.y, a.z1], B0: P3 = [b.x, b.y, b.z0], B1: P3 = [b.x, b.y, b.z1];
      push(A0, a.color); push(B0, b.color); push(B1, b.color);
      push(A0, a.color); push(B1, b.color); push(A1, a.color);
    }
    this.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.geometry = g;
  }
}

/** Шарик-маркер. */
export function ball(color: number, r = 0.07): THREE.Mesh {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));
}

/** Плоский диск/кольцо на полу (z = 0): область интегрирования. */
export function floorRegion(color: number, outline: [number, number][], opacity = 0.25): THREE.Mesh {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ShapeGeometry(shape, 1);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
  // ShapeGeometry лежит в плоскости XY сцены; поворачиваем в пол (x, −y сцены ↔ y задачи)
  m.rotation.x = -Math.PI / 2;
  return m;
}

export const circle = (cx: number, cy: number, r: number, n = 96, a = 0, b = 2 * Math.PI): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
