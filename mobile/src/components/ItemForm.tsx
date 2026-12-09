/**
 * ItemForm: edit one item (tap it on a bin page). Name, quantity, note, and "Kept in":
 * picking another bin moves the item there. The bin page does the saving.
 */
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { sortByCode, useStore } from '../lib/store'
import type { Item } from '../../../shared/types'
import { C } from '../lib/theme'
import { Btn } from './ui'
import { f } from './BinForm'

type Props = { item: Item; onSave: (item: Item) => void; onDelete: () => void; onCancel: () => void }

export function ItemForm({ item, onSave, onDelete, onCancel }: Props) {
  const { bins } = useStore()
  const [name, setName] = useState(item.name)
  const [qty, setQty] = useState(String(item.qty))
  const [note, setNote] = useState(item.note)
  const [binId, setBinId] = useState(item.binId)
  // This bin first, then the rest by code.
  const list = [...bins].sort((a, b) => (a.id === item.binId ? -1 : b.id === item.binId ? 1 : sortByCode(a, b)))

  function save() {
    if (!name.trim()) return
    onSave({ ...item, name: name.trim(), qty: Math.max(1, parseInt(qty, 10) || 1), note: note.trim(), binId })
  }

  return (
    <View style={f.form}>
      <Text style={f.label}>Name</Text>
      <TextInput style={f.input} value={name} onChangeText={setName} maxLength={80} accessibilityLabel="Name" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 90 }}>
          <Text style={f.label}>Quantity</Text>
          <TextInput style={f.input} value={qty} onChangeText={(t) => setQty(t.replace(/\D/g, ''))} keyboardType="number-pad" accessibilityLabel="Quantity" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={f.label}>Note <Text style={f.optional}>optional</Text></Text>
          <TextInput style={f.input} value={note} onChangeText={setNote} maxLength={120} placeholder="Size, color, condition" placeholderTextColor={C.mute} accessibilityLabel="Note" />
        </View>
      </View>
      <Text style={f.label}>Kept in</Text>
      <View style={f.wrap} accessibilityRole="radiogroup">
        {list.map((b) => (
          <Pressable key={b.id} onPress={() => setBinId(b.id)} style={[f.pill, binId === b.id && f.pillOn]} accessibilityRole="radio" accessibilityState={{ checked: binId === b.id }}>
            <Text style={[f.pillText, binId === b.id && f.pillTextOn]}>{b.name}{b.id === item.binId ? ' (here)' : ''}</Text>
          </Pressable>
        ))}
      </View>
      <View style={f.actions}>
        <Btn label="Delete" kind="danger" onPress={onDelete} />
        <View style={{ flex: 1 }} />
        <Btn label="Cancel" onPress={onCancel} />
        <Btn label="Save" kind="primary" onPress={save} />
      </View>
    </View>
  )
}
