import type { AppSettings, TocflBand } from '../types';
import { db } from '../db/db';
import { runOfflineTaiwanLinter } from './zhTw';

const TAIWAN_SYSTEM_PROMPT = `You are a native Taiwanese Mandarin (繁體中文 / 台灣用語) linguistics and STEM tutor.
STRICT RULES:
1. ALWAYS respond in Traditional Chinese (Taiwan standard, zh-TW). NEVER use Simplified Chinese.
2. ALWAYS use Taiwanese terminology: 晶片 (not 芯片), 電晶體 (not 晶體管), 雷射 (not 激光), 軟體 (not 軟件), 程式 (not 程序), 捷運 (not 地鐵), 便當 (not 盒飯), 影片 (not 視頻), 資訊 (not 信息), 微影 (not 光刻), 奈米 (not 納米).
3. Return ONLY valid JSON matching the requested schema with no markdown fences.`;

async function callLlmJson<T>(prompt: string, settings: AppSettings): Promise<{ data: T; source: 'gemini' | 'ollama' }> {
  if (settings.useOllama) {
    const res = await fetch(`${settings.ollamaUrl.replace(/\/$/, '')}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.ollamaModel || 'qwen2.5:7b',
        prompt: `${TAIWAN_SYSTEM_PROMPT}\n\n${prompt}`,
        format: 'json',
        stream: false,
      }),
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const json = await res.json();
    const raw = (json.response || '').replace(/^```json\s*|\s*```$/g, '').trim();
    return { data: JSON.parse(raw) as T, source: 'ollama' };
  }

  if (!settings.geminiApiKey) {
    throw new Error('NO_API_KEY');
  }

  const model = settings.geminiModel || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: TAIWAN_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.5,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
  return { data: JSON.parse(cleaned) as T, source: 'gemini' };
}

export async function generateSentencesHybrid(params: {
  level: TocflBand;
  words: string[];
  grammarPattern?: string;
  context: string;
  register: string;
  settings: AppSettings;
}) {
  const { level, words, grammarPattern, context, register, settings } = params;
  const wordList = words.filter(Boolean);
  const canOnline = (navigator.onLine && Boolean(settings.geminiApiKey)) || settings.useOllama;

  if (canOnline) {
    try {
      const prompt = `Generate 3 natural Taiwanese Traditional Chinese (zh-TW) example sentences for TOCFL ${level}.
Target words: ${wordList.join(', ') || '台灣生活'}
Grammar pattern: ${grammarPattern || 'natural structure'}
Context: ${context}
Register: ${register}
Return JSON: { "sentences": [{ "zh": "", "pinyin": "", "zhuyin": "", "en": "", "gloss": "", "structure": "" }] }`;
      const { data, source } = await callLlmJson<{
        sentences: { zh: string; pinyin: string; zhuyin: string; en: string; gloss: string; structure: string }[];
      }>(prompt, settings);
      await db.generatedSentences.add({
        prompt: `${level} · ${wordList.join('、') || context}`,
        level,
        context,
        sentences: data.sentences,
        source,
        createdAt: Date.now(),
      });
      return { sentences: data.sentences, source };
    } catch {
      // fall through to offline template engine
    }
  }

  // Offline Taiwan Template Composition Engine
  const primary = wordList[0] || (context.includes('Semiconductor') ? '晶圓' : context.includes('Physics') ? '能隙' : '捷運');
  const secondary = wordList[1] || (context.includes('Semiconductor') ? '良率' : context.includes('Math') ? '矩陣' : '便當');
  const pattern = grammarPattern || '不僅…而且';

  const offlineSentences = [
    {
      zh:
        context.includes('Semiconductor')
          ? `在先進製程中，我們不僅要提升${primary}的品質，而且必須持續優化${secondary}。`
          : context.includes('Physics') || context.includes('Math')
          ? `研究這個系統時，我們必須先分析${primary}的特性，再透過${secondary}推導出精確解。`
          : `在台北生活時，大家平常除了討論${primary}之外，也常常聊到${secondary}喔。`,
      pinyin:
        context.includes('Semiconductor')
          ? `Zài xiānjìn zhìchéng zhōng, wǒmen bùjǐn yào tíshēng ${primary} de pǐnzhí, érqiě bìxū chíxù yōuhuà ${secondary}.`
          : context.includes('Physics') || context.includes('Math')
          ? `Yánjiū zhège xìtǒng shí, wǒmen bìxū xiān fēnxī ${primary} de tèxìng, zài tòuguò ${secondary} tuīdǎo chū jīngquè jiě.`
          : `Zài Táiběi shēnghuó shí, dàjiā píngcháng chúle tǎolùn ${primary} zhīwài, yě chángcháng liáodào ${secondary} o.`,
      zhuyin: '（離線模板自動生成 — 連線並設定 Gemini / Ollama 可啟用深度注音與語境擴展）',
      en:
        context.includes('Semiconductor')
          ? `In advanced manufacturing processes, we must not only improve the quality of ${primary}, but also continuously optimize ${secondary}.`
          : context.includes('Physics') || context.includes('Math')
          ? `When studying this system, we must first analyze the properties of ${primary}, then derive the exact solution via ${secondary}.`
          : `When living in Taipei, besides discussing ${primary}, people also frequently talk about ${secondary}.`,
      gloss: `${primary} (target 1) · ${secondary} (target 2) · ${pattern}`,
      structure: `[Context: ${context}] + [Pattern: ${pattern}] + [Taiwan ${register}]`,
    },
    {
      zh: `對我們實驗室來說，掌握${primary}的原理是提升${level}表達能力最關鍵的一步。`,
      pinyin: `Duì wǒmen shíyànshì lái shuō, zhǎngwò ${primary} de yuánlǐ shì tíshēng ${level} biǎodá nénglì zuì guānjiàn de yí bù.`,
      zhuyin: 'ㄉㄨㄟˋ ㄨㄛˇ ㄇㄣ˙ ㄕˊ ㄧㄢˋ ㄕˋ ㄌㄞˊ ㄕㄨㄛ',
      en: `For our lab, mastering the principles of ${primary} is the most crucial step to improving ${level} expression.`,
      gloss: `對…來說 (for...) · 掌握 (master) · 原理 (principle) · 關鍵 (crucial)`,
      structure: `[對 + N + 來說] + [掌握 + ${primary}] + [是 + 最關鍵的一步]`,
    },
    {
      zh: `不好意思，請問關於${primary}的部分，我們明天開會時可以再確認一下嗎？`,
      pinyin: `Bùhǎoyìsi, qǐngwèn guānyú ${primary} de bùfèn, wǒmen míngtiān kāihuì shí kěyǐ zài quèrèn yíxià ma?`,
      zhuyin: 'ㄅㄨˋ ㄏㄠˇ ㄧˋ ㄙ˙，ㄑㄧㄥˇ ㄨㄣˋ ㄍㄨㄢ ㄩˊ',
      en: `Excuse me, regarding the ${primary} part, could we double-check it during tomorrow's meeting?`,
      gloss: `不好意思 (polite TW opener) · 關於 (regarding) · 確認一下 (double-check)`,
      structure: `[不好意思] + [請問關於 + ${primary} + 的部分] + [可以再 V 一下嗎？]`,
    },
  ];

  await db.generatedSentences.add({
    prompt: `${level} · ${wordList.join('、') || context}`,
    level,
    context,
    sentences: offlineSentences,
    source: 'offline',
    createdAt: Date.now(),
  });

  return { sentences: offlineSentences, source: 'offline' as const };
}

export async function fixGrammarHybrid(params: {
  input: string;
  intendedMeaning?: string;
  register: string;
  settings: AppSettings;
}) {
  const { input, intendedMeaning, register, settings } = params;
  const canOnline = (navigator.onLine && Boolean(settings.geminiApiKey)) || settings.useOllama;

  if (canOnline) {
    try {
      const prompt = `Analyze and correct this Taiwanese Traditional Chinese sentence.
Input: ${input}
Intended English meaning: ${intendedMeaning || '(not provided)'}
Target register: ${register}
Return JSON:
{
  "standardCorrected": "natural standard zh-TW",
  "spokenTaiwan": "authentic spoken Taiwan Mandarin (道地台灣口語)",
  "formalTechnical": "polished academic/technical Taiwan Mandarin",
  "errors": [{ "category": "Word Order | Measure Word | Aspect | Taiwan Localization | Register", "original": "", "fix": "", "reason": "" }]
}`;
      const { data, source } = await callLlmJson<{
        standardCorrected: string;
        spokenTaiwan: string;
        formalTechnical: string;
        errors: { category: string; original: string; fix: string; reason: string }[];
      }>(prompt, settings);
      await db.grammarFixes.add({
        input,
        intendedMeaning,
        register,
        ...data,
        source,
        createdAt: Date.now(),
      });
      return { ...data, source };
    } catch {
      // fall back to offline linter
    }
  }

  const offline = runOfflineTaiwanLinter(input);
  await db.grammarFixes.add({
    input,
    intendedMeaning,
    register,
    ...offline,
    source: 'offline',
    createdAt: Date.now(),
  });
  return { ...offline, source: 'offline' as const };
}

export async function roleplayReplyHybrid(params: {
  persona: string;
  history: { role: 'user' | 'assistant'; zh: string }[];
  userText: string;
  settings: AppSettings;
}) {
  const { persona, history, userText, settings } = params;
  const canOnline = (navigator.onLine && Boolean(settings.geminiApiKey)) || settings.useOllama;

  if (canOnline) {
    try {
      const prompt = `You are roleplaying as "${persona}" in Taiwan. Respond naturally in Taiwanese Traditional Chinese (zh-TW).
Conversation so far:
${history.map((h) => `${h.role}: ${h.zh}`).join('\n')}
User just said: ${userText}
Return JSON: { "replyZh": "", "replyPinyin": "", "replyEn": "", "coachingTip": "brief naturalness feedback in English", "suggestedNextReply": "a natural Taiwanese reply the learner could try next" }`;
      const { data, source } = await callLlmJson<{
        replyZh: string;
        replyPinyin: string;
        replyEn: string;
        coachingTip: string;
        suggestedNextReply: string;
      }>(prompt, settings);
      return { ...data, source };
    } catch {
      // fall through
    }
  }

  // Offline persona response
  const isStem = /engineer|lab|學長|semiconductor/i.test(persona);
  return {
    replyZh: isStem
      ? `收到！關於你剛才提到的部分，我們等一下去無塵室前再確認一次晶圓良率報表喔。`
      : `沒問題喔！那請問您需要載具嗎？還是直接列印發票就好？`,
    replyPinyin: isStem
      ? `Shōudào! Guānyú nǐ gāngcái tídào de bùfèn, wǒmen děng yíxià qù wúchénshì qián zài quèrèn yícì jīngyuán liánglǜ bàobiǎo o.`
      : `Méi wèntí o! Nà qǐngwèn nín xūyào zàijù ma? Háishì zhíjiē lièyìn fāpiào jiù hǎo?`,
    replyEn: isStem
      ? `Got it! Regarding what you just mentioned, let's double-check the wafer yield report before heading to the cleanroom.`
      : `No problem! Would you like to save the receipt to your mobile barcode (載具), or print the paper invoice?`,
    coachingTip: 'Offline coaching active — connect Gemini API or local Ollama in Settings for dynamic persona dialogue.',
    suggestedNextReply: isStem ? '好喔，我現在把數據整理好傳給你。' : '好，我刷載具就好，謝謝！',
    source: 'offline' as const,
  };
}

export async function lookupRareCharHybrid(char: string, settings: AppSettings) {
  const canOnline = (navigator.onLine && Boolean(settings.geminiApiKey)) || settings.useOllama;
  if (!canOnline) return null;
  try {
    const prompt = `Provide Taiwan Mandarin (zh-TW) dictionary data for the single Traditional Chinese character "${char}".
Return JSON: { "char": "${char}", "pinyin": "tone-marked pinyin", "zhuyin": "bopomofo", "meaning": "concise 1-4 word English meaning" }`;
    const { data } = await callLlmJson<{ char: string; pinyin: string; zhuyin: string; meaning: string }>(prompt, settings);
    if (data.char && data.pinyin) {
      await db.chars.put(data);
      return data;
    }
  } catch {
    return null;
  }
  return null;
}

export async function generateMoreGrammarHybrid(params: {
  level: TocflBand;
  existingPatterns: string[];
  settings: AppSettings;
}): Promise<{
  added: import('../types').GrammarItem[];
  source: 'gemini' | 'ollama' | 'offline';
  error?: string;
}> {
  const { level, existingPatterns, settings } = params;
  const canOnline = (navigator.onLine && Boolean(settings.geminiApiKey)) || settings.useOllama;

  if (!canOnline) {
    return {
      added: [],
      source: 'offline',
      error: 'Connect Wi-Fi + add a Gemini API key (or enable local Ollama) in Settings to generate additional AI grammar patterns.',
    };
  }

  try {
    const prompt = `Generate 5 additional, distinct Taiwanese Traditional Chinese (zh-TW) TOCFL ${level} grammar patterns that are NOT in this existing list:
${existingPatterns.slice(0, 60).join(', ')}

Include Semiconductor/Physics/Math STEM examples where natural for B1-C2.
Valid categories: "Conjunctions", "Complements", "Aspect", "Passive/Disposal", "Discourse Particles", "Technical/Academic".
Return ONLY JSON:
{
  "patterns": [
    {
      "pattern": "pattern name in Traditional Chinese",
      "pinyin": "pinyin",
      "category": "one of the 6 valid categories",
      "formula": "[S] + ...",
      "meaning": "concise English meaning",
      "register": "Spoken TW | Standard | Formal-Academic",
      "usageNotes": "Taiwan-specific nuance",
      "confusableWith": "comparison with similar grammar",
      "dontSay": "common wrong sentence",
      "sayInstead": "natural Taiwan sentence",
      "examples": [
        { "zh": "Traditional Chinese example 1", "pinyin": "pinyin", "zhuyin": "zhuyin", "en": "English", "isStem": false },
        { "zh": "Traditional Chinese example 2", "pinyin": "pinyin", "zhuyin": "zhuyin", "en": "English", "isStem": true }
      ]
    }
  ]
}`;
    const { data, source } = await callLlmJson<{
      patterns: Omit<import('../types').GrammarItem, 'id' | 'level'>[];
    }>(prompt, settings);

    const newItems: import('../types').GrammarItem[] = (data.patterns || []).map((p, idx) => ({
      ...p,
      id: `g-ai-${level.toLowerCase()}-${Date.now()}-${idx}`,
      level,
      isGenerated: true,
      mastered: false,
    }));

    if (newItems.length > 0) {
      await db.grammar.bulkPut(newItems);
    }
    return { added: newItems, source };
  } catch (err) {
    return { added: [], source: 'offline', error: String(err) };
  }
}

export async function processOfflineQueue(settings: AppSettings): Promise<number> {
  const pending = await db.offlineQueue.where('status').equals('pending').toArray();
  let synced = 0;
  for (const item of pending) {
    try {
      if (item.type === 'grammar-fix') {
        const res = await fixGrammarHybrid({
          input: String(item.payload.input || ''),
          intendedMeaning: String(item.payload.intendedMeaning || ''),
          register: String(item.payload.register || 'Casual Taiwan'),
          settings,
        });
        if (res.source !== 'offline') {
          await db.offlineQueue.update(item.id!, { status: 'synced', result: res });
          synced++;
        }
      } else if (item.type === 'char-lookup') {
        const res = await lookupRareCharHybrid(String(item.payload.char || ''), settings);
        if (res) {
          await db.offlineQueue.update(item.id!, { status: 'synced', result: res });
          synced++;
        }
      }
    } catch {
      // keep pending
    }
  }
  return synced;
}
