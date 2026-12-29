import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  exportA4Pdf: (payload: { html: string; defaultFileName: string }) =>
    ipcRenderer.invoke('taiflow:export-a4-pdf', payload),
});
