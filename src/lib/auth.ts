import { db, DEFAULT_SETTINGS } from '../db/db';
import type { TocflBand, UserAccount } from '../types';

export const ACTIVE_USER_KEY = 'taiflow_active_user_id';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return toHex(arr);
}

/**
 * Pure-TS deterministic fallback hash (only used when Web Crypto Subtle is unavailable on plain HTTP).
 */
function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const enc = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: enc.encode(salt),
          iterations: 60000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return `pbkdf2-${toHex(new Uint8Array(bits))}`;
    } catch {
      // fall through
    }
  }
  return fallbackHash(`${salt}:${password}:taiflow-v1`);
}

export function getSavedActiveUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    window.localStorage.getItem(ACTIVE_USER_KEY) ||
    window.sessionStorage.getItem(ACTIVE_USER_KEY)
  );
}

export function setSavedActiveUserId(userId: string | null, rememberMe = true) {
  if (typeof window === 'undefined') return;
  if (!userId) {
    window.localStorage.removeItem(ACTIVE_USER_KEY);
    window.sessionStorage.removeItem(ACTIVE_USER_KEY);
    return;
  }
  if (rememberMe) {
    window.localStorage.setItem(ACTIVE_USER_KEY, userId);
    window.sessionStorage.removeItem(ACTIVE_USER_KEY);
  } else {
    window.sessionStorage.setItem(ACTIVE_USER_KEY, userId);
    window.localStorage.removeItem(ACTIVE_USER_KEY);
  }
}

export async function createAccount(params: {
  username: string;
  password: string;
  targetLevel?: TocflBand;
  rememberMe?: boolean;
}): Promise<{ user?: UserAccount; error?: string }> {
  const cleanName = params.username.trim();
  if (cleanName.length < 2) {
    return { error: 'Username must be at least 2 characters.' };
  }
  if (params.password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  const lower = cleanName.toLowerCase();
  const existing = await db.users.where('usernameLower').equals(lower).first();
  if (existing) {
    return { error: `Username "${cleanName}" already exists on this device. Please Sign In instead.` };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(params.password, salt);
  const now = Date.now();
  const user: UserAccount = {
    id: `u-${now}-${Math.random().toString(36).slice(2, 8)}`,
    username: cleanName,
    usernameLower: lower,
    passwordHash,
    salt,
    currentLevel: 'A1',
    targetLevel: params.targetLevel || 'A1',
    createdAt: now,
    lastLoginAt: now,
  };

  await db.users.put(user);
  // Create user-scoped settings starting strictly at Level A1
  await db.settings.put({
    ...DEFAULT_SETTINGS,
    id: `settings:${user.id}`,
    targetBand: 'A1',
  });

  setSavedActiveUserId(user.id, params.rememberMe ?? true);
  return { user };
}

export async function signInAccount(params: {
  username: string;
  password: string;
  rememberMe?: boolean;
}): Promise<{ user?: UserAccount; error?: string }> {
  const lower = params.username.trim().toLowerCase();
  if (!lower || !params.password) {
    return { error: 'Please enter both username and password.' };
  }
  const user = await db.users.where('usernameLower').equals(lower).first();
  if (!user) {
    return { error: `No local account found for "${params.username.trim()}".` };
  }
  const candidateHash = await hashPassword(params.password, user.salt);
  if (candidateHash !== user.passwordHash) {
    return { error: 'Incorrect password. Please try again.' };
  }
  const updated: UserAccount = { ...user, lastLoginAt: Date.now() };
  await db.users.put(updated);
  setSavedActiveUserId(updated.id, params.rememberMe ?? true);
  return { user: updated };
}

export function signOutAccount() {
  setSavedActiveUserId(null);
}

/**
 * Exports a portable personal login file (`taiflow-login-<username>.json`)
 * containing the user's hashed account record + ALL personal progress scoped strictly to that user.
 */
export async function exportUserLoginFile(userId: string): Promise<{ fileName: string; json: string }> {
  const user = await db.users.get(userId);
  if (!user) throw new Error('User not found');

  const [
    settings,
    srsCards,
    vocabProgress,
    grammarProgress,
    zhuyinProgress,
    dailyStats,
    activities,
    hanziSheets,
    savedSentences,
  ] = await Promise.all([
    db.settings.get(`settings:${userId}`),
    db.srsCards.where('userId').equals(userId).toArray(),
    db.userVocabProgress.where('userId').equals(userId).toArray(),
    db.userGrammarProgress.where('userId').equals(userId).toArray(),
    db.userZhuyinProgress.where('userId').equals(userId).toArray(),
    db.userDailyStats.where('userId').equals(userId).toArray(),
    db.activities.where('userId').equals(userId).toArray(),
    db.hanziSheets.where('userId').equals(userId).toArray(),
    db.userSavedSentences.where('userId').equals(userId).toArray(),
  ]);

  const payload = {
    format: 'taiflow-login-v1',
    exportedAt: new Date().toISOString(),
    user,
    data: {
      settings,
      srsCards,
      vocabProgress,
      grammarProgress,
      zhuyinProgress,
      dailyStats,
      activities,
      hanziSheets,
      savedSentences,
    },
  };

  const safeUser = user.username.replace(/[^a-zA-Z0-9_-]+/g, '_').toLowerCase();
  return {
    fileName: `taiflow-login-${safeUser}.json`,
    json: JSON.stringify(payload, null, 2),
  };
}

/**
 * Imports a portable `.taiflow-login.json` file on any browser or Mac `.dmg`
 * without affecting any other user on the device.
 */
export async function importUserLoginFile(
  jsonText: string,
  verifyPassword?: string
): Promise<{ user?: UserAccount; error?: string }> {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed?.user?.id || !parsed?.user?.username || !parsed?.user?.passwordHash) {
      return { error: 'Invalid TaiFlow login file format.' };
    }
    const user: UserAccount = parsed.user;
    if (verifyPassword) {
      const checkHash = await hashPassword(verifyPassword, user.salt);
      if (checkHash !== user.passwordHash) {
        return { error: 'Password does not match this login file.' };
      }
    }

    await db.users.put({ ...user, lastLoginAt: Date.now() });
    const d = parsed.data || {};
    if (d.settings) await db.settings.put({ ...d.settings, id: `settings:${user.id}` });
    if (Array.isArray(d.srsCards) && d.srsCards.length) await db.srsCards.bulkPut(d.srsCards);
    if (Array.isArray(d.vocabProgress) && d.vocabProgress.length)
      await db.userVocabProgress.bulkPut(d.vocabProgress);
    if (Array.isArray(d.grammarProgress) && d.grammarProgress.length)
      await db.userGrammarProgress.bulkPut(d.grammarProgress);
    if (Array.isArray(d.zhuyinProgress) && d.zhuyinProgress.length)
      await db.userZhuyinProgress.bulkPut(d.zhuyinProgress);
    if (Array.isArray(d.dailyStats) && d.dailyStats.length)
      await db.userDailyStats.bulkPut(d.dailyStats);
    if (Array.isArray(d.activities) && d.activities.length) {
      await db.activities.bulkPut(
        d.activities.map((a: Record<string, unknown>) => ({ ...a, id: undefined, userId: user.id }))
      );
    }
    if (Array.isArray(d.hanziSheets) && d.hanziSheets.length) {
      await db.hanziSheets.bulkPut(
        d.hanziSheets.map((s: Record<string, unknown>) => ({ ...s, id: undefined, userId: user.id }))
      );
    }
    if (Array.isArray(d.savedSentences) && d.savedSentences.length) {
      await db.userSavedSentences.bulkPut(
        d.savedSentences.map((s: Record<string, unknown>) => ({ ...s, userId: user.id }))
      );
    }

    setSavedActiveUserId(user.id, true);
    return { user };
  } catch (err) {
    return { error: `Failed to parse login file: ${String(err)}` };
  }
}

export async function resetUserProgressToZero(userId: string): Promise<void> {
  await Promise.all([
    db.srsCards.where('userId').equals(userId).delete(),
    db.userVocabProgress.where('userId').equals(userId).delete(),
    db.userGrammarProgress.where('userId').equals(userId).delete(),
    db.userZhuyinProgress.where('userId').equals(userId).delete(),
    db.userDailyStats.where('userId').equals(userId).delete(),
    db.activities.where('userId').equals(userId).delete(),
    db.hanziSheets.where('userId').equals(userId).delete(),
    db.userSavedSentences.where('userId').equals(userId).delete(),
  ]);
  await db.users.update(userId, { currentLevel: 'A1', targetLevel: 'A1' });
  const existingSettings = await db.settings.get(`settings:${userId}`);
  if (existingSettings) {
    await db.settings.put({ ...existingSettings, targetBand: 'A1' });
  }
}
