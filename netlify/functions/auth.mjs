import { createNetlifyAuthHandler } from '../../server/netlify-auth.js'

export const handler = createNetlifyAuthHandler(process.env)
