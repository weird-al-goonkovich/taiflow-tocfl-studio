import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  FilePlus2,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  BandUsageKey,
  GrammarItem,
  UserSavedSentence,
  VocabItem,
} from '../types';
import {
  ALL_BAND_KEYS,
  buildMultiBandWordProfile,
} from '../lib/multiBandWordIndex';
import {
  generateMoreSentencesUnlimited,
  queryOfflineCorpusSentences,
  queueWordForAiSentences,
  SENTENCE_CONTEXT_STYLES,
  type SentenceContextStyle,
} from '../lib/offlineSentenceGenerator';
import { addVocabToSrs, db, logActivity } from '../db/db';
import { HanziText } from './HanziText';
import { SpeakButton } from './SpeakButton';

interface WordBandUsagePanelProps {
  item: VocabItem;
  allVocab: VocabItem[];
  allGrammar: GrammarItem[];
  userId: string;
  settings: AppSettings;
  onAddCharsToPdf: (chars: string) => void;
  onToast?: (msg: string) => void;
}

/**
 * Renders a sentence with `<HanziText interactive />`, visually highlighting
 * occurrences of the target dictionary word in a soft lavender pill.
 */
const HighlightedHanziSentence: React.FC<{ zh: string; targetWord: string }> = ({
  zh,
  targetWord,
}) => {
  if (!targetWord || !zh.includes(targetWord)) {
    return <HanziText text={zh} surface="light" size="sm" interactive />;
  }
  const parts = zh.split(targetWord);
  return (
    <span className="inline leading-loose">
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          {part && <HanziText text={part} surface="light" size="sm" interactive />}
          {idx < parts.length - 1 && (
            <span className="inline-block px-1 mx-0.5 rounded-md bg-[#F3F0FF] ring-1 ring-[#DDD6FE]">
              <HanziText text={targetWord} surface="light" size="sm" interactive />
            </span>
          )}
        </React.Fragment>
      ))}
    </span>
  );
};

export const WordBandUsagePanel: React.FC<WordBandUsagePanelProps> = ({
  item,
  allVocab,
  allGrammar,
  userId,
  settings,
  onAddCharsToPdf,
  onToast,
}) => {
  const profile = useMemo(
    () => buildMultiBandWordProfile(item, allVocab, allGrammar),
    [item, allVocab, allGrammar]
  );

  const [selectedBand, setSelectedBand] = useState<BandUsageKey>(profile.primaryBand);
  const [compareOpen, setCompareOpen] = useState(false);
  const [contextStyle, setContextStyle] = useState<SentenceContextStyle>('Auto Mix');
  const [batchSize, setBatchSize] = useState<3 | 5 | 10>(3);
  const [sentences, setSentences] = useState<UserSavedSentence[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const activeSense = profile.bandUsages[selectedBand];

  // Load saved sentences + initial 3 real offline corpus sentences for (word, selectedBand)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setStatusNote(null);
      try {
        const saved = userId
          ? await db.userSavedSentences
              .where('userId')
              .equals(userId)
              .filter((s) => s.word === item.hanzi && s.band === selectedBand)
              .toArray()
          : [];

        const seenZh = new Set(saved.map((s) => s.zh));
        const combined: UserSavedSentence[] = [...saved];

        // Pull initial real offline corpus matches up to at least 3 sentences
        if (combined.length < 3) {
          const need = 3 - combined.length;
          const corpusHits = await queryOfflineCorpusSentences({
            word: item.hanzi,
            band: selectedBand,
            excludeZh: seenZh,
            limit: need,
            allowAdjacentBands: true,
          });
          for (const hit of corpusHits) {
            seenZh.add(hit.zh);
            combined.push({
              id: `corpus-${hit.id}`,
              userId: userId || '',
              word: item.hanzi,
              band: hit.band,
              context: contextStyle,
              zh: hit.zh,
              en: hit.en,
              wordUsageNote:
                hit.band === selectedBand
                  ? `${item.hanzi} (${activeSense.pos}) = "${activeSense.meaning.split(';')[0]}"`
                  : `${hit.band} corpus example · ${item.hanzi} = "${activeSense.meaning.split(';')[0]}"`,
              grammarTag: hit.src,
              register: hit.register,
              source: 'corpus',
              createdAt: 0,
            });
          }
        }

        // Fallback to vocab's own curated examples if still < 2
        if (combined.length < 2 && item.examples?.length) {
          for (let i = 0; i < item.examples.length; i++) {
            const ex = item.examples[i];
            if (!seenZh.has(ex.zh)) {
              seenZh.add(ex.zh);
              combined.push({
                id: `seed-${item.id}-${i}`,
                userId: userId || '',
                word: item.hanzi,
                band: selectedBand,
                context: 'Auto Mix',
                zh: ex.zh,
                en: ex.en,
                wordUsageNote: `${item.hanzi} (${activeSense.pos}) = "${activeSense.meaning.split(';')[0]}"`,
                grammarTag: `TOCFL ${item.level}`,
                register: 'Standard TW',
                source: 'corpus',
                createdAt: 0,
              });
            }
          }
        }

        if (!cancelled) {
          setSentences(combined);
          setSavedCount(saved.length);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.id, item.hanzi, selectedBand, userId]);

  const handleGenerateMore = async () => {
    setLoading(true);
    setStatusNote(null);
    try {
      const res = await generateMoreSentencesUnlimited({
        userId,
        word: item.hanzi,
        sense: activeSense,
        band: selectedBand,
        context: contextStyle,
        count: batchSize,
        existingZhList: sentences.map((s) => s.zh),
        settings,
      });
      if (res.added.length > 0) {
        setSentences((prev) => [...prev, ...res.added]);
        setSavedCount((c) => c + res.added.length);
        const label =
          res.modeUsed === 'gemini'
            ? 'Gemini AI (auto-cached offline)'
            : res.modeUsed === 'ollama'
            ? 'Local Ollama (auto-cached offline)'
            : res.modeUsed === 'corpus'
            ? '63k+ Offline Taiwan Corpus'
            : 'Offline Band-Aware Synthesizer';
        setStatusNote(`+${res.added.length} fresh ${selectedBand} sentences via ${label}`);
        await logActivity(
          {
            title: `${item.hanzi} · +${res.added.length} Sentences`,
            category: `${selectedBand} · ${res.modeUsed.toUpperCase()}`,
            metric: '+10 XP',
            kind: selectedBand === 'STEM' ? 'stem' : 'vocab',
            xp: 10,
          },
          userId
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClearGenerated = async () => {
    if (userId) {
      const toDelete = await db.userSavedSentences
        .where('userId')
        .equals(userId)
        .filter((s) => s.word === item.hanzi && s.band === selectedBand)
        .primaryKeys();
      if (toDelete.length) {
        await db.userSavedSentences.bulkDelete(toDelete as string[]);
      }
    }
    setSentences((prev) => prev.filter((s) => !s.id.startsWith('usent-')));
    setSavedCount(0);
    setStatusNote('Cleared saved generated sentences for this band.');
  };

  const handleExportToFlashcards = async () => {
    const added = await addVocabToSrs(item, userId);
    onToast?.(
      added
        ? `Exported 「${item.hanzi}」 + ${sentences.length} examples to SRS Flashcards!`
        : `「${item.hanzi}」 is already in your SRS Vault.`
    );
  };

  const handleQueueAi = async () => {
    await queueWordForAiSentences(item.hanzi, selectedBand, contextStyle);
    setStatusNote(`Queued 「${item.hanzi}」 (${selectedBand}) for AI deep sentence generation when online.`);
  };

  return (
    <div className="mt-3 pt-3 border-t border-[#EAECEF] space-y-3">
      {/* 1. Band & Usage Switcher Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
            Switch Band Usage &amp; Sentence Level
          </span>
          {profile.distinctSenseCount >= 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(!compareOpen)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7C3AED] hover:underline"
            >
              Compare Usage Across Bands ({profile.distinctSenseCount} senses)
              {compareOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {ALL_BAND_KEYS.map((b) => {
            const isOfficial = profile.bandUsages[b].isOfficial;
            const active = selectedBand === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBand(b)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition ${
                  active
                    ? 'bg-[#171821] text-white shadow-sm'
                    : isOfficial
                    ? 'bg-[#F3F0FF] text-[#5B21B6] hover:bg-[#E4DCFF]'
                    : 'bg-[#F3F4F8] text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {b}
                {isOfficial && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[#A78BFA]' : 'bg-[#7C3AED]'}`}
                    title="Official band sense / POS"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Band Usage Box */}
        <div className="p-3 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-[#7C3AED] text-white text-[10px] font-bold">
              {selectedBand}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-[#EAECEF] text-[10px] font-bold text-[#374151]">
              {activeSense.pos}
            </span>
            <span className="text-xs font-bold text-[#111827]">{activeSense.pinyin}</span>
            <span className="text-[11px] font-semibold text-[#6B7280]">{activeSense.zhuyin}</span>
            <SpeakButton text={item.hanzi} rate={settings.ttsRate} size="xs" />
          </div>
          <p className="text-xs font-semibold text-[#111827]">{activeSense.meaning}</p>
          <p className="text-[11px] text-[#4B5563] leading-relaxed">{activeSense.usageNote}</p>
        </div>

        {/* Collapsible Compare Usage Across Bands Drawer */}
        {compareOpen && (
          <div className="p-3 rounded-xl bg-[#F3F0FF]/60 border border-[#DDD6FE] space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-[#5B21B6]">
              Band-by-Band Evolution for 「{item.hanzi}」
            </div>
            {profile.officialBands.map((b) => {
              const s = profile.bandUsages[b];
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setSelectedBand(b)}
                  className={`w-full text-left p-2 rounded-lg border text-xs flex flex-wrap items-baseline gap-2 transition ${
                    selectedBand === b
                      ? 'bg-white border-[#7C3AED]'
                      : 'bg-white/70 border-[#EAECEF] hover:bg-white'
                  }`}
                >
                  <span className="px-1.5 py-0.5 rounded bg-[#171821] text-white text-[10px] font-bold shrink-0">
                    {b}
                  </span>
                  <span className="text-[10px] font-bold text-[#7C3AED] shrink-0">{s.pos}</span>
                  <span className="font-semibold text-[#111827] shrink-0">{s.pinyin}</span>
                  <span className="text-[#374151] flex-1">{s.meaning}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Unlimited Sentence Generator Controls */}
      <div className="p-2.5 rounded-xl bg-[#F3F4F8] border border-[#EAECEF] space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={contextStyle}
            onChange={(e) => setContextStyle(e.target.value as SentenceContextStyle)}
            className="px-2 py-1 rounded-lg bg-white border border-[#EAECEF] text-[11px] font-semibold text-[#374151]"
          >
            {SENTENCE_CONTEXT_STYLES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg bg-white border border-[#EAECEF] p-0.5">
            {([3, 5, 10] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBatchSize(n)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  batchSize === n ? 'bg-[#171821] text-white' : 'text-[#6B7280]'
                }`}
              >
                +{n}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerateMore}
            disabled={loading}
            className="px-3 py-1 rounded-lg bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-[11px] font-bold inline-flex items-center gap-1 transition disabled:opacity-60"
          >
            <Sparkles className="w-3 h-3" />
            {loading ? 'Generating...' : `+ Generate More Sentences`}
          </button>

          {!settings.geminiApiKey && !settings.useOllama && (
            <button
              type="button"
              onClick={handleQueueAi}
              className="px-2 py-1 rounded-lg bg-white border border-[#EAECEF] text-[10px] font-semibold text-[#6B7280] hover:text-[#111827] inline-flex items-center gap-1"
              title="Queue for Gemini AI when Wi-Fi & API key are available"
            >
              <Clock className="w-3 h-3" /> Queue AI
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B7280]">
          <span>
            Showing <strong>{sentences.length}</strong> sentences ({savedCount} saved offline for{' '}
            {item.hanzi} · {selectedBand})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportToFlashcards}
              className="font-semibold text-[#7C3AED] hover:underline inline-flex items-center gap-0.5"
            >
              <Layers className="w-3 h-3" /> Export to Flashcards
            </button>
            {savedCount > 0 && (
              <button
                type="button"
                onClick={handleClearGenerated}
                className="font-semibold text-rose-600 hover:underline inline-flex items-center gap-0.5"
              >
                <Trash2 className="w-3 h-3" /> Clear Generated
              </button>
            )}
          </div>
        </div>

        {statusNote && (
          <div className="text-[10px] font-semibold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-lg">
            {statusNote}
          </div>
        )}
      </div>

      {/* 3. Example Sentences List */}
      <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
        {sentences.map((s) => (
          <div
            key={s.id}
            className="p-3 rounded-xl bg-white border border-[#EAECEF] hover:border-[#DDD6FE] space-y-1.5 transition"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <HighlightedHanziSentence zh={s.zh} targetWord={item.hanzi} />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <SpeakButton text={s.zh} rate={settings.ttsRate} showSlow size="xs" />
              </div>
            </div>
            <p className="text-xs text-[#374151] font-medium">{s.en}</p>
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-1">
                <span className="px-1.5 py-0.5 rounded bg-[#171821] text-white text-[9px] font-bold">
                  {s.band}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#F3F0FF] text-[#6C5CE7] text-[9px] font-bold">
                  {s.register}
                </span>
                <span className="text-[10px] text-[#6B7280]">{s.wordUsageNote}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddCharsToPdf(item.hanzi)}
                  className="text-[10px] font-semibold text-[#6B7280] hover:text-[#111827] inline-flex items-center gap-0.5"
                >
                  <FilePlus2 className="w-3 h-3" /> PDF
                </button>
                <button
                  type="button"
                  onClick={handleExportToFlashcards}
                  className="text-[10px] font-semibold text-[#7C3AED] hover:underline inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> SRS
                </button>
              </div>
            </div>
          </div>
        ))}
        {sentences.length === 0 && !loading && (
          <div className="text-center py-4 text-xs text-[#6B7280]">
            Click <strong>+ Generate More Sentences</strong> to create {selectedBand} Taiwan examples for 「{item.hanzi}」.
          </div>
        )}
      </div>
    </div>
  );
};
