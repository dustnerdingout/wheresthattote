// "Need supplies?" on the Labels page. The links and the affiliate tag come from lib/links.ts.
// rel="sponsored" tells search engines these are paid links. The disclosure only shows when a tag is set.
import { Icon } from './Icon'
import { hasAffiliate, supplies } from '../lib/links'

export function Supplies() {
  return (
    <section className="supplies">
      <div className="group-head"><h2>Need supplies?</h2></div>
      <div className="list">
        {supplies.map((s) => (
          <a key={s.title} className="row" href={s.url} target="_blank" rel="sponsored noopener noreferrer">
            <span className="row-main"><b>{s.title}</b><small>{s.note}</small></span>
            <span className="row-arrow"><Icon name="chevron" size={18} /></span>
          </a>
        ))}
      </div>
      {hasAffiliate && <p className="hint">As an Amazon Associate, Where's That Tote earns from qualifying purchases. It doesn't cost you anything extra.</p>}
    </section>
  )
}
