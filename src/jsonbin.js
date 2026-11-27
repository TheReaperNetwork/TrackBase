const BIN_ID = import.meta.env.VITE_JSONBIN_BIN_ID?.trim()
const ACCESS_KEY = import.meta.env.VITE_JSONBIN_ACCESS_KEY?.trim()

const JSONBIN_BASE_URL = 'https://api.jsonbin.io/v3'

export class JsonBinApiError extends Error {
  constructor(status, payload, fallback) {
    const serverMessage = payload?.message || payload?.error || payload?.msg
    const detail = typeof payload === 'string' ? payload : serverMessage
    super(detail ? `JSONBin HTTP ${status}: ${detail}` : `JSONBin HTTP ${status}: ${fallback}`)
    this.name = 'JsonBinApiError'
    this.status = status
    this.payload = payload
  }
}

export function isJsonBinConfigured() {
  return Boolean(BIN_ID && ACCESS_KEY)
}

function normalizeCollection(value) {
  const maps = Array.isArray(value?.maps) ? value.maps : []
  const profiles = Array.isArray(value?.profiles) ? value.profiles : []

  const announcement = value?.announcement && typeof value.announcement === 'object'
    ? value.announcement
    : null

  return {
    maps: maps.filter((entry) => entry && typeof entry === 'object'),
    profiles: profiles.filter((entry) => entry && typeof entry === 'object'),
    ...(announcement ? { announcement } : {}),
  }
}

function jsonBinError(status, payload) {
  const serverMessage = payload?.message || payload?.error || payload?.msg
  const detail = typeof payload === 'string' ? payload : serverMessage

  if (status === 401) {
    const fallback = 'Authentication failed. The Access Key is invalid or the Bin belongs to another account.'
    return new JsonBinApiError(status, payload, fallback)
  }
  if (status === 403) {
    const fallback = 'The Access Key lacks permission for this operation or Bin.'
    return new JsonBinApiError(status, payload, fallback)
  }
  if (status === 404) {
    return new JsonBinApiError(status, payload, 'The configured Bin ID could not be found.')
  }
  if (status === 429) {
    return new JsonBinApiError(status, payload, 'JSONBin is being rate-limited. Wait and try again.')
  }

  return new JsonBinApiError(status, payload, detail || 'Could not communicate with JSONBin.')
}

async function request(path, options = {}) {
  if (!BIN_ID) {
    throw new Error('VITE_JSONBIN_BIN_ID is missing. Add it to your environment variables.')
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(ACCESS_KEY ? { 'X-Access-Key': ACCESS_KEY } : {}),
    ...options.headers,
  }

  let response
  try {
    response = await fetch(`${JSONBIN_BASE_URL}${path}`, {
      ...options,
      cache: 'no-store',
      headers,
    })
  } catch (networkError) {
    throw new Error(`Network error contacting JSONBin: ${networkError.message}`, {
      cause: networkError,
    })
  }

  const rawText = await response.text()
  let payload = null

  if (rawText) {
    try {
      payload = JSON.parse(rawText)
    } catch {
      payload = rawText
    }
  }

  if (!response.ok) {
    throw jsonBinError(response.status, payload)
  }

  return payload
}

export async function fetchCollection() {
  if (!BIN_ID) {
    throw new Error('VITE_JSONBIN_BIN_ID is missing. Add it to your environment variables.')
  }

  const payload = await request(`/b/${BIN_ID}/latest`, { method: 'GET' })
  return normalizeCollection(payload?.record)
}

export async function saveCollection(collection) {
  if (!BIN_ID || !ACCESS_KEY) {
    throw new Error('JSONBin write configuration is missing. Check VITE_JSONBIN_BIN_ID and VITE_JSONBIN_ACCESS_KEY.')
  }

  const safeCollection = normalizeCollection(collection)
  const payload = await request(`/b/${BIN_ID}`, {
    method: 'PUT',
    body: JSON.stringify(safeCollection),
  })

  if (payload?.record) {
    return normalizeCollection(payload.record)
  }
  return safeCollection
}

export async function addEntry(collection, type, entry) {
  const latest = await fetchCollection()
  const key = type === 'maps' ? 'maps' : type === 'profiles' ? 'profiles' : null
  if (!key) throw new Error('Unknown collection type.')

  const duplicate = latest[key].some((existing) => {
    const existingCode = typeof existing.code === 'string' ? existing.code.trim() : ''
    return existingCode && existingCode === entry.code.trim()
  })
  if (duplicate) throw new Error('That code has already been added to this collection.')

  return saveCollection({
    ...latest,
    [key]: [entry, ...latest[key]],
  })
}

export async function deleteEntry(collection, type, id) {
  const latest = await fetchCollection()
  const key = type === 'maps' ? 'maps' : type === 'profiles' ? 'profiles' : null
  if (!key) throw new Error('Unknown collection type.')

  return saveCollection({
    ...latest,
    [key]: latest[key].filter((entry) => entry.id !== id),
  })
}

export async function publishAnnouncement(message) {
  const latest = await fetchCollection()
  const cleanMessage = String(message || '').trim().slice(0, 500)
  if (!cleanMessage) throw new Error('Announcement cannot be empty.')

  return saveCollection({
    ...latest,
    announcement: {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      message: cleanMessage,
      sentAt: new Date().toISOString(),
    },
  })
}
