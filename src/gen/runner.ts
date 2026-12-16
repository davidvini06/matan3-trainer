/**
 * Сборка задачи по генератору и зерну. Каждый вариант проходит самопроверку:
 *  • эталон каждого поля, введённый «как ученик», принимается проверкой;
 *  • эталон совпадает с независимо посчитанным значением (квадратура, подстановка, контурный интеграл).
 * Некрасивый вариант (NotNice) или расхождение — вариант отбрасывается, берётся следующий.
 */
import { checkField, compilePieces, referenceInput, sameRegion } from '../lib/check';
import { NotNice } from '../lib/exact';
import { compile } from '../lib/expr';
import { near } from '../lib/numeric';
import { Rng } from '../lib/random';
import type { Field, Generator, Problem } from '../lib/types';

export class Mismatch extends Error {}

export const stats = { mismatches: 0, rejects: 0, lastMismatch: '' };

/** Самопроверка одного поля. Бросает Mismatch. */
export function verifyField(f: Field): void {
  const fail = (msg: string) => { throw new Mismatch(`${f.label}: ${msg}`); };
  if (checkField(f, referenceInput(f)).status !== 'correct') fail('эталон не принимается проверкой');
  switch (f.kind) {
    case 'num':
      if (f.check) {
        const c = compile(f.value, []);
        if (!c.ok || !near(c.at([]), f.check, 1e-6)) fail(`эталон ${f.value} ≠ проверка ${f.check.re}+${f.check.im}i`);
      }
      break;
    case 'expr':
      if (f.check) {
        const c = compile(f.value, f.vars);
        if (!c.ok) fail('эталон не разобрался');
        else for (const p of f.points) {
          const a = c.at(p), b = f.check(p);
          if (b.isFinite() && !near(a, b, 1e-6)) fail(`эталон ≠ проверка в точке ${JSON.stringify(p)}`);
        }
      }
      break;
    case 'multi':
      if (f.check) {
        for (const br of f.branches) {
          const c = compile(br, ['k']);
          if (!c.ok) fail('серия не разобралась');
          else for (const k of [-2, -1, 0, 1, 2]) if (!(f.check(c.at([k])) < 1e-7)) fail(`подстановка серии ${br} при k=${k}`);
        }
      }
      break;
    case 'region': {
      const a = compilePieces(f.answer, f.outer), b = compilePieces(f.ref, f.refOuter);
      if (typeof a === 'string' || typeof b === 'string' || !sameRegion(a, f.outer, b, f.refOuter)) fail('области не совпадают');
      break;
    }
    default:
      break;
  }
}

const cache = new Map<string, Problem>();

export function makeProblem(gen: Generator, seed: number): Problem {
  const key = `${gen.id}:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rng = new Rng(seed);
  for (let attempt = 0; attempt < 300; attempt++) {
    try {
      const p = gen.build(rng);
      for (const f of p.fields) verifyField(f);
      const out: Problem = { ...p, gen: gen.id, seed, section: gen.section };
      if (cache.size > 300) cache.clear();
      cache.set(key, out);
      return out;
    } catch (e) {
      if (e instanceof NotNice) { stats.rejects++; continue; }
      if (e instanceof Mismatch) { stats.mismatches++; stats.lastMismatch = `${gen.id}: ${e.message}`; continue; }
      throw e;
    }
  }
  throw new Error(`Генератор ${gen.id} не смог построить вариант (seed ${seed})`);
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
