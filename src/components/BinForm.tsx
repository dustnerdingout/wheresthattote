/**
 * BinForm: the form for making or editing a bin (name, kind, place, color, notes).
 * Used by the New bin sheet (Home, Scan page) and the Edit sheet on the bin page.
 * It doesn't save anything itself; it hands the values to onSubmit and the parent saves.
 *
 * If this breaks: "Save does nothing" usually means the name is blank (the form
 * refuses to submit) or the parent's onSubmit threw. Kinds and colors come from lib/types.ts.
 */
import { useMemo, useState, type FormEvent } from 'react'
import { useStore, type BinInput } from '../lib/store'
import { COLORS, TYPES, type Bin } from '../lib/types'

type Props = {
  bin?: Bin
  submitLabel: string
  onSubmit: (input: BinInput, then?: 'print') => void
  onCancel?: () => void
  /** Lets a button outside the form submit it, e.g. Print label in the New bin sheet. */
  id?: string
}

export function BinForm({ bin, submitLabel, onSubmit, onCancel, id }: Props) {
  const { bins } = useStore()
  // One piece of state per field. Starts filled in when editing, empty when new.
  const [name, setName] = useState(bin?.name ?? '')
  const [type, setType] = useState(bin?.type ?? 'Bin')
  const [location, setLocation] = useState(bin?.location ?? '')
  const [color, setColor] = useState(bin?.color ?? COLORS[0])
  const [notes, setNotes] = useState(bin?.notes ?? '')
  // Every place already used, so "Where it lives" can suggest them (the <datalist> below).
  const locations = useMemo(() => [...new Set(bins.map((b) => b.location).filter(Boolean))].sort(), [bins])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    // Which button submitted? The Print label button has value="print", so the parent knows to open printing next.
    const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    onSubmit({ name: name.trim(), type, location: location.trim(), color, notes: notes.trim() }, by?.value === 'print' ? 'print' : undefined)
  }

  return (
    <form id={id} onSubmit={submit} className="form">
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="Holiday decor" autoComplete="off" />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Kind</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Where it lives</span>
          <input value={location} onChange={(e) => setLocation(e.target.value)} list="locations" maxLength={60} placeholder="Garage" autoComplete="off" />
          <datalist id="locations">{locations.map((l) => <option key={l} value={l} />)}</datalist>
        </label>
      </div>
      <fieldset className="field">
        <legend>Color</legend>
        <div className="swatches">
          {COLORS.map((c, i) => (
            <label key={c}>
              <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} aria-label={`Color ${i + 1}`} />
              <i style={{ background: c }} />
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>Notes <small>optional</small></span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={400} placeholder="Lid is cracked. Heavy, lift with two people." />
      </label>
      <div className="actions">
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
        <button className="btn primary">{submitLabel}</button>
      </div>
    </form>
  )
}
