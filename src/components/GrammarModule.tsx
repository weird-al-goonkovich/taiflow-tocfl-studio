import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Volume2, X } from 'lucide-react';
import type { AppSettings, GrammarCategory, GrammarItem, TocflBand } from '../types';
import { GRAMMAR_CATEGORIES, TOCFL_BANDS } from '../data/grammarData';
import { speakZhTw } from '../utils/speech';

interface GrammarModuleProps {
  grammar: GrammarItem[];
  settings: AppSettings;
  onPracticePattern: (pattern: GrammarItem) => void;
}

export const GrammarModule: React.FC<GrammarModuleProps> = ({
  grammar,
  settings,
  onPracticePattern,
}) => {
  const [band, setBand] = useState<'ALL' | TocflBand>('ALL');
  const [category, setCategory] = useState<'ALL' | GrammarCategory>('ALL');

  const filtered = useMemo(
    () =>
      grammar.filter((g) => {
        if (band !== 'ALL' && g.level !== band) return false;
        if (category !== 'ALL' && g.category !== category) return false;
        return true;
      }),
    [grammar, band, category]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">Grammar &amp; Sentence Structure Explorer</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            TOCFL A1–C2 structural formulas, confusable comparisons, common pitfalls &amp; STEM examples
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setBand('ALL')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold ${
              band === 'ALL' ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
            }`}
          >
            All Bands
          </button>
          {TOCFL_BANDS.map((b) => (
            <button
              key={b}
              onClick={() => setBand(b)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                band === b ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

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
        {filtered.map((g) => (
          <div
            key={g.id}
            className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#171821] text-white text-[11px] font-bold">
                    {g.level}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#F3F0FF] text-[#7C3AED] text-[11px] font-semibold">
                    {g.category}
                  </span>
                  <span className="text-[11px] text-[#6B7280] font-medium">{g.register}</span>
                </div>
                <h3 className="text-lg font-bold text-[#111827] mt-1.5">{g.pattern}</h3>
                <p className="text-xs text-[#6B7280]">{g.meaning}</p>
              </div>
              <button
                onClick={() => onPracticePattern(g)}
                className="px-3.5 py-2 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                Practice in Sentence Maker <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Color-coded Formula */}
            <div className="px-4 py-2.5 rounded-xl bg-[#F3F0FF] border border-[#E5DCFF] font-mono text-sm font-semibold text-[#5B21B6]">
              {g.formula}
            </div>

            {/* Don't Say vs Say Instead */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-rose-700 mb-1">
                  <X className="w-3.5 h-3.5" /> Avoid / Common Mistake
                </div>
                <p className="text-rose-900">{g.dontSay}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#059669] mb-1">
                  <Check className="w-3.5 h-3.5" /> Natural Taiwan Usage
                </div>
                <p className="text-emerald-950 font-medium">{g.sayInstead}</p>
              </div>
            </div>

            {g.confusableWith && (
              <p className="text-xs text-[#6B7280] bg-[#F8F9FB] px-3 py-2 rounded-xl">
                <strong className="text-[#111827]">Comparison Note:</strong> {g.confusableWith}
              </p>
            )}

            {/* Examples */}
            <div className="space-y-2 pt-2 border-t border-[#F1F3F5]">
              {g.examples.map((ex, i) => (
                <div key={i} className="flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#111827] text-sm">{ex.zh}</span>
                      {ex.isStem && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F3F0FF] text-[#7C3AED] text-[10px] font-bold">
                          STEM
                        </span>
                      )}
                    </div>
                    <p className="text-[#6B7280] mt-0.5">{ex.pinyin}</p>
                    <p className="text-[#374151]">{ex.en}</p>
                  </div>
                  <button
                    onClick={() => speakZhTw(ex.zh, settings.ttsRate)}
                    className="p-1.5 rounded-lg hover:bg-[#F3F0FF] text-[#6B7280] hover:text-[#7C3AED] shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
