import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteJobPostingAttachment, listJobPostingAttachments, updateJobPostingAttachment, uploadJobPostingAttachment } from './api'

export const attachmentKeys = {
  all: ['job-posting-attachments'] as const,
  list: (jobPostingId: string) => [...attachmentKeys.all, jobPostingId] as const,
}

export function useJobPostingAttachmentsQuery(jobPostingId: string) {
  return useQuery({ queryKey: attachmentKeys.list(jobPostingId), queryFn: () => listJobPostingAttachments(jobPostingId), enabled: Boolean(jobPostingId), retry: false })
}

function mutationWithInvalidation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  return function useAttachmentMutation() {
    const client = useQueryClient()
    return useMutation({ mutationFn, onSuccess: (_data, variables) => {
      const jobPostingId = (variables as { jobPostingId: string }).jobPostingId
      client.invalidateQueries({ queryKey: attachmentKeys.list(jobPostingId) })
    } })
  }
}

export const useUploadJobPostingAttachmentMutation = mutationWithInvalidation(uploadJobPostingAttachment)
export const useUpdateJobPostingAttachmentMutation = mutationWithInvalidation(updateJobPostingAttachment)
export const useDeleteJobPostingAttachmentMutation = mutationWithInvalidation(deleteJobPostingAttachment)
