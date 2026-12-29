import type {
  AppSettings,
  BandUsageKey,
  OfflineSentence,
  UserSavedSentence,
  VocabItem,
} from '../types';
import { db } from '../db/db';
import { ALL_BAND_KEYS, type BandUsageSense } from './multiBandWordIndex';

export type SentenceContextStyle =
  | 'Auto Mix'
  | 'Daily Taiwan (台灣日常)'
  | 'Spoken Casual (口語)'
  | 'Formal / News (書面/新聞)'
  | 'Semiconductor / Physics / Math (理工專業)';

export const SENTENCE_CONTEXT_STYLES: SentenceContextStyle[] = [
  'Auto Mix',
  'Daily Taiwan (台灣日常)',
  'Spoken Casual (口語)',
  'Formal / News (書面/新聞)',
  'Semiconductor / Physics / Math (理工專業)',
];

// Lazy in-memory cache + inverted char index for 63,000+ offline Taiwan Traditional sentences
let corpusCache: OfflineSentence[] | null = null;
let corpusLoadPromise: Promise<OfflineSentence[]> | null = null;
let charInvertedIndex: Map<string, number[]> | null = null;

export async function loadOfflineSentenceCorpus(): Promise<OfflineSentence[]> {
  if (corpusCache) return corpusCache;
  if (!corpusLoadPromise) {
    corpusLoadPromise = (async () => {
      try {
        const base = import.meta.env.BASE_URL || './';
        const url = `${base.endsWith('/') ? base : `${base}/`}data/sentences-tw.json`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = (await res.json()) as OfflineSentence[];
        corpusCache = data;

        // Build lightweight inverted index on first character of every 2-char bigram + single chars
        const idx = new Map<string, number[]>();
        for (let i = 0; i < data.length; i++) {
          const zh = data[i].zh;
          const seenInSent = new Set<string>();
          for (let j = 0; j < zh.length; j++) {
            const ch = zh[j];
            if (ch >= '\u4e00' && ch <= '\u9fff' && !seenInSent.has(ch)) {
              seenInSent.add(ch);
              let arr = idx.get(ch);
              if (!arr) {
                arr = [];
                idx.set(ch, arr);
              }
              arr.push(i);
            }
          }
        }
        charInvertedIndex = idx;
        return data;
      } catch {
        return [];
      }
    })();
  }
  return corpusLoadPromise;
}

/**
 * Fast offline search of the 63k+ Taiwan Traditional sentence corpus for a target word.
 * Prioritizes exact band matches first, then adjacent bands if requested.
 */
export async function queryOfflineCorpusSentences(params: {
  word: string;
  band: BandUsageKey;
  excludeZh: Set<string>;
  limit: number;
  allowAdjacentBands?: boolean;
}): Promise<OfflineSentence[]> {
  const corpus = await loadOfflineSentenceCorpus();
  if (!corpus.length || !params.word) return [];

  // Intersect inverted index lists for the characters of `word` (super fast!)
  const chars = Array.from(params.word).filter((c) => c >= '\u4e00' && c <= '\u9fff');
  let candidates: number[] = [];

  if (charInvertedIndex && chars.length > 0) {
    const lists = chars
      .map((c) => charInvertedIndex!.get(c) || [])
      .sort((a, b) => a.length - b.length);
    const smallest = lists[0] || [];
    for (const idx of smallest) {
      const s = corpus[idx];
      if (s.zh.includes(params.word) && !params.excludeZh.has(s.zh)) {
        candidates.push(idx);
      }
    }
  } else {
    for (let i = 0; i < corpus.length; i++) {
      if (corpus[i].zh.includes(params.word) && !params.excludeZh.has(corpus[i].zh)) {
        candidates.push(i);
      }
    }
  }

  // Sort by band distance (0 = exact band match, 1 = adjacent, etc.) & prefer TCML/STEM sources
  const targetIdx = ALL_BAND_KEYS.indexOf(params.band);
  const scored = candidates
    .map((idx) => {
      const s = corpus[idx];
      const bIdx = ALL_BAND_KEYS.indexOf(s.band);
      const dist = bIdx === -1 ? 4 : Math.abs(bIdx - targetIdx);
      const srcBonus = s.src === 'STEM' || s.src.startsWith('來！') || s.src.startsWith('TBCL') ? 0 : 1;
      return { s, dist, srcBonus };
    })
    .filter((x) => params.allowAdjacentBands || x.dist === 0)
    .sort((a, b) => a.dist - b.dist || a.srcBonus - b.srcBonus);

  return scored.slice(0, params.limit).map((x) => x.s);
}

// ============================================================================
// Pass 2: Band-Aware & POS-Aware Offline Taiwan Sentence Synthesizer
// Generates unlimited fresh grammatical sentences offline when corpus runs out
// ============================================================================

const TW_SUBJECTS = [
  { zh: '我', en: 'I' },
  { zh: '我們', en: 'we' },
  { zh: '台灣的朋友', en: 'my friends in Taiwan' },
  { zh: '學長', en: 'my senior classmate' },
  { zh: '老師', en: 'the teacher' },
  { zh: '工程師', en: 'the engineer' },
  { zh: '同學們', en: 'the classmates' },
  { zh: '研究團隊', en: 'the research team' },
];

const TW_PLACES = [
  { zh: '台北', en: 'Taipei' },
  { zh: '台大校園', en: 'the NTU campus' },
  { zh: '新竹科學園區', en: 'Hsinchu Science Park' },
  { zh: '圖書館', en: 'the library' },
  { zh: '咖啡廳', en: 'the café' },
  { zh: '無塵室實驗室', en: 'the cleanroom lab' },
  { zh: '夜市附近', en: 'near the night market' },
  { zh: '公司會議室', en: 'the company meeting room' },
];

const TW_TIMES = [
  { zh: '今天', en: 'today' },
  { zh: '每天早上', en: 'every morning' },
  { zh: '這學期', en: 'this semester' },
  { zh: '週末的時候', en: 'on the weekend' },
  { zh: '昨天下午', en: 'yesterday afternoon' },
  { zh: '下個月', en: 'next month' },
];

function classifySimplePos(posRaw: string): 'V' | 'VS' | 'ADV' | 'N' {
  const p = (posRaw || '').toUpperCase();
  if (p.startsWith('VS') || p.includes('ADJ')) return 'VS';
  if (p.startsWith('ADV') || p.startsWith('CONJ') || p.startsWith('PREP')) return 'ADV';
  if (p.startsWith('V')) return 'V';
  return 'N';
}

export function synthesizeOfflineSentences(params: {
  word: string;
  sense: BandUsageSense;
  band: BandUsageKey;
  context: SentenceContextStyle;
  count: number;
  excludeZh: Set<string>;
}): Omit<UserSavedSentence, 'id' | 'userId' | 'createdAt'>[] {
  const { word, sense, band, context, count, excludeZh } = params;
  const posKind = classifySimplePos(sense.pos);
  const enGloss = sense.meaning.split(';')[0].split(',')[0].trim() || word;
  const results: Omit<UserSavedSentence, 'id' | 'userId' | 'createdAt'>[] = [];

  const isStem = band === 'STEM' || context.includes('Semiconductor');
  const isFormal = band === 'C1' || band === 'C2' || context.includes('Formal');

  // Build a large pool of band-appropriate, POS-appropriate templates
  const templates: { zh: string; en: string; grammarTag: string; usageNote: string }[] = [];

  for (let i = 0; i < TW_SUBJECTS.length; i++) {
    const subj = TW_SUBJECTS[i];
    const place = TW_PLACES[(i * 3 + results.length) % TW_PLACES.length];
    const time = TW_TIMES[(i * 2 + 1) % TW_TIMES.length];

    if (posKind === 'V') {
      if (band === 'Novice' || band === 'A1') {
        templates.push({
          zh: `${subj.zh}${time.zh}在${place.zh}${word}。`,
          en: `${subj.en} ${enGloss} at ${place.en} ${time.en}.`,
          grammarTag: 'S + Time + 在 + Place + V',
          usageNote: `${word} (${sense.pos}) = "${enGloss}"`,
        });
        templates.push({
          zh: `請問你喜歡${word}嗎？`,
          en: `Excuse me, do you like to ${enGloss}?`,
          grammarTag: '請問 + S + 喜歡 + V + 嗎',
          usageNote: `${word} used as a basic ${band} verb`,
        });
      } else if (band === 'A2' || band === 'B1') {
        templates.push({
          zh: `${subj.zh}${time.zh}在${place.zh}${word}過，覺得很有收穫。`,
          en: `${subj.en} experienced "${enGloss}" at ${place.en} ${time.en} and found it rewarding.`,
          grammarTag: 'V + 過 (Experiential)',
          usageNote: `${word} + 過 expresses past experience`,
        });
        templates.push({
          zh: `為了把這件事做好，${subj.zh}決定先在${place.zh}${word}一下。`,
          en: `To do this well, ${subj.en} decided to first ${enGloss} a bit at ${place.en}.`,
          grammarTag: '為了…，先 + V 一下',
          usageNote: `${word} paired with soft Taiwan 一下`,
        });
      } else if (isStem) {
        templates.push({
          zh: `在先進製程驗證中，${subj.zh}必須精準地${word}，以確保晶圓良率穩定。`,
          en: `During advanced process verification, ${subj.en} must accurately ${enGloss} to ensure stable wafer yield.`,
          grammarTag: '在…中，必須…以確保…',
          usageNote: `${word} applied in a Taiwan semiconductor/STEM lab context`,
        });
      } else {
        templates.push({
          zh: `面對快速變化的環境，${subj.zh}不僅需要${word}，更要持續檢視實際成效。`,
          en: `Facing a rapidly changing environment, ${subj.en} must not only ${enGloss}, but also continually review real outcomes.`,
          grammarTag: '面對…，不僅…更要…',
          usageNote: `${word} in ${band} formal Taiwan discourse`,
        });
      }
    } else if (posKind === 'VS') {
      if (band === 'Novice' || band === 'A1') {
        templates.push({
          zh: `${place.zh}這邊真的很${word}喔！`,
          en: `It is really ${enGloss} over here at ${place.en}!`,
          grammarTag: 'Place + 真的很 + Vs + 喔',
          usageNote: `${word} (${sense.pos}) = "${enGloss}" with warm Taiwan 喔`,
        });
      } else if (band === 'A2' || band === 'B1') {
        templates.push({
          zh: `跟以前比起來，${place.zh}現在變得越來越${word}了。`,
          en: `Compared with before, ${place.en} has become more and more ${enGloss}.`,
          grammarTag: '跟…比起來，越來越 + Vs',
          usageNote: `${word} with A2/B1 comparison + 越來越`,
        });
      } else {
        templates.push({
          zh: `雖然初期條件相當${word}，但透過團隊合作，專案仍得以順利推進。`,
          en: `Although initial conditions were quite ${enGloss}, through teamwork the project was still able to move forward smoothly.`,
          grammarTag: '雖然…，但透過…得以…',
          usageNote: `${word} in ${band} structured formal sentence`,
        });
      }
    } else {
      // Noun / General / Function word templates
      if (band === 'Novice' || band === 'A1') {
        templates.push({
          zh: `${subj.zh}${time.zh}在${place.zh}看到「${word}」。`,
          en: `${subj.en} saw "${enGloss}" at ${place.en} ${time.en}.`,
          grammarTag: 'S + 在 + Place + 看到 + N',
          usageNote: `${word} (${sense.pos}) = "${enGloss}"`,
        });
        templates.push({
          zh: `請問這個「${word}」用台灣中文怎麼說？`,
          en: `Excuse me, how do you say "${enGloss}" in Taiwanese Mandarin?`,
          grammarTag: '請問 + N + 怎麼說',
          usageNote: `Survival Taiwan question practicing ${word}`,
        });
      } else if (isStem) {
        templates.push({
          zh: `${time.zh}在${place.zh}的專題報告裡，${subj.zh}深入分析了「${word}」對整體系統良率與物理特性的影響。`,
          en: `In ${time.en}'s technical presentation at ${place.en}, ${subj.en} deeply analyzed the impact of "${enGloss}" on overall system yield and physical properties.`,
          grammarTag: '在…中，深入分析 + N + 對…的影響',
          usageNote: `${word} in Taiwan STEM / semiconductor engineering context`,
        });
      } else if (isFormal) {
        templates.push({
          zh: `就台灣目前的發展趨勢而言，「${word}」固然扮演關鍵角色，然而實務層面的配套措施亦不容忽視。`,
          en: `Regarding Taiwan’s current development trend, "${enGloss}" certainly plays a key role; however, practical supporting measures cannot be overlooked either.`,
          grammarTag: '就…而言，固然…然而…亦…',
          usageNote: `${word} framed in ${band} Taiwanese editorial / academic prose`,
        });
      } else {
        templates.push({
          zh: `${time.zh}在${place.zh}聊天時，${subj.zh}特別提到了「${word}」在台灣日常生活中的用法。`,
          en: `While chatting at ${place.en} ${time.en}, ${subj.en} specifically mentioned how "${enGloss}" is used in everyday Taiwanese life.`,
          grammarTag: '在…時，特別提到…',
          usageNote: `${word} (${sense.pos}) = "${enGloss}" at ${band} level`,
        });
        templates.push({
          zh: `只要多了解「${word}」的相關背景，${subj.zh}在${place.zh}溝通就會更自然喔！`,
          en: `As long as you understand more about "${enGloss}", ${subj.en} will communicate much more naturally at ${place.en}!`,
          grammarTag: '只要…，就…',
          usageNote: `${word} paired with B1 conditional 只要…就…`,
        });
      }
    }
  }

  for (const t of templates) {
    if (results.length >= count) break;
    if (excludeZh.has(t.zh)) continue;
    excludeZh.add(t.zh);
    results.push({
      word,
      band,
      context,
      zh: t.zh,
      en: t.en,
      wordUsageNote: t.usageNote,
      grammarTag: t.grammarTag,
      register: isStem ? 'STEM Technical' : isFormal ? 'Formal TW' : 'Spoken TW',
      source: 'offline-synth',
    });
  }

  return results;
}

/**
 * Online AI (Gemini / Local Ollama) Unlimited Non-Repeating Sentence Generator
 */
async function generateWithAiUnlimited(params: {
  word: string;
  sense: BandUsageSense;
  band: BandUsageKey;
  context: SentenceContextStyle;
  count: number;
  previousSentences: string[];
  settings: AppSettings;
}): Promise<{
  items: Omit<UserSavedSentence, 'id' | 'userId' | 'createdAt'>[];
  source: 'gemini' | 'ollama';
} | null> {
  const { word, sense, band, context, count, previousSentences, settings } = params;
  const recent25 = previousSentences.slice(-25);

  const prompt = `You are a Taiwanese Traditional Chinese (繁體中文 / 台灣用語) TOCFL curriculum author.
Generate EXACTLY ${count} brand-new, natural Taiwanese Traditional Chinese example sentences for the word 「${word}」.

Target TOCFL Band: ${band}
Target Meaning / POS at this band: ${sense.meaning} (${sense.pos}, Pinyin: ${sense.pinyin})
Context / Style: ${context}

STRICT RULES:
1. 100% Taiwanese Traditional Chinese ONLY (晶片 not 芯片, 電晶體 not 晶體管, 軟體 not 軟件, 捷運 not 地鐵, 便當 not 盒飯).
2. Match the exact vocabulary ceiling & grammar complexity of TOCFL ${band}:
   - Novice/A1: short 5–12 char SVO sentences.
   - A2: daily Taiwan routines, 了/過/比.
   - B1: multi-clause campus/workplace, 把/被, complements.
   - B2: nuanced connectives (既然…就, 寧可…也不).
   - C1/C2: formal Taiwanese editorial/academic discourse (固然…然而, 以致於, 得以, 抑或).
   - STEM: authentic Taiwan semiconductor fab, physics lab, or university math context.
3. DO NOT repeat or closely paraphrase ANY of these previously generated sentences:
${recent25.length ? recent25.map((s, i) => `${i + 1}. ${s}`).join('\n') : '(none yet)'}

Return STRICT JSON array only (no markdown fences):
[
  {
    "zh": "Taiwan Traditional Chinese sentence containing ${word}",
    "en": "Natural English translation",
    "wordUsageNote": "Brief note on how ${word} is used in this sentence",
    "grammarTag": "Key grammar pattern used",
    "register": "Spoken TW | Standard TW | Formal TW | STEM Technical"
  }
]`;

  try {
    let rawText = '';
    let source: 'gemini' | 'ollama' = 'gemini';

    if (settings.useOllama && settings.ollamaUrl) {
      source = 'ollama';
      const res = await fetch(`${settings.ollamaUrl.replace(/\/$/, '')}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.ollamaModel || 'qwen2.5:7b',
          prompt,
          stream: false,
        }),
      });
      if (!res.ok) return null;
      const j = await res.json();
      rawText = j.response || '';
    } else if (settings.geminiApiKey && typeof navigator !== 'undefined' && navigator.onLine) {
      source = 'gemini';
      const model = settings.geminiModel || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.85, responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) return null;
      const j = await res.json();
      rawText = j?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      return null;
    }

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) return null;

    const items: Omit<UserSavedSentence, 'id' | 'userId' | 'createdAt'>[] = [];
    for (const row of parsed) {
      if (row?.zh && row?.en && typeof row.zh === 'string') {
        items.push({
          word,
          band,
          context,
          zh: row.zh.trim(),
          en: row.en.trim(),
          wordUsageNote: row.wordUsageNote || `${word} (${sense.pos}) = ${sense.meaning}`,
          grammarTag: row.grammarTag || `TOCFL ${band}`,
          register: row.register || 'Standard TW',
          source,
        });
      }
    }
    return items.length ? { items, source } : null;
  } catch {
    return null;
  }
}

/**
 * Unified Unlimited Sentence Generator:
 * - Online (Gemini / Ollama configured): Generates fresh non-repeating AI sentences & auto-caches to IndexedDB.
 * - Offline (or no API key): Pass 1 pulls next unseen real Taiwan corpus sentences; Pass 2 synthesizes fresh band-matched Taiwan sentences.
 */
export async function generateMoreSentencesUnlimited(params: {
  userId: string;
  word: string;
  sense: BandUsageSense;
  band: BandUsageKey;
  context: SentenceContextStyle;
  count: number;
  existingZhList: string[];
  settings: AppSettings;
  preferOfflineCorpusFirst?: boolean;
}): Promise<{
  added: UserSavedSentence[];
  modeUsed: 'gemini' | 'ollama' | 'corpus' | 'offline-synth';
}> {
  const { userId, word, sense, band, context, count, existingZhList, settings, preferOfflineCorpusFirst } = params;
  const excludeZh = new Set(existingZhList);
  const now = Date.now();

  const persist = async (
    rawItems: Omit<UserSavedSentence, 'id' | 'userId' | 'createdAt'>[]
  ): Promise<UserSavedSentence[]> => {
    const saved: UserSavedSentence[] = rawItems.map((r, i) => ({
      ...r,
      id: `usent-${userId || 'anon'}-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || 'anon',
      createdAt: now + i,
    }));
    if (saved.length && userId) {
      await db.userSavedSentences.bulkPut(saved);
    }
    return saved;
  };

  // Online AI path (if key or Ollama is configured and not explicitly asking for corpus first)
  if (!preferOfflineCorpusFirst && (settings.geminiApiKey || settings.useOllama)) {
    const aiRes = await generateWithAiUnlimited({
      word,
      sense,
      band,
      context,
      count,
      previousSentences: existingZhList,
      settings,
    });
    if (aiRes && aiRes.items.length > 0) {
      const saved = await persist(aiRes.items);
      return { added: saved, modeUsed: aiRes.source };
    }
  }

  // Offline Pass 1: Real 63,000+ Taiwan Traditional Corpus (exact band first, then adjacent bands)
  const corpusMatches = await queryOfflineCorpusSentences({
    word,
    band,
    excludeZh,
    limit: count,
    allowAdjacentBands: true,
  });

  if (corpusMatches.length > 0) {
    const mapped = corpusMatches.map((m) => {
      excludeZh.add(m.zh);
      return {
        word,
        band: m.band,
        context,
        zh: m.zh,
        en: m.en,
        wordUsageNote:
          m.band === band
            ? `${word} (${sense.pos}) = "${sense.meaning.split(';')[0]}" · ${m.src}`
            : `Adjacent ${m.band} corpus example · ${word} = "${sense.meaning.split(';')[0]}"`,
        grammarTag: m.src,
        register: m.register,
        source: 'corpus' as const,
      };
    });

    // If corpus had fewer than `count`, top up the rest with Pass 2 synthesizer!
    if (mapped.length < count) {
      const synth = synthesizeOfflineSentences({
        word,
        sense,
        band,
        context,
        count: count - mapped.length,
        excludeZh,
      });
      const saved = await persist([...mapped, ...synth]);
      return { added: saved, modeUsed: 'corpus' };
    }

    const saved = await persist(mapped);
    return { added: saved, modeUsed: 'corpus' };
  }

  // Offline Pass 2: Band-Aware & POS-Aware Taiwan Sentence Synthesizer
  const synth = synthesizeOfflineSentences({
    word,
    sense,
    band,
    context,
    count,
    excludeZh,
  });
  const saved = await persist(synth);
  return { added: saved, modeUsed: 'offline-synth' };
}

export async function queueWordForAiSentences(word: string, band: BandUsageKey, context: string) {
  await db.offlineQueue.add({
    type: 'sentence-gen',
    label: `AI Sentences: ${word} (${band} · ${context})`,
    payload: { word, band, context },
    status: 'pending',
    createdAt: Date.now(),
  });
}

export function getInitialBandExamplesFromVocab(
  item: VocabItem,
  band: BandUsageKey
): UserSavedSentence[] {
  return (item.examples || []).map((ex, i) => ({
    id: `seed-ex-${item.id}-${i}`,
    userId: '',
    word: item.hanzi,
    band,
    context: 'Auto Mix',
    zh: ex.zh,
    en: ex.en,
    wordUsageNote: `${item.hanzi} (${item.pos || 'word'}) = "${item.en.split(';')[0]}"`,
    grammarTag: `TOCFL ${item.level}`,
    register: 'Standard TW',
    source: 'corpus',
    createdAt: 0,
  }));
}
