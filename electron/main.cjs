const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

// Allow immediate full Web Audio playback for PXR GAME PRESENTS intro + jumpscare + head explosion!
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-features', 'WebHID');

function createWindow() {
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    width: 1440,
    height: 810,
    minWidth: 1024,
    minHeight: 600,
    title: 'VEILLE — Pavillon 04 (PXR GAME)',
    backgroundColor: '#020203',
    fullscreen: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });

  // Load built Vite bundle cleanly
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  // Toggle borderless fullscreen with F11 or Alt+Enter
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && (input.key === 'F11' || (input.alt && input.key === 'Enter'))) {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  // Start maximized for immersive horror atmosphere
  win.maximize();
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
