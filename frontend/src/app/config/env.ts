const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
const oauthBaseUrl = import.meta.env.VITE_OAUTH_BASE_URL
const idleTimeoutSeconds = Number(import.meta.env.VITE_AUTH_IDLE_TIMEOUT_SECONDS ?? '1800')

if (!apiBaseUrl) {
  throw new Error('VITE_API_BASE_URL environment variable is required.')
}
if (!oauthBaseUrl) {
  throw new Error('VITE_OAUTH_BASE_URL environment variable is required.')
}
if (!Number.isFinite(idleTimeoutSeconds) || idleTimeoutSeconds <= 0) {
  throw new Error('VITE_AUTH_IDLE_TIMEOUT_SECONDS must be a positive number.')
}

export const env = {
  apiBaseUrl,
  oauthBaseUrl: oauthBaseUrl.replace(/\/$/, ''),
  authIdleTimeoutMs: idleTimeoutSeconds * 1000,
} as const
