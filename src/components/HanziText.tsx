import React, { useMemo } from 'react';
import { useDisplay } from '../context/DisplayContext';
import { annotateTextOffline } from '../lib/annotateHanzi';

export interface HanziTextProps {
  text: string;
  pinyinOverride?: string;
  surface?: 'light' | 'dark' | 'accent';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  className?: string;
}

const LIGHT_TONE_HEX: Record<number, string> = {
  1: '#2563EB', // Cobalt Blue
  2: '#059669', // Emerald
  3: '#D97706', // Warm Amber
  4: '#E11D48', // Crimson Rose
  5: '#64748B', // Slate
};

const DARK_TONE_HEX: Record<number, string> = {
  1: '#60A5FA', // Bright Sky Blue
  2: '#34D399', // Mint Emerald
  3: '#FBBF24', // Luminous Amber
  4: '#FB7185', // Coral Rose
  5: '#CBD5E1', // Soft Silver
};

const ACCENT_UNDERLINE_HEX: Record<number, string> = {
  1: '#93C5FD',
  2: '#6EE7B7',
  3: '#FDE68A',
  4: '#FDA4AF',
  5: '#E2E8F0',
};

const SIZE_CLASSES: Record<NonNullable<HanziTextProps['size']>, { char: string; rt: string; zy: string }> = {
  xs: { char: 'text-xs', rt: 'text-[9px]', zy: 'text-[8px]' },
  sm: { char: 'text-sm', rt: 'text-[9.5px]', zy: 'text-[8.5px]' },
  md: { char: 'text-base', rt: 'text-[10px]', zy: 'text-[9px]' },
  lg: { char: 'text-lg', rt: 'text-[10.5px]', zy: 'text-[9.5px]' },
  xl: { char: 'text-2xl', rt: 'text-[11px]', zy: 'text-[10px]' },
};

export const HanziText: React.FC<HanziTextProps> = ({
  text,
  pinyinOverride,
  surface = 'light',
  size = 'md',
  interactive = false,
  className = '',
}) => {
  const { showPinyin, showZhuyin, showToneColors, openWordLookup } = useDisplay();

  const segments = useMemo(
    () => annotateTextOffline(text, pinyinOverride),
    [text, pinyinOverride]
  );

  const sz = SIZE_CLASSES[size];
  const hasRuby = showPinyin || showZhuyin;

  return (
    <span
      className={`inline-flex flex-wrap items-end gap-y-1 leading-relaxed ${
        hasRuby ? 'pt-1' : ''
      } ${className}`}
    >
      {segments.map((seg, sIdx) => {
        if (!seg.isCjk || !seg.chars) {
          return (
            <span
              key={`txt-${sIdx}`}
              className={`${sz.char} whitespace-pre-wrap leading-snug`}
            >
              {seg.text}
            </span>
          );
        }

        const tokenContent = (
          <span className="inline-flex items-end">
            {seg.chars.map((ch, cIdx) => {
              const charColor =
                surface === 'accent'
                  ? '#FFFFFF'
                  : showToneColors
                  ? surface === 'dark'
                    ? DARK_TONE_HEX[ch.tone]
                    : LIGHT_TONE_HEX[ch.tone]
                  : surface === 'dark'
                  ? '#FFFFFF'
                  : '#111827';

              const rtColor =
                surface === 'accent'
                  ? 'rgba(243, 240, 255, 0.92)'
                  : showToneColors
                  ? surface === 'dark'
                    ? DARK_TONE_HEX[ch.tone]
                    : LIGHT_TONE_HEX[ch.tone]
                  : surface === 'dark'
                  ? '#CBD5E1'
                  : '#6B7280';

              const accentBorder =
                surface === 'accent' && showToneColors
                  ? `2px solid ${ACCENT_UNDERLINE_HEX[ch.tone]}`
                  : undefined;

              return (
                <ruby
                  key={`${ch.char}-${cIdx}`}
                  className="inline-flex flex-col-reverse items-center mx-[0.5px]"
                  style={{ rubyAlign: 'center' }}
                >
                  <span
                    className={`${sz.char} leading-tight font-semibold`}
                    style={{
                      color: charColor,
                      borderBottom: accentBorder,
                      paddingBottom: accentBorder ? '1px' : undefined,
                    }}
                  >
                    {ch.char}
                  </span>
                  {hasRuby && (
                    <rt
                      className="flex flex-col items-center leading-none select-none mb-0.5 font-medium"
                      style={{ color: rtColor }}
                    >
                      {showPinyin && <span className={sz.rt}>{ch.pinyin}</span>}
                      {showZhuyin && (
                        <span className={`${sz.zy} opacity-90`}>{ch.zhuyin}</span>
                      )}
                    </rt>
                  )}
                </ruby>
              );
            })}
          </span>
        );

        if (interactive) {
          return (
            <button
              key={`tok-${sIdx}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openWordLookup(seg.text);
              }}
              className={`inline-flex items-end rounded px-[1.5px] transition cursor-pointer ${
                surface === 'dark'
                  ? 'hover:bg-white/15'
                  : surface === 'accent'
                  ? 'hover:bg-white/20'
                  : 'hover:bg-[#F3F0FF]'
              }`}
              title={`Click to look up 「${seg.text}」 offline`}
            >
              {tokenContent}
            </button>
          );
        }

        return (
          <span key={`tok-${sIdx}`} className="inline-flex items-end">
            {tokenContent}
          </span>
        );
      })}
    </span>
  );
};
