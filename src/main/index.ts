import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { mainWindow, setMainWindow } from './state'
import { startRuntimeMonitor, stopRuntimeMonitor } from './runtime'
import { loadGameRegistry, startCompaniesDetection, applyLoginItemSettings } from './game-registry'
import { writeDiagnosticLog } from './log'
import { initTray, destroyTray } from './tray'
import { settingsStore } from './settings'
import { launchGameFromTray } from './game-launch'
import './ipc-handlers'

process.on('uncaughtException', (error) => {
  void writeDiagnosticLog('uncaught-exception', error)
  setTimeout(() => app.quit(), 0)
})

process.on('unhandledRejection', (reason) => {
  void writeDiagnosticLog('unhandled-rejection', reason)
})

app.whenReady().then(() => {
  loadGameRegistry()
  applyLoginItemSettings(settingsStore.read())
  createWindow()
  initTray(launchGameFromTray)
  startRuntimeMonitor()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      loadGameRegistry()
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  stopRuntimeMonitor()
  destroyTray()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    mainWindow?.hide()
  }
})

function createWindow(): void {
  setMainWindow(new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 600,
    resizable: true,
    maximizable: false,
    show: false,
    frame: false,
    transparent: false,
    backgroundColor: '#0A0A0F',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // sandbox: false is required because the preload script uses Node.js APIs (fs, path)
      // for IPC handlers that interact with the file system. Enabling sandbox would break
      // the Sophon downloader and settings store which depend on Node.js file operations.
      // A future refactor could move all file I/O to the main process exclusively.
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: !is.dev
    }
  }))

  mainWindow.on('ready-to-show', () => {
    if (!process.argv.includes('--hidden')) {
      mainWindow?.show()
    }
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    void writeDiagnosticLog('render-process-gone', details)
  })

  mainWindow.webContents.on('unresponsive', () => {
    void writeDiagnosticLog('render-process-unresponsive', {
      url: mainWindow?.webContents.getURL() || ''
    })
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}


