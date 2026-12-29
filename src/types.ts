export type TocflBand = 'Novice 1' | 'Novice 2' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type BandUsageKey = 'Novice' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'STEM';

export interface OfflineSentence {
  id: string;
  zh: string;
  en: string;
  band: BandUsageKey;
  src: string;
  register: string;
}

export interface UserSavedSentence {
  id: string;
  userId: string;
  word: string;
  band: BandUsageKey;
  context: string;
  zh: string;
  en: string;
  wordUsageNote: string;
  grammarTag: string;
  register: string;
  source: 'corpus' | 'offline-synth' | 'gemini' | 'ollama';
  createdAt: number;
}
export type VocabDomain =
  | 'Daily'
  | 'Campus'
  | 'Workplace'
  | 'Semiconductor'
  | 'Physics'
  | 'Math'
  | 'Idiom';

export type NavSection =
  | 'dashboard'
  | 'zhuyin'
  | 'dictionary'
  | 'analyzer'
  | 'grammar'
  | 'sentence'
  | 'fixer'
  | 'reading'
  | 'speaking'
  | 'hanzi-pdf'
  | 'stem'
  | 'settings';

export type RubyMode = 'pinyin' | 'zhuyin' | 'both' | 'none';

export interface VocabExample {
  zh: string;
  pinyin: string;
  en: string;
}

export interface OfflineDictEntry {
  t: string; // Traditional Chinese (primary key)
  s: string; // Simplified (empty if same as t)
  p: string; // Tone-marked Pinyin (Taiwan MOE standard)
  pn: string; // Tone-stripped lowercase search pinyin
  z: string; // Zhuyin / Bopomofo
  e: string; // Concise English definitions
  firstChar: string; // First character index for fast prefix/segmenter lookup
}

export interface VocabItem {
  id: string;
  hanzi: string;
  pinyin: string;
  zhuyin: string;
  en: string;
  level: TocflBand;
  domain: VocabDomain;
  radical: string;
  strokes: number;
  taiwanNote?: string;
  collocations: string[];
  examples: VocabExample[];
  simplifiedAlias?: string;
  textbook?: string; // e.g., "來！學華語 B1·L1"
  textbookTags?: string[]; // Multiple textbook appearances (Books 1-6, 500/1000 Words)
  pos?: string; // Part of Speech (N, V, Vs, V-sep, M, Adv, etc.)
  variants?: string[];
  isCoreWord?: boolean;
  tbclLevel?: string;
  topicDomain?: string; // 12 official 任務領域 (e.g. 個人資料, 飲食, 旅行) or STEM domain
  frequencyRank?: number; // Official NAER 通用詞頻表 rank
  sources?: string[];
}

export interface CharEntry {
  char: string;
  pinyin: string;
  zhuyin: string;
  meaning: string;
}

export type GrammarCategory =
  | 'Verbs & Existence'
  | 'Questions & Numbers'
  | 'Time & Dates'
  | 'Adverbs'
  | 'Conjunctions'
  | 'Prepositions & Location'
  | 'Complements'
  | 'Aspect & Particles'
  | 'Comparisons'
  | 'Passive & Disposal (把/被)'
  | 'Sentence Patterns'
  | 'Formal & Academic'
  // Legacy aliases kept for backwards compatibility with existing TS seed files
  | 'Aspect'
  | 'Passive/Disposal'
  | 'Discourse Particles'
  | 'Technical/Academic';

export interface GrammarSlotTemplate {
  slots: { key: string; label: string; options: string[] }[];
  template: string;
  translationHint: string;
}

export interface GrammarContextPassage {
  zh: string;
  en: string;
  highlights: string[];
  setting?: string;
}

export interface GrammarItem {
  id: string;
  pattern: string;
  pinyin: string;
  level: TocflBand;
  category: GrammarCategory;
  formula: string;
  formulaVariants?: { label: string; formula: string }[];
  meaning: string;
  howToUse?: string[];
  register: string;
  usageNotes?: string;
  confusableWith?: string;
  dontSay: string;
  sayInstead: string;
  mistakeReason?: string;
  passage?: GrammarContextPassage;
  examples: { zh: string; pinyin: string; zhuyin?: string; en: string; isStem?: boolean }[];
  slotTemplate?: GrammarSlotTemplate;
  mastered?: boolean;
  isGenerated?: boolean;
  tbclLevel?: string;
  missLinUrl?: string;
  missLinTip?: string;
  textbookTag?: string;
  bookTags?: string[];
  sources?: string[];
}

export interface ReadingQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ReadingPassage {
  id: string;
  title: string;
  level: TocflBand;
  format: string;
  domain: VocabDomain;
  estimatedMinutes: number;
  content: string;
  keyVocab: string[];
  questions: ReadingQuestion[];
  isGenerated?: boolean;
  createdAt?: number;
  textbookTag?: string;
  englishTranslation?: string;
  audioUrl?: string;
}

export interface DialogueLine {
  speaker: string;
  zh: string;
  pinyin: string;
  zhuyin?: string;
  en: string;
  nuanceNote?: string;
}

export interface ConversationScenario {
  id: string;
  title: string;
  subtitle: string;
  level: TocflBand;
  domain: VocabDomain;
  setting: string;
  nuances: { particle: string; usage: string; example: string }[];
  lines: DialogueLine[];
  textbookTag?: string;
  englishTranslation?: string;
  audioUrl?: string;
}

export interface UserAccount {
  id: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  salt: string;
  currentLevel: TocflBand;
  targetLevel: TocflBand;
  createdAt: number;
  lastLoginAt: number;
}

export interface UserVocabProgress {
  id: string; // `${userId}:${vocabId}`
  userId: string;
  vocabId: string;
  hanzi: string;
  status: 'learning' | 'mastered';
  level: TocflBand;
  domain: VocabDomain;
  lastReviewedAt: number;
}

export interface UserGrammarProgress {
  id: string; // `${userId}:${grammarId}`
  userId: string;
  grammarId: string;
  mastered: boolean;
  practicedCount: number;
  updatedAt: number;
}

export interface UserZhuyinProgress {
  id: string; // `${userId}:${symbol}`
  userId: string;
  symbol: string;
  mastered: boolean;
  quizAccuracy: number;
  practicedCount: number;
  updatedAt: number;
}

export interface UserDailyStat {
  id: string; // `${userId}:${dateISO}`
  userId: string;
  dateISO: string; // YYYY-MM-DD
  wordsLearned: number;
  grammarStudied: number;
  speakingMinutes: number;
  writingSheets: number;
  readingPassed: number;
  zhuyinPracticed: number;
  studySeconds: number;
}

export interface SrsCard {
  id: string;
  userId?: string;
  vocabId: string;
  hanzi: string;
  pinyin: string;
  zhuyin: string;
  en: string;
  level: TocflBand;
  domain: VocabDomain;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: number;
  lastReviewedAt?: number;
  lapses: number;
}

export interface ActivityLog {
  id?: number;
  userId?: string;
  title: string;
  category: string;
  metric: string;
  kind: 'vocab' | 'reading' | 'grammar' | 'speaking' | 'pdf' | 'stem' | 'zhuyin';
  timestamp: number;
  xp: number;
}

export interface GeneratedSentenceRecord {
  id?: number;
  prompt: string;
  level: TocflBand;
  context: string;
  sentences: {
    zh: string;
    pinyin: string;
    zhuyin: string;
    en: string;
    gloss: string;
    structure: string;
  }[];
  source: 'gemini' | 'ollama' | 'offline';
  createdAt: number;
}

export interface GrammarFixLog {
  id?: number;
  input: string;
  intendedMeaning?: string;
  register: string;
  standardCorrected: string;
  spokenTaiwan: string;
  formalTechnical: string;
  errors: { category: string; original: string; fix: string; reason: string }[];
  source: 'gemini' | 'ollama' | 'offline';
  createdAt: number;
}

export interface HanziPdfRow {
  id: string;
  char: string; // Full word/phrase (or single char in single-char mode)
  pinyin: string; // Space-separated syllables aligned to each character
  zhuyin: string; // Space-separated zhuyin aligned to each character
  meaning: string;
}

export interface SavedHanziSheet {
  id?: number;
  userId?: string;
  title: string;
  tag: string;
  rows: HanziPdfRow[];
  traceCount: number;
  meaningSide: 'right' | 'left';
  pinyinMode: 'first-only' | 'all-guides';
  showZhuyin: boolean;
  fillBlankRows: boolean;
  inputMode?: 'phrase' | 'char';
  showPhraseDividers?: boolean;
  updatedAt: number;
}

export interface OfflineQueueItem {
  id?: number;
  type: 'grammar-fix' | 'sentence-gen' | 'reading-gen' | 'char-lookup';
  label: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'synced' | 'failed';
  createdAt: number;
  result?: unknown;
}

export interface AppSettings {
  id: string;
  targetBand: TocflBand;
  stemFocus: boolean;
  rubyMode: RubyMode;
  toneColors: boolean;
  geminiApiKey: string;
  geminiModel: string;
  useOllama: boolean;
  ollamaUrl: string;
  ollamaModel: string;
  githubGistToken: string;
  githubGistId: string;
  dailyGoalXp: number;
  ttsRate: number;
  preferredVoice?: string;
}

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      platform: string;
      exportA4Pdf: (payload: { html: string; defaultFileName: string }) => Promise<{
        canceled?: boolean;
        filePath?: string;
        error?: string;
      }>;
    };
  }
}
