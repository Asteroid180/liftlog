// Thin wrappers over Capacitor plugins, with browser fallbacks for development.
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { App as CapApp } from '@capacitor/app'
import { emptyState, normalizeState } from './logic.js'

const KEY = 'liftlog.state.v1'

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return normalizeState(JSON.parse(raw))
  } catch { /* fall through */ }
  return emptyState()
}

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full/unavailable */ }
}

export async function tap() {
  if (!Capacitor.isNativePlatform()) return
  try { await Haptics.impact({ style: ImpactStyle.Light }) } catch { /* ignore */ }
}

export const canShareFiles = () => Capacitor.isNativePlatform()

/** Save a text file and open the Android share sheet (Drive, email, Files…). */
export async function shareTextFile(filename, text, mime) {
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({
      path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8,
    })
    await Share.share({ title: filename, files: [res.uri], dialogTitle: 'Save or send' })
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Android hardware back button. handler() returns true if it handled the press. */
export function onBack(handler) {
  if (!Capacitor.isNativePlatform()) return () => {}
  const p = CapApp.addListener('backButton', () => {
    if (!handler()) CapApp.minimizeApp()
  })
  return () => { p.then((h) => h.remove()) }
}
