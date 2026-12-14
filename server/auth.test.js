import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import os from 'node:os'
import path from 'node:path'
import { createApplicationServer } from './index.js'
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  publicUser,
  validateProfileName,
  validateRegistrationInput,
  verifyPassword,
} from './auth.js'

test('normalizes email addresses before account lookup', () => {
  assert.equal(normalizeEmail('  Person@Example.com '), 'person@example.com')
})

test('validates account details and password bounds', () => {
  const valid = validateRegistrationInput('  Beauty Fan ', 'PERSON@example.com', 'long-password')
  assert.deepEqual(valid.errors, {})
  assert.equal(valid.name, 'Beauty Fan')
  assert.equal(valid.email, 'person@example.com')

  const invalid = validateRegistrationInput('', 'not-an-email', 'short')
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['email', 'name', 'password'])
})

test('validates and trims profile names', () => {
  assert.equal(validateProfileName('  Beauty Fan  '), 'Beauty Fan')
  assert.equal(validateProfileName(''), null)
  assert.equal(validateProfileName('   '), null)
  assert.equal(validateProfileName('a'.repeat(101)), null)
})

test('hashes passwords and verifies only the matching password', async () => {
  const passwordHash = await hashPassword('correct-horse-battery')
  assert.match(passwordHash, /^scrypt\$32768\$8\$1\$/)
  assert.equal(await verifyPassword('correct-horse-battery', passwordHash), true)
  assert.equal(await verifyPassword('not-the-password', passwordHash), false)
  assert.equal(await verifyPassword('anything', 'invalid-hash'), false)
})

test('creates opaque sessions and omits password data from public profiles', () => {
  const token = createSessionToken()
  assert.equal(token.length, 43)
  assert.notEqual(hashSessionToken(token), token)
  assert.deepEqual(
    publicUser({ id: 8, name: 'Customer', email: 'customer@example.com', created_at: 'today', password_hash: 'secret' }),
    {
      id: 8,
      name: 'Customer',
      email: 'customer@example.com',
      createdAt: 'today',
      avatarUpdatedAt: null,
    },
  )
})

test('registers, authenticates, logs out, and preserves accounts across server restarts', async () => {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), 'vanta-auth-test-'))
  let server

  async function startServer() {
    server = await createApplicationServer({ dataDirectory, production: true })
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    return `http://127.0.0.1:${server.address().port}`
  }

  async function stopServer() {
    if (!server?.listening) return
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
    server = null
  }

  try {
    let baseUrl = await startServer()
    const account = { name: 'Test Customer', email: 'TEST@example.com', password: 'sample-password-123' }
    const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(account),
    })
    const registration = await registrationResponse.json()
    assert.equal(registrationResponse.status, 201)
    assert.equal(registration.welcome, true)
    assert.deepEqual(registration.user, {
      id: registration.user.id,
      name: 'Test Customer',
      email: 'test@example.com',
      createdAt: registration.user.createdAt,
      avatarUpdatedAt: null,
    })
    assert.equal('password_hash' in registration.user, false)

    const cookie = registrationResponse.headers.get('set-cookie').split(';', 1)[0]
    assert.match(registrationResponse.headers.get('set-cookie'), /HttpOnly/)
    assert.match(registrationResponse.headers.get('set-cookie'), /Secure/)

    const orderPayload = {
      phone: '+923001234567',
      address: 'House 12, Main Road, Lahore',
      items: [{ id: 'serum-01', option: '50 ml', qty: 2, price: 1 }],
    }
    const guestOrderResponse = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    })
    assert.equal(guestOrderResponse.status, 401)

    const guestOrdersResponse = await fetch(`${baseUrl}/api/orders`)
    assert.equal(guestOrdersResponse.status, 401)

    const guestProfileUpdateResponse = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Unauthorized Update' }),
    })
    assert.equal(guestProfileUpdateResponse.status, 401)

    const invalidPhoneResponse = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...orderPayload, phone: '+924001234567' }),
    })
    assert.equal(invalidPhoneResponse.status, 400)

    const orderResponse = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    })
    const savedOrder = (await orderResponse.json()).order
    assert.equal(orderResponse.status, 201)
    assert.equal(savedOrder.customerName, 'Test Customer')
    assert.equal(savedOrder.phone, orderPayload.phone)
    assert.equal(savedOrder.address, orderPayload.address)
    assert.equal(savedOrder.items[0].price, 44)
    assert.equal(savedOrder.subtotal, 88)

    const ordersResponse = await fetch(`${baseUrl}/api/orders`, {
      headers: { Cookie: cookie },
    })
    assert.equal(ordersResponse.status, 200)
    const orderHistory = await ordersResponse.json()
    assert.equal(orderHistory.orders.length, 1)
    assert.deepEqual(orderHistory.orders[0], {
      id: savedOrder.id,
      items: savedOrder.items,
      subtotal: savedOrder.subtotal,
      createdAt: savedOrder.createdAt,
    })

    const secondOrderResponse = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    })
    assert.equal(secondOrderResponse.status, 201)
    const secondSavedOrder = (await secondOrderResponse.json()).order
    const chronologicalOrdersResponse = await fetch(`${baseUrl}/api/orders`, {
      headers: { Cookie: cookie },
    })
    const chronologicalOrders = (await chronologicalOrdersResponse.json()).orders
    assert.deepEqual(
      chronologicalOrders.map((order) => order.id),
      [savedOrder.id, secondSavedOrder.id],
    )

    const otherAccountResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Other Customer',
        email: 'other@example.com',
        password: 'another-password-123',
      }),
    })
    assert.equal(otherAccountResponse.status, 201)
    const otherCookie = otherAccountResponse.headers.get('set-cookie').split(';', 1)[0]
    const otherOrdersResponse = await fetch(`${baseUrl}/api/orders`, {
      headers: { Cookie: otherCookie },
    })
    assert.equal(otherOrdersResponse.status, 200)
    assert.deepEqual((await otherOrdersResponse.json()).orders, [])

    const profileResponse = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    })
    assert.equal(profileResponse.status, 200)

    const profileUpdateResponse = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '  Updated Customer  ' }),
    })
    assert.equal(profileUpdateResponse.status, 200)
    assert.equal((await profileUpdateResponse.json()).user.name, 'Updated Customer')

    const invalidProfileUpdateResponse = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '   ' }),
    })
    assert.equal(invalidProfileUpdateResponse.status, 400)

    const imageBytes = Buffer.alloc(3 * 1024 * 1024, 0x01)
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(imageBytes)
    const avatarResponse = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'image/png' },
      body: imageBytes,
    })
    assert.equal(avatarResponse.status, 200)
    const avatar = await avatarResponse.json()
    assert.ok(avatar.user.avatarUpdatedAt)

    const imageResponse = await fetch(`${baseUrl}/api/auth/avatar`, {
      headers: { Cookie: cookie },
    })
    assert.equal(imageResponse.headers.get('content-type'), 'image/png')
    assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()), imageBytes)

    const oversizedImage = Buffer.alloc(3 * 1024 * 1024 + 1, 0x01)
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(oversizedImage)
    const oversizedAvatarResponse = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'image/png' },
      body: oversizedImage,
    })
    assert.equal(oversizedAvatarResponse.status, 413)

    const removeAvatarResponse = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })
    assert.equal(removeAvatarResponse.status, 200)
    assert.equal((await removeAvatarResponse.json()).user.avatarUpdatedAt, null)

    const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(account),
    })
    assert.equal(duplicateResponse.status, 409)

    const wrongPasswordResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: 'incorrect-password' }),
    })
    assert.equal(wrongPasswordResponse.status, 401)

    const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    })
    assert.equal(logoutResponse.status, 200)
    const expiredProfileResponse = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    })
    assert.equal(expiredProfileResponse.status, 401)

    await stopServer()
    const storedDatabase = new DatabaseSync(path.join(dataDirectory, 'accounts.sqlite'))
    try {
      const storedOrder = storedDatabase.prepare(
        'SELECT phone, address, items_json, subtotal FROM orders WHERE user_id = ?',
      ).get(registration.user.id)
      assert.equal(storedOrder.phone, orderPayload.phone)
      assert.equal(storedOrder.address, orderPayload.address)
      assert.equal(JSON.parse(storedOrder.items_json)[0].price, 44)
      assert.equal(storedOrder.subtotal, 88)
    } finally {
      storedDatabase.close()
    }

    baseUrl = await startServer()
    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password }),
    })
    assert.equal(loginResponse.status, 200)
    const sessionCookie = loginResponse.headers.get('set-cookie').split(';', 1)[0]
    const restoredProfileResponse = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: sessionCookie },
    })
    assert.equal(restoredProfileResponse.status, 200)
    assert.equal((await restoredProfileResponse.json()).user.name, 'Updated Customer')
  } finally {
    await stopServer()
    await rm(dataDirectory, { recursive: true, force: true })
  }
})
