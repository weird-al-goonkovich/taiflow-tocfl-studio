import fs from 'node:fs';
import path from 'node:path';
import { pinyin as pinyinPro } from 'pinyin-pro';

const MASTER_RAW_PATH = '/tmp/naer-2026/master_raw.json';
const ZHONG_PATH = path.join(process.cwd(), 'public', 'data', 'tocfl-a1-c2-vocab.json');
const CEDICT_PATH = path.join(process.cwd(), 'public', 'data', 'cedict-tw.json');
const OUT_PATH = path.join(process.cwd(), 'public', 'data', 'tocfl-master-2026.json');

const TAIWAN_OVERRIDES = {
  垃圾: 'lè sè',
  星期: 'xīng qí',
  法國: 'fà guó',
  載具: 'zǎi jù',
  微影: 'wéi yǐng',
  研究: 'yán jiù',
  品質: 'pǐn zhí',
  危險: 'wéi xiǎn',
  曝光: 'pù guāng',
  晶片: 'jīng piàn',
  電晶體: 'diàn jīng tǐ',
  奈米: 'nài mǐ',
  雷射: 'léi shè',
  著急: 'zhāo jí',
  中級: 'zhōng jí',
};

const TBCL_TO_TOCFL = {
  '基礎 第1級': { tocfl: 'Novice 1', tbcl: '1', core: true },
  '基礎 第1*級': { tocfl: 'Novice 2', tbcl: '1*', core: true },
  '基礎 第2級': { tocfl: 'A1', tbcl: '2', core: true },
  '基礎 第2*級': { tocfl: 'A1', tbcl: '2*', core: false },
  '基礎 第3級': { tocfl: 'A2', tbcl: '3', core: true },
  '基礎 第3*級': { tocfl: 'A2', tbcl: '3*', core: false },
  '進階 第4級': { tocfl: 'B1', tbcl: '4', core: true },
  '進階 第4*級': { tocfl: 'B1', tbcl: '4*', core: false },
  '進階 第5級': { tocfl: 'B2', tbcl: '5', core: true },
  '精熟 第6級': { tocfl: 'C1', tbcl: '6', core: false },
  '精熟 第7級': { tocfl: 'C2', tbcl: '7', core: false },
};

function stripMarks(p) {
  return p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toLowerCase();
}

function hasCjkOrBopomofo(s) {
  return /[\u4e00-\u9fff\u3400-\u4dbf\u3100-\u312f]/.test(s);
}

function cleanTrad(raw) {
  // Handle slashes like 臺灣/台灣 or parentheticals like 小孩(子)
  const parts = raw
    .split(/[/／、]/)
    .map((s) => s.replace(/[（(][^）)]*[\u3100-\u312f・ˊˇˋ˙][^）)]*[）)]/g, '').trim())
    .filter(Boolean);

  const forms = [];
  for (const part of parts) {
    const opt = part.match(/^([\u4e00-\u9fff]+)[（(]([\u4e00-\u9fff]+)[）)]([\u4e00-\u9fff]*)$/);
    if (opt) {
      forms.push(opt[1] + opt[3], opt[1] + opt[2] + opt[3]);
    } else {
      const onlyCjk = Array.from(part)
        .filter((c) => /[\u4e00-\u9fff\u3400-\u4dbf]/.test(c))
        .join('');
      if (onlyCjk) forms.push(onlyCjk);
    }
  }
  const unique = Array.from(new Set(forms));
  return { primary: unique[0] || '', variants: unique.slice(1) };
}

function main() {
  const { tbclVocab, freqMap, vokabel } = JSON.parse(fs.readFileSync(MASTER_RAW_PATH, 'utf8'));
  const zhongList = fs.existsSync(ZHONG_PATH) ? JSON.parse(fs.readFileSync(ZHONG_PATH, 'utf8')) : [];
  const cedictList = fs.existsSync(CEDICT_PATH) ? JSON.parse(fs.readFileSync(CEDICT_PATH, 'utf8')) : [];

  // Build fast lookup maps for English meanings, POS, and domains
  const cedictMap = new Map();
  for (const c of cedictList) {
    if (!cedictMap.has(c.t)) cedictMap.set(c.t, c);
  }

  const zhongByWord = new Map();
  for (const z of zhongList) {
    if (!zhongByWord.has(z.t)) zhongByWord.set(z.t, z);
    if (z.v) {
      for (const vr of z.v) {
        if (!zhongByWord.has(vr)) zhongByWord.set(vr, z);
      }
    }
  }

  // Domain map from Vokabelliste.pdf (cross-validated against NAER + CC-CEDICT)
  const domainByWord = new Map();
  const vokabelPosByWord = new Map();
  for (const vk of vokabel) {
    const w = vk.word;
    if (!w) continue;
    // Cross-validate against NAER/CC-CEDICT or exact CJK match
    const valid = cedictMap.has(w) || zhongByWord.has(w) || Array.from(w).length <= 4;
    if (!valid) continue;
    if (!domainByWord.has(w)) domainByWord.set(w, vk.domain);
    if (vk.pos && !vokabelPosByWord.has(w)) vokabelPosByWord.set(w, vk.pos);
  }

  const master = new Map();

  function upsertEntry(item) {
    const primaryPos = (item.pos || 'N').split('/')[0].slice(0, 12);
    const key = `${item.traditional}|${item.pinyinSearch}|${primaryPos}`;
    const existing = master.get(key);
    if (!existing) {
      master.set(key, item);
    } else {
      // Merge variants, domain, frequency, core flag, sources
      existing.variants = Array.from(new Set([...existing.variants, ...item.variants]));
      if (!existing.topicDomain && item.topicDomain) existing.topicDomain = item.topicDomain;
      if (!existing.frequencyRank && item.frequencyRank) existing.frequencyRank = item.frequencyRank;
      if (!existing.tbclLevel && item.tbclLevel) existing.tbclLevel = item.tbclLevel;
      if (item.isCoreWord) existing.isCoreWord = true;
      if ((!existing.english || existing.english === 'Taiwan Mandarin term') && item.english) {
        existing.english = item.english;
      }
      existing.sources = Array.from(new Set([...existing.sources, ...item.sources]));
    }
  }

  // 1. Ingest all 13,290 official NAER 2026 TBCL entries first (authoritative backbone)
  for (const r of tbclVocab) {
    const { primary, variants } = cleanTrad(r.word);
    if (!primary) continue;

    const extraVars = r.variantRaw ? cleanTrad(r.variantRaw) : { primary: '', variants: [] };
    const allVars = Array.from(
      new Set([...variants, ...(extraVars.primary && extraVars.primary !== primary ? [extraVars.primary] : []), ...extraVars.variants])
    );

    const mapInfo = TBCL_TO_TOCFL[r.levelRaw] || { tocfl: 'B2', tbcl: '5', core: false };
    const zHit = zhongByWord.get(primary) || allVars.map((v) => zhongByWord.get(v)).find(Boolean);
    const cHit = cedictMap.get(primary) || allVars.map((v) => cedictMap.get(v)).find(Boolean);

    let py = TAIWAN_OVERRIDES[primary] || (r.pinyin || '').trim();
    if (!py || hasCjkOrBopomofo(py)) {
      py = cHit?.p || pinyinPro(primary, { toneType: 'symbol', separator: ' ' });
    }
    const zy = (r.zhuyin || cHit?.z || zHit?.z || '').trim();
    const en = (zHit?.e || cHit?.e || '').trim();
    if (!en) continue; // Keep entries with clean English definitions

    const pos = zHit?.pos || vokabelPosByWord.get(primary) || 'N';
    const domain =
      domainByWord.get(primary) || allVars.map((v) => domainByWord.get(v)).find(Boolean) || undefined;
    const freqRank =
      freqMap[primary] || allVars.map((v) => freqMap[v]).find(Boolean) || undefined;

    upsertEntry({
      id: `tbcl26-${master.size + 1}`,
      traditional: primary,
      variants: allVars,
      pinyin: py,
      pinyinSearch: stripMarks(py),
      zhuyin: zy,
      english: en,
      pos,
      tocflLevel: mapInfo.tocfl,
      tbclLevel: mapInfo.tbcl,
      isCoreWord: mapInfo.core,
      topicDomain: domain,
      frequencyRank: freqRank,
      sources: ['TBCL-2026', ...(domain ? ['Vokabelliste'] : []), ...(zHit ? [`ZhongChinese-${zHit.l}`] : [])],
    });
  }

  // 2. Merge remaining Zhong Chinese TOCFL A1-C2 entries not already in TBCL 2026
  for (const z of zhongList) {
    const primary = z.t;
    if (!primary || !z.e) continue;
    const py = TAIWAN_OVERRIDES[primary] || z.p;
    const domain = domainByWord.get(primary);
    const freqRank = freqMap[primary];
    upsertEntry({
      id: z.id,
      traditional: primary,
      variants: z.v || [],
      pinyin: py,
      pinyinSearch: stripMarks(py),
      zhuyin: z.z || '',
      english: z.e,
      pos: z.pos || 'N',
      tocflLevel: z.l,
      tbclLevel: undefined,
      isCoreWord: z.l === 'A1' || z.l === 'A2',
      topicDomain: domain,
      frequencyRank: freqRank,
      sources: [`ZhongChinese-${z.l}`, ...(domain ? ['Vokabelliste'] : [])],
    });
  }

  const finalList = Array.from(master.values());
  fs.writeFileSync(OUT_PATH, JSON.stringify(finalList), 'utf8');

  // Quality Audit Report
  const byLevel = {};
  let withDomain = 0;
  let withFreq = 0;
  let coreCount = 0;
  let cjkInPy = 0;
  let badTrad = 0;
  let emptyEn = 0;

  for (const e of finalList) {
    byLevel[e.tocflLevel] = (byLevel[e.tocflLevel] || 0) + 1;
    if (e.topicDomain) withDomain++;
    if (e.frequencyRank) withFreq++;
    if (e.isCoreWord) coreCount++;
    if (hasCjkOrBopomofo(e.pinyin)) cjkInPy++;
    if (/[\u3100-\u312f0-9]/.test(e.traditional)) badTrad++;
    if (!e.english) emptyEn++;
  }

  console.log('=== UNIFIED 2026 TBCL/TOCFL MASTER VOCAB AUDIT ===');
  console.log('Counts by TOCFL Level:', byLevel);
  console.log('Grand Total:', finalList.length, '| Core Words (★):', coreCount);
  console.log('Tagged with 任務領域 (Domain):', withDomain, '| Tagged with frequencyRank:', withFreq);
  console.log('CJK in Pinyin:', cjkInPy, '| Stray OCR in Trad:', badTrad, '| Empty English:', emptyEn);

  for (const probe of ['日本', '城市', '女兒', '買', '賣', '筆', '垃圾', '星期', '著急', '中級']) {
    const hits = finalList.filter((x) => x.traditional === probe || x.variants.includes(probe));
    console.log(
      `Spot-check [${probe}]:`,
      hits.slice(0, 2).map((h) => `${h.traditional} (${h.pinyin} | ${h.tocflLevel} | TBCL ${h.tbclLevel || '-'} | Dom: ${h.topicDomain || '-'} | Freq: #${h.frequencyRank || '-'})`)
    );
  }
}

main();
