import fs from 'node:fs';
import path from 'node:path';
import { pinyin as pinyinPro } from 'pinyin-pro';

const RAW_PATH = '/tmp/taiflow-raw-tocfl.json';
const CEDICT_PATH = path.join(process.cwd(), 'public', 'data', 'cedict-tw.json');
const OUT_PATH = path.join(process.cwd(), 'public', 'data', 'tocfl-a1-c2-vocab.json');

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
  著急: 'zhāo jí',
  中級: 'zhōng jí',
  名字: 'míng zi',
  舒服: 'shū fu',
  故事: 'gù shi',
  麻煩: 'má fan',
  沒關係: 'méi guān xi',
  東西: 'dōng xi',
  便宜: 'pián yi',
  儘管: 'jǐn guǎn',
  角色: 'jiǎo sè',
  友誼: 'yǒu yí',
  液體: 'yè tǐ',
  接觸: 'jiē chù',
  綜合: 'zòng hé',
  亞洲: 'yǎ zhōu',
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

const TONE_MARKS = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4],
  ü: ['v', 5],
};

const ZHUYIN_TONES = { 1: '', 2: 'ˊ', 3: 'ˇ', 4: 'ˋ', 5: '˙' };

function pySylToZhuyin(syl) {
  let tone = 5;
  let plain = '';
  for (const ch of syl.trim().toLowerCase()) {
    if (TONE_MARKS[ch]) {
      plain += TONE_MARKS[ch][0];
      if (TONE_MARKS[ch][1] !== 5) tone = TONE_MARKS[ch][1];
    } else {
      plain += ch;
    }
  }
  plain = plain.replace(/u:/g, 'v');
  if (!plain || !/^[a-zv]+$/.test(plain)) return '';
  let p = plain;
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
      if ((k === 'j' || k === 'q' || k === 'x') && rest.startsWith('u')) rest = 'v' + rest.slice(1);
      break;
    }
  }
  const zf = FINALS[rest] || '';
  if (!zi && !zf) return '';
  const mark = ZHUYIN_TONES[tone];
  return tone === 5 ? `${mark}${zi}${zf}` : `${zi}${zf}${mark}`;
}

function stripMarks(p) {
  return p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toLowerCase();
}

function hasCjkOrBopomofo(s) {
  return /[\u4e00-\u9fff\u3400-\u4dbf\u3100-\u312f]/.test(s);
}

function expandParenthetical(form) {
  // Strip inline pronunciation notes like 名字(・ㄗ), 著(ㄓㄠ)急, 喂( ㄟˊ)
  let cleaned = form.replace(/[（(][^）)]*[\u3100-\u312f・ˊˇˋ˙][^）)]*[）)]/g, '');
  // Handle optional characters like 小孩(子) -> ["小孩", "小孩子"]
  const optMatch = cleaned.match(/^([\u4e00-\u9fff]+)[（(]([\u4e00-\u9fff]+)[）)]([\u4e00-\u9fff]*)$/);
  if (optMatch) {
    const shortForm = optMatch[1] + optMatch[3];
    const fullForm = optMatch[1] + optMatch[2] + optMatch[3];
    return [shortForm, fullForm];
  }
  cleaned = cleaned.replace(/[（()）\s]/g, '');
  return cleaned ? [cleaned] : [];
}

function cleanTraditionalAndVariants(raw) {
  const parts = raw.split('/').map((s) => s.trim()).filter(Boolean);
  const allForms = [];
  for (const part of parts) {
    for (const f of expandParenthetical(part)) {
      const onlyCjk = Array.from(f).filter((c) => /[\u4e00-\u9fff\u3400-\u4dbf]/.test(c)).join('');
      if (onlyCjk && !allForms.includes(onlyCjk)) allForms.push(onlyCjk);
    }
  }
  const primary = allForms[0] || '';
  const variants = allForms.slice(1);
  return { primary, variants };
}

function main() {
  if (!fs.existsSync(RAW_PATH)) {
    throw new Error(`Missing ${RAW_PATH}. Run import-zhongchinese-pdfs.py first.`);
  }
  const { detectedFiles, rows } = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'));

  // Load local CC-CEDICT for cross-reference & pinyin/meaning repair
  const cedictMap = new Map();
  if (fs.existsSync(CEDICT_PATH)) {
    const cedict = JSON.parse(fs.readFileSync(CEDICT_PATH, 'utf8'));
    for (const e of cedict) {
      if (!cedictMap.has(e.t)) cedictMap.set(e.t, e);
    }
  }

  let repairedPinyinCount = 0;
  const dedup = new Map();

  for (const row of rows) {
    const { primary, variants } = cleanTraditionalAndVariants(row.traditional);
    if (!primary) continue;

    let py = (row.pinyin || '').trim();
    let en = (row.english || '').replace(/\s+/g, ' ').trim();
    let pos = (row.pos || '').replace(/\s+/g, '').trim();

    // Check if pinyin needs repair (empty, contains CJK/Bopomofo, broken glyph, or conflicts with Taiwan MOE override)
    const needsRepair =
      !py ||
      hasCjkOrBopomofo(py) ||
      /[^\x20-\x7EāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜ'’\-\s,/]/.test(py) ||
      Boolean(TAIWAN_OVERRIDES[primary]);

    const cedictHit = cedictMap.get(primary);

    if (needsRepair) {
      if (TAIWAN_OVERRIDES[primary]) {
        py = TAIWAN_OVERRIDES[primary];
      } else if (cedictHit?.p) {
        py = cedictHit.p;
      } else {
        py = pinyinPro(primary, { toneType: 'symbol', separator: ' ' });
      }
      repairedPinyinCount++;
    } else {
      // Ensure space-separated syllables when PDF joined them (e.g. zhōngguó -> zhōng guó)
      const chars = Array.from(primary);
      const existingParts = py.split(/\s+/).filter(Boolean);
      if (existingParts.length !== chars.length) {
        if (cedictHit?.p && stripMarks(cedictHit.p) === stripMarks(py)) {
          py = cedictHit.p;
        } else {
          const genPy = pinyinPro(primary, { toneType: 'symbol', separator: ' ' });
          if (stripMarks(genPy) === stripMarks(py)) {
            py = genPy;
          }
        }
      }
    }

    // Final safety guarantee: zero CJK in pinyin
    if (hasCjkOrBopomofo(py)) {
      py = pinyinPro(primary, { toneType: 'symbol', separator: ' ' });
      repairedPinyinCount++;
    }

    if (!en && cedictHit?.e) {
      en = cedictHit.e;
    }
    if (!en) continue;

    const zy = py
      .split(/\s+/)
      .filter(Boolean)
      .map((s) => pySylToZhuyin(s))
      .filter(Boolean)
      .join(' ');

    const pn = stripMarks(py);
    const primaryPos = (pos.split('/')[0] || 'N').slice(0, 12);
    const dedupKey = `${primary}|${pn}|${primaryPos}`;

    if (!dedup.has(dedupKey)) {
      dedup.set(dedupKey, {
        id: `tocfl-${row.tocflLevel.toLowerCase()}-${dedup.size + 1}`,
        t: primary,
        v: variants.length ? variants : undefined,
        p: py,
        pn,
        z: zy,
        e: en,
        pos: pos || 'N',
        l: row.tocflLevel,
        b: row.band,
      });
    } else if (variants.length) {
      const ex = dedup.get(dedupKey);
      const merged = new Set([...(ex.v || []), ...variants]);
      ex.v = Array.from(merged);
    }
  }

  const finalList = Array.from(dedup.values());
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(finalList), 'utf8');

  // Audit report
  const byLevel = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
  let remainingCjkPy = 0;
  let emptyFieldCount = 0;
  for (const item of finalList) {
    byLevel[item.l] = (byLevel[item.l] || 0) + 1;
    if (hasCjkOrBopomofo(item.p)) remainingCjkPy++;
    if (!item.t || !item.e) emptyFieldCount++;
  }

  console.log('=== TOCFL A1-C2 EXTRACTION & REPAIR REPORT ===');
  console.log('Detected files:', detectedFiles);
  console.log('Counts by level:', byLevel, 'GRAND TOTAL:', finalList.length);
  console.log('Repaired Pinyin cells:', repairedPinyinCount);
  console.log('Remaining CJK in pinyin:', remainingCjkPy, '| Empty trad/en:', emptyFieldCount);

  for (const probe of ['著急', '垃圾', '台灣', '小孩', '行', '中級']) {
    const hits = finalList.filter((x) => x.t === probe || (x.v && x.v.includes(probe)));
    console.log(`Spot-check [${probe}]:`, hits.map((h) => `${h.t} (${h.p} / ${h.z} / ${h.pos} / ${h.l})`));
  }
}

main();
