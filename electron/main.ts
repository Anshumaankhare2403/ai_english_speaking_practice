import { app, BrowserWindow, session } from 'electron';
import path from 'node:path';
import { registerIpcHandlers } from './ipc/registerHandlers';
import { applyWindowSecurity } from './security/windowSecurity';
import { createAppServices, type AppServices } from './services/createAppServices';

let mainWindow: BrowserWindow | null = null;
let services: AppServices | null = null;

function resolveResourcePath(...segments: string[]): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, ...segments);
  }
  return path.resolve(__dirname, '..', '..', ...segments);
}

function createWindow(): void {
  const isDev = process.env.NODE_ENV === 'development';
  const devUrl = process.env.SPEAKMATE_DEV_URL || 'http://localhost:5173';
  const devOrigin = isDev ? new URL(devUrl).origin : null;

  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'assets', 'icon.png')
    : path.resolve(__dirname, '..', '..', 'assets', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: '#090d16',
    title: 'SpeakMate AI',
    icon: iconPath,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  applyWindowSecurity(mainWindow, session.defaultSession, devOrigin);

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  if (isDev) {
    void mainWindow.loadURL(devUrl);
  } else {
    const indexPath = path.resolve(__dirname, '..', '..', 'dist', 'index.html');
    void mainWindow.loadFile(indexPath);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  const customUserData = process.env.SPEAKMATE_USER_DATA_DIR;
  if (customUserData) {
    app.setPath('userData', customUserData);
  }

  const userDataDir = app.getPath('userData');
  const dbPath = path.join(userDataDir, 'speakmate.db');
  const workerScriptPath = resolveResourcePath('resources', 'speech', 'faster_whisper_worker.py');

  services = createAppServices({
    dbPath,
    userDataDir,
    workerScriptPath,
  });

  registerIpcHandlers(services, () => mainWindow);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  services?.close();
  services = null;
});
