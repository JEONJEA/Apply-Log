import { apiClient } from '../../api/client'
import type { JobPostingAttachment, JobPostingAttachmentType, JobPostingAttachmentUpdate } from './types'

export async function listJobPostingAttachments(jobPostingId: string) {
  return (await apiClient.get<JobPostingAttachment[]>(`/job-postings/${jobPostingId}/attachments`)).data
}

export async function uploadJobPostingAttachment(input: { jobPostingId: string; file: File; attachmentType: JobPostingAttachmentType; description: string | null }) {
  const form = new FormData()
  form.append('file', input.file)
  form.append('attachmentType', input.attachmentType)
  if (input.description) form.append('description', input.description)
  return (await apiClient.post<JobPostingAttachment>(`/job-postings/${input.jobPostingId}/attachments`, form, {
    headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000,
  })).data
}

export async function updateJobPostingAttachment(input: { jobPostingId: string; attachmentId: string; update: JobPostingAttachmentUpdate }) {
  return (await apiClient.patch<JobPostingAttachment>(`/job-postings/${input.jobPostingId}/attachments/${input.attachmentId}`, input.update)).data
}

export async function deleteJobPostingAttachment(input: { jobPostingId: string; attachmentId: string }) {
  await apiClient.delete(`/job-postings/${input.jobPostingId}/attachments/${input.attachmentId}`)
}

export function downloadJobPostingAttachment(jobPostingId: string, attachmentId: string) {
  return apiClient.get<Blob>(`/job-postings/${jobPostingId}/attachments/${attachmentId}/download`, { responseType: 'blob', timeout: 60_000 })
}

export async function previewJobPostingAttachment(jobPostingId: string, attachmentId: string) {
  return (await apiClient.get<Blob>(`/job-postings/${jobPostingId}/attachments/${attachmentId}/preview`, {
    responseType: 'blob', timeout: 60_000,
  })).data
}
