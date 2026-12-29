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
  TocflBand,
  UserAccount,
  UserDailyStat,
  UserGrammarProgress,
  UserSavedSentence,
  UserVocabProgress,
  UserZhuyinProgress,
  VocabItem,
} from '../types';
import { SEED_VOCAB } from '../data/vocabData';
import { SEED_CHARS } from '../data/charMap';
import { SEED_GRAMMAR } from '../data/grammarData';
import { SEED_READINGS } from '../data/readingData';
import { SEED_CONVERSATIONS } from '../data/conversationData';
import { TAIWAN_PRONUNCIATION_OVERRIDES } from '../data/taiwanPronunciationOverrides';
import { pinyinPhraseToZhuyin } from '../lib/pinyinToZhuyin';
import { registerDictionaryEntries } from '../lib/offlineSegmenter';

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
  users!: Table<UserAccount, string>;
  userVocabProgress!: Table<UserVocabProgress, string>;
  userGrammarProgress!: Table<UserGrammarProgress, string>;
  userZhuyinProgress!: Table<UserZhuyinProgress, string>;
  userDailyStats!: Table<UserDailyStat, string>;
  userSavedSentences!: Table<UserSavedSentence, string>;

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

    // Version 4: Multi-user accounts & strictly userId-scoped zero-baseline progress tables
    this.version(4).stores({
      vocab: 'id, hanzi, level, domain, pinyin',
      chars: 'char, pinyin',
      grammar: 'id, level, category, pattern, mastered',
      readings: 'id, level, domain',
      conversations: 'id, level, domain',
      srsCards: 'id, userId, vocabId, dueAt, level, domain',
      activities: '++id, userId, kind, timestamp',
      generatedSentences: '++id, level, createdAt',
      grammarFixes: '++id, createdAt',
      hanziSheets: '++id, userId, updatedAt',
      offlineQueue: '++id, status, type, createdAt',
      settings: 'id',
      offlineDict: 't, s, pn, firstChar',
      users: 'id, &usernameLower, lastLoginAt',
      userVocabProgress: 'id, userId, vocabId, status, level, domain',
      userGrammarProgress: 'id, userId, grammarId, mastered',
      userZhuyinProgress: 'id, userId, symbol, mastered',
      userDailyStats: 'id, userId, dateISO',
    });

    // Version 5: Add userSavedSentences for permanent offline caching of unlimited generated sentences
    this.version(5).stores({
      vocab: 'id, hanzi, level, domain, pinyin',
      chars: 'char, pinyin',
      grammar: 'id, level, category, pattern, mastered',
      readings: 'id, level, domain',
      conversations: 'id, level, domain',
      srsCards: 'id, userId, vocabId, dueAt, level, domain',
      activities: '++id, userId, kind, timestamp',
      generatedSentences: '++id, level, createdAt',
      grammarFixes: '++id, createdAt',
      hanziSheets: '++id, userId, updatedAt',
      offlineQueue: '++id, status, type, createdAt',
      settings: 'id',
      offlineDict: 't, s, pn, firstChar',
      users: 'id, &usernameLower, lastLoginAt',
      userVocabProgress: 'id, userId, vocabId, status, level, domain',
      userGrammarProgress: 'id, userId, grammarId, mastered',
      userZhuyinProgress: 'id, userId, symbol, mastered',
      userDailyStats: 'id, userId, dateISO',
      userSavedSentences: 'id, userId, word, band, createdAt',
    });
  }
}

export const db = new TaiFlowDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  targetBand: 'A1',
  stemFocus: false,
  rubyMode: 'pinyin',
  toneColors: true,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  useOllama: false,
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
  githubGistToken: '',
  githubGistId: '',
  dailyGoalXp: 100,
  ttsRate: 0.95,
  preferredVoice: '',
};

let seedPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existingSettings = await db.settings.get('default');
      if (!existingSettings) {
        await db.settings.put(DEFAULT_SETTINGS);
      }

      // Seed curated STEM & core Taiwan vocab first
      const vocabCount = await db.vocab.count();
      if (vocabCount < SEED_VOCAB.length) {
        await db.vocab.bulkPut(SEED_VOCAB);
      }

      // Hydrate the unified NAER 2026 TBCL/TOCFL + OCAC TCML master vocabulary (zero-wipe!)
      const MASTER_SEED_VER = 'v6-tcml-2026-master';
      const curVocabVer =
        typeof window !== 'undefined' ? window.localStorage.getItem('taiflow_tocfl_vocab_ver') : null;
      if (curVocabVer !== MASTER_SEED_VER || vocabCount < 10000) {
        try {
          const base = import.meta.env.BASE_URL || './';
          const url = `${base.endsWith('/') ? base : `${base}/`}data/tocfl-master-2026.json`;
          const res = await fetch(url);
          if (res.ok) {
            const raw = (await res.json()) as {
              id: string;
              traditional: string;
              variants?: string[];
              pinyin: string;
              pinyinSearch: string;
              zhuyin: string;
              english: string;
              pos: string;
              tocflLevel: TocflBand;
              tbclLevel?: string;
              isCoreWord: boolean;
              topicDomain?: string;
              frequencyRank?: number;
              textbookTag?: string;
              textbookTags?: string[];
              sources?: string[];
            }[];

            const curatedByHanzi = new Map(SEED_VOCAB.map((v) => [v.hanzi, v]));
            const mapped: VocabItem[] = [];

            for (const r of raw) {
              const curated = curatedByHanzi.get(r.traditional);
              if (curated) {
                // Enrich curated STEM/Taiwan entry with official TBCL level, frequencyRank, 任務領域 & TCML textbook tags
                mapped.push({
                  ...curated,
                  tbclLevel: r.tbclLevel ? `TBCL ${r.tbclLevel}` : curated.tbclLevel,
                  isCoreWord: r.isCoreWord,
                  topicDomain: r.topicDomain || curated.topicDomain,
                  frequencyRank: r.frequencyRank,
                  pos: r.pos || curated.pos,
                  variants: r.variants,
                  textbook: r.textbookTag || curated.textbook,
                  textbookTags: r.textbookTags && r.textbookTags.length ? r.textbookTags : curated.textbook ? [curated.textbook] : undefined,
                  sources: r.sources,
                });
              } else {
                mapped.push({
                  id: r.id,
                  hanzi: r.traditional,
                  pinyin: r.pinyin,
                  zhuyin: r.zhuyin,
                  en: r.english,
                  level: r.tocflLevel,
                  domain: 'Daily',
                  radical: Array.from(r.traditional)[0] || '字',
                  strokes: 8,
                  pos: r.pos,
                  variants: r.variants,
                  isCoreWord: r.isCoreWord,
                  tbclLevel: r.tbclLevel ? `TBCL ${r.tbclLevel}` : undefined,
                  topicDomain: r.topicDomain,
                  frequencyRank: r.frequencyRank,
                  textbook: r.textbookTag,
                  textbookTags: r.textbookTags,
                  sources: r.sources,
                  collocations: r.variants && r.variants.length ? [r.traditional, ...r.variants] : [r.traditional],
                  examples: [
                    {
                      zh: `在準備 ${r.tocflLevel} 時，請熟練「${r.traditional}」的台灣用法。`,
                      pinyin: r.pinyin,
                      en: r.english,
                    },
                  ],
                });
              }
            }

            // Chunked non-blocking upsert so UI stays responsive
            for (let i = 0; i < mapped.length; i += 2000) {
              await db.vocab.bulkPut(mapped.slice(i, i + 2000));
            }
            if (typeof window !== 'undefined') {
              window.localStorage.setItem('taiflow_tocfl_vocab_ver', MASTER_SEED_VER);
            }
            registerDictionaryEntries(
              raw.map((r) => ({
                t: r.traditional,
                p: r.pinyin,
                z: r.zhuyin,
                e: r.english,
                level: r.tocflLevel,
                domain: r.topicDomain || 'TOCFL',
              })),
              false
            );
          }
        } catch {
          // offline without cache yet — continue cleanly with SEED_VOCAB
        }
      }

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

      const SEED_GRAMMAR_VERSION = 'v4-clean-validated-grammar';
      const currentSeedVer =
        typeof window !== 'undefined' ? window.localStorage.getItem('taiflow_grammar_seed_ver') : null;
      const grammarCount = await db.grammar.count();

      if (currentSeedVer !== SEED_GRAMMAR_VERSION || grammarCount < 400) {
        const existing = await db.grammar.toArray();
        const masteredByPattern = new Map(
          existing.filter((g) => g.mastered).map((g) => [g.pattern, true])
        );
        // Purge ALL legacy/corrupted PDF-scraped grammar entries (preserving user-generated AI ones!)
        const toPurge = existing
          .filter((g) => !g.isGenerated)
          .map((g) => g.id);
        if (toPurge.length > 0) {
          await db.grammar.bulkDelete(toPurge);
        }

        // Normalize legacy categories on SEED_GRAMMAR into the 12 clean categories
        const mapLegacyCat = (cat: string, pat: string): GrammarItem['category'] => {
          if (cat === 'Passive/Disposal') return 'Passive & Disposal (把/被)';
          if (cat === 'Aspect' || cat === 'Discourse Particles') return 'Aspect & Particles';
          if (cat === 'Technical/Academic') return 'Formal & Academic';
          if (pat.includes('有') && pat.includes('沒')) return 'Verbs & Existence';
          if (pat.includes('是') && pat.length <= 15) return 'Verbs & Existence';
          if (pat.includes('比') || pat.includes('一樣')) return 'Comparisons';
          return cat as GrammarItem['category'];
        };

        const mergedSeeds: GrammarItem[] = SEED_GRAMMAR.map((g) => ({
          ...g,
          category: mapLegacyCat(g.category, g.pattern),
          howToUse: g.howToUse || [
            `Follow the sentence structure: ${g.formula}.`,
            g.usageNotes || `Standard Taiwanese Mandarin usage at TOCFL ${g.level}.`,
          ],
          passage: g.passage || {
            setting: 'Everyday Taiwan Context',
            zh: g.examples.map((e) => e.zh).join(' '),
            en: g.examples.map((e) => e.en).join(' '),
            highlights: [(g.pattern.match(/[\u4e00-\u9fff]+/g) || [g.pattern])[0]],
          },
          mastered: masteredByPattern.get(g.pattern) || g.mastered || false,
        }));
        await db.grammar.bulkPut(mergedSeeds);

        // Hydrate 100% clean, validated TBCL 2026 + Curated Textbook grammar JSON
        try {
          const base = import.meta.env.BASE_URL || './';
          const gUrl = `${base.endsWith('/') ? base : `${base}/`}data/tbcl-2026-grammar.json`;
          const gRes = await fetch(gUrl);
          if (gRes.ok) {
            const rawG = (await gRes.json()) as GrammarItem[];
            const seedPatterns = new Set(mergedSeeds.map((s) => s.pattern.trim()));
            const extraGram: GrammarItem[] = [];
            for (const r of rawG) {
              if (!r.pattern) continue;
              // Always include curated clean-g-* entries (even overriding older seed stubs)
              if (!r.id.startsWith('clean-g-') && seedPatterns.has(r.pattern.trim())) continue;
              extraGram.push({
                ...r,
                mastered: masteredByPattern.get(r.pattern) || false,
              });
            }
            if (extraGram.length) {
              await db.grammar.bulkPut(extraGram);
            }
          }
        } catch {
          // offline fallback
        }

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

      // Hydrate OCAC TCML Official Dialogues & Culture Readings (Books 1-6, 500 & 1000 Words)
      const TCML_LESSONS_VER = 'v1-tcml-lessons';
      const curLessonsVer =
        typeof window !== 'undefined' ? window.localStorage.getItem('taiflow_tcml_lessons_ver') : null;
      if (curLessonsVer !== TCML_LESSONS_VER) {
        try {
          const base = import.meta.env.BASE_URL || './';
          const lUrl = `${base.endsWith('/') ? base : `${base}/`}data/tcml-lessons.json`;
          const lRes = await fetch(lUrl);
          if (lRes.ok) {
            const lessons = (await lRes.json()) as {
              id: string;
              book: string;
              bookShort: string;
              lessonNumber: number;
              textbookTag: string;
              tocflLevel: TocflBand;
              titleZh: string;
              titleEn: string;
              kind: 'dialogue' | 'reading';
              content: string;
              englishTranslation?: string;
              lines: { speaker: string; zh: string; pinyin: string; zhuyin?: string; en: string }[];
              audioUrl?: string;
            }[];

            const newConvs: ConversationScenario[] = [];
            const newReads: ReadingPassage[] = [];

            for (const l of lessons) {
              newConvs.push({
                id: `conv-${l.id}`,
                title: `${l.titleZh} (${l.textbookTag})`,
                subtitle: l.titleEn || `${l.bookShort} Lesson ${l.lessonNumber}`,
                level: l.tocflLevel,
                domain: 'Daily',
                setting: `OCAC TCML · ${l.textbookTag}`,
                nuances: [],
                lines: l.lines,
                textbookTag: l.textbookTag,
                englishTranslation: l.englishTranslation,
                audioUrl: l.audioUrl,
              });

              if (l.kind === 'reading' || l.content.length >= 120) {
                newReads.push({
                  id: `read-${l.id}`,
                  title: `${l.titleZh} · ${l.textbookTag}`,
                  level: l.tocflLevel,
                  format: `OCAC TCML ${l.bookShort}`,
                  domain: 'Daily',
                  estimatedMinutes: l.tocflLevel === 'B2' ? 6 : 4,
                  content: l.content,
                  keyVocab: [],
                  textbookTag: l.textbookTag,
                  englishTranslation: l.englishTranslation,
                  audioUrl: l.audioUrl,
                  questions: [
                    {
                      id: `q-${l.id}-1`,
                      question: `這篇《${l.bookShort}》第${l.lessonNumber}課課文的主題是什麼？`,
                      options: [
                        l.titleZh,
                        '半導體無塵室製程',
                        '量子力學微積分推導',
                        '火星太空探索計畫',
                      ],
                      correctIndex: 0,
                      explanation: `本課標題為「${l.titleZh}」（${l.titleEn}），屬於 ${l.textbookTag}（TOCFL ${l.tocflLevel}）。`,
                    },
                  ],
                });
              }
            }

            if (newConvs.length) await db.conversations.bulkPut(newConvs);
            if (newReads.length) await db.readings.bulkPut(newReads);
            if (typeof window !== 'undefined') {
              window.localStorage.setItem('taiflow_tcml_lessons_ver', TCML_LESSONS_VER);
            }
          }
        } catch {
          // offline fallback
        }
      }

      // NOTE: Zero mock SRS cards and zero mock activities are seeded.
      // Every new user strictly starts at 0% / Level A1!
    })();
  }
  return seedPromise;
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function recordUserDailyStat(
  userId: string,
  delta: Partial<Omit<UserDailyStat, 'id' | 'userId' | 'dateISO'>>
) {
  if (!userId) return;
  const dateISO = getTodayISO();
  const id = `${userId}:${dateISO}`;
  const existing = (await db.userDailyStats.get(id)) || {
    id,
    userId,
    dateISO,
    wordsLearned: 0,
    grammarStudied: 0,
    speakingMinutes: 0,
    writingSheets: 0,
    readingPassed: 0,
    zhuyinPracticed: 0,
    studySeconds: 0,
  };
  await db.userDailyStats.put({
    ...existing,
    wordsLearned: existing.wordsLearned + (delta.wordsLearned || 0),
    grammarStudied: existing.grammarStudied + (delta.grammarStudied || 0),
    speakingMinutes: existing.speakingMinutes + (delta.speakingMinutes || 0),
    writingSheets: existing.writingSheets + (delta.writingSheets || 0),
    readingPassed: existing.readingPassed + (delta.readingPassed || 0),
    zhuyinPracticed: existing.zhuyinPracticed + (delta.zhuyinPracticed || 0),
    studySeconds: existing.studySeconds + (delta.studySeconds || 0),
  });
}

let activeUserIdForLogging = '';
export function setActiveUserIdForDb(userId: string) {
  activeUserIdForLogging = userId;
}

export async function logActivity(
  entry: Omit<ActivityLog, 'id' | 'timestamp'>,
  userIdOverride?: string
) {
  const uid = userIdOverride || entry.userId || activeUserIdForLogging;
  await db.activities.add({
    ...entry,
    userId: uid,
    timestamp: Date.now(),
  });
  if (uid) {
    await recordUserDailyStat(uid, {
      wordsLearned: entry.kind === 'vocab' || entry.kind === 'stem' ? 1 : 0,
      grammarStudied: entry.kind === 'grammar' ? 1 : 0,
      speakingMinutes: entry.kind === 'speaking' ? 2 : 0,
      writingSheets: entry.kind === 'pdf' ? 1 : 0,
      readingPassed: entry.kind === 'reading' ? 1 : 0,
      zhuyinPracticed: entry.kind === 'zhuyin' ? 1 : 0,
      studySeconds: 60,
    });
  }
}

export async function addVocabToSrs(item: VocabItem, userIdOverride?: string): Promise<boolean> {
  const uid = userIdOverride || activeUserIdForLogging;
  const cardId = uid ? `srs-${uid}-${item.id}` : `srs-${item.id}`;
  const existing = await db.srsCards.get(cardId);
  if (existing) return false;
  await db.srsCards.put({
    id: cardId,
    userId: uid,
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
  if (uid) {
    await db.userVocabProgress.put({
      id: `${uid}:${item.id}`,
      userId: uid,
      vocabId: item.id,
      hanzi: item.hanzi,
      status: 'learning',
      level: item.level,
      domain: item.domain,
      lastReviewedAt: Date.now(),
    });
  }
  await logActivity(
    {
      title: `${item.hanzi} · ${item.domain}`,
      category: `Added to SRS · ${item.level}`,
      metric: '+10 XP',
      kind:
        item.domain === 'Semiconductor' || item.domain === 'Physics' || item.domain === 'Math'
          ? 'stem'
          : 'vocab',
      xp: 10,
    },
    uid
  );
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

export async function exportWorkspaceBackup(userId?: string): Promise<string> {
  const uid = userId || activeUserIdForLogging;
  const [settings, srsCards, activities, hanziSheets, vocabProgress, grammarProgress, zhuyinProgress, dailyStats, savedSentences] =
    await Promise.all([
      uid ? db.settings.get(`settings:${uid}`) : db.settings.get('default'),
      uid ? db.srsCards.where('userId').equals(uid).toArray() : db.srsCards.toArray(),
      uid ? db.activities.where('userId').equals(uid).toArray() : db.activities.toArray(),
      uid ? db.hanziSheets.where('userId').equals(uid).toArray() : db.hanziSheets.toArray(),
      uid ? db.userVocabProgress.where('userId').equals(uid).toArray() : [],
      uid ? db.userGrammarProgress.where('userId').equals(uid).toArray() : [],
      uid ? db.userZhuyinProgress.where('userId').equals(uid).toArray() : [],
      uid ? db.userDailyStats.where('userId').equals(uid).toArray() : [],
      uid ? db.userSavedSentences.where('userId').equals(uid).toArray() : [],
    ]);
  return JSON.stringify(
    {
      version: 3,
      exportedAt: new Date().toISOString(),
      app: 'TaiFlow (台流中文)',
      userId: uid,
      data: {
        settings: settings ? [settings] : [],
        srsCards,
        activities,
        hanziSheets,
        vocabProgress,
        grammarProgress,
        zhuyinProgress,
        dailyStats,
        savedSentences,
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
  if (Array.isArray(d.vocabProgress) && d.vocabProgress.length) {
    await db.userVocabProgress.bulkPut(d.vocabProgress);
    counts.vocabProgress = d.vocabProgress.length;
  }
  if (Array.isArray(d.grammarProgress) && d.grammarProgress.length) {
    await db.userGrammarProgress.bulkPut(d.grammarProgress);
    counts.grammarProgress = d.grammarProgress.length;
  }
  if (Array.isArray(d.zhuyinProgress) && d.zhuyinProgress.length) {
    await db.userZhuyinProgress.bulkPut(d.zhuyinProgress);
    counts.zhuyinProgress = d.zhuyinProgress.length;
  }
  if (Array.isArray(d.dailyStats) && d.dailyStats.length) {
    await db.userDailyStats.bulkPut(d.dailyStats);
    counts.dailyStats = d.dailyStats.length;
  }
  if (Array.isArray(d.savedSentences) && d.savedSentences.length) {
    await db.userSavedSentences.bulkPut(d.savedSentences);
    counts.savedSentences = d.savedSentences.length;
  }
  return { importedCounts: counts };
}
