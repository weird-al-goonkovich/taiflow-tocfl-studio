/**
 * Deterministic Hanyu Pinyin -> Taiwan Zhuyin (Bopomofo / 注音符號) converter.
 * Works 100% offline in both build scripts and browser/Electron runtime.
 */

const TONE_MARKS: Record<string, [string, number]> = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4],
  ü: ['v', 5],
};

const INITIALS: [string, string][] = [
  ['zh', 'ㄓ'], ['ch', 'ㄔ'], ['sh', 'ㄕ'],
  ['b', 'ㄅ'], ['p', 'ㄆ'], ['m', 'ㄇ'], ['f', 'ㄈ'],
  ['d', 'ㄉ'], ['t', 'ㄊ'], ['n', 'ㄋ'], ['l', 'ㄌ'],
  ['g', 'ㄍ'], ['k', 'ㄎ'], ['h', 'ㄏ'],
  ['j', 'ㄐ'], ['q', 'ㄑ'], ['x', 'ㄒ'],
  ['r', 'ㄖ'], ['z', 'ㄗ'], ['c', 'ㄘ'], ['s', 'ㄙ'],
];

const FINALS: Record<string, string> = {
  a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', er: 'ㄦ',
  ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ',
  an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ',
  i: 'ㄧ', ia: 'ㄧㄚ', io: 'ㄧㄛ', ie: 'ㄧㄝ',
  iai: 'ㄧㄞ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', iou: 'ㄧㄡ',
  ian: 'ㄧㄢ', in: 'ㄧㄣ', iang: 'ㄧㄤ', ing: 'ㄧㄥ',
  u: 'ㄨ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ',
  ui: 'ㄨㄟ', uei: 'ㄨㄟ', uan: 'ㄨㄢ', un: 'ㄨㄣ', uen: 'ㄨㄣ',
  uang: 'ㄨㄤ', ueng: 'ㄨㄥ', ong: 'ㄨㄥ',
  v: 'ㄩ', ve: 'ㄩㄝ', van: 'ㄩㄢ', vn: 'ㄩㄣ', iong: 'ㄩㄥ',
};

const ZHUYIN_TONES: Record<number, string> = {
  1: '',
  2: 'ˊ',
  3: 'ˇ',
  4: 'ˋ',
  5: '˙',
};

export function extractToneAndPlain(syllable: string): { plain: string; tone: 1 | 2 | 3 | 4 | 5 } {
  let tone: 1 | 2 | 3 | 4 | 5 = 5;
  let s = syllable.trim().toLowerCase();

  // Handle numbered pinyin like "le4" or "lu:4"
  const numMatch = s.match(/^([a-züv:]+)([1-5])$/);
  if (numMatch) {
    s = numMatch[1].replace(/u:/g, 'v').replace(/ü/g, 'v');
    tone = Number(numMatch[2]) as 1 | 2 | 3 | 4 | 5;
    return { plain: s, tone };
  }

  let out = '';
  for (const ch of s) {
    if (TONE_MARKS[ch]) {
      const [base, t] = TONE_MARKS[ch];
      out += base;
      if (t !== 5) tone = t as 1 | 2 | 3 | 4 | 5;
    } else {
      out += ch;
    }
  }
  return { plain: out.replace(/u:/g, 'v'), tone };
}

export function pinyinSyllableToZhuyin(syllable: string): string {
  const { plain, tone } = extractToneAndPlain(syllable);
  if (!plain || !/^[a-zv]+$/.test(plain)) return syllable;

  let p = plain;
  // Whole-syllable / y, w normalizations
  if (p === 'zhi' || p === 'chi' || p === 'shi' || p === 'ri' || p === 'zi' || p === 'ci' || p === 'si') {
    const init = INITIALS.find(([k]) => p.startsWith(k));
    if (init) return init[1] + ZHUYIN_TONES[tone];
  }
  if (p.startsWith('yu')) {
    p = 'v' + p.slice(2);
  } else if (p.startsWith('yi')) {
    p = 'i' + p.slice(2);
  } else if (p.startsWith('y')) {
    p = 'i' + p.slice(1);
  } else if (p === 'wu') {
    p = 'u';
  } else if (p.startsWith('w')) {
    p = 'u' + p.slice(1);
  }

  let zhuyinInit = '';
  let rest = p;
  for (const [k, z] of INITIALS) {
    if (rest.startsWith(k)) {
      zhuyinInit = z;
      rest = rest.slice(k.length);
      // j, q, x + u -> v (ü)
      if ((k === 'j' || k === 'q' || k === 'x') && rest.startsWith('u')) {
        rest = 'v' + rest.slice(1);
      }
      break;
    }
  }

  const zhuyinFinal = FINALS[rest] ?? '';
  if (!zhuyinInit && !zhuyinFinal) return syllable;
  const mark = ZHUYIN_TONES[tone];
  return tone === 5 ? `${mark}${zhuyinInit}${zhuyinFinal}` : `${zhuyinInit}${zhuyinFinal}${mark}`;
}

export function pinyinPhraseToZhuyin(pinyin: string): string {
  return pinyin
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => pinyinSyllableToZhuyin(s))
    .join(' ');
}
