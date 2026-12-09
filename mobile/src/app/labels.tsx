/**
 * labels.tsx ( /labels ): pick labels, preview them, print. Same choices as the website's Labels page.
 *   Blank labels: new codes (WT-011 to WT-020...). Printing them "reserves" those codes,
 *     so the next new bin skips them (reserveThrough in lib/store.ts).
 *     "Reprint older codes": a series (start + how many) or picked codes (3, 7, 12).
 *   My bins: labels for bins you already have. /labels?bins=<id> preselects one bin.
 *   Print on: letter paper (plain or Avery 5163, with a start spot) or a label printer (one per page).
 *
 * Printing: builds a PDF (lib/printLabels.ts, drawn by shared/labelPdf.ts), then offers
 * Print (AirPrint) or Save or share (Files, AirDrop to a computer).
 * The "Need supplies?" Amazon links use EXPO_PUBLIC_AMAZON_TAG (mobile/.env) for commission.
 *
 * If this breaks:
 *   Print does nothing: makeLabelPdf threw. The toast says so; check the Metro terminal for the error.
 *   Code numbers jump: blank labels reserve codes even if you never stick them on. That's on purpose.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import { Icon } from '../components/Icon'
import { Btn, Sheet, useToast } from '../components/ui'
import { SheetPreview, SinglePreview } from '../components/LabelPreview'
import { codeNumber, formatCode } from '../../../shared/codes'
import { AFFILIATE_NOTE, padCode, PER_SHEET, rangeText, sheetPages, supplies, type LabelData, type LabelSize } from '../../../shared/labels'
import { highestCodeNumber, reserveThrough, sortByCode, useStore } from '../lib/store'
import { makeLabelPdf, printPdf, sharePdf } from '../lib/printLabels'
import { C, MONO, R } from '../lib/theme'

const code = formatCode
const TAG = (process.env.EXPO_PUBLIC_AMAZON_TAG || '').trim()
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

export default function Labels() {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const toast = useToast()
  const { ready, bins } = useStore()
  const params = useLocalSearchParams<{ bins?: string }>()
  const preset = params.bins
  // The choices on screen. start = the first blank code number; picked = which bins are checked.
  const [mode, setMode] = useState<'blank' | 'bins'>(preset ? 'bins' : 'blank')
  const [count, setCount] = useState(10)
  const [format, setFormat] = useState<'sheet' | 'printer'>('sheet')
  const [size, setSize] = useState<LabelSize>('4x2')
  const [startAt, setStartAt] = useState(1)
  const [start, setStart] = useState<number | null>(null)
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [printed, setPrinted] = useState('')
  // Reprint: a series from a code they type, or single picked codes.
  const [reprint, setReprint] = useState(false)
  const [kind, setKind] = useState<'series' | 'pick'>('series')
  const [startText, setStartText] = useState('')
  const [pickText, setPickText] = useState('')
  const [pickCodes, setPickCodes] = useState<string[]>([])
  const pickInput = useRef<TextInputInstance>(null)
  const [pdf, setPdf] = useState<string | 'making' | null>(null)

  // Once data loads, set the first blank code and check the preset bin (or all bins).
  useEffect(() => {
    if (!ready) return
    if (start === null) setStart(highestCodeNumber() + 1)
    if (picked === null) setPicked(new Set(preset ? preset.split(',') : bins.map((b) => b.id)))
  }, [ready, start, picked, preset, bins])

  const sorted = useMemo(() => [...bins].sort(sortByCode), [bins])
  const byCode = useMemo(() => new Map(bins.map((b) => [b.code, b])), [bins])

  // The labels to print, from the choices above. A code that already has a bin prints with its name.
  const labels: LabelData[] = useMemo(() => {
    if (mode === 'blank') {
      if (reprint && kind === 'pick') return pickCodes.map((c) => ({ code: c, bin: byCode.get(c) }))
      if (start === null || (reprint && !startText)) return []
      return Array.from({ length: count }, (_, i) => ({ code: code(start + i), bin: byCode.get(code(start + i)) }))
    }
    return sorted.filter((b) => picked?.has(b.id)).map((b) => ({ code: b.code, bin: b }))
  }, [mode, start, count, sorted, picked, byCode, reprint, kind, pickCodes, startText])

  const { pages, skip } = sheetPages(format === 'sheet' ? labels : [], format === 'sheet' ? startAt : 1)
  const previewW = Math.min(width - 40, 480)

  function addPick() {
    if (pickText && pickCodes.length < 100) {
      const c = code(parseInt(pickText, 10))
      if (!pickCodes.includes(c)) setPickCodes([...pickCodes, c].sort((a, b) => codeNumber(a) - codeNumber(b)))
    }
    setPickText('')
    pickInput.current?.focus()
  }

  function typeStart(v: string) {
    const t = padCode(v)
    setStartText(t)
    if (t) setStart(parseInt(t, 10))
  }

  function openReprint() {
    setReprint(true)
    setStart(1)
    setStartText('001')
    setPrinted('')
  }

  // "Make the next batch" / "Back to new codes": jump past everything handed out so far.
  function nextBatch() {
    setStart(highestCodeNumber() + 1)
    setPrinted('')
    setReprint(false)
    setKind('series')
  }

  function toggle(id: string) {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }

  // The big Print button. Blank labels first reserve their codes, then the PDF gets made.
  async function print() {
    if (!labels.length || pdf === 'making') return
    setPdf('making')
    try {
      const uri = await makeLabelPdf(format === 'sheet' ? { format, pages, skip } : { format, labels, size })
      if (mode === 'blank') {
        const nums = labels.map((l) => codeNumber(l.code))
        await reserveThrough(Math.max(...nums))
        const range = rangeText(labels.map((l) => l.code), nums, reprint && kind === 'pick', code)
        setPrinted(reprint ? `Reprinted ${range}.` : `Printed ${range}. Stick them on, then scan one to set up that bin.`)
      }
      setPdf(uri)
    } catch (e) {
      console.warn('Label PDF failed', e)
      setPdf(null)
      toast("Couldn't make the labels. Try again.")
    }
  }

  const howMany = (
    <View style={st.rowCenter}>
      <Text style={st.fieldLabel}>How many</Text>
      <View style={st.stepper}>
        <Pressable style={st.stepBtn} onPress={() => setCount(Math.max(1, count - 1))} accessibilityRole="button" accessibilityLabel="Fewer labels"><Text style={st.stepText}>−</Text></Pressable>
        <Text style={st.qty}>{count}</Text>
        <Pressable style={st.stepBtn} onPress={() => setCount(Math.min(100, count + 1))} accessibilityRole="button" accessibilityLabel="More labels"><Text style={st.stepText}>+</Text></Pressable>
      </View>
      {start !== null && !(reprint && !startText) && <Text style={st.mono}>{count === 1 ? code(start) : `${code(start)} to ${code(start + count - 1)}`}</Text>}
    </View>
  )

  const heading = labels.length
    ? format === 'sheet' ? `${plural(pages.length, 'sheet')} · ${plural(labels.length, 'label')}` : plural(labels.length, 'label')
    : mode === 'bins' ? 'Pick at least one bin' : 'Type at least one code'

  return (
    <View style={[st.page, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[st.scroll, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Pressable style={st.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button">
          <Icon name="back" size={18} /><Text style={st.backText}>All storage</Text>
        </Pressable>
        <Text style={st.h1} accessibilityRole="header">Print labels</Text>
        <Text style={st.muted}>Print on any home printer. Plain paper works: cut along the dashed lines and tape it on.</Text>

        <Seg label="Label type" value={mode} onChange={setMode} options={[['blank', 'Blank labels'], ['bins', 'My bins', !bins.length]]} />

        {mode === 'blank' ? (
          <View style={st.panel}>
            <Text style={st.text}>Each label gets its own code. Stick them on your bins, then scan one to name it and add what's inside.</Text>
            {reprint ? (
              <View style={st.reprint}>
                <Seg label="Reprint" value={kind} onChange={setKind} options={[['series', 'A series'], ['pick', 'Pick codes']]} />
                {kind === 'series' ? (
                  <>
                    <View style={st.rowCenter}>
                      <Text style={st.fieldLabel}>Start at</Text>
                      <CodeBox value={startText} onChange={typeStart} label="First code to reprint" />
                    </View>
                    {howMany}
                  </>
                ) : (
                  <>
                    <View style={st.rowCenter}>
                      <CodeBox inputRef={pickInput} value={pickText} onChange={(v) => setPickText(padCode(v))} label="Code to reprint" />
                      <Btn label="Add" onPress={addPick} disabled={!pickText} />
                    </View>
                    {pickCodes.length ? (
                      <View style={st.chips}>
                        {pickCodes.map((c) => (
                          <View key={c} style={st.chip}>
                            <Text style={st.chipText}>{c}</Text>
                            <Pressable onPress={() => setPickCodes(pickCodes.filter((x) => x !== c))} style={st.chipX} accessibilityRole="button" accessibilityLabel={`Remove ${c}`}><Icon name="close" size={14} /></Pressable>
                          </View>
                        ))}
                      </View>
                    ) : <Text style={st.small}>Type a code and tap Add. Add as many as you need.</Text>}
                  </>
                )}
                <Text style={st.small}>Lost or messed up a label? Print it again. Codes already used by a bin print with that bin's name.</Text>
                <TextBtn label="Back to new codes" onPress={nextBatch} />
              </View>
            ) : (
              <>
                {howMany}
                <TextBtn label="Reprint older codes" onPress={openReprint} />
              </>
            )}
            {!!printed && (
              <View style={st.banner} accessibilityLiveRegion="polite">
                <Text style={st.bannerText}>{printed}</Text>
                <TextBtn label="Make the next batch" onPress={nextBatch} />
              </View>
            )}
          </View>
        ) : (
          <View style={st.panel}>
            <View style={st.rowCenter}>
              <Btn label="Select all" onPress={() => setPicked(new Set(bins.map((b) => b.id)))} />
              <Btn label="Clear" onPress={() => setPicked(new Set())} />
            </View>
            <View style={st.list}>
              {sorted.map((b) => {
                const on = !!picked?.has(b.id)
                return (
                  <Pressable key={b.id} style={st.binRow} onPress={() => toggle(b.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                    <View style={[st.check, on && st.checkOn]}>{on && <Icon name="check" size={16} color={C.onAccent} />}</View>
                    <View style={[st.dot, { backgroundColor: b.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={st.binName}>{b.name}</Text>
                      {!!b.location && <Text style={st.small}>{b.location}</Text>}
                    </View>
                    <Text style={st.mono}>{b.code}</Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        )}

        <View style={st.panel}>
          <Text style={st.fieldLabel}>Print on</Text>
          <Seg label="Print on" value={format} onChange={setFormat} options={[['sheet', 'Letter paper'], ['printer', 'Label printer']]} />
          {format === 'sheet' ? (
            <>
              <Text style={st.small}>Plain paper, or Avery 5163 sticker sheets (10 per page, 4 × 2 in). Print at 100% scale.</Text>
              <Text style={st.small}>Reusing a sticker sheet? Pick the first empty spot.</Text>
              <View style={st.spots} accessibilityRole="radiogroup" accessibilityLabel="Start at spot">
                {Array.from({ length: PER_SHEET }, (_, i) => {
                  const n = i + 1
                  return (
                    <Pressable key={n} onPress={() => setStartAt(n)} accessibilityRole="radio" accessibilityState={{ checked: startAt === n }} accessibilityLabel={`Spot ${n}`}
                      style={[st.spot, n < startAt && st.spotUsed, n === startAt && st.spotOn]}>
                      <Text style={[st.spotText, n === startAt && { color: C.onAccent }, n < startAt && { color: C.mute }]}>{n}</Text>
                    </Pressable>
                  )
                })}
              </View>
            </>
          ) : (
            <>
              <Text style={st.small}>For Dymo, Brother, Rollo and similar. One label per page.</Text>
              <Seg label="Label size" value={size} onChange={setSize} options={[['4x2', '4 × 2 in'], ['2x1', '2 × 1 in']]} />
            </>
          )}
        </View>

        <View style={st.groupHead}><Text style={st.groupTitle} accessibilityRole="header">{heading}</Text></View>
        <View style={st.previews}>
          {format === 'sheet'
            ? pages.slice(0, 2).map((p, i) => <SheetPreview key={i} labels={p} skip={i === 0 ? skip : 0} width={previewW} />)
            : labels.slice(0, 6).map((l) => <SinglePreview key={l.code} label={l} size={size} width={size === '4x2' ? previewW : Math.min(previewW, 240)} />)}
          {format === 'sheet' && pages.length > 2 && <Text style={st.small}>And {plural(pages.length - 2, 'more sheet')}.</Text>}
          {format === 'printer' && labels.length > 6 && <Text style={st.small}>And {labels.length - 6} more.</Text>}
        </View>

        <View style={st.groupHead}><Text style={st.groupTitle} accessibilityRole="header">Need supplies?</Text></View>
        {supplies(TAG).map((s) => (
          <Pressable key={s.title} style={({ pressed }) => [st.supply, pressed && { backgroundColor: C.fill }]} onPress={() => Linking.openURL(s.url)} accessibilityRole="link">
            <View style={{ flex: 1 }}>
              <Text style={st.binName}>{s.title}</Text>
              <Text style={st.small}>{s.note}</Text>
            </View>
            <Icon name="chevron" size={18} />
          </Pressable>
        ))}
        {!!TAG && <Text style={[st.small, { marginTop: 10 }]}>{AFFILIATE_NOTE}</Text>}
      </ScrollView>

      <View style={[st.dock, { paddingBottom: insets.bottom + 12 }]}>
        <Btn big kind="primary" icon="print" disabled={!labels.length || pdf === 'making'} onPress={print}
          label={pdf === 'making' ? 'Making your labels...' : `Print ${labels.length === 1 ? '1 label' : labels.length ? `${labels.length} labels` : 'labels'}`} />
      </View>

      {!!pdf && pdf !== 'making' && (
        <Sheet title="Your labels are ready" onClose={() => setPdf(null)}>
          <Text style={[st.muted, { marginBottom: 16 }]}>Print at 100% scale (not "fit to page") so they line up with sticker sheets. No printer here? Save the PDF and print it from a computer.</Text>
          <View style={{ gap: 8 }}>
            <Btn big kind="primary" icon="print" label="Print" onPress={() => printPdf(pdf).catch(() => {})} />
            <Btn big icon="share" label="Save or share PDF" onPress={() => sharePdf(pdf).catch(() => {})} />
            <Btn big kind="ghost" label="Done" onPress={() => setPdf(null)} />
          </View>
        </Sheet>
      )}
    </View>
  )
}

/** A segmented switch: 2 choices side by side. A third value in an option disables it. */
function Seg<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string, boolean?][] }) {
  return (
    <View style={st.seg} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(([v, text, disabled]) => {
        const on = v === value
        return (
          <Pressable key={v} disabled={disabled} onPress={() => onChange(v)} style={[st.segBtn, on && st.segOn, disabled && { opacity: 0.5 }]}
            accessibilityRole="radio" accessibilityState={{ checked: on, disabled }}>
            <Text style={[st.segText, on && { color: C.ink }]}>{text}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** The WT-000 box. Number pad only, always 3 digits (padCode in shared/labels.ts). */
function CodeBox({ value, onChange, label, inputRef }: { value: string; onChange: (v: string) => void; label: string; inputRef?: React.Ref<TextInputInstance> }) {
  return (
    <View style={st.codeBox}>
      <Text style={st.codePrefix}>WT-</Text>
      <TextInput ref={inputRef} value={value} onChangeText={onChange} keyboardType="number-pad" placeholder="000" placeholderTextColor={C.mute}
        style={st.codeInput} accessibilityLabel={label} maxLength={7} />
    </View>
  )
}

function TextBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={st.textBtn} accessibilityRole="button">
      <Text style={st.textBtnText}>{label}</Text>
    </Pressable>
  )
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start', marginLeft: -4 },
  backText: { color: C.mute, fontSize: 15, fontWeight: '500' },
  h1: { fontSize: 26, fontWeight: '700', color: C.ink, marginTop: 4 },
  muted: { color: C.mute, fontSize: 15, lineHeight: 21 },
  text: { color: C.ink, fontSize: 15, lineHeight: 21 },
  small: { color: C.mute, fontSize: 13, lineHeight: 18 },
  mono: { fontFamily: MONO, fontSize: 13, color: C.mute },
  panel: { marginTop: 16, gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: C.ink },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  seg: { flexDirection: 'row', backgroundColor: C.fill, borderRadius: R, padding: 3, marginTop: 4 },
  segBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  segOn: { backgroundColor: C.bg, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { fontSize: 15, fontWeight: '600', color: C.mute },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.fill, borderRadius: R },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, color: C.ink },
  qty: { minWidth: 28, textAlign: 'center', fontSize: 16, fontWeight: '600', color: C.ink },
  reprint: { gap: 12 },
  codeBox: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R, paddingLeft: 12 },
  codePrefix: { fontFamily: MONO, fontSize: 16, color: C.mute },
  codeInput: { fontFamily: MONO, fontSize: 16, color: C.ink, width: 72, minHeight: 44, paddingRight: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.fill, borderRadius: R, paddingLeft: 10 },
  chipText: { fontFamily: MONO, fontSize: 14, color: C.ink },
  chipX: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  textBtn: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  textBtnText: { color: C.accent, fontSize: 15, fontWeight: '600' },
  banner: { backgroundColor: C.accentSoft, borderRadius: R, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 2 },
  bannerText: { color: C.onAccentSoft, fontSize: 15, lineHeight: 21 },
  list: { borderTopWidth: 1, borderTopColor: C.line },
  binRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: C.lineStrong, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: C.accent, borderColor: C.accent },
  dot: { width: 10, height: 10, borderRadius: 5 },
  binName: { fontSize: 16, fontWeight: '500', color: C.ink },
  spots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: 208 },
  spot: { width: 100, height: 44, borderRadius: R, borderWidth: 1, borderColor: C.lineStrong, alignItems: 'center', justifyContent: 'center' },
  spotUsed: { backgroundColor: C.fill, borderColor: C.line },
  spotOn: { backgroundColor: C.accent, borderColor: C.accent },
  spotText: { fontSize: 15, fontWeight: '600', color: C.ink },
  groupHead: { marginTop: 24, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.line, marginBottom: 12 },
  groupTitle: { fontSize: 17, fontWeight: '700', color: C.ink },
  previews: { gap: 12 },
  supply: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
})
