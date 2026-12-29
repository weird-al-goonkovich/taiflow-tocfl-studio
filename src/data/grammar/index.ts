import type { GrammarCategory, GrammarItem, TocflBand } from '../../types';
import { GRAMMAR_A1 } from './a1';
import { GRAMMAR_A2 } from './a2';
import { GRAMMAR_B1 } from './b1';
import { GRAMMAR_B2 } from './b2';
import { GRAMMAR_C1 } from './c1';
import { GRAMMAR_C2 } from './c2';

export const SEED_GRAMMAR: GrammarItem[] = [
  ...GRAMMAR_A1,
  ...GRAMMAR_A2,
  ...GRAMMAR_B1,
  ...GRAMMAR_B2,
  ...GRAMMAR_C1,
  ...GRAMMAR_C2,
];

export const GRAMMAR_CATEGORIES: GrammarCategory[] = [
  'Conjunctions',
  'Complements',
  'Aspect',
  'Passive/Disposal',
  'Discourse Particles',
  'Technical/Academic',
];

export const TOCFL_BANDS: TocflBand[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export { GRAMMAR_A1, GRAMMAR_A2, GRAMMAR_B1, GRAMMAR_B2, GRAMMAR_C1, GRAMMAR_C2 };
