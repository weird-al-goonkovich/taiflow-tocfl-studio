/**
 * Offline greedy forward longest-match Chinese word tokenizer.
 * Uses an in-memory Set of local dictionary keys (curated TOCFL/STEM + 120k+ CC-CEDICT)
 * while preserving Latin words (e.g., "7-Eleven", "Q&A", "[S]"), numbers, and punctuation verbatim.
 */
import { isCjkChar } from '../utils/zhTw';
import { TAIWAN_PRONUNCIATION_OVERRIDES } from '../data/taiwanPronunciationOverrides';
import { pinyinPhraseToZhuyin } from './pinyinToZhuyin';

const localKeySet = new Set<string>();
const localEntryMap = new Map<
  string,
  { t: string; p: string; z: string; e: string; level?: string; domain?: string; textbook?: string }
>();

let maxWordLen = 8;

// Pre-seed Taiwan MOE pronunciation override words at module load so they always segment intact
for (const [t, p] of Object.entries(TAIWAN_PRONUNCIATION_OVERRIDES)) {
  localKeySet.add(t);
  localEntryMap.set(t, { t, p, z: pinyinPhraseToZhuyin(p), e: '' });
}

export function registerDictionaryEntries(
  entries: {
    t: string;
    p: string;
    z: string;
    e: string;
    level?: string;
    domain?: string;
    textbook?: string;
  }[],
  overwrite = false
) {
  for (const item of entries) {
    if (!item.t) continue;
    localKeySet.add(item.t);
    const len = Array.from(item.t).length;
    if (len > maxWordLen && len <= 12) maxWordLen = len;
    if (overwrite || !localEntryMap.has(item.t)) {
      localEntryMap.set(item.t, item);
    }
  }
}

export function getInMemoryDictEntry(word: string) {
  return localEntryMap.get(word);
}

export function getInMemoryDictSize(): number {
  return localEntryMap.size;
}

export interface SegmentedToken {
  text: string;
  isCjk: boolean;
}

export function segmentMixedText(text: string): SegmentedToken[] {
  if (!text) return [];
  const chars = Array.from(text);
  const tokens: SegmentedToken[] = [];
  let i = 0;

  while (i < chars.length) {
    if (!isCjkChar(chars[i])) {
      let j = i + 1;
      while (j < chars.length && !isCjkChar(chars[j])) j++;
      tokens.push({ text: chars.slice(i, j).join(''), isCjk: false });
      i = j;
      continue;
    }

    // Greedy forward longest-match on CJK span
    let matchedLen = 1;
    const limit = Math.min(maxWordLen, chars.length - i);
    for (let len = limit; len >= 2; len--) {
      const candidate = chars.slice(i, i + len).join('');
      if (localKeySet.has(candidate)) {
        matchedLen = len;
        break;
      }
    }
    tokens.push({ text: chars.slice(i, i + matchedLen).join(''), isCjk: true });
    i += matchedLen;
  }

  return tokens;
}
