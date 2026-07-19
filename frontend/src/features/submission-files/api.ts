import { apiClient } from '../../api/client'
import type { SubmissionFile, SubmissionFileType, SubmissionFileUpdate } from './types'

export async function listSubmissionFiles(applicationId: string) {
  return (await apiClient.get<SubmissionFile[]>(`/applications/${applicationId}/files`)).data
}

export async function uploadSubmissionFile(input: { applicationId: string; file: File; fileType: SubmissionFileType; description: string | null }) {
  const form = new FormData()
  form.append('file', input.file)
  form.append('fileType', input.fileType)
  if (input.description) form.append('description', input.description)
  return (await apiClient.post<SubmissionFile>(`/applications/${input.applicationId}/files`, form, {
    headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000,
  })).data
}

export async function updateSubmissionFile(input: { applicationId: string; fileId: string; update: SubmissionFileUpdate }) {
  return (await apiClient.patch<SubmissionFile>(`/applications/${input.applicationId}/files/${input.fileId}`, input.update)).data
}

export async function deleteSubmissionFile(input: { applicationId: string; fileId: string }) {
  await apiClient.delete(`/applications/${input.applicationId}/files/${input.fileId}`)
}

export function downloadSubmissionFile(applicationId: string, fileId: string) {
  return apiClient.get<Blob>(`/applications/${applicationId}/files/${fileId}/download`, { responseType: 'blob', timeout: 60_000 })
}
