import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Keyboard,
  Layers,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import {
  DAQIAN_KEYBOARD_ROWS,
  REAL_LIFE_ZHUYIN_DECKS,
  ZHUYIN_SLANG_TAIWAN,
  ZHUYIN_SYMBOLS,
  ZHUYIN_TONES_INFO,
  type ZhuyinSymbolInfo,
} from '../data/zhuyinData';
import type { CharEntry, UserZhuyinProgress } from '../types';
import { speakTaiwanText, speakZhuyinSymbol } from '../lib/taiwanAudio';
import { SpeakButton } from './SpeakButton';
import { db, logActivity } from '../db/db';
import { annotateTextOffline } from '../lib/annotateHanzi';

interface ZhuyinStudyGuideProps {
  userId: string;
  zhuyinProgress: UserZhuyinProgress[];
  charMap: Record<string, CharEntry>;
  ttsRate: number;
}

const TONE_MARKS_BY_NUM: Record<number, string> = {
  1: '',
  2: 'ˊ',
  3: 'ˇ',
  4: 'ˋ',
  5: '˙',
};

const QUIZ_WORDS = [
  { hanzi: '捷運', zhuyin: 'ㄐㄧㄝˊ ㄩㄣˋ', en: 'MRT / Metro' },
  { hanzi: '珍奶', zhuyin: 'ㄓㄣ ㄋㄞˇ', en: 'Bubble tea' },
  { hanzi: '晶圓', zhuyin: 'ㄐㄧㄥ ㄩㄢˊ', en: 'Silicon wafer' },
  { hanzi: '便當', zhuyin: 'ㄅㄧㄢˋ ㄉㄤ', en: 'Bento box' },
  { hanzi: '台灣', zhuyin: 'ㄊㄞˊ ㄨㄢ', en: 'Taiwan' },
  { hanzi: '良率', zhuyin: 'ㄌㄧㄤˊ ㄌㄩˋ', en: 'Yield rate' },
  { hanzi: '載具', zhuyin: 'ㄗㄞˇ ㄐㄩˋ', en: 'Digital receipt carrier' },
  { hanzi: '微影', zhuyin: 'ㄨㄟˊ ㄧㄥˇ', en: 'Lithography' },
];

export const ZhuyinStudyGuide: React.FC<ZhuyinStudyGuideProps> = ({
  userId,
  zhuyinProgress,
  charMap,
  ttsRate,
}) => {
  const [tab, setTab] = useState<'learn' | 'blender' | 'reallife' | 'quiz'>('learn');
  const [selectedSymbol, setSelectedSymbol] = useState<ZhuyinSymbolInfo>(ZHUYIN_SYMBOLS[0]);

  // Blender state
  const [bInit, setBInit] = useState<string>('ㄐ');
  const [bMed, setBMed] = useState<string>('ㄧ');
  const [bFin, setBFin] = useState<string>('ㄥ');
  const [bTone, setBTone] = useState<number>(1);

  // Real-life reading & keyboard state
  const [activeDeckId, setActiveDeckId] = useState('mrt');
  const [hideHanzi, setHideHanzi] = useState(false);
  const [showPinyinHint, setShowPinyinHint] = useState(true);
  const [typedKeys, setTypedKeys] = useState('');

  // Quiz state
  const [quizMode, setQuizMode] = useState<'listen' | 'pinyin' | 'word' | 'tone'>('listen');
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);

  const masteredSet = useMemo(
    () => new Set(zhuyinProgress.filter((p) => p.mastered).map((p) => p.symbol)),
    [zhuyinProgress]
  );

  const handleToggleMastered = async (sym: string) => {
    const id = `${userId}:${sym}`;
    const existing = await db.userZhuyinProgress.get(id);
    const nextMastered = !existing?.mastered;
    await db.userZhuyinProgress.put({
      id,
      userId,
      symbol: sym,
      mastered: nextMastered,
      quizAccuracy: existing?.quizAccuracy || 100,
      practicedCount: (existing?.practicedCount || 0) + 1,
      updatedAt: Date.now(),
    });
    if (nextMastered) {
      await logActivity(
        {
          title: `Zhuyin ${sym} Mastered`,
          category: `Bopomofo · ${masteredSet.size + 1}/37`,
          metric: '+10 XP',
          kind: 'zhuyin',
          xp: 10,
        },
        userId
      );
    }
  };

  // Stacked Zhuyin display for Blender + matching characters from local charMap
  const blendedCore = `${bInit}${bMed}${bFin}`;
  const blendedZhuyin =
    bTone === 5 ? `˙${blendedCore}` : `${blendedCore}${TONE_MARKS_BY_NUM[bTone]}`;

  const matchingChars = useMemo(() => {
    if (!blendedCore) return [];
    const target = blendedZhuyin.replace(/\s+/g, '');
    return Object.values(charMap)
      .filter((c) => c.zhuyin.replace(/\s+/g, '') === target)
      .slice(0, 6);
  }, [blendedZhuyin, blendedCore, charMap]);

  const handlePlayBlended = () => {
    if (matchingChars.length > 0) {
      speakTaiwanText(matchingChars[0].char, { rate: 0.85 });
    } else if (bFin) {
      speakZhuyinSymbol(bFin, 0.85);
    } else if (bMed) {
      speakZhuyinSymbol(bMed, 0.85);
    } else if (bInit) {
      speakZhuyinSymbol(bInit, 0.85);
    }
  };

  // Quiz question builder
  const quizQuestion = useMemo(() => {
    if (quizMode === 'word') {
      const target = QUIZ_WORDS[quizIdx % QUIZ_WORDS.length];
      const distractors = QUIZ_WORDS.filter((w) => w.hanzi !== target.hanzi)
        .sort((a, b) => a.hanzi.localeCompare(b.hanzi))
        .slice(0, 3);
      const options = [target, ...distractors].sort((a, b) => a.en.localeCompare(b.en));
      return {
        prompt: target.zhuyin,
        speakText: target.hanzi,
        correctVal: target.hanzi,
        options: options.map((o) => ({ value: o.hanzi, label: `${o.hanzi} (${o.en})` })),
      };
    }
    if (quizMode === 'tone') {
      const tonePairs = [
        { hanzi: '媽', zhuyin: 'ㄇㄚ', tone: '1st Tone (陰平)' },
        { hanzi: '麻', zhuyin: 'ㄇㄚˊ', tone: '2nd Tone (陽平 ˊ)' },
        { hanzi: '馬', zhuyin: 'ㄇㄚˇ', tone: '3rd Tone (上聲 ˇ)' },
        { hanzi: '罵', zhuyin: 'ㄇㄚˋ', tone: '4th Tone (去聲 ˋ)' },
      ];
      const target = tonePairs[quizIdx % tonePairs.length];
      return {
        prompt: 'Listen & identify the tone',
        speakText: target.hanzi,
        correctVal: target.tone,
        options: tonePairs.map((t) => ({ value: t.tone, label: `${t.tone} · ${t.zhuyin}` })),
      };
    }
    const target = ZHUYIN_SYMBOLS[quizIdx % ZHUYIN_SYMBOLS.length];
    const distractors = [
      ZHUYIN_SYMBOLS[(quizIdx + 5) % ZHUYIN_SYMBOLS.length],
      ZHUYIN_SYMBOLS[(quizIdx + 12) % ZHUYIN_SYMBOLS.length],
      ZHUYIN_SYMBOLS[(quizIdx + 21) % ZHUYIN_SYMBOLS.length],
    ];
    const options = [target, ...distractors].sort((a, b) => a.pinyin.localeCompare(b.pinyin));
    if (quizMode === 'pinyin') {
      return {
        prompt: target.symbol,
        speakText: target.moeChar,
        correctVal: target.pinyin,
        options: options.map((o) => ({ value: o.pinyin, label: `${o.pinyin} (${o.englishCue.slice(0, 22)})` })),
      };
    }
    return {
      prompt: 'Tap Listen and pick the matching Zhuyin symbol',
      speakText: target.moeChar,
      correctVal: target.symbol,
      options: options.map((o) => ({ value: o.symbol, label: `${o.symbol}  (${o.pinyin})` })),
    };
  }, [quizMode, quizIdx]);

  const handleAnswerQuiz = async (val: string) => {
    const ok = val === quizQuestion.correctVal;
    setQuizFeedback(ok ? 'correct' : 'wrong');
    if (ok) {
      setQuizStreak((s) => s + 1);
      await logActivity(
        {
          title: `Zhuyin Quiz · ${quizMode}`,
          category: 'Bopomofo Ear & Reading Drill',
          metric: '+15 XP',
          kind: 'zhuyin',
          xp: 15,
        },
        userId
      );
    } else {
      setQuizStreak(0);
    }
    setTimeout(() => {
      setQuizFeedback(null);
      setQuizIdx((i) => i + 1);
    }, 850);
  };

  const initials = ZHUYIN_SYMBOLS.filter((s) => s.group === 'initial');
  const medials = ZHUYIN_SYMBOLS.filter((s) => s.group === 'medial');
  const finals = ZHUYIN_SYMBOLS.filter((s) => s.group === 'final');
  const activeDeck = REAL_LIFE_ZHUYIN_DECKS.find((d) => d.id === activeDeckId) || REAL_LIFE_ZHUYIN_DECKS[0];

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">
              How to Read Zhuyin (學讀注音符號 / Bopomofo)
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              37 Taiwan MOE Symbols · Vertical Stacking Rules · Syllable Blender · Daqian Keyboard · 100% Offline Audio
            </p>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#F3F0FF] border border-[#DDD6FE] text-xs font-bold text-[#6C5CE7]">
            Zhuyin Mastery: {masteredSet.size} / 37 ({Math.round((masteredSet.size / 37) * 100)}%)
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
          {(
            [
              ['learn', '1. Soundboard & Reading Rules'],
              ['blender', '2. Syllable Blender (拼讀)'],
              ['reallife', '3. Taiwan Vertical Reading, Keyboard & 注音文'],
              ['quiz', '4. Interactive Quizzes'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === k ? 'bg-[#171821] text-white shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: SOUNDBOARD & READING RULES ==================== */}
      {tab === 'learn' && (
        <div className="space-y-5">
          {/* Anatomy Diagram + Reading Traps */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#111827]">Anatomy of a Stacked Zhuyin Block</h3>
              <div className="flex items-center gap-5 bg-[#F8F9FB] p-4 rounded-xl border border-[#EAECEF]">
                <div className="flex items-center gap-2 bg-white px-4 py-3 rounded-xl border border-[#DDD6FE] shadow-sm">
                  <span className="text-4xl font-hanzi font-bold text-[#111827]">晶</span>
                  <div className="flex items-center gap-0.5 text-sm font-bold text-[#7C3AED] leading-none">
                    <div className="flex flex-col items-center">
                      <span>ㄐ</span>
                      <span>ㄧ</span>
                      <span>ㄥ</span>
                    </div>
                  </div>
                </div>
                <div className="text-xs space-y-1.5 text-[#374151]">
                  <div><strong className="text-[#2563EB]">Top (Initial 聲母):</strong> ㄐ (j)</div>
                  <div><strong className="text-[#7C3AED]">Middle (Medial 介音):</strong> ㄧ (i)</div>
                  <div><strong className="text-[#059669]">Bottom (Final 韻母):</strong> ㄥ (ng)</div>
                  <div><strong className="text-rose-600">Tones:</strong> ˊ ˇ ˋ go on the <strong>right</strong>; neutral ˙ goes <strong>on top</strong>!</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-[#111827]">Top Pinyin → Zhuyin Traps Explained</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[#F3F0FF] text-[#374151]">
                  <strong className="text-[#6C5CE7]">Standalone Consonants:</strong> ㄓ ㄔ ㄕ ㄖ ㄗ ㄘ ㄙ need NO ㄧ (知=ㄓ, 字=ㄗˋ).
                </div>
                <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#374151]">
                  <strong className="text-[#059669]">Hidden Vowels Revealed:</strong> iu = ㄧㄡ, ui = ㄨㄟ, un = ㄨㄣ.
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 text-[#374151]">
                  <strong className="text-amber-700">Hidden ü after j/q/x:</strong> ju = ㄐㄩ, qu = ㄑㄩ, xu = ㄒㄩ.
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8F9FB] text-[#374151]">
                  <strong className="text-[#111827]">Labial + o:</strong> bo/po/mo/fo = ㄅㄛ / ㄆㄛ / ㄇㄛ / ㄈㄛ.
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* 37-Symbol Interactive Soundboard */}
            <div className="xl:col-span-7 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-2">
                  21 Initials / Consonants (聲母) — Tap any tile to hear MOE audio
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {initials.map((s) => {
                    const active = selectedSymbol.symbol === s.symbol;
                    const done = masteredSet.has(s.symbol);
                    return (
                      <button
                        key={s.symbol}
                        onClick={() => {
                          setSelectedSymbol(s);
                          speakZhuyinSymbol(s.symbol, ttsRate);
                        }}
                        className={`py-2 px-1 rounded-xl border flex flex-col items-center transition relative ${
                          active
                            ? 'bg-[#171821] text-white border-[#171821]'
                            : done
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                            : 'bg-[#F8F9FB] border-[#EAECEF] hover:border-[#7C3AED] text-[#111827]'
                        }`}
                      >
                        <span className="text-lg font-bold leading-none">{s.symbol}</span>
                        <span className="text-[10px] opacity-75 mt-0.5">{s.pinyin}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] mb-2">
                    3 Medials (介音)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {medials.map((s) => {
                      const active = selectedSymbol.symbol === s.symbol;
                      const done = masteredSet.has(s.symbol);
                      return (
                        <button
                          key={s.symbol}
                          onClick={() => {
                            setSelectedSymbol(s);
                            speakZhuyinSymbol(s.symbol, ttsRate);
                          }}
                          className={`py-2.5 px-1 rounded-xl border flex flex-col items-center transition ${
                            active
                              ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                              : done
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                              : 'bg-[#F3F0FF] border-[#E5DCFF] text-[#5B21B6]'
                          }`}
                        >
                          <span className="text-lg font-bold leading-none">{s.symbol}</span>
                          <span className="text-[10px] opacity-80 mt-0.5">{s.pinyin}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-8">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#059669] mb-2">
                    13 Finals / Vowels (韻母)
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {finals.map((s) => {
                      const active = selectedSymbol.symbol === s.symbol;
                      const done = masteredSet.has(s.symbol);
                      return (
                        <button
                          key={s.symbol}
                          onClick={() => {
                            setSelectedSymbol(s);
                            speakZhuyinSymbol(s.symbol, ttsRate);
                          }}
                          className={`py-2 px-1 rounded-xl border flex flex-col items-center transition ${
                            active
                              ? 'bg-[#171821] text-white border-[#171821]'
                              : done
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                              : 'bg-[#F8F9FB] border-[#EAECEF] hover:border-[#10B981] text-[#111827]'
                          }`}
                        >
                          <span className="text-lg font-bold leading-none">{s.symbol}</span>
                          <span className="text-[10px] opacity-75 mt-0.5">{s.pinyin.split('/')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 5 Tones Strip */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-600 mb-2">
                  5 Mandarin Tones (聲調) — Tap to hear 媽 / 麻 / 馬 / 罵 / 嗎
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {ZHUYIN_TONES_INFO.map((t) => (
                    <button
                      key={t.tone}
                      onClick={() => speakTaiwanText(t.sampleHanzi, { rate: 0.85 })}
                      className="p-2.5 rounded-xl bg-[#F8F9FB] hover:bg-[#F3F0FF] border border-[#EAECEF] text-left transition"
                    >
                      <div className="text-base font-extrabold text-[#171821]">
                        {t.sampleHanzi} <span className="text-[#7C3AED] text-xs">{t.sampleZhuyin}</span>
                      </div>
                      <div className="text-[10px] font-bold text-[#374151] mt-0.5">{t.name.split(' ')[0]}</div>
                      <div className="text-[10px] text-[#6B7280]">{t.mark}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Symbol Inspector Card */}
            <div className="xl:col-span-5 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#171821] text-white flex items-center justify-center text-4xl font-bold shadow">
                    {selectedSymbol.symbol}
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-[#7C3AED] uppercase">{selectedSymbol.subGroup}</span>
                    <div className="text-xl font-extrabold text-[#111827]">
                      Pinyin: {selectedSymbol.pinyin}
                    </div>
                    <div className="text-xs text-[#6B7280]">
                      MOE Sound: {selectedSymbol.moeChar} · Keyboard: <kbd className="px-1.5 py-0.5 rounded bg-[#F3F4F8] font-bold text-[#111827]">{selectedSymbol.keyboardKey.toUpperCase()}</kbd>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => speakZhuyinSymbol(selectedSymbol.symbol, ttsRate)}
                  className="p-3 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white shadow transition"
                  title="Play Isolated MOE Sound"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-[#F8F9FB] border border-[#F1F3F5]">
                  <strong className="text-[#111827]">English Cue:</strong> {selectedSymbol.englishCue}
                </div>
                <div className="p-3 rounded-xl bg-[#F3F0FF] border border-[#E5DCFF]">
                  <strong className="text-[#6C5CE7]">Mouth &amp; Tongue Tip:</strong> {selectedSymbol.articulationTip}
                </div>
                <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5]">
                  <strong className="text-[#059669]">Origin &amp; Mnemonic:</strong> {selectedSymbol.mnemonic}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#F1F3F5]">
                <div className="text-xs font-bold text-[#111827]">Taiwan Daily &amp; STEM Examples (Tap word or char)</div>
                {selectedSymbol.examples.map((ex, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF]">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {Array.from(ex.hanzi).map((ch, ci) => (
                          <button
                            key={ci}
                            onClick={() => speakTaiwanText(ch, { rate: 0.85 })}
                            className="px-1.5 py-0.5 rounded bg-white border border-[#EAECEF] hover:border-[#7C3AED] text-sm font-bold text-[#111827]"
                            title={`Hear 「${ch}」`}
                          >
                            {ch}
                          </button>
                        ))}
                        <span className="text-xs text-[#6C5CE7] font-semibold ml-1">{ex.zhuyin}</span>
                      </div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {ex.pinyin} · {ex.en}
                      </div>
                    </div>
                    <SpeakButton text={ex.hanzi} rate={ttsRate} showSlow size="xs" />
                  </div>
                ))}
              </div>

              <button
                onClick={() => handleToggleMastered(selectedSymbol.symbol)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition ${
                  masteredSet.has(selectedSymbol.symbol)
                    ? 'bg-[#ECFDF5] text-[#059669] border border-[#10B981]'
                    : 'bg-[#171821] hover:bg-[#7C3AED] text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {masteredSet.has(selectedSymbol.symbol)
                  ? `Mastered 「${selectedSymbol.symbol}」 (Click to unmark)`
                  : `Mark 「${selectedSymbol.symbol}」 Mastered (+10 XP)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: SYLLABLE BLENDER ==================== */}
      {tab === 'blender' && (
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-[#111827] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#7C3AED]" /> Interactive Syllable Blender (拼讀實驗室)
              </h3>
              <p className="text-xs text-[#6B7280]">
                Combine Initial + Medial + Final + Tone to see stacked Zhuyin and hear real matching Hanzi
              </p>
            </div>
            <div className="flex items-center gap-4 bg-[#171821] text-white px-5 py-3 rounded-2xl">
              <div className="flex items-center gap-1 text-2xl font-bold text-[#A78BFA] leading-tight">
                {bTone === 5 && <span className="text-sm self-start">˙</span>}
                <div className="flex flex-col items-center">
                  {bInit && <span>{bInit}</span>}
                  {bMed && <span>{bMed}</span>}
                  {bFin && <span>{bFin}</span>}
                </div>
                {bTone >= 2 && bTone <= 4 && (
                  <span className="text-lg self-end text-[#34D399]">{TONE_MARKS_BY_NUM[bTone]}</span>
                )}
              </div>
              <button
                onClick={handlePlayBlended}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" /> Play Blend
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2">
              <div className="font-bold text-blue-600">1. Initial (聲母)</div>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setBInit('')}
                  className={`px-2 py-1 rounded-lg font-bold ${bInit === '' ? 'bg-[#171821] text-white' : 'bg-white border'}`}
                >
                  None
                </button>
                {initials.map((s) => (
                  <button
                    key={s.symbol}
                    onClick={() => setBInit(s.symbol)}
                    className={`w-7 h-7 rounded-lg font-bold ${bInit === s.symbol ? 'bg-[#171821] text-white' : 'bg-white border'}`}
                  >
                    {s.symbol}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2">
              <div className="font-bold text-[#7C3AED]">2. Medial (介音)</div>
              <div className="flex flex-wrap gap-1.5">
                {['', 'ㄧ', 'ㄨ', 'ㄩ'].map((m) => (
                  <button
                    key={m || 'none'}
                    onClick={() => setBMed(m)}
                    className={`px-3 py-1.5 rounded-lg font-bold ${bMed === m ? 'bg-[#7C3AED] text-white' : 'bg-white border'}`}
                  >
                    {m || 'None'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2">
              <div className="font-bold text-[#059669]">3. Final (韻母)</div>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setBFin('')}
                  className={`px-2 py-1 rounded-lg font-bold ${bFin === '' ? 'bg-[#059669] text-white' : 'bg-white border'}`}
                >
                  None
                </button>
                {finals.map((s) => (
                  <button
                    key={s.symbol}
                    onClick={() => setBFin(s.symbol)}
                    className={`w-7 h-7 rounded-lg font-bold ${bFin === s.symbol ? 'bg-[#059669] text-white' : 'bg-white border'}`}
                  >
                    {s.symbol}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] space-y-2">
              <div className="font-bold text-amber-600">4. Tone (聲調)</div>
              <div className="grid grid-cols-1 gap-1.5">
                {ZHUYIN_TONES_INFO.map((t) => (
                  <button
                    key={t.tone}
                    onClick={() => setBTone(t.tone)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-left ${bTone === t.tone ? 'bg-amber-500 text-white' : 'bg-white border'}`}
                  >
                    {t.tone}: {t.mark}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F0FF] border border-[#E5DCFF]">
            <div className="text-xs font-bold text-[#5B21B6] mb-2">
              Matching Traditional Chinese Characters ({matchingChars.length} found offline)
            </div>
            {matchingChars.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {matchingChars.map((c) => (
                  <button
                    key={c.char}
                    onClick={() => speakTaiwanText(c.char, { rate: 0.85 })}
                    className="px-3 py-2 rounded-xl bg-white border border-[#DDD6FE] hover:border-[#7C3AED] flex items-center gap-2 transition"
                  >
                    <span className="text-xl font-hanzi font-bold text-[#111827]">{c.char}</span>
                    <div className="text-left">
                      <div className="text-[11px] font-bold text-[#7C3AED]">{c.pinyin}</div>
                      <div className="text-[10px] text-[#6B7280]">{c.meaning}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#6B7280]">
                Try a valid Taiwanese Mandarin combination like ㄐ+ㄧ+ㄥ (1st → 晶), ㄊ+ㄞ (2nd → 台), or ㄅ+ㄢ (4th → 半).
              </p>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: REAL-LIFE VERTICAL READING, KEYBOARD & 注音文 ==================== */}
      {tab === 'reallife' && (
        <div className="space-y-5">
          {/* Authentic Taiwan Right-Side Vertical Zhuyin Reading */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#111827]">
                  Real-Life Taiwan Reading (Authentic Right-Side Vertical Zhuyin)
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Exactly how Zhuyin is printed beside characters in Taiwan books, MRT signs, and menus
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setHideHanzi(!hideHanzi)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                    hideHanzi ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#111827]'
                  }`}
                >
                  {hideHanzi ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {hideHanzi ? 'Show Hanzi' : 'Pure Zhuyin Challenge'}
                </button>
                <button
                  onClick={() => setShowPinyinHint(!showPinyinHint)}
                  className="px-3 py-1.5 rounded-xl bg-[#F3F4F8] text-xs font-semibold text-[#374151]"
                >
                  {showPinyinHint ? 'Hide Pinyin' : 'Show Pinyin'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {REAL_LIFE_ZHUYIN_DECKS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setActiveDeckId(d.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    activeDeckId === d.id ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
                  }`}
                >
                  {d.title}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeDeck.items.map((item, idx) => {
                const segs = annotateTextOffline(item.hanzi);
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-[#F8F9FB] border border-[#EAECEF] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {segs.flatMap((s, si) =>
                          s.isCjk && s.chars
                            ? s.chars.map((c, ci) => {
                                const zyClean = c.zhuyin.replace(/[ˊˇˋ˙]/g, '');
                                const toneMark = (c.zhuyin.match(/[ˊˇˋ˙]/) || [''])[0];
                                return (
                                  <button
                                    key={`${si}-${ci}`}
                                    onClick={() => speakTaiwanText(c.char, { rate: 0.85 })}
                                    className="inline-flex items-center gap-1 bg-white px-2 py-1.5 rounded-xl border border-[#EAECEF] hover:border-[#7C3AED] transition"
                                  >
                                    <span className={`text-2xl font-hanzi font-bold ${hideHanzi ? 'text-slate-200 select-none' : 'text-[#111827]'}`}>
                                      {hideHanzi ? '□' : c.char}
                                    </span>
                                    <span className="inline-flex items-center text-[10px] font-bold text-[#7C3AED] leading-none">
                                      <span className="flex flex-col items-center">
                                        {toneMark === '˙' && <span>˙</span>}
                                        {Array.from(zyClean).map((z, zi) => (
                                          <span key={zi}>{z}</span>
                                        ))}
                                      </span>
                                      {toneMark && toneMark !== '˙' && (
                                        <span className="ml-0.5 self-end text-rose-500">{toneMark}</span>
                                      )}
                                    </span>
                                  </button>
                                );
                              })
                            : [
                                <span key={`p-${si}`} className="text-lg font-bold text-[#6B7280]">
                                  {s.text}
                                </span>,
                              ]
                        )}
                      </div>
                      <div className="text-xs text-[#6B7280] mt-2">
                        {showPinyinHint && (
                          <span className="text-[#6C5CE7] font-medium mr-2">
                            {segs.flatMap((s) => s.chars?.map((c) => c.pinyin) || []).join(' ')}
                          </span>
                        )}
                        {item.en}
                      </div>
                    </div>
                    <SpeakButton text={item.hanzi} rate={ttsRate} showSlow size="xs" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daqian (大千式) Taiwan Keyboard Map */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#111827] flex items-center gap-2">
                  <Keyboard className="w-5 h-5 text-[#7C3AED]" /> Taiwan Daqian (大千式) Zhuyin Keyboard Trainer
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Click any key to hear its Zhuyin sound and practice typing: 台灣 (w96j0), 珍奶 (5p s93), 捷運 (r,6m4)
                </p>
              </div>
              {typedKeys && (
                <button
                  onClick={() => setTypedKeys('')}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear Sandbox
                </button>
              )}
            </div>

            <div className="px-4 py-2.5 rounded-xl bg-[#171821] text-white font-mono text-sm flex items-center justify-between">
              <span>{typedKeys || 'Tap keys below to build Zhuyin sequences...'}</span>
              <span className="text-[11px] text-[#A78BFA]">Space=1st · 6=ˊ · 3=ˇ · 4=ˋ · 7=˙</span>
            </div>

            <div className="space-y-1.5 overflow-x-auto">
              {DAQIAN_KEYBOARD_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex gap-1.5 justify-center min-w-[540px]">
                  {row.map((k) => (
                    <button
                      key={k.key}
                      onClick={() => {
                        setTypedKeys((prev) => prev + k.zhuyin);
                        if (k.group !== 'tone') speakZhuyinSymbol(k.zhuyin, ttsRate);
                      }}
                      className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center transition ${
                        k.group === 'initial'
                          ? 'bg-[#F8F9FB] border-[#EAECEF] hover:border-blue-500'
                          : k.group === 'medial'
                          ? 'bg-[#F3F0FF] border-[#DDD6FE] hover:border-[#7C3AED]'
                          : k.group === 'final'
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] hover:border-[#10B981]'
                          : 'bg-amber-50 border-amber-200 hover:border-amber-500'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-[#6B7280] leading-none">{k.key}</span>
                      <span className="text-base font-extrabold text-[#111827] mt-0.5 leading-none">{k.zhuyin}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Everyday Taiwan 注音文 Texting Slang */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#111827]">
                Everyday Taiwan Texting &amp; LINE Slang (注音文)
              </h3>
              <p className="text-xs text-[#6B7280]">
                Real abbreviations Taiwanese friends use on LINE, Instagram, Dcard, and PTT
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ZHUYIN_SLANG_TAIWAN.map((s) => (
                <div
                  key={s.slang}
                  className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#EAECEF] flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-[#7C3AED] text-white text-xs font-extrabold">
                        {s.slang}
                      </span>
                      <span className="text-xs font-bold text-[#111827]">
                        = {s.hanzi} ({s.pinyin})
                      </span>
                      <span className="text-[11px] text-[#6B7280]">· {s.usage}</span>
                    </div>
                    <p className="text-xs font-semibold text-[#171821] bg-white px-2.5 py-1.5 rounded-lg border border-[#EAECEF]">
                      LINE: {s.lineExample}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">{s.en}</p>
                  </div>
                  <SpeakButton text={s.fullHanzi} rate={ttsRate} size="xs" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: INTERACTIVE QUIZZES ==================== */}
      {tab === 'quiz' && (
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 max-w-2xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['listen', 'Listen & Pick'],
                  ['pinyin', 'Zhuyin → Pinyin'],
                  ['word', 'Stacked Zhuyin → Word'],
                  ['tone', 'Tone Ear Trainer'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => {
                    setQuizMode(m);
                    setQuizFeedback(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    quizMode === m ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
              <Trophy className="w-4 h-4" /> Streak: {quizStreak}
            </span>
          </div>

          <div className="text-center py-6 bg-[#F8F9FB] rounded-2xl border border-[#EAECEF] space-y-4">
            <div className="text-3xl font-extrabold text-[#171821]">{quizQuestion.prompt}</div>
            <button
              onClick={() => speakTaiwanText(quizQuestion.speakText, { rate: 0.85 })}
              className="px-5 py-2.5 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-bold inline-flex items-center gap-2 transition"
            >
              <Volume2 className="w-4 h-4" /> Listen (zh-TW)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quizQuestion.options.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleAnswerQuiz(opt.value)}
                className="p-4 rounded-2xl bg-white hover:bg-[#F3F0FF] border border-[#EAECEF] hover:border-[#7C3AED] text-sm font-bold text-[#111827] transition"
              >
                {opt.label}
              </button>
            ))}
          </div>

          {quizFeedback && (
            <div
              className={`px-4 py-2.5 rounded-xl text-center text-xs font-bold ${
                quizFeedback === 'correct'
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {quizFeedback === 'correct'
                ? 'Correct! +15 XP saved to your account!'
                : `Not quite — correct answer: ${quizQuestion.correctVal}`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
