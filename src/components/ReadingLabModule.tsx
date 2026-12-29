import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  Plus,
  Volume2,
  X,
} from 'lucide-react';
import type { AppSettings, CharEntry, ReadingPassage, TocflBand, VocabItem } from '../types';
import { TOCFL_BANDS } from '../data/grammarData';
import { speakZhTw } from '../utils/speech';
import { addVocabToSrs, logActivity } from '../db/db';
import { isCjkChar } from '../utils/zhTw';
import { HanziText } from './HanziText';

interface ReadingLabModuleProps {
  readings: ReadingPassage[];
  vocab: VocabItem[];
  charMap: Record<string, CharEntry>;
  settings: AppSettings;
  onAddCharsToPdf: (chars: string) => void;
}

export const ReadingLabModule: React.FC<ReadingLabModuleProps> = ({
  readings,
  vocab,
  charMap,
  settings,
  onAddCharsToPdf,
}) => {
  const [band, setBand] = useState<'ALL' | TocflBand>('ALL');
  const [onlyTcml, setOnlyTcml] = useState(false);
  const [showEnglish, setShowEnglish] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(readings[0]?.id || '');
  const [examMode, setExamMode] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [popupChar, setPopupChar] = useState<{
    char: string;
    entry?: CharEntry;
    vocabMatch?: VocabItem;
  } | null>(null);

  const filtered = useMemo(
    () =>
      readings.filter((r) => {
        if (band !== 'ALL' && r.level !== band) return false;
        if (onlyTcml && !r.textbookTag) return false;
        return true;
      }),
    [readings, band, onlyTcml]
  );

  const passage = useMemo(
    () => readings.find((r) => r.id === selectedId) || filtered[0] || readings[0],
    [readings, filtered, selectedId]
  );

  useEffect(() => {
    if (!examMode || submitted) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [examMode, submitted]);

  const handleSelectPassage = (p: ReadingPassage) => {
    setSelectedId(p.id);
    setAnswers({});
    setSubmitted(false);
    setSecondsLeft(p.estimatedMinutes * 60);
    setPopupChar(null);
  };

  const handleTapChar = (ch: string) => {
    if (!isCjkChar(ch)) return;
    const entry = charMap[ch];
    const vocabMatch = vocab.find((v) => v.hanzi.includes(ch));
    setPopupChar({ char: ch, entry, vocabMatch });
  };

  const score = useMemo(() => {
    if (!passage) return 0;
    const correct = passage.questions.filter((q) => answers[q.id] === q.correctIndex).length;
    return Math.round((correct / Math.max(1, passage.questions.length)) * 100);
  }, [passage, answers]);

  const handleSubmit = async () => {
    setSubmitted(true);
    if (passage) {
      await logActivity({
        title: `TOCFL ${passage.level} Reading`,
        category: passage.title.slice(0, 22),
        metric: `${score}%`,
        kind: 'reading',
        xp: score >= 70 ? 30 : 15,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">TOCFL Reading Comprehension &amp; Exam Lab</h2>
            <p className="text-xs text-[#6B7280]">
              Tap any Hanzi in the passage for instant offline zh-TW lookup, TTS, +SRS, and +Hanzi PDF
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setExamMode(!examMode);
                setSubmitted(false);
                if (passage) setSecondsLeft(passage.estimatedMinutes * 60);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                examMode ? 'bg-amber-500 text-white' : 'bg-[#F3F4F8] text-[#111827]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {examMode
                ? `Timed Exam: ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
                : 'Study Mode (Switch to Timed)'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 items-center">
          <button
            onClick={() => setBand('ALL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
              band === 'ALL' ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
            }`}
          >
            All ({readings.length})
          </button>
          {(['Novice 1', 'Novice 2', ...TOCFL_BANDS] as TocflBand[]).map((b) => (
            <button
              key={b}
              onClick={() => setBand(b)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                band === b ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
              }`}
            >
              {b}
            </button>
          ))}
          <button
            onClick={() => setOnlyTcml(!onlyTcml)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
              onlyTcml ? 'bg-[#10B981] text-white' : 'bg-[#ECFDF5] text-[#047857]'
            }`}
          >
            OCAC TCML Readings ({readings.filter((r) => r.textbookTag).length})
          </button>
          {passage?.englishTranslation && (
            <button
              onClick={() => setShowEnglish(!showEnglish)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                showEnglish ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F0FF] text-[#6C5CE7]'
              }`}
            >
              {showEnglish ? 'Hide English Translation' : 'Show English Translation'}
            </button>
          )}
        </div>
        {showEnglish && passage?.englishTranslation && (
          <div className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs text-[#374151] leading-relaxed">
            <div className="font-bold text-[#111827] mb-1">Official English Translation ({passage.textbookTag})</div>
            {passage.englishTranslation}
          </div>
        )}

        {/* Passage Selector Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => handleSelectPassage(p)}
              className={`shrink-0 px-3.5 py-2 rounded-xl border text-left transition ${
                passage?.id === p.id
                  ? 'bg-[#F3F0FF] border-[#7C3AED] text-[#171821]'
                  : 'bg-white border-[#EAECEF] text-[#374151] hover:bg-[#F8F9FB]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#171821] text-white">
                  {p.level}
                </span>
                <span className="text-[10px] font-semibold text-[#7C3AED]">{p.domain}</span>
              </div>
              <div className="text-xs font-bold mt-1 max-w-[200px] truncate">{p.title}</div>
            </button>
          ))}
        </div>
      </div>

      {passage && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Interactive Smart Reader */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#171821] text-white text-[11px] font-bold">
                    TOCFL {passage.level}
                  </span>
                  <span className="text-xs font-semibold text-[#7C3AED]">{passage.format}</span>
                </div>
                <h3 className="text-lg font-bold text-[#111827] mt-1">{passage.title}</h3>
              </div>
              <button
                onClick={() => speakZhTw(passage.content, settings.ttsRate)}
                className="px-3 py-1.5 rounded-xl bg-[#F3F0FF] text-[#7C3AED] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" /> Read Passage
              </button>
            </div>

            {/* Tap-Any-Character Popup */}
            {popupChar && !examMode && (
              <div className="p-4 rounded-xl bg-[#171821] text-white flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#7C3AED] flex items-center justify-center text-2xl font-hanzi font-bold">
                    {popupChar.char}
                  </div>
                  <div>
                    <div className="text-sm font-bold">
                      {popupChar.entry?.pinyin || popupChar.vocabMatch?.pinyin || 'zh-TW'} ·{' '}
                      <span className="text-[#A78BFA]">{popupChar.entry?.zhuyin || ''}</span>
                    </div>
                    <div className="text-xs text-slate-300">
                      {popupChar.entry?.meaning || popupChar.vocabMatch?.en || 'Tap + Hanzi PDF to practice'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => speakZhTw(popupChar.char, settings.ttsRate)}
                    className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                    title="Listen"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  {popupChar.vocabMatch && (
                    <button
                      onClick={() => addVocabToSrs(popupChar.vocabMatch!)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#10B981] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> SRS
                    </button>
                  )}
                  <button
                    onClick={() => onAddCharsToPdf(popupChar.char)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#7C3AED] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <FilePlus2 className="w-3 h-3" /> + PDF
                  </button>
                  <button onClick={() => setPopupChar(null)} className="p-1 text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Interactive Text Body */}
            <div className="text-base leading-10 font-serif text-[#111827] whitespace-pre-line select-text">
              {!examMode ? (
                <HanziText text={passage.content} surface="light" size="md" interactive />
              ) : (
                passage.content
              )}
            </div>

            {!examMode && (
              <div className="pt-3 border-t border-[#F1F3F5] flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#6B7280] mr-1">Key Vocab:</span>
                {passage.keyVocab.map((kv) => (
                  <button
                    key={kv}
                    onClick={() => onAddCharsToPdf(kv)}
                    title="Click to send to A4 Hanzi PDF Studio"
                    className="px-2 py-0.5 rounded-md bg-[#F3F4F8] hover:bg-[#F3F0FF] hover:text-[#7C3AED] text-xs font-medium text-[#374151] transition"
                  >
                    {kv}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Comprehension MCQs */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#111827]">Comprehension Questions</h4>
              {submitted && (
                <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-bold">
                  Score: {score}%
                </span>
              )}
            </div>

            <div className="space-y-4">
              {passage.questions.map((q, qIdx) => {
                const chosen = answers[q.id];
                return (
                  <div key={q.id} className="p-4 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2.5">
                    <p className="text-xs font-bold text-[#111827]">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        const isCorrect = optIdx === q.correctIndex;
                        let style = 'bg-white border-[#EAECEF] text-[#374151] hover:border-[#7C3AED]';
                        if (submitted) {
                          if (isCorrect) style = 'bg-[#ECFDF5] border-[#10B981] text-[#059669] font-semibold';
                          else if (isSelected && !isCorrect) style = 'bg-rose-50 border-rose-300 text-rose-700';
                        } else if (isSelected) {
                          style = 'bg-[#F3F0FF] border-[#7C3AED] text-[#5B21B6] font-semibold';
                        }
                        return (
                          <button
                            key={optIdx}
                            disabled={submitted}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${style}`}
                          >
                            {String.fromCharCode(65 + optIdx)}. {opt}
                          </button>
                        );
                      })}
                    </div>
                    {submitted && (
                      <div className="text-[11px] text-[#374151] bg-white p-2.5 rounded-lg border border-[#EAECEF]">
                        <strong className="text-[#7C3AED]">解析：</strong>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!submitted ? (
              <button
                onClick={handleSubmit}
                className="w-full py-2.5 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold transition inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> Submit Answers &amp; Grade
              </button>
            ) : (
              <button
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                }}
                className="w-full py-2.5 rounded-xl border border-[#EAECEF] text-xs font-semibold text-[#111827] hover:bg-[#F3F4F8]"
              >
                Retry Passage
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
