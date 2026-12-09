// In-app replacements for alert/confirm/prompt (which sandboxed previews block,
// and which look out of place on Android anyway). Promise-based.
import { useEffect, useRef, useState } from 'react'

let push = null
const queue = []

function open(opts) {
  return new Promise((resolve) => {
    const d = { ...opts, resolve }
    if (push) push(d)
    else queue.push(d)
  })
}

/** Resolves true/false. */
export const ask = (message, { title, ok = 'OK', danger = false } = {}) =>
  open({ kind: 'confirm', title, message, ok, danger })

/** Resolves the entered string, or null if cancelled. */
export const promptText = (title, initial = '', { ok = 'Save', placeholder = '' } = {}) =>
  open({ kind: 'prompt', title, initial, ok, placeholder })

/** Resolves when dismissed. */
export const notify = (message, { title } = {}) =>
  open({ kind: 'alert', title, message, ok: 'OK' })

/** Shows text with a Copy button (export fallback where downloads are blocked). */
export const showText = (title, text, hint) =>
  open({ kind: 'text', title, text, hint, ok: 'Done' })

/** Returns true if a dialog was open and got closed (for the back button). */
export let closeDialog = () => false

export function DialogHost() {
  const [d, setD] = useState(null)
  const [val, setVal] = useState('')
  const [copied, setCopied] = useState(false)
  const inputRef = useRef()

  useEffect(() => {
    push = (next) => setD((cur) => (cur ? (queue.push(next), cur) : next))
    if (queue.length) setD(queue.shift())
    return () => { push = null }
  }, [])

  useEffect(() => {
    if (!d) return
    setVal(d.initial ?? '')
    setCopied(false)
    if (d.kind === 'prompt') setTimeout(() => inputRef.current?.select(), 50)
  }, [d])

  const finish = (result) => {
    d.resolve(result)
    setD(queue.length ? queue.shift() : null)
  }

  closeDialog = () => {
    if (!d) return false
    finish(d.kind === 'confirm' ? false : d.kind === 'prompt' ? null : undefined)
    return true
  }

  if (!d) return null
  const cancel = () => closeDialog()
  const confirm = () => finish(d.kind === 'confirm' ? true : d.kind === 'prompt' ? val : undefined)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(d.text)
      setCopied(true)
    } catch {
      inputRef.current?.select()
    }
  }

  return (
    <div className="backdrop center" onClick={cancel}>
      <form
        className="dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); confirm() }}
      >
        {d.title && <h2>{d.title}</h2>}
        {d.message && <p>{d.message}</p>}
        {d.kind === 'prompt' && (
          <input ref={inputRef} className="search" value={val} placeholder={d.placeholder}
            onChange={(e) => setVal(e.target.value)} />
        )}
        {d.kind === 'text' && (
          <>
            {d.hint && <p className="muted small">{d.hint}</p>}
            <textarea ref={inputRef} className="dump" readOnly value={d.text} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn wide" onClick={copy}>{copied ? 'Copied ✓' : 'Copy to clipboard'}</button>
          </>
        )}
        <div className="dialog-actions">
          {(d.kind === 'confirm' || d.kind === 'prompt') && (
            <button type="button" className="btn" onClick={cancel}>Cancel</button>
          )}
          <button type="submit" className={'btn ' + (d.danger ? 'danger-fill' : 'primary')}
            disabled={d.kind === 'prompt' && !val.trim()}>{d.ok}</button>
        </div>
      </form>
    </div>
  )
}
