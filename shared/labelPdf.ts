/**
 * Builds the label PDF. Used by the website (lib/labelPdf.ts, for phones) and the phone app
 * (mobile/src/lib/printLabels.ts). Same layout as the website's print CSS, in inches.
 *
 * The website's computer printing uses the .label rules in src/index.css instead, so a layout
 * change must be made in BOTH places: those CSS rules and the numbers in label() below.
 *
 * All positions are in inches, measured from the top left of the paper.
 * If labels don't line up with Avery 5163 sheets, first check the printer is at
 * 100% scale (not "fit to page"); only then adjust the 0.5 and 0.156 margins below.
 */
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { labelUrl, SITE_URL } from './codes'
import type { LabelData, LabelSize } from './labels'
import { MARK_PNG } from './markPng'

// Print colors (labels are always black on white, whatever the app theme).
const INK = '#23221F', LOC = '#5C5850', LINE_TXT = '#6B675F', RULE = '#B9B3A8', CUT = '#BDB7AB'
const pt = (n: number) => n / 72 // points to inches

/** jsPDF's built-in fonts only cover Latin text; swap anything else so it never prints garbage. */
const safe = (s: string) => s.normalize('NFC').replace(/[^ -~ -ÿ‘’“”]/g, '?')

// Draws a QR code as tiny black squares. Same math as components/Qr.tsx, so both scan the same.
function qr(doc: jsPDF, text: string, x: number, y: number, size: number) {
  const q = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const n = q.modules.size
  const m = size / (n + 4) // 2 module quiet zone each side, like the on-screen QR
  doc.setFillColor('#000000')
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (q.modules.get(r, c)) doc.rect(x + (c + 2) * m, y + (r + 2) * m, m + 0.0005, m + 0.0005, 'F')
}

// Where one label sits on the page (inches).
type Box = { x: number; y: number; w: number; h: number }

/** Draws one label. small = the 2x1 inch size. cut = draw the dashed cutting outline (letter paper only). */
function label(doc: jsPDF, l: LabelData, b: Box, small: boolean, base: string, cut: boolean) {
  if (cut) {
    doc.setLineDashPattern([0.04, 0.03], 0)
    doc.setDrawColor(CUT)
    doc.setLineWidth(pt(0.75))
    doc.roundedRect(b.x, b.y, b.w, b.h, 0.1, 0.1, 'S')
    doc.setLineDashPattern([], 0)
  }
  const padX = small ? 0.1 : 0.2, q = small ? 0.84 : 1.55, gap = small ? 0.08 : 0.16
  const qy = b.y + (b.h - q) / 2
  qr(doc, labelUrl(l.code, base), b.x + padX, qy, q)

  const tx = b.x + padX + q + gap
  const tw = b.x + b.w - padX - tx
  let y = small ? qy + (q - 0.62) / 2 : qy
  doc.setTextColor(INK)

  doc.setFont('courier', 'bold').setFontSize(small ? 8.5 : 13)
  y += pt(small ? 8.5 : 13)
  doc.text(l.code, tx, y)

  // A bin label shows its name and place. A blank label shows NAME and WHERE lines to write on.
  if (l.bin) {
    const size = small ? 10 : 17
    doc.setFont('helvetica', 'bold').setFontSize(size)
    const lines = (doc.splitTextToSize(safe(l.bin.name), tw) as string[]).slice(0, 2)
    for (const line of lines) {
      y += pt(size * 1.12)
      doc.text(line, tx, y)
    }
    if (!small && l.bin.location) {
      doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(LOC)
      y += pt(13)
      doc.text((doc.splitTextToSize(safe(l.bin.location), tw) as string[])[0], tx, y)
    }
  } else {
    for (const word of small ? ['NAME'] : ['NAME', 'WHERE']) {
      y += small ? 0.2 : 0.3
      doc.setFont('helvetica', 'normal').setFontSize(small ? 6 : 7.5).setTextColor(LINE_TXT)
      doc.text(word, tx, y, { charSpace: pt(0.6) })
      doc.setDrawColor(RULE).setLineWidth(pt(0.75))
      doc.line(tx, y + 0.04, tx + tw, y + 0.04)
    }
  }

  if (!small) {
    const fy = qy + q
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(LINE_TXT)
    let fx = tx
    try {
      const h = 0.24, w = h * (79 / 48)
      doc.addImage(MARK_PNG, 'PNG', tx, fy - h, w, h)
      fx += w + 0.07
    } catch { /* no logo is fine; the text still prints */ }
    doc.text("Scan to see what's inside", fx, fy - 0.07)
  }
}

/** What LabelsPage passes in: sheets of 10 (with a start spot) or one label per page for label printers. */
export type PdfLayout = { format: 'sheet'; pages: LabelData[][]; skip: number } | { format: 'printer'; labels: LabelData[]; size: LabelSize }

export function labelPdfDoc(layout: PdfLayout, base = SITE_URL): jsPDF {
  let doc: jsPDF
  if (layout.format === 'sheet') {
    doc = new jsPDF({ unit: 'in', format: 'letter' })
    layout.pages.forEach((page, p) => {
      if (p) doc.addPage('letter')
      const offset = p === 0 ? layout.skip : 0
      page.forEach((l, i) => {
        const spot = i + offset
        // Avery 5163: 2 columns of 4 inch labels, 0.156" side margin, 0.1875" gap; 5 rows of 2", 0.5" top margin.
        const x = 0.156 + (spot % 2) * (4 + 0.1875)
        const y = 0.5 + Math.floor(spot / 2) * 2
        label(doc, l, { x, y, w: 4, h: 2 }, false, base, true)
      })
    })
  } else {
    const [w, h] = layout.size === '4x2' ? [4, 2] : [2, 1]
    doc = new jsPDF({ unit: 'in', format: [w, h], orientation: 'landscape' })
    layout.labels.forEach((l, i) => {
      if (i) doc.addPage([w, h], 'landscape')
      label(doc, l, { x: 0, y: 0, w, h }, layout.size === '2x1', base, false)
    })
  }
  return doc
}
