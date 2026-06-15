const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  saveExhibition: (data) => ipcRenderer.invoke('save-exhibition', data),
  loadExhibition: () => ipcRenderer.invoke('load-exhibition'),
  exportList: (data) => ipcRenderer.invoke('export-list', data),
  selectImage: () => ipcRenderer.invoke('select-image'),
  selectAudio: () => ipcRenderer.invoke('select-audio'),
})
