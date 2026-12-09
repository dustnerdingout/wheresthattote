/**
 * Home: the first screen. Same layout as the website's Home.
 *   No bins yet  ->  welcome with Add a bin, Scan, and sample bins
 *   Has bins     ->  title, stats, search, bins grouped by place, orange Scan to add button
 * Typing in search swaps the list for matches (items first, then bins).
 */
import { useMemo, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '../components/Icon'
import { Qr } from '../components/Qr'
import { BinForm } from '../components/BinForm'
import { Btn, Chip, Sheet } from '../components/ui'
import { clearSample, createBin, isSample, loadSample, markBackedUp, nextCode, sortByCode, useStore } from '../lib/store'
import { backupJson, backupName } from '../../../shared/backup'
import { ago, backupDue } from '../../../shared/time'
import { shareText } from '../lib/backup'
import type { Bin, Item } from '../../../shared/types'
import { C, MONO, R } from '../lib/theme'

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const NO_LOC = 'No location'

export default function Home() {
  const { ready, bins, items, error } = useStore()
  const insets = useSafeAreaInsets()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)

  // Items per bin, oldest first, for the gray peek line.
  const byBin = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const i of [...items].sort((a, b) => a.createdAt - b.createdAt)) m.set(i.binId, [...(m.get(i.binId) ?? []), i])
    return m
  }, [items])

  // Bins grouped by place, A to Z, "No location" last.
  const groups = useMemo(() => {
    const m = new Map<string, Bin[]>()
    for (const b of [...bins].sort(sortByCode)) {
      const loc = b.location.trim() || NO_LOC
      m.set(loc, [...(m.get(loc) ?? []), b])
    }
    return [...m.entries()].sort(([a], [b]) => (a === NO_LOC ? 1 : b === NO_LOC ? -1 : a.localeCompare(b)))
  }, [bins])

  const term = q.trim()
  if (!ready) return <View style={st.page} />

  return (
    <View style={[st.page, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[st.scroll, { paddingBottom: insets.bottom + 110 }]} keyboardShouldPersistTaps="handled">
        <View style={st.top}>
          <Image source={require('../../assets/logo.webp')} style={st.logo} resizeMode="contain" accessibilityLabel="Where's That Tote" />
          <View style={st.topIcons}>
            {bins.length > 0 && (
              <Pressable onPress={() => router.push('/labels')} style={st.iconBtnPlain} accessibilityRole="button" accessibilityLabel="Print labels">
                <Icon name="print" />
              </Pressable>
            )}
            <Pressable onPress={() => router.push('/menu')} style={st.iconBtn} accessibilityRole="button" accessibilityLabel="Your data: backup, restore, contact">
              <Icon name="menu" />
            </Pressable>
          </View>
        </View>
        {!!error && <Text style={st.error}>{error}</Text>}

        {bins.length === 0 ? (
          <Empty onAdd={() => setAdding(true)} />
        ) : (
          <>
            <Text style={st.title} accessibilityRole="header">All storage</Text>
            <Text style={st.subtitle}>{plural(bins.length, 'spot')} · {plural(items.length, 'item')} · {plural(groups.length, 'place')}</Text>
            <View style={st.search}>
              <Icon name="search" size={18} />
              <TextInput style={st.searchInput} value={q} onChangeText={setQ} placeholder="Where did I put the..." placeholderTextColor={C.mute} accessibilityLabel="Search everything" returnKeyType="search" autoCorrect={false} />
              {!!q && <Pressable onPress={() => setQ('')} style={st.clear} accessibilityRole="button" accessibilityLabel="Clear search"><Icon name="close" size={16} /></Pressable>}
            </View>

            {!term && (bins.some(isSample) ? (
              <View style={st.sampleNote}>
                <Text style={st.sampleText}>These are sample bins.</Text>
                <Btn label="Clear samples" onPress={() => clearSample()} />
              </View>
            ) : <BackupNudge />)}

            {term ? <Results q={term} bins={bins} items={items} /> : (
              <>
                {groups.map(([loc, list]) => (
                  <View key={loc} style={st.group}>
                    <View style={st.groupHead}><Text style={st.groupTitle} accessibilityRole="header">{loc}</Text><Text style={st.groupCount}>{list.length}</Text></View>
                    {list.map((b) => <BinRow key={b.id} bin={b} peek={(byBin.get(b.id) ?? []).slice(0, 4).map((i) => i.name).join(', ') || 'Empty for now'} />)}
                  </View>
                ))}
                <Pressable style={st.addRow} onPress={() => setAdding(true)} accessibilityRole="button">
                  <Icon name="plus" size={18} color={C.accent} /><Text style={st.addRowText}>Add a bin</Text>
                </Pressable>
              </>
            )}
          </>
        )}
      </ScrollView>

      {bins.length > 0 && (
        <Pressable style={({ pressed }) => [st.fab, { bottom: insets.bottom + 20 }, pressed && { backgroundColor: C.accentPress }]} onPress={() => router.push('/scan')} accessibilityRole="button">
          <Icon name="scan" color={C.onAccent} /><Text style={st.fabText}>Scan to add</Text>
        </Pressable>
      )}

      {adding && (
        <Sheet title="New bin" onClose={() => setAdding(false)}>
          <NewCode code={nextCode()} />
          <BinForm submitLabel="Create and add items" onCancel={() => setAdding(false)} onSubmit={async (input) => {
            const bin = await createBin(input)
            setAdding(false)
            router.push({ pathname: '/b/[code]', params: { code: bin.code, created: '1' } })
          }} />
        </Sheet>
      )}
    </View>
  )
}

function BinRow({ bin, peek }: { bin: Bin; peek: string }) {
  return (
    <Pressable style={({ pressed }) => [st.row, pressed && { backgroundColor: C.fill }]} onPress={() => router.push({ pathname: '/b/[code]', params: { code: bin.code, from: 'list' } })} accessibilityRole="button">
      <View style={[st.dot, { backgroundColor: bin.color }]} />
      <View style={st.rowMain}>
        <Text style={st.rowName}>{bin.name}</Text>
        <Text style={st.rowPeek} numberOfLines={1}>{peek}</Text>
      </View>
      <Text style={st.code}>{bin.code}</Text>
    </Pressable>
  )
}

/** Search: plain "contains", ignoring capitals. Matches are highlighted. */
function Results({ q, bins, items }: { q: string; bins: Bin[]; items: Item[] }) {
  const s = q.toLowerCase()
  const has = (v: string) => v.toLowerCase().includes(s)
  const byId = new Map(bins.map((b) => [b.id, b]))
  const binHits = bins.filter((b) => [b.name, b.code, b.location, b.notes, b.type].some(has)).sort(sortByCode)
  const itemHits = items.filter((i) => (has(i.name) || has(i.note)) && byId.has(i.binId))
  const total = binHits.length + itemHits.length
  if (!total)
    return (
      <View style={st.noMatch}>
        <Text style={st.noMatchTitle}>Nothing matches "{q}"</Text>
        <Text style={st.muted}>Try a shorter word, or check the bin it might be in.</Text>
      </View>
    )
  const open = (code: string) => router.push({ pathname: '/b/[code]', params: { code, from: 'list' } })
  return (
    <View style={st.group}>
      <View style={st.groupHead}><Text style={st.groupTitle}>{`${total} ${total === 1 ? 'match' : 'matches'}`}</Text></View>
      {itemHits.map((i) => {
        const b = byId.get(i.binId)!
        return (
          <Pressable key={i.id} style={st.row} onPress={() => open(b.code)} accessibilityRole="button">
            <View style={[st.dot, { backgroundColor: b.color }]} />
            <View style={st.rowMain}>
              <Text style={st.rowName}><Hi text={i.name} q={q} />{i.qty > 1 && <Text style={st.muted}> ×{i.qty}</Text>}</Text>
              <Text style={st.rowPeek} numberOfLines={1}>In {b.name}{b.location ? `, ${b.location}` : ''}</Text>
            </View>
            <Text style={st.code}>{b.code}</Text>
          </Pressable>
        )
      })}
      {binHits.map((b) => (
        <Pressable key={b.id} style={st.row} onPress={() => open(b.code)} accessibilityRole="button">
          <View style={[st.dot, { backgroundColor: b.color }]} />
          <View style={st.rowMain}>
            <Text style={st.rowName}><Hi text={b.name} q={q} /></Text>
            <Text style={st.rowPeek} numberOfLines={1}>{b.type} in {b.location || 'no location'}</Text>
          </View>
          <Text style={st.code}><Hi text={b.code} q={q} /></Text>
        </Pressable>
      ))}
    </View>
  )
}

/** Highlights every match of q inside text. Text stays text, never code. */
function Hi({ text, q }: { text: string; q: string }) {
  const parts: React.ReactNode[] = []
  const lower = text.toLowerCase(), needle = q.toLowerCase()
  let i = 0, k = 0
  while (i < text.length) {
    const j = lower.indexOf(needle, i)
    if (j < 0) break
    if (j > i) parts.push(text.slice(i, j))
    parts.push(<Text key={k++} style={st.hi}>{text.slice(j, j + needle.length)}</Text>)
    i = j + needle.length
  }
  parts.push(text.slice(i))
  return <>{parts}</>
}

function Empty({ onAdd }: { onAdd: () => void }) {
  return (
    <View style={st.empty}>
      <Image source={require('../../assets/mark.webp')} style={st.mark} resizeMode="contain" accessibilityIgnoresInvertColors />
      <Text style={st.emptyTitle} accessibilityRole="header">Label it once.{'\n'}Find it forever.</Text>
      <Text style={st.emptyText}>Stick a label on each bin. Scan one to name it and list what's inside. Later, scan it again or just search.</Text>
      <View style={st.stack}>
        <Btn label="Add a bin" icon="plus" kind="primary" big onPress={onAdd} />
        <Btn label="Print your labels" icon="print" big onPress={() => router.push('/labels')} />
        <Btn label="I have labels, scan one" icon="scan" big onPress={() => router.push('/scan')} />
        <Pressable onPress={() => loadSample()} style={st.textBtn} accessibilityRole="button"><Text style={st.textBtnText}>Try it with sample bins</Text></Pressable>
      </View>
    </View>
  )
}

/** The backup reminder: shows when backupDue (shared/time.ts) says it's time. */
function BackupNudge() {
  const s = useStore()
  if (!s.bins.length) return null
  const firstAt = Math.min(...s.bins.map((b) => b.createdAt))
  const lastChangeAt = Math.max(...s.bins.map((b) => b.updatedAt), ...s.items.map((i) => i.updatedAt))
  if (!backupDue(s.lastBackupAt, firstAt, lastChangeAt)) return null
  return (
    <View style={st.nudge}>
      <Icon name="download" />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={st.nudgeTitle}>{s.lastBackupAt ? `Last backup ${ago(s.lastBackupAt)}` : 'Back up your bins'}</Text>
        <Text style={st.muted}>Your list lives only on this phone. A backup file lets you restore it on a new one.</Text>
        <Btn label="Back up now" kind="primary" style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={async () => {
          await shareText(backupName(), backupJson({ bins: s.bins, items: s.items, lastCode: s.lastCode }), 'application/json', 'public.json')
          await markBackedUp()
        }} />
      </View>
    </View>
  )
}

/** Top of the New bin sheet: the code and QR this bin will get. */
function NewCode({ code }: { code: string }) {
  return (
    <View style={st.newCode}>
      <View style={st.qrTile}><Qr code={code} size={64} /></View>
      <View style={{ gap: 4 }}><Chip code={code} /><Text style={st.muted}>Its label is ready.</Text></View>
    </View>
  )
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 20 },
  top: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  iconBtnPlain: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topIcons: { flexDirection: 'row', alignItems: 'center' },
  nudge: { flexDirection: 'row', gap: 12, marginTop: 16, padding: 14, borderRadius: R, borderWidth: 1, borderColor: C.line },
  nudgeTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  logo: { width: 198, height: 32 },
  error: { color: C.danger, marginVertical: 8 },
  title: { fontSize: 26, fontWeight: '700', color: C.ink, marginTop: 8 },
  subtitle: { fontSize: 13, color: C.mute, marginTop: 2, marginBottom: 16 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.fill, borderRadius: R, paddingLeft: 12, height: 44 },
  searchInput: { flex: 1, fontSize: 16, color: C.ink, height: 44 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sampleNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, padding: 12, borderRadius: R, backgroundColor: C.accentSoft },
  sampleText: { color: C.onAccentSoft, flex: 1, fontSize: 15 },
  group: { marginTop: 26 },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  groupTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  groupCount: { fontSize: 12, color: C.mute },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  dot: { width: 9, height: 9, borderRadius: 5 },
  rowMain: { flex: 1 },
  rowName: { fontSize: 16, fontWeight: '500', color: C.ink },
  rowPeek: { fontSize: 13, color: C.mute, marginTop: 1 },
  code: { fontFamily: MONO, fontSize: 12, color: C.mute },
  hi: { backgroundColor: C.mark },
  muted: { color: C.mute, fontSize: 14 },
  noMatch: { alignItems: 'center', paddingTop: 40, gap: 6 },
  noMatchTitle: { fontSize: 17, fontWeight: '600', color: C.ink },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginTop: 10 },
  addRowText: { fontSize: 16, color: C.mute },
  fab: { position: 'absolute', right: 20, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.accent, borderRadius: 28, paddingHorizontal: 20, height: 56, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  fabText: { color: C.onAccent, fontWeight: '700', fontSize: 16 },
  empty: { alignItems: 'center', paddingTop: 30, gap: 12 },
  mark: { width: 164, height: 100 },
  emptyTitle: { fontSize: 28, fontWeight: '700', color: C.ink, textAlign: 'center' },
  emptyText: { fontSize: 16, color: C.mute, textAlign: 'center', lineHeight: 22 },
  stack: { alignSelf: 'stretch', gap: 8, marginTop: 8 },
  textBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textBtnText: { color: C.accent, fontWeight: '600', fontSize: 16 },
  newCode: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: R, backgroundColor: C.fill },
  qrTile: { backgroundColor: '#fff', padding: 4, borderRadius: 6 },
})
