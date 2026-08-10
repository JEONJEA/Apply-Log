import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const rootEnvDir = fileURLToPath(new URL('../', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootEnvDir, '')
  const proxyTarget = env.VITE_API_PROXY_TARGET

  return {
    envDir: rootEnvDir,
    plugins: [react()],
    server: proxyTarget
      ? {
          proxy: {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
            },
          },
        }
      : undefined,
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.ts',
      css: true,
      env: {
        VITE_API_BASE_URL: '/api/v1',
        VITE_OAUTH_BASE_URL: 'http://localhost:8080',
        VITE_AUTH_IDLE_TIMEOUT_SECONDS: '1800',
      },
    },
  }
})
