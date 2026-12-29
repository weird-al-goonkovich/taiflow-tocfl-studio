#!/usr/bin/env node
/**
 * HARD BUILD-TIME GRAMMAR DATA QUALITY GATE (scripts/validate-grammar.mjs)
 * Fails `npm run build` if ANY grammar entry contains:
 *  - CID/ASCII-shifted garbage (\, ǀ, ӿ, ӽ, ¶, 3OHDVH, MonthsoftheYear, DaysoftheMonth, mashed Pinyin)
 *  - Generic stub meanings ("grammar pattern", "Official OCAC TCML syllabus pattern")
 *  - Empty howToUse, commonMistake (dontSay/sayInstead), or context passage
 *  - Missing syntactic slot notation (S, V, O, VO, Adj, Adv, etc.)
 *  - Invalid category
 */
import fs from 'node:fs';
import path from 'node:path';

const GRAMMAR_PATH = path.join(process.cwd(), 'public', 'data', 'tbcl-2026-grammar.json');

const VALID_CATEGORIES = new Set([
  'Verbs & Existence',
  'Questions & Numbers',
  'Time & Dates',
  'Adverbs',
  'Conjunctions',
  'Prepositions & Location',
  'Complements',
  'Aspect & Particles',
  'Comparisons',
  'Passive & Disposal (把/被)',
  'Sentence Patterns',
  'Formal & Academic',
]);

const CID_GARBAGE_RE = /[\\|ǀӿӽ¶]|3OHDVH|MonthsoftheYear|DaysoftheMonth|[A-Z]{5,}/;
const MASHED_PINYIN_RE = /[\u4e00-\u9fff][āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]|[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][\u4e00-\u9fff]/;
const STUB_MEANING_RE = /grammar pattern|Official OCAC TCML syllabus pattern|B\d Lesson \d+/i;
const SLOT_TAG_RE = /\[(S|V|O|VO|Adj|Adv|Vaux|Prep|Conj|Ptc|Num|MW|N|NP|VP|Time|Place|Duration|QPr|Clause|A|B|Choice|Agent|Result|Complement)[^\]]*\]/;

function main() {
  if (!fs.existsSync(GRAMMAR_PATH)) {
    console.error('FAIL: Missing public/data/tbcl-2026-grammar.json');
    process.exit(1);
  }
  const items = JSON.parse(fs.readFileSync(GRAMMAR_PATH, 'utf8'));
  const errors = [];
  const byLevel = {};
  const byCategory = {};

  for (const g of items) {
    const id = g.id || '(no-id)';
    byLevel[g.level] = (byLevel[g.level] || 0) + 1;
    byCategory[g.category] = (byCategory[g.category] || 0) + 1;

    if (!g.pattern || !/[\u4e00-\u9fff]/.test(g.pattern)) {
      errors.push(`${id}: pattern missing CJK ("${g.pattern}")`);
    }
    if (CID_GARBAGE_RE.test(g.pattern || '') || CID_GARBAGE_RE.test(g.meaning || '') || CID_GARBAGE_RE.test(g.formula || '')) {
      errors.push(`${id}: CID-garbled text detected in "${g.pattern}"`);
    }
    if (MASHED_PINYIN_RE.test(g.pattern || '')) {
      errors.push(`${id}: mashed Pinyin in pattern title "${g.pattern}"`);
    }
    if (!g.meaning || STUB_MEANING_RE.test(g.meaning)) {
      errors.push(`${id}: generic/empty meaning "${g.meaning}"`);
    }
    if (!Array.isArray(g.howToUse) || g.howToUse.length < 2) {
      errors.push(`${id}: howToUse must have >= 2 rules`);
    }
    if (!g.formula || !SLOT_TAG_RE.test(g.formula)) {
      errors.push(`${id}: formula missing syntactic slot tags ("${g.formula}")`);
    }
    if (!g.dontSay || !g.sayInstead || !/[\u4e00-\u9fff]/.test(g.dontSay) || !/[\u4e00-\u9fff]/.test(g.sayInstead)) {
      errors.push(`${id}: missing real Traditional Chinese dontSay/sayInstead`);
    }
    if (!g.passage?.zh || !g.passage?.en || g.passage.zh.length < 10) {
      errors.push(`${id}: missing context passage`);
    }
    if (!VALID_CATEGORIES.has(g.category)) {
      errors.push(`${id}: invalid category "${g.category}"`);
    }
  }

  console.log(JSON.stringify({
    validatedTotal: items.length,
    errorsCount: errors.length,
    byLevel,
    byCategory,
  }, null, 2));

  if (errors.length > 0) {
    console.error('GRAMMAR VALIDATION FAILED (first 15 errors):');
    for (const e of errors.slice(0, 15)) console.error(' -', e);
    process.exit(1);
  }
  console.log('✓ GRAMMAR VALIDATION PASSED: 0 garbled entries, 0 stubs, 100% formulas/howToUse/mistakes/passages verified.');
}

main();
