import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_URL } from '../utils/config'
import { getToken, authFetch } from '../utils/auth'
import styles from './ShopNote.module.css'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

async function errorMessage(res, fallback) {
  try {
    const data = await res.json()
    return typeof data.detail === 'string' ? data.detail : fallback
  } catch {
    return fallback
  }
}

// The user's private note for one shop. Drop it on the shop page:
//   <ShopNote shopId={shop.id} />
// Buttons only change after the server confirms, so the screen never shows a
// note that wasn't actually saved.
export default function ShopNote({ shopId }) {
  const isLoggedIn = !!getToken()
  const [note, setNote] = useState(null) // saved note ({ id, content }) or null
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setNote(null)
    setText('')
    setError('')
    if (!isLoggedIn) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    authFetch(`${API_URL}/notes/shop/${shopId}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
      .then(data => {
        if (cancelled) return
        setNote(data) // null when this shop has no note yet
        setText(data ? data.content : '')
        setLoading(false)
      })
      .catch(() => { if (!cancelled) { setLoadError(true); setLoading(false) } })
    return () => { cancelled = true }
  }, [shopId, isLoggedIn, reloadKey])

  async function save() {
    const content = text.trim()
    if (!content || busy) return
    setBusy(true)
    setError('')
    try {
      const res = note
        ? await authFetch(`${API_URL}/notes/${note.id}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ content }) })
        : await authFetch(`${API_URL}/notes/${shopId}`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ content }) })
      if (!res.ok) throw new Error(await errorMessage(res, 'Couldn’t save your note. Please try again.'))
      const saved = await res.json()
      setNote({ id: saved.id, content: saved.content })
      setText(saved.content)
    } catch (e) {
      setError(e.message || 'Couldn’t save your note. Please try again.')
    }
    setBusy(false)
  }

  async function remove() {
    if (!note || busy) return
    if (!window.confirm('Delete this note?')) return
    setBusy(true)
    setError('')
    try {
      const res = await authFetch(`${API_URL}/notes/${note.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(await errorMessage(res, 'Couldn’t delete your note. Please try again.'))
      setNote(null)
      setText('')
    } catch (e) {
      setError(e.message || 'Couldn’t delete your note. Please try again.')
    }
    setBusy(false)
  }

  const dirty = text.trim() !== (note ? note.content.trim() : '')

  return (
    <section className={styles.wrap}>
      <h2 className={styles.title}>My note</h2>

      {!isLoggedIn ? (
        <div className={styles.hint}>
          <Link to="/auth" className={styles.link}>Log in</Link> to write a private note about this shop.
        </div>
      ) : loading ? (
        <div className={styles.hint}>Loading note...</div>
      ) : loadError ? (
        <div className={styles.hint}>
          Couldn’t load your note.{' '}
          <button type="button" className={styles.link} onClick={() => setReloadKey(k => k + 1)}>Try again</button>
        </div>
      ) : (
        <>
          <textarea
            className={styles.input}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="What did you order? Would you go back?"
            maxLength={2000}
            rows={5}
            disabled={busy}
          />
          <div className={styles.hint}>Only you can see this.</div>
          {error && <div className={styles.error} role="alert">{error}</div>}
          <div className={styles.actions}>
            <button type="button" className={styles.save} onClick={save} disabled={busy || !dirty || !text.trim()}>
              {busy ? 'Saving...' : note ? 'Save changes' : 'Save note'}
            </button>
            {note && (
              <button type="button" className={styles.delete} onClick={remove} disabled={busy}>
                Delete
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
