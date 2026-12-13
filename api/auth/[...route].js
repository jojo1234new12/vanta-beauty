import { createSupabaseAuthHandler } from '../../server/supabase-auth.js'

export const config = {
  api: {
    bodyParser: false,
  },
}

export default async function handler(request, response) {
  const supabaseUrl = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    response.writeHead(503, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    response.end(JSON.stringify({ error: 'Profile service is not configured.' }))
    return
  }

  await createSupabaseAuthHandler({ supabaseUrl, serviceRoleKey })(request, response)
}
