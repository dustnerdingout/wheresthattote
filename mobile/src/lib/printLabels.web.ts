/** printLabels for the browser preview: the PDF downloads instead of opening the print screen. */
import { labelPdfDoc, type PdfLayout } from '../../../shared/labelPdf'

export async function makeLabelPdf(layout: PdfLayout): Promise<string> {
  return URL.createObjectURL(labelPdfDoc(layout).output('blob'))
}

function download(uri: string) {
  const a = document.createElement('a')
  a.href = uri
  a.download = 'wheres-that-tote-labels.pdf'
  a.click()
}

export const printPdf = async (uri: string) => download(uri)
export const sharePdf = async (uri: string) => download(uri)
