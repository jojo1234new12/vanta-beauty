import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { createServer as createViteServer } from 'vite'
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  publicUser,
  validateRegistrationInput,
  validateProfileName,
  verifyPassword,
} from './auth.js'
import { OrderInputError, prepareOrder } from './orders.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sessionCookieName = 'vanta_session'
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000
const jsonContentType = 'application/json; charset=utf-8'

class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

function createDatabase(dataDirectory) {
  mkdirSync(dataDirectory, { recursive: true })
  const database = new DatabaseSync(path.join(dataDirectory, 'accounts.sqlite'))
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      avatar_data BLOB,
      avatar_mime TEXT,
      avatar_updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS orders_user_created ON orders(user_id, created_at);
  `)
  const userColumns = new Set(database.prepare('PRAGMA table_info(users)').all().map((column) => column.name))
  if (!userColumns.has('avatar_data')) database.exec('ALTER TABLE users ADD COLUMN avatar_data BLOB')
  if (!userColumns.has('avatar_mime')) database.exec('ALTER TABLE users ADD COLUMN avatar_mime TEXT')
  if (!userColumns.has('avatar_updated_at')) database.exec('ALTER TABLE users ADD COLUMN avatar_updated_at TEXT')
  return database
}

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    'Content-Type': jsonContentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  response.end(JSON.stringify(value))
}

async function readJson(request) {
  const contentType = request.headers['content-type'] || ''
  if (!contentType.toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'Send request data as JSON.')
  }

  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > 10 * 1024) throw new HttpError(413, 'Request is too large.')
    chunks.push(chunk)
  }

  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Expected an object.')
    }
    return body
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.')
  }
}

async function readProfileImage(request) {
  const mimeType = request.headers['content-type']?.toLowerCase()
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    throw new HttpError(415, 'Choose a JPEG, PNG, or WebP image.')
  }

  const maxBytes = 3 * 1024 * 1024
  if (Number(request.headers['content-length'] || 0) > maxBytes) {
    throw new HttpError(413, 'Profile images must be 3 MB or smaller.')
  }

  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > maxBytes) throw new HttpError(413, 'Profile images must be 3 MB or smaller.')
    chunks.push(chunk)
  }

  const image = Buffer.concat(chunks)
  const isPng = mimeType === 'image/png' && image.subarray(0, 8).equals(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  )
  const isJpeg = mimeType === 'image/jpeg' &&
    image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff
  const isWebp = mimeType === 'image/webp' &&
    image.toString('ascii', 0, 4) === 'RIFF' &&
    image.toString('ascii', 8, 12) === 'WEBP'

  if (!image.length || !(isPng || isJpeg || isWebp)) {
    throw new HttpError(400, 'The selected file is not a valid supported image.')
  }

  return { image, mimeType }
}

function readCookie(request, name) {
  const cookies = request.headers.cookie?.split(';') || []
  for (const cookie of cookies) {
    const separator = cookie.indexOf('=')
    if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue
    return decodeURIComponent(cookie.slice(separator + 1).trim())
  }
  return null
}

function sessionCookie(token, secure) {
  return `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetimeMs / 1000}${secure ? '; Secure' : ''}`
}

function expiredSessionCookie(secure) {
  return `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? '; Secure' : ''}`
}

function createAuthHandler(database, secureCookies, dummyPasswordHash) {
  const findSession = database.prepare(`
    SELECT users.id, users.name, users.email, users.created_at, users.avatar_updated_at
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `)
  const insertSession = database.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  )

  function setSession(response, userId) {
    const token = createSessionToken()
    insertSession.run(hashSessionToken(token), userId, Date.now() + sessionLifetimeMs)
    return { 'Set-Cookie': sessionCookie(token, secureCookies) }
  }

  function getCurrentUser(request) {
    const token = readCookie(request, sessionCookieName)
    if (!token || token.length > 100) return null
    const row = findSession.get(hashSessionToken(token), Date.now())
    return row ? publicUser(row) : null
  }

  return async function handleAuth(request, response, pathname) {
    database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now())

    if (request.method === 'GET' && pathname === '/api/auth/avatar') {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in to view your profile photo.' })
        return
      }

      const avatar = database.prepare(
        'SELECT avatar_data, avatar_mime FROM users WHERE id = ?',
      ).get(user.id)
      if (!avatar?.avatar_data) {
        sendJson(response, 404, { error: 'No profile photo has been added.' })
        return
      }

      response.writeHead(200, {
        'Content-Type': avatar.avatar_mime,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      response.end(avatar.avatar_data)
      return
    }

    if (request.method === 'POST' && pathname === '/api/auth/avatar') {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in to update your profile photo.' })
        return
      }

      const { image, mimeType } = await readProfileImage(request)
      const updatedAt = new Date().toISOString()
      database.prepare(
        'UPDATE users SET avatar_data = ?, avatar_mime = ?, avatar_updated_at = ? WHERE id = ?',
      ).run(image, mimeType, updatedAt, user.id)
      sendJson(response, 200, {
        user: { ...user, avatarUpdatedAt: updatedAt },
      })
      return
    }

    if (request.method === 'DELETE' && pathname === '/api/auth/avatar') {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in to update your profile photo.' })
        return
      }

      database.prepare(
        'UPDATE users SET avatar_data = NULL, avatar_mime = NULL, avatar_updated_at = NULL WHERE id = ?',
      ).run(user.id)
      sendJson(response, 200, { user: { ...user, avatarUpdatedAt: null } })
      return
    }

    if (request.method === 'GET' && pathname === '/api/auth/me') {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in to view your profile.' })
        return
      }
      sendJson(response, 200, { user })
      return
    }

    if (request.method === 'PATCH' && pathname === '/api/auth/profile') {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in to update your profile.' })
        return
      }

      const body = await readJson(request)
      const name = validateProfileName(body.name)
      if (!name) {
        throw new HttpError(400, 'Enter a name between 1 and 100 characters.', {
          name: 'Enter a name between 1 and 100 characters.',
        })
      }

      database.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, user.id)
      sendJson(response, 200, { user: { ...user, name } })
      return
    }

    if (request.method === 'GET' && ['/api/orders', '/api/auth/orders'].includes(pathname)) {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in to view your orders.' })
        return
      }

      const rows = database.prepare(`
        SELECT id, items_json, subtotal, created_at
        FROM orders
        WHERE user_id = ?
        ORDER BY created_at ASC, id ASC
      `).all(user.id)
      sendJson(response, 200, {
        orders: rows.map((row) => ({
          id: Number(row.id),
          items: JSON.parse(row.items_json),
          subtotal: Number(row.subtotal),
          createdAt: row.created_at,
        })),
      })
      return
    }

    if (request.method === 'POST' && pathname === '/api/orders') {
      const user = getCurrentUser(request)
      if (!user) {
        sendJson(response, 401, { error: 'Please sign in before placing an order.' })
        return
      }

      const body = await readJson(request)
      let order
      try {
        order = prepareOrder(body, user)
      } catch (error) {
        if (error instanceof OrderInputError) throw new HttpError(400, error.message)
        throw error
      }

      const result = database.prepare(`
        INSERT INTO orders (user_id, customer_name, phone, address, items_json, subtotal, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        user.id,
        order.customerName,
        order.phone,
        order.address,
        JSON.stringify(order.items),
        order.subtotal,
        order.createdAt,
      )
      sendJson(response, 201, {
        order: { id: Number(result.lastInsertRowid), ...order },
      })
      return
    }

    if (request.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJson(request)
      const { errors, name, email } = validateRegistrationInput(body.name, body.email, body.password)
      if (Object.keys(errors).length) {
        throw new HttpError(400, 'Please check the information you entered.', errors)
      }

      const existing = database.prepare('SELECT id FROM users WHERE email = ?').get(email)
      if (existing) throw new HttpError(409, 'An account with this email already exists. Sign in instead.')

      const passwordHash = await hashPassword(body.password)
      const createdAt = new Date().toISOString()
      let result
      try {
        result = database.prepare(
          'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
        ).run(name, email, passwordHash, createdAt)
      } catch (error) {
        if (error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE') {
          throw new HttpError(409, 'An account with this email already exists. Sign in instead.')
        }
        throw error
      }

      const user = publicUser({ id: Number(result.lastInsertRowid), name, email, created_at: createdAt })
      sendJson(response, 201, { user, welcome: true }, setSession(response, user.id))
      return
    }

    if (request.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJson(request)
      const email = normalizeEmail(body.email)
      if (!email || typeof body.password !== 'string' || body.password.length > 128) {
        throw new HttpError(400, 'Enter your email and password.')
      }

      const row = database.prepare(
        'SELECT id, name, email, password_hash, created_at, avatar_updated_at FROM users WHERE email = ?',
      ).get(email)
      const passwordMatches = await verifyPassword(
        body.password,
        row?.password_hash || dummyPasswordHash,
      )
      if (!row || !passwordMatches) {
        throw new HttpError(401, 'Email or password is incorrect.')
      }

      const user = publicUser(row)
      sendJson(response, 200, { user }, setSession(response, user.id))
      return
    }

    if (request.method === 'POST' && pathname === '/api/auth/logout') {
      const token = readCookie(request, sessionCookieName)
      if (token && token.length <= 100) {
        database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(token))
      }
      sendJson(response, 200, { ok: true }, { 'Set-Cookie': expiredSessionCookie(secureCookies) })
      return
    }

    throw new HttpError(404, 'Not found.')
  }
}

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

async function serveProductionFile(request, response, pathname) {
  const distDirectory = path.join(root, 'dist')
  let relativePath
  try {
    relativePath = decodeURIComponent(pathname).replace(/^[/\\]+/, '') || 'index.html'
  } catch {
    response.writeHead(400).end('Bad request')
    return
  }
  let filePath = path.resolve(distDirectory, relativePath)
  if (!filePath.startsWith(`${distDirectory}${path.sep}`) && filePath !== path.join(distDirectory, 'index.html')) {
    response.writeHead(400).end('Bad request')
    return
  }

  try {
    const info = await stat(filePath)
    if (!info.isFile()) throw new Error('Not a file')
  } catch {
    if (path.extname(relativePath)) {
      response.writeHead(404).end('Not found')
      return
    }
    filePath = path.join(distDirectory, 'index.html')
  }

  try {
    const contents = await readFile(filePath)
    response.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': filePath.includes(`${path.sep}assets${path.sep}`)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    if (request.method === 'HEAD') response.end()
    else response.end(contents)
  } catch {
    response.writeHead(404).end('Not found')
  }
}

async function createApplicationServer(options = {}) {
  const production = options.production ?? (
    process.env.NODE_ENV === 'production' || process.argv.includes('--production')
  )
  const dataDirectory = path.resolve(
    options.dataDirectory || process.env.DATA_DIR || path.join(root, 'data'),
  )
  const database = createDatabase(dataDirectory)
  const dummyPasswordHash = await hashPassword(randomBytes(24).toString('hex'))
  const handleAuth = createAuthHandler(database, production, dummyPasswordHash)
  const vite = production
    ? null
    : await createViteServer({
        configFile: path.join(root, 'vite.config.js'),
        server: { middlewareMode: true },
        appType: 'spa',
      })

  const server = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.setHeader('X-Frame-Options', 'DENY')
    const url = new URL(request.url || '/', 'http://localhost')

    if (url.pathname.startsWith('/api/')) {
      try {
        await handleAuth(request, response, url.pathname)
      } catch (error) {
        if (response.headersSent) {
          response.destroy(error)
          return
        }
        if (error instanceof HttpError) {
          sendJson(response, error.status, {
            error: error.message,
            ...(error.details ? { details: error.details } : {}),
          })
          return
        }
        console.error('Authentication request failed:', error)
        sendJson(response, 500, { error: 'Something went wrong. Please try again.' })
      }
      return
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed')
      return
    }

    if (vite) {
      vite.middlewares(request, response, (error) => {
        if (!error) return
        console.error('Vite request failed:', error)
        if (!response.headersSent) response.writeHead(500).end('Development server error')
      })
      return
    }

    await serveProductionFile(request, response, url.pathname)
  })

  server.on('close', () => {
    database.close()
    if (vite) void vite.close()
  })

  return server
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invokedPath === fileURLToPath(import.meta.url)) {
  const server = await createApplicationServer()
  const port = Number(process.env.PORT || 5173)
  const host = process.env.HOST || '127.0.0.1'
  server.listen(port, host, () => {
    console.log(`VANTA Beauty is running at http://${host}:${port}`)
  })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close())
  }
}

export { createApplicationServer }
