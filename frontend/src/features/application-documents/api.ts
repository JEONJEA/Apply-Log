import { apiClient } from '../../api/client'
import type { ApplicationAsset, ApplicationDocumentContent, ApplicationDocumentResponse } from './types'

export async function getApplicationDocument(applicationId: string) {
  const { data } = await apiClient.get<ApplicationDocumentResponse>(`/applications/${applicationId}/document`)
  return data
}

export async function updateApplicationDocument({ applicationId, content, revision }: {
  applicationId: string
  content: ApplicationDocumentContent
  revision: number
}) {
  const { data } = await apiClient.put<ApplicationDocumentResponse>(`/applications/${applicationId}/document`, { content, revision })
  return data
}

export async function listApplicationAssets(applicationId: string) {
  const { data } = await apiClient.get<ApplicationAsset[]>(`/applications/${applicationId}/assets`)
  return data
}

export async function uploadApplicationAsset({ applicationId, file, purpose }: {
  applicationId: string
  file: File
  purpose: ApplicationAsset['purpose']
}) {
  const form = new FormData()
  form.append('file', file)
  form.append('purpose', purpose)
  const { data } = await apiClient.post<ApplicationAsset>(`/applications/${applicationId}/assets`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function previewApplicationAsset(applicationId: string, assetId: string) {
  const response = await apiClient.get<Blob>(`/applications/${applicationId}/assets/${assetId}/preview`, { responseType: 'blob' })
  return response.data
}

export async function downloadApplicationAsset(applicationId: string, assetId: string) {
  return apiClient.get<Blob>(`/applications/${applicationId}/assets/${assetId}/download`, { responseType: 'blob' })
}

export async function deleteApplicationAsset(applicationId: string, assetId: string) {
  await apiClient.delete(`/applications/${applicationId}/assets/${assetId}`)
}
