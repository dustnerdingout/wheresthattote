// Used in search results on Home. Builds React pieces, never raw HTML, so user text can't inject code.
import type { ReactNode } from "react"

/** Wraps every case-insensitive match of q in <mark>. Text stays text. */
export function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>
  const out: ReactNode[] = []
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  let i = 0
  let k = 0
  while (i < text.length) {
    const j = lower.indexOf(needle, i)
    if (j < 0) break
    if (j > i) out.push(text.slice(i, j))
    out.push(<mark key={k++}>{text.slice(j, j + needle.length)}</mark>)
    i = j + needle.length
  }
  out.push(text.slice(i))
  return <>{out}</>
}
