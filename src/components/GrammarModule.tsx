import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  HelpCircle,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { AppSettings, GrammarCategory, GrammarItem, TocflBand } from '../types';
import { GRAMMAR_CATEGORIES, TOCFL_BANDS } from '../data/grammarData';
import { speakTaiwanText } from '../lib/taiwanAudio';
import { SpeakButton } from './SpeakButton';
import { db, logActivity } from '../db/db';
import { generateMoreGrammarHybrid } from '../utils/ai';
import { HanziText } from './HanziText';

const MISS_LIN_PATTERN_TIPS: Record<string, { tip: string; url: string }> = {
  '又…又…': {
    tip: 'Miss Lin Tip: In Taiwan speech, 又…又… expresses strong opinion — avoid mixing a positive and negative adjective in the same sentence!',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '[V] + 著': {
    tip: 'Miss Lin Tip: Use 著 for a lingering static state (穿著, 開著, 貼著) vs. 正在 for an active ongoing motion.',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '快要…了': {
    tip: 'Miss Lin Tip: When naming a specific time (明天, 下個月), use 就要…了 rather than 快要…了.',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '被': {
    tip: 'Miss Lin Tip: In Taiwan Mandarin, 被 is often neutral in tech/news, while 讓/叫 are softer in spoken stories (and always need an agent).',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '才 vs 就': {
    tip: 'Miss Lin Tip: 就 = earlier/faster than expected (takes 了); 才 = later/slower than expected (NO sentence-final 了!).',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '如果…就…': {
    tip: 'Miss Lin Tip: Spoken Taiwan Mandarin loves adding 的話 at the end of the 如果/要是 clause!',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '不管': {
    tip: 'Miss Lin Tip: Always include a choice (A 還是 B) or question word (怎麼/多) inside the 不管/無論 clause.',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '一點': {
    tip: 'Miss Lin Tip: 有一點 + Adj expresses a slight complaint ("a bit too..."); Adj + 一點 is a polite request ("a little more...").',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
  '嗎 / 呢 / 吧': {
    tip: 'Miss Lin Tip: In Taiwan, pair warm sentence particles (啦, 喔, 耶, 嘛) in speech, and drop them in formal reports.',
    url: 'https://www.youtube.com/playlist?list=PLhRQEakQ5GX6R258I9OFt6GIZNwIepmTE',
  },
};

function getMissLinMatch(pattern: string) {
  for (const [k, v] of Object.entries(MISS_LIN_PATTERN_TIPS)) {
    if (pattern.includes(k)) return v;
  }
  return null;
}

interface GrammarModuleProps {
  grammar: GrammarItem[];
  settings: AppSettings;
  onPracticePattern: (pattern: GrammarItem) => void;
}

const SYNTACTIC_LEGEND = [
  ['S', 'Subject (主語)'],
  ['V', 'Verb (動詞)'],
  ['O', 'Object (受詞)'],
  ['VO', 'Verb-Object (動賓結構)'],
  ['Adj', 'Adjective (形容詞)'],
  ['Adv', 'Adverb (副詞)'],
  ['Vaux', 'Auxiliary Verb (想/要/會/能)'],
  ['MW', 'Measure Word (量詞)'],
  ['Num', 'Number (數詞)'],
  ['N / NP', 'Noun / Phrase'],
  ['VP', 'Verb Phrase'],
  ['QPr', 'Question Word (什麼/誰/哪裡)'],
  ['Time / Place', 'Time / Location'],
];

const FormulaBadges: React.FC<{ formula: string }> = ({ formula }) => {
  // Split into [Slot] pills vs Chinese/operator tokens
  const tokens = formula.split(/(\[[^\]]+\])/g).filter(Boolean);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 leading-relaxed">
      {tokens.map((tok, i) => {
        if (tok.startsWith('[') && tok.endsWith(']')) {
          const inner = tok.slice(1, -1);
          return (
            <span
              key={i}
              className="px-2 py-0.5 rounded-md bg-[#171821] text-white text-[11px] font-bold tracking-wide"
            >
              {inner}
            </span>
          );
        }
        return (
          <span key={i} className="text-sm font-bold text-[#6C5CE7]">
            <HanziText text={tok} surface="light" size="sm" />
          </span>
        );
      })}
    </span>
  );
};

const HighlightedPassage: React.FC<{ zh: string; highlights: string[] }> = ({ zh, highlights }) => {
  const valid = (highlights || []).filter((h) => h && zh.includes(h));
  if (valid.length === 0) {
    return <HanziText text={zh} surface="light" size="sm" interactive />;
  }
  const escaped = valid
    .sort((a, b) => b.length - a.length)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = zh.split(re);
  return (
    <span className="inline leading-loose">
      {parts.map((p, idx) =>
        valid.includes(p) ? (
          <span
            key={idx}
            className="inline-block px-1 mx-0.5 rounded-md bg-[#F3F0FF] ring-1 ring-[#C4B5FD] border-b-2 border-[#7C3AED]"
          >
            <HanziText text={p} surface="light" size="sm" interactive />
          </span>
        ) : p ? (
          <HanziText key={idx} text={p} surface="light" size="sm" interactive />
        ) : null
      )}
    </span>
  );
};

const ALL_GRAMMAR_BANDS: TocflBand[] = ['Novice 1', 'Novice 2', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const TEXTBOOK_FILTERS = [
  { id: 'ALL', label: 'All Textbooks' },
  { id: '來！學華語 B1', label: 'Book 1 (Novice)' },
  { id: '來！學華語 B2', label: 'Book 2 (A1)' },
  { id: '來！學華語 B3', label: 'Book 3 (A2)' },
  { id: '來！學華語 B4', label: 'Book 4 (B1)' },
  { id: '來！學華語 B5', label: 'Book 5 (B1)' },
  { id: '來！學華語 B6', label: 'Book 6 (B2)' },
  { id: '五百字說華語', label: '五百字說華語' },
  { id: '一千字說華語', label: '一千字說華語' },
];

export const GrammarModule: React.FC<GrammarModuleProps> = ({
  grammar,
  settings,
  onPracticePattern,
}) => {
  const [band, setBand] = useState<'ALL' | TocflBand>('ALL');
  const [category, setCategory] = useState<'ALL' | GrammarCategory>('ALL');
  const [bookFilter, setBookFilter] = useState<string>('ALL');
  const [lessonFilter, setLessonFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [onlyMastered, setOnlyMastered] = useState(false);
  const [onlyMissLin, setOnlyMissLin] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(80);
  const [showLegend, setShowLegend] = useState(false);
  const [shownPassageEn, setShownPassageEn] = useState<Record<string, boolean>>({});

  const bandCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: grammar.length };
    for (const b of ALL_GRAMMAR_BANDS) {
      counts[b] = grammar.filter((g) => g.level === b).length;
    }
    return counts;
  }, [grammar]);

  const bookCounts = useMemo(() => {
    const c: Record<string, number> = { ALL: grammar.length };
    for (const bf of TEXTBOOK_FILTERS) {
      if (bf.id === 'ALL') continue;
      c[bf.id] = grammar.filter((g) =>
        (g.bookTags || (g.textbookTag ? [g.textbookTag] : [])).some((t) => t.startsWith(bf.id))
      ).length;
    }
    return c;
  }, [grammar]);

  const masteredCount = useMemo(
    () => grammar.filter((g) => g.mastered).length,
    [grammar]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grammar.filter((g) => {
      if (band !== 'ALL' && g.level !== band) return false;
      if (category !== 'ALL' && g.category !== category) return false;
      if (bookFilter !== 'ALL') {
        const tags = g.bookTags || (g.textbookTag ? [g.textbookTag] : []);
        const matchBook = tags.some((t) =>
          lessonFilter === 'ALL' ? t.startsWith(bookFilter) : t === `${bookFilter}·L${lessonFilter}`
        );
        if (!matchBook) return false;
      }
      if (onlyMastered && !g.mastered) return false;
      if (onlyMissLin && !getMissLinMatch(g.pattern)) return false;
      if (!q) return true;
      return (
        g.pattern.toLowerCase().includes(q) ||
        g.pinyin.toLowerCase().includes(q) ||
        g.meaning.toLowerCase().includes(q) ||
        g.formula.toLowerCase().includes(q) ||
        (g.textbookTag || '').toLowerCase().includes(q) ||
        (g.usageNotes || '').toLowerCase().includes(q)
      );
    });
  }, [grammar, band, category, bookFilter, lessonFilter, search, onlyMastered, onlyMissLin]);

  const handleToggleMastered = async (item: GrammarItem) => {
    const nextVal = !item.mastered;
    await db.grammar.update(item.id, { mastered: nextVal });
    if (nextVal) {
      await logActivity({
        title: `Grammar Mastered · ${item.level}`,
        category: item.pattern.slice(0, 22),
        metric: '+15 XP',
        kind: 'grammar',
        xp: 15,
      });
    }
  };

  const handleGenerateMore = async () => {
    const targetBand: TocflBand = band === 'ALL' ? settings.targetBand : band;
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await generateMoreGrammarHybrid({
        level: targetBand,
        existingPatterns: grammar.filter((g) => g.level === targetBand).map((g) => g.pattern),
        settings,
      });
      if (res.added.length > 0) {
        setStatusMsg(
          `Added ${res.added.length} new TOCFL ${targetBand} Taiwan patterns via ${res.source.toUpperCase()} and saved offline!`
        );
        await logActivity({
          title: `AI Grammar Gen · ${targetBand}`,
          category: `+${res.added.length} patterns saved offline`,
          metric: '+20 XP',
          kind: 'grammar',
          xp: 20,
        });
      } else if (res.error) {
        setStatusMsg(res.error);
      }
    } finally {
      setGenerating(false);
    }
  };

  const activeBandLabel = band === 'ALL' ? settings.targetBand : band;

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">
              Grammar &amp; Sentence Structure Explorer ({grammar.length} Patterns)
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Textbook-grade TOCFL A1–C2 Taiwan Traditional reference · {masteredCount} / {grammar.length} mastered
            </p>
          </div>
          <button
            onClick={handleGenerateMore}
            disabled={generating}
            className="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generating
              ? `Generating ${activeBandLabel}...`
              : `+ Generate More ${activeBandLabel} Patterns with AI`}
          </button>
        </div>

        {statusMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#F3F0FF] border border-[#DDD6FE] text-xs font-semibold text-[#5B21B6]">
            {statusMsg}
          </div>
        )}

        {/* Search + Mastered toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pattern, Pinyin, formula, or English meaning (e.g. 與其, 固然, 透過, passive)..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold text-[#374151] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMastered}
              onChange={(e) => setOnlyMastered(e.target.checked)}
              className="accent-[#10B981]"
            />
            Mastered Only ({masteredCount})
          </label>
          <button
            onClick={() => setOnlyMissLin(!onlyMissLin)}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
              onlyMissLin
                ? 'bg-[#7C3AED] text-white'
                : 'bg-[#F3F0FF] text-[#6C5CE7] hover:bg-[#E4DCFF]'
            }`}
          >
            Miss Lin TOCFL A &amp; B Tips
          </button>
        </div>

        {/* TOCFL Band Tabs with Real Counts */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setBand('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              band === 'ALL' ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            All ({bandCounts.ALL})
          </button>
          {ALL_GRAMMAR_BANDS.map((b) => (
            <button
              key={b}
              onClick={() => setBand(b)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                band === b ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {b} ({bandCounts[b] || 0})
            </button>
          ))}
        </div>

        {/* OCAC TCML Textbooks Filter (《來！學華語》 Books 1-6 + 500/1000 Words) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TEXTBOOK_FILTERS.map((bf) => (
            <button
              key={bf.id}
              onClick={() => {
                setBookFilter(bf.id);
                setLessonFilter('ALL');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                bookFilter === bf.id
                  ? 'bg-[#10B981] text-white'
                  : 'bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
              }`}
            >
              {bf.label} {bf.id !== 'ALL' ? `(${bookCounts[bf.id] || 0})` : ''}
            </button>
          ))}
          {bookFilter !== 'ALL' && (
            <select
              value={lessonFilter}
              onChange={(e) => setLessonFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold text-[#374151]"
            >
              <option value="ALL">All Lessons</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                <option key={n} value={String(n)}>
                  Lesson {n}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCategory('ALL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
              category === 'ALL' ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
            }`}
          >
            All Categories
          </button>
          {GRAMMAR_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                category === c ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filtered.slice(0, visibleLimit).map((g) => (
          <div
            key={g.id}
            className={`bg-white rounded-2xl border shadow-card p-5 space-y-4 transition ${
              g.mastered ? 'border-[#10B981]/50' : 'border-[#EAECEF]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#171821] text-white text-[11px] font-bold">
                    {g.level}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#F3F0FF] text-[#7C3AED] text-[11px] font-semibold">
                    {g.category}
                  </span>
                  <span className="text-[11px] text-[#6B7280] font-medium">{g.register}</span>
                  {g.textbookTag && (
                    <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857] text-[10px] font-bold">
                      {g.textbookTag}
                    </span>
                  )}
                  {g.tbclLevel && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold">
                      {g.tbclLevel}
                    </span>
                  )}
                  {g.isGenerated && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-bold">
                      AI Saved
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <h3 className="text-lg font-bold text-[#111827] leading-loose">
                    <HanziText text={g.pattern} surface="light" size="md" interactive />
                  </h3>
                  <SpeakButton text={g.examples[0]?.zh || g.pattern} rate={settings.ttsRate} size="xs" />
                </div>
                <p className="text-xs font-semibold text-[#374151] mt-0.5">
                  <span className="text-[#7C3AED] font-bold mr-1">Meaning:</span>
                  {g.meaning}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleToggleMastered(g)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition ${
                    g.mastered
                      ? 'bg-[#ECFDF5] border-[#10B981] text-[#059669]'
                      : 'bg-white border-[#EAECEF] text-[#374151] hover:border-[#10B981]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {g.mastered ? 'Mastered' : 'Mark Studied'}
                </button>
                <button
                  onClick={() => onPracticePattern(g)}
                  className="px-3.5 py-2 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  Practice <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 2. Standardized Syntactic Structure Box (結構公式) */}
            <div className="px-4 py-3 rounded-xl bg-[#F3F0FF] border border-[#E5DCFF] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B21B6]">
                  Structure Formula · 結構公式
                </span>
                <button
                  type="button"
                  onClick={() => setShowLegend(!showLegend)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#6C5CE7] hover:underline"
                  title="Show syntactic abbreviation legend (S, V, O, VO, Adj, Adv, MW...)"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {showLegend ? 'Hide Legend' : 'Slot Legend ?'}
                </button>
              </div>

              {g.formulaVariants && g.formulaVariants.length > 0 ? (
                <div className="space-y-1.5">
                  {g.formulaVariants.map((fv, idx) => (
                    <div key={idx} className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-[#6B7280] w-20 shrink-0">
                        {fv.label}:
                      </span>
                      <FormulaBadges formula={fv.formula} />
                    </div>
                  ))}
                </div>
              ) : (
                <FormulaBadges formula={g.formula} />
              )}

              {showLegend && (
                <div className="pt-2 border-t border-[#DDD6FE] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 text-[10px]">
                  {SYNTACTIC_LEGEND.map(([abbr, desc]) => (
                    <div key={abbr} className="bg-white/80 px-2 py-1 rounded-md border border-[#E5DCFF]">
                      <strong className="text-[#171821]">{abbr}</strong>{' '}
                      <span className="text-[#4B5563]">= {desc}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. How to Use It (用法說明) */}
            {g.howToUse && g.howToUse.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  How to Use It · 用法說明
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-[#374151] leading-relaxed">
                  {g.howToUse.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* 4. Common Mistake vs. Natural Taiwan Usage */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-rose-700">
                  <X className="w-3.5 h-3.5" /> Avoid / Common Mistake
                </div>
                <p className="text-rose-950 font-medium">{g.dontSay}</p>
                {g.mistakeReason && (
                  <p className="text-[11px] text-rose-700">{g.mistakeReason}</p>
                )}
              </div>
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-xs flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-[#059669] mb-1">
                    <Check className="w-3.5 h-3.5" /> Natural Taiwan Usage
                  </div>
                  <div className="text-emerald-950 font-medium">
                    <HanziText text={g.sayInstead} surface="light" size="sm" interactive />
                  </div>
                </div>
                <SpeakButton text={g.sayInstead} rate={settings.ttsRate} size="xs" />
              </div>
            </div>

            {/* 5. Context Passage Featuring the Structure (情境短文) */}
            {g.passage && (
              <div className="p-4 rounded-xl bg-white border border-[#DDD6FE] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5B21B6]">
                    <BookOpen className="w-3.5 h-3.5" />
                    Context Passage · 情境短文
                    {g.passage.setting && (
                      <span className="text-[10px] font-semibold text-[#6B7280]">
                        ({g.passage.setting})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <SpeakButton text={g.passage.zh} rate={settings.ttsRate} showSlow size="xs" label="Listen" />
                    <button
                      type="button"
                      onClick={() =>
                        setShownPassageEn((prev) => ({ ...prev, [g.id]: !prev[g.id] }))
                      }
                      className="px-2 py-1 rounded-lg bg-[#F3F4F8] hover:bg-[#EAECEF] text-[10px] font-bold text-[#374151]"
                    >
                      {shownPassageEn[g.id] ? 'Hide English' : 'Show English'}
                    </button>
                  </div>
                </div>
                <div className="text-sm text-[#111827] leading-loose">
                  <HighlightedPassage zh={g.passage.zh} highlights={g.passage.highlights} />
                </div>
                {shownPassageEn[g.id] && (
                  <p className="text-xs text-[#4B5563] pt-1.5 border-t border-[#F1F3F5] leading-relaxed">
                    {g.passage.en}
                  </p>
                )}
              </div>
            )}

            {(() => {
              const ml = getMissLinMatch(g.pattern);
              if (!ml) return null;
              const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
              return (
                <div className="p-3 rounded-xl bg-[#F3F0FF] border border-[#DDD6FE] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p className="text-[#4C1D95] font-medium flex-1 min-w-[200px]">{ml.tip}</p>
                  {online ? (
                    <a
                      href={ml.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-[11px] font-bold shrink-0"
                    >
                      Watch Miss Lin Video Lesson
                    </a>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#6B7280]">
                      Video requires Wi-Fi · Offline notes &amp; audio active
                    </span>
                  )}
                </div>
              );
            })()}

            {(g.usageNotes || g.confusableWith) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {g.usageNotes && (
                  <p className="text-[#374151] bg-[#F8F9FB] px-3 py-2 rounded-xl">
                    <strong className="text-[#7C3AED]">Taiwan Nuance:</strong> {g.usageNotes}
                  </p>
                )}
                {g.confusableWith && (
                  <p className="text-[#374151] bg-[#F8F9FB] px-3 py-2 rounded-xl">
                    <strong className="text-[#111827]">Compare With:</strong> {g.confusableWith}
                  </p>
                )}
              </div>
            )}

            {/* Examples */}
            <div className="space-y-2.5 pt-2 border-t border-[#F1F3F5]">
              {g.examples.map((ex, i) => (
                <div key={i} className="flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <HanziText text={ex.zh} surface="light" size="sm" interactive />
                      {ex.isStem && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F3F0FF] text-[#7C3AED] text-[10px] font-bold">
                          STEM
                        </span>
                      )}
                    </div>
                    <p className="text-[#374151] mt-0.5">{ex.en}</p>
                  </div>
                  <button
                    onClick={() => speakTaiwanText(ex.zh, { rate: settings.ttsRate })}
                    className="p-1.5 rounded-lg hover:bg-[#F3F0FF] text-[#6B7280] hover:text-[#7C3AED] shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
        {filtered.length > visibleLimit && (
          <div className="flex justify-center pt-2">
            <button
              onClick={() => setVisibleLimit((n) => n + 80)}
              className="px-4 py-2 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold transition"
            >
              Show More Patterns ({visibleLimit} / {filtered.length} shown)
            </button>
          </div>
        )}
        {filtered.length === 0 && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-10 text-center text-sm text-[#6B7280]">
            No grammar patterns match your filter. Try clearing the search box or switching TOCFL bands.
          </div>
        )}
      </div>
    </div>
  );
};
