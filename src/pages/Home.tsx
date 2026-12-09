/*
 * Home ( / ): the first screen.
 *   No bins yet  -> <Empty>: Add a bin, Print labels, Scan, or try sample bins.
 *   Has bins     -> title, stats, search box, one reminder card, bins grouped by place.
 *   Typing in search swaps the list for <Results>.
 * Also holds: the menu (DataSheet), the New bin sheet, the Email us footer, the orange Scan button.
 *
 * Where to change things:
 *   Home words and buttons: Empty() near the bottom.
 *   What search looks through: Results() (binHits and itemHits).
 *   How bins are grouped and ordered: `groups` below.
 */
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Logo, LogoMark } from '../components/Logo'
import { Highlight } from '../components/Highlight'
import { Sheet } from '../components/Sheet'
import { Qr } from '../components/Qr'
import { binUrl } from '../lib/codes'
import { BinForm } from '../components/BinForm'
import { DataSheet } from '../components/DataSheet'
import { HomeNudge } from '../components/HomeNudge'
import { ContactFooter, GetAppCard } from '../components/Contact'
import { clearSample, createBin, isSample, loadSample, nextCode, sortByCode, useStore } from '../lib/store'
import type { Bin, Item } from '../lib/types'

// "1 spot" / "3 spots".
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const NO_LOC = 'No location'

export function Home() {
  const { ready, bins, items, error } = useStore()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [dataOpen, setDataOpen] = useState(false)
  const navigate = useNavigate()

  // Items grouped by the bin they're in, oldest first, for the gray "peek" line under each bin.
  // useMemo = only redo this work when items change, not on every keystroke.
  const byBin = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const i of [...items].sort((a, b) => a.createdAt - b.createdAt)) {
      const list = m.get(i.binId) ?? []
      list.push(i)
      m.set(i.binId, list)
    }
    return m
  }, [items])

  // Bins grouped by place (Garage, Attic...), A to Z, with "No location" always last.
  const groups = useMemo(() => {
    const m = new Map<string, Bin[]>()
    for (const b of [...bins].sort(sortByCode)) {
      const loc = b.location.trim() || NO_LOC
      m.set(loc, [...(m.get(loc) ?? []), b])
    }
    return [...m.entries()].sort(([a], [b]) => (a === NO_LOC ? 1 : b === NO_LOC ? -1 : a.localeCompare(b)))
  }, [bins])

  // New bin saved. Print label button -> labels page with this bin picked. Otherwise open the bin to add items.
  async function create(input: Parameters<typeof createBin>[0], then?: 'print') {
    const bin = await createBin(input)
    setAdding(false)
    if (then === 'print') navigate(`/labels?bins=${bin.id}`)
    else navigate(`/b/${bin.code}`, { state: { scanned: true, created: true } })
  }

  const term = q.trim()

  return (
    <div className="page home">
      <header className="home-top">
        <Logo />
        <div className="top-actions">
          {bins.length > 0 && <Link to="/labels" className="icon-btn" aria-label="Print labels"><Icon name="print" /></Link>}
          <button className="icon-btn" aria-label="Your data: backup, restore, install, appearance" onClick={() => setDataOpen(true)}><Icon name="menu" /></button>
        </div>
      </header>

      {error && <p className="banner warn">{error}</p>}

      {ready && bins.length === 0 ? (
        <Empty onAdd={() => setAdding(true)} />
      ) : (
        <>
          <h1 className="page-title">All storage</h1>
          <p className="subtitle">{plural(bins.length, 'spot')} · {plural(items.length, 'item')} · {plural(groups.length, 'place')}</p>
          <label className="search">
            <Icon name="search" size={18} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Where did I put the..." aria-label="Search everything" autoComplete="off" />
            {q && <button type="button" className="clear" aria-label="Clear search" onClick={() => setQ('')}><Icon name="close" size={16} /></button>}
          </label>

          {/* Sample bins show a Clear samples bar instead of the reminder card. */}
          {!term && (bins.some(isSample) ? (
            <div className="sample-note">
              <span>These are sample bins.</span>
              <button className="btn small-btn" onClick={() => clearSample()}>Clear samples</button>
            </div>
          ) : <HomeNudge />)}
          {term ? (
            <Results q={term} bins={bins} items={items} />
          ) : (
            <>
              {groups.map(([loc, list]) => (
                <section key={loc} className="group">
                  <div className="group-head"><h2>{loc}</h2><span>{list.length}</span></div>
                  <div className="list">
                    {list.map((b) => <BinRow key={b.id} bin={b} items={byBin.get(b.id) ?? []} />)}
                  </div>
                </section>
              ))}
              <button className="add-row" onClick={() => setAdding(true)}><Icon name="plus" size={18} />Add a bin</button>
            </>
          )}
        </>
      )}

      {ready && !term && bins.length > 0 && <GetAppCard />}
      {ready && !term && <ContactFooter />}

      {bins.length > 0 && <Link to="/scan" className="fab"><Icon name="scan" />Scan to add</Link>}

      {dataOpen && <DataSheet onClose={() => setDataOpen(false)} />}
      {adding && (
        <Sheet title="New bin" onClose={() => setAdding(false)}>
          <NewCode code={nextCode()} />
          <BinForm id="new-bin" submitLabel="Create and add items" onSubmit={create} onCancel={() => setAdding(false)} />
        </Sheet>
      )}
    </div>
  )
}

// One row in the list. state.from = 'list' tells the bin page it was opened by tapping, not scanning (so no add box).
function BinRow({ bin, items }: { bin: Bin; items: Item[] }) {
  return (
    <Link to={`/b/${bin.code}`} state={{ from: 'list' }} className="row">
      <span className="dot" style={{ background: bin.color }} />
      <span className="row-main">
        <b>{bin.name}</b>
        <small>{items.slice(0, 4).map((i) => i.name).join(', ') || 'Empty for now'}</small>
      </span>
      <span className="code">{bin.code}</span>
    </Link>
  )
}

/** Search. Plain "contains" match, ignoring capital letters. Items first, then bins. */
function Results({ q, bins, items }: { q: string; bins: Bin[]; items: Item[] }) {
  const s = q.toLowerCase()
  const has = (v: string) => v.toLowerCase().includes(s)
  const byId = new Map(bins.map((b) => [b.id, b]))
  const binHits = bins.filter((b) => [b.name, b.code, b.location, b.notes, b.type].some(has)).sort(sortByCode)
  // Skip items whose bin is gone (shouldn't happen, but keeps a crash away).
  const itemHits = items.filter((i) => has(i.name) || has(i.note)).filter((i) => byId.has(i.binId))
  const total = binHits.length + itemHits.length

  if (!total)
    return (
      <div className="empty small">
        <h2>Nothing matches "{q}"</h2>
        <p>Try a shorter word, or check the bin it might be in.</p>
      </div>
    )

  return (
    <section className="group">
      <div className="group-head"><h2>{`${total} ${total === 1 ? 'match' : 'matches'}`}</h2></div>
      <div className="list">
        {itemHits.map((i) => {
          const b = byId.get(i.binId)!
          return (
            <Link key={i.id} to={`/b/${b.code}`} state={{ from: 'list' }} className="row">
              <span className="dot" style={{ background: b.color }} />
              <span className="row-main">
                <b><Highlight text={i.name} q={q} />{i.qty > 1 && <span className="qty-tag"> ×{i.qty}</span>}</b>
                <small>{i.note ? <><Highlight text={i.note} q={q} /> · </> : null}In {b.name}{b.location ? `, ${b.location}` : ''}</small>
              </span>
              <span className="code">{b.code}</span>
            </Link>
          )
        })}
        {binHits.map((b) => (
          <Link key={b.id} to={`/b/${b.code}`} state={{ from: 'list' }} className="row">
            <span className="dot" style={{ background: b.color }} />
            <span className="row-main">
              <b><Highlight text={b.name} q={q} /></b>
              <small>{b.type} in <Highlight text={b.location || 'no location'} q={q} /></small>
            </span>
            <span className="code"><Highlight text={b.code} q={q} /></span>
          </Link>
        ))}
      </div>
    </section>
  )
}

// The welcome screen when there are no bins.
function Empty({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="empty">
      <LogoMark />
      <h1>Label it once.<br />Find it forever.</h1>
      <p>Print a sheet of labels and stick them on your bins. Scan one to name it and list what's inside. Later, scan it again or just search.</p>
      <div className="stack">
        <button className="btn primary big" onClick={onAdd}><Icon name="plus" />Add a bin</button>
        <Link to="/labels" className="btn big"><Icon name="print" />Print your labels</Link>
        <Link to="/scan" className="btn big"><Icon name="scan" />I have labels, scan one</Link>
        <button className="text-btn center" onClick={() => loadSample()}>Try it with sample bins</button>
      </div>
    </div>
  )
}

// Top of the New bin sheet: the code this bin will get and its QR.
// The Print label button lives outside the form, so form="new-bin" links it to BinForm.
function NewCode({ code }: { code: string }) {
  return (
    <div className="new-code">
      <div className="qr-tile"><Qr text={binUrl(code)} label={`QR label for ${code}`} /></div>
      <div className="new-code-body">
        <span className="chip">{code}</span>
        <p className="muted small">Its label is ready.</p>
      </div>
      <button form="new-bin" name="then" value="print" className="btn small-btn"><Icon name="print" size={18} />Print label</button>
    </div>
  )
}
