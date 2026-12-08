/*
 * Toast: the small message at the bottom ("Bin deleted  Undo").
 * Any screen calls `const toast = useToast()` then `toast('Saved')` or `toast('Deleted', undoFn)`.
 * It hides after 6 seconds. ToastProvider wraps the whole app in main.tsx; without it, toasts do nothing.
 * role="status" makes screen readers read it out.
 */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type ToastData = { id: number; msg: string; undo?: () => void }
const Ctx = createContext<(msg: string, undo?: () => void) => void>(() => {})

export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<ToastData | null>(null)
  const timer = useRef<number>(0)
  const show = useCallback((msg: string, undo?: () => void) => {
    clearTimeout(timer.current)
    setT({ id: Date.now(), msg, undo })
    timer.current = window.setTimeout(() => setT(null), 6000)
  }, [])
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {t && (
          <div className="toast" key={t.id}>
            <span>{t.msg}</span>
            {t.undo && (
              <button onClick={() => { t.undo!(); setT(null) }}>Undo</button>
            )}
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}
