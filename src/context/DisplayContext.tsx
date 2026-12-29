import React, { createContext, useContext } from 'react';
import type { UnifiedDictHit } from '../db/offlineDictService';

export interface DisplayContextValue {
  showPinyin: boolean;
  showZhuyin: boolean;
  showToneColors: boolean;
  ttsRate: number;
  openWordLookup: (word: string) => void;
  activeLookupWord: string | null;
  activeLookupHit: UnifiedDictHit | null;
  closeWordLookup: () => void;
  addCharsToPdf: (phrase: string) => void;
}

export const DisplayContext = createContext<DisplayContextValue>({
  showPinyin: true,
  showZhuyin: false,
  showToneColors: true,
  ttsRate: 0.95,
  openWordLookup: () => {},
  activeLookupWord: null,
  activeLookupHit: null,
  closeWordLookup: () => {},
  addCharsToPdf: () => {},
});

export function useDisplay() {
  return useContext(DisplayContext);
}
