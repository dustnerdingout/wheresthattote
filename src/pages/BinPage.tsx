/*
 * BinPage ( /b/WT-004 ): one bin. This is what people see after scanning a label,
 * so it has to load fast and work on a phone.
 *
 * Three possible screens:
 *   Bad code (not like WT-004)  -> "That's not one of our labels"
 *   Code with no bin yet        -> <NewFromLabel>, the blank label flow: name it, then add items
 *   A real bin                  -> the bin with its QR, items, + and - buttons, and the ... menu
 *
 * Scan first rule: the add box only shows after a scan (or right after creating the bin).
 * Tapping a bin in the Home list passes state.from = 'list', which hides it.
 *
 * If this breaks:
 *   "Opening your storage..." forever: the database never loaded. See lib/store.ts and lib/db.ts.
 *   Scanned label opens New label for an existing bin: compare codes; normalizeCode() in lib/codes.ts.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Qr } from '../components/Qr'
import { Sheet } from '../components/Sheet'
import { BinForm } from '../components/BinForm'
import { ItemForm } from '../components/ItemForm'
import { useToast } from '../components/Toast'
import { binUrl, normalizeCode } from '../lib/codes'
import {
  addItem, createBin, deleteBin, deleteItem, itemsIn, restoreBin, restoreItem, updateBin, updateItem, useStore,
} from '../lib/store'
import type { Item } from '../lib/types'

// Extra info passed along when another screen opens this one (not part of the web address).
type NavState = { from?: 'list'; scanned?: boolean; created?: boolean } | null

export function BinPage() {
  const params = useParams()
  const code = normalizeCode(params.code ?? '')
  const { ready, bins, items } = useStore()
  const bin = bins.find((b) => b.code === code)
  const nav = useLocation().state as NavState
  const navigate = useNavigate()
  const toast = useToast()

  // Opened from the in-app list means no scan happened. Anything else (in-app
  // scanner, phone camera opening the label URL, just created) counts as a scan.
  const canAdd = nav?.from !== 'list'

  const binItems = useMemo(() => (bin ? itemsIn(items, bin.id) : []), [items, bin])
  // Total count with quantities, e.g. 3 items but 12 pieces.
  const pieces = binItems.reduce((s, i) => s + i.qty, 0)

  // Which popup is open: the ... menu, Edit bin, or Edit item.
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editItem, setEditItem] = useState<Item | null>(null)

  if (!ready) return <div className="page"><p className="muted">Opening your storage...</p></div>

  if (!code)
    return (
      <div className="page">
        <BackLink />
        <div className="empty small"><h2>That's not one of our labels</h2><p>Codes look like WT-004.</p></div>
      </div>
    )

  if (!bin) return <NewFromLabel code={code} />

  // deleteBin returns a copy of the bin and its items, so Undo can put them all back.
  async function onDelete() {
    setMenu(false)
    const snap = await deleteBin(bin!.id)
    navigate('/', { replace: true })
    if (snap) toast(`Deleted ${snap.bin.name}`, () => restoreBin(snap))
  }

  async function onSaveItem(next: Item) {
    const moved = next.binId !== editItem!.binId
    setEditItem(null)
    await updateItem(next)
    if (moved) toast(`Moved to ${bins.find((b) => b.id === next.binId)?.name ?? 'another bin'}`)
  }

  async function onDeleteItem() {
    const it = editItem!
    setEditItem(null)
    const old = await deleteItem(it.id)
    if (old) toast(`Removed ${old.name}`, () => restoreItem(old))
  }

  // The + and - buttons. Going below 1 opens Edit item instead, where Delete lives.
  function step(it: Item, d: number) {
    if (it.qty + d < 1) return setEditItem(it)
    updateItem({ ...it, qty: it.qty + d })
  }

  return (
    <div className="page bin">
      <div className="topbar">
        <BackLink />
        <button className="icon-btn" aria-label="Bin options" onClick={() => setMenu(true)}><Icon name="more" /></button>
      </div>

      <div className="bin-head">
        <div className="bin-title">
          <span className="chip">{bin.code}</span>
          <h1>{bin.name}</h1>
          <span className="muted">{bin.type}{bin.location ? ` · ${bin.location}` : ''}</span>
        </div>
        <div className="qr-tile"><Qr text={binUrl(bin.code)} label={`QR label for ${bin.code}`} /></div>
      </div>

      {bin.notes && <p className="notes">{bin.notes}</p>}

      {canAdd ? (
        <>
          <p className="scanned"><Icon name="check" size={16} />{nav?.created ? 'Bin created. Add what’s inside.' : 'Scanned. Add as many items as you like.'}</p>
          <AddItem key={bin.id} binId={bin.id} />
        </>
      ) : (
        <Link to="/scan" className="add-row boxed"><Icon name="scan" size={18} />Scan this label to add items</Link>
      )}

      <div className="group-head">
        <h2>{binItems.length} {binItems.length === 1 ? 'item' : 'items'}</h2>
        {pieces > binItems.length && <span>{pieces} pieces total</span>}
      </div>
      <ul className="list items">
        {binItems.length === 0 && <li className="none">Nothing listed yet.</li>}
        {binItems.map((it) => (
          <li key={it.id}>
            <button className="item-name" onClick={() => setEditItem(it)}>
              {it.name}{it.note && <small>{it.note}</small>}
            </button>
            <div className="stepper">
              <button aria-label={`Fewer ${it.name}`} onClick={() => step(it, -1)}>−</button>
              <span>{it.qty}</span>
              <button aria-label={`More ${it.name}`} onClick={() => step(it, 1)}>+</button>
            </div>
          </li>
        ))}
      </ul>
      {binItems.length > 0 && <p className="hint">Tap an item to add a note or move it to another bin.</p>}

      {menu && (
        <Sheet title={bin.name} onClose={() => setMenu(false)}>
          <div className="stack">
            <button className="btn big wide" onClick={() => { setMenu(false); setEditing(true) }}>Edit details</button>
            <Link className="btn big wide" to={`/labels?bins=${bin.id}`}>Print this label</Link>
            <button className="btn big wide danger" onClick={onDelete}>Delete bin</button>
          </div>
        </Sheet>
      )}
      {editing && (
        <Sheet title="Edit bin" onClose={() => setEditing(false)}>
          <BinForm bin={bin} submitLabel="Save" onCancel={() => setEditing(false)}
            onSubmit={(input) => { updateBin({ ...bin, ...input }); setEditing(false) }} />
        </Sheet>
      )}
      {editItem && (
        <Sheet title="Edit item" onClose={() => setEditItem(null)}>
          <ItemForm item={editItem} onSave={onSaveItem} onDelete={onDeleteItem} onCancel={() => setEditItem(null)} />
        </Sheet>
      )}
    </div>
  )
}

function BackLink() {
  return <Link to="/" className="back"><Icon name="back" size={18} />All storage</Link>
}

// The fast add box. After each Add it clears and keeps focus so you can type the next item right away.
// key={bin.id} on it resets the box when you switch bins.
function AddItem({ binId }: { binId: string }) {
  const [name, setName] = useState('')
  const [qty, setQty] = useState('1')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { ref.current?.focus() }, [])

  function submit(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return ref.current?.focus()
    addItem(binId, n, parseInt(qty, 10) || 1)
    setName('')
    setQty('1')
    ref.current?.focus()
  }

  return (
    <form className="add" onSubmit={submit}>
      <input ref={ref} value={name} onChange={(e) => setName(e.target.value)} placeholder="Add an item" aria-label="Item name" maxLength={80} autoComplete="off" enterKeyHint="done" />
      <input type="number" min={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity" />
      <button className="btn primary small-btn">Add</button>
    </form>
  )
}

/** A scanned code with no bin yet: the blank label flow. */
function NewFromLabel({ code }: { code: string }) {
  const navigate = useNavigate()
  return (
    <div className="page">
      <BackLink />
      <div className="new-label">
        <span className="chip">{code}</span>
        <h1>New label</h1>
        <p className="muted">This label isn't set up yet. What's this bin?</p>
      </div>
      <BinForm submitLabel="Create and add items"
        onSubmit={async (input) => {
          await createBin(input, code)
          navigate(`/b/${code}`, { replace: true, state: { scanned: true, created: true } })
        }} />
    </div>
  )
}
