import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Mic, Sparkles, Volume2 } from 'lucide-react';
import type { AppSettings } from '../types';
import { fixGrammarHybrid } from '../utils/ai';
import { db, logActivity } from '../db/db';
import { speakZhTw, startZhTwRecognition } from '../utils/speech';

interface GrammarFixerModuleProps {
  settings: AppSettings;
  initialText?: string;
}

export const GrammarFixerModule: React.FC<GrammarFixerModuleProps> = ({
  settings,
  initialText = '',
}) => {
  const [input, setInput] = useState(
    initialText || '昨天我坐地鐵去公司看了一個芯片視頻,發現這個軟件的效率很不錯的.'
  );
  const [intended, setIntended] = useState(
    'Yesterday I took the MRT to the office and watched a chip video; the software efficiency is great.'
  );
  const [register, setRegister] = useState<'Casual Taiwan' | 'Polite' | 'Academic-Technical'>('Casual Taiwan');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [queuedMsg, setQueuedMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    standardCorrected: string;
    spokenTaiwan: string;
    formalTechnical: string;
    errors: { category: string; original: string; fix: string; reason: string }[];
    source: string;
  } | null>(null);

  useEffect(() => {
    if (initialText) setInput(initialText);
  }, [initialText]);

  const handleAnalyze = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      const res = await fixGrammarHybrid({
        input,
        intendedMeaning: intended,
        register,
        settings,
      });
      setResult(res);
      await logActivity({
        title: `Grammar Fix · ${register}`,
        category: `${res.errors.length} notes · ${res.source.toUpperCase()}`,
        metric: '+20 XP',
        kind: 'grammar',
        xp: 20,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleQueueDeepFix = async () => {
    await db.offlineQueue.add({
      type: 'grammar-fix',
      label: `Deep Fix: ${input.slice(0, 24)}...`,
      payload: { input, intendedMeaning: intended, register },
      status: 'pending',
      createdAt: Date.now(),
    });
    setQueuedMsg('Queued for Gemini / Ollama Deep Fix when online!');
    setTimeout(() => setQueuedMsg(null), 3000);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Grammar Fixer &amp; Taiwanese Naturalizer</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Three-Tier Rewrite (Standard / 道地台灣口語 / Formal Technical) + Offline Taiwan Localization Linter
            </p>
          </div>
          <button
            onClick={() => {
              setListening(true);
              startZhTwRecognition(
                (t) => setInput(t),
                () => setListening(false),
                () => setListening(false)
              );
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              listening ? 'bg-rose-600 text-white animate-pulse' : 'bg-[#F3F0FF] text-[#7C3AED]'
            }`}
          >
            <Mic className="w-4 h-4" /> {listening ? 'Listening...' : 'Speak zh-TW'}
          </button>
        </div>

        <div className="space-y-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={3}
            placeholder="Enter Traditional Chinese to check & naturalize..."
            className="w-full p-4 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              value={intended}
              onChange={(e) => setIntended(e.target.value)}
              placeholder="Optional intended English meaning..."
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
            />
            <select
              value={register}
              onChange={(e) => setRegister(e.target.value as typeof register)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
            >
              <option value="Casual Taiwan">Casual Taiwan (道地口語)</option>
              <option value="Polite">Polite Workplace</option>
              <option value="Academic-Technical">Academic / STEM Technical</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            onClick={handleQueueDeepFix}
            className="px-4 py-2 rounded-xl border border-[#EAECEF] hover:border-[#7C3AED] text-xs font-semibold text-[#374151] inline-flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-[#7C3AED]" /> Queue for AI Deep Fix
          </button>
          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4" /> {loading ? 'Analyzing...' : 'Analyze & Naturalize'}
          </button>
        </div>

        {queuedMsg && (
          <div className="px-3.5 py-2 rounded-xl bg-[#F3F0FF] text-[#7C3AED] text-xs font-semibold">
            {queuedMsg}
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-4">
          {/* Three-Tier Rewrite Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  1. Standard Corrected
                </span>
                <button onClick={() => speakZhTw(result.standardCorrected, settings.ttsRate)} className="text-[#7C3AED]">
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm font-bold text-[#111827] leading-relaxed">{result.standardCorrected}</p>
            </div>

            <div className="bg-[#F3F0FF] rounded-2xl border border-[#E5DCFF] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
                  2. 道地台灣口語 (Spoken TW)
                </span>
                <button onClick={() => speakZhTw(result.spokenTaiwan, settings.ttsRate)} className="text-[#7C3AED]">
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm font-bold text-[#171821] leading-relaxed">{result.spokenTaiwan}</p>
            </div>

            <div className="bg-[#ECFDF5] rounded-2xl border border-[#D1FAE5] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                  3. Formal / STEM Technical
                </span>
                <button onClick={() => speakZhTw(result.formalTechnical, settings.ttsRate)} className="text-[#059669]">
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm font-bold text-[#111827] leading-relaxed">{result.formalTechnical}</p>
            </div>
          </div>

          {/* Categorized Error Breakdown */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111827]">
                Categorized Error &amp; Taiwan Localization Breakdown
              </h3>
              <span className="text-[11px] font-semibold uppercase px-2.5 py-1 rounded-full bg-[#F3F4F8] text-[#6B7280]">
                Engine: {result.source}
              </span>
            </div>

            {result.errors.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#ECFDF5] text-[#059669] text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Clean Taiwan Traditional Chinese! Zero localization or punctuation errors detected.
              </div>
            ) : (
              <div className="space-y-2.5">
                {result.errors.map((err, i) => (
                  <div key={i} className="p-3.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <AlertTriangle className="w-3 h-3" /> {err.category}
                      </span>
                      <div className="text-xs font-medium text-[#111827]">
                        <span className="line-through text-rose-600 mr-2">{err.original}</span>
                        <span className="text-[#059669] font-bold">→ {err.fix}</span>
                      </div>
                      <p className="text-[11px] text-[#6B7280]">{err.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
