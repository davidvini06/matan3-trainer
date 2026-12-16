/** Общие помощники генераторов: поля ответа, проверка «красоты», тестовые точки. */
import { CQ, Ex, NotNice, Q } from '../lib/exact';
import type { Point } from '../lib/expr';
import { C } from '../lib/numeric';
import type { ChoiceField, ExprField, NumField } from '../lib/types';

export function reject(cond: boolean, why = 'not nice'): void {
  if (cond) throw new NotNice(why);
}

/** Рациональное с небольшим знаменателем и числителем. */
export function niceQ(x: Q, maxDen = 60, maxNum = 2000): boolean {
  return x.d <= maxDen && Math.abs(x.n) <= maxNum;
}

export function niceEx(x: Ex, maxDen = 200, maxNum = 5000): boolean {
  return x.terms.length <= 3 && x.terms.every((t) => t.c.re.d <= maxDen && t.c.im.d <= maxDen && Math.abs(t.c.re.n) <= maxNum && Math.abs(t.c.im.n) <= maxNum);
}

export function exC(x: Ex): C {
  const [re, im] = x.value();
  return new C(re, im);
}

/** Поле-число по точному значению. check — независимая численная проверка. */
export function numField(label: string, value: Ex | Q | CQ | number, check?: C | number, special?: NumField['special']): NumField {
  const v = value instanceof Ex ? value : Ex.of(value);
  return { kind: 'num', label, value: v.math(), tex: v.tex(), check: check === undefined ? undefined : C.of(check), special };
}

/** Поле-число по строке mathjs и TeX. */
export function numRaw(label: string, value: string, tex: string, check?: C | number, special?: NumField['special']): NumField {
  return { kind: 'num', label, value, tex, check: check === undefined ? undefined : C.of(check), special };
}

export function choiceField(label: string, options: [string, string][], value: string): ChoiceField {
  const opt = options.find(([id]) => id === value);
  if (!opt) throw new Error(`choice: нет варианта ${value}`);
  return { kind: 'choice', label, options: options.map(([id, l]) => ({ id, label: l })), value, tex: `\\text{${opt[1].replace(/\$/g, '')}}` };
}

export function exprField(label: string, vars: string[], value: string, tex: string, points: Point[], extra: Partial<ExprField> = {}): ExprField {
  return { kind: 'expr', label, vars, value, tex, points, ...extra };
}

/** Тестовые точки. */
export const XY_POINTS: Point[] = [[0.31, 0.72], [1.13, -0.41], [-0.62, 0.93], [1.71, 1.29], [-1.24, -0.83], [0.47, -1.58], [2.1, 0.35]];
export const Z_POINTS: Point[] = [[[0.31, 0.22]], [[-0.71, 0.53]], [[1.23, -0.91]], [[0.12, 1.41]], [[-1.13, -0.62]], [[0.83, 0.87]], [[1.9, 0.4]]];
export const N_POINTS: Point[] = Array.from({ length: 14 }, (_, i) => [i + 1]);

/** Перемешать варианты выбора детерминированно. */
export function sortOptions(opts: [string, string][]): [string, string][] {
  return [...opts].sort((a, b) => a[1].localeCompare(b[1]));
}

/** Знак-коэффициент в TeX перед членом: «+ 2», «- », «+ ». */
export function signed(tex: string): string {
  return tex.startsWith('-') ? tex : `+${tex}`;
}

/** Коэффициент перед множителем: 1 → '', -1 → '-', 2 → '2', 1/2 → '\frac{1}{2}'. */
export function coefTex(c: Q): string {
  if (c.eq(1)) return '';
  if (c.eq(-1)) return '-';
  return c.tex();
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** Упрощённый перевод TeX в обычный текст — для подписей на рисунках. */
export function plain(tex: string): string {
  let s = tex;
  for (let i = 0; i < 4; i++) {
    s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_m, a: string, b: string) => `${/[+-]/.test(a.slice(1)) ? `(${a})` : a}/${/[+-]/.test(b) ? `(${b})` : b}`)
      .replace(/\\sqrt\{([^{}]*)\}/g, (_m, a: string) => (a.length > 1 ? `√(${a})` : `√${a}`));
  }
  return s.replace(/\^\{([-0-9]+)\}/g, (_m, d: string) => [...d].map((c) => SUP[c] ?? c).join(''))
    .replace(/\^([0-9])/g, (_m, d: string) => SUP[d])
    .replace(/\\pi/g, 'π').replace(/\\varphi/g, 'φ').replace(/\\le/g, '≤').replace(/\\ge/g, '≥')
    .replace(/\\left|\\right|\\,|\\;/g, '').replace(/\\operatorname\{([a-z]+)\}/g, '$1').replace(/\\cdot/g, '·')
    .replace(/[{}]/g, '').replace(/\\/g, '');
}
