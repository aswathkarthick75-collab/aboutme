const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  // Main app → Overlay
  activateLens: () => ipcRenderer.send("activate-lens"),
  deactivateLens: () => ipcRenderer.send("deactivate-lens"),

  // Open external applications
  openApp: (appName) => ipcRenderer.send("open-app", appName),

  // Desktop Audio Capture
  getDesktopSourceId: () => ipcRenderer.invoke("get-desktop-source-id"),

  // Overlay mouse event control
  setIgnoreMouse: (ignore) => ipcRenderer.send("set-ignore-mouse", ignore),

  // Listen for lens state changes (used by overlay)
  onLensActivated: (callback) => ipcRenderer.on("lens-activated", callback),
  onLensDeactivated: (callback) => ipcRenderer.on("lens-deactivated", callback),
  onCaptionUpdate: (callback) => ipcRenderer.on("caption-update", callback),
});
