import { db } from './db';
import type { OfflineDictEntry, VocabItem } from '../types';
import { getInMemoryDictEntry, registerDictionaryEntries } from '../lib/offlineSegmenter';
import { stripToneMarks } from '../utils/zhTw';

export interface OfflineDictStatus {
  ready: boolean;
  loading: boolean;
  count: number;
  progressPct: number;
}

let cedictMemoryCache: OfflineDictEntry[] | null = null;
let hydrationStarted = false;

/**
 * Loads public/data/cedict-tw.json non-blockingly into memory (for instant search/segmenter)
 * and hydrates Dexie `offlineDict` in 2,500-row chunks so the UI never freezes.
 */
export async function hydrateOfflineDictInBackground(
  onStatus?: (status: OfflineDictStatus) => void
): Promise<void> {
  if (hydrationStarted) return;
  hydrationStarted = true;

  try {
    onStatus?.({ ready: false, loading: true, count: 0, progressPct: 5 });

    const existingCount = await db.offlineDict.count();
    const base = import.meta.env.BASE_URL || './';
    const dataUrl = `${base.endsWith('/') ? base : `${base}/`}data/cedict-tw.json`;

    const res = await fetch(dataUrl);
    if (!res.ok) {
      if (existingCount > 0) {
        onStatus?.({ ready: true, loading: false, count: existingCount, progressPct: 100 });
      }
      return;
    }

    const raw = (await res.json()) as {
      t: string;
      s: string;
      p: string;
      pn: string;
      z: string;
      e: string;
    }[];

    const entries: OfflineDictEntry[] = raw.map((r) => ({
      t: r.t,
      s: r.s || '',
      p: r.p,
      pn: r.pn,
      z: r.z,
      e: r.e,
      firstChar: Array.from(r.t)[0] || '',
    }));

    cedictMemoryCache = entries;
    // Register into offline segmenter without overwriting curated TOCFL/STEM entries
    registerDictionaryEntries(entries, false);

    if (existingCount >= entries.length - 500) {
      onStatus?.({ ready: true, loading: false, count: entries.length, progressPct: 100 });
      return;
    }

    onStatus?.({ ready: true, loading: true, count: entries.length, progressPct: 15 });

    const CHUNK = 2500;
    for (let i = 0; i < entries.length; i += CHUNK) {
      const slice = entries.slice(i, i + CHUNK);
      await db.offlineDict.bulkPut(slice);
      const pct = Math.min(99, Math.round(((i + slice.length) / entries.length) * 100));
      onStatus?.({ ready: true, loading: true, count: entries.length, progressPct: pct });
      // Yield to main thread so UI stays 60fps responsive
      await new Promise((r) => setTimeout(r, 0));
    }

    onStatus?.({ ready: true, loading: false, count: entries.length, progressPct: 100 });
  } catch {
    onStatus?.({ ready: true, loading: false, count: cedictMemoryCache?.length || 0, progressPct: 100 });
  }
}

export interface UnifiedDictHit {
  hanzi: string;
  pinyin: string;
  zhuyin: string;
  en: string;
  sourceBadge: string;
  level?: string;
  domain?: string;
  vocabItem?: VocabItem;
}

export function lookupWordOffline(word: string, curatedVocab: VocabItem[]): UnifiedDictHit | null {
  const clean = word.trim();
  if (!clean) return null;

  const curated = curatedVocab.find((v) => v.hanzi === clean || v.simplifiedAlias === clean);
  if (curated) {
    return {
      hanzi: curated.hanzi,
      pinyin: curated.pinyin,
      zhuyin: curated.zhuyin,
      en: curated.en,
      sourceBadge: `${curated.level} · ${curated.domain}`,
      level: curated.level,
      domain: curated.domain,
      vocabItem: curated,
    };
  }

  const mem = getInMemoryDictEntry(clean);
  if (mem && (mem.e || mem.p)) {
    return {
      hanzi: mem.t,
      pinyin: mem.p,
      zhuyin: mem.z,
      en: mem.e || 'Taiwan Traditional Chinese entry',
      sourceBadge: mem.level ? `${mem.level} · ${mem.domain || 'TOCFL'}` : 'CEDICT',
      level: mem.level,
      domain: mem.domain,
    };
  }

  return null;
}

/**
 * Fast offline search across Curated TOCFL/STEM vocab (priority) + 123,000+ CC-CEDICT entries.
 */
export function searchUnifiedOfflineDict(
  query: string,
  curatedVocab: VocabItem[],
  limit = 45
): UnifiedDictHit[] {
  const rawQ = query.trim();
  if (!rawQ) return [];
  const qLower = rawQ.toLowerCase();
  const qNoTone = stripToneMarks(rawQ).replace(/\s+/g, '');

  const results: UnifiedDictHit[] = [];
  const seen = new Set<string>();

  // 1. Curated TOCFL & STEM entries (always top priority)
  for (const v of curatedVocab) {
    const match =
      v.hanzi.includes(rawQ) ||
      (v.simplifiedAlias && v.simplifiedAlias.includes(rawQ)) ||
      stripToneMarks(v.pinyin).replace(/\s+/g, '').includes(qNoTone) ||
      v.zhuyin.includes(rawQ) ||
      v.en.toLowerCase().includes(qLower);

    if (match && !seen.has(v.hanzi)) {
      seen.add(v.hanzi);
      results.push({
        hanzi: v.hanzi,
        pinyin: v.pinyin,
        zhuyin: v.zhuyin,
        en: v.en,
        sourceBadge: v.textbook ? `${v.textbook} · ${v.level}` : `${v.level} · ${v.domain}`,
        level: v.level,
        domain: v.domain,
        vocabItem: v,
      });
      if (results.length >= limit) return results;
    }
  }

  // 2. Full 123k+ CC-CEDICT in-memory search (exact matches first, then prefix/substring)
  if (!cedictMemoryCache) return results;

  const exactMatches: OfflineDictEntry[] = [];
  const partialMatches: OfflineDictEntry[] = [];

  for (let i = 0; i < cedictMemoryCache.length; i++) {
    const entry = cedictMemoryCache[i];
    if (seen.has(entry.t)) continue;

    if (
      entry.t === rawQ ||
      (entry.s && entry.s === rawQ) ||
      entry.pn === qNoTone ||
      entry.e.toLowerCase() === qLower
    ) {
      exactMatches.push(entry);
    } else if (
      partialMatches.length < limit * 2 &&
      (entry.t.includes(rawQ) ||
        (entry.s && entry.s.includes(rawQ)) ||
        (qNoTone.length >= 2 && entry.pn.startsWith(qNoTone)) ||
        (qLower.length >= 2 && entry.e.toLowerCase().includes(qLower)))
    ) {
      partialMatches.push(entry);
    }
  }

  for (const entry of [...exactMatches, ...partialMatches]) {
    if (seen.has(entry.t)) continue;
    seen.add(entry.t);
    results.push({
      hanzi: entry.t,
      pinyin: entry.p,
      zhuyin: entry.z,
      en: entry.e,
      sourceBadge: 'CEDICT',
    });
    if (results.length >= limit) break;
  }

  return results;
}
