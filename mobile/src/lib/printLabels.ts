/**
 * printLabels.ts (phone): turns labels into a PDF, then prints or shares it.
 * The PDF drawing is shared/labelPdf.ts, the same code the website uses, so labels match exactly.
 *
 *   makeLabelPdf  builds the PDF and saves it in the app's cache. Returns its file address.
 *   printPdf      opens the iPhone/Android print screen (AirPrint, any wifi printer)
 *   sharePdf      opens the share sheet (Save to Files, AirDrop to a computer, email...)
 *
 * printLabels.web.ts does the same jobs in the browser preview.
 * If printing breaks: try sharePdf. If that works too, the PDF is fine and it's the printer.
 */
import { File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { labelPdfDoc, type PdfLayout } from '../../../shared/labelPdf'

const NAME = 'wheres-that-tote-labels.pdf'

export async function makeLabelPdf(layout: PdfLayout): Promise<string> {
  const bytes = labelPdfDoc(layout).output('arraybuffer')
  const f = new File(Paths.cache, NAME)
  if (f.exists) f.delete()
  f.create()
  await f.write(new Uint8Array(bytes))
  return f.uri
}

export const printPdf = (uri: string) => Print.printAsync({ uri })

export const sharePdf = (uri: string) =>
  Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: NAME })
