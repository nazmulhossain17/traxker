// main.ts - Fixed screenshot upload function
import { app, BrowserWindow, Tray, Menu, ipcMain, desktopCapturer, screen } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import si from 'systeminformation'
import os from 'os'
import FormData from 'form-data'
import axios from 'axios'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const API_BASE_URL = 'http://localhost:4000/api'
const CLOUDINARY_UPLOAD_URL = 'http://localhost:3000/api/upload'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let screenshotInterval: NodeJS.Timeout | null = null
let isScreenshotEnabled = false
let screenshotsDir = ''
let systemRegistered = false
let currentSystemId: number | null = null
let currentSnapshotId: number | null = null
let systemMacAddress: string = ''

declare module 'electron' {
  interface App {
    isQuitting?: boolean
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(process.resourcesPath, 'dist/index.html'))
  }

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
    return false
  })
}

function createTray() {
  const iconPath = path.join(__dirname, '../public/icon.png')
  tray = new Tray(iconPath)
  
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show App',
      click: () => {
        mainWindow.show()
      },
    },
    {
      label: 'Refresh System Info',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('refresh-system-info')
        }
      },
    },
    {
      type: 'separator',
    },
    {
      label: 'Quit',
      click: () => {
        app.isQuitting = true
        app.quit()
      },
    },
  ])

  tray.setToolTip('System Info Monitor')
  tray.setContextMenu(contextMenu)

  tray.on('click', () => {
    mainWindow.show()
  })
}

async function getSystemInfo() {
  try {
    const [cpu, mem, osInfo, system, networkInterfaces, currentLoad, fsSize] = await Promise.all([
      si.cpu(),
      si.mem(),
      si.osInfo(),
      si.system(),
      si.networkInterfaces(),
      si.currentLoad(),
      si.fsSize(),
    ])

    const networkInfo = networkInterfaces.find(iface => !iface.internal && iface.ip4) || networkInterfaces[0]
    systemMacAddress = networkInfo ? networkInfo.mac : 'unknown'

    return {
      hostname: os.hostname(),
      username: os.userInfo().username,
      platform: os.platform(),
      osType: os.type(),
      osRelease: os.release(),
      osVersion: osInfo.distro + ' ' + osInfo.release,
      arch: os.arch(),
      ipAddress: networkInfo ? networkInfo.ip4 : 'N/A',
      macAddress: systemMacAddress,
      cpuModel: cpu.manufacturer + ' ' + cpu.brand,
      cpuCores: cpu.cores,
      cpuSpeed: cpu.speed + ' GHz',
      totalMemory: (mem.total / (1024 ** 3)).toFixed(2) + ' GB',
      freeMemory: (mem.free / (1024 ** 3)).toFixed(2) + ' GB',
      usedMemory: (mem.used / (1024 ** 3)).toFixed(2) + ' GB',
      memoryUsagePercent: ((mem.used / mem.total) * 100).toFixed(2) + '%',
      cpuLoad: currentLoad.currentLoad.toFixed(2) + '%',
      uptime: (os.uptime() / 3600).toFixed(2) + ' hours',
      diskInfo: fsSize.map(disk => ({
        fs: disk.fs,
        type: disk.type,
        size: (disk.size / (1024 ** 3)).toFixed(2) + ' GB',
        used: (disk.used / (1024 ** 3)).toFixed(2) + ' GB',
        available: (disk.available / (1024 ** 3)).toFixed(2) + ' GB',
        usePercent: disk.use.toFixed(2) + '%',
      })),
    }
  } catch (error) {
    console.error('Error getting system info:', error)
    return null
  }
}

async function registerOrLoginSystem() {
  try {
    const systemInfo = await getSystemInfo()
    if (!systemInfo) {
      console.error('Failed to get system info')
      return false
    }

    const response = await axios.post(`${API_BASE_URL}/systems/register`, systemInfo)
    
    if (response.data.success) {
      systemRegistered = true
      currentSystemId = response.data.system.id
      currentSnapshotId = response.data.snapshotId
      console.log(response.data.message, '- System ID:', currentSystemId)
      return true
    }
    return false
  } catch (error) {
    console.error('Error registering/logging in system:', error)
    return false
  }
}

// FIXED: Upload screenshot to cloudinary-mini server
async function uploadScreenshotToCloudinary(screenshotPath: string): Promise<string | null> {
  try {
    const formData = new FormData()
    
    // IMPORTANT: Use 'image' (singular) to match the server's expectation
    formData.append('image', fs.createReadStream(screenshotPath), {
      filename: path.basename(screenshotPath),
      contentType: 'image/png'
    })

    const response = await axios.post(CLOUDINARY_UPLOAD_URL, formData, {
      headers: {
        ...formData.getHeaders(),
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    })

    // Check for the URL in the response
    if (response.data && response.data.url) {
      console.log('Screenshot uploaded successfully:', response.data.url)
      return response.data.url
    } else if (response.data && response.data.data && response.data.data.url) {
      console.log('Screenshot uploaded successfully:', response.data.data.url)
      return response.data.data.url
    }
    
    console.error('No URL in response:', response.data)
    return null
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Error uploading to cloudinary:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      })
    } else {
      console.error('Error uploading to cloudinary:', error)
    }
    return null
  }
}

async function saveScreenshotToDatabase(screenshotUrl: string) {
  try {
    const response = await axios.post(`${API_BASE_URL}/systems/screenshot`, {
      macAddress: systemMacAddress,
      screenshotUrl,
    })

    if (response.data.success) {
      console.log('Screenshot saved to database')
      return true
    }
    return false
  } catch (error) {
    console.error('Error saving screenshot to database:', error)
    return false
  }
}

async function captureScreenshot() {
  try {
    if (!systemRegistered) {
      console.log('System not registered, skipping screenshot')
      return
    }

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: screen.getPrimaryDisplay().workAreaSize
    })

    if (sources.length === 0) {
      console.error('No screen sources available')
      return
    }

    const screenshot = sources[0].thumbnail
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `screenshot-${timestamp}.png`
    const filepath = path.join(screenshotsDir, filename)

    // Save locally
    fs.writeFileSync(filepath, screenshot.toPNG())
    console.log(`Screenshot saved locally: ${filepath}`)

    // Upload to cloudinary
    const cloudinaryUrl = await uploadScreenshotToCloudinary(filepath)
    
    if (cloudinaryUrl) {
      // Save to database
      await saveScreenshotToDatabase(cloudinaryUrl)
      
      if (mainWindow) {
        mainWindow.webContents.send('screenshot-captured', {
          filename,
          filepath,
          cloudinaryUrl,
        })
      }
    } else {
      console.log('Screenshot saved locally but upload failed')
    }
  } catch (error) {
    console.error('Error capturing screenshot:', error)
  }
}

function startScreenshots(interval: number = 30000) {
  if (screenshotInterval) {
    clearInterval(screenshotInterval)
  }

  if (process.platform === 'win32') {
    screenshotsDir = 'C:\\Users\\Public\\screenshots'
  } else {
    screenshotsDir = path.join(app.getPath('pictures'), 'SystemMonitorScreenshots')
  }
  
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true })
  }

  isScreenshotEnabled = true
  captureScreenshot()
  
  screenshotInterval = setInterval(() => {
    captureScreenshot()
  }, interval)

  console.log(`Screenshots started, saving to: ${screenshotsDir}`)
  return { enabled: true, directory: screenshotsDir, interval }
}

function stopScreenshots() {
  if (screenshotInterval) {
    clearInterval(screenshotInterval)
    screenshotInterval = null
  }
  isScreenshotEnabled = false
  console.log('Screenshots stopped')
  return { enabled: false }
}

ipcMain.handle('get-system-info', async () => {
  return await getSystemInfo()
})

ipcMain.handle('start-screenshots', async (event, interval?: number) => {
  return startScreenshots(interval)
})

ipcMain.handle('stop-screenshots', async () => {
  return stopScreenshots()
})

ipcMain.handle('get-screenshot-status', async () => {
  return {
    enabled: isScreenshotEnabled,
    directory: screenshotsDir,
    systemRegistered,
  }
})

ipcMain.handle('open-screenshots-folder', async () => {
  if (screenshotsDir && fs.existsSync(screenshotsDir)) {
    const { shell } = require('electron')
    shell.openPath(screenshotsDir)
  }
})

app.whenReady().then(async () => {
  createWindow()
  createTray()

  // Register or login system on startup
  await registerOrLoginSystem()

  startScreenshots(30000)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  app.isQuitting = true
})