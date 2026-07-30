import {
  app,
  BrowserWindow,
  globalShortcut,
  Tray,
  Menu,
  ipcMain,
  nativeImage,
} from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import { captureScreen } from './screen-capture';
import { analyzeWithFailover } from './ai-providers';
import { friendlyErrorMessage } from './ai-providers/errors';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

const settingsPath = path.join(app.getPath('userData'), 'settings.json');

interface FullSettings {
  providerPriority?: string[];
  grokApiKey?: string;
  groqApiKey?: string;
  mistralApiKey?: string;
  openrouterApiKey?: string;
  grokModel?: string;
  groqModel?: string;
  mistralModel?: string;
  openrouterModel?: string;
  grokBaseUrl?: string;
  groqBaseUrl?: string;
  mistralBaseUrl?: string;
  openrouterBaseUrl?: string;
  hotkey?: string;
}

function mergeEnvInto(settings: FullSettings): void {
  const envMap: Record<string, string | undefined> = {
    grokApiKey: process.env.GROK_API_KEY,
    groqApiKey: process.env.GROQ_API_KEY,
    mistralApiKey: process.env.MISTRAL_API_KEY,
    openrouterApiKey: process.env.OPENROUTER_API_KEY,
  };
  for (const [key, envVal] of Object.entries(envMap)) {
    if (envVal && !(settings as any)[key]) {
      (settings as any)[key] = envVal;
    }
  }
}

function loadSettings(): FullSettings {
  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    delete raw.apiKey;
    if (raw.provider) {
      raw.providerPriority = [raw.provider];
    } else if (!raw.providerPriority || raw.providerPriority.length === 0) {
      raw.providerPriority = ['grok', 'groq', 'mistral', 'openrouter'];
    }
    delete raw.provider;
    mergeEnvInto(raw);
    return raw;
  } catch {
    const fallback: FullSettings = { providerPriority: ['grok', 'groq', 'mistral', 'openrouter'] };
    mergeEnvInto(fallback);
    return fallback;
  }
}

function saveSettings(settings: Record<string, unknown>) {
  const current = loadSettings();
  const merged = { ...current, ...settings };
  fs.writeFileSync(settingsPath, JSON.stringify(merged, null, 2));
}

app.whenReady().then(async () => {
  dotenv.config();

  mainWindow = new BrowserWindow({
    width: 280,
    height: 360,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true);
  mainWindow.loadFile(path.join(__dirname, '../src/index.html'));

  mainWindow.on('blur', () => {
    if (mainWindow) {
      mainWindow.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  globalShortcut.register('CommandOrControl+Shift+H', () => {
    mainWindow?.webContents.send('trigger-capture');
  });

  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">
    <circle cx="16" cy="16" r="15" fill="#d4a574"/>
    <circle cx="11" cy="12" r="3" fill="#333"/>
    <circle cx="10" cy="11" r="1.2" fill="white"/>
    <circle cx="21" cy="12" r="3" fill="#333"/>
    <circle cx="20" cy="11" r="1.2" fill="white"/>
    <ellipse cx="16" cy="19" rx="2.5" ry="1.8" fill="#f08080"/>
  </svg>`;
  const trayIcon = nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svgIcon).toString('base64')}`
  );
  tray = new Tray(trayIcon);
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Settings',
      click: () => {
        mainWindow?.webContents.send('show-settings');
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);
  tray.setToolTip('HamsterRoger');
  tray.setContextMenu(contextMenu);

  ipcMain.on('drag-window', (_event, dx: number, dy: number) => {
    const [x, y] = mainWindow!.getPosition();
    mainWindow!.setPosition(x + dx, y + dy);
  });

  ipcMain.handle('capture-screen', async (_event, prompt?: string, existingImageBase64?: string) => {
    try {
      const settings = loadSettings();
      const priority = settings.providerPriority && settings.providerPriority.length > 0
        ? settings.providerPriority
        : ['grok', 'groq', 'mistral', 'openrouter'];
      const hasAnyKey = priority.some(p => {
        if (p === 'grok') return !!settings.grokApiKey;
        if (p === 'groq') return !!settings.groqApiKey;
        if (p === 'mistral') return !!settings.mistralApiKey;
        if (p === 'openrouter') return !!settings.openrouterApiKey;
        return false;
      });
      if (!hasAnyKey) {
        return { success: false, error: "No API key found for any provider. Add at least one key to your .env file (see .env.example) and restart the app." };
      }

      let imageBase64 = existingImageBase64;
      let isFresh = false;
      if (!imageBase64) {
        console.log('[capture-screen] calling captureScreen() for fresh capture');
        imageBase64 = await captureScreen();
        console.log('[capture-screen] captured', imageBase64.length, 'bytes of base64 data, hash:', imageBase64.slice(0, 40) + '...');
        isFresh = true;
      } else {
        console.log('[capture-screen] REUSING existing imageBase64 (length:', imageBase64.length, ', hash:', imageBase64.slice(0, 40) + '...)');
      }
      const result = await analyzeWithFailover(imageBase64, prompt || '', settings);
      return { success: true, response: result.text, providerUsed: result.providerUsed, imageBase64: isFresh ? imageBase64 : undefined };
    } catch (error: any) {
      return { success: false, error: friendlyErrorMessage(error) };
    }
  });

  ipcMain.handle('get-settings', () => {
    return loadSettings();
  });

  ipcMain.handle('save-settings', (_event, newSettings: Record<string, unknown>) => {
    try {
      saveSettings(newSettings);
      return true;
    } catch {
      return false;
    }
  });
});

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
