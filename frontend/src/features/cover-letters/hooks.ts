import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCoverLetterQuestion,
  deleteCoverLetterAnswer,
  deleteCoverLetterQuestion,
  listCoverLetterQuestions,
  updateCoverLetterQuestion,
  upsertCoverLetterAnswer,
} from './api'

export const coverLetterKeys = {
  all: ['cover-letters'] as const,
  list: (applicationId: string) => [...coverLetterKeys.all, 'list', applicationId] as const,
}

export function useCoverLetterQuestionsQuery(applicationId: string) {
  return useQuery({
    queryKey: coverLetterKeys.list(applicationId),
    queryFn: () => listCoverLetterQuestions(applicationId),
    enabled: Boolean(applicationId),
    retry: false,
  })
}

function useInvalidatingMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (_, variables) => client.invalidateQueries({
      queryKey: coverLetterKeys.list((variables as { applicationId: string }).applicationId),
    }),
  })
}

export function useCreateCoverLetterQuestionMutation() {
  return useInvalidatingMutation(createCoverLetterQuestion)
}

export function useUpdateCoverLetterQuestionMutation() {
  return useInvalidatingMutation(updateCoverLetterQuestion)
}

export function useDeleteCoverLetterQuestionMutation() {
  return useInvalidatingMutation(deleteCoverLetterQuestion)
}

export function useUpsertCoverLetterAnswerMutation() {
  return useInvalidatingMutation(upsertCoverLetterAnswer)
}

export function useDeleteCoverLetterAnswerMutation() {
  return useInvalidatingMutation(deleteCoverLetterAnswer)
}
