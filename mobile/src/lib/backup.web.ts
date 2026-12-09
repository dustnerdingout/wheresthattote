/** backup.web.ts: the browser preview version of backup.ts (download a file, pick a file). */
import * as DocumentPicker from 'expo-document-picker'

export async function shareText(name: string, text: string, mimeType: string, _UTI: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function pickBackup(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/json' })
  if (r.canceled) return null
  return (await r.assets[0].file?.text()) ?? null
}
