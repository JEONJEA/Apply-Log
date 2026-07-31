const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
const oauthBaseUrl = import.meta.env.VITE_OAUTH_BASE_URL

if (!apiBaseUrl) {
  throw new Error('VITE_API_BASE_URL environment variable is required.')
}
if (!oauthBaseUrl) {
  throw new Error('VITE_OAUTH_BASE_URL environment variable is required.')
}

export const env = {
  apiBaseUrl,
  oauthBaseUrl: oauthBaseUrl.replace(/\/$/, ''),
} as const
