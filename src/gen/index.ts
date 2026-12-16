import type { Generator, SectionId } from '../lib/types';
import { SECTION_A } from './A';
import { B_GREEN_LINKED, SECTION_B } from './B';
import { SECTION_D } from './D';
import { E_KR4, SECTION_E } from './E';
import { SECTION_G } from './G';
import { SECTION_V } from './V';

export const GENERATORS: Generator[] = [...SECTION_A, ...SECTION_B, ...SECTION_V, ...SECTION_G, ...SECTION_D, ...SECTION_E];
/** Скрытые генераторы (только для пробных КР). */
export const HIDDEN: Generator[] = [B_GREEN_LINKED, E_KR4];

export const GEN_BY_ID: Record<string, Generator> = Object.fromEntries([...GENERATORS, ...HIDDEN].map((g) => [g.id, g]));

export function gensOf(section: SectionId): Generator[] {
  return GENERATORS.filter((g) => g.section === section);
}
