import { Tray, Menu, nativeImage, type NativeImage, type MenuItemConstructorOptions, app } from 'electron'
import { setTray, tray, mainWindow } from './state'
import { GAMES_BY_COMPANY, COMPANY_CONFIG } from './game-registry'

let trayRefreshTimer: ReturnType<typeof setTimeout> | null = null
let trayLaunchFn: ((gameId: string) => void) | null = null

function createTrayIcon(): NativeImage {
  const size = 32
  const canvas = Buffer.alloc(size * size * 4)
  const cx = size / 2, cy = size / 2, r = size / 2 - 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const idx = (y * size + x) * 4
      if (dist <= r) {
        const alpha = Math.max(0, 1 - (dist / r) * 0.3)
        canvas[idx] = 0
        canvas[idx + 1] = 230
        canvas[idx + 2] = 118
        canvas[idx + 3] = Math.round(255 * alpha)
      } else {
        canvas[idx + 3] = 0
      }
    }
  }
  return nativeImage.createFromBuffer(canvas, { width: size, height: size })
}

function showMainWindow(): void {
  if (mainWindow) { mainWindow.show(); mainWindow.focus() }
}

function freshBuildTrayMenu(): MenuItemConstructorOptions[] {
  const gameMenus: MenuItemConstructorOptions[] = Object.entries(COMPANY_CONFIG).map(([companyId, company]) => ({
    label: company.name,
    submenu: (GAMES_BY_COMPANY[companyId] || []).length > 0
      ? (GAMES_BY_COMPANY[companyId] || []).map(([gameId, game]) => ({
          label: game.name,
          click: () => { if (trayLaunchFn) trayLaunchFn(gameId) }
        }))
      : [{ label: 'No games available', enabled: false }]
  }))

  return [
    { label: '\u663E\u793A\u7A97\u53E3', click: showMainWindow },
    ...(gameMenus.length > 0 ? [{ type: 'separator' as const }, { label: 'Quick Launch', submenu: gameMenus }] : []),
    { type: 'separator' as const },
    { label: 'Exit', click: () => { tray?.destroy(); setTray(null); app.quit() } }
  ]
}

export function initTray(launchFromTray: (gameId: string) => void): void {
  trayLaunchFn = launchFromTray
  setTray(new Tray(createTrayIcon()))
  tray!.setToolTip('YUZURI')
  refreshTrayMenu()
  tray!.on('double-click', showMainWindow)
}

export function refreshTrayMenu(): void {
  if (!tray) return
  tray.setContextMenu(Menu.buildFromTemplate(freshBuildTrayMenu()))
}

export function scheduleTrayMenuRefresh(): void {
  if (trayRefreshTimer) clearTimeout(trayRefreshTimer)
  trayRefreshTimer = setTimeout(() => { trayRefreshTimer = null; refreshTrayMenu() }, 250)
}

export function destroyTray(): void {
  if (trayRefreshTimer) { clearTimeout(trayRefreshTimer); trayRefreshTimer = null }
  tray?.destroy()
  setTray(null)
}
