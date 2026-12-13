import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createApplicationServer } from './index.js'
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  publicUser,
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

    const profileResponse = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    })
    assert.equal(profileResponse.status, 200)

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
  } finally {
    await stopServer()
    await rm(dataDirectory, { recursive: true, force: true })
  }
})
