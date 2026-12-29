import { jsPDF } from 'jspdf';
import type { HanziPdfRow } from '../types';

export interface HanziSheetConfig {
  title: string;
  tag: string;
  rows: HanziPdfRow[];
  traceCount: number; // 0..8
  meaningSide: 'right' | 'left';
  pinyinMode: 'first-only' | 'all-guides';
  showZhuyin: boolean;
  fillBlankRows: boolean;
}

export const ROWS_PER_PAGE = 24;
export const COLS_PER_ROW = 20;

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
          const boxesHtml = Array.from({ length: COLS_PER_ROW })
            .map((_, cIdx) => {
              let glyph = '';
              let cls = '';
              if (row && row.char) {
                if (cIdx === 0) {
                  glyph = escapeHtml(row.char);
                  cls = 'hanzi-ref';
                } else if (cIdx <= config.traceCount) {
                  glyph = escapeHtml(row.char);
                  cls = 'hanzi-trace';
                }
              }
              return `<div class="tz-box"><span class="${cls}">${glyph}</span></div>`;
            })
            .join('');

          const pyCellsHtml = Array.from({ length: COLS_PER_ROW })
            .map((_, cIdx) => {
              if (cIdx === 0 && row) {
                const label = config.showZhuyin && row.zhuyin
                  ? `${row.pinyin} ${row.zhuyin}`
                  : row.pinyin;
                return `<div class="py-cell py-first">${escapeHtml(label)}</div>`;
              }
              return `<div class="py-cell ${config.pinyinMode === 'all-guides' ? 'py-guide' : ''}"></div>`;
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
    margin-bottom: 0;
  }
  .hdr-left { display: flex; align-items: baseline; gap: 2.5mm; }
  .hdr-title { font-size: 9.5pt; font-weight: 700; color: #111827; }
  .hdr-tag {
    font-size: 7pt;
    font-weight: 700;
    color: #6C5CE7;
    background: #F3F0FF;
    padding: 0.5mm 2mm;
    border-radius: 1mm;
  }
  .hdr-right { font-size: 7.2pt; color: #6B7280; font-weight: 500; }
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
    font-size: 5.5pt;
    line-height: 1;
    color: #374151;
    font-weight: 600;
    white-space: nowrap;
    overflow: visible;
  }
  .py-first {
    justify-content: flex-start;
    padding-left: 0.3mm;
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
 * Renders crisp system Traditional Chinese glyphs (BiauKai / Kaiti TC / Noto Serif TC) directly to
 * high-DPI canvas with zero CJK font-embedding tofu glitches offline!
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

    // Crisp white background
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

      // Pinyin strip
      if (row) {
        const label =
          config.showZhuyin && row.zhuyin ? `${row.pinyin} ${row.zhuyin}` : row.pinyin;
        ctx.fillStyle = '#171821';
        ctx.font = `600 ${mmToPx(2.0)}px ${uiFont}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, gridX + mmToPx(0.3), rowTop + pyHeight / 2);
      }

      if (config.pinyinMode === 'all-guides') {
        ctx.save();
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = mmToPx(0.15);
        ctx.setLineDash([mmToPx(0.7), mmToPx(0.7)]);
        ctx.beginPath();
        ctx.moveTo(gridX + boxSize, rowTop + pyHeight - mmToPx(0.3));
        ctx.lineTo(gridX + gridW, rowTop + pyHeight - mmToPx(0.3));
        ctx.stroke();
        ctx.restore();
      }

      // 20 Square Tianzige Boxes
      for (let cIdx = 0; cIdx < COLS_PER_ROW; cIdx++) {
        const bx = gridX + cIdx * boxSize;

        // Crosshairs (dashed #D1D5DB, 0.3pt)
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

        // Outer box border (#6B7280, 0.5pt)
        ctx.strokeStyle = '#6B7280';
        ctx.lineWidth = mmToPx(0.18);
        ctx.strokeRect(bx, boxTop, boxSize, boxSize);

        // Hanzi reference (Box 1) & ghost trace (Boxes 2..traceCount+1)
        if (row && row.char && cIdx <= config.traceCount) {
          ctx.fillStyle = cIdx === 0 ? '#111827' : 'rgba(107, 114, 128, 0.24)';
          ctx.font = `500 ${mmToPx(5.9)}px ${hanziFont}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(row.char, bx + boxSize / 2, boxTop + boxSize / 2 + mmToPx(0.3));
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
