const { app, BrowserWindow, ipcMain, screen, shell, desktopCapturer } = require("electron");
const path = require("path");
const { exec } = require("child_process");
const http = require("http");

let overlayWindow = null;

const COMMAND_PORT = 9876; // Local port for browser → Electron communication

// ─── Overlay Window ───
function createOverlayWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  overlayWindow = new BrowserWindow({
    width: width,
    height: height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: false,
    title: "",
    type: "toolbar", // Hides from Alt+Tab on Windows
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, // Prevent app from slowing down when minimized
    },
  });

  // Load Vite URL in dev mode
  overlayWindow.loadURL("http://localhost:5173/overlay");
  // overlayWindow.loadFile(path.join(__dirname, "overlay.html")); // Keep for production fallback
  
  // Set high priority always-on-top for Windows/Mac
  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });

  overlayWindow.on("closed", () => {
    overlayWindow = null;
  });

  // Start hidden — only shows when mic is clicked in browser
  overlayWindow.hide();
}

// ─── Local HTTP Server (Browser → Electron bridge) ───
function startCommandServer() {
  const server = http.createServer((req, res) => {
    // Allow CORS from the browser website
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(200);
      res.end();
      return;
    }

    if (req.method === "POST") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        try {
          const data = JSON.parse(body);

          if (data.action === "show-overlay") {
            // Mic clicked → show overlay
            if (overlayWindow) {
              overlayWindow.show();
              overlayWindow.setIgnoreMouseEvents(true, { forward: true });
              overlayWindow.webContents.send("lens-activated");
            }
            res.writeHead(200);
            res.end(JSON.stringify({ status: "overlay-shown" }));
          } else if (data.action === "hide-overlay") {
            // Mic stopped → hide overlay
            if (overlayWindow) {
              overlayWindow.webContents.send("lens-deactivated");
              overlayWindow.hide();
            }
            res.writeHead(200);
            res.end(JSON.stringify({ status: "overlay-hidden" }));
          } else if (data.action === "update-caption") {
            // Forward live text from browser to overlay
            if (overlayWindow) {
              overlayWindow.webContents.send("caption-update", data.text || "");
            }
            res.writeHead(200);
            res.end(JSON.stringify({ status: "caption-updated" }));
          } else {
            res.writeHead(400);
            res.end(JSON.stringify({ error: "unknown action" }));
          }
        } catch {
          res.writeHead(400);
          res.end(JSON.stringify({ error: "invalid JSON" }));
        }
      });
    } else {
      res.writeHead(200);
      res.end(JSON.stringify({ status: "lumi-electron-ready" }));
    }
  });

  server.listen(COMMAND_PORT, "127.0.0.1", () => {
    console.log(`LUMI command server running on http://127.0.0.1:${COMMAND_PORT}`);
  });
}

// ─── IPC Handlers (from overlay window) ───

ipcMain.on("deactivate-lens", () => {
  if (overlayWindow) {
    overlayWindow.webContents.send("lens-deactivated");
    overlayWindow.hide();
  }
});

ipcMain.on("set-ignore-mouse", (event, ignore) => {
  if (overlayWindow) {
    if (ignore) {
      overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      overlayWindow.setIgnoreMouseEvents(false);
    }
  }
});

ipcMain.handle("get-desktop-source-id", async () => {
  const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 0, height: 0 } });
  // Find the primary screen source
  const primarySource = sources.find(s => s.name === "Entire Screen" || s.name === "Screen 1") || sources[0];
  return primarySource ? primarySource.id : null;
});

// Open external apps/URLs from voice commands
ipcMain.on("open-app", (event, appName) => {
  const lower = appName.toLowerCase().trim();

  const urlMap = {
    youtube: "https://www.youtube.com",
    google: "https://www.google.com",
    gmail: "https://mail.google.com",
    github: "https://github.com",
    twitter: "https://twitter.com",
    x: "https://x.com",
    spotify: "https://open.spotify.com",
    instagram: "https://www.instagram.com",
    facebook: "https://www.facebook.com",
    whatsapp: "https://web.whatsapp.com",
    chatgpt: "https://chat.openai.com",
    reddit: "https://www.reddit.com",
    netflix: "https://www.netflix.com",
    linkedin: "https://www.linkedin.com",
  };

  const nativeMap = {
    notepad: "notepad.exe",
    calculator: "calc.exe",
    paint: "mspaint.exe",
    explorer: "explorer.exe",
    "file explorer": "explorer.exe",
    "task manager": "taskmgr.exe",
    cmd: "cmd.exe",
    terminal: "wt.exe",
    "command prompt": "cmd.exe",
    settings: "start ms-settings:",
    "snipping tool": "snippingtool.exe",
    word: "start winword",
    excel: "start excel",
    powerpoint: "start powerpnt",
    vscode: "code",
    "vs code": "code",
    "visual studio code": "code",
    chrome: "start chrome",
    firefox: "start firefox",
    edge: "start msedge",
    brave: "start brave",
  };

  for (const [key, url] of Object.entries(urlMap)) {
    if (lower.includes(key)) { shell.openExternal(url); return; }
  }

  for (const [key, command] of Object.entries(nativeMap)) {
    if (lower.includes(key)) {
      exec(command, (err) => { if (err) console.log(`Failed to open ${key}:`, err.message); });
      return;
    }
  }

  if (lower.startsWith("http")) {
    shell.openExternal(lower);
  } else {
    shell.openExternal(`https://www.google.com/search?q=${encodeURIComponent(appName)}`);
  }
});

// ─── App Lifecycle ───

app.whenReady().then(() => {
  createOverlayWindow();
  startCommandServer();
});

app.on("window-all-closed", () => {
  // Keep running in background (no main window, just overlay + server)
});
