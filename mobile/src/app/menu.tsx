/**
 * Menu ( /menu ): "Your data". Opens from the menu icon at the top of Home.
 *   Back up now            saves a backup file through the share sheet (Files, AirDrop, Mail)
 *   Restore from backup    picks a backup file and replaces everything, with Undo
 *   Export to spreadsheet  a CSV for Excel, Numbers or Google Sheets
 *   Contact us             opens email
 *
 * Backups use the same format as the website, so people can move between them.
 * No tip jar here on purpose: Apple's rules want tips to go through in app purchases.
 */
import { useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { randomUUID } from 'expo-crypto'
import * as Haptics from 'expo-haptics'
import { Icon, type IconName } from '../components/Icon'
import { Btn, useToast } from '../components/ui'
import { backupJson, backupName, csvName, csvText, parseBackup, type Backup } from '../../../shared/backup'
import { contactHref } from '../../../shared/contact'
import { ago } from '../../../shared/time'
import { pickBackup, shareText } from '../lib/backup'
import { markBackedUp, replaceAll, useStore } from '../lib/store'
import { C } from '../lib/theme'

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
// Close the menu. If it was opened straight from a link, go Home instead.
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'))

export default function Menu() {
  const s = useStore()
  const toast = useToast()
  const insets = useSafeAreaInsets()
  const [pending, setPending] = useState<Backup | null>(null)
  const [busy, setBusy] = useState(false)
  const hasData = s.bins.length > 0

  async function backup() {
    setBusy(true)
    try {
      await shareText(backupName(), backupJson({ bins: s.bins, items: s.items, lastCode: s.lastCode }), 'application/json', 'public.json')
      await markBackedUp()
      toast('Backup ready. Keep it somewhere safe, like Files or iCloud Drive.')
    } catch (e) {
      toast('Couldn’t make the backup. ' + (e as Error).message)
    }
    setBusy(false)
  }

  async function exportCsv() {
    try {
      await shareText(csvName(), csvText(s.bins, s.items), 'text/csv', 'public.comma-separated-values-text')
    } catch (e) {
      toast('Couldn’t make the spreadsheet. ' + (e as Error).message)
    }
  }

  // Pick a file, check it, then ask before replacing anything.
  async function pick() {
    try {
      const text = await pickBackup()
      if (text !== null) setPending(parseBackup(text, randomUUID))
    } catch (e) {
      toast((e as Error).message)
    }
  }

  // Keep the current data so Undo can put it back.
  async function restore() {
    const next = pending!
    const old = { bins: s.bins, items: s.items, lastCode: s.lastCode }
    setPending(null)
    await replaceAll(next.bins, next.items, next.lastCode)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    leave()
    toast(`Restored ${plural(next.bins.length, 'bin')}`, () => replaceAll(old.bins, old.items, old.lastCode))
  }

  return (
    <View style={[st.page, { paddingTop: insets.top }]}>
      <View style={st.head}>
        <Text style={st.title} accessibilityRole="header">{pending ? 'Restore this backup?' : 'Your data'}</Text>
        <Pressable onPress={() => (pending ? setPending(null) : leave())} style={st.close} accessibilityRole="button" accessibilityLabel="Close"><Icon name="close" /></Pressable>
      </View>

      {pending ? (
        <View style={st.body}>
          <Text style={st.text}>
            It has {plural(pending.bins.length, 'bin')} and {plural(pending.items.length, 'item')}. It will replace everything in the app
            {hasData ? `, including your ${plural(s.bins.length, 'current bin')}` : ''}.
          </Text>
          <View style={st.actions}>
            <Btn label="Cancel" onPress={() => setPending(null)} style={{ flex: 1 }} />
            <Btn label="Replace and restore" kind="primary" onPress={restore} style={{ flex: 2 }} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[st.body, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={st.muted}>Everything is saved on this phone only. Nothing is sent to us.</Text>

          <View style={st.group}>
            <Row icon="download" title="Back up now" sub={`Last backup: ${ago(s.lastBackupAt)}`} onPress={backup} disabled={!hasData || busy} />
            <Row icon="upload" title="Restore from backup" sub="Move from the website or another phone" onPress={pick} />
            <Row icon="table" title="Export to spreadsheet" sub="CSV for Excel, Numbers or Google Sheets" onPress={exportCsv} disabled={!hasData} />
          </View>

          <View style={st.group}>
            <Row icon="mail" title="Contact us" sub="Something broken or want a feature? Email us." onPress={() => Linking.openURL(contactHref)} />
          </View>
        </ScrollView>
      )}
    </View>
  )
}

function Row({ icon, title, sub, onPress, disabled }: { icon: IconName; title: string; sub: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [st.row, pressed && { backgroundColor: C.fill }, disabled && { opacity: 0.5 }]} accessibilityRole="button" accessibilityState={{ disabled }}>
      <View style={st.rowIcon}><Icon name={icon} /></View>
      <View style={{ flex: 1 }}>
        <Text style={st.rowTitle}>{title}</Text>
        <Text style={st.rowSub}>{sub}</Text>
      </View>
    </Pressable>
  )
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: '700', color: C.ink },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  body: { paddingHorizontal: 20, paddingTop: 8 },
  muted: { color: C.mute, fontSize: 15 },
  text: { color: C.ink, fontSize: 16, lineHeight: 23 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 24 },
  group: { marginTop: 20, borderTopWidth: 1, borderTopColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  rowIcon: { width: 24, alignItems: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '500', color: C.ink },
  rowSub: { fontSize: 13, color: C.mute, marginTop: 1 },
})
