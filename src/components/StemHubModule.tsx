import React, { useMemo, useState } from 'react';
import { Atom, Cpu, FilePlus2, Plus, Sigma, Volume2 } from 'lucide-react';
import type { AppSettings, VocabItem } from '../types';
import { RubyText } from './RubyText';
import { speakZhTw } from '../utils/speech';
import { addVocabToSrs } from '../db/db';
import { HanziText } from './HanziText';

interface StemHubModuleProps {
  vocab: VocabItem[];
  settings: AppSettings;
  onAddCharsToPdf: (chars: string) => void;
}

const TRACKS = [
  {
    key: 'Semiconductor' as const,
    label: 'Semiconductor Industry (半導體產業)',
    icon: Cpu,
    accent: 'bg-[#F3F0FF] text-[#7C3AED] border-[#E5DCFF]',
    sample24: '半導體, 晶圓, 晶片, 製程, 微影, 曝光, 蝕刻, 薄膜沉積, 光罩, 封裝測試, 良率, 電晶體, 閘極, 能隙, 摻雜, 無塵室, 晶圓代工',
  },
  {
    key: 'Physics' as const,
    label: 'Physics (物理學)',
    icon: Atom,
    accent: 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]',
    sample24: '量子力學, 電磁學, 熱力學, 波粒二象性, 折射率, 電場, 磁通量, 動量守恆, 簡諧運動, 半導體物理, 能帶結構, 穿隧效應, 雷射',
  },
  {
    key: 'Math' as const,
    label: 'Mathematics (數學)',
    icon: Sigma,
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
    sample24: '微積分, 偏微分方程, 線性代數, 矩陣, 特徵值, 特徵向量, 向量場, 梯度, 散度, 旋度, 傅立葉轉換, 積分, 收斂, 發散, 機率分佈',
  },
];

export const StemHubModule: React.FC<StemHubModuleProps> = ({
  vocab,
  settings,
  onAddCharsToPdf,
}) => {
  const [activeTrack, setActiveTrack] = useState<'Semiconductor' | 'Physics' | 'Math'>('Semiconductor');

  const stemItems = useMemo(
    () => vocab.filter((v) => v.domain === activeTrack),
    [vocab, activeTrack]
  );

  const currentMeta = TRACKS.find((t) => t.key === activeTrack)!;

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Taiwan STEM Mandarin Hub</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Semiconductor Fabrication, Physics &amp; Mathematics in authentic Taiwanese technical terminology (台灣科技術語)
            </p>
          </div>
          <button
            onClick={() => onAddCharsToPdf(currentMeta.sample24)}
            className="px-4 py-2.5 rounded-xl bg-[#171821] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-2 transition"
          >
            <FilePlus2 className="w-4 h-4" /> Send 24 {activeTrack} Hanzi to A4 PDF
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {TRACKS.map((t) => {
            const Icon = t.icon;
            const count = vocab.filter((v) => v.domain === t.key).length;
            const selected = activeTrack === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setActiveTrack(t.key)}
                className={`p-4 rounded-2xl border text-left transition ${
                  selected
                    ? `${t.accent} ring-2 ring-[#7C3AED]/25`
                    : 'bg-[#F8F9FB] border-[#EAECEF] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-5 h-5" />
                  <span className="text-xs font-bold">{count} terms</span>
                </div>
                <div className="text-sm font-bold text-[#111827] mt-2">{t.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {stemItems.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-[#EAECEF] shadow-card p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <RubyText
                  hanzi={item.hanzi}
                  pinyin={item.pinyin}
                  zhuyin={item.zhuyin}
                  rubyMode={settings.rubyMode}
                  toneColors={settings.toneColors}
                  size="lg"
                />
                <p className="text-sm font-bold text-[#111827] mt-1">{item.en}</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#171821] text-white text-[11px] font-bold">
                {item.level}
              </span>
            </div>
            {item.taiwanNote && (
              <p className="text-xs text-[#6B7280] bg-[#F8F9FB] px-3 py-2 rounded-xl">{item.taiwanNote}</p>
            )}
            {item.examples[0] && (
              <div className="leading-loose">
                <HanziText text={item.examples[0].zh} surface="light" size="xs" interactive />
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => speakZhTw(item.hanzi, settings.ttsRate)}
                className="px-3 py-1.5 rounded-xl bg-[#F3F4F8] text-xs font-semibold text-[#111827] inline-flex items-center gap-1"
              >
                <Volume2 className="w-3.5 h-3.5" /> Listen
              </button>
              <button
                onClick={() => addVocabToSrs(item)}
                className="px-3 py-1.5 rounded-xl bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> SRS
              </button>
              <button
                onClick={() => onAddCharsToPdf(item.hanzi)}
                className="px-3 py-1.5 rounded-xl border border-[#EAECEF] text-xs font-semibold text-[#374151] inline-flex items-center gap-1 ml-auto hover:border-[#7C3AED]"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> + Hanzi PDF
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
