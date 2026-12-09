/**
 * ui.tsx: small building blocks every screen uses.
 *   Btn    a button (plain, orange "primary", red "danger", or "ghost")
 *   Chip   the gray WT-004 code tag
 *   Sheet  a popup that slides up from the bottom (New bin, Edit item...)
 *   Toast  the little message at the bottom with Undo. Use: const toast = useToast()
 */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from './Icon'
import { C, MONO, R } from '../lib/theme'

type BtnProps = {
  label: string
  onPress: () => void
  kind?: 'plain' | 'primary' | 'danger' | 'ghost'
  icon?: IconName
  big?: boolean
  disabled?: boolean
  style?: ViewStyle
}

export function Btn({ label, onPress, kind = 'plain', icon, big, disabled, style }: BtnProps) {
  const primary = kind === 'primary'
  const ink = primary ? C.onAccent : kind === 'danger' ? C.danger : kind === 'ghost' ? C.mute : C.ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        big && s.big,
        primary && { backgroundColor: pressed ? C.accentPress : C.accent, borderColor: pressed ? C.accentPress : C.accent },
        kind === 'ghost' && { borderColor: 'transparent' },
        !primary && pressed && { backgroundColor: C.fill },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={18} color={ink} />}
      <Text style={[s.btnText, { color: ink }]}>{label}</Text>
    </Pressable>
  )
}

export function Chip({ code }: { code: string }) {
  return <Text style={s.chip}>{code}</Text>
}

/** Slide up popup. Tap outside or Cancel to close. Content scrolls if the keyboard covers it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle} accessibilityRole="header">{title}</Text>
            <Pressable onPress={onClose} style={s.iconBtn} accessibilityRole="button" accessibilityLabel="Close">
              <Icon name="close" />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/* ---------- toast ---------- */

type Show = (msg: string, undo?: () => void) => void
const ToastCtx = createContext<Show>(() => {})
export const useToast = () => useContext(ToastCtx)

/** Wraps the whole app (in _layout.tsx). Messages hide after 6 seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ msg: string; undo?: () => void } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const insets = useSafeAreaInsets()
  const show = useCallback<Show>((msg, undo) => {
    clearTimeout(timer.current)
    setT({ msg, undo })
    timer.current = setTimeout(() => setT(null), 6000)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && (
        <View style={[s.toast, { bottom: insets.bottom + 16 }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <Text style={s.toastText}>{t.msg}</Text>
          {t.undo && (
            <Pressable onPress={() => { t.undo!(); setT(null) }} style={s.undo} accessibilityRole="button">
              <Text style={s.undoText}>Undo</Text>
            </Pressable>
          )}
        </View>
      )}
    </ToastCtx.Provider>
  )
}

export const s = StyleSheet.create({
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: R, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  big: { minHeight: 50 },
  btnText: { fontSize: 16, fontWeight: '600' },
  chip: { alignSelf: 'flex-start', fontFamily: MONO, fontSize: 13, color: C.onAccentSoft, backgroundColor: C.accentSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingHorizontal: 20, paddingTop: 8, maxHeight: '90%' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: C.ink },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  toast: { position: 'absolute', left: 16, right: 16, backgroundColor: C.ink, borderRadius: R, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, minHeight: 48, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, elevation: 6 },
  toastText: { color: '#fff', flex: 1, fontSize: 15 },
  undo: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' },
  undoText: { color: '#FFB38A', fontWeight: '700', fontSize: 15 },
})
