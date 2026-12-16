import type { SectionId } from '../lib/types';

/** Билет экзаменационной программы. Тексты — с формулами $…$ и $$…$$ (RichText). */
export interface Ticket {
  n: number;
  title: string;
  section: SectionId;
  /** Краткая теория: определения и утверждения. Абзацы через пустую строку. */
  theory: string;
  /** Формулы «в рамке» — их же учат карточки. */
  formulas: { name: string; tex: string }[];
  /** Доказательство или вывод (если на экзамене его спрашивают). */
  proof?: string;
  know: string[];
  can: string[];
  /** Вопросы для самопроверки с ответами. */
  questions: { q: string; a: string }[];
}

export const r = String.raw;
