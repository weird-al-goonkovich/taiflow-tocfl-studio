import React, { useEffect, useMemo, useState } from 'react';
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
import { extractHanziChars } from '../utils/zhTw';
import {
  buildA4VectorHtml,
  COLS_PER_ROW,
  downloadBrowserA4Pdf,
  paginateHanziRows,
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

const DEFAULT_24_STEM = '半導體晶圓微影蝕刻良率電晶體能隙量子矩陣積分閘極';

const QUICK_DECKS = [
  { label: '24 STEM Semiconductor/Physics/Math', chars: DEFAULT_24_STEM },
  { label: '30 STEM (2-Page Auto-Pagination Test)', chars: '半導體晶圓微影蝕刻良率電晶體能隙量子矩陣積分閘極光罩薄膜沉積穿隧效應特徵向量' },
  { label: 'TOCFL A1 Taiwan Survival', chars: '台灣台北捷運便當珍珠奶茶悠遊卡超商發票載具早安不好意思謝謝麻煩' },
  { label: 'TOCFL B2–C2 Idioms & Formal', chars: '循序漸進精益求精不可或缺舉足輕重微乎其微抽絲剝繭固然然而抑或唯獨' },
];

export const HanziPdfStudio: React.FC<HanziPdfStudioProps> = ({
  charMap,
  srsCards,
  settings,
  injectedChars,
  onConsumeInjected,
}) => {
  const [title, setTitle] = useState('TaiFlow 台流中文 · Semiconductor & STEM 24×20');
  const [tag, setTag] = useState('TOCFL B2–C2 · STEM');
  const [rawInput, setRawInput] = useState(DEFAULT_24_STEM);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [stripPunctuation, setStripPunctuation] = useState(true);
  const [traceCount, setTraceCount] = useState(3);
  const [meaningSide, setMeaningSide] = useState<'right' | 'left'>('right');
  const [pinyinMode, setPinyinMode] = useState<'first-only' | 'all-guides'>('first-only');
  const [showZhuyin, setShowZhuyin] = useState(false);
  const [fillBlankRows, setFillBlankRows] = useState(true);
  const [previewPage, setPreviewPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const buildRowsFromInput = (text: string): HanziPdfRow[] => {
    const chars = extractHanziChars(text, { removeDuplicates, stripPunctuation });
    return chars.map((ch, idx) => {
      const hit = charMap[ch];
      return {
        id: `${ch}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        char: ch,
        pinyin: hit?.pinyin || '',
        zhuyin: hit?.zhuyin || '',
        meaning: hit?.meaning || '',
      };
    });
  };

  const [rows, setRows] = useState<HanziPdfRow[]>(() => buildRowsFromInput(DEFAULT_24_STEM));

  // Handle characters sent from Dictionary / Reading Lab / STEM Hub
  useEffect(() => {
    if (injectedChars) {
      const combined = rawInput + injectedChars;
      setRawInput(combined);
      setRows(buildRowsFromInput(combined));
      setToast(`Added 「${injectedChars}」 to A4 Hanzi Sheet!`);
      setTimeout(() => setToast(null), 2600);
      onConsumeInjected?.();
    }
  }, [injectedChars]);

  const syncFromInput = (text: string, dedup = removeDuplicates, strip = stripPunctuation) => {
    setRawInput(text);
    const chars = extractHanziChars(text, { removeDuplicates: dedup, stripPunctuation: strip });
    setRows((prev) => {
      const prevByChar = new Map(prev.map((r) => [r.char, r]));
      return chars.map((ch, idx) => {
        const existing = prevByChar.get(ch);
        if (existing) return { ...existing, id: `${ch}-${idx}` };
        const hit = charMap[ch];
        return {
          id: `${ch}-${idx}`,
          char: ch,
          pinyin: hit?.pinyin || '',
          zhuyin: hit?.zhuyin || '',
          meaning: hit?.meaning || '',
        };
      });
    });
    setPreviewPage(0);
  };

  const pages = useMemo(() => paginateHanziRows(rows, fillBlankRows), [rows, fillBlankRows]);
  const safePageIdx = Math.min(previewPage, Math.max(0, pages.length - 1));
  const currentPreviewRows = pages[safePageIdx] || [];

  const handleLoadDueSrs = () => {
    const srsChars = srsCards.map((c) => c.hanzi).join('');
    syncFromInput(srsChars || DEFAULT_24_STEM);
    setTitle('TaiFlow · Due SRS Flashcard Writing Sheet');
    setTag('SRS Deck');
  };

  const handleAutoFillRare = async () => {
    const missing = rows.filter((r) => !r.pinyin || !r.meaning);
    if (missing.length === 0) {
      setToast('All characters already have Pinyin & Meaning filled!');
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
        ? `Auto-filled ${filled} rare character(s) and cached offline!`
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
      updatedAt: Date.now(),
    });
    await logActivity({
      title: `Saved A4 Sheet · ${rows.length} 字`,
      category: title.slice(0, 24),
      metric: `${rows.length} 字`,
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
        title: `A4 PDF Export · ${rows.length} Hanzi`,
        category: `24×20 Tianzige · ${pages.length}p`,
        metric: `${rows.length} 字`,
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

  return (
    <div className="space-y-5">
      {/* Header & Export Bar */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">A4 Hanzi Writing Practice PDF Studio (24×20)</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Exact 210×297mm A4 Tianzige (田字格) · 24 rows down × 20 square 8mm boxes across · Pinyin strip &amp; single-side meaning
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Controls & Inline Row Editor */}
        <div className="xl:col-span-5 space-y-4">
          {/* Input & Quick Decks */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-3.5">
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
                  Custom Traditional Chinese Input ({rows.length} chars → {pages.length} A4 page{pages.length > 1 ? 's' : ''})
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
                placeholder="Paste any Traditional Chinese characters, words, or sentences..."
                className="w-full p-3 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm font-hanzi focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_DECKS.map((d) => (
                <button
                  key={d.label}
                  onClick={() => {
                    syncFromInput(d.chars);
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
                <span className="font-semibold text-[#374151]">Ghost Trace Count (Boxes 2–{traceCount + 1})</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={8}
                    value={traceCount}
                    onChange={(e) => setTraceCount(Number(e.target.value))}
                    className="w-24 accent-[#7C3AED]"
                  />
                  <span className="font-bold text-[#7C3AED] w-4 text-right">{traceCount}</span>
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
                  Pinyin: <span className="text-[#7C3AED]">{pinyinMode === 'first-only' ? 'Box 1 Only' : 'All Guides'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-medium text-[#374151]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeDuplicates}
                    onChange={(e) => {
                      setRemoveDuplicates(e.target.checked);
                      syncFromInput(rawInput, e.target.checked, stripPunctuation);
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
                      syncFromInput(rawInput, removeDuplicates, e.target.checked);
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
              </div>
            </div>
          </div>

          {/* Inline Row Editor */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
                Inline Row Editor ({rows.length} rows)
              </h3>
              <span className="text-[11px] text-[#6B7280]">Up to {ROWS_PER_PAGE} Hanzi / page</span>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {rows.map((r, idx) => (
                <div
                  key={r.id}
                  className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF]"
                >
                  <span className="w-5 text-[10px] font-bold text-[#6B7280] text-center">{idx + 1}</span>
                  <span className="w-7 h-7 rounded-lg bg-white border border-[#EAECEF] flex items-center justify-center font-hanzi font-bold text-base text-[#111827] shrink-0">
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
                    className="w-20 px-2 py-1 rounded-lg bg-white border border-[#EAECEF] text-[11px]"
                  />
                  <input
                    value={r.meaning}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...r, meaning: e.target.value };
                      setRows(next);
                    }}
                    placeholder="Concise meaning"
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

        {/* Right: Live Scaled A4 24x20 Preview */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827]">Live A4 Preview (210mm × 297mm)</h3>
              <p className="text-[11px] text-[#6B7280]">
                24 rows × 20 Tianzige boxes · 8mm squares · 32mm {meaningSide}-side meaning column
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

          {/* Aspect-ratio locked A4 Sheet (210/297) */}
          <div
            className="w-full max-w-[560px] bg-white border border-slate-300 shadow-lg rounded-sm overflow-hidden"
            style={{ aspectRatio: '210 / 297', padding: '0 3.8% 2.7% 3.8%' }}
          >
            {/* Header (13/297 = 4.38%) */}
            <div
              className="flex items-end justify-between border-b border-slate-200 pb-1"
              style={{ height: '4.38%' }}
            >
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-[9px] font-bold text-[#111827] truncate">{title}</span>
                <span className="text-[7px] font-bold px-1.5 py-0.5 rounded bg-[#F3F0FF] text-[#6C5CE7] shrink-0">
                  {tag}
                </span>
              </div>
              <span className="text-[7px] text-[#6B7280] shrink-0">
                24×20 A4 · Page {safePageIdx + 1}/{pages.length}
              </span>
            </div>

            {/* 24 Rows Container (276/297 = 92.93%) */}
            <div className="flex flex-col" style={{ height: '92.93%' }}>
              {currentPreviewRows.map((row, rIdx) => {
                const meaningNode = (
                  <div
                    className="h-full border border-slate-300 rounded-[2px] bg-[#FAFAFC] px-1 flex items-center overflow-hidden"
                    style={{ width: '16.5%' }}
                  >
                    <span className="text-[6px] leading-[1.15] text-slate-700 line-clamp-2 break-words">
                      {row?.meaning || ''}
                    </span>
                  </div>
                );

                const gridNode = (
                  <div className="h-full flex flex-col" style={{ width: '82.47%' }}>
                    {/* Pinyin Strip (2.6 / 10.6 = 24.5%) */}
                    <div className="flex items-center" style={{ height: '24.5%' }}>
                      <span className="text-[6px] font-semibold text-[#171821] leading-none whitespace-nowrap">
                        {row
                          ? showZhuyin && row.zhuyin
                            ? `${row.pinyin} ${row.zhuyin}`
                            : row.pinyin
                          : ''}
                      </span>
                      {pinyinMode === 'all-guides' && (
                        <div className="flex-1 border-b border-dashed border-slate-200 ml-1" />
                      )}
                    </div>
                    {/* 20 Tianzige Boxes (8.0 / 10.6 = 75.5%) */}
                    <div
                      className="grid border-l border-slate-500"
                      style={{
                        height: '75.5%',
                        gridTemplateColumns: `repeat(${COLS_PER_ROW}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: COLS_PER_ROW }).map((_, cIdx) => (
                        <div
                          key={cIdx}
                          className="border-t border-r border-b border-slate-500 relative flex items-center justify-center"
                        >
                          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200 pointer-events-none" />
                          <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-slate-200 pointer-events-none" />
                          {row && cIdx <= traceCount && (
                            <span
                              className={`relative z-10 font-hanzi text-[11px] leading-none ${
                                cIdx === 0 ? 'text-[#111827]' : 'text-slate-400/35'
                              }`}
                            >
                              {row.char}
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
                    className="flex items-stretch"
                    style={{ height: `${100 / ROWS_PER_PAGE}%`, paddingBottom: '0.32%' }}
                  >
                    {meaningSide === 'left' ? (
                      <>
                        {meaningNode}
                        <div style={{ width: '1.03%' }} />
                        {gridNode}
                      </>
                    ) : (
                      <>
                        {gridNode}
                        <div style={{ width: '1.03%' }} />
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
  );
};
