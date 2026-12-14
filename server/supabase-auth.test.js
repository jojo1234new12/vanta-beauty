import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createSessionToken, hashSessionToken } from './auth.js'
import { createSupabaseAuthHandler } from './supabase-auth.js'

const userRow = {
  id: 7,
  name: 'Test Customer',
  email: 'test@example.com',
  password_hash: 'private-hash',
  created_at: '2026-01-01T00:00:00.000Z',
  avatar_mime: null,
  avatar_path: null,
  avatar_updated_at: null,
}

function jsonResponse(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeRequest(method, url, headers, body) {
  const request = Readable.from(body ? [body] : [])
  request.method = method
  request.url = url
  request.headers = headers
  return request
}

function makeResponse() {
  return {
    headers: {},
    statusCode: null,
    body: null,
    setHeader(name, value) {
      this.headers[name] = value
    },
    writeHead(status, headers = {}) {
      this.statusCode = status
      Object.assign(this.headers, headers)
    },
    end(body) {
      this.body = body
    },
  }
}

function makeSessionFetch(overrides = {}) {
  return async (input, options = {}) => {
    const url = new URL(input)
    if (url.pathname === '/rest/v1/sessions') {
      assert.equal(url.searchParams.get('token_hash'), `eq.${hashSessionToken(overrides.token)}`)
      return jsonResponse(200, [{ user_id: userRow.id }])
    }
    if (url.pathname === '/rest/v1/users' && options.method === 'GET') {
      return jsonResponse(200, [userRow])
    }
    return overrides.fetchImpl(input, options)
  }
}

test('loads a profile through the persistent session store without exposing the password hash', async () => {
  const token = createSessionToken()
  const handler = createSupabaseAuthHandler({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    fetchImpl: makeSessionFetch({
      token,
      fetchImpl: async () => jsonResponse(200, [userRow]),
    }),
  })
  const response = makeResponse()
  await handler(makeRequest('GET', '/api/auth/me', {
    cookie: `vanta_session=${token}`,
  }), response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(JSON.parse(response.body), {
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      createdAt: userRow.created_at,
      avatarUpdatedAt: null,
    },
  })
})

test('updates an authenticated profile name in Supabase', async () => {
  const token = createSessionToken()
  let updatedName
  const handler = createSupabaseAuthHandler({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    fetchImpl: makeSessionFetch({
      token,
      fetchImpl: async (input, options = {}) => {
        const url = new URL(input)
        if (url.pathname === '/rest/v1/users' && options.method === 'PATCH') {
          updatedName = JSON.parse(options.body).name
          return jsonResponse(200, [{ ...userRow, name: updatedName }])
        }
        return jsonResponse(500, { message: 'Unexpected Supabase request.' })
      },
    }),
  })
  const response = makeResponse()
  await handler(makeRequest('PATCH', '/api/auth/profile', {
    cookie: `vanta_session=${token}`,
    'content-type': 'application/json',
  }, Buffer.from(JSON.stringify({ name: '  Updated Customer  ' }))), response)

  assert.equal(response.statusCode, 200)
  assert.equal(updatedName, 'Updated Customer')
  assert.equal(JSON.parse(response.body).user.name, 'Updated Customer')

  const invalidResponse = makeResponse()
  await handler(makeRequest('PATCH', '/api/auth/profile', {
    cookie: `vanta_session=${token}`,
    'content-type': 'application/json',
  }, Buffer.from(JSON.stringify({ name: ' ' }))), invalidResponse)
  assert.equal(invalidResponse.statusCode, 400)
})

test('stores authenticated orders with server-calculated prices in Supabase', async () => {
  const token = createSessionToken()
  let insertedOrder
  const handler = createSupabaseAuthHandler({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    fetchImpl: makeSessionFetch({
      token,
      fetchImpl: async (input, options = {}) => {
        const url = new URL(input)
        if (url.pathname === '/rest/v1/orders' && options.method === 'POST') {
          insertedOrder = JSON.parse(options.body)
          return jsonResponse(201, [{
            id: 12,
            created_at: '2026-01-02T00:00:00.000Z',
          }])
        }
        return jsonResponse(500, { message: 'Unexpected Supabase request.' })
      },
    }),
  })
  const response = makeResponse()
  await handler(makeRequest('POST', '/api/auth/orders', {
    cookie: `vanta_session=${token}`,
    'content-type': 'application/json',
  }, Buffer.from(JSON.stringify({
    phone: '+923001234567',
    address: 'House 12, Main Road, Lahore',
    items: [{ id: 'serum-01', option: '50 ml', qty: 2, price: 1 }],
  }))), response)

  assert.equal(response.statusCode, 201)
  assert.equal(insertedOrder.user_id, userRow.id)
  assert.equal(insertedOrder.phone, '+923001234567')
  assert.equal(insertedOrder.shipping_address, 'House 12, Main Road, Lahore')
  assert.equal(insertedOrder.items[0].price, 44)
  assert.equal(insertedOrder.subtotal, 88)
  assert.equal(JSON.parse(response.body).order.id, 12)
})

test('lists only the signed-in user orders from Supabase', async () => {
  const token = createSessionToken()
  let orderQuery
  const orderRow = {
    id: 12,
    items: [{ id: 'serum-01', name: 'Glow Serum', option: '50 ml', qty: 2, price: 44 }],
    subtotal: 88,
    created_at: '2026-01-02T00:00:00.000Z',
  }
  const handler = createSupabaseAuthHandler({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    fetchImpl: makeSessionFetch({
      token,
      fetchImpl: async (input, options = {}) => {
        const url = new URL(input)
        if (url.pathname === '/rest/v1/orders') {
          orderQuery = url.searchParams
          return jsonResponse(200, [orderRow])
        }
        return jsonResponse(500, { message: 'Unexpected Supabase request.' })
      },
    }),
  })
  const response = makeResponse()
  await handler(makeRequest('GET', '/api/orders', {
    cookie: `vanta_session=${token}`,
  }), response)

  assert.equal(response.statusCode, 200)
  assert.equal(orderQuery.get('user_id'), `eq.${userRow.id}`)
  assert.equal(orderQuery.get('select'), 'id,items,subtotal,created_at')
  assert.equal(orderQuery.get('order'), 'created_at.asc,id.asc')
  assert.deepEqual(JSON.parse(response.body).orders, [{
    id: 12,
    items: orderRow.items,
    subtotal: 88,
    createdAt: orderRow.created_at,
  }])
})

test('uploads a 3 MB avatar to private storage and rejects a larger image', async () => {
  const token = createSessionToken()
  let uploadedBytes = 0
  const fetchImpl = makeSessionFetch({
    token,
    fetchImpl: async (input, options = {}) => {
      const url = new URL(input)
      if (url.pathname.startsWith('/storage/v1/object/profile-avatars/')) {
        uploadedBytes = options.body.byteLength
        return jsonResponse(200, { Key: 'profile-avatars/7/avatar.png' })
      }
      if (url.pathname === '/rest/v1/users' && options.method === 'PATCH') {
        const updated = JSON.parse(options.body)
        return jsonResponse(200, [{
          ...userRow,
          avatar_mime: updated.avatar_mime,
          avatar_path: updated.avatar_path,
          avatar_updated_at: updated.avatar_updated_at,
        }])
      }
      return jsonResponse(500, { message: 'Unexpected Supabase request.' })
    },
  })
  const handler = createSupabaseAuthHandler({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    fetchImpl,
  })
  const maxImage = Buffer.alloc(3 * 1024 * 1024, 0x01)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(maxImage)
  const response = makeResponse()
  await handler(makeRequest('POST', '/api/auth/avatar', {
    cookie: `vanta_session=${token}`,
    'content-type': 'image/png',
    'content-length': String(maxImage.length),
  }, maxImage), response)

  assert.equal(response.statusCode, 200)
  assert.equal(uploadedBytes, maxImage.length)
  assert.ok(JSON.parse(response.body).user.avatarUpdatedAt)

  const oversizedImage = Buffer.alloc(maxImage.length + 1, 0x01)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(oversizedImage)
  const oversizedResponse = makeResponse()
  await handler(makeRequest('POST', '/api/auth/avatar', {
    cookie: `vanta_session=${token}`,
    'content-type': 'image/png',
    'content-length': String(oversizedImage.length),
  }, oversizedImage), oversizedResponse)

  assert.equal(oversizedResponse.statusCode, 413)
  assert.match(JSON.parse(oversizedResponse.body).error, /3 MB/)
})
