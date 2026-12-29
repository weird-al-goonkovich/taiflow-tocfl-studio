import React, { useState } from 'react';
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
  TrendingUp,
} from 'lucide-react';
import type { AppSettings, NavSection } from '../types';

interface DashboardHomeProps {
  settings: AppSettings;
  stats: {
    vocabTotal: number;
    stemTotal: number;
    srsTotal: number;
    dueSrsCount: number;
    cachedItemsCount: number;
    savedSheetsCount: number;
    totalXp: number;
  };
  onNavigate: (section: NavSection) => void;
  onExportBackup: () => void;
}

const SPARK_WORDS = [
  { d: 'W1', v: 22 },
  { d: 'W2', v: 35 },
  { d: 'W3', v: 31 },
  { d: 'W4', v: 48 },
  { d: 'W5', v: 44 },
  { d: 'W6', v: 62 },
  { d: 'W7', v: 74 },
];

const SPARK_HOURS = [
  { d: 'W1', v: 1.8 },
  { d: 'W2', v: 2.6 },
  { d: 'W3', v: 2.3 },
  { d: 'W4', v: 3.9 },
  { d: 'W5', v: 4.4 },
  { d: 'W6', v: 5.2 },
  { d: 'W7', v: 6.5 },
];

const ANALYTICS_30D = [
  { day: 'Dec 1', vocabReading: 42, grammarSpeaking: 28 },
  { day: 'Dec 5', vocabReading: 56, grammarSpeaking: 34 },
  { day: 'Dec 10', vocabReading: 51, grammarSpeaking: 45 },
  { day: 'Dec 15', vocabReading: 72, grammarSpeaking: 52 },
  { day: 'Dec 20', vocabReading: 68, grammarSpeaking: 61 },
  { day: 'Dec 25', vocabReading: 86, grammarSpeaking: 68 },
  { day: 'Dec 29', vocabReading: 94, grammarSpeaking: 79 },
];

const ANALYTICS_7D = [
  { day: 'Mon', vocabReading: 64, grammarSpeaking: 48 },
  { day: 'Tue', vocabReading: 72, grammarSpeaking: 55 },
  { day: 'Wed', vocabReading: 68, grammarSpeaking: 60 },
  { day: 'Thu', vocabReading: 81, grammarSpeaking: 66 },
  { day: 'Fri', vocabReading: 88, grammarSpeaking: 71 },
  { day: 'Sat', vocabReading: 91, grammarSpeaking: 76 },
  { day: 'Sun', vocabReading: 94, grammarSpeaking: 79 },
];

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  settings,
  stats,
  onNavigate,
  onExportBackup,
}) => {
  const [timeframe, setTimeframe] = useState<'30d' | '7d'>('30d');
  const chartData = timeframe === '30d' ? ANALYTICS_30D : ANALYTICS_7D;
  const readinessPct = Math.min(98.6, 68.4 + stats.srsTotal * 0.8).toFixed(1);

  return (
    <div className="space-y-5">
      {/* Row 1: 2-Column Bento Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Card: Primary KPI Summary */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                TOCFL {settings.targetBand} · Taiwan STEM Readiness
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669]">
                <TrendingUp className="w-3.5 h-3.5" /> +6.2% this week
              </span>
            </div>
            <div className="flex items-baseline gap-3">
              <h2 className="text-4xl font-extrabold tracking-tight text-[#111827]">{readinessPct}%</h2>
              <span className="text-sm font-medium text-[#6B7280]">
                ({stats.vocabTotal} curated zh-TW entries · {stats.srsTotal} in SRS)
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3 pt-5 border-t border-[#F1F3F5]">
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">Target TOCFL Band</p>
              <p className="text-base font-bold text-[#111827] mt-0.5">
                {settings.targetBand} {settings.stemFocus ? '+ STEM' : ''}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">STEM Vocab Indexed</p>
              <p className="text-base font-bold text-[#6C5CE7] mt-0.5">{stats.stemTotal} terms</p>
            </div>
            <div
              onClick={() => onNavigate('dictionary')}
              className="p-3 rounded-xl bg-[#F3F0FF] cursor-pointer hover:bg-[#EAE3FF] transition"
            >
              <p className="text-[11px] font-medium text-[#6C5CE7]">Due SRS Reviews</p>
              <p className="text-base font-bold text-[#171821] mt-0.5">{stats.dueSrsCount} cards</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">Speaking Streak</p>
              <p className="text-base font-bold text-[#111827] mt-0.5 flex items-center gap-1">
                <Flame className="w-4 h-4 text-amber-500" /> 14 days
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F9FB]">
              <p className="text-[11px] font-medium text-[#6B7280]">A4 Hanzi Sheets</p>
              <p className="text-base font-bold text-[#111827] mt-0.5">{stats.savedSheetsCount} saved</p>
            </div>
            <div className="p-3 rounded-xl bg-[#ECFDF5]">
              <p className="text-[11px] font-medium text-[#059669]">Offline Cached</p>
              <p className="text-base font-bold text-[#111827] mt-0.5">{stats.cachedItemsCount} items</p>
            </div>
          </div>
        </div>

        {/* Right Column: 2 Stacked Pastel Sparkline Cards */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          {/* Top Card: Soft Lavender */}
          <div className="flex-1 bg-[#F3F0FF] rounded-2xl border border-[#E6DFFF] p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-3xl font-extrabold text-[#171821] tracking-tight">
                {142 + stats.srsTotal} Words
              </div>
              <p className="text-xs font-medium text-[#6C5CE7] mt-1">Learned · month ⌄</p>
              <button
                onClick={() => onNavigate('dictionary')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#171821] hover:text-[#6C5CE7] transition"
              >
                Open SRS Vault <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-36 h-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={SPARK_WORDS}>
                  <defs>
                    <linearGradient id="lavGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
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
              <div className="text-3xl font-extrabold text-[#171821] tracking-tight">6.5 hrs</div>
              <p className="text-xs font-medium text-[#059669] mt-1">Speaking &amp; Writing · month ⌄</p>
              <button
                onClick={() => onNavigate('hanzi-pdf')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#171821] hover:text-[#059669] transition"
              >
                A4 Hanzi Studio <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-36 h-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={SPARK_HOURS}>
                  <defs>
                    <linearGradient id="mintGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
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

      {/* Row 2: Full-Width Study Analytics Card */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-lg font-bold text-[#111827]">Study Analytics</h3>
            <p className="text-xs text-[#6B7280]">
              Daily Taiwanese Mandarin mastery across TOCFL Reading, Vocab, Grammar &amp; Speaking
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as '30d' | '7d')}
              className="text-xs font-medium bg-[#F8F9FB] border border-[#EAECEF] rounded-xl px-3 py-2 text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            >
              <option value="30d">Last 30 days</option>
              <option value="7d">Last 7 days</option>
            </select>
            <button
              onClick={onExportBackup}
              title="Export Workspace Backup (.json)"
              className="p-2 rounded-xl border border-[#EAECEF] bg-white hover:bg-[#F3F4F8] text-[#111827] transition"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Legend with Bold KPIs + Colored Delta Badges */}
        <div className="flex flex-wrap items-center gap-6 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 rounded-full bg-[#7C3AED]" />
            <div>
              <span className="text-xs text-[#6B7280] block">Vocab &amp; Reading</span>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-[#111827]">94 pts</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F3F0FF] text-[#7C3AED]">
                  +12% ▲
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 rounded-full bg-[#10B981]" />
            <div>
              <span className="text-xs text-[#6B7280] block">Grammar &amp; Speaking</span>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-[#111827]">79 pts</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669]">
                  +8.4% ▲
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Smooth Dual-Line Recharts Spline Chart */}
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F3F5" vertical={false} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#171821',
                  border: 'none',
                  borderRadius: '12px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px rgba(23,24,33,0.25)',
                }}
                itemStyle={{ color: '#FFFFFF' }}
                labelStyle={{ color: '#A78BFA', fontWeight: 600, marginBottom: '4px' }}
              />
              <Line
                type="monotone"
                dataKey="vocabReading"
                name="Vocab & Reading"
                stroke="#7C3AED"
                strokeWidth={3}
                dot={{ r: 3, fill: '#7C3AED', strokeWidth: 0 }}
                activeDot={{ r: 6, fill: '#7C3AED', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="grammarSpeaking"
                name="Grammar & Speaking"
                stroke="#10B981"
                strokeWidth={3}
                dot={{ r: 3, fill: '#10B981', strokeWidth: 0 }}
                activeDot={{ r: 6, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick Launch Bento Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => onNavigate('hanzi-pdf')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#7C3AED]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#F3F0FF] text-[#7C3AED] flex items-center justify-center mb-3 group-hover:bg-[#7C3AED] group-hover:text-white transition">
            <FileText className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-[#111827]">A4 24×20 Hanzi PDF Studio</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            Precision Tianzige (田字格) sheets with Pinyin strip &amp; single-side meaning column.
          </p>
        </button>

        <button
          onClick={() => onNavigate('reading')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#10B981]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center mb-3 group-hover:bg-[#10B981] group-hover:text-white transition">
            <BookOpen className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-[#111827]">TOCFL A1–C2 Reading Lab</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            Tap any character for instant zh-TW popup, Timed Exam Mode &amp; Semiconductor essays.
          </p>
        </button>

        <button
          onClick={() => onNavigate('speaking')}
          className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#7C3AED]/50 hover:shadow-md transition group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#171821] text-white flex items-center justify-center mb-3 group-hover:bg-[#7C3AED] transition">
            <Mic className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-[#111827]">Taiwan Speaking &amp; Lab Coach</h4>
          <p className="text-xs text-[#6B7280] mt-1">
            7-Eleven 載具, Boba orders, Wafer yield meetings, shadowing &amp; zh-TW voice scoring.
          </p>
        </button>
      </div>
    </div>
  );
};
