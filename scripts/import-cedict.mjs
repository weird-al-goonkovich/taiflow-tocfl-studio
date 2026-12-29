import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CEDICT_URL = 'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz';
const OUT_PATH = path.join(process.cwd(), 'public', 'data', 'cedict-tw.json');

const TAIWAN_OVERRIDES = {
  垃圾: 'lè sè',
  星期: 'xīng qí',
  法國: 'fà guó',
  法語: 'fà yǔ',
  法文: 'fà wén',
  載具: 'zǎi jù',
  微影: 'wéi yǐng',
  研究: 'yán jiù',
  研究生: 'yán jiù shēng',
  研究所: 'yán jiù suǒ',
  企業: 'qì yè',
  品質: 'pǐn zhí',
  危險: 'wéi xiǎn',
  曝光: 'pù guāng',
  晶片: 'jīng piàn',
  電晶體: 'diàn jīng tǐ',
  奈米: 'nài mǐ',
  雷射: 'léi shè',
  液體: 'yè tǐ',
  血液: 'xuě yè',
  接觸: 'jiē chù',
  綜合: 'zòng hé',
  亞洲: 'yǎ zhōu',
  角色: 'jiǎo sè',
  友誼: 'yǒu yí',
  儘管: 'jǐn guǎn',
  成績: 'chéng jī',
  便宜: 'pián yí',
  氣氛: 'qì fēn',
  稍微: 'shāo wéi',
  軟體: 'ruǎn tǐ',
  硬體: 'yìng tǐ',
  程式: 'chéng shì',
  捷運: 'jié yùn',
  便當: 'biàn dāng',
  影片: 'yǐng piàn',
  資訊: 'zī xùn',
  伺服器: 'sì fú qì',
  半導體: 'bàn dǎo tǐ',
  晶圓: 'jīng yuán',
  蝕刻: 'shí kè',
  良率: 'liáng lǜ',
  能隙: 'néng xì',
  量子力學: 'liàng zǐ lì xué',
  微積分: 'wéi jī fēn',
  矩陣: 'jǔ zhèn',
};

const VOWEL_TONES = {
  a: ['a', 'ā', 'á', 'ǎ', 'à', 'a'],
  e: ['e', 'ē', 'é', 'ě', 'è', 'e'],
  i: ['i', 'ī', 'í', 'ǐ', 'ì', 'i'],
  o: ['o', 'ō', 'ó', 'ǒ', 'ò', 'o'],
  u: ['u', 'ū', 'ú', 'ǔ', 'ù', 'u'],
  v: ['ü', 'ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
};

const INITIALS = [
  ['zh', 'ㄓ'], ['ch', 'ㄔ'], ['sh', 'ㄕ'],
  ['b', 'ㄅ'], ['p', 'ㄆ'], ['m', 'ㄇ'], ['f', 'ㄈ'],
  ['d', 'ㄉ'], ['t', 'ㄊ'], ['n', 'ㄋ'], ['l', 'ㄌ'],
  ['g', 'ㄍ'], ['k', 'ㄎ'], ['h', 'ㄏ'],
  ['j', 'ㄐ'], ['q', 'ㄑ'], ['x', 'ㄒ'],
  ['r', 'ㄖ'], ['z', 'ㄗ'], ['c', 'ㄘ'], ['s', 'ㄙ'],
];

const FINALS = {
  a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', er: 'ㄦ',
  ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ',
  an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ',
  i: 'ㄧ', ia: 'ㄧㄚ', io: 'ㄧㄛ', ie: 'ㄧㄝ',
  iai: 'ㄧㄞ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', iou: 'ㄧㄡ',
  ian: 'ㄧㄢ', in: 'ㄧㄣ', iang: 'ㄧㄤ', ing: 'ㄧㄥ',
  u: 'ㄨ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ',
  ui: 'ㄨㄟ', uei: 'ㄨㄟ', uan: 'ㄨㄢ', un: 'ㄨㄣ', uen: 'ㄨㄣ',
  uang: 'ㄨㄤ', ueng: 'ㄨㄥ', ong: 'ㄨㄥ',
  v: 'ㄩ', ve: 'ㄩㄝ', van: 'ㄩㄢ', vn: 'ㄩㄣ', iong: 'ㄩㄥ',
};

const ZHUYIN_TONES = { 1: '', 2: 'ˊ', 3: 'ˇ', 4: 'ˋ', 5: '˙' };

function numberedToMarked(syl) {
  const m = syl.match(/^([A-Za-z:ü]+)([1-5])$/);
  if (!m) return { marked: syl.replace(/u:/gi, 'ü'), plain: syl.toLowerCase().replace(/u:/g, 'v'), tone: 5 };
  let base = m[1].toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v');
  const tone = Number(m[2]);
  let marked = base;
  if (tone >= 1 && tone <= 4) {
    if (base.includes('a')) marked = base.replace('a', VOWEL_TONES.a[tone]);
    else if (base.includes('e')) marked = base.replace('e', VOWEL_TONES.e[tone]);
    else if (base.includes('ou')) marked = base.replace('o', VOWEL_TONES.o[tone]);
    else {
      // Place tone mark on last vowel
      for (let i = base.length - 1; i >= 0; i--) {
        const ch = base[i];
        if (VOWEL_TONES[ch]) {
          marked = base.slice(0, i) + VOWEL_TONES[ch][tone] + base.slice(i + 1);
          break;
        }
      }
    }
  }
  marked = marked.replace(/v/g, 'ü');
  return { marked, plain: base, tone };
}

function plainToZhuyin(plain, tone) {
  let p = plain;
  if (!/^[a-zv]+$/.test(p)) return '';
  if (['zhi', 'chi', 'shi', 'ri', 'zi', 'ci', 'si'].includes(p)) {
    const init = INITIALS.find(([k]) => p.startsWith(k));
    return init ? init[1] + ZHUYIN_TONES[tone] : '';
  }
  if (p.startsWith('yu')) p = 'v' + p.slice(2);
  else if (p.startsWith('yi')) p = 'i' + p.slice(2);
  else if (p.startsWith('y')) p = 'i' + p.slice(1);
  else if (p === 'wu') p = 'u';
  else if (p.startsWith('w')) p = 'u' + p.slice(1);

  let zi = '';
  let rest = p;
  for (const [k, z] of INITIALS) {
    if (rest.startsWith(k)) {
      zi = z;
      rest = rest.slice(k.length);
      if ((k === 'j' || k === 'q' || k === 'x') && rest.startsWith('u')) {
        rest = 'v' + rest.slice(1);
      }
      break;
    }
  }
  const zf = FINALS[rest] || '';
  if (!zi && !zf) return '';
  const mark = ZHUYIN_TONES[tone];
  return tone === 5 ? `${mark}${zi}${zf}` : `${zi}${zf}${mark}`;
}

function stripMarks(p) {
  return p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '').toLowerCase();
}

async function main() {
  console.log('Downloading MDBG CC-CEDICT...');
  const res = await fetch(CEDICT_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching CC-CEDICT`);
  const gzBuf = Buffer.from(await res.arrayBuffer());
  const text = zlib.gunzipSync(gzBuf).toString('utf8');
  const lines = text.split(/\r?\n/);

  const dedup = new Map();
  const lineRe = /^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/$/;

  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const m = line.match(lineRe);
    if (!m) continue;
    const [, trad, simp, rawPy, rawDef] = m;

    // Keep concise English definitions (up to 3 clean meanings, skip pure CL: only if others exist)
    const defs = rawDef
      .split('/')
      .map((d) => d.trim())
      .filter((d) => d && !d.startsWith('CL:') && !d.startsWith('variant of ') && !d.startsWith('old variant of '))
      .slice(0, 3);
    const conciseEn = (defs.length ? defs : rawDef.split('/').slice(0, 2)).join('; ').slice(0, 110);

    let p = '';
    let z = '';
    if (TAIWAN_OVERRIDES[trad]) {
      p = TAIWAN_OVERRIDES[trad];
      // Convert override to zhuyin
      const parts = p.split(/\s+/);
      z = parts
        .map((syl) => {
          const nfd = syl.normalize('NFD');
          let tone = 5;
          if (nfd.includes('\u0304')) tone = 1;
          else if (nfd.includes('\u0301')) tone = 2;
          else if (nfd.includes('\u030c')) tone = 3;
          else if (nfd.includes('\u0300')) tone = 4;
          const plain = nfd.replace(/[\u0300-\u036f]/g, '').replace(/ü/g, 'v').toLowerCase();
          return plainToZhuyin(plain, tone);
        })
        .join(' ');
    } else {
      const syls = rawPy.trim().split(/\s+/);
      const markedParts = [];
      const zyParts = [];
      for (const s of syls) {
        const { marked, plain, tone } = numberedToMarked(s);
        markedParts.push(marked);
        zyParts.push(plainToZhuyin(plain, tone));
      }
      p = markedParts.join(' ');
      z = zyParts.filter(Boolean).join(' ');
    }

    const pn = stripMarks(p);
    const existing = dedup.get(trad);
    if (!existing) {
      dedup.set(trad, { t: trad, s: simp === trad ? '' : simp, p, pn, z, e: conciseEn });
    } else if (existing.e.length < 75 && conciseEn && !existing.e.includes(conciseEn.slice(0, 16))) {
      existing.e = `${existing.e}; ${conciseEn}`.slice(0, 115);
    }
  }

  const entries = Array.from(dedup.values());
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const jsonStr = JSON.stringify(entries);
  fs.writeFileSync(OUT_PATH, jsonStr, 'utf8');

  const gzSize = zlib.gzipSync(Buffer.from(jsonStr)).length;
  console.log(`Wrote ${entries.length.toLocaleString()} entries to ${OUT_PATH}`);
  console.log(`Uncompressed: ${(jsonStr.length / 1024 / 1024).toFixed(2)} MB | Gzipped: ${(gzSize / 1024 / 1024).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
