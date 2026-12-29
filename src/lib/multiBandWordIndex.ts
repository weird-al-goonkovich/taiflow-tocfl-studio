import type { BandUsageKey, GrammarItem, TocflBand, VocabItem } from '../types';

export const ALL_BAND_KEYS: BandUsageKey[] = [
  'Novice',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
  'STEM',
];

export interface BandUsageSense {
  band: BandUsageKey;
  meaning: string;
  pos: string;
  pinyin: string;
  zhuyin: string;
  usageNote: string;
  collocations: string[];
  linkedGrammarIds: string[];
  isOfficial: boolean;
}

export interface MultiBandWordProfile {
  hanzi: string;
  primaryBand: BandUsageKey;
  officialBands: BandUsageKey[];
  distinctSenseCount: number;
  bandUsages: Record<BandUsageKey, BandUsageSense>;
}

export function tocflToBandKey(level: TocflBand, domain?: string): BandUsageKey {
  if (domain === 'Semiconductor' || domain === 'Physics' || domain === 'Math') return 'STEM';
  if (level === 'Novice 1' || level === 'Novice 2') return 'Novice';
  return level;
}

/**
 * Curated high-frequency Taiwan Mandarin multi-band sense evolutions & polyphones
 * (supplements automatic multi-entry aggregation from tocfl-master-2026 & tbcl-2026-grammar).
 */
const CURATED_MULTI_BAND_SENSES: Record<
  string,
  Partial<Record<BandUsageKey, Partial<BandUsageSense>>>
> = {
  在: {
    Novice: {
      pos: 'V / Prep',
      pinyin: 'zài',
      zhuyin: 'ㄗㄞˋ',
      meaning: 'to be at/in (a location)',
      usageNote: 'Novice/A1 Usage: Basic location verb (`我在台北`) or preposition (`在學校吃飯`).',
      collocations: ['在家', '在學校', '在台灣'],
    },
    A1: {
      pos: 'Prep',
      pinyin: 'zài',
      zhuyin: 'ㄗㄞˋ',
      meaning: 'at / in / on (location before verb)',
      usageNote: 'A1 Usage: Location preposition (`S + 在 + Place + V`). Switch to B1 for ongoing action or C1 for formal `在於`.',
      collocations: ['在餐廳吃飯', '在圖書館看書'],
    },
    B1: {
      pos: 'Adv',
      pinyin: 'zài',
      zhuyin: 'ㄗㄞˋ',
      meaning: 'in the middle of doing (progressive aspect)',
      usageNote: 'B1 Usage: Progressive aspect marker (`正在 + V` / `在 + V + 呢`) for actions currently happening.',
      collocations: ['正在開會', '在寫報告'],
    },
    C1: {
      pos: 'V',
      pinyin: 'zài',
      zhuyin: 'ㄗㄞˋ',
      meaning: 'to lie in / to depend on (在於)',
      usageNote: 'C1 Formal Usage: Abstract essence or condition (`關鍵在於…`, `在所難免`, `在…的情況下`).',
      collocations: ['關鍵在於', '在所難免', '在此情況下'],
    },
    STEM: {
      pos: 'Prep',
      pinyin: 'zài',
      zhuyin: 'ㄗㄞˋ',
      meaning: 'under / at (experimental or physical conditions)',
      usageNote: 'STEM Usage: Specifying physical or boundary conditions (`在室溫下`, `在三奈米節點上`, `在真空中`).',
      collocations: ['在室溫下', '在邊界條件下', '在無塵室中'],
    },
  },
  就: {
    A1: {
      pos: 'Adv',
      pinyin: 'jiù',
      zhuyin: 'ㄐㄧㄡˋ',
      meaning: 'then / right away / precisely',
      usageNote: 'A1–A2 Usage: Expresses immediacy or logical sequence (`一下課就回家`, `這就是我的書`).',
      collocations: ['就是', '馬上就來', '一下課就'],
    },
    A2: {
      pos: 'Adv',
      pinyin: 'jiù',
      zhuyin: 'ㄐㄧㄡˋ',
      meaning: 'earlier or faster than expected (contrasted with 才)',
      usageNote: 'A2 Usage: Implies earliness/ease (`他八點就到了`, takes `了` at the end, unlike `才`).',
      collocations: ['早就知道', '一下就懂'],
    },
    B2: {
      pos: 'Conj',
      pinyin: 'jiù',
      zhuyin: 'ㄐㄧㄡˋ',
      meaning: 'even if (就算…也…)',
      usageNote: 'B2 Usage: Hypothetical concession in spoken Taiwan Mandarin (`就算下雨，我也要去`).',
      collocations: ['就算…也…', '既然…就…'],
    },
    C1: {
      pos: 'Prep',
      pinyin: 'jiù',
      zhuyin: 'ㄐㄧㄡˋ',
      meaning: 'with regard to / concerning (就…而言)',
      usageNote: 'C1 Formal Usage: Framing a topic in news or academic discourse (`就目前的數據而言`, `就此議題`).',
      collocations: ['就…而言', '就目前來看', '就業'],
    },
  },
  過: {
    A2: {
      pos: 'Ptc',
      pinyin: 'guò',
      zhuyin: 'ㄍㄨㄛˋ',
      meaning: 'experiential aspect particle (have ever done)',
      usageNote: 'A2 Usage: Placed right after a verb (`我去過台南`, `沒吃過臭豆腐`) to express past life experience.',
      collocations: ['去過', '看過', '吃過'],
    },
    B1: {
      pos: 'V',
      pinyin: 'guò',
      zhuyin: 'ㄍㄨㄛˋ',
      meaning: 'to pass / cross / celebrate (a holiday or birthday)',
      usageNote: 'B1 Usage: Full verb for crossing streets, passing time, or celebrating (`過馬路`, `過年`, `過生日`).',
      collocations: ['過年', '過馬路', '過日子'],
    },
    B2: {
      pos: 'Adv',
      pinyin: 'guò',
      zhuyin: 'ㄍㄨㄛˋ',
      meaning: 'excessively / overly (過於 / 過度)',
      usageNote: 'B2–C1 Usage: Formal prefix/adverb indicating excess (`過於複雜`, `過度曝光`).',
      collocations: ['過於', '過度', '不超過'],
    },
  },
  對: {
    A1: {
      pos: 'Vs',
      pinyin: 'duì',
      zhuyin: 'ㄉㄨㄟˋ',
      meaning: 'correct / right',
      usageNote: 'A1 Usage: Stative verb meaning "right/correct" (`對，沒錯`, `你說得對`).',
      collocations: ['對不對', '對不起', '沒錯很對'],
    },
    A2: {
      pos: 'Prep',
      pinyin: 'duì',
      zhuyin: 'ㄉㄨㄟˋ',
      meaning: 'toward / to / regarding (對…有興趣)',
      usageNote: 'A2–B1 Usage: Preposition introducing target or perspective (`對身體很好`, `對我來說`).',
      collocations: ['對…有興趣', '對…來說', '對不起'],
    },
    C1: {
      pos: 'M / V',
      pinyin: 'duì',
      zhuyin: 'ㄉㄨㄟˋ',
      meaning: 'pair (measure word) / to face / to match',
      usageNote: 'C1 Usage: Measure word for matched pairs (`一對耳環`) or formal verb (`對應`, `對照`, `針對`).',
      collocations: ['一對', '對應關係', '核對數據'],
    },
  },
  行: {
    B1: {
      pos: 'Vs',
      pinyin: 'xíng',
      zhuyin: 'ㄒㄧㄥˊ',
      meaning: 'okay / capable / all right',
      usageNote: 'B1 Spoken Taiwan (`xíng`): Means "okay / works" (`這樣行嗎？`, `不行！`).',
      collocations: ['不行', '這樣行嗎', '可行'],
    },
    B2: {
      pos: 'M / N',
      pinyin: 'háng',
      zhuyin: 'ㄏㄤˊ',
      meaning: 'row / line / profession / industry (polyphone háng)',
      usageNote: 'B2 Polyphone (`háng`): Used for rows of text/matrices (`第一行`) or industries (`半導體行業`, `內行`).',
      collocations: ['行業', '第一行', '行行出狀元'],
    },
    C1: {
      pos: 'V',
      pinyin: 'xíng',
      zhuyin: 'ㄒㄧㄥˊ',
      meaning: 'to carry out / execute / travel (執行 / 推行)',
      usageNote: 'C1 Formal (`xíng`): Found in formal verbs and idioms (`執行政策`, `勢在必行`).',
      collocations: ['執行', '勢在必行', '行為'],
    },
  },
  空: {
    A2: {
      pos: 'Vs',
      pinyin: 'kōng',
      zhuyin: 'ㄎㄨㄥ',
      meaning: 'empty / hollow / sky (air)',
      usageNote: 'A2–B1 (`kōng`, 1st tone): Empty space or sky (`空的房間`, `空氣`, `天空`).',
      collocations: ['空氣', '空間', '空的'],
    },
    B2: {
      pos: 'N',
      pinyin: 'kòng',
      zhuyin: 'ㄎㄨㄥˋ',
      meaning: 'free time / spare slot / blank space (polyphone kòng)',
      usageNote: 'B2 Polyphone (`kòng`, 4th tone): Free time or empty slot (`有空嗎？`, `抽空`, `空白`).',
      collocations: ['有空', '抽空', '空白'],
    },
  },
  還: {
    A1: {
      pos: 'Adv',
      pinyin: 'hái',
      zhuyin: 'ㄏㄞˊ',
      meaning: 'still / also / yet (hái)',
      usageNote: 'A1–A2 (`hái`): Continuation or addition (`還要一杯珍奶`, `他還沒到`).',
      collocations: ['還沒', '還要', '還是'],
    },
    B1: {
      pos: 'V',
      pinyin: 'huán',
      zhuyin: 'ㄏㄨㄢˊ',
      meaning: 'to return / pay back (polyphone huán)',
      usageNote: 'B1 Polyphone (`huán`): Returning borrowed items or money (`還書`, `還錢`, `歸還`).',
      collocations: ['還書', '還錢', '歸還'],
    },
  },
  著: {
    A2: {
      pos: 'Ptc',
      pinyin: 'zhe',
      zhuyin: '˙ㄓㄜ',
      meaning: 'continuous state particle (zhe)',
      usageNote: 'A2 (`zhe`): Static ongoing state (`門開著`, `穿著外套`, `笑著說`).',
      collocations: ['開著', '穿著', '看著'],
    },
    B1: {
      pos: 'V-comp',
      pinyin: 'zháo',
      zhuyin: 'ㄓㄠˊ',
      meaning: 'to succeed / catch / fall asleep (polyphone zháo)',
      usageNote: 'B1 Polyphone (`zháo`): Resultative complement (`睡著了`, `找得著`, `著急 zhāojí`).',
      collocations: ['睡著了', '著急', '著火'],
    },
  },
};

const BAND_COMPLEXITY_HINTS: Record<BandUsageKey, string> = {
  Novice: 'Novice/Survival level: short 5–10 character SVO sentences using high-frequency everyday Taiwan words.',
  A1: 'TOCFL A1: clear everyday Taiwan dialogues, basic questions, and core particles.',
  A2: 'TOCFL A2: daily Taiwan routines, comparisons (比), aspect markers (了/過/著), and simple connectives.',
  B1: 'TOCFL B1: multi-clause campus & workplace sentences using 把/被, complements, and natural Taiwan phrasing.',
  B2: 'TOCFL B2: nuanced conjunctions (既然…就, 寧可…也不), social/workplace discussion, and precision.',
  C1: 'TOCFL C1: formal Taiwanese news/editorial register, academic discourse markers (固然…然而, 以致於).',
  C2: 'TOCFL C2: literary/executive precision with classical connectors (得以, 抑或, 乃, 相輔相成).',
  STEM: 'Taiwan STEM Track: authentic Semiconductor fab, Physics lab, and University Mathematics contexts.',
};

export function buildMultiBandWordProfile(
  item: VocabItem,
  allVocab: VocabItem[],
  allGrammar: GrammarItem[]
): MultiBandWordProfile {
  const primaryBand = tocflToBandKey(item.level, item.domain);

  // Gather ALL vocab entries sharing the exact same hanzi (handles polyphones & multi-POS entries!)
  const matchingVocab = allVocab.filter(
    (v) => v.hanzi === item.hanzi || (v.variants && v.variants.includes(item.hanzi))
  );

  // Gather matching grammar patterns mentioning this word
  const matchingGrammar = allGrammar.filter(
    (g) => g.pattern.includes(item.hanzi) && item.hanzi.length <= 3
  );

  const officialSet = new Set<BandUsageKey>([primaryBand]);
  const bandUsages = {} as Record<BandUsageKey, BandUsageSense>;

  const curatedWord = CURATED_MULTI_BAND_SENSES[item.hanzi] || {};
  for (const k of Object.keys(curatedWord) as BandUsageKey[]) {
    officialSet.add(k);
  }

  for (const mv of matchingVocab) {
    officialSet.add(tocflToBandKey(mv.level, mv.domain));
  }
  for (const mg of matchingGrammar) {
    officialSet.add(tocflToBandKey(mg.level));
  }

  for (const bandKey of ALL_BAND_KEYS) {
    const exactVocab = matchingVocab.find((v) => tocflToBandKey(v.level, v.domain) === bandKey);
    const bandGram = matchingGrammar.filter((g) => tocflToBandKey(g.level) === bandKey);
    const curated = curatedWord[bandKey];
    const isOfficial = officialSet.has(bandKey);

    const pos = curated?.pos || exactVocab?.pos || item.pos || 'N / V';
    const pinyin = curated?.pinyin || exactVocab?.pinyin || item.pinyin;
    const zhuyin = curated?.zhuyin || exactVocab?.zhuyin || item.zhuyin;
    const meaning =
      curated?.meaning ||
      exactVocab?.en ||
      (bandGram[0] ? `${item.en} (${bandGram[0].meaning})` : item.en);

    const usageNote =
      curated?.usageNote ||
      (bandGram.length > 0
        ? `${bandKey} Grammar Role: Used in 「${bandGram[0].pattern}」 — ${bandGram[0].meaning}.`
        : exactVocab?.taiwanNote ||
          `${BAND_COMPLEXITY_HINTS[bandKey]}${
            item.taiwanNote ? ` · Taiwan Note: ${item.taiwanNote}` : ''
          }`);

    const collocations =
      curated?.collocations ||
      exactVocab?.collocations ||
      item.collocations ||
      [item.hanzi];

    bandUsages[bandKey] = {
      band: bandKey,
      meaning,
      pos,
      pinyin,
      zhuyin,
      usageNote,
      collocations,
      linkedGrammarIds: bandGram.map((g) => g.id),
      isOfficial,
    };
  }

  const officialBands = ALL_BAND_KEYS.filter((b) => officialSet.has(b));
  return {
    hanzi: item.hanzi,
    primaryBand,
    officialBands,
    distinctSenseCount: officialBands.length,
    bandUsages,
  };
}
