#!/usr/bin/env python3
"""
OCAC TCML Basic & Intermediate Curriculum Extractor for TaiFlow (台流中文).
Extracts Vocabulary, Grammar, and Lesson Dialogues/Essays from:
  - 《來！學華語》 Books 1–6 (LLM-B1..LLM-B6)
  - 《五百字說華語》 (SM-500)
  - 《一千字說華語》 (SM-1000)
Outputs clean structured JSON to .cache/tcml-extracted.json for merging via scripts/merge-tcml-corpus.mjs.
"""
import json
import os
import re
import sys
import fitz
import numpy as np

BASE_DIR = os.getcwd()
CACHE_DIR = os.path.join(BASE_DIR, ".cache")
os.makedirs(CACHE_DIR, exist_ok=True)
OUT_PATH = os.path.join(CACHE_DIR, "tcml-extracted.json")

BOOKS = [
    {
        "code": "LLM-B1",
        "title": "來！學華語 第一冊",
        "shortTitle": "來！學華語 B1",
        "tocflLevel": "Novice 1",
        "file": "084.來學華語課本第一冊.pdf",
        "audioUrl": "https://www.huayuworld.org/upload/eBookstore/media/來學華語/084.來學華語課本第一冊_音檔.zip",
        "pageUrl": "https://taiwancenter.taiwan-world.net/material/basic/content/53",
        "vocabIdxStart": 174,
        "vocabIdxEnd": 192,
        "gramStarts": [16, 28, 40, 56, 72, 88, 105, 121, 137, 155],
        "lessonStarts": [14, 26, 38, 54, 70, 86, 103, 119, 135, 153],
        "hasCleanText": False,
    },
    {
        "code": "LLM-B2",
        "title": "來！學華語 第二冊",
        "shortTitle": "來！學華語 B2",
        "tocflLevel": "A1",
        "file": "087.來學華語課本第二冊.pdf",
        "audioUrl": "https://www.huayuworld.org/upload/eBookstore/media/來學華語/087.來學華語課本第二冊_音檔.zip",
        "pageUrl": "https://taiwancenter.taiwan-world.net/material/basic/content/69",
        "vocabIdxStart": 180,
        "vocabIdxEnd": 198,
        "gramStarts": [17, 33, 51, 69, 83, 97, 115, 129, 143, 157],
        "lessonStarts": [14, 30, 48, 66, 80, 94, 112, 126, 140, 154],
        "hasCleanText": False,
    },
    {
        "code": "LLM-B3",
        "title": "來！學華語 第三冊",
        "shortTitle": "來！學華語 B3",
        "tocflLevel": "A2",
        "file": "092.來學華語課本第三冊.pdf",
        "audioUrl": "https://www.huayuworld.org/upload/eBookstore/media/來學華語/092.課本第三冊_音訊.zip",
        "pageUrl": "https://taiwancenter.taiwan-world.net/material/basic/content/73",
        "vocabIdxStart": 201,
        "vocabIdxEnd": 220,
        "gramStarts": [18, 34, 50, 68, 86, 102, 122, 138, 154, 172],
        "lessonStarts": [14, 30, 46, 64, 82, 98, 118, 134, 150, 168],
        "hasCleanText": False,
    },
    {
        "code": "LLM-B4",
        "title": "來！學華語 第四冊",
        "shortTitle": "來！學華語 B4",
        "tocflLevel": "B1",
        "file": "095.來學華語課本第四冊.pdf",
        "audioUrl": "https://www.huayuworld.org/upload/eBookstore/media/%E4%BE%86%E5%AD%B8%E8%8F%AF%E8%AA%9E/095.%E4%BE%86%E5%AD%B8%E8%8F%AF%E8%AA%9E%E8%AA%B2%E6%9C%AC%E7%AC%AC%E5%9B%9B%E5%86%8A%E9%9F%B3%E8%A8%8A.zip",
        "pageUrl": "https://taiwancenter.taiwan-world.net/material/intermediate/content/74",
        "vocabIdxStart": 214,
        "vocabIdxEnd": 235,
        "gramStarts": [18, 32, 51, 73, 90, 110, 133, 151, 169, 184],
        "lessonStarts": [13, 27, 46, 68, 85, 105, 128, 146, 164, 179],
        "hasCleanText": True,
    },
    {
        "code": "LLM-B5",
        "title": "來！學華語 第五冊",
        "shortTitle": "來！學華語 B5",
        "tocflLevel": "B1",
        "file": "來學華語課本第五冊.pdf",
        "audioUrl": "https://www.huayuworld.org/upload/eBookstore/media/來學華語/來學華語第五冊_音檔.zip",
        "pageUrl": "https://taiwancenter.taiwan-world.net/material/intermediate/content/99",
        "vocabIdxStart": 178,
        "vocabIdxEnd": 203,
        "gramStarts": [22, 38, 54, 71, 88, 105, 122, 139, 157, 173],
        "lessonStarts": [12, 28, 44, 61, 78, 95, 112, 129, 147, 163],
        "hasCleanText": True,
    },
    {
        "code": "LLM-B6",
        "title": "來！學華語 第六冊",
        "shortTitle": "來！學華語 B6",
        "tocflLevel": "B2",
        "file": "來學華語課本第六冊.pdf",
        "audioUrl": "https://www.huayuworld.org/upload/eBookstore/media/來學華語/來學華語第六冊_音檔.zip",
        "pageUrl": "https://taiwancenter.taiwan-world.net/material/intermediate/content/112",
        "vocabIdxStart": 204,
        "vocabIdxEnd": 231,
        "gramStarts": [22, 38, 57, 74, 92, 109, 127, 141, 159, 176, 198],
        "lessonStarts": [12, 28, 47, 64, 82, 99, 117, 131, 149, 166, 187],
        "hasCleanText": True,
    },
]

CJK_RE = re.compile(r"[\u4e00-\u9fff]")
PURE_CJK_WORD_RE = re.compile(r"^[\u4e00-\u9fff（）()/、…·A-Za-z0-9]+$")
LESSON_CODE_RE = re.compile(r"^(\d{1,2})-(?:專-|補-)?(\d{1,3})$")

# Load master vocab + cedict keys to validate real Traditional Chinese words
VALID_TW_WORDS = set()
VALID_TW_CHARS = set()
try:
    with open(os.path.join(BASE_DIR, "public/data/tocfl-master-2026.json"), "r", encoding="utf-8") as f:
        for row in json.load(f):
            t = row.get("traditional", "")
            if t:
                VALID_TW_WORDS.add(t)
                for ch in t:
                    if CJK_RE.match(ch):
                        VALID_TW_CHARS.add(ch)
except Exception:
    pass

try:
    with open(os.path.join(BASE_DIR, "public/data/cedict-tw.json"), "r", encoding="utf-8") as f:
        for row in json.load(f):
            t = row.get("t", "")
            if t:
                VALID_TW_WORDS.add(t)
                for ch in t:
                    if CJK_RE.match(ch):
                        VALID_TW_CHARS.add(ch)
except Exception:
    pass


def is_clean_tw_cjk(text: str) -> bool:
    """Reject CID-garbled CJK strings by verifying >80% of CJK chars exist in known Traditional corpus."""
    chars = CJK_RE.findall(text or "")
    if not chars:
        return False
    if not VALID_TW_CHARS:
        return True
    known = sum(1 for c in chars if c in VALID_TW_CHARS)
    return (known / len(chars)) >= 0.85


def decode_caesar_minus3(s: str) -> str:
    """Decode the +3 ASCII Caesar-shifted embedded Latin font found on some B1-B3 pages."""
    out = []
    for ch in s:
        o = ord(ch)
        if ch == "\ufb01" or ch == "\u00bf":  # fi ligature
            out.append("fi")
        elif ch == "\u0d76":  # ffi ligature
            out.append("ffi")
        elif ch == "\u0d75":  # ff ligature
            out.append("ff")
        elif ch == "\u00b6":
            out.append("'")
        elif 35 <= o <= 125:
            out.append(chr(o - 3))
        else:
            out.append(ch)
    return "".join(out)


def maybe_decode_english(s: str) -> str:
    s = re.sub(r"\s+", " ", s or "").strip()
    if not s:
        return ""
    # Heuristic: Caesar-shifted strings often have >SDVVLYH, VHQWHQFH, R൶FH, or lots of uppercase consonants
    if any(tok in s for tok in ["VHQ", "R\u0d76", "SDVV", "PHDV", "GH\u00bf", "JRRG", "VWHD", "3ROL", ">", "@", "\u00bf", "\u0d76", "\u0d75"]):
        dec = decode_caesar_minus3(s)
        # Keep decoded if it looks more like real English
        if sum(c.isalpha() and c.islower() for c in dec) >= sum(c.isalpha() and c.islower() for c in s):
            return dec.strip()
    return s


def extract_vocab_index(doc, book):
    """Extract clean Traditional Chinese vocabulary from the Appendix 生詞索引."""
    items = []
    seen = set()
    for pno in range(book["vocabIdxStart"], min(book["vocabIdxEnd"] + 1, len(doc) + 1)):
        lines = [ln.strip() for ln in doc[pno - 1].get_text("text").splitlines() if ln.strip()]
        # Scan for lesson code anchors like "7-6", "10-專-1", "3-18"
        for i, ln in enumerate(lines):
            m = LESSON_CODE_RE.match(ln)
            if not m:
                continue
            lesson_num = int(m.group(1))
            # Walk backwards up to 6 lines to find the Traditional Chinese entry and English gloss
            trad = ""
            eng_parts = []
            for back in range(1, min(7, i + 1)):
                prev = lines[i - back]
                if LESSON_CODE_RE.match(prev):
                    break
                if prev in ("Pinyin", "Traditional", "Characters", "English", "Lesson", "Number", "Vocabulary Index", "生詞", "索引"):
                    break
                if len(prev) == 1 and prev.isupper():
                    break
                # Check if this line is clean Traditional Chinese (not simplified/garbled)
                cjk_chars = CJK_RE.findall(prev)
                if cjk_chars and len(cjk_chars) >= max(1, len(prev) * 0.5):
                    if is_clean_tw_cjk(prev) and not trad:
                        # In B4-B6 both Traditional and Simplified lines appear; Traditional is the UPPER one
                        trad = prev
                    elif is_clean_tw_cjk(prev) and trad:
                        # Upper CJK line is Traditional! Replace trad with the upper one
                        trad = prev
                else:
                    # Could be English or Pinyin
                    if not trad:
                        eng_parts.insert(0, prev)
            if not trad:
                continue
            # Clean trad: remove stray parens/digits/spaces
            trad_clean = re.sub(r"\s+", "", trad)
            trad_clean = re.sub(r"[？?！!。，,]", "", trad_clean)
            if not CJK_RE.search(trad_clean) or len(trad_clean) > 12:
                continue
            eng = maybe_decode_english(" ".join(eng_parts))
            # Filter out obvious garbage English
            if len(eng) > 120:
                eng = eng[:120]
            key = (trad_clean, lesson_num)
            if key in seen:
                continue
            seen.add(key)
            items.append({
                "traditional": trad_clean,
                "english": eng,
                "book": book["code"],
                "bookShort": book["shortTitle"],
                "lessonNumber": lesson_num,
                "textbookTag": f"{book['shortTitle']}·L{lesson_num}",
                "tocflLevel": book["tocflLevel"],
            })
    return items


def extract_grammar_from_book(doc, book):
    """Extract official Grammar points from every lesson's 語法 / 文法／句型 section."""
    gram_items = []
    seen_patterns = set()
    starts = book["gramStarts"]
    for idx, start_p in enumerate(starts):
        lesson_num = idx + 1
        end_p = min(start_p + 6, len(doc) + 1)
        if idx + 1 < len(book["lessonStarts"]):
            end_p = min(end_p, book["lessonStarts"][idx + 1])

        full_lines = []
        for pno in range(start_p, end_p):
            txt = doc[pno - 1].get_text("text")
            if "問題與討論" in txt or "文化單元" in txt or "課室活動" in txt or "任務一" in txt:
                # Only keep text before these post-grammar sections
                for stop in ["問題與討論", "文化單元", "課室活動", "任務一"]:
                    if stop in txt:
                        txt = txt.split(stop)[0]
                full_lines.extend([l.strip() for l in txt.splitlines() if l.strip()])
                break
            full_lines.extend([l.strip() for l in txt.splitlines() if l.strip()])

        # Strategy: Books 5 & 6 have clean blocks like:
        #   "1" / "文法／句型..." / "無論wúlùn…都dōu…  whether [A or B]"
        #   and numbered examples "(1) ..." "(2) ..." "(3) ..."
        # Books 1-4 have clean Chinese examples "(1) 我姓王。" and pattern headers like "姓[uQJ / 叫MLjR"
        examples_buf = []
        current_ex = ""
        current_ex_en = ""
        patterns_found = []

        # Collect blocks by scanning for "(1)" markers (each grammar point starts with (1)!)
        blocks = []
        cur_block = {"lines": []}
        for ln in full_lines:
            if ln.startswith("(1)"):
                if cur_block["lines"]:
                    blocks.append(cur_block)
                cur_block = {"lines": [ln]}
            else:
                cur_block["lines"].append(ln)
        if cur_block["lines"]:
            blocks.append(cur_block)

        for b_idx, blk in enumerate(blocks):
            lines = blk["lines"]
            if not any(l.startswith("(1)") for l in lines):
                continue

            # Extract example sentences (1), (2), (3), (4)
            examples = []
            cur_zh = ""
            cur_en = ""
            in_exercise = False
            header_candidates = []

            for i, ln in enumerate(lines):
                if ln.startswith("練習") or ln.startswith("Exercise"):
                    in_exercise = True
                    continue
                if in_exercise:
                    # After Exercise, the NEXT grammar point's title often appears at the bottom of the block in B5/B6!
                    if any(w in ln for w in ["…", "／", "+", "V", "N", "Adj", "把", "被", "連", "才", "就", "越", "既", "不", "無", "此", "甚", "而", "雖", "卻", "由", "隨", "根", "對", "以", "讓", "使", "給", "的", "了", "過", "著", "得"]):
                        if CJK_RE.search(ln) and is_clean_tw_cjk(ln) and len(ln) <= 75 and not ln.startswith("1 ") and not ln.startswith("2 ") and "A：" not in ln and "B：" not in ln and "　　　" not in ln and "圖片來源" not in ln and not ln.startswith("▲"):
                            header_candidates.append(ln)
                    continue

                m_ex = re.match(r"^\((\d)\)\s*(.+)$", ln)
                if m_ex:
                    if cur_zh:
                        examples.append({"zh": cur_zh, "en": maybe_decode_english(cur_en)})
                    cur_zh = m_ex.group(2).strip()
                    cur_en = ""
                elif cur_zh:
                    # Continuation of Chinese example or English translation
                    if CJK_RE.search(ln) and not re.match(r"^[A-Za-z]", ln):
                        if is_clean_tw_cjk(ln) and len(ln) < 45 and not ln.startswith("▲") and "圖片來源" not in ln:
                            if not cur_en:
                                cur_zh += ln
                    elif re.match(r"^[A-Za-z\"'(]", ln) and not re.search(r"[\u0250-\u02af\u0300-\u036f]", ln):
                        # English translation line (not Caesar pinyin)
                        dec = maybe_decode_english(ln)
                        if sum(c.isalpha() for c in dec) > 5 and not any(tok in ln for tok in ["[uQJ", "MLjR", "Zԁ", "QtQ"]):
                            cur_en = (cur_en + " " + dec).strip()

            if cur_zh:
                examples.append({"zh": cur_zh, "en": maybe_decode_english(cur_en)})

            # Clean examples: keep only clean Traditional Chinese examples
            clean_examples = []
            for ex in examples:
                zh = re.sub(r"\s+", "", ex["zh"])
                if CJK_RE.search(zh) and is_clean_tw_cjk(zh) and len(zh) >= 3 and len(zh) <= 90:
                    clean_examples.append({"zh": zh, "en": ex["en"][:180]})

            if not clean_examples:
                continue

            # Determine pattern title from header_candidates of THIS block (in B5/B6, title is at end of same block!)
            raw_title = ""
            if header_candidates:
                raw_title = header_candidates[-1]
            # Parse pattern and meaning from raw_title
            pattern_str = ""
            meaning_str = ""
            if raw_title:
                # Split on full-width space or multiple spaces between Chinese/Pinyin and English
                parts = re.split(r"\u3000+|\s{2,}", raw_title, maxsplit=1)
                p_raw = parts[0]
                m_raw = parts[1] if len(parts) > 1 else ""
                # Strip inline pinyin from pattern like "無論wúlùn…都dōu…" -> "無論…都…"
                pattern_str = re.sub(r"[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+(?![\+\s]*[A-Za-z])", "", p_raw)
                # Preserve grammar slot letters V, N, S, O, A, B, M, Adj, Adv, VP, NP
                pattern_str = re.sub(r"[^A-Z\u4e00-\u9fff…/／\+\-（）()、\s]", "", p_raw)
                # Better: strip lowercase pinyin syllables while keeping uppercase grammar symbols (V, N, S, A, B, O)
                pattern_str = re.sub(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü'’]+", "", p_raw)
                pattern_str = re.sub(r"\s+", " ", pattern_str).strip()
                meaning_str = maybe_decode_english(m_raw).strip()

            # Fallback pattern extraction if header wasn't matched (common in B1-B4)
            if not pattern_str or not CJK_RE.search(pattern_str):
                # Look for short Chinese-containing title line in lines after examples
                for ln in lines:
                    if ("to " in ln.lower() or "…" in ln or "/" in ln) and CJK_RE.search(ln) and is_clean_tw_cjk(ln) and len(ln) < 55 and not ln.startswith("("):
                        p_clean = re.sub(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü'’\[\]0-9]+", "", ln).strip()
                        if 1 <= len(CJK_RE.findall(p_clean)) <= 10:
                            pattern_str = p_clean
                            break

            if not pattern_str or not CJK_RE.search(pattern_str) or not is_clean_tw_cjk(pattern_str):
                continue

            pattern_str = pattern_str.strip(" .，,：:。")
            if len(pattern_str) > 36:
                pattern_str = pattern_str[:36]

            key = (book["code"], lesson_num, pattern_str)
            if key in seen_patterns:
                continue
            seen_patterns.add(key)

            gram_items.append({
                "pattern": pattern_str,
                "meaning": meaning_str or f"{book['shortTitle']} Lesson {lesson_num} grammar pattern",
                "book": book["code"],
                "bookShort": book["shortTitle"],
                "lessonNumber": lesson_num,
                "textbookTag": f"{book['shortTitle']}·L{lesson_num}",
                "tocflLevel": book["tocflLevel"],
                "examples": clean_examples[:3],
            })

    return gram_items


def extract_lessons_clean_unicode(doc, book):
    """Extract full clean Unicode lesson dialogues/essays + English translations from Books 4, 5, 6."""
    lessons = []
    starts = book["lessonStarts"]
    for idx, start_p in enumerate(starts):
        lesson_num = idx + 1
        next_gram = book["gramStarts"][idx] if idx < len(book["gramStarts"]) else start_p + 8

        title_zh = ""
        title_en = ""
        zh_paras = []
        en_paras = []

        for pno in range(start_p, min(next_gram, len(doc) + 1)):
            txt = doc[pno - 1].get_text("text")
            if "生詞" in txt and "Vocabulary" in txt:
                break
            if "拼音課文" in txt or "Text in Pinyin" in txt:
                continue

            lines = [l.strip() for l in txt.splitlines() if l.strip()]

            # First page of lesson has title
            if pno == start_p:
                for l in lines:
                    if CJK_RE.search(l) and is_clean_tw_cjk(l) and not l.startswith("Lesson") and not l.startswith("第") and "圖片來源" not in l and "▼" not in l and "▲" not in l and not title_zh:
                        if 2 <= len(l) <= 24:
                            title_zh = l
                    elif re.match(r"^[A-Z][A-Za-z0-9\s,'\-:?!&]+$", l) and not l.startswith("Lesson") and not title_en:
                        if 3 <= len(l) <= 65:
                            title_en = l

            if "英文課文" in txt or "Text in English" in txt or (
                sum(c.isalpha() and c.isascii() for c in txt) > 350 and len(CJK_RE.findall(txt)) < 15
            ):
                # English translation page
                en_lines = []
                for l in lines:
                    if l.startswith("Lesson ") or l.isdigit() or "英文課文" in l or "Text in English" in l:
                        continue
                    if l == title_en:
                        continue
                    en_lines.append(l)
                if en_lines:
                    en_paras.append(" ".join(en_lines))
                continue

            # Chinese text page (skip single-char vertical ruby/simplified hint lines!)
            page_zh = []
            for l in lines:
                if l.isdigit() or l.startswith("Lesson") or l.startswith("第") or "圖片來源" in l or "▼" in l or "▲" in l or "課文" in l:
                    continue
                if l == title_zh or l == title_en:
                    continue
                # Skip single-character hint lines (from the simplified-character side column)
                cjk_n = len(CJK_RE.findall(l))
                if cjk_n >= 4 and is_clean_tw_cjk(l):
                    # Skip Pinyin lines
                    if sum(c.isascii() and c.isalpha() for c in l) > cjk_n * 1.5:
                        continue
                    page_zh.append(l)
            if page_zh:
                zh_paras.append("".join(page_zh))

        full_zh = "\n".join(zh_paras).strip()
        full_en = "\n".join(en_paras).strip()
        if len(CJK_RE.findall(full_zh)) >= 30:
            # Split into sentences/lines for Speaking Coach & Reading Lab
            raw_sents = [s.strip() for s in re.split(r"(?<=[。！？!?])", full_zh.replace("\n", "")) if len(CJK_RE.findall(s)) >= 4]
            lessons.append({
                "id": f"tcml-{book['code'].lower()}-l{lesson_num}",
                "book": book["code"],
                "bookShort": book["shortTitle"],
                "lessonNumber": lesson_num,
                "textbookTag": f"{book['shortTitle']}·L{lesson_num}",
                "tocflLevel": book["tocflLevel"],
                "titleZh": title_zh or f"{book['shortTitle']} 第{lesson_num}課",
                "titleEn": title_en or f"Lesson {lesson_num}",
                "kind": "reading" if book["code"] in ("LLM-B5", "LLM-B6") else "dialogue",
                "content": full_zh[:1800],
                "englishTranslation": full_en[:1800],
                "sentences": raw_sents[:14],
                "audioUrl": book["audioUrl"],
            })
    return lessons


def ocr_page_lines(ocr, doc, pno, dpi=135):
    pix = doc[pno - 1].get_pixmap(dpi=dpi)
    img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    res, _ = ocr(img)
    return [r[1].strip() for r in (res or []) if r[1].strip()]


def extract_ocr_lessons_b1_b3(ocr, doc, book):
    """Use RapidOCR on the dialogue page of each lesson in Books 1-3 to bypass CID font encoding."""
    lessons = []
    for idx, start_p in enumerate(book["lessonStarts"]):
        lesson_num = idx + 1
        lines = ocr_page_lines(ocr, doc, start_p, dpi=135)
        title_zh = ""
        dialogue_lines = []
        for l in lines:
            if any(skip in l for skip in ["Lesson", "課文", "Text", "生詞", "Vocabulary"]):
                continue
            cjk_n = len(CJK_RE.findall(l))
            if cjk_n < 2:
                continue
            if not is_clean_tw_cjk(l):
                continue
            if not title_zh and 2 <= cjk_n <= 12 and "：" not in l and "。" not in l:
                title_zh = l
            elif cjk_n >= 3:
                dialogue_lines.append(l)
        if len(dialogue_lines) >= 2:
            lessons.append({
                "id": f"tcml-{book['code'].lower()}-l{lesson_num}",
                "book": book["code"],
                "bookShort": book["shortTitle"],
                "lessonNumber": lesson_num,
                "textbookTag": f"{book['shortTitle']}·L{lesson_num}",
                "tocflLevel": book["tocflLevel"],
                "titleZh": title_zh or f"{book['shortTitle']} 第{lesson_num}課",
                "titleEn": f"{book['shortTitle']} Lesson {lesson_num}",
                "kind": "dialogue",
                "content": "\n".join(dialogue_lines[:12]),
                "englishTranslation": "",
                "sentences": dialogue_lines[:12],
                "audioUrl": book["audioUrl"],
            })
    return lessons


def extract_speak_mandarin_ocr(ocr, code, short_title, tocfl_level, filename, sample_lesson_pages, audio_url):
    """Extract clean vocabulary & conversational dialogues from SM-500 / SM-1000 via RapidOCR."""
    vocab = []
    lessons = []
    seen_v = set()
    doc = fitz.open(os.path.join(BASE_DIR, filename))
    for l_idx, (word_p, conv_p) in enumerate(sample_lesson_pages, start=1):
        if word_p <= len(doc):
            w_lines = ocr_page_lines(ocr, doc, word_p, dpi=130)
            for l in w_lines:
                # Match patterns like "先生（...）husband; Mr." or "王（...）Wang"
                m = re.match(r"^([\u4e00-\u9fff]{1,6})\s*[（(][^）)]*[）)]\s*(.*)$", l)
                if m:
                    hanzi = m.group(1).strip()
                    eng = m.group(2).strip()
                    if is_clean_tw_cjk(hanzi) and hanzi not in seen_v:
                        seen_v.add(hanzi)
                        vocab.append({
                            "traditional": hanzi,
                            "english": eng[:120],
                            "book": code,
                            "bookShort": short_title,
                            "lessonNumber": l_idx,
                            "textbookTag": f"{short_title}·L{l_idx}",
                            "tocflLevel": tocfl_level,
                        })
        if conv_p <= len(doc):
            c_lines = ocr_page_lines(ocr, doc, conv_p, dpi=130)
            zh_sents = []
            en_sents = []
            for l in c_lines:
                if any(s in l for s in ["五百字", "一千字", "Speak Mandarin", "EXTENDED", "拼音", "中英版", "應"]):
                    continue
                cjk_n = len(CJK_RE.findall(l))
                if cjk_n >= 4 and is_clean_tw_cjk(l):
                    zh_sents.append(l)
                elif cjk_n == 0 and re.match(r"^[A-Z][A-Za-z\s:.,?!'\"-]+$", l) and len(l) > 8:
                    en_sents.append(l)
            if len(zh_sents) >= 2:
                lessons.append({
                    "id": f"tcml-{code.lower()}-l{l_idx}",
                    "book": code,
                    "bookShort": short_title,
                    "lessonNumber": l_idx,
                    "textbookTag": f"{short_title}·L{l_idx}",
                    "tocflLevel": tocfl_level,
                    "titleZh": zh_sents[0][:20],
                    "titleEn": f"{short_title} Lesson {l_idx}",
                    "kind": "dialogue",
                    "content": "\n".join(zh_sents[:10]),
                    "englishTranslation": "\n".join(en_sents[:10]),
                    "sentences": zh_sents[:10],
                    "audioUrl": audio_url,
                })
    doc.close()
    return vocab, lessons


def main():
    from rapidocr_onnxruntime import RapidOCR
    ocr = RapidOCR()

    all_vocab = []
    all_grammar = []
    all_lessons = []
    report = {}

    for book in BOOKS:
        fpath = os.path.join(BASE_DIR, book["file"])
        if not os.path.exists(fpath):
            print(f"[SKIP] Missing {book['file']}")
            continue
        doc = fitz.open(fpath)
        v_items = extract_vocab_index(doc, book)
        g_items = extract_grammar_from_book(doc, book)
        if book["hasCleanText"]:
            l_items = extract_lessons_clean_unicode(doc, book)
        else:
            l_items = extract_ocr_lessons_b1_b3(ocr, doc, book)
        doc.close()

        all_vocab.extend(v_items)
        all_grammar.extend(g_items)
        all_lessons.extend(l_items)
        report[book["code"]] = {
            "file": book["file"],
            "vocab": len(v_items),
            "grammar": len(g_items),
            "lessons": len(l_items),
        }
        print(f"[{book['code']}] vocab={len(v_items)} grammar={len(g_items)} lessons={len(l_items)}", flush=True)

    # Extract SM-500 (《五百字說華語》) across 15 core lessons (every ~14 pages)
    sm500_file = "002.五百字說華語中英文版(簡化字對照版).pdf"
    if os.path.exists(os.path.join(BASE_DIR, sm500_file)):
        sm500_pairs = [(8 + i * 14, 12 + i * 14) for i in range(15)]
        v500, l500 = extract_speak_mandarin_ocr(
            ocr,
            "SM-500",
            "五百字說華語",
            "A1",
            sm500_file,
            sm500_pairs,
            "https://www.huayuworld.org/upload/eBookstore/media/%E4%BA%94%E7%99%BE%E5%AD%97%E8%AA%AA%E8%8F%AF%E8%AA%9E%E8%AA%B2%E6%96%87%E9%9F%B3%E6%AA%94/%E4%BA%94%E7%99%BE%E5%AD%97%E8%AA%AA%E8%8F%AF%E8%AA%9E%E8%AA%B2%E6%96%87%E9%9F%B3%E6%AA%94.zip",
        )
        all_vocab.extend(v500)
        all_lessons.extend(l500)
        report["SM-500"] = {"file": sm500_file, "vocab": len(v500), "grammar": 0, "lessons": len(l500)}
        print(f"[SM-500] vocab={len(v500)} lessons={len(l500)}", flush=True)

    # Extract SM-1000 (《一千字說華語》) across 15 core lessons
    sm1000_file = "014.一千字說華語中英文版(簡化字對照版).pdf"
    if os.path.exists(os.path.join(BASE_DIR, sm1000_file)):
        sm1000_pairs = [(12 + i * 12, 15 + i * 12) for i in range(15)]
        v1000, l1000 = extract_speak_mandarin_ocr(
            ocr,
            "SM-1000",
            "一千字說華語",
            "A2",
            sm1000_file,
            sm1000_pairs,
            "https://taiwancenter.taiwan-world.net/material/intermediate/content/67",
        )
        all_vocab.extend(v1000)
        all_lessons.extend(l1000)
        report["SM-1000"] = {"file": sm1000_file, "vocab": len(v1000), "grammar": 0, "lessons": len(l1000)}
        print(f"[SM-1000] vocab={len(v1000)} lessons={len(l1000)}", flush=True)

    payload = {
        "report": report,
        "vocab": all_vocab,
        "grammar": all_grammar,
        "lessons": all_lessons,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"Saved {OUT_PATH} | total vocab={len(all_vocab)} grammar={len(all_grammar)} lessons={len(all_lessons)}")


if __name__ == "__main__":
    main()
