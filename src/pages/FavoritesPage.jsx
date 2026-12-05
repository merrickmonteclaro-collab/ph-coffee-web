import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { API_URL } from '../utils/config'
import { getToken, authFetch } from '../utils/auth'
import styles from './FavoritesPage.module.css'

// Inserts Cloudinary transformation params into an upload URL so the CDN
// serves an already-resized, compressed image instead of the original.
function getOptimizedImageUrl(url, width, height) {
  if (!url || !url.includes('/upload/')) return url
  const transform = `w_${width},h_${height},c_fill,g_auto,q_auto:good,f_auto`
  return url.replace('/upload/', `/upload/${transform}/`)
}
const DPR = Math.min(window.devicePixelRatio || 1, 3)

// Last list seen this session for each endpoint (tagged with the token, so one
// account's list is never shown to another). Lets a revisit paint instantly
// while the fresh list loads in the background.
const listCache = {}

// Loads one of the user's lists. Only fetches while `enabled` is true, so the
// notes list isn't requested until the "My notes" tab is opened.
function useUserList(path, enabled) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0) // bump to retry after a failure

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const token = getToken()
    const cached = listCache[path]

    if (cached && cached.token === token) {
      setItems(cached.items)
      setLoading(false)
    } else {
      setItems([])
      setLoading(true)
    }

    authFetch(`${API_URL}${path}`)
      // A failed request (expired login, server error) must not be treated as
      // an empty list, or it would show nothing and cache it.
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
      .then(data => {
        const list = Array.isArray(data) ? data : []
        listCache[path] = { token, items: list }
        if (!cancelled) {
          setItems(list)
          setLoadError(false)
          setLoading(false)
        }
      })
      .catch(() => { if (!cancelled) { setLoadError(true); setLoading(false) } })

    return () => { cancelled = true }
  }, [path, enabled, reloadKey])

  const retry = () => { setLoading(true); setLoadError(false); setReloadKey(k => k + 1) }
  return { items, loading, loadError, retry }
}

function ShopThumb({ url }) {
  return url && url !== 'string' ? (
    <img
      src={getOptimizedImageUrl(url, Math.round(56 * DPR), Math.round(56 * DPR))}
      alt=""
      className={styles.cardImg}
      loading="lazy"
    />
  ) : (
    <div className={styles.cardImgPlaceholder} />
  )
}

export default function FavoritesPage() {
  const isLoggedIn = !!getToken()
  // The tab lives in the URL (?tab=notes) so Back from a shop returns to it.
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'notes' ? 'notes' : 'favorites'
  const showTab = t => setParams(t === 'notes' ? { tab: 'notes' } : {}, { replace: true })

  const favs = useUserList('/shops/favorites', isLoggedIn && tab === 'favorites')
  const notes = useUserList('/notes/my-shops', isLoggedIn && tab === 'notes')
  const current = tab === 'notes' ? notes : favs

  if (!isLoggedIn) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>Favorites</div>
        <div className={styles.empty}>
          Log in to save shops and write notes.
          <Link to="/auth" className={styles.loginLink}>Log In</Link>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>Favorites</div>

      <div className={styles.tabs} role="tablist">
        <button
          type="button" role="tab" aria-selected={tab === 'favorites'}
          className={`${styles.tab} ${tab === 'favorites' ? styles.tabActive : ''}`}
          onClick={() => showTab('favorites')}
        >
          Favorites
        </button>
        <button
          type="button" role="tab" aria-selected={tab === 'notes'}
          className={`${styles.tab} ${tab === 'notes' ? styles.tabActive : ''}`}
          onClick={() => showTab('notes')}
        >
          My notes
        </button>
      </div>

      <div className={styles.list}>
        {current.loading ? (
          <div className={styles.empty}>{tab === 'notes' ? 'Loading notes...' : 'Loading favorites...'}</div>
        ) : current.loadError && current.items.length === 0 ? (
          <div className={styles.empty}>
            {tab === 'notes' ? 'Couldn’t load your notes.' : 'Couldn’t load your favorites.'}
            <button type="button" className={styles.retryBtn} onClick={current.retry}>
              Try again
            </button>
          </div>
        ) : current.items.length === 0 ? (
          <div className={styles.empty}>
            {tab === 'notes'
              ? 'No notes yet. Open a shop and write a note to see it here.'
              : 'No favorites yet. Open a shop and tap “Add to Favorites” to save it here.'}
          </div>
        ) : tab === 'notes' ? (
          // Already sorted by the server: most recently written or edited first.
          notes.items.map(n => (
            <Link to={'/shop/' + n.shop.id} key={n.note_id} className={styles.card}>
              <ShopThumb url={n.shop.photo_url} />
              <div className={styles.cardBody}>
                <div className={styles.cardName}>{n.shop.name}</div>
                <div className={styles.cardLocation}>{n.shop.city} · {n.shop.region}</div>
                <div className={styles.cardNote}>{n.note_content}</div>
              </div>
            </Link>
          ))
        ) : (
          favs.items.map(shop => (
            <Link to={'/shop/' + shop.id} key={shop.id} className={styles.card}>
              <ShopThumb url={shop.photo_url} />
              <div className={styles.cardBody}>
                <div className={styles.cardName}>{shop.name}</div>
                <div className={styles.cardLocation}>{shop.city} · {shop.region}</div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
