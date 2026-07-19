import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteSubmissionFile, listSubmissionFiles, updateSubmissionFile, uploadSubmissionFile } from './api'

export const submissionFileKeys = {
  all: ['submission-files'] as const,
  list: (applicationId: string) => [...submissionFileKeys.all, applicationId] as const,
}

export function useSubmissionFilesQuery(applicationId: string) {
  return useQuery({ queryKey: submissionFileKeys.list(applicationId), queryFn: () => listSubmissionFiles(applicationId), enabled: Boolean(applicationId), retry: false })
}

function mutationWithInvalidation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  return function useFileMutation() {
    const client = useQueryClient()
    return useMutation({ mutationFn, onSuccess: (_data, variables) => {
      const applicationId = (variables as { applicationId: string }).applicationId
      client.invalidateQueries({ queryKey: submissionFileKeys.list(applicationId) })
    } })
  }
}

export const useUploadSubmissionFileMutation = mutationWithInvalidation(uploadSubmissionFile)
export const useUpdateSubmissionFileMutation = mutationWithInvalidation(updateSubmissionFile)
export const useDeleteSubmissionFileMutation = mutationWithInvalidation(deleteSubmissionFile)
