import { randomBytes } from 'node:crypto'
import { access, link, mkdir, unlink, writeFile } from 'node:fs/promises'
import { bcrypt, SITE_ROLES } from '../lib/web-auth.js'

const privateDirectory = process.env.MAXICHEN_PRIVATE_DIR || 'D:\\maxichen-private'
const authFile = `${privateDirectory}\\web-auth.json`
const credentialsFile = `${privateDirectory}\\logins.txt`

const accounts = [
  { site: 'admin.maxichen.de', label: 'Admin', role: 'owner' },
  { site: 'privatebot.maxichen.de', label: 'Privatebot', role: 'user' },
  { site: 'code.maxichen.de', label: 'Code', role: 'developer' },
  { site: 'world.maxichen.de', label: 'World', role: 'user' }
]

const ensureMissing = async (filePath) => {
  try {
    await access(filePath)
    throw new Error(`Refusing to overwrite existing file: ${filePath}`)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

const main = async () => {
  await mkdir(privateDirectory, { recursive: true })
  await ensureMissing(authFile)
  await ensureMissing(credentialsFile)

  const users = []
  const credentials = [
    'MAXICHEN WEB INITIAL CREDENTIALS',
    'These passwords are one-time initial passwords. Change each one at first login.',
    ''
  ]

  for (const account of accounts) {
    const username = `${account.role}-${randomBytes(8).toString('hex')}`
    const password = randomBytes(36).toString('base64url')
    users.push({
      id: randomBytes(16).toString('hex'),
      username,
      site: account.site,
      role: SITE_ROLES[account.site],
      passwordHash: await bcrypt.hash(password, 12),
      mustChangePassword: true
    })
    credentials.push(
      `Bereich: ${account.label}`,
      `Login-Adresse: https://${account.site}/login`,
      `Benutzername: ${username}`,
      `Passwort: ${password}`,
      `Rolle: ${account.role}`,
      ''
    )
  }

  const suffix = `${process.pid}.${randomBytes(8).toString('hex')}.tmp`
  const authTemp = `${authFile}.${suffix}`
  const credentialsTemp = `${credentialsFile}.${suffix}`
  let authCreated = false
  let credentialsCreated = false
  try {
    await writeFile(authTemp, `${JSON.stringify({ version: 1, users }, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600
    })
    await writeFile(credentialsTemp, `${credentials.join('\r\n')}\r\n`, {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600
    })
    await ensureMissing(authFile)
    await ensureMissing(credentialsFile)
    await link(authTemp, authFile)
    authCreated = true
    await unlink(authTemp)
    await link(credentialsTemp, credentialsFile)
    credentialsCreated = true
    await unlink(credentialsTemp)
  } catch (error) {
    if (authCreated) await unlink(authFile)
    if (credentialsCreated) await unlink(credentialsFile)
    for (const temporaryFile of [authTemp, credentialsTemp]) {
      try {
        await unlink(temporaryFile)
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') throw cleanupError
      }
    }
    throw error
  }

  console.log('Initial web accounts provisioned. Credentials were written only to the restricted private directory.')
}

main().catch((error) => {
  console.error(`Web authentication provisioning failed: ${error.message}`)
  process.exitCode = 1
})
