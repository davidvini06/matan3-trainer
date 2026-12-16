import type { Deck } from '../lib/leitner';

export interface TypeStat {
  attempts: number;
  correct: number;
  /** Подряд верных (для «слабых мест»). */
  streak: number;
  lastAt: number;
}

export type WorkId = 'kr1' | 'kr2' | 'kr3' | 'kr4' | 'exam';

export interface MockTask {
  /** Генератор и зерно — задача воспроизводится из них. */
  gen: string;
  seed: number;
  points: number;
  /** Подпись «Задача 4–5 (Грин)». */
  title: string;
}

export interface MockState {
  work: WorkId;
  startedAt: number;
  minutes: number;
  tasks: MockTask[];
  /** Ввод: индекс задачи → значения полей. */
  inputs: Record<number, string[][]>;
  /** Самооценка (поля «self», теория в экзамене): индекс → верно. */
  selfMarks: Record<number, boolean>;
  /** Экзамен: номер теоретического билета. */
  ticket?: number;
  finishedAt: number | null;
}

export interface MockResult {
  work: WorkId;
  finishedAt: number;
  score: number;
  total: number;
  /** Генераторы, где были ошибки. */
  wrong: string[];
}

export interface Settings {
  theme: 'dark' | 'light';
  /** Длительность пробной КР, минут. */
  mockMinutes: number;
  /** Экзамен из 5 задач (В и Г объединены) или из 6. */
  examTasks: 5 | 6;
}

export interface AppState {
  version: 1;
  stats: Record<string, TypeStat>;
  /** Последние зёрна по генераторам — чтобы варианты не повторялись. */
  recent: Record<string, number[]>;
  /** Карточки формул и вопросов (Лейтнер). */
  cards: Deck;
  /** Самооценка по билетам: номер → коробка Лейтнера. */
  tickets: Deck;
  mock: MockState | null;
  history: MockResult[];
  settings: Settings;
}

export const STORAGE_KEY = 'matan3-trainer:v1';
export const RECENT_LIMIT = 40;

export function emptyState(): AppState {
  return {
    version: 1,
    stats: {},
    recent: {},
    cards: {},
    tickets: {},
    mock: null,
    history: [],
    settings: { theme: 'dark', mockMinutes: 80, examTasks: 6 },
  };
}

const obj = <T,>(v: unknown, fallback: T): T => (v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : fallback);

/** Объединяет сохранённое состояние с пустым — на случай старых или повреждённых данных. */
export function restoreState(saved: unknown): AppState {
  const base = emptyState();
  if (!saved || typeof saved !== 'object' || (saved as AppState).version !== 1) return base;
  const s = saved as Partial<AppState>;
  const settings = { ...base.settings, ...obj(s.settings, {}) };
  if (settings.theme !== 'dark' && settings.theme !== 'light') settings.theme = 'dark';
  if (!(settings.mockMinutes > 0 && settings.mockMinutes <= 300)) settings.mockMinutes = 80;
  if (settings.examTasks !== 5 && settings.examTasks !== 6) settings.examTasks = 6;
  return {
    version: 1,
    stats: obj(s.stats, base.stats),
    recent: obj(s.recent, base.recent),
    cards: obj(s.cards, base.cards),
    tickets: obj(s.tickets, base.tickets),
    mock: s.mock && typeof s.mock === 'object' && Array.isArray(s.mock.tasks) ? s.mock : null,
    history: Array.isArray(s.history) ? s.history.filter((h) => h && typeof h === 'object') : [],
    settings,
  };
}

export function recordAttempt(s: AppState, gen: string, correct: boolean, at = Date.now()): AppState {
  const prev = s.stats[gen] ?? { attempts: 0, correct: 0, streak: 0, lastAt: 0 };
  return {
    ...s,
    stats: {
      ...s.stats,
      [gen]: { attempts: prev.attempts + 1, correct: prev.correct + (correct ? 1 : 0), streak: correct ? prev.streak + 1 : 0, lastAt: at },
    },
  };
}

export function rememberSeed(s: AppState, gen: string, seed: number): AppState {
  const list = (s.recent[gen] ?? []).filter((x) => x !== seed);
  return { ...s, recent: { ...s.recent, [gen]: [...list, seed].slice(-RECENT_LIMIT) } };
}

/** Доля верных с учётом малого числа попыток (сглаживание к 0). */
export function mastery(st: TypeStat | undefined): number {
  if (!st || st.attempts === 0) return 0;
  const rate = st.correct / st.attempts;
  const confidence = Math.min(1, st.attempts / 4);
  return Math.min(1, rate * confidence + Math.min(st.streak, 3) * 0.05);
}
