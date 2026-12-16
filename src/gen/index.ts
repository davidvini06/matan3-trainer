import type { Generator, SectionId } from '../lib/types';
import { SECTION_A } from './A';
import { B_GREEN_LINKED, SECTION_B } from './B';

export const GENERATORS: Generator[] = [...SECTION_A, ...SECTION_B];
/** Скрытые генераторы (только для пробных КР). */
export const HIDDEN: Generator[] = [B_GREEN_LINKED];

export const GEN_BY_ID: Record<string, Generator> = Object.fromEntries([...GENERATORS, ...HIDDEN].map((g) => [g.id, g]));

export function gensOf(section: SectionId): Generator[] {
  return GENERATORS.filter((g) => g.section === section);
}
