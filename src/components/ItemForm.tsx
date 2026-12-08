/**
 * ItemForm: the edit sheet for one item (tap an item on a bin page).
 * Changes name, quantity, note, and "Kept in" (picking another bin moves the item there).
 * Like BinForm, it doesn't save; BinPage's onSave does.
 */
import { useState, type FormEvent } from 'react'
import { sortByCode, useStore } from '../lib/store'
import type { Item } from '../lib/types'

type Props = {
  item: Item
  onSave: (item: Item) => void
  onDelete: () => void
  onCancel: () => void
}

export function ItemForm({ item, onSave, onDelete, onCancel }: Props) {
  const { bins } = useStore()
  const [name, setName] = useState(item.name)
  const [qty, setQty] = useState(String(item.qty))
  const [note, setNote] = useState(item.note)
  const [binId, setBinId] = useState(item.binId)
  // This bin goes first in the "Kept in" list, then every other bin sorted by code.
  const here = bins.find((b) => b.id === item.binId)
  const others = bins.filter((b) => b.id !== item.binId).sort(sortByCode)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    // Quantity is cleaned up: blank or junk becomes 1, never below 1.
    onSave({ ...item, name: name.trim(), qty: Math.max(1, parseInt(qty, 10) || 1), note: note.trim(), binId })
  }

  return (
    <form onSubmit={submit} className="form">
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" />
      </label>
      <div className="field-row">
        <label className="field narrow">
          <span>Quantity</span>
          <input type="number" min={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        </label>
        <label className="field">
          <span>Note <small>optional</small></span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Size, color, condition" autoComplete="off" />
        </label>
      </div>
      <label className="field">
        <span>Kept in</span>
        <select value={binId} onChange={(e) => setBinId(e.target.value)}>
          {here && <option value={here.id}>{here.code} {here.name} (here)</option>}
          {others.map((b) => <option key={b.id} value={b.id}>{b.code} {b.name}</option>)}
        </select>
      </label>
      <div className="actions">
        <button type="button" className="btn danger push-left" onClick={onDelete}>Delete</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn primary">Save</button>
      </div>
    </form>
  )
}
