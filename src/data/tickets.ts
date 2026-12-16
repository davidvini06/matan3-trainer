import { GENERATORS } from '../gen';
import type { Generator, SectionId } from '../lib/types';
import { TICKETS_1 } from './tickets1';
import { TICKETS_2 } from './tickets2';
import { TICKETS_3 } from './tickets3';
import type { Ticket } from './ticketTypes';

export type { Ticket } from './ticketTypes';

export const TICKETS: Ticket[] = [...TICKETS_1, ...TICKETS_2, ...TICKETS_3];

export function ticketByN(n: number): Ticket | undefined {
  return TICKETS.find((t) => t.n === n);
}

/** Генераторы, связанные с билетом. */
export function gensOfTicket(n: number): Generator[] {
  return GENERATORS.filter((g) => g.tickets.includes(n));
}

export const SECTIONS: { id: SectionId; letter: string; title: string; short: string }[] = [
  { id: 'A', letter: 'А', title: 'Двойные интегралы', short: 'Двойные интегралы' },
  { id: 'B', letter: 'Б', title: 'Криволинейные интегралы, формула Грина', short: 'КРИ, Грин' },
  { id: 'V', letter: 'В', title: 'Комплексные числа и функции, Коши–Риман', short: 'ФКП: функции' },
  { id: 'G', letter: 'Г', title: 'Интегрирование в комплексной области', short: 'ФКП: интегралы' },
  { id: 'D', letter: 'Д', title: 'Ряды Лорана, вычеты, приложения', short: 'Лоран, вычеты' },
  { id: 'E', letter: 'Е', title: 'Ряды Фурье', short: 'Ряды Фурье' },
];

export function sectionMeta(id: SectionId) {
  return SECTIONS.find((s) => s.id === id)!;
}

/** Карточки: формулы из билетов + вопросы самопроверки. */
export interface Card { id: string; ticket: number; front: string; back: string; kind: 'formula' | 'question' }

export const CARDS: Card[] = TICKETS.flatMap((t) => [
  ...t.formulas.map((f, i) => ({ id: `f${t.n}.${i}`, ticket: t.n, front: f.name, back: `$$${f.tex}$$`, kind: 'formula' as const })),
  ...t.questions.map((q, i) => ({ id: `q${t.n}.${i}`, ticket: t.n, front: q.q, back: q.a, kind: 'question' as const })),
]);
