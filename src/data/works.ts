import { gensOf } from '../gen';
import type { Rng } from '../lib/random';
import type { MockTask, WorkId } from '../state/appState';

export interface WorkDef {
  id: WorkId;
  title: string;
  topics: string;
  /** Состав: задачи с генераторами; seedGroup — задачи с одной группой получают одинаковое зерно. */
  slots: { title: string; gens: string[]; points: number; seedGroup?: number }[];
}

export const WORKS: WorkDef[] = [
  {
    id: 'kr1', title: 'КР №1', topics: 'Двойные и криволинейные интегралы (разделы А, Б)',
    slots: [
      { title: 'Двойной интеграл по области', gens: ['a-region'], points: 1 },
      { title: 'Смена порядка интегрирования', gens: ['a-order'], points: 1 },
      { title: 'Объём тела', gens: ['a-volume'], points: 1 },
      { title: 'КРИ-2 по контуру (параметризация)', gens: ['b-closed'], points: 1, seedGroup: 1 },
      { title: 'Тот же интеграл по формуле Грина', gens: ['b-green-kr'], points: 1, seedGroup: 1 },
    ],
  },
  {
    id: 'kr2', title: 'КР №2', topics: 'Комплексные функции и интегралы (разделы В, Г)',
    slots: [
      { title: 'Логарифм или степень', gens: ['v-ln'], points: 1 },
      { title: 'Уравнение', gens: ['v-eq'], points: 1 },
      { title: 'Восстановление голоморфной функции', gens: ['v-harmonic'], points: 1 },
      { title: 'Интеграл по кривой', gens: ['g-param'], points: 1 },
    ],
  },
  {
    id: 'kr3', title: 'КР №3', topics: 'Ряды Лорана и вычеты (раздел Д)',
    slots: [
      { title: 'Ряды Лорана и вычеты', gens: ['d-laurent'], points: 1 },
      { title: 'Особые точки, вычеты', gens: ['d-singular'], points: 1 },
      { title: 'Интеграл по контуру', gens: ['d-contour'], points: 1 },
      { title: 'Несобственный интеграл', gens: ['d-improper'], points: 1 },
    ],
  },
  {
    id: 'kr4', title: 'КР №4', topics: 'Ряды Фурье (раздел Е)',
    slots: [
      { title: 'Разложение, сумма ряда, Парсеваль', gens: ['e-kr4'], points: 3 },
    ],
  },
];

export function workDef(id: WorkId): WorkDef | undefined {
  return WORKS.find((w) => w.id === id);
}

export function buildWorkTasks(def: WorkDef, rng: Rng): MockTask[] {
  const groupSeeds = new Map<number, number>();
  return def.slots.map((s) => {
    let seed = rng.int(1, 2 ** 31 - 1);
    if (s.seedGroup !== undefined) {
      if (!groupSeeds.has(s.seedGroup)) groupSeeds.set(s.seedGroup, seed);
      seed = groupSeeds.get(s.seedGroup)!;
    }
    return { gen: rng.pick(s.gens), seed, points: s.points, title: s.title };
  });
}

/** Задачи экзамена: по одной на раздел; в варианте из 5 задач В и Г объединены. */
const EXAM_POOL: Record<string, string[]> = {
  A: ['a-region', 'a-order', 'a-polar', 'a-volume', 'a-apps'],
  B: ['b-kri1', 'b-kri2', 'b-closed', 'b-green', 'b-potential'],
  V: ['v-ln', 'v-eq', 'v-cr', 'v-harmonic'],
  G: ['g-param', 'g-antider', 'g-cauchy'],
  D: ['d-laurent', 'd-singular', 'd-contour', 'd-improper'],
  E: ['e-series', 'e-sum', 'e-parseval', 'e-kr4'],
};

const EXAM_TITLES: Record<string, string> = { A: 'А. Двойные интегралы', B: 'Б. Криволинейные интегралы', V: 'В. Функции комплексной переменной', G: 'Г. Интегралы в комплексной области', D: 'Д. Ряды Лорана, вычеты', E: 'Е. Ряды Фурье', VG: 'В+Г. ТФКП' };

export function buildExamTasks(n: 5 | 6, rng: Rng): MockTask[] {
  const order = n === 6 ? ['A', 'B', 'V', 'G', 'D', 'E'] : ['A', 'B', 'VG', 'D', 'E'];
  return order.map((k) => {
    const pool = k === 'VG' ? [...EXAM_POOL.V, ...EXAM_POOL.G] : EXAM_POOL[k];
    const gen = rng.pick(pool);
    return { gen, seed: rng.int(1, 2 ** 31 - 1), points: 2, title: EXAM_TITLES[k] };
  });
}

/** Все генераторы, участвующие в КР (для «готовности»). */
export function workGens(id: WorkId): string[] {
  if (id === 'exam') return Object.values(EXAM_POOL).flat();
  const def = workDef(id)!;
  return [...new Set(def.slots.flatMap((s) => s.gens.map((g) => (g === 'b-green-kr' ? 'b-green' : g === 'e-kr4' ? 'e-series' : g))))];
}

export { gensOf };
