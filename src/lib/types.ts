import type { Figure } from './figures';
import type { Point } from './expr';
import type { C } from './numeric';

export type SectionId = 'A' | 'B' | 'V' | 'G' | 'D' | 'E';

interface FieldBase {
  label: string;
  /** Эталон в LaTeX — показывается после проверки и в решении. */
  tex: string;
}

/**
 * Число (вещественное или комплексное). value — эталон в синтаксисе mathjs;
 * 'inf' — бесконечность, 'none' — «не существует». special — какие слова разрешено вводить в поле
 * (у всех полей задачи одинаково, чтобы не подсказывать ответ).
 */
export interface NumField extends FieldBase {
  kind: 'num';
  value: string;
  special?: ('inf' | 'none')[];
  /** Независимо посчитанное значение — генератор сверяет с ним value. */
  check?: C;
}

/**
 * Выражение от vars. Сравнение в точках points (координата — число или [re, im] для комплексной переменной).
 * upToConst — с точностью до аддитивной константы (потенциал, первообразная).
 */
export interface ExprField extends FieldBase {
  kind: 'expr';
  vars: string[];
  value: string;
  points: Point[];
  upToConst?: boolean;
  /** LaTeX перед полем: «U(x, y) =». */
  prefix?: string;
  /** Независимая реализация — генератор сверяет с ней value во всех точках. */
  check?: (p: Point) => C;
}

/**
 * Многозначный ответ с целым параметром k: Ln, корни уравнений, a^b.
 * branches — серии эталона; ученик вводит одну или несколько серий через «;» и может писать «±».
 * Проверка: каждое введённое значение (k = −3…3) есть среди эталонных и наоборот.
 */
export interface MultiField extends FieldBase {
  kind: 'multi';
  branches: string[];
  /** Невязка подстановкой (|cos z − a|) — для самопроверки генератора. */
  check?: (z: C) => number;
  /** Конечное множество (корни степени n): k пробегает 0…period−1. */
  period?: number;
}

/** Набор чисел без учёта порядка: «радиусы колец», «точки разрыва». Пустой набор — «нет». */
export interface SetField extends FieldBase {
  kind: 'set';
  values: string[];
}

export interface ChoiceField extends FieldBase {
  kind: 'choice';
  options: { id: string; label: string }[];
  value: string;
}

/** Кусок повторного интеграла: внешняя переменная от from до to, внутренняя — от lo до hi (функции внешней). */
export interface Piece { from: string; to: string; lo: string; hi: string }

/**
 * Смена порядка интегрирования. Ученик задаёт 1–2 повторных интеграла с внешней переменной outer.
 * Верно, если интегралы совпадают с эталоном для нескольких пробных функций f(x, y).
 */
export interface RegionField extends FieldBase {
  kind: 'region';
  outer: 'x' | 'y';
  ref: Piece[];
  refOuter: 'x' | 'y';
  /** Эталон в нужном порядке (внешняя — outer). */
  answer: Piece[];
  maxPieces: number;
}

/** Самооценка (теория, график): ученик сравнивает с эталоном и отмечает «верно/неверно». */
export interface SelfField extends FieldBase {
  kind: 'self';
}

export type Field = NumField | ExprField | MultiField | SetField | ChoiceField | RegionField | SelfField;
export type FieldKind = Field['kind'];

/** График Фурье — данные для интерактивного рисунка. */
export interface FourierPlot {
  /** Куски на основном интервале: [a, b, α, β] — f = αx + β на (a, b). */
  pieces: [number, number, number, number][];
  /** Продолжение: even / odd / none (функция уже задана на всём периоде). */
  ext: 'even' | 'odd' | 'none';
  /** Половина периода L: период 2L. Ряд по cos(πnx/L), sin(πnx/L). Для 'none' — исходный интервал (c, c + 2L). */
  L: number;
  start: number;
  a0: number;
  an: string;
  bn: string;
}

export interface Problem {
  /** Генератор и зерно: по ним задачу можно воспроизвести (пробная КР хранит только их). */
  gen: string;
  seed: number;
  section: SectionId;
  statement: string;
  fields: Field[];
  /** Подсказки по шагам — открываются по одной. */
  hints: string[];
  /** Полное решение по шагам. */
  steps: string[];
  figure?: Figure;
  /** Рисунок в решении (если отличается от рисунка в условии). */
  solutionFigure?: Figure;
  fourier?: FourierPlot;
}

export interface Generator {
  id: string;
  section: SectionId;
  title: string;
  /** Короткое описание для списка типов. */
  blurb: string;
  /** Номер билета программы (1–35), к которому относится тип. */
  tickets: number[];
  build: (rng: import('./random').Rng) => Omit<Problem, 'gen' | 'seed' | 'section'>;
}
