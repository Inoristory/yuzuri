import { app } from 'electron'
import { SettingsStore } from './settings-store'

export const settingsStore = new SettingsStore(() => app.getPath('userData'))
