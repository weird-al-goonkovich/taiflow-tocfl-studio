import React, { useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  MessageSquare,
  Mic,
  Play,
  Repeat,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { AppSettings, ConversationScenario } from '../types';
import {
  computePronunciationSimilarity,
  speakZhTw,
  startZhTwRecognition,
} from '../utils/speech';
import { roleplayReplyHybrid } from '../utils/ai';
import { logActivity } from '../db/db';
import { HanziText } from './HanziText';

interface SpeakingCoachModuleProps {
  conversations: ConversationScenario[];
  settings: AppSettings;
}

const PERSONAS = [
  'Taipei 7-Eleven Clerk (超商店員)',
  'Boba Tea Barista (手搖飲店員)',
  'Night Market Vendor (寧夏夜市老闆)',
  'Semiconductor Fab Senior (竹科半導體學長)',
  'Physics Professor (台大物理系教授)',
];

export const SpeakingCoachModule: React.FC<SpeakingCoachModuleProps> = ({
  conversations,
  settings,
}) => {
  const [tab, setTab] = useState<'scenarios' | 'roleplay'>('scenarios');
  const [scenarioFilter, setScenarioFilter] = useState<'ALL' | 'TCML' | 'TAIWAN_LIFE'>('ALL');
  const [selectedId, setSelectedId] = useState(conversations[0]?.id || '');
  const [ttsSpeed, setTtsSpeed] = useState(0.95);
  const [activeLineIdx, setActiveLineIdx] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [score, setScore] = useState<number | null>(null);
  const [listening, setListening] = useState(false);

  // Voice Recorder comparison
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Live Roleplay state
  const [persona, setPersona] = useState(PERSONAS[0]);
  const [hideText, setHideText] = useState(false);
  const [roleplayInput, setRoleplayInput] = useState('');
  const [roleplayLoading, setRoleplayLoading] = useState(false);
  const [chat, setChat] = useState<
    {
      role: 'user' | 'assistant';
      zh: string;
      pinyin?: string;
      en?: string;
      tip?: string;
      hint?: string;
    }[]
  >([
    {
      role: 'assistant',
      zh: '你好！歡迎光臨，請問今天需要什麼服務嗎？發票要存載具嗎？',
      pinyin: 'Nǐ hǎo! Huānyíng guānglín, qǐngwèn jīntiān xūyào shénme fúwù ma?',
      en: 'Hello! Welcome, how can I help you today? Would you like to save your receipt to your mobile barcode?',
      hint: '不好意思，我要一杯冰美式，發票刷載具就好，謝謝！',
    },
  ]);

  const filteredConversations = conversations.filter((c) => {
    if (scenarioFilter === 'TCML') return Boolean(c.textbookTag);
    if (scenarioFilter === 'TAIWAN_LIFE') return !c.textbookTag;
    return true;
  });

  const scenario =
    filteredConversations.find((c) => c.id === selectedId) ||
    filteredConversations[0] ||
    conversations[0];
  const currentLine = scenario?.lines[activeLineIdx] || scenario?.lines[0];

  const handleToggleRecord = async () => {
    if (recording) {
      mediaRecRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setRecordedUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      alert('Microphone permission is required for voice recording.');
    }
  };

  const handleEvalSpeech = () => {
    if (!currentLine) return;
    setListening(true);
    setTranscript('');
    setScore(null);
    startZhTwRecognition(
      (text, isFinal) => {
        setTranscript(text);
        if (isFinal) {
          const sim = computePronunciationSimilarity(currentLine.zh, text);
          setScore(sim);
          logActivity({
            title: `Shadowing · ${scenario.title.slice(0, 14)}`,
            category: `zh-TW Pronunciation · ${scenario.level}`,
            metric: `${sim}%`,
            kind: 'speaking',
            xp: sim >= 75 ? 20 : 10,
          });
        }
      },
      () => setListening(false),
      () => setListening(false)
    );
  };

  const handleSendRoleplay = async (textOverride?: string) => {
    const msg = (textOverride ?? roleplayInput).trim();
    if (!msg) return;
    setRoleplayInput('');
    const nextHistory = [...chat, { role: 'user' as const, zh: msg }];
    setChat(nextHistory);
    setRoleplayLoading(true);
    try {
      const reply = await roleplayReplyHybrid({
        persona,
        history: nextHistory.map((h) => ({ role: h.role, zh: h.zh })),
        userText: msg,
        settings,
      });
      setChat((prev) => [
        ...prev,
        {
          role: 'assistant',
          zh: reply.replyZh,
          pinyin: reply.replyPinyin,
          en: reply.replyEn,
          tip: reply.coachingTip,
          hint: reply.suggestedNextReply,
        },
      ]);
      speakZhTw(reply.replyZh, ttsSpeed);
      await logActivity({
        title: `Roleplay · ${persona.split(' ')[0]}`,
        category: `Live Taiwan Speaking · ${reply.source.toUpperCase()}`,
        metric: '+15 XP',
        kind: 'speaking',
        xp: 15,
      });
    } finally {
      setRoleplayLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">Taiwan Conversation &amp; Speaking Coach</h2>
          <p className="text-xs text-[#6B7280]">
            Offline Daily &amp; Semiconductor Lab Scenarios, Shadowing Studio (zh-TW), and Interactive Persona Roleplay
          </p>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-[#F3F4F8] border border-[#EAECEF]">
          <button
            onClick={() => setTab('scenarios')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === 'scenarios' ? 'bg-[#171821] text-white' : 'text-[#6B7280]'
            }`}
          >
            Taiwan Scenarios &amp; Shadowing
          </button>
          <button
            onClick={() => setTab('roleplay')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
              tab === 'roleplay' ? 'bg-[#7C3AED] text-white' : 'text-[#6B7280]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Live Roleplay Coach
          </button>
        </div>
      </div>

      {tab === 'scenarios' && scenario && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Scenario Library */}
          <div className="xl:col-span-4 space-y-2.5">
            <div className="flex flex-wrap gap-1.5 pb-1">
              {(
                [
                  ['ALL', `All (${conversations.length})`],
                  ['TAIWAN_LIFE', `Taiwan Life (${conversations.filter((c) => !c.textbookTag).length})`],
                  ['TCML', `OCAC TCML (${conversations.filter((c) => c.textbookTag).length})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setScenarioFilter(k)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    scenarioFilter === k ? 'bg-[#171821] text-white' : 'bg-[#F3F4F8] text-[#6B7280]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredConversations.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedId(c.id);
                  setActiveLineIdx(0);
                  setTranscript('');
                  setScore(null);
                }}
                className={`w-full text-left p-3.5 rounded-2xl border transition ${
                  c.id === scenario.id
                    ? 'bg-[#F3F0FF] border-[#7C3AED] shadow-sm'
                    : 'bg-white border-[#EAECEF] hover:bg-[#F8F9FB]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-[#171821] text-white text-[10px] font-bold">
                    {c.level}
                  </span>
                  <span className="text-[10px] font-semibold text-[#7C3AED]">{c.domain}</span>
                </div>
                <div className="mt-1.5 leading-loose">
                  <HanziText text={c.title} surface="light" size="sm" />
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">{c.subtitle}</div>
              </button>
            ))}
            </div>
          </div>

          {/* Dialogue + Shadowing Studio */}
          <div className="xl:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#111827] leading-loose">
                    <HanziText text={scenario.title} surface="light" size="lg" />
                  </h3>
                  <p className="text-xs text-[#6B7280]">{scenario.setting}</p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#6B7280] font-semibold">Speed:</span>
                  {[0.7, 0.85, 0.95, 1.15].map((r) => (
                    <button
                      key={r}
                      onClick={() => setTtsSpeed(r)}
                      className={`px-2 py-1 rounded-lg font-semibold ${
                        ttsSpeed === r ? 'bg-[#7C3AED] text-white' : 'bg-[#F3F4F8] text-[#374151]'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Taiwanese Spoken Nuances */}
              <div className="p-3.5 rounded-xl bg-[#F3F0FF] border border-[#E5DCFF] space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
                  Taiwanese Spoken Nuances (道地語氣詞)
                </div>
                <div className="flex flex-wrap gap-2">
                  {scenario.nuances.map((n, i) => (
                    <div key={i} className="text-xs bg-white px-2.5 py-1.5 rounded-lg border border-[#E5DCFF]">
                      <strong className="text-[#171821]">{n.particle}</strong>:{' '}
                      <span className="text-[#6B7280]">{n.usage}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dialogue Lines */}
              <div className="space-y-2.5">
                {scenario.lines.map((line, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActiveLineIdx(idx)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition ${
                      idx === activeLineIdx
                        ? 'bg-[#F8F9FB] border-[#7C3AED]'
                        : 'bg-white border-[#EAECEF] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold text-[#7C3AED] uppercase">{line.speaker}</span>
                        <div className="mt-1 leading-loose">
                          <HanziText text={line.zh} surface="light" size="md" interactive />
                        </div>
                        <p className="text-xs text-[#374151] mt-1">{line.en}</p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLineIdx(idx);
                          speakZhTw(line.zh, ttsSpeed);
                        }}
                        className="p-2 rounded-xl bg-[#F3F0FF] text-[#7C3AED] hover:bg-[#7C3AED] hover:text-white transition shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Shadowing & Pronunciation Controls */}
              {currentLine && (
                <div className="p-4 rounded-2xl bg-[#171821] text-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#A78BFA]">
                      Active Shadowing Line ({activeLineIdx + 1}/{scenario.lines.length})
                    </span>
                    {score !== null && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#10B981] text-white text-xs font-bold">
                        Accuracy: {score}%
                      </span>
                    )}
                  </div>
                  <div className="leading-loose">
                    <HanziText text={currentLine.zh} surface="dark" size="md" interactive />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => speakZhTw(currentLine.zh, ttsSpeed)}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Repeat className="w-3.5 h-3.5" /> Play Model ({ttsSpeed}x)
                    </button>
                    <button
                      onClick={handleEvalSpeech}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                        listening ? 'bg-rose-600 animate-pulse' : 'bg-[#7C3AED] hover:bg-[#6C5CE7]'
                      }`}
                    >
                      <Mic className="w-3.5 h-3.5" /> {listening ? 'Listening zh-TW...' : 'Evaluate Speech'}
                    </button>
                    <button
                      onClick={handleToggleRecord}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                        recording ? 'bg-amber-500 text-[#171821]' : 'bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      {recording ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {recording ? 'Stop Recording' : 'Record Voice'}
                    </button>
                    {recordedUrl && (
                      <audio controls src={recordedUrl} className="h-8 max-w-[200px]" />
                    )}
                  </div>
                  {transcript && (
                    <div className="text-xs text-slate-300 bg-white/5 px-3 py-2 rounded-lg">
                      Heard: <strong className="text-white">{transcript}</strong>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Live Roleplay Coach */}
      {tab === 'roleplay' && (
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#6B7280]">Persona:</span>
              <select
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
              >
                {PERSONAS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setHideText(!hideText)}
              className="px-3 py-1.5 rounded-xl bg-[#F3F4F8] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
            >
              {hideText ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hideText ? 'Show Text' : 'Listening Mode (Hide Text)'}
            </button>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {chat.map((m, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-2xl max-w-[85%] ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#171821] text-white'
                    : 'bg-[#F8F9FB] border border-[#EAECEF] text-[#111827]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={hideText && m.role === 'assistant' ? 'blur-sm select-none' : 'leading-loose'}>
                    <HanziText
                      text={m.zh}
                      surface={m.role === 'user' ? 'dark' : 'light'}
                      size="sm"
                      interactive={!hideText}
                    />
                  </div>
                  {m.role === 'assistant' && (
                    <button onClick={() => speakZhTw(m.zh, ttsSpeed)} className="text-[#7C3AED] shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {m.en && !hideText && <p className="text-xs text-[#6B7280] mt-1">{m.en}</p>}
                {m.tip && (
                  <p className="text-[11px] text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-lg mt-2">
                    <strong>Coach:</strong> {m.tip}
                  </p>
                )}
                {m.hint && (
                  <button
                    onClick={() => setRoleplayInput(m.hint!)}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7C3AED] hover:underline"
                  >
                    <Sparkles className="w-3 h-3" /> Use Taiwanese Hint: 「{m.hint}」
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-[#F1F3F5]">
            <input
              value={roleplayInput}
              onChange={(e) => setRoleplayInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendRoleplay()}
              placeholder="Reply in Taiwanese Traditional Chinese..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
            <button
              onClick={() => handleSendRoleplay()}
              disabled={roleplayLoading}
              className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" /> {roleplayLoading ? '...' : 'Send'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
