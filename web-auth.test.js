import assert from 'node:assert/strict'
import { createServer, request as httpRequest } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createWebAuth, loadAuthStore, SITE_ROLES, bcrypt } from './lib/web-auth.js'

const sites = Object.entries(SITE_ROLES).map(([domain, role]) => ({
  domain,
  name: domain.split('.')[0],
  role,
  port: 0
}))

test('web authentication enforces local access, HTTPS proxy access, roles, sessions, and rate limits', async (context) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'maxichen-web-auth-'))
  const authFile = path.join(directory, 'web-auth.json')
  const initialPassword = 'i'.repeat(48)
  const developerPassword = 'd'.repeat(48)
  const newPassword = 'n'.repeat(48)
  const users = await Promise.all(sites.map(async (site, index) => ({
    id: `test-user-${index}`,
    username: `${site.role}-account-${index}`,
    site: site.domain,
    role: site.role,
    passwordHash: await bcrypt.hash(index === 2 ? developerPassword : initialPassword, 4),
    mustChangePassword: true
  })))
  await writeFile(authFile, JSON.stringify({ version: 1, users }), 'utf8')
  const store = await loadAuthStore(authFile)
  const sessions = new Map()
  const authorize = createWebAuth({ authFile, store, sessions })
  const running = new Map()

  context.after(async () => {
    await Promise.all([...running.values()].map(({ server }) => new Promise((resolve) => server.close(resolve))))
    await rm(directory, { recursive: true, force: true })
  })

  for (const site of sites) {
    const server = createServer(async (request, response) => {
      try {
        if (await authorize(request, response, site)) {
          response.writeHead(200, { 'Content-Type': 'text/plain' })
          response.end('protected page')
        }
      } catch {
        if (!response.headersSent) response.writeHead(500)
        response.end()
      }
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    site.port = server.address().port
    running.set(site.domain, { server, port: site.port })
  }

  const request = (site, pathname, options = {}) => fetch(`http://127.0.0.1:${site.port}${pathname}`, {
    redirect: 'manual',
    ...options,
    headers: {
      'X-Forwarded-Proto': 'https',
      ...options.headers
    }
  })
  const localRequest = (site, pathname, options = {}) => fetch(`http://127.0.0.1:${site.port}${pathname}`, {
    redirect: 'manual',
    ...options
  })
  const requestWithHost = (site, host) => new Promise((resolve, reject) => {
    const outgoing = httpRequest({
      hostname: '127.0.0.1',
      port: site.port,
      path: '/',
      headers: { Host: host }
    }, (incoming) => {
      incoming.resume()
      incoming.on('end', () => resolve(incoming.statusCode))
    })
    outgoing.on('error', reject)
    outgoing.end()
  })
  const login = async (site, username, password, origin = `https://${site.domain}`) => request(site, '/login', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ username, password })
  })

  const admin = sites.find((site) => site.domain === 'admin.maxichen.de')
  const adminUser = users.find((user) => user.site === admin.domain)
  const httpResponse = await fetch(`http://127.0.0.1:${admin.port}/`, { redirect: 'manual' })
  assert.equal(httpResponse.status, 303)
  assert.equal(httpResponse.headers.get('location'), '/login')

  const localOrigin = `http://127.0.0.1:${admin.port}`
  const rejectedLocalOrigin = await localRequest(admin, '/login', {
    method: 'POST',
    headers: {
      Origin: 'http://attacker.example',
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ username: adminUser.username, password: initialPassword })
  })
  assert.equal(rejectedLocalOrigin.status, 403)

  const localLogin = await localRequest(admin, '/login', {
    method: 'POST',
    headers: {
      Origin: localOrigin,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ username: adminUser.username, password: initialPassword })
  })
  assert.equal(localLogin.status, 303)
  const localCookieHeader = localLogin.headers.get('set-cookie')
  assert.match(localCookieHeader, /maxichen-local-session=/)
  assert.doesNotMatch(localCookieHeader, /Secure/)
  const localCookie = localCookieHeader.split(';', 1)[0]
  const localForcedChange = await localRequest(admin, '/', { headers: { Cookie: localCookie } })
  assert.equal(localForcedChange.status, 303)
  assert.equal(localForcedChange.headers.get('location'), '/change-password')

  assert.equal(await requestWithHost(admin, `${admin.domain}:${admin.port}`), 426)
  assert.equal(await requestWithHost(admin, `localhost:${admin.port}`), 303)

  const loginPage = await request(admin, '/login')
  assert.equal(loginPage.status, 200)
  assert.match(await loginPage.text(), /name="username"/)

  const wrongOrigin = await login(admin, adminUser.username, initialPassword, 'https://other.example')
  assert.equal(wrongOrigin.status, 403)

  const adminLogin = await login(admin, adminUser.username, initialPassword)
  assert.equal(adminLogin.status, 303)
  assert.equal(adminLogin.headers.get('location'), '/change-password')
  const adminCookie = adminLogin.headers.get('set-cookie')
  assert.match(adminCookie, /HttpOnly/)
  assert.match(adminCookie, /SameSite=Strict/)
  assert.match(adminCookie, /Secure/)
  assert.doesNotMatch(adminCookie, /Domain=/i)
  const cookie = adminCookie.split(';', 1)[0]

  const forcedChange = await request(admin, '/', { headers: { Cookie: cookie } })
  assert.equal(forcedChange.status, 303)
  assert.equal(forcedChange.headers.get('location'), '/change-password')
  const changePage = await request(admin, '/change-password', { headers: { Cookie: cookie } })
  assert.equal(changePage.status, 200)

  const code = sites.find((site) => site.domain === 'code.maxichen.de')
  const crossSite = await request(code, '/', { headers: { Cookie: cookie } })
  assert.equal(crossSite.status, 303)
  assert.equal(crossSite.headers.get('location'), '/login')

  const passwordChange = await request(admin, '/change-password', {
    method: 'POST',
    headers: {
      Cookie: cookie,
      Origin: `https://${admin.domain}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      currentPassword: initialPassword,
      newPassword,
      confirmPassword: newPassword
    })
  })
  assert.equal(passwordChange.status, 303)
  assert.equal(passwordChange.headers.get('location'), '/')
  const renewedCookie = passwordChange.headers.get('set-cookie').split(';', 1)[0]
  const protectedPage = await request(admin, '/', { headers: { Cookie: renewedCookie } })
  assert.equal(protectedPage.status, 200)

  const storedAuth = await readFile(authFile, 'utf8')
  assert.doesNotMatch(storedAuth, new RegExp(newPassword))
  assert.doesNotMatch(storedAuth, new RegExp(initialPassword))
  const updatedAdmin = (await loadAuthStore(authFile)).users.find((user) => user.id === adminUser.id)
  assert.equal(updatedAdmin.mustChangePassword, false)
  assert.equal(await bcrypt.compare(newPassword, updatedAdmin.passwordHash), true)

  const adminOnCode = await login(code, adminUser.username, initialPassword)
  assert.equal(adminOnCode.status, 401)

  const developerUser = users.find((user) => user.site === code.domain)
  const developerLogin = await login(code, developerUser.username, developerPassword)
  assert.equal(developerLogin.status, 303)
  assert.equal(developerLogin.headers.get('location'), '/change-password')

  const logout = await request(admin, '/logout', {
    method: 'POST',
    headers: {
      Cookie: renewedCookie,
      Origin: `https://${admin.domain}`
    }
  })
  assert.equal(logout.status, 303)
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
  assert.match(logout.headers.get('set-cookie'), /__Host-maxichen-session=/)
  const loggedOut = await request(admin, '/', { headers: { Cookie: renewedCookie } })
  assert.equal(loggedOut.status, 303)

  const rateLimitedSite = sites.find((site) => site.domain === 'world.maxichen.de')
  const worldUser = users.find((user) => user.site === rateLimitedSite.domain)
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const invalidLogin = await login(rateLimitedSite, worldUser.username, 'incorrect-password')
    assert.equal(invalidLogin.status, 401)
  }
  const limitedLogin = await login(rateLimitedSite, worldUser.username, 'incorrect-password')
  assert.equal(limitedLogin.status, 429)
})
