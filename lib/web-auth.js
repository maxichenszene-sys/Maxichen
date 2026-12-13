import { createHash, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const privateBcryptPath = path.join('D:\\', 'maxichen-private', 'web-auth-runtime', 'node_modules', 'bcrypt', 'bcrypt.js')
const bcryptPath = process.env.MAXICHEN_BCRYPT_MODULE
  || (process.platform === 'win32' && existsSync(privateBcryptPath) ? privateBcryptPath : null)
const bcryptModule = bcryptPath
  ? await import(pathToFileURL(path.resolve(bcryptPath)).href)
  : await import('bcrypt')
const bcrypt = bcryptModule.default || bcryptModule
export { bcrypt }

export const SITE_ROLES = Object.freeze({
  'admin.maxichen.de': 'owner',
  'privatebot.maxichen.de': 'user',
  'code.maxichen.de': 'developer',
  'world.maxichen.de': 'user'
})

const SESSION_COOKIE = '__Host-maxichen-session'
const LOCAL_SESSION_COOKIE = 'maxichen-local-session'
const SESSION_TTL_MS = 8 * 60 * 60 * 1000
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
const MAX_LOGIN_ATTEMPTS = 5
const MAX_FORM_BYTES = 8192
const PASSWORD_MIN_LENGTH = 32
const PASSWORD_MAX_BYTES = 72

const hashToken = (token) => createHash('sha256').update(token).digest('hex')
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character])

const isLoopback = (address = '') => (
  address === '::1'
  || address === '127.0.0.1'
  || address.startsWith('127.')
  || address.startsWith('::ffff:127.')
)

const getRequestHost = (request) => {
  const hostHeader = String(request.headers.host || '').toLowerCase()
  return hostHeader.startsWith('[')
    ? hostHeader.slice(1, hostHeader.indexOf(']'))
    : hostHeader.split(':')[0]
}

const isLocalHost = (request) => ['127.0.0.1', 'localhost', '::1'].includes(getRequestHost(request))

const isLocalHttpRequest = (request) => (
  !request.socket.encrypted
  && isLoopback(request.socket.remoteAddress)
  && isLocalHost(request)
)

const isSecureTransport = (request) => (
  Boolean(request.socket.encrypted)
  || (
    isLoopback(request.socket.remoteAddress)
    && request.headers['x-forwarded-proto'] === 'https'
  )
)

const isSecureRequest = (request) => isSecureTransport(request) || isLocalHttpRequest(request)

const authHeaders = (contentType) => ({
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
  'Content-Type': contentType,
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY'
})

const send = (request, response, status, body, headers = {}) => {
  const content = Buffer.from(body)
  response.writeHead(status, {
    ...authHeaders('text/html; charset=utf-8'),
    'Content-Length': content.length,
    ...headers
  })
  response.end(request.method === 'HEAD' ? undefined : content)
}

const redirect = (response, location, headers = {}) => {
  response.writeHead(303, {
    'Cache-Control': 'no-store',
    Location: location,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  })
  response.end()
}

const loginPage = (site, message = '') => `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Anmeldung · ${escapeHtml(site.name)}</title>
  <link rel="stylesheet" href="/auth.css">
</head>
<body>
  <main class="auth-card">
    <p class="eyebrow">Maxichen · ${escapeHtml(site.name)}</p>
    <h1>Anmelden</h1>
    <p class="intro">Melde dich mit dem Zugang für diesen Bereich an.</p>
    ${message ? `<p class="form-message" role="alert">${escapeHtml(message)}</p>` : ''}
    <form method="post" action="/login" autocomplete="on">
      <label for="username">Benutzername</label>
      <input id="username" name="username" type="text" autocomplete="username" maxlength="64" required autofocus>
      <label for="password">Passwort</label>
      <input id="password" name="password" type="password" autocomplete="current-password" maxlength="72" required>
      <button type="submit">Anmelden</button>
    </form>
  </main>
</body>
</html>`

const passwordPage = (site, message = '') => `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Passwort ändern · ${escapeHtml(site.name)}</title>
  <link rel="stylesheet" href="/auth.css">
</head>
<body>
  <main class="auth-card">
    <p class="eyebrow">Maxichen · ${escapeHtml(site.name)}</p>
    <h1>Passwort ändern</h1>
    <p class="intro">Lege ein neues, eigenes Passwort mit mindestens 32 Zeichen fest.</p>
    ${message ? `<p class="form-message" role="alert">${escapeHtml(message)}</p>` : ''}
    <form method="post" action="/change-password" autocomplete="on">
      <label for="current-password">Aktuelles Passwort</label>
      <input id="current-password" name="currentPassword" type="password" autocomplete="current-password" maxlength="72" required>
      <label for="new-password">Neues Passwort</label>
      <input id="new-password" name="newPassword" type="password" autocomplete="new-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_BYTES}" required>
      <label for="confirm-password">Neues Passwort wiederholen</label>
      <input id="confirm-password" name="confirmPassword" type="password" autocomplete="new-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_BYTES}" required>
      <button type="submit">Passwort speichern</button>
    </form>
  </main>
</body>
</html>`

const readForm = async (request) => {
  const contentType = String(request.headers['content-type'] || '').split(';', 1)[0].toLowerCase()
  if (contentType !== 'application/x-www-form-urlencoded') {
    return { error: 415 }
  }

  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > MAX_FORM_BYTES) return { error: 413 }
    chunks.push(chunk)
  }

  const params = new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
  const values = {}
  for (const [key] of params) {
    if (params.getAll(key).length !== 1) return { error: 400 }
    values[key] = params.get(key)
  }
  return { values }
}

const readCookie = (request) => {
  const cookieName = isSecureTransport(request) ? SESSION_COOKIE : LOCAL_SESSION_COOKIE
  const cookies = String(request.headers.cookie || '').split(';')
  for (const item of cookies) {
    const separator = item.indexOf('=')
    if (separator < 0) continue
    if (item.slice(0, separator).trim() === cookieName) {
      const value = item.slice(separator + 1).trim()
      return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null
    }
  }
  return null
}

const makeCookie = (request, token, maxAge = SESSION_TTL_MS / 1000) => {
  const secure = isSecureTransport(request)
  const cookieName = secure ? SESSION_COOKIE : LOCAL_SESSION_COOKIE
  return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`
}

const clearCookie = (request) => makeCookie(request, '', 0)

const getOriginAllowed = (request, site) => {
  if (request.headers.origin === `https://${site.domain}`) return true
  return isLocalHttpRequest(request) && request.headers.origin === `http://${request.headers.host}`
}

const getRequestPath = (request) => {
  try {
    return new URL(request.url, 'http://localhost').pathname
  } catch {
    return null
  }
}

const buildRateKey = (request, site, username) => (
  `${site.domain}|${getClientAddress(request)}|${username.toLowerCase()}`
)

const getClientAddress = (request) => {
  const forwardedAddress = String(request.headers['x-forwarded-for'] || '').trim()
  if (isLoopback(request.socket.remoteAddress) && isIP(forwardedAddress)) {
    return forwardedAddress
  }
  return request.socket.remoteAddress || 'unknown'
}

export async function loadAuthStore(filePath) {
  const document = JSON.parse(await readFile(filePath, 'utf8'))
  if (document.version !== 1 || !Array.isArray(document.users)) {
    throw new Error('Unsupported web authentication store format')
  }

  const usernames = new Set()
  const ids = new Set()
  for (const user of document.users) {
    const expectedRole = SITE_ROLES[user.site]
    if (
      typeof user.id !== 'string'
      || typeof user.username !== 'string'
      || !/^[a-z0-9._-]{8,64}$/i.test(user.username)
      || !expectedRole
      || user.role !== expectedRole
      || typeof user.passwordHash !== 'string'
      || !/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(user.passwordHash)
      || typeof user.mustChangePassword !== 'boolean'
    ) {
      throw new Error('Invalid web authentication account')
    }
    const normalizedUsername = user.username.toLowerCase()
    if (usernames.has(normalizedUsername) || ids.has(user.id)) {
      throw new Error('Duplicate web authentication account')
    }
    usernames.add(normalizedUsername)
    ids.add(user.id)
  }

  return { users: document.users }
}

const saveAuthStore = async (filePath, users) => {
  const temporaryPath = path.join(
    path.dirname(filePath),
    `.${path.basename(filePath)}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`
  )
  try {
    await writeFile(temporaryPath, `${JSON.stringify({ version: 1, users }, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600
    })
    await rename(temporaryPath, filePath)
  } catch (error) {
    try {
      await unlink(temporaryPath)
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') throw cleanupError
    }
    throw error
  }
}

export function createWebAuth({ authFile, store, sessions = new Map(), now = Date.now }) {
  const attempts = new Map()
  let dummyHashPromise

  const getDummyHash = () => {
    if (!dummyHashPromise) {
      dummyHashPromise = bcrypt.hash(randomBytes(32).toString('hex'), 12)
    }
    return dummyHashPromise
  }

  const getSession = (request, site) => {
    const token = readCookie(request)
    if (!token) return null
    const key = hashToken(token)
    const session = sessions.get(key)
    if (!session) return null
    if (session.expiresAt <= now()) {
      sessions.delete(key)
      return null
    }
    if (session.site !== site.domain) return null
    return { ...session, key }
  }

  const addSession = (request, user) => {
    const token = randomBytes(32).toString('base64url')
    const key = hashToken(token)
    sessions.set(key, {
      userId: user.id,
      site: user.site,
      role: user.role,
      expiresAt: now() + SESSION_TTL_MS
    })
    return makeCookie(request, token)
  }

  const verifyOrigin = (request, response, site) => {
    if (getOriginAllowed(request, site)) return true
    send(request, response, 403, '<!doctype html><title>Forbidden</title><p>Anfrage abgelehnt.</p>')
    return false
  }

  const consumeAttempt = (request, site, username) => {
    const timestamp = now()
    for (const [key, state] of attempts) {
      if (state.resetAt <= timestamp) attempts.delete(key)
    }
    const key = buildRateKey(request, site, username)
    if (attempts.size >= 10000 && !attempts.has(key)) {
      return { limited: true, retryAfter: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000) }
    }
    let state = attempts.get(key)
    if (!state || state.resetAt <= timestamp) {
      state = { count: 0, resetAt: timestamp + RATE_LIMIT_WINDOW_MS }
    }
    if (state.count >= MAX_LOGIN_ATTEMPTS) {
      return { limited: true, retryAfter: Math.ceil((state.resetAt - timestamp) / 1000) }
    }
    state.count += 1
    attempts.set(key, state)
    return { limited: false, key }
  }

  const issueLogin = async (request, response, site) => {
    const form = await readForm(request)
    if (form.error) {
      send(request, response, form.error, '<!doctype html><title>Anfrage abgelehnt</title>')
      return
    }
    const username = String(form.values.username || '').trim()
    const password = String(form.values.password || '')
    const rate = consumeAttempt(request, site, username.slice(0, 64))
    if (rate.limited) {
      send(request, response, 429, loginPage(site, 'Zu viele Versuche. Bitte später erneut versuchen.'), {
        'Retry-After': String(rate.retryAfter)
      })
      return
    }
    if (username.length > 64 || Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
      send(request, response, 401, loginPage(site, 'Anmeldung fehlgeschlagen.'))
      return
    }

    const candidate = store.users.find((user) => user.username.toLowerCase() === username.toLowerCase())
    const hash = candidate ? candidate.passwordHash : await getDummyHash()
    const passwordMatches = await bcrypt.compare(password, hash)
    const role = SITE_ROLES[site.domain]
    const valid = candidate
      && candidate.site === site.domain
      && candidate.role === role
      && passwordMatches
    if (!valid) {
      send(request, response, 401, loginPage(site, 'Anmeldung fehlgeschlagen.'))
      return
    }

    attempts.delete(rate.key)
    const cookie = addSession(request, candidate)
    redirect(response, candidate.mustChangePassword ? '/change-password' : '/', {
      'Set-Cookie': cookie
    })
  }

  const changePassword = async (request, response, site, session) => {
    if (!verifyOrigin(request, response, site)) return
    const form = await readForm(request)
    if (form.error) {
      send(request, response, form.error, '<!doctype html><title>Anfrage abgelehnt</title>')
      return
    }

    const user = store.users.find((entry) => entry.id === session.userId)
    const currentPassword = String(form.values.currentPassword || '')
    const newPassword = String(form.values.newPassword || '')
    const confirmPassword = String(form.values.confirmPassword || '')
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      send(request, response, 400, passwordPage(site, 'Passwortänderung fehlgeschlagen.'))
      return
    }
    if (
      newPassword.length < PASSWORD_MIN_LENGTH
      || Buffer.byteLength(newPassword, 'utf8') > PASSWORD_MAX_BYTES
      || newPassword !== confirmPassword
      || newPassword === currentPassword
    ) {
      send(request, response, 400, passwordPage(site, 'Neues Passwort ungültig. Verwende mindestens 32 Zeichen und wiederhole es korrekt.'))
      return
    }

    const updatedUser = {
      ...user,
      passwordHash: await bcrypt.hash(newPassword, 12),
      mustChangePassword: false
    }
    const updatedUsers = store.users.map((entry) => entry.id === user.id ? updatedUser : entry)
    await saveAuthStore(authFile, updatedUsers)
    store.users = updatedUsers

    for (const [key, existingSession] of sessions) {
      if (existingSession.userId === user.id) sessions.delete(key)
    }
    const cookie = addSession(request, updatedUser)
    redirect(response, '/', { 'Set-Cookie': cookie })
  }

  return async (request, response, site) => {
    if (!SITE_ROLES[site.domain]) return true
    if (!store) {
      send(request, response, 503, '<!doctype html><title>Service unavailable</title><p>Authentifizierung ist nicht verfügbar.</p>')
      return false
    }

    const pathname = getRequestPath(request)
    if (!pathname) {
      send(request, response, 400, '<!doctype html><title>Bad request</title>')
      return false
    }
    if (!isSecureRequest(request)) {
      send(request, response, 426, '<!doctype html><title>HTTPS required</title><p>HTTPS ist erforderlich.</p>')
      return false
    }

    if (pathname === '/auth.css' && (request.method === 'GET' || request.method === 'HEAD')) {
      return true
    }

    if (pathname === '/login' && (request.method === 'GET' || request.method === 'HEAD')) {
      const session = getSession(request, site)
      if (session) {
        const user = store.users.find((entry) => entry.id === session.userId)
        if (user?.mustChangePassword) redirect(response, '/change-password')
        else redirect(response, '/')
      } else {
        send(request, response, 200, loginPage(site))
      }
      return false
    }

    if (pathname === '/login' && request.method === 'POST') {
      if (!verifyOrigin(request, response, site)) return false
      await issueLogin(request, response, site)
      return false
    }

    if (pathname === '/logout' && request.method === 'POST') {
      if (!verifyOrigin(request, response, site)) return false
      const session = getSession(request, site)
      if (session) sessions.delete(session.key)
      redirect(response, '/login', { 'Set-Cookie': clearCookie(request) })
      return false
    }

    const session = getSession(request, site)
    if (!session) {
      redirect(response, '/login')
      return false
    }

    const user = store.users.find((entry) => entry.id === session.userId)
    if (!user || user.site !== site.domain || user.role !== SITE_ROLES[site.domain]) {
      send(request, response, 403, '<!doctype html><title>Forbidden</title><p>Zugriff verweigert.</p>')
      return false
    }

    if (pathname === '/change-password' && (request.method === 'GET' || request.method === 'HEAD')) {
      send(request, response, 200, passwordPage(site))
      return false
    }
    if (pathname === '/change-password' && request.method === 'POST') {
      await changePassword(request, response, site, session)
      return false
    }

    if (user.mustChangePassword) {
      redirect(response, '/change-password')
      return false
    }
    return true
  }
}
