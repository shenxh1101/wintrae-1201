declare global {
  interface Window {
    electronAPI?: {
      saveExhibition: (data: any) => Promise<{ success: boolean; path?: string }>
      loadExhibition: () => Promise<{ success: boolean; data?: any }>
      exportList: (data: any) => Promise<{ success: boolean; path?: string }>
      selectImage: () => Promise<{ success: boolean; dataUrl?: string }>
      selectAudio: () => Promise<{ success: boolean; dataUrl?: string; fileName?: string }>
    }
  }
}

export const electronAPI = window.electronAPI || {
  saveExhibition: async () => ({ success: false }),
  loadExhibition: async () => ({ success: false }),
  exportList: async () => ({ success: false }),
  selectImage: async () => ({ success: false }),
  selectAudio: async () => ({ success: false }),
}

export const ipcInvoke = async (channel: string, ...args: any[]): Promise<any> => {
  if (window.electronAPI) {
    switch (channel) {
      case 'save-exhibition':
        return electronAPI.saveExhibition(args[0])
      case 'load-exhibition':
        return electronAPI.loadExhibition()
      case 'export-list':
        return electronAPI.exportList(args[0])
      case 'select-image':
        return electronAPI.selectImage()
      case 'select-audio':
        return electronAPI.selectAudio()
    }
  }
  return { success: false }
}
