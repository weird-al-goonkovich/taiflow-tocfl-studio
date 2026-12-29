import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  Bell,
  BookMarked,
  BookOpen,
  ChevronDown,
  Cpu,
  Download,
  FileSearch,
  FileText,
  Globe,
  Home,
  LogOut,
  Menu,
  Mic,
  MoreHorizontal,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  db,
  DEFAULT_SETTINGS,
  ensureSeeded,
  recordUserDailyStat,
  setActiveUserIdForDb,
} from './db/db';
import {
  exportUserLoginFile,
  getSavedActiveUserId,
  resetUserProgressToZero,
  signOutAccount,
} from './lib/auth';
import type {
  AppSettings,
  CharEntry,
  GrammarItem,
  NavSection,
  RubyMode,
  TocflBand,
  UserAccount,
} from './types';
import { TOCFL_BANDS } from './data/grammarData';
import { LoginScreen } from './components/LoginScreen';
import { DashboardHome } from './components/DashboardHome';
import { ZhuyinStudyGuide } from './components/ZhuyinStudyGuide';
import { DictionarySrsModule } from './components/DictionarySrsModule';
import { TextAnalyzerModule } from './components/TextAnalyzerModule';
import { GrammarModule } from './components/GrammarModule';
import { SentenceStudioModule } from './components/SentenceStudioModule';
import { GrammarFixerModule } from './components/GrammarFixerModule';
import { ReadingLabModule } from './components/ReadingLabModule';
import { SpeakingCoachModule } from './components/SpeakingCoachModule';
import { HanziPdfStudio } from './components/HanziPdfStudio';
import { StemHubModule } from './components/StemHubModule';
import { SettingsSyncModule } from './components/SettingsSyncModule';
import { processOfflineQueue } from './utils/ai';
import {
  hydrateOfflineDictInBackground,
  lookupWordOffline,
  type OfflineDictStatus,
} from './db/offlineDictService';
import { DisplayContext } from './context/DisplayContext';
import { HanziText } from './components/HanziText';
import { WordLookupPopover } from './components/WordLookupPopover';

const NEXT_BAND: Record<TocflBand, TocflBand> = {
  'Novice 1': 'Novice 2',
  'Novice 2': 'A1',
  A1: 'A2',
  A2: 'B1',
  B1: 'B2',
  B2: 'C1',
  C1: 'C2',
  C2: 'C2',
};

export function App() {
  const [seeded, setSeeded] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bandMenuOpen, setBandMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Cross-module bridges
  const [practicePattern, setPracticePattern] = useState<GrammarItem | null>(null);
  const [fixerSeedText, setFixerSeedText] = useState<string>('');
  const [injectedPdfChars, setInjectedPdfChars] = useState<string>('');
  const [activeLookupWord, setActiveLookupWord] = useState<string | null>(null);
  const [dictStatus, setDictStatus] = useState<OfflineDictStatus>({
    ready: false,
    loading: true,
    count: 0,
    progressPct: 0,
  });

  const isElectron = Boolean(window.electronAPI?.isElectron);

  // Boot: Seed reference DB + restore active user session (if remembered)
  useEffect(() => {
    ensureSeeded().then(async () => {
      setSeeded(true);
      hydrateOfflineDictInBackground((st) => setDictStatus(st));
      const savedId = getSavedActiveUserId();
      if (savedId) {
        const user = await db.users.get(savedId);
        if (user) {
          setCurrentUser(user);
          setActiveUserIdForDb(user.id);
        }
      }
      setAuthChecked(true);
    });
  }, []);

  // Track real active study time (30s heartbeat) for logged-in user
  useEffect(() => {
    if (!currentUser) return;
    setActiveUserIdForDb(currentUser.id);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        recordUserDailyStat(currentUser.id, { studySeconds: 30 }).catch(() => {});
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [currentUser]);

  const uid = currentUser?.id || '';

  // Shared reference datasets
  const vocab = useLiveQuery(() => db.vocab.toArray(), []) || [];
  const chars = useLiveQuery(() => db.chars.toArray(), []) || [];
  const grammar = useLiveQuery(() => db.grammar.toArray(), []) || [];
  const readings = useLiveQuery(() => db.readings.toArray(), []) || [];
  const conversations = useLiveQuery(() => db.conversations.toArray(), []) || [];
  const offlineQueue = useLiveQuery(() => db.offlineQueue.toArray(), []) || [];

  // Strictly user-scoped progress & settings (ZERO cross-user bleed!)
  const settings =
    useLiveQuery(() => (uid ? db.settings.get(`settings:${uid}`) : undefined), [uid]) || {
      ...DEFAULT_SETTINGS,
      id: uid ? `settings:${uid}` : 'default',
      targetBand: currentUser?.currentLevel || 'A1',
    };
  const srsCards =
    useLiveQuery(() => (uid ? db.srsCards.where('userId').equals(uid).toArray() : []), [uid]) || [];
  const activities =
    useLiveQuery(
      () =>
        uid
          ? db.activities
              .where('userId')
              .equals(uid)
              .reverse()
              .sortBy('timestamp')
              .then((arr) => arr.reverse().slice(0, 12))
          : [],
      [uid]
    ) || [];
  const savedSheets =
    useLiveQuery(() => (uid ? db.hanziSheets.where('userId').equals(uid).toArray() : []), [uid]) || [];
  const userVocabProgress =
    useLiveQuery(() => (uid ? db.userVocabProgress.where('userId').equals(uid).toArray() : []), [uid]) || [];
  const userGrammarProgress =
    useLiveQuery(() => (uid ? db.userGrammarProgress.where('userId').equals(uid).toArray() : []), [uid]) || [];
  const userZhuyinProgress =
    useLiveQuery(() => (uid ? db.userZhuyinProgress.where('userId').equals(uid).toArray() : []), [uid]) || [];
  const userDailyStats =
    useLiveQuery(() => (uid ? db.userDailyStats.where('userId').equals(uid).toArray() : []), [uid]) || [];

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      processOfflineQueue(settings).catch(() => {});
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [settings]);

  const charMap = useMemo(() => {
    const map: Record<string, CharEntry> = {};
    for (const c of chars) map[c.char] = c;
    return map;
  }, [chars]);

  const pendingQueueCount = useMemo(
    () => offlineQueue.filter((q) => q.status === 'pending').length,
    [offlineQueue]
  );

  const dueSrsCount = useMemo(
    () => srsCards.filter((c) => c.dueAt <= Date.now()).length,
    [srsCards]
  );

  const zhuyinMastered = useMemo(
    () => userZhuyinProgress.filter((z) => z.mastered).length,
    [userZhuyinProgress]
  );

  const grammarMastered = useMemo(
    () => userGrammarProgress.filter((g) => g.mastered).length,
    [userGrammarProgress]
  );

  const wordsMastered = useMemo(() => userVocabProgress.length, [userVocabProgress]);

  const stemMastered = useMemo(
    () =>
      userVocabProgress.filter(
        (v) => v.domain === 'Semiconductor' || v.domain === 'Physics' || v.domain === 'Math'
      ).length,
    [userVocabProgress]
  );

  const studyHours = useMemo(() => {
    const secs = userDailyStats.reduce((sum, d) => sum + (d.studySeconds || 0), 0);
    return secs / 3600;
  }, [userDailyStats]);

  const streakDays = useMemo(() => {
    if (userDailyStats.length === 0) return 0;
    const dates = new Set(userDailyStats.filter((d) => d.studySeconds > 0).map((d) => d.dateISO));
    let streak = 0;
    for (let i = 0; i < 365; i++) {
      const iso = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      if (dates.has(iso)) streak++;
      else if (i > 0) break;
    }
    return streak;
  }, [userDailyStats]);

  const activeBand: TocflBand = settings.targetBand || currentUser?.currentLevel || 'A1';

  const levelTargetTotal = useMemo(() => {
    const count =
      activeBand === 'A1'
        ? vocab.filter((v) => v.level === 'A1' || v.level === 'Novice 1' || v.level === 'Novice 2').length
        : vocab.filter((v) => v.level === activeBand).length;
    return Math.max(1, count);
  }, [vocab, activeBand]);

  // Dynamic real Level Readiness % (starts strictly at 0%!)
  const readinessPct = useMemo(() => {
    const bandWords =
      activeBand === 'A1'
        ? userVocabProgress.filter((v) => v.level === 'A1' || v.level === 'Novice 1' || v.level === 'Novice 2').length
        : userVocabProgress.filter((v) => v.level === activeBand).length;
    const vocabWeight = Math.min(1, bandWords / Math.max(1, Math.min(levelTargetTotal, 80)));
    const zhuyinWeight = activeBand === 'A1' ? Math.min(1, zhuyinMastered / 37) : 1;
    const grammarWeight = Math.min(1, grammarMastered / 20);
    const combined =
      activeBand === 'A1'
        ? vocabWeight * 0.45 + zhuyinWeight * 0.35 + grammarWeight * 0.2
        : vocabWeight * 0.65 + grammarWeight * 0.35;
    return Math.round(combined * 100);
  }, [userVocabProgress, activeBand, levelTargetTotal, zhuyinMastered, grammarMastered]);

  const totalXp = useMemo(
    () => activities.reduce((acc, a) => acc + (a.xp || 0), 0),
    [activities]
  );

  const updateSettings = async (patch: Partial<AppSettings>) => {
    if (!uid) return;
    const next = { ...settings, ...patch, id: `settings:${uid}` };
    await db.settings.put(next);
    if (patch.targetBand && currentUser) {
      await db.users.update(currentUser.id, { currentLevel: patch.targetBand });
      setCurrentUser({ ...currentUser, currentLevel: patch.targetBand });
    }
  };

  const showPinyin = settings.rubyMode === 'pinyin' || settings.rubyMode === 'both';
  const showZhuyin = settings.rubyMode === 'zhuyin' || settings.rubyMode === 'both';

  const toggleIndependentRuby = (which: 'pinyin' | 'zhuyin') => {
    const nextPy = which === 'pinyin' ? !showPinyin : showPinyin;
    const nextZy = which === 'zhuyin' ? !showZhuyin : showZhuyin;
    const nextMode: RubyMode =
      nextPy && nextZy ? 'both' : nextPy ? 'pinyin' : nextZy ? 'zhuyin' : 'none';
    updateSettings({ rubyMode: nextMode });
  };

  const activeLookupHit = useMemo(
    () => (activeLookupWord ? lookupWordOffline(activeLookupWord, vocab) : null),
    [activeLookupWord, vocab, dictStatus.count]
  );

  const handleAddCharsToPdf = (newChars: string) => {
    setInjectedPdfChars(newChars);
    setSection('hanzi-pdf');
  };

  const handleDownloadLoginFile = async () => {
    if (!currentUser) return;
    const { fileName, json } = await exportUserLoginFile(currentUser.id);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    setProfileMenuOpen(false);
  };

  const handleResetProgress = async () => {
    if (!currentUser) return;
    if (!window.confirm(`Reset all progress for "${currentUser.username}" back to Level A1 · 0%?`)) return;
    await resetUserProgressToZero(currentUser.id);
    setCurrentUser({ ...currentUser, currentLevel: 'A1', targetLevel: 'A1' });
    setProfileMenuOpen(false);
  };

  const handleLogOut = () => {
    signOutAccount();
    setActiveUserIdForDb('');
    setCurrentUser(null);
    setProfileMenuOpen(false);
    setSection('dashboard');
  };

  if (!seeded || !authChecked) {
    return (
      <div className="h-screen w-screen bg-[#F3F4F8] flex flex-col items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-[#7C3AED] text-white flex items-center justify-center text-3xl font-bold shadow-lg">
          台
        </div>
        <p className="text-sm font-semibold text-[#171821]">Initializing TaiFlow (台流中文) Offline Vault...</p>
      </div>
    );
  }

  // HARD AUTH GATE: Never bypass login with a fake demo user
  if (!currentUser) {
    return (
      <LoginScreen
        onAuthenticated={(user) => {
          setActiveUserIdForDb(user.id);
          setCurrentUser(user);
          setSection('dashboard');
        }}
      />
    );
  }

  const railItems: {
    id: NavSection;
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
    glyph?: string;
  }[] = [
    { id: 'dashboard', label: 'Home Dashboard', icon: Home },
    { id: 'zhuyin', label: 'Read Zhuyin (學讀注音)', glyph: 'ㄅ' },
    { id: 'dictionary', label: 'Dictionary & SRS Vault', icon: BookMarked },
    { id: 'analyzer', label: 'Offline Text Analyzer', icon: FileSearch },
    { id: 'grammar', label: 'Grammar & Sentence Studio', icon: PenTool },
    { id: 'reading', label: 'TOCFL Reading Lab', icon: BookOpen },
    { id: 'speaking', label: 'Taiwan Speaking Coach', icon: Mic },
    { id: 'hanzi-pdf', label: 'A4 Hanzi PDF Studio', icon: FileText },
    { id: 'stem', label: 'STEM Hub', icon: Cpu },
  ];

  const subNavItems: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Overview', icon: Home },
    { id: 'zhuyin', label: 'Read Zhuyin (學讀注音)', icon: Sparkles },
    { id: 'dictionary', label: 'Dictionary & SRS', icon: BookMarked },
    { id: 'analyzer', label: 'Text Analyzer', icon: FileSearch },
    { id: 'grammar', label: 'Grammar Explorer', icon: BookOpen },
    { id: 'sentence', label: 'Sentence Maker', icon: Wand2 },
    { id: 'fixer', label: 'Grammar Fixer', icon: Sparkles },
    { id: 'reading', label: 'Reading Exams', icon: Activity },
    { id: 'speaking', label: 'Conversations', icon: Mic },
    { id: 'hanzi-pdf', label: 'Hanzi PDF Sheets', icon: FileText },
  ];

  const connectivityDot = settings.useOllama
    ? 'bg-indigo-500'
    : isOnline
    ? 'bg-[#10B981]'
    : 'bg-amber-500';

  const connectivityLabel = `${
    settings.useOllama
      ? 'Local Ollama LLM Active'
      : isOnline
      ? 'Online (Wi-Fi Connected)'
      : 'Offline Mode (100% Local)'
  } · ${
    dictStatus.count > 0
      ? `Offline Dict Ready (${Math.round(dictStatus.count / 1000)}k words)`
      : 'Loading Offline Dict...'
  }`;

  return (
    <DisplayContext.Provider
      value={{
        showPinyin,
        showZhuyin,
        showToneColors: settings.toneColors,
        ttsRate: settings.ttsRate,
        openWordLookup: (w) => setActiveLookupWord(w),
        activeLookupWord,
        activeLookupHit,
        closeWordLookup: () => setActiveLookupWord(null),
        addCharsToPdf: handleAddCharsToPdf,
      }}
    >
      <div className="h-screen w-screen overflow-hidden bg-[#F3F4F8] flex flex-col md:flex-row no-print">
        {/* ZONE 1: Far-Left Narrow Dark Icon Rail (64px) */}
        <aside
          className={`hidden md:flex flex-col items-center justify-between w-[64px] shrink-0 bg-[#171821] text-slate-400 pb-5 select-none ${
            isElectron ? 'pt-10 electron-drag' : 'pt-5'
          }`}
        >
          <div className="flex flex-col items-center gap-4 electron-no-drag">
            <button
              onClick={() => setSection('dashboard')}
              title="TaiFlow (台流中文)"
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#6C5CE7] text-white flex items-center justify-center shadow-lg font-bold text-xl relative"
            >
              台
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#171821]" />
            </button>

            <nav className="flex flex-col items-center gap-1.5 mt-1">
              {railItems.map((item) => {
                const Icon = item.icon;
                const active =
                  section === item.id ||
                  (item.id === 'grammar' && (section === 'sentence' || section === 'fixer'));
                return (
                  <button
                    key={item.id}
                    onClick={() => setSection(item.id)}
                    title={item.label}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition relative ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {active && <span className="absolute -left-3 w-1 h-5 rounded-r-full bg-[#7C3AED]" />}
                    {item.glyph ? (
                      <span className="text-base font-extrabold">{item.glyph}</span>
                    ) : Icon ? (
                      <Icon className="w-5 h-5" />
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col items-center gap-2 electron-no-drag">
            <button
              onClick={() => setSection('settings')}
              title="Offline Sync & Settings"
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
                section === 'settings'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </aside>

        {/* ZONE 2: Secondary White Navigation Sidebar (220px) */}
        <aside className="hidden lg:flex flex-col justify-between w-[220px] shrink-0 bg-white border-r border-[#EAECEF] px-4 py-5 overflow-y-auto">
          <div className="space-y-4">
            <div className="relative">
              <button
                onClick={() => setBandMenuOpen(!bandMenuOpen)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-[#F3F4F8] transition"
              >
                <div className="text-left">
                  <div className="text-sm font-extrabold text-[#111827] tracking-tight">
                    TaiFlow Studio
                  </div>
                  <div className="text-[11px] font-semibold text-[#7C3AED]">
                    Level {activeBand} {settings.stemFocus ? '· STEM' : ''}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-[#6B7280]" />
              </button>

              {bandMenuOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-2xl border border-[#EAECEF] shadow-float p-2 z-30 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-[#6B7280] px-2 pt-1">
                    Active TOCFL Level
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {TOCFL_BANDS.map((b) => (
                      <button
                        key={b}
                        onClick={() => {
                          updateSettings({ targetBand: b });
                          setBandMenuOpen(false);
                        }}
                        className={`py-1 rounded-lg text-xs font-bold ${
                          activeBand === b
                            ? 'bg-[#171821] text-white'
                            : 'bg-[#F3F4F8] text-[#374151]'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.stemFocus}
                      onChange={(e) => updateSettings({ stemFocus: e.target.checked })}
                    />
                    STEM Track Focus
                  </label>
                </div>
              )}
            </div>

            <nav className="space-y-0.5">
              {subNavItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setSection(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                      active
                        ? 'bg-[#F3F0FF] text-[#6C5CE7]'
                        : 'text-[#6B7280] hover:bg-[#F8F9FB] hover:text-[#111827]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => setSection('hanzi-pdf')}
                className="w-full py-2.5 px-3 rounded-xl bg-[#171821] hover:bg-[#2A2C3B] text-white text-xs font-semibold transition shadow-sm"
              >
                New Hanzi PDF
              </button>
              <button
                onClick={handleDownloadLoginFile}
                className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-[#F8F9FB] border border-gray-200 text-[#111827] text-xs font-semibold transition"
              >
                Save Login File (.json)
              </button>
            </div>
          </div>

          <div className="mt-5 rounded-2xl p-4 text-white relative overflow-hidden bg-gradient-to-br from-[#6C5CE7] via-[#7C3AED] to-[#C026D3]">
            <div className="relative z-10 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                Start Here · Taiwan Bopomofo
              </span>
              <div className="mt-1">
                <HanziText text="注音符號" surface="accent" size="lg" interactive />
              </div>
              <p className="text-[11px] text-white/85">37 symbols · {zhuyinMastered}/37 mastered</p>
              <button
                onClick={() => setSection('zhuyin')}
                className="mt-1 px-3.5 py-1.5 rounded-full bg-white text-[#6C5CE7] text-[11px] font-bold hover:bg-white/90 transition"
              >
                Practice Zhuyin
              </button>
            </div>
          </div>
        </aside>

        {/* MOBILE TOP BAR */}
        <header className="flex md:hidden items-center justify-between bg-[#171821] text-white px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#7C3AED] flex items-center justify-center font-bold">台</div>
            <span className="font-bold text-sm">TaiFlow · {currentUser.username}</span>
          </div>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-1.5 rounded-lg bg-white/10">
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#EAECEF] px-4 py-3 grid grid-cols-2 gap-2">
            {subNavItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold text-left ${
                  section === item.id ? 'bg-[#F3F0FF] text-[#7C3AED]' : 'bg-[#F8F9FB] text-[#374151]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* ZONE 3 + ZONE 4 */}
        <div className="flex-1 flex flex-col xl:flex-row min-w-0 overflow-y-auto xl:overflow-hidden">
          <main className="flex-1 min-w-0 xl:overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Top Utility Bar */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px] relative">
                <Search className="w-4 h-4 text-[#6B7280] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    if (e.target.value.trim() && section === 'dashboard') {
                      setSection('dictionary');
                    }
                  }}
                  placeholder="Search 4,000+ TOCFL A1–C2 & 123k offline dict..."
                  className="w-full pl-11 pr-4 py-2.5 rounded-2xl bg-white border border-[#EAECEF] shadow-card text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/25"
                />
              </div>

              <div className="flex items-center gap-1 bg-white border border-[#EAECEF] rounded-2xl p-1 shadow-card">
                <button
                  onClick={() => toggleIndependentRuby('pinyin')}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition ${
                    showPinyin ? 'bg-[#F3F0FF] text-[#7C3AED]' : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Pinyin
                </button>
                <button
                  onClick={() => toggleIndependentRuby('zhuyin')}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition ${
                    showZhuyin ? 'bg-[#F3F0FF] text-[#7C3AED]' : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  注音
                </button>
                <button
                  onClick={() => updateSettings({ toneColors: !settings.toneColors })}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition ${
                    settings.toneColors ? 'bg-[#ECFDF5] text-[#059669]' : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Tones
                </button>
              </div>

              <button
                onClick={() => setSection('settings')}
                title={connectivityLabel}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 h-10 rounded-2xl bg-white border border-[#EAECEF] shadow-card text-[11px] font-semibold text-[#374151] hover:border-[#7C3AED] transition"
              >
                <span className={`w-2 h-2 rounded-full ${connectivityDot}`} />
                <span>
                  {dictStatus.count > 0
                    ? `Offline Dict · ${Math.round(dictStatus.count / 1000)}k`
                    : 'Indexing...'}
                </span>
              </button>

              <button
                onClick={() => setSection('settings')}
                title={connectivityLabel}
                className="w-10 h-10 rounded-2xl bg-white border border-[#EAECEF] shadow-card flex items-center justify-center relative hover:border-[#7C3AED] transition"
              >
                <Globe className="w-4 h-4 text-[#111827]" />
                <span className={`w-2.5 h-2.5 rounded-full absolute top-1.5 right-1.5 border-2 border-white ${connectivityDot}`} />
              </button>

              <button
                onClick={() => setSection('settings')}
                title={`Offline AI Queue: ${pendingQueueCount} pending`}
                className="w-10 h-10 rounded-2xl bg-white border border-[#EAECEF] shadow-card flex items-center justify-center relative hover:border-[#7C3AED] transition"
              >
                <Bell className="w-4 h-4 text-[#111827]" />
                {pendingQueueCount > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED] absolute top-1.5 right-1.5 border-2 border-white" />
                )}
              </button>
            </div>

            {/* Active Module */}
            {section === 'dashboard' && (
              <DashboardHome
                username={currentUser.username}
                currentLevel={activeBand}
                settings={settings}
                dailyStats={userDailyStats}
                stats={{
                  wordsMastered,
                  levelTargetTotal,
                  readinessPct,
                  stemMastered,
                  grammarMastered,
                  zhuyinMastered,
                  dueSrsCount,
                  streakDays,
                  studyHours,
                  savedSheetsCount: savedSheets.length,
                  offlineDictCount: dictStatus.count,
                  totalXp,
                }}
                onNavigate={setSection}
                onExportBackup={handleDownloadLoginFile}
              />
            )}

            {section === 'zhuyin' && (
              <ZhuyinStudyGuide
                userId={currentUser.id}
                zhuyinProgress={userZhuyinProgress}
                charMap={charMap}
                ttsRate={settings.ttsRate}
              />
            )}

            {section === 'dictionary' && (
              <DictionarySrsModule
                userId={currentUser.id}
                vocab={vocab}
                grammar={grammar}
                userVocabProgress={userVocabProgress}
                srsCards={srsCards}
                settings={settings}
                globalSearch={globalSearch}
                onAddCharsToPdf={handleAddCharsToPdf}
              />
            )}

            {section === 'analyzer' && (
              <TextAnalyzerModule
                vocab={vocab}
                ttsRate={settings.ttsRate}
                onAddCharsToPdf={handleAddCharsToPdf}
              />
            )}

            {section === 'grammar' && (
              <GrammarModule
                grammar={grammar}
                settings={settings}
                onPracticePattern={(pat) => {
                  setPracticePattern(pat);
                  setSection('sentence');
                }}
              />
            )}

            {section === 'sentence' && (
              <SentenceStudioModule
                grammar={grammar}
                settings={settings}
                initialPattern={practicePattern}
                onSendToFixer={(text) => {
                  setFixerSeedText(text);
                  setSection('fixer');
                }}
              />
            )}

            {section === 'fixer' && (
              <GrammarFixerModule settings={settings} initialText={fixerSeedText} />
            )}

            {section === 'reading' && (
              <ReadingLabModule
                readings={readings}
                vocab={vocab}
                charMap={charMap}
                settings={settings}
                onAddCharsToPdf={handleAddCharsToPdf}
              />
            )}

            {section === 'speaking' && (
              <SpeakingCoachModule conversations={conversations} settings={settings} />
            )}

            {section === 'hanzi-pdf' && (
              <HanziPdfStudio
                charMap={charMap}
                vocab={vocab}
                userVocabProgress={userVocabProgress}
                srsCards={srsCards}
                settings={settings}
                injectedChars={injectedPdfChars}
                onConsumeInjected={() => setInjectedPdfChars('')}
              />
            )}

            {section === 'stem' && (
              <StemHubModule
                vocab={vocab}
                settings={settings}
                onAddCharsToPdf={handleAddCharsToPdf}
              />
            )}

            {section === 'settings' && (
              <SettingsSyncModule
                settings={settings}
                offlineQueue={offlineQueue}
                onSaveSettings={updateSettings}
              />
            )}
          </main>

          {/* ZONE 4: Right Inspector & Per-User Activity Panel (300px) */}
          <aside className="w-full xl:w-[300px] shrink-0 bg-white border-t xl:border-t-0 xl:border-l border-[#EAECEF] p-5 xl:overflow-y-auto space-y-6">
            {/* Real Logged-In User Profile Header */}
            <div className="flex items-center justify-between relative">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#6C5CE7] text-white flex items-center justify-center font-bold text-sm uppercase shadow-sm shrink-0">
                  {currentUser.username.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111827] truncate">{currentUser.username}</div>
                  <div className="text-[11px] font-medium text-[#6B7280]">
                    TOCFL Level {activeBand} · {readinessPct}%
                  </div>
                </div>
              </div>
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                title="Account Options"
                className="p-2 rounded-xl hover:bg-[#F3F4F8] text-[#6B7280]"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-2xl border border-[#EAECEF] shadow-float p-1.5 z-40 space-y-1 text-xs">
                  <button
                    onClick={handleDownloadLoginFile}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#F3F0FF] text-[#111827] font-semibold"
                  >
                    <Download className="w-3.5 h-3.5 text-[#7C3AED]" /> Download Login File (.json)
                  </button>
                  <button
                    onClick={handleLogOut}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#F8F9FB] text-[#111827] font-semibold"
                  >
                    <Users className="w-3.5 h-3.5 text-[#6B7280]" /> Switch Account
                  </button>
                  <button
                    onClick={handleResetProgress}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-amber-50 text-amber-700 font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset My Progress to 0
                  </button>
                  <button
                    onClick={handleLogOut}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Log Out
                  </button>
                </div>
              )}
            </div>

            {/* Featured Dark Card: "My Study Pass" (Real Per-User Stats — Starts at A1 · 0%) */}
            <div className="rounded-2xl bg-[#171821] text-white p-5 relative overflow-hidden shadow-float">
              <div
                className="absolute -right-10 -top-10 w-40 h-48 rounded-full pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(124,58,237,0.75) 0%, rgba(108,92,231,0.3) 45%, rgba(23,24,33,0) 75%)',
                }}
              />
              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    My Study Pass
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-[#A78BFA]">
                    {readinessPct}% · zh-TW
                  </span>
                </div>

                <div>
                  <div className="text-2xl font-extrabold tracking-tight">
                    {activeBand} → {NEXT_BAND[activeBand]}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Zhuyin {zhuyinMastered}/37 · Words {wordsMastered}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Daily Goal</span>
                    <span className="font-bold text-white">
                      {Math.min(settings.dailyGoalXp, totalXp)} / {settings.dailyGoalXp} XP
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#10B981]"
                      style={{
                        width: `${Math.min(100, Math.round((totalXp / Math.max(1, settings.dailyGoalXp)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {isElectron ? 'macOS Native App' : 'Offline-Ready PWA'}
                  </span>
                  <button
                    onClick={() => setSection('hanzi-pdf')}
                    title="Quick-add words to A4 Hanzi PDF Studio"
                    className="w-9 h-9 rounded-full bg-white text-[#171821] hover:bg-[#F3F0FF] hover:text-[#7C3AED] flex items-center justify-center shadow transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Real Per-User Recent Activity Feed (Empty on brand-new account!) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">Recent Activity</h3>
                <span className="text-[11px] font-semibold text-[#6B7280]">{activities.length} logs</span>
              </div>

              {activities.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-[#EAECEF] space-y-3 text-center">
                  <p className="text-xs text-[#6B7280]">
                    Fresh account at <strong>0%</strong>. Start your first session to record real progress!
                  </p>
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() => setSection('zhuyin')}
                      className="w-full py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-xs font-bold transition"
                    >
                      Start Reading Zhuyin (ㄅㄆㄇ)
                    </button>
                    <button
                      onClick={() => setSection('dictionary')}
                      className="w-full py-2 rounded-xl bg-white border border-[#EAECEF] hover:border-[#7C3AED] text-[#111827] text-xs font-bold transition"
                    >
                      Learn First A1 Words
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activities.slice(0, 8).map((act, idx) => {
                    const badgeBg =
                      act.kind === 'zhuyin'
                        ? 'bg-[#7C3AED] text-white'
                        : act.kind === 'stem'
                        ? 'bg-[#F3F0FF] text-[#7C3AED]'
                        : act.kind === 'reading'
                        ? 'bg-[#ECFDF5] text-[#059669]'
                        : act.kind === 'pdf'
                        ? 'bg-[#171821] text-white'
                        : 'bg-[#F3F4F8] text-[#111827]';
                    const charBadge = act.title.slice(0, 1);
                    return (
                      <div
                        key={act.id ?? idx}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl hover:bg-[#F8F9FB] transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${badgeBg}`}
                          >
                            {charBadge}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#111827] truncate">{act.title}</div>
                            <div className="text-[11px] text-[#6B7280] truncate">{act.category}</div>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#111827] shrink-0">{act.metric}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
      <WordLookupPopover />
    </DisplayContext.Provider>
  );
}

export default App;
