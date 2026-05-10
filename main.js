const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');

let mainWindow;
let tray;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 580,
    resizable: false,
    frame: true,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Remove menu bar
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // Create tray icon
  createTray();
}

function createTray() {
  // Create a simple 16x16 tray icon
  const icon = nativeImage.createFromDataURL(
    'data:image/png;base64,' +
    'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAABHNCSVQICAgIfAhkiAAAAAlwSFlz' +
    'AAAAbwAAAG8B8aLcQwAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAEoSURB' +
    'VDiNpZMxTsNAEEX/rNeOAwUlHVdA4gJcAokLUNDRcAQkLkCBaOgouQIVHZyAgoKSK0QiILHT' +
    'JbK9Iwc4ib1Oo5n5b3Zn9h+UUkREYDQa3Z+cnLyEEJosy8jzHAAMw4AxBtbaJ601i8XiGQAm' +
    'k8k9AGa73R4AWK1WAICqqpCmKZRSmM/nAIDT0xOUZYnJZPKy2+2eAWC9XsM5B2MM+r4HAEQE' +
    'YwxEBM45AEBd1zDGgIhgvV7DGAMiwmKxwGq1Qp7nUBACTdPAGAMiwm63Q5ZlEBE0TQMRQZqmkHMe' +
    'RB+lFBaLBdI0RdM0cM6haRq0bYvD4YCqqhCGEYgo4ByCIIC1Fs45hGEIIoKIYD6fQ1EU8Pv9' +
    'UJYlRB+IogjD4RBVVWE4HMLn88E5h8lkgtFoBKUUTk5OEEXRHwCMRqM3pRResiz7AQO/tcFZ' +
    '3LGxAAAAAElFTkSuQmCC'
  );

  tray = new Tray(icon);
  tray.setToolTip('番茄钟');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    mainWindow.show();
    mainWindow.focus();
  });
}

// IPC handlers
ipcMain.on('show-notification', (event, { title, body }) => {
  if (Notification.isSupported()) {
    const notification = new Notification({ title, body });
    notification.show();
    notification.on('click', () => {
      mainWindow.show();
      mainWindow.focus();
    });
  }
});

ipcMain.on('update-tray-timer', (event, timeStr) => {
  if (tray) {
    tray.setToolTip(`番茄钟 - ${timeStr}`);
  }
});

ipcMain.on('flash-window', () => {
  if (mainWindow) {
    if (!mainWindow.isVisible()) {
      mainWindow.show();
      mainWindow.focus();
    }
  }
});

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {});

app.on('before-quit', () => {
  app.isQuitting = true;
});
