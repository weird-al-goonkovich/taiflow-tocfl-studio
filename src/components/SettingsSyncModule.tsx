import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  Download,
  RefreshCw,
  Save,
  Upload,
} from 'lucide-react';
import type { AppSettings, OfflineQueueItem, TocflBand, VocabItem } from '../types';
import { db, exportWorkspaceBackup, importWorkspaceBackup } from '../db/db';
import { processOfflineQueue } from '../utils/ai';

interface SettingsSyncModuleProps {
  settings: AppSettings;
  offlineQueue: OfflineQueueItem[];
  onSaveSettings: (next: AppSettings) => Promise<void>;
}

export const SettingsSyncModule: React.FC<SettingsSyncModuleProps> = ({
  settings,
  offlineQueue,
  onSaveSettings,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleSave = async () => {
    await onSaveSettings(draft);
    flash('Settings saved locally to IndexedDB.');
  };

  const handleExportJson = async () => {
    const json = await exportWorkspaceBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taiflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported full workspace backup (.json).');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importWorkspaceBackup(text);
    flash(`Imported backup: ${JSON.stringify(res.importedCounts)}`);
  };

  const handleBulkCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const items: VocabItem[] = [];
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 3 || cols[0].toLowerCase() === 'hanzi') continue;
      const [hanzi, pinyin, en, levelRaw = 'B1', zhuyin = ''] = cols;
      const validLevel = (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(levelRaw.toUpperCase())
        ? levelRaw.toUpperCase()
        : 'B1') as TocflBand;
      items.push({
        id: `custom-${Date.now()}-${i}`,
        hanzi,
        pinyin,
        zhuyin,
        en,
        level: validLevel,
        domain: 'Daily',
        radical: '字',
        strokes: 8,
        collocations: [hanzi],
        examples: [{ zh: `「${hanzi}」已匯入台灣繁體詞庫。`, pinyin, en }],
      });
    }
    if (items.length) {
      await db.vocab.bulkPut(items);
      flash(`Bulk imported ${items.length} TOCFL vocabulary entries into offline IndexedDB!`);
    }
  };

  const handleSyncGist = async () => {
    if (!draft.githubGistToken) {
      flash('Enter a GitHub Personal Access Token (gist scope) first.');
      return;
    }
    setSyncing(true);
    try {
      const content = await exportWorkspaceBackup();
      const method = draft.githubGistId ? 'PATCH' : 'POST';
      const url = draft.githubGistId
        ? `https://api.github.com/gists/${draft.githubGistId}`
        : 'https://api.github.com/gists';
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${draft.githubGistToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: 'TaiFlow (台流中文) Cross-Device Workspace Sync',
          public: false,
          files: { 'taiflow-workspace.json': { content } },
        }),
      });
      if (!res.ok) throw new Error(`GitHub Gist HTTP ${res.status}`);
      const json = await res.json();
      const next = { ...draft, githubGistId: json.id };
      setDraft(next);
      await onSaveSettings(next);
      flash(`Synced workspace to GitHub Gist (${json.id.slice(0, 8)}...)!`);
    } catch (err) {
      flash(`Sync error: ${String(err)}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleProcessQueue = async () => {
    setSyncing(true);
    try {
      const count = await processOfflineQueue(draft);
      flash(`Processed ${count} queued AI request(s).`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">Offline Sync, Hybrid AI &amp; Data Manager</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Configure Gemini API, Local Ollama (100% Offline Mac LLM), Browser ↔ Mac Sync, and Bulk TOCFL Imports
          </p>
        </div>
        <button
          onClick={handleSave}
          className="px-5 py-2.5 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-2 transition"
        >
          <Save className="w-4 h-4" /> Save Settings
        </button>
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Hybrid AI Config */}
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <Cpu className="w-4 h-4 text-[#7C3AED]" /> Hybrid AI Engine (Gemini + Local Ollama)
          </div>

          <div>
            <label className="text-xs font-semibold text-[#6B7280] block mb-1">
              Gemini API Key (Saved locally in IndexedDB only)
            </label>
            <input
              type="password"
              value={draft.geminiApiKey}
              onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
              placeholder="AIzaSy..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#6B7280] block mb-1">Gemini Model</label>
            <input
              value={draft.geminiModel}
              onChange={(e) => setDraft({ ...draft, geminiModel: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
            />
          </div>

          <div className="pt-3 border-t border-[#F1F3F5] space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.useOllama}
                onChange={(e) => setDraft({ ...draft, useOllama: e.target.checked })}
                className="rounded text-[#7C3AED]"
              />
              <span className="text-xs font-bold text-[#111827]">
                Enable Local Ollama Server (100% Offline Generative AI on Mac)
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={draft.ollamaUrl}
                onChange={(e) => setDraft({ ...draft, ollamaUrl: e.target.value })}
                placeholder="http://localhost:11434"
                className="px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
              />
              <input
                value={draft.ollamaModel}
                onChange={(e) => setDraft({ ...draft, ollamaModel: e.target.value })}
                placeholder="qwen2.5:7b"
                className="px-3 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
              />
            </div>
          </div>
        </div>

        {/* Cross-Device Sync & Bulk Import */}
        <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <Cloud className="w-4 h-4 text-[#10B981]" /> Browser ↔ macOS App Sync &amp; Bulk Import
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportJson}
              className="px-4 py-2 rounded-xl bg-[#171821] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Backup (.json)
            </button>
            <label className="px-4 py-2 rounded-xl border border-[#EAECEF] hover:border-[#7C3AED] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import Backup (.json)
              <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>

          <div className="pt-3 border-t border-[#F1F3F5] space-y-2">
            <div className="text-xs font-bold text-[#111827]">GitHub Gist Personal Sync (Optional)</div>
            <input
              type="password"
              value={draft.githubGistToken}
              onChange={(e) => setDraft({ ...draft, githubGistToken: e.target.value })}
              placeholder="GitHub PAT (gist scope)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
            />
            <div className="flex items-center gap-2">
              <input
                value={draft.githubGistId}
                onChange={(e) => setDraft({ ...draft, githubGistId: e.target.value })}
                placeholder="Gist ID (auto-created if blank)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
              />
              <button
                onClick={handleSyncGist}
                disabled={syncing}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Push Sync
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#F1F3F5] space-y-2">
            <div className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#7C3AED]" /> Bulk Import TOCFL SC-TOP CSV Wordlist
            </div>
            <p className="text-[11px] text-[#6B7280]">
              CSV format: <code>hanzi,pinyin,en,level,zhuyin</code> (supports 10,000+ entries in IndexedDB).
            </p>
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F3F0FF] text-[#7C3AED] text-xs font-semibold cursor-pointer hover:bg-[#E4DCFF]">
              <Upload className="w-3.5 h-3.5" /> Import CSV Wordlist
              <input type="file" accept=".csv,.txt" onChange={handleBulkCsvImport} className="hidden" />
            </label>
          </div>
          <div className="pt-3 border-t border-[#F1F3F5] text-[11px] text-[#6B7280] leading-relaxed">
            <strong>Open Data &amp; Curriculum Attribution (CC BY):</strong> Official 2026 vocabulary, character grades, frequency ranks, and grammar points are sourced from 國家教育研究院 (NAER)《TBCL華語文詞表2026修訂版》、《漢字表》、《通用詞頻表》、《語法點表》(CC BY), SC-TOP (國家華語測驗推動工作委員會), 中華民國僑務委員會 (OCAC) 臺灣華語文學習中心 (TCML)《來！學華語》第一至六冊、《五百字說華語》、《一千字說華語》, Tatoeba Project (CC BY 2.0 FR), and MDBG CC-CEDICT (CC BY-SA).
          </div>
        </div>
      </div>

      {/* Offline Queue Inspector */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">Offline AI Action Queue ({offlineQueue.length})</h3>
            <p className="text-xs text-[#6B7280]">
              Requests queued while offline automatically sync when Wi-Fi reconnects or when you click Sync Now.
            </p>
          </div>
          <button
            onClick={handleProcessQueue}
            disabled={syncing}
            className="px-4 py-2 rounded-xl bg-[#10B981] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Sync Queue Now
          </button>
        </div>

        {offlineQueue.length === 0 ? (
          <p className="text-xs text-[#6B7280] py-3">No queued requests.</p>
        ) : (
          <div className="space-y-2">
            {offlineQueue.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
              >
                <span className="font-semibold text-[#111827]">{q.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    q.status === 'synced'
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {q.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
