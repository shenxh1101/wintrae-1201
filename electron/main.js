const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: true,
    },
    title: '博物馆语音导览制作工具',
  })

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  } else {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  }
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('save-exhibition', async (_event, data) => {
  const result = await dialog.showSaveDialog({
    title: '保存展览',
    defaultPath: `${data.name}.json`,
    filters: [{ name: '展览文件', extensions: ['json'] }],
  })

  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2))
    return { success: true, path: result.filePath }
  }
  return { success: false }
})

ipcMain.handle('load-exhibition', async () => {
  const result = await dialog.showOpenDialog({
    title: '加载展览',
    filters: [{ name: '展览文件', extensions: ['json'] }],
    properties: ['openFile'],
  })

  if (!result.canceled && result.filePaths[0]) {
    const content = fs.readFileSync(result.filePaths[0], 'utf-8')
    return { success: true, data: JSON.parse(content) }
  }
  return { success: false }
})

ipcMain.handle('export-list', async (_event, data) => {
  const result = await dialog.showSaveDialog({
    title: '导出讲解清单',
    defaultPath: `${data.exhibitionName}_讲解清单.csv`,
    filters: [{ name: 'CSV文件', extensions: ['csv'] }],
  })

  if (!result.canceled && result.filePath) {
    const headers = ['编号', '展品名称', '展厅', '建议停留时长', '中文讲解', '英文讲解', '儿童版讲解', '音频状态']
    const rows = data.items.map((item) => [
      item.code,
      item.title,
      item.hall,
      item.duration + '分钟',
      item.scripts.zh ? '已填写' : '未填写',
      item.scripts.en ? '已填写' : '未填写',
      item.childrenScript ? '已填写' : '未填写',
      item.audioFile ? '已上传' : '缺失',
    ])

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
    fs.writeFileSync(result.filePath, '\uFEFF' + csv)
    return { success: true, path: result.filePath }
  }
  return { success: false }
})

ipcMain.handle('select-image', async () => {
  const result = await dialog.showOpenDialog({
    title: '选择封面图',
    filters: [{ name: '图片文件', extensions: ['jpg', 'jpeg', 'png', 'gif'] }],
    properties: ['openFile'],
  })

  if (!result.canceled && result.filePaths[0]) {
    const imageBuffer = fs.readFileSync(result.filePaths[0])
    const base64 = imageBuffer.toString('base64')
    const ext = path.extname(result.filePaths[0]).slice(1)
    return { success: true, dataUrl: `data:image/${ext};base64,${base64}` }
  }
  return { success: false }
})

ipcMain.handle('select-audio', async () => {
  const result = await dialog.showOpenDialog({
    title: '选择音频文件',
    filters: [{ name: '音频文件', extensions: ['mp3', 'wav', 'm4a'] }],
    properties: ['openFile'],
  })

  if (!result.canceled && result.filePaths[0]) {
    const audioBuffer = fs.readFileSync(result.filePaths[0])
    const base64 = audioBuffer.toString('base64')
    const ext = path.extname(result.filePaths[0]).slice(1)
    return { success: true, dataUrl: `data:audio/${ext};base64,${base64}`, fileName: path.basename(result.filePaths[0]) }
  }
  return { success: false }
})
