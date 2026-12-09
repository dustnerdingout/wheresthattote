/**
 * backup.ts (phone): saves backup and spreadsheet files and opens backups to restore.
 * The file formats live in ../shared/backup.ts, the same ones the website uses,
 * so a website backup restores here and the other way around.
 *
 *   shareText   writes a file to the app's cache and opens the share sheet
 *               (Save to Files, AirDrop, Mail, Google Drive...)
 *   pickBackup  opens the Files picker and returns the chosen file's text, or null if cancelled
 *
 * backup.web.ts does the same jobs in the browser preview.
 */
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import * as DocumentPicker from 'expo-document-picker'

export async function shareText(name: string, text: string, mimeType: string, UTI: string) {
  const f = new File(Paths.cache, name)
  if (f.exists) f.delete()
  f.create()
  await f.write(text)
  await Sharing.shareAsync(f.uri, { mimeType, UTI, dialogTitle: name })
}

export async function pickBackup(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', 'text/plain', '*/*'], copyToCacheDirectory: true })
  if (r.canceled) return null
  return new File(r.assets[0].uri).text()
}
