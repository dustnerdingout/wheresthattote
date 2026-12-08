/**
 * Builds the label PDF for phones. Home screen apps on iPhone can't call window.print(),
 * so phones get a PDF to hand to the share sheet (Print, Save to Files, AirDrop).
 * Same layout as the print CSS in index.css, in inches. Loaded only when needed.
 */
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { binUrl } from './codes'
import type { LabelData, LabelSize } from '../components/LabelSheet'

const INK = '#23221F', LOC = '#5C5850', LINE_TXT = '#6B675F', RULE = '#B9B3A8', CUT = '#BDB7AB'
const pt = (n: number) => n / 72 // points to inches

/** jsPDF's built-in fonts only cover Latin text; swap anything else so it never prints garbage. */
const safe = (s: string) => s.normalize('NFC').replace(/[^ -~ -ÿ‘’“”]/g, '?')

async function markPng(): Promise<string | null> {
  try {
    const img = new Image()
    img.src = '/mark-sm.webp'
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    c.getContext('2d')!.drawImage(img, 0, 0)
    return c.toDataURL('image/png')
  } catch {
    return null
  }
}

function qr(doc: jsPDF, text: string, x: number, y: number, size: number) {
  const q = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const n = q.modules.size
  const m = size / (n + 4) // 2 module quiet zone each side, like the on-screen QR
  doc.setFillColor('#000000')
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (q.modules.get(r, c)) doc.rect(x + (c + 2) * m, y + (r + 2) * m, m + 0.0005, m + 0.0005, 'F')
}

type Box = { x: number; y: number; w: number; h: number }

function label(doc: jsPDF, l: LabelData, b: Box, small: boolean, mark: string | null, cut: boolean) {
  if (cut) {
    doc.setLineDashPattern([0.04, 0.03], 0)
    doc.setDrawColor(CUT)
    doc.setLineWidth(pt(0.75))
    doc.roundedRect(b.x, b.y, b.w, b.h, 0.1, 0.1, 'S')
    doc.setLineDashPattern([], 0)
  }
  const padX = small ? 0.1 : 0.2, q = small ? 0.84 : 1.55, gap = small ? 0.08 : 0.16
  const qy = b.y + (b.h - q) / 2
  qr(doc, binUrl(l.code), b.x + padX, qy, q)

  const tx = b.x + padX + q + gap
  const tw = b.x + b.w - padX - tx
  let y = small ? qy + (q - 0.62) / 2 : qy
  doc.setTextColor(INK)

  doc.setFont('courier', 'bold').setFontSize(small ? 8.5 : 13)
  y += pt(small ? 8.5 : 13)
  doc.text(l.code, tx, y)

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
    if (mark) {
      const h = 0.24, w = h * (164 / 100)
      doc.addImage(mark, 'PNG', tx, fy - h, w, h)
      fx += w + 0.07
    }
    doc.text("Scan to see what's inside", fx, fy - 0.07)
  }
}

export type PdfLayout = { format: 'sheet'; pages: LabelData[][]; skip: number } | { format: 'printer'; labels: LabelData[]; size: LabelSize }

export async function labelPdf(layout: PdfLayout): Promise<File> {
  const mark = await markPng()
  let doc: jsPDF
  if (layout.format === 'sheet') {
    doc = new jsPDF({ unit: 'in', format: 'letter' })
    layout.pages.forEach((page, p) => {
      if (p) doc.addPage('letter')
      const offset = p === 0 ? layout.skip : 0
      page.forEach((l, i) => {
        const spot = i + offset
        const x = 0.156 + (spot % 2) * (4 + 0.1875)
        const y = 0.5 + Math.floor(spot / 2) * 2
        label(doc, l, { x, y, w: 4, h: 2 }, false, mark, true)
      })
    })
  } else {
    const [w, h] = layout.size === '4x2' ? [4, 2] : [2, 1]
    doc = new jsPDF({ unit: 'in', format: [w, h], orientation: 'landscape' })
    layout.labels.forEach((l, i) => {
      if (i) doc.addPage([w, h], 'landscape')
      label(doc, l, { x: 0, y: 0, w, h }, layout.size === '2x1', mark, false)
    })
  }
  const blob = doc.output('blob')
  return new File([blob], 'wheres-that-tote-labels.pdf', { type: 'application/pdf' })
}
