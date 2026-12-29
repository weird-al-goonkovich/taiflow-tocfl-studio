/**
 * Strict Taiwan Traditional Chinese (zh-TW) utilities:
 * - Tone detection & color coding (1st Blue, 2nd Emerald, 3rd Amber, 4th Rose, Neutral Slate)
 * - Mainland-to-Taiwan terminology & Simplified-to-Traditional detection
 * - Hanzi extraction for A4 24x20 practice worksheets
 */

export function detectPinyinTone(syllable: string): 1 | 2 | 3 | 4 | 5 {
  const s = syllable.toLowerCase();
  if (/[āēīōūǖ]/.test(s)) return 1;
  if (/[áéíóúǘ]/.test(s)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(s)) return 3;
  if (/[àèìòùǜ]/.test(s)) return 4;
  return 5;
}

export function getToneColorClass(tone: 1 | 2 | 3 | 4 | 5): string {
  switch (tone) {
    case 1:
      return 'text-blue-600';
    case 2:
      return 'text-emerald-600';
    case 3:
      return 'text-amber-600';
    case 4:
      return 'text-rose-600';
    default:
      return 'text-slate-500';
  }
}

export function getToneHex(tone: 1 | 2 | 3 | 4 | 5): string {
  switch (tone) {
    case 1:
      return '#2563EB';
    case 2:
      return '#059669';
    case 3:
      return '#D97706';
    case 4:
      return '#E11D48';
    default:
      return '#64748B';
  }
}

export function splitPinyinSyllables(pinyin: string): string[] {
  return pinyin
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function stripToneMarks(pinyin: string): string {
  return pinyin
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function isCjkChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x20000 && code <= 0x2a6df)
  );
}

export function extractHanziChars(
  input: string,
  options: { removeDuplicates: boolean; stripPunctuation: boolean }
): string[] {
  const chars = Array.from(input.trim());
  const filtered = options.stripPunctuation
    ? chars.filter((c) => isCjkChar(c))
    : chars.filter((c) => c.trim().length > 0);
  if (!options.removeDuplicates) return filtered;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of filtered) {
    if (!seen.has(c)) {
      seen.add(c);
      out.push(c);
    }
  }
  return out;
}

/**
 * Mainland-to-Taiwan terminology & Simplified redirect rules for offline linter & dictionary redirect.
 */
export interface TaiwanSwapRule {
  mainland: string;
  taiwan: string;
  reason: string;
  category: 'Taiwan Localization' | 'Traditional Script';
}

export const TAIWAN_SWAP_RULES: TaiwanSwapRule[] = [
  { mainland: '芯片', taiwan: '晶片', reason: 'Taiwan semiconductor term uses 晶片 (jīngpiàn).', category: 'Taiwan Localization' },
  { mainland: '晶體管', taiwan: '電晶體', reason: 'Taiwan electronics term is 電晶體 (diànjīngtǐ).', category: 'Taiwan Localization' },
  { mainland: '晶体管', taiwan: '電晶體', reason: 'Taiwan electronics term is 電晶體 (diànjīngtǐ).', category: 'Taiwan Localization' },
  { mainland: '激光', taiwan: '雷射', reason: 'Taiwan uses 雷射 (léishè) for laser.', category: 'Taiwan Localization' },
  { mainland: '軟件', taiwan: '軟體', reason: 'Taiwan IT terminology uses 軟體 (ruǎntǐ).', category: 'Taiwan Localization' },
  { mainland: '软件', taiwan: '軟體', reason: 'Taiwan IT terminology uses 軟體 (ruǎntǐ).', category: 'Taiwan Localization' },
  { mainland: '硬件', taiwan: '硬體', reason: 'Taiwan IT terminology uses 硬體 (yìngtǐ).', category: 'Taiwan Localization' },
  { mainland: '程序', taiwan: '程式', reason: 'In Taiwan, computer programs are 程式 (chéngshì).', category: 'Taiwan Localization' },
  { mainland: '地鐵', taiwan: '捷運', reason: 'Taiwan rapid transit is 捷運 (jiéyùn / MRT).', category: 'Taiwan Localization' },
  { mainland: '地铁', taiwan: '捷運', reason: 'Taiwan rapid transit is 捷運 (jiéyùn / MRT).', category: 'Taiwan Localization' },
  { mainland: '盒飯', taiwan: '便當', reason: 'Taiwan uses 便當 (biàndāng) for bento/boxed meal.', category: 'Taiwan Localization' },
  { mainland: '視頻', taiwan: '影片', reason: 'Taiwan uses 影片 (yǐngpiàn) for video.', category: 'Taiwan Localization' },
  { mainland: '视频', taiwan: '影片', reason: 'Taiwan uses 影片 (yǐngpiàn) for video.', category: 'Taiwan Localization' },
  { mainland: '信息', taiwan: '資訊', reason: 'Taiwan uses 資訊 (zīxùn) for information / 訊息 for message.', category: 'Taiwan Localization' },
  { mainland: '光刻', taiwan: '微影', reason: 'Taiwan semiconductor fabs use 微影 (wéiyǐng) or 曝光 for lithography.', category: 'Taiwan Localization' },
  { mainland: '納米', taiwan: '奈米', reason: 'Taiwan SI prefix for nano- is 奈米 (nàimǐ).', category: 'Taiwan Localization' },
  { mainland: '纳米', taiwan: '奈米', reason: 'Taiwan SI prefix for nano- is 奈米 (nàimǐ).', category: 'Taiwan Localization' },
  { mainland: '服務器', taiwan: '伺服器', reason: 'Taiwan uses 伺服器 (sìfúqì) for server.', category: 'Taiwan Localization' },
  { mainland: '計算機', taiwan: '電腦', reason: 'Taiwan uses 電腦 (diànnǎo) for computer (計算機 means calculator).', category: 'Taiwan Localization' },
  { mainland: '出租車', taiwan: '計程車', reason: 'Taiwan uses 計程車 (jìchéngchē) for taxi.', category: 'Taiwan Localization' },
  { mainland: '公交車', taiwan: '公車', reason: 'Taiwan uses 公車 (gōngchē) for city bus.', category: 'Taiwan Localization' },
  { mainland: '早上好', taiwan: '早安', reason: 'Natural Taiwan greeting is 早安 (zǎoān).', category: 'Taiwan Localization' },
  { mainland: '晚上好', taiwan: '晚安', reason: 'Taiwan uses 晚安 (wǎnān) or 你好.', category: 'Taiwan Localization' },
  { mainland: '半導體', taiwan: '半導體', reason: 'Already Taiwan Traditional.', category: 'Traditional Script' },
  { mainland: '半导体', taiwan: '半導體', reason: 'Convert Simplified to Taiwan Traditional 半導體.', category: 'Traditional Script' },
  { mainland: '晶圆', taiwan: '晶圓', reason: 'Convert Simplified to Taiwan Traditional 晶圓.', category: 'Traditional Script' },
  { mainland: '蚀刻', taiwan: '蝕刻', reason: 'Convert Simplified to Taiwan Traditional 蝕刻.', category: 'Traditional Script' },
  { mainland: '矩阵', taiwan: '矩陣', reason: 'Convert Simplified to Taiwan Traditional 矩陣.', category: 'Traditional Script' },
  { mainland: '微积分', taiwan: '微積分', reason: 'Convert Simplified to Taiwan Traditional 微積分.', category: 'Traditional Script' },
  { mainland: '台湾', taiwan: '台灣', reason: 'Convert Simplified to Traditional 台灣.', category: 'Traditional Script' },
];

export function runOfflineTaiwanLinter(text: string): {
  standardCorrected: string;
  spokenTaiwan: string;
  formalTechnical: string;
  errors: { category: string; original: string; fix: string; reason: string }[];
} {
  let corrected = text.trim();
  const errors: { category: string; original: string; fix: string; reason: string }[] = [];

  for (const rule of TAIWAN_SWAP_RULES) {
    if (rule.mainland !== rule.taiwan && corrected.includes(rule.mainland)) {
      corrected = corrected.split(rule.mainland).join(rule.taiwan);
      errors.push({
        category: rule.category,
        original: rule.mainland,
        fix: rule.taiwan,
        reason: rule.reason,
      });
    }
  }

  // Common particle / punctuation checks
  if (corrected.includes('垃圾') && !errors.some((e) => e.original === '垃圾')) {
    errors.push({
      category: 'Taiwan Pronunciation',
      original: '垃圾',
      fix: '垃圾 (lèsè / ㄌㄜˋ ㄙㄜˋ)',
      reason: 'In Taiwan Mandarin, 垃圾 is pronounced lèsè (not lājī).',
    });
  }
  if (/很不錯的|非常好的/.test(corrected) && corrected.endsWith('的')) {
    errors.push({
      category: 'Word Order',
      original: corrected.slice(-4),
      fix: corrected.replace(/的$/, ''),
      reason: 'Avoid trailing 的 at the end of a simple predicate adjective unless using 是…的.',
    });
  }
  if (/,|\./.test(corrected)) {
    const fixedPunct = corrected.replace(/,/g, '，').replace(/\./g, '。');
    errors.push({
      category: 'Punctuation',
      original: ', / .',
      fix: '， / 。',
      reason: 'Use full-width Traditional Chinese punctuation (，、。).',
    });
    corrected = fixedPunct;
  }

  const base = corrected || text;
  const spokenTaiwan = base.endsWith('。')
    ? `${base.slice(0, -1)}啦！`
    : base.endsWith('嗎？') || base.endsWith('嗎?')
    ? `${base.slice(0, -1)}喔？`
    : `${base}喔。`;

  const formalTechnical = base
    .replace(/很/g, '相當')
    .replace(/但是/g, '然而')
    .replace(/因為/g, '鑑於')
    .replace(/所以/g, '因此')
    .replace(/喔。$|啦！$/g, '。');

  return {
    standardCorrected: base,
    spokenTaiwan,
    formalTechnical,
    errors,
  };
}
