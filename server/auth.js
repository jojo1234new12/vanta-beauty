import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const SCRYPT_OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

export function validateProfileName(name) {
  const cleanName = typeof name === 'string' ? name.trim() : ''
  return cleanName.length >= 1 && cleanName.length <= 100 ? cleanName : null
}

export function validateRegistrationInput(name, email, password) {
  const cleanName = validateProfileName(name)
  const cleanEmail = normalizeEmail(email)
  const errors = {}

  if (!cleanName) {
    errors.name = 'Enter a name between 1 and 100 characters.'
  }
  if (
    cleanEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
  ) {
    errors.email = 'Enter a valid email address.'
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    errors.password = 'Password must be between 8 and 128 characters.'
  }

  return { errors, name: cleanName || '', email: cleanEmail }
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const derivedKey = await scryptAsync(password, salt, 64, SCRYPT_OPTIONS)
  return `scrypt$32768$8$1$${salt.toString('hex')}$${derivedKey.toString('hex')}`
}

export async function verifyPassword(password, encodedHash) {
  const parts = typeof encodedHash === 'string' ? encodedHash.split('$') : []
  if (parts.length !== 6 || parts[0] !== 'scrypt' || parts[1] !== '32768' || parts[2] !== '8' || parts[3] !== '1') {
    return false
  }

  const salt = Buffer.from(parts[4], 'hex')
  const expected = Buffer.from(parts[5], 'hex')
  if (salt.length !== 16 || expected.length !== 64) return false

  const actual = await scryptAsync(password, salt, expected.length, SCRYPT_OPTIONS)
  return timingSafeEqual(actual, expected)
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url')
}

export function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    avatarUpdatedAt: row.avatar_updated_at || null,
  }
}
