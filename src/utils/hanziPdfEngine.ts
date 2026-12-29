import { jsPDF } from 'jspdf';
import type { HanziPdfRow } from '../types';
import { isCjkChar } from './zhTw';

export interface HanziSheetConfig {
  title: string;
  tag: string;
  rows: HanziPdfRow[];
  traceCount: number; // In phrase mode: 0..4 full-word repeats (L=1 defaults to 3); in char mode: 0..8
  meaningSide: 'right' | 'left';
  pinyinMode: 'first-only' | 'all-guides';
  showZhuyin: boolean;
  fillBlankRows: boolean;
  inputMode?: 'phrase' | 'char';
  showPhraseDividers?: boolean;
}

export const ROWS_PER_PAGE = 24;
export const COLS_PER_ROW = 20;

export function parseHanziEntries(
  input: string,
  options: {
    mode: 'phrase' | 'char';
    removeDuplicates: boolean;
    stripPunctuation: boolean;
  }
): string[] {
  const { mode, removeDuplicates, stripPunctuation } = options;
  let items: string[] = [];

  if (mode === 'char') {
    const chars = Array.from(input.trim());
    items = stripPunctuation
      ? chars.filter((c) => isCjkChar(c))
      : chars.filter((c) => c.trim().length > 0);
  } else {
    // Word / Phrase Mode: split on newlines, commas (ASCII / full-width / enumeration), semicolons, or whitespace
    const rawTokens = input
      .split(/[\n\r,，、;；\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    items = rawTokens
      .map((tok) => {
        const cleaned = stripPunctuation
          ? Array.from(tok)
              .filter((c) => isCjkChar(c))
              .join('')
          : tok;
        return Array.from(cleaned).slice(0, COLS_PER_ROW).join('');
      })
      .filter((t) => t.length > 0);
  }

  if (!removeDuplicates) return items;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    if (!seen.has(it)) {
      seen.add(it);
      out.push(it);
    }
  }
  return out;
}

export interface ResolvedBoxCell {
  glyph: string;
  kind: 'ref' | 'trace' | 'blank';
  pinyin: string;
  zhuyin: string;
  isPhraseBoundary: boolean;
}

/**
 * Resolves all 20 boxes for a single row:
 * - Reference word in Boxes 0..L-1 (solid) with aligned per-box Pinyin/Zhuyin centered above each box
 * - Whole-word ghost trace repetitions right after Box L-1, clamped so they never exceed Box 20
 * - Blank Tianzige boxes up to Box 20
 * - Optional phrase boundary indicator every L boxes when L > 1
 */
export function resolveRowCells(
  row: HanziPdfRow | null,
  traceCount: number,
  showPhraseDividers = true
): ResolvedBoxCell[] {
  const cells: ResolvedBoxCell[] = Array.from({ length: COLS_PER_ROW }, () => ({
    glyph: '',
    kind: 'blank',
    pinyin: '',
    zhuyin: '',
    isPhraseBoundary: false,
  }));

  if (!row || !row.char) return cells;

  const chars = Array.from(row.char).slice(0, COLS_PER_ROW);
  const L = chars.length;
  if (L === 0) return cells;

  const pyParts = row.pinyin.trim().split(/\s+/).filter(Boolean);
  const zyParts = row.zhuyin.trim().split(/\s+/).filter(Boolean);

  // Reference word in Boxes 0 .. L-1
  for (let i = 0; i < L; i++) {
    cells[i].glyph = chars[i];
    cells[i].kind = 'ref';
    cells[i].pinyin = pyParts[i] || (L === 1 ? row.pinyin.trim() : '');
    cells[i].zhuyin = zyParts[i] || (L === 1 ? row.zhuyin.trim() : '');
  }

  // Whole-word trace repetitions (clamped so we never exceed Box 20)
  const maxPossibleRepeats = Math.floor((COLS_PER_ROW - L) / L);
  const actualRepeats = Math.max(0, Math.min(traceCount, maxPossibleRepeats));

  for (let rep = 1; rep <= actualRepeats; rep++) {
    const startIdx = rep * L;
    for (let i = 0; i < L; i++) {
      const idx = startIdx + i;
      if (idx < COLS_PER_ROW) {
        cells[idx].glyph = chars[i];
        cells[idx].kind = 'trace';
      }
    }
  }

  // Subtle phrase-boundary divider every L boxes for multi-character words
  if (showPhraseDividers && L > 1) {
    for (let cIdx = L; cIdx < COLS_PER_ROW; cIdx += L) {
      cells[cIdx].isPhraseBoundary = true;
    }
  }

  return cells;
}

export function paginateHanziRows(
  rows: HanziPdfRow[],
  fillBlankRows: boolean
): (HanziPdfRow | null)[][] {
  const pages: (HanziPdfRow | null)[][] = [];
  if (rows.length === 0) {
    pages.push(Array.from({ length: ROWS_PER_PAGE }, () => null));
    return pages;
  }
  for (let i = 0; i < rows.length; i += ROWS_PER_PAGE) {
    const slice: (HanziPdfRow | null)[] = rows.slice(i, i + ROWS_PER_PAGE);
    if (fillBlankRows) {
      while (slice.length < ROWS_PER_PAGE) slice.push(null);
    }
    pages.push(slice);
  }
  return pages;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates exact millimeter A4 (210mm x 297mm) vector HTML for Electron native `printToPDF`
 * and isolated browser `@page` vector print.
 * Exact budget:
 *   Width:  8mm + 160mm (20 x 8mm) + 2mm gutter + 32mm meaning + 8mm = 210mm
 *   Height: 13mm header + 24 x 11.5mm (2.6mm pinyin + 8.0mm box + 0.9mm gap) + 8mm = 297mm
 */
export function buildA4VectorHtml(config: HanziSheetConfig): string {
  const pages = paginateHanziRows(config.rows, config.fillBlankRows);
  const dateStr = new Date().toISOString().slice(0, 10);

  const pageBlocks = pages
    .map((pageRows, pIdx) => {
      const rowsHtml = pageRows
        .map((row) => {
          const cells = resolveRowCells(
            row,
            config.traceCount,
            config.showPhraseDividers ?? true
          );

          const pyCellsHtml = cells
            .map((cell) => {
              if (cell.kind === 'ref') {
                const label =
                  config.showZhuyin && cell.zhuyin
                    ? `${cell.pinyin} ${cell.zhuyin}`
                    : cell.pinyin;
                return `<div class="py-cell py-ref">${escapeHtml(label)}</div>`;
              }
              return `<div class="py-cell ${config.pinyinMode === 'all-guides' ? 'py-guide' : ''}"></div>`;
            })
            .join('');

          const boxesHtml = cells
            .map((cell) => {
              const cls =
                cell.kind === 'ref'
                  ? 'hanzi-ref'
                  : cell.kind === 'trace'
                  ? 'hanzi-trace'
                  : '';
              const dividerCls = cell.isPhraseBoundary ? ' phrase-div' : '';
              return `<div class="tz-box${dividerCls}"><span class="${cls}">${escapeHtml(cell.glyph)}</span></div>`;
            })
            .join('');

          const meaningCell = `<div class="meaning-cell"><div class="meaning-text">${
            row ? escapeHtml(row.meaning) : ''
          }</div></div>`;

          const gridBlock = `<div class="grid-block">
            <div class="py-strip">${pyCellsHtml}</div>
            <div class="tz-row">${boxesHtml}</div>
          </div>`;

          return `<div class="sheet-row">${
            config.meaningSide === 'left'
              ? `${meaningCell}<div class="gutter"></div>${gridBlock}`
              : `${gridBlock}<div class="gutter"></div>${meaningCell}`
          }</div>`;
        })
        .join('');

      return `<section class="a4-page">
        <header class="a4-header">
          <div class="hdr-left">
            <span class="hdr-title">${escapeHtml(config.title || 'TaiFlow 台流中文 · 繁體字帖')}</span>
            <span class="hdr-tag">${escapeHtml(config.tag || 'TOCFL / STEM')}</span>
          </div>
          <div class="hdr-right">${dateStr} · 24×20 A4 · Page ${pIdx + 1} / ${pages.length}</div>
        </header>
        <div class="rows-wrap">${rowsHtml}</div>
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(config.title || 'TaiFlow A4 Hanzi Sheet')}</title>
<style>
  @page { size: 210mm 297mm; margin: 0; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-family: "Inter", "PingFang TC", "Noto Sans TC", sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .a4-page {
    width: 210mm;
    height: 297mm;
    padding: 0 8mm 8mm 8mm;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background: #ffffff;
  }
  .a4-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .a4-header {
    height: 13mm;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-bottom: 2.2mm;
    border-bottom: 0.35mm solid #E5E7EB;
  }
  .hdr-left { display: flex; align-items: baseline; gap: 2.5mm; min-width: 0; }
  .hdr-title { font-size: 9.5pt; font-weight: 700; color: #111827; white-space: nowrap; }
  .hdr-tag {
    font-size: 7pt;
    font-weight: 700;
    color: #6C5CE7;
    background: #F3F0FF;
    padding: 0.5mm 2mm;
    border-radius: 1mm;
    white-space: nowrap;
  }
  .hdr-right { font-size: 7.2pt; color: #6B7280; font-weight: 500; white-space: nowrap; }
  .rows-wrap {
    width: 194mm;
    height: 276mm;
    display: flex;
    flex-direction: column;
  }
  .sheet-row {
    width: 194mm;
    height: 11.5mm;
    padding-bottom: 0.9mm;
    display: flex;
    align-items: stretch;
  }
  .grid-block {
    width: 160mm;
    height: 10.6mm;
    display: flex;
    flex-direction: column;
  }
  .py-strip {
    width: 160mm;
    height: 2.6mm;
    display: flex;
  }
  .py-cell {
    width: 8mm;
    height: 2.6mm;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 5.2pt;
    line-height: 1;
    color: #374151;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
  }
  .py-ref {
    color: #171821;
  }
  .py-guide {
    border-bottom: 0.15mm dashed #E5E7EB;
  }
  .tz-row {
    width: 160mm;
    height: 8.0mm;
    display: flex;
    border-left: 0.5pt solid #6B7280;
  }
  .tz-box {
    width: 8.0mm;
    height: 8.0mm;
    border-top: 0.5pt solid #6B7280;
    border-right: 0.5pt solid #6B7280;
    border-bottom: 0.5pt solid #6B7280;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .tz-box.phrase-div {
    border-left: 0.85pt solid #6C5CE7;
  }
  .tz-box::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    border-top: 0.3pt dashed #D1D5DB;
    pointer-events: none;
  }
  .tz-box::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    border-left: 0.3pt dashed #D1D5DB;
    pointer-events: none;
  }
  .hanzi-ref {
    position: relative;
    z-index: 1;
    font-family: "BiauKai", "Kaiti TC", "DFKai-SB", "Noto Serif TC", "PingFang TC", serif;
    font-size: 16.5pt;
    line-height: 1;
    color: #111827;
    font-weight: 500;
  }
  .hanzi-trace {
    position: relative;
    z-index: 1;
    font-family: "BiauKai", "Kaiti TC", "DFKai-SB", "Noto Serif TC", "PingFang TC", serif;
    font-size: 16.5pt;
    line-height: 1;
    color: rgba(107, 114, 128, 0.24);
    font-weight: 500;
  }
  .gutter {
    width: 2mm;
    height: 10.6mm;
    flex-shrink: 0;
  }
  .meaning-cell {
    width: 32mm;
    height: 10.6mm;
    border: 0.4pt solid #D1D5DB;
    border-radius: 0.8mm;
    background: #FAFAFC;
    padding: 0.6mm 1.2mm;
    display: flex;
    align-items: center;
    overflow: hidden;
  }
  .meaning-text {
    font-size: 6.2pt;
    line-height: 1.2;
    color: #374151;
    font-weight: 500;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
  }
</style>
</head>
<body>${pageBlocks}</body>
</html>`;
}

/**
 * Browser 100% Offline High-DPI (300 DPI) Offscreen Canvas + jsPDF Direct `.pdf` Download.
 */
export async function downloadBrowserA4Pdf(config: HanziSheetConfig): Promise<void> {
  const pages = paginateHanziRows(config.rows, config.fillBlankRows);
  const dpi = 300;
  const mmToPx = (mm: number) => (mm / 25.4) * dpi;
  const pageW = Math.round(mmToPx(210));
  const pageH = Math.round(mmToPx(297));
  const dateStr = new Date().toISOString().slice(0, 10);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = pageW;
  canvas.height = pageH;
  const ctx = canvas.getContext('2d')!;

  const hanziFont = `"BiauKai", "Kaiti TC", "DFKai-SB", "Noto Serif TC", "PingFang TC", serif`;
  const uiFont = `"Inter", "PingFang TC", "Noto Sans TC", sans-serif`;

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    if (pIdx > 0) doc.addPage('a4', 'portrait');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);

    // Header (top 13mm)
    const marginX = mmToPx(8);
    const usableW = mmToPx(194);
    const headerBottomY = mmToPx(12.2);

    ctx.fillStyle = '#111827';
    ctx.font = `700 ${mmToPx(3.5)}px ${uiFont}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(config.title || 'TaiFlow 台流中文 · 繁體字帖', marginX, headerBottomY - mmToPx(1.5));

    ctx.fillStyle = '#6B7280';
    ctx.font = `500 ${mmToPx(2.4)}px ${uiFont}`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${config.tag || 'TOCFL / STEM'}  ·  ${dateStr}  ·  24×20 A4  ·  Page ${pIdx + 1}/${pages.length}`,
      marginX + usableW,
      headerBottomY - mmToPx(1.5)
    );

    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = mmToPx(0.3);
    ctx.beginPath();
    ctx.moveTo(marginX, headerBottomY);
    ctx.lineTo(marginX + usableW, headerBottomY);
    ctx.stroke();

    const pageRows = pages[pIdx];
    const startY = mmToPx(13);
    const rowPitch = mmToPx(11.5);
    const pyHeight = mmToPx(2.6);
    const boxSize = mmToPx(8.0);
    const gridW = mmToPx(160);
    const gutterW = mmToPx(2.0);
    const meaningW = mmToPx(32.0);

    const gridX = config.meaningSide === 'left' ? marginX + meaningW + gutterW : marginX;
    const meaningX = config.meaningSide === 'left' ? marginX : marginX + gridW + gutterW;

    for (let rIdx = 0; rIdx < pageRows.length; rIdx++) {
      const row = pageRows[rIdx];
      const rowTop = startY + rIdx * rowPitch;
      const boxTop = rowTop + pyHeight;
      const cells = resolveRowCells(
        row,
        config.traceCount,
        config.showPhraseDividers ?? true
      );

      for (let cIdx = 0; cIdx < COLS_PER_ROW; cIdx++) {
        const cell = cells[cIdx];
        const bx = gridX + cIdx * boxSize;

        // Per-box centered Pinyin / Zhuyin above reference boxes
        if (cell.kind === 'ref' && (cell.pinyin || cell.zhuyin)) {
          const label =
            config.showZhuyin && cell.zhuyin
              ? `${cell.pinyin} ${cell.zhuyin}`
              : cell.pinyin;
          ctx.fillStyle = '#171821';
          ctx.font = `600 ${mmToPx(1.85)}px ${uiFont}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + boxSize / 2, rowTop + pyHeight / 2, boxSize - mmToPx(0.4));
        } else if (config.pinyinMode === 'all-guides') {
          ctx.save();
          ctx.strokeStyle = '#E5E7EB';
          ctx.lineWidth = mmToPx(0.15);
          ctx.setLineDash([mmToPx(0.7), mmToPx(0.7)]);
          ctx.beginPath();
          ctx.moveTo(bx, rowTop + pyHeight - mmToPx(0.3));
          ctx.lineTo(bx + boxSize, rowTop + pyHeight - mmToPx(0.3));
          ctx.stroke();
          ctx.restore();
        }

        // Crosshairs
        ctx.save();
        ctx.strokeStyle = '#D1D5DB';
        ctx.lineWidth = mmToPx(0.11);
        ctx.setLineDash([mmToPx(0.6), mmToPx(0.6)]);
        ctx.beginPath();
        ctx.moveTo(bx, boxTop + boxSize / 2);
        ctx.lineTo(bx + boxSize, boxTop + boxSize / 2);
        ctx.moveTo(bx + boxSize / 2, boxTop);
        ctx.lineTo(bx + boxSize / 2, boxTop + boxSize);
        ctx.stroke();
        ctx.restore();

        // Outer square border
        ctx.strokeStyle = '#6B7280';
        ctx.lineWidth = mmToPx(0.18);
        ctx.strokeRect(bx, boxTop, boxSize, boxSize);

        // Optional subtle phrase-boundary divider every L boxes
        if (cell.isPhraseBoundary) {
          ctx.strokeStyle = '#6C5CE7';
          ctx.lineWidth = mmToPx(0.32);
          ctx.beginPath();
          ctx.moveTo(bx, boxTop);
          ctx.lineTo(bx, boxTop + boxSize);
          ctx.stroke();
        }

        // Hanzi glyph (ref or ghost trace)
        if (cell.glyph) {
          ctx.fillStyle = cell.kind === 'ref' ? '#111827' : 'rgba(107, 114, 128, 0.24)';
          ctx.font = `500 ${mmToPx(5.9)}px ${hanziFont}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cell.glyph, bx + boxSize / 2, boxTop + boxSize / 2 + mmToPx(0.3));
        }
      }

      // Single-side Meaning Column (32mm x 10.6mm)
      const meaningH = pyHeight + boxSize;
      ctx.fillStyle = '#FAFAFC';
      ctx.fillRect(meaningX, rowTop, meaningW, meaningH);
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = mmToPx(0.15);
      ctx.strokeRect(meaningX, rowTop, meaningW, meaningH);

      if (row && row.meaning) {
        ctx.fillStyle = '#374151';
        ctx.font = `500 ${mmToPx(2.15)}px ${uiFont}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const maxTextW = meaningW - mmToPx(2.4);
        const words = row.meaning.split(' ');
        const lines: string[] = [];
        let cur = '';
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > maxTextW && cur) {
            lines.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);
        const clipped = lines.slice(0, 2);
        if (clipped.length === 1) {
          ctx.fillText(clipped[0], meaningX + mmToPx(1.2), rowTop + meaningH / 2, maxTextW);
        } else {
          ctx.fillText(clipped[0], meaningX + mmToPx(1.2), rowTop + meaningH * 0.34, maxTextW);
          ctx.fillText(clipped[1], meaningX + mmToPx(1.2), rowTop + meaningH * 0.68, maxTextW);
        }
      }
    }

    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  }

  const safeName = (config.title || 'TaiFlow-Hanzi-24x20').replace(/[^\w\u4e00-\u9fff-]+/g, '_');
  doc.save(`${safeName}.pdf`);
}
