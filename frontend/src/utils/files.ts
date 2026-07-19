import type { AxiosResponse } from 'axios'

export const MAX_FILE_SIZE = 20 * 1024 * 1024

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function fileNameFromDisposition(disposition: string | undefined, fallback: string) {
  if (!disposition) return fallback
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  if (encoded) {
    try { return decodeURIComponent(encoded.replace(/^"|"$/g, '')) } catch { return fallback }
  }
  return disposition.match(/filename="([^"]+)"/i)?.[1] ?? fallback
}

export function saveBlobResponse(response: AxiosResponse<Blob>, fallbackName: string) {
  const fileName = fileNameFromDisposition(response.headers['content-disposition'], fallbackName)
    .replace(/[\r\n/\\]/g, '_')
  const url = URL.createObjectURL(response.data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
