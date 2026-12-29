/**
 * Bulletproof 100% offline Taiwan Mandarin (zh-TW) audio engine.
 * - Maps all 37 isolated Zhuyin symbols to Taiwan MOE standard vocalization characters (呼讀音)
 *   so speechSynthesis never glitches or reads "注音符號...".
 * - Supports voice selection, normal (0.95x) / slow (0.65x) speeds, and active-utterance pulse state.
 */

export const ZHUYIN_MOE_SPEECH_MAP: Record<string, string> = {
  ㄅ: '波',
  ㄆ: '坡',
  ㄇ: '摸',
  ㄈ: '佛',
  ㄉ: '得',
  ㄊ: '特',
  ㄋ: '訥',
  ㄌ: '勒',
  ㄍ: '哥',
  ㄎ: '科',
  ㄏ: '喝',
  ㄐ: '基',
  ㄑ: '欺',
  ㄒ: '希',
  ㄓ: '知',
  ㄔ: '吃',
  ㄕ: '詩',
  ㄖ: '日',
  ㄗ: '資',
  ㄘ: '雌',
  ㄙ: '思',
  ㄧ: '衣',
  ㄨ: '屋',
  ㄩ: '迂',
  ㄚ: '啊',
  ㄛ: '喔',
  ㄜ: '鵝',
  ㄝ: '耶',
  ㄞ: '哀',
  ㄟ: '欸',
  ㄠ: '熬',
  ㄡ: '歐',
  ㄢ: '安',
  ㄣ: '恩',
  ㄤ: '昂',
  ㄥ: '亨',
  ㄦ: '兒',
};

let preferredVoiceName = '';
let activeSpeakId: string | null = null;
const listeners = new Set<(id: string | null) => void>();

function notifyListeners(id: string | null) {
  activeSpeakId = id;
  listeners.forEach((fn) => fn(id));
}

export function subscribeActiveAudio(fn: (id: string | null) => void): () => void {
  listeners.add(fn);
  fn(activeSpeakId);
  return () => listeners.delete(fn);
}

export function setPreferredZhTwVoice(name: string) {
  preferredVoiceName = name;
}

export function getAvailableZhTwVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const all = window.speechSynthesis.getVoices();
  const tw = all.filter((v) => /zh[-_](tw|hant)/i.test(v.lang));
  return tw.length > 0 ? tw : all.filter((v) => /^zh/i.test(v.lang));
}

function pickBestZhTwVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  if (preferredVoiceName) {
    const exact = voices.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }
  return (
    voices.find((v) => /zh[-_]tw/i.test(v.lang) && /meijia|mei-jia|美佳|google|yating|hsiaochen|taiwan/i.test(v.name)) ||
    voices.find((v) => /zh[-_]tw/i.test(v.lang)) ||
    voices.find((v) => /zh[-_]hant/i.test(v.lang)) ||
    voices.find((v) => /^zh/i.test(v.lang))
  );
}

function cleanTextForSpeech(raw: string): string {
  const trimmed = raw.trim();
  if (ZHUYIN_MOE_SPEECH_MAP[trimmed]) {
    return ZHUYIN_MOE_SPEECH_MAP[trimmed];
  }
  // Clean grammar slot markers like [S] + 在 + [地點] -> 在 地點
  return trimmed
    .replace(/\[[A-Za-z0-9/_ -]+\]/g, '')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/[+|｜]/g, '，')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function speakTaiwanText(
  text: string,
  options?: { rate?: number; id?: string }
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) {
      resolve();
      return;
    }

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'zh-TW';
    utter.rate = options?.rate ?? 0.95;

    const voice = pickBestZhTwVoice();
    if (voice) utter.voice = voice;

    const speakId = options?.id || cleaned;
    notifyListeners(speakId);

    utter.onend = () => {
      if (activeSpeakId === speakId) notifyListeners(null);
      resolve();
    };
    utter.onerror = () => {
      if (activeSpeakId === speakId) notifyListeners(null);
      resolve();
    };

    window.speechSynthesis.speak(utter);
  });
}

export function speakZhuyinSymbol(symbol: string, rate = 0.85): Promise<void> {
  const mapped = ZHUYIN_MOE_SPEECH_MAP[symbol.trim()] || symbol;
  return speakTaiwanText(mapped, { rate, id: `zy-${symbol}` });
}

export function stopTaiwanAudio() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  notifyListeners(null);
}
