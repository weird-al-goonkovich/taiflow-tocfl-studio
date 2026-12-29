#!/usr/bin/env python3
"""
Unified Multi-Source Extractor:
1. Official NAER 2026 CC BY Spreadsheets (TBCL 2026 Vocab, General Frequency List, Hanzi Table, Grammar Table)
2. Local /Users/ampharalpha/Downloads/Chinese/Vokabelliste.pdf (12 official 任務領域)
3. Existing /tmp/taiflow-raw-tocfl.json (6 Zhong Chinese TOCFL A1-C2 PDFs)
Outputs intermediate JSONs to /tmp/naer-2026/ for scripts/finalize-master-vocab.mjs.
"""
import json
import os
import re
import openpyxl
import pdfplumber

SOURCE_DIR = "/Users/ampharalpha/Downloads/Chinese"
NAER_DIR = "/tmp/naer-2026"

OFFICIAL_DOMAINS = [
    "個人資料",
    "工作",
    "教育",
    "房屋與家庭、環境",
    "日常生活",
    "閒暇時間、娛樂",
    "與他人的關係",
    "旅行",
    "健康及身體照護",
    "購物",
    "飲食",
    "其他",
]

VOKABEL_OCR_FIXES = {
    "日日本": "日本",
    "女兒心": "女兒",
    "買點": "買",
    "賣朵": "賣",
    "筆2": "筆",
}

def extract_tbcl_vocab():
    path = os.path.join(NAER_DIR, "tbcl_2026_vocab.xlsx")
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = []
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        word = str(r[1] or "").strip()
        level_raw = str(r[2] or "").strip()
        zhuyin = str(r[3] or "").strip()
        pinyin = str(r[4] or "").strip()
        variant_raw = str(r[5] or "").strip()
        if not word:
            continue
        rows.append({
            "word": word,
            "levelRaw": level_raw,
            "zhuyin": zhuyin,
            "pinyin": pinyin,
            "variantRaw": variant_raw,
        })
    wb.close()
    print(f"NAER TBCL 2026 Vocab: {len(rows)} rows")
    return rows

def extract_frequency_list():
    path = os.path.join(NAER_DIR, "freq_2026.xlsx")
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb[wb.sheetnames[0]]
    freq = {}
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        rank = r[0]
        word = str(r[1] or "").strip()
        if word and isinstance(rank, (int, float)) and word not in freq:
            freq[word] = int(rank)
    wb.close()
    print(f"NAER General Frequency List: {len(freq)} unique ranked words")
    return freq

def extract_hanzi_table():
    path = os.path.join(NAER_DIR, "hanzi_tbcl.xlsx")
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb[wb.sheetnames[0]]
    hanzi = {}
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        ch = str(r[1] or "").strip()
        band = str(r[2] or "").strip()
        lv = str(r[3] or "").strip()
        if ch and ch not in hanzi:
            hanzi[ch] = {
                "b": band,
                "l": lv.replace("第", "").replace("級", "").strip(),
                "wf": int(r[4]) if isinstance(r[4], (int, float)) else 0,
                "sf": int(r[5]) if isinstance(r[5], (int, float)) else 0,
            }
    wb.close()
    out_path = os.path.join(SOURCE_DIR, "public", "data", "tbcl-2026-hanzi.json")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(hanzi, f, ensure_ascii=False)
    print(f"NAER TBCL Graded Hanzi: {len(hanzi)} characters -> {out_path}")
    return hanzi

def extract_grammar_table():
    path = os.path.join(NAER_DIR, "grammar_tbcl.xlsx")
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb[wb.sheetnames[0]]
    items = []
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        point = str(r[1] or "").strip()
        band = str(r[2] or "").strip()
        lv = str(r[3] or "").strip()
        example = str(r[4] or "").strip()
        if not point:
            continue
        items.append({
            "id": f"tbcl-g-{i}",
            "pattern": point,
            "band": band,
            "tbclLevel": lv.replace("第", "").replace("級", "").strip(),
            "example": example,
        })
    wb.close()
    out_path = os.path.join(SOURCE_DIR, "public", "data", "tbcl-2026-grammar.json")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False)
    print(f"NAER TBCL Official Grammar Points: {len(items)} points -> {out_path}")
    return items

def clean_vokabel_word(raw: str) -> str:
    s = raw.strip()
    if s in VOKABEL_OCR_FIXES:
        return VOKABEL_OCR_FIXES[s]
    # Remove parenthetical Zhuyin / tone notes like (ㄗ˙), (ㄕㄤ)
    s = re.sub(r"[（(][^）)]*[）)]", "", s)
    # Strip Bopomofo, tone marks, digits, spaces
    s = re.sub(r"[\u3100-\u312fˊˇˋ˙・0-9\s]+", "", s)
    if s in VOKABEL_OCR_FIXES:
        return VOKABEL_OCR_FIXES[s]
    return s

def extract_vokabelliste():
    pdf_path = os.path.join(SOURCE_DIR, "Vokabelliste.pdf")
    if not os.path.exists(pdf_path):
        print("Vokabelliste.pdf not found, skipping.")
        return []
    rows = []
    current_domain = "個人資料"
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            words = page.extract_words(keep_blank_chars=False, use_text_flow=False)
            if not words:
                continue
            words.sort(key=lambda w: (round(w["top"], 1), w["x0"]))
            lines = []
            for w in words:
                if not lines or abs(w["top"] - lines[-1]["top"]) > 5.0:
                    lines.append({"top": w["top"], "words": [w]})
                else:
                    lines[-1]["words"].append(w)

            for ln in lines:
                lw = sorted(ln["words"], key=lambda w: w["x0"])
                c1 = "".join(w["text"] for w in lw if w["x0"] < 145).strip()
                c2 = " ".join(w["text"] for w in lw if 145 <= w["x0"] < 270).strip()
                c3 = " ".join(w["text"] for w in lw if 270 <= w["x0"] < 410).strip()
                c4 = " ".join(w["text"] for w in lw if w["x0"] >= 410).strip()

                if c1 == "任務領域" or c2 == "詞彙":
                    continue

                if c1:
                    for dom in OFFICIAL_DOMAINS:
                        if dom in c1 or c1 in dom:
                            current_domain = dom
                            break

                cleaned_word = clean_vokabel_word(c2)
                if not cleaned_word or not re.search(r"[\u4e00-\u9fff]", cleaned_word):
                    continue
                pos = c4.replace("(", "").replace(")", "").strip()
                rows.append({
                    "word": cleaned_word,
                    "pinyin": c3,
                    "pos": pos,
                    "domain": current_domain,
                })
    print(f"Vokabelliste.pdf extracted: {len(rows)} thematic rows across 12 domains")
    return rows

def main():
    tbcl_vocab = extract_tbcl_vocab()
    freq_map = extract_frequency_list()
    extract_hanzi_table()
    extract_grammar_table()
    vokabel = extract_vokabelliste()

    out = os.path.join(NAER_DIR, "master_raw.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(
            {
                "tbclVocab": tbcl_vocab,
                "freqMap": freq_map,
                "vokabel": vokabel,
            },
            f,
            ensure_ascii=False,
        )
    print(f"Saved combined raw payload to {out}")

if __name__ == "__main__":
    main()
