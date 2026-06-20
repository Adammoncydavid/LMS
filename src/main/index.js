import { app, BrowserWindow, nativeTheme } from 'electron'
import path from 'path'
import { getConnection, closeConnection } from './database/connection'
import { initializeSchema } from './database/schema'
import { runMigrations } from './database/migrations'
import { seedDatabase } from './database/seed'
import { registerAllHandlers } from './ipc/handlers'
import settingsService from './services/settings'

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Library Management System',
    icon: path.join(__dirname, '../../resources/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    },
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0D1117' : '#FAFBFC'
  })

  // Show when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  // Load the renderer
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function initializeDatabase() {
  console.log('[App] Initializing database...')
  const startTime = Date.now()

  getConnection()
  initializeSchema()
  runMigrations()
  seedDatabase()

  console.log(`[App] Database ready in ${Date.now() - startTime}ms`)
}

// App lifecycle
app.whenReady().then(() => {
  initializeDatabase()
  registerAllHandlers()
  createWindow()

  // Generate notifications on startup
  settingsService.generateNotifications()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  closeConnection()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  closeConnection()
})
