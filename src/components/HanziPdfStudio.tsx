import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Save,
  Scissors,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppSettings, CharEntry, HanziPdfRow, SrsCard, TocflBand, UserVocabProgress, VocabItem } from '../types';
import {
  buildA4VectorHtml,
  COLS_PER_ROW,
  downloadBrowserA4Pdf,
  paginateHanziRows,
  parseHanziEntries,
  resolveRowCells,
  ROWS_PER_PAGE,
} from '../utils/hanziPdfEngine';
import { db, logActivity } from '../db/db';
import { lookupWordOffline, searchUnifiedOfflineDict, type UnifiedDictHit } from '../db/offlineDictService';
import { getPhrasePinyinAndZhuyinOffline } from '../lib/annotateHanzi';
import { lookupRareCharHybrid } from '../utils/ai';
import { HanziText } from './HanziText';
import { SpeakButton } from './SpeakButton';
import { TOCFL_BANDS } from '../data/grammarData';

interface HanziPdfStudioProps {
  charMap: Record<string, CharEntry>;
  vocab: VocabItem[];
  userVocabProgress?: UserVocabProgress[];
  srsCards: SrsCard[];
  settings: AppSettings;
  injectedChars?: string;
  onConsumeInjected?: () => void;
}

const PDF_PICKER_BANDS: TocflBand[] = ['Novice 1', 'Novice 2', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const PDF_TOPIC_DOMAINS = [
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

const DEFAULT_STEM_WORDS = [
  '半導體',
  '晶圓',
  '微影',
  '蝕刻',
  '良率',
  '電晶體',
  '能隙',
  '量子力學',
  '微積分',
  '矩陣',
];

type PickerCategory =
  | 'ALL'
  | 'TOCFL'
  | 'Semiconductor'
  | 'Physics'
  | 'Math'
  | 'TEXTBOOK'
  | 'SRS';

const TCML_BOOKS = [
  { id: '來！學華語 B1', label: 'Book 1 (Novice)' },
  { id: '來！學華語 B2', label: 'Book 2 (A1)' },
  { id: '來！學華語 B3', label: 'Book 3 (A2)' },
  { id: '來！學華語 B4', label: 'Book 4 (B1)' },
  { id: '來！學華語 B5', label: 'Book 5 (B1)' },
  { id: '來！學華語 B6', label: 'Book 6 (B2)' },
  { id: '五百字說華語', label: '五百字說華語' },
  { id: '一千字說華語', label: '一千字說華語' },
];

const A4_PREVIEW_W = 794;
const A4_PREVIEW_H = 1123;

export const HanziPdfStudio: React.FC<HanziPdfStudioProps> = ({
  charMap,
  vocab,
  userVocabProgress = [],
  srsCards,
  settings,
  injectedChars,
  onConsumeInjected,
}) => {
  const [builderTab, setBuilderTab] = useState<'picker' | 'manual'>('picker');
  const [title, setTitle] = useState('TaiFlow 台流中文 · Semiconductor & STEM 24×20');
  const [tag, setTag] = useState('TOCFL B2–C2 · STEM');

  // Picker state
  const [pickerQuery, setPickerQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pickerCat, setPickerCat] = useState<PickerCategory>('ALL');
  const [tocflSubBand, setTocflSubBand] = useState<TocflBand>('A1');
  const [pickerTopic, setPickerTopic] = useState<string>('ALL');
  const [pickerOnlyUnmastered, setPickerOnlyUnmastered] = useState(false);
  const [pickerSortFreq, setPickerSortFreq] = useState(false);
  const [textbookId, setTextbookId] = useState<string>('來！學華語 B1');
  const [textbookLesson, setTextbookLesson] = useState<string>('ALL');

  const masteredVocabSet = useMemo(
    () => new Set(userVocabProgress.filter((p) => p.status === 'mastered').map((p) => p.vocabId)),
    [userVocabProgress]
  );

  // Manual tab state
  const [inputMode, setInputMode] = useState<'phrase' | 'char'>('phrase');
  const [rawInput, setRawInput] = useState(DEFAULT_STEM_WORDS.join(', '));
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [stripPunctuation, setStripPunctuation] = useState(true);

  // Sheet layout controls
  const [traceCount, setTraceCount] = useState(2);
  const [meaningSide, setMeaningSide] = useState<'right' | 'left'>('right');
  const [pinyinMode, setPinyinMode] = useState<'first-only' | 'all-guides'>('first-only');
  const [showZhuyin, setShowZhuyin] = useState(false);
  const [fillBlankRows, setFillBlankRows] = useState(true);
  const [showPhraseDividers, setShowPhraseDividers] = useState(true);
  const [previewPage, setPreviewPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Debounce picker search for ultra-smooth 123k offline querying
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(pickerQuery), 120);
    return () => clearTimeout(t);
  }, [pickerQuery]);

  // Responsive A4 preview scaling via ResizeObserver (Zero horizontal clipping!)
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.66);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateScale = () => {
      const avail = el.clientWidth - 4;
      if (avail > 0) setPreviewScale(Math.min(1, avail / A4_PREVIEW_W));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const makeRowForPhrase = (phrase: string, override?: Partial<HanziPdfRow>): HanziPdfRow => {
    const hit = lookupWordOffline(phrase, vocab);
    if (hit) {
      return {
        id: `${phrase}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        char: hit.hanzi,
        pinyin: override?.pinyin || hit.pinyin,
        zhuyin: override?.zhuyin || hit.zhuyin,
        meaning: override?.meaning || hit.en.split(';')[0].trim(),
      };
    }
    const chars = Array.from(phrase);
    if (chars.length === 1 && charMap[chars[0]]) {
      const c = charMap[chars[0]];
      return {
        id: `${phrase}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        char: phrase,
        pinyin: override?.pinyin || c.pinyin,
        zhuyin: override?.zhuyin || c.zhuyin,
        meaning: override?.meaning || c.meaning,
      };
    }
    const auto = getPhrasePinyinAndZhuyinOffline(phrase);
    return {
      id: `${phrase}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      char: phrase,
      pinyin: override?.pinyin || auto.pinyin,
      zhuyin: override?.zhuyin || auto.zhuyin,
      meaning: override?.meaning || '',
    };
  };

  const [rows, setRows] = useState<HanziPdfRow[]>(() =>
    DEFAULT_STEM_WORDS.map((w) => makeRowForPhrase(w))
  );

  // Backfill meanings once vocab/offlineDict finishes loading
  useEffect(() => {
    if (vocab.length === 0) return;
    setRows((prev) =>
      prev.map((r) => {
        if (r.meaning && r.pinyin) return r;
        const hit = lookupWordOffline(r.char, vocab);
        if (!hit) return r;
        return {
          ...r,
          pinyin: r.pinyin || hit.pinyin,
          zhuyin: r.zhuyin || hit.zhuyin,
          meaning: r.meaning || hit.en.split(';')[0].trim(),
        };
      })
    );
  }, [vocab]);

  // Handle whole word/phrase injected from Dictionary / Reading / STEM Hub / Word Popover
  useEffect(() => {
    if (injectedChars) {
      const entries = parseHanziEntries(injectedChars, {
        mode: 'phrase',
        removeDuplicates: true,
        stripPunctuation: true,
      });
      setRows((prev) => {
        const existing = new Set(prev.map((r) => r.char));
        const additions = entries
          .filter((e) => !existing.has(e))
          .map((e) => makeRowForPhrase(e));
        return [...prev, ...additions];
      });
      flash(`Added 「${injectedChars.slice(0, 24)}」 to A4 Hanzi Sheet!`);
      onConsumeInjected?.();
    }
  }, [injectedChars]);

  const rowCharSet = useMemo(() => new Set(rows.map((r) => r.char)), [rows]);

  // Browsable & searchable candidate list for Tab 1 (Dictionary Picker & Decks)
  const pickerHits = useMemo((): UnifiedDictHit[] => {
    if (debouncedQuery.trim()) {
      return searchUnifiedOfflineDict(debouncedQuery, vocab, 60);
    }

    if (pickerCat === 'SRS') {
      return srsCards.map((c) => ({
        hanzi: c.hanzi,
        pinyin: c.pinyin,
        zhuyin: c.zhuyin,
        en: c.en,
        sourceBadge: `SRS · ${c.level}`,
        level: c.level,
        domain: c.domain,
      }));
    }

    let pool = vocab;
    if (pickerCat === 'TOCFL') {
      pool = vocab.filter((v) => v.level === tocflSubBand);
    } else if (pickerCat === 'Semiconductor' || pickerCat === 'Physics' || pickerCat === 'Math') {
      pool = vocab.filter((v) => v.domain === pickerCat);
    } else if (pickerCat === 'TEXTBOOK') {
      pool = vocab.filter((v) => {
        const tags = v.textbookTags || (v.textbook ? [v.textbook] : []);
        return tags.some((t) =>
          textbookLesson === 'ALL' ? t.startsWith(textbookId) : t === `${textbookId}·L${textbookLesson}`
        );
      });
    }

    if (pickerTopic !== 'ALL') {
      pool = pool.filter((v) => v.topicDomain === pickerTopic);
    }
    if (pickerOnlyUnmastered) {
      pool = pool.filter((v) => !masteredVocabSet.has(v.id));
    }
    if (pickerSortFreq) {
      pool = [...pool].sort((a, b) => (a.frequencyRank ?? 999999) - (b.frequencyRank ?? 999999));
    }

    return pool.slice(0, 100).map((v) => ({
      hanzi: v.hanzi,
      pinyin: v.pinyin,
      zhuyin: v.zhuyin,
      en: v.en,
      sourceBadge:
        pickerCat === 'TEXTBOOK'
          ? (v.textbookTags?.find((t) => t.startsWith(textbookId)) || textbookId)
          : v.topicDomain
          ? `${v.level} · ${v.topicDomain}`
          : `${v.level} · ${v.domain}`,
      level: v.level,
      domain: v.domain,
      vocabItem: v,
    }));
  }, [debouncedQuery, pickerCat, tocflSubBand, pickerTopic, pickerOnlyUnmastered, pickerSortFreq, textbookId, textbookLesson, vocab, srsCards, masteredVocabSet]);

  const handleToggleHit = (hit: UnifiedDictHit) => {
    if (rowCharSet.has(hit.hanzi)) {
      setRows((prev) => prev.filter((r) => r.char !== hit.hanzi));
    } else {
      const newRow: HanziPdfRow = {
        id: `${hit.hanzi}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        char: hit.hanzi,
        pinyin: hit.pinyin,
        zhuyin: hit.zhuyin,
        meaning: hit.en.split(';')[0].trim(),
      };
      setRows((prev) => [...prev, newRow]);
    }
  };

  const handleFillOnePage = () => {
    const needed = Math.max(0, ROWS_PER_PAGE - rows.length);
    if (needed === 0) {
      flash('Page 1 already has 24 rows! Clear or use Shuffle 24 to replace.');
      return;
    }
    const additions: HanziPdfRow[] = [];
    const used = new Set(rows.map((r) => r.char));
    for (const hit of pickerHits) {
      if (additions.length >= needed) break;
      if (used.has(hit.hanzi)) continue;
      used.add(hit.hanzi);
      additions.push({
        id: `${hit.hanzi}-${Date.now()}-${additions.length}`,
        char: hit.hanzi,
        pinyin: hit.pinyin,
        zhuyin: hit.zhuyin,
        meaning: hit.en.split(';')[0].trim(),
      });
    }
    setRows((prev) => [...prev, ...additions]);
    flash(`Filled +${additions.length} whole words (total ${rows.length + additions.length} / 24)!`);
  };

  const handleShuffle24 = () => {
    const shuffled = [...pickerHits].sort(() => Math.random() - 0.5).slice(0, ROWS_PER_PAGE);
    setRows(
      shuffled.map((hit, idx) => ({
        id: `${hit.hanzi}-${Date.now()}-${idx}`,
        char: hit.hanzi,
        pinyin: hit.pinyin,
        zhuyin: hit.zhuyin,
        meaning: hit.en.split(';')[0].trim(),
      }))
    );
    setPreviewPage(0);
    flash(`Loaded ${shuffled.length} shuffled words from active deck!`);
  };

  const handleManualApply = (
    text: string,
    mode = inputMode,
    dedup = removeDuplicates,
    strip = stripPunctuation
  ) => {
    setRawInput(text);
    const entries = parseHanziEntries(text, { mode, removeDuplicates: dedup, stripPunctuation: strip });
    setRows((prev) => {
      const prevMap = new Map(prev.map((r) => [r.char, r]));
      return entries.map((w, idx) => {
        const ex = prevMap.get(w);
        if (ex) return { ...ex, id: `${w}-${idx}` };
        return makeRowForPhrase(w);
      });
    });
    setPreviewPage(0);
  };

  const handleSplitRow = (idx: number) => {
    const target = rows[idx];
    if (!target) return;
    const chars = Array.from(target.char);
    if (chars.length <= 1) return;
    const splitRows = chars.map((ch) => makeRowForPhrase(ch));
    const next = [...rows];
    next.splice(idx, 1, ...splitRows);
    setRows(next);
    flash(`Split 「${target.char}」 into ${splitRows.length} character rows.`);
  };

  const handleMoveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[idx], next[target]] = [next[target], next[idx]];
    setRows(next);
  };

  const handleAutoFillRare = async () => {
    const missing = rows.filter((r) => !r.pinyin || !r.meaning);
    if (missing.length === 0) {
      flash('All rows already have Pinyin & Meaning filled!');
      return;
    }
    let filled = 0;
    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      if (!updated[i].pinyin || !updated[i].meaning) {
        const hit = lookupWordOffline(updated[i].char, vocab);
        if (hit) {
          updated[i] = {
            ...updated[i],
            pinyin: updated[i].pinyin || hit.pinyin,
            zhuyin: updated[i].zhuyin || hit.zhuyin,
            meaning: updated[i].meaning || hit.en.split(';')[0].trim(),
          };
          filled++;
        } else {
          const res = await lookupRareCharHybrid(updated[i].char, settings);
          if (res) {
            updated[i] = { ...updated[i], pinyin: res.pinyin, zhuyin: res.zhuyin, meaning: res.meaning };
            filled++;
          }
        }
      }
    }
    setRows(updated);
    flash(
      filled > 0
        ? `Auto-filled ${filled} entry(s) offline!`
        : 'All offline entries checked — edit any custom meaning inline.'
    );
  };

  const pages = useMemo(() => paginateHanziRows(rows, fillBlankRows), [rows, fillBlankRows]);
  const safePageIdx = Math.min(previewPage, Math.max(0, pages.length - 1));
  const currentPreviewRows = pages[safePageIdx] || [];

  const sheetConfig = {
    title,
    tag,
    rows,
    traceCount,
    meaningSide,
    pinyinMode,
    showZhuyin,
    fillBlankRows,
    inputMode,
    showPhraseDividers,
  };

  const handleSaveSheet = async () => {
    await db.hanziSheets.add({ ...sheetConfig, updatedAt: Date.now() });
    await logActivity({
      title: `Saved A4 Sheet · ${rows.length} Words`,
      category: title.slice(0, 24),
      metric: `${rows.length} rows`,
      kind: 'pdf',
      xp: 20,
    });
    flash('Saved A4 Hanzi worksheet to offline IndexedDB!');
  };

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      if (window.electronAPI?.isElectron) {
        const html = buildA4VectorHtml(sheetConfig);
        const safeName = `${(title || 'TaiFlow-Hanzi-24x20').replace(/[^\w\u4e00-\u9fff-]+/g, '_')}.pdf`;
        const res = await window.electronAPI.exportA4Pdf({ html, defaultFileName: safeName });
        if (res?.filePath) flash(`Saved native macOS vector A4 PDF: ${res.filePath}`);
        else if (res?.error) flash(`Export error: ${res.error}`);
      } else {
        await downloadBrowserA4Pdf(sheetConfig);
        flash(`Downloaded 300-DPI A4 PDF (${pages.length} page${pages.length > 1 ? 's' : ''})!`);
      }
      await logActivity({
        title: `A4 PDF Export · ${rows.length} Words`,
        category: `24×20 Tianzige · ${pages.length}p`,
        metric: `${rows.length} rows`,
        kind: 'pdf',
        xp: 25,
      });
    } finally {
      setExporting(false);
    }
  };

  const handlePrintVector = () => {
    const html = buildA4VectorHtml(sheetConfig);
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => {
        win.focus();
        win.print();
      }, 350);
    } else {
      window.print();
    }
  };

  const page1Filled = Math.min(ROWS_PER_PAGE, rows.length);
  const pageFillPct = Math.round((page1Filled / ROWS_PER_PAGE) * 100);
  const maxTraceSlider = inputMode === 'phrase' ? 4 : 8;

  return (
    <div className="space-y-5">
      {/* Header & Export Bar */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">A4 Hanzi Writing Practice PDF Studio (24×20)</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Offline 123k+ Dictionary Picker · 1 Whole Word/Phrase per Row · Aligned Per-Box Pinyin · Zero-Clipping A4 Export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSaveSheet}
            className="px-3.5 py-2 rounded-xl border border-[#EAECEF] hover:border-[#7C3AED] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Save Sheet
          </button>
          <button
            onClick={handlePrintVector}
            className="px-3.5 py-2 rounded-xl border border-[#EAECEF] hover:border-[#171821] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print A4 Vector
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="px-4 py-2 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Rendering A4 PDF...' : 'Download A4 PDF (.pdf)'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: 2-Tab Builder + Upgraded Phrase Row Editor */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
            {/* 2-Tab Header */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
              <button
                onClick={() => setBuilderTab('picker')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  builderTab === 'picker'
                    ? 'bg-[#171821] text-white shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Dictionary Picker &amp; Decks
              </button>
              <button
                onClick={() => setBuilderTab('manual')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  builderTab === 'manual'
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Custom Paste / Manual
              </button>
            </div>

            {/* TAB 1: Offline Dictionary Picker & Decks (Default) */}
            {builderTab === 'picker' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Search words by English, Pinyin, Zhuyin, or Hanzi (e.g. wafer, transistor, boba)..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  />
                </div>

                {/* Source / Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['ALL', 'All'],
                      ['TOCFL', 'TOCFL A1–C2'],
                      ['Semiconductor', '半導體'],
                      ['Physics', '物理'],
                      ['Math', '數學'],
                      ['TEXTBOOK', '《來！學華語》'],
                      ['SRS', `Due SRS (${srsCards.length})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => {
                        setPickerCat(key);
                        setPickerQuery('');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                        pickerCat === key && !pickerQuery
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#F3F4F8] text-[#374151] hover:bg-[#EAECEF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Sub-filters for TOCFL or Topic Domain / Frequency */}
                {pickerCat === 'TOCFL' && !pickerQuery && (
                  <div className="flex flex-wrap gap-1">
                    {PDF_PICKER_BANDS.map((b) => (
                      <button
                        key={b}
                        onClick={() => setTocflSubBand(b)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                          tocflSubBand === b ? 'bg-[#171821] text-white' : 'bg-[#F8F9FB] text-[#6B7280]'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                )}

                {!pickerQuery && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={pickerTopic}
                      onChange={(e) => setPickerTopic(e.target.value)}
                      className="px-2 py-1 rounded-lg bg-[#F8F9FB] border border-[#EAECEF] text-[11px] font-semibold text-[#374151]"
                    >
                      <option value="ALL">All 任務領域</option>
                      {PDF_TOPIC_DOMAINS.map((td) => (
                        <option key={td} value={td}>
                          {td}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setPickerSortFreq(!pickerSortFreq)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                        pickerSortFreq ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#374151]'
                      }`}
                    >
                      Top Frequent
                    </button>
                    <button
                      onClick={() => setPickerOnlyUnmastered(!pickerOnlyUnmastered)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                        pickerOnlyUnmastered ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#374151]'
                      }`}
                    >
                      Unmastered Only
                    </button>
                  </div>
                )}

                {pickerCat === 'TEXTBOOK' && !pickerQuery && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TCML_BOOKS.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => {
                          setTextbookId(b.id);
                          setTextbookLesson('ALL');
                        }}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                          textbookId === b.id ? 'bg-[#171821] text-white' : 'bg-[#F8F9FB] text-[#6B7280]'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                    <select
                      value={textbookLesson}
                      onChange={(e) => setTextbookLesson(e.target.value)}
                      className="px-2 py-1 rounded-md bg-[#F8F9FB] border border-[#EAECEF] text-[10px] font-bold text-[#374151]"
                    >
                      <option value="ALL">All Lessons</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                        <option key={n} value={String(n)}>
                          L{n}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Batch Quick-Fill Toolbar */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    onClick={handleFillOnePage}
                    className="px-3 py-1.5 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-[11px] font-semibold transition"
                  >
                    Fill 1 Page (24 Words)
                  </button>
                  <button
                    onClick={handleShuffle24}
                    className="px-3 py-1.5 rounded-xl bg-[#F3F0FF] hover:bg-[#E4DCFF] text-[#6C5CE7] text-[11px] font-semibold inline-flex items-center gap-1 transition"
                  >
                    <Shuffle className="w-3 h-3" /> Shuffle 24
                  </button>
                  <button
                    onClick={() => {
                      setRows([]);
                      setPreviewPage(0);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[#EAECEF] hover:border-rose-300 text-rose-600 text-[11px] font-semibold ml-auto"
                  >
                    Clear All
                  </button>
                </div>

                {/* Scrollable Dictionary Results */}
                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1 border-t border-[#F1F3F5] pt-2">
                  {pickerHits.map((hit) => {
                    const added = rowCharSet.has(hit.hanzi);
                    return (
                      <div
                        key={`${hit.sourceBadge}-${hit.hanzi}`}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F9FB] hover:bg-[#F3F0FF]/50 border border-[#EAECEF] transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <HanziText
                              text={hit.hanzi}
                              pinyinOverride={hit.pinyin}
                              surface="light"
                              size="sm"
                            />
                            <span className="px-1.5 py-0.5 rounded bg-white border border-[#EAECEF] text-[10px] font-bold text-[#6B7280] shrink-0">
                              {hit.sourceBadge}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B7280] truncate mt-0.5">{hit.en}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <SpeakButton text={hit.hanzi} rate={settings.ttsRate} size="xs" />
                          <button
                            onClick={() => handleToggleHit(hit)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition ${
                              added
                                ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                                : 'bg-[#171821] hover:bg-[#7C3AED] text-white'
                            }`}
                          >
                            {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                            {added ? 'Added' : 'Add'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {pickerHits.length === 0 && (
                    <p className="text-center text-xs text-[#6B7280] py-6">
                      No offline matches found for &ldquo;{pickerQuery}&rdquo;.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Custom Paste / Manual Input */}
            {builderTab === 'manual' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
                  <button
                    onClick={() => {
                      setInputMode('phrase');
                      setTraceCount(2);
                      handleManualApply(rawInput, 'phrase');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      inputMode === 'phrase' ? 'bg-[#171821] text-white' : 'text-[#6B7280]'
                    }`}
                  >
                    Word / Phrase (1/row)
                  </button>
                  <button
                    onClick={() => {
                      setInputMode('char');
                      setTraceCount(3);
                      handleManualApply(rawInput, 'char');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      inputMode === 'char' ? 'bg-[#7C3AED] text-white' : 'text-[#6B7280]'
                    }`}
                  >
                    Single Character Mode
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#6B7280]">
                      Paste Words / Phrases (comma or newline separated)
                    </label>
                    <button
                      onClick={handleAutoFillRare}
                      className="text-[11px] font-semibold text-[#7C3AED] hover:underline inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" /> Auto-Fill Offline
                    </button>
                  </div>
                  <textarea
                    value={rawInput}
                    onChange={(e) => handleManualApply(e.target.value)}
                    rows={3}
                    placeholder="半導體, 晶圓, 微影, 蝕刻, 良率, 電晶體, 量子力學, 微積分"
                    className="w-full p-3 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm font-hanzi focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  />
                </div>

                <div className="flex gap-4 text-[11px] font-medium text-[#374151]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeDuplicates}
                      onChange={(e) => {
                        setRemoveDuplicates(e.target.checked);
                        handleManualApply(rawInput, inputMode, e.target.checked, stripPunctuation);
                      }}
                    />
                    Remove Duplicates
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stripPunctuation}
                      onChange={(e) => {
                        setStripPunctuation(e.target.checked);
                        handleManualApply(rawInput, inputMode, removeDuplicates, e.target.checked);
                      }}
                    />
                    Strip Punctuation
                  </label>
                </div>
              </div>
            )}

            {/* Compact Sheet Settings */}
            <div className="pt-3 border-t border-[#F1F3F5] space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Sheet Title"
                  className="px-3 py-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                />
                <input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="TOCFL / STEM Tag"
                  className="px-3 py-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#374151]">
                  Whole-Word Trace Repeats (0–{maxTraceSlider})
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={maxTraceSlider}
                    value={Math.min(traceCount, maxTraceSlider)}
                    onChange={(e) => setTraceCount(Number(e.target.value))}
                    className="w-24 accent-[#7C3AED]"
                  />
                  <span className="font-bold text-[#7C3AED] w-4 text-right">
                    {Math.min(traceCount, maxTraceSlider)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setMeaningSide(meaningSide === 'right' ? 'left' : 'right')}
                  className="px-3 py-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] font-semibold text-[#111827]"
                >
                  Meaning Side: <span className="text-[#7C3AED] uppercase">{meaningSide}</span>
                </button>
                <button
                  onClick={() => setPinyinMode(pinyinMode === 'first-only' ? 'all-guides' : 'first-only')}
                  className="px-3 py-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] font-semibold text-[#111827]"
                >
                  Pinyin: <span className="text-[#7C3AED]">{pinyinMode === 'first-only' ? 'Ref Word' : 'All Guides'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-medium text-[#374151]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={showZhuyin} onChange={(e) => setShowZhuyin(e.target.checked)} />
                  Show Zhuyin (注音)
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={fillBlankRows} onChange={(e) => setFillBlankRows(e.target.checked)} />
                  Fill Blank 24×20 Grids
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPhraseDividers}
                    onChange={(e) => setShowPhraseDividers(e.target.checked)}
                  />
                  Phrase Dividers
                </label>
              </div>
            </div>
          </div>

          {/* Upgraded Phrase-Aware Inline Row Editor */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-4 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
                  Inline Phrase Row Editor
                </h3>
                <span className="text-[11px] font-semibold text-[#6C5CE7]">
                  24 rows / page · {page1Filled} / 24 filled (Page {safePageIdx + 1} of {pages.length})
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F3F4F8] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#10B981] transition-all"
                  style={{ width: `${pageFillPct}%` }}
                />
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {rows.map((r, idx) => {
                const isMulti = Array.from(r.char).length > 1;
                return (
                  <div
                    key={r.id}
                    className="p-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-[10px] font-bold text-[#6B7280] text-center shrink-0">
                        {idx + 1}
                      </span>
                      {/* Flexible Phrase Pill */}
                      <span className="min-w-[96px] max-w-[160px] px-3 py-1.5 rounded-lg bg-white border border-[#EAECEF] font-hanzi font-bold text-sm text-[#111827] truncate shrink-0">
                        {r.char}
                      </span>
                      {/* Widened Pinyin Input */}
                      <input
                        value={r.pinyin}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx] = { ...r, pinyin: e.target.value };
                          setRows(next);
                        }}
                        placeholder="Pinyin (space-separated)"
                        className="min-w-[130px] flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#EAECEF] text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 pl-7">
                      <input
                        value={r.meaning}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx] = { ...r, meaning: e.target.value };
                          setRows(next);
                        }}
                        placeholder="Whole word English meaning..."
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-white border border-[#EAECEF] text-xs"
                      />
                      <SpeakButton text={r.char} rate={settings.ttsRate} size="xs" />
                      {isMulti && (
                        <button
                          onClick={() => handleSplitRow(idx)}
                          title="Split phrase into individual character rows"
                          className="p-1.5 rounded-lg hover:bg-[#F3F0FF] text-[#6C5CE7]"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleMoveRow(idx, -1)}
                        className="p-1 text-[#6B7280] hover:text-[#111827]"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMoveRow(idx, 1)}
                        className="p-1 text-[#6B7280] hover:text-[#111827]"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                        className="p-1 text-rose-500 hover:text-rose-700"
                        title="Delete row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {rows.length === 0 && (
                <p className="text-center text-xs text-[#6B7280] py-6">
                  Sheet is empty. Pick words from the Dictionary Picker above or click &ldquo;Fill 1 Page (24 Words)&rdquo;.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Responsive Scaled A4 24x20 Preview (ResizeObserver — Zero Horizontal Clipping) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-col">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827]">Live A4 Preview (210mm × 297mm)</h3>
              <p className="text-[11px] text-[#6B7280]">
                Scaled {Math.round(previewScale * 100)}% · 24 rows × 20 Tianzige boxes · 32mm {meaningSide}-side meaning
              </p>
            </div>
            {pages.length > 1 && (
              <div className="flex items-center gap-1.5">
                {pages.map((_, pIdx) => (
                  <button
                    key={pIdx}
                    onClick={() => setPreviewPage(pIdx)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      safePageIdx === pIdx
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#F3F4F8] text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    Page {pIdx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div ref={previewContainerRef} className="w-full flex justify-center overflow-hidden">
            <div
              style={{
                width: `${Math.round(A4_PREVIEW_W * previewScale)}px`,
                height: `${Math.round(A4_PREVIEW_H * previewScale)}px`,
                position: 'relative',
              }}
            >
              <div
                className="bg-white border border-slate-300 shadow-lg rounded-sm overflow-hidden"
                style={{
                  width: `${A4_PREVIEW_W}px`,
                  height: `${A4_PREVIEW_H}px`,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  padding: '0 30px 30px 30px',
                }}
              >
                {/* Header: 13mm = 49px */}
                <div
                  className="flex items-end justify-between border-b border-slate-200 pb-2"
                  style={{ height: '49px' }}
                >
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-[13px] font-bold text-[#111827] truncate">{title}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F3F0FF] text-[#6C5CE7] shrink-0">
                      {tag}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#6B7280] font-medium shrink-0 ml-2">
                    24×20 A4 · Page {safePageIdx + 1} / {pages.length}
                  </span>
                </div>

                {/* 24 Rows Container: 276mm = 1044px */}
                <div className="flex flex-col" style={{ height: '1044px', width: '734px' }}>
                  {currentPreviewRows.map((row, rIdx) => {
                    const cells = resolveRowCells(row, traceCount, showPhraseDividers);

                    const meaningNode = (
                      <div
                        className="border border-slate-300 rounded-[3px] bg-[#FAFAFC] px-1.5 flex items-center overflow-hidden shrink-0"
                        style={{ width: '121px', height: '40px' }}
                      >
                        <span className="text-[9px] leading-[1.2] text-slate-700 font-medium line-clamp-2 break-words">
                          {row?.meaning || ''}
                        </span>
                      </div>
                    );

                    const gridNode = (
                      <div className="flex flex-col shrink-0" style={{ width: '605px', height: '40px' }}>
                        <div
                          className="grid"
                          style={{
                            height: '10px',
                            gridTemplateColumns: `repeat(${COLS_PER_ROW}, 1fr)`,
                          }}
                        >
                          {cells.map((cell, cIdx) => (
                            <div
                              key={cIdx}
                              className={`flex items-center justify-center overflow-hidden whitespace-nowrap text-[8px] font-semibold leading-none ${
                                cell.kind === 'ref'
                                  ? 'text-[#171821]'
                                  : pinyinMode === 'all-guides'
                                  ? 'border-b border-dashed border-slate-200'
                                  : ''
                              }`}
                            >
                              {cell.kind === 'ref'
                                ? showZhuyin && cell.zhuyin
                                  ? `${cell.pinyin} ${cell.zhuyin}`
                                  : cell.pinyin
                                : ''}
                            </div>
                          ))}
                        </div>

                        <div
                          className="grid border-l border-slate-500"
                          style={{
                            height: '30px',
                            gridTemplateColumns: `repeat(${COLS_PER_ROW}, 1fr)`,
                          }}
                        >
                          {cells.map((cell, cIdx) => (
                            <div
                              key={cIdx}
                              className={`border-t border-r border-b border-slate-500 relative flex items-center justify-center ${
                                cell.isPhraseBoundary ? 'border-l-[1.5px] border-l-[#6C5CE7]' : ''
                              }`}
                            >
                              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200 pointer-events-none" />
                              <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-slate-200 pointer-events-none" />
                              {cell.glyph && (
                                <span
                                  className={`relative z-10 font-hanzi text-[19px] leading-none ${
                                    cell.kind === 'ref' ? 'text-[#111827]' : 'text-slate-400/35'
                                  }`}
                                >
                                  {cell.glyph}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );

                    return (
                      <div
                        key={rIdx}
                        className="flex items-start"
                        style={{ height: '43.5px', paddingBottom: '3.5px' }}
                      >
                        {meaningSide === 'left' ? (
                          <>
                            {meaningNode}
                            <div style={{ width: '8px', flexShrink: 0 }} />
                            {gridNode}
                          </>
                        ) : (
                          <>
                            {gridNode}
                            <div style={{ width: '8px', flexShrink: 0 }} />
                            {meaningNode}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
