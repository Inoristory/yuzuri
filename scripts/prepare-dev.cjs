const fs = require('fs')
const path = require('path')
const { execFileSync, spawnSync } = require('child_process')

function stopOrphanedElectron() {
  if (process.platform !== 'win32') return
  try {
    execFileSync('taskkill.exe', ['/f', '/im', 'electron.exe'], {
      windowsHide: true,
      stdio: 'ignore'
    })
  } catch {
    // No Electron process is running, or taskkill is unavailable.
  }
}

function electronExecutablePath() {
  const packageRoot = path.dirname(require.resolve('electron/package.json'))
  return process.platform === 'win32'
    ? path.join(packageRoot, 'dist', 'electron.exe')
    : path.join(packageRoot, 'dist', 'electron')
}

function installElectronRuntime() {
  const installScript = require.resolve('electron/install.js')
  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0], 10)
  const nodeArgs = nodeMajor >= 22 ? ['--use-system-ca', installScript] : [installScript]
  const result = spawnSync(process.execPath, nodeArgs, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error('Electron runtime installation failed.')
  }
}

stopOrphanedElectron()
if (!fs.existsSync(electronExecutablePath())) {
  console.log('Electron runtime is missing; restoring it before starting dev mode...')
  installElectronRuntime()
}
