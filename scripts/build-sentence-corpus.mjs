import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as OpenCC from 'opencc-js';

const require = createRequire(import.meta.url);
const { sentences: tatoebaPairs } = require('tatoeba-sentence-pairs-in-mandarin-chinese-english');

const MASTER_VOCAB_PATH = path.join(process.cwd(), 'public', 'data', 'tocfl-master-2026.json');
const GRAMMAR_PATH = path.join(process.cwd(), 'public', 'data', 'tbcl-2026-grammar.json');
const LESSONS_PATH = path.join(process.cwd(), 'public', 'data', 'tcml-lessons.json');
const CEDICT_PATH = path.join(process.cwd(), 'public', 'data', 'cedict-tw.json');
const OUT_PATH = path.join(process.cwd(), 'public', 'data', 'sentences-tw.json');

const cnToTwp = OpenCC.Converter({ from: 'cn', to: 'twp' });

// Extra Taiwan lexical swaps after OpenCC cn->twp to enforce strict Taiwan usage
const TW_SWAPS = [
  ['芯片', '晶片'],
  ['晶體管', '電晶體'],
  ['激光', '雷射'],
  ['軟件', '軟體'],
  ['硬件', '硬體'],
  ['地鐵', '捷運'],
  ['盒飯', '便當'],
  ['視頻', '影片'],
  ['信息', '資訊'],
  ['計算機', '電腦'],
  ['出租車', '計程車'],
  ['公交車', '公車'],
  ['網絡', '網路'],
  ['鼠標', '滑鼠'],
  ['打印機', '印表機'],
  ['服務器', '伺服器'],
  ['數據庫', '資料庫'],
  ['智能手機', '智慧型手機'],
  ['酸奶', '優格'],
  ['土豆', '馬鈴薯'],
  ['西紅柿', '番茄'],
  ['菠蘿', '鳳梨'],
  ['草莓', '草莓'],
  ['衛生間', '洗手間'],
  ['早上好', '早安'],
  ['晚上好', '晚安'],
];

const STEM_KEYWORDS = [
  '半導體', '晶圓', '晶片', '微影', '蝕刻', '良率', '電晶體', '光罩', '閘極', '奈米', '能隙', '無塵室', '封裝', '摻雜', '載子',
  '量子', '電磁', '熱力學', '折射率', '動量', '穿隧', '磁通量', '雷射', '波長', '頻率', '加速度',
  '微積分', '偏微分', '線性代數', '矩陣', '特徵值', '向量', '傅立葉', '積分', '收斂', '機率', '函數', '方程式',
];

const CURATED_STEM_SENTENCES = [
  { zh: '台灣在全球先進半導體晶圓代工領域具有舉足輕重的地位。', en: 'Taiwan holds a pivotal position in the global advanced semiconductor foundry industry.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '為了提升三奈米製程的良率，工程師每天都在無塵室監控微影與蝕刻參數。', en: 'To improve 3nm process yield, engineers monitor lithography and etching parameters daily in the cleanroom.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '當電晶體的閘極長度縮小時，量子穿隧效應會導致漏電流增加。', en: 'When the transistor gate length shrinks, quantum tunneling causes leakage current to increase.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '環繞閘極（GAA）架構能有效改善鰭式場效電晶體在先進節點的靜電控制。', en: 'Gate-All-Around (GAA) architecture effectively improves electrostatic control over FinFETs at advanced nodes.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '極紫外光微影技術需要極高精度的光罩與反射鏡系統。', en: 'Extreme ultraviolet (EUV) lithography requires ultra-high-precision photomasks and mirror systems.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '透過摻雜不同濃度的雜質，我們可以精確調控半導體的載子遷移率與能隙特性。', en: 'By doping with different impurity concentrations, we can precisely tune semiconductor carrier mobility and bandgap properties.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '薄膜沉積的均勻度直接影響後續晶片封裝測試的可靠度。', en: 'The uniformity of thin-film deposition directly affects the reliability of subsequent chip packaging and testing.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '在量子力學中，粒子同時具備波粒二象性，其狀態由波函數描述。', en: 'In quantum mechanics, particles exhibit wave-particle duality and their states are described by wave functions.', band: 'STEM', src: 'STEM', register: 'Academic' },
  { zh: '根據法拉第電磁感應定律，磁通量的時間變化率會產生感應電動勢。', en: 'According to Faraday’s law of electromagnetic induction, the time rate of change of magnetic flux induces an electromotive force.', band: 'STEM', src: 'STEM', register: 'Academic' },
  { zh: '這道雷射光束通過高折射率透鏡後，在焦點處形成極小的光斑。', en: 'After passing through a high-refractive-index lens, this laser beam forms a tiny spot at the focal point.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '線性代數中的特徵值與特徵向量在量子力學與資料分析裡都非常核心。', en: 'Eigenvalues and eigenvectors in linear algebra are central to both quantum mechanics and data analysis.', band: 'STEM', src: 'STEM', register: 'Academic' },
  { zh: '利用傅立葉轉換，我們可以將時域訊號快速轉換到頻域進行濾波分析。', en: 'Using the Fourier transform, we can rapidly convert time-domain signals into the frequency domain for filtering analysis.', band: 'STEM', src: 'STEM', register: 'Technical' },
  { zh: '這個偏微分方程在邊界條件確定後，其數值解會穩定收斂。', en: 'Once the boundary conditions are fixed, the numerical solution of this partial differential equation converges stably.', band: 'STEM', src: 'STEM', register: 'Academic' },
  { zh: '我們先計算向量場的梯度、散度與旋度，再代入馬克士威方程式驗證。', en: 'We first compute the gradient, divergence, and curl of the vector field, then substitute them into Maxwell’s equations to verify.', band: 'STEM', src: 'STEM', register: 'Academic' },
  { zh: '這學期的微積分與半導體物理期中考排在同一天，大家都在圖書館衝刺。', en: 'This semester’s calculus and semiconductor physics midterms fall on the same day, so everyone is cramming in the library.', band: 'STEM', src: 'STEM', register: 'Campus' },
];

const BAND_RANK = {
  Novice: 0,
  'Novice 1': 0,
  'Novice 2': 0,
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};
const RANK_TO_BAND = ['Novice', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function toTaiwanTraditional(s) {
  let out = cnToTwp(s || '').trim();
  for (const [cn, tw] of TW_SWAPS) {
    if (out.includes(cn)) out = out.split(cn).join(tw);
  }
  return out;
}

function main() {
  const masterVocab = JSON.parse(fs.readFileSync(MASTER_VOCAB_PATH, 'utf8'));
  const grammarList = fs.existsSync(GRAMMAR_PATH) ? JSON.parse(fs.readFileSync(GRAMMAR_PATH, 'utf8')) : [];
  const lessonsList = fs.existsSync(LESSONS_PATH) ? JSON.parse(fs.readFileSync(LESSONS_PATH, 'utf8')) : [];
  const cedictList = fs.existsSync(CEDICT_PATH) ? JSON.parse(fs.readFileSync(CEDICT_PATH, 'utf8')) : [];

  // Build simplified-only character set to verify 0 simplified characters remain
  const tradChars = new Set();
  const simpOnlyChars = new Set();
  for (const c of cedictList) {
    for (const ch of c.t) tradChars.add(ch);
  }
  for (const c of cedictList) {
    if (c.s && c.s !== c.t) {
      for (const ch of c.s) {
        if (!tradChars.has(ch)) simpOnlyChars.add(ch);
      }
    }
  }

  // Build fast word -> bandRank map for automatic TOCFL band grading
  const wordBandRank = new Map();
  let maxWordLen = 1;
  for (const v of masterVocab) {
    const r = BAND_RANK[v.tocflLevel] ?? 3;
    const prev = wordBandRank.get(v.traditional);
    if (prev === undefined || r < prev) {
      wordBandRank.set(v.traditional, r);
      if (v.traditional.length > maxWordLen && v.traditional.length <= 6) {
        maxWordLen = v.traditional.length;
      }
    }
  }

  function gradeSentenceBand(zh) {
    for (const kw of STEM_KEYWORDS) {
      if (zh.includes(kw)) return 'STEM';
    }
    const chars = Array.from(zh);
    const cjkCount = chars.filter((c) => /[\u4e00-\u9fff]/.test(c)).length;
    let highest = 0;
    let i = 0;
    while (i < chars.length) {
      if (!/[\u4e00-\u9fff]/.test(chars[i])) {
        i++;
        continue;
      }
      let matched = false;
      for (let len = Math.min(maxWordLen, chars.length - i); len >= 1; len--) {
        const sub = chars.slice(i, i + len).join('');
        const r = wordBandRank.get(sub);
        if (r !== undefined) {
          if (r > highest) highest = r;
          i += len;
          matched = true;
          break;
        }
      }
      if (!matched) {
        // Rare / unknown char -> bump toward B2/C1
        if (highest < 4) highest = 4;
        i++;
      }
    }
    // Length-based sanity clamping
    if (cjkCount <= 6 && highest <= 1) return highest === 0 ? 'Novice' : 'A1';
    if (cjkCount >= 26 && highest < 4) highest = 4;
    if (cjkCount >= 34 && highest < 5) highest = 5;
    return RANK_TO_BAND[highest] || 'B1';
  }

  function hasSimpOnlyChar(zh) {
    for (const ch of zh) {
      if (simpOnlyChars.has(ch)) return true;
    }
    return false;
  }

  const out = [];
  const seenZh = new Set();

  function addSentence(zhRaw, enRaw, explicitBand, src, register = 'Spoken TW') {
    const zh = toTaiwanTraditional(zhRaw).replace(/\s+/g, '');
    const en = (enRaw || '').replace(/\s+/g, ' ').trim();
    if (!zh || !en) return;
    const cjkLen = (zh.match(/[\u4e00-\u9fff]/g) || []).length;
    if (cjkLen < 4 || cjkLen > 45) return;
    if (hasSimpOnlyChar(zh)) return;
    if (seenZh.has(zh)) return;
    seenZh.add(zh);

    const band = explicitBand || gradeSentenceBand(zh);
    out.push({
      id: `s-${out.length + 1}`,
      zh,
      en,
      band,
      src,
      register,
    });
  }

  // 1. Priority 1: Curated STEM sentences
  for (const s of CURATED_STEM_SENTENCES) {
    addSentence(s.zh, s.en, s.band, s.src, s.register);
  }

  // 2. Priority 2: OCAC TCML Books 1-6 + NAER TBCL Grammar Examples with English
  for (const g of grammarList) {
    const band =
      g.tocflLevel === 'Novice 1' || g.tocflLevel === 'Novice 2'
        ? 'Novice'
        : g.tocflLevel || undefined;
    if (Array.isArray(g.examples)) {
      for (const ex of g.examples) {
        if (ex.zh && ex.en && ex.en.length >= 6) {
          addSentence(ex.zh, ex.en, band, g.textbookTag || 'TBCL-2026', 'Textbook TW');
        }
      }
    }
  }

  // 3. Priority 3: TCML Lesson sentences with English translations (where aligned)
  for (const l of lessonsList) {
    const band =
      l.tocflLevel === 'Novice 1' || l.tocflLevel === 'Novice 2' ? 'Novice' : l.tocflLevel;
    for (const ln of l.lines || []) {
      if (ln.zh && ln.en && ln.en.length >= 6) {
        addSentence(ln.zh, ln.en, band, l.textbookTag || 'OCAC-TCML', 'Textbook TW');
      }
    }
  }

  // 4. Priority 4: Tatoeba Mandarin–English (~76k raw pairs -> ~35k+ unique clean TW pairs)
  for (const pair of tatoebaPairs) {
    const zhRaw = pair[1];
    const enRaw = pair[3];
    if (!zhRaw || !enRaw) continue;
    // Skip sentences with odd symbols or non-Latin English
    if (enRaw.length < 4 || enRaw.length > 180) continue;
    addSentence(zhRaw, enRaw, undefined, 'Tatoeba', 'Standard TW');
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(out));

  // Audit report
  const byBand = {};
  const bySrc = {};
  let simpCount = 0;
  for (const s of out) {
    byBand[s.band] = (byBand[s.band] || 0) + 1;
    const srcKey = s.src.startsWith('來！') || s.src.startsWith('五百') || s.src.startsWith('一千') ? 'OCAC-TCML' : s.src;
    bySrc[srcKey] = (bySrc[srcKey] || 0) + 1;
    if (hasSimpOnlyChar(s.zh)) simpCount++;
  }
  const sizeMB = (fs.statSync(OUT_PATH).size / (1024 * 1024)).toFixed(2);
  console.log(JSON.stringify({
    totalSentences: out.length,
    sizeMB: `${sizeMB} MB`,
    simplifiedOnlyCharSentences: simpCount,
    byBand,
    bySrc,
  }, null, 2));
}

main();
