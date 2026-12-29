/**
 * OS-native zh-TW SpeechSynthesis (TTS) and SpeechRecognition helpers.
 * Works 100% offline on macOS (Meijia / zh-TW voices) and modern browsers.
 */

export function speakZhTw(text: string, rate = 0.95): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-TW';
    utter.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const twVoice =
      voices.find((v) => v.lang === 'zh-TW' && /meijia|mei-jia|taiwan|yating|hsiaochen/i.test(v.name)) ||
      voices.find((v) => v.lang === 'zh-TW') ||
      voices.find((v) => v.lang.startsWith('zh-Hant')) ||
      voices.find((v) => v.lang.startsWith('zh'));
    if (twVoice) utter.voice = twVoice;
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);
}

export function startZhTwRecognition(
  onResult: (transcript: string, isFinal: boolean) => void,
  onEnd?: () => void,
  onError?: (err: string) => void
): () => void {
  const win = window as unknown as Record<string, new () => {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: (e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
    onerror: (e: { error: string }) => void;
    onend: () => void;
    start: () => void;
    stop: () => void;
  }>;
  const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!SpeechRec) {
    onError?.('Speech recognition is not supported in this browser.');
    return () => {};
  }
  const rec = new SpeechRec();
  rec.lang = 'zh-TW';
  rec.continuous = false;
  rec.interimResults = true;
  rec.onresult = (e) => {
    let text = '';
    let isFinal = false;
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      if (e.results[i].isFinal) isFinal = true;
    }
    onResult(text, isFinal);
  };
  rec.onerror = (e) => onError?.(e.error);
  rec.onend = () => onEnd?.();
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}

export function computePronunciationSimilarity(expected: string, spoken: string): number {
  const clean = (s: string) => s.replace(/[^\u4e00-\u9fff]/g, '');
  const a = clean(expected);
  const b = clean(spoken);
  if (!a.length || !b.length) return 0;
  let matches = 0;
  const used = new Set<number>();
  for (const ch of a) {
    const idx = b.split('').findIndex((c, i) => c === ch && !used.has(i));
    if (idx !== -1) {
      used.add(idx);
      matches++;
    }
  }
  return Math.round((matches / Math.max(a.length, b.length)) * 100);
}
