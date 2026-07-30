import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  captureScreen: (prompt?: string, imageBase64?: string) => ipcRenderer.invoke('capture-screen', prompt, imageBase64),
  onTriggerCapture: (callback: () => void) => {
    ipcRenderer.on('trigger-capture', () => callback());
  },
  onShowSettings: (callback: () => void) => {
    ipcRenderer.on('show-settings', () => callback());
  },
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings: Record<string, unknown>) => ipcRenderer.invoke('save-settings', settings),
  dragWindow: (dx: number, dy: number) => ipcRenderer.send('drag-window', dx, dy),
});
