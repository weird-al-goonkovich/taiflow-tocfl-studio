import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FilePlus2,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AppSettings, GrammarItem, SrsCard, TocflBand, UserVocabProgress, VocabDomain, VocabItem } from '../types';
import { RubyText } from './RubyText';
import { speakTaiwanText } from '../lib/taiwanAudio';
import { SpeakButton } from './SpeakButton';
import { stripToneMarks, TAIWAN_SWAP_RULES } from '../utils/zhTw';
import { addVocabToSrs, computeNextSm2, db, logActivity } from '../db/db';
import { searchUnifiedOfflineDict } from '../db/offlineDictService';
import { HanziText } from './HanziText';
import { WordBandUsagePanel } from './WordBandUsagePanel';

interface DictionarySrsModuleProps {
  userId?: string;
  vocab: VocabItem[];
  grammar?: GrammarItem[];
  userVocabProgress?: UserVocabProgress[];
  srsCards: SrsCard[];
  settings: AppSettings;
  globalSearch: string;
  onAddCharsToPdf: (chars: string) => void;
}

const BANDS: ('ALL' | TocflBand)[] = ['ALL', 'Novice 1', 'Novice 2', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const OFFICIAL_TOPIC_DOMAINS = [
  '個人資料',
  '工作',
  '教育',
  '房屋與家庭、環境',
  '日常生活',
  '閒暇時間、娛樂',
  '與他人的關係',
  '旅行',
  '健康及身體照護',
  '購物',
  '飲食',
  '其他',
];
const DOMAINS: ('ALL' | VocabDomain)[] = [
  'ALL',
  'Daily',
  'Campus',
  'Workplace',
  'Semiconductor',
  'Physics',
  'Math',
  'Idiom',
];

export const DictionarySrsModule: React.FC<DictionarySrsModuleProps> = ({
  userId = '',
  vocab,
  grammar = [],
  userVocabProgress = [],
  srsCards,
  settings,
  globalSearch,
  onAddCharsToPdf,
}) => {
  const [tab, setTab] = useState<'dictionary' | 'srs'>('dictionary');
  const [expandedWordIds, setExpandedWordIds] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');
  const [band, setBand] = useState<'ALL' | TocflBand>('ALL');
  const [domain, setDomain] = useState<'ALL' | VocabDomain>('ALL');
  const [topicDomain, setTopicDomain] = useState<string>('ALL');
  const [textbookFilter, setTextbookFilter] = useState<string>('ALL');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [onlyCore, setOnlyCore] = useState(false);
  const [sortBy, setSortBy] = useState<'official' | 'freq' | 'pinyin' | 'unmastered'>('official');
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const masteredVocabSet = useMemo(
    () => new Set(userVocabProgress.filter((p) => p.status === 'mastered').map((p) => p.vocabId)),
    [userVocabProgress]
  );

  const handleToggleMasteredWord = async (item: VocabItem) => {
    if (!userId) return;
    const id = `${userId}:${item.id}`;
    const alreadyMastered = masteredVocabSet.has(item.id);
    if (alreadyMastered) {
      await db.userVocabProgress.delete(id);
    } else {
      await db.userVocabProgress.put({
        id,
        userId,
        vocabId: item.id,
        hanzi: item.hanzi,
        status: 'mastered',
        level: item.level,
        domain: item.domain,
        lastReviewedAt: Date.now(),
      });
      await logActivity(
        {
          title: `${item.hanzi} · Mastered`,
          category: `${item.level} ${item.topicDomain ? `· ${item.topicDomain}` : ''}`,
          metric: '+10 XP',
          kind:
            item.domain === 'Semiconductor' || item.domain === 'Physics' || item.domain === 'Math'
              ? 'stem'
              : 'vocab',
          xp: 10,
        },
        userId
      );
    }
  };

  // SRS state
  const [srsMode, setSrsMode] = useState<'recognition' | 'recall' | 'listening'>('recognition');
  const [revealed, setRevealed] = useState(false);

  const effectiveQuery = (query || globalSearch).trim();

  // Simplified / Mainland redirect detection
  const redirectMatch = useMemo(() => {
    if (!effectiveQuery) return null;
    return TAIWAN_SWAP_RULES.find(
      (r) => r.mainland !== r.taiwan && effectiveQuery.includes(r.mainland)
    );
  }, [effectiveQuery]);

  const bandCounts = useMemo(() => {
    const c: Record<string, number> = { ALL: vocab.length };
    for (const b of BANDS) {
      if (b !== 'ALL') c[b] = vocab.filter((v) => v.level === b).length;
    }
    return c;
  }, [vocab]);

  const filteredVocab = useMemo(() => {
    const q = stripToneMarks(redirectMatch ? redirectMatch.taiwan : effectiveQuery);
    const list = vocab.filter((v) => {
      if (band !== 'ALL' && v.level !== band) return false;
      if (domain !== 'ALL' && v.domain !== domain) return false;
      if (topicDomain !== 'ALL' && v.topicDomain !== topicDomain) return false;
      if (textbookFilter !== 'ALL') {
        const tags = v.textbookTags || (v.textbook ? [v.textbook] : []);
        if (!tags.some((t) => t.startsWith(textbookFilter))) return false;
      }
      if (onlyCore && !v.isCoreWord) return false;
      if (posFilter !== 'ALL' && !(v.pos || '').startsWith(posFilter)) return false;
      if (!q) return true;
      return (
        v.hanzi.includes(effectiveQuery) ||
        (v.variants && v.variants.some((vr) => vr.includes(effectiveQuery))) ||
        (redirectMatch && v.hanzi.includes(redirectMatch.taiwan)) ||
        (v.simplifiedAlias && v.simplifiedAlias.includes(effectiveQuery)) ||
        stripToneMarks(v.pinyin).includes(q) ||
        v.zhuyin.includes(effectiveQuery) ||
        v.en.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'freq') {
      return [...list].sort((a, b) => (a.frequencyRank ?? 999999) - (b.frequencyRank ?? 999999));
    }
    if (sortBy === 'pinyin') {
      return [...list].sort((a, b) => stripToneMarks(a.pinyin).localeCompare(stripToneMarks(b.pinyin)));
    }
    if (sortBy === 'unmastered') {
      return [...list].sort((a, b) => Number(masteredVocabSet.has(a.id)) - Number(masteredVocabSet.has(b.id)));
    }
    return list;
  }, [vocab, band, domain, topicDomain, textbookFilter, onlyCore, posFilter, sortBy, effectiveQuery, redirectMatch, masteredVocabSet]);

  const cedictFallbackHits = useMemo(() => {
    if (!effectiveQuery || band !== 'ALL' || domain !== 'ALL') return [];
    const curatedSet = new Set(filteredVocab.map((v) => v.hanzi));
    return searchUnifiedOfflineDict(redirectMatch ? redirectMatch.taiwan : effectiveQuery, vocab, 40)
      .filter((h) => !curatedSet.has(h.hanzi));
  }, [effectiveQuery, band, domain, filteredVocab, vocab, redirectMatch]);
  const dueCards = useMemo(
    () => srsCards.filter((c) => c.dueAt <= Date.now()).sort((a, b) => a.dueAt - b.dueAt),
    [srsCards]
  );

  const currentCard = dueCards[0] || srsCards[0];

  const handleAddSrs = async (item: VocabItem) => {
    const added = await addVocabToSrs(item);
    setAddedToast(added ? `Added 「${item.hanzi}」 to SRS Vault` : `「${item.hanzi}」 is already in SRS`);
    setTimeout(() => setAddedToast(null), 2200);
  };

  const handleGrade = async (quality: 1 | 3 | 4 | 5) => {
    if (!currentCard) return;
    const updated = computeNextSm2(currentCard, quality);
    await db.srsCards.put(updated);
    await logActivity({
      title: `${currentCard.hanzi} · SRS Review`,
      category: `${currentCard.level} · Next in ${updated.intervalDays}d`,
      metric: quality >= 4 ? '+15 XP' : '+8 XP',
      kind: 'vocab',
      xp: quality >= 4 ? 15 : 8,
    });
    setRevealed(false);
  };

  const srsVocabSet = useMemo(() => new Set(srsCards.map((c) => c.vocabId)), [srsCards]);

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Taiwan Dictionary &amp; SRS Vault</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Strict Taiwan Traditional Chinese (繁體中文 / 台灣用語) · 100% Offline Fuzzy Search &amp; SM-2 Flashcards
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
            <button
              onClick={() => setTab('dictionary')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === 'dictionary' ? 'bg-[#171821] text-white shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Dictionary ({vocab.length})
            </button>
            <button
              onClick={() => setTab('srs')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                tab === 'srs' ? 'bg-[#7C3AED] text-white shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              SRS Flashcards ({dueCards.length} due)
            </button>
          </div>
        </div>

        {addedToast && (
          <div className="mt-3 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {addedToast}
          </div>
        )}

        {tab === 'dictionary' && (
          <div className="mt-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Traditional, Simplified (auto-redirects to TW), Pinyin, Zhuyin, or English (e.g. 晶片, 芯片, diànjīngtǐ, wafer)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>

            {redirectMatch && (
              <div className="px-3.5 py-2 rounded-xl bg-[#F3F0FF] border border-[#DDD6FE] text-xs text-[#5B21B6] flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Taiwan Traditional Redirect:</strong> 「{redirectMatch.mainland}」 →{' '}
                  <strong className="underline">{redirectMatch.taiwan}</strong> ({redirectMatch.reason})
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1">
                {BANDS.map((b) => (
                  <button
                    key={b}
                    onClick={() => setBand(b)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      band === b
                        ? 'bg-[#171821] text-white'
                        : 'bg-[#F3F4F8] text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {b} ({bandCounts[b] || 0})
                  </button>
                ))}
              </div>
              <div className="h-6 w-px bg-[#EAECEF] hidden sm:block" />
              <select
                value={textbookFilter}
                onChange={(e) => setTextbookFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#047857]"
                title="Filter by Official OCAC TCML Textbooks"
              >
                <option value="ALL">All TCML Textbooks</option>
                <option value="來！學華語 B1">來！學華語 Book 1 (Novice)</option>
                <option value="來！學華語 B2">來！學華語 Book 2 (A1)</option>
                <option value="來！學華語 B3">來！學華語 Book 3 (A2)</option>
                <option value="來！學華語 B4">來！學華語 Book 4 (B1)</option>
                <option value="來！學華語 B5">來！學華語 Book 5 (B1)</option>
                <option value="來！學華語 B6">來！學華語 Book 6 (B2)</option>
                <option value="五百字說華語">五百字說華語 (A1–A2)</option>
                <option value="一千字說華語">一千字說華語 (A2–B1)</option>
              </select>
              <select
                value={topicDomain}
                onChange={(e) => setTopicDomain(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold text-[#374151]"
                title="Filter by 12 official TOCFL Task Domains (任務領域)"
              >
                <option value="ALL">All 任務領域 (12 Topics)</option>
                {OFFICIAL_TOPIC_DOMAINS.map((td) => (
                  <option key={td} value={td}>
                    {td}
                  </option>
                ))}
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="px-2.5 py-1 rounded-lg bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold text-[#374151]"
              >
                <option value="official">Sort: Official Order</option>
                <option value="freq">Sort: Most Frequent First</option>
                <option value="pinyin">Sort: Pinyin A–Z</option>
                <option value="unmastered">Sort: Unmastered First</option>
              </select>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold text-[#374151]"
                title="Filter by Part of Speech (N, V, Vs, V-sep, M, Adv, Conj)"
              >
                <option value="ALL">All POS</option>
                <option value="N">N (Noun)</option>
                <option value="V">V (Verb)</option>
                <option value="Vs">Vs (Stative Verb)</option>
                <option value="V-sep">V-sep (Separable)</option>
                <option value="M">M (Measure Word)</option>
                <option value="Adv">Adv (Adverb)</option>
                <option value="Conj">Conj (Conjunction)</option>
              </select>
              <button
                onClick={() => setOnlyCore(!onlyCore)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  onlyCore ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-700'
                }`}
              >
                ★ Core Only
              </button>
              <div className="flex flex-wrap gap-1">
                {DOMAINS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDomain(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      domain === d
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#F3F4F8] text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dictionary Grid */}
      {tab === 'dictionary' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredVocab.slice(0, 60).map((item, cardIdx) => {
            const inSrs = srsVocabSet.has(item.id);
            const isKnown = masteredVocabSet.has(item.id);
            const isBandPanelOpen =
              expandedWordIds[item.id] ?? (Boolean(effectiveQuery) && cardIdx === 0);
            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border shadow-card p-5 flex flex-col justify-between gap-3 transition ${
                  isKnown ? 'border-[#10B981]/60 bg-[#ECFDF5]/20' : 'border-[#EAECEF] hover:border-[#7C3AED]/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleMasteredWord(item)}
                        title={isKnown ? 'Mastered (click to uncheck)' : 'Tick: I know this word'}
                        className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                          isKnown
                            ? 'bg-[#10B981] border-[#10B981] text-white'
                            : 'bg-white border-slate-300 hover:border-[#7C3AED]'
                        }`}
                      >
                        {isKnown && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </button>
                      <div>
                        <RubyText
                          hanzi={item.hanzi}
                          pinyin={item.pinyin}
                          zhuyin={item.zhuyin}
                          rubyMode={settings.rubyMode}
                          toneColors={settings.toneColors}
                          size="lg"
                        />
                        <p className="text-sm font-semibold text-[#111827] mt-1.5">{item.en}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="flex flex-wrap justify-end items-center gap-1">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#171821] text-white">
                          {item.level}
                        </span>
                        {item.tbclLevel && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#F3F0FF] text-[#6C5CE7]">
                            {item.tbclLevel}
                          </span>
                        )}
                        {item.isCoreWord && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            ★ Core
                          </span>
                        )}
                        {item.textbook && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
                            {item.textbook}
                          </span>
                        )}
                        {item.pos && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#F8F9FB] text-[#374151] border border-[#EAECEF]">
                            {item.pos}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-[#6B7280]">
                        {item.topicDomain && (
                          <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#059669] font-semibold">
                            {item.topicDomain}
                          </span>
                        )}
                        {item.frequencyRank && (
                          <span className="font-mono font-semibold text-[#6B7280]">
                            #{item.frequencyRank.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {item.taiwanNote && (
                    <div className="mt-3 px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#F1F3F5] text-xs text-[#374151]">
                      <span className="font-semibold text-[#7C3AED]">Taiwan Note: </span>
                      {item.taiwanNote}
                    </div>
                  )}

                  {/* Character-by-Character Individual Hanzi Audio Strip */}
                  {Array.from(item.hanzi).length > 1 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {Array.from(item.hanzi).map((ch, cIdx) => (
                        <button
                          key={`${item.id}-ch-${cIdx}`}
                          onClick={() => speakTaiwanText(ch, { rate: 0.85 })}
                          title={`Play individual Hanzi 「${ch}」`}
                          className="px-2 py-1 rounded-lg bg-[#F8F9FB] hover:bg-[#F3F0FF] border border-[#EAECEF] hover:border-[#7C3AED] text-xs font-hanzi font-bold text-[#111827] inline-flex items-center gap-1 transition"
                        >
                          {ch} <Volume2 className="w-2.5 h-2.5 text-[#7C3AED]" />
                        </button>
                      ))}
                    </div>
                  )}

                  {item.collocations.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item.collocations.map((col) => (
                        <span
                          key={col}
                          className="px-2 py-0.5 rounded-md bg-[#F3F4F8] text-[11px] font-medium text-[#374151]"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.examples[0] && (
                    <div className="mt-3 pt-3 border-t border-[#F1F3F5] space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="leading-loose">
                          <HanziText text={item.examples[0].zh} surface="light" size="xs" interactive />
                        </div>
                        <button
                          onClick={() => speakTaiwanText(item.examples[0].zh, { rate: settings.ttsRate })}
                          className="p-1 rounded-lg hover:bg-[#F3F0FF] text-[#6B7280] hover:text-[#7C3AED] shrink-0"
                          title="Listen (zh-TW)"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#6B7280]">{item.examples[0].en}</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <SpeakButton text={item.hanzi} rate={settings.ttsRate} showSlow label="Listen" size="xs" />
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedWordIds((prev) => ({
                        ...prev,
                        [item.id]: !isBandPanelOpen,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      isBandPanelOpen
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#F3F0FF] text-[#6C5CE7] hover:bg-[#E4DCFF]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {isBandPanelOpen ? 'Hide Band Usage & Sentences' : 'Band Usage & Sentences'}
                  </button>
                  <button
                    onClick={() => handleAddSrs(item)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      inSrs
                        ? 'bg-[#ECFDF5] text-[#059669]'
                        : 'bg-[#171821] text-white hover:bg-[#2A2C3B]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" /> {inSrs ? 'In SRS' : 'Add to SRS'}
                  </button>
                  <button
                    onClick={() => onAddCharsToPdf(item.hanzi)}
                    className="px-3 py-1.5 rounded-xl border border-[#EAECEF] hover:border-[#7C3AED] hover:text-[#7C3AED] text-xs font-semibold text-[#374151] inline-flex items-center gap-1.5 transition ml-auto"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" /> + Hanzi PDF
                  </button>
                </div>

                {isBandPanelOpen && (
                  <WordBandUsagePanel
                    item={item}
                    allVocab={vocab}
                    allGrammar={grammar}
                    userId={userId}
                    settings={settings}
                    onAddCharsToPdf={onAddCharsToPdf}
                    onToast={(msg) => {
                      setAddedToast(msg);
                      setTimeout(() => setAddedToast(null), 2500);
                    }}
                  />
                )}
              </div>
            );
          })}
          {cedictFallbackHits.map((hit) => (
            <div
              key={`cedict-${hit.hanzi}`}
              className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-col justify-between gap-3 hover:border-[#7C3AED]/40 transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <HanziText text={hit.hanzi} pinyinOverride={hit.pinyin} surface="light" size="lg" />
                  <p className="text-sm font-semibold text-[#111827] mt-1.5">{hit.en}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F3F4F8] text-[#6B7280] shrink-0">
                  {hit.sourceBadge}
                </span>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => speakTaiwanText(hit.hanzi, { rate: settings.ttsRate })}
                  className="px-3 py-1.5 rounded-xl bg-[#F3F4F8] hover:bg-[#EAECEF] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Listen
                </button>
                <button
                  onClick={() => onAddCharsToPdf(hit.hanzi)}
                  className="px-3 py-1.5 rounded-xl border border-[#EAECEF] hover:border-[#7C3AED] hover:text-[#7C3AED] text-xs font-semibold text-[#374151] inline-flex items-center gap-1.5 ml-auto"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> + Hanzi PDF
                </button>
              </div>
            </div>
          ))}
          {filteredVocab.length === 0 && cedictFallbackHits.length === 0 && (
            <div className="col-span-full bg-white rounded-2xl border border-[#EAECEF] p-10 text-center text-sm text-[#6B7280]">
              No matching Taiwan Traditional Chinese entries found. Try searching by Pinyin, English, or STEM domain.
            </div>
          )}
        </div>
      )}

      {/* SRS Flashcard Engine */}
      {tab === 'srs' && (
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2">
              {(['recognition', 'recall', 'listening'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setSrsMode(m);
                    setRevealed(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                    srsMode === m ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-[#6B7280]">
              {dueCards.length} due now · {srsCards.length} total in vault
            </span>
          </div>

          {currentCard ? (
            <div className="text-center py-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F3F0FF] text-[#7C3AED] text-xs font-semibold">
                {currentCard.level} · {currentCard.domain} · Rep {currentCard.repetitions}
              </div>

              {srsMode === 'recognition' && (
                <div className="py-4">
                  <div className="text-5xl font-bold font-hanzi text-[#111827] tracking-wider">
                    {currentCard.hanzi}
                  </div>
                </div>
              )}

              {srsMode === 'recall' && (
                <div className="py-4">
                  <p className="text-2xl font-bold text-[#111827]">{currentCard.en}</p>
                  <p className="text-xs text-[#6B7280] mt-2">Recall the Taiwan Traditional Chinese &amp; tones</p>
                </div>
              )}

              {srsMode === 'listening' && (
                <div className="py-4">
                  <button
                    onClick={() => speakTaiwanText(currentCard.hanzi, { rate: settings.ttsRate })}
                    className="w-20 h-20 rounded-full bg-[#7C3AED] hover:bg-[#6C5CE7] text-white inline-flex items-center justify-center shadow-lg transition"
                  >
                    <Volume2 className="w-8 h-8" />
                  </button>
                  <p className="text-xs text-[#6B7280] mt-3">Click to hear zh-TW pronunciation</p>
                </div>
              )}

              {!revealed ? (
                <button
                  onClick={() => {
                    setRevealed(true);
                    speakTaiwanText(currentCard.hanzi, { rate: settings.ttsRate });
                  }}
                  className="px-6 py-3 rounded-xl bg-[#171821] hover:bg-[#2A2C3B] text-white text-sm font-semibold transition"
                >
                  Reveal Answer
                </button>
              ) : (
                <div className="space-y-5 animate-fade-in">
                  <div className="p-5 rounded-2xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2">
                    <RubyText
                      hanzi={currentCard.hanzi}
                      pinyin={currentCard.pinyin}
                      zhuyin={currentCard.zhuyin}
                      rubyMode="both"
                      toneColors={settings.toneColors}
                      size="xl"
                    />
                    <p className="text-base font-bold text-[#111827] pt-1">{currentCard.en}</p>
                    <button
                      onClick={() => speakTaiwanText(currentCard.hanzi, { rate: settings.ttsRate })}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Play zh-TW Audio
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    <button
                      onClick={() => handleGrade(1)}
                      className="py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition"
                    >
                      Again (1d)
                    </button>
                    <button
                      onClick={() => handleGrade(3)}
                      className="py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold transition"
                    >
                      Hard
                    </button>
                    <button
                      onClick={() => handleGrade(4)}
                      className="py-2.5 rounded-xl bg-[#ECFDF5] hover:bg-emerald-100 text-[#059669] text-xs font-bold transition"
                    >
                      Good
                    </button>
                    <button
                      onClick={() => handleGrade(5)}
                      className="py-2.5 rounded-xl bg-[#F3F0FF] hover:bg-[#E4DCFF] text-[#7C3AED] text-xs font-bold transition"
                    >
                      Easy
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-10 text-sm text-[#6B7280]">
              <RotateCcw className="w-8 h-8 mx-auto mb-2 text-[#7C3AED]" />
              Your SRS vault is empty. Add words from the Dictionary!
            </div>
          )}
        </div>
      )}
    </div>
  );
};
