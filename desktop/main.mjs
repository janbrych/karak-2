/**
 * Desktopová appka (Electron): hra běží lokálně v okně s plnou grafikou (?efekty=2 – ultra),
 * s vestavěným herním serverem. Hrát jde:
 *  - sám proti počítači – bez internetu,
 *  - s kamarády ve stejné síti – otevřou v prohlížeči adresu z menu Hra → Adresa pro kamarády,
 *  - online – menu Hra → Online server (připojí se na server na Fly.io).
 */
import { app, BrowserWindow, Menu, dialog, shell, clipboard } from "electron";
import path from "node:path";
import net from "node:net";
import os from "node:os";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ONLINE_SERVER = "wss://sezeru-haze-jako-jerky.fly.dev";
const FIRST_PORT = 2567;
const TITLE = "Sežeru haze jako jerky";

// grafika naplno: i na kartách, které má Chromium na černé listině, a na výkonné GPU
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("force_high_performance_gpu");

/** Sestavená hra: v balíčku vedle appky (extraResources), při vývoji client/dist. */
const clientDir = app.isPackaged ? path.join(process.resourcesPath, "client") : path.join(here, "..", "client", "dist");

/** První volný port od 2567 (kdyby už jeden server běžel). */
function freePort(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(freePort(port + 1)));
    probe.once("listening", () => probe.close(() => resolve(port)));
    probe.listen(port, "0.0.0.0");
  });
}

/** IP adresy počítače v místní síti – na ně se připojí kamarádi. */
function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i.address);
}

let win = null;
let port = FIRST_PORT;
const localUrl = (query = "") => `http://localhost:${port}/?efekty=2${query}`;

function buildMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "Hra",
      submenu: [
        { label: "Hrát na tomto počítači / v místní síti", accelerator: "CmdOrCtrl+L", click: () => win?.loadURL(localUrl()) },
        { label: "Hrát online (server na internetu)", accelerator: "CmdOrCtrl+O", click: () => win?.loadURL(localUrl(`&server=${encodeURIComponent(ONLINE_SERVER)}`)) },
        { type: "separator" },
        {
          label: "Adresa pro kamarády v síti…",
          click: async () => {
            const urls = lanAddresses().map((ip) => `http://${ip}:${port}`);
            const text = urls.length
              ? `Kamarádi na stejné Wi-Fi otevřou v prohlížeči:\n\n${urls.join("\n")}\n\nPak zadají kód místnosti z lobby. (Systém se může zeptat na povolení sítě – potvrď.)`
              : "Počítač není připojený k žádné síti.";
            const { response } = await dialog.showMessageBox(win, {
              type: "info", title: "Hra v místní síti", message: text,
              buttons: urls.length ? ["Zkopírovat adresu", "Zavřít"] : ["Zavřít"],
            });
            if (urls.length && response === 0) clipboard.writeText(urls[0]);
          },
        },
        { type: "separator" },
        { label: "Celá obrazovka", accelerator: isMac ? "Ctrl+Cmd+F" : "F11", click: () => win?.setFullScreen(!win.isFullScreen()) },
        { label: "Obnovit", accelerator: "CmdOrCtrl+R", click: () => win?.reload() },
        { label: "Nástroje pro vývojáře", accelerator: isMac ? "Alt+Cmd+I" : "Ctrl+Shift+I", click: () => win?.webContents.toggleDevTools() },
        ...(isMac ? [] : [{ type: "separator" }, { role: "quit", label: "Konec" }]),
      ],
    },
    { role: "editMenu", label: "Úpravy" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 600,
    title: TITLE, backgroundColor: "#0e120b", autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  win.once("ready-to-show", () => win.show());
  // odkazy ven (GitHub, nápověda) do normálního prohlížeče
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  await win.loadURL(localUrl());
}

app.whenReady().then(async () => {
  port = await freePort(FIRST_PORT);
  try {
    const { startServer } = await import("./dist/server.mjs");
    await startServer(port, clientDir);
  } catch (err) {
    dialog.showErrorBox(TITLE, `Herní server se nespustil:\n${err?.stack ?? err}`);
    app.quit();
    return;
  }
  buildMenu();
  await createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("window-all-closed", () => app.quit());
