'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gp', {
  state: () => ipcRenderer.invoke('gp:state'),
  addRepo: (raw) => ipcRenderer.invoke('gp:addRepo', raw),
  removeRepo: (id) => ipcRenderer.invoke('gp:removeRepo', id),
  refresh: () => ipcRenderer.invoke('gp:refresh'),
  contributions: (payload) => ipcRenderer.invoke('gp:contrib', payload),
  saveSettings: (patch) => ipcRenderer.invoke('gp:settings', patch),
  open: (url) => ipcRenderer.invoke('gp:open', url),
  onProgress: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('gp:progress', listener);
    return () => ipcRenderer.removeListener('gp:progress', listener);
  },
  onStateChanged: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('gp:stateChanged', listener);
    return () => ipcRenderer.removeListener('gp:stateChanged', listener);
  },
});
