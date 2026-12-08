/*
 * LabelsPage ( /labels ): pick labels, preview them, print.
 *   Blank labels: new codes (WT-011 to WT-020...). Printing them "reserves" those codes,
 *     so the next New bin skips them (reserveThrough in lib/store.ts).
 *   My bins: labels for bins you already have. /labels?bins=<id> preselects bins.
 *   Print on: letter paper (Avery 5163, with a start spot) or a label printer (one per page).
 *
 * How printing works:
 *   Computer: window.print() prints the hidden .print-only block at the bottom (CSS in index.css).
 *   Phone or installed app: builds a PDF (lib/labelPdf.ts) and opens the share sheet.
 *
 * If this breaks:
 *   Tapping Print does nothing on a phone: the PDF step failed; the catch falls back to window.print().
 *   Labels print too small or shifted: printer not at 100% scale, or the @page size below.
 *   Code numbers jump: blank labels reserve codes even if you never stick them on. That's on purpose.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { codeNumber, formatCode } from '../lib/codes'
import { Supplies } from '../components/Supplies'
import { LabelSheet, SingleLabel, type LabelData, type LabelSize } from '../components/LabelSheet'
import { highestCodeNumber, reserveThrough, sortByCode, useStore } from '../lib/store'
import { saveFile } from '../lib/backup'
import { Sheet } from '../components/Sheet'

/** Phones (and home screen apps, where iPhone can't print) get a PDF for the share sheet instead. */
const usePdf = () => window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(display-mode: standalone)').matches

// Avery 5163 has 10 labels per sheet.
/**
 * Code boxes work like an ATM amount: always 3 digits, new digits push in from the right.
 * Type 1 -> 001, then 5 -> 015. Leading zeros are dropped first, so 0015 can't happen.
 * Returns '' when there's no number yet (the box then shows its gray 000 placeholder).
 */
const padCode = (raw: string) => {
  const n = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6)
  return n ? n.padStart(3, '0') : ''
}

const PER_SHEET = 10
const code = formatCode
// Split a list into groups of n: chunk([1,2,3], 2) -> [[1,2],[3]].
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

export function LabelsPage() {
  const { ready, bins } = useStore()
  const [params] = useSearchParams()
  const preset = params.get('bins')
  // The choices on screen. start = the first blank code number; picked = which bins are checked.
  const [mode, setMode] = useState<'blank' | 'bins'>(preset ? 'bins' : 'blank')
  const [count, setCount] = useState(10)
  const [format, setFormat] = useState<'sheet' | 'printer'>('sheet')
  const [size, setSize] = useState<LabelSize>('4x2')
  const [startAt, setStartAt] = useState(1)
  const [start, setStart] = useState<number | null>(null)
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [printed, setPrinted] = useState('')
  // Reprint mode: the person picks the first code instead of getting new ones.
  const [reprint, setReprint] = useState(false)
  const [startText, setStartText] = useState('')
  // Reprint a series (start + how many) or pick single codes ("3, 7, 12").
  const [kind, setKind] = useState<'series' | 'pick'>('series')
  const [pickText, setPickText] = useState('')
  const [pickCodes, setPickCodes] = useState<string[]>([])
  const pickInput = useRef<HTMLInputElement>(null)
  const [pdf, setPdf] = useState<File | 'making' | null>(null)

  // Once data loads, set the first blank code and check the preset bins (or all bins).
  useEffect(() => {
    if (!ready) return
    if (start === null) setStart(highestCodeNumber() + 1)
    if (picked === null) setPicked(new Set(preset ? preset.split(',') : bins.map((b) => b.id)))
  }, [ready, start, picked, preset, bins])

  const sorted = useMemo(() => [...bins].sort(sortByCode), [bins])
  const byCode = useMemo(() => new Map(bins.map((b) => [b.code, b])), [bins])

  // Pick codes: type one code on the number pad, tap Add. The list stays in order with no repeats.
  function addPick() {
    if (pickText && pickCodes.length < 100) {
      const c = code(parseInt(pickText, 10))
      if (!pickCodes.includes(c)) setPickCodes([...pickCodes, c].sort((a, b) => codeNumber(a) - codeNumber(b)))
    }
    setPickText('')
    pickInput.current?.focus()
  }

  // The labels to print, from the choices above.
  const labels: LabelData[] = useMemo(() => {
    if (mode === 'blank') {
      if (reprint && kind === 'pick') return pickCodes.map((c) => ({ code: c, bin: byCode.get(c) }))
      if (start === null || (reprint && kind === 'series' && !startText)) return []
      // A code that already belongs to a bin prints with that bin's name, so a reprint is never wrong.
      return Array.from({ length: count }, (_, i) => ({ code: code(start + i), bin: byCode.get(code(start + i)) }))
    }
    return sorted.filter((b) => picked?.has(b.id)).map((b) => ({ code: b.code, bin: b }))
  }, [mode, start, count, sorted, picked, byCode, reprint, kind, pickCodes, startText])

  // Sheet pages: the first page starts at the chosen spot.
  const skip = format === 'sheet' ? startAt - 1 : 0
  const firstCount = PER_SHEET - skip
  const pages = format === 'sheet' && labels.length
    ? [labels.slice(0, firstCount), ...chunk(labels.slice(firstCount), PER_SHEET)]
    : []
  const pageCount = format === 'sheet' ? pages.length : labels.length
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

  // The big Print button. Blank labels first reserve their codes, then print or make the PDF.
  async function print() {
    if (!labels.length) return
    if (mode === 'blank') {
      const nums = labels.map((l) => codeNumber(l.code))
      const first = Math.min(...nums)
      const last = Math.max(...nums)
      await reserveThrough(last)
      const range = reprint && kind === 'pick'
        ? labels.map((l) => l.code).join(', ')
        : last === first ? code(first) : `${code(first)} to ${code(last)}`
      setPrinted(reprint
        ? `Reprinted ${range}.`
        : `Printed ${range}. Stick them on, then scan one to set up that bin.`)
    }
    if (!usePdf()) return window.print()
    setPdf('making')
    try {
      // import() here loads the PDF code only when needed, keeping the app fast to open.
      const { labelPdf } = await import('../lib/labelPdf')
      setPdf(await labelPdf(format === 'sheet' ? { format, pages, skip } : { format, labels, size }))
    } catch {
      setPdf(null)
      window.print()
    }
  }

  // "Make the next batch" moves the blank codes past the ones just printed.
  function nextBatch() {
    setStart(highestCodeNumber() + 1)
    setPrinted('')
    setReprint(false)
    setKind('series')
  }

  // "Reprint older codes": start from WT-001 (or what they type) instead of the next new code.
  function openReprint() {
    setReprint(true)
    setStart(1)
    setStartText('001')
    setPrinted('')
  }

    function typeStart(v: string) {
    const t = padCode(v)
    setStartText(t)
    if (t) setStart(parseInt(t, 10))
  }


  // The "How many" stepper, used for new codes and for reprinting a series.
  const howMany = (
    <div className="field-row center">
      <span className="field-label">How many</span>
      <div className="stepper">
        <button aria-label="Fewer labels" onClick={() => setCount(Math.max(1, count - 1))}>−</button>
        <span>{count}</span>
        <button aria-label="More labels" onClick={() => setCount(Math.min(100, count + 1))}>+</button>
      </div>
      {start !== null && !(reprint && !startText) && <span className="muted mono small">{count === 1 ? code(start) : `${code(start)} to ${code(start + count - 1)}`}</span>}
    </div>
  )

  function toggle(id: string) {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }

  return (
    <>
      <div className="page labels-page no-print">
        <Link to="/" className="back"><Icon name="back" size={18} />All storage</Link>
        <h1 className="page-title">Print labels</h1>
        <p className="muted">Print on any home printer. Plain paper works: cut along the dashed lines and tape it on.</p>

        <div className="segmented" role="tablist" aria-label="Label type">
          <button role="tab" aria-selected={mode === 'blank'} onClick={() => setMode('blank')}>Blank labels</button>
          <button role="tab" aria-selected={mode === 'bins'} onClick={() => setMode('bins')} disabled={!bins.length}>My bins</button>
        </div>

        {mode === 'blank' ? (
          <div className="panel">
            <p>Each label gets its own code. Stick them on your bins, then scan one to name it and add what's inside.</p>
            {reprint ? (
              <div className="reprint">
                <div className="segmented small-seg" role="radiogroup" aria-label="Reprint">
                  <button role="radio" aria-checked={kind === 'series'} onClick={() => setKind('series')}>A series</button>
                  <button role="radio" aria-checked={kind === 'pick'} onClick={() => setKind('pick')}>Pick codes</button>
                </div>
                {kind === 'series' ? (
                  <>
                    <label className="field-row center">
                      <span className="field-label">Start at</span>
                      <span className="start-code"><span className="mono">WT-</span><input inputMode="numeric" pattern="[0-9]*" value={startText} onChange={(e) => typeStart(e.target.value)} placeholder="000" aria-label="First code to reprint" /></span>
                    </label>
                    {howMany}
                  </>
                ) : (
                  <div className="pick-codes">
                    <div className="field-row center">
                      <label className="start-code"><span className="mono">WT-</span><input ref={pickInput} inputMode="numeric" pattern="[0-9]*" value={pickText} onChange={(e) => setPickText(padCode(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && addPick()} placeholder="000" aria-label="Code to reprint" /></label>
                      <button className="btn" onClick={addPick} disabled={!pickText}>Add</button>
                    </div>
                    {pickCodes.length ? (
                      <ul className="chips" aria-label="Codes to reprint">
                        {pickCodes.map((c) => (
                          <li key={c}><span className="mono">{c}</span><button aria-label={`Remove ${c}`} onClick={() => setPickCodes(pickCodes.filter((x) => x !== c))}><Icon name="close" size={14} /></button></li>
                        ))}
                      </ul>
                    ) : <p className="muted small">Type a code and tap Add. Add as many as you need.</p>}
                  </div>
                )}
                <p className="muted small">Lost or messed up a label? Print it again. Codes already used by a bin print with that bin's name.</p>
                <button className="text-btn" onClick={nextBatch}>Back to new codes</button>
              </div>
            ) : (
              <>
                {howMany}
                <button className="text-btn" onClick={openReprint}>Reprint older codes</button>
              </>
            )}
            {printed && (
              <div className="banner ok col">
                <span>{printed}</span>
                <button className="text-btn tight" onClick={nextBatch}>Make the next batch</button>
              </div>
            )}
          </div>
        ) : (
          <div className="panel">
            <div className="actions start">
              <button className="btn" onClick={() => setPicked(new Set(bins.map((b) => b.id)))}>Select all</button>
              <button className="btn" onClick={() => setPicked(new Set())}>Clear</button>
            </div>
            <ul className="list pick">
              {sorted.map((b) => (
                <li key={b.id}>
                  <label>
                    <input type="checkbox" checked={!!picked?.has(b.id)} onChange={() => toggle(b.id)} />
                    <span className="dot" style={{ background: b.color }} />
                    <span className="row-main"><b>{b.name}</b>{b.location && <small>{b.location}</small>}</span>
                    <span className="code">{b.code}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="panel print-opts">
          <span className="field-label">Print on</span>
          <div className="segmented small-seg" role="radiogroup" aria-label="Print on">
            <button role="radio" aria-checked={format === 'sheet'} onClick={() => setFormat('sheet')}>Letter paper</button>
            <button role="radio" aria-checked={format === 'printer'} onClick={() => setFormat('printer')}>Label printer</button>
          </div>
          {format === 'sheet' ? (
            <div className="spots-wrap">
              <p className="muted small">Plain paper, or Avery 5163 sticker sheets (10 per page, 4 × 2 in). Print at 100% scale.</p>
              <span className="muted small">Reusing a sticker sheet? Pick the first empty spot.</span>
              <div className="spots" role="radiogroup" aria-label="Start at spot">
                {Array.from({ length: PER_SHEET }, (_, i) => (
                  <button key={i} role="radio" aria-checked={startAt === i + 1} aria-label={`Spot ${i + 1}`}
                    className={i + 1 < startAt ? 'used' : i + 1 === startAt ? 'on' : ''} onClick={() => setStartAt(i + 1)}>{i + 1}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="field-row center">
              <p className="muted small">For Dymo, Brother, Rollo and similar. One label per page.</p>
              <span className="muted small">Label size</span>
              <div className="segmented small-seg tight" role="radiogroup" aria-label="Label size">
                <button role="radio" aria-checked={size === '4x2'} onClick={() => setSize('4x2')}>4 × 2 in</button>
                <button role="radio" aria-checked={size === '2x1'} onClick={() => setSize('2x1')}>2 × 1 in</button>
              </div>
            </div>
          )}
        </div>

        <div className="group-head">
          <h2>{labels.length ? (format === 'sheet' ? `${plural(pageCount, 'sheet')} · ${plural(labels.length, 'label')}` : plural(labels.length, 'label')) : mode === 'bins' ? 'Pick at least one bin' : 'Type at least one code'}</h2>
        </div>
        <div className="previews">
          {format === 'sheet'
            ? pages.map((p, i) => <Preview key={i} w={816} h={1056}><LabelSheet labels={p} skip={i === 0 ? skip : 0} /></Preview>)
            : labels.slice(0, 12).map((l) => <Preview key={l.code} w={size === '4x2' ? 384 : 192} h={size === '4x2' ? 192 : 96} max={size === '4x2' ? 384 : 260}><SingleLabel label={l} size={size} /></Preview>)}
          {format === 'printer' && labels.length > 12 && <p className="muted small">And {labels.length - 12} more.</p>}
        </div>

        <Supplies />

        {pdf && (
          <Sheet title={pdf === 'making' ? 'Making your labels' : 'Your labels are ready'} onClose={() => setPdf(null)}>
            {pdf === 'making' ? (
              <p className="muted" role="status">One moment...</p>
            ) : (
              <>
                <p className="muted small-gap">Tap below, then pick <b>Print</b>. You can also save it to Files or AirDrop it to a computer. Print at 100% scale.</p>
                <div className="stack">
                  <button className="btn primary big wide" onClick={() => saveFile(pdf)}><Icon name="print" />Print or save PDF</button>
                  <button className="btn big wide" onClick={() => setPdf(null)}>Done</button>
                </div>
              </>
            )}
          </Sheet>
        )}

        <div className="dock">
          <button className="btn primary big grow" onClick={print} disabled={!labels.length}><Icon name="print" />Print {labels.length === 1 ? "1 label" : labels.length ? `${labels.length} labels` : "labels"}</button>
        </div>
      </div>

      {/* Hidden on screen. Only this part shows when a computer prints. The <style> sets the paper size. */}
      <div className="print-only">
        {format === 'sheet'
          ? pages.map((p, i) => <LabelSheet key={i} labels={p} skip={i === 0 ? skip : 0} />)
          : labels.map((l) => <SingleLabel key={l.code} label={l} size={size} />)}
        <style>{format === 'sheet' ? '@page { size: letter; margin: 0; }' : `@page { size: ${size === '4x2' ? '4in 2in' : '2in 1in'}; margin: 0; }`}</style>
      </div>
    </>
  )
}

/** Real size content, scaled down to fit the screen. */
function Preview({ w, h, max, children }: { w: number; h: number; max?: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [z, setZ] = useState(0.4)
  useLayoutEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setZ(el.clientWidth / w))
    ro.observe(el)
    return () => ro.disconnect()
  }, [w])
  return (
    <div className="preview" ref={box} style={{ height: h * z, maxWidth: max }}>
      <div style={{ transform: `scale(${z})`, transformOrigin: '0 0', width: w }}>{children}</div>
    </div>
  )
}
