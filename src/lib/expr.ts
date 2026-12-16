/**
 * Разбор ответа «как в тетради» в выражение mathjs и его вычисление в комплексных числах.
 * Понимает: tg, ctg, arctg, ln, lg, ch, sh, th, √, π, ², неявное умножение (2pi, 2x, pik, x(x+1)),
 * мнимую единицу i, факториал n!, (-1)^n, «y = …» перед ответом.
 */
import { all, create, type MathNode } from 'mathjs';
import { C } from './numeric';

export const M = create(all, {});

const RU: [RegExp, string][] = [
  [/(?<![a-z])arcctg/g, 'acot'],
  [/(?<![a-z])arctg/g, 'atan'],
  [/(?<![a-z])arcsin/g, 'asin'],
  [/(?<![a-z])arccos/g, 'acos'],
  [/(?<![a-z])ctg/g, 'cot'],
  [/(?<![a-z])tg/g, 'tan'],
  [/(?<![a-z])cth/g, 'coth'],
  [/(?<![a-z])ch/g, 'cosh'],
  [/(?<![a-z])sh/g, 'sinh'],
  [/(?<![a-z])th/g, 'tanh'],
  [/(?<![a-z])ln/g, 'log'],
  [/(?<![a-z])lg/g, 'log10'],
];

/** Функции; длинные имена раньше коротких (sinh раньше sin). */
const FUNCS = ['atan2', 'asin', 'acos', 'atan', 'acot', 'sqrt', 'cbrt', 'log10', 'log', 'exp', 'sinh', 'cosh', 'tanh', 'coth',
  'tan', 'cot', 'sin', 'cos', 'abs', 'arg', 'conj', 're', 'im', 'factorial'];
const FUNC_SET = new Set(FUNCS);
const CONSTS = new Set(['e', 'pi', 'i']);

function closing(s: string, i: number): number {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '(') depth++;
    else if (s[j] === ')' && --depth === 0) return j;
  }
  return -1;
}

function readArg(s: string, i: number): [string, number] | null {
  while (s[i] === ' ') i++;
  if (s[i] === '(') {
    const j = closing(s, i);
    return j < 0 ? null : [s.slice(i + 1, j), j + 1];
  }
  const m = /^[0-9.]*(pi|[a-z])?/.exec(s.slice(i));
  if (!m || m[0] === '') return null;
  return [m[0], i + m[0].length];
}

/** sin^2 x → (sin(x))^2, sin 3x → sin(3x). */
export function wrapFunctions(s: string): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const prev = i > 0 ? s[i - 1] : '';
    const name = /[a-z]/.test(prev) ? undefined : FUNCS.find((f) => s.startsWith(f, i));
    if (!name) {
      out += s[i++];
      continue;
    }
    let j = i + name.length;
    let power = '';
    if (s[j] === '^') {
      const pm = /^\^(\d+|\(-?\d+\))/.exec(s.slice(j));
      if (pm) { power = pm[1]; j += pm[0].length; }
    }
    const arg = readArg(s, j);
    if (!arg) { out += s.slice(i, j); i = j; continue; }
    const inner = `${name}(${wrapFunctions(arg[0])})`;
    out += power ? `(${inner})^${power}` : inner;
    i = arg[1];
  }
  return out;
}

export function normalizeExpr(raw: string): string {
  let s = raw.includes('=') ? raw.slice(raw.lastIndexOf('=') + 1) : raw;
  s = s.trim().toLowerCase()
    .replace(/[−–—]/g, '-').replace(/[·×∙⋅]/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt')
    .replace(/([a-z])²/g, '$1^(2)').replace(/([a-z])³/g, '$1^(3)').replace(/²/g, '^2').replace(/³/g, '^3').replace(/∞/g, 'inf')
    .replace(/х/g, 'x').replace(/у/g, 'y').replace(/е/g, 'e').replace(/с/g, 'c').replace(/о/g, 'o')
    .replace(/а/g, 'a').replace(/р/g, 'p').replace(/к/g, 'k').replace(/т/g, 't').replace(/п/g, 'n');
  for (const [re, to] of RU) s = s.replace(re, to);
  return wrapFunctions(s);
}

export type Value = C;
export type Point = (number | [number, number])[];
export type Compiled = { ok: true; node: MathNode; at: (p: Point) => C } | { ok: false; error: string };

function toC(v: unknown): C {
  if (typeof v === 'number') return new C(v, 0);
  if (typeof v === 'boolean') return new C(NaN);
  if (v && typeof v === 'object' && 're' in v && 'im' in v) {
    const { re, im } = v as { re: number; im: number };
    return new C(re, im);
  }
  return new C(NaN, NaN);
}

/** Разбор и компиляция. vars — переменные в порядке координат точки. */
export function compile(raw: string, vars: string[] = []): Compiled {
  if (raw.trim() === '') return { ok: false, error: 'пусто' };
  let node: MathNode;
  try {
    node = M.parse(normalizeExpr(raw));
  } catch {
    return { ok: false, error: 'не понял запись — проверьте скобки' };
  }
  const varSet = new Set(vars);
  const splitName = (name: string): string[] | null => {
    const parts: string[] = [];
    for (let k = 0; k < name.length;) {
      if (name.startsWith('pi', k)) { parts.push('pi'); k += 2; continue; }
      const c = name[k];
      if (!varSet.has(c) && c !== 'e' && c !== 'i') return null;
      parts.push(c);
      k++;
    }
    return parts;
  };
  const product = (names: string[], tail?: MathNode): MathNode => {
    let res: MathNode = new M.SymbolNode(names[0]);
    for (const n of names.slice(1)) res = new M.OperatorNode('*', 'multiply', [res, new M.SymbolNode(n)]);
    if (tail) res = new M.OperatorNode('*', 'multiply', [res, new M.ParenthesisNode(tail)]);
    return res;
  };
  let bad = '';
  const cb = (n: MathNode): MathNode => {
      if (n.type === 'FunctionNode') {
        const fn = n as unknown as { fn: MathNode & { name?: string }; args: MathNode[] };
        const name = fn.fn.name ?? '';
        if (FUNC_SET.has(name)) return n;
        const parts = splitName(name);
        // после замены mathjs не обходит детей — обходим аргумент сами
        if (parts && fn.args.length === 1) return product(parts, fn.args[0].transform(cb));
        bad = name;
        return n;
      }
      if (n.type === 'SymbolNode') {
        const name = (n as unknown as { name: string }).name;
        if (varSet.has(name) || CONSTS.has(name) || FUNC_SET.has(name) || name === 'inf') return n;
        const parts = splitName(name);
        if (parts) return product(parts);
        bad = name;
      }
      return n;
  };
  try {
    node = node.transform(cb);
  } catch {
    return { ok: false, error: 'не понял запись' };
  }
  if (bad) return { ok: false, error: `не знаю, что такое «${bad}»${vars.length ? `; переменные: ${vars.join(', ')}` : ''}` };
  let code: { evaluate: (scope: Record<string, unknown>) => unknown };
  try {
    code = node.compile();
  } catch {
    return { ok: false, error: 'не понял запись' };
  }
  const at = (p: Point) => {
    const scope: Record<string, unknown> = { inf: Infinity };
    vars.forEach((v, k) => {
      const x = p[k];
      scope[v] = Array.isArray(x) ? M.complex(x[0], x[1]) : x;
    });
    try {
      return toC(code.evaluate(scope));
    } catch {
      return new C(NaN, NaN);
    }
  };
  const probe = at(vars.map(() => 0.37));
  if (!(probe instanceof C)) return { ok: false, error: 'не понял запись' };
  return { ok: true, node, at };
}

/** Значение выражения без переменных (или null). */
export function evalC(raw: string, scope: Record<string, number> = {}): C | null {
  const vars = Object.keys(scope);
  const c = compile(raw, vars);
  if (!c.ok) return null;
  return c.at(vars.map((v) => scope[v]));
}

/** LaTeX введённого выражения для предпросмотра. */
export function previewTex(raw: string, vars: string[]): string | null {
  const c = compile(raw, vars);
  if (!c.ok) return null;
  try {
    return c.node.toTex({ parenthesis: 'auto', implicit: 'hide' })
      .replace(/\\tan/g, '\\operatorname{tg}').replace(/\\cot/g, '\\operatorname{ctg}')
      .replace(/\\arctan/g, '\\operatorname{arctg}').replace(/\\mathrm{acot}/g, '\\operatorname{arcctg}')
      .replace(/\\cosh/g, '\\operatorname{ch}').replace(/\\sinh/g, '\\operatorname{sh}').replace(/\\tanh/g, '\\operatorname{th}')
      .replace(/\\log/g, '\\ln').replace(/\\mathrm{inf}/g, '\\infty').replace(/\\mathrm{Infinity}/g, '\\infty');
  } catch {
    return null;
  }
}
