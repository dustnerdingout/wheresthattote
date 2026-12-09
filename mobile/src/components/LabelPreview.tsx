/**
 * LabelPreview: draws labels on screen so people see what will print.
 * Same layout as the PDF (shared/labelPdf.ts), just scaled: k = screen pixels per inch.
 * This is only a picture. What actually prints is the PDF, so if they ever look different,
 * trust the PDF and fix this file to match it.
 *
 *   SheetPreview   one letter page of 10 labels (Avery 5163), with empty spots skipped
 *   SinglePreview  one label printer label, 4 x 2 or 2 x 1 inches
 */
import { Image, StyleSheet, Text, View } from 'react-native'
import { Qr } from './Qr'
import { MONO } from '../lib/theme'
import type { LabelData, LabelSize } from '../../../shared/labels'

// Print colors, the same as the PDF.
const INK = '#23221F', LOC = '#5C5850', LINE_TXT = '#6B675F', RULE = '#B9B3A8', CUT = '#BDB7AB'
const pt = (n: number, k: number) => (n / 72) * k // a font size in points, as screen pixels

/** One letter page. width = how wide to draw it on screen. */
export function SheetPreview({ labels, skip, width }: { labels: LabelData[]; skip: number; width: number }) {
  const k = width / 8.5
  return (
    <View style={[st.page, { width, height: 11 * k }]} accessibilityLabel={`Sheet with ${labels.length} labels`}>
      {labels.map((l, i) => {
        const spot = i + skip
        return (
          <View key={l.code} style={{ position: 'absolute', left: (0.156 + (spot % 2) * 4.1875) * k, top: (0.5 + Math.floor(spot / 2) * 2) * k }}>
            <Label label={l} k={k} cut />
          </View>
        )
      })}
    </View>
  )
}

export function SinglePreview({ label, size, width }: { label: LabelData; size: LabelSize; width: number }) {
  const k = width / (size === '4x2' ? 4 : 2)
  return <View style={st.single}><Label label={label} k={k} small={size === '2x1'} /></View>
}

function Label({ label: { code, bin }, k, small, cut }: { label: LabelData; k: number; small?: boolean; cut?: boolean }) {
  const [w, h] = small ? [2, 1] : [4, 2]
  const padX = small ? 0.1 : 0.2, q = small ? 0.84 : 1.55, gap = small ? 0.08 : 0.16
  return (
    <View style={[st.label, { width: w * k, height: h * k, paddingHorizontal: padX * k, gap: gap * k, borderRadius: 0.1 * k }, cut && st.cut]}>
      <Qr code={code} size={q * k} />
      <View style={{ flex: 1, height: q * k, justifyContent: small ? 'center' : 'flex-start', gap: 0.03 * k }}>
        <Text style={{ fontFamily: MONO, fontWeight: '700', fontSize: pt(small ? 8.5 : 13, k), color: INK }}>{code}</Text>
        {bin ? (
          <>
            <Text numberOfLines={2} style={{ fontWeight: '700', fontSize: pt(small ? 10 : 17, k), lineHeight: pt(small ? 11.2 : 19, k), color: INK }}>{bin.name}</Text>
            {!small && !!bin.location && <Text numberOfLines={1} style={{ fontSize: pt(10, k), color: LOC }}>{bin.location}</Text>}
          </>
        ) : (
          (small ? ['NAME'] : ['NAME', 'WHERE']).map((word) => (
            <Text key={word} style={{ fontSize: pt(small ? 6 : 7.5, k), color: LINE_TXT, letterSpacing: pt(0.6, k), paddingTop: (small ? 0.12 : 0.18) * k, borderBottomWidth: 1, borderBottomColor: RULE }}>{word}</Text>
          ))
        )}
        {!small && (
          <View style={st.foot}>
            <Image source={require('../../assets/mark-sm.webp')} style={{ height: 0.24 * k, width: 0.24 * k * (79 / 48), marginRight: 0.07 * k }} />
            <Text style={{ fontSize: pt(7, k), color: LINE_TXT }}>Scan to see what's inside</Text>
          </View>
        )}
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  page: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E8E6E1', alignSelf: 'center' },
  single: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#E8E6E1', borderRadius: 4, backgroundColor: '#fff' },
  label: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', overflow: 'hidden' },
  cut: { borderWidth: 1, borderStyle: 'dashed', borderColor: CUT },
  foot: { marginTop: 'auto', flexDirection: 'row', alignItems: 'flex-end' },
})
