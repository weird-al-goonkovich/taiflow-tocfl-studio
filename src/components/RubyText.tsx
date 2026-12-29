import React from 'react';
import type { RubyMode } from '../types';
import { detectPinyinTone, getToneColorClass, splitPinyinSyllables } from '../utils/zhTw';

interface RubyTextProps {
  hanzi: string;
  pinyin?: string;
  zhuyin?: string;
  rubyMode: RubyMode;
  toneColors: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const RubyText: React.FC<RubyTextProps> = ({
  hanzi,
  pinyin = '',
  zhuyin = '',
  rubyMode,
  toneColors,
  size = 'md',
  className = '',
}) => {
  const chars = Array.from(hanzi);
  const pyList = splitPinyinSyllables(pinyin);
  const zyList = zhuyin.trim().split(/\s+/).filter(Boolean);

  const sizeClass =
    size === 'xl'
      ? 'text-3xl font-bold'
      : size === 'lg'
      ? 'text-2xl font-bold'
      : size === 'sm'
      ? 'text-sm font-medium'
      : 'text-lg font-semibold';

  const rubySizeClass =
    size === 'xl'
      ? 'text-xs'
      : size === 'lg'
      ? 'text-[11px]'
      : size === 'sm'
      ? 'text-[9px]'
      : 'text-[10px]';

  const alignByChar = chars.length === pyList.length;

  if (!alignByChar) {
    const firstTone = pyList[0] ? detectPinyinTone(pyList[0]) : 5;
    return (
      <span className={`inline-flex flex-col items-start leading-tight ${className}`}>
        {rubyMode !== 'none' && (
          <span className={`${rubySizeClass} text-slate-500 font-medium tracking-wide`}>
            {rubyMode === 'pinyin' && pinyin}
            {rubyMode === 'zhuyin' && zhuyin}
            {rubyMode === 'both' && `${pinyin}${zhuyin ? ` · ${zhuyin}` : ''}`}
          </span>
        )}
        <span className={`${sizeClass} ${toneColors ? getToneColorClass(firstTone) : 'text-[#111827]'}`}>
          {hanzi}
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-wrap items-end gap-x-1 ${className}`}>
      {chars.map((ch, idx) => {
        const py = pyList[idx] || '';
        const zy = zyList[idx] || '';
        const tone = detectPinyinTone(py);
        const colorCls = toneColors ? getToneColorClass(tone) : 'text-[#111827]';
        return (
          <span key={`${ch}-${idx}`} className="inline-flex flex-col items-center leading-tight">
            {rubyMode !== 'none' && (
              <span className={`${rubySizeClass} font-medium leading-none mb-0.5 ${toneColors ? colorCls : 'text-slate-500'}`}>
                {rubyMode === 'pinyin' && py}
                {rubyMode === 'zhuyin' && zy}
                {rubyMode === 'both' && (
                  <span className="inline-flex flex-col items-center">
                    <span>{py}</span>
                    {zy && <span className="text-[9px] text-slate-400">{zy}</span>}
                  </span>
                )}
              </span>
            )}
            <span className={`${sizeClass} leading-none ${colorCls}`}>{ch}</span>
          </span>
        );
      })}
    </span>
  );
};
