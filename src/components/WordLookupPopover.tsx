import React, { useState } from 'react';
import { CheckCircle2, FilePlus2, Plus, Volume2, X } from 'lucide-react';
import { useDisplay } from '../context/DisplayContext';
import { speakTaiwanText } from '../lib/taiwanAudio';
import { addVocabToSrs, db, logActivity } from '../db/db';
import { getPhrasePinyinAndZhuyinOffline } from '../lib/annotateHanzi';

export const WordLookupPopover: React.FC = () => {
  const { activeLookupWord, activeLookupHit, closeWordLookup, addCharsToPdf, ttsRate } = useDisplay();
  const [addedSrs, setAddedSrs] = useState(false);

  if (!activeLookupWord) return null;

  const fallbackPyZy = !activeLookupHit ? getPhrasePinyinAndZhuyinOffline(activeLookupWord) : null;
  const hanzi = activeLookupHit?.hanzi || activeLookupWord;
  const pinyin = activeLookupHit?.pinyin || fallbackPyZy?.pinyin || '';
  const zhuyin = activeLookupHit?.zhuyin || fallbackPyZy?.zhuyin || '';
  const en = activeLookupHit?.en || 'No exact phrase gloss offline (try individual characters or inline edit).';
  const badge = activeLookupHit?.sourceBadge || 'Offline zh-TW';

  const handleAddSrs = async () => {
    if (activeLookupHit?.vocabItem) {
      await addVocabToSrs(activeLookupHit.vocabItem);
    } else {
      const id = `srs-dict-${hanzi}`;
      await db.srsCards.put({
        id,
        vocabId: id,
        hanzi,
        pinyin,
        zhuyin,
        en,
        level: 'B1',
        domain: 'Daily',
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        dueAt: Date.now(),
        lapses: 0,
      });
      await logActivity({
        title: `${hanzi} · Offline Dict`,
        category: 'Added to SRS',
        metric: '+10 XP',
        kind: 'vocab',
        xp: 10,
      });
    }
    setAddedSrs(true);
    setTimeout(() => setAddedSrs(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={closeWordLookup}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#EAECEF] shadow-float p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded-md bg-[#F3F0FF] text-[#7C3AED] text-[10px] font-bold">
                {badge}
              </span>
              <span className="text-[10px] font-semibold text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
                100% Offline
              </span>
            </div>
            <div className="text-3xl font-bold font-hanzi text-[#111827]">{hanzi}</div>
            <div className="text-xs font-semibold text-[#6C5CE7] mt-1">
              {pinyin} {zhuyin ? `· ${zhuyin}` : ''}
            </div>
          </div>
          <button
            onClick={closeWordLookup}
            className="p-1.5 rounded-xl hover:bg-[#F3F4F8] text-[#6B7280]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#374151] leading-relaxed bg-[#F8F9FB] p-3.5 rounded-xl border border-[#F1F3F5]">
          {en}
        </p>

        {/* Individual Character Audio Chips */}
        {Array.from(hanzi).length > 1 && (
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
              Tap Any Character for Individual zh-TW Audio
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(hanzi).map((ch, idx) => (
                <button
                  key={`${ch}-${idx}`}
                  onClick={() => speakTaiwanText(ch, { rate: 0.85 })}
                  className="px-2.5 py-1.5 rounded-xl bg-[#F8F9FB] hover:bg-[#F3F0FF] border border-[#EAECEF] hover:border-[#7C3AED] text-sm font-hanzi font-bold text-[#111827] inline-flex items-center gap-1 transition"
                >
                  {ch} <Volume2 className="w-3 h-3 text-[#7C3AED]" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            onClick={() => speakTaiwanText(hanzi, { rate: ttsRate })}
            className="px-3.5 py-2 rounded-xl bg-[#F3F4F8] hover:bg-[#EAECEF] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5" /> Listen zh-TW
          </button>
          <button
            onClick={handleAddSrs}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              addedSrs
                ? 'bg-[#ECFDF5] text-[#059669]'
                : 'bg-[#171821] hover:bg-[#2A2C3B] text-white'
            }`}
          >
            {addedSrs ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {addedSrs ? 'Added to SRS' : '+ Add to SRS'}
          </button>
          <button
            onClick={() => {
              addCharsToPdf(hanzi);
              closeWordLookup();
            }}
            className="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-xs font-semibold inline-flex items-center gap-1.5 ml-auto"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> + Add to A4 PDF
          </button>
        </div>
      </div>
    </div>
  );
};
