import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  Upload,
  UserPlus,
} from 'lucide-react';
import { db } from '../db/db';
import { createAccount, importUserLoginFile, signInAccount } from '../lib/auth';
import type { TocflBand, UserAccount } from '../types';
import { TOCFL_BANDS } from '../data/grammarData';

interface LoginScreenProps {
  onAuthenticated: (user: UserAccount) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const localUsers = useLiveQuery(() => db.users.orderBy('lastLoginAt').reverse().toArray(), []) || [];
  const [tab, setTab] = useState<'signin' | 'signup' | 'import'>(
    localUsers.length > 0 ? 'signin' : 'signup'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [targetLevel, setTargetLevel] = useState<TocflBand>('A1');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await signInAccount({ username, password, rememberMe });
      if (res.error) setError(res.error);
      else if (res.user) onAuthenticated(res.user);
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await createAccount({ username, password, targetLevel, rememberMe });
      if (res.error) setError(res.error);
      else if (res.user) onAuthenticated(res.user);
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const text = await file.text();
      const res = await importUserLoginFile(text, password || undefined);
      if (res.error) setError(res.error);
      else if (res.user) onAuthenticated(res.user);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#F3F4F8] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#EAECEF] shadow-float overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Branded Obsidian + Violet Panel */}
        <div className="md:col-span-5 bg-[#171821] text-white p-8 flex flex-col justify-between relative overflow-hidden">
          <div
            className="absolute -right-12 -bottom-12 w-60 h-60 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(124,58,237,0.7) 0%, rgba(16,185,129,0.2) 55%, rgba(23,24,33,0) 75%)',
            }}
          />
          <div className="relative z-10 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#6C5CE7] flex items-center justify-center text-2xl font-bold shadow-lg">
                台
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">TaiFlow 台流中文</h1>
                <p className="text-xs text-[#A78BFA] font-semibold">TOCFL A1–C2 · Taiwan STEM</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h2 className="text-2xl font-extrabold leading-snug">
                Start From 0%.
                <br />
                Own Your Progress Offline.
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Every learner starts cleanly at <strong className="text-white">Level A1 · 0%</strong>. Your Zhuyin mastery, TOCFL vocabulary, grammar progress, and A4 Hanzi sheets stay private on your device and portable via{' '}
                <code className="text-[#34D399]">.json</code> login files.
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-2 pt-8 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> 100% Offline PBKDF2 Password Hashing
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> 123,000+ Offline Dictionary &amp; Zhuyin Audio
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> Portable Browser ↔ macOS .dmg Login File
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 sm:p-9 space-y-5">
          {/* 3 Tabs */}
          <div className="grid grid-cols-3 p-1 rounded-2xl bg-[#F3F4F8] border border-[#EAECEF]">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                tab === 'signin' ? 'bg-[#171821] text-white shadow-sm' : 'text-[#6B7280]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                tab === 'signup' ? 'bg-[#7C3AED] text-white shadow-sm' : 'text-[#6B7280]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('import');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                tab === 'import' ? 'bg-[#171821] text-white shadow-sm' : 'text-[#6B7280]'
              }`}
            >
              Import Login File
            </button>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              {localUsers.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Profiles on this device
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {localUsers.map((u) => (
                      <button
                        type="button"
                        key={u.id}
                        onClick={() => setUsername(u.username)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition ${
                          username.toLowerCase() === u.usernameLower
                            ? 'bg-[#F3F0FF] border-[#7C3AED] text-[#5B21B6]'
                            : 'bg-[#F8F9FB] border-[#EAECEF] text-[#111827]'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold flex items-center justify-center uppercase">
                          {u.username.slice(0, 2)}
                        </span>
                        {u.username} · {u.currentLevel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-[#374151] block mb-1">Username</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="Enter your username"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#374151] block mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-[#7C3AED]"
                />
                Remember me on this device (persists offline &amp; across restarts)
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
              >
                <LogIn className="w-4 h-4" /> {busy ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {/* TAB 2: CREATE ACCOUNT */}
          {tab === 'signup' && (
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-[#374151] block mb-1">Username</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="e.g. alice, kevin, study_tw"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#374151] block mb-1">Password (min 6 chars)</label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(!showPw)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#374151] block mb-1">Confirm Password</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#374151] block mb-1">
                  Target TOCFL Goal (All new accounts start at Level A1 · 0%)
                </label>
                <select
                  value={targetLevel}
                  onChange={(e) => setTargetLevel(e.target.value as TocflBand)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs font-semibold"
                >
                  {TOCFL_BANDS.map((b) => (
                    <option key={b} value={b}>
                      TOCFL {b} {b === 'A1' ? '(Recommended Starter)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6C5CE7] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
              >
                <UserPlus className="w-4 h-4" /> {busy ? 'Creating Account...' : 'Create Account & Start at 0%'}
              </button>
            </form>
          )}

          {/* TAB 3: IMPORT PORTABLE LOGIN FILE */}
          {tab === 'import' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-[#EAECEF] text-xs text-[#374151] space-y-1">
                <div className="font-bold text-[#111827] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" /> Portable Personal Login File
                </div>
                <p>
                  Load a saved <code className="text-[#7C3AED]">taiflow-login-&lt;username&gt;.json</code> file to restore your exact progress across browsers or the macOS desktop app.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#374151] block mb-1">
                  Password (Optional verification before restoring)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Leave blank to restore directly, or enter password to verify"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#F8F9FB] border border-[#EAECEF] text-xs"
                  />
                </div>
              </div>

              <label className="w-full py-8 px-4 rounded-2xl border-2 border-dashed border-[#D1D5DB] hover:border-[#7C3AED] bg-[#FAFAFC] flex flex-col items-center justify-center gap-2 cursor-pointer transition">
                <Upload className="w-6 h-6 text-[#7C3AED]" />
                <span className="text-xs font-bold text-[#111827]">
                  Click to choose taiflow-login-*.json file
                </span>
                <span className="text-[11px] text-[#6B7280]">Restores only this user’s profile &amp; progress</span>
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
