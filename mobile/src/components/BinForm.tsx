/**
 * BinForm: make or edit a bin (name, kind, place, color, notes). Same fields as the website.
 * It doesn't save; it hands the values to onSubmit and the screen saves.
 * Kinds and colors come from shared/types.ts.
 */
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useStore, type BinInput } from '../lib/store'
import { COLORS, TYPES, type Bin } from '../../../shared/types'
import { C, R } from '../lib/theme'
import { Btn } from './ui'

type Props = { bin?: Bin; submitLabel: string; onSubmit: (input: BinInput) => void | Promise<void>; onCancel?: () => void }

export function BinForm({ bin, submitLabel, onSubmit, onCancel }: Props) {
  const { bins } = useStore()
  const [name, setName] = useState(bin?.name ?? '')
  const [type, setType] = useState(bin?.type ?? 'Bin')
  const [location, setLocation] = useState(bin?.location ?? '')
  const [color, setColor] = useState(bin?.color ?? COLORS[0])
  const [notes, setNotes] = useState(bin?.notes ?? '')
  const [error, setError] = useState('')
  // Places already used, offered as one tap suggestions under "Where it lives".
  const places = useMemo(() => [...new Set(bins.map((b) => b.location).filter(Boolean))].sort(), [bins])
  const matches = places.filter((p) => p !== location && p.toLowerCase().includes(location.trim().toLowerCase())).slice(0, 4)

  async function submit() {
    if (!name.trim()) return setError('Give it a name.')
    try {
      await onSubmit({ name: name.trim(), type, location: location.trim(), color, notes: notes.trim() })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <View style={f.form}>
      <Text style={f.label}>Name</Text>
      <TextInput style={f.input} value={name} onChangeText={(t) => { setName(t); setError('') }} placeholder="Holiday decor" placeholderTextColor={C.mute} maxLength={60} autoFocus={!bin} returnKeyType="next" accessibilityLabel="Name" />

      <Text style={f.label}>Kind</Text>
      <View style={f.wrap}>
        {TYPES.map((t) => (
          <Pressable key={t} onPress={() => setType(t)} style={[f.pill, type === t && f.pillOn]} accessibilityRole="radio" accessibilityState={{ checked: type === t }}>
            <Text style={[f.pillText, type === t && f.pillTextOn]}>{t}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={f.label}>Where it lives</Text>
      <TextInput style={f.input} value={location} onChangeText={setLocation} placeholder="Garage" placeholderTextColor={C.mute} maxLength={60} accessibilityLabel="Where it lives" />
      {matches.length > 0 && (
        <View style={[f.wrap, { marginTop: 8 }]}>
          {matches.map((p) => (
            <Pressable key={p} onPress={() => setLocation(p)} style={f.pill} accessibilityRole="button" accessibilityLabel={`Use ${p}`}>
              <Text style={f.pillText}>{p}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text style={f.label}>Color</Text>
      <View style={f.wrap} accessibilityRole="radiogroup">
        {COLORS.map((c, i) => (
          <Pressable key={c} onPress={() => setColor(c)} style={f.swatchHit} accessibilityRole="radio" accessibilityLabel={`Color ${i + 1}`} accessibilityState={{ checked: color === c }}>
            <View style={[f.swatch, { backgroundColor: c }, color === c && f.swatchOn]} />
          </Pressable>
        ))}
      </View>

      <Text style={f.label}>Notes <Text style={f.optional}>optional</Text></Text>
      <TextInput style={[f.input, f.notes]} value={notes} onChangeText={setNotes} multiline maxLength={400} placeholder="Lid is cracked. Heavy, lift with two people." placeholderTextColor={C.mute} accessibilityLabel="Notes" />

      {!!error && <Text style={f.error} accessibilityRole="alert">{error}</Text>}
      <View style={f.actions}>
        {onCancel && <Btn label="Cancel" onPress={onCancel} style={{ flex: 1 }} />}
        <Btn label={submitLabel} kind="primary" onPress={submit} style={{ flex: 2 }} />
      </View>
    </View>
  )
}

export const f = StyleSheet.create({
  form: { paddingBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', color: C.ink, marginTop: 16, marginBottom: 6 },
  optional: { fontWeight: '400', color: C.mute },
  input: { minHeight: 44, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R, paddingHorizontal: 12, fontSize: 16, color: C.ink, backgroundColor: C.bg },
  notes: { minHeight: 80, paddingTop: 10, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { minHeight: 44, paddingHorizontal: 12, borderRadius: R, backgroundColor: C.fill, justifyContent: 'center' },
  pillOn: { backgroundColor: C.accent },
  pillText: { fontSize: 15, color: C.ink },
  pillTextOn: { color: C.onAccent, fontWeight: '600' },
  swatchHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  swatchOn: { borderWidth: 3, borderColor: C.ink },
  error: { color: C.danger, marginTop: 12, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 20 },
})
