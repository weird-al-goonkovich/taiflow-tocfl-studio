import React, { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { speakTaiwanText, subscribeActiveAudio } from '../lib/taiwanAudio';

interface SpeakButtonProps {
  text: string;
  rate?: number;
  showSlow?: boolean;
  label?: string;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'soft' | 'dark' | 'ghost';
  className?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  rate = 0.95,
  showSlow = false,
  label,
  size = 'sm',
  variant = 'soft',
  className = '',
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const myId = `sb-${text}`;

  useEffect(() => subscribeActiveAudio(setActiveId), []);

  const isPlaying = activeId === myId || activeId === `${myId}-slow`;

  const padCls =
    size === 'xs'
      ? 'p-1 text-[10px]'
      : size === 'md'
      ? 'px-3.5 py-2 text-xs'
      : 'px-2.5 py-1.5 text-xs';

  const variantCls =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/20 text-white'
      : variant === 'ghost'
      ? 'hover:bg-[#F3F0FF] text-[#6B7280] hover:text-[#7C3AED]'
      : 'bg-[#F3F0FF] hover:bg-[#7C3AED] text-[#7C3AED] hover:text-white';

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          speakTaiwanText(text, { rate, id: myId });
        }}
        title="Play zh-TW Audio"
        className={`rounded-xl font-semibold inline-flex items-center gap-1.5 transition shrink-0 ${padCls} ${variantCls} ${
          isPlaying ? 'ring-2 ring-[#7C3AED]/50 animate-pulse' : ''
        }`}
      >
        <Volume2 className={size === 'xs' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        {label && <span>{label}</span>}
      </button>
      {showSlow && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            speakTaiwanText(text, { rate: 0.65, id: `${myId}-slow` });
          }}
          title="Play Slow (0.65x)"
          className={`rounded-xl font-semibold inline-flex items-center gap-1 transition shrink-0 ${
            size === 'xs' ? 'px-1.5 py-1 text-[10px]' : 'px-2 py-1.5 text-[11px]'
          } ${
            variant === 'dark'
              ? 'bg-white/10 hover:bg-white/20 text-slate-200'
              : 'bg-[#F8F9FB] hover:bg-[#EAECEF] border border-[#EAECEF] text-[#374151]'
          }`}
        >
          0.65x
        </button>
      )}
    </span>
  );
};
