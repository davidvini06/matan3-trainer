/** Проверка ответов всех видов. Всё сравнение — численное, допуск 1e-6 (относительный). */
import { compile, type Point } from './expr';
import { C, integrate, integrateSqrtEnds, near } from './numeric';
import type { ChoiceField, ExprField, Field, MultiField, NumField, Piece, RegionField, SetField } from './types';

export type Status = 'correct' | 'wrong' | 'empty' | 'invalid';
export interface CheckResult { status: Status; message?: string }

const TOL = 1e-6;

/** Начальные значения полей ввода. */
export function initialValues(f: Field): string[] {
  if (f.kind === 'region') return ['1', '', '', '', '', '', '', '', ''];
  return [''];
}

const NONE_RE = /^(нет|не\s*существует|none|-|—|∅)$/i;
const INF_RE = /^(\+?∞|\+?inf(inity)?|бесконечность)$/i;

/** Число из строки: C, 'inf', 'none' или ошибка. */
export function parseNumber(raw: string): { ok: true; v: C | 'inf' | 'none' } | { ok: false; error: string } {
  const s = raw.trim();
  if (s === '') return { ok: false, error: 'пусто' };
  if (NONE_RE.test(s)) return { ok: true, v: 'none' };
  if (INF_RE.test(s)) return { ok: true, v: 'inf' };
  const c = compile(s, []);
  if (!c.ok) return c;
  const v = c.at([]);
  if (!v.isFinite()) return { ok: false, error: 'не получается вычислить' };
  return { ok: true, v };
}

function checkNum(f: NumField, raw: string): CheckResult {
  const p = parseNumber(raw);
  if (!p.ok) return { status: p.error === 'пусто' ? 'empty' : 'invalid', message: p.error };
  if (p.v === 'inf' || p.v === 'none') return { status: f.value === p.v ? 'correct' : 'wrong' };
  if (f.value === 'inf' || f.value === 'none') return { status: 'wrong' };
  const ref = parseNumber(f.value);
  if (!ref.ok || ref.v === 'inf' || ref.v === 'none') throw new Error(`эталон не разобрался: ${f.value}`);
  return { status: near(p.v, ref.v, TOL) ? 'correct' : 'wrong' };
}

/** Совпадают ли две функции в точках (эталон должен быть конечен хотя бы в половине точек). */
export function sameFunctions(a: (p: Point) => C, b: (p: Point) => C, points: Point[], upToConst = false): boolean {
  let used = 0;
  let shift: C | null = null;
  for (const p of points) {
    const y = b(p);
    if (!y.isFinite()) continue;
    const x = a(p);
    if (!x.isFinite()) return false;
    if (upToConst) {
      const d = x.sub(y);
      if (shift === null) shift = d;
      else if (!near(d, shift, 1e-6)) return false;
    } else if (!near(x, y, TOL)) return false;
    used++;
  }
  return used >= Math.max(2, Math.ceil(points.length / 2));
}

function checkExpr(f: ExprField, raw: string): CheckResult {
  const c = compile(raw, f.vars);
  if (!c.ok) return { status: c.error === 'пусто' ? 'empty' : 'invalid', message: c.error };
  const ref = compile(f.value, f.vars);
  if (!ref.ok) throw new Error(`эталон не разобрался: ${f.value}`);
  return { status: sameFunctions(c.at, ref.at, f.points, f.upToConst) ? 'correct' : 'wrong' };
}

/** «a ± b» → [a + b, a − b]; несколько «±» раскрываются все. */
export function expandPm(s: string): string[] {
  const i = s.indexOf('±');
  if (i < 0) return [s];
  return [...expandPm(`${s.slice(0, i)}+${s.slice(i + 1)}`), ...expandPm(`${s.slice(0, i)}-${s.slice(i + 1)}`)];
}

/** Значения серий при k из диапазона. */
function seriesValues(fns: ((p: Point) => C)[], ks: number[]): C[] {
  const out: C[] = [];
  for (const fn of fns) for (const k of ks) out.push(fn([k]));
  return out;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function checkMulti(f: MultiField, raw: string): CheckResult {
  if (raw.trim() === '') return { status: 'empty' };
  const parts = raw.split(/;|\n/).map((s) => s.trim()).filter(Boolean).flatMap(expandPm);
  const user: ((p: Point) => C)[] = [];
  for (const s of parts) {
    const c = compile(s, ['k']);
    if (!c.ok) return { status: 'invalid', message: c.error };
    user.push(c.at);
  }
  const ref = f.branches.map((b) => {
    const c = compile(b, ['k']);
    if (!c.ok) throw new Error(`эталон не разобрался: ${b}`);
    return c.at;
  });
  const P = f.period;
  const small = P ? range(0, P - 1) : range(-2, 2);
  const big = P ? range(-P, 2 * P) : range(-9, 9);
  const refBig = seriesValues(ref, big);
  const userBig = seriesValues(user, big);
  const userSmall = seriesValues(user, P ? range(0, P - 1) : range(-3, 3));
  const has = (pool: C[], v: C) => pool.some((w) => near(v, w, TOL));
  if (userSmall.some((v) => !v.isFinite())) return { status: 'invalid', message: 'не получается вычислить' };
  if (!userSmall.every((v) => has(refBig, v))) return { status: 'wrong', message: 'есть лишние значения' };
  if (!seriesValues(ref, small).every((v) => has(userBig, v))) {
    return { status: 'wrong', message: 'найдены не все значения: не забыли параметр k (и ±)?' };
  }
  return { status: 'correct' };
}

function checkSet(f: SetField, raw: string): CheckResult {
  const s = raw.trim();
  if (s === '') return { status: 'empty' };
  if (NONE_RE.test(s)) return { status: f.values.length === 0 ? 'correct' : 'wrong' };
  const vals: C[] = [];
  for (const part of s.split(/;/).map((x) => x.trim()).filter(Boolean)) {
    const p = parseNumber(part);
    if (!p.ok) return { status: 'invalid', message: p.error };
    if (p.v === 'inf' || p.v === 'none') return { status: 'invalid', message: 'нужны числа через «;»' };
    vals.push(p.v);
  }
  const ref = f.values.map((v) => {
    const p = parseNumber(v);
    if (!p.ok || p.v === 'inf' || p.v === 'none') throw new Error(`эталон: ${v}`);
    return p.v;
  });
  const uniq = vals.filter((v, i) => vals.findIndex((w) => near(v, w)) === i);
  const ok = uniq.length === ref.length && ref.every((r) => uniq.some((u) => near(u, r)));
  return { status: ok ? 'correct' : 'wrong' };
}

// ---------- смена порядка интегрирования ----------

/** Пробные функции: ∬ по двум областям совпадают для всех — значит, области одинаковы (почти наверняка). */
const TEST_FUNCS: ((x: number, y: number) => number)[] = [
  () => 1,
  (x) => x,
  (_x, y) => y,
  (x, y) => x * y,
  (x, y) => x * x + 0.3 * y * y * y,
  (x, y) => Math.cos(1.3 * x + 0.7 * y),
];

type CompiledPiece = { a: number; b: number; lo: (t: number) => number; hi: (t: number) => number };

function compilePiece(p: Piece, outer: 'x' | 'y'): CompiledPiece | string {
  const a = parseNumber(p.from), b = parseNumber(p.to);
  if (!a.ok) return `предел «${p.from || '…'}»: ${a.error}`;
  if (!b.ok) return `предел «${p.to || '…'}»: ${b.error}`;
  if (a.v === 'inf' || a.v === 'none' || b.v === 'inf' || b.v === 'none' || Math.abs(a.v.im) > 1e-12 || Math.abs(b.v.im) > 1e-12) return 'пределы внешнего интеграла — числа';
  const lo = compile(p.lo, [outer]), hi = compile(p.hi, [outer]);
  if (!lo.ok) return `нижний предел внутреннего: ${lo.error}`;
  if (!hi.ok) return `верхний предел внутреннего: ${hi.error}`;
  return { a: a.v.re, b: b.v.re, lo: (t) => lo.at([t]).re, hi: (t) => hi.at([t]).re };
}

export function regionIntegral(pieces: CompiledPiece[], outer: 'x' | 'y', f: (x: number, y: number) => number): number {
  let s = 0;
  for (const p of pieces) {
    s += integrateSqrtEnds((t) => {
      const l = p.lo(t), h = p.hi(t);
      if (!Number.isFinite(l) || !Number.isFinite(h)) return NaN;
      return integrate((u) => (outer === 'x' ? f(t, u) : f(u, t)), l, h, 6);
    }, p.a, p.b, 24);
  }
  return s;
}

export function compilePieces(ps: Piece[], outer: 'x' | 'y'): CompiledPiece[] | string {
  const out: CompiledPiece[] = [];
  for (const p of ps) {
    const c = compilePiece(p, outer);
    if (typeof c === 'string') return c;
    out.push(c);
  }
  return out;
}

/** Совпадают ли два набора повторных интегралов. */
export function sameRegion(a: CompiledPiece[], aOuter: 'x' | 'y', b: CompiledPiece[], bOuter: 'x' | 'y'): boolean {
  return TEST_FUNCS.every((f) => {
    const x = regionIntegral(a, aOuter, f), y = regionIntegral(b, bOuter, f);
    return Number.isFinite(x) && Math.abs(x - y) <= 2e-5 * Math.max(1, Math.abs(y));
  });
}

export function regionInput(values: string[], n: number): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < n; i++) out.push({ from: values[1 + 4 * i], to: values[2 + 4 * i], lo: values[3 + 4 * i], hi: values[4 + 4 * i] });
  return out;
}

function checkRegion(f: RegionField, values: string[]): CheckResult {
  const n = Number(values[0]) || 1;
  const ps = regionInput(values, n);
  if (ps.every((p) => !p.from && !p.to && !p.lo && !p.hi)) return { status: 'empty' };
  const user = compilePieces(ps, f.outer);
  if (typeof user === 'string') return { status: 'invalid', message: user };
  const ref = compilePieces(f.ref, f.refOuter);
  if (typeof ref === 'string') throw new Error(`эталон: ${ref}`);
  return { status: sameRegion(user, f.outer, ref, f.refOuter) ? 'correct' : 'wrong' };
}

function checkChoice(f: ChoiceField, v: string): CheckResult {
  if (!v) return { status: 'empty' };
  return { status: v === f.value ? 'correct' : 'wrong' };
}

export function checkField(f: Field, values: string[]): CheckResult {
  switch (f.kind) {
    case 'num': return checkNum(f, values[0] ?? '');
    case 'expr': return checkExpr(f, values[0] ?? '');
    case 'multi': return checkMulti(f, values[0] ?? '');
    case 'set': return checkSet(f, values[0] ?? '');
    case 'choice': return checkChoice(f, values[0] ?? '');
    case 'region': return checkRegion(f, values);
    case 'self': return values[0] === 'yes' ? { status: 'correct' } : values[0] === 'no' ? { status: 'wrong' } : { status: 'empty' };
  }
}

export function checkAll(fields: Field[], values: string[][]): CheckResult[] {
  return fields.map((f, i) => {
    try {
      return checkField(f, values[i] ?? initialValues(f));
    } catch {
      return { status: 'invalid', message: 'не получилось проверить' };
    }
  });
}

/** Эталонный ввод для поля — им генератор проверяет сам себя, а тесты — проверку. */
export function referenceInput(f: Field): string[] {
  switch (f.kind) {
    case 'num': case 'expr': return [f.value];
    case 'multi': return [f.branches.join('; ')];
    case 'set': return [f.values.length ? f.values.join('; ') : 'нет'];
    case 'choice': return [f.value];
    case 'region': {
      const out = ['0', '', '', '', '', '', '', '', ''];
      out[0] = String(f.answer.length);
      f.answer.forEach((p, i) => { out[1 + 4 * i] = p.from; out[2 + 4 * i] = p.to; out[3 + 4 * i] = p.lo; out[4 + 4 * i] = p.hi; });
      return out;
    }
    case 'self': return ['yes'];
  }
}
