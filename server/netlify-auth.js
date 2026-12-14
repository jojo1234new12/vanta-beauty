import { Readable } from 'node:stream'
import { createSupabaseAuthHandler } from './supabase-auth.js'

const misconfiguredResponse = {
  statusCode: 503,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  },
  body: JSON.stringify({ error: 'Profile service is not configured.' }),
}

function requestUrl(event) {
  const url = new URL(event.rawUrl || event.path || '/', 'https://netlify.local')
  const functionPrefix = '/.netlify/functions/auth'
  if (url.pathname === functionPrefix || url.pathname.startsWith(`${functionPrefix}/`)) {
    url.pathname = `/api/auth${url.pathname.slice(functionPrefix.length)}`
  }
  return `${url.pathname}${url.search}`
}

function createResponseAdapter() {
  let statusCode = 200
  const headers = {}
  let response

  return {
    setHeader(name, value) {
      headers[name] = value
    },
    writeHead(status, responseHeaders = {}) {
      statusCode = status
      Object.assign(headers, responseHeaders)
    },
    end(body = '') {
      if (response) throw new Error('Authentication response was already completed.')
      const isBase64Encoded = Buffer.isBuffer(body)
      response = {
        statusCode,
        headers: { ...headers },
        body: isBase64Encoded ? body.toString('base64') : String(body),
        ...(isBase64Encoded ? { isBase64Encoded: true } : {}),
      }
    },
    getResponse() {
      return response
    },
  }
}

export function createNetlifyAuthHandler(environment = {}) {
  const supabaseUrl = environment.SUPABASE_URL ?? environment.supabaseUrl
  const serviceRoleKey = environment.SUPABASE_SERVICE_ROLE_KEY ?? environment.serviceRoleKey
  const createAuthHandler = environment.createAuthHandler ?? createSupabaseAuthHandler

  if (!supabaseUrl || !serviceRoleKey) {
    return async () => misconfiguredResponse
  }

  const handleAuth = createAuthHandler({ supabaseUrl, serviceRoleKey })

  return async function handleNetlifyAuth(event) {
    const body = typeof event.body === 'string'
      ? Buffer.from(event.body, event.isBase64Encoded ? 'base64' : 'utf8')
      : Buffer.alloc(0)
    const request = Readable.from(body.length ? [body] : [])
    request.method = (event.httpMethod || event.method || 'GET').toUpperCase()
    request.url = requestUrl(event)
    request.headers = Object.fromEntries(
      Object.entries(event.headers || {}).map(([name, value]) => [name.toLowerCase(), value]),
    )

    const response = createResponseAdapter()
    await handleAuth(request, response)
    const result = response.getResponse()
    if (!result) throw new Error('Authentication handler did not complete its response.')
    return result
  }
}
