import React, { useMemo, useState } from 'react';
import { ArrowRight, Mic, Sparkles, Volume2, Wand2 } from 'lucide-react';
import type { AppSettings, GrammarItem, TocflBand } from '../types';
import { TOCFL_BANDS } from '../data/grammarData';
import { generateSentencesHybrid } from '../utils/ai';
import { speakZhTw, startZhTwRecognition } from '../utils/speech';
import { logActivity } from '../db/db';
import { HanziText } from './HanziText';

interface SentenceStudioModuleProps {
  grammar: GrammarItem[];
  settings: AppSettings;
  initialPattern?: GrammarItem | null;
  onSendToFixer: (sentence: string) => void;
}

const CONTEXTS = [
  'Daily Taiwan',
  'Campus & Lab',
  'Semiconductor Fab',
  'Physics & Math',
  'Formal Editorial',
];

export const SentenceStudioModule: React.FC<SentenceStudioModuleProps> = ({
  grammar,
  settings,
  initialPattern,
  onSendToFixer,
}) => {
  const [mode, setMode] = useState<'slot' | 'free' | 'generator'>('slot');
  const [level, setLevel] = useState<TocflBand>(initialPattern?.level || settings.targetBand);
  const [selectedPatternId, setSelectedPatternId] = useState<string>(
    initialPattern?.id || grammar.find((g) => g.slotTemplate)?.id || grammar[0]?.id || ''
  );

  // Slot Builder
  const activePattern = useMemo(
    () => grammar.find((g) => g.id === selectedPatternId) || grammar[0],
    [grammar, selectedPatternId]
  );

  const [slotValues, setSlotValues] = useState<Record<string, string>>({});

  const builtSlotSentence = useMemo(() => {
    const tpl = activePattern?.slotTemplate;
    if (!tpl) return activePattern?.examples[0]?.zh || '';
    let out = tpl.template;
    for (const s of tpl.slots) {
      const val = slotValues[`${activePattern.id}-${s.key}`] || s.options[0];
      out = out.replace(`{${s.key}}`, val);
    }
    return out;
  }, [activePattern, slotValues]);

  // Free Composition
  const [freeText, setFreeText] = useState('');
  const [listening, setListening] = useState(false);

  // Generator
  const [targetWords, setTargetWords] = useState('晶圓, 良率');
  const [context, setContext] = useState('Semiconductor Fab');
  const [register, setRegister] = useState('Natural Taiwan');
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<{
    source: string;
    sentences: { zh: string; pinyin: string; zhuyin: string; en: string; gloss: string; structure: string }[];
  } | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const words = targetWords
        .split(/[,，、\s]+/)
        .map((w) => w.trim())
        .filter(Boolean);
      const res = await generateSentencesHybrid({
        level,
        words,
        grammarPattern: activePattern?.pattern,
        context,
        register,
        settings,
      });
      setGenerated(res);
      await logActivity({
        title: `Sentence Gen · ${context}`,
        category: `${level} · ${res.source === 'offline' ? 'Offline Engine' : res.source.toUpperCase()}`,
        metric: '+15 XP',
        kind: 'grammar',
        xp: 15,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleVoiceInput = () => {
    setListening(true);
    startZhTwRecognition(
      (text) => setFreeText(text),
      () => setListening(false),
      () => setListening(false)
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Interactive Sentence Maker &amp; Generator</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Offline Guided Slot Builder, Free Composition with Voice, and Hybrid Taiwan Sentence Generator
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
            {(
              [
                ['slot', 'Guided Slots (Offline)'],
                ['free', 'Free Compose'],
                ['generator', 'AI / Hybrid Generator'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === k ? 'bg-[#171821] text-white' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mode 1: Guided Slot Mode */}
      {mode === 'slot' && (
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="text-xs font-semibold text-[#6B7280]">Choose Slot Pattern</label>
            <select
              value={selectedPatternId}
              onChange={(e) => setSelectedPatternId(e.target.value)}
              className="text-xs font-semibold bg-[#F8F9FB] border border-[#EAECEF] rounded-xl px-3 py-2 text-[#111827]"
            >
              {grammar
                .filter((g) => g.slotTemplate)
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    [{g.level}] {g.pattern}
                  </option>
                ))}
            </select>
          </div>

          {activePattern?.slotTemplate && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activePattern.slotTemplate.slots.map((slot) => {
                const currentVal = slotValues[`${activePattern.id}-${slot.key}`] || slot.options[0];
                return (
                  <div key={slot.key} className="p-4 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2.5">
                    <span className="text-xs font-bold text-[#7C3AED] uppercase">{slot.label}</span>
                    <div className="flex flex-wrap gap-2">
                      {slot.options.map((opt) => (
                        <button
                          key={opt}
                          onClick={() =>
                            setSlotValues((prev) => ({ ...prev, [`${activePattern.id}-${slot.key}`]: opt }))
                          }
                          className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
                            currentVal === opt
                              ? 'bg-[#7C3AED] text-white shadow-sm'
                              : 'bg-white border border-[#EAECEF] text-[#374151] hover:border-[#7C3AED]'
                          }`}
                        >
                          <HanziText
                            text={opt}
                            surface={currentVal === opt ? 'accent' : 'light'}
                            size="sm"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="p-5 rounded-2xl bg-[#171821] text-white flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-[#A78BFA] font-semibold block">
                Assembled Taiwanese Sentence (Tap any word for offline dictionary)
              </span>
              <div className="pt-1">
                <HanziText text={builtSlotSentence} surface="dark" size="xl" interactive />
              </div>
              {activePattern?.formula && (
                <div className="text-xs text-slate-300 pt-1">
                  <HanziText text={activePattern.formula} surface="dark" size="xs" />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => speakZhTw(builtSlotSentence, settings.ttsRate)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" /> Listen
              </button>
              <button
                onClick={() => onSendToFixer(builtSlotSentence)}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                Check in Fixer <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Free Composition */}
      {mode === 'free' && (
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111827]">
              Free Composition (Pattern: {activePattern?.pattern})
            </h3>
            <button
              onClick={handleVoiceInput}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                listening ? 'bg-rose-600 text-white animate-pulse' : 'bg-[#F3F0FF] text-[#7C3AED]'
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> {listening ? 'Listening (zh-TW)...' : 'Speak zh-TW'}
            </button>
          </div>
          <textarea
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            rows={4}
            placeholder="Type or speak a Traditional Chinese sentence (e.g., 雖然這個偏微分方程很難，但是我還是算出來了。)"
            className="w-full p-4 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => speakZhTw(freeText, settings.ttsRate)}
              disabled={!freeText.trim()}
              className="px-4 py-2 rounded-xl border border-[#EAECEF] text-xs font-semibold text-[#111827] disabled:opacity-40"
            >
              Read Aloud
            </button>
            <button
              onClick={() => onSendToFixer(freeText)}
              disabled={!freeText.trim()}
              className="px-5 py-2 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 transition"
            >
              Submit to Grammar Fixer <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mode 3: Hybrid Sentence Generator */}
      {mode === 'generator' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">TOCFL Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as TocflBand)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                >
                  {TOCFL_BANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">Context</label>
                <select
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                >
                  {CONTEXTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">Register</label>
                <select
                  value={register}
                  onChange={(e) => setRegister(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                >
                  <option>Natural Taiwan</option>
                  <option>Casual Spoken TW</option>
                  <option>Polite Workplace</option>
                  <option>Formal Academic/STEM</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">Target Words (1–3)</label>
                <input
                  value={targetWords}
                  onChange={(e) => setTargetWords(e.target.value)}
                  placeholder="晶圓, 良率"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#6B7280]">
                Auto-caches every generated sentence to IndexedDB for permanent offline reuse.
              </span>
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-xs font-semibold inline-flex items-center gap-2 transition"
              >
                <Wand2 className="w-4 h-4" />
                {generating ? 'Generating...' : 'Generate Taiwan Sentences'}
              </button>
            </div>
          </div>

          {generated && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
                <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                Source: <span className="uppercase text-[#111827]">{generated.source}</span> (saved to offline cache)
              </div>
              {generated.sentences.map((s, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="leading-loose">
                      <HanziText text={s.zh} surface="light" size="md" interactive />
                    </div>
                    <button
                      onClick={() => speakZhTw(s.zh, settings.ttsRate)}
                      className="p-2 rounded-xl bg-[#F3F0FF] text-[#7C3AED] hover:bg-[#7C3AED] hover:text-white transition shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#6C5CE7] font-medium">{s.pinyin}</p>
                  <p className="text-xs text-[#374151]">{s.en}</p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1F3F5] text-[11px] text-[#6B7280]">
                    <span className="px-2 py-0.5 rounded bg-[#F8F9FB]">
                      <strong>Gloss:</strong> {s.gloss}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#059669]">
                      <strong>Structure:</strong> {s.structure}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
