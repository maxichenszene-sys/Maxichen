import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWebAuth, loadAuthStore } from './lib/web-auth.js'

const WEB_ROOT = path.dirname(fileURLToPath(new URL('./web/index.html', import.meta.url)))
const LISTEN_HOSTS = ['127.0.0.1', '10.0.5.112']
const AUTH_FILE = process.env.MAXICHEN_WEB_AUTH_FILE || 'D:\\maxichen-private\\web-auth.json'
const MIME_TYPES = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8']
])
const SITE_PORTS = [
  { domain: 'maxichen.de', env: 'WEB_PORT_MAIN', defaultPort: 7777 },
  { domain: 'admin.maxichen.de', env: 'WEB_PORT_ADMIN', defaultPort: 5663 },
  { domain: 'privatebot.maxichen.de', env: 'WEB_PORT_PRIVATEBOT', defaultPort: 1910 },
  { domain: 'code.maxichen.de', env: 'WEB_PORT_CODE', defaultPort: 2521 },
  { domain: 'world.maxichen.de', env: 'WEB_PORT_WORLD', defaultPort: 1716 }
].map((site) => {
  const port = Number(process.env[site.env] || site.defaultPort)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Ungültiger Port in ${site.env}: ${process.env[site.env]}`)
  }
  return { ...site, port }
})

let authStore = null
try {
  authStore = await loadAuthStore(AUTH_FILE)
} catch (error) {
  console.error(`Web authentication store unavailable; protected sites will fail closed: ${error.message}`)
}

const authorizeRequest = createWebAuth({ authFile: AUTH_FILE, store: authStore })

const hasDuplicatePorts = new Set(SITE_PORTS.map(({ port }) => port)).size !== SITE_PORTS.length
if (hasDuplicatePorts) {
  throw new Error('Jede Website benötigt einen eigenen, eindeutigen Port.')
}

const sendNotFound = (response) => {
  response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  response.end('Not found')
}

const handleRequest = async (request, response, site) => {
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') {
    response.writeHead(405, { Allow: 'GET, HEAD' })
    response.end()
    return
  }

  const hostHeader = String(request.headers.host || '').toLowerCase()
  const requestHost = hostHeader.startsWith('[')
    ? hostHeader.slice(1, hostHeader.indexOf(']'))
    : hostHeader.split(':')[0]
  if (![site.domain, ...LISTEN_HOSTS, 'localhost', '::1'].includes(requestHost)) {
    response.writeHead(421, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Misdirected request')
    return
  }

  const authorized = await authorizeRequest(request, response, site)
  if (!authorized) return
  if (request.method === 'POST') {
    response.writeHead(405, { Allow: 'GET, HEAD' })
    response.end()
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  } catch {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Bad request')
    return
  }

  const requestedPath = pathname === '/' ? '/index.html' : pathname
  const filePath = path.resolve(WEB_ROOT, `.${requestedPath}`)
  const relativePath = path.relative(WEB_ROOT, filePath)
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Forbidden')
    return
  }

  const contentType = MIME_TYPES.get(path.extname(filePath).toLowerCase())
  if (!contentType) {
    sendNotFound(response)
    return
  }

  let fileInfo
  try {
    fileInfo = await stat(filePath)
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      sendNotFound(response)
      return
    }
    throw error
  }

  if (!fileInfo.isFile()) {
    sendNotFound(response)
    return
  }

  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Length': fileInfo.size,
    'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    'Content-Type': contentType,
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  })

  if (request.method === 'HEAD') {
    response.end()
    return
  }

  createReadStream(filePath).on('error', (error) => {
    console.error(`Datei konnte nicht gelesen werden (${relativePath}):`, error)
    if (!response.headersSent) response.writeHead(500)
    response.end()
  }).pipe(response)
}

const activeServers = []

const closeServer = (server) => new Promise((resolve) => {
  server.close((error) => {
    if (error) console.error('Webserver konnte nicht sauber beendet werden:', error)
    resolve()
  })
})

const startServer = (site, host) => new Promise((resolve, reject) => {
  const server = createServer((request, response) => {
    handleRequest(request, response, site).catch((error) => {
      console.error(`Fehler beim Ausliefern für ${site.domain}:`, error)
      if (!response.headersSent) response.writeHead(500)
      response.end('Internal server error')
    })
  })

  const onStartupError = (error) => reject(error)
  server.once('error', onStartupError)
  server.listen(site.port, host, () => {
    server.off('error', onStartupError)
    server.on('error', (error) => {
      console.error(`Webserver-Fehler für ${site.domain} auf Port ${site.port}:`, error)
    })
    resolve(server)
  })
})

const start = async () => {
  try {
    for (const site of SITE_PORTS) {
      for (const host of LISTEN_HOSTS) {
        const server = await startServer(site, host)
        activeServers.push(server)
        console.log(`${site.domain} bereit unter http://${host}:${site.port}`)
      }
    }
  } catch (error) {
    await Promise.all(activeServers.map(closeServer))
    console.error('Webseiten konnten nicht vollständig gestartet werden. Prüfe, ob die Ports bereits belegt sind:', error)
    process.exitCode = 1
  }
}

const shutdown = async (signal) => {
  console.log(`\n${signal}: Webserver werden beendet.`)
  await Promise.all(activeServers.map(closeServer))
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))

await start()
