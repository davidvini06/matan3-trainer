import { GENERATORS, gensOf } from '../gen';
import { TICKETS } from '../data/tickets';
import { workGens } from '../data/works';
import { boxOf, LEARNED_BOX } from '../lib/leitner';
import type { SectionId } from '../lib/types';
import { type AppState, mastery, type WorkId } from './appState';

export function genMastery(s: AppState, gen: string): number {
  return mastery(s.stats[gen]);
}

export function sectionMastery(s: AppState, sec: SectionId): number {
  const gens = gensOf(sec);
  return gens.reduce((a, g) => a + genMastery(s, g.id), 0) / Math.max(1, gens.length);
}

/** Готовность к работе: средняя освоенность типов задач (+ последняя пробная КР с весом 0,3). */
export function readiness(s: AppState, work: WorkId): number {
  const gens = workGens(work);
  let r = gens.reduce((a, g) => a + genMastery(s, g), 0) / Math.max(1, gens.length);
  const last = [...s.history].reverse().find((h) => h.work === work);
  if (last) r = 0.7 * r + 0.3 * (last.score / Math.max(1, last.total));
  if (work === 'exam') r = 0.75 * r + 0.25 * ticketsLearned(s) / TICKETS.length;
  return Math.min(1, r);
}

export function ticketsLearned(s: AppState): number {
  return TICKETS.filter((t) => boxOf(s.tickets, String(t.n)) >= LEARNED_BOX - 1).length;
}

/** Слабые места: решали, но плохо; затем — ещё не решали (из КР в первую очередь). */
export function weakGens(s: AppState, limit = 6): string[] {
  const tried = GENERATORS.filter((g) => (s.stats[g.id]?.attempts ?? 0) > 0)
    .map((g) => ({ id: g.id, m: genMastery(s, g.id) }))
    .filter((x) => x.m < 0.7)
    .sort((a, b) => a.m - b.m)
    .map((x) => x.id);
  const fresh = GENERATORS.filter((g) => !s.stats[g.id]).map((g) => g.id);
  return [...tried, ...fresh].slice(0, limit);
}

export function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}
