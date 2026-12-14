import { randomBytes } from 'node:crypto'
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

const sessionCookieName = 'vanta_session'
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000
const jsonContentType = 'application/json; charset=utf-8'
const maxAvatarBytes = 3 * 1024 * 1024
const avatarBucket = 'profile-avatars'
let dummyPasswordHashPromise

class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

class SupabaseError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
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

async function responseData(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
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

function sessionCookie(token) {
  return `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetimeMs / 1000}; Secure`
}

function expiredSessionCookie() {
  return `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure`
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
  if (Number(request.headers['content-length'] || 0) > maxAvatarBytes) {
    throw new HttpError(413, 'Profile images must be 3 MB or smaller.')
  }

  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > maxAvatarBytes) {
      throw new HttpError(413, 'Profile images must be 3 MB or smaller.')
    }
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

function avatarExtension(mimeType) {
  return {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  }[mimeType]
}

export function createSupabaseAuthHandler({ supabaseUrl, serviceRoleKey, fetchImpl = fetch }) {
  const baseUrl = new URL(supabaseUrl)

  async function restRequest(table, { method = 'GET', query = {}, body } = {}) {
    const url = new URL(`/rest/v1/${table}`, baseUrl)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
    const headers = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      Accept: 'application/json',
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (method === 'POST' || method === 'PATCH') headers.Prefer = 'return=representation'

    const response = await fetchImpl(url, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    const data = await responseData(response)
    if (!response.ok) {
      throw new SupabaseError(
        response.status,
        typeof data === 'object' && data?.message ? data.message : 'Supabase database request failed.',
        typeof data === 'object' ? data?.code : null,
      )
    }
    return data
  }

  function storageUrl(path, authenticated = false) {
    const encodedPath = path.split('/').map(encodeURIComponent).join('/')
    const access = authenticated ? 'authenticated/' : ''
    return new URL(`/storage/v1/object/${access}${avatarBucket}/${encodedPath}`, baseUrl)
  }

  async function uploadAvatar(path, image, mimeType) {
    const response = await fetchImpl(storageUrl(path), {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      body: image,
    })
    const data = await responseData(response)
    if (!response.ok) {
      throw new SupabaseError(response.status, 'Supabase photo storage request failed.')
    }
    return data
  }

  async function downloadAvatar(path) {
    const response = await fetchImpl(storageUrl(path, true), {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    })
    if (!response.ok) {
      if (response.status === 404) throw new HttpError(404, 'No profile photo has been added.')
      throw new SupabaseError(response.status, 'Supabase photo storage request failed.')
    }
    return Buffer.from(await response.arrayBuffer())
  }

  async function deleteAvatar(path) {
    const response = await fetchImpl(new URL(`/storage/v1/object/${avatarBucket}`, baseUrl), {
      method: 'DELETE',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [path] }),
    })
    if (!response.ok) {
      throw new SupabaseError(response.status, 'Supabase photo storage request failed.')
    }
  }

  async function findUserByEmail(email) {
    const rows = await restRequest('users', {
      query: {
        select: 'id,name,email,password_hash,created_at,avatar_mime,avatar_path,avatar_updated_at',
        email: `eq.${email}`,
        limit: '1',
      },
    })
    return rows[0] || null
  }

  async function getUserById(id) {
    const rows = await restRequest('users', {
      query: {
        select: 'id,name,email,password_hash,created_at,avatar_mime,avatar_path,avatar_updated_at',
        id: `eq.${id}`,
        limit: '1',
      },
    })
    return rows[0] || null
  }

  async function getCurrentUser(request) {
    const token = readCookie(request, sessionCookieName)
    if (!token || token.length > 100) return null
    const sessions = await restRequest('sessions', {
      query: {
        select: 'user_id',
        token_hash: `eq.${hashSessionToken(token)}`,
        expires_at: `gt.${Date.now()}`,
        limit: '1',
      },
    })
    if (!sessions[0]) return null
    return getUserById(sessions[0].user_id)
  }

  async function createSession(userId) {
    const token = createSessionToken()
    await restRequest('sessions', {
      method: 'POST',
      body: {
        token_hash: hashSessionToken(token),
        user_id: userId,
        expires_at: Date.now() + sessionLifetimeMs,
      },
    })
    return { 'Set-Cookie': sessionCookie(token) }
  }

  async function updateUserAvatar(user, avatarMime, avatarPath, updatedAt) {
    const rows = await restRequest('users', {
      method: 'PATCH',
      query: { id: `eq.${user.id}` },
      body: {
        avatar_mime: avatarMime,
        avatar_path: avatarPath,
        avatar_updated_at: updatedAt,
      },
    })
    return rows[0]
  }

  return async function handleAuth(request, response) {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.setHeader('X-Frame-Options', 'DENY')

    try {
      const { pathname } = new URL(request.url || '/', 'http://localhost')

      if (request.method === 'GET' && pathname === '/api/auth/avatar') {
        const user = await getCurrentUser(request)
        if (!user) {
          sendJson(response, 401, { error: 'Please sign in to view your profile photo.' })
          return
        }
        if (!user.avatar_path || !user.avatar_mime) {
          sendJson(response, 404, { error: 'No profile photo has been added.' })
          return
        }

        const image = await downloadAvatar(user.avatar_path)
        response.writeHead(200, {
          'Content-Type': user.avatar_mime,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        response.end(image)
        return
      }

      if (request.method === 'POST' && pathname === '/api/auth/avatar') {
        const user = await getCurrentUser(request)
        if (!user) {
          sendJson(response, 401, { error: 'Please sign in to update your profile photo.' })
          return
        }

        const { image, mimeType } = await readProfileImage(request)
        const updatedAt = new Date().toISOString()
        const avatarPath = `${user.id}/${randomBytes(16).toString('hex')}.${avatarExtension(mimeType)}`
        await uploadAvatar(avatarPath, image, mimeType)
        const updatedUser = await updateUserAvatar(user, mimeType, avatarPath, updatedAt)
        sendJson(response, 200, {
          user: publicUser(updatedUser),
        })
        return
      }

      if (request.method === 'DELETE' && pathname === '/api/auth/avatar') {
        const user = await getCurrentUser(request)
        if (!user) {
          sendJson(response, 401, { error: 'Please sign in to update your profile photo.' })
          return
        }

        if (user.avatar_path) await deleteAvatar(user.avatar_path)
        const updatedUser = await updateUserAvatar(user, null, null, null)
        sendJson(response, 200, { user: publicUser(updatedUser) })
        return
      }

      if (request.method === 'GET' && pathname === '/api/auth/me') {
        const user = await getCurrentUser(request)
        if (!user) {
          sendJson(response, 401, { error: 'Please sign in to view your profile.' })
          return
        }
        sendJson(response, 200, { user: publicUser(user) })
        return
      }

      if (request.method === 'PATCH' && pathname === '/api/auth/profile') {
        const user = await getCurrentUser(request)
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

        const rows = await restRequest('users', {
          method: 'PATCH',
          query: { id: `eq.${user.id}` },
          body: { name },
        })
        if (!rows[0]) throw new HttpError(404, 'Your profile could not be found.')
        sendJson(response, 200, { user: publicUser(rows[0]) })
        return
      }

      if (request.method === 'GET' && ['/api/orders', '/api/auth/orders'].includes(pathname)) {
        const user = await getCurrentUser(request)
        if (!user) {
          sendJson(response, 401, { error: 'Please sign in to view your orders.' })
          return
        }

        const rows = await restRequest('orders', {
          query: {
            select: 'id,items,subtotal,created_at',
            user_id: `eq.${user.id}`,
            order: 'created_at.asc,id.asc',
          },
        })
        sendJson(response, 200, {
          orders: rows.map((row) => ({
            id: row.id,
            items: row.items,
            subtotal: Number(row.subtotal),
            createdAt: row.created_at,
          })),
        })
        return
      }

      if (request.method === 'POST' && ['/api/orders', '/api/auth/orders'].includes(pathname)) {
        const user = await getCurrentUser(request)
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

        const rows = await restRequest('orders', {
          method: 'POST',
          body: {
            user_id: user.id,
            customer_name: order.customerName,
            phone: order.phone,
            shipping_address: order.address,
            items: order.items,
            subtotal: order.subtotal,
            created_at: order.createdAt,
          },
        })
        sendJson(response, 201, {
          order: { id: rows[0].id, ...order, createdAt: rows[0].created_at },
        })
        return
      }

      if (request.method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJson(request)
        const { errors, name, email } = validateRegistrationInput(body.name, body.email, body.password)
        if (Object.keys(errors).length) {
          throw new HttpError(400, 'Please check the information you entered.', errors)
        }

        const existing = await findUserByEmail(email)
        if (existing) throw new HttpError(409, 'An account with this email already exists. Sign in instead.')

        const passwordHash = await hashPassword(body.password)
        const createdAt = new Date().toISOString()
        let rows
        try {
          rows = await restRequest('users', {
            method: 'POST',
            body: { name, email, password_hash: passwordHash, created_at: createdAt },
          })
        } catch (error) {
          if (error instanceof SupabaseError && error.code === '23505') {
            throw new HttpError(409, 'An account with this email already exists. Sign in instead.')
          }
          throw error
        }

        const user = rows[0]
        sendJson(response, 201, {
          user: publicUser(user),
          welcome: true,
        }, await createSession(user.id))
        return
      }

      if (request.method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJson(request)
        const email = normalizeEmail(body.email)
        if (!email || typeof body.password !== 'string' || body.password.length > 128) {
          throw new HttpError(400, 'Enter your email and password.')
        }

        const user = await findUserByEmail(email)
        if (!dummyPasswordHashPromise) {
          dummyPasswordHashPromise = hashPassword(randomBytes(24).toString('hex'))
        }
        const dummyPasswordHash = user ? user.password_hash : await dummyPasswordHashPromise
        const passwordMatches = await verifyPassword(body.password, dummyPasswordHash)
        if (!user || !passwordMatches) {
          throw new HttpError(401, 'Email or password is incorrect.')
        }

        sendJson(response, 200, { user: publicUser(user) }, await createSession(user.id))
        return
      }

      if (request.method === 'POST' && pathname === '/api/auth/logout') {
        const token = readCookie(request, sessionCookieName)
        if (token && token.length <= 100) {
          await restRequest('sessions', {
            method: 'DELETE',
            query: { token_hash: `eq.${hashSessionToken(token)}` },
          })
        }
        sendJson(response, 200, { ok: true }, { 'Set-Cookie': expiredSessionCookie() })
        return
      }

      throw new HttpError(404, 'Not found.')
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(response, error.status, {
          error: error.message,
          ...(error.details ? { details: error.details } : {}),
        })
        return
      }
      console.error('Supabase authentication request failed:', error)
      sendJson(response, 500, { error: 'Something went wrong. Please try again.' })
    }
  }
}
