/*
 * LabelSheet: the printable labels a computer prints (window.print()).
 * Sizes and positions come from the .label, .sheet-page and .single-page rules in index.css.
 * Phones get a PDF instead (lib/labelPdf.ts), so layout changes must be made in both places.
 */
import { Qr } from './Qr'
import { binUrl } from '../lib/codes'
import type { Bin } from '../lib/types'

export type LabelData = { code: string; bin?: Bin }
export type LabelSize = '4x2' | '2x1'

/**
 * One US Letter page of 10 labels, 4 x 2 in, laid out to match Avery 5163.
 * `skip` leaves the first spots empty so a partly used sticker sheet can be reused.
 */
export function LabelSheet({ labels, skip = 0 }: { labels: LabelData[]; skip?: number }) {
  return (
    <div className="sheet-page">
      {Array.from({ length: skip }, (_, i) => <div key={'s' + i} className="label used" aria-hidden="true" />)}
      {labels.map((l) => <Label key={l.code} {...l} />)}
    </div>
  )
}

/** A single label on its own page, for label printers. */
export function SingleLabel({ label, size }: { label: LabelData; size: LabelSize }) {
  return (
    <div className={`single-page s${size}`}>
      <Label {...label} size={size} />
    </div>
  )
}

// One label: QR on the left; code, name and place (or blank lines to write on) on the right.
function Label({ code, bin, size = '4x2' }: LabelData & { size?: LabelSize }) {
  const small = size === '2x1'
  return (
    <div className={'label' + (small ? ' small' : '')}>
      <div className="label-qr"><Qr text={binUrl(code)} label={`QR code for ${code}`} /></div>
      <div className="label-body">
        <span className="label-code">{code}</span>
        {bin ? (
          <>
            <span className="label-name">{bin.name}</span>
            {!small && bin.location && <span className="label-loc">{bin.location}</span>}
          </>
        ) : small ? (
          <span className="label-line">Name</span>
        ) : (
          <>
            <span className="label-line">Name</span>
            <span className="label-line">Where</span>
          </>
        )}
        {!small && <span className="label-foot"><img src="/mark-sm.webp" alt="" /> Scan to see what's inside</span>}
      </div>
    </div>
  )
}
