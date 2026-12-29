import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppSettings, CharEntry, HanziPdfRow, SrsCard, VocabItem } from '../types';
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
import { lookupRareCharHybrid } from '../utils/ai';

interface HanziPdfStudioProps {
  charMap: Record<string, CharEntry>;
  vocab: VocabItem[];
  srsCards: SrsCard[];
  settings: AppSettings;
  injectedChars?: string;
  onConsumeInjected?: () => void;
}

const DEFAULT_STEM_PHRASES = '半導體, 晶圓, 微影, 蝕刻, 良率, 電晶體, 量子力學, 微積分';

const QUICK_DECKS = [
  {
    label: '8 STEM Phrases (Word-per-Row)',
    text: DEFAULT_STEM_PHRASES,
  },
  {
    label: '24 Semiconductor & Physics Words',
    text: '半導體, 晶圓, 晶片, 製程, 微影, 曝光, 蝕刻, 薄膜沉積, 光罩, 封裝測試, 良率, 電晶體, 閘極, 能隙, 摻雜, 無塵室, 晶圓代工, 量子力學, 電磁學, 熱力學, 折射率, 穿隧效應, 矩陣, 微積分',
  },
  {
    label: '28 Words (2-Page Auto-Pagination)',
    text: '半導體, 晶圓, 晶片, 製程, 微影, 曝光, 蝕刻, 薄膜沉積, 光罩, 封裝測試, 良率, 電晶體, 閘極, 能隙, 摻雜, 無塵室, 晶圓代工, 量子力學, 電磁學, 熱力學, 折射率, 穿隧效應, 矩陣, 微積分, 特徵值, 特徵向量, 傅立葉轉換, 偏微分方程',
  },
  {
    label: 'TOCFL A1 Taiwan Daily',
    text: '台灣, 台北, 捷運, 便當, 珍珠奶茶, 悠遊卡, 超商, 發票, 載具, 早餐店, 不好意思, 麻煩你',
  },
];

// Canonical A4 preview pixel dimensions at 96 DPI (210mm x 297mm)
const A4_PREVIEW_W = 794;
const A4_PREVIEW_H = 1123;

export const HanziPdfStudio: React.FC<HanziPdfStudioProps> = ({
  charMap,
  vocab,
  srsCards,
  settings,
  injectedChars,
  onConsumeInjected,
}) => {
  const [title, setTitle] = useState('TaiFlow 台流中文 · STEM & TOCFL 24×20');
  const [tag, setTag] = useState('TOCFL B2–C2 · STEM');
  const [inputMode, setInputMode] = useState<'phrase' | 'char'>('phrase');
  const [rawInput, setRawInput] = useState(DEFAULT_STEM_PHRASES);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [stripPunctuation, setStripPunctuation] = useState(true);
  const [traceCount, setTraceCount] = useState(2);
  const [meaningSide, setMeaningSide] = useState<'right' | 'left'>('right');
  const [pinyinMode, setPinyinMode] = useState<'first-only' | 'all-guides'>('first-only');
  const [showZhuyin, setShowZhuyin] = useState(false);
  const [fillBlankRows, setFillBlankRows] = useState(true);
  const [showPhraseDividers, setShowPhraseDividers] = useState(true);
  const [previewPage, setPreviewPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Responsive A4 preview scaling via ResizeObserver (Zero horizontal clipping!)
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.66);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateScale = () => {
      const avail = el.clientWidth - 4;
      if (avail > 0) {
        setPreviewScale(Math.min(1, avail / A4_PREVIEW_W));
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Build whole-word lookup map from the full Dictionary + STEM vocab database
  const vocabByHanzi = useMemo(() => {
    const map = new Map<string, VocabItem>();
    for (const v of vocab) {
      map.set(v.hanzi, v);
    }
    return map;
  }, [vocab]);

  const lookupPhraseData = (phrase: string): { pinyin: string; zhuyin: string; meaning: string } => {
    // 1. Exact whole-word/phrase match in full Dictionary + STEM vocab DB
    const exactVocab = vocabByHanzi.get(phrase);
    if (exactVocab) {
      return {
        pinyin: exactVocab.pinyin,
        zhuyin: exactVocab.zhuyin,
        meaning: exactVocab.en.split(';')[0].trim(),
      };
    }

    // 2. Single-character exact match in charMap
    const chars = Array.from(phrase);
    if (chars.length === 1 && charMap[chars[0]]) {
      const hit = charMap[chars[0]];
      return {
        pinyin: hit.pinyin,
        zhuyin: hit.zhuyin,
        meaning: hit.meaning,
      };
    }

    // 3. Multi-character custom phrase: compose per-character Pinyin & Zhuyin accurately
    const pyParts = chars.map((c) => charMap[c]?.pinyin || '');
    const zyParts = chars.map((c) => charMap[c]?.zhuyin || '');
    return {
      pinyin: pyParts.join(' ').trim(),
      zhuyin: zyParts.join(' ').trim(),
      meaning: '',
    };
  };

  const buildRowsFromInput = (
    text: string,
    mode: 'phrase' | 'char' = inputMode,
    dedup = removeDuplicates,
    strip = stripPunctuation,
    existingRows: HanziPdfRow[] = []
  ): HanziPdfRow[] => {
    const entries = parseHanziEntries(text, {
      mode,
      removeDuplicates: dedup,
      stripPunctuation: strip,
    });
    const prevByWord = new Map(existingRows.map((r) => [r.char, r]));
    return entries.map((word, idx) => {
      const existing = prevByWord.get(word);
      if (existing) return { ...existing, id: `${word}-${idx}` };
      const lookedUp = lookupPhraseData(word);
      return {
        id: `${word}-${idx}`,
        char: word,
        pinyin: lookedUp.pinyin,
        zhuyin: lookedUp.zhuyin,
        meaning: lookedUp.meaning,
      };
    });
  };

  const [rows, setRows] = useState<HanziPdfRow[]>(() =>
    buildRowsFromInput(DEFAULT_STEM_PHRASES, 'phrase', true, true)
  );

  // Refresh auto-lookup when vocab finishes loading from IndexedDB
  useEffect(() => {
    if (vocab.length === 0) return;
    setRows((prev) =>
      prev.map((r) => {
        if (r.meaning && r.pinyin) return r;
        const lookedUp = lookupPhraseData(r.char);
        return {
          ...r,
          pinyin: r.pinyin || lookedUp.pinyin,
          zhuyin: r.zhuyin || lookedUp.zhuyin,
          meaning: r.meaning || lookedUp.meaning,
        };
      })
    );
  }, [vocabByHanzi]);

  // Handle whole word/phrase sent from Dictionary / Reading Lab / STEM Hub
  useEffect(() => {
    if (injectedChars) {
      const trimmed = injectedChars.trim();
      const separator = inputMode === 'phrase' && rawInput.trim().length > 0 ? ', ' : '';
      const combined = `${rawInput.trim()}${separator}${trimmed}`;
      setRawInput(combined);
      setRows((prev) => buildRowsFromInput(combined, inputMode, removeDuplicates, stripPunctuation, prev));
      setToast(`Added 「${trimmed}」 as a row in A4 Hanzi PDF Studio!`);
      setTimeout(() => setToast(null), 2600);
      onConsumeInjected?.();
    }
  }, [injectedChars]);

  const syncFromInput = (
    text: string,
    mode = inputMode,
    dedup = removeDuplicates,
    strip = stripPunctuation
  ) => {
    setRawInput(text);
    setRows((prev) => buildRowsFromInput(text, mode, dedup, strip, prev));
    setPreviewPage(0);
  };

  const handleModeSwitch = (nextMode: 'phrase' | 'char') => {
    setInputMode(nextMode);
    setTraceCount(nextMode === 'phrase' ? 2 : 3);
    syncFromInput(rawInput, nextMode, removeDuplicates, stripPunctuation);
  };

  const pages = useMemo(() => paginateHanziRows(rows, fillBlankRows), [rows, fillBlankRows]);
  const safePageIdx = Math.min(previewPage, Math.max(0, pages.length - 1));
  const currentPreviewRows = pages[safePageIdx] || [];

  const handleLoadDueSrs = () => {
    const srsText = srsCards.map((c) => c.hanzi).join(', ');
    syncFromInput(srsText || DEFAULT_STEM_PHRASES, inputMode);
    setTitle('TaiFlow · Due SRS Flashcard Writing Sheet');
    setTag('SRS Deck');
  };

  const handleAutoFillRare = async () => {
    const missing = rows.filter((r) => !r.pinyin || !r.meaning);
    if (missing.length === 0) {
      setToast('All rows already have Pinyin & Meaning filled!');
      setTimeout(() => setToast(null), 2200);
      return;
    }
    let filled = 0;
    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      if (!updated[i].pinyin || !updated[i].meaning) {
        const res = await lookupRareCharHybrid(updated[i].char, settings);
        if (res) {
          updated[i] = { ...updated[i], pinyin: res.pinyin, zhuyin: res.zhuyin, meaning: res.meaning };
          filled++;
        }
      }
    }
    setRows(updated);
    setToast(
      filled > 0
        ? `Auto-filled ${filled} entry(s) and cached offline!`
        : 'Offline mode: edit missing cells inline or add a Gemini/Ollama key in Settings.'
    );
    setTimeout(() => setToast(null), 3000);
  };

  const handleMoveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[idx], next[target]] = [next[target], next[idx]];
    setRows(next);
  };

  const handleSaveSheet = async () => {
    await db.hanziSheets.add({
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
      updatedAt: Date.now(),
    });
    await logActivity({
      title: `Saved A4 Sheet · ${rows.length} Rows`,
      category: title.slice(0, 24),
      metric: `${rows.length} rows`,
      kind: 'pdf',
      xp: 20,
    });
    setToast('Saved A4 Hanzi worksheet to offline IndexedDB!');
    setTimeout(() => setToast(null), 2500);
  };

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

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      if (window.electronAPI?.isElectron) {
        const html = buildA4VectorHtml(sheetConfig);
        const safeName = `${(title || 'TaiFlow-Hanzi-24x20').replace(/[^\w\u4e00-\u9fff-]+/g, '_')}.pdf`;
        const res = await window.electronAPI.exportA4Pdf({ html, defaultFileName: safeName });
        if (res?.filePath) {
          setToast(`Saved native macOS vector A4 PDF: ${res.filePath}`);
        } else if (res?.error) {
          setToast(`Export error: ${res.error}`);
        }
      } else {
        await downloadBrowserA4Pdf(sheetConfig);
        setToast(`Downloaded 300-DPI A4 PDF (${pages.length} page${pages.length > 1 ? 's' : ''})!`);
      }
      await logActivity({
        title: `A4 PDF Export · ${rows.length} Rows`,
        category: `24×20 Tianzige · ${pages.length}p`,
        metric: `${rows.length} rows`,
        kind: 'pdf',
        xp: 25,
      });
    } finally {
      setExporting(false);
      setTimeout(() => setToast(null), 3500);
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

  const maxTraceSlider = inputMode === 'phrase' ? 4 : 8;

  return (
    <div className="space-y-5">
      {/* Header & Export Bar */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">A4 Hanzi Writing Practice PDF Studio (24×20)</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Word &amp; Phrase-per-Row Tianzige (田字格) · Aligned Per-Box Pinyin · Whole-Word Ghost Traces · Single-Side Meaning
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
        {/* Left Controls & Inline Row Editor */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-3.5">
            {/* Phrase Mode vs Single Char Mode Toggle */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
              <button
                onClick={() => handleModeSwitch('phrase')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition ${
                  inputMode === 'phrase' ? 'bg-[#171821] text-white shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Word / Phrase (1/row)
              </button>
              <button
                onClick={() => handleModeSwitch('char')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition ${
                  inputMode === 'char' ? 'bg-[#7C3AED] text-white shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Single Character Mode
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">Sheet Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">TOCFL / STEM Tag</label>
                <input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#6B7280]">
                  {inputMode === 'phrase'
                    ? `Words / Phrases (comma or newline separated · ${rows.length} rows → ${pages.length}p)`
                    : `Single Characters (${rows.length} chars → ${pages.length}p)`}
                </label>
                <button
                  onClick={handleAutoFillRare}
                  className="text-[11px] font-semibold text-[#7C3AED] hover:underline inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" /> Auto-Fill Rare
                </button>
              </div>
              <textarea
                value={rawInput}
                onChange={(e) => syncFromInput(e.target.value)}
                rows={3}
                placeholder="半導體, 晶圓, 微影, 蝕刻, 良率, 電晶體, 量子力學, 微積分"
                className="w-full p-3 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm font-hanzi focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_DECKS.map((d) => (
                <button
                  key={d.label}
                  onClick={() => {
                    syncFromInput(d.text, inputMode);
                    setTitle(`TaiFlow · ${d.label}`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#F3F0FF] hover:bg-[#E4DCFF] text-[#6C5CE7] text-[11px] font-semibold transition"
                >
                  {d.label}
                </button>
              ))}
              <button
                onClick={handleLoadDueSrs}
                className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-emerald-100 text-[#059669] text-[11px] font-semibold"
              >
                Load Due SRS ({srsCards.length})
              </button>
            </div>

            {/* Layout Sliders & Toggles */}
            <div className="pt-3 border-t border-[#F1F3F5] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#374151]">
                  {inputMode === 'phrase' ? 'Whole-Word Trace Repeats (0–4)' : 'Ghost Trace Boxes (0–8)'}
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
                  Pinyin: <span className="text-[#7C3AED]">{pinyinMode === 'first-only' ? 'Ref Word Only' : 'All Guides'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-medium text-[#374151]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeDuplicates}
                    onChange={(e) => {
                      setRemoveDuplicates(e.target.checked);
                      syncFromInput(rawInput, inputMode, e.target.checked, stripPunctuation);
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
                      syncFromInput(rawInput, inputMode, removeDuplicates, e.target.checked);
                    }}
                  />
                  Strip Punctuation
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showZhuyin}
                    onChange={(e) => setShowZhuyin(e.target.checked)}
                  />
                  Include Zhuyin (注音)
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fillBlankRows}
                    onChange={(e) => setFillBlankRows(e.target.checked)}
                  />
                  Fill Blank 24×20 Grids
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer col-span-2">
                  <input
                    type="checkbox"
                    checked={showPhraseDividers}
                    onChange={(e) => setShowPhraseDividers(e.target.checked)}
                  />
                  Show Subtle Phrase Group Dividers (every L boxes)
                </label>
              </div>
            </div>
          </div>

          {/* Inline Row Editor */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
                Inline Row Editor ({rows.length} rows)
              </h3>
              <span className="text-[11px] text-[#6B7280]">Up to {ROWS_PER_PAGE} rows / page</span>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {rows.map((r, idx) => (
                <div
                  key={r.id}
                  className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF]"
                >
                  <span className="w-5 text-[10px] font-bold text-[#6B7280] text-center">{idx + 1}</span>
                  <span className="px-2 h-7 rounded-lg bg-white border border-[#EAECEF] flex items-center justify-center font-hanzi font-bold text-xs text-[#111827] shrink-0">
                    {r.char}
                  </span>
                  <input
                    value={r.pinyin}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...r, pinyin: e.target.value };
                      setRows(next);
                    }}
                    placeholder="Pinyin"
                    className="w-24 px-2 py-1 rounded-lg bg-white border border-[#EAECEF] text-[11px]"
                  />
                  <input
                    value={r.meaning}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...r, meaning: e.target.value };
                      setRows(next);
                    }}
                    placeholder="Whole word meaning"
                    className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-[#EAECEF] text-[11px]"
                  />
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
              ))}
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

          {/* Responsive Measured Viewport Wrapper */}
          <div ref={previewContainerRef} className="w-full flex justify-center overflow-hidden">
            <div
              style={{
                width: `${Math.round(A4_PREVIEW_W * previewScale)}px`,
                height: `${Math.round(A4_PREVIEW_H * previewScale)}px`,
                position: 'relative',
              }}
            >
              {/* Canonical 794x1123 A4 Canvas (exact 210:297 ratio) */}
              <div
                className="bg-white border border-slate-300 shadow-lg rounded-sm overflow-hidden"
                style={{
                  width: `${A4_PREVIEW_W}px`,
                  height: `${A4_PREVIEW_H}px`,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  padding: '0 30px 30px 30px', // 8mm L/R/B margins -> 734px usable width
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

                {/* 24 Rows Container: 276mm = 1044px (43.5px pitch per row) */}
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
                        {/* Pinyin / Zhuyin Strip: 2.6mm = 10px */}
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

                        {/* 20 Square Tianzige Boxes: 8.0mm = 30px */}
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
