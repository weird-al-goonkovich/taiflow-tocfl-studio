import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BookOpen,
  Download,
  FileText,
  Flame,
  Mic,
  Sparkles,
} from 'lucide-react';
import type { AppSettings, NavSection, UserDailyStat } from '../types';

interface DashboardHomeProps {
  username: string;
  currentLevel: string;
  settings: AppSettings;
  dailyStats: UserDailyStat[];
  stats: {
    wordsMastered: number;
    levelTargetTotal: number;
    readinessPct: number;
    stemMastered: number;
    grammarMastered: number;
    zhuyinMastered: number;
    dueSrsCount: number;
    streakDays: number;
    studyHours: number;
    savedSheetsCount: number;
    offlineDictCount: number;
    totalXp: number;
  };
  onNavigate: (section: NavSection) => void;
  onExportBackup: () => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  username,
  currentLevel,
  dailyStats,
  stats,
  onNavigate,
  onExportBackup,
}) => {
  const [timeframe, setTimeframe] = useState<'30d' | '7d'>('7d');

  // Build real date-indexed series starting strictly from 0 (ZERO mock data!)
  const chartData = useMemo(() => {
    const days = timeframe === '30d' ? 14 : 7;
    const byDate = new Map(dailyStats.map((d) => [d.dateISO, d]));
    const out: { day: string; vocabReading: number; grammarSpeaking: number; words: number; mins: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const row = byDate.get(iso);
      out.push({
        day: label,
        vocabReading: (row?.wordsLearned || 0) + (row?.readingPassed || 0) * 5 + (row?.zhuyinPracticed || 0),
        grammarSpeaking: (row?.grammarStudied || 0) * 3 + (row?.speakingMinutes || 0) + (row?.writingSheets || 0) * 2,
        words: row?.wordsLearned || 0,
        mins: Math.round((row?.studySeconds || 0) / 60),
      });
    }
    return out;
  }, [dailyStats, timeframe]);

  const hasAnyActivity = dailyStats.length > 0 || stats.totalXp > 0;

  return (
    <div className="space-y-5">
      {/* Row 1: 2-Column Bento Split (100% Real Per-User Stats — Starts at 0) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Card: Primary KPI Summary */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                {username} · TOCFL {currentLevel} Readiness
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F3F0FF] text-[#6C5CE7]">
                Level {currentLevel} · {stats.readinessPct}%
              </span>
            </div>
            <div className="flex items-baseline gap-3">
              <h2 className="text-4xl font-extrabold tracking-tight text-[#111827]">
                {stats.wordsMastered} 字
              </h2>
              <span className="text-sm font-medium text-[#6B7280]">
                Mastered ({stats.readinessPct}% of {currentLevel} goal · {stats.levelTargetTotal} words in {currentLevel})
              </span>
            </div>

            {/* Real Level Progress Bar */}
            <div className="mt-3 h-2 w-full rounded-full bg-[#F3F4F8] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#10B981] transition-all duration-500"
                style={{ width: `${Math.min(100, stats.readinessPct)}%` }}
              />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3 pt-5 border-t border-[#F1F3F5]">
            <div
              onClick={() => onNavigate('zhuyin')}
              className="p-3 rounded-xl bg-[#F3F0FF] cursor-pointer hover:bg-[#EAE3FF] transition"
            >
              <p className="text-[11px] font-medium text-[#6C5CE7]">Zhuyin Mastery</p>
              <p className="text-base font-bold text-[#171821] mt-0.5">{stats.zhuyinMastered} / 37</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">STEM Mastered</p>
              <p className="text-base font-bold text-[#6C5CE7] mt-0.5">{stats.stemMastered}</p>
            </div>
            <div
              onClick={() => onNavigate('dictionary')}
              className="p-3 rounded-xl bg-[#F8F9FB] cursor-pointer hover:bg-[#F3F0FF] transition"
            >
              <p className="text-[11px] font-medium text-[#6B7280]">Due SRS Reviews</p>
              <p className="text-base font-bold text-[#171821] mt-0.5">{stats.dueSrsCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">Speaking Streak</p>
              <p className="text-base font-bold text-[#111827] mt-0.5 flex items-center gap-1">
                <Flame className="w-4 h-4 text-amber-500" /> {stats.streakDays} days
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">Grammar Mastered</p>
              <p className="text-base font-bold text-[#111827] mt-0.5">{stats.grammarMastered}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#ECFDF5]">
              <p className="text-[11px] font-medium text-[#059669]">A4 Hanzi Sheets</p>
              <p className="text-base font-bold text-[#111827] mt-0.5">{stats.savedSheetsCount} saved</p>
            </div>
          </div>
        </div>

        {/* Right Column: 2 Stacked Pastel Sparkline Cards (Starts at 0) */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          {/* Top Card: Soft Lavender */}
          <div className="flex-1 bg-[#F3F0FF] rounded-2xl border border-[#E6DFFF] p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-3xl font-extrabold text-[#171821] tracking-tight">
                {stats.wordsMastered} Words
              </div>
              <p className="text-xs font-medium text-[#6C5CE7] mt-1">Learned · month</p>
              <button
                onClick={() => onNavigate('dictionary')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#171821] hover:text-[#6C5CE7] transition"
              >
                Open Dictionary &amp; SRS <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-36 h-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="lavGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="words"
                    stroke="#7C3AED"
                    strokeWidth={2.5}
                    fill="url(#lavGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bottom Card: Soft Mint */}
          <div className="flex-1 bg-[#ECFDF5] rounded-2xl border border-[#D1FAE5] p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-3xl font-extrabold text-[#171821] tracking-tight">
                {stats.studyHours.toFixed(1)} hrs
              </div>
              <p className="text-xs font-medium text-[#059669] mt-1">Speaking &amp; Writing · month</p>
              <button
                onClick={() => onNavigate('zhuyin')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#171821] hover:text-[#059669] transition"
              >
                Read Zhuyin Guide <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-36 h-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="mintGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="mins"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#mintGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Full-Width Study Analytics Card (Real User Data) */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-[#111827]">Study Analytics</h3>
            <p className="text-xs text-[#6B7280]">
              {hasAnyActivity
                ? `Real daily study activity recorded for ${username}`
                : 'Start your first Zhuyin, Vocab, or Reading session to plot your progress'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as '30d' | '7d')}
              className="text-xs font-medium bg-[#F8F9FB] border border-[#EAECEF] rounded-xl px-3 py-2 text-[#111827]"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 14 days</option>
            </select>
            <button
              onClick={onExportBackup}
              title="Download Personal Login & Progress File (.json)"
              className="p-2 rounded-xl border border-[#EAECEF] bg-white hover:bg-[#F3F4F8] text-[#111827] transition"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F3F5" vertical={false} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#171821',
                  border: 'none',
                  borderRadius: '12px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="vocabReading"
                name="Zhuyin, Vocab & Reading"
                stroke="#7C3AED"
                strokeWidth={3}
                dot={{ r: 3, fill: '#7C3AED', strokeWidth: 0 }}
              />
              <Line
                type="monotone"
                dataKey="grammarSpeaking"
                name="Grammar, Speaking & Writing"
                stroke="#10B981"
                strokeWidth={3}
                dot={{ r: 3, fill: '#10B981', strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick Start Bento Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('zhuyin')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#7C3AED]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center mb-3 font-extrabold text-lg">
            ㄅ
          </div>
          <h4 className="font-bold text-sm text-[#111827]">How to Read Zhuyin</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            37 symbols, vertical reading, syllable blender &amp; offline MOE audio.
          </p>
        </button>

        <button
          onClick={() => onNavigate('hanzi-pdf')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#7C3AED]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#F3F0FF] text-[#7C3AED] flex items-center justify-center mb-3">
            <FileText className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-[#111827]">A4 24×20 Hanzi PDF</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            Browse 4,000+ TOCFL words &amp; export phrase-per-row Tianzige sheets.
          </p>
        </button>

        <button
          onClick={() => onNavigate('analyzer')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#10B981]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center mb-3">
            <Sparkles className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-[#111827]">Offline Text Analyzer</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            Grade any Taiwanese text by TOCFL A1–C2 level &amp; send words to PDF.
          </p>
        </button>

        <button
          onClick={() => onNavigate('speaking')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#7C3AED]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#171821] text-white flex items-center justify-center mb-3">
            <Mic className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-[#111827]">Taiwan Speaking Coach</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            Daily Taiwan &amp; Semiconductor Lab dialogues with shadowing audio.
          </p>
        </button>
      </div>
    </div>
  );
};
