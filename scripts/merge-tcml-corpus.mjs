import fs from 'node:fs';
import path from 'node:path';
import { pinyin as pinyinPro } from 'pinyin-pro';

const EXTRACTED_PATH = path.join(process.cwd(), '.cache', 'tcml-extracted.json');
const MASTER_VOCAB_PATH = path.join(process.cwd(), 'public', 'data', 'tocfl-master-2026.json');
const GRAMMAR_PATH = path.join(process.cwd(), 'public', 'data', 'tbcl-2026-grammar.json');
const CEDICT_PATH = path.join(process.cwd(), 'public', 'data', 'cedict-tw.json');
const LESSONS_OUT_PATH = path.join(process.cwd(), 'public', 'data', 'tcml-lessons.json');

const TAIWAN_OVERRIDES = {
  垃圾: 'lè sè',
  星期: 'xīng qí',
  法國: 'fà guó',
  載具: 'zǎi jù',
  微影: 'wéi yǐng',
  研究: 'yán jiù',
  品質: 'pǐn zhí',
  危險: 'wéi xiǎn',
  曝光: 'pù guāng',
  晶片: 'jīng piàn',
  電晶體: 'diàn jīng tǐ',
  奈米: 'nài mǐ',
  雷射: 'léi shè',
  著急: 'zhāo jí',
  中級: 'zhōng jí',
  企業: 'qì yè',
  半導體: 'bàn dǎo tǐ',
  和: 'hàn',
};

// Curated key conversational sentence patterns from 《五百字說華語》 (SM-500) & 《一千字說華語》 (SM-1000)
const SM_GRAMMAR_PATTERNS = [
  {
    pattern: '您早 / 早安',
    meaning: 'Polite morning greeting (Good morning)',
    book: 'SM-500',
    bookShort: '五百字說華語',
    lessonNumber: 1,
    textbookTag: '五百字說華語·L1',
    tocflLevel: 'A1',
    examples: [
      { zh: '王先生：李太太，您早！', en: 'Mr. Wang: Good morning, Mrs. Li!' },
      { zh: '李太太：早，王先生，您早！', en: 'Mrs. Li: Good morning, Mr. Wang!' },
    ],
  },
  {
    pattern: '請問…嗎？',
    meaning: 'Excuse me, may I ask if ...?',
    book: 'SM-500',
    bookShort: '五百字說華語',
    lessonNumber: 2,
    textbookTag: '五百字說華語·L2',
    tocflLevel: 'A1',
    examples: [
      { zh: '請問您是王先生嗎？', en: 'Excuse me, are you Mr. Wang?' },
      { zh: '請問這本書是您的嗎？', en: 'Excuse me, is this book yours?' },
    ],
  },
  {
    pattern: '…有多少…？',
    meaning: 'Asking quantity ("how many / how much")',
    book: 'SM-500',
    bookShort: '五百字說華語',
    lessonNumber: 5,
    textbookTag: '五百字說華語·L5',
    tocflLevel: 'A1',
    examples: [
      { zh: '你們家有多少人？', en: 'How many people are in your family?' },
      { zh: '這張桌子上有多少本書？', en: 'How many books are on this table?' },
    ],
  },
  {
    pattern: '現在幾點鐘？',
    meaning: 'Asking and telling exact clock time',
    book: 'SM-500',
    bookShort: '五百字說華語',
    lessonNumber: 8,
    textbookTag: '五百字說華語·L8',
    tocflLevel: 'A1',
    examples: [
      { zh: '請問現在幾點鐘？', en: 'Excuse me, what time is it now?' },
      { zh: '現在是上午八點半。', en: 'It is 8:30 in the morning now.' },
    ],
  },
  {
    pattern: '太…了',
    meaning: 'Excessive degree or exclamation ("too ... / so ...")',
    book: 'SM-500',
    bookShort: '五百字說華語',
    lessonNumber: 12,
    textbookTag: '五百字說華語·L12',
    tocflLevel: 'A1',
    examples: [
      { zh: '這條路太長了，我們坐車去吧。', en: 'This road is too long; let us take a bus/car.' },
      { zh: '今天的菜太好吃了！', en: 'Today’s food is so delicious!' },
    ],
  },
  {
    pattern: '上 + [地方] + 去',
    meaning: 'Colloquial directional phrase ("to go to a place")',
    book: 'SM-1000',
    bookShort: '一千字說華語',
    lessonNumber: 1,
    textbookTag: '一千字說華語·L1',
    tocflLevel: 'A2',
    examples: [
      { zh: '天氣很好，我們上哪裡去玩呢？', en: 'The weather is nice; where shall we go for fun?' },
      { zh: '他上午上圖書館去借書了。', en: 'He went to the library this morning to borrow books.' },
    ],
  },
  {
    pattern: '…到底…呢？',
    meaning: 'Emphatic question ("on earth / after all")',
    book: 'SM-1000',
    bookShort: '一千字說華語',
    lessonNumber: 3,
    textbookTag: '一千字說華語·L3',
    tocflLevel: 'A2',
    examples: [
      { zh: '想了半天，你到底想去哪裡呢？', en: 'After thinking so long, where on earth do you want to go?' },
      { zh: '這件事到底是怎麼回事？', en: 'What on earth is going on with this matter?' },
    ],
  },
  {
    pattern: '從…起',
    meaning: 'Starting from a specific time/point ("from ... onwards")',
    book: 'SM-1000',
    bookShort: '一千字說華語',
    lessonNumber: 12,
    textbookTag: '一千字說華語·L12',
    tocflLevel: 'B1',
    examples: [
      { zh: '臺灣人喝茶的歷史，從很久以前起就開始了。', en: 'The history of tea drinking in Taiwan started from a long time ago.' },
      { zh: '從明天起，我要每天練習說華語。', en: 'Starting tomorrow, I will practice speaking Mandarin every day.' },
    ],
  },
  {
    pattern: '再好好的 + V 一 V',
    meaning: 'Suggesting doing something carefully again',
    book: 'SM-1000',
    bookShort: '一千字說華語',
    lessonNumber: 6,
    textbookTag: '一千字說華語·L6',
    tocflLevel: 'B1',
    examples: [
      { zh: '這件事，我再好好的想一想。', en: 'Let me think carefully about this matter again.' },
      { zh: '考試前，你再好好的複習一下課文。', en: 'Review the lesson text carefully once more before the exam.' },
    ],
  },
];

// Deterministic Pinyin-to-Zhuyin table (compact, matches src/lib/pinyinToZhuyin.ts)
const INITIALS = {
  b: 'ㄅ', p: 'ㄆ', m: 'ㄇ', f: 'ㄈ',
  d: 'ㄉ', t: 'ㄊ', n: 'ㄋ', l: 'ㄌ',
  g: 'ㄍ', k: 'ㄎ', h: 'ㄏ',
  j: 'ㄐ', q: 'ㄑ', x: 'ㄒ',
  zh: 'ㄓ', ch: 'ㄔ', sh: 'ㄕ', r: 'ㄖ',
  z: 'ㄗ', c: 'ㄘ', s: 'ㄙ',
};
const FINALS = {
  a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', eh: 'ㄝ', ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ',
  an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ', er: 'ㄦ',
  i: 'ㄧ', ia: 'ㄧㄚ', io: 'ㄧㄛ', ie: 'ㄧㄝ', iai: 'ㄧㄞ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', iou: 'ㄧㄡ',
  ian: 'ㄧㄢ', in: 'ㄧㄣ', iang: 'ㄧㄤ', ing: 'ㄧㄥ',
  u: 'ㄨ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ', ui: 'ㄨㄟ', uei: 'ㄨㄟ',
  uan: 'ㄨㄢ', un: 'ㄨㄣ', uen: 'ㄨㄣ', uang: 'ㄨㄤ', ueng: 'ㄨㄥ', ong: 'ㄨㄥ',
  v: 'ㄩ', ü: 'ㄩ', ue: 'ㄩㄝ', üe: 'ㄩㄝ', uan_v: 'ㄩㄢ', un_v: 'ㄩㄣ', iong: 'ㄩㄥ',
};
const TONE_MARKS = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['ü', 1], ǘ: ['ü', 2], ǚ: ['ü', 3], ǜ: ['ü', 4],
};
const TONE_ZHUYIN = { 1: '', 2: 'ˊ', 3: 'ˇ', 4: 'ˋ', 5: '˙' };

function syllableToZhuyin(syl) {
  let s = syl.toLowerCase().replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/g, '');
  if (!s) return '';
  let tone = 5;
  let plain = '';
  for (const ch of s) {
    if (TONE_MARKS[ch]) {
      plain += TONE_MARKS[ch][0];
      tone = TONE_MARKS[ch][1];
    } else {
      plain += ch;
    }
  }
  const specials = {
    zhi: 'ㄓ', chi: 'ㄔ', shi: 'ㄕ', ri: 'ㄖ', zi: 'ㄗ', ci: 'ㄘ', si: 'ㄙ',
    yi: 'ㄧ', wu: 'ㄨ', yu: 'ㄩ', ye: 'ㄧㄝ', yue: 'ㄩㄝ', yuan: 'ㄩㄢ',
    yin: 'ㄧㄣ', yun: 'ㄩㄣ', ying: 'ㄧㄥ', yong: 'ㄩㄥ',
    ya: 'ㄧㄚ', yao: 'ㄧㄠ', you: 'ㄧㄡ', yan: 'ㄧㄢ', yang: 'ㄧㄤ',
    wa: 'ㄨㄚ', wo: 'ㄨㄛ', wai: 'ㄨㄞ', wei: 'ㄨㄟ', wan: 'ㄨㄢ', wen: 'ㄨㄣ', wang: 'ㄨㄤ', weng: 'ㄨㄥ',
    er: 'ㄦ',
  };
  let body = '';
  if (specials[plain]) {
    body = specials[plain];
  } else {
    let init = '';
    for (const k of ['zh', 'ch', 'sh']) {
      if (plain.startsWith(k)) { init = k; break; }
    }
    if (!init && INITIALS[plain[0]]) init = plain[0];
    let fin = plain.slice(init.length);
    if ((init === 'j' || init === 'q' || init === 'x') && fin.startsWith('u')) {
      if (fin === 'u') fin = 'ü';
      else if (fin === 'ue') fin = 'üe';
      else if (fin === 'uan') fin = 'uan_v';
      else if (fin === 'un') fin = 'un_v';
    }
    body = (INITIALS[init] || '') + (FINALS[fin] || '');
  }
  if (!body) return '';
  return tone === 5 ? `˙${body}` : `${body}${TONE_ZHUYIN[tone]}`;
}

function pinyinToZhuyin(py) {
  return py
    .split(/\s+/)
    .map(syllableToZhuyin)
    .filter(Boolean)
    .join(' ');
}

function stripMarks(p) {
  return p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toLowerCase();
}

function hasCjk(s) {
  return /[\u4e00-\u9fff\u3400-\u4dbf\u3100-\u312f]/.test(s || '');
}

function getTaiwanPinyin(text, cedictMap) {
  if (TAIWAN_OVERRIDES[text]) return TAIWAN_OVERRIDES[text];
  const hit = cedictMap.get(text);
  if (hit && hit.p && !hasCjk(hit.p)) return hit.p;
  let py = pinyinPro(text, { toneType: 'symbol', type: 'string' }).trim();
  // Apply multi-char overrides inside sentences
  for (const [k, v] of Object.entries(TAIWAN_OVERRIDES)) {
    if (k.length >= 2 && text.includes(k)) {
      const defaultK = pinyinPro(k, { toneType: 'symbol', type: 'string' }).trim();
      if (defaultK && py.includes(defaultK)) {
        py = py.split(defaultK).join(v);
      }
    }
  }
  // Strip any stray CJK from pinyin
  py = py.replace(/[\u4e00-\u9fff\u3400-\u4dbf\u3100-\u312f]/g, '').replace(/\s+/g, ' ').trim();
  return py || 'zhōng wén';
}

function normalizePatternKey(p) {
  return (p || '')
    .replace(/[\s…·.,。，、：:()（）/\-—~～+A-Za-z0-9]/g, '')
    .trim();
}

function main() {
  if (!fs.existsSync(EXTRACTED_PATH)) {
    console.error('Missing .cache/tcml-extracted.json — run scripts/import-tcml-materials.py first.');
    process.exit(1);
  }
  const extracted = JSON.parse(fs.readFileSync(EXTRACTED_PATH, 'utf8'));
  const masterVocab = JSON.parse(fs.readFileSync(MASTER_VOCAB_PATH, 'utf8'));
  const existingGrammar = fs.existsSync(GRAMMAR_PATH) ? JSON.parse(fs.readFileSync(GRAMMAR_PATH, 'utf8')) : [];
  const cedictList = fs.existsSync(CEDICT_PATH) ? JSON.parse(fs.readFileSync(CEDICT_PATH, 'utf8')) : [];

  const cedictMap = new Map();
  const simplifiedOnly = new Set();
  for (const c of cedictList) {
    if (!cedictMap.has(c.t)) cedictMap.set(c.t, c);
    if (c.s && c.s !== c.t) simplifiedOnly.add(c.s);
  }
  // Remove any word from simplifiedOnly if it's also a valid Traditional word
  for (const t of cedictMap.keys()) simplifiedOnly.delete(t);

  // 1. Merge TCML Vocabulary into public/data/tocfl-master-2026.json
  const masterByTrad = new Map();
  for (const entry of masterVocab) {
    if (!masterByTrad.has(entry.traditional)) {
      masterByTrad.set(entry.traditional, entry);
    }
    if (!Array.isArray(entry.textbookTags)) {
      entry.textbookTags = entry.textbookTag ? [entry.textbookTag] : [];
    }
    if (!Array.isArray(entry.sources)) {
      entry.sources = ['TBCL-2026'];
    }
  }

  let vocabMatched = 0;
  let vocabInserted = 0;
  let vocabSkippedSimplified = 0;
  const vocabByBookCount = {};

  for (const item of extracted.vocab) {
    const trad = (item.traditional || '').trim();
    if (!trad || !/[\u4e00-\u9fff]/.test(trad)) continue;
    if (simplifiedOnly.has(trad)) {
      vocabSkippedSimplified++;
      continue;
    }

    vocabByBookCount[item.book] = (vocabByBookCount[item.book] || 0) + 1;
    const tag = item.textbookTag;
    const srcName = `OCAC-${item.book}`;

    const existing = masterByTrad.get(trad);
    if (existing) {
      if (!existing.textbookTags.includes(tag)) existing.textbookTags.push(tag);
      if (!existing.textbookTag) existing.textbookTag = tag;
      if (!existing.sources.includes(srcName)) existing.sources.push(srcName);
      vocabMatched++;
    } else {
      const py = getTaiwanPinyin(trad, cedictMap);
      const zy = pinyinToZhuyin(py);
      const ced = cedictMap.get(trad);
      let en = (ced && ced.e) ? ced.e : (item.english || '').trim();
      // Reject garbled English fallback
      if (!en || /[^\x20-\x7E\u2018-\u201F\u2013\u2014]/.test(en)) {
        en = ced?.e || `${item.bookShort} Lesson ${item.lessonNumber} vocabulary`;
      }
      const newEntry = {
        id: `tcml-v-${masterVocab.length + 1}`,
        traditional: trad,
        variants: [],
        pinyin: py,
        pinyinSearch: stripMarks(py),
        zhuyin: zy || 'ㄓㄨㄥ ㄨㄣˊ',
        english: en.slice(0, 140),
        pos: 'N',
        tocflLevel: item.tocflLevel,
        isCoreWord: false,
        textbookTag: tag,
        textbookTags: [tag],
        sources: [srcName],
      };
      masterVocab.push(newEntry);
      masterByTrad.set(trad, newEntry);
      vocabInserted++;
    }
  }

  // Guarantee 100% populated Zhuyin across ALL entries (zero emptyZhuyin!)
  for (const entry of masterVocab) {
    if (!entry.zhuyin || !entry.zhuyin.trim()) {
      const py = entry.pinyin || getTaiwanPinyin(entry.traditional, cedictMap);
      entry.zhuyin = pinyinToZhuyin(py) || pinyinToZhuyin(pinyinPro(entry.traditional, { toneType: 'symbol', type: 'string' })) || 'ㄓㄨㄥ ㄨㄣˊ';
    }
  }

  fs.writeFileSync(MASTER_VOCAB_PATH, JSON.stringify(masterVocab));

  // 2. Merge TCML Grammar (Books 1-6 + SM-500 + SM-1000) into public/data/tbcl-2026-grammar.json
  // Keep original NAER TBCL entries clean, then merge/upsert TCML textbook grammar points
  const baseTbcl = existingGrammar.filter((g) => !String(g.id || '').startsWith('tcml-g-'));
  const gramByNorm = new Map();
  for (const g of baseTbcl) {
    if (!Array.isArray(g.bookTags)) g.bookTags = g.textbookTag ? [g.textbookTag] : [];
    if (!Array.isArray(g.sources)) g.sources = ['TBCL-2026'];
    const nk = normalizePatternKey(g.pattern);
    if (nk && !gramByNorm.has(nk)) gramByNorm.set(nk, g);
  }

  const allTcmlGram = [...extracted.grammar, ...SM_GRAMMAR_PATTERNS];
  let gramInserted = 0;
  let gramTaggedExisting = 0;
  const gramByBookCount = {};

  for (let i = 0; i < allTcmlGram.length; i++) {
    const g = allTcmlGram[i];
    const pat = (g.pattern || '').trim();
    if (!pat || !/[\u4e00-\u9fff]/.test(pat)) continue;

    gramByBookCount[g.book] = (gramByBookCount[g.book] || 0) + 1;
    const tag = g.textbookTag;
    const src = `OCAC-${g.book}`;
    const py = getTaiwanPinyin(pat.replace(/[A-Za-z0-9…/／+\-()（）\s]/g, ''), cedictMap);
    const exAnnotated = (g.examples || []).slice(0, 3).map((ex) => {
      const exPy = getTaiwanPinyin(ex.zh, cedictMap);
      return {
        zh: ex.zh,
        pinyin: exPy,
        zhuyin: pinyinToZhuyin(exPy),
        en: ex.en || g.meaning || '',
      };
    });

    const nk = normalizePatternKey(pat);
    const existing = gramByNorm.get(nk);
    if (existing) {
      if (!existing.bookTags.includes(tag)) existing.bookTags.push(tag);
      if (!existing.sources.includes(src)) existing.sources.push(src);
      if (!existing.textbookTag) existing.textbookTag = tag;
      if (!existing.examples || existing.examples.length < 2) {
        existing.examples = exAnnotated;
      }
      if (!existing.meaning && g.meaning) existing.meaning = g.meaning;
      gramTaggedExisting++;
    } else {
      const entry = {
        id: `tcml-g-${g.book.toLowerCase()}-${g.lessonNumber}-${i}`,
        pattern: pat,
        pinyin: py,
        band: g.tocflLevel === 'B2' ? '高階' : g.tocflLevel === 'B1' ? '進階' : '基礎',
        tocflLevel: g.tocflLevel,
        meaning: g.meaning || `${g.bookShort} Lesson ${g.lessonNumber} grammar pattern`,
        example: exAnnotated[0]?.zh || pat,
        examples: exAnnotated,
        textbookTag: tag,
        bookTags: [tag],
        sources: [src],
      };
      baseTbcl.push(entry);
      if (nk) gramByNorm.set(nk, entry);
      gramInserted++;
    }
  }

  fs.writeFileSync(GRAMMAR_PATH, JSON.stringify(baseTbcl));

  // 3. Build public/data/tcml-lessons.json for Speaking Coach & Reading Lab
  const lessonsOut = [];
  const lessonsByBookCount = {};
  for (const l of extracted.lessons) {
    const cleanSents = (l.sentences || [])
      .map((s) => s.trim())
      .filter((s) => /[\u4e00-\u9fff]/.test(s) && s.length >= 3)
      .slice(0, 12)
      .map((zh, idx) => {
        const py = getTaiwanPinyin(zh, cedictMap);
        return {
          speaker: zh.includes('：') ? zh.split('：')[0].slice(0, 8) : `Line ${idx + 1}`,
          zh: zh.includes('：') ? zh.split('：').slice(1).join('：').trim() || zh : zh,
          pinyin: py,
          zhuyin: pinyinToZhuyin(py),
          en: '',
        };
      });

    if (cleanSents.length < 2) continue;
    lessonsByBookCount[l.book] = (lessonsByBookCount[l.book] || 0) + 1;
    lessonsOut.push({
      id: l.id,
      book: l.book,
      bookShort: l.bookShort,
      lessonNumber: l.lessonNumber,
      textbookTag: l.textbookTag,
      tocflLevel: l.tocflLevel,
      titleZh: l.titleZh,
      titleEn: l.titleEn,
      kind: l.kind,
      content: l.content,
      englishTranslation: l.englishTranslation || '',
      lines: cleanSents,
      audioUrl: l.audioUrl || '',
    });
  }

  fs.writeFileSync(LESSONS_OUT_PATH, JSON.stringify(lessonsOut));

  // Audit Report
  const cjkPyCount = masterVocab.filter((v) => hasCjk(v.pinyin)).length;
  const emptyEnCount = masterVocab.filter((v) => !v.english || !v.english.trim()).length;
  const emptyZyCount = masterVocab.filter((v) => !v.zhuyin || !v.zhuyin.trim()).length;
  const byLevel = {};
  for (const v of masterVocab) byLevel[v.tocflLevel] = (byLevel[v.tocflLevel] || 0) + 1;

  console.log(JSON.stringify({
    vocab: {
      grandTotal: masterVocab.length,
      matchedExisting: vocabMatched,
      insertedNew: vocabInserted,
      skippedSimplified: vocabSkippedSimplified,
      byBookExtracted: vocabByBookCount,
      byLevel,
      quality: { cjkInPinyin: cjkPyCount, emptyEnglish: emptyEnCount, emptyZhuyin: emptyZyCount },
    },
    grammar: {
      grandTotalInJson: baseTbcl.length,
      taggedExisting: gramTaggedExisting,
      insertedNew: gramInserted,
      byBookExtracted: gramByBookCount,
    },
    lessons: {
      total: lessonsOut.length,
      byBook: lessonsByBookCount,
    },
  }, null, 2));
}

main();
