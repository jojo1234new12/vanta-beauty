import test from 'node:test'
import assert from 'node:assert/strict'
import { createNetlifyAuthHandler } from './netlify-auth.js'

test('returns an explicit configuration error when Supabase environment variables are missing', async () => {
  const handler = createNetlifyAuthHandler({})
  const response = await handler({})

  assert.equal(response.statusCode, 503)
  assert.equal(response.headers['Cache-Control'], 'no-store')
  assert.deepEqual(JSON.parse(response.body), {
    error: 'Profile service is not configured.',
  })
})

test('reads Supabase credentials from Netlify environment variable names', () => {
  let configuration
  createNetlifyAuthHandler({
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    createAuthHandler: (options) => {
      configuration = options
      return async () => {}
    },
  })

  assert.deepEqual(configuration, {
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
  })
})

test('adapts Netlify function requests and preserves binary responses', async () => {
  let receivedRequest
  const handler = createNetlifyAuthHandler({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key',
    createAuthHandler: () => async (request, response) => {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      receivedRequest = {
        method: request.method,
        url: request.url,
        headers: request.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }
      response.setHeader('X-Content-Type-Options', 'nosniff')
      response.writeHead(200, { 'Content-Type': 'image/png' })
      response.end(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    },
  })

  const response = await handler({
    httpMethod: 'POST',
    rawUrl: 'https://vanta.netlify.app/.netlify/functions/auth/avatar?size=small',
    headers: { 'Content-Type': 'application/json', Cookie: 'vanta_session=test' },
    body: Buffer.from('{"name":"VANTA"}').toString('base64'),
    isBase64Encoded: true,
  })

  assert.deepEqual(receivedRequest, {
    method: 'POST',
    url: '/api/auth/avatar?size=small',
    headers: {
      'content-type': 'application/json',
      cookie: 'vanta_session=test',
    },
    body: '{"name":"VANTA"}',
  })
  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['Content-Type'], 'image/png')
  assert.equal(response.headers['X-Content-Type-Options'], 'nosniff')
  assert.equal(response.isBase64Encoded, true)
  assert.equal(response.body, Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64'))
})
