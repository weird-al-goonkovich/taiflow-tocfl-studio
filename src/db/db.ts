import Dexie, { type Table } from 'dexie';
import type {
  ActivityLog,
  AppSettings,
  CharEntry,
  ConversationScenario,
  GeneratedSentenceRecord,
  GrammarFixLog,
  GrammarItem,
  OfflineDictEntry,
  OfflineQueueItem,
  ReadingPassage,
  SavedHanziSheet,
  SrsCard,
  VocabItem,
} from '../types';
import { SEED_VOCAB } from '../data/vocabData';
import { SEED_CHARS } from '../data/charMap';
import { SEED_GRAMMAR } from '../data/grammarData';
import { SEED_READINGS } from '../data/readingData';
import { SEED_CONVERSATIONS } from '../data/conversationData';
import { TAIWAN_PRONUNCIATION_OVERRIDES } from '../data/taiwanPronunciationOverrides';
import { pinyinPhraseToZhuyin } from '../lib/pinyinToZhuyin';
import { getInMemoryDictEntry, registerDictionaryEntries } from '../lib/offlineSegmenter';
import { stripToneMarks } from '../utils/zhTw';

export class TaiFlowDB extends Dexie {
  vocab!: Table<VocabItem, string>;
  chars!: Table<CharEntry, string>;
  grammar!: Table<GrammarItem, string>;
  readings!: Table<ReadingPassage, string>;
  conversations!: Table<ConversationScenario, string>;
  srsCards!: Table<SrsCard, string>;
  activities!: Table<ActivityLog, number>;
  generatedSentences!: Table<GeneratedSentenceRecord, number>;
  grammarFixes!: Table<GrammarFixLog, number>;
  hanziSheets!: Table<SavedHanziSheet, number>;
  offlineQueue!: Table<OfflineQueueItem, number>;
  settings!: Table<AppSettings, string>;
  offlineDict!: Table<OfflineDictEntry, string>;

  constructor() {
    super('TaiFlowDB');
    this.version(1).stores({
      vocab: 'id, hanzi, level, domain, pinyin',
      chars: 'char, pinyin',
      grammar: 'id, level, category, pattern',
      readings: 'id, level, domain',
      conversations: 'id, level, domain',
      srsCards: 'id, vocabId, dueAt, level, domain',
      activities: '++id, kind, timestamp',
      generatedSentences: '++id, level, createdAt',
      grammarFixes: '++id, createdAt',
      hanziSheets: '++id, updatedAt',
      offlineQueue: '++id, status, type, createdAt',
      settings: 'id',
    });

    // Version 2: Safe additive upgrade for 124+ modular TOCFL A1-C2 grammar patterns & mastered tracking
    this.version(2).stores({
      vocab: 'id, hanzi, level, domain, pinyin',
      chars: 'char, pinyin',
      grammar: 'id, level, category, pattern, mastered',
      readings: 'id, level, domain',
      conversations: 'id, level, domain',
      srsCards: 'id, vocabId, dueAt, level, domain',
      activities: '++id, kind, timestamp',
      generatedSentences: '++id, level, createdAt',
      grammarFixes: '++id, createdAt',
      hanziSheets: '++id, updatedAt',
      offlineQueue: '++id, status, type, createdAt',
      settings: 'id',
    });

    // Version 3: Safe additive upgrade for 120,000+ local CC-CEDICT offline dictionary
    this.version(3).stores({
      vocab: 'id, hanzi, level, domain, pinyin',
      chars: 'char, pinyin',
      grammar: 'id, level, category, pattern, mastered',
      readings: 'id, level, domain',
      conversations: 'id, level, domain',
      srsCards: 'id, vocabId, dueAt, level, domain',
      activities: '++id, kind, timestamp',
      generatedSentences: '++id, level, createdAt',
      grammarFixes: '++id, createdAt',
      hanziSheets: '++id, updatedAt',
      offlineQueue: '++id, status, type, createdAt',
      settings: 'id',
      offlineDict: 't, s, pn, firstChar',
    });
  }
}

export const db = new TaiFlowDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  targetBand: 'B2',
  stemFocus: true,
  rubyMode: 'pinyin',
  toneColors: true,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  useOllama: false,
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
  githubGistToken: '',
  githubGistId: '',
  dailyGoalXp: 120,
  ttsRate: 0.95,
};

let seedPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existingSettings = await db.settings.get('default');
      if (!existingSettings) {
        await db.settings.put(DEFAULT_SETTINGS);
      }

      const vocabCount = await db.vocab.count();
      if (vocabCount < SEED_VOCAB.length) {
        await db.vocab.bulkPut(SEED_VOCAB);
      }

      // Immediately register curated TOCFL/STEM entries + Taiwan overrides in memory for instant segmentation
      registerDictionaryEntries(
        SEED_VOCAB.map((v) => ({
          t: v.hanzi,
          p: v.pinyin,
          z: v.zhuyin,
          e: v.en,
          level: v.level,
          domain: v.domain,
          textbook: v.textbook,
        })),
        true
      );
      registerDictionaryEntries(
        Object.entries(TAIWAN_PRONUNCIATION_OVERRIDES).map(([t, p]) => ({
          t,
          p,
          z: pinyinPhraseToZhuyin(p),
          e: '',
        })),
        false
      );

      const charCount = await db.chars.count();
      if (charCount < SEED_CHARS.length) {
        await db.chars.bulkPut(SEED_CHARS);
      }

      const SEED_GRAMMAR_VERSION = 'v2-grammar-124';
      const currentSeedVer =
        typeof window !== 'undefined' ? window.localStorage.getItem('taiflow_grammar_seed_ver') : null;
      const grammarCount = await db.grammar.count();

      if (currentSeedVer !== SEED_GRAMMAR_VERSION || grammarCount < SEED_GRAMMAR.length) {
        // Preserve any user-mastered flags & AI-generated patterns while replacing legacy v1 seed IDs
        const existing = await db.grammar.toArray();
        const masteredByPattern = new Map(
          existing.filter((g) => g.mastered).map((g) => [g.pattern, true])
        );
        const legacyIds = existing
          .filter((g) => /^g-[abc][12]-\d$/.test(g.id))
          .map((g) => g.id);
        if (legacyIds.length > 0) {
          await db.grammar.bulkDelete(legacyIds);
        }
        const mergedSeeds = SEED_GRAMMAR.map((g) => ({
          ...g,
          mastered: masteredByPattern.get(g.pattern) || g.mastered || false,
        }));
        await db.grammar.bulkPut(mergedSeeds);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('taiflow_grammar_seed_ver', SEED_GRAMMAR_VERSION);
        }
      }

      const readingCount = await db.readings.count();
      if (readingCount < SEED_READINGS.length) {
        await db.readings.bulkPut(SEED_READINGS);
      }

      const convCount = await db.conversations.count();
      if (convCount < SEED_CONVERSATIONS.length) {
        await db.conversations.bulkPut(SEED_CONVERSATIONS);
      }

      const srsCount = await db.srsCards.count();
      if (srsCount === 0) {
        const now = Date.now();
        const initialSeeds = SEED_VOCAB.filter((v) =>
          ['半導體', '晶圓', '電晶體', '能隙', '微影', '良率', '矩陣', '捷運', '不好意思', '便當'].includes(
            v.hanzi
          )
        );
        const cards: SrsCard[] = initialSeeds.map((v, idx) => ({
          id: `srs-${v.id}`,
          vocabId: v.id,
          hanzi: v.hanzi,
          pinyin: v.pinyin,
          zhuyin: v.zhuyin,
          en: v.en,
          level: v.level,
          domain: v.domain,
          easeFactor: 2.5,
          intervalDays: idx < 4 ? 0 : idx * 2,
          repetitions: idx < 4 ? 0 : 2,
          dueAt: idx < 4 ? now - 1000 * 60 * 30 : now + 1000 * 60 * 60 * 24 * idx,
          lapses: 0,
        }));
        await db.srsCards.bulkPut(cards);
      }

      const actCount = await db.activities.count();
      if (actCount === 0) {
        const now = Date.now();
        await db.activities.bulkAdd([
          {
            title: '電晶體 · Semiconductor',
            category: 'SRS Mastery · B2 STEM',
            metric: '+15 XP',
            kind: 'stem',
            timestamp: now - 1000 * 60 * 25,
            xp: 15,
          },
          {
            title: 'TOCFL B2 Passage',
            category: 'Reading Exam · 晶圓代工',
            metric: '92%',
            kind: 'reading',
            timestamp: now - 1000 * 60 * 90,
            xp: 30,
          },
          {
            title: 'Grammar Fix · Spoken TW',
            category: 'Naturalizer · 寧可…也不',
            metric: '+20 XP',
            kind: 'grammar',
            timestamp: now - 1000 * 60 * 220,
            xp: 20,
          },
          {
            title: 'A4 Sheet · 24 Hanzi',
            category: 'Tianzige PDF · STEM Deck',
            metric: '24 字',
            kind: 'pdf',
            timestamp: now - 1000 * 60 * 480,
            xp: 25,
          },
        ]);
      }
    })();
  }
  return seedPromise;
}

export async function logActivity(entry: Omit<ActivityLog, 'id' | 'timestamp'>) {
  await db.activities.add({
    ...entry,
    timestamp: Date.now(),
  });
}

export async function addVocabToSrs(item: VocabItem): Promise<boolean> {
  const existing = await db.srsCards.where('vocabId').equals(item.id).first();
  if (existing) return false;
  await db.srsCards.put({
    id: `srs-${item.id}`,
    vocabId: item.id,
    hanzi: item.hanzi,
    pinyin: item.pinyin,
    zhuyin: item.zhuyin,
    en: item.en,
    level: item.level,
    domain: item.domain,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueAt: Date.now(),
    lapses: 0,
  });
  await logActivity({
    title: `${item.hanzi} · ${item.domain}`,
    category: `Added to SRS · ${item.level}`,
    metric: '+10 XP',
    kind: item.domain === 'Semiconductor' || item.domain === 'Physics' || item.domain === 'Math' ? 'stem' : 'vocab',
    xp: 10,
  });
  return true;
}

export function computeNextSm2(card: SrsCard, quality: 1 | 3 | 4 | 5): SrsCard {
  const now = Date.now();
  let { easeFactor, intervalDays, repetitions, lapses } = card;
  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
    lapses += 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * easeFactor);
    repetitions += 1;
  }
  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    lastReviewedAt: now,
    dueAt: now + intervalDays * 24 * 60 * 60 * 1000,
  };
}

export async function exportWorkspaceBackup(): Promise<string> {
  const [settings, srsCards, activities, generatedSentences, grammarFixes, hanziSheets, vocab, readings] =
    await Promise.all([
      db.settings.toArray(),
      db.srsCards.toArray(),
      db.activities.toArray(),
      db.generatedSentences.toArray(),
      db.grammarFixes.toArray(),
      db.hanziSheets.toArray(),
      db.vocab.toArray(),
      db.readings.toArray(),
    ]);
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: 'TaiFlow (台流中文)',
      data: {
        settings,
        srsCards,
        activities,
        generatedSentences,
        grammarFixes,
        hanziSheets,
        customVocab: vocab.filter((v) => v.id.startsWith('custom-')),
        customReadings: readings.filter((r) => r.isGenerated),
      },
    },
    null,
    2
  );
}

export async function importWorkspaceBackup(jsonText: string): Promise<{ importedCounts: Record<string, number> }> {
  const parsed = JSON.parse(jsonText);
  const d = parsed?.data || parsed;
  const counts: Record<string, number> = {};
  if (Array.isArray(d.settings) && d.settings.length) {
    await db.settings.bulkPut(d.settings);
    counts.settings = d.settings.length;
  }
  if (Array.isArray(d.srsCards) && d.srsCards.length) {
    await db.srsCards.bulkPut(d.srsCards);
    counts.srsCards = d.srsCards.length;
  }
  if (Array.isArray(d.activities) && d.activities.length) {
    await db.activities.bulkPut(d.activities);
    counts.activities = d.activities.length;
  }
  if (Array.isArray(d.hanziSheets) && d.hanziSheets.length) {
    await db.hanziSheets.bulkPut(d.hanziSheets);
    counts.hanziSheets = d.hanziSheets.length;
  }
  if (Array.isArray(d.generatedSentences) && d.generatedSentences.length) {
    await db.generatedSentences.bulkPut(d.generatedSentences);
    counts.generatedSentences = d.generatedSentences.length;
  }
  if (Array.isArray(d.grammarFixes) && d.grammarFixes.length) {
    await db.grammarFixes.bulkPut(d.grammarFixes);
    counts.grammarFixes = d.grammarFixes.length;
  }
  if (Array.isArray(d.customVocab) && d.customVocab.length) {
    await db.vocab.bulkPut(d.customVocab);
    counts.customVocab = d.customVocab.length;
  }
  if (Array.isArray(d.customReadings) && d.customReadings.length) {
    await db.readings.bulkPut(d.customReadings);
    counts.customReadings = d.customReadings.length;
  }
  return { importedCounts: counts };
}
