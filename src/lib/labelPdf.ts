/**
 * Builds the label PDF for phones. Home screen apps on iPhone can't call window.print(),
 * so phones get a PDF to hand to the share sheet (Print, Save to Files, AirDrop).
 * The drawing itself lives in shared/labelPdf.ts, so the phone app prints the exact same labels.
 * Loaded only when needed (LabelsPage imports it on demand).
 *
 * Computers don't use this; they print the page itself with the print CSS. So a layout change
 * must be made in BOTH places: the .label rules in index.css and shared/labelPdf.ts.
 */
import { labelPdfDoc, type PdfLayout } from '../../shared/labelPdf'
import { APP_URL } from './codes'

export type { PdfLayout }

export async function labelPdf(layout: PdfLayout): Promise<File> {
  const blob = labelPdfDoc(layout, APP_URL).output('blob')
  // Wrap the PDF as a file so the share sheet can offer Print, Save to Files and AirDrop.
  return new File([blob], 'wheres-that-tote-labels.pdf', { type: 'application/pdf' })
}
