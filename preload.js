const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  showNotification: (title, body) => {
    ipcRenderer.send('show-notification', { title, body });
  },
  updateTrayTimer: (timeStr) => {
    ipcRenderer.send('update-tray-timer', timeStr);
  },
  flashWindow: () => {
    ipcRenderer.send('flash-window');
  },
});
