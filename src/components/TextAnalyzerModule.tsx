import React, { useMemo, useState } from 'react';
import { FilePlus2, Plus, Sparkles } from 'lucide-react';
import type { VocabItem } from '../types';
import { segmentMixedText } from '../lib/offlineSegmenter';
import { lookupWordOffline } from '../db/offlineDictService';
import { HanziText } from './HanziText';
import { SpeakButton } from './SpeakButton';
import { addVocabToSrs } from '../db/db';

interface TextAnalyzerModuleProps {
  vocab: VocabItem[];
  ttsRate: number;
  onAddCharsToPdf: (phrases: string) => void;
}

const SAMPLES = [
  {
    label: 'Semiconductor Fab Update',
    text: '台灣半導體晶圓代工廠在二奈米製程導入環繞閘極架構，透過微影曝光與電漿蝕刻持續提升良率與散熱效能。',
  },
  {
    label: 'Taipei Daily News',
    text: '台北捷運今天宣布新增轉乘指引，旅客使用悠遊卡與手機載具非常方便，週末去夜市吃牛肉麵與珍珠奶茶也不用擔心塞車。',
  },
  {
    label: 'Physics & Math Abstract',
    text: '在量子力學中，厄米矩陣的特徵值必為實數；我們透過傅立葉轉換求解偏微分方程，並驗證系統動量守恆。',
  },
];

const BAND_COLORS: Record<string, string> = {
  'Novice 1': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Novice 2': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  A1: 'bg-teal-50 text-teal-700 border-teal-200',
  A2: 'bg-sky-50 text-sky-700 border-sky-200',
  B1: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  B2: 'bg-violet-50 text-violet-700 border-violet-200',
  C1: 'bg-rose-50 text-rose-700 border-rose-200',
  C2: 'bg-pink-50 text-pink-700 border-pink-200',
  STEM: 'bg-amber-50 text-amber-700 border-amber-200',
  OUT: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const TextAnalyzerModule: React.FC<TextAnalyzerModuleProps> = ({
  vocab,
  ttsRate,
  onAddCharsToPdf,
}) => {
  const [input, setInput] = useState(SAMPLES[0].text);
  const [filterBand, setFilterBand] = useState<'ALL' | 'B1+' | 'CORE'>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const analysis = useMemo(() => {
    const tokens = segmentMixedText(input);
    const vocabByHanzi = new Map<string, VocabItem>();
    for (const v of vocab) {
      if (!vocabByHanzi.has(v.hanzi)) vocabByHanzi.set(v.hanzi, v);
      if (v.variants) {
        for (const vr of v.variants) {
          if (!vocabByHanzi.has(vr)) vocabByHanzi.set(vr, v);
        }
      }
    }

    const counts: Record<string, number> = {
      'Novice 1': 0,
      'Novice 2': 0,
      A1: 0,
      A2: 0,
      B1: 0,
      B2: 0,
      C1: 0,
      C2: 0,
      STEM: 0,
      OUT: 0,
    };
    const uniqueWords = new Map<
      string,
      { word: string; band: string; pinyin: string; en: string; pos: string; isCore: boolean; vocabItem?: VocabItem }
    >();

    let totalCjkWords = 0;

    for (const tok of tokens) {
      if (!tok.isCjk) continue;
      totalCjkWords++;
      const v = vocabByHanzi.get(tok.text);
      const isStem = v && (v.domain === 'Semiconductor' || v.domain === 'Physics' || v.domain === 'Math');
      const band = isStem ? 'STEM' : v ? v.level : 'OUT';
      counts[band] = (counts[band] || 0) + 1;

      if (!uniqueWords.has(tok.text)) {
        const hit = lookupWordOffline(tok.text, vocab);
        uniqueWords.set(tok.text, {
          word: tok.text,
          band,
          pinyin: v?.pinyin || hit?.pinyin || '',
          en: v?.en || hit?.en || 'Offline entry',
          pos: v?.pos || 'N',
          isCore: Boolean(v?.isCoreWord),
          vocabItem: v,
        });
      }
    }

    // Estimate overall TOCFL level
    const pct = (b: string) => (totalCjkWords ? Math.round((counts[b] / totalCjkWords) * 100) : 0);
    const estimated =
      pct('C1') + pct('C2') >= 15
        ? 'C1–C2'
        : pct('B2') + pct('STEM') >= 20
        ? 'B2'
        : pct('B1') >= 15
        ? 'B1'
        : pct('A2') >= 15
        ? 'A2'
        : 'A1';

    return {
      totalCjkWords,
      counts,
      pct,
      estimated,
      words: Array.from(uniqueWords.values()),
    };
  }, [input, vocab]);

  const filteredWords = useMemo(() => {
    return analysis.words.filter((w) => {
      if (filterBand === 'B1+') return ['B1', 'B2', 'C1', 'C2', 'STEM'].includes(w.band);
      if (filterBand === 'CORE') return w.isCore;
      return true;
    });
  }, [analysis.words, filterBand]);

  const handleSendTop24Pdf = () => {
    const top24 = filteredWords.slice(0, 24).map((w) => w.word).join(', ');
    if (top24) onAddCharsToPdf(top24);
  };

  const handleAddFilteredSrs = async () => {
    let added = 0;
    for (const w of filteredWords.slice(0, 15)) {
      if (w.vocabItem) {
        const ok = await addVocabToSrs(w.vocabItem);
        if (ok) added++;
      }
    }
    setToast(`Added ${added} word(s) to your SRS Vault!`);
    setTimeout(() => setToast(null), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">
              Offline TOCFL / TBCL Text Analyzer (文章難度分析)
            </h2>
            <p className="text-xs text-[#6B7280]">
              Paste any Traditional Chinese text for instant offline TOCFL A1–C2 + STEM grading, audio &amp; 1-click PDF export
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-[#171821] text-white text-xs font-bold">
              Estimated Level: TOCFL {analysis.estimated}
            </span>
            <SpeakButton text={input} rate={ttsRate} showSlow label="Listen" />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              onClick={() => setInput(s.text)}
              className="px-3 py-1.5 rounded-xl bg-[#F3F0FF] hover:bg-[#E4DCFF] text-[#6C5CE7] text-xs font-semibold"
            >
              Sample: {s.label}
            </button>
          ))}
        </div>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={3}
          placeholder="Paste Taiwanese news, LINE chat, textbook passage, or STEM abstract..."
          className="w-full p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
        />

        {/* Difficulty Breakdown Pills */}
        <div className="flex flex-wrap gap-2">
          {(['Novice 1', 'Novice 2', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'STEM', 'OUT'] as const).map((b) => (
            <div
              key={b}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${BAND_COLORS[b]}`}
            >
              {b}: {analysis.counts[b]} ({analysis.pct(b)}%)
            </div>
          ))}
        </div>
      </div>

      {/* Annotated Interactive Text */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-2">
        <div className="text-xs font-bold text-[#6B7280] uppercase tracking-wider">
          Interactive Annotated Text (Tap any word for offline dictionary, audio &amp; +PDF)
        </div>
        <div className="leading-10 pt-1">
          <HanziText text={input} surface="light" size="lg" interactive />
        </div>
      </div>

      {/* Extracted Vocabulary Table */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['ALL', 'B1+', 'CORE'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilterBand(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  filterBand === f ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
                }`}
              >
                {f === 'ALL' ? `All (${analysis.words.length})` : f === 'B1+' ? 'B1+ & STEM' : '★ Core Only'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleAddFilteredSrs}
              className="px-3.5 py-2 rounded-xl bg-[#ECFDF5] hover:bg-emerald-100 text-[#059669] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Filtered to SRS
            </button>
            <button
              onClick={handleSendTop24Pdf}
              className="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-3.5 h-3.5" /> Send Top 24 to A4 PDF
            </button>
          </div>
        </div>

        {toast && (
          <div className="px-3.5 py-2 rounded-xl bg-[#ECFDF5] text-[#059669] text-xs font-bold">
            {toast}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
          {filteredWords.map((w) => (
            <div
              key={w.word}
              className="p-3 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <HanziText text={w.word} pinyinOverride={w.pinyin} surface="light" size="sm" interactive />
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${BAND_COLORS[w.band]}`}>
                    {w.band}
                  </span>
                  {w.isCore && (
                    <span className="text-[10px] font-bold text-amber-600">★ Core</span>
                  )}
                </div>
                <p className="text-[11px] text-[#6B7280] truncate mt-0.5">{w.en}</p>
              </div>
              <SpeakButton text={w.word} rate={ttsRate} size="xs" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
