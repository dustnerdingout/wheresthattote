/**
 * Bin page ( /b/WT-004 ): one bin. What people see after scanning a label.
 *   Bad code          ->  "That's not one of our labels"
 *   Code with no bin  ->  New label: name it, then add items (the blank label flow)
 *   A real bin        ->  QR, items with + and -, the ... menu (edit, delete)
 *
 * Scan first rule: the add box shows after a scan or right after creating the bin.
 * Opening it from the Home list passes from=list, which hides it.
 */
import { useMemo, useRef, useState } from 'react'
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { Icon } from '../../components/Icon'
import { Qr } from '../../components/Qr'
import { BinForm, f } from '../../components/BinForm'
import { ItemForm } from '../../components/ItemForm'
import { Btn, Chip, Sheet, useToast } from '../../components/ui'
import { normalizeCode } from '../../../../shared/codes'
import { addItem, createBin, deleteBin, deleteItem, itemsIn, restoreBin, restoreItem, updateBin, updateItem, useStore } from '../../lib/store'
import type { Item } from '../../../../shared/types'
import { C, R } from '../../lib/theme'

export default function BinScreen() {
  const params = useLocalSearchParams<{ code: string; from?: string; created?: string }>()
  const code = normalizeCode(params.code ?? '')
  const { ready, bins, items } = useStore()
  const bin = bins.find((b) => b.code === code)
  const toast = useToast()
  const insets = useSafeAreaInsets()
  const [editing, setEditing] = useState(false)
  const [editItem, setEditItem] = useState<Item | null>(null)
  const canAdd = params.from !== 'list'
  const binItems = useMemo(() => (bin ? itemsIn(items, bin.id) : []), [items, bin])
  const pieces = binItems.reduce((n, i) => n + i.qty, 0)

  if (!ready) return <View style={st.page} />

  const frame = (children: React.ReactNode) => (
    <View style={[st.page, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[st.scroll, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  )

  if (!code)
    return frame(<>
      <Back />
      <View style={st.center}><Text style={st.h2}>That's not one of our labels</Text><Text style={st.muted}>Codes look like WT-004.</Text></View>
    </>)

  // A blank label nobody has set up yet.
  if (!bin)
    return frame(<>
      <Back />
      <View style={{ gap: 6, marginTop: 8 }}>
        <Chip code={code} />
        <Text style={st.h1}>New label</Text>
        <Text style={st.muted}>This label isn't set up yet. What's this bin?</Text>
      </View>
      <BinForm submitLabel="Create and add items" onSubmit={async (input) => {
        await createBin(input, code)
        router.replace({ pathname: '/b/[code]', params: { code, created: '1' } })
      }} />
    </>)

  function menu() {
    Alert.alert(bin!.name, undefined, [
      { text: 'Edit details', onPress: () => setEditing(true) },
      { text: 'Print this label', onPress: () => router.push({ pathname: '/labels', params: { bins: bin!.id } }) },
      { text: 'Delete bin', style: 'destructive', onPress: remove },
      { text: 'Cancel', style: 'cancel' },
    ])
  }

  async function remove() {
    const snap = await deleteBin(bin!.id)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
    router.back()
    if (snap) toast(`Deleted ${snap.bin.name}`, () => restoreBin(snap))
  }

  // + and -. Going below 1 opens the edit sheet, where Delete lives.
  function step(it: Item, d: number) {
    Haptics.selectionAsync()
    if (it.qty + d < 1) return setEditItem(it)
    updateItem({ ...it, qty: it.qty + d })
  }

  return frame(<>
    <View style={st.topbar}>
      <Back />
      <Pressable onPress={menu} style={st.iconBtn} accessibilityRole="button" accessibilityLabel="Bin options"><Icon name="more" /></Pressable>
    </View>

    <View style={st.head}>
      <View style={{ flex: 1, gap: 4 }}>
        <Chip code={bin.code} />
        <Text style={st.h1}>{bin.name}</Text>
        <Text style={st.muted}>{bin.type}{bin.location ? ` · ${bin.location}` : ''}</Text>
      </View>
      <View style={st.qrTile}><Qr code={bin.code} size={84} /></View>
    </View>
    {!!bin.notes && <Text style={st.notes}>{bin.notes}</Text>}

    {canAdd ? (
      <>
        <View style={st.scanned}><Icon name="check" size={16} color={C.onAccentSoft} /><Text style={st.scannedText}>{params.created ? 'Bin created. Add what’s inside.' : 'Scanned. Add as many items as you like.'}</Text></View>
        <AddItem binId={bin.id} />
      </>
    ) : (
      <Pressable style={st.boxed} onPress={() => router.push('/scan')} accessibilityRole="button">
        <Icon name="scan" size={18} color={C.accent} /><Text style={st.boxedText}>Scan this label to add items</Text>
      </Pressable>
    )}

    <View style={st.groupHead}>
      <Text style={st.groupTitle} accessibilityRole="header">{binItems.length} {binItems.length === 1 ? 'item' : 'items'}</Text>
      {pieces > binItems.length && <Text style={st.muted}>{pieces} pieces total</Text>}
    </View>
    {binItems.length === 0 && <Text style={[st.muted, { paddingVertical: 14 }]}>Nothing listed yet.</Text>}
    {binItems.map((it) => (
      <View key={it.id} style={st.item}>
        <Pressable style={st.itemName} onPress={() => setEditItem(it)} accessibilityRole="button" accessibilityHint="Edit, add a note, or move">
          <Text style={st.itemText}>{it.name}</Text>
          {!!it.note && <Text style={st.muted}>{it.note}</Text>}
        </Pressable>
        <View style={st.stepper}>
          <Pressable style={st.stepBtn} onPress={() => step(it, -1)} accessibilityRole="button" accessibilityLabel={`Fewer ${it.name}`}><Text style={st.stepText}>−</Text></Pressable>
          <Text style={st.qty}>{it.qty}</Text>
          <Pressable style={st.stepBtn} onPress={() => step(it, 1)} accessibilityRole="button" accessibilityLabel={`More ${it.name}`}><Text style={st.stepText}>+</Text></Pressable>
        </View>
      </View>
    ))}
    {binItems.length > 0 && <Text style={[st.muted, { marginTop: 10, fontSize: 13 }]}>Tap an item to add a note or move it to another bin.</Text>}

    {editing && (
      <Sheet title="Edit bin" onClose={() => setEditing(false)}>
        <BinForm bin={bin} submitLabel="Save" onCancel={() => setEditing(false)} onSubmit={(input) => { updateBin({ ...bin, ...input }); setEditing(false) }} />
      </Sheet>
    )}
    {editItem && (
      <Sheet title="Edit item" onClose={() => setEditItem(null)}>
        <ItemForm item={editItem} onCancel={() => setEditItem(null)}
          onSave={async (next) => {
            const moved = next.binId !== editItem.binId
            setEditItem(null)
            await updateItem(next)
            if (moved) toast(`Moved to ${bins.find((b) => b.id === next.binId)?.name ?? 'another bin'}`)
          }}
          onDelete={async () => {
            const it = editItem
            setEditItem(null)
            const old = await deleteItem(it.id)
            if (old) toast(`Removed ${old.name}`, () => restoreItem(old))
          }} />
      </Sheet>
    )}
  </>)
}

function Back() {
  return (
    <Pressable style={st.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button">
      <Icon name="back" size={18} /><Text style={st.backText}>All storage</Text>
    </Pressable>
  )
}

/** Fast add: after each Add it clears and keeps the keyboard up for the next item. */
function AddItem({ binId }: { binId: string }) {
  const [name, setName] = useState('')
  const [qty, setQty] = useState('1')
  const ref = useRef<TextInputInstance>(null)
  function add() {
    const n = name.trim()
    if (!n) return ref.current?.focus()
    addItem(binId, n, parseInt(qty, 10) || 1)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setName('')
    setQty('1')
    ref.current?.focus()
  }
  return (
    <View style={st.add}>
      <TextInput ref={ref} style={[f.input, { flex: 1, minWidth: 0 }]} value={name} onChangeText={setName} placeholder="Add an item" placeholderTextColor={C.mute} autoFocus maxLength={80} returnKeyType="done" submitBehavior="submit" onSubmitEditing={add} accessibilityLabel="Item name" />
      <TextInput style={[f.input, st.qtyInput]} value={qty} onChangeText={(t) => setQty(t.replace(/\D/g, ''))} keyboardType="number-pad" accessibilityLabel="Quantity" />
      <Btn label="Add" kind="primary" onPress={add} />
    </View>
  )
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 20 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start', marginLeft: -4 },
  backText: { color: C.mute, fontSize: 15, fontWeight: '500' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  center: { alignItems: 'center', paddingTop: 60, gap: 6 },
  h1: { fontSize: 26, fontWeight: '700', color: C.ink },
  h2: { fontSize: 19, fontWeight: '700', color: C.ink },
  muted: { color: C.mute, fontSize: 15 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 8 },
  qrTile: { padding: 6, borderRadius: R, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  notes: { marginTop: 14, color: C.ink, fontSize: 15, lineHeight: 21 },
  scanned: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20, marginBottom: 8 },
  scannedText: { color: C.onAccentSoft, fontSize: 14, fontWeight: '600' },
  add: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  qtyInput: { width: 54, textAlign: 'center' },
  boxed: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, borderRadius: R, borderWidth: 1, borderColor: C.line, marginTop: 20 },
  boxedText: { color: C.mute, fontSize: 16 },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  groupTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 56, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  itemName: { flex: 1, paddingVertical: 10 },
  itemText: { fontSize: 16, color: C.ink },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.fill, borderRadius: R },
  stepBtn: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, color: C.ink },
  qty: { minWidth: 24, textAlign: 'center', fontSize: 16, fontWeight: '600', color: C.ink },
})
