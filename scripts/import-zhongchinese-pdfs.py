#!/usr/bin/env python3
"""
Coordinate-aware extractor for the 6 Zhong Chinese TOCFL A1-C2 Vocabulary PDFs
located in /Users/ampharalpha/Downloads/Chinese.
Outputs /tmp/taiflow-raw-tocfl.json for scripts/finalize-vocab.mjs.
"""
import glob
import json
import os
import re
import pdfplumber

SOURCE_DIR = "/Users/ampharalpha/Downloads/Chinese"
OUT_PATH = "/tmp/taiflow-raw-tocfl.json"

LEVEL_PATTERNS = [
    ("A1", "A", "*a1*.pdf"),
    ("A2", "A", "*a2*.pdf"),
    ("B1", "B", "*b1*.pdf"),
    ("B2", "B", "*b2*.pdf"),
    ("C1", "C", "*c1*.pdf"),
    ("C2", "C", "*c2*.pdf"),
]

SKIP_SUBSTRINGS = (
    "ZHONGCHINESE.COM",
    "Zhong Chinese",
    "Ref: TOCFL-",
    "MASTER SERIES",
    "PRACTICE MOBILE",
    "SCAN FOR AUDIO",
    "SCAN TO PRACTICE",
    "THE STANDARD FOR",
    "TOCFL MASTERY",
    "N = NOUN",
    "V = VERB",
    "TRADITIONAL",
)

def is_cjk(ch: str) -> bool:
    cp = ord(ch)
    return (0x4E00 <= cp <= 0x9FFF) or (0x3400 <= cp <= 0x4DBF) or (0x3100 <= cp <= 0x312F)

def has_cjk(s: str) -> bool:
    return any(is_cjk(c) for c in s)

def extract_pdf(pdf_path: str, level: str, band: str):
    rows = []
    with pdfplumber.open(pdf_path) as pdf:
        for page_idx, page in enumerate(pdf.pages):
            words = page.extract_words(keep_blank_chars=False, use_text_flow=False)
            if not words:
                continue

            # Find header y ("TRADITIONAL" around top=52)
            header_y = 65.0
            for w in words:
                if w["text"] == "TRADITIONAL" and w["x0"] < 150:
                    header_y = max(header_y, w["bottom"] + 4)
                    break

            # Filter out header/footer bands (top < header_y or bottom > page.height - 45)
            body_words = [
                w for w in words
                if w["top"] >= header_y and w["bottom"] <= page.height - 42
            ]
            if not body_words:
                continue

            # Group into visual lines by y-coordinate (tolerance 4.5pt)
            body_words.sort(key=lambda w: (round(w["top"], 1), w["x0"]))
            lines = []
            for w in body_words:
                if not lines or abs(w["top"] - lines[-1]["top"]) > 4.8:
                    lines.append({"top": w["top"], "words": [w]})
                else:
                    lines[-1]["words"].append(w)

            # Classify words into 4 columns per visual line and merge wrapped lines into logical rows
            current = None
            for ln in lines:
                ln_words = sorted(ln["words"], key=lambda w: w["x0"])
                full_text = " ".join(w["text"] for w in ln_words)
                if any(skip in full_text for skip in SKIP_SUBSTRINGS):
                    continue
                if re.match(r"^(Page\s+)?\d+\s*(/\s*\d+)?$", full_text.strip()):
                    continue

                c1 = " ".join(w["text"] for w in ln_words if w["x0"] < 188).strip()
                c2 = " ".join(w["text"] for w in ln_words if 188 <= w["x0"] < 274).strip()
                c3 = " ".join(w["text"] for w in ln_words if 274 <= w["x0"] < 474).strip()
                c4 = " ".join(w["text"] for w in ln_words if w["x0"] >= 474).strip()

                if not (c1 or c2 or c3 or c4):
                    continue

                # Determine if this visual line starts a new table row or continues the previous row
                is_new_row = False
                if current is None:
                    is_new_row = True
                else:
                    dy = ln["top"] - current["last_top"]
                    # A new row starts if there's a vertical gap > 18pt OR both c1 and (c2 or c3) are present
                    if dy > 18.5:
                        is_new_row = True
                    elif c1 and (c2 or c3) and dy > 11.0:
                        is_new_row = True

                if is_new_row:
                    if current and has_cjk(current["traditional"]):
                        rows.append({
                            "traditional": current["traditional"].strip(),
                            "pinyin": current["pinyin"].strip(),
                            "english": current["english"].strip(),
                            "pos": current["pos"].strip(),
                            "tocflLevel": level,
                            "band": band,
                        })
                    current = {
                        "traditional": c1,
                        "pinyin": c2,
                        "english": c3,
                        "pos": c4,
                        "last_top": ln["top"],
                    }
                else:
                    # Merge wrapped multi-line cells cleanly
                    if c1:
                        # No space inside wrapped Chinese text
                        current["traditional"] = (current["traditional"] + c1).strip()
                    if c2:
                        sep = "" if current["pinyin"].endswith("-") else " "
                        current["pinyin"] = (current["pinyin"] + sep + c2).strip()
                    if c3:
                        sep = "" if current["english"].endswith("-") else " "
                        current["english"] = (current["english"] + sep + c3).strip()
                    if c4:
                        sep = "" if current["pos"].endswith("-") or current["pos"].endswith("/") else ""
                        current["pos"] = (current["pos"] + sep + c4).strip()
                    current["last_top"] = ln["top"]

            if current and has_cjk(current["traditional"]):
                rows.append({
                    "traditional": current["traditional"].strip(),
                    "pinyin": current["pinyin"].strip(),
                    "english": current["english"].strip(),
                    "pos": current["pos"].strip(),
                    "tocflLevel": level,
                    "band": band,
                })
    return rows

def main():
    all_rows = []
    detected = []
    for level, band, pattern in LEVEL_PATTERNS:
        matches = sorted(glob.glob(os.path.join(SOURCE_DIR, pattern)))
        if not matches:
            print(f"WARNING: No PDF found for {level} ({pattern})")
            continue
        pdf_path = matches[0]
        detected.append(os.path.basename(pdf_path))
        extracted = extract_pdf(pdf_path, level, band)
        print(f"Extracted {level} ({os.path.basename(pdf_path)}): {len(extracted)} raw rows")
        all_rows.extend(extracted)

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump({"detectedFiles": detected, "rows": all_rows}, f, ensure_ascii=False)
    print(f"Total raw rows written to {OUT_PATH}: {len(all_rows)}")

if __name__ == "__main__":
    main()
