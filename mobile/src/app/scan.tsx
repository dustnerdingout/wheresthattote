/**
 * Scanner ( /scan ): the phone's own barcode reader (fast, works in low light).
 * Reads a label, pulls out the code with codeFromScan (shared/codes.ts), buzzes, opens the bin.
 * "Label won't scan?" lets people type the number instead (number pad, always 3 digits).
 *
 * If the camera never starts: the person said no. The screen offers a button to ask again,
 * and if iPhone won't ask again it explains how to turn it on in Settings.
 */
import { useEffect, useRef, useState } from 'react'
import { Keyboard, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { Icon } from '../components/Icon'
import { Btn } from '../components/ui'
import { codeFromScan, formatCode } from '../../../shared/codes'
import { C, MONO, R } from '../lib/theme'

export default function Scan() {
  const [perm, ask] = useCameraPermissions()
  const insets = useSafeAreaInsets()
  const [torch, setTorch] = useState(false)
  const [miss, setMiss] = useState('')
  const [typed, setTyped] = useState('')
  const done = useRef(false) // stops a second scan firing while we leave the screen
  const lastMiss = useRef(0)
  // How tall the number pad is right now (0 when it's closed). The code box sits on top of it.
  const [kb, setKb] = useState(0)
  useEffect(() => {
    const ios = Platform.OS === 'ios'
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKb(e.endCoordinates.height))
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0))
    return () => { show.remove(); hide.remove() }
  }, [])

  function open(code: string) {
    done.current = true
    router.replace({ pathname: '/b/[code]', params: { code } })
  }

  function scanned(data: string) {
    if (done.current) return
    const code = codeFromScan(data)
    if (!code) {
      if (Date.now() - lastMiss.current > 2500) {
        lastMiss.current = Date.now()
        setMiss("That QR code isn't one of our labels.")
        setTimeout(() => setMiss(''), 2500)
      }
      return
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    open(code)
  }

  // Number pad box: digits push in from the right, always shown as 3 digits (WT-007).
  const typeCode = (t: string) => {
    const n = t.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6)
    setTyped(n ? n.padStart(3, '0') : '')
  }

  const granted = perm?.granted
  // When the number pad opens, the "Label won't scan?" box moves up by its height (kb), so Open stays visible.
  // The number pad has no Enter key, so there's a Done button, and tapping the camera closes it too.
  return (
    <View style={st.page}>
      {granted && (
        <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={(r) => scanned(r.data)} />
      )}

      <View style={[st.top, { paddingTop: insets.top + 8 }]}>
        <Pressable style={st.round} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close scanner"><Icon name="close" size={18} color="#fff" /></Pressable>
        <Text style={st.topTitle}>Scan to add</Text>
        {granted ? (
          <Pressable style={[st.round, torch && st.lit]} onPress={() => setTorch(!torch)} accessibilityRole="button" accessibilityLabel={torch ? 'Turn off flashlight' : 'Turn on flashlight'} accessibilityState={{ selected: torch }}>
            <Icon name="flash" size={18} color={torch ? C.ink : '#fff'} />
          </Pressable>
        ) : <View style={{ width: 44 }} />}
      </View>

      <Pressable style={st.mid} onPress={Keyboard.dismiss} accessible={false}>
        {granted ? (
          <>
            <View style={st.finder} />
            <Text style={st.midTitle} accessibilityLiveRegion="polite">{miss || 'Point at a bin label'}</Text>
            {!miss && <Text style={st.midText}>We'll open that bin so you can add what's inside. A blank label starts a new bin.</Text>}
          </>
        ) : perm ? (
          <>
            <Text style={st.midTitle}>Camera is off</Text>
            <Text style={st.midText}>Allow the camera to scan your labels. Or type the code below.</Text>
            <Btn label={perm.canAskAgain ? 'Allow camera' : 'Open Settings'} kind="primary" onPress={() => (perm.canAskAgain ? ask() : Linking.openSettings())} style={{ marginTop: 12 }} />
          </>
        ) : null}
      </Pressable>

      <View style={[st.sheet, { paddingBottom: kb ? 16 : insets.bottom + 16, marginBottom: Platform.OS === 'ios' ? kb : 0 }]}>
        <View style={st.sheetHead}>
          <Text style={st.sheetLabel}>Label won't scan?</Text>
          {kb > 0 && (
            <Pressable onPress={Keyboard.dismiss} style={st.done} accessibilityRole="button" accessibilityLabel="Close number pad">
              <Text style={st.doneText}>Done</Text>
            </Pressable>
          )}
        </View>
        <View style={st.row}>
          <View style={st.codeBox}>
            <Text style={st.prefix}>WT-</Text>
            <TextInput style={st.codeInput} value={typed} onChangeText={typeCode} placeholder="000" placeholderTextColor={C.mute} keyboardType="number-pad" accessibilityLabel="Type the code"
              returnKeyType="go" onSubmitEditing={() => typed && open(formatCode(parseInt(typed, 10)))} />
          </View>
          <Btn label="Open" kind="primary" disabled={!typed} onPress={() => open(formatCode(parseInt(typed, 10)))} />
        </View>
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.scanner },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  topTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  lit: { backgroundColor: '#fff' },
  mid: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 8 },
  finder: { width: 230, height: 230, borderRadius: 18, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', marginBottom: 20 },
  midTitle: { color: '#fff', fontSize: 20, fontWeight: '700', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 },
  midText: { color: '#fff', fontSize: 15, textAlign: 'center', lineHeight: 21, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 12, borderTopRightRadius: 12, padding: 20, gap: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  done: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center', marginVertical: -10 },
  doneText: { color: C.accent, fontSize: 16, fontWeight: '600' },
  sheetLabel: { fontSize: 14, fontWeight: '600', color: C.ink },
  row: { flexDirection: 'row', gap: 8 },
  codeBox: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R, paddingHorizontal: 12 },
  prefix: { fontFamily: MONO, fontSize: 16, color: C.ink },
  codeInput: { flex: 1, fontFamily: MONO, fontSize: 16, color: C.ink, height: 44 },
})
