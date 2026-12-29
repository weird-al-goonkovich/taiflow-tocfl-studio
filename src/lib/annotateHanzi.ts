/**
 * Automatic 100% offline Hanzi annotation engine.
 * Priority: TAIWAN_PRONUNCIATION_OVERRIDES -> Local Dictionary (Curated + CC-CEDICT) -> pinyin-pro -> deterministic Pinyin-to-Zhuyin.
 */
import { pinyin as pinyinPro } from 'pinyin-pro';
import { TAIWAN_PRONUNCIATION_OVERRIDES } from '../data/taiwanPronunciationOverrides';
import { extractToneAndPlain, pinyinSyllableToZhuyin } from './pinyinToZhuyin';
import { getInMemoryDictEntry, segmentMixedText } from './offlineSegmenter';

export interface AnnotatedChar {
  char: string;
  pinyin: string;
  zhuyin: string;
  tone: 1 | 2 | 3 | 4 | 5;
}

export interface AnnotatedSegment {
  text: string;
  isCjk: boolean;
  chars?: AnnotatedChar[];
}

function resolveWordSyllables(word: string): { pinyins: string[]; zhuyins: string[] } {
  const chars = Array.from(word);

  // 1. Taiwan MOE pronunciation & polyphone override (exact word match)
  const override = TAIWAN_PRONUNCIATION_OVERRIDES[word];
  if (override) {
    const py = override.split(/\s+/).filter(Boolean);
    if (py.length === chars.length) {
      return { pinyins: py, zhuyins: py.map((s) => pinyinSyllableToZhuyin(s)) };
    }
  }

  // 2. For multi-character words, check Local curated + CC-CEDICT dictionary
  // (Skip single-char CC-CEDICT lookup so rare polyphone entries like 說=shuì or 還=huán never override safe defaults!)
  if (chars.length >= 2) {
    const dictHit = getInMemoryDictEntry(word);
    if (dictHit?.p) {
      const py = dictHit.p.trim().split(/\s+/).filter(Boolean);
      if (py.length === chars.length) {
        const zy = dictHit.z ? dictHit.z.trim().split(/\s+/).filter(Boolean) : [];
        return {
          pinyins: py,
          zhuyins: zy.length === chars.length ? zy : py.map((s) => pinyinSyllableToZhuyin(s)),
        };
      }
    }
  }

  // 3. pinyin-pro polyphone-aware fallback, applying safe single-char Taiwan overrides for known traps
  const pyArr = pinyinPro(word, { type: 'array', toneType: 'symbol', nonZh: 'consecutive' });
  const pinyins = chars.map((ch, idx) => {
    if (chars.length === 1 && TAIWAN_PRONUNCIATION_OVERRIDES[ch]) {
      return TAIWAN_PRONUNCIATION_OVERRIDES[ch];
    }
    return pyArr[idx] || '';
  });
  const zhuyins = pinyins.map((s) => pinyinSyllableToZhuyin(s));
  return { pinyins, zhuyins };
}

export function annotateTextOffline(text: string, pinyinOverride?: string): AnnotatedSegment[] {
  if (!text) return [];
  const rawTokens = segmentMixedText(text);

  // If explicit pinyinOverride matches total CJK char count, align directly
  const overrideSyllables = pinyinOverride
    ? pinyinOverride.trim().split(/\s+/).filter(Boolean)
    : null;
  const totalCjkChars = rawTokens.reduce(
    (sum, tok) => sum + (tok.isCjk ? Array.from(tok.text).length : 0),
    0
  );
  const useExactOverride =
    Boolean(overrideSyllables) && overrideSyllables!.length === totalCjkChars && totalCjkChars > 0;

  let overrideCursor = 0;

  return rawTokens.map((tok) => {
    if (!tok.isCjk) {
      return { text: tok.text, isCjk: false };
    }

    const chars = Array.from(tok.text);
    let pinyins: string[];
    let zhuyins: string[];

    if (useExactOverride) {
      pinyins = overrideSyllables!.slice(overrideCursor, overrideCursor + chars.length);
      overrideCursor += chars.length;
      zhuyins = pinyins.map((s) => pinyinSyllableToZhuyin(s));
    } else {
      const resolved = resolveWordSyllables(tok.text);
      pinyins = resolved.pinyins;
      zhuyins = resolved.zhuyins;
    }

    const annotatedChars: AnnotatedChar[] = chars.map((ch, idx) => {
      const py = pinyins[idx] || '';
      const zy = zhuyins[idx] || '';
      const { tone } = extractToneAndPlain(py);
      return { char: ch, pinyin: py, zhuyin: zy, tone };
    });

    return {
      text: tok.text,
      isCjk: true,
      chars: annotatedChars,
    };
  });
}

export function getPhrasePinyinAndZhuyinOffline(phrase: string): {
  pinyin: string;
  zhuyin: string;
} {
  const segs = annotateTextOffline(phrase);
  const py: string[] = [];
  const zy: string[] = [];
  for (const s of segs) {
    if (s.isCjk && s.chars) {
      for (const c of s.chars) {
        if (c.pinyin) py.push(c.pinyin);
        if (c.zhuyin) zy.push(c.zhuyin);
      }
    }
  }
  return { pinyin: py.join(' '), zhuyin: zy.join(' ') };
}
