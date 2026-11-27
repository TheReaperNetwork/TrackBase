import { useCallback, useEffect, useState } from 'react'
import {
  addEntry,
  deleteEntry,
  fetchCollection,
  isJsonBinConfigured,
} from './jsonbin'
import './App.css'

const EMPTY_COLLECTION = { maps: [], profiles: [] }
const MAX_CODE_LENGTH = 5000
const MAX_NAME_LENGTH = 80
const MAX_SUBMITTER_LENGTH = 80

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function EntryCard({ entry, type, onDelete, onCopy, busyId }) {
  const isMap = type === 'maps'
  return (
    <article className="entry-card">
      <div className="entry-heading">
        <div>
          <span className="entry-type">{isMap ? 'Map' : 'Profile'}</span>
          <h3>{entry.name || 'Untitled'}</h3>
        </div>
        <span className="entry-date">
          {entry.dateAdded ? new Date(entry.dateAdded).toLocaleDateString() : 'Recently added'}
        </span>
      </div>
      <div className="code-box">
        <code title={entry.code}>{entry.code || ''}</code>
      </div>
      <div className="entry-footer">
        <span>Shared by <strong>{entry.submitter || 'Anonymous'}</strong></span>
        <div className="entry-actions">
          <button className="button secondary small" type="button" onClick={() => onCopy(entry.code)}>
            Copy code
          </button>
          <button
            className="button danger small"
            type="button"
            disabled={busyId === entry.id}
            onClick={() => onDelete(entry)}
          >
            {busyId === entry.id ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </article>
  )
}

function EntryModal({ type, onClose, onSubmit, saving }) {
  const isMap = type === 'maps'
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [submitter, setSubmitter] = useState('')
  const [formError, setFormError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const cleanName = name.trim()
    const cleanCode = code.trim()
    const cleanSubmitter = submitter.trim()

    if (!cleanName || !cleanCode) {
      setFormError(`Both ${isMap ? 'map' : 'profile'} name and code are required.`)
      return
    }
    if (cleanCode.length > MAX_CODE_LENGTH) {
      setFormError(`Code must be ${MAX_CODE_LENGTH.toLocaleString()} characters or fewer.`)
      return
    }

    setFormError('')
    onSubmit({
      id: makeId(),
      name: cleanName.slice(0, MAX_NAME_LENGTH),
      code: cleanCode,
      submitter: (cleanSubmitter || 'Anonymous').slice(0, MAX_SUBMITTER_LENGTH),
      dateAdded: new Date().toISOString(),
    })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="entry-modal-title">
        <div className="modal-header">
          <div>
            <span className="eyebrow">New submission</span>
            <h2 id="entry-modal-title">Add {isMap ? 'a map' : 'a profile'}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <label>
            {isMap ? 'Map' : 'Profile'} name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME_LENGTH} placeholder="Enter a name" autoFocus />
          </label>
          <label>
            {isMap ? 'Map' : 'Profile'} code
            <textarea value={code} onChange={(event) => setCode(event.target.value)} maxLength={MAX_CODE_LENGTH} placeholder="Paste the code here" rows={5} />
            <span className="field-count">{code.length.toLocaleString()} / {MAX_CODE_LENGTH.toLocaleString()}</span>
          </label>
          <label>
            Your name <span className="optional">(optional)</span>
            <input value={submitter} onChange={(event) => setSubmitter(event.target.value)} maxLength={MAX_SUBMITTER_LENGTH} placeholder="Anonymous" />
          </label>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="modal-actions">
            <button className="button secondary" type="button" onClick={onClose}>Cancel</button>
            <button className="button primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : `Add ${isMap ? 'map' : 'profile'}`}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function ConfirmDeleteModal({ entry, type, deleting, onCancel, onConfirm }) {
  const label = type === 'maps' ? 'map' : 'profile'
  const [deleteCode, setDeleteCode] = useState('')
  const [codeError, setCodeError] = useState('')

  function handleConfirm(event) {
    event.preventDefault()
    if (deleteCode !== '8967') {
      setCodeError('Incorrect code. This entry was not deleted.')
      return
    }
    setCodeError('')
    onConfirm()
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !deleting) onCancel()
      }}
    >
      <section className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-modal-title" aria-describedby="delete-modal-description">
        <div className="confirm-icon" aria-hidden="true">!</div>
        <span className="eyebrow">Confirm deletion</span>
        <h2 id="delete-modal-title">Delete this {label}?</h2>
        <p id="delete-modal-description">
          <strong>{entry.name || 'Untitled'}</strong> will be permanently removed from the shared collection.
        </p>
        <form onSubmit={handleConfirm}>
          <label>
            Deletion code
            <input
              type="password"
              inputMode="numeric"
              value={deleteCode}
              onChange={(event) => setDeleteCode(event.target.value)}
              placeholder="Enter deletion code"
              autoComplete="off"
              maxLength={4}
              pattern="[0-9]{4}"
            />
          </label>
          {codeError && <p className="form-error" role="alert">{codeError}</p>}
          <div className="modal-actions">
            <button className="button secondary" type="button" onClick={onCancel} disabled={deleting}>Cancel</button>
            <button className="button delete-confirm" type="submit" disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function App() {
  const [activeTab, setActiveTab] = useState('maps')
  const [collection, setCollection] = useState(EMPTY_COLLECTION)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(() => isJsonBinConfigured())
  const [error, setError] = useState(() => isJsonBinConfigured() ? '' : 'JSONBin is not configured yet. Add the required Vite environment variables.')
  const [toast, setToast] = useState('')
  const [modalType, setModalType] = useState(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)

  const showToast = useCallback((message) => {
    setToast(message)
  }, [])

  const loadCollection = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const latest = await fetchCollection()
      setCollection(latest)
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isJsonBinConfigured()) return undefined
    const timeout = globalThis.setTimeout(() => loadCollection(), 0)
    return () => globalThis.clearTimeout(timeout)
  }, [loadCollection])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = globalThis.setTimeout(() => setToast(''), 3200)
    return () => globalThis.clearTimeout(timeout)
  }, [toast])

  async function handleSubmit(entry) {
    setSaving(true)
    setError('')
    try {
      const updated = await addEntry(collection, modalType, entry)
      setCollection(updated)
      setModalType(null)
      showToast(`${activeTab === 'maps' ? 'Map' : 'Profile'} added successfully`)
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(entry) {
    setPendingDelete(entry)
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    const entry = pendingDelete
    setBusyId(entry.id)
    setError('')
    try {
      const updated = await deleteEntry(collection, activeTab, entry.id)
      setCollection(updated)
      showToast(`${activeTab === 'maps' ? 'Map' : 'Profile'} deleted successfully`)
    } catch (deleteError) {
      setError(deleteError.message)
    } finally {
      setBusyId(null)
      setPendingDelete(null)
    }
  }

  async function handleCopy(code) {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      showToast('Code copied to clipboard')
    } catch {
      setError('Could not copy the code. Please copy it manually.')
    }
  }

  const entries = collection[activeTab] || []
  const query = search.trim().toLowerCase()
  const filteredEntries = entries.filter((entry) => {
    if (!query) return true
    return [entry.name, entry.code, entry.submitter]
      .some((value) => typeof value === 'string' && value.toLowerCase().includes(query))
  })

  return (
    <main className="polytrack-app">
      <header className="topbar">
        <div className="brand-mark">P</div>
        <div>
          <p className="brand-name">TRACKBASE</p>
          <p className="brand-subtitle">Community Codes</p>
        </div>
      </header>

      <section className="content">
        <div className="title-row">
          <div>
            <span className="eyebrow">Shared collection</span>
            <h1>Track library</h1>
          </div>
          <button
            className="button primary"
            type="button"
            onClick={() => setModalType(activeTab)}
            disabled={!isJsonBinConfigured()}
          >
            + Add {activeTab === 'maps' ? 'map' : 'profile'}
          </button>
        </div>

        {error && (
          <div className="alert" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => loadCollection()} aria-label="Dismiss and retry">Retry</button>
          </div>
        )}

        <div className="controls">
          <div className="tabs" role="tablist" aria-label="Collection type">
            <button className={activeTab === 'maps' ? 'active' : ''} type="button" role="tab" aria-selected={activeTab === 'maps'} onClick={() => setActiveTab('maps')}>
              Maps <span>{collection.maps?.length || 0}</span>
            </button>
            <button className={activeTab === 'profiles' ? 'active' : ''} type="button" role="tab" aria-selected={activeTab === 'profiles'} onClick={() => setActiveTab('profiles')}>
              Profiles <span>{collection.profiles?.length || 0}</span>
            </button>
          </div>
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${activeTab}…`} />
          </label>
        </div>

        {loading ? (
          <div className="loading-state"><span className="spinner" /> Loading collection…</div>
        ) : filteredEntries.length > 0 ? (
          <div className="entry-grid">
            {filteredEntries.map((entry) => (
              <EntryCard key={entry.id || entry.code} entry={entry} type={activeTab} onDelete={handleDelete} onCopy={handleCopy} busyId={busyId} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">{activeTab === 'maps' ? '▦' : '◉'}</div>
            <h2>{query ? 'No matches found' : `No ${activeTab} yet`}</h2>
            <p>{query ? 'Try a different name, submitter or code.' : 'Be the first person to share one.'}</p>
            {!query && isJsonBinConfigured() && (
              <button className="button primary" type="button" onClick={() => setModalType(activeTab)}>Add {activeTab === 'maps' ? 'a map' : 'a profile'}</button>
            )}
          </div>
        )}
      </section>

      {modalType && <EntryModal type={modalType} onClose={() => !saving && setModalType(null)} onSubmit={handleSubmit} saving={saving} />}
      {pendingDelete && (
        <ConfirmDeleteModal
          entry={pendingDelete}
          type={activeTab}
          deleting={Boolean(busyId)}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
      {toast && <div className="toast" role="status">✓ {toast}</div>}
    </main>
  )
}

export default App
